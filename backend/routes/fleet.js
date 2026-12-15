import bcrypt from 'bcryptjs';
import express from 'express';
import mongoose from 'mongoose';
import {
  isSafeObjectId,
  sanitizePlainString,
  signChildDeviceToken,
  verifyParentAuth,
} from '../middleware/auth.js';
import {
  AppUsageLog,
  ChildDevice,
  ChildGroup,
  GeofenceRule,
  NotificationAlert,
  getTodayDateKey,
} from '../models/index.js';
import { generateSixDigitCode } from '../services/riskAndPolicyService.js';

const router = express.Router();

// GET /api/fleet — Searchable, filterable, paginated list for 100–500+ profiles
router.get('/', verifyParentAuth, async (req, res) => {
  try {
    const search = sanitizePlainString(req.query.search, 80);
    const filter = sanitizePlainString(req.query.filter, 32) || 'all';
    const groupId = sanitizePlainString(req.query.groupId, 48);
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 50));

    const query = {
      parentId: new mongoose.Types.ObjectId(req.parentId),
      isPaired: true,
    };

    if (groupId && isSafeObjectId(groupId)) {
      query.groupId = new mongoose.Types.ObjectId(groupId);
    }

    if (filter === 'online') query.status = 'online';
    else if (filter === 'offline') query.status = 'offline';
    else if (filter === 'high-risk') query.activeAlertCount = { $gt: 0 };
    else if (filter === 'low-battery') query.batteryPercent = { $lte: 20 };

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      query.$or = [
        { childName: regex },
        { phoneNumber: regex },
        { deviceId: regex },
      ];
    }

    const [devices, total, summaryAgg] = await Promise.all([
      ChildDevice.find(query)
        .select('-parentPinHash')
        .sort({ activeAlertCount: -1, status: -1, lastSeenAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ChildDevice.countDocuments(query),
      ChildDevice.aggregate([
        {
          $match: {
            parentId: new mongoose.Types.ObjectId(req.parentId),
            isPaired: true,
          },
        },
        {
          $group: {
            _id: null,
            totalDevices: { $sum: 1 },
            onlineCount: { $sum: { $cond: [{ $eq: ['$status', 'online'] }, 1, 0] } },
            highRiskCount: {
              $sum: { $cond: [{ $gt: ['$activeAlertCount', 0] }, 1, 0] },
            },
            lowBatteryCount: {
              $sum: { $cond: [{ $lte: ['$batteryPercent', 20] }, 1, 0] },
            },
          },
        },
      ]),
    ]);

    const summary = summaryAgg[0] || {
      totalDevices: 0,
      onlineCount: 0,
      highRiskCount: 0,
      lowBatteryCount: 0,
    };

    res.json({
      devices,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      summary,
    });
  } catch (err) {
    console.error('Fleet query error:', err);
    res.status(500).json({ error: 'Failed to load fleet profiles.' });
  }
});

// GET /api/fleet/groups — List child groups with live device counts
router.get('/groups', verifyParentAuth, async (req, res) => {
  try {
    const parentObjId = new mongoose.Types.ObjectId(req.parentId);
    const [groups, counts] = await Promise.all([
      ChildGroup.find({ parentId: parentObjId }).sort({ name: 1 }).lean(),
      ChildDevice.aggregate([
        { $match: { parentId: parentObjId, isPaired: true, groupId: { $ne: null } } },
        { $group: { _id: '$groupId', count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
    res.json({
      groups: groups.map((g) => ({
        ...g,
        deviceCount: countMap.get(String(g._id)) || 0,
      })),
    });
  } catch (err) {
    console.error('Groups list error:', err);
    res.status(500).json({ error: 'Failed to load child groups.' });
  }
});

// POST /api/fleet/groups — Create group with Master Group Pairing Code
router.post('/groups', verifyParentAuth, async (req, res) => {
  try {
    const name = sanitizePlainString(req.body?.name, 80);
    const tagColor = sanitizePlainString(req.body?.tagColor, 20) || '#1d4ed8';
    const description = sanitizePlainString(req.body?.description, 240);

    if (!name) {
      res.status(400).json({ error: 'Group name is required.' });
      return;
    }

    const masterPairingCode = `GRP-${generateSixDigitCode()}`;
    const group = await ChildGroup.create({
      parentId: req.parentId,
      name,
      tagColor,
      description,
      masterPairingCode,
    });

    res.status(201).json({ group });
  } catch (err) {
    console.error('Group creation error:', err);
    res.status(500).json({ error: 'Failed to create group.' });
  }
});

// GET /api/fleet/:deviceId — Full single child profile with AppUsageLogs, Alerts, and Geofences
router.get('/:deviceId', verifyParentAuth, async (req, res) => {
  try {
    const deviceId = sanitizePlainString(req.params.deviceId, 120);
    const device = await ChildDevice.findOne({
      parentId: req.parentId,
      deviceId,
    })
      .select('-parentPinHash')
      .lean();

    if (!device) {
      res.status(404).json({ error: 'Child device not found.' });
      return;
    }

    const dateKey = getTodayDateKey();
    const [appUsage, recentAlerts, geofences] = await Promise.all([
      AppUsageLog.find({ parentId: req.parentId, deviceId, dateKey })
        .sort({ usedMinutesToday: -1 })
        .lean(),
      NotificationAlert.find({ parentId: req.parentId, deviceId })
        .sort({ timestamp: -1 })
        .limit(20)
        .lean(),
      GeofenceRule.find({
        parentId: req.parentId,
        active: true,
        $or: [
          { groupId: device.groupId },
          { deviceIds: deviceId },
          { groupId: null, deviceIds: { $size: 0 } },
        ],
      }).lean(),
    ]);

    res.json({ device, appUsage, recentAlerts, geofences });
  } catch (err) {
    console.error('Device detail error:', err);
    res.status(500).json({ error: 'Failed to load child profile.' });
  }
});

// POST /api/fleet/:deviceId/pin — Set Parent PIN for Child Device Settings Protection
router.post('/:deviceId/pin', verifyParentAuth, async (req, res) => {
  try {
    const deviceId = sanitizePlainString(req.params.deviceId, 120);
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (!/^\d{4,6}$/.test(pin)) {
      res.status(400).json({ error: 'PIN must be 4 to 6 digits.' });
      return;
    }

    const parentPinHash = await bcrypt.hash(pin, 10);
    const device = await ChildDevice.findOneAndUpdate(
      { parentId: req.parentId, deviceId },
      { $set: { parentPinHash } },
      { new: true },
    ).select('deviceId');

    if (!device) {
      res.status(404).json({ error: 'Child device not found.' });
      return;
    }

    const io = req.app.get('io');
    if (io) {
      io.to(`child_${deviceId}`).emit('device:pin_updated', {
        updatedAt: Date.now(),
      });
    }

    res.json({ ok: true, deviceId });
  } catch (err) {
    console.error('Set PIN error:', err);
    res.status(500).json({ error: 'Failed to update Parent PIN.' });
  }
});

// POST /api/fleet/pair/init — Generate Individual 6-Digit OTP Pairing Slot
router.post('/pair/init', verifyParentAuth, async (req, res) => {
  try {
    const childName = sanitizePlainString(req.body?.childName, 100);
    const age = Number(req.body?.age) || 13;
    const phoneNumber = sanitizePlainString(req.body?.phoneNumber, 30);
    const groupId = isSafeObjectId(req.body?.groupId) ? req.body.groupId : null;

    if (!childName) {
      res.status(400).json({ error: 'childName is required.' });
      return;
    }

    const pairingCode = generateSixDigitCode();
    const pendingDeviceId = `pending_${Date.now()}_${generateSixDigitCode()}`;
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    const device = await ChildDevice.create({
      parentId: req.parentId,
      groupId,
      childName,
      age: Math.max(3, Math.min(21, age)),
      phoneNumber,
      deviceId: pendingDeviceId,
      pairingCode,
      pairingExpiresAt: expiresAt,
      isPaired: false,
    });

    res.status(201).json({
      deviceId: device.deviceId,
      pairingCode,
      expiresAt,
    });
  } catch (err) {
    console.error('Pair init error:', err);
    res.status(500).json({ error: 'Failed to generate pairing code.' });
  }
});

// POST /api/fleet/pair/complete — Child pairs via Individual OTP OR Master Group Code
router.post('/pair/complete', async (req, res) => {
  try {
    const code = sanitizePlainString(req.body?.pairingCode, 20).toUpperCase();
    const deviceId = sanitizePlainString(req.body?.deviceId, 120);
    const childName = sanitizePlainString(req.body?.childName, 100);
    const phoneNumber = sanitizePlainString(req.body?.phoneNumber, 30);
    const deviceModel =
      sanitizePlainString(req.body?.deviceModel, 80) || 'Android Device';
    const androidVersion =
      sanitizePlainString(req.body?.androidVersion, 20) || '14';
    const fcmToken = sanitizePlainString(req.body?.fcmToken, 400);

    if (!code || !deviceId) {
      res.status(400).json({ error: 'pairingCode and deviceId are required.' });
      return;
    }

    let device = null;

    if (code.startsWith('GRP-')) {
      const group = await ChildGroup.findOne({
        masterPairingCode: code,
        masterPairingEnabled: true,
      });
      if (!group) {
        res.status(404).json({ error: 'Invalid or disabled Master Group Code.' });
        return;
      }

      device = await ChildDevice.findOneAndUpdate(
        { deviceId },
        {
          parentId: group.parentId,
          groupId: group._id,
          childName: childName || `Child (${deviceId.slice(-4)})`,
          phoneNumber,
          deviceModel,
          androidVersion,
          fcmToken,
          isPaired: true,
          status: 'online',
          lastSeenAt: new Date(),
          keywordDictionary: group.keywordDictionary,
          blockedDomains: group.blockedDomains,
        },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );
    } else {
      const pending = await ChildDevice.findOne({
        pairingCode: code,
        isPaired: false,
        pairingExpiresAt: { $gt: new Date() },
      });
      if (!pending) {
        res.status(404).json({ error: 'Invalid or expired 6-digit pairing OTP.' });
        return;
      }

      pending.deviceId = deviceId;
      if (childName) pending.childName = childName;
      if (phoneNumber) pending.phoneNumber = phoneNumber;
      pending.deviceModel = deviceModel;
      pending.androidVersion = androidVersion;
      pending.fcmToken = fcmToken;
      pending.isPaired = true;
      pending.pairingCode = undefined;
      pending.pairingExpiresAt = null;
      pending.status = 'online';
      pending.lastSeenAt = new Date();
      device = await pending.save();
    }

    const dateKey = getTodayDateKey();
    const [appRules, geofences] = await Promise.all([
      AppUsageLog.find({
        parentId: device.parentId,
        deviceId: device.deviceId,
        dateKey,
      }).lean(),
      GeofenceRule.find({
        parentId: device.parentId,
        active: true,
        $or: [
          { groupId: device.groupId },
          { deviceIds: device.deviceId },
          { groupId: null, deviceIds: { $size: 0 } },
        ],
      }).lean(),
    ]);

    const childToken = signChildDeviceToken(device);

    const io = req.app.get('io');
    if (io) {
      io.to(`parent_${device.parentId}`).emit('fleet:device_paired', { device });
    }

    res.json({
      childToken,
      device,
      policies: {
        appRules,
        geofences,
        blockedDomains: device.blockedDomains,
        keywordDictionary: device.keywordDictionary,
      },
    });
  } catch (err) {
    console.error('Pair complete error:', err);
    res.status(500).json({ error: 'Device pairing failed.' });
  }
});

export default router;
