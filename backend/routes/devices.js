import bcrypt from 'bcryptjs';
import express from 'express';
import {
  sanitizePlainString,
  verifyChildDeviceAuth,
  verifyParentAuth,
} from '../middleware/auth.js';
import {
  AppUsageLog,
  ChildDevice,
  getTodayDateKey,
} from '../models/index.js';
import { dispatchCommandWithAck } from '../sockets/index.js';

const router = express.Router();

// POST /api/devices/:deviceId/commands — Lock Device, Ring Alarm, Block App with real Child ACK
router.post('/:deviceId/commands', verifyParentAuth, async (req, res) => {
  try {
    const deviceId = sanitizePlainString(req.params.deviceId, 120);
    const command = sanitizePlainString(req.body?.command, 40);
    const payload =
      req.body?.payload && typeof req.body.payload === 'object'
        ? req.body.payload
        : {};

    const io = req.app.get('io');
    if (!io) {
      res.status(503).json({ error: 'Socket server unavailable.' });
      return;
    }

    const result = await dispatchCommandWithAck(io, {
      parentId: req.parentId,
      deviceId,
      command,
      payload,
    });

    res.status(result.statusCode || 200).json(result);
  } catch (err) {
    console.error('Device command error:', err);
    res.status(500).json({ error: 'Failed to execute device command.' });
  }
});

// GET /api/devices/:deviceId/apps — Today's AppUsageLog rows for device
router.get('/:deviceId/apps', verifyParentAuth, async (req, res) => {
  try {
    const deviceId = sanitizePlainString(req.params.deviceId, 120);
    const dateKey = sanitizePlainString(req.query.dateKey, 16) || getTodayDateKey();

    const apps = await AppUsageLog.find({
      parentId: req.parentId,
      deviceId,
      dateKey,
    })
      .sort({ usedMinutesToday: -1, appName: 1 })
      .lean();

    res.json({ dateKey, apps });
  } catch (err) {
    console.error('Fetch app usage error:', err);
    res.status(500).json({ error: 'Failed to load app usage logs.' });
  }
});

// PUT /api/devices/:deviceId/apps/:packageName — Toggle app block or daily screen-time limit
router.put('/:deviceId/apps/:packageName', verifyParentAuth, async (req, res) => {
  try {
    const deviceId = sanitizePlainString(req.params.deviceId, 120);
    const packageName = sanitizePlainString(req.params.packageName, 140);
    const appName = sanitizePlainString(req.body?.appName, 80) || packageName;
    const blocked =
      typeof req.body?.blocked === 'boolean' ? req.body.blocked : undefined;
    const dailyLimitMinutes = Number.isFinite(Number(req.body?.dailyLimitMinutes))
      ? Math.max(0, Math.min(1440, Number(req.body.dailyLimitMinutes)))
      : undefined;

    const device = await ChildDevice.findOne({
      parentId: req.parentId,
      deviceId,
    }).lean();
    if (!device) {
      res.status(404).json({ error: 'Child device not found.' });
      return;
    }

    const dateKey = getTodayDateKey();
    const setFields = { appName };
    if (typeof blocked === 'boolean') setFields.blocked = blocked;
    if (typeof dailyLimitMinutes === 'number') {
      setFields.dailyLimitMinutes = dailyLimitMinutes;
    }

    const updated = await AppUsageLog.findOneAndUpdate(
      { parentId: req.parentId, deviceId, packageName, dateKey },
      {
        $set: setFields,
        $setOnInsert: {
          groupId: device.groupId,
          category: sanitizePlainString(req.body?.category, 24) || 'social',
          usedMinutesToday: 0,
        },
      },
      { upsert: true, new: true },
    );

    const io = req.app.get('io');
    let childAck = null;
    if (io) {
      childAck = await dispatchCommandWithAck(io, {
        parentId: req.parentId,
        deviceId,
        command: 'BLOCK_APP',
        payload: {
          packageName,
          appName: updated.appName,
          blocked: updated.blocked,
          dailyLimitMinutes: updated.dailyLimitMinutes,
        },
      });
    }

    res.json({ app: updated, childAck });
  } catch (err) {
    console.error('Update app rule error:', err);
    res.status(500).json({ error: 'Failed to update app rule.' });
  }
});

// POST /api/devices/apps/sync — Child UsageStatsManager daily screen-time sync
router.post('/apps/sync', verifyChildDeviceAuth, async (req, res) => {
  try {
    const { deviceId, parentId, groupId } = req.childAuth;
    const entries = Array.isArray(req.body?.apps) ? req.body.apps.slice(0, 150) : [];
    const dateKey = getTodayDateKey();

    if (entries.length === 0) {
      res.status(400).json({ error: 'apps array is required.' });
      return;
    }

    const ops = [];
    for (const entry of entries) {
      const packageName = sanitizePlainString(entry.packageName, 140);
      const appName = sanitizePlainString(entry.appName, 80) || packageName;
      if (!packageName) continue;

      ops.push({
        updateOne: {
          filter: { parentId, deviceId, packageName, dateKey },
          update: {
            $set: {
              appName,
              usedMinutesToday: Math.max(0, Math.min(1440, Number(entry.usedMinutesToday) || 0)),
              lastUsedAt: entry.lastUsedAt ? new Date(entry.lastUsedAt) : new Date(),
            },
            $setOnInsert: {
              groupId,
              category: sanitizePlainString(entry.category, 24) || 'other',
              blocked: false,
              dailyLimitMinutes: 60,
            },
          },
          upsert: true,
        },
      });
    }

    if (ops.length > 0) {
      await AppUsageLog.bulkWrite(ops, { ordered: false });
    }

    const currentRules = await AppUsageLog.find({
      parentId,
      deviceId,
      dateKey,
    }).lean();

    res.json({ synced: ops.length, rules: currentRules });
  } catch (err) {
    console.error('UsageStats sync error:', err);
    res.status(500).json({ error: 'Failed to sync app usage.' });
  }
});

// POST /api/devices/verify-pin — Child settings verify Parent PIN locally via server hash
router.post('/verify-pin', verifyChildDeviceAuth, async (req, res) => {
  try {
    const { deviceId, parentId } = req.childAuth;
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';

    const device = await ChildDevice.findOne({ parentId, deviceId })
      .select('parentPinHash')
      .lean();
    if (!device || !device.parentPinHash) {
      res.status(400).json({ error: 'Parent PIN not configured for this device.' });
      return;
    }

    const valid = await bcrypt.compare(pin, device.parentPinHash);
    if (!valid) {
      res.status(403).json({ valid: false, error: 'Incorrect Parent PIN.' });
      return;
    }
    res.json({ valid: true });
  } catch (err) {
    console.error('Verify PIN error:', err);
    res.status(500).json({ error: 'PIN verification failed.' });
  }
});

export default router;
