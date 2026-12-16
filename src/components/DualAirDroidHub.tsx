import React, { useMemo, useState } from 'react';
import {
  BatteryCharging,
  Bell,
  BellOff,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Gamepad2,
  Globe,
  Headphones,
  Lock,
  MapPin,
  MessageCircle,
  MonitorPlay,
  Moon,
  Navigation,
  PhoneCall,
  PlayCircle,
  Plus,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Siren,
  Smartphone,
  Sparkles,
  Unlock,
  Users,
} from 'lucide-react';
import type { DriveBackupFile } from '../services/googleDriveService';
import {
  computeCategoryBreakdown,
  computeFleetSummary,
  computeSafetyScore,
  createDefaultSystemRestrictions,
} from '../shared/safetyRules';
import type {
  DeviceSystemRestrictions,
  FleetDevice,
  NotificationAlert,
  ParentCommandType,
  ProtectionPreset,
} from '../shared/types';
import { AppBrand3DIcon } from './AppBrand3DIcon';
import { CircularProgressRing } from './CircularProgressRing';
import { GoogleDriveVaultCard } from './GoogleDriveVaultCard';

interface DualAirDroidHubProps {
  parentName: string;
  parentEmail: string;
  parentPhone?: string;
  authProvider?: 'email' | 'google' | 'phone';
  cloudSyncLoaded: boolean;
  devices: FleetDevice[];
  alerts: NotificationAlert[];
  selectedDeviceId: string;
  driveConnected: boolean;
  driveFiles: DriveBackupFile[];
  driveFolderUrl: string | null;
  driveLoading: boolean;
  driveSyncing: boolean;
  driveError: string | null;
  driveAutoSyncEnabled: boolean;
  lastDriveSyncAt: number | null;
  onConnectDrive: () => Promise<unknown>;
  onRefreshDrive: () => Promise<unknown>;
  onToggleDriveAutoSync: (enabled: boolean, activeDeviceId?: string) => Promise<unknown>;
  onBackupDeviceToDrive: (deviceId: string, reason?: string) => Promise<unknown>;
  onDeleteDriveBackup: (fileId: string, fileName?: string) => Promise<unknown>;
  onSelectDevice: (deviceId: string) => void;
  onNavigate: (
    section: 'dual' | 'fleet' | 'map' | 'mirror' | 'apps' | 'contacts' | 'kotlin'
  ) => void;
  onJumpToMirror: (deviceId: string) => void;
  onSendCommand: (deviceId: string, command: ParentCommandType) => Promise<unknown>;
  onApplyPreset: (deviceId: string, preset: ProtectionPreset) => Promise<unknown>;
  onTriggerSos: (deviceId: string, note?: string) => Promise<unknown>;
  onEmitTelemetry: (payload: {
    deviceId: string;
    battery?: number;
    charging?: boolean;
    networkType?: FleetDevice['networkType'];
    lat?: number;
    lng?: number;
    accuracy?: number;
    activeApp?: string;
    locationLabel?: string;
  }) => void;
  onIngestAlert: (payload: {
    deviceId: string;
    appName: string;
    sender: string;
    snippet: string;
  }) => Promise<unknown>;
  onToggleAppRule: (
    deviceId: string,
    appId: string,
    patch: { blocked?: boolean; dailyLimitMinutes?: number }
  ) => Promise<unknown>;
  onUpdateRestrictions: (
    deviceId: string,
    patch: Partial<DeviceSystemRestrictions>
  ) => Promise<unknown>;
  onAckAlert?: (alertId: string) => void;
  onOpenAlertsSheet?: () => void;
  onOpenChildPickerSheet?: () => void;
  onOpenAddChild: () => void;
  onOpenStandaloneChild: () => void;
  onDownloadWhatsAppDb: (
    deviceId: string,
    childName: string,
    mode: 'download' | 'share'
  ) => Promise<unknown>;
}

const PRESET_CONFIG: Array<{
  id: ProtectionPreset;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
  badgeClass: string;
}> = [
  {
    id: 'FREE_PLAY',
    label: 'Free Play',
    shortDesc: 'Apps unlocked',
    icon: Sparkles,
    activeClass: 'crystal-btn-emerald',
    badgeClass: 'airdroid-badge-emerald',
  },
  {
    id: 'STUDY_MODE',
    label: 'Study Mode',
    shortDesc: 'Focus guard',
    icon: BookOpen,
    activeClass: 'crystal-btn-primary',
    badgeClass: 'airdroid-badge-sky',
  },
  {
    id: 'BEDTIME',
    label: 'Bedtime',
    shortDesc: 'Night lock',
    icon: Moon,
    activeClass: 'crystal-btn-violet',
    badgeClass: 'airdroid-badge-violet',
  },
  {
    id: 'LOCKDOWN',
    label: 'Lockdown',
    shortDesc: 'Lock all',
    icon: Lock,
    activeClass: 'crystal-btn-rose',
    badgeClass: 'airdroid-badge-rose',
  },
];

const CATEGORY_META: Record<
  string,
  {
    icon: React.ComponentType<{ className?: string }>;
    barGradient: string;
    iconTone: string;
  }
> = {
  Messaging: {
    icon: MessageCircle,
    barGradient: 'from-emerald-400 to-teal-500',
    iconTone: 'text-emerald-600',
  },
  Video: {
    icon: PlayCircle,
    barGradient: 'from-rose-400 to-pink-500',
    iconTone: 'text-rose-600',
  },
  Social: {
    icon: Share2,
    barGradient: 'from-fuchsia-400 to-purple-600',
    iconTone: 'text-[#8c24d0]',
  },
  Browser: {
    icon: Globe,
    barGradient: 'from-violet-400 to-indigo-600',
    iconTone: 'text-violet-600',
  },
  Gaming: {
    icon: Gamepad2,
    barGradient: 'from-amber-400 to-orange-500',
    iconTone: 'text-amber-600',
  },
};

export const DualAirDroidHub: React.FC<DualAirDroidHubProps> = ({
  parentName,
  parentEmail,
  parentPhone,
  authProvider = 'google',
  cloudSyncLoaded,
  devices,
  alerts,
  selectedDeviceId,
  driveConnected,
  driveFiles,
  driveFolderUrl,
  driveLoading,
  driveSyncing,
  driveError,
  driveAutoSyncEnabled,
  lastDriveSyncAt,
  onConnectDrive,
  onRefreshDrive,
  onToggleDriveAutoSync,
  onBackupDeviceToDrive,
  onDeleteDriveBackup,
  onNavigate,
  onJumpToMirror,
  onSendCommand,
  onApplyPreset,
  onToggleAppRule,
  onUpdateRestrictions,
  onAckAlert,
  onOpenAlertsSheet,
  onOpenChildPickerSheet,
  onOpenAddChild,
  onOpenStandaloneChild,
}) => {
  const device = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) || devices[0],
    [devices, selectedDeviceId]
  );

  const fleetSummary = useMemo(() => computeFleetSummary(devices, alerts), [devices, alerts]);
  const categoryBreakdown = useMemo(
    () => (device ? computeCategoryBreakdown(device) : []),
    [device]
  );
  const safetyScore = useMemo(() => (device ? computeSafetyScore(device) : 100), [device]);

  const [presetBusy, setPresetBusy] = useState<ProtectionPreset | null>(null);
  const [copiedChildLink, setCopiedChildLink] = useState(false);

  const handleCopyChildLink = () => {
    const url = `${window.location.origin}/?mode=child`;
    navigator.clipboard?.writeText(url).catch(() => undefined);
    setCopiedChildLink(true);
    window.setTimeout(() => setCopiedChildLink(false), 2000);
  };

  // Real Empty State when signed-in Google account has 0 children linked yet
  if (!device) {
    return (
      <div className="space-y-4">
        <section className="crystal-hero rounded-[2rem] p-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span className="crystal-btn-emerald inline-flex items-center rounded-full px-3 py-1 text-[10px] font-extrabold tracking-wider uppercase">
              FREE · 500 Profiles
            </span>
            <button
              type="button"
              onClick={onOpenAddChild}
              aria-label="Quick Add Child"
              className="crystal-btn-amber flex h-9 w-9 items-center justify-center rounded-xl"
            >
              <Plus className="h-4.5 w-4.5" />
            </button>
          </div>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/40 bg-white/20 backdrop-blur-md">
                <Cloud className="h-6 w-6 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate font-display text-xl font-extrabold text-white">
                  Welcome, {parentName}
                </h1>
                <p className="truncate text-xs font-medium text-fuchsia-100">
                  {parentEmail}
                  {parentPhone ? ` · ${parentPhone}` : ''}
                </p>
              </div>
            </div>
          </div>

          <div className="crystal-hero-inner-bar mt-4 rounded-2xl p-4 text-xs leading-relaxed text-white">
            {cloudSyncLoaded ? (
              <>
                <strong>0 Children Linked Yet.</strong> Add your first child below — it saves
                directly under <strong>{parentPhone || parentEmail}</strong>. Then open{' '}
                <code className="font-mono-num font-bold">/?mode=child</code> on the child&apos;s
                phone and sign in with the same account to sync live!
              </>
            ) : (
              <>Syncing your family devices from {authProvider === 'google' ? 'Google Cloud Firestore' : 'Control+ Server'}...</>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={onOpenAddChild}
              className="crystal-btn-hero-white flex h-12 items-center justify-center gap-2 rounded-2xl px-4 text-xs font-extrabold whitespace-nowrap"
            >
              <span className="crystal-btn-amber flex h-6 w-6 items-center justify-center rounded-lg">
                <Plus className="h-3.5 w-3.5" />
              </span>
              Add Your First Child
            </button>
            <button
              type="button"
              onClick={onOpenStandaloneChild}
              className="crystal-btn-hero-glass flex h-12 items-center justify-center gap-2 rounded-2xl px-4 text-xs font-bold whitespace-nowrap"
            >
              <Smartphone className="h-4 w-4 shrink-0" />
              Open Child Phone App
            </button>
          </div>
        </section>

        <GoogleDriveVaultCard
          parentEmail={parentEmail}
          parentPhone={parentPhone}
          authProvider={authProvider}
          driveConnected={driveConnected}
          driveFiles={driveFiles}
          driveFolderUrl={driveFolderUrl}
          driveLoading={driveLoading}
          driveSyncing={driveSyncing}
          driveError={driveError}
          driveAutoSyncEnabled={driveAutoSyncEnabled}
          lastDriveSyncAt={lastDriveSyncAt}
          onConnectDrive={onConnectDrive}
          onRefresh={onRefreshDrive}
          onToggleAutoSync={onToggleDriveAutoSync}
          onBackupNow={onBackupDeviceToDrive}
          onDeleteFile={onDeleteDriveBackup}
        />
      </div>
    );
  }

  const deviceAlerts = alerts.filter((a) => a.deviceId === device.id && !a.acknowledged);
  const latestUrgentAlert =
    deviceAlerts[0] || alerts.find((a) => !a.acknowledged) || alerts[0];
  const screenPct = Math.min(
    100,
    Math.round((device.screenTimeUsedMin / Math.max(1, device.dailyScreenTimeLimitMin)) * 100)
  );
  const blockedAppsCount = device.apps.filter((a) => a.blocked).length;
  const activePreset: ProtectionPreset =
    device.activePreset || (device.screenLocked ? 'LOCKDOWN' : 'FREE_PLAY');
  const restrictions = device.restrictions || createDefaultSystemRestrictions();
  const isStealthHidden = Boolean(restrictions.stealthAppHidden);

  const handlePresetClick = async (preset: ProtectionPreset) => {
    setPresetBusy(preset);
    try {
      await onApplyPreset(device.id, preset);
    } finally {
      setPresetBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. SIGNATURE LUMINOUS ORCHID-MAGENTA CRYSTAL HERO CARD */}
      <section className="crystal-hero rounded-[2rem] p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="relative shrink-0">
              <img
                src={device.avatarUrl}
                alt={device.childName}
                referrerPolicy="no-referrer"
                className="h-14 w-14 rounded-full border-2 border-white/85 object-cover shadow-md"
              />
              <span
                className={`absolute -right-0.5 -bottom-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${
                  device.online ? 'bg-emerald-400' : 'bg-fuchsia-200'
                }`}
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-2">
                <h1 className="truncate font-display text-xl font-extrabold text-white">
                  {device.childName}
                </h1>
                <span className="font-mono-num text-xs font-bold text-fuchsia-100">{device.id}</span>
                <span className="crystal-btn-emerald inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-extrabold tracking-wider uppercase">
                  FREE
                </span>
              </div>
              <div className="font-mono-num mt-0.5 truncate text-xs text-fuchsia-100">
                {device.deviceModel} · {device.networkType} ·{' '}
                {device.accuracy > 0 ? `±${device.accuracy}m` : 'Awaiting GPS'}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <div className="text-right">
              <div className="font-mono-num inline-flex items-center gap-1 text-sm font-extrabold text-white">
                <BatteryCharging className="h-4 w-4 text-emerald-300" />
                {device.battery}%
              </div>
              <div className="mt-0.5 text-[11px] font-bold text-emerald-200">
                {device.online ? 'Cloud Live' : 'Offline'}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenAddChild}
              aria-label="Add another child"
              className="crystal-btn-amber flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            >
              <Plus className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {/* Frosted Translucent Live Location Readout */}
        <div className="crystal-hero-inner-bar mt-4 flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs">
          <span className="flex min-w-0 items-center gap-2 font-semibold text-white">
            <MapPin className="h-4 w-4 shrink-0 text-emerald-200" />
            <span className="truncate">{device.locationLabel}</span>
          </span>
          <div className="flex shrink-0 items-center gap-2 text-[11px] font-extrabold">
            {isStealthHidden && <span className="text-amber-200">Stealth ON ·</span>}
            <span className={device.insideSafeZone ? 'text-emerald-200' : 'text-rose-200'}>
              {device.insideSafeZone ? 'Safe Zone' : 'Breach'}
            </span>
          </div>
        </div>

        {/* Polished Dual Hero Actions */}
        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenChildPickerSheet}
            className="crystal-btn-hero-glass flex h-11 items-center justify-center gap-2 rounded-2xl px-3 text-xs font-bold whitespace-nowrap"
          >
            <Users className="h-4 w-4 shrink-0" />
            Switch Child ({devices.length})
          </button>
          <button
            type="button"
            onClick={onOpenAddChild}
            className="crystal-btn-hero-white flex h-11 items-center justify-center gap-2 rounded-2xl px-3 text-xs font-extrabold whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" />
            Add Child
          </button>
        </div>
      </section>

      {/* 2. TRANSLUCENT CRYSTAL QUICK FEATURE GRID */}
      <section className="crystal-panel rounded-[2rem] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-extrabold text-[#241242]">
            Remote Monitoring &amp; Control
          </h2>
          <span className="font-mono-num max-w-full truncate text-[11px] font-semibold text-[#52357d]">
            {parentName} · {parentPhone ? `${parentPhone} · ` : ''}{parentEmail}
          </span>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => onJumpToMirror(device.id)}
            className="crystal-tile flex flex-col items-start gap-2.5 rounded-2xl p-3.5 text-left"
          >
            <div className="airdroid-badge-sky flex h-11 w-11 items-center justify-center rounded-full">
              <MonitorPlay className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-[#241242]">Screen Mirroring</div>
              <div className="mt-0.5 text-[11px] text-[#52357d]">Watch phone live</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('map')}
            className="crystal-tile flex min-w-0 flex-col items-start gap-2.5 rounded-2xl p-3.5 text-left"
          >
            <div className="airdroid-badge-emerald flex h-11 w-11 items-center justify-center rounded-full">
              <Navigation className="h-5 w-5" />
            </div>
            <div className="min-w-0 w-full">
              <div className="truncate text-xs font-extrabold text-[#241242]">Exact GPS Map</div>
              <div className="mt-0.5 truncate text-[11px] text-[#52357d]">
                {device.accuracy > 0 ? `±${device.accuracy}m geofence` : 'Awaiting GPS ping'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('contacts')}
            className="crystal-tile flex flex-col items-start gap-2.5 rounded-2xl p-3.5 text-left"
          >
            <div className="airdroid-badge-indigo flex h-11 w-11 items-center justify-center rounded-full">
              <PhoneCall className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-[#241242]">Calls &amp; SMS Logs</div>
              <div className="mt-0.5 text-[11px] text-[#52357d]">KidSafe &amp; audit</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              onSendCommand(device.id, device.screenLocked ? 'UNLOCK_DEVICE' : 'LOCK_DEVICE')
            }
            className={`flex flex-col items-start gap-2.5 rounded-2xl p-3.5 text-left transition ${
              device.screenLocked ? 'crystal-chip-rose' : 'crystal-tile'
            }`}
          >
            <div
              className={`${
                device.screenLocked ? 'airdroid-badge-emerald' : 'airdroid-badge-rose'
              } flex h-11 w-11 items-center justify-center rounded-full`}
            >
              {device.screenLocked ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            </div>
            <div>
              <div className="text-xs font-extrabold text-[#241242]">
                {device.screenLocked ? 'Unlock Phone' : 'Lock Phone'}
              </div>
              <div className="mt-0.5 text-[11px] text-[#52357d]">
                {device.screenLocked ? 'Device locked now' : 'Instant remote lock'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              onSendCommand(
                device.id,
                device.ambientAudioActive ? 'STOP_AMBIENT_AUDIO' : 'START_AMBIENT_AUDIO'
              )
            }
            className={`flex flex-col items-start gap-2.5 rounded-2xl p-3.5 text-left transition ${
              device.ambientAudioActive ? 'crystal-chip-violet' : 'crystal-tile'
            }`}
          >
            <div className="airdroid-badge-violet flex h-11 w-11 items-center justify-center rounded-full">
              <Headphones className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-[#241242]">
                {device.ambientAudioActive ? 'Stop Listen' : 'One-Way Audio'}
              </div>
              <div className="mt-0.5 text-[11px] text-[#52357d]">
                {device.ambientAudioActive ? 'Mic stream live' : 'Listen surroundings'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              onSendCommand(device.id, device.alarmRinging ? 'STOP_ALARM' : 'RING_ALARM')
            }
            className={`flex flex-col items-start gap-2.5 rounded-2xl p-3.5 text-left transition ${
              device.alarmRinging ? 'crystal-chip-amber' : 'crystal-tile'
            }`}
          >
            <div className="airdroid-badge-amber flex h-11 w-11 items-center justify-center rounded-full">
              {device.alarmRinging ? (
                <BellOff className="h-5 w-5" />
              ) : (
                <Bell className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="text-xs font-extrabold text-[#241242]">
                {device.alarmRinging ? 'Silence Alarm' : 'Ring Device'}
              </div>
              <div className="mt-0.5 text-[11px] text-[#52357d]">
                {device.alarmRinging ? 'Siren ringing now' : 'Find child phone'}
              </div>
            </div>
          </button>
        </div>

        {/* Dedicated Stealth App Hide Switch Bar */}
        <div
          className={`mt-3 flex items-center justify-between gap-3 rounded-2xl p-3.5 transition ${
            isStealthHidden ? 'crystal-chip-violet' : 'crystal-tile'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                isStealthHidden ? 'airdroid-badge-violet' : 'crystal-pill text-[#3b2069]'
              }`}
            >
              {isStealthHidden ? (
                <EyeOff className="h-4.5 w-4.5" />
              ) : (
                <Eye className="h-4.5 w-4.5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate text-xs font-extrabold text-[#241242]">
                  Hide Child App Icon (Stealth Mode)
                </span>
                <span className="crystal-pill font-mono-num rounded-full px-2 py-0.5 text-[10px] font-extrabold text-[#8c24d0]">
                  PIN {restrictions.stealthAccessCode || '2468'}=
                </span>
                {restrictions.uninstallBlocked !== false && (
                  <span className="crystal-pill rounded-full px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                    Uninstall PIN Locked
                  </span>
                )}
              </div>
              <div className="mt-0.5 truncate text-[11px] text-[#52357d]">
                {isStealthHidden
                  ? 'Active · Disguised as Crystal Calculator · Cannot delete without Admin PIN'
                  : 'Hide Control+ & block uninstall until Admin PIN is entered'}
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isStealthHidden}
            aria-label="Toggle Hide Child App Stealth Mode"
            onClick={() =>
              void onUpdateRestrictions(device.id, {
                stealthAppHidden: !isStealthHidden,
                uninstallBlocked: true,
              })
            }
            className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition duration-200 ${
              isStealthHidden
                ? 'border-fuchsia-500 bg-fuchsia-600'
                : 'border-white/90 bg-white/55'
            }`}
          >
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition duration-200 ${
                isStealthHidden ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </section>

      {/* 3. REAL GOOGLE DRIVE AUTO-BACKUP VAULT */}
      <GoogleDriveVaultCard
        parentEmail={parentEmail}
        parentPhone={parentPhone}
        authProvider={authProvider}
        activeChildName={device.childName}
        activeChildId={device.id}
        driveConnected={driveConnected}
        driveFiles={driveFiles}
        driveFolderUrl={driveFolderUrl}
        driveLoading={driveLoading}
        driveSyncing={driveSyncing}
        driveError={driveError}
        driveAutoSyncEnabled={driveAutoSyncEnabled}
        lastDriveSyncAt={lastDriveSyncAt}
        onConnectDrive={onConnectDrive}
        onRefresh={onRefreshDrive}
        onToggleAutoSync={onToggleDriveAutoSync}
        onBackupNow={onBackupDeviceToDrive}
        onDeleteFile={onDeleteDriveBackup}
      />

      {/* 4. INSTANT PROTECTION MODE SELECTOR */}
      <section className="crystal-panel rounded-[2rem] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-extrabold text-[#241242]">
            Instant Protection Mode
          </h2>
          <span className="font-mono-num text-[11px] font-semibold text-[#52357d]">
            {blockedAppsCount}/{device.apps.length} blocked ·{' '}
            {device.screenLocked ? 'Locked' : 'Unlocked'}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {PRESET_CONFIG.map((preset) => {
            const Icon = preset.icon;
            const isActive = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={presetBusy !== null}
                onClick={() => handlePresetClick(preset.id)}
                className={`flex flex-col items-start rounded-2xl p-3.5 text-left transition ${
                  isActive ? preset.activeClass : 'crystal-tile text-[#241242]'
                }`}
              >
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full ${
                    isActive ? 'bg-white/25 text-white' : preset.badgeClass
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                </div>
                <span className="mt-2.5 text-xs font-extrabold whitespace-nowrap">
                  {preset.label}
                </span>
                <span
                  className={`mt-0.5 text-[11px] ${
                    isActive ? 'text-white/90' : 'text-[#52357d]'
                  }`}
                >
                  {preset.shortDesc}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. THREE CRISP CIRCULAR TELEMETRY GAUGES */}
      <section className="grid grid-cols-3 gap-1.5 sm:gap-3">
        <div className="crystal-panel flex min-w-0 flex-col items-center justify-center rounded-3xl px-1.5 py-3.5 text-center sm:px-2.5 sm:py-4">
          <CircularProgressRing
            percent={safetyScore}
            size={56}
            strokeWidth={5}
            tone={safetyScore >= 75 ? 'emerald' : safetyScore >= 50 ? 'amber' : 'rose'}
            sublabel="score"
          />
          <div className="mt-2 truncate w-full text-[11px] font-extrabold text-[#241242] sm:mt-2.5 sm:text-xs">
            Safety Health
          </div>
          <div className="font-mono-num mt-0.5 truncate w-full text-[10px] font-semibold text-[#52357d]">
            {deviceAlerts.length} open alerts
          </div>
        </div>

        <div className="crystal-panel flex min-w-0 flex-col items-center justify-center rounded-3xl px-1.5 py-3.5 text-center sm:px-2.5 sm:py-4">
          <CircularProgressRing
            percent={screenPct}
            size={56}
            strokeWidth={5}
            tone={screenPct >= 90 ? 'rose' : 'sky'}
            sublabel="quota"
          />
          <div className="mt-2 truncate w-full text-[11px] font-extrabold text-[#241242] sm:mt-2.5 sm:text-xs">
            Screen Time
          </div>
          <div className="font-mono-num mt-0.5 truncate w-full text-[10px] font-semibold text-[#52357d]">
            {device.screenTimeUsedMin}m / {device.dailyScreenTimeLimitMin}m
          </div>
        </div>

        <div className="crystal-panel flex min-w-0 flex-col items-center justify-center rounded-3xl px-1.5 py-3.5 text-center sm:px-2.5 sm:py-4">
          <CircularProgressRing
            percent={device.battery}
            size={56}
            strokeWidth={5}
            tone={device.battery <= 20 ? 'rose' : 'emerald'}
            sublabel={device.charging ? 'chg' : 'batt'}
          />
          <div className="mt-2 truncate w-full text-[11px] font-extrabold text-[#241242] sm:mt-2.5 sm:text-xs">
            Device Link
          </div>
          <div className="font-mono-num mt-0.5 truncate w-full text-[10px] font-semibold text-[#52357d]">
            {device.networkType} · {device.accuracy > 0 ? `±${device.accuracy}m` : 'GPS wait'}
          </div>
        </div>
      </section>

      {/* 6. LATEST URGENT ALERT CARD */}
      {latestUrgentAlert && (
        <section
          className={`rounded-[2rem] p-4 sm:p-5 ${
            latestUrgentAlert.type === 'SOS_EMERGENCY' || latestUrgentAlert.severity === 'CRITICAL'
              ? 'crystal-chip-rose'
              : 'crystal-chip-amber'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
              {latestUrgentAlert.type === 'SOS_EMERGENCY' ? (
                <div className="airdroid-badge-rose flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
                  <Siren className="h-5 w-5" />
                </div>
              ) : (
                <AppBrand3DIcon appName={latestUrgentAlert.appName} size="sm" />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#241242]">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                  <span className="truncate">{latestUrgentAlert.childName}</span>
                </div>
                <div className="font-mono-num text-[11px] font-semibold text-[#52357d]">
                  {latestUrgentAlert.appName} · {latestUrgentAlert.severity}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenAlertsSheet}
              className="crystal-btn-ice shrink-0 rounded-xl px-3 py-1.5 text-[11px] font-bold whitespace-nowrap"
            >
              All Alerts ({alerts.filter((a) => !a.acknowledged).length})
            </button>
          </div>

          <p className="mt-2.5 text-xs font-medium leading-relaxed text-[#3b2069]">
            {latestUrgentAlert.snippet}
          </p>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onJumpToMirror(latestUrgentAlert.deviceId)}
              className="crystal-btn-primary inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-bold whitespace-nowrap"
            >
              <MonitorPlay className="h-3.5 w-3.5" />
              Jump to Live Screen
            </button>
            {!latestUrgentAlert.acknowledged && onAckAlert && (
              <button
                type="button"
                onClick={() => onAckAlert(latestUrgentAlert.id)}
                className="crystal-btn-ice inline-flex h-10 items-center justify-center gap-1.5 rounded-2xl px-3.5 text-xs font-bold whitespace-nowrap"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Ack
              </button>
            )}
          </div>
        </section>
      )}

      {/* 7. PARENT APP vs CHILD APP — ACCOUNT SYNC GUIDE */}
      <section className="crystal-panel rounded-[2rem] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-white/55 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#8c24d0]" />
            <h2 className="font-display text-sm font-extrabold text-[#241242]">
              Parent App &amp; Child App — Cloud Sync
            </h2>
          </div>
          <span className="font-mono-num text-[11px] font-bold text-[#8c24d0]">
            {fleetSummary.online}/{fleetSummary.total} linked
          </span>
        </div>

        <div className="mt-3.5 divide-y divide-white/55">
          <div className="flex flex-col gap-3 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 shrink-0 text-emerald-600" />
                <span className="text-xs font-extrabold text-[#241242]">
                  Child Shield App (/?mode=child · PIN 2468)
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#52357d]">
                Open <code className="font-mono-num font-bold text-emerald-700">/?mode=child</code>{' '}
                on your child&apos;s phone and sign in with <strong>{parentPhone || parentEmail}</strong> — all
                linked children will sync automatically.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
              <button
                type="button"
                onClick={handleCopyChildLink}
                className="crystal-btn-ice inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap sm:flex-none"
              >
                {copiedChildLink ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#8c24d0]" />
                )}
                {copiedChildLink ? 'Copied' : 'Copy Link'}
              </button>
              <button
                type="button"
                onClick={onOpenStandaloneChild}
                className="crystal-btn-emerald inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap sm:flex-none"
              >
                <Smartphone className="h-3.5 w-3.5" />
                Open Child App
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Code2 className="h-4 w-4 shrink-0 text-violet-600" />
                <span className="text-xs font-extrabold text-[#241242]">
                  Native Android Studio Kotlin APK (/child-android)
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#52357d]">
                Full Kotlin source code ready for Android background monitoring, OwnDroid Device
                Owner, Stealth App Hide, Acutis Local VPN, and CST kiosk lock.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('kotlin')}
              className="crystal-btn-ice inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap"
            >
              <Code2 className="h-3.5 w-3.5 text-[#8c24d0]" />
              Android Source
              <ExternalLink className="h-3 w-3 text-[#6c4b9e]" />
            </button>
          </div>
        </div>
      </section>

      {/* 8. TRANSPARENT CRYSTAL CATEGORY USAGE BREAKDOWN (ZERO-ORPHAN LAYOUT) */}
      <section className="crystal-panel rounded-[2rem] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-white/60 pb-3.5">
          <div className="min-w-0">
            <h2 className="truncate font-display text-sm font-extrabold text-[#241242]">
              App Usage Breakdown — {device.childName}
            </h2>
            <p className="mt-0.5 truncate text-[11px] text-[#52357d]">
              Foreground app:{' '}
              <span className="font-bold text-[#8c24d0]">{device.activeApp}</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono-num font-semibold text-[#3b2069]">
                {categoryBreakdown.reduce((sum, item) => sum + item.minutes, 0)}m today
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('apps')}
            className="crystal-btn-ice inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap"
          >
            <Clock className="h-3.5 w-3.5 text-[#8c24d0]" />
            Limits
          </button>
        </div>

        <div className="mt-3 divide-y divide-white/60">
          {categoryBreakdown.map((item) => {
            const meta = CATEGORY_META[item.category] || {
              icon: Globe,
              barGradient: 'from-fuchsia-400 to-purple-600',
              iconTone: 'text-[#8c24d0]',
            };
            const CategoryIcon = meta.icon;
            return (
              <div
                key={item.category}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-1"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="crystal-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
                    <CategoryIcon className={`h-4 w-4 ${meta.iconTone}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-xs font-extrabold text-[#241242]">
                        {item.category}
                      </span>
                      <span
                        className={`shrink-0 text-[10px] font-bold ${
                          item.blockedCount > 0 ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {item.blockedCount > 0 ? `${item.blockedCount} blocked` : 'All allowed'}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full border border-white/80 bg-white/55 shadow-inner">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${meta.barGradient} transition-[width] duration-300`}
                        style={{ width: `${Math.max(item.minutes > 0 ? 4 : 0, item.percent)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="font-mono-num shrink-0 text-right">
                  <div className="text-sm font-extrabold text-[#241242]">{item.minutes}m</div>
                  <div className="text-[10px] font-bold text-[#52357d]">{item.percent}%</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 9. QUICK APP BLOCKER LIST */}
      <section className="crystal-panel rounded-[2rem] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-white/55 pb-3">
          <h2 className="font-display text-sm font-extrabold text-[#241242]">Quick App Blocker</h2>
          <button
            type="button"
            onClick={() => onNavigate('apps')}
            className="text-xs font-bold text-[#8c24d0] transition hover:text-[#6b1ba8]"
          >
            All Apps &amp; Schedules
          </button>
        </div>

        <div className="mt-3 space-y-2.5">
          {device.apps.slice(0, 5).map((app) => (
            <div
              key={app.id}
              className="crystal-tile flex items-center justify-between gap-3 rounded-2xl p-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <AppBrand3DIcon appName={app.appName} size="sm" />
                <div className="min-w-0">
                  <div className="truncate text-xs font-extrabold text-[#241242]">
                    {app.appName}
                  </div>
                  <div className="font-mono-num text-[11px] text-[#52357d]">
                    {app.category} · {app.minutesUsedToday}m / {app.dailyLimitMinutes}m
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleAppRule(device.id, app.id, { blocked: !app.blocked })}
                className={`inline-flex h-10 min-w-[96px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap ${
                  app.blocked ? 'crystal-btn-emerald' : 'crystal-btn-rose'
                }`}
              >
                {app.blocked ? (
                  <>
                    <Shield className="h-3.5 w-3.5" />
                    Unblock
                  </>
                ) : (
                  <>
                    <ShieldOff className="h-3.5 w-3.5" />
                    Block
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
