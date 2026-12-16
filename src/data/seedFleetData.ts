import type {
  AppRule,
  CallLogRecord,
  ChildGroup,
  ContactRecord,
  FleetDevice,
  FleetStatePayload,
  GeofenceZone,
  LocationPoint,
  NetworkType,
  NotificationAlert,
  SmsLogRecord,
} from '../shared/types.ts';
import { createDefaultSystemRestrictions } from '../shared/safetyRules.ts';

const CHILD_AVATAR_URL = '/src/assets/images/avatar_child_profile_1797312684108.jpg';

const FIRST_NAMES = [
  'Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Sai', 'Reyansh', 'Ayaan', 'Krishna', 'Ishaan',
  'Ananya', 'Diya', 'Saanvi', 'Aadhya', 'Pari', 'Myra', 'Kavya', 'Riya', 'Aarohi', 'Meera',
  'Rohan', 'Kabir', 'Karan', 'Nikhil', 'Siddharth', 'Tanvi', 'Neha', 'Pooja', 'Shruti', 'Dev',
];

const LAST_NAMES = [
  'Sharma', 'Verma', 'Patel', 'Gupta', 'Mehta', 'Singh', 'Nair', 'Kulkarni', 'Joshi', 'Malhotra',
  'Kapoor', 'Rao', 'Bansal', 'Chauhan', 'Agarwal', 'Iyer', 'Desai', 'Yadav', 'Tiwari', 'Saxena',
];

const DEVICE_MODELS = [
  'Pixel 8a', 'Galaxy A55 5G', 'OnePlus Nord CE 4', 'Redmi Note 13 Pro', 'Moto G84 5G', 'Nothing Phone 2a',
];

const ACTIVE_APPS = [
  'WhatsApp', 'Instagram', 'Snapchat', 'YouTube', 'Telegram', 'Chrome', 'Free Fire', 'Google Classroom',
];

export const DEFAULT_GROUPS: ChildGroup[] = [
  {
    id: 'grp-family',
    name: 'Family Core',
    masterCode: 'GRP-FAM101',
    description: 'Primary household children & daily school route monitoring',
  },
  {
    id: 'grp-bus-alpha',
    name: 'School Bus Alpha',
    masterCode: 'GRP-BUS204',
    description: 'Morning & afternoon transit fleet with school campus perimeter',
  },
  {
    id: 'grp-grade9',
    name: 'Grade 9 Section B',
    masterCode: 'GRP-GRD902',
    description: 'High-priority peer circle watch & social alert rules',
  },
  {
    id: 'grp-sports',
    name: 'After-School Sports',
    masterCode: 'GRP-SPT308',
    description: 'Stadium & coaching center geofence safety cluster',
  },
];

export const DEFAULT_GEOFENCES: GeofenceZone[] = [
  {
    id: 'zone-dps-campus',
    name: 'Central Public School Campus',
    lat: 28.6139,
    lng: 77.209,
    radiusMeters: 950,
    type: 'SAFE',
    groupId: 'ALL',
    active: true,
  },
  {
    id: 'zone-home-sector',
    name: 'Vasant Kunj Home Zone',
    lat: 28.5402,
    lng: 77.1558,
    radiusMeters: 1100,
    type: 'SAFE',
    groupId: 'ALL',
    active: true,
  },
  {
    id: 'zone-sports-academy',
    name: 'Nehru Sports Coaching Hub',
    lat: 28.5826,
    lng: 77.2344,
    radiusMeters: 850,
    type: 'SAFE',
    groupId: 'ALL',
    active: true,
  },
  {
    id: 'zone-restricted-yard',
    name: 'Old Freight Yard (Restricted)',
    lat: 28.6365,
    lng: 77.2412,
    radiusMeters: 520,
    type: 'RESTRICTED',
    groupId: 'ALL',
    active: true,
  },
];

function buildAppRules(seedIndex: number, isHighRisk: boolean): AppRule[] {
  return [
    {
      id: `app-snap-${seedIndex}`,
      packageName: 'com.snapchat.android',
      appName: 'Snapchat',
      category: 'Social',
      minutesUsedToday: isHighRisk ? 94 : 18 + (seedIndex % 42),
      dailyLimitMinutes: 45,
      blocked: isHighRisk && seedIndex % 2 === 1,
    },
    {
      id: `app-wa-${seedIndex}`,
      packageName: 'com.whatsapp',
      appName: 'WhatsApp',
      category: 'Messaging',
      minutesUsedToday: 24 + (seedIndex % 55),
      dailyLimitMinutes: 90,
      blocked: false,
    },
    {
      id: `app-ig-${seedIndex}`,
      packageName: 'com.instagram.android',
      appName: 'Instagram',
      category: 'Social',
      minutesUsedToday: isHighRisk ? 78 : 14 + (seedIndex % 38),
      dailyLimitMinutes: 60,
      blocked: seedIndex % 7 === 0,
    },
    {
      id: `app-tg-${seedIndex}`,
      packageName: 'org.telegram.messenger',
      appName: 'Telegram',
      category: 'Messaging',
      minutesUsedToday: isHighRisk ? 52 : 6 + (seedIndex % 25),
      dailyLimitMinutes: 30,
      blocked: seedIndex % 5 === 0,
    },
    {
      id: `app-yt-${seedIndex}`,
      packageName: 'com.google.android.youtube',
      appName: 'YouTube',
      category: 'Video',
      minutesUsedToday: 31 + (seedIndex % 64),
      dailyLimitMinutes: 120,
      blocked: false,
    },
    {
      id: `app-ff-${seedIndex}`,
      packageName: 'com.dts.freefireth',
      appName: 'Free Fire',
      category: 'Gaming',
      minutesUsedToday: 12 + (seedIndex % 48),
      dailyLimitMinutes: 45,
      blocked: seedIndex % 3 === 0,
    },
  ];
}

function buildContacts(seedIndex: number, isHighRisk: boolean, now: number): ContactRecord[] {
  const peerNames = [
    'Classmate Kabir', 'Classmate Rohan', 'Tuition Sir (Math)', 'School Bus Driver Raju',
    'Sister Ananya', 'Grandma (Nani)', 'Cricket Coach Vikram', 'Neighbour Aunty',
    'Lab Partner Siddharth', 'Study Group Neha', 'Classmate Arjun', 'Science Teacher Verma',
    'Van Helper Suresh', 'Coaching Friend Aman', 'Football Captain Dev', 'Library Desk',
  ];

  const base: ContactRecord[] = [
    {
      id: `cnt-mom-${seedIndex}`,
      name: 'Mom (Primary Guardian)',
      phone: '+91 98100 11001',
      trustStatus: 'trusted',
      category: 'Family',
      savedOnDevice: true,
      callCount: 14,
      lastContactedAt: now - 12 * 60_000,
    },
    {
      id: `cnt-dad-${seedIndex}`,
      name: 'Dad (Guardian)',
      phone: '+91 98100 11002',
      trustStatus: 'trusted',
      category: 'Family',
      savedOnDevice: true,
      callCount: 9,
      lastContactedAt: now - 34 * 60_000,
    },
    {
      id: `cnt-coord-${seedIndex}`,
      name: 'School Transport Desk',
      phone: '+91 11 2689 4400',
      trustStatus: 'trusted',
      category: 'School',
      savedOnDevice: true,
      callCount: 4,
      lastContactedAt: now - 3 * 3600_000,
    },
  ];

  peerNames.forEach((pName, idx) => {
    const numSuffix = String(100000 + (seedIndex * 37 + idx * 913) % 899999).padStart(6, '0');
    base.push({
      id: `cnt-peer-${seedIndex}-${idx}`,
      name: pName,
      phone: `+91 98${String((10 + idx) % 89)}${numSuffix}`,
      trustStatus: idx === 13 && isHighRisk ? 'watch' : 'trusted',
      category: idx < 4 ? 'School' : idx < 8 ? 'Family' : 'Friend',
      savedOnDevice: true,
      callCount: 1 + ((seedIndex + idx) % 7),
      lastContactedAt: now - (idx + 1) * 45 * 60_000,
      riskNote:
        idx === 13 && isHighRisk
          ? 'Frequent evening calls outside school hours'
          : undefined,
    });
  });

  base.push({
    id: `cnt-unk-${seedIndex}`,
    name: isHighRisk ? 'Unknown Burner Contact' : `Unsaved Number #${(seedIndex % 19) + 1}`,
    phone: `+91 97${String(100000 + seedIndex * 317).slice(0, 8)}`,
    trustStatus: isHighRisk ? 'watch' : seedIndex % 3 === 0 ? 'watch' : 'trusted',
    category: 'Unknown',
    savedOnDevice: false,
    callCount: isHighRisk ? 6 : 2,
    lastContactedAt: now - (isHighRisk ? 7 : 95) * 60_000,
    riskNote: isHighRisk ? 'Repeated late-evening Telegram & call activity' : 'Unsaved incoming caller',
  });

  if (isHighRisk || seedIndex % 2 === 0) {
    base.push({
      id: `cnt-blk-${seedIndex}`,
      name: 'Unsaved Alley Pickup #2',
      phone: `+91 93${String(540000 + seedIndex * 193).slice(0, 8)}`,
      trustStatus: 'blocked',
      category: 'Blocked',
      savedOnDevice: false,
      callCount: 3,
      lastContactedAt: now - 18 * 60_000,
      riskNote: 'Matched high-risk parcel / meetup alert',
    });
  }
  return base;
}

function buildCallLogs(seedIndex: number, isHighRisk: boolean, now: number): CallLogRecord[] {
  const locations = [
    'Central Public School Gate 2',
    'Vasant Kunj Sector C Home',
    'Metro Station Exit 3',
    'Nehru Sports Ground',
    'Tuition Center Lane',
    'Old Freight Yard Corner',
  ];
  const logs: CallLogRecord[] = [
    {
      id: `call-1-${seedIndex}`,
      phone: '+91 98100 11001',
      displayName: 'Mom (Primary Guardian)',
      direction: 'INCOMING',
      durationSec: 184,
      timestamp: now - 25 * 60_000,
      isUnsaved: false,
      locationLabel: 'Central Public School Gate 2',
      towerOrWifi: '5G · GNSS ±2m',
    },
    {
      id: `call-2-${seedIndex}`,
      phone: `+91 97${String(100000 + seedIndex * 317).slice(0, 8)}`,
      displayName: isHighRisk ? 'Unsaved Burner #1' : 'Classmate Rohan',
      direction: isHighRisk ? 'OUTGOING' : 'INCOMING',
      durationSec: isHighRisk ? 412 : 76,
      timestamp: now - 48 * 60_000,
      isUnsaved: isHighRisk,
      locationLabel: isHighRisk ? 'Old Freight Yard Corner' : 'Tuition Center Lane',
      towerOrWifi: '4G · GNSS ±3m',
    },
    {
      id: `call-3-${seedIndex}`,
      phone: '+91 98100 11002',
      displayName: 'Dad (Guardian)',
      direction: 'MISSED',
      durationSec: 0,
      timestamp: now - 135 * 60_000,
      isUnsaved: false,
      locationLabel: 'Nehru Sports Ground',
      towerOrWifi: '5G · GNSS ±2m',
    },
  ];

  const peers = [
    { name: 'Tuition Sir (Math)', phone: '+91 98114 22109', unsaved: false },
    { name: 'School Bus Driver Raju', phone: '+91 98119 45012', unsaved: false },
    { name: 'Classmate Kabir', phone: '+91 98221 77410', unsaved: false },
    { name: 'Sister Ananya', phone: '+91 98100 11005', unsaved: false },
    { name: 'Unsaved Number (+91 9354...)', phone: `+91 93${String(540000 + seedIndex * 193).slice(0, 8)}`, unsaved: true },
    { name: 'Cricket Coach Vikram', phone: '+91 98711 66021', unsaved: false },
    { name: 'Lab Partner Siddharth', phone: '+91 98991 33408', unsaved: false },
    { name: 'Grandma (Nani)', phone: '+91 98102 88910', unsaved: false },
  ];

  const directions: Array<'INCOMING' | 'OUTGOING' | 'MISSED'> = ['OUTGOING', 'INCOMING', 'MISSED', 'OUTGOING'];
  for (let i = 0; i < 15; i++) {
    const peer = peers[i % peers.length];
    const dir = directions[(seedIndex + i) % directions.length];
    logs.push({
      id: `call-hist-${seedIndex}-${i}`,
      phone: peer.phone,
      displayName: peer.name,
      direction: dir,
      durationSec: dir === 'MISSED' ? 0 : 38 + ((seedIndex * 19 + i * 47) % 340),
      timestamp: now - (i + 4) * 52 * 60_000,
      isUnsaved: peer.unsaved,
      locationLabel: locations[(seedIndex + i) % locations.length],
      towerOrWifi: i % 3 === 0 ? 'Wi-Fi · ±4m' : '5G · GNSS ±2m',
    });
  }

  return logs;
}

function buildSmsLogs(seedIndex: number, isHighRisk: boolean, now: number): SmsLogRecord[] {
  const unknownNum = `+91 97${String(100000 + seedIndex * 317).slice(0, 8)}`;
  return [
    {
      id: `sms-1-${seedIndex}`,
      sender: 'Mom (Primary Guardian)',
      phone: '+91 98100 11001',
      direction: 'INCOMING',
      body: 'Beta, reach home directly after school bus drop. Call me once at gate.',
      timestamp: now - 18 * 60_000,
      flagged: false,
      isUnsaved: false,
    },
    {
      id: `sms-2-${seedIndex}`,
      sender: isHighRisk ? 'Unsaved Burner #1' : 'Tuition Sir (Math)',
      phone: isHighRisk ? unknownNum : '+91 98114 22109',
      direction: 'INCOMING',
      body: isHighRisk
        ? 'Meet near the drop point after 4pm with the package — cash only, do not tell parents.'
        : 'Tomorrow algebra test moved to 5:00 PM. Bring graph notebook.',
      timestamp: now - 42 * 60_000,
      flagged: isHighRisk,
      isUnsaved: isHighRisk,
    },
    {
      id: `sms-3-${seedIndex}`,
      sender: 'Dad (Guardian)',
      phone: '+91 98100 11002',
      direction: 'OUTGOING',
      body: 'Okay Dad, finished science lab. Leaving campus in 10 mins.',
      timestamp: now - 95 * 60_000,
      flagged: false,
      isUnsaved: false,
    },
    {
      id: `sms-4-${seedIndex}`,
      sender: 'VM-DELSCH',
      phone: 'VM-DELSCH',
      direction: 'INCOMING',
      body: 'School attendance update: Student checked in at 08:04 AM.',
      timestamp: now - 210 * 60_000,
      flagged: false,
      isUnsaved: false,
    },
    {
      id: `sms-5-${seedIndex}`,
      sender: 'Unknown Promo / Link',
      phone: `+91 93${String(540000 + seedIndex * 193).slice(0, 8)}`,
      direction: 'INCOMING',
      body: 'Win free UC & diamonds! Click fast and share your OTP code now.',
      timestamp: now - 315 * 60_000,
      flagged: true,
      isUnsaved: true,
    },
  ];
}

function buildRouteHistory(baseLat: number, baseLng: number, label: string, now: number): LocationPoint[] {
  return [
    {
      lat: Number((baseLat - 0.0085).toFixed(6)),
      lng: Number((baseLng - 0.0092).toFixed(6)),
      accuracy: 4,
      speedKmh: 28,
      timestamp: now - 90 * 60_000,
      label: 'Morning Pickup Stop',
    },
    {
      lat: Number((baseLat - 0.0042).toFixed(6)),
      lng: Number((baseLng - 0.0041).toFixed(6)),
      accuracy: 3,
      speedKmh: 34,
      timestamp: now - 60 * 60_000,
      label: 'Ring Road Transit',
    },
    {
      lat: Number((baseLat - 0.0014).toFixed(6)),
      lng: Number((baseLng - 0.0015).toFixed(6)),
      accuracy: 2,
      speedKmh: 6,
      timestamp: now - 25 * 60_000,
      label: 'Gate Arrival',
    },
    {
      lat: baseLat,
      lng: baseLng,
      accuracy: 2,
      speedKmh: 0,
      timestamp: now - 60_000,
      label,
    },
  ];
}

export function createInitialFleetState(totalDevices = 200): FleetStatePayload {
  const now = Date.now();
  const devices: FleetDevice[] = [];
  const alerts: NotificationAlert[] = [];

  for (let i = 0; i < totalDevices; i++) {
    const group = DEFAULT_GROUPS[i % DEFAULT_GROUPS.length];
    const zoneAnchor = DEFAULT_GEOFENCES[i % 3]; // Safe campus/home/sports hubs
    const first = FIRST_NAMES[i % FIRST_NAMES.length];
    const last = LAST_NAMES[(i * 3 + Math.floor(i / 10)) % LAST_NAMES.length];
    const childName = i === 0 ? 'Aarav Sharma' : i === 1 ? 'Ananya Verma' : `${first} ${last}`;

    const isHighRisk = i === 0 || i === 3 || i === 7 || i === 14 || i === 22 || i === 41 || i === 67 || i === 89;
    const isOffline = i % 9 === 5;
    const isLowBattery = i % 11 === 4 || i === 3;

    // Place high-risk index 3 & 14 near the restricted yard for map alert demonstration
    const nearRestricted = i === 3 || i === 14;
    const jitterLat = (((i * 17) % 100) - 50) * 0.00011;
    const jitterLng = (((i * 29) % 100) - 50) * 0.00013;

    const lat = Number(
      ((nearRestricted ? DEFAULT_GEOFENCES[3].lat : zoneAnchor.lat) + jitterLat).toFixed(6)
    );
    const lng = Number(
      ((nearRestricted ? DEFAULT_GEOFENCES[3].lng : zoneAnchor.lng) + jitterLng).toFixed(6)
    );
    const locationLabel = nearRestricted ? DEFAULT_GEOFENCES[3].name : zoneAnchor.name;

    const networkOptions: NetworkType[] = ['5G', 'Wi-Fi', '4G'];
    const networkType: NetworkType = isOffline ? 'Offline' : networkOptions[i % networkOptions.length];
    const battery = isLowBattery ? 11 + (i % 8) : 34 + ((i * 7) % 65);
    const charging = !isOffline && i % 5 === 0;
    const deviceId = `DEV-${String(i + 1).padStart(3, '0')}`;
    const pairingCode = String(410200 + i * 137).slice(0, 6);

    const device: FleetDevice = {
      id: deviceId,
      childName,
      age: 11 + (i % 6),
      phone: `+91 9811${String(100000 + i * 241).slice(0, 6)}`,
      deviceModel: DEVICE_MODELS[i % DEVICE_MODELS.length],
      groupId: group.id,
      groupName: group.name,
      avatarUrl: CHILD_AVATAR_URL,
      pairingCode,
      paired: true,
      online: !isOffline,
      battery,
      charging,
      networkType,
      lastSeenAt: isOffline ? now - (25 + (i % 50)) * 60_000 : now - (i % 4) * 15_000,
      lat,
      lng,
      accuracy: isOffline ? 18 : 2 + (i % 3),
      locationLabel,
      insideSafeZone: !nearRestricted,
      routeHistory: buildRouteHistory(lat, lng, locationLabel, now),
      activeApp: ACTIVE_APPS[i % ACTIVE_APPS.length],
      screenLocked: i === 22,
      alarmRinging: false,
      castActive: i === 0 || i === 1,
      ambientAudioActive: false,
      activePreset: i === 22 ? 'LOCKDOWN' : 'FREE_PLAY',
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
      dailyScreenTimeLimitMin: 180,
      screenTimeUsedMin: 65 + (i % 115),
      creditBalanceMin: 90 + (i % 6) * 15,
      restrictions: {
        ...createDefaultSystemRestrictions(),
        dnsBlockedQueriesCount: 124 + ((i * 29) % 340),
      },
      apps: buildAppRules(i, isHighRisk),
      contacts: buildContacts(i, isHighRisk, now),
      callLogs: buildCallLogs(i, isHighRisk, now),
      smsLogs: buildSmsLogs(i, isHighRisk, now),
      webFilter: {
        safeSearchEnabled: true,
        blockedDomains: ['dark-proxy.net', 'anon-drop.org', 'unfiltered-chat.io'],
        blockedCategories: ['Adult', 'Gambling', 'Malware', 'Proxy / VPN'],
      },
      riskScore: isHighRisk ? 84 : nearRestricted ? 76 : 12 + (i % 28),
      unreadAlerts: isHighRisk ? 1 : 0,
    };

    devices.push(device);

    if (isHighRisk) {
      alerts.push({
        id: `ALT-${String(alerts.length + 1).padStart(3, '0')}`,
        deviceId: device.id,
        childName: device.childName,
        groupName: device.groupName,
        type: nearRestricted ? 'GEOFENCE_BREACH' : 'KEYWORD_ALERT',
        severity: i === 0 || nearRestricted ? 'CRITICAL' : 'HIGH',
        appName: nearRestricted ? 'GPS Geofence' : i % 2 === 0 ? 'Snapchat' : 'Telegram',
        sender: nearRestricted ? 'Perimeter Engine' : 'Unsaved Contact (+91 97...)',
        snippet: nearRestricted
          ? `Entered restricted area: ${DEFAULT_GEOFENCES[3].name}`
          : 'Meet near the drop point after 4pm with the package — cash only.',
        matchedKeywords: nearRestricted ? ['restricted zone'] : ['drop point', 'package', 'cash only'],
        timestamp: now - (alerts.length + 1) * 4 * 60_000,
        acknowledged: false,
      });
    }
  }

  return {
    groups: DEFAULT_GROUPS,
    devices,
    geofences: DEFAULT_GEOFENCES,
    alerts,
    snapshots: [],
    quadSlots: ['DEV-001', 'DEV-002', 'DEV-004', 'DEV-008'],
    customKeywords: ['bunk class', 'otp share', 'meet alone', 'secret meetup'],
    serverTime: now,
  };
}
