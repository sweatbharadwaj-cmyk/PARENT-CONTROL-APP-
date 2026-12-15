import type { FleetDevice, GeofenceZone, NotificationAlert } from '../shared/types';

export const DRIVE_FOLDER_NAME = 'GuardianShield Family Backups';

export interface DriveBackupFile {
  id: string;
  name: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  mimeType?: string;
}

export class DriveAuthError extends Error {
  constructor(message = 'Google Drive session expired. Please sign in with Google again.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

async function driveFetch(url: string, accessToken: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers || {}),
    },
  });
  if (res.status === 401) {
    throw new DriveAuthError();
  }
  return res;
}

/**
 * Finds or creates the dedicated "GuardianShield Family Backups" folder in the user's Google Drive.
 */
export async function ensureGuardianDriveFolder(accessToken: string): Promise<{
  id: string;
  webViewLink?: string;
}> {
  const query = encodeURIComponent(
    `mimeType='application/vnd.google-apps.folder' and name='${DRIVE_FOLDER_NAME}' and trashed=false`
  );
  const searchRes = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,webViewLink)&pageSize=5`,
    accessToken
  );

  if (!searchRes.ok) {
    const errText = await searchRes.text().catch(() => '');
    throw new Error(`Unable to read Google Drive folder (${searchRes.status}): ${errText}`);
  }

  const searchJson = (await searchRes.json()) as {
    files?: Array<{ id: string; name: string; webViewLink?: string }>;
  };

  if (searchJson.files && searchJson.files.length > 0) {
    return {
      id: searchJson.files[0].id,
      webViewLink: searchJson.files[0].webViewLink,
    };
  }

  const createRes = await driveFetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink',
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: DRIVE_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    }
  );

  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => '');
    throw new Error(`Unable to create Google Drive folder (${createRes.status}): ${errText}`);
  }

  const created = (await createRes.json()) as { id: string; webViewLink?: string };
  return { id: created.id, webViewLink: created.webViewLink };
}

/**
 * Lists real child backup files stored inside the user's Google Drive folder.
 */
export async function listGuardianDriveBackups(accessToken: string): Promise<{
  folderId: string;
  folderUrl: string;
  files: DriveBackupFile[];
}> {
  const folder = await ensureGuardianDriveFolder(accessToken);
  const q = encodeURIComponent(`'${folder.id}' in parents and trashed=false`);
  const listRes = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&pageSize=25&fields=files(id,name,size,modifiedTime,webViewLink,mimeType)`,
    accessToken
  );

  if (!listRes.ok) {
    const errText = await listRes.text().catch(() => '');
    throw new Error(`Unable to list Google Drive backups (${listRes.status}): ${errText}`);
  }

  const json = (await listRes.json()) as { files?: DriveBackupFile[] };
  return {
    folderId: folder.id,
    folderUrl: folder.webViewLink || `https://drive.google.com/drive/folders/${folder.id}`,
    files: json.files || [],
  };
}

/**
 * Uploads a real timestamped JSON safety backup file for a child device directly into Google Drive.
 */
export async function uploadChildBackupToDrive(
  accessToken: string,
  params: {
    parentEmail: string;
    device: FleetDevice;
    alerts: NotificationAlert[];
    geofences: GeofenceZone[];
    reason: string;
    folderId?: string;
  }
): Promise<DriveBackupFile> {
  const folderId = params.folderId || (await ensureGuardianDriveFolder(accessToken)).id;
  const safeChild = params.device.childName.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40) || 'Child';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `GuardianShield_${safeChild}_${params.device.id}_${stamp}.json`;

  const reportPayload = {
    schema: 'GuardianShield.ChildDriveBackup.v1',
    syncedAt: new Date().toISOString(),
    syncTrigger: params.reason,
    parentGoogleEmail: params.parentEmail,
    childProfile: {
      id: params.device.id,
      childName: params.device.childName,
      phone: params.device.phone,
      deviceModel: params.device.deviceModel,
      groupName: params.device.groupName,
      online: params.device.online,
      battery: params.device.battery,
      networkType: params.device.networkType,
      activeApp: params.device.activeApp,
      screenLocked: params.device.screenLocked,
      alarmRinging: params.device.alarmRinging,
      activePreset: params.device.activePreset || 'FREE_PLAY',
    },
    locationAndGeofence: {
      lat: params.device.lat,
      lng: params.device.lng,
      accuracyMeters: params.device.accuracy,
      locationLabel: params.device.locationLabel,
      insideSafeZone: params.device.insideSafeZone,
      activeGeofences: params.geofences.filter((z) => z.active).map((z) => ({
        name: z.name,
        type: z.type,
        lat: z.lat,
        lng: z.lng,
        radiusMeters: z.radiusMeters,
      })),
    },
    ownDroidSystemLocks: params.device.restrictions || {},
    acutisLocalDnsFirewall: params.device.webFilter || {},
    cstScreenTimeBank: {
      dailyLimitMin: params.device.dailyScreenTimeLimitMin,
      usedTodayMin: params.device.screenTimeUsedMin,
      creditBalanceMin: params.device.creditBalanceMin ?? 120,
      schedules: params.device.schedules || {},
    },
    installedApps: params.device.apps.map((a) => ({
      appName: a.appName,
      packageName: a.packageName,
      minutesUsedToday: a.minutesUsedToday,
      dailyLimitMinutes: a.dailyLimitMinutes,
      blocked: a.blocked,
      hidden: Boolean(a.hidden),
      suspended: Boolean(a.suspended),
    })),
    recentCalls: params.device.callLogs.slice(0, 25),
    recentSmsLogs: (params.device.smsLogs || []).slice(0, 25),
    recentSafetyAlerts: params.alerts
      .filter((a) => a.deviceId === params.device.id)
      .slice(0, 25),
  };

  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    parents: [folderId],
    description: `GuardianShield child safety backup for ${params.device.childName} (${params.reason})`,
  };

  const boundary = `gs_drive_${Date.now().toString(36)}`;
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(reportPayload, null, 2)}\r\n` +
    `--${boundary}--`;

  const uploadRes = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size,modifiedTime,webViewLink,mimeType',
    accessToken,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  if (!uploadRes.ok) {
    const errText = await uploadRes.text().catch(() => '');
    throw new Error(`Google Drive upload failed (${uploadRes.status}): ${errText}`);
  }

  return (await uploadRes.json()) as DriveBackupFile;
}

/**
 * Deletes a backup file from Google Drive. Must ONLY be called after explicit user confirmation.
 */
export async function deleteDriveBackupFile(accessToken: string, fileId: string): Promise<void> {
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    accessToken,
    { method: 'DELETE' }
  );
  if (!res.ok && res.status !== 204) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Unable to delete Google Drive file (${res.status}): ${errText}`);
  }
}
