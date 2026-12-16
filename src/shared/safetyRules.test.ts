import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFleetSummary,
  evaluateGeofenceStatus,
  filterFleetDevices,
  haversineDistanceMeters,
  isValidIndividualOtp,
  isValidMasterGroupCode,
  scanMessageForRisk,
} from './safetyRules.ts';
import type { FleetDevice, GeofenceZone, NotificationAlert } from './types.ts';

const sampleZones: GeofenceZone[] = [
  {
    id: 'zone-school',
    name: 'Delhi Public School Campus',
    lat: 28.6139,
    lng: 77.209,
    radiusMeters: 400,
    type: 'SAFE',
    groupId: 'grp-1',
    active: true,
  },
  {
    id: 'zone-restricted',
    name: 'Old Yard Loading Alley',
    lat: 28.622,
    lng: 77.218,
    radiusMeters: 250,
    type: 'RESTRICTED',
    groupId: 'ALL',
    active: true,
  },
];

test('haversineDistanceMeters accurately measures nearby and distant coordinates', () => {
  const zero = haversineDistanceMeters(28.6139, 77.209, 28.6139, 77.209);
  assert.equal(zero, 0);
  const cross = haversineDistanceMeters(28.6139, 77.209, 28.622, 77.218);
  assert.ok(cross > 1000 && cross < 1500, `Expected ~1250m, got ${cross}`);
});

test('evaluateGeofenceStatus detects safe zone inside and restricted zone breach', () => {
  const safeRes = evaluateGeofenceStatus(28.614, 77.2091, 'grp-1', sampleZones);
  assert.equal(safeRes.insideSafeZone, true);
  assert.equal(safeRes.breachedRestrictedZones.length, 0);

  const breachRes = evaluateGeofenceStatus(28.622, 77.218, 'grp-1', sampleZones);
  assert.equal(breachRes.insideSafeZone, false);
  assert.equal(breachRes.breachedRestrictedZones.length, 1);
  assert.equal(breachRes.breachedRestrictedZones[0].id, 'zone-restricted');
});

test('scanMessageForRisk catches high-risk smuggling/stash terms and ignores harmless messages', () => {
  const clean = scanMessageForRisk('Hey, see you in math class after lunch!');
  assert.equal(clean.flagged, false);

  const risky = scanMessageForRisk('Meet at the drop point with the package, cash only');
  assert.equal(risky.flagged, true);
  assert.equal(risky.severity, 'CRITICAL');
  assert.ok(risky.matchedKeywords.includes('drop point'));
  assert.ok(risky.matchedKeywords.includes('package'));
});

test('pairing code validators verify 6-digit OTP and GRP-XXXXXX master codes', () => {
  assert.equal(isValidIndividualOtp('482910'), true);
  assert.equal(isValidIndividualOtp('48291'), false);
  assert.equal(isValidMasterGroupCode('GRP-94A2K1'), true);
  assert.equal(isValidMasterGroupCode('INVALID'), false);
});

test('filterFleetDevices and computeFleetSummary handle search, low battery, and alerts cleanly', () => {
  const baseDevice: FleetDevice = {
    id: 'DEV-001',
    childName: 'Aarav Sharma',
    age: 14,
    phone: '+91 98110 22001',
    deviceModel: 'Pixel 8a',
    groupId: 'grp-1',
    groupName: 'Family Core',
    avatarUrl: '/src/assets/images/avatar_child_profile_1797312684108.jpg',
    pairingCode: '482910',
    paired: true,
    online: true,
    battery: 15,
    charging: false,
    networkType: '5G',
    lastSeenAt: Date.now(),
    lat: 28.6139,
    lng: 77.209,
    accuracy: 8,
    locationLabel: 'School Campus',
    insideSafeZone: true,
    routeHistory: [],
    activeApp: 'WhatsApp',
    screenLocked: false,
    alarmRinging: false,
    castActive: false,
    dailyScreenTimeLimitMin: 180,
    screenTimeUsedMin: 95,
    apps: [],
    contacts: [],
    callLogs: [],
    webFilter: { safeSearchEnabled: true, blockedDomains: [] },
    riskScore: 78,
    unreadAlerts: 2,
  };

  const secondDevice: FleetDevice = {
    ...baseDevice,
    id: 'DEV-002',
    childName: 'Rohan Verma',
    phone: '+91 98110 22002',
    online: false,
    battery: 84,
    unreadAlerts: 0,
    riskScore: 10,
  };

  const alerts: NotificationAlert[] = [
    {
      id: 'alt-1',
      deviceId: 'DEV-001',
      childName: 'Aarav Sharma',
      groupName: 'Family Core',
      type: 'KEYWORD_ALERT',
      severity: 'CRITICAL',
      appName: 'WhatsApp',
      sender: 'Unknown',
      snippet: 'drop point ready',
      matchedKeywords: ['drop point'],
      timestamp: Date.now(),
      acknowledged: false,
    },
  ];

  assert.equal(filterFleetDevices([baseDevice, secondDevice], { filterTab: 'low_battery' }).length, 1);
  assert.equal(filterFleetDevices([baseDevice, secondDevice], { filterTab: 'offline' }).length, 1);
  assert.equal(filterFleetDevices([baseDevice, secondDevice], { searchQuery: 'DEV-002' }).length, 1);
  assert.equal(filterFleetDevices([baseDevice, secondDevice], { filterTab: 'alerts', alerts }).length, 1);

  const summary = computeFleetSummary([baseDevice, secondDevice], alerts);
  assert.equal(summary.total, 2);
  assert.equal(summary.online, 1);
  assert.equal(summary.offline, 1);
  assert.equal(summary.lowBattery, 1);
  assert.equal(summary.criticalAlerts, 1);
});

test('verifyChildAdminPin, formatGpsPrecisionStatus, filterContacts, and filterCallLogs behave deterministically', async () => {
  const {
    verifyChildAdminPin,
    isValidAdminPinFormat,
    canAuthorizeAppUninstall,
    formatGpsPrecisionStatus,
    filterContacts,
    filterCallLogs,
  } = await import('./safetyRules.ts');

  assert.equal(verifyChildAdminPin('2468', '2468'), true);
  assert.equal(verifyChildAdminPin('0000', '2468'), false);
  assert.equal(verifyChildAdminPin('', '2468'), false);

  assert.equal(isValidAdminPinFormat('2468'), true);
  assert.equal(isValidAdminPinFormat('908712'), true);
  assert.equal(isValidAdminPinFormat('123'), false);
  assert.equal(isValidAdminPinFormat('abcd'), false);

  // Strict Anti-Uninstall Lock: impossible to uninstall without valid Admin PIN
  assert.equal(canAuthorizeAppUninstall({ uninstallBlocked: true, stealthAccessCode: '2468' }, '').allowed, false);
  assert.equal(canAuthorizeAppUninstall({ uninstallBlocked: true, stealthAccessCode: '2468' }, '9999').allowed, false);
  assert.equal(canAuthorizeAppUninstall({ uninstallBlocked: false, stealthAccessCode: '5678' }, '2468').allowed, false);
  assert.equal(canAuthorizeAppUninstall({ uninstallBlocked: true, stealthAccessCode: '5678' }, '5678').allowed, true);
  assert.equal(canAuthorizeAppUninstall(undefined, '2468').allowed, true);

  assert.equal(formatGpsPrecisionStatus(2).tier, 'gnss');
  assert.equal(formatGpsPrecisionStatus(9).tier, 'fused');
  assert.equal(formatGpsPrecisionStatus(32).tier, 'coarse');

  const sampleContacts = [
    { name: 'Mom', phone: '+91 98100 11001', trustStatus: 'trusted', savedOnDevice: true, category: 'Family' },
    { name: 'Unknown Alley', phone: '+91 97111 22009', trustStatus: 'watch', savedOnDevice: false, category: 'Unknown' },
    { name: 'Blocked Peer', phone: '+91 93555 88990', trustStatus: 'blocked', savedOnDevice: false, category: 'Blocked' },
  ];
  assert.equal(filterContacts(sampleContacts, { filter: 'saved' }).length, 1);
  assert.equal(filterContacts(sampleContacts, { filter: 'unsaved' }).length, 2);
  assert.equal(filterContacts(sampleContacts, { query: '97111' }).length, 1);

  const sampleCalls = [
    { displayName: 'Mom', phone: '+91 98100 11001', direction: 'INCOMING', isUnsaved: false, locationLabel: 'Home' },
    { displayName: 'Unsaved #2', phone: '+91 97111 22009', direction: 'OUTGOING', isUnsaved: true, locationLabel: 'School Gate' },
  ];
  assert.equal(filterCallLogs(sampleCalls, { direction: 'UNSAVED' }).length, 1);
  assert.equal(filterCallLogs(sampleCalls, { query: 'School Gate' }).length, 1);
});

test('custom keywords, applyProtectionPreset, isScheduleActiveNow, and analytics helpers work accurately', async () => {
  const {
    applyProtectionPreset,
    computeCategoryBreakdown,
    computeSafetyScore,
    isScheduleActiveNow,
    scanMessageForRisk,
  } = await import('./safetyRules.ts');

  const customHit = scanMessageForRisk('Please share your secret otp now', ['secret otp']);
  assert.equal(customHit.flagged, true);
  assert.ok(customHit.matchedKeywords.includes('secret otp'));

  const apps: FleetDevice['apps'] = [
    { id: '1', packageName: 'com.snapchat.android', appName: 'Snapchat', category: 'Social', minutesUsedToday: 40, dailyLimitMinutes: 60, blocked: false },
    { id: '2', packageName: 'com.dts.freefireth', appName: 'Free Fire', category: 'Gaming', minutesUsedToday: 30, dailyLimitMinutes: 45, blocked: false },
    { id: '3', packageName: 'com.whatsapp', appName: 'WhatsApp', category: 'Messaging', minutesUsedToday: 20, dailyLimitMinutes: 90, blocked: false },
  ];

  const study = applyProtectionPreset({ apps, screenLocked: true }, 'STUDY_MODE');
  assert.equal(study.screenLocked, false);
  assert.equal(study.apps.find((a) => a.appName === 'Free Fire')?.blocked, true);
  assert.equal(study.apps.find((a) => a.appName === 'Snapchat')?.blocked, true);
  assert.equal(study.apps.find((a) => a.appName === 'WhatsApp')?.blocked, false);

  const bedtime = applyProtectionPreset({ apps, screenLocked: false }, 'BEDTIME');
  assert.equal(bedtime.screenLocked, true);
  assert.equal(bedtime.apps.find((a) => a.appName === 'WhatsApp')?.blocked, false);

  const lockdown = applyProtectionPreset({ apps, screenLocked: false }, 'LOCKDOWN');
  assert.equal(lockdown.screenLocked, true);
  assert.equal(lockdown.apps.every((a) => a.blocked), true);

  // Daytime window 08:00 - 14:30
  assert.equal(isScheduleActiveNow({ enabled: true, startTime: '08:00', endTime: '14:30' }, 10 * 60), true);
  assert.equal(isScheduleActiveNow({ enabled: true, startTime: '08:00', endTime: '14:30' }, 16 * 60), false);
  // Overnight window 22:00 - 06:30
  assert.equal(isScheduleActiveNow({ enabled: true, startTime: '22:00', endTime: '06:30' }, 23 * 60 + 30), true);
  assert.equal(isScheduleActiveNow({ enabled: true, startTime: '22:00', endTime: '06:30' }, 5 * 60), true);
  assert.equal(isScheduleActiveNow({ enabled: true, startTime: '22:00', endTime: '06:30' }, 12 * 60), false);
  assert.equal(isScheduleActiveNow({ enabled: false, startTime: '22:00', endTime: '06:30' }, 23 * 60), false);

  const breakdown = computeCategoryBreakdown({ apps });
  assert.equal(breakdown[0].category, 'Social');
  assert.equal(breakdown[0].minutes, 40);

  const score = computeSafetyScore({
    insideSafeZone: true,
    unreadAlerts: 0,
    webFilter: { safeSearchEnabled: true, blockedDomains: [] },
    battery: 80,
    screenTimeUsedMin: 60,
    dailyScreenTimeLimitMin: 180,
  });
  assert.equal(score, 100);

  const riskyScore = computeSafetyScore({
    insideSafeZone: false,
    unreadAlerts: 2,
    webFilter: { safeSearchEnabled: false, blockedDomains: [] },
    battery: 10,
    screenTimeUsedMin: 200,
    dailyScreenTimeLimitMin: 180,
  });
  assert.equal(riskyScore, 18);
});

test('createDefaultSystemRestrictions and adjustScreenTimeCredits enforce OwnDroid/Acutis/CST invariants', async () => {
  const { createDefaultSystemRestrictions, adjustScreenTimeCredits } = await import('./safetyRules.ts');

  const defaults = createDefaultSystemRestrictions();
  assert.equal(defaults.uninstallBlocked, true);
  assert.equal(defaults.localDnsVpnActive, true);
  assert.equal(defaults.kioskNavButtonsDisabled, true);
  assert.equal(defaults.autoPauseMedia, true);
  assert.equal(defaults.cameraDisabled, false);
  assert.equal(defaults.factoryResetDisabled, true);
  assert.equal(defaults.dnsBlockedQueriesCount, 0);
  assert.equal(defaults.stealthAppHidden, false);
  assert.equal(defaults.stealthAccessCode, '2468');

  assert.equal(adjustScreenTimeCredits(90, 15), 105);
  assert.equal(adjustScreenTimeCredits(90, -30), 60);
  assert.equal(adjustScreenTimeCredits(10, -45), 0);
  assert.equal(adjustScreenTimeCredits(470, 60), 480);
});

test('validateInternationalPhone enforces real country codes and rejects garbage inputs like 1,2,3,4,5 or ABCD', async () => {
  const { validateInternationalPhone, isValidDomainName } = await import('./safetyRules.ts');

  // Reject garbage, letters, short numbers, repeated/sequential fake numbers
  assert.equal(validateInternationalPhone('', 'IN').valid, false);
  assert.equal(validateInternationalPhone('ABCD', 'IN').valid, false);
  assert.equal(validateInternationalPhone('1, 2, 3, 4, 5', 'IN').valid, false);
  assert.equal(validateInternationalPhone('12345', 'IN').valid, false);
  assert.equal(validateInternationalPhone('5811022001', 'IN').valid, false); // India must start 6-9
  assert.equal(validateInternationalPhone('9999999999', 'IN').valid, false); // repeated digits
  assert.equal(validateInternationalPhone('9876543210', 'IN').valid, false); // sequential test pattern

  // Accept real Indian mobile numbers with or without +91
  const validIn = validateInternationalPhone('9811022001', 'IN');
  assert.equal(validIn.valid, true);
  assert.equal(validIn.e164, '+919811022001');
  assert.equal(validIn.formatted, '+91 98110 22001');

  const validInWithCode = validateInternationalPhone('+91 98711 45210', 'IN');
  assert.equal(validInWithCode.valid, true);
  assert.equal(validInWithCode.e164, '+919871145210');

  // Accept US, UK, UAE international numbers
  assert.equal(validateInternationalPhone('4155552671', 'US').valid, true);
  assert.equal(validateInternationalPhone('+44 7700900123', 'GB').valid, true);
  assert.equal(validateInternationalPhone('501234567', 'AE').valid, true);
  assert.equal(validateInternationalPhone('123', 'US').valid, false);

  // Domain validator
  assert.equal(isValidDomainName('betting-site.com'), true);
  assert.equal(isValidDomainName('https://anon-chat.io/room'), true);
  assert.equal(isValidDomainName('abcd'), false);
  assert.equal(isValidDomainName('12345'), false);
});

test('normalizeCallDirection and ingestSyncedAppUsage handle native Android telemetry payloads', async () => {
  const { normalizeCallDirection, ingestSyncedAppUsage, createCleanPairedDevice } = await import('./safetyRules.ts');

  assert.equal(normalizeCallDirection(1), 'INCOMING');
  assert.equal(normalizeCallDirection(2), 'OUTGOING');
  assert.equal(normalizeCallDirection(3), 'MISSED');
  assert.equal(normalizeCallDirection(5), 'MISSED'); // Android REJECTED_TYPE
  assert.equal(normalizeCallDirection(6), 'MISSED'); // Android BLOCKED_TYPE
  assert.equal(normalizeCallDirection('MISSED'), 'MISSED');

  const device = createCleanPairedDevice({
    id: 'DEV-777',
    childName: 'Diya',
    phone: '+919811022001',
    deviceModel: 'Pixel 8',
    groupId: 'grp-family',
    groupName: 'Family Core',
    pairingCode: '123456',
  });

  const updated = ingestSyncedAppUsage(device, [
    { packageName: 'com.whatsapp', appName: 'WhatsApp', minutesUsed: 42 },
    { packageName: 'com.roblox.client', appName: 'Roblox', minutesUsed: 25 },
  ]);

  assert.equal(updated, 2);
  assert.equal(device.screenTimeUsedMin, 67);
  assert.equal(device.apps.find((a) => a.packageName === 'com.whatsapp')?.minutesUsedToday, 42);
  const roblox = device.apps.find((a) => a.packageName === 'com.roblox.client');
  assert.ok(roblox);
  assert.equal(roblox.category, 'Gaming');
  assert.equal(roblox.minutesUsedToday, 25);
});





