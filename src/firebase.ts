import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  FleetDevice,
  GeofenceZone,
  NotificationAlert,
} from './shared/types';

export const SCOPES = ['https://www.googleapis.com/auth/drive.file'];

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export function createConfiguredGoogleProvider(
  loginHint?: string,
  includeDriveScope = true
): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  if (includeDriveScope) {
    SCOPES.forEach((scope) => provider.addScope(scope));
  }
  const params: Record<string, string> = {
    prompt: 'select_account',
  };
  const cleanHint = (loginHint || '').trim();
  if (cleanHint && cleanHint.includes('@')) {
    params.login_hint = cleanHint;
  }
  provider.setCustomParameters(params);
  return provider;
}

export const googleProvider = createConfiguredGoogleProvider();

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;
export const GCP_OAUTH_AUDIENCE_URL = `https://console.cloud.google.com/auth/audience?project=${firebaseConfig.projectId}`;

// In-memory ONLY OAuth access token cache (never written to localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export function formatGoogleAuthError(error: unknown): {
  code: string;
  message: string;
  isPopupIssue: boolean;
  isAccessDenied: boolean;
} {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const rawMsg = error instanceof Error ? error.message : String(error || '');
  const lower = `${code} ${rawMsg}`.toLowerCase();

  if (
    lower.includes('access_denied') ||
    lower.includes('403') ||
    lower.includes('verification') ||
    lower.includes('developer-approved')
  ) {
    return {
      code: 'auth/access-denied',
      message:
        `Google Cloud project (${FIREBASE_PROJECT_ID}) abhi "Testing" mode mein hai, isliye Google ne Error 403: access_denied dikhaya. Niche "Open Google Cloud Test Users" link par jakar apna Gmail "Test users" mein add karein (ya Publish App click karein), phir dobara Sign in karein.`,
      isPopupIssue: false,
      isAccessDenied: true,
    };
  }
  if (code === 'auth/popup-closed-by-user' || rawMsg.includes('popup-closed-by-user')) {
    return {
      code: 'auth/popup-closed-by-user',
      message:
        'Google Sign-In popup band ho gaya. Agar popup mein "Error 403: access_denied" aaya tha to niche "Fix Error 403" steps follow karein, ya "Cloud Sync Only" / "Sign in via Redirect" try karein.',
      isPopupIssue: true,
      isAccessDenied: false,
    };
  }
  if (code === 'auth/popup-blocked' || rawMsg.includes('popup-blocked')) {
    return {
      code: 'auth/popup-blocked',
      message:
        'Browser ne Google Sign-In popup block kar diya. Pop-ups allow karein ya niche "Sign in via Redirect" button dabakar login karein.',
      isPopupIssue: true,
      isAccessDenied: false,
    };
  }
  if (code === 'auth/cancelled-popup-request' || rawMsg.includes('cancelled-popup-request')) {
    return {
      code: 'auth/cancelled-popup-request',
      message: 'Previous Google Sign-In popup cancel ho gaya. Ek baar aur click karein.',
      isPopupIssue: true,
      isAccessDenied: false,
    };
  }
  if (code === 'auth/unauthorized-domain' || rawMsg.includes('unauthorized-domain')) {
    return {
      code: 'auth/unauthorized-domain',
      message:
        'Current preview domain Firebase Authorized Domains mein allow nahi hai. App ko official URL par open karein.',
      isPopupIssue: false,
      isAccessDenied: false,
    };
  }
  return {
    code: code || 'auth/unknown',
    message: rawMsg || 'Google Sign-In complete nahi ho paya. Dobara try karein.',
    isPopupIssue: false,
    isAccessDenied: false,
  };
}

export const initGoogleAuth = (
  onAuthSuccess?: (user: User, token: string | null) => void,
  onAuthFailure?: () => void
) => {
  let redirectCheckDone = false;
  let unsubscribed = false;

  void getRedirectResult(auth)
    .then((result) => {
      if (unsubscribed) return;
      if (result) {
        const credential = GoogleAuthProvider.credentialFromResult(result);
        cachedAccessToken = credential?.accessToken || null;
        redirectCheckDone = true;
        onAuthSuccess?.(result.user, cachedAccessToken);
        return;
      }
      redirectCheckDone = true;
      if (auth.currentUser) {
        onAuthSuccess?.(auth.currentUser, cachedAccessToken);
      } else if (!isSigningIn) {
        onAuthFailure?.();
      }
    })
    .catch(() => {
      if (unsubscribed) return;
      redirectCheckDone = true;
      if (auth.currentUser) {
        onAuthSuccess?.(auth.currentUser, cachedAccessToken);
      } else if (!isSigningIn) {
        onAuthFailure?.();
      }
    });

  const unsub = onAuthStateChanged(auth, (user: User | null) => {
    if (!redirectCheckDone) return;
    if (user) {
      if (!isSigningIn) {
        onAuthSuccess?.(user, cachedAccessToken);
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });

  return () => {
    unsubscribed = true;
    unsub();
  };
};

export const googleSignInWithDrive = async (
  loginHint?: string
): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const provider = createConfiguredGoogleProvider(loginHint, true);
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google Drive permission token was not returned. Please try signing in again.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const googleSignInCloudOnly = async (
  loginHint?: string
): Promise<{
  user: User;
  accessToken: null;
}> => {
  try {
    isSigningIn = true;
    const provider = createConfiguredGoogleProvider(loginHint, false);
    const result = await signInWithPopup(auth, provider);
    cachedAccessToken = null;
    return { user: result.user, accessToken: null };
  } finally {
    isSigningIn = false;
  }
};

export const connectGoogleDriveScope = async (
  loginHint?: string
): Promise<{
  user: User;
  accessToken: string;
}> => {
  const hint = loginHint || auth.currentUser?.email || undefined;
  return googleSignInWithDrive(hint);
};

export const googleSignInWithRedirect = async (
  loginHint?: string,
  includeDriveScope = true
): Promise<void> => {
  isSigningIn = true;
  const provider = createConfiguredGoogleProvider(loginHint, includeDriveScope);
  await signInWithRedirect(auth, provider);
};

export const getDriveAccessToken = (): string | null => cachedAccessToken;

export const clearDriveAccessToken = (): void => {
  cachedAccessToken = null;
};

export const googleSignOut = async (): Promise<void> => {
  await signOut(auth);
  cachedAccessToken = null;
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Mandatory startup connectivity validation against live Firestore server
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

// ==================== DEFENSIVE PAYLOAD SANITIZERS (BLUEPRINT SYNC) ====================

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;

export function sanitizeFirestoreId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  if (cleaned && VALID_ID_RE.test(cleaned)) return cleaned;
  return `${fallbackPrefix}-${Date.now()}`;
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val.trim() : fallback;
  return (str || fallback).slice(0, maxLen);
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.max(min, Math.min(max, n));
}

export function buildCompactCloudDevicePayload(ownerId: string, device: FleetDevice) {
  const id = sanitizeFirestoreId(device.id, 'DEV');
  const networkType = (['5G', '4G', 'Wi-Fi', 'Offline'] as const).includes(device.networkType)
    ? device.networkType
    : '5G';
  const activePreset = (['FREE_PLAY', 'STUDY_MODE', 'BEDTIME', 'LOCKDOWN'] as const).includes(
    device.activePreset || 'FREE_PLAY'
  )
    ? device.activePreset || 'FREE_PLAY'
    : 'FREE_PLAY';

  return {
    id,
    ownerId,
    childName: clampString(device.childName, 80, 'Child Device'),
    phone: clampString(device.phone, 32, ''),
    deviceModel: clampString(device.deviceModel, 80, 'Android Phone'),
    groupId: clampString(device.groupId, 64, 'grp-family'),
    groupName: clampString(device.groupName, 80, 'Family Group'),
    online: Boolean(device.online),
    battery: Math.round(clampNum(device.battery, 0, 100, 80)),
    charging: Boolean(device.charging),
    networkType,
    activeApp: clampString(device.activeApp, 80, 'Home'),
    screenLocked: Boolean(device.screenLocked),
    alarmRinging: Boolean(device.alarmRinging),
    ambientAudioActive: Boolean(device.ambientAudioActive),
    activePreset,
    dailyScreenTimeLimitMin: Math.round(clampNum(device.dailyScreenTimeLimitMin, 15, 720, 180)),
    screenTimeUsedMin: Math.round(clampNum(device.screenTimeUsedMin, 0, 1440, 0)),
    creditBalanceMin: Math.round(clampNum(device.creditBalanceMin, 0, 720, 120)),
    lat: clampNum(device.lat, -90, 90, 0),
    lng: clampNum(device.lng, -180, 180, 0),
    accuracy: Math.round(clampNum(device.accuracy, 0, 10000, 0)),
    locationLabel: clampString(device.locationLabel, 160, 'Awaiting live GPS ping'),
    insideSafeZone: Boolean(device.insideSafeZone),
    routeHistory: Array.isArray(device.routeHistory) ? device.routeHistory.slice(0, 50) : [],
    restrictions: device.restrictions || {},
    webFilter: device.webFilter || {
      safeSearchEnabled: true,
      blockedCategories: [],
      blockedDomains: [],
    },
    schedules: device.schedules || {},
    apps: Array.isArray(device.apps) ? device.apps.slice(0, 30) : [],
    contacts: Array.isArray(device.contacts) ? device.contacts.slice(0, 100) : [],
    callLogs: Array.isArray(device.callLogs) ? device.callLogs.slice(0, 100) : [],
    smsLogs: Array.isArray(device.smsLogs) ? device.smsLogs.slice(0, 50) : [],
  };
}

// ==================== FIRESTORE CLOUD MUTATION HELPERS ====================

export async function ensureParentProfileInCloud(profile: {
  uid: string;
  name: string;
  email: string;
  avatarUrl?: string;
}): Promise<void> {
  const uid = sanitizeFirestoreId(profile.uid, 'user');
  const docPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(userRef);
    const safeName = clampString(profile.name, 100, 'Parent Guardian');
    const safeEmail = clampString(profile.email, 160, 'parent@guardianshield.app');
    const safeAvatar = clampString(profile.avatarUrl, 512, '');
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid,
        name: safeName,
        email: safeEmail,
        ...(safeAvatar ? { avatarUrl: safeAvatar } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        name: safeName,
        ...(safeAvatar ? { avatarUrl: safeAvatar } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function upsertCloudDevice(
  ownerId: string,
  device: FleetDevice,
  actionType: 'command' | 'telemetry' | 'policy' | 'contacts' = 'policy'
): Promise<void> {
  const uid = sanitizeFirestoreId(ownerId, 'user');
  const devId = sanitizeFirestoreId(device.id, 'DEV');
  const docPath = `users/${uid}/devices/${devId}`;
  const devRef = doc(db, 'users', uid, 'devices', devId);
  const full = buildCompactCloudDevicePayload(uid, device);

  try {
    const snap = await getDoc(devRef);
    if (!snap.exists()) {
      await setDoc(devRef, {
        ...full,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    if (actionType === 'command') {
      await updateDoc(devRef, {
        screenLocked: full.screenLocked,
        alarmRinging: full.alarmRinging,
        ambientAudioActive: full.ambientAudioActive,
        activePreset: full.activePreset,
        apps: full.apps,
        updatedAt: serverTimestamp(),
      });
    } else if (actionType === 'telemetry') {
      await updateDoc(devRef, {
        online: full.online,
        battery: full.battery,
        charging: full.charging,
        networkType: full.networkType,
        activeApp: full.activeApp,
        lat: full.lat,
        lng: full.lng,
        accuracy: full.accuracy,
        locationLabel: full.locationLabel,
        insideSafeZone: full.insideSafeZone,
        routeHistory: full.routeHistory,
        screenTimeUsedMin: full.screenTimeUsedMin,
        updatedAt: serverTimestamp(),
      });
    } else if (actionType === 'contacts') {
      await updateDoc(devRef, {
        contacts: full.contacts,
        callLogs: full.callLogs,
        smsLogs: full.smsLogs,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(devRef, {
        dailyScreenTimeLimitMin: full.dailyScreenTimeLimitMin,
        screenTimeUsedMin: full.screenTimeUsedMin,
        creditBalanceMin: full.creditBalanceMin,
        restrictions: full.restrictions,
        webFilter: full.webFilter,
        schedules: full.schedules,
        apps: full.apps,
        activePreset: full.activePreset,
        screenLocked: full.screenLocked,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteCloudDevice(ownerId: string, deviceId: string): Promise<void> {
  const uid = sanitizeFirestoreId(ownerId, 'user');
  const devId = sanitizeFirestoreId(deviceId, 'DEV');
  const docPath = `users/${uid}/devices/${devId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'devices', devId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function upsertCloudGeofence(ownerId: string, zone: GeofenceZone): Promise<void> {
  const uid = sanitizeFirestoreId(ownerId, 'user');
  const zoneId = sanitizeFirestoreId(zone.id, 'geo');
  const docPath = `users/${uid}/geofences/${zoneId}`;
  const zoneRef = doc(db, 'users', uid, 'geofences', zoneId);
  try {
    const snap = await getDoc(zoneRef);
    if (!snap.exists()) {
      await setDoc(zoneRef, {
        id: zoneId,
        ownerId: uid,
        name: clampString(zone.name, 100, 'Safe Zone'),
        lat: clampNum(zone.lat, -90, 90, 28.6139),
        lng: clampNum(zone.lng, -180, 180, 77.209),
        radiusMeters: Math.round(clampNum(zone.radiusMeters, 25, 50000, 300)),
        type: zone.type === 'RESTRICTED' ? 'RESTRICTED' : 'SAFE',
        groupId: clampString(zone.groupId, 64, 'grp-family'),
        active: Boolean(zone.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(zoneRef, {
        active: Boolean(zone.active),
        name: clampString(zone.name, 100, 'Safe Zone'),
        radiusMeters: Math.round(clampNum(zone.radiusMeters, 25, 50000, 300)),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteCloudGeofence(ownerId: string, zoneId: string): Promise<void> {
  const uid = sanitizeFirestoreId(ownerId, 'user');
  const safeId = sanitizeFirestoreId(zoneId, 'geo');
  const docPath = `users/${uid}/geofences/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'geofences', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function createCloudAlert(ownerId: string, alert: NotificationAlert): Promise<void> {
  const uid = sanitizeFirestoreId(ownerId, 'user');
  const alertId = sanitizeFirestoreId(alert.id, 'alrt');
  const docPath = `users/${uid}/alerts/${alertId}`;
  const alertRef = doc(db, 'users', uid, 'alerts', alertId);
  const categoryMap: Record<NotificationAlert['type'], string> = {
    KEYWORD_ALERT: 'KEYWORD',
    GEOFENCE_BREACH: 'GEOFENCE',
    UNKNOWN_CONTACT: 'COMMAND',
    LOW_BATTERY: 'BATTERY',
    SOS_EMERGENCY: 'SOS',
  };
  const mappedSeverity = alert.severity === 'LOW' ? 'INFO' : alert.severity;
  try {
    await setDoc(alertRef, {
      id: alertId,
      ownerId: uid,
      deviceId: sanitizeFirestoreId(alert.deviceId, 'DEV'),
      childName: clampString(alert.childName, 80, 'Child Device'),
      appName: clampString(alert.appName, 64, 'GuardianShield'),
      sender: clampString(alert.sender, 120, 'System'),
      snippet: clampString(alert.snippet, 400, 'Alert recorded'),
      category: categoryMap[alert.type] || 'SOS',
      severity: mappedSeverity,
      acknowledged: Boolean(alert.acknowledged),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function ackCloudAlert(ownerId: string, alertId: string): Promise<void> {
  const uid = sanitizeFirestoreId(ownerId, 'user');
  const safeId = sanitizeFirestoreId(alertId, 'alrt');
  const docPath = `users/${uid}/alerts/${safeId}`;
  const alertRef = doc(db, 'users', uid, 'alerts', safeId);
  try {
    const snap = await getDoc(alertRef);
    if (!snap.exists()) return;
    if (snap.data()?.acknowledged === true) return;
    await updateDoc(alertRef, {
      acknowledged: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function upsertCloudFamilySettings(
  ownerId: string,
  customKeywords: string[],
  quadSlots: string[]
): Promise<void> {
  const uid = sanitizeFirestoreId(ownerId, 'user');
  const docPath = `users/${uid}/settings/family`;
  const settingsRef = doc(db, 'users', uid, 'settings', 'family');
  const cleanKeywords = customKeywords
    .map((k) => clampString(k, 48))
    .filter(Boolean)
    .slice(0, 50);
  const cleanSlots = quadSlots.map((s) => sanitizeFirestoreId(s, 'DEV')).slice(0, 4);

  try {
    const snap = await getDoc(settingsRef);
    if (!snap.exists()) {
      await setDoc(settingsRef, {
        ownerId: uid,
        customKeywords: cleanKeywords,
        quadSlots: cleanSlots,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(settingsRef, {
        customKeywords: cleanKeywords,
        quadSlots: cleanSlots,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}
