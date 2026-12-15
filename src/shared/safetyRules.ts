import type {
  AlertSeverity,
  FleetDevice,
  FleetFilterTab,
  GeofenceZone,
  NotificationAlert,
} from './types.ts';

export const HIGH_RISK_KEYWORDS = [
  'package',
  'stash',
  'meetup',
  'parcel',
  'drop point',
  'cash only',
  'skip school',
  'secret spot',
  'smuggle',
  'burner',
  'pickup',
  'unlisted',
  'hide this',
  "don't tell",
];

const CRITICAL_KEYWORDS = new Set(['smuggle', 'drop point', 'burner', 'stash']);

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const earthRadius = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadius * c);
}

export function evaluateGeofenceStatus(
  lat: number,
  lng: number,
  groupId: string,
  geofences: GeofenceZone[]
): { insideSafeZone: boolean; breachedRestrictedZones: GeofenceZone[]; nearestZoneName: string } {
  const applicable = geofences.filter(
    (zone) => zone.active && (zone.groupId === 'ALL' || zone.groupId === groupId)
  );
  if (applicable.length === 0) {
    return { insideSafeZone: true, breachedRestrictedZones: [], nearestZoneName: 'Open Zone' };
  }

  let insideAnySafe = false;
  let nearestZoneName = applicable[0].name;
  let nearestDist = Number.POSITIVE_INFINITY;
  const breachedRestrictedZones: GeofenceZone[] = [];

  for (const zone of applicable) {
    const dist = haversineDistanceMeters(lat, lng, zone.lat, zone.lng);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearestZoneName = zone.name;
    }
    if (zone.type === 'SAFE' && dist <= zone.radiusMeters) {
      insideAnySafe = true;
    }
    if (zone.type === 'RESTRICTED' && dist <= zone.radiusMeters) {
      breachedRestrictedZones.push(zone);
    }
  }

  return {
    insideSafeZone: insideAnySafe && breachedRestrictedZones.length === 0,
    breachedRestrictedZones,
    nearestZoneName,
  };
}

export function scanMessageForRisk(
  text: string,
  customKeywords: string[] = []
): { flagged: boolean; matchedKeywords: string[]; severity: AlertSeverity } {
  const lower = text.toLowerCase();
  const merged = Array.from(
    new Set([
      ...HIGH_RISK_KEYWORDS,
      ...customKeywords.map((kw) => kw.trim().toLowerCase()).filter(Boolean),
    ])
  );
  const matchedKeywords = merged.filter((kw) => lower.includes(kw));
  if (matchedKeywords.length === 0) {
    return { flagged: false, matchedKeywords: [], severity: 'LOW' };
  }
  const hasCritical =
    matchedKeywords.length >= 2 || matchedKeywords.some((kw) => CRITICAL_KEYWORDS.has(kw));
  return {
    flagged: true,
    matchedKeywords,
    severity: hasCritical ? 'CRITICAL' : 'HIGH',
  };
}

export function isValidMasterGroupCode(code: string): boolean {
  return /^GRP-[A-Z0-9]{6}$/.test(code.trim().toUpperCase());
}

export function isValidIndividualOtp(otp: string): boolean {
  return /^\d{6}$/.test(otp.trim());
}

export function filterFleetDevices(
  devices: FleetDevice[],
  options: {
    searchQuery?: string;
    filterTab?: FleetFilterTab;
    groupId?: string;
    alerts?: NotificationAlert[];
  }
): FleetDevice[] {
  const query = (options.searchQuery || '').trim().toLowerCase();
  const filterTab = options.filterTab || 'all';
  const groupId = options.groupId || 'ALL';

  const activeAlertDeviceIds = new Set(
    (options.alerts || [])
      .filter((a) => !a.acknowledged && (a.severity === 'HIGH' || a.severity === 'CRITICAL'))
      .map((a) => a.deviceId)
  );

  return devices.filter((device) => {
    if (groupId !== 'ALL' && device.groupId !== groupId) return false;

    if (filterTab === 'online' && !device.online) return false;
    if (filterTab === 'offline' && device.online) return false;
    if (filterTab === 'low_battery' && device.battery > 20) return false;
    if (
      filterTab === 'alerts' &&
      device.unreadAlerts === 0 &&
      !activeAlertDeviceIds.has(device.id) &&
      device.insideSafeZone
    ) {
      return false;
    }

    if (query.length > 0) {
      const haystack = `${device.childName} ${device.phone} ${device.id} ${device.groupName} ${device.deviceModel}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

export function computeFleetSummary(devices: FleetDevice[], alerts: NotificationAlert[]) {
  let online = 0;
  let offline = 0;
  let lowBattery = 0;
  let outsideGeofence = 0;
  let lockedCount = 0;

  for (const d of devices) {
    if (d.online) online++;
    else offline++;
    if (d.battery <= 20) lowBattery++;
    if (!d.insideSafeZone) outsideGeofence++;
    if (d.screenLocked) lockedCount++;
  }

  const unacknowledgedAlerts = alerts.filter((a) => !a.acknowledged).length;
  const criticalAlerts = alerts.filter(
    (a) => !a.acknowledged && (a.severity === 'CRITICAL' || a.severity === 'HIGH')
  ).length;

  return {
    total: devices.length,
    online,
    offline,
    lowBattery,
    outsideGeofence,
    lockedCount,
    unacknowledgedAlerts,
    criticalAlerts,
  };
}

export function verifyChildAdminPin(inputPin: string, expectedPin = '2468'): boolean {
  const cleanInput = inputPin.trim();
  const cleanExpected = expectedPin.trim();
  return cleanInput.length >= 4 && cleanInput === cleanExpected;
}

export function formatGpsPrecisionStatus(accuracyMeters: number): {
  modeLabel: string;
  detail: string;
  tier: 'gnss' | 'fused' | 'coarse';
} {
  if (accuracyMeters <= 5) {
    return {
      modeLabel: `GNSS Exact Lock (±${accuracyMeters}m)`,
      detail: 'Dual-band L1+L5 GNSS + Fused Wi-Fi RTT lock',
      tier: 'gnss',
    };
  }
  if (accuracyMeters <= 15) {
    return {
      modeLabel: `High Accuracy (±${accuracyMeters}m)`,
      detail: 'GPS + Wi-Fi assisted fused positioning',
      tier: 'fused',
    };
  }
  return {
    modeLabel: `Indoor / Cell (±${accuracyMeters}m)`,
    detail: 'Waiting for clear-sky satellite lock',
    tier: 'coarse',
  };
}

export function filterContacts<
  T extends {
    name: string;
    phone: string;
    trustStatus: string;
    savedOnDevice?: boolean;
    category?: string;
  },
>(
  contacts: T[],
  options: { query?: string; filter?: 'all' | 'saved' | 'watch' | 'blocked' | 'unsaved' }
): T[] {
  const q = (options.query || '').trim().toLowerCase();
  const filter = options.filter || 'all';
  return contacts.filter((c) => {
    if (filter === 'saved' && c.savedOnDevice === false) return false;
    if (filter === 'unsaved' && c.savedOnDevice !== false) return false;
    if (filter === 'watch' && c.trustStatus !== 'watch') return false;
    if (filter === 'blocked' && c.trustStatus !== 'blocked') return false;
    if (q) {
      const hay = `${c.name} ${c.phone} ${c.category || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function filterCallLogs<
  T extends {
    phone: string;
    displayName: string;
    direction: string;
    isUnsaved: boolean;
    locationLabel?: string;
  },
>(
  logs: T[],
  options: { query?: string; direction?: 'ALL' | 'INCOMING' | 'OUTGOING' | 'MISSED' | 'UNSAVED' }
): T[] {
  const q = (options.query || '').trim().toLowerCase();
  const direction = options.direction || 'ALL';
  return logs.filter((log) => {
    if (direction === 'UNSAVED' && !log.isUnsaved) return false;
    if (
      (direction === 'INCOMING' || direction === 'OUTGOING' || direction === 'MISSED') &&
      log.direction !== direction
    ) {
      return false;
    }
    if (q) {
      const hay = `${log.displayName} ${log.phone} ${log.locationLabel || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function applyProtectionPreset(
  device: Pick<FleetDevice, 'apps' | 'screenLocked'>,
  preset: 'FREE_PLAY' | 'STUDY_MODE' | 'BEDTIME' | 'LOCKDOWN'
): {
  activePreset: 'FREE_PLAY' | 'STUDY_MODE' | 'BEDTIME' | 'LOCKDOWN';
  screenLocked: boolean;
  apps: FleetDevice['apps'];
} {
  const apps = device.apps.map((app) => {
    if (preset === 'STUDY_MODE') {
      return {
        ...app,
        blocked: app.category === 'Gaming' || app.category === 'Social' || app.category === 'Video',
      };
    }
    if (preset === 'BEDTIME') {
      return {
        ...app,
        blocked: app.category !== 'Messaging',
      };
    }
    if (preset === 'LOCKDOWN') {
      return { ...app, blocked: true };
    }
    return { ...app, blocked: false };
  });

  const screenLocked = preset === 'BEDTIME' || preset === 'LOCKDOWN';
  return { activePreset: preset, screenLocked, apps };
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => Number(n));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return ((h % 24) * 60 + (m % 60) + 1440) % 1440;
}

export function isScheduleActiveNow(
  schedule: { enabled: boolean; startTime: string; endTime: string } | undefined,
  currentMinutes: number
): boolean {
  if (!schedule || !schedule.enabled) return false;
  const start = parseMinutes(schedule.startTime);
  const end = parseMinutes(schedule.endTime);
  const nowMin = ((currentMinutes % 1440) + 1440) % 1440;
  if (start === end) return false;
  if (start < end) {
    return nowMin >= start && nowMin < end;
  }
  // Overnight window (e.g., 22:00 to 06:30)
  return nowMin >= start || nowMin < end;
}

export function computeCategoryBreakdown(
  device: Pick<FleetDevice, 'apps'>
): Array<{ category: string; minutes: number; percent: number; blockedCount: number }> {
  const map = new Map<string, { minutes: number; blockedCount: number }>();
  let total = 0;
  for (const app of device.apps) {
    const prev = map.get(app.category) || { minutes: 0, blockedCount: 0 };
    prev.minutes += app.minutesUsedToday;
    if (app.blocked) prev.blockedCount += 1;
    map.set(app.category, prev);
    total += app.minutesUsedToday;
  }
  const safeTotal = Math.max(1, total);
  return Array.from(map.entries())
    .map(([category, info]) => ({
      category,
      minutes: info.minutes,
      percent: Math.round((info.minutes / safeTotal) * 100),
      blockedCount: info.blockedCount,
    }))
    .sort((a, b) => b.minutes - a.minutes);
}

export function computeSafetyScore(
  device: Pick<
    FleetDevice,
    'insideSafeZone' | 'unreadAlerts' | 'webFilter' | 'battery' | 'screenTimeUsedMin' | 'dailyScreenTimeLimitMin'
  >
): number {
  let score = 100;
  if (!device.insideSafeZone) score -= 28;
  score -= Math.min(30, device.unreadAlerts * 12);
  if (!device.webFilter.safeSearchEnabled) score -= 12;
  if (device.battery <= 15) score -= 8;
  if (device.screenTimeUsedMin > device.dailyScreenTimeLimitMin) score -= 10;
  return Math.max(5, Math.min(100, Math.round(score)));
}

export function createDefaultSystemRestrictions() {
  return {
    uninstallBlocked: true,
    cameraDisabled: false,
    usbTransferDisabled: true,
    outgoingCallsDisabled: false,
    smsDisabled: false,
    factoryResetDisabled: true,
    safeBootDisabled: true,
    kioskNavButtonsDisabled: true,
    autoPauseMedia: true,
    localDnsVpnActive: true,
    dnsBlockedQueriesCount: 142,
  };
}

export function adjustScreenTimeCredits(currentMinutes: number, deltaMinutes: number): number {
  const safeCurrent = Number.isFinite(currentMinutes) ? currentMinutes : 0;
  const safeDelta = Number.isFinite(deltaMinutes) ? deltaMinutes : 0;
  return Math.max(0, Math.min(480, Math.round(safeCurrent + safeDelta)));
}



