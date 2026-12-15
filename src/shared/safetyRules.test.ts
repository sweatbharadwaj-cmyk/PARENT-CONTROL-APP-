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
    formatGpsPrecisionStatus,
    filterContacts,
    filterCallLogs,
  } = await import('./safetyRules.ts');

  assert.equal(verifyChildAdminPin('2468', '2468'), true);
  assert.equal(verifyChildAdminPin('0000', '2468'), false);
  assert.equal(verifyChildAdminPin('', '2468'), false);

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

