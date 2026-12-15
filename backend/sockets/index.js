import { sendFcmPush } from '../config/firebase.js';
import {
  isSafeObjectId,
  sanitizePlainString,
  verifyAccessJwt,
} from '../middleware/auth.js';
import {
  AppUsageLog,
  ChildDevice,
  GeofenceRule,
  LocationLog,
  NotificationAlert,
  ParentUser,
  getTodayDateKey,
} from '../models/index.js';
import { evaluatePointAgainstGeofences } from '../services/riskAndPolicyService.js';

const MAX_QUAD_STREAMS_PER_PARENT = 4;
const IDLE_STREAM_TIMEOUT_MS = 5 * 60 * 1000;
const DEFAULT_ACK_TIMEOUT_MS = 8000;

const activeStreamsByParent = new Map();

function registerActiveStream(io, parentId, deviceId) {
  let streams = activeStreamsByParent.get(parentId);
  if (!streams) {
    streams = new Map();
    activeStreamsByParent.set(parentId, streams);
  }

  if (!streams.has(deviceId) && streams.size >= MAX_QUAD_STREAMS_PER_PARENT) {
    const oldestDeviceId = streams.keys().next().value;
    if (oldestDeviceId) {
      clearActiveStream(parentId, oldestDeviceId);
      io.to(`child_${oldestDeviceId}`).emit('STOP_CAST', {
        reason: 'quad_limit_reached',
      });
      io.to(`parent_${parentId}`).emit('cast:stopped', {
        deviceId: oldestDeviceId,
        reason: 'quad_limit_reached',
      });
    }
  }

  const prevTimer = streams.get(deviceId);
  if (prevTimer) clearTimeout(prevTimer);

  const timeout = setTimeout(() => {
    clearActiveStream(parentId, deviceId);
    io.to(`child_${deviceId}`).emit('STOP_CAST', { reason: 'idle_timeout' });
    io.to(`parent_${parentId}`).emit('cast:stopped', {
      deviceId,
      reason: 'idle_timeout',
    });
  }, IDLE_STREAM_TIMEOUT_MS);

  streams.set(deviceId, timeout);
}

function clearActiveStream(parentId, deviceId) {
  const streams = activeStreamsByParent.get(parentId);
  if (!streams) return;
  const timer = streams.get(deviceId);
  if (timer) clearTimeout(timer);
  streams.delete(deviceId);
  if (streams.size === 0) activeStreamsByParent.delete(parentId);
}

const COMMAND_TO_SOCKET_EVENT = {
  LOCK_DEVICE: 'device:lock',
  UNLOCK_DEVICE: 'device:unlock',
  RING_ALARM: 'device:ring',
  STOP_ALARM: 'device:stop_ring',
  BLOCK_APP: 'app:block',
  START_CAST: 'START_CAST',
  STOP_CAST: 'STOP_CAST',
  TAKE_SCREENSHOT: 'TAKE_SCREENSHOT',
};

/**
 * Emits a parental command to child_<deviceId>, waits for Child execution ACK,
 * and persists confirmed state to MongoDB ONLY after the child executes it.
 */
export async function dispatchCommandWithAck(
  io,
  { parentId, deviceId, command, payload = {}, timeoutMs = DEFAULT_ACK_TIMEOUT_MS },
) {
  const socketEvent = COMMAND_TO_SOCKET_EVENT[command];
  if (!socketEvent) {
    return { ok: false, statusCode: 400, error: `Unsupported command: ${command}` };
  }

  const device = await ChildDevice.findOne({ parentId, deviceId });
  if (!device) {
    return { ok: false, statusCode: 404, error: 'Child device not found.' };
  }

  const childSockets = await io.in(`child_${deviceId}`).fetchSockets();
  if (childSockets.length === 0) {
    // Device offline — send high-priority FCM wake-up without falsely returning ACK
    if (device.fcmToken) {
      await sendFcmPush(
        device.fcmToken,
        {
          title: 'GuardianShield Command',
          body: `${command} queued for execution`,
        },
        {
          action: command,
          deviceId,
          packageName: payload.packageName || '',
        },
      );
    }
    return {
      ok: false,
      statusCode: 409,
      offline: true,
      queuedViaFcm: Boolean(device.fcmToken),
      error: 'Child device is currently offline; cannot confirm real-time ACK.',
    };
  }

  try {
    const targetSocket = childSockets[0];
    const ackResponse = await targetSocket.timeout(timeoutMs).emitWithAck(socketEvent, {
      command,
      ...payload,
      issuedBy: parentId,
      issuedAt: Date.now(),
    });

    if (!ackResponse || ackResponse.executed !== true) {
      return {
        ok: false,
        statusCode: 502,
        error: ackResponse?.error || 'Child device declined or failed execution.',
      };
    }

    // Commit confirmed state to MongoDB only after Child ACK
    if (command === 'LOCK_DEVICE' || command === 'UNLOCK_DEVICE') {
      device.isLocked = command === 'LOCK_DEVICE';
      if (typeof payload.lockMessage === 'string' && payload.lockMessage.trim()) {
        device.lockMessage = sanitizePlainString(payload.lockMessage, 200);
      }
      await device.save();
    } else if (command === 'RING_ALARM' || command === 'STOP_ALARM') {
      device.ringingAlarm = command === 'RING_ALARM';
      await device.save();
    } else if (command === 'BLOCK_APP' && payload.packageName) {
      const dateKey = getTodayDateKey();
      await AppUsageLog.findOneAndUpdate(
        {
          parentId,
          deviceId,
          packageName: sanitizePlainString(payload.packageName, 140),
          dateKey,
        },
        {
          $set: {
            appName:
              sanitizePlainString(payload.appName, 80) ||
              sanitizePlainString(payload.packageName, 140),
            blocked: Boolean(payload.blocked),
            ...(Number.isFinite(Number(payload.dailyLimitMinutes))
              ? {
                  dailyLimitMinutes: Math.max(
                    0,
                    Math.min(1440, Number(payload.dailyLimitMinutes)),
                  ),
                }
              : {}),
          },
          $setOnInsert: {
            groupId: device.groupId,
            category: payload.category || 'social',
            usedMinutesToday: 0,
          },
        },
        { upsert: true, new: true },
      );
    } else if (command === 'START_CAST') {
      registerActiveStream(io, parentId, deviceId);
    } else if (command === 'STOP_CAST') {
      clearActiveStream(parentId, deviceId);
    }

    io.to(`parent_${parentId}`).emit('device:ack', {
      deviceId,
      command,
      ack: ackResponse,
      timestamp: new Date().toISOString(),
    });

    return {
      ok: true,
      statusCode: 200,
      executed: true,
      command,
      deviceId,
      ack: ackResponse,
    };
  } catch (err) {
    return {
      ok: false,
      statusCode: 504,
      error: `Child device ACK timeout after ${timeoutMs}ms: ${err.message}`,
    };
  }
}

export function attachSocketHandlers(io) {
  io.use((socket, next) => {
    try {
      const rawToken =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '');

      if (!rawToken || typeof rawToken !== 'string') {
        return next(new Error('Unauthorized: token missing'));
      }

      const decoded = verifyAccessJwt(rawToken.trim());
      if (decoded.role === 'parent' && isSafeObjectId(decoded.sub)) {
        socket.user = {
          role: 'parent',
          parentId: decoded.sub,
          email: decoded.email,
        };
        return next();
      }

      if (
        decoded.role === 'child' &&
        typeof decoded.sub === 'string' &&
        isSafeObjectId(decoded.parentId)
      ) {
        socket.user = {
          role: 'child',
          deviceId: decoded.sub,
          parentId: decoded.parentId,
          groupId: decoded.groupId || null,
        };
        return next();
      }

      return next(new Error('Forbidden: invalid socket role'));
    } catch {
      return next(new Error('Unauthorized: invalid token'));
    }
  });

  io.on('connection', async (socket) => {
    const user = socket.user;

    if (user.role === 'parent') {
      socket.join(`parent_${user.parentId}`);

      // Parent issues command and receives real Child execution ACK via Socket callback
      socket.on('parent:command', async (payload = {}, callback) => {
        const command = sanitizePlainString(payload.command, 40);
        const deviceId = sanitizePlainString(payload.deviceId, 120);
        const result = await dispatchCommandWithAck(io, {
          parentId: user.parentId,
          deviceId,
          command,
          payload: payload.data && typeof payload.data === 'object' ? payload.data : payload,
        });

        if (typeof callback === 'function') {
          callback(result);
        }
      });

      // WebRTC Signaling: Parent -> Child
      socket.on('webrtc:offer', async ({ deviceId, sdp }) => {
        const cleanId = sanitizePlainString(deviceId, 120);
        if (!cleanId || !sdp) return;
        const owned = await ChildDevice.exists({
          parentId: user.parentId,
          deviceId: cleanId,
        });
        if (!owned) return;
        registerActiveStream(io, user.parentId, cleanId);
        io.to(`child_${cleanId}`).emit('webrtc:offer', {
          deviceId: cleanId,
          sdp,
          parentSocketId: socket.id,
        });
      });

      socket.on('webrtc:answer', async ({ deviceId, sdp }) => {
        const cleanId = sanitizePlainString(deviceId, 120);
        if (!cleanId || !sdp) return;
        const owned = await ChildDevice.exists({
          parentId: user.parentId,
          deviceId: cleanId,
        });
        if (!owned) return;
        io.to(`child_${cleanId}`).emit('webrtc:answer', { deviceId: cleanId, sdp });
      });

      socket.on('webrtc:ice-candidate', async ({ deviceId, candidate }) => {
        const cleanId = sanitizePlainString(deviceId, 120);
        if (!cleanId || !candidate) return;
        const owned = await ChildDevice.exists({
          parentId: user.parentId,
          deviceId: cleanId,
        });
        if (!owned) return;
        io.to(`child_${cleanId}`).emit('webrtc:ice-candidate', {
          deviceId: cleanId,
          candidate,
        });
      });
    }

    if (user.role === 'child') {
      socket.join(`child_${user.deviceId}`);
      if (user.groupId) {
        socket.join(`group_${user.groupId}`);
      }

      await ChildDevice.updateOne(
        { parentId: user.parentId, deviceId: user.deviceId },
        { $set: { status: 'online', lastSeenAt: new Date() } },
      );

      io.to(`parent_${user.parentId}`).emit('child:status', {
        deviceId: user.deviceId,
        status: 'online',
        lastSeenAt: new Date().toISOString(),
      });

      /**
       * Real-time Child Telemetry Pipeline:
       * Validates JWT (already verified in io.use), persists LocationLog + ChildDevice telemetry
       * to MongoDB, checks GeofenceRule breaches, and broadcasts immediately to parent_<parentId>.
       */
      socket.on('telemetry:update', async (payload = {}, callback) => {
        try {
          const lat = Number(payload.lat);
          const lng = Number(payload.lng);
          const hasGps =
            Number.isFinite(lat) &&
            Number.isFinite(lng) &&
            lat >= -90 &&
            lat <= 90 &&
            lng >= -180 &&
            lng <= 180;

          const batteryPercent = Number.isFinite(Number(payload.batteryPercent))
            ? Math.max(0, Math.min(100, Number(payload.batteryPercent)))
            : undefined;
          const isCharging =
            typeof payload.isCharging === 'boolean' ? payload.isCharging : undefined;
          const networkType = ['5G', '4G', 'Wi-Fi', 'Offline'].includes(payload.networkType)
            ? payload.networkType
            : 'Wi-Fi';
          const activeApp = sanitizePlainString(payload.activeApp, 80);

          const device = await ChildDevice.findOne({
            parentId: user.parentId,
            deviceId: user.deviceId,
          });
          if (!device) {
            if (typeof callback === 'function') {
              callback({ ok: false, error: 'Device not registered' });
            }
            return;
          }

          const prevZoneStatus = device.lastLocation?.zoneStatus || 'unknown';
          device.status = 'online';
          device.networkType = networkType;
          device.lastSeenAt = new Date();
          if (typeof batteryPercent === 'number') device.batteryPercent = batteryPercent;
          if (typeof isCharging === 'boolean') device.isCharging = isCharging;
          if (activeApp) device.activeApp = activeApp;

          let evaluation = null;
          let locationDoc = null;

          if (hasGps) {
            const geofences = await GeofenceRule.find({
              parentId: user.parentId,
              active: true,
              $or: [
                { groupId: user.groupId },
                { deviceIds: user.deviceId },
                { groupId: null, deviceIds: { $size: 0 } },
              ],
            }).lean();

            evaluation = evaluatePointAgainstGeofences(lat, lng, geofences);
            const recordedAt = payload.timestamp ? new Date(payload.timestamp) : new Date();

            locationDoc = await LocationLog.create({
              parentId: user.parentId,
              deviceId: user.deviceId,
              lat,
              lng,
              accuracy: Number(payload.accuracy) || 10,
              speed: Number(payload.speed) || 0,
              batteryPercent: device.batteryPercent,
              isCharging: device.isCharging,
              zoneStatus: evaluation.zoneStatus,
              zoneName: evaluation.zoneName,
              timestamp: recordedAt,
            });

            device.lastLocation = {
              lat,
              lng,
              accuracy: locationDoc.accuracy,
              speed: locationDoc.speed,
              zoneStatus: evaluation.zoneStatus,
              zoneName: evaluation.zoneName,
              timestamp: recordedAt,
            };
          }

          await device.save();

          // Broadcast live telemetry immediately to Parent Dashboard room
          io.to(`parent_${user.parentId}`).emit('telemetry:broadcast', {
            deviceId: user.deviceId,
            childName: device.childName,
            status: 'online',
            batteryPercent: device.batteryPercent,
            isCharging: device.isCharging,
            networkType: device.networkType,
            activeApp: device.activeApp,
            lastSeenAt: device.lastSeenAt.toISOString(),
            location: device.lastLocation,
          });

          // Raise Geofence Breach alert on restricted entry or safe exit
          if (
            evaluation &&
            (evaluation.zoneStatus === 'restricted' ||
              (prevZoneStatus === 'safe' && evaluation.zoneStatus === 'outside'))
          ) {
            const alert = await NotificationAlert.create({
              parentId: user.parentId,
              deviceId: user.deviceId,
              groupId: user.groupId,
              childName: device.childName,
              sourceType: 'geofence_breach',
              appName: evaluation.zoneName,
              category: 'geofence',
              severity: evaluation.zoneStatus === 'restricted' ? 'critical' : 'high',
              matchedKeyword: evaluation.zoneStatus,
              snippet:
                evaluation.zoneStatus === 'restricted'
                  ? `Entered restricted area: ${evaluation.zoneName}`
                  : `Exited safe zone (${prevZoneStatus} -> outside)`,
              timestamp: new Date(),
            });

            await ChildDevice.updateOne(
              { parentId: user.parentId, deviceId: user.deviceId },
              { $inc: { activeAlertCount: 1 } },
            );

            io.to(`parent_${user.parentId}`).emit('alert:new', { alert });

            const parent = await ParentUser.findById(user.parentId)
              .select('fcmTokens')
              .lean();
            if (parent?.fcmTokens?.length) {
              await sendFcmPush(
                parent.fcmTokens,
                {
                  title: `Geofence Alert: ${device.childName}`,
                  body: alert.snippet,
                },
                { alertId: String(alert._id), deviceId: user.deviceId, category: 'geofence' },
              );
            }
          }

          if (typeof callback === 'function') {
            callback({
              ok: true,
              savedLocationId: locationDoc ? String(locationDoc._id) : null,
              zoneStatus: evaluation?.zoneStatus || device.lastLocation?.zoneStatus || 'unknown',
            });
          }
        } catch (err) {
          console.error('telemetry:update failure:', err);
          if (typeof callback === 'function') {
            callback({ ok: false, error: 'Failed to persist telemetry' });
          }
        }
      });

      // Child anti-tamper immediate relay
      socket.on('child:tamper', async (payload = {}, callback) => {
        const flag = sanitizePlainString(payload.tamperFlag, 40);
        const snippet =
          sanitizePlainString(payload.detail, 300) || `Tamper detected: ${flag}`;
        const device = await ChildDevice.findOne({
          parentId: user.parentId,
          deviceId: user.deviceId,
        });

        const alert = await NotificationAlert.create({
          parentId: user.parentId,
          deviceId: user.deviceId,
          groupId: user.groupId,
          childName: device?.childName || user.deviceId,
          sourceType: 'tamper',
          appName: 'Device Security',
          category: 'tamper',
          severity: 'critical',
          matchedKeyword: flag,
          snippet,
          timestamp: new Date(),
        });

        await ChildDevice.updateOne(
          { parentId: user.parentId, deviceId: user.deviceId },
          {
            $inc: { activeAlertCount: 1 },
            $set: { 'tamperStatus.lastTamperAt': new Date() },
          },
        );

        io.to(`parent_${user.parentId}`).emit('alert:new', { alert });
        if (typeof callback === 'function') callback({ ok: true, alertId: String(alert._id) });
      });

      // WebRTC Signaling: Child -> Parent
      socket.on('webrtc:offer', ({ sdp }) => {
        if (!sdp) return;
        registerActiveStream(io, user.parentId, user.deviceId);
        io.to(`parent_${user.parentId}`).emit('webrtc:offer', {
          deviceId: user.deviceId,
          sdp,
        });
      });

      socket.on('webrtc:answer', ({ sdp }) => {
        if (!sdp) return;
        registerActiveStream(io, user.parentId, user.deviceId);
        io.to(`parent_${user.parentId}`).emit('webrtc:answer', {
          deviceId: user.deviceId,
          sdp,
        });
      });

      socket.on('webrtc:ice-candidate', ({ candidate }) => {
        if (!candidate) return;
        io.to(`parent_${user.parentId}`).emit('webrtc:ice-candidate', {
          deviceId: user.deviceId,
          candidate,
        });
      });

      socket.on('disconnect', async () => {
        clearActiveStream(user.parentId, user.deviceId);
        await ChildDevice.updateOne(
          { parentId: user.parentId, deviceId: user.deviceId },
          {
            $set: {
              status: 'offline',
              networkType: 'Offline',
              lastSeenAt: new Date(),
            },
          },
        );
        io.to(`parent_${user.parentId}`).emit('child:status', {
          deviceId: user.deviceId,
          status: 'offline',
          lastSeenAt: new Date().toISOString(),
        });
      });
    }
  });
}
