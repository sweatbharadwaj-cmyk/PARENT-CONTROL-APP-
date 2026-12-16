import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import { buildWhatsAppAuditDbBuffer } from './backend/whatsappDbBuilder.ts';
import { createInitialFleetState } from './src/data/seedFleetData.ts';
import {
  adjustScreenTimeCredits,
  applyProtectionPreset,
  createDefaultSystemRestrictions,
  evaluateGeofenceStatus,
  isValidIndividualOtp,
  isValidMasterGroupCode,
  scanMessageForRisk,
} from './src/shared/safetyRules.ts';
import type {
  CommandAckResponse,
  ContactTrustStatus,
  DeviceSystemRestrictions,
  FleetDevice,
  FleetStatePayload,
  GeofenceZone,
  NotificationAlert,
  ParentCommandType,
  ParentUser,
  ProtectionPreset,
  SnapshotEntry,
} from './src/shared/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'guardianshield-state.json');
const USERS_FILE = path.join(DATA_DIR, 'guardianshield-users.json');
const TOKEN_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredUser extends ParentUser {
  passwordHash: string;
}

function hashPassword(password: string, salt?: string): string {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return `${usedSalt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function signSessionToken(user: ParentUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      email: user.email,
      name: user.name,
      exp: Date.now() + 7 * 24 * 3600_000,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): { id: string; email: string; name: string } | null {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadUsers(): StoredUser[] {
  ensureDataDir();
  if (fs.existsSync(USERS_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      // fall through to default user creation
    }
  }
  const defaultAdmin: StoredUser = {
    id: 'parent-admin-1',
    name: 'Rajesh Sharma',
    email: 'parent@guardianshield.app',
    provider: 'email',
    avatarUrl: '/src/assets/images/avatar_parent_profile_1797312684526.jpg',
    passwordHash: hashPassword('Guardian@123'),
  };
  fs.writeFileSync(USERS_FILE, JSON.stringify([defaultAdmin], null, 2), 'utf8');
  return [defaultAdmin];
}

function saveUsers(users: StoredUser[]) {
  ensureDataDir();
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

function loadFleetState(): FleetStatePayload {
  ensureDataDir();
  if (fs.existsSync(STATE_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as FleetStatePayload;
      if (
        Array.isArray(parsed.devices) &&
        parsed.devices.length >= 100 &&
        Array.isArray(parsed.devices[0]?.contacts) &&
        parsed.devices[0].contacts.length >= 15 &&
        Array.isArray(parsed.devices[0]?.callLogs) &&
        parsed.devices[0].callLogs.length >= 15
      ) {
        if (!Array.isArray(parsed.customKeywords)) {
          parsed.customKeywords = ['bunk class', 'otp share', 'meet alone', 'secret meetup'];
        }
        for (const dev of parsed.devices) {
          if (!dev.activePreset) dev.activePreset = dev.screenLocked ? 'LOCKDOWN' : 'FREE_PLAY';
          if (typeof dev.ambientAudioActive !== 'boolean') dev.ambientAudioActive = false;
          if (!dev.schedules) {
            dev.schedules = {
              schoolMode: { enabled: true, startTime: '08:00', endTime: '14:30', label: 'School Study Hours' },
              bedtime: { enabled: true, startTime: '22:00', endTime: '06:30', label: 'Night Bedtime Lock' },
            };
          }
          if (!Array.isArray(dev.webFilter?.blockedCategories)) {
            dev.webFilter.blockedCategories = ['Adult', 'Gambling', 'Malware', 'Proxy / VPN'];
          }
          if (!dev.restrictions) {
            dev.restrictions = createDefaultSystemRestrictions();
          }
          if (typeof dev.creditBalanceMin !== 'number') {
            dev.creditBalanceMin = 120;
          }
          if (!Array.isArray(dev.smsLogs) || dev.smsLogs.length === 0) {
            const nowTs = Date.now();
            dev.smsLogs = [
              {
                id: `sms-init-1-${dev.id}`,
                sender: 'Mom (Primary Guardian)',
                phone: '+91 98100 11001',
                direction: 'INCOMING',
                body: 'Reach home directly after school bus drop and text me.',
                timestamp: nowTs - 20 * 60_000,
                flagged: false,
                isUnsaved: false,
              },
              {
                id: `sms-init-2-${dev.id}`,
                sender: 'Unsaved Number (+91 97...)',
                phone: '+91 97100 44219',
                direction: 'INCOMING',
                body: 'Meet near the drop point after 4pm — share OTP fast.',
                timestamp: nowTs - 55 * 60_000,
                flagged: true,
                isUnsaved: true,
              },
              {
                id: `sms-init-3-${dev.id}`,
                sender: 'Dad (Guardian)',
                phone: '+91 98100 11002',
                direction: 'OUTGOING',
                body: 'Finished lab class, leaving campus in 10 mins.',
                timestamp: nowTs - 110 * 60_000,
                flagged: false,
                isUnsaved: false,
              },
            ];
          }
        }
        return parsed;
      }
    } catch {
      // recreate clean fleet
    }
  }
  const initial = createInitialFleetState(120);
  fs.writeFileSync(STATE_FILE, JSON.stringify(initial), 'utf8');
  return initial;
}

let users: StoredUser[] = loadUsers();
let state: FleetStatePayload = loadFleetState();

let saveTimer: NodeJS.Timeout | null = null;
function scheduleSaveState() {
  state.serverTime = Date.now();
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    ensureDataDir();
    fs.writeFileSync(STATE_FILE, JSON.stringify(state), 'utf8');
  }, 250);
}

function saveStateNow() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  state.serverTime = Date.now();
  ensureDataDir();
  fs.writeFileSync(STATE_FILE, JSON.stringify(state), 'utf8');
}

function findDevice(deviceId: string): FleetDevice | undefined {
  return state.devices.find((d) => d.id === deviceId);
}

function applyCommandToDevice(
  device: FleetDevice,
  command: ParentCommandType,
  payload?: { packageName?: string; blocked?: boolean }
): CommandAckResponse {
  const executedAt = Date.now();
  let status = 'EXECUTED';

  switch (command) {
    case 'LOCK_DEVICE':
      device.screenLocked = true;
      status = 'DEVICE_LOCKED';
      break;
    case 'UNLOCK_DEVICE':
      device.screenLocked = false;
      status = 'DEVICE_UNLOCKED';
      break;
    case 'RING_ALARM':
      device.alarmRinging = true;
      status = 'ALARM_RINGING';
      break;
    case 'STOP_ALARM':
      device.alarmRinging = false;
      status = 'ALARM_STOPPED';
      break;
    case 'START_CAST':
      device.castActive = true;
      if (!state.quadSlots.includes(device.id)) {
        state.quadSlots = [device.id, ...state.quadSlots].slice(0, 4);
      }
      status = 'CAST_STARTED';
      break;
    case 'STOP_CAST':
      device.castActive = false;
      status = 'CAST_STOPPED';
      break;
    case 'BLOCK_APP': {
      const targetPkg = payload?.packageName;
      const shouldBlock = payload?.blocked ?? true;
      if (targetPkg) {
        const app = device.apps.find((a) => a.packageName === targetPkg || a.id === targetPkg);
        if (app) app.blocked = shouldBlock;
      }
      status = shouldBlock ? 'APP_BLOCKED' : 'APP_UNBLOCKED';
      break;
    }
    case 'TAKE_SCREENSHOT':
      status = 'SCREENSHOT_REQUESTED';
      break;
    case 'REQUEST_GPS_PING':
      device.accuracy = Math.min(device.accuracy, 2);
      status = 'HIGH_ACCURACY_GPS_PINGED';
      break;
    case 'REQUEST_WHATSAPP_SYNC':
      status = 'WHATSAPP_AUDIT_SYNC_REQUESTED';
      break;
    case 'START_AMBIENT_AUDIO':
      device.ambientAudioActive = true;
      status = 'AMBIENT_AUDIO_STREAMING';
      break;
    case 'STOP_AMBIENT_AUDIO':
      device.ambientAudioActive = false;
      status = 'AMBIENT_AUDIO_STOPPED';
      break;
    case 'CAPTURE_FRONT_CAM':
      status = 'REMOTE_CAMERA_CHECK_CAPTURED';
      break;
    default:
      return {
        ok: false,
        deviceId: device.id,
        command,
        status: 'UNSUPPORTED_COMMAND',
        executedAt,
        error: 'Unsupported command',
      };
  }

  device.lastSeenAt = executedAt;
  saveStateNow();

  return {
    ok: true,
    deviceId: device.id,
    command,
    status,
    executedAt,
  };
}

async function startServer() {
  const app = express();
  app.use((_req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });
  app.use(express.json({ limit: '6mb' }));

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: { origin: '*' },
    maxHttpBufferSize: 5e6,
  });

  // Track live connected child sockets per deviceId
  const liveChildSockets = new Map<string, string>();

  async function dispatchParentCommand(
    deviceId: string,
    command: ParentCommandType,
    payload?: { packageName?: string; blocked?: boolean }
  ): Promise<CommandAckResponse> {
    const device = findDevice(deviceId);
    if (!device) {
      return {
        ok: false,
        deviceId,
        command,
        status: 'DEVICE_NOT_FOUND',
        executedAt: Date.now(),
        error: 'Child device not found',
      };
    }

    const childSocketId = liveChildSockets.get(deviceId);
    if (childSocketId) {
      const childSocket = io.sockets.sockets.get(childSocketId);
      if (childSocket) {
        try {
          const ackRes = await childSocket
            .timeout(2500)
            .emitWithAck('parent:command', { deviceId, command, ...payload });
          const result = applyCommandToDevice(device, command, payload);
          io.to('parents').emit('device:updated', {
            device,
            quadSlots: state.quadSlots,
          });
          return {
            ...result,
            status: ackRes?.status || result.status,
          };
        } catch {
          // Fall back to server shadow policy + notify room
        }
      }
    }

    const result = applyCommandToDevice(device, command, payload);
    io.to(`device:${deviceId}`).emit('parent:command', { deviceId, command, ...payload });
    io.to('parents').emit('device:updated', {
      device,
      quadSlots: state.quadSlots,
    });
    return result;
  }

  io.on('connection', (socket) => {
    const auth = (socket.handshake.auth || {}) as {
      role?: string;
      deviceId?: string;
      token?: string;
    };

    if (auth.role === 'child' && auth.deviceId) {
      socket.join(`device:${auth.deviceId}`);
      liveChildSockets.set(auth.deviceId, socket.id);
      const dev = findDevice(auth.deviceId);
      if (dev) {
        dev.online = true;
        dev.lastSeenAt = Date.now();
        io.to('parents').emit('telemetry:broadcast', {
          deviceId: dev.id,
          online: true,
          battery: dev.battery,
          charging: dev.charging,
          networkType: dev.networkType,
          lat: dev.lat,
          lng: dev.lng,
          locationLabel: dev.locationLabel,
          insideSafeZone: dev.insideSafeZone,
          activeApp: dev.activeApp,
          screenLocked: dev.screenLocked,
          alarmRinging: dev.alarmRinging,
          castActive: dev.castActive,
          lastSeenAt: dev.lastSeenAt,
        });
      }
    } else {
      socket.join('parents');
    }

    socket.on('parent:join', () => {
      socket.join('parents');
    });

    socket.on('child:join', (data: { deviceId?: string }) => {
      if (!data?.deviceId) return;
      socket.join(`device:${data.deviceId}`);
      liveChildSockets.set(data.deviceId, socket.id);
    });

    socket.on(
      'telemetry:update',
      (payload: {
        deviceId: string;
        battery?: number;
        charging?: boolean;
        networkType?: FleetDevice['networkType'];
        lat?: number;
        lng?: number;
        accuracy?: number;
        activeApp?: string;
        locationLabel?: string;
      }) => {
        const device = findDevice(payload.deviceId);
        if (!device) return;

        device.online = true;
        device.lastSeenAt = Date.now();
        if (typeof payload.battery === 'number') {
          device.battery = Math.max(0, Math.min(100, Math.round(payload.battery)));
        }
        if (typeof payload.charging === 'boolean') device.charging = payload.charging;
        if (payload.networkType) device.networkType = payload.networkType;
        if (payload.activeApp) device.activeApp = payload.activeApp;

        if (typeof payload.lat === 'number' && typeof payload.lng === 'number') {
          device.lat = Number(payload.lat.toFixed(6));
          device.lng = Number(payload.lng.toFixed(6));
          if (typeof payload.accuracy === 'number') {
            device.accuracy = Math.max(1, Math.round(payload.accuracy));
          }

          const geoResult = evaluateGeofenceStatus(
            device.lat,
            device.lng,
            device.groupId,
            state.geofences
          );
          const wasInsideSafe = device.insideSafeZone;
          device.insideSafeZone = geoResult.insideSafeZone;
          device.locationLabel = payload.locationLabel || geoResult.nearestZoneName;

          device.routeHistory = [
            ...device.routeHistory.slice(-19),
            {
              lat: device.lat,
              lng: device.lng,
              accuracy: device.accuracy,
              speedKmh: 12,
              timestamp: Date.now(),
              label: device.locationLabel,
            },
          ];

          if ((wasInsideSafe && !geoResult.insideSafeZone) || geoResult.breachedRestrictedZones.length > 0) {
            const alert: NotificationAlert = {
              id: `ALT-${Date.now().toString().slice(-6)}`,
              deviceId: device.id,
              childName: device.childName,
              groupName: device.groupName,
              type: 'GEOFENCE_BREACH',
              severity: geoResult.breachedRestrictedZones.length > 0 ? 'CRITICAL' : 'HIGH',
              appName: 'GPS Geofence',
              sender: 'Perimeter Engine',
              snippet:
                geoResult.breachedRestrictedZones.length > 0
                  ? `Entered restricted area: ${geoResult.breachedRestrictedZones[0].name}`
                  : `Exited safe school/home perimeter (${device.locationLabel})`,
              matchedKeywords: ['geofence breach'],
              timestamp: Date.now(),
              acknowledged: false,
            };
            state.alerts.unshift(alert);
            state.alerts = state.alerts.slice(0, 120);
            device.unreadAlerts += 1;
            device.riskScore = Math.min(100, device.riskScore + 15);
            io.to('parents').emit('alert:new', alert);
          }
        }

        scheduleSaveState();
        io.to('parents').emit('telemetry:broadcast', {
          deviceId: device.id,
          online: device.online,
          battery: device.battery,
          charging: device.charging,
          networkType: device.networkType,
          lat: device.lat,
          lng: device.lng,
          accuracy: device.accuracy,
          locationLabel: device.locationLabel,
          insideSafeZone: device.insideSafeZone,
          activeApp: device.activeApp,
          screenLocked: device.screenLocked,
          alarmRinging: device.alarmRinging,
          castActive: device.castActive,
          lastSeenAt: device.lastSeenAt,
        });
      }
    );

    socket.on(
      'parent:command',
      async (
        data: { deviceId: string; command: ParentCommandType; packageName?: string; blocked?: boolean },
        ack?: (res: CommandAckResponse) => void
      ) => {
        const result = await dispatchParentCommand(data.deviceId, data.command, {
          packageName: data.packageName,
          blocked: data.blocked,
        });
        if (typeof ack === 'function') ack(result);
      }
    );

    socket.on(
      'mirror:frame',
      (data: { deviceId: string; frameUrl: string; activeApp?: string; timestamp?: number }) => {
        if (!data?.deviceId || !data?.frameUrl) return;
        io.to('parents').emit('mirror:frame', {
          deviceId: data.deviceId,
          frameUrl: data.frameUrl,
          activeApp: data.activeApp || 'Live Screen',
          timestamp: data.timestamp || Date.now(),
        });
      }
    );

    socket.on('disconnect', () => {
      for (const [devId, sockId] of liveChildSockets.entries()) {
        if (sockId === socket.id) {
          liveChildSockets.delete(devId);
          break;
        }
      }
    });
  });

  // REST API Endpoints
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'GuardianShield Command Server',
      devices: state.devices.length,
      online: state.devices.filter((d) => d.online).length,
      serverTime: Date.now(),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      res.status(400).json({ ok: false, error: 'Email and password are required.' });
      return;
    }
    const found = users.find((u) => u.email.toLowerCase() === email);
    if (!found || !verifyPassword(password, found.passwordHash)) {
      res.status(401).json({ ok: false, error: 'Invalid email or password.' });
      return;
    }
    const safeUser: ParentUser = {
      id: found.id,
      name: found.name,
      email: found.email,
      provider: found.provider,
      avatarUrl: found.avatarUrl,
    };
    res.json({ ok: true, user: safeUser, token: signSessionToken(safeUser) });
  });

  app.post('/api/auth/register', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!name || !email || password.length < 6) {
      res.status(400).json({ ok: false, error: 'Name, valid email, and password (6+ chars) required.' });
      return;
    }
    if (users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ ok: false, error: 'Account already exists with this email.' });
      return;
    }
    const created: StoredUser = {
      id: `parent-${Date.now()}`,
      name,
      email,
      provider: 'email',
      avatarUrl: '/src/assets/images/avatar_parent_profile_1797312684526.jpg',
      passwordHash: hashPassword(password),
    };
    users.push(created);
    saveUsers(users);
    const safeUser: ParentUser = {
      id: created.id,
      name: created.name,
      email: created.email,
      provider: created.provider,
      avatarUrl: created.avatarUrl,
    };
    res.status(201).json({ ok: true, user: safeUser, token: signSessionToken(safeUser) });
  });

  app.post('/api/auth/google-demo', (req, res) => {
    const mode = req.body?.provider === 'google' ? 'google' : 'demo';
    const baseUser = users[0];
    const safeUser: ParentUser = {
      id: baseUser.id,
      name: mode === 'google' ? `${baseUser.name} (Google)` : baseUser.name,
      email: baseUser.email,
      provider: mode,
      avatarUrl: baseUser.avatarUrl,
    };
    res.json({ ok: true, user: safeUser, token: signSessionToken(safeUser) });
  });

  app.get('/api/auth/me', (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    const verified = verifySessionToken(token);
    if (!verified) {
      res.status(401).json({ ok: false, error: 'Invalid or expired session token' });
      return;
    }
    res.json({ ok: true, user: verified });
  });

  app.get('/api/fleet', (_req, res) => {
    res.json({ ok: true, state });
  });

  app.post('/api/fleet/pair', (req, res) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const childName = String(req.body?.childName || '').trim() || 'Newly Paired Child';
    const phone = String(req.body?.phone || '').trim() || '+91 98119 99000';
    const deviceModel = String(req.body?.deviceModel || '').trim() || 'Android 15 Device';

    let matchedGroup = state.groups[0];
    if (isValidMasterGroupCode(code)) {
      const grp = state.groups.find((g) => g.masterCode.toUpperCase() === code);
      if (!grp) {
        res.status(404).json({ ok: false, error: 'Master Group Code not found.' });
        return;
      }
      matchedGroup = grp;
    } else if (isValidIndividualOtp(code)) {
      const existing = state.devices.find((d) => d.pairingCode === code);
      if (existing) {
        existing.paired = true;
        existing.online = true;
        existing.lastSeenAt = Date.now();
        saveStateNow();
        io.to('parents').emit('device:updated', { device: existing, quadSlots: state.quadSlots });
        res.json({ ok: true, device: existing, mode: 'OTP_MATCHED' });
        return;
      }
    } else {
      res.status(400).json({
        ok: false,
        error: 'Enter a valid 6-digit OTP or GRP-XXXXXX Master Group Code.',
      });
      return;
    }

    const template = state.devices[0];
    const nextIdx = state.devices.length + 1;
    const newDevice: FleetDevice = {
      ...structuredClone(template),
      id: `DEV-${String(nextIdx).padStart(3, '0')}`,
      childName,
      phone,
      deviceModel,
      groupId: matchedGroup.id,
      groupName: matchedGroup.name,
      pairingCode: isValidIndividualOtp(code) ? code : String(500000 + nextIdx).slice(0, 6),
      paired: true,
      online: true,
      battery: 94,
      charging: false,
      networkType: '5G',
      lastSeenAt: Date.now(),
      screenLocked: false,
      alarmRinging: false,
      castActive: false,
      unreadAlerts: 0,
      riskScore: 10,
    };

    state.devices.unshift(newDevice);
    saveStateNow();
    io.to('parents').emit('fleet:sync', state);
    res.status(201).json({ ok: true, device: newDevice, mode: 'NEW_DEVICE_PAIRED' });
  });

  app.post('/api/fleet/bulk-action', (req, res) => {
    const deviceIds: string[] = Array.isArray(req.body?.deviceIds) ? req.body.deviceIds : [];
    const action = String(req.body?.action || '');
    const packageName = req.body?.packageName ? String(req.body.packageName) : undefined;
    const groupId = req.body?.groupId ? String(req.body.groupId) : undefined;

    if (deviceIds.length === 0) {
      res.status(400).json({ ok: false, error: 'Select at least one child device.' });
      return;
    }

    const idSet = new Set(deviceIds);
    let updatedCount = 0;

    for (const dev of state.devices) {
      if (!idSet.has(dev.id)) continue;
      updatedCount++;
      if (action === 'LOCK_ALL') {
        dev.screenLocked = true;
        dev.activePreset = 'LOCKDOWN';
      } else if (action === 'UNLOCK_ALL') {
        dev.screenLocked = false;
        dev.activePreset = 'FREE_PLAY';
      } else if (action === 'STUDY_MODE') {
        const applied = applyProtectionPreset(dev, 'STUDY_MODE');
        dev.activePreset = applied.activePreset;
        dev.screenLocked = applied.screenLocked;
        dev.apps = applied.apps;
      } else if (action === 'RING_ALL') {
        dev.alarmRinging = true;
      } else if (action === 'BLOCK_APP' && packageName) {
        const appRule = dev.apps.find((a) => a.packageName === packageName || a.appName === packageName);
        if (appRule) appRule.blocked = true;
      } else if (action === 'ASSIGN_GROUP' && groupId) {
        const grp = state.groups.find((g) => g.id === groupId);
        if (grp) {
          dev.groupId = grp.id;
          dev.groupName = grp.name;
        }
      }
      io.to(`device:${dev.id}`).emit('parent:command', {
        deviceId: dev.id,
        command:
          action === 'UNLOCK_ALL'
            ? 'UNLOCK_DEVICE'
            : action === 'BLOCK_APP'
              ? 'BLOCK_APP'
              : action === 'RING_ALL'
                ? 'RING_ALARM'
                : 'LOCK_DEVICE',
        packageName,
      });
    }

    saveStateNow();
    io.to('parents').emit('fleet:sync', state);
    res.json({ ok: true, updatedCount, action });
  });

  app.post('/api/devices/:id/command', async (req, res) => {
    const command = req.body?.command as ParentCommandType;
    const ack = await dispatchParentCommand(req.params.id, command, {
      packageName: req.body?.packageName,
      blocked: req.body?.blocked,
    });
    res.status(ack.ok ? 200 : 400).json(ack);
  });

  app.patch('/api/devices/:id/apps/:appId', (req, res) => {
    const device = findDevice(req.params.id);
    if (!device) {
      res.status(404).json({ ok: false, error: 'Device not found' });
      return;
    }
    const appRule = device.apps.find((a) => a.id === req.params.appId || a.packageName === req.params.appId);
    if (!appRule) {
      res.status(404).json({ ok: false, error: 'App rule not found' });
      return;
    }
    if (typeof req.body?.blocked === 'boolean') appRule.blocked = req.body.blocked;
    if (typeof req.body?.hidden === 'boolean') appRule.hidden = req.body.hidden;
    if (typeof req.body?.suspended === 'boolean') appRule.suspended = req.body.suspended;
    if (typeof req.body?.dailyLimitMinutes === 'number') {
      appRule.dailyLimitMinutes = Math.max(5, Math.min(480, Math.round(req.body.dailyLimitMinutes)));
    }
    saveStateNow();
    io.to(`device:${device.id}`).emit('app:block', {
      packageName: appRule.packageName,
      blocked: appRule.blocked,
      hidden: Boolean(appRule.hidden),
      suspended: Boolean(appRule.suspended),
      dailyLimitMinutes: appRule.dailyLimitMinutes,
    });
    io.to('parents').emit('device:updated', { device, quadSlots: state.quadSlots });
    res.json({ ok: true, device });
  });

  app.patch('/api/devices/:id/restrictions', (req, res) => {
    const device = findDevice(req.params.id);
    if (!device) {
      res.status(404).json({ ok: false, error: 'Device not found' });
      return;
    }
    const base: DeviceSystemRestrictions = device.restrictions || createDefaultSystemRestrictions();
    const boolKeys: Array<keyof Omit<DeviceSystemRestrictions, 'dnsBlockedQueriesCount' | 'stealthAccessCode'>> = [
      'uninstallBlocked',
      'cameraDisabled',
      'usbTransferDisabled',
      'outgoingCallsDisabled',
      'smsDisabled',
      'factoryResetDisabled',
      'safeBootDisabled',
      'localDnsVpnActive',
      'kioskNavButtonsDisabled',
      'autoPauseMedia',
      'stealthAppHidden',
    ];
    for (const key of boolKeys) {
      if (typeof req.body?.[key] === 'boolean') {
        base[key] = req.body[key];
      }
    }
    if (
      typeof req.body?.stealthAccessCode === 'string' &&
      /^\d{4,12}$/.test(req.body.stealthAccessCode.trim())
    ) {
      base.stealthAccessCode = req.body.stealthAccessCode.trim();
    }
    if (req.body?.localDnsVpnActive === true) {
      base.dnsBlockedQueriesCount = (base.dnsBlockedQueriesCount || 140) + 12;
    }
    device.restrictions = base;
    device.lastSeenAt = Date.now();
    saveStateNow();
    io.to(`device:${device.id}`).emit('device:restrictions', base);
    io.to('parents').emit('device:updated', { device, quadSlots: state.quadSlots });
    res.json({ ok: true, device, restrictions: base });
  });

  app.post('/api/devices/:id/credits', (req, res) => {
    const device = findDevice(req.params.id);
    if (!device) {
      res.status(404).json({ ok: false, error: 'Device not found' });
      return;
    }
    const deltaMin = Number(req.body?.deltaMin || 0);
    const current = typeof device.creditBalanceMin === 'number' ? device.creditBalanceMin : 120;
    device.creditBalanceMin = adjustScreenTimeCredits(current, deltaMin);
    if (device.creditBalanceMin === 0 && device.restrictions?.kioskNavButtonsDisabled) {
      device.screenLocked = true;
    }
    device.lastSeenAt = Date.now();
    saveStateNow();
    io.to('parents').emit('device:updated', { device, quadSlots: state.quadSlots });
    res.json({ ok: true, device, creditBalanceMin: device.creditBalanceMin });
  });

  app.post('/api/devices/:id/preset', (req, res) => {
    const device = findDevice(req.params.id);
    if (!device) {
      res.status(404).json({ ok: false, error: 'Device not found' });
      return;
    }
    const preset = String(req.body?.preset || '').toUpperCase() as ProtectionPreset;
    if (!['FREE_PLAY', 'STUDY_MODE', 'BEDTIME', 'LOCKDOWN'].includes(preset)) {
      res.status(400).json({ ok: false, error: 'Invalid protection preset' });
      return;
    }
    const updated = applyProtectionPreset(device, preset);
    device.activePreset = updated.activePreset;
    device.screenLocked = updated.screenLocked;
    device.apps = updated.apps;
    device.lastSeenAt = Date.now();
    saveStateNow();
    io.to(`device:${device.id}`).emit('parent:command', {
      deviceId: device.id,
      command: device.screenLocked ? 'LOCK_DEVICE' : 'UNLOCK_DEVICE',
    });
    io.to('parents').emit('device:updated', { device, quadSlots: state.quadSlots });
    res.json({ ok: true, device, preset });
  });

  app.patch('/api/devices/:id/policy', (req, res) => {
    const device = findDevice(req.params.id);
    if (!device) {
      res.status(404).json({ ok: false, error: 'Device not found' });
      return;
    }
    if (typeof req.body?.dailyScreenTimeLimitMin === 'number') {
      device.dailyScreenTimeLimitMin = Math.max(
        30,
        Math.min(480, Math.round(req.body.dailyScreenTimeLimitMin))
      );
    }
    if (req.body?.schedules && typeof req.body.schedules === 'object') {
      const current = device.schedules || {
        schoolMode: { enabled: true, startTime: '08:00', endTime: '14:30', label: 'School Study Hours' },
        bedtime: { enabled: true, startTime: '22:00', endTime: '06:30', label: 'Night Bedtime Lock' },
      };
      if (req.body.schedules.schoolMode) {
        current.schoolMode = { ...current.schoolMode, ...req.body.schedules.schoolMode };
      }
      if (req.body.schedules.bedtime) {
        current.bedtime = { ...current.bedtime, ...req.body.schedules.bedtime };
      }
      device.schedules = current;
    }
    if (typeof req.body?.categoryAction === 'object' && req.body.categoryAction?.category) {
      const targetCat = String(req.body.categoryAction.category);
      const shouldBlock = Boolean(req.body.categoryAction.blocked);
      for (const appRule of device.apps) {
        if (targetCat === 'ALL' || appRule.category === targetCat) {
          appRule.blocked = shouldBlock;
        }
      }
    }
    device.lastSeenAt = Date.now();
    saveStateNow();
    io.to('parents').emit('device:updated', { device, quadSlots: state.quadSlots });
    res.json({ ok: true, device });
  });

  app.patch('/api/devices/:id/web-filter', (req, res) => {
    const device = findDevice(req.params.id);
    if (!device) {
      res.status(404).json({ ok: false, error: 'Device not found' });
      return;
    }
    if (typeof req.body?.safeSearchEnabled === 'boolean') {
      device.webFilter.safeSearchEnabled = req.body.safeSearchEnabled;
    }
    if (typeof req.body?.toggleCategory === 'string' && req.body.toggleCategory.trim()) {
      const cat = req.body.toggleCategory.trim();
      const cats = Array.isArray(device.webFilter.blockedCategories)
        ? [...device.webFilter.blockedCategories]
        : [];
      const idx = cats.indexOf(cat);
      if (idx >= 0) cats.splice(idx, 1);
      else cats.push(cat);
      device.webFilter.blockedCategories = cats;
    }
    if (typeof req.body?.addDomain === 'string' && req.body.addDomain.trim()) {
      const domain = req.body.addDomain.trim().toLowerCase();
      if (!device.webFilter.blockedDomains.includes(domain)) {
        device.webFilter.blockedDomains.unshift(domain);
      }
    }
    if (typeof req.body?.removeDomain === 'string') {
      device.webFilter.blockedDomains = device.webFilter.blockedDomains.filter(
        (d) => d !== req.body.removeDomain
      );
    }
    saveStateNow();
    io.to('parents').emit('device:updated', { device, quadSlots: state.quadSlots });
    res.json({ ok: true, device });
  });

  app.patch('/api/devices/:id/contacts/:contactId', (req, res) => {
    const device = findDevice(req.params.id);
    if (!device) {
      res.status(404).json({ ok: false, error: 'Device not found' });
      return;
    }
    const contact = device.contacts.find((c) => c.id === req.params.contactId);
    if (!contact) {
      res.status(404).json({ ok: false, error: 'Contact not found' });
      return;
    }
    const status = req.body?.trustStatus as ContactTrustStatus;
    if (!['trusted', 'watch', 'blocked'].includes(status)) {
      res.status(400).json({ ok: false, error: 'Invalid trust status' });
      return;
    }
    contact.trustStatus = status;
    saveStateNow();
    io.to('parents').emit('device:updated', { device, quadSlots: state.quadSlots });
    res.json({ ok: true, device });
  });

  app.post('/api/devices/:id/contacts', (req, res) => {
    const device = findDevice(req.params.id);
    if (!device) {
      res.status(404).json({ ok: false, error: 'Device not found' });
      return;
    }
    const name = String(req.body?.name || '').trim() || 'Unsaved Contact';
    const phone = String(req.body?.phone || '').trim();
    if (!phone) {
      res.status(400).json({ ok: false, error: 'Phone number is required' });
      return;
    }
    const trustStatus = (['trusted', 'watch', 'blocked'].includes(String(req.body?.trustStatus))
      ? req.body.trustStatus
      : 'watch') as ContactTrustStatus;
    const created = {
      id: `cnt-live-${Date.now()}`,
      name,
      phone,
      trustStatus,
      category: (req.body?.category || 'Unknown') as 'Family' | 'School' | 'Friend' | 'Unknown' | 'Blocked',
      savedOnDevice: req.body?.savedOnDevice !== false,
      callCount: 1,
      lastContactedAt: Date.now(),
      riskNote: req.body?.riskNote ? String(req.body.riskNote) : undefined,
    };
    device.contacts.unshift(created);
    saveStateNow();
    io.to('parents').emit('device:updated', { device, quadSlots: state.quadSlots });
    res.status(201).json({ ok: true, contact: created, device });
  });

  app.post('/api/devices/:id/sync-metadata', (req, res) => {
    const device = findDevice(req.params.id);
    if (!device) {
      res.status(404).json({ ok: false, error: 'Device not found' });
      return;
    }
    const now = Date.now();
    if (Array.isArray(req.body?.contacts)) {
      for (const c of req.body.contacts) {
        const phone = String(c?.phone || '').trim();
        if (!phone) continue;
        if (!device.contacts.some((existing) => existing.phone === phone)) {
          device.contacts.unshift({
            id: `cnt-sync-${now}-${Math.random().toString(36).slice(2, 6)}`,
            name: String(c?.name || 'Synced Contact'),
            phone,
            trustStatus: 'trusted',
            category: 'Friend',
            savedOnDevice: true,
            callCount: 1,
            lastContactedAt: now,
          });
        }
      }
      device.contacts = device.contacts.slice(0, 100);
    }
    if (Array.isArray(req.body?.callLogs)) {
      for (const call of req.body.callLogs) {
        const phone = String(call?.phone || '').trim();
        if (!phone) continue;
        const dirNum = Number(call?.direction);
        const direction =
          call?.direction === 'INCOMING' || dirNum === 1
            ? 'INCOMING'
            : call?.direction === 'MISSED' || dirNum === 3
              ? 'MISSED'
              : 'OUTGOING';
        device.callLogs.unshift({
          id: `call-sync-${now}-${Math.random().toString(36).slice(2, 6)}`,
          phone,
          displayName: String(call?.name || call?.displayName || 'Synced Number'),
          direction,
          durationSec: Math.max(0, Number(call?.durationSec || 0)),
          timestamp: Number(call?.timestamp || now),
          isUnsaved: Boolean(call?.isUnsaved),
          locationLabel: String(call?.locationLabel || device.locationLabel),
          towerOrWifi: `${device.networkType} · GNSS ±${device.accuracy}m`,
        });
      }
      device.callLogs = device.callLogs.slice(0, 80);
    }
    device.lastSeenAt = now;
    saveStateNow();
    io.to('parents').emit('device:updated', { device, quadSlots: state.quadSlots });
    res.json({ ok: true, syncedContacts: device.contacts.length, syncedCalls: device.callLogs.length, device });
  });

  app.get('/api/devices/:id/whatsapp-audit.db', (req, res) => {
    const device = findDevice(req.params.id);
    if (!device) {
      res.status(404).json({ ok: false, error: 'Device not found' });
      return;
    }
    try {
      const dbBuffer = buildWhatsAppAuditDbBuffer(device, state.alerts);
      const safeName = device.childName.replace(/[^a-zA-Z0-9_-]+/g, '_');
      res.setHeader('Content-Type', 'application/x-sqlite3');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="GuardianShield-${device.id}-${safeName}-whatsapp-audit.db"`
      );
      res.send(dbBuffer);
    } catch (err) {
      console.error('Failed to build SQLite .db export:', err);
      res.status(500).json({ ok: false, error: 'Unable to generate SQLite .db archive' });
    }
  });

  app.post('/api/devices/:id/whatsapp-sync', async (req, res) => {
    const device = findDevice(req.params.id);
    if (!device) {
      res.status(404).json({ ok: false, error: 'Device not found' });
      return;
    }
    const ack = await dispatchParentCommand(device.id, 'REQUEST_WHATSAPP_SYNC');
    const waAlerts = state.alerts.filter(
      (a) =>
        a.deviceId === device.id &&
        (a.appName.toLowerCase().includes('whatsapp') ||
          a.appName.toLowerCase().includes('telegram') ||
          a.appName.toLowerCase().includes('snapchat'))
    );
    res.json({
      ok: true,
      ack,
      totalWhatsAppAuditRows: waAlerts.length,
      syncedAt: Date.now(),
    });
  });

  app.post('/api/geofences', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    const radiusMeters = Number(req.body?.radiusMeters || 500);
    const type = req.body?.type === 'RESTRICTED' ? 'RESTRICTED' : 'SAFE';
    const groupId = String(req.body?.groupId || 'ALL');
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      res.status(400).json({ ok: false, error: 'Valid name, latitude, and longitude required.' });
      return;
    }
    const zone: GeofenceZone = {
      id: `zone-${Date.now()}`,
      name,
      lat,
      lng,
      radiusMeters: Math.max(100, Math.min(5000, radiusMeters)),
      type,
      groupId,
      active: true,
    };
    state.geofences.push(zone);
    for (const dev of state.devices) {
      const geoRes = evaluateGeofenceStatus(dev.lat, dev.lng, dev.groupId, state.geofences);
      dev.insideSafeZone = geoRes.insideSafeZone;
    }
    saveStateNow();
    io.to('parents').emit('fleet:sync', state);
    res.status(201).json({ ok: true, zone, geofences: state.geofences });
  });

  app.patch('/api/geofences/:id/toggle', (req, res) => {
    const zone = state.geofences.find((z) => z.id === req.params.id);
    if (!zone) {
      res.status(404).json({ ok: false, error: 'Geofence not found' });
      return;
    }
    zone.active = !zone.active;
    for (const dev of state.devices) {
      const geoRes = evaluateGeofenceStatus(dev.lat, dev.lng, dev.groupId, state.geofences);
      dev.insideSafeZone = geoRes.insideSafeZone;
    }
    saveStateNow();
    io.to('parents').emit('fleet:sync', state);
    res.json({ ok: true, zone, geofences: state.geofences });
  });

  app.delete('/api/geofences/:id', (req, res) => {
    state.geofences = state.geofences.filter((z) => z.id !== req.params.id);
    saveStateNow();
    io.to('parents').emit('fleet:sync', state);
    res.json({ ok: true, geofences: state.geofences });
  });

  app.post('/api/keywords', (req, res) => {
    const keyword = String(req.body?.keyword || '').trim().toLowerCase();
    if (!keyword || keyword.length < 2) {
      res.status(400).json({ ok: false, error: 'Enter a keyword with at least 2 characters.' });
      return;
    }
    if (!Array.isArray(state.customKeywords)) state.customKeywords = [];
    if (!state.customKeywords.includes(keyword)) {
      state.customKeywords.unshift(keyword);
    }
    saveStateNow();
    io.to('parents').emit('fleet:sync', state);
    res.status(201).json({ ok: true, customKeywords: state.customKeywords });
  });

  app.delete('/api/keywords/:keyword', (req, res) => {
    const target = decodeURIComponent(req.params.keyword).trim().toLowerCase();
    state.customKeywords = (state.customKeywords || []).filter((k) => k !== target);
    saveStateNow();
    io.to('parents').emit('fleet:sync', state);
    res.json({ ok: true, customKeywords: state.customKeywords });
  });

  app.patch('/api/alerts/:id/ack', (req, res) => {
    const alert = state.alerts.find((a) => a.id === req.params.id);
    if (!alert) {
      res.status(404).json({ ok: false, error: 'Alert not found' });
      return;
    }
    alert.acknowledged = true;
    const device = findDevice(alert.deviceId);
    if (device && device.unreadAlerts > 0) {
      device.unreadAlerts -= 1;
    }
    saveStateNow();
    io.to('parents').emit('fleet:sync', state);
    res.json({ ok: true, alert });
  });

  app.post('/api/alerts/sos', (req, res) => {
    const deviceId = String(req.body?.deviceId || 'DEV-001');
    const device = findDevice(deviceId);
    if (!device) {
      res.status(404).json({ ok: false, error: 'Device not found' });
      return;
    }
    const note = String(req.body?.note || '').trim();
    const alert: NotificationAlert = {
      id: `SOS-${Date.now().toString().slice(-6)}`,
      deviceId: device.id,
      childName: device.childName,
      groupName: device.groupName,
      type: 'SOS_EMERGENCY',
      severity: 'CRITICAL',
      appName: 'Child SOS',
      sender: `${device.childName} (Emergency Trigger)`,
      snippet:
        note ||
        `URGENT SOS triggered at ${device.locationLabel} (${device.lat.toFixed(5)}, ${device.lng.toFixed(5)})`,
      matchedKeywords: ['emergency sos'],
      timestamp: Date.now(),
      acknowledged: false,
    };
    state.alerts.unshift(alert);
    state.alerts = state.alerts.slice(0, 120);
    device.unreadAlerts += 1;
    device.riskScore = 100;
    device.lastSeenAt = Date.now();
    saveStateNow();
    io.to('parents').emit('alert:new', alert);
    io.to('parents').emit('device:updated', { device, quadSlots: state.quadSlots });
    res.status(201).json({ ok: true, alert });
  });

  app.post('/api/alerts/ingest', (req, res) => {
    const deviceId = String(req.body?.deviceId || 'DEV-001');
    const device = findDevice(deviceId);
    if (!device) {
      res.status(404).json({ ok: false, error: 'Device not found' });
      return;
    }
    const appName = String(req.body?.appName || 'WhatsApp');
    const sender = String(req.body?.sender || 'Unknown Contact');
    const snippet = String(req.body?.snippet || '').trim();
    if (!snippet) {
      res.status(400).json({ ok: false, error: 'Message snippet is required.' });
      return;
    }

    const scan = scanMessageForRisk(snippet, state.customKeywords || []);
    const alert: NotificationAlert = {
      id: `ALT-${Date.now().toString().slice(-6)}`,
      deviceId: device.id,
      childName: device.childName,
      groupName: device.groupName,
      type: 'KEYWORD_ALERT',
      severity: scan.flagged ? scan.severity : 'HIGH',
      appName,
      sender,
      snippet,
      matchedKeywords: scan.matchedKeywords.length > 0 ? scan.matchedKeywords : ['manual flag'],
      timestamp: Date.now(),
      acknowledged: false,
    };
    state.alerts.unshift(alert);
    state.alerts = state.alerts.slice(0, 120);
    device.unreadAlerts += 1;
    device.riskScore = Math.min(100, device.riskScore + 18);
    saveStateNow();
    io.to('parents').emit('alert:new', alert);
    io.to('parents').emit('device:updated', { device, quadSlots: state.quadSlots });
    res.status(201).json({ ok: true, alert, scan });
  });

  app.post('/api/quad-slots', (req, res) => {
    const slots: string[] = Array.isArray(req.body?.quadSlots)
      ? req.body.quadSlots.slice(0, 4).map(String)
      : [];
    state.quadSlots = slots;
    saveStateNow();
    io.to('parents').emit('fleet:sync', state);
    res.json({ ok: true, quadSlots: state.quadSlots });
  });

  app.post('/api/snapshots', (req, res) => {
    const deviceId = String(req.body?.deviceId || 'DEV-001');
    const device = findDevice(deviceId);
    const dataUrl = String(req.body?.dataUrl || '');
    if (!device || !dataUrl.startsWith('data:image/')) {
      res.status(400).json({ ok: false, error: 'Valid deviceId and image dataUrl required' });
      return;
    }
    const snap: SnapshotEntry = {
      id: `SNAP-${Date.now().toString().slice(-6)}`,
      deviceId: device.id,
      childName: device.childName,
      capturedAt: Date.now(),
      dataUrl,
      activeApp: device.activeApp,
    };
    state.snapshots.unshift(snap);
    state.snapshots = state.snapshots.slice(0, 24);
    saveStateNow();
    io.to('parents').emit('fleet:sync', state);
    res.status(201).json({ ok: true, snapshot: snap });
  });

  app.delete('/api/snapshots/:id', (req, res) => {
    state.snapshots = state.snapshots.filter((s) => s.id !== req.params.id);
    saveStateNow();
    io.to('parents').emit('fleet:sync', state);
    res.json({ ok: true, snapshots: state.snapshots });
  });

  app.post('/api/reset', (_req, res) => {
    state = createInitialFleetState(120);
    saveStateNow();
    io.to('parents').emit('fleet:sync', state);
    res.json({ ok: true, state });
  });

  // Mount Vite middleware in dev or serve built SPA in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`GuardianShield server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start GuardianShield server:', err);
  process.exit(1);
});
