import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { io, type Socket } from 'socket.io-client';
import {
  OperationType,
  ackCloudAlert,
  auth,
  clearDriveAccessToken,
  confirmFirebasePhoneOtp,
  connectGoogleDriveScope,
  createCloudAlert,
  db,
  deleteCloudDevice,
  deleteCloudGeofence,
  ensureParentProfileInCloud,
  getDriveAccessToken,
  googleSignInCloudOnly,
  googleSignInWithDrive,
  googleSignInWithRedirect,
  googleSignOut,
  handleFirestoreError,
  initGoogleAuth,
  sanitizeFirestoreId,
  sendFirebasePhoneOtp,
  upsertCloudDevice,
  upsertCloudFamilySettings,
  upsertCloudGeofence,
} from '../firebase';
import {
  DriveAuthError,
  deleteDriveBackupFile,
  listGuardianDriveBackups,
  uploadChildBackupToDrive,
  type DriveBackupFile,
} from '../services/googleDriveService';
import {
  DEFAULT_FAMILY_GROUPS,
  createDefaultSystemRestrictions,
  createEmptyFleetState,
  createStarterApps,
  evaluateGeofenceStatus,
  isValidDomainName,
  isValidIndividualOtp,
  isValidMasterGroupCode,
  scanMessageForRisk,
  validateInternationalPhone,
} from '../shared/safetyRules';
import type {
  CommandAckResponse,
  ContactTrustStatus,
  DeviceSchedules,
  DeviceSystemRestrictions,
  FleetDevice,
  FleetStatePayload,
  GeofenceZone,
  NotificationAlert,
  ParentCommandType,
  ParentUser,
  ProtectionPreset,
} from '../shared/types';

export interface ToastNotice {
  id: string;
  title: string;
  tone: 'success' | 'warning' | 'danger' | 'info';
}

const DEFAULT_GROUPS = DEFAULT_FAMILY_GROUPS;

function hydrateDeviceFromCloud(raw: Record<string, unknown>, existing?: FleetDevice): FleetDevice {
  const id = String(raw.id || existing?.id || 'CH-DEVICE');
  const now = Date.now();
  return {
    ...(existing || {
      id,
      childName: 'Child Device',
      age: 13,
      phone: '',
      deviceModel: 'Android Phone',
      groupId: 'grp-family',
      groupName: 'Family Core',
      avatarUrl: '/src/assets/images/avatar_child_profile_1797312684108.jpg',
      pairingCode: 'GRP-FAM101',
      paired: true,
      online: true,
      battery: 100,
      charging: false,
      networkType: '5G',
      activeApp: 'Home',
      screenLocked: false,
      alarmRinging: false,
      castActive: false,
      ambientAudioActive: false,
      activePreset: 'FREE_PLAY',
      dailyScreenTimeLimitMin: 180,
      screenTimeUsedMin: 0,
      creditBalanceMin: 120,
      lat: 0,
      lng: 0,
      accuracy: 0,
      locationLabel: 'Awaiting live GPS permission',
      insideSafeZone: true,
      lastSeenAt: now,
      riskScore: 0,
      unreadAlerts: 0,
      apps: createStarterApps(id),
      contacts: [],
      callLogs: [],
      smsLogs: [],
      routeHistory: [],
      webFilter: {
        safeSearchEnabled: true,
        blockedCategories: ['Adult', 'Gambling', 'Malware', 'Proxy / VPN'],
        blockedDomains: [],
      },
      schedules: {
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
      },
      restrictions: createDefaultSystemRestrictions(),
    }),
    id,
    childName: typeof raw.childName === 'string' ? raw.childName : existing?.childName || 'Child Device',
    phone: typeof raw.phone === 'string' ? raw.phone : existing?.phone || '',
    deviceModel:
      typeof raw.deviceModel === 'string' ? raw.deviceModel : existing?.deviceModel || 'Android Phone',
    groupId: typeof raw.groupId === 'string' ? raw.groupId : existing?.groupId || 'grp-family',
    groupName: typeof raw.groupName === 'string' ? raw.groupName : existing?.groupName || 'Family Core',
    online: typeof raw.online === 'boolean' ? raw.online : existing?.online ?? true,
    battery: typeof raw.battery === 'number' ? raw.battery : existing?.battery ?? 100,
    charging: typeof raw.charging === 'boolean' ? raw.charging : existing?.charging ?? false,
    networkType:
      raw.networkType === '5G' ||
      raw.networkType === '4G' ||
      raw.networkType === 'Wi-Fi' ||
      raw.networkType === 'Offline'
        ? raw.networkType
        : existing?.networkType || '5G',
    activeApp: typeof raw.activeApp === 'string' ? raw.activeApp : existing?.activeApp || 'Home',
    screenLocked:
      typeof raw.screenLocked === 'boolean' ? raw.screenLocked : existing?.screenLocked ?? false,
    alarmRinging:
      typeof raw.alarmRinging === 'boolean' ? raw.alarmRinging : existing?.alarmRinging ?? false,
    ambientAudioActive:
      typeof raw.ambientAudioActive === 'boolean'
        ? raw.ambientAudioActive
        : existing?.ambientAudioActive ?? false,
    activePreset:
      raw.activePreset === 'FREE_PLAY' ||
      raw.activePreset === 'STUDY_MODE' ||
      raw.activePreset === 'BEDTIME' ||
      raw.activePreset === 'LOCKDOWN'
        ? raw.activePreset
        : existing?.activePreset || 'FREE_PLAY',
    dailyScreenTimeLimitMin:
      typeof raw.dailyScreenTimeLimitMin === 'number'
        ? raw.dailyScreenTimeLimitMin
        : existing?.dailyScreenTimeLimitMin ?? 180,
    screenTimeUsedMin:
      typeof raw.screenTimeUsedMin === 'number'
        ? raw.screenTimeUsedMin
        : existing?.screenTimeUsedMin ?? 0,
    creditBalanceMin:
      typeof raw.creditBalanceMin === 'number'
        ? raw.creditBalanceMin
        : existing?.creditBalanceMin ?? 120,
    lat: typeof raw.lat === 'number' ? raw.lat : existing?.lat ?? 0,
    lng: typeof raw.lng === 'number' ? raw.lng : existing?.lng ?? 0,
    accuracy: typeof raw.accuracy === 'number' ? raw.accuracy : existing?.accuracy ?? 0,
    locationLabel:
      typeof raw.locationLabel === 'string'
        ? raw.locationLabel
        : existing?.locationLabel || 'Awaiting live GPS permission',
    insideSafeZone:
      typeof raw.insideSafeZone === 'boolean'
        ? raw.insideSafeZone
        : existing?.insideSafeZone ?? true,
    routeHistory: Array.isArray(raw.routeHistory)
      ? (raw.routeHistory as FleetDevice['routeHistory'])
      : existing?.routeHistory || [],
    restrictions:
      raw.restrictions && typeof raw.restrictions === 'object'
        ? { ...createDefaultSystemRestrictions(), ...(raw.restrictions as Partial<DeviceSystemRestrictions>) }
        : existing?.restrictions || createDefaultSystemRestrictions(),
    webFilter:
      raw.webFilter && typeof raw.webFilter === 'object'
        ? (raw.webFilter as FleetDevice['webFilter'])
        : existing?.webFilter || {
            safeSearchEnabled: true,
            blockedCategories: ['Adult', 'Gambling', 'Malware', 'Proxy / VPN'],
            blockedDomains: [],
          },
    schedules:
      raw.schedules && typeof raw.schedules === 'object'
        ? (raw.schedules as DeviceSchedules)
        : existing?.schedules,
    apps:
      Array.isArray(raw.apps) && raw.apps.length > 0
        ? (raw.apps as FleetDevice['apps'])
        : existing?.apps || createStarterApps(id),
    contacts: Array.isArray(raw.contacts)
      ? (raw.contacts as FleetDevice['contacts'])
      : existing?.contacts || [],
    callLogs: Array.isArray(raw.callLogs)
      ? (raw.callLogs as FleetDevice['callLogs'])
      : existing?.callLogs || [],
    smsLogs: Array.isArray(raw.smsLogs)
      ? (raw.smsLogs as FleetDevice['smsLogs'])
      : existing?.smsLogs || [],
  };
}

export function useGuardianSocket(role: 'parent' | 'child', activeChildId: string) {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [user, setUser] = useState<ParentUser | null>(null);
  const [cloudProfileReady, setCloudProfileReady] = useState(false);
  const [cloudSyncLoaded, setCloudSyncLoaded] = useState(false);

  const [fleet, setFleet] = useState<FleetStatePayload>(createEmptyFleetState);
  const [socketConnected, setSocketConnected] = useState(false);
  const [mirrorFrames, setMirrorFrames] = useState<
    Record<string, { frameUrl: string; activeApp: string; timestamp: number }>
  >({});
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  // Google Drive Vault state (OAuth token kept strictly in memory inside src/firebase.ts)
  const [driveConnected, setDriveConnected] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DriveBackupFile[]>([]);
  const [driveFolderId, setDriveFolderId] = useState<string | null>(null);
  const [driveFolderUrl, setDriveFolderUrl] = useState<string | null>(null);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveSyncing, setDriveSyncing] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveAutoSyncEnabled, setDriveAutoSyncEnabled] = useState(false);
  const [lastDriveSyncAt, setLastDriveSyncAt] = useState<number | null>(null);

  // Server SQLite account token kept strictly in React memory (never written to localStorage/sessionStorage)
  const serverTokenRef = useRef<string | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const fleetRef = useRef<FleetStatePayload>(fleet);
  const userRef = useRef<ParentUser | null>(user);
  const driveAutoSyncRef = useRef(false);
  const driveFolderIdRef = useRef<string | null>(null);
  const telemetryCloudTimersRef = useRef<Record<string, number>>({});
  const autoBackupTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    fleetRef.current = fleet;
  }, [fleet]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    driveAutoSyncRef.current = driveAutoSyncEnabled;
  }, [driveAutoSyncEnabled]);

  useEffect(() => {
    driveFolderIdRef.current = driveFolderId;
  }, [driveFolderId]);

  const isServerSession = useCallback(
    () => userRef.current?.provider === 'email' || userRef.current?.provider === 'phone',
    []
  );

  const serverJsonFetch = useCallback(async <T = Record<string, unknown>>(
    url: string,
    init: RequestInit = {}
  ): Promise<T> => {
    const headers: Record<string, string> = {
      'X-Requested-With': 'ControlPlus',
      ...((init.headers as Record<string, string>) || {}),
    };
    if (init.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (serverTokenRef.current) {
      headers.Authorization = `Bearer ${serverTokenRef.current}`;
    }
    const resp = await fetch(url, {
      ...init,
      headers,
      credentials: 'same-origin',
    });
    const data = (await resp.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
    if (!resp.ok || data?.ok === false) {
      throw new Error(data?.error || `Request failed (${resp.status})`);
    }
    return data;
  }, []);

  const pushToast = useCallback((title: string, tone: ToastNotice['tone'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ id, title, tone }, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadServerFleet = useCallback(async () => {
    const res = await serverJsonFetch<{ ok: true; state: FleetStatePayload }>('/api/fleet');
    setFleet(res.state);
    setCloudSyncLoaded(true);
    return res.state;
  }, [serverJsonFetch]);

  const handleDriveSessionExpired = useCallback(
    (message?: string) => {
      clearDriveAccessToken();
      setDriveConnected(false);
      setDriveAutoSyncEnabled(false);
      setDriveError(
        message ||
          'Google Drive session expired — click "Connect Google Drive" below to re-authorize Drive backup.'
      );
      pushToast('Google Drive session expired — reconnect Drive in Vault card', 'warning');
    },
    [pushToast]
  );

  const refreshDriveBackups = useCallback(
    async (explicitToken?: string) => {
      const token = explicitToken || getDriveAccessToken();
      if (!token) {
        setDriveConnected(false);
        return;
      }
      setDriveConnected(true);
      setDriveLoading(true);
      setDriveError(null);
      try {
        const res = await listGuardianDriveBackups(token);
        setDriveFolderId(res.folderId);
        setDriveFolderUrl(res.folderUrl);
        setDriveFiles(res.files);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          handleDriveSessionExpired(err.message);
        } else {
          setDriveError(err instanceof Error ? err.message : 'Unable to load Google Drive backups');
        }
      } finally {
        setDriveLoading(false);
      }
    },
    [handleDriveSessionExpired]
  );

  // Initialize dual session recovery: Server cookie session OR Firebase Google / Phone Auth
  useEffect(() => {
    let active = true;

    const bootstrapServerCookieSession = async () => {
      try {
        const resp = await fetch('/api/auth/me', { credentials: 'same-origin' });
        if (!resp.ok) return false;
        const data = (await resp.json()) as {
          ok?: boolean;
          user?: ParentUser;
          token?: string;
        };
        if (active && data.ok && data.user && data.token) {
          serverTokenRef.current = data.token;
          setUser(data.user);
          setNeedsAuth(false);
          setAuthNotice(null);
          setIsCheckingAuth(false);
          void loadServerFleet().catch(() => {});
          return true;
        }
      } catch {
        // Ignore if not signed into a server session
      }
      return false;
    };

    const serverCheckPromise = bootstrapServerCookieSession();

    const unsubscribe = initGoogleAuth(
      async (fbUser, token) => {
        if (!active) return;
        const hasServerSession = await serverCheckPromise;
        if (!active || hasServerSession || serverTokenRef.current) {
          setIsCheckingAuth(false);
          return;
        }
        serverTokenRef.current = null;
        const parentProfile: ParentUser = {
          id: fbUser.uid,
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Parent Guardian',
          email: fbUser.email || '',
          phone: fbUser.phoneNumber || undefined,
          provider: 'google',
          avatarUrl:
            fbUser.photoURL || '/src/assets/images/avatar_parent_profile_1797312684526.jpg',
        };
        setUser(parentProfile);
        setNeedsAuth(false);
        setAuthNotice(null);
        setIsCheckingAuth(false);
        setDriveConnected(Boolean(token));
        try {
          await ensureParentProfileInCloud({
            uid: fbUser.uid,
            name: parentProfile.name,
            email: parentProfile.email,
            phone: parentProfile.phone,
            avatarUrl: fbUser.photoURL || undefined,
          });
          setCloudProfileReady(true);
        } catch {
          setCloudProfileReady(false);
        }
        if (token) {
          void refreshDriveBackups(token);
        }
      },
      async () => {
        const hasServerSession = await serverCheckPromise;
        if (!active || hasServerSession || serverTokenRef.current) {
          setIsCheckingAuth(false);
          return;
        }
        setUser(null);
        setCloudProfileReady(false);
        setCloudSyncLoaded(false);
        setFleet(createEmptyFleetState());
        setDriveConnected(false);
        setDriveFiles([]);
        setDriveFolderId(null);
        setDriveFolderUrl(null);
        setDriveAutoSyncEnabled(false);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      },
      async (phoneFbUser) => {
        const hasServerSession = await serverCheckPromise;
        if (!active || hasServerSession || serverTokenRef.current) {
          setIsCheckingAuth(false);
          return;
        }
        try {
          const idToken = await phoneFbUser.getIdToken();
          const res = await fetch('/api/auth/phone/verify-firebase', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'ControlPlus',
            },
            credentials: 'same-origin',
            body: JSON.stringify({ idToken }),
          });
          if (res.ok) {
            const data = (await res.json()) as {
              ok: boolean;
              user: ParentUser;
              token: string;
            };
            if (active && data.ok && data.user && data.token) {
              serverTokenRef.current = data.token;
              setUser(data.user);
              setNeedsAuth(false);
              setAuthNotice(null);
              setIsCheckingAuth(false);
              void loadServerFleet().catch(() => {});
              return;
            }
          }
        } catch {
          // Fall back to clean sign-out if not registered on server
        }
        await googleSignOut().catch(() => {});
        if (active) {
          setNeedsAuth(true);
          setIsCheckingAuth(false);
        }
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadServerFleet, refreshDriveBackups]);

  // ==================== AUTH ACTIONS (GOOGLE / EMAIL / PHONE OTP) ====================

  const signInWithGoogle = useCallback(
    async (loginHint?: string) => {
      setAuthNotice(null);
      serverTokenRef.current = null;
      const { user: fbUser } = await googleSignInCloudOnly(loginHint);
      const parentProfile: ParentUser = {
        id: fbUser.uid,
        name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Parent Guardian',
        email: fbUser.email || '',
        phone: fbUser.phoneNumber || undefined,
        provider: 'google',
        avatarUrl:
          fbUser.photoURL || '/src/assets/images/avatar_parent_profile_1797312684526.jpg',
      };
      await ensureParentProfileInCloud({
        uid: fbUser.uid,
        name: parentProfile.name,
        email: parentProfile.email,
        phone: parentProfile.phone,
        avatarUrl: fbUser.photoURL || undefined,
      });
      setUser(parentProfile);
      setCloudProfileReady(true);
      setDriveConnected(false);
      setNeedsAuth(false);
      setIsCheckingAuth(false);
      pushToast(`Signed in as ${parentProfile.email} (Cloud Sync ready)`, 'success');
      return parentProfile;
    },
    [pushToast]
  );

  const signInWithGoogleCloudOnly = useCallback(
    async (loginHint?: string) => {
      setAuthNotice(null);
      serverTokenRef.current = null;
      const { user: fbUser, accessToken } = await googleSignInWithDrive(loginHint);
      const parentProfile: ParentUser = {
        id: fbUser.uid,
        name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Parent Guardian',
        email: fbUser.email || '',
        phone: fbUser.phoneNumber || undefined,
        provider: 'google',
        avatarUrl:
          fbUser.photoURL || '/src/assets/images/avatar_parent_profile_1797312684526.jpg',
      };
      await ensureParentProfileInCloud({
        uid: fbUser.uid,
        name: parentProfile.name,
        email: parentProfile.email,
        phone: parentProfile.phone,
        avatarUrl: fbUser.photoURL || undefined,
      });
      setUser(parentProfile);
      setCloudProfileReady(true);
      setDriveConnected(true);
      setNeedsAuth(false);
      setIsCheckingAuth(false);
      pushToast(`Signed in as ${parentProfile.email} (Firestore + Drive ready)`, 'success');
      void refreshDriveBackups(accessToken);
      return parentProfile;
    },
    [pushToast, refreshDriveBackups]
  );

  const connectGoogleDrive = useCallback(async () => {
    setDriveError(null);
    if (isServerSession()) {
      const hint = userRef.current?.email || undefined;
      const { accessToken } = await connectGoogleDriveScope(hint);
      setDriveConnected(true);
      pushToast('Google Drive backup vault connected to your account', 'success');
      await refreshDriveBackups(accessToken);
      return;
    }
    const hint = userRef.current?.email || auth.currentUser?.email || undefined;
    const { accessToken } = await connectGoogleDriveScope(hint);
    setDriveConnected(true);
    pushToast('Google Drive backup vault connected', 'success');
    await refreshDriveBackups(accessToken);
  }, [isServerSession, pushToast, refreshDriveBackups]);

  const signInWithGoogleRedirect = useCallback(async (loginHint?: string) => {
    setAuthNotice(null);
    await googleSignInWithRedirect(loginHint, false);
  }, []);

  const registerServerAccount = useCallback(
    async (
      payload: {
        name: string;
        email: string;
        phone: string;
        countryIso: string;
        password: string;
        provider: 'email' | 'phone';
      },
      options?: { enterImmediately?: boolean }
    ) => {
      setAuthNotice(null);
      const res = await serverJsonFetch<{ ok: true; user: ParentUser; token: string }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      if (options?.enterImmediately !== false) {
        serverTokenRef.current = res.token;
        setUser(res.user);
        setCloudProfileReady(false);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        await loadServerFleet();
        pushToast(
          `Welcome ${res.user.name}! 200+ child profiles ready on your free server account.`,
          'success'
        );
      }
      return res;
    },
    [loadServerFleet, pushToast, serverJsonFetch]
  );

  const signInWithServerEmail = useCallback(
    async (identifier: string, password: string, countryIso = 'IN') => {
      setAuthNotice(null);
      const res = await serverJsonFetch<{ ok: true; user: ParentUser; token: string }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ identifier, countryIso, password }),
        }
      );
      serverTokenRef.current = res.token;
      setUser(res.user);
      setCloudProfileReady(false);
      setNeedsAuth(false);
      setIsCheckingAuth(false);
      await loadServerFleet();
      pushToast(`Signed in as ${res.user.name} (200+ profiles synced)`, 'success');
      return res;
    },
    [loadServerFleet, pushToast, serverJsonFetch]
  );

  const checkRegisteredPhone = useCallback(
    async (phone: string, countryIso: string) => {
      return serverJsonFetch<{ ok: boolean; e164: string; name?: string }>(
        '/api/auth/phone/check',
        {
          method: 'POST',
          body: JSON.stringify({ phone, countryIso }),
        }
      );
    },
    [serverJsonFetch]
  );

  const checkRegistrationAvailable = useCallback(
    async (payload: {
      name: string;
      email: string;
      phone: string;
      countryIso: string;
      password: string;
    }) => {
      return serverJsonFetch<{ ok: boolean; e164: string; formatted: string }>(
        '/api/auth/phone/check-registration',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
    },
    [serverJsonFetch]
  );

  const getAuthCapabilities = useCallback(async () => {
    return serverJsonFetch<{
      ok: true;
      twilioSmsEnabled: boolean;
      firebasePhoneAuthEnabled: boolean;
      maxProfiles: number;
    }>('/api/auth/capabilities', { method: 'GET' });
  }, [serverJsonFetch]);

  const sendServerPhoneOtp = useCallback(
    async (payload: {
      purpose: 'register' | 'login';
      phone: string;
      countryIso: string;
      name?: string;
      email?: string;
      password?: string;
    }) => {
      setAuthNotice(null);
      return serverJsonFetch<{
        ok: true;
        challengeId: string;
        purpose: 'register' | 'login';
        e164: string;
        formatted: string;
        deliveryMode: 'sms';
        expiresInSec: number;
      }>('/api/auth/otp/send', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    [serverJsonFetch]
  );

  const verifyServerPhoneOtp = useCallback(
    async (challengeId: string, otpCode: string) => {
      setAuthNotice(null);
      const res = await serverJsonFetch<{ ok: true; user: ParentUser; token: string }>(
        '/api/auth/otp/verify',
        {
          method: 'POST',
          body: JSON.stringify({ challengeId, otpCode }),
        }
      );
      serverTokenRef.current = res.token;
      setUser(res.user);
      setCloudProfileReady(false);
      setNeedsAuth(false);
      setIsCheckingAuth(false);
      await loadServerFleet();
      pushToast(`Mobile verified (${res.user.phone}) — signed in as ${res.user.name}`, 'success');
      return res;
    },
    [loadServerFleet, pushToast, serverJsonFetch]
  );

  const registerWithFirebasePhone = useCallback(
    async (payload: { idToken: string; name: string; email: string; password: string }) => {
      setAuthNotice(null);
      const res = await serverJsonFetch<{ ok: true; user: ParentUser; token: string }>(
        '/api/auth/phone/register-firebase',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      serverTokenRef.current = res.token;
      setUser(res.user);
      setCloudProfileReady(false);
      setNeedsAuth(false);
      setIsCheckingAuth(false);
      await loadServerFleet();
      pushToast(`Mobile verified & registered (${res.user.phone}) — welcome ${res.user.name}!`, 'success');
      return res;
    },
    [loadServerFleet, pushToast, serverJsonFetch]
  );

  const completePhoneLogin = useCallback(
    async (idToken: string) => {
      setAuthNotice(null);
      const res = await serverJsonFetch<{ ok: true; user: ParentUser; token: string }>(
        '/api/auth/phone/verify-firebase',
        {
          method: 'POST',
          body: JSON.stringify({ idToken }),
        }
      );
      serverTokenRef.current = res.token;
      setUser(res.user);
      setCloudProfileReady(false);
      setNeedsAuth(false);
      setIsCheckingAuth(false);
      await loadServerFleet();
      pushToast(`Phone verified — signed in as ${res.user.name}`, 'success');
      return res;
    },
    [loadServerFleet, pushToast, serverJsonFetch]
  );

  const logout = useCallback(async () => {
    serverTokenRef.current = null;
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'X-Requested-With': 'ControlPlus' },
      credentials: 'same-origin',
    }).catch(() => {});
    await googleSignOut().catch(() => {});
    setCloudProfileReady(false);
    setCloudSyncLoaded(false);
    setUser(null);
    setFleet(createEmptyFleetState());
    setDriveConnected(false);
    setDriveFiles([]);
    setDriveFolderId(null);
    setDriveFolderUrl(null);
    setDriveAutoSyncEnabled(false);
    setNeedsAuth(true);
  }, []);

  // ==================== CLOUD FIRESTORE LISTENERS (GOOGLE MODE, UP TO 250 PROFILES) ====================

  const cloudUid =
    !needsAuth && user?.provider === 'google' && auth.currentUser?.uid ? auth.currentUser.uid : null;

  useEffect(() => {
    if (!cloudUid || !cloudProfileReady) return;

    const devicesPath = `users/${cloudUid}/devices`;
    const devicesQ = query(
      collection(db, 'users', cloudUid, 'devices'),
      where('ownerId', '==', cloudUid),
      limit(250)
    );
    const unsubDevices = onSnapshot(
      devicesQ,
      (snap) => {
        setCloudSyncLoaded(true);
        const cloudDocs = snap.docs.map((d) => ({
          id: d.id,
          data: d.data() as Record<string, unknown>,
        }));
        setFleet((prev) => {
          const existingById = new Map(prev.devices.map((d) => [d.id, d]));
          const syncedDevices = cloudDocs.map((item) =>
            hydrateDeviceFromCloud(item.data, existingById.get(item.id))
          );
          const nextQuadSlots =
            prev.quadSlots.length > 0
              ? prev.quadSlots.filter((id) => syncedDevices.some((d) => d.id === id))
              : syncedDevices.slice(0, 4).map((d) => d.id);
          return {
            ...prev,
            devices: syncedDevices,
            quadSlots:
              nextQuadSlots.length > 0
                ? nextQuadSlots
                : syncedDevices.slice(0, 4).map((d) => d.id),
            serverTime: Date.now(),
          };
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, devicesPath);
      }
    );

    const geofencesPath = `users/${cloudUid}/geofences`;
    const geofencesQ = query(
      collection(db, 'users', cloudUid, 'geofences'),
      where('ownerId', '==', cloudUid),
      limit(100)
    );
    const unsubGeofences = onSnapshot(
      geofencesQ,
      (snap) => {
        const cloudZones: GeofenceZone[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || 'Safe Zone'),
            lat: Number(data.lat || 28.6139),
            lng: Number(data.lng || 77.209),
            radiusMeters: Number(data.radiusMeters || 300),
            type: data.type === 'RESTRICTED' ? 'RESTRICTED' : 'SAFE',
            groupId: String(data.groupId || 'grp-family'),
            active: Boolean(data.active),
          };
        });
        setFleet((prev) => ({
          ...prev,
          geofences: cloudZones,
        }));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, geofencesPath);
      }
    );

    const alertsPath = `users/${cloudUid}/alerts`;
    const alertsQ = query(
      collection(db, 'users', cloudUid, 'alerts'),
      where('ownerId', '==', cloudUid),
      limit(200)
    );
    const unsubAlerts = onSnapshot(
      alertsQ,
      (snap) => {
        const typeFromCat: Record<string, NotificationAlert['type']> = {
          KEYWORD: 'KEYWORD_ALERT',
          GEOFENCE: 'GEOFENCE_BREACH',
          BATTERY: 'LOW_BATTERY',
          SOS: 'SOS_EMERGENCY',
          COMMAND: 'UNKNOWN_CONTACT',
          APP_BLOCK: 'KEYWORD_ALERT',
        };
        const cloudAlerts: NotificationAlert[] = snap.docs
          .map((d) => {
            const data = d.data();
            const createdMillis =
              data.createdAt && typeof data.createdAt.toMillis === 'function'
                ? data.createdAt.toMillis()
                : Date.now();
            const sev = String(data.severity || 'HIGH');
            const mappedSeverity: NotificationAlert['severity'] =
              sev === 'INFO' ? 'LOW' : (sev as NotificationAlert['severity']);
            return {
              id: d.id,
              deviceId: String(data.deviceId || ''),
              childName: String(data.childName || 'Child Device'),
              groupName: 'Family Core',
              appName: String(data.appName || 'Control+'),
              sender: String(data.sender || 'System'),
              snippet: String(data.snippet || ''),
              type: typeFromCat[String(data.category || 'SOS')] || 'SOS_EMERGENCY',
              severity: mappedSeverity,
              matchedKeywords: [],
              timestamp: createdMillis,
              acknowledged: Boolean(data.acknowledged),
            };
          })
          .sort((a, b) => b.timestamp - a.timestamp);
        setFleet((prev) => ({
          ...prev,
          alerts: cloudAlerts,
        }));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, alertsPath);
      }
    );

    const settingsPath = `users/${cloudUid}/settings/family`;
    const unsubSettings = onSnapshot(
      doc(db, 'users', cloudUid, 'settings', 'family'),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        setFleet((prev) => ({
          ...prev,
          customKeywords: Array.isArray(data.customKeywords)
            ? data.customKeywords.map(String)
            : prev.customKeywords,
          quadSlots:
            Array.isArray(data.quadSlots) && data.quadSlots.length > 0
              ? data.quadSlots.map(String)
              : prev.quadSlots,
        }));
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, settingsPath);
      }
    );

    return () => {
      unsubDevices();
      unsubGeofences();
      unsubAlerts();
      unsubSettings();
    };
  }, [cloudUid, cloudProfileReady]);

  // ==================== SOCKET.IO REAL-TIME CHANNEL ====================

  useEffect(() => {
    if (needsAuth || !user) return;
    const socket = io({
      transports: ['websocket', 'polling'],
      auth: {
        role,
        deviceId: role === 'child' ? activeChildId : undefined,
        token: serverTokenRef.current || undefined,
      },
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketConnected(true);
      if (role === 'child' && activeChildId) {
        socket.emit('child:join', { deviceId: activeChildId });
        socket.emit('mirror:join', { deviceIds: [activeChildId] });
      } else {
        socket.emit('parent:join');
        const deviceIds = fleetRef.current.devices.map((d) => d.id);
        if (deviceIds.length > 0) {
          socket.emit('mirror:join', { deviceIds });
        }
      }
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('fleet:sync', (nextState: FleetStatePayload) => {
      if (isServerSession() && Array.isArray(nextState?.devices)) {
        setFleet(nextState);
      }
    });

    socket.on(
      'device:updated',
      (payload: { device?: FleetDevice; quadSlots?: string[] }) => {
        if (!isServerSession() || !payload?.device) return;
        setFleet((prev) => ({
          ...prev,
          devices: prev.devices.map((d) =>
            d.id === payload.device!.id ? payload.device! : d
          ),
          quadSlots: payload.quadSlots || prev.quadSlots,
        }));
      }
    );

    socket.on(
      'telemetry:broadcast',
      (payload: Partial<FleetDevice> & { deviceId: string }) => {
        if (!isServerSession() || !payload?.deviceId) return;
        setFleet((prev) => ({
          ...prev,
          devices: prev.devices.map((d) =>
            d.id === payload.deviceId ? { ...d, ...payload } : d
          ),
        }));
      }
    );

    socket.on('alert:new', (alert: NotificationAlert) => {
      if (!isServerSession() || !alert?.id) return;
      setFleet((prev) => ({
        ...prev,
        alerts: [alert, ...prev.alerts.filter((a) => a.id !== alert.id)].slice(0, 200),
      }));
    });

    socket.on(
      'mirror:frame',
      (payload: { deviceId: string; frameUrl: string; activeApp: string; timestamp: number }) => {
        setMirrorFrames((prev) => ({
          ...prev,
          [payload.deviceId]: {
            frameUrl: payload.frameUrl,
            activeApp: payload.activeApp,
            timestamp: payload.timestamp,
          },
        }));
      }
    );

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [role, activeChildId, needsAuth, user, isServerSession]);

  useEffect(() => {
    if (!socketConnected || !socketRef.current) return;
    const deviceIds = fleet.devices.map((d) => d.id);
    if (deviceIds.length > 0) {
      socketRef.current.emit('mirror:join', { deviceIds });
    }
  }, [socketConnected, fleet.devices]);

  // ==================== GOOGLE DRIVE BACKUP ACTIONS ====================

  const performDriveUpload = useCallback(
    async (device: FleetDevice, reason: string, silent = false) => {
      const token = getDriveAccessToken();
      const currentEmail = userRef.current?.email || auth.currentUser?.email || '';
      if (!token) {
        if (!silent) {
          handleDriveSessionExpired('Please sign in with Google to sync backups to Google Drive.');
        }
        return null;
      }
      setDriveSyncing(true);
      setDriveError(null);
      try {
        const uploaded = await uploadChildBackupToDrive(token, {
          parentEmail: currentEmail,
          device,
          alerts: fleetRef.current.alerts,
          geofences: fleetRef.current.geofences,
          reason,
          folderId: driveFolderIdRef.current || undefined,
        });
        setLastDriveSyncAt(Date.now());
        setDriveFiles((prev) => [uploaded, ...prev.filter((f) => f.id !== uploaded.id)].slice(0, 25));
        if (!silent) {
          pushToast(`Saved to Google Drive: ${uploaded.name}`, 'success');
        }
        return uploaded;
      } catch (err) {
        if (err instanceof DriveAuthError) {
          handleDriveSessionExpired(err.message);
        } else {
          const msg = err instanceof Error ? err.message : 'Google Drive backup failed';
          setDriveError(msg);
          if (!silent) pushToast(msg, 'danger');
        }
        return null;
      } finally {
        setDriveSyncing(false);
      }
    },
    [handleDriveSessionExpired, pushToast]
  );

  const scheduleDriveAutoBackup = useCallback(
    (device: FleetDevice, reason: string) => {
      if (!driveAutoSyncRef.current) return;
      const existingTimer = autoBackupTimersRef.current[device.id];
      if (existingTimer) window.clearTimeout(existingTimer);
      autoBackupTimersRef.current[device.id] = window.setTimeout(() => {
        const latest = fleetRef.current.devices.find((d) => d.id === device.id) || device;
        void performDriveUpload(latest, reason, true);
      }, 1500);
    },
    [performDriveUpload]
  );

  const backupDeviceToDriveNow = useCallback(
    async (deviceId: string, reason = 'Manual Parent Backup') => {
      const target = fleetRef.current.devices.find((d) => d.id === deviceId);
      if (!target) {
        pushToast('Add a child device first before backing up to Drive', 'warning');
        return null;
      }
      return performDriveUpload(target, reason, false);
    },
    [performDriveUpload, pushToast]
  );

  const setDriveAutoSync = useCallback(
    async (enabled: boolean, activeDeviceId?: string) => {
      setDriveAutoSyncEnabled(enabled);
      if (enabled) {
        pushToast('Automatic Google Drive backup enabled for this session', 'success');
        const target =
          fleetRef.current.devices.find((d) => d.id === activeDeviceId) ||
          fleetRef.current.devices[0];
        if (target) {
          await performDriveUpload(target, 'Auto-Sync Activated', false);
        }
      } else {
        pushToast('Automatic Google Drive backup paused', 'info');
      }
    },
    [performDriveUpload, pushToast]
  );

  const deleteDriveBackup = useCallback(
    async (fileId: string, fileName?: string) => {
      const token = getDriveAccessToken();
      if (!token) {
        handleDriveSessionExpired();
        return;
      }
      setDriveSyncing(true);
      setDriveError(null);
      try {
        await deleteDriveBackupFile(token, fileId);
        setDriveFiles((prev) => prev.filter((f) => f.id !== fileId));
        pushToast(`Deleted from Google Drive: ${fileName || fileId}`, 'info');
      } catch (err) {
        if (err instanceof DriveAuthError) {
          handleDriveSessionExpired(err.message);
        } else {
          const msg = err instanceof Error ? err.message : 'Unable to delete Drive backup';
          setDriveError(msg);
          pushToast(msg, 'danger');
        }
      } finally {
        setDriveSyncing(false);
      }
    },
    [handleDriveSessionExpired, pushToast]
  );

  // ==================== DUAL-MODE MUTATIONS (CLOUD FIRESTORE + SERVER SQLITE) ====================

  const mutateDeviceInCloud = useCallback(
    async (
      deviceId: string,
      updater: (cur: FleetDevice) => FleetDevice,
      actionType: 'command' | 'telemetry' | 'policy' | 'contacts',
      driveReason?: string
    ): Promise<FleetDevice | null> => {
      const uid = auth.currentUser?.uid;
      const current = fleetRef.current.devices.find((d) => d.id === deviceId);
      if (!uid || !current) return null;
      const updated = updater(current);
      setFleet((prev) => ({
        ...prev,
        devices: prev.devices.map((d) => (d.id === deviceId ? updated : d)),
      }));
      await upsertCloudDevice(uid, updated, actionType);
      if (driveReason) {
        scheduleDriveAutoBackup(updated, driveReason);
      }
      return updated;
    },
    [scheduleDriveAutoBackup]
  );

  const pairDevice = useCallback(
    async (payload: { code: string; childName: string; phone: string; deviceModel: string }) => {
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; device: FleetDevice; mode: string }>(
          '/api/fleet/pair',
          {
            method: 'POST',
            body: JSON.stringify(payload),
          }
        );
        setFleet((prev) => ({
          ...prev,
          devices: [res.device, ...prev.devices.filter((d) => d.id !== res.device.id)],
        }));
        pushToast(`Linked ${res.device.childName} (${res.device.id})`, 'success');
        return res.device;
      }

      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error('Please sign in first');

      const cleanName = payload.childName.trim();
      if (cleanName.length < 2) {
        throw new Error('Please enter a valid child full name (at least 2 characters).');
      }

      const cleanCode = payload.code.trim().toUpperCase();
      if (!isValidMasterGroupCode(cleanCode) && !isValidIndividualOtp(cleanCode)) {
        throw new Error('Pairing code must be a 6-digit OTP or Group Code (e.g. GRP-FAM101).');
      }

      const phoneCheck = validateInternationalPhone(payload.phone);
      if (!phoneCheck.valid) {
        throw new Error(phoneCheck.error || 'Please enter a valid international mobile number.');
      }

      const cleanId = sanitizeFirestoreId(
        `CH-${Date.now().toString(36).toUpperCase().slice(-5)}`,
        'CH'
      );
      const groupObj =
        DEFAULT_GROUPS.find((g) => g.masterCode === cleanCode) || DEFAULT_GROUPS[0];
      const newDevice: FleetDevice = {
        id: cleanId,
        childName: cleanName,
        age: 13,
        phone: phoneCheck.formatted,
        deviceModel: payload.deviceModel.trim() || 'Android Smartphone',
        groupId: groupObj.id,
        groupName: groupObj.name,
        avatarUrl: '/src/assets/images/avatar_child_profile_1797312684108.jpg',
        pairingCode: cleanCode || groupObj.masterCode,
        paired: true,
        online: true,
        battery: 100,
        charging: false,
        networkType: '5G',
        lastSeenAt: Date.now(),
        lat: 0,
        lng: 0,
        accuracy: 0,
        locationLabel: 'Awaiting live GPS permission from child phone',
        insideSafeZone: true,
        routeHistory: [],
        activeApp: 'Home',
        screenLocked: false,
        alarmRinging: false,
        castActive: false,
        ambientAudioActive: false,
        activePreset: 'FREE_PLAY',
        dailyScreenTimeLimitMin: 180,
        screenTimeUsedMin: 0,
        creditBalanceMin: 120,
        apps: createStarterApps(cleanId),
        contacts: [],
        callLogs: [],
        smsLogs: [],
        webFilter: {
          safeSearchEnabled: true,
          blockedCategories: ['Adult', 'Gambling', 'Malware', 'Proxy / VPN'],
          blockedDomains: [],
        },
        schedules: {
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
        },
        restrictions: createDefaultSystemRestrictions(),
        riskScore: 0,
        unreadAlerts: 0,
      };

      await upsertCloudDevice(uid, newDevice, 'policy');
      setFleet((prev) => ({
        ...prev,
        devices: [newDevice, ...prev.devices.filter((d) => d.id !== newDevice.id)],
        quadSlots: prev.quadSlots.length < 4 ? [...prev.quadSlots, newDevice.id] : prev.quadSlots,
      }));
      pushToast(`Added ${newDevice.childName} (${phoneCheck.formatted}) to Cloud`, 'success');
      scheduleDriveAutoBackup(newDevice, 'New Child Linked');
      return newDevice;
    },
    [isServerSession, pushToast, scheduleDriveAutoBackup, serverJsonFetch]
  );

  const deleteDevice = useCallback(
    async (deviceId: string) => {
      if (isServerSession()) {
        await serverJsonFetch(`/api/devices/${encodeURIComponent(deviceId)}`, {
          method: 'DELETE',
        });
        setFleet((prev) => ({
          ...prev,
          devices: prev.devices.filter((d) => d.id !== deviceId),
          quadSlots: prev.quadSlots.filter((id) => id !== deviceId),
        }));
        pushToast(`Removed child device ${deviceId}`, 'info');
        return;
      }

      const uid = auth.currentUser?.uid;
      if (!uid) return;
      await deleteCloudDevice(uid, deviceId);
      setFleet((prev) => ({
        ...prev,
        devices: prev.devices.filter((d) => d.id !== deviceId),
        quadSlots: prev.quadSlots.filter((id) => id !== deviceId),
      }));
      pushToast(`Removed child device ${deviceId} from Cloud Firestore`, 'info');
    },
    [isServerSession, pushToast, serverJsonFetch]
  );

  const sendCommandWithAck = useCallback(
    async (
      deviceId: string,
      command: ParentCommandType,
      extra?: { packageName?: string; blocked?: boolean }
    ): Promise<CommandAckResponse> => {
      if (isServerSession()) {
        const ack = await serverJsonFetch<CommandAckResponse>(
          `/api/devices/${encodeURIComponent(deviceId)}/command`,
          {
            method: 'POST',
            body: JSON.stringify({ command, ...extra }),
          }
        );
        if (ack.ok) {
          setFleet((prev) => ({
            ...prev,
            devices: prev.devices.map((cur) =>
              cur.id !== deviceId
                ? cur
                : {
                    ...cur,
                    screenLocked:
                      command === 'LOCK_DEVICE'
                        ? true
                        : command === 'UNLOCK_DEVICE'
                          ? false
                          : cur.screenLocked,
                    alarmRinging:
                      command === 'RING_ALARM'
                        ? true
                        : command === 'STOP_ALARM'
                          ? false
                          : cur.alarmRinging,
                    ambientAudioActive:
                      command === 'STOP_AMBIENT_AUDIO' ? false : cur.ambientAudioActive,
                    castActive:
                      command === 'START_CAST'
                        ? true
                        : command === 'STOP_CAST'
                          ? false
                          : cur.castActive,
                    apps:
                      command === 'BLOCK_APP' && extra?.packageName
                        ? cur.apps.map((a) =>
                            a.packageName === extra.packageName
                              ? { ...a, blocked: extra.blocked ?? !a.blocked }
                              : a
                          )
                        : cur.apps,
                  }
            ),
          }));
        }
        pushToast(
          ack.ok ? `Command Synced: ${ack.status}` : ack.error || `Unavailable: ${ack.status}`,
          ack.ok ? 'success' : 'warning'
        );
        return ack;
      }

      if (command === 'START_AMBIENT_AUDIO' || command === 'CAPTURE_FRONT_CAM') {
        const errorMsg =
          command === 'START_AMBIENT_AUDIO'
            ? 'Live one-way ambient audio requires a native Android Child APK WebRTC channel.'
            : 'Remote front-camera capture requires a native Android Child APK camera service.';
        pushToast(errorMsg, 'warning');
        return {
          ok: false,
          deviceId,
          command,
          status:
            command === 'START_AMBIENT_AUDIO'
              ? 'REQUIRES_NATIVE_ANDROID_AUDIO_STREAM'
              : 'REQUIRES_NATIVE_ANDROID_CAMERA_STREAM',
          executedAt: Date.now(),
          error: errorMsg,
        };
      }

      const updated = await mutateDeviceInCloud(
        deviceId,
        (cur) => ({
          ...cur,
          screenLocked:
            command === 'LOCK_DEVICE'
              ? true
              : command === 'UNLOCK_DEVICE'
                ? false
                : cur.screenLocked,
          alarmRinging:
            command === 'RING_ALARM'
              ? true
              : command === 'STOP_ALARM'
                ? false
                : cur.alarmRinging,
          ambientAudioActive:
            command === 'STOP_AMBIENT_AUDIO' ? false : cur.ambientAudioActive,
          castActive:
            command === 'START_CAST'
              ? true
              : command === 'STOP_CAST'
                ? false
                : cur.castActive,
          apps:
            command === 'BLOCK_APP' && extra?.packageName
              ? cur.apps.map((a) =>
                  a.packageName === extra.packageName
                    ? { ...a, blocked: extra.blocked ?? !a.blocked }
                    : a
                )
              : cur.apps,
        }),
        'command',
        `Remote Command: ${command}`
      );

      if (socketRef.current?.connected) {
        socketRef.current.emit('parent:command', { deviceId, command, ...extra });
      }

      if (updated) {
        pushToast(`Cloud Synced: ${command} -> ${updated.childName}`, 'success');
        return {
          ok: true,
          deviceId,
          command,
          status: `CLOUD_SYNCED_${command}`,
          executedAt: Date.now(),
        };
      }
      return {
        ok: false,
        deviceId,
        command,
        status: 'DEVICE_NOT_FOUND',
        executedAt: Date.now(),
        error: 'Device not found in your account',
      };
    },
    [isServerSession, mutateDeviceInCloud, pushToast, serverJsonFetch]
  );

  const emitTelemetry = useCallback(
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
      screenTimeDeltaMin?: number;
    }) => {
      socketRef.current?.emit('telemetry:update', payload);
      const now = Date.now();
      const applyTelemetryUpdate = (cur: FleetDevice): FleetDevice => {
        const nextLat = typeof payload.lat === 'number' ? payload.lat : cur.lat;
        const nextLng = typeof payload.lng === 'number' ? payload.lng : cur.lng;
        const hasRealCoords = nextLat !== 0 || nextLng !== 0;
        const geo = hasRealCoords
          ? evaluateGeofenceStatus(nextLat, nextLng, cur.groupId, fleetRef.current.geofences)
          : { insideSafeZone: true, breachedRestrictedZones: [], nearestZoneName: cur.locationLabel };
        const nextRouteHistory =
          typeof payload.lat === 'number' && typeof payload.lng === 'number' && hasRealCoords
            ? [
                ...(cur.routeHistory || []),
                {
                  lat: payload.lat,
                  lng: payload.lng,
                  accuracy: payload.accuracy ?? cur.accuracy,
                  speedKmh: 0,
                  timestamp: now,
                  label: payload.locationLabel || 'Live GNSS Ping',
                },
              ].slice(-40)
            : cur.routeHistory || [];

        const deltaMin =
          typeof payload.screenTimeDeltaMin === 'number' ? Math.max(0, payload.screenTimeDeltaMin) : 0;
        const targetApp = (payload.activeApp || cur.activeApp || '').trim().toLowerCase();
        const nextApps =
          deltaMin > 0 && targetApp && targetApp !== 'home'
            ? cur.apps.map((app) =>
                app.appName.toLowerCase() === targetApp
                  ? { ...app, minutesUsedToday: Math.min(1440, app.minutesUsedToday + deltaMin) }
                  : app
              )
            : cur.apps;

        return {
          ...cur,
          ...payload,
          insideSafeZone: geo.insideSafeZone,
          routeHistory: nextRouteHistory,
          apps: nextApps,
          screenTimeUsedMin: Math.min(1440, (cur.screenTimeUsedMin || 0) + deltaMin),
          online: true,
          lastSeenAt: now,
        };
      };

      setFleet((prev) => ({
        ...prev,
        devices: prev.devices.map((d) => (d.id === payload.deviceId ? applyTelemetryUpdate(d) : d)),
      }));

      if (isServerSession()) return;

      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const existingTimer = telemetryCloudTimersRef.current[payload.deviceId];
      if (existingTimer) window.clearTimeout(existingTimer);
      telemetryCloudTimersRef.current[payload.deviceId] = window.setTimeout(() => {
        const current = fleetRef.current.devices.find((d) => d.id === payload.deviceId);
        if (current) {
          void upsertCloudDevice(uid, current, 'telemetry').catch(() => {});
          scheduleDriveAutoBackup(current, 'Live GPS & Telemetry Update');
        }
      }, 900);
    },
    [isServerSession, scheduleDriveAutoBackup]
  );

  const emitMirrorFrame = useCallback((deviceId: string, frameUrl: string, activeApp: string) => {
    const timestamp = Date.now();
    setMirrorFrames((prev) => ({
      ...prev,
      [deviceId]: { frameUrl, activeApp, timestamp },
    }));
    socketRef.current?.emit('mirror:frame', {
      deviceId,
      frameUrl,
      activeApp,
      timestamp,
    });
  }, []);

  const bulkAction = useCallback(
    async (payload: { deviceIds: string[]; action: string; packageName?: string; groupId?: string }) => {
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; updatedCount: number; action: string }>(
          '/api/fleet/bulk-action',
          {
            method: 'POST',
            body: JSON.stringify(payload),
          }
        );
        await loadServerFleet();
        pushToast(`Applied ${payload.action} to ${res.updatedCount} child profiles`, 'success');
        return res;
      }

      const targets = fleetRef.current.devices.filter((d) => payload.deviceIds.includes(d.id));
      for (const dev of targets) {
        if (payload.action === 'LOCK_ALL') {
          await sendCommandWithAck(dev.id, 'LOCK_DEVICE');
        } else if (payload.action === 'UNLOCK_ALL') {
          await sendCommandWithAck(dev.id, 'UNLOCK_DEVICE');
        } else if (payload.action === 'RING_ALL') {
          await sendCommandWithAck(dev.id, 'RING_ALARM');
        } else if (payload.action === 'BLOCK_APP' && payload.packageName) {
          await sendCommandWithAck(dev.id, 'BLOCK_APP', {
            packageName: payload.packageName,
            blocked: true,
          });
        }
      }
      pushToast(`Applied ${payload.action} to ${targets.length} cloud devices`, 'success');
      return { ok: true, updatedCount: targets.length };
    },
    [isServerSession, loadServerFleet, pushToast, sendCommandWithAck, serverJsonFetch]
  );

  const toggleAppRule = useCallback(
    async (
      deviceId: string,
      appId: string,
      patch: { blocked?: boolean; hidden?: boolean; suspended?: boolean; dailyLimitMinutes?: number }
    ) => {
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; device: FleetDevice }>(
          `/api/devices/${encodeURIComponent(deviceId)}/apps/${encodeURIComponent(appId)}`,
          {
            method: 'PATCH',
            body: JSON.stringify(patch),
          }
        );
        setFleet((prev) => ({
          ...prev,
          devices: prev.devices.map((d) => (d.id === deviceId ? res.device : d)),
        }));
      } else {
        await mutateDeviceInCloud(
          deviceId,
          (cur) => ({
            ...cur,
            apps: cur.apps.map((app) => (app.id === appId ? { ...app, ...patch } : app)),
          }),
          'policy',
          'App Policy Updated'
        );
      }
      const msg =
        patch.hidden !== undefined
          ? `OwnDroid: App ${patch.hidden ? 'hidden from launcher' : 'restored to launcher'}`
          : patch.suspended !== undefined
            ? `OwnDroid: App ${patch.suspended ? 'suspended' : 'unsuspended'}`
            : patch.blocked !== undefined
              ? `${patch.blocked ? 'Blocked' : 'Unblocked'} app policy synced`
              : 'Daily screen time limit saved';
      pushToast(msg, 'info');
    },
    [isServerSession, mutateDeviceInCloud, pushToast, serverJsonFetch]
  );

  const updateRestrictions = useCallback(
    async (deviceId: string, patch: Partial<DeviceSystemRestrictions>) => {
      let updated: FleetDevice | null = null;
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; device: FleetDevice }>(
          `/api/devices/${encodeURIComponent(deviceId)}/restrictions`,
          {
            method: 'PATCH',
            body: JSON.stringify(patch),
          }
        );
        updated = res.device;
        setFleet((prev) => ({
          ...prev,
          devices: prev.devices.map((d) => (d.id === deviceId ? res.device : d)),
        }));
      } else {
        updated = await mutateDeviceInCloud(
          deviceId,
          (cur) => ({
            ...cur,
            restrictions: {
              ...(cur.restrictions || createDefaultSystemRestrictions()),
              ...patch,
            },
          }),
          'policy',
          'OwnDroid / Acutis Restriction Updated'
        );
      }

      if (patch.stealthAccessCode !== undefined) {
        pushToast(`Admin & Uninstall PIN updated (${patch.stealthAccessCode})`, 'success');
      } else if (patch.uninstallBlocked !== undefined) {
        pushToast(
          patch.uninstallBlocked
            ? 'Anti-Uninstall Lock ACTIVE: Admin PIN required before app can be deleted'
            : 'Admin PIN verified: Uninstall protection unlocked',
          patch.uninstallBlocked ? 'success' : 'warning'
        );
      } else if (patch.stealthAppHidden !== undefined) {
        const pin = updated?.restrictions?.stealthAccessCode || '2468';
        pushToast(
          patch.stealthAppHidden
            ? `App Hide ON: Control+ disguised & launcher icon hidden (Unlock PIN: ${pin}=)`
            : 'App Hide OFF: Control+ icon restored to launcher',
          patch.stealthAppHidden ? 'success' : 'info'
        );
      } else {
        pushToast('Device Owner & Firewall restriction synced', 'success');
      }
      return { ok: Boolean(updated), device: updated };
    },
    [isServerSession, mutateDeviceInCloud, pushToast, serverJsonFetch]
  );

  const adjustCredits = useCallback(
    async (deviceId: string, deltaMin: number) => {
      let updated: FleetDevice | null = null;
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; device: FleetDevice }>(
          `/api/devices/${encodeURIComponent(deviceId)}/credits`,
          {
            method: 'POST',
            body: JSON.stringify({ deltaMin }),
          }
        );
        updated = res.device;
        setFleet((prev) => ({
          ...prev,
          devices: prev.devices.map((d) => (d.id === deviceId ? res.device : d)),
        }));
      } else {
        updated = await mutateDeviceInCloud(
          deviceId,
          (cur) => ({
            ...cur,
            creditBalanceMin: Math.max(0, Math.min(720, (cur.creditBalanceMin ?? 120) + deltaMin)),
          }),
          'policy',
          'CST Screen Time Credits Adjusted'
        );
      }
      pushToast(
        deltaMin >= 0
          ? `CST Credits: Added +${deltaMin}m bonus time`
          : `CST Credits: Deducted ${deltaMin}m time`,
        deltaMin >= 0 ? 'success' : 'warning'
      );
      return { ok: Boolean(updated), device: updated };
    },
    [isServerSession, mutateDeviceInCloud, pushToast, serverJsonFetch]
  );

  const applyPreset = useCallback(
    async (deviceId: string, preset: ProtectionPreset) => {
      let updated: FleetDevice | null = null;
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; device: FleetDevice }>(
          `/api/devices/${encodeURIComponent(deviceId)}/preset`,
          {
            method: 'POST',
            body: JSON.stringify({ preset }),
          }
        );
        updated = res.device;
        setFleet((prev) => ({
          ...prev,
          devices: prev.devices.map((d) => (d.id === deviceId ? res.device : d)),
        }));
      } else {
        updated = await mutateDeviceInCloud(
          deviceId,
          (cur) => {
            const isLock = preset === 'BEDTIME' || preset === 'LOCKDOWN';
            const apps = cur.apps.map((app) => {
              if (preset === 'FREE_PLAY') return { ...app, blocked: false, suspended: false };
              if (preset === 'STUDY_MODE') {
                return {
                  ...app,
                  blocked: app.category === 'Social' || app.category === 'Gaming' || app.category === 'Video',
                };
              }
              return { ...app, blocked: true };
            });
            return {
              ...cur,
              activePreset: preset,
              screenLocked: isLock,
              apps,
            };
          },
          'command',
          `Protection Mode: ${preset}`
        );
      }
      const labelMap: Record<ProtectionPreset, string> = {
        STUDY_MODE: 'Study Mode enabled (Social & Gaming blocked)',
        BEDTIME: 'Bedtime Downtime active (Phone locked)',
        FREE_PLAY: 'Free Play enabled (All apps unlocked)',
        LOCKDOWN: 'Emergency Lockdown active',
      };
      pushToast(labelMap[preset], preset === 'LOCKDOWN' ? 'danger' : 'success');
      return { ok: Boolean(updated), device: updated };
    },
    [isServerSession, mutateDeviceInCloud, pushToast, serverJsonFetch]
  );

  const updateDevicePolicy = useCallback(
    async (
      deviceId: string,
      patch: {
        dailyScreenTimeLimitMin?: number;
        schedules?: Partial<DeviceSchedules>;
        categoryAction?: { category: string; blocked: boolean };
      }
    ) => {
      let updated: FleetDevice | null = null;
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; device: FleetDevice }>(
          `/api/devices/${encodeURIComponent(deviceId)}/policy`,
          {
            method: 'PATCH',
            body: JSON.stringify(patch),
          }
        );
        updated = res.device;
        setFleet((prev) => ({
          ...prev,
          devices: prev.devices.map((d) => (d.id === deviceId ? res.device : d)),
        }));
      } else {
        updated = await mutateDeviceInCloud(
          deviceId,
          (cur) => ({
            ...cur,
            dailyScreenTimeLimitMin:
              patch.dailyScreenTimeLimitMin ?? cur.dailyScreenTimeLimitMin,
            schedules: patch.schedules
              ? {
                  schoolMode: {
                    ...(cur.schedules?.schoolMode || {
                      enabled: true,
                      startTime: '08:00',
                      endTime: '14:30',
                      label: 'School Study Hours',
                    }),
                    ...(patch.schedules.schoolMode || {}),
                  },
                  bedtime: {
                    ...(cur.schedules?.bedtime || {
                      enabled: true,
                      startTime: '22:00',
                      endTime: '06:30',
                      label: 'Night Bedtime Lock',
                    }),
                    ...(patch.schedules.bedtime || {}),
                  },
                }
              : cur.schedules,
            apps: patch.categoryAction
              ? cur.apps.map((a) =>
                  a.category === patch.categoryAction?.category
                    ? { ...a, blocked: patch.categoryAction.blocked }
                    : a
                )
              : cur.apps,
          }),
          'policy',
          'Schedule & Screen Time Policy Updated'
        );
      }
      pushToast('Screen-time & schedule policy synced', 'success');
      return { ok: Boolean(updated), device: updated };
    },
    [isServerSession, mutateDeviceInCloud, pushToast, serverJsonFetch]
  );

  const updateWebFilter = useCallback(
    async (
      deviceId: string,
      patch: {
        safeSearchEnabled?: boolean;
        addDomain?: string;
        removeDomain?: string;
        toggleCategory?: string;
      }
    ) => {
      if (patch.addDomain !== undefined) {
        const cleanDomain = patch.addDomain
          .trim()
          .toLowerCase()
          .replace(/^https?:\/\//, '')
          .split('/')[0];
        if (!isValidDomainName(cleanDomain)) {
          throw new Error('Please enter a valid domain name (e.g. betting-site.com).');
        }
        patch = { ...patch, addDomain: cleanDomain };
      }

      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; device: FleetDevice }>(
          `/api/devices/${encodeURIComponent(deviceId)}/web-filter`,
          {
            method: 'PATCH',
            body: JSON.stringify(patch),
          }
        );
        setFleet((prev) => ({
          ...prev,
          devices: prev.devices.map((d) => (d.id === deviceId ? res.device : d)),
        }));
      } else {
        await mutateDeviceInCloud(
          deviceId,
          (cur) => {
            const prevCategories = cur.webFilter.blockedCategories || [];
            const prevDomains = cur.webFilter.blockedDomains || [];
            const nextCategories = patch.toggleCategory
              ? prevCategories.includes(patch.toggleCategory)
                ? prevCategories.filter((c) => c !== patch.toggleCategory)
                : [...prevCategories, patch.toggleCategory]
              : prevCategories;
            const nextDomains = patch.addDomain
              ? Array.from(new Set([...prevDomains, patch.addDomain]))
              : patch.removeDomain
                ? prevDomains.filter((d) => d !== patch.removeDomain)
                : prevDomains;
            return {
              ...cur,
              webFilter: {
                safeSearchEnabled:
                  patch.safeSearchEnabled ?? cur.webFilter.safeSearchEnabled,
                blockedCategories: nextCategories,
                blockedDomains: nextDomains,
              },
            };
          },
          'policy',
          'Acutis DNS Firewall Updated'
        );
      }
      pushToast('Acutis Web & DNS filter policy synced', 'info');
    },
    [isServerSession, mutateDeviceInCloud, pushToast, serverJsonFetch]
  );

  const updateContactTrust = useCallback(
    async (deviceId: string, contactId: string, trustStatus: ContactTrustStatus) => {
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; device: FleetDevice }>(
          `/api/devices/${encodeURIComponent(deviceId)}/contacts/${encodeURIComponent(contactId)}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ trustStatus }),
          }
        );
        setFleet((prev) => ({
          ...prev,
          devices: prev.devices.map((d) => (d.id === deviceId ? res.device : d)),
        }));
      } else {
        await mutateDeviceInCloud(
          deviceId,
          (cur) => ({
            ...cur,
            contacts: cur.contacts.map((c) => (c.id === contactId ? { ...c, trustStatus } : c)),
          }),
          'contacts',
          `Contact Trust Updated: ${trustStatus}`
        );
      }
      pushToast(`Contact marked as ${trustStatus}`, 'info');
    },
    [isServerSession, mutateDeviceInCloud, pushToast, serverJsonFetch]
  );

  const addContactRecord = useCallback(
    async (
      deviceId: string,
      payload: {
        name: string;
        phone: string;
        trustStatus?: ContactTrustStatus;
        category?: string;
        savedOnDevice?: boolean;
        riskNote?: string;
      }
    ) => {
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; contact: unknown; device: FleetDevice }>(
          `/api/devices/${encodeURIComponent(deviceId)}/contacts`,
          {
            method: 'POST',
            body: JSON.stringify(payload),
          }
        );
        setFleet((prev) => ({
          ...prev,
          devices: prev.devices.map((d) => (d.id === deviceId ? res.device : d)),
        }));
        pushToast(`Contact saved for ${res.device.childName}`, 'success');
        return { ok: true, contact: res.contact };
      }

      const cleanName = payload.name.trim();
      if (cleanName.length < 2) {
        throw new Error('Please enter a valid contact name (at least 2 characters).');
      }
      const phoneCheck = validateInternationalPhone(payload.phone);
      if (!phoneCheck.valid) {
        throw new Error(phoneCheck.error || 'Please enter a valid international mobile number.');
      }

      const newContact = {
        id: `cnt-${Date.now().toString(36)}`,
        name: cleanName,
        phone: phoneCheck.formatted,
        trustStatus: payload.trustStatus || ('trusted' as ContactTrustStatus),
        lastContactedAt: Date.now(),
        category: (payload.category as 'Family' | 'School' | 'Friend' | 'Unknown' | 'Blocked') || 'Family',
        savedOnDevice: payload.savedOnDevice ?? true,
        callCount: 0,
        riskNote: payload.riskNote,
      };
      await mutateDeviceInCloud(
        deviceId,
        (cur) => ({
          ...cur,
          contacts: [newContact, ...cur.contacts].slice(0, 100),
        }),
        'contacts',
        `Contact Rule Added: ${newContact.name}`
      );
      pushToast(`Contact ${newContact.name} (${newContact.phone}) saved to Cloud`, 'success');
      return { ok: true, contact: newContact };
    },
    [isServerSession, mutateDeviceInCloud, pushToast, serverJsonFetch]
  );

  const syncDeviceMetadata = useCallback(
    async (
      deviceId: string,
      payload: {
        contacts?: Array<{ name: string; phone: string }>;
        callLogs?: Array<{
          phone: string;
          displayName?: string;
          direction?: string;
          durationSec?: number;
          isUnsaved?: boolean;
          locationLabel?: string;
        }>;
      }
    ) => {
      if (isServerSession()) {
        const res = await serverJsonFetch<{
          ok: true;
          syncedContacts: number;
          syncedCalls: number;
          device: FleetDevice;
        }>(`/api/devices/${encodeURIComponent(deviceId)}/sync-metadata`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setFleet((prev) => ({
          ...prev,
          devices: prev.devices.map((d) => (d.id === deviceId ? res.device : d)),
        }));
        pushToast(`Synced ${res.syncedContacts} contacts & ${res.syncedCalls} calls`, 'success');
        return { ok: true, syncedContacts: res.syncedContacts, syncedCalls: res.syncedCalls };
      }

      const now = Date.now();
      const addedContacts = (payload.contacts || [])
        .map((c, idx) => {
          const check = validateInternationalPhone(c.phone);
          if (!check.valid || !c.name.trim()) return null;
          return {
            id: `cnt-${now}-${idx}`,
            name: c.name.trim(),
            phone: check.formatted,
            trustStatus: 'trusted' as ContactTrustStatus,
            lastContactedAt: now,
            savedOnDevice: true,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const addedCalls = (payload.callLogs || [])
        .map((c, idx) => {
          const check = validateInternationalPhone(c.phone);
          if (!check.valid) return null;
          return {
            id: `call-${now}-${idx}`,
            phone: check.formatted,
            displayName: (c.displayName || '').trim() || check.formatted,
            direction: (c.direction === 'INCOMING' || c.direction === 'MISSED'
              ? c.direction
              : 'OUTGOING') as 'INCOMING' | 'OUTGOING' | 'MISSED',
            durationSec: c.durationSec ?? 0,
            timestamp: now,
            isUnsaved: Boolean(c.isUnsaved),
            locationLabel: c.locationLabel,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (addedContacts.length === 0 && addedCalls.length === 0) {
        throw new Error('No valid contacts or call records found to sync.');
      }

      await mutateDeviceInCloud(
        deviceId,
        (cur) => ({
          ...cur,
          contacts: [...addedContacts, ...cur.contacts].slice(0, 100),
          callLogs: [...addedCalls, ...cur.callLogs].slice(0, 100),
        }),
        'contacts',
        'Device Contacts & Call Logs Synced'
      );
      pushToast(
        `Synced ${addedContacts.length} contacts & ${addedCalls.length} calls to Cloud`,
        'success'
      );
      return { ok: true, syncedContacts: addedContacts.length, syncedCalls: addedCalls.length };
    },
    [isServerSession, mutateDeviceInCloud, pushToast, serverJsonFetch]
  );

  const syncWhatsAppAudit = useCallback(
    async (deviceId: string) => {
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; totalWhatsAppAuditRows: number }>(
          `/api/devices/${encodeURIComponent(deviceId)}/whatsapp-sync`,
          { method: 'POST' }
        );
        pushToast('Audit logs synced from server', 'success');
        return res;
      }

      const target = fleetRef.current.devices.find((d) => d.id === deviceId);
      if (target && driveAutoSyncRef.current) {
        await performDriveUpload(target, 'WhatsApp Audit Sync', false);
      } else {
        pushToast('Cloud Firestore audit records are up to date', 'success');
      }
      return { ok: true, totalWhatsAppAuditRows: fleetRef.current.alerts.length };
    },
    [isServerSession, performDriveUpload, pushToast, serverJsonFetch]
  );

  const downloadWhatsAppAuditDb = useCallback(
    async (deviceId: string, childName: string, mode: 'download' | 'share' = 'download') => {
      const safeName = childName.replace(/[^a-zA-Z0-9_-]+/g, '_');

      // Server SQLite mode: download genuine binary SQLite .db archive directly from /api/devices/:id/whatsapp-audit.db
      if (isServerSession() && mode === 'download') {
        try {
          const headers: Record<string, string> = { 'X-Requested-With': 'ControlPlus' };
          if (serverTokenRef.current) {
            headers.Authorization = `Bearer ${serverTokenRef.current}`;
          }
          const resp = await fetch(
            `/api/devices/${encodeURIComponent(deviceId)}/whatsapp-audit.db`,
            { headers, credentials: 'same-origin' }
          );
          if (!resp.ok) throw new Error('Unable to download SQLite .db archive');
          const blob = await resp.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `ControlPlus-${deviceId}-${safeName}-whatsapp-audit.db`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          pushToast(`Downloaded SQLite .db archive for ${childName}`, 'success');
          return;
        } catch (err) {
          pushToast(err instanceof Error ? err.message : 'SQLite export failed', 'danger');
          return;
        }
      }

      const target = fleetRef.current.devices.find((d) => d.id === deviceId);
      const exportData = {
        deviceId,
        childName,
        parentAccount: userRef.current?.email || '',
        exportedAt: new Date().toISOString(),
        contacts: target?.contacts || [],
        callLogs: target?.callLogs || [],
        smsLogs: target?.smsLogs || [],
        alerts: fleetRef.current.alerts.filter((a) => a.deviceId === deviceId),
      };
      const jsonText = JSON.stringify(exportData, null, 2);
      const fileName = `ControlPlus-${deviceId}-${safeName}-audit.json`;
      const file = new File([jsonText], fileName, { type: 'application/json' });

      if (mode === 'share' && typeof navigator !== 'undefined' && navigator.share) {
        try {
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `Control+ Audit — ${childName}`,
              files: [file],
            });
            pushToast(`Shared ${fileName}`, 'success');
            return;
          }
          await navigator.share({
            title: `Control+ Audit — ${childName}`,
            text: jsonText.slice(0, 2000),
          });
          pushToast('Shared audit summary', 'success');
          return;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') return;
        }
      }

      const blob = new Blob([jsonText], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      pushToast(`Exported ${fileName}`, 'success');
    },
    [isServerSession, pushToast]
  );

  const addGeofence = useCallback(
    async (payload: {
      name: string;
      lat: number;
      lng: number;
      radiusMeters: number;
      type: 'SAFE' | 'RESTRICTED';
      groupId: string;
    }) => {
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; geofences: GeofenceZone[] }>(
          '/api/geofences',
          {
            method: 'POST',
            body: JSON.stringify(payload),
          }
        );
        setFleet((prev) => ({ ...prev, geofences: res.geofences }));
        pushToast(`Geofence "${payload.name}" saved`, 'success');
        return;
      }

      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error('Sign in first');
      const zone: GeofenceZone = {
        id: sanitizeFirestoreId(`geo-${Date.now().toString(36)}`, 'geo'),
        name: payload.name.trim() || 'Safe Zone',
        lat: payload.lat,
        lng: payload.lng,
        radiusMeters: payload.radiusMeters,
        type: payload.type,
        groupId: payload.groupId || 'grp-family',
        active: true,
      };
      await upsertCloudGeofence(uid, zone);
      pushToast(`Geofence "${zone.name}" saved to Cloud`, 'success');
    },
    [isServerSession, pushToast, serverJsonFetch]
  );

  const toggleGeofence = useCallback(
    async (zoneId: string) => {
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; geofences: GeofenceZone[] }>(
          `/api/geofences/${encodeURIComponent(zoneId)}/toggle`,
          { method: 'PATCH' }
        );
        setFleet((prev) => ({ ...prev, geofences: res.geofences }));
        pushToast('Geofence updated', 'info');
        return;
      }

      const uid = auth.currentUser?.uid;
      const existing = fleetRef.current.geofences.find((z) => z.id === zoneId);
      if (!uid || !existing) return;
      await upsertCloudGeofence(uid, { ...existing, active: !existing.active });
      pushToast('Geofence updated in Cloud', 'info');
    },
    [isServerSession, pushToast, serverJsonFetch]
  );

  const deleteGeofence = useCallback(
    async (zoneId: string) => {
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; geofences: GeofenceZone[] }>(
          `/api/geofences/${encodeURIComponent(zoneId)}`,
          { method: 'DELETE' }
        );
        setFleet((prev) => ({ ...prev, geofences: res.geofences }));
        pushToast('Geofence deleted', 'info');
        return;
      }

      const uid = auth.currentUser?.uid;
      if (!uid) return;
      await deleteCloudGeofence(uid, zoneId);
      pushToast('Geofence deleted from Cloud', 'info');
    },
    [isServerSession, pushToast, serverJsonFetch]
  );

  const addCustomKeyword = useCallback(
    async (keyword: string) => {
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; customKeywords: string[] }>('/api/keywords', {
          method: 'POST',
          body: JSON.stringify({ keyword }),
        });
        setFleet((prev) => ({ ...prev, customKeywords: res.customKeywords }));
        pushToast(`Added "${keyword.trim()}" to watchlist`, 'success');
        return res;
      }

      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error('Sign in first');
      const clean = keyword.trim().toLowerCase();
      if (!clean) return;
      const nextKeywords = Array.from(
        new Set([...(fleetRef.current.customKeywords || []), clean])
      );
      await upsertCloudFamilySettings(uid, nextKeywords, fleetRef.current.quadSlots);
      pushToast(`Added "${clean}" to Cloud risk watchlist`, 'success');
      return { ok: true, customKeywords: nextKeywords };
    },
    [isServerSession, pushToast, serverJsonFetch]
  );

  const removeCustomKeyword = useCallback(
    async (keyword: string) => {
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; customKeywords: string[] }>(
          `/api/keywords/${encodeURIComponent(keyword)}`,
          { method: 'DELETE' }
        );
        setFleet((prev) => ({ ...prev, customKeywords: res.customKeywords }));
        pushToast(`Removed "${keyword}" from watchlist`, 'info');
        return;
      }

      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const nextKeywords = (fleetRef.current.customKeywords || []).filter((k) => k !== keyword);
      await upsertCloudFamilySettings(uid, nextKeywords, fleetRef.current.quadSlots);
      pushToast(`Removed "${keyword}" from watchlist`, 'info');
    },
    [isServerSession, pushToast, serverJsonFetch]
  );

  const ackAlert = useCallback(
    async (alertId: string) => {
      if (isServerSession()) {
        await serverJsonFetch(`/api/alerts/${encodeURIComponent(alertId)}/ack`, {
          method: 'PATCH',
        });
        setFleet((prev) => ({
          ...prev,
          alerts: prev.alerts.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a)),
        }));
        return;
      }

      const uid = auth.currentUser?.uid;
      if (!uid) return;
      await ackCloudAlert(uid, alertId);
    },
    [isServerSession, serverJsonFetch]
  );

  const triggerSosAlert = useCallback(
    async (deviceId: string, note?: string) => {
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; alert: NotificationAlert }>(
          '/api/alerts/sos',
          {
            method: 'POST',
            body: JSON.stringify({ deviceId, note }),
          }
        );
        setFleet((prev) => ({
          ...prev,
          alerts: [res.alert, ...prev.alerts].slice(0, 200),
        }));
        pushToast(`Emergency SOS logged for ${res.alert.childName}!`, 'danger');
        return res;
      }

      const uid = auth.currentUser?.uid;
      const target = fleetRef.current.devices.find((d) => d.id === deviceId);
      if (!uid || !target) return { ok: false };
      const alert: NotificationAlert = {
        id: sanitizeFirestoreId(`sos-${Date.now().toString(36)}`, 'alrt'),
        deviceId: target.id,
        childName: target.childName,
        groupName: target.groupName,
        type: 'SOS_EMERGENCY',
        severity: 'CRITICAL',
        appName: 'Control+ SOS',
        sender: target.childName,
        snippet:
          note?.trim() ||
          `Emergency SOS from ${target.childName} at ${target.locationLabel}`,
        matchedKeywords: ['sos'],
        timestamp: Date.now(),
        acknowledged: false,
      };
      await createCloudAlert(uid, alert);
      pushToast(`Emergency SOS synced to Cloud for ${target.childName}!`, 'danger');
      scheduleDriveAutoBackup(target, 'Emergency SOS Alert Triggered');
      return { ok: true, alert };
    },
    [isServerSession, pushToast, scheduleDriveAutoBackup, serverJsonFetch]
  );

  const ingestAlert = useCallback(
    async (payload: { deviceId: string; appName: string; sender: string; snippet: string }) => {
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; alert: NotificationAlert }>(
          '/api/alerts/ingest',
          {
            method: 'POST',
            body: JSON.stringify(payload),
          }
        );
        setFleet((prev) => ({
          ...prev,
          alerts: [res.alert, ...prev.alerts].slice(0, 200),
        }));
        pushToast(`Safety Alert recorded for ${res.alert.childName}`, 'warning');
        return res;
      }

      const uid = auth.currentUser?.uid;
      const target = fleetRef.current.devices.find((d) => d.id === payload.deviceId);
      if (!uid || !target) throw new Error('Child device not found');
      const scan = scanMessageForRisk(payload.snippet, fleetRef.current.customKeywords || []);
      const alert: NotificationAlert = {
        id: sanitizeFirestoreId(`alrt-${Date.now().toString(36)}`, 'alrt'),
        deviceId: target.id,
        childName: target.childName,
        groupName: target.groupName,
        type: 'KEYWORD_ALERT',
        severity: scan.severity || 'HIGH',
        appName: payload.appName,
        sender: payload.sender,
        snippet: payload.snippet,
        matchedKeywords: scan.matchedKeywords,
        timestamp: Date.now(),
        acknowledged: false,
      };
      await createCloudAlert(uid, alert);
      pushToast(`Safety Alert recorded for ${target.childName}`, 'warning');
      scheduleDriveAutoBackup(target, `Safety Alert: ${payload.appName}`);
      return { ok: true, alert };
    },
    [isServerSession, pushToast, scheduleDriveAutoBackup, serverJsonFetch]
  );

  const updateQuadSlots = useCallback(
    async (quadSlots: string[]) => {
      setFleet((prev) => ({ ...prev, quadSlots }));
      if (isServerSession()) {
        await serverJsonFetch('/api/quad-slots', {
          method: 'POST',
          body: JSON.stringify({ quadSlots }),
        });
        return;
      }
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      await upsertCloudFamilySettings(uid, fleetRef.current.customKeywords || [], quadSlots);
    },
    [isServerSession, serverJsonFetch]
  );

  const saveSnapshot = useCallback(
    async (deviceId: string, dataUrl: string) => {
      if (isServerSession()) {
        const res = await serverJsonFetch<{ ok: true; snapshot: FleetStatePayload['snapshots'][number] }>(
          '/api/snapshots',
          {
            method: 'POST',
            body: JSON.stringify({ deviceId, dataUrl }),
          }
        );
        setFleet((prev) => ({
          ...prev,
          snapshots: [res.snapshot, ...prev.snapshots].slice(0, 24),
        }));
        pushToast('Live screenshot captured to server vault', 'success');
        return;
      }
      const target = fleetRef.current.devices.find((d) => d.id === deviceId);
      if (!target) return;
      const snap = {
        id: `snap-${Date.now().toString(36)}`,
        deviceId,
        childName: target.childName,
        capturedAt: Date.now(),
        dataUrl,
        activeApp: target.activeApp,
      };
      setFleet((prev) => ({ ...prev, snapshots: [snap, ...prev.snapshots].slice(0, 20) }));
      pushToast('Live screenshot captured to session vault', 'success');
    },
    [isServerSession, pushToast, serverJsonFetch]
  );

  const deleteSnapshot = useCallback(
    async (snapshotId: string) => {
      if (isServerSession()) {
        await serverJsonFetch(`/api/snapshots/${encodeURIComponent(snapshotId)}`, {
          method: 'DELETE',
        });
      }
      setFleet((prev) => ({
        ...prev,
        snapshots: prev.snapshots.filter((s) => s.id !== snapshotId),
      }));
      pushToast('Snapshot removed', 'info');
    },
    [isServerSession, pushToast, serverJsonFetch]
  );

  return {
    isCheckingAuth,
    needsAuth,
    authNotice,
    user,
    cloudConnected: Boolean((cloudUid && cloudProfileReady) || isServerSession()),
    cloudSyncLoaded,
    fleet,
    socketConnected,
    mirrorFrames,
    toasts,
    dismissToast,
    // Google Auth
    signInWithGoogle,
    signInWithGoogleCloudOnly,
    signInWithGoogleRedirect,
    connectGoogleDrive,
    // Register-First Server Email & Real SMS Phone OTP Auth
    registerServerAccount,
    signInWithServerEmail,
    getAuthCapabilities,
    checkRegistrationAvailable,
    checkRegisteredPhone,
    sendServerPhoneOtp,
    verifyServerPhoneOtp,
    sendPhoneOtp: sendFirebasePhoneOtp,
    confirmPhoneOtp: confirmFirebasePhoneOtp,
    registerWithFirebasePhone,
    completePhoneLogin,
    logout,
    // Google Drive Vault state & actions
    driveConnected,
    driveFiles,
    driveFolderUrl,
    driveLoading,
    driveSyncing,
    driveError,
    driveAutoSyncEnabled,
    lastDriveSyncAt,
    refreshDriveBackups,
    setDriveAutoSync,
    backupDeviceToDriveNow,
    deleteDriveBackup,
    // Real Cloud Firestore + Server SQLite Live Actions
    sendCommandWithAck,
    emitTelemetry,
    emitMirrorFrame,
    pairDevice,
    deleteDevice,
    bulkAction,
    applyPreset,
    updateDevicePolicy,
    toggleAppRule,
    updateRestrictions,
    adjustCredits,
    updateWebFilter,
    updateContactTrust,
    addContactRecord,
    syncDeviceMetadata,
    syncWhatsAppAudit,
    downloadWhatsAppAuditDb,
    addGeofence,
    toggleGeofence,
    deleteGeofence,
    addCustomKeyword,
    removeCustomKeyword,
    ackAlert,
    triggerSosAlert,
    ingestAlert,
    updateQuadSlots,
    saveSnapshot,
    deleteSnapshot,
  };
}
