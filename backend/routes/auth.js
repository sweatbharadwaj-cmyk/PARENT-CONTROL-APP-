import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import express from 'express';
import {
  hashToken,
  sanitizePlainString,
  signParentTokens,
  verifyGoogleTokenMiddleware,
  verifyParentAuth,
  verifyRefreshJwt,
} from '../middleware/auth.js';
import { ParentUser } from '../models/index.js';

const router = express.Router();

function serializeParent(user) {
  return {
    id: String(user._id),
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl || '',
    authProvider: user.authProvider,
  };
}

// POST /api/auth/google — Firebase Google ID Token Sign-In
router.post('/google', verifyGoogleTokenMiddleware, async (req, res) => {
  try {
    const { uid, email, name, picture } = req.firebaseUser;
    if (!email) {
      res.status(400).json({ error: 'Google account email is required.' });
      return;
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const cleanName = sanitizePlainString(name || cleanEmail.split('@')[0], 120);
    const fcmToken = sanitizePlainString(req.body?.fcmToken, 400);

    let user = await ParentUser.findOne({
      $or: [{ googleId: uid }, { email: cleanEmail }],
    });

    if (!user) {
      user = await ParentUser.create({
        googleId: uid,
        email: cleanEmail,
        name: cleanName,
        avatarUrl: typeof picture === 'string' ? picture : '',
        authProvider: 'google',
        fcmTokens: fcmToken ? [fcmToken] : [],
      });
    } else {
      user.googleId = user.googleId || uid;
      user.name = cleanName || user.name;
      if (typeof picture === 'string' && picture) user.avatarUrl = picture;
      if (user.authProvider === 'password') user.authProvider = 'both';
      if (fcmToken && !user.fcmTokens.includes(fcmToken)) {
        user.fcmTokens = [...user.fcmTokens.slice(-4), fcmToken];
      }
      user.lastLoginAt = new Date();
    }

    const { accessToken, refreshToken } = signParentTokens(user);
    user.refreshTokenHash = hashToken(refreshToken);
    await user.save();

    res.json({
      parent: serializeParent(user),
      accessToken,
      refreshToken,
    });
  } catch (err) {
    console.error('Google auth error:', err);
    res.status(500).json({ error: 'Authentication failed.' });
  }
});

// POST /api/auth/register — Email/Password Fallback Registration
router.post('/register', async (req, res) => {
  try {
    const email = sanitizePlainString(req.body?.email, 160).toLowerCase();
    const name = sanitizePlainString(req.body?.name, 120);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !email.includes('@') || password.length < 8) {
      res.status(400).json({
        error: 'Valid email and password (minimum 8 characters) are required.',
      });
      return;
    }

    const existing = await ParentUser.findOne({ email });
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await ParentUser.create({
      email,
      name: name || email.split('@')[0],
      passwordHash,
      authProvider: 'password',
    });

    const { accessToken, refreshToken } = signParentTokens(user);
    user.refreshTokenHash = hashToken(refreshToken);
    await user.save();

    res.status(201).json({
      parent: serializeParent(user),
      accessToken,
      refreshToken,
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed.' });
  }
});

// POST /api/auth/login — Email/Password Fallback Login
router.post('/login', async (req, res) => {
  try {
    const email = sanitizePlainString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const fcmToken = sanitizePlainString(req.body?.fcmToken, 400);

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = await ParentUser.findOne({ email });
    if (!user || !user.passwordHash) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    if (fcmToken && !user.fcmTokens.includes(fcmToken)) {
      user.fcmTokens = [...user.fcmTokens.slice(-4), fcmToken];
    }
    user.lastLoginAt = new Date();

    const { accessToken, refreshToken } = signParentTokens(user);
    user.refreshTokenHash = hashToken(refreshToken);
    await user.save();

    res.json({
      parent: serializeParent(user),
      accessToken,
      refreshToken,
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed.' });
  }
});

// GET /api/auth/me — Current Parent Profile
router.get('/me', verifyParentAuth, async (req, res) => {
  try {
    const user = await ParentUser.findById(req.parentId).lean();
    if (!user) {
      res.status(404).json({ error: 'Parent user not found.' });
      return;
    }
    res.json({ parent: serializeParent(user) });
  } catch (err) {
    console.error('Get profile error:', err);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

// POST /api/auth/refresh — Rotate Access & Refresh Tokens
router.post('/refresh', async (req, res) => {
  try {
    const token =
      typeof req.body?.refreshToken === 'string' ? req.body.refreshToken.trim() : '';
    if (!token) {
      res.status(400).json({ error: 'refreshToken is required.' });
      return;
    }

    const decoded = verifyRefreshJwt(token);
    const user = await ParentUser.findById(decoded.sub);
    if (!user || !user.refreshTokenHash) {
      res.status(401).json({ error: 'Session revoked.' });
      return;
    }

    const presentedHash = Buffer.from(hashToken(token));
    const storedHash = Buffer.from(user.refreshTokenHash);
    if (
      presentedHash.length !== storedHash.length ||
      !crypto.timingSafeEqual(presentedHash, storedHash)
    ) {
      res.status(401).json({ error: 'Invalid refresh token.' });
      return;
    }

    const nextTokens = signParentTokens(user);
    user.refreshTokenHash = hashToken(nextTokens.refreshToken);
    await user.save();

    res.json({
      parent: serializeParent(user),
      ...nextTokens,
    });
  } catch {
    res.status(401).json({ error: 'Expired or invalid refresh token.' });
  }
});

// POST /api/auth/logout
router.post('/logout', verifyParentAuth, async (req, res) => {
  try {
    const fcmToken = sanitizePlainString(req.body?.fcmToken, 400);
    const update = { $set: { refreshTokenHash: '' } };
    if (fcmToken) {
      update.$pull = { fcmTokens: fcmToken };
    }
    await ParentUser.updateOne({ _id: req.parentId }, update);
    res.json({ ok: true });
  } catch (err) {
    console.error('Logout error:', err);
    res.status(500).json({ error: 'Logout failed.' });
  }
});

export default router;
