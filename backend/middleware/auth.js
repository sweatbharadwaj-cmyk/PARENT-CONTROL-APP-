import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { verifyFirebaseGoogleIdToken } from '../config/firebase.js';

const runtimeJwtSecret =
  process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
    ? process.env.JWT_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const runtimeRefreshSecret =
  process.env.JWT_REFRESH_SECRET &&
  process.env.JWT_REFRESH_SECRET.trim().length >= 16
    ? process.env.JWT_REFRESH_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export function signParentTokens(parentUser) {
  const payload = {
    sub: String(parentUser._id),
    role: 'parent',
    email: parentUser.email,
  };

  const accessToken = jwt.sign(payload, runtimeJwtSecret, {
    expiresIn: '1h',
  });
  const refreshToken = jwt.sign(payload, runtimeRefreshSecret, {
    expiresIn: '30d',
  });

  return { accessToken, refreshToken };
}

export function signChildDeviceToken(childDevice) {
  return jwt.sign(
    {
      sub: childDevice.deviceId,
      role: 'child',
      parentId: String(childDevice.parentId),
      groupId: childDevice.groupId ? String(childDevice.groupId) : null,
      deviceObjectId: String(childDevice._id),
    },
    runtimeJwtSecret,
    { expiresIn: '90d' },
  );
}

export function verifyRefreshJwt(token) {
  return jwt.verify(token, runtimeRefreshSecret);
}

export function verifyAccessJwt(token) {
  return jwt.verify(token, runtimeJwtSecret);
}

export function hashToken(raw) {
  return crypto.createHash('sha256').update(String(raw)).digest('hex');
}

export function sanitizePlainString(value, maxLen = 200) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\$<>]/g, '').trim().slice(0, maxLen);
}

export function isSafeObjectId(id) {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
}

export function parseCursorQuery(query) {
  const rawLimit = Number(query.limit);
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(100, Math.floor(rawLimit)))
    : 50;

  let beforeDate = null;
  if (typeof query.cursor === 'string' && query.cursor.trim()) {
    const parsed = new Date(query.cursor);
    if (!Number.isNaN(parsed.getTime())) {
      beforeDate = parsed;
    }
  }
  return { limit, beforeDate };
}

export async function verifyGoogleTokenMiddleware(req, res, next) {
  const { idToken } = req.body || {};
  if (typeof idToken !== 'string' || !idToken.trim()) {
    res.status(400).json({ error: 'Firebase Google idToken is required.' });
    return;
  }

  try {
    const decoded = await verifyFirebaseGoogleIdToken(idToken.trim());
    req.firebaseUser = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid or expired Google ID token.' });
  }
}

export function verifyParentAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  try {
    const decoded = verifyAccessJwt(token);
    if (decoded.role !== 'parent' || !isSafeObjectId(decoded.sub)) {
      res.status(403).json({ error: 'Parent access required.' });
      return;
    }
    req.parentId = decoded.sub;
    req.userEmail = decoded.email;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired access token.' });
  }
}

export function verifyChildDeviceAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

  if (!token) {
    res.status(401).json({ error: 'Child device authentication required.' });
    return;
  }

  try {
    const decoded = verifyAccessJwt(token);
    if (
      decoded.role !== 'child' ||
      typeof decoded.sub !== 'string' ||
      !isSafeObjectId(decoded.parentId)
    ) {
      res.status(403).json({ error: 'Valid child device token required.' });
      return;
    }
    req.childAuth = {
      deviceId: decoded.sub,
      parentId: decoded.parentId,
      groupId: decoded.groupId || null,
      deviceObjectId: decoded.deviceObjectId,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired child token.' });
  }
}
