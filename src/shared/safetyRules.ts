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
  text: string
): { flagged: boolean; matchedKeywords: string[]; severity: AlertSeverity } {
  const lower = text.toLowerCase();
  const matchedKeywords = HIGH_RISK_KEYWORDS.filter((kw) => lower.includes(kw));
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

