import { initializeApp, getApps, getApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getMessaging } from 'firebase-admin/messaging';

let firebaseInitialized = false;

export function initFirebaseAdmin() {
  if (firebaseInitialized) {
    return getApp();
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) {
    return null;
  }

  const app = getApps().length
    ? getApp()
    : initializeApp({
        credential: applicationDefault(),
        projectId,
      });

  firebaseInitialized = true;
  return app;
}

export async function verifyFirebaseGoogleIdToken(idToken) {
  const app = initFirebaseAdmin();
  if (!app) {
    throw new Error('FIREBASE_PROJECT_ID is not configured on the backend.');
  }
  const auth = getAuth(app);
  return auth.verifyIdToken(idToken);
}

export async function sendFcmPush(tokens, notification, data = {}) {
  const validTokens = (Array.isArray(tokens) ? tokens : [tokens]).filter(
    (t) => typeof t === 'string' && t.trim().length > 0,
  );
  if (validTokens.length === 0) {
    return { sent: 0, skipped: true };
  }

  const app = initFirebaseAdmin();
  if (!app) {
    return { sent: 0, skipped: true };
  }

  const stringData = Object.fromEntries(
    Object.entries(data).map(([k, v]) => [k, String(v ?? '')]),
  );

  const messaging = getMessaging(app);
  const response = await messaging.sendEachForMulticast({
    tokens: validTokens,
    notification,
    data: stringData,
    android: {
      priority: 'high',
    },
  });

  return {
    sent: response.successCount,
    failed: response.failureCount,
  };
}
