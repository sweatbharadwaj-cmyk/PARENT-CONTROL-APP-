import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { createServer as createViteServer } from 'vite';
import { buildWhatsAppAuditDbBuffer } from './backend/whatsappDbBuilder.ts';
import {
  adjustScreenTimeCredits,
  applyProtectionPreset,
  createCleanPairedDevice,
  createDefaultSystemRestrictions,
  createEmptyFleetState,
  evaluateGeofenceStatus,
  ingestSyncedAppUsage,
  isValidIndividualOtp,
  isValidMasterGroupCode,
  normalizeCallDirection,
  scanMessageForRisk,
  type SyncedAppUsageInput,
  validateInternationalPhone,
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
const DB_FILE = path.join(DATA_DIR, 'controlplus.db');
const DEFAULT_PROFILE_CAPACITY = 200;
const MAX_PROFILE_CAPACITY = 500;
const SESSION_COOKIE_NAME = 'cp_session';
const TOKEN_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const DEFAULT_AVATAR = '/src/assets/images/avatar_parent_profile_1797312684526.jpg';

function loadFirebaseProjectId(): string {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
    return String(parsed.projectId || '').trim();
  } catch {
    return '';
  }
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

ensureDataDir();
const sqliteDb = new DatabaseSync(DB_FILE);
sqliteDb.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    provider TEXT NOT NULL DEFAULT 'email',
    avatar_url TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS user_fleets (
    user_id TEXT PRIMARY KEY,
    state_json TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS otp_challenges (
    id TEXT PRIMARY KEY,
    purpose TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    pending_user_json TEXT,
    code_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at INTEGER NOT NULL,
    consumed INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
`);

interface UserRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  password_hash: string;
  provider: string;
  avatar_url: string;
  created_at: number;
}

interface AuthenticatedRequest extends Request {
  authUser?: ParentUser;
  authViaCookie?: boolean;
}

function toParentUser(row: UserRow): ParentUser {
  const provider =
    row.provider === 'phone' || row.provider === 'google' ? row.provider : 'email';
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    provider,
    avatarUrl: row.avatar_url || DEFAULT_AVATAR,
  };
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
      phone: user.phone || '',
      name: user.name,
      provider: user.provider,
      exp: Date.now() + 7 * 24 * 3600_000,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(
  token: string
): { id: string; email: string; phone?: string; name: string; provider?: string } | null {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      id?: string;
      email?: string;
      phone?: string;
      name?: string;
      provider?: string;
      exp?: number;
    };
    if (!parsed.id || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return {
      id: parsed.id,
      email: parsed.email || '',
      phone: parsed.phone,
      name: parsed.name || 'Parent Guardian',
      provider: parsed.provider,
    };
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${7 * 24 * 3600}`,
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function findUserById(userId: string): UserRow | undefined {
  return sqliteDb.prepare('SELECT * FROM users WHERE id = ?').get(userId) as UserRow | undefined;
}

function findUserByEmail(email: string): UserRow | undefined {
  return sqliteDb.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase()) as
    | UserRow
    | undefined;
}

function findUserByPhone(phoneE164: string): UserRow | undefined {
  return sqliteDb.prepare('SELECT * FROM users WHERE phone = ?').get(phoneE164) as
    | UserRow
    | undefined;
}

function resolveUserByPhoneInput(rawPhone: string, countryIso = 'IN'): UserRow | undefined {
  const clean = (rawPhone || '').trim();
  if (!clean) return undefined;
  const direct = validateInternationalPhone(clean, countryIso);
  if (direct.valid) {
    const match = findUserByPhone(direct.e164);
    if (match) return match;
  }
  const exact = findUserByPhone(clean.replace(/[\s()-]/g, ''));
  if (exact) return exact;
  const digitsOnly = clean.replace(/\D/g, '').replace(/^0+/, '');
  if (digitsOnly.length >= 7) {
    for (const iso of ['IN', 'US', 'GB', 'AE', 'SA', 'AU', 'SG', 'DE', 'FR', 'NP', 'BD', 'PK', 'MY', 'JP']) {
      const check = validateInternationalPhone(digitsOnly, iso);
      if (check.valid) {
        const found = findUserByPhone(check.e164);
        if (found) return found;
      }
    }
  }
  return undefined;
}

function isTwilioConfigured(): boolean {
  const sid = String(process.env.TWILIO_ACCOUNT_SID || '').trim();
  const authToken = String(process.env.TWILIO_AUTH_TOKEN || '').trim();
  const from = String(process.env.TWILIO_FROM_NUMBER || '').trim();
  return Boolean(sid && authToken && from);
}

async function dispatchCarrierSmsOtp(toE164: string, otpCode: string): Promise<boolean> {
  const sid = String(process.env.TWILIO_ACCOUNT_SID || '').trim();
  const authToken = String(process.env.TWILIO_AUTH_TOKEN || '').trim();
  const from = String(process.env.TWILIO_FROM_NUMBER || '').trim();
  if (!sid || !authToken || !from) return false;

  const body = new URLSearchParams({
    To: toE164,
    From: from,
    Body: `Control+ verification code: ${otpCode}. Valid for 5 minutes. Do not share this code.`,
  });

  const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${authToken}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`SMS carrier error (${resp.status}): ${errText.slice(0, 120)}`);
  }
  return true;
}

// ==================== FIREBASE PHONE ID TOKEN VERIFIER ====================

let cachedGoogleCerts: Record<string, string> = {};
let cachedCertsExpireAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < cachedCertsExpireAt && Object.keys(cachedGoogleCerts).length > 0) {
    return cachedGoogleCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase public signing certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedGoogleCerts = certs;
  cachedCertsExpireAt = Date.now() + Math.max(60, maxAgeSec) * 1000;
  return certs;
}

async function verifyFirebasePhoneIdToken(idToken: string): Promise<{
  uid: string;
  phoneNumber: string;
}> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('Firebase project configuration is missing on the server.');
  }
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid Firebase verification token format.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Firebase token signing algorithm.');
  }
  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Firebase signing key was not recognized.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureOk = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
  if (!signatureOk) {
    throw new Error('Firebase token signature verification failed.');
  }

  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    phone_number?: string;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (payload.aud !== FIREBASE_PROJECT_ID || payload.iss !== expectedIssuer) {
    throw new Error('Firebase token audience or issuer does not match this app.');
  }
  if (!payload.sub || typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Firebase phone verification session expired. Please request a new OTP.');
  }
  if (typeof payload.iat === 'number' && payload.iat > nowSec + 300) {
    throw new Error('Firebase token timestamp is invalid.');
  }
  const phoneNumber = String(payload.phone_number || '').trim();
  if (!phoneNumber) {
    throw new Error('Firebase token does not contain a verified phone number.');
  }
  return { uid: payload.sub, phoneNumber };
}

// ==================== PER-USER 200-PROFILE FLEET STORE ====================

const fleetCache = new Map<string, FleetStatePayload>();
const saveTimers = new Map<string, NodeJS.Timeout>();

function normalizeFleetState(parsed: FleetStatePayload): FleetStatePayload {
  if (!Array.isArray(parsed.customKeywords)) {
    parsed.customKeywords = ['bunk class', 'otp share', 'meet alone', 'secret meetup'];
  }
  for (const dev of parsed.devices) {
    if (!dev.activePreset) dev.activePreset = dev.screenLocked ? 'LOCKDOWN' : 'FREE_PLAY';
    if (typeof dev.ambientAudioActive !== 'boolean') dev.ambientAudioActive = false;
    if (!dev.schedules) {
      dev.schedules = {
        schoolMode: {
          enabled: true,
          startTime: '08:00',
          endTime: '14:30',
          label: 'School Study Hours',
        },
        bedtime: {
          enabled: true,
          startTime: '22:00',
          endTime: '06:30',
          label: 'Night Bedtime Lock',
        },
      };
    }
    if (!Array.isArray(dev.webFilter?.blockedCategories)) {
      dev.webFilter = {
        safeSearchEnabled: true,
        blockedDomains: dev.webFilter?.blockedDomains || [],
        blockedCategories: ['Adult', 'Gambling', 'Malware', 'Proxy / VPN'],
      };
    }
    if (!dev.restrictions) {
      dev.restrictions = createDefaultSystemRestrictions();
    }
    if (typeof dev.creditBalanceMin !== 'number') {
      dev.creditBalanceMin = 120;
    }
    if (!Array.isArray(dev.smsLogs)) {
      dev.smsLogs = [];
    }
  }
  return parsed;
}

function getOrCreateUserFleet(userId: string): FleetStatePayload {
  const cached = fleetCache.get(userId);
  if (cached) return cached;

  const row = sqliteDb
    .prepare('SELECT state_json FROM user_fleets WHERE user_id = ?')
    .get(userId) as { state_json: string } | undefined;

  if (row?.state_json) {
    try {
      const parsed = JSON.parse(row.state_json) as FleetStatePayload;
      if (Array.isArray(parsed.devices)) {
        const normalized = normalizeFleetState(parsed);
        fleetCache.set(userId, normalized);
        return normalized;
      }
    } catch {
      // Recreate clean fleet below if corrupted
    }
  }

  const initial = createEmptyFleetState();
  const now = Date.now();
  sqliteDb
    .prepare(
      `INSERT INTO user_fleets (user_id, state_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`
    )
    .run(userId, JSON.stringify(initial), now);
  fleetCache.set(userId, initial);
  return initial;
}

function persistUserFleetNow(userId: string) {
  const timer = saveTimers.get(userId);
  if (timer) {
    clearTimeout(timer);
    saveTimers.delete(userId);
  }
  const state = getOrCreateUserFleet(userId);
  const now = Date.now();
  state.serverTime = now;
  sqliteDb
    .prepare(
      `INSERT INTO user_fleets (user_id, state_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`
    )
    .run(userId, JSON.stringify(state), now);
}

function scheduleSaveUserFleet(userId: string) {
  const state = getOrCreateUserFleet(userId);
  state.serverTime = Date.now();
  if (saveTimers.has(userId)) return;
  const timer = setTimeout(() => {
    saveTimers.delete(userId);
    persistUserFleetNow(userId);
  }, 250);
  saveTimers.set(userId, timer);
}

function findUserDevice(state: FleetStatePayload, deviceId: string): FleetDevice | undefined {
  return state.devices.find((d) => d.id === deviceId);
}

function applyCommandToDevice(
  userId: string,
  state: FleetStatePayload,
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
      status = 'SCREENSHOT_FRAME_REQUESTED';
      break;
    case 'REQUEST_GPS_PING':
      status = 'GPS_PING_REQUESTED';
      break;
    case 'REQUEST_WHATSAPP_SYNC':
      status = 'WHATSAPP_AUDIT_SYNC_REQUESTED';
      break;
    case 'START_AMBIENT_AUDIO':
      device.ambientAudioActive = false;
      return {
        ok: false,
        deviceId: device.id,
        command,
        status: 'REQUIRES_NATIVE_ANDROID_AUDIO_STREAM',
        executedAt,
        error: 'Live ambient microphone streaming requires the native Android Child APK WebRTC channel.',
      };
    case 'STOP_AMBIENT_AUDIO':
      device.ambientAudioActive = false;
      status = 'AMBIENT_AUDIO_STOPPED';
      break;
    case 'CAPTURE_FRONT_CAM':
      return {
        ok: false,
        deviceId: device.id,
        command,
        status: 'REQUIRES_NATIVE_ANDROID_CAMERA_STREAM',
        executedAt,
        error: 'Remote child front-camera capture requires the native Android Child APK camera service.',
      };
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
  persistUserFleetNow(userId);

  return {
    ok: true,
    deviceId: device.id,
    command,
    status,
    executedAt,
  };
}

function extractSessionFromRequest(req: Request): {
  user: ParentUser;
  token: string;
  viaCookie: boolean;
} | null {
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME] || '';

  const token = bearerToken || cookieToken;
  if (!token) return null;
  const verified = verifySessionToken(token);
  if (!verified) return null;
  const row = findUserById(verified.id);
  if (!row) return null;

  return {
    user: toParentUser(row),
    token,
    viaCookie: !bearerToken && Boolean(cookieToken),
  };
}

function requireServerUser(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const session = extractSessionFromRequest(req);
  if (!session) {
    res.status(401).json({ ok: false, error: 'Authentication required. Please sign in.' });
    return;
  }

  // CSRF check when mutating via HttpOnly cookie without explicit Bearer token
  if (
    session.viaCookie &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())
  ) {
    const requestedWith = req.headers['x-requested-with'];
    const origin = req.headers.origin;
    const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '');
    let originHostMatches = false;
    if (origin && expectedHost) {
      try {
        originHostMatches = new URL(origin).host === expectedHost;
      } catch {
        originHostMatches = false;
      }
    }
    if (requestedWith !== 'ControlPlus' && !originHostMatches) {
      res.status(403).json({ ok: false, error: 'Request origin check failed.' });
      return;
    }
  }

  req.authUser = session.user;
  req.authViaCookie = session.viaCookie;
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });
  app.use(express.json({ limit: '6mb' }));

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: { origin: true, credentials: true },
    maxHttpBufferSize: 5e6,
  });

  // Track live connected child sockets per userId:deviceId
  const liveChildSockets = new Map<string, string>();

  async function dispatchParentCommand(
    userId: string,
    deviceId: string,
    command: ParentCommandType,
    payload?: { packageName?: string; blocked?: boolean }
  ): Promise<CommandAckResponse> {
    const state = getOrCreateUserFleet(userId);
    const device = findUserDevice(state, deviceId);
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

    const childSocketKey = `${userId}:${deviceId}`;
    const childSocketId = liveChildSockets.get(childSocketKey);
    if (childSocketId) {
      const childSocket = io.sockets.sockets.get(childSocketId);
      if (childSocket) {
        try {
          const ackRes = await childSocket
            .timeout(2500)
            .emitWithAck('parent:command', { deviceId, command, ...payload });
          const result = applyCommandToDevice(userId, state, device, command, payload);
          io.to(`parent:${userId}`).emit('device:updated', {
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

    const result = applyCommandToDevice(userId, state, device, command, payload);
    io.to(`device:${userId}:${deviceId}`).emit('parent:command', { deviceId, command, ...payload });
    io.to(`parent:${userId}`).emit('device:updated', {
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

    const verified = auth.token ? verifySessionToken(auth.token) : null;
    const ownerId = verified?.id || null;

    if (!ownerId) {
      // Allow Firebase-authenticated browser clients to join only their own device mirror rooms,
      // never broadcasting frames globally across unrelated sessions.
      socket.on('mirror:join', (data: { deviceIds?: string[] }) => {
        if (!Array.isArray(data?.deviceIds)) return;
        for (const rawId of data.deviceIds.slice(0, 250)) {
          const cleanId = String(rawId || '').trim();
          if (cleanId) socket.join(`mirror:${cleanId}`);
        }
      });

      socket.on('mirror:frame', (data: { deviceId: string; frameUrl: string; activeApp?: string; timestamp?: number }) => {
        if (!data?.deviceId || !data?.frameUrl) return;
        socket.to(`mirror:${data.deviceId}`).emit('mirror:frame', {
          deviceId: data.deviceId,
          frameUrl: data.frameUrl,
          activeApp: data.activeApp || 'Live Screen',
          timestamp: data.timestamp || Date.now(),
        });
      });
      return;
    }

    const state = getOrCreateUserFleet(ownerId);

    if (auth.role === 'child' && auth.deviceId) {
      const roomName = `device:${ownerId}:${auth.deviceId}`;
      socket.join(roomName);
      liveChildSockets.set(`${ownerId}:${auth.deviceId}`, socket.id);
      const dev = findUserDevice(state, auth.deviceId);
      if (dev) {
        dev.online = true;
        dev.lastSeenAt = Date.now();
        io.to(`parent:${ownerId}`).emit('telemetry:broadcast', {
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
      socket.join(`parent:${ownerId}`);
    }

    socket.on('parent:join', () => {
      socket.join(`parent:${ownerId}`);
    });

    socket.on('child:join', (data: { deviceId?: string }) => {
      if (!data?.deviceId) return;
      socket.join(`device:${ownerId}:${data.deviceId}`);
      liveChildSockets.set(`${ownerId}:${data.deviceId}`, socket.id);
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
        speedKmh?: number;
        activeApp?: string;
        locationLabel?: string;
        appUsage?: SyncedAppUsageInput[];
      }) => {
        const userState = getOrCreateUserFleet(ownerId);
        const device = findUserDevice(userState, payload.deviceId);
        if (!device) return;

        device.online = true;
        device.lastSeenAt = Date.now();
        if (typeof payload.battery === 'number') {
          device.battery = Math.max(0, Math.min(100, Math.round(payload.battery)));
        }
        if (typeof payload.charging === 'boolean') device.charging = payload.charging;
        if (payload.networkType) device.networkType = payload.networkType;
        if (payload.activeApp) device.activeApp = payload.activeApp;

        const hasSyncedUsage = Array.isArray(payload.appUsage) && payload.appUsage.length > 0;
        if (hasSyncedUsage) {
          ingestSyncedAppUsage(device, payload.appUsage!);
        }

        if (typeof payload.lat === 'number' && typeof payload.lng === 'number') {
          device.lat = Number(payload.lat.toFixed(6));
          device.lng = Number(payload.lng.toFixed(6));
          if (typeof payload.accuracy === 'number') {
            device.accuracy = Math.max(1, Math.round(payload.accuracy));
          }
          const resolvedSpeedKmh =
            typeof payload.speedKmh === 'number' && Number.isFinite(payload.speedKmh)
              ? Math.max(0, Math.min(250, Math.round(payload.speedKmh * 10) / 10))
              : 0;

          const geoResult = evaluateGeofenceStatus(
            device.lat,
            device.lng,
            device.groupId,
            userState.geofences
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
              speedKmh: resolvedSpeedKmh,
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
            userState.alerts.unshift(alert);
            userState.alerts = userState.alerts.slice(0, 200);
            device.unreadAlerts += 1;
            device.riskScore = Math.min(100, device.riskScore + 15);
            io.to(`parent:${ownerId}`).emit('alert:new', alert);
          }
        }

        scheduleSaveUserFleet(ownerId);
        io.to(`parent:${ownerId}`).emit('telemetry:broadcast', {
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
          ...(hasSyncedUsage
            ? {
                screenTimeUsedMin: device.screenTimeUsedMin,
                creditBalanceMin: device.creditBalanceMin,
                apps: device.apps,
              }
            : {}),
        });
      }
    );

    socket.on(
      'parent:command',
      async (
        data: { deviceId: string; command: ParentCommandType; packageName?: string; blocked?: boolean },
        ack?: (res: CommandAckResponse) => void
      ) => {
        const result = await dispatchParentCommand(ownerId, data.deviceId, data.command, {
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
        io.to(`parent:${ownerId}`).emit('mirror:frame', {
          deviceId: data.deviceId,
          frameUrl: data.frameUrl,
          activeApp: data.activeApp || 'Live Screen',
          timestamp: data.timestamp || Date.now(),
        });
      }
    );

    socket.on('disconnect', () => {
      for (const [devKey, sockId] of liveChildSockets.entries()) {
        if (sockId === socket.id) {
          liveChildSockets.delete(devKey);
          break;
        }
      }
    });
  });

  // ==================== HEALTH & MULTI-USER AUTH ROUTES ====================

  app.get('/api/health', (_req, res) => {
    const userCountRow = sqliteDb.prepare('SELECT COUNT(*) as total FROM users').get() as {
      total: number;
    };
    res.json({
      ok: true,
      service: 'Control+ Family Safety Server',
      dbEngine: 'sqlite',
      defaultProfileCapacity: DEFAULT_PROFILE_CAPACITY,
      registeredAccounts: userCountRow?.total || 0,
      serverTime: Date.now(),
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const rawPhone = String(req.body?.phone || '').trim();
    const countryIso = String(req.body?.countryIso || 'IN').trim();
    const password = String(req.body?.password || '');
    const provider = req.body?.provider === 'phone' ? 'phone' : 'email';

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ ok: false, error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!email || email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
      return;
    }
    const phoneCheck = validateInternationalPhone(rawPhone, countryIso);
    if (!phoneCheck.valid) {
      res.status(400).json({
        ok: false,
        error: phoneCheck.error || 'Please enter a valid international mobile number.',
      });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        ok: false,
        error: 'Password must be at least 6 characters long.',
      });
      return;
    }

    if (findUserByEmail(email)) {
      res.status(409).json({
        ok: false,
        error: 'An account already exists with this email address. Please sign in instead.',
      });
      return;
    }
    if (findUserByPhone(phoneCheck.e164)) {
      res.status(409).json({
        ok: false,
        error: 'An account already exists with this mobile number. Please sign in instead.',
      });
      return;
    }

    const userId = `parent-${crypto.randomUUID()}`;
    const now = Date.now();
    const passwordHash = hashPassword(password);

    sqliteDb
      .prepare(
        `INSERT INTO users (id, name, email, phone, password_hash, provider, avatar_url, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(userId, name, email, phoneCheck.e164, passwordHash, provider, DEFAULT_AVATAR, now);

    // Initialize empty fleet in SQLite for this new registered account (capacity up to 500 profiles)
    getOrCreateUserFleet(userId);

    const safeUser: ParentUser = {
      id: userId,
      name,
      email,
      phone: phoneCheck.e164,
      provider,
      avatarUrl: DEFAULT_AVATAR,
    };
    const token = signSessionToken(safeUser);
    setSessionCookie(req, res, token);
    res.status(201).json({ ok: true, user: safeUser, token });
  });

  app.post('/api/auth/login', (req, res) => {
    const rawIdentifier = String(req.body?.identifier || req.body?.email || '').trim();
    const countryIso = String(req.body?.countryIso || 'IN').trim();
    const password = String(req.body?.password || '');

    if (!rawIdentifier || !password) {
      res.status(400).json({ ok: false, error: 'Email or phone number and password are required.' });
      return;
    }

    let found: UserRow | undefined;
    if (rawIdentifier.includes('@')) {
      found = findUserByEmail(rawIdentifier.toLowerCase());
    } else {
      found = resolveUserByPhoneInput(rawIdentifier, countryIso);
    }

    if (!found || !verifyPassword(password, found.password_hash)) {
      res.status(401).json({
        ok: false,
        error: 'Invalid credentials. Please check your email/mobile number and password, or register a new account first.',
      });
      return;
    }

    getOrCreateUserFleet(found.id);
    const safeUser = toParentUser(found);
    const token = signSessionToken(safeUser);
    setSessionCookie(req, res, token);
    res.json({ ok: true, user: safeUser, token });
  });

  app.get('/api/auth/capabilities', (_req, res) => {
    res.json({
      ok: true,
      twilioSmsEnabled: isTwilioConfigured(),
      firebasePhoneAuthEnabled: Boolean(FIREBASE_PROJECT_ID),
      maxProfiles: MAX_PROFILE_CAPACITY,
    });
  });

  app.post('/api/auth/phone/check-registration', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const rawPhone = String(req.body?.phone || '').trim();
    const countryIso = String(req.body?.countryIso || 'IN').trim();
    const password = String(req.body?.password || '');

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ ok: false, error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!email || email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
      return;
    }
    const phoneCheck = validateInternationalPhone(rawPhone, countryIso);
    if (!phoneCheck.valid) {
      res.status(400).json({
        ok: false,
        error: phoneCheck.error || 'Please enter a valid international mobile number.',
      });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ ok: false, error: 'Password must be at least 6 characters long.' });
      return;
    }
    if (findUserByEmail(email)) {
      res.status(409).json({
        ok: false,
        error: 'An account already exists with this email address. Please switch to Sign In.',
      });
      return;
    }
    if (findUserByPhone(phoneCheck.e164)) {
      res.status(409).json({
        ok: false,
        error: 'An account already exists with this mobile number. Please switch to Sign In.',
      });
      return;
    }

    res.json({ ok: true, e164: phoneCheck.e164, formatted: phoneCheck.formatted });
  });

  app.post('/api/auth/phone/check', (req, res) => {
    const rawPhone = String(req.body?.phone || '').trim();
    const countryIso = String(req.body?.countryIso || 'IN').trim();
    const phoneCheck = validateInternationalPhone(rawPhone, countryIso);
    if (!phoneCheck.valid) {
      res.status(400).json({
        ok: false,
        registered: false,
        error: phoneCheck.error || 'Please enter a valid international mobile number.',
      });
      return;
    }

    const found = findUserByPhone(phoneCheck.e164);
    if (!found) {
      res.status(404).json({
        ok: false,
        registered: false,
        error: 'This phone number is not registered yet. Please register an account first before signing in with OTP.',
      });
      return;
    }

    res.json({
      ok: true,
      registered: true,
      e164: found.phone,
      name: found.name,
    });
  });

  app.post('/api/auth/otp/send', async (req, res) => {
    const purpose = req.body?.purpose === 'register' ? 'register' : 'login';
    const rawPhone = String(req.body?.phone || '').trim();
    const countryIso = String(req.body?.countryIso || 'IN').trim();

    const phoneCheck = validateInternationalPhone(rawPhone, countryIso);
    if (!phoneCheck.valid) {
      res.status(400).json({
        ok: false,
        error: phoneCheck.error || 'Please enter a valid international mobile number.',
      });
      return;
    }

    let pendingUserJson: string | null = null;
    let targetEmail: string | null = null;

    if (purpose === 'register') {
      const name = String(req.body?.name || '').trim();
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');

      if (name.length < 2 || name.length > 100) {
        res.status(400).json({ ok: false, error: 'Please enter your full name (at least 2 characters).' });
        return;
      }
      if (!email || email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ ok: false, error: 'Password must be at least 6 characters long.' });
        return;
      }
      if (findUserByEmail(email)) {
        res.status(409).json({
          ok: false,
          error: 'An account already exists with this email address. Please switch to Sign In.',
        });
        return;
      }
      if (findUserByPhone(phoneCheck.e164)) {
        res.status(409).json({
          ok: false,
          error: 'An account already exists with this mobile number. Please switch to Sign In.',
        });
        return;
      }

      targetEmail = email;
      pendingUserJson = JSON.stringify({
        name,
        email,
        phone: phoneCheck.e164,
        passwordHash: hashPassword(password),
      });
    } else {
      const existing = findUserByPhone(phoneCheck.e164);
      if (!existing) {
        res.status(404).json({
          ok: false,
          error: 'This mobile number is not registered yet. Please switch to Register first.',
        });
        return;
      }
      targetEmail = existing.email;
    }

    const now = Date.now();
    const recentRow = sqliteDb
      .prepare(
        'SELECT COUNT(*) as cnt FROM otp_challenges WHERE phone = ? AND created_at > ?'
      )
      .get(phoneCheck.e164, now - 3600_000) as { cnt: number } | undefined;
    if ((recentRow?.cnt || 0) >= 12) {
      res.status(429).json({
        ok: false,
        error: 'Too many OTP requests for this number. Please wait before trying again.',
      });
      return;
    }

    sqliteDb
      .prepare('UPDATE otp_challenges SET consumed = 1 WHERE phone = ? AND consumed = 0')
      .run(phoneCheck.e164);

    const otpCode = String(crypto.randomInt(100000, 1000000));
    const challengeId = `otp-${crypto.randomUUID()}`;
    const expiresAt = now + 5 * 60_000;

    sqliteDb
      .prepare(
        `INSERT INTO otp_challenges (id, purpose, phone, email, pending_user_json, code_hash, attempts, expires_at, consumed, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, 0, ?)`
      )
      .run(
        challengeId,
        purpose,
        phoneCheck.e164,
        targetEmail,
        pendingUserJson,
        hashPassword(otpCode),
        expiresAt,
        now
      );

    if (!isTwilioConfigured()) {
      res.status(501).json({
        ok: false,
        useFirebaseSms: true,
        error: 'Twilio SMS gateway is not configured on this server; verifying via Firebase Phone SMS.',
      });
      return;
    }

    try {
      const sentViaTwilio = await dispatchCarrierSmsOtp(phoneCheck.e164, otpCode);
      if (!sentViaTwilio) {
        res.status(502).json({
          ok: false,
          error: 'Unable to dispatch SMS verification code via Twilio gateway.',
        });
        return;
      }
      res.json({
        ok: true,
        challengeId,
        purpose,
        e164: phoneCheck.e164,
        formatted: phoneCheck.formatted,
        deliveryMode: 'sms',
        expiresInSec: 300,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to dispatch SMS verification code.',
      });
    }
  });

  app.post('/api/auth/otp/verify', (req, res) => {
    const challengeId = String(req.body?.challengeId || '').trim();
    const otpCode = String(req.body?.otpCode || '').trim();

    if (!challengeId) {
      res.status(400).json({ ok: false, error: 'Missing OTP verification session. Request a fresh code.' });
      return;
    }
    if (!/^\d{6}$/.test(otpCode)) {
      res.status(400).json({ ok: false, error: 'Please enter the exact 6-digit OTP code.' });
      return;
    }

    const row = sqliteDb
      .prepare('SELECT * FROM otp_challenges WHERE id = ?')
      .get(challengeId) as
      | {
          id: string;
          purpose: string;
          phone: string;
          email: string | null;
          pending_user_json: string | null;
          code_hash: string;
          attempts: number;
          expires_at: number;
          consumed: number;
        }
      | undefined;

    if (!row || row.consumed) {
      res.status(400).json({
        ok: false,
        error: 'This OTP challenge has already been used or replaced. Please request a new OTP.',
      });
      return;
    }
    if (Date.now() > row.expires_at) {
      sqliteDb.prepare('UPDATE otp_challenges SET consumed = 1 WHERE id = ?').run(row.id);
      res.status(410).json({
        ok: false,
        error: 'This OTP code has expired (5-minute limit). Please request a new OTP.',
      });
      return;
    }
    if (row.attempts >= 5) {
      sqliteDb.prepare('UPDATE otp_challenges SET consumed = 1 WHERE id = ?').run(row.id);
      res.status(429).json({
        ok: false,
        error: 'Maximum OTP attempts exceeded. Please request a new verification code.',
      });
      return;
    }

    const nextAttempts = row.attempts + 1;
    sqliteDb
      .prepare('UPDATE otp_challenges SET attempts = ? WHERE id = ?')
      .run(nextAttempts, row.id);

    if (!verifyPassword(otpCode, row.code_hash)) {
      const remaining = Math.max(0, 5 - nextAttempts);
      if (remaining === 0) {
        sqliteDb.prepare('UPDATE otp_challenges SET consumed = 1 WHERE id = ?').run(row.id);
      }
      res.status(401).json({
        ok: false,
        error:
          remaining > 0
            ? `Incorrect 6-digit OTP code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            : 'Incorrect OTP code. Maximum attempts reached — please request a new code.',
      });
      return;
    }

    sqliteDb.prepare('UPDATE otp_challenges SET consumed = 1 WHERE id = ?').run(row.id);

    if (row.purpose === 'register') {
      if (!row.pending_user_json) {
        res.status(400).json({ ok: false, error: 'Registration payload missing. Please register again.' });
        return;
      }
      const pending = JSON.parse(row.pending_user_json) as {
        name: string;
        email: string;
        phone: string;
        passwordHash: string;
      };
      if (findUserByEmail(pending.email) || findUserByPhone(pending.phone)) {
        res.status(409).json({
          ok: false,
          error: 'An account was already created with this email or mobile number. Please sign in.',
        });
        return;
      }
      const userId = `parent-${crypto.randomUUID()}`;
      const now = Date.now();
      sqliteDb
        .prepare(
          `INSERT INTO users (id, name, email, phone, password_hash, provider, avatar_url, created_at)
           VALUES (?, ?, ?, ?, ?, 'phone', ?, ?)`
        )
        .run(
          userId,
          pending.name,
          pending.email,
          pending.phone,
          pending.passwordHash,
          DEFAULT_AVATAR,
          now
        );
      getOrCreateUserFleet(userId);
      const safeUser: ParentUser = {
        id: userId,
        name: pending.name,
        email: pending.email,
        phone: pending.phone,
        provider: 'phone',
        avatarUrl: DEFAULT_AVATAR,
      };
      const token = signSessionToken(safeUser);
      setSessionCookie(req, res, token);
      res.status(201).json({ ok: true, user: safeUser, token });
      return;
    }

    const existingUser = findUserByPhone(row.phone);
    if (!existingUser) {
      res.status(404).json({
        ok: false,
        error: 'No registered parent account found for this phone number. Please register first.',
      });
      return;
    }

    getOrCreateUserFleet(existingUser.id);
    const safeUser = toParentUser(existingUser);
    const token = signSessionToken(safeUser);
    setSessionCookie(req, res, token);
    res.json({ ok: true, user: safeUser, token });
  });

  app.post('/api/auth/phone/register-firebase', async (req, res) => {
    const idToken = String(req.body?.idToken || '').trim();
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!idToken) {
      res.status(400).json({ ok: false, error: 'Firebase phone verification token is required.' });
      return;
    }
    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ ok: false, error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!email || email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ ok: false, error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ ok: false, error: 'Password must be at least 6 characters long.' });
      return;
    }

    try {
      const verified = await verifyFirebasePhoneIdToken(idToken);
      if (findUserByEmail(email)) {
        res.status(409).json({
          ok: false,
          error: 'An account already exists with this email address. Please sign in instead.',
        });
        return;
      }
      if (findUserByPhone(verified.phoneNumber)) {
        res.status(409).json({
          ok: false,
          error: 'An account already exists with this mobile number. Please sign in instead.',
        });
        return;
      }

      const userId = `parent-${crypto.randomUUID()}`;
      const now = Date.now();
      sqliteDb
        .prepare(
          `INSERT INTO users (id, name, email, phone, password_hash, provider, avatar_url, created_at)
           VALUES (?, ?, ?, ?, ?, 'phone', ?, ?)`
        )
        .run(
          userId,
          name,
          email,
          verified.phoneNumber,
          hashPassword(password),
          DEFAULT_AVATAR,
          now
        );

      getOrCreateUserFleet(userId);
      const safeUser: ParentUser = {
        id: userId,
        name,
        email,
        phone: verified.phoneNumber,
        provider: 'phone',
        avatarUrl: DEFAULT_AVATAR,
      };
      const token = signSessionToken(safeUser);
      setSessionCookie(req, res, token);
      res.status(201).json({ ok: true, user: safeUser, token });
    } catch (err) {
      res.status(401).json({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Unable to verify Firebase phone registration token.',
      });
    }
  });

  app.post('/api/auth/phone/verify-firebase', async (req, res) => {
    const idToken = String(req.body?.idToken || '').trim();
    if (!idToken) {
      res.status(400).json({ ok: false, error: 'Firebase phone verification token is required.' });
      return;
    }

    try {
      const verified = await verifyFirebasePhoneIdToken(idToken);
      const found = findUserByPhone(verified.phoneNumber);
      if (!found) {
        res.status(404).json({
          ok: false,
          error: 'No registered parent account found for this phone number. Please register first.',
        });
        return;
      }

      getOrCreateUserFleet(found.id);
      const safeUser = toParentUser(found);
      const token = signSessionToken(safeUser);
      setSessionCookie(req, res, token);
      res.json({ ok: true, user: safeUser, token });
    } catch (err) {
      res.status(401).json({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Unable to verify Firebase phone authentication token.',
      });
    }
  });

  app.get('/api/auth/me', (req, res) => {
    const session = extractSessionFromRequest(req);
    if (!session) {
      res.status(401).json({ ok: false, error: 'Invalid or expired session token.' });
      return;
    }
    const freshToken = signSessionToken(session.user);
    res.json({ ok: true, user: session.user, token: freshToken });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // ==================== AUTHENTICATED PER-USER FLEET ROUTES ====================

  app.get('/api/fleet', requireServerUser, (req: AuthenticatedRequest, res) => {
    const state = getOrCreateUserFleet(req.authUser!.id);
    res.json({ ok: true, state });
  });

  app.post('/api/fleet/pair', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const code = String(req.body?.code || '').trim().toUpperCase();
    const childName = String(req.body?.childName || '').trim();
    const rawPhone = String(req.body?.phone || '').trim();
    const countryIso = String(req.body?.countryIso || 'IN').trim();
    const deviceModel = String(req.body?.deviceModel || '').trim() || 'Android 15 Device';

    if (childName.length < 2) {
      res.status(400).json({ ok: false, error: 'Child full name is required (at least 2 characters).' });
      return;
    }
    const phoneCheck = validateInternationalPhone(rawPhone, countryIso);
    if (!phoneCheck.valid) {
      res.status(400).json({ ok: false, error: phoneCheck.error || 'Valid mobile number is required.' });
      return;
    }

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
        persistUserFleetNow(userId);
        io.to(`parent:${userId}`).emit('device:updated', {
          device: existing,
          quadSlots: state.quadSlots,
        });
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

    if (state.devices.length >= MAX_PROFILE_CAPACITY) {
      res.status(400).json({
        ok: false,
        error: `Account limit of ${MAX_PROFILE_CAPACITY} child profiles reached.`,
      });
      return;
    }

    const nextIdx = state.devices.length + 1;
    const newId = `CH-${Date.now().toString(36).toUpperCase().slice(-5)}-${String(nextIdx).padStart(3, '0')}`;
    const newDevice = createCleanPairedDevice({
      id: newId,
      childName,
      phone: phoneCheck.formatted,
      deviceModel,
      groupId: matchedGroup.id,
      groupName: matchedGroup.name,
      pairingCode: isValidIndividualOtp(code) ? code : matchedGroup.masterCode,
    });

    state.devices.unshift(newDevice);
    if (state.quadSlots.length < 4 && !state.quadSlots.includes(newDevice.id)) {
      state.quadSlots = [...state.quadSlots, newDevice.id];
    }
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('fleet:sync', state);
    res.status(201).json({ ok: true, device: newDevice, mode: 'NEW_DEVICE_PAIRED' });
  });

  app.delete('/api/devices/:id', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    state.devices = state.devices.filter((d) => d.id !== req.params.id);
    state.quadSlots = state.quadSlots.filter((id) => id !== req.params.id);
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('fleet:sync', state);
    res.json({ ok: true, deviceId: req.params.id });
  });

  app.post('/api/fleet/bulk-action', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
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
      io.to(`device:${userId}:${dev.id}`).emit('parent:command', {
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

    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('fleet:sync', state);
    res.json({ ok: true, updatedCount, action });
  });

  app.post('/api/devices/:id/command', requireServerUser, async (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const command = req.body?.command as ParentCommandType;
    const ack = await dispatchParentCommand(userId, req.params.id, command, {
      packageName: req.body?.packageName,
      blocked: req.body?.blocked,
    });
    const isClientError =
      ack.status === 'DEVICE_NOT_FOUND' || ack.status === 'UNSUPPORTED_COMMAND';
    res.status(isClientError ? 400 : 200).json(ack);
  });

  app.patch('/api/devices/:id/apps/:appId', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const device = findUserDevice(state, req.params.id);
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
    persistUserFleetNow(userId);
    io.to(`device:${userId}:${device.id}`).emit('app:block', {
      packageName: appRule.packageName,
      blocked: appRule.blocked,
      hidden: Boolean(appRule.hidden),
      suspended: Boolean(appRule.suspended),
      dailyLimitMinutes: appRule.dailyLimitMinutes,
    });
    io.to(`parent:${userId}`).emit('device:updated', { device, quadSlots: state.quadSlots });
    res.json({ ok: true, device });
  });

  app.patch('/api/devices/:id/restrictions', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const device = findUserDevice(state, req.params.id);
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
    device.restrictions = base;
    device.lastSeenAt = Date.now();
    persistUserFleetNow(userId);
    io.to(`device:${userId}:${device.id}`).emit('device:restrictions', base);
    io.to(`parent:${userId}`).emit('device:updated', { device, quadSlots: state.quadSlots });
    res.json({ ok: true, device, restrictions: base });
  });

  app.post('/api/devices/:id/credits', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const device = findUserDevice(state, req.params.id);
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
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('device:updated', { device, quadSlots: state.quadSlots });
    res.json({ ok: true, device, creditBalanceMin: device.creditBalanceMin });
  });

  app.post('/api/devices/:id/preset', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const device = findUserDevice(state, req.params.id);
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
    persistUserFleetNow(userId);
    io.to(`device:${userId}:${device.id}`).emit('parent:command', {
      deviceId: device.id,
      command: device.screenLocked ? 'LOCK_DEVICE' : 'UNLOCK_DEVICE',
    });
    io.to(`parent:${userId}`).emit('device:updated', { device, quadSlots: state.quadSlots });
    res.json({ ok: true, device, preset });
  });

  app.patch('/api/devices/:id/policy', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const device = findUserDevice(state, req.params.id);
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
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('device:updated', { device, quadSlots: state.quadSlots });
    res.json({ ok: true, device });
  });

  app.patch('/api/devices/:id/web-filter', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const device = findUserDevice(state, req.params.id);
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
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('device:updated', { device, quadSlots: state.quadSlots });
    res.json({ ok: true, device });
  });

  app.patch('/api/devices/:id/contacts/:contactId', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const device = findUserDevice(state, req.params.id);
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
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('device:updated', { device, quadSlots: state.quadSlots });
    res.json({ ok: true, device });
  });

  app.post('/api/devices/:id/contacts', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const device = findUserDevice(state, req.params.id);
    if (!device) {
      res.status(404).json({ ok: false, error: 'Device not found' });
      return;
    }
    const name = String(req.body?.name || '').trim() || 'Unsaved Contact';
    const rawPhone = String(req.body?.phone || '').trim();
    const countryIso = String(req.body?.countryIso || 'IN').trim();
    const phoneCheck = validateInternationalPhone(rawPhone, countryIso);
    if (!phoneCheck.valid) {
      res.status(400).json({ ok: false, error: phoneCheck.error || 'Valid phone number is required' });
      return;
    }
    const trustStatus = (['trusted', 'watch', 'blocked'].includes(String(req.body?.trustStatus))
      ? req.body.trustStatus
      : 'watch') as ContactTrustStatus;
    const created = {
      id: `cnt-live-${Date.now()}`,
      name,
      phone: phoneCheck.formatted,
      trustStatus,
      category: (req.body?.category || 'Unknown') as 'Family' | 'School' | 'Friend' | 'Unknown' | 'Blocked',
      savedOnDevice: req.body?.savedOnDevice !== false,
      callCount: 1,
      lastContactedAt: Date.now(),
      riskNote: req.body?.riskNote ? String(req.body.riskNote) : undefined,
    };
    device.contacts.unshift(created);
    device.contacts = device.contacts.slice(0, 100);
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('device:updated', { device, quadSlots: state.quadSlots });
    res.status(201).json({ ok: true, contact: created, device });
  });

  app.post('/api/devices/:id/sync-metadata', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const device = findUserDevice(state, req.params.id);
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
        const direction = normalizeCallDirection(call?.direction);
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
      device.callLogs = device.callLogs.slice(0, 100);
    }
    if (Array.isArray(req.body?.appUsage)) {
      ingestSyncedAppUsage(device, req.body.appUsage);
    }
    device.lastSeenAt = now;
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('device:updated', { device, quadSlots: state.quadSlots });
    res.json({
      ok: true,
      syncedContacts: device.contacts.length,
      syncedCalls: device.callLogs.length,
      syncedApps: device.apps.length,
      device,
    });
  });

  app.get('/api/devices/:id/whatsapp-audit.db', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const device = findUserDevice(state, req.params.id);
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
        `attachment; filename="ControlPlus-${device.id}-${safeName}-whatsapp-audit.db"`
      );
      res.send(dbBuffer);
    } catch (err) {
      console.error('Failed to build SQLite .db export:', err);
      res.status(500).json({ ok: false, error: 'Unable to generate SQLite .db archive' });
    }
  });

  app.post('/api/devices/:id/whatsapp-sync', requireServerUser, async (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const device = findUserDevice(state, req.params.id);
    if (!device) {
      res.status(404).json({ ok: false, error: 'Device not found' });
      return;
    }
    const ack = await dispatchParentCommand(userId, device.id, 'REQUEST_WHATSAPP_SYNC');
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

  app.post('/api/geofences', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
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
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('fleet:sync', state);
    res.status(201).json({ ok: true, zone, geofences: state.geofences });
  });

  app.patch('/api/geofences/:id/toggle', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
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
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('fleet:sync', state);
    res.json({ ok: true, zone, geofences: state.geofences });
  });

  app.delete('/api/geofences/:id', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    state.geofences = state.geofences.filter((z) => z.id !== req.params.id);
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('fleet:sync', state);
    res.json({ ok: true, geofences: state.geofences });
  });

  app.post('/api/keywords', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const keyword = String(req.body?.keyword || '').trim().toLowerCase();
    if (!keyword || keyword.length < 2) {
      res.status(400).json({ ok: false, error: 'Enter a keyword with at least 2 characters.' });
      return;
    }
    if (!Array.isArray(state.customKeywords)) state.customKeywords = [];
    if (!state.customKeywords.includes(keyword)) {
      state.customKeywords.unshift(keyword);
    }
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('fleet:sync', state);
    res.status(201).json({ ok: true, customKeywords: state.customKeywords });
  });

  app.delete('/api/keywords/:keyword', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const target = decodeURIComponent(req.params.keyword).trim().toLowerCase();
    state.customKeywords = (state.customKeywords || []).filter((k) => k !== target);
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('fleet:sync', state);
    res.json({ ok: true, customKeywords: state.customKeywords });
  });

  app.patch('/api/alerts/:id/ack', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const alert = state.alerts.find((a) => a.id === req.params.id);
    if (!alert) {
      res.status(404).json({ ok: false, error: 'Alert not found' });
      return;
    }
    alert.acknowledged = true;
    const device = findUserDevice(state, alert.deviceId);
    if (device && device.unreadAlerts > 0) {
      device.unreadAlerts -= 1;
    }
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('fleet:sync', state);
    res.json({ ok: true, alert });
  });

  app.post('/api/alerts/sos', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const deviceId = String(req.body?.deviceId || 'DEV-001');
    const device = findUserDevice(state, deviceId);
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
    state.alerts = state.alerts.slice(0, 200);
    device.unreadAlerts += 1;
    device.riskScore = 100;
    device.lastSeenAt = Date.now();
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('alert:new', alert);
    io.to(`parent:${userId}`).emit('device:updated', { device, quadSlots: state.quadSlots });
    res.status(201).json({ ok: true, alert });
  });

  app.post('/api/alerts/ingest', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const deviceId = String(req.body?.deviceId || 'DEV-001');
    const device = findUserDevice(state, deviceId);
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
    state.alerts = state.alerts.slice(0, 200);
    device.unreadAlerts += 1;
    device.riskScore = Math.min(100, device.riskScore + 18);
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('alert:new', alert);
    io.to(`parent:${userId}`).emit('device:updated', { device, quadSlots: state.quadSlots });
    res.status(201).json({ ok: true, alert, scan });
  });

  app.post('/api/quad-slots', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const slots: string[] = Array.isArray(req.body?.quadSlots)
      ? req.body.quadSlots.slice(0, 4).map(String)
      : [];
    state.quadSlots = slots;
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('fleet:sync', state);
    res.json({ ok: true, quadSlots: state.quadSlots });
  });

  app.post('/api/snapshots', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    const deviceId = String(req.body?.deviceId || 'DEV-001');
    const device = findUserDevice(state, deviceId);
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
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('fleet:sync', state);
    res.status(201).json({ ok: true, snapshot: snap });
  });

  app.delete('/api/snapshots/:id', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const state = getOrCreateUserFleet(userId);
    state.snapshots = state.snapshots.filter((s) => s.id !== req.params.id);
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('fleet:sync', state);
    res.json({ ok: true, snapshots: state.snapshots });
  });

  app.post('/api/reset', requireServerUser, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const fresh = createEmptyFleetState();
    fleetCache.set(userId, fresh);
    persistUserFleetNow(userId);
    io.to(`parent:${userId}`).emit('fleet:sync', fresh);
    res.json({ ok: true, state: fresh });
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
    console.log(`Control+ server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Control+ server:', err);
  process.exit(1);
});
