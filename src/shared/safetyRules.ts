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

export function isValidAdminPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test((pin || '').trim());
}

export function verifyChildAdminPin(inputPin: string, expectedPin = '2468'): boolean {
  const cleanInput = (inputPin || '').trim();
  const cleanExpected = (expectedPin || '2468').trim();
  return cleanInput.length >= 4 && cleanInput === cleanExpected;
}

export function canAuthorizeAppUninstall(
  restrictions: { uninstallBlocked?: boolean; stealthAccessCode?: string } | undefined,
  enteredPin: string
): { allowed: boolean; reason: string } {
  const expectedPin = (restrictions?.stealthAccessCode || '2468').trim() || '2468';
  const uninstallLocked = restrictions?.uninstallBlocked !== false;
  if (!verifyChildAdminPin(enteredPin, expectedPin)) {
    return {
      allowed: false,
      reason: uninstallLocked
        ? 'Uninstall blocked: Valid Admin PIN is required before Control+ can be deleted or unprotected.'
        : 'Enter valid 4–6 digit Admin PIN to authorize app removal.',
    };
  }
  return {
    allowed: true,
    reason: 'Admin PIN verified — uninstall authorized.',
  };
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
    dnsBlockedQueriesCount: 0,
    stealthAppHidden: false,
    stealthAccessCode: '2468',
  };
}

export function adjustScreenTimeCredits(currentMinutes: number, deltaMinutes: number): number {
  const safeCurrent = Number.isFinite(currentMinutes) ? currentMinutes : 0;
  const safeDelta = Number.isFinite(deltaMinutes) ? deltaMinutes : 0;
  return Math.max(0, Math.min(480, Math.round(safeCurrent + safeDelta)));
}

export interface CountryPhoneRule {
  iso: string;
  name: string;
  dialCode: string;
  minDigits: number;
  maxDigits: number;
  firstDigitRegex?: RegExp;
  hint: string;
}

export const COUNTRY_PHONE_RULES: CountryPhoneRule[] = [
  {
    iso: 'IN',
    name: 'India',
    dialCode: '+91',
    minDigits: 10,
    maxDigits: 10,
    firstDigitRegex: /^[6-9]/,
    hint: '10 digits starting with 6, 7, 8, or 9 (e.g. 9811022001)',
  },
  {
    iso: 'US',
    name: 'USA / Canada',
    dialCode: '+1',
    minDigits: 10,
    maxDigits: 10,
    firstDigitRegex: /^[2-9]/,
    hint: '10 digits starting with 2–9 (area code + number)',
  },
  {
    iso: 'GB',
    name: 'United Kingdom',
    dialCode: '+44',
    minDigits: 10,
    maxDigits: 10,
    firstDigitRegex: /^[1-9]/,
    hint: '10 digits without leading 0 (e.g. 7700900123)',
  },
  {
    iso: 'AE',
    name: 'UAE',
    dialCode: '+971',
    minDigits: 9,
    maxDigits: 9,
    firstDigitRegex: /^5/,
    hint: '9 digits starting with 5 (e.g. 501234567)',
  },
  {
    iso: 'SA',
    name: 'Saudi Arabia',
    dialCode: '+966',
    minDigits: 9,
    maxDigits: 9,
    firstDigitRegex: /^5/,
    hint: '9 digits starting with 5 (e.g. 501234567)',
  },
  {
    iso: 'AU',
    name: 'Australia',
    dialCode: '+61',
    minDigits: 9,
    maxDigits: 9,
    firstDigitRegex: /^4/,
    hint: '9 digits starting with 4 (e.g. 412345678)',
  },
  {
    iso: 'SG',
    name: 'Singapore',
    dialCode: '+65',
    minDigits: 8,
    maxDigits: 8,
    firstDigitRegex: /^[89]/,
    hint: '8 digits starting with 8 or 9',
  },
  {
    iso: 'DE',
    name: 'Germany',
    dialCode: '+49',
    minDigits: 10,
    maxDigits: 11,
    firstDigitRegex: /^1/,
    hint: '10–11 mobile digits starting with 1',
  },
  {
    iso: 'FR',
    name: 'France',
    dialCode: '+33',
    minDigits: 9,
    maxDigits: 9,
    firstDigitRegex: /^[67]/,
    hint: '9 digits starting with 6 or 7',
  },
  {
    iso: 'NP',
    name: 'Nepal',
    dialCode: '+977',
    minDigits: 10,
    maxDigits: 10,
    firstDigitRegex: /^9/,
    hint: '10 digits starting with 9',
  },
  {
    iso: 'BD',
    name: 'Bangladesh',
    dialCode: '+880',
    minDigits: 10,
    maxDigits: 10,
    firstDigitRegex: /^1/,
    hint: '10 digits starting with 1',
  },
  {
    iso: 'PK',
    name: 'Pakistan',
    dialCode: '+92',
    minDigits: 10,
    maxDigits: 10,
    firstDigitRegex: /^3/,
    hint: '10 digits starting with 3',
  },
  {
    iso: 'MY',
    name: 'Malaysia',
    dialCode: '+60',
    minDigits: 9,
    maxDigits: 10,
    firstDigitRegex: /^1/,
    hint: '9–10 digits starting with 1',
  },
  {
    iso: 'JP',
    name: 'Japan',
    dialCode: '+81',
    minDigits: 10,
    maxDigits: 10,
    firstDigitRegex: /^[789]/,
    hint: '10 mobile digits starting with 7, 8, or 9',
  },
  {
    iso: 'INTL',
    name: 'Other International',
    dialCode: '+',
    minDigits: 7,
    maxDigits: 15,
    hint: 'Full E.164 format with country code (7–15 digits)',
  },
];

const REPEATED_DIGITS_RE = /^(\d)\1{6,}$/;
const SEQUENTIAL_PATTERNS = new Set([
  '0123456789',
  '1234567890',
  '9876543210',
  '0987654321',
  '12345678',
  '123456789',
  '87654321',
  '987654321',
]);

export interface PhoneValidationResult {
  valid: boolean;
  e164: string;
  formatted: string;
  nationalDigits: string;
  dialCode: string;
  error?: string;
}

export function formatPhoneForDisplay(dialCode: string, nationalDigits: string): string {
  if (!nationalDigits) return dialCode;
  if (dialCode === '+91' && nationalDigits.length === 10) {
    return `${dialCode} ${nationalDigits.slice(0, 5)} ${nationalDigits.slice(5)}`;
  }
  if (dialCode === '+1' && nationalDigits.length === 10) {
    return `${dialCode} (${nationalDigits.slice(0, 3)}) ${nationalDigits.slice(3, 6)}-${nationalDigits.slice(6)}`;
  }
  if (dialCode === '+') {
    return `+${nationalDigits}`;
  }
  return `${dialCode} ${nationalDigits}`;
}

export function validateInternationalPhone(
  rawInput: string,
  countryIso = 'IN'
): PhoneValidationResult {
  const trimmed = (rawInput || '').trim();
  const rule =
    COUNTRY_PHONE_RULES.find((r) => r.iso === countryIso || r.dialCode === countryIso) ||
    COUNTRY_PHONE_RULES[0];

  if (!trimmed) {
    return {
      valid: false,
      e164: '',
      formatted: '',
      nationalDigits: '',
      dialCode: rule.dialCode,
      error: `Mobile number is required (${rule.name}: ${rule.hint}).`,
    };
  }

  // Reject any alphabetic characters (e.g. ABCD) or disallowed symbols like commas
  if (/[a-zA-Z]/.test(trimmed)) {
    return {
      valid: false,
      e164: '',
      formatted: '',
      nationalDigits: '',
      dialCode: rule.dialCode,
      error: 'Letters (A-Z) are not allowed in a mobile number.',
    };
  }

  if (/[^0-9+\s()-]/.test(trimmed)) {
    return {
      valid: false,
      e164: '',
      formatted: '',
      nationalDigits: '',
      dialCode: rule.dialCode,
      error: 'Only digits and standard phone formatting (+, -, spaces) are allowed.',
    };
  }

  // If input already includes '+', detect matching country code unless INTL is selected
  let activeRule = rule;
  let nationalDigits = trimmed.replace(/\D/g, '');

  if (trimmed.startsWith('+')) {
    const matchedByPrefix = [...COUNTRY_PHONE_RULES]
      .filter((r) => r.dialCode !== '+')
      .sort((a, b) => b.dialCode.length - a.dialCode.length)
      .find((r) => trimmed.replace(/[\s()-]/g, '').startsWith(r.dialCode));

    if (matchedByPrefix) {
      activeRule = matchedByPrefix;
      const dialDigits = matchedByPrefix.dialCode.slice(1);
      if (nationalDigits.startsWith(dialDigits)) {
        nationalDigits = nationalDigits.slice(dialDigits.length);
      }
    } else {
      activeRule = COUNTRY_PHONE_RULES[COUNTRY_PHONE_RULES.length - 1];
    }
  } else if (
    activeRule.dialCode !== '+' &&
    nationalDigits.startsWith(activeRule.dialCode.slice(1)) &&
    nationalDigits.length > activeRule.maxDigits
  ) {
    nationalDigits = nationalDigits.slice(activeRule.dialCode.slice(1).length);
  }

  // Strip a single trunk '0' if user pasted 09811022001 for non-INTL rules
  if (
    activeRule.dialCode !== '+' &&
    nationalDigits.startsWith('0') &&
    nationalDigits.length === activeRule.maxDigits + 1
  ) {
    nationalDigits = nationalDigits.slice(1);
  }

  if (nationalDigits.length < activeRule.minDigits || nationalDigits.length > activeRule.maxDigits) {
    const reqLen =
      activeRule.minDigits === activeRule.maxDigits
        ? `${activeRule.minDigits} digits`
        : `${activeRule.minDigits}–${activeRule.maxDigits} digits`;
    return {
      valid: false,
      e164: '',
      formatted: '',
      nationalDigits,
      dialCode: activeRule.dialCode,
      error: `${activeRule.name} (${activeRule.dialCode}) requires ${reqLen}. Got ${nationalDigits.length}.`,
    };
  }

  if (activeRule.firstDigitRegex && !activeRule.firstDigitRegex.test(nationalDigits)) {
    return {
      valid: false,
      e164: '',
      formatted: '',
      nationalDigits,
      dialCode: activeRule.dialCode,
      error: `Invalid ${activeRule.name} mobile prefix — ${activeRule.hint}.`,
    };
  }

  if (activeRule.dialCode === '+' && !/^[1-9]\d{6,14}$/.test(nationalDigits)) {
    return {
      valid: false,
      e164: '',
      formatted: '',
      nationalDigits,
      dialCode: activeRule.dialCode,
      error: 'International number must start with country code (1–9) and have 7–15 digits.',
    };
  }

  if (REPEATED_DIGITS_RE.test(nationalDigits) || SEQUENTIAL_PATTERNS.has(nationalDigits)) {
    return {
      valid: false,
      e164: '',
      formatted: '',
      nationalDigits,
      dialCode: activeRule.dialCode,
      error: 'Please enter a genuine mobile number (repeated or sequential test patterns are not allowed).',
    };
  }

  const e164 =
    activeRule.dialCode === '+' ? `+${nationalDigits}` : `${activeRule.dialCode}${nationalDigits}`;
  const formatted = formatPhoneForDisplay(activeRule.dialCode, nationalDigits);

  return {
    valid: true,
    e164,
    formatted,
    nationalDigits,
    dialCode: activeRule.dialCode,
  };
}

export function isValidInternationalPhone(rawPhone: string, countryIso = 'IN'): boolean {
  return validateInternationalPhone(rawPhone, countryIso).valid;
}

export function isValidDomainName(rawDomain: string): boolean {
  const clean = (rawDomain || '').trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
  return /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(clean);
}

export const DEFAULT_FAMILY_GROUPS = [
  {
    id: 'grp-family',
    name: 'Family Core',
    masterCode: 'GRP-FAM101',
    description: 'Primary family smartphones linked to your account',
  },
  {
    id: 'grp-school',
    name: 'School & Study',
    masterCode: 'GRP-SCH204',
    description: 'Study-hours protected student devices',
  },
];

export function createStarterApps(deviceId: string): FleetDevice['apps'] {
  return [
    {
      id: `${deviceId}-whatsapp`,
      packageName: 'com.whatsapp',
      appName: 'WhatsApp',
      category: 'Messaging',
      minutesUsedToday: 0,
      dailyLimitMinutes: 60,
      blocked: false,
      hidden: false,
      suspended: false,
    },
    {
      id: `${deviceId}-youtube`,
      packageName: 'com.google.android.youtube',
      appName: 'YouTube',
      category: 'Video',
      minutesUsedToday: 0,
      dailyLimitMinutes: 60,
      blocked: false,
      hidden: false,
      suspended: false,
    },
    {
      id: `${deviceId}-instagram`,
      packageName: 'com.instagram.android',
      appName: 'Instagram',
      category: 'Social',
      minutesUsedToday: 0,
      dailyLimitMinutes: 45,
      blocked: false,
      hidden: false,
      suspended: false,
    },
    {
      id: `${deviceId}-chrome`,
      packageName: 'com.android.chrome',
      appName: 'Chrome',
      category: 'Browser',
      minutesUsedToday: 0,
      dailyLimitMinutes: 90,
      blocked: false,
      hidden: false,
      suspended: false,
    },
    {
      id: `${deviceId}-snapchat`,
      packageName: 'com.snapchat.android',
      appName: 'Snapchat',
      category: 'Social',
      minutesUsedToday: 0,
      dailyLimitMinutes: 30,
      blocked: false,
      hidden: false,
      suspended: false,
    },
    {
      id: `${deviceId}-freefire`,
      packageName: 'com.dts.freefiremax',
      appName: 'Free Fire',
      category: 'Gaming',
      minutesUsedToday: 0,
      dailyLimitMinutes: 45,
      blocked: false,
      hidden: false,
      suspended: false,
    },
  ];
}

export function createEmptyFleetState() {
  return {
    groups: DEFAULT_FAMILY_GROUPS.map((g) => ({ ...g })),
    devices: [] as FleetDevice[],
    geofences: [] as GeofenceZone[],
    alerts: [] as NotificationAlert[],
    snapshots: [],
    quadSlots: [] as string[],
    customKeywords: [] as string[],
    serverTime: Date.now(),
  };
}

export function createCleanPairedDevice(params: {
  id: string;
  childName: string;
  phone: string;
  deviceModel: string;
  groupId: string;
  groupName: string;
  pairingCode: string;
}): FleetDevice {
  return {
    id: params.id,
    childName: params.childName,
    age: 13,
    phone: params.phone,
    deviceModel: params.deviceModel || 'Android Smartphone',
    groupId: params.groupId,
    groupName: params.groupName,
    avatarUrl: '/src/assets/images/avatar_child_profile_1797312684108.jpg',
    pairingCode: params.pairingCode,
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
    apps: createStarterApps(params.id),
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
}

export function normalizeCallDirection(rawDirection: unknown): 'INCOMING' | 'OUTGOING' | 'MISSED' {
  if (rawDirection === 'INCOMING') return 'INCOMING';
  if (rawDirection === 'MISSED') return 'MISSED';
  if (rawDirection === 'OUTGOING') return 'OUTGOING';
  const dirNum = Number(rawDirection);
  if (dirNum === 1) return 'INCOMING';
  if (dirNum === 3 || dirNum === 5 || dirNum === 6) return 'MISSED';
  return 'OUTGOING';
}

export interface SyncedAppUsageInput {
  packageName?: string;
  appName?: string;
  minutesUsed?: number;
}

export function ingestSyncedAppUsage(
  device: Pick<FleetDevice, 'id' | 'apps' | 'screenTimeUsedMin'>,
  rawEntries: SyncedAppUsageInput[]
): number {
  if (!Array.isArray(rawEntries) || rawEntries.length === 0) return 0;
  let totalMinutes = 0;
  let updatedCount = 0;
  for (const entry of rawEntries.slice(0, 30)) {
    const pkg = String(entry?.packageName || '').trim();
    const appName = String(entry?.appName || pkg).trim();
    const minutesUsed = Math.max(0, Math.min(1440, Math.round(Number(entry?.minutesUsed || 0))));
    if (!pkg) continue;
    totalMinutes += minutesUsed;
    updatedCount += 1;
    const existingApp = device.apps.find((a) => a.packageName === pkg);
    if (existingApp) {
      existingApp.minutesUsedToday = minutesUsed;
      if (appName && !existingApp.appName) existingApp.appName = appName;
    } else if (device.apps.length < 30) {
      const lowerPkg = pkg.toLowerCase();
      const category: 'Browser' | 'Gaming' | 'Messaging' | 'Social' | 'Video' =
        lowerPkg.includes('whatsapp') || lowerPkg.includes('telegram') || lowerPkg.includes('messaging')
          ? 'Messaging'
          : lowerPkg.includes('youtube') || lowerPkg.includes('video') || lowerPkg.includes('netflix')
            ? 'Video'
            : lowerPkg.includes('game') || lowerPkg.includes('freefire') || lowerPkg.includes('pubg') || lowerPkg.includes('roblox')
              ? 'Gaming'
              : lowerPkg.includes('chrome') || lowerPkg.includes('browser')
                ? 'Browser'
                : 'Social';
      device.apps.push({
        id: `${device.id}-${pkg.replace(/[^a-zA-Z0-9]+/g, '-')}`,
        packageName: pkg,
        appName,
        category,
        minutesUsedToday: minutesUsed,
        dailyLimitMinutes: 60,
        blocked: false,
        hidden: false,
        suspended: false,
      });
    }
  }
  if (totalMinutes > 0) {
    device.screenTimeUsedMin = Math.min(1440, totalMinutes);
  }
  return updatedCount;
}






