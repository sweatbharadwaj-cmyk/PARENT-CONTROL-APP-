import express from 'express';
import {
  isSafeObjectId,
  sanitizePlainString,
  verifyParentAuth,
} from '../middleware/auth.js';
import { GeofenceRule } from '../models/index.js';

const router = express.Router();

// GET /api/geofences
router.get('/', verifyParentAuth, async (req, res) => {
  try {
    const geofences = await GeofenceRule.find({ parentId: req.parentId })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ geofences });
  } catch (err) {
    console.error('List geofences error:', err);
    res.status(500).json({ error: 'Failed to load geofence rules.' });
  }
});

// POST /api/geofences
router.post('/', verifyParentAuth, async (req, res) => {
  try {
    const name = sanitizePlainString(req.body?.name, 100);
    const zoneType = req.body?.zoneType === 'restricted' ? 'restricted' : 'safe';
    const lat = Number(req.body?.center?.lat);
    const lng = Number(req.body?.center?.lng);
    const radiusMeters = Math.max(
      50,
      Math.min(25000, Number(req.body?.radiusMeters) || 300),
    );
    const groupId = isSafeObjectId(req.body?.groupId) ? req.body.groupId : null;
    const deviceIds = Array.isArray(req.body?.deviceIds)
      ? req.body.deviceIds.map((d) => sanitizePlainString(d, 120)).filter(Boolean)
      : [];

    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      res.status(400).json({
        error: 'Valid name and center {lat, lng} are required.',
      });
      return;
    }

    const geofence = await GeofenceRule.create({
      parentId: req.parentId,
      groupId,
      deviceIds,
      name,
      zoneType,
      center: { lat, lng },
      radiusMeters,
      notifyOnEntry: req.body?.notifyOnEntry !== false,
      notifyOnExit: req.body?.notifyOnExit !== false,
    });

    const io = req.app.get('io');
    if (io) {
      if (groupId) {
        io.to(`group_${groupId}`).emit('SYNC_POLICIES', { geofence });
      } else {
        for (const id of deviceIds) {
          io.to(`child_${id}`).emit('SYNC_POLICIES', { geofence });
        }
      }
    }

    res.status(201).json({ geofence });
  } catch (err) {
    console.error('Create geofence error:', err);
    res.status(500).json({ error: 'Failed to create geofence rule.' });
  }
});

// PUT /api/geofences/:id
router.put('/:id', verifyParentAuth, async (req, res) => {
  try {
    if (!isSafeObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid geofence id.' });
      return;
    }

    const updates = {};
    if (typeof req.body?.name === 'string' && req.body.name.trim()) {
      updates.name = sanitizePlainString(req.body.name, 100);
    }
    if (req.body?.zoneType === 'safe' || req.body?.zoneType === 'restricted') {
      updates.zoneType = req.body.zoneType;
    }
    if (Number.isFinite(Number(req.body?.radiusMeters))) {
      updates.radiusMeters = Math.max(
        50,
        Math.min(25000, Number(req.body.radiusMeters)),
      );
    }
    if (typeof req.body?.active === 'boolean') {
      updates.active = req.body.active;
    }

    const geofence = await GeofenceRule.findOneAndUpdate(
      { _id: req.params.id, parentId: req.parentId },
      { $set: updates },
      { new: true },
    );

    if (!geofence) {
      res.status(404).json({ error: 'Geofence rule not found.' });
      return;
    }

    res.json({ geofence });
  } catch (err) {
    console.error('Update geofence error:', err);
    res.status(500).json({ error: 'Failed to update geofence rule.' });
  }
});

// DELETE /api/geofences/:id
router.delete('/:id', verifyParentAuth, async (req, res) => {
  try {
    if (!isSafeObjectId(req.params.id)) {
      res.status(400).json({ error: 'Invalid geofence id.' });
      return;
    }
    const result = await GeofenceRule.deleteOne({
      _id: req.params.id,
      parentId: req.parentId,
    });
    if (result.deletedCount === 0) {
      res.status(404).json({ error: 'Geofence rule not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete geofence error:', err);
    res.status(500).json({ error: 'Failed to delete geofence rule.' });
  }
});

export default router;
