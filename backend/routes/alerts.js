import express from 'express';
import mongoose from 'mongoose';
import { sendFcmPush } from '../config/firebase.js';
import {
  isSafeObjectId,
  parseCursorQuery,
  sanitizePlainString,
  verifyChildDeviceAuth,
  verifyParentAuth,
} from '../middleware/auth.js';
import {
  ChildDevice,
  GeofenceRule,
  LocationLog,
  NotificationAlert,
  ParentUser,
} from '../models/index.js';
import { evaluatePointAgainstGeofences } from '../services/riskAndPolicyService.js';

const router = express.Router();

// GET /api/alerts — Unified Safety Alert Center feed across 100+ child profiles
router.get('/', verifyParentAuth, async (req, res) => {
  try {
    const { limit, beforeDate } = parseCursorQuery(req.query);
    const deviceId = sanitizePlainString(req.query.deviceId, 120);
    const severity = sanitizePlainString(req.query.severity, 20);
    const category = sanitizePlainString(req.query.category, 32);
    const acknowledged = req.query.acknowledged;

    const query = { parentId: new mongoose.Types.ObjectId(req.parentId) };
    if (deviceId) query.deviceId = deviceId;
    if (['critical', 'high', 'medium'].includes(severity)) query.severity = severity;
    if (category) query.category = category;
    if (acknowledged === 'false') query.acknowledged = false;
    else if (acknowledged === 'true') query.acknowledged = true;
    if (beforeDate) query.timestamp = { $lt: beforeDate };

    const alerts = await NotificationAlert.find(query)
      .sort({ timestamp: -1 })
      .limit(limit)
      .lean();

    const nextCursor =
      alerts.length === limit
        ? alerts[alerts.length - 1].timestamp.toISOString()
        : null;

    res.json({ alerts, nextCursor });
  } catch (err) {
    console.error('Unified alerts error:', err);
    res.status(500).json({ error: 'Failed to load alerts.' });
  }
});

// POST /api/alerts — Child NotificationListenerService sends ONLY flagged alerts
router.post('/', verifyChildDeviceAuth, async (req, res) => {
  try {
    const { deviceId, parentId, groupId } = req.childAuth;
    const category = sanitizePlainString(req.body?.category, 32);
    const allowedCategories = [
      'drugs_substance',
      'smuggling',
      'weapons',
      'danger',
      'geofence',
      'tamper',
      'screen_limit',
    ];
    if (!allowedCategories.includes(category)) {
      res.status(400).json({ error: 'Invalid alert category.' });
      return;
    }

    const device = await ChildDevice.findOne({ parentId, deviceId });
    const alert = await NotificationAlert.create({
      parentId,
      deviceId,
      groupId,
      childName: device?.childName || deviceId,
      sourceType:
        req.body?.sourceType === 'tamper'
          ? 'tamper'
          : req.body?.sourceType === 'geofence_breach'
            ? 'geofence_breach'
            : req.body?.sourceType === 'screen_limit'
              ? 'screen_limit'
              : 'notification_keyword',
      appName: sanitizePlainString(req.body?.appName, 80) || 'Social App',
      packageName: sanitizePlainString(req.body?.packageName, 140),
      category,
      severity: ['critical', 'high', 'medium'].includes(req.body?.severity)
        ? req.body.severity
        : 'high',
      matchedKeyword: sanitizePlainString(req.body?.matchedKeyword, 80),
      snippet: sanitizePlainString(req.body?.snippet, 550) || 'Flagged safety keyword',
      senderLabel: sanitizePlainString(req.body?.senderLabel, 80) || 'Unknown',
      timestamp: req.body?.timestamp ? new Date(req.body.timestamp) : new Date(),
    });

    if (device) {
      device.activeAlertCount += 1;
      await device.save();
    }

    const io = req.app.get('io');
    if (io) {
      io.to(`parent_${parentId}`).emit('alert:new', { alert });
    }

    const parent = await ParentUser.findById(parentId).select('fcmTokens').lean();
    if (parent?.fcmTokens?.length) {
      await sendFcmPush(
        parent.fcmTokens,
        {
          title: `${alert.severity.toUpperCase()} Alert · ${alert.childName}`,
          body: `${alert.appName}: ${alert.snippet}`,
        },
        { alertId: String(alert._id), deviceId, category },
      );
    }

    res.status(201).json({ alert });
  } catch (err) {
    console.error('Post alert error:', err);
    res.status(500).json({ error: 'Failed to store notification alert.' });
  }
});

// PATCH /api/alerts/:alertId/ack — Acknowledge alert
router.patch('/:alertId/ack', verifyParentAuth, async (req, res) => {
  try {
    if (!isSafeObjectId(req.params.alertId)) {
      res.status(400).json({ error: 'Invalid alertId.' });
      return;
    }

    const alert = await NotificationAlert.findOneAndUpdate(
      { _id: req.params.alertId, parentId: req.parentId, acknowledged: false },
      { $set: { acknowledged: true, acknowledgedAt: new Date() } },
      { new: true },
    );

    if (!alert) {
      res.status(404).json({ error: 'Alert not found or already acknowledged.' });
      return;
    }

    await ChildDevice.updateOne(
      { parentId: req.parentId, deviceId: alert.deviceId, activeAlertCount: { $gt: 0 } },
      { $inc: { activeAlertCount: -1 } },
    );

    res.json({ alert });
  } catch (err) {
    console.error('Ack alert error:', err);
    res.status(500).json({ error: 'Failed to acknowledge alert.' });
  }
});

// POST /api/alerts/locations/batch — HTTP fallback for throttled GPS batches
router.post('/locations/batch', verifyChildDeviceAuth, async (req, res) => {
  try {
    const { deviceId, parentId, groupId } = req.childAuth;
    const rawPoints = Array.isArray(req.body?.points) ? req.body.points.slice(0, 100) : [];
    if (rawPoints.length === 0) {
      res.status(400).json({ error: 'points array is required.' });
      return;
    }

    const geofences = await GeofenceRule.find({
      parentId,
      active: true,
      $or: [
        { groupId },
        { deviceIds: deviceId },
        { groupId: null, deviceIds: { $size: 0 } },
      ],
    }).lean();

    const docs = [];
    for (const pt of rawPoints) {
      const lat = Number(pt.lat);
      const lng = Number(pt.lng);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        continue;
      }
      const evaluation = evaluatePointAgainstGeofences(lat, lng, geofences);
      docs.push({
        parentId,
        deviceId,
        lat,
        lng,
        accuracy: Number(pt.accuracy) || 10,
        speed: Number(pt.speed) || 0,
        batteryPercent: Number.isFinite(Number(pt.batteryPercent))
          ? Math.max(0, Math.min(100, Number(pt.batteryPercent)))
          : undefined,
        isCharging: Boolean(pt.isCharging),
        zoneStatus: evaluation.zoneStatus,
        zoneName: evaluation.zoneName,
        timestamp: pt.timestamp ? new Date(pt.timestamp) : new Date(),
      });
    }

    if (docs.length === 0) {
      res.status(400).json({ error: 'No valid GPS coordinates provided.' });
      return;
    }

    await LocationLog.insertMany(docs, { ordered: false });
    const latest = docs[docs.length - 1];

    await ChildDevice.updateOne(
      { parentId, deviceId },
      {
        $set: {
          status: 'online',
          lastSeenAt: new Date(),
          lastLocation: {
            lat: latest.lat,
            lng: latest.lng,
            accuracy: latest.accuracy,
            speed: latest.speed,
            zoneStatus: latest.zoneStatus,
            zoneName: latest.zoneName,
            timestamp: latest.timestamp,
          },
        },
      },
    );

    res.json({ inserted: docs.length, latest });
  } catch (err) {
    console.error('Location batch error:', err);
    res.status(500).json({ error: 'Failed to store GPS batch.' });
  }
});

// GET /api/alerts/locations/:deviceId — Cursor-paginated route playback history
router.get('/locations/:deviceId', verifyParentAuth, async (req, res) => {
  try {
    const deviceId = sanitizePlainString(req.params.deviceId, 120);
    const { limit, beforeDate } = parseCursorQuery(req.query);

    const query = { parentId: req.parentId, deviceId };
    if (beforeDate) query.timestamp = { $lt: beforeDate };

    const logs = await LocationLog.find(query)
      .sort({ timestamp: -1 })
      .limit(limit)
      .lean();

    const nextCursor =
      logs.length === limit ? logs[logs.length - 1].timestamp.toISOString() : null;

    res.json({ logs, nextCursor });
  } catch (err) {
    console.error('Route playback error:', err);
    res.status(500).json({ error: 'Failed to load route history.' });
  }
});

export default router;
