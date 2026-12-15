import express from 'express';
import { sendFcmPush } from '../config/firebase.js';
import {
  isSafeObjectId,
  sanitizePlainString,
  verifyParentAuth,
} from '../middleware/auth.js';
import {
  AppUsageLog,
  ChildDevice,
  GeofenceRule,
  getTodayDateKey,
} from '../models/index.js';

const router = express.Router();

// POST /api/policies/bulk-apply — Push App Blocks, Lock, Geofences, or Keyword Dictionaries across 100+ devices
router.post('/bulk-apply', verifyParentAuth, async (req, res) => {
  try {
    const parentId = req.parentId;
    const scope = sanitizePlainString(req.body?.scope, 20) || 'selected';
    const groupId = isSafeObjectId(req.body?.groupId) ? req.body.groupId : null;
    const requestedDeviceIds = Array.isArray(req.body?.deviceIds)
      ? req.body.deviceIds.map((id) => sanitizePlainString(id, 120)).filter(Boolean)
      : [];

    const deviceQuery = { parentId, isPaired: true };
    if (scope === 'group') {
      if (!groupId) {
        res.status(400).json({ error: 'groupId is required when scope=group.' });
        return;
      }
      deviceQuery.groupId = groupId;
    } else if (scope === 'selected') {
      if (requestedDeviceIds.length === 0) {
        res.status(400).json({ error: 'deviceIds array is required when scope=selected.' });
        return;
      }
      deviceQuery.deviceId = { $in: requestedDeviceIds };
    }

    const targets = await ChildDevice.find(deviceQuery)
      .select('deviceId groupId fcmToken')
      .lean();

    if (targets.length === 0) {
      res.status(404).json({ error: 'No matching target devices found.' });
      return;
    }

    const targetIds = targets.map((t) => t.deviceId);
    const {
      isLocked,
      lockMessage,
      appRules,
      blockedDomains,
      keywordDictionary,
      geofence,
    } = req.body || {};

    const deviceSet = {};
    if (typeof isLocked === 'boolean') {
      deviceSet.isLocked = isLocked;
      if (typeof lockMessage === 'string' && lockMessage.trim()) {
        deviceSet.lockMessage = sanitizePlainString(lockMessage, 200);
      }
    }
    if (Array.isArray(blockedDomains)) {
      deviceSet.blockedDomains = blockedDomains
        .map((d) => sanitizePlainString(d, 160).toLowerCase())
        .filter(Boolean);
    }
    if (Array.isArray(keywordDictionary)) {
      deviceSet.keywordDictionary = keywordDictionary
        .map((k) => sanitizePlainString(k, 60).toLowerCase())
        .filter(Boolean);
    }

    if (Object.keys(deviceSet).length > 0) {
      await ChildDevice.updateMany(
        { parentId, deviceId: { $in: targetIds } },
        { $set: deviceSet },
      );
    }

    if (Array.isArray(appRules) && appRules.length > 0) {
      const dateKey = getTodayDateKey();
      const bulkOps = [];
      for (const dev of targets) {
        for (const rule of appRules) {
          const packageName = sanitizePlainString(rule.packageName, 140);
          const appName = sanitizePlainString(rule.appName, 80) || packageName;
          if (!packageName) continue;
          bulkOps.push({
            updateOne: {
              filter: { parentId, deviceId: dev.deviceId, packageName, dateKey },
              update: {
                $set: {
                  groupId: dev.groupId,
                  appName,
                  category: rule.category || 'other',
                  blocked: Boolean(rule.blocked),
                  dailyLimitMinutes: Math.max(
                    0,
                    Math.min(1440, Number(rule.dailyLimitMinutes ?? 60)),
                  ),
                  safeSearchEnabled: rule.safeSearchEnabled !== false,
                },
              },
              upsert: true,
            },
          });
        }
      }
      if (bulkOps.length > 0) {
        await AppUsageLog.bulkWrite(bulkOps, { ordered: false });
      }
    }

    let createdGeofence = null;
    if (geofence && geofence.name && geofence.center) {
      createdGeofence = await GeofenceRule.create({
        parentId,
        groupId: scope === 'group' ? groupId : null,
        deviceIds: scope === 'group' ? [] : targetIds,
        name: sanitizePlainString(geofence.name, 100),
        zoneType: geofence.zoneType === 'restricted' ? 'restricted' : 'safe',
        center: {
          lat: Number(geofence.center.lat),
          lng: Number(geofence.center.lng),
        },
        radiusMeters: Math.max(
          50,
          Math.min(25000, Number(geofence.radiusMeters) || 300),
        ),
      });
    }

    const io = req.app.get('io');
    const policyPayload = {
      ...deviceSet,
      appRules: Array.isArray(appRules) ? appRules : undefined,
      geofence: createdGeofence,
    };

    if (io) {
      if (scope === 'group' && groupId) {
        io.to(`group_${groupId}`).emit('UPDATE_BLOCK_LIST', policyPayload);
        if (typeof isLocked === 'boolean') {
          io.to(`group_${groupId}`).emit(
            isLocked ? 'device:lock' : 'device:unlock',
            { lockMessage: deviceSet.lockMessage },
          );
        }
      } else {
        for (const id of targetIds) {
          io.to(`child_${id}`).emit('UPDATE_BLOCK_LIST', policyPayload);
          if (typeof isLocked === 'boolean') {
            io.to(`child_${id}`).emit(
              isLocked ? 'device:lock' : 'device:unlock',
              { lockMessage: deviceSet.lockMessage },
            );
          }
        }
      }
    }

    const fcmTokens = targets.map((t) => t.fcmToken).filter(Boolean);
    if (fcmTokens.length > 0) {
      await sendFcmPush(
        fcmTokens,
        {
          title: 'GuardianShield Policy Update',
          body: 'Updated safety rules applied by Parent.',
        },
        {
          action:
            typeof isLocked === 'boolean'
              ? isLocked
                ? 'LOCK_DEVICE'
                : 'UNLOCK_DEVICE'
              : 'SYNC_POLICIES',
        },
      );
    }

    res.json({
      appliedCount: targetIds.length,
      deviceIds: targetIds,
      geofence: createdGeofence,
    });
  } catch (err) {
    console.error('Bulk policy error:', err);
    res.status(500).json({ error: 'Failed to execute bulk policy update.' });
  }
});

export default router;
