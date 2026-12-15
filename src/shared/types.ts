export type NetworkType = '5G' | '4G' | 'Wi-Fi' | 'Offline';
export type AlertSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type AlertType = 'KEYWORD_ALERT' | 'GEOFENCE_BREACH' | 'UNKNOWN_CONTACT' | 'LOW_BATTERY';
export type ContactTrustStatus = 'trusted' | 'watch' | 'blocked';
export type FleetFilterTab = 'all' | 'online' | 'offline' | 'alerts' | 'low_battery';
export type ParentCommandType =
  | 'LOCK_DEVICE'
  | 'UNLOCK_DEVICE'
  | 'RING_ALARM'
  | 'STOP_ALARM'
  | 'BLOCK_APP'
  | 'START_CAST'
  | 'STOP_CAST'
  | 'TAKE_SCREENSHOT'
  | 'REQUEST_GPS_PING'
  | 'REQUEST_WHATSAPP_SYNC';

export interface ParentUser {
  id: string;
  name: string;
  email: string;
  provider: 'email' | 'google' | 'demo';
  avatarUrl: string;
}

export interface ChildGroup {
  id: string;
  name: string;
  masterCode: string;
  description: string;
}

export interface AppRule {
  id: string;
  packageName: string;
  appName: string;
  category: 'Social' | 'Messaging' | 'Video' | 'Gaming' | 'Browser';
  minutesUsedToday: number;
  dailyLimitMinutes: number;
  blocked: boolean;
}

export interface ContactRecord {
  id: string;
  name: string;
  phone: string;
  trustStatus: ContactTrustStatus;
  lastContactedAt: number;
  category?: 'Family' | 'School' | 'Friend' | 'Unknown' | 'Blocked';
  savedOnDevice?: boolean;
  callCount?: number;
  riskNote?: string;
}

export interface CallLogRecord {
  id: string;
  phone: string;
  displayName: string;
  direction: 'INCOMING' | 'OUTGOING' | 'MISSED';
  durationSec: number;
  timestamp: number;
  isUnsaved: boolean;
  locationLabel?: string;
  towerOrWifi?: string;
}

export interface LocationPoint {
  lat: number;
  lng: number;
  accuracy: number;
  speedKmh: number;
  timestamp: number;
  label: string;
}

export interface GeofenceZone {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  type: 'SAFE' | 'RESTRICTED';
  groupId: string;
  active: boolean;
}

export interface NotificationAlert {
  id: string;
  deviceId: string;
  childName: string;
  groupName: string;
  type: AlertType;
  severity: AlertSeverity;
  appName: string;
  sender: string;
  snippet: string;
  matchedKeywords: string[];
  timestamp: number;
  acknowledged: boolean;
}

export interface WebFilterPolicy {
  safeSearchEnabled: boolean;
  blockedDomains: string[];
}

export interface SnapshotEntry {
  id: string;
  deviceId: string;
  childName: string;
  capturedAt: number;
  dataUrl: string;
  activeApp: string;
}

export interface FleetDevice {
  id: string;
  childName: string;
  age: number;
  phone: string;
  deviceModel: string;
  groupId: string;
  groupName: string;
  avatarUrl: string;
  pairingCode: string;
  paired: boolean;
  online: boolean;
  battery: number;
  charging: boolean;
  networkType: NetworkType;
  lastSeenAt: number;
  lat: number;
  lng: number;
  accuracy: number;
  locationLabel: string;
  insideSafeZone: boolean;
  routeHistory: LocationPoint[];
  activeApp: string;
  screenLocked: boolean;
  alarmRinging: boolean;
  castActive: boolean;
  dailyScreenTimeLimitMin: number;
  screenTimeUsedMin: number;
  apps: AppRule[];
  contacts: ContactRecord[];
  callLogs: CallLogRecord[];
  webFilter: WebFilterPolicy;
  riskScore: number;
  unreadAlerts: number;
}

export interface FleetStatePayload {
  groups: ChildGroup[];
  devices: FleetDevice[];
  geofences: GeofenceZone[];
  alerts: NotificationAlert[];
  snapshots: SnapshotEntry[];
  quadSlots: string[]; // Up to 4 device IDs in 2x2 Quad-View
  serverTime: number;
}

export interface CommandAckResponse {
  ok: boolean;
  deviceId: string;
  command: ParentCommandType;
  status: string;
  executedAt: number;
  error?: string;
}
