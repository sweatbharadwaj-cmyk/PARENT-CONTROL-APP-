export type NetworkType = '5G' | '4G' | 'Wi-Fi' | 'Offline';
export type AlertSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type AlertType =
  | 'KEYWORD_ALERT'
  | 'GEOFENCE_BREACH'
  | 'UNKNOWN_CONTACT'
  | 'LOW_BATTERY'
  | 'SOS_EMERGENCY';
export type ContactTrustStatus = 'trusted' | 'watch' | 'blocked';
export type FleetFilterTab = 'all' | 'online' | 'offline' | 'alerts' | 'low_battery';
export type ProtectionPreset = 'FREE_PLAY' | 'STUDY_MODE' | 'BEDTIME' | 'LOCKDOWN';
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
  | 'REQUEST_WHATSAPP_SYNC'
  | 'START_AMBIENT_AUDIO'
  | 'STOP_AMBIENT_AUDIO'
  | 'CAPTURE_FRONT_CAM';

export interface DowntimeSchedule {
  enabled: boolean;
  startTime: string; // HH:MM (24h)
  endTime: string; // HH:MM (24h)
  label: string;
}

export interface DeviceSchedules {
  schoolMode: DowntimeSchedule;
  bedtime: DowntimeSchedule;
}

/**
 * OwnDroid (Device Owner) + Acutis (Local VPN/DNS) + CST (Kiosk Tamper Guard)
 * system-level controls enforced on the child's Android device.
 */
export interface DeviceSystemRestrictions {
  // OwnDroid Device Owner API restrictions
  uninstallBlocked: boolean;
  cameraDisabled: boolean;
  usbTransferDisabled: boolean;
  outgoingCallsDisabled: boolean;
  smsDisabled: boolean;
  factoryResetDisabled: boolean;
  safeBootDisabled: boolean;
  // CST Strict Screen-Time & Tamper Guard
  kioskNavButtonsDisabled: boolean; // Disables Home/Back/Recent on lock overlay
  autoPauseMedia: boolean;
  // Acutis On-Device Local VPN / DNS Firewall
  localDnsVpnActive: boolean;
  dnsBlockedQueriesCount: number;
  // AirDroid-style Stealth Mode (Hide GuardianShield app icon from child launcher)
  stealthAppHidden?: boolean;
  stealthAccessCode?: string;
}

export interface SmsLogRecord {
  id: string;
  sender: string;
  phone: string;
  direction: 'INCOMING' | 'OUTGOING';
  body: string;
  timestamp: number;
  flagged: boolean;
  isUnsaved: boolean;
}

export interface ParentUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  provider: 'email' | 'google' | 'phone';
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
  hidden?: boolean; // OwnDroid setApplicationHidden
  suspended?: boolean; // OwnDroid setPackagesSuspended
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
  blockedCategories?: string[];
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
  ambientAudioActive?: boolean;
  activePreset?: ProtectionPreset;
  schedules?: DeviceSchedules;
  restrictions?: DeviceSystemRestrictions;
  creditBalanceMin?: number; // CST Credit-Based Daily Screen Time Bank
  dailyScreenTimeLimitMin: number;
  screenTimeUsedMin: number;
  apps: AppRule[];
  contacts: ContactRecord[];
  callLogs: CallLogRecord[];
  smsLogs?: SmsLogRecord[]; // KidSafe SMS Logs Monitoring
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
  quadSlots: string[];
  customKeywords?: string[];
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
