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
  Headphones,
  Lock,
  MapPin,
  MonitorPlay,
  Moon,
  Navigation,
  PhoneCall,
  Plus,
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
} from '../shared/safetyRules';
import type {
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

const CATEGORY_DOT: Record<string, string> = {
  Social: 'bg-blue-500',
  Messaging: 'bg-emerald-500',
  Video: 'bg-rose-500',
  Gaming: 'bg-amber-500',
  Browser: 'bg-violet-500',
};

export const DualAirDroidHub: React.FC<DualAirDroidHubProps> = ({
  parentName,
  parentEmail,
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
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/30 bg-white/15 backdrop-blur-md">
                <Cloud className="h-6 w-6 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate font-display text-xl font-extrabold text-white">
                  Welcome, {parentName}
                </h1>
                <p className="truncate text-xs font-medium text-blue-100">{parentEmail}</p>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-white/25 bg-white/15 p-4 text-xs leading-relaxed text-white backdrop-blur-md">
            {cloudSyncLoaded ? (
              <>
                <strong>0 Children Linked Yet.</strong> Add your first child below — it saves
                directly to Google Cloud Firestore under <strong>{parentEmail}</strong>. Then open{' '}
                <code className="font-mono-num font-bold">/?mode=child</code> on the child&apos;s
                phone and sign in with the same Google email to sync live!
              </>
            ) : (
              <>Syncing your Google Cloud family devices from Firestore...</>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={onOpenAddChild}
              className="crystal-btn-hero-white flex h-12 items-center justify-center gap-2 rounded-2xl px-4 text-xs font-extrabold whitespace-nowrap"
            >
              <Plus className="h-4 w-4 shrink-0" />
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
      {/* 1. SIGNATURE AIRDROID ROYAL SAPPHIRE HERO CARD */}
      <section className="crystal-hero rounded-[2rem] p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="relative shrink-0">
              <img
                src={device.avatarUrl}
                alt={device.childName}
                referrerPolicy="no-referrer"
                className="h-14 w-14 rounded-2xl border-2 border-white/85 object-cover shadow-md"
              />
              <span
                className={`absolute -right-0.5 -bottom-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${
                  device.online ? 'bg-emerald-400' : 'bg-slate-400'
                }`}
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-2">
                <h1 className="truncate font-display text-xl font-extrabold text-white">
                  {device.childName}
                </h1>
                <span className="font-mono-num text-xs font-bold text-blue-100">{device.id}</span>
              </div>
              <div className="font-mono-num mt-0.5 truncate text-xs text-blue-100">
                {device.deviceModel} · {device.networkType} · ±{device.accuracy}m
              </div>
            </div>
          </div>

          <div className="shrink-0 text-right">
            <div className="font-mono-num inline-flex items-center gap-1 text-sm font-extrabold text-white">
              <BatteryCharging className="h-4 w-4 text-emerald-300" />
              {device.battery}%
            </div>
            <div className="mt-0.5 text-[11px] font-bold text-emerald-200">
              {device.online ? 'Cloud Live' : 'Offline'}
            </div>
          </div>
        </div>

        {/* Frosted Translucent Live Location Readout */}
        <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-white/25 bg-white/15 px-3.5 py-2.5 text-xs backdrop-blur-md">
          <span className="flex min-w-0 items-center gap-2 font-semibold text-white">
            <MapPin className="h-4 w-4 shrink-0 text-emerald-300" />
            <span className="truncate">{device.locationLabel}</span>
          </span>
          <span
            className={`shrink-0 text-[11px] font-extrabold ${
              device.insideSafeZone ? 'text-emerald-200' : 'text-rose-200'
            }`}
          >
            {device.insideSafeZone ? 'Safe Zone' : 'Breach'}
          </span>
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

      {/* 2. SIGNATURE AIRDROID GLOSSY 3D QUICK FEATURE GRID */}
      <section className="crystal-panel rounded-[2rem] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-extrabold text-slate-900">
            Remote Monitoring &amp; Control
          </h2>
          <span className="text-[11px] font-semibold text-slate-500">
            Synced via {parentEmail}
          </span>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => onJumpToMirror(device.id)}
            className="crystal-tile flex flex-col items-start gap-2.5 rounded-2xl p-3.5 text-left"
          >
            <div className="airdroid-badge-sky flex h-11 w-11 items-center justify-center rounded-2xl">
              <MonitorPlay className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-slate-900">Screen Mirroring</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Watch phone live</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('map')}
            className="crystal-tile flex flex-col items-start gap-2.5 rounded-2xl p-3.5 text-left"
          >
            <div className="airdroid-badge-emerald flex h-11 w-11 items-center justify-center rounded-2xl">
              <Navigation className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-slate-900">Exact GPS Map</div>
              <div className="mt-0.5 text-[11px] text-slate-500">±{device.accuracy}m geofence</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('contacts')}
            className="crystal-tile flex flex-col items-start gap-2.5 rounded-2xl p-3.5 text-left"
          >
            <div className="airdroid-badge-indigo flex h-11 w-11 items-center justify-center rounded-2xl">
              <PhoneCall className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-slate-900">Calls &amp; SMS Logs</div>
              <div className="mt-0.5 text-[11px] text-slate-500">KidSafe &amp; audit</div>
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
              } flex h-11 w-11 items-center justify-center rounded-2xl`}
            >
              {device.screenLocked ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            </div>
            <div>
              <div className="text-xs font-extrabold text-slate-900">
                {device.screenLocked ? 'Unlock Phone' : 'Lock Phone'}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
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
            <div className="airdroid-badge-violet flex h-11 w-11 items-center justify-center rounded-2xl">
              <Headphones className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-extrabold text-slate-900">
                {device.ambientAudioActive ? 'Stop Listen' : 'One-Way Audio'}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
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
            <div className="airdroid-badge-amber flex h-11 w-11 items-center justify-center rounded-2xl">
              {device.alarmRinging ? (
                <BellOff className="h-5 w-5" />
              ) : (
                <Bell className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="text-xs font-extrabold text-slate-900">
                {device.alarmRinging ? 'Silence Alarm' : 'Ring Device'}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {device.alarmRinging ? 'Siren ringing now' : 'Find child phone'}
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* 3. REAL GOOGLE DRIVE AUTO-BACKUP VAULT */}
      <GoogleDriveVaultCard
        parentEmail={parentEmail}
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
          <h2 className="font-display text-sm font-extrabold text-slate-900">
            Instant Protection Mode
          </h2>
          <span className="font-mono-num text-[11px] font-semibold text-slate-500">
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
                  isActive ? preset.activeClass : 'crystal-tile text-slate-900'
                }`}
              >
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                    isActive ? 'bg-white/20 text-white' : preset.badgeClass
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                </div>
                <span className="mt-2.5 text-xs font-extrabold whitespace-nowrap">
                  {preset.label}
                </span>
                <span
                  className={`mt-0.5 text-[11px] ${
                    isActive ? 'text-white/90' : 'text-slate-500'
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
      <section className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="crystal-panel flex flex-col items-center justify-center rounded-3xl px-2.5 py-4 text-center">
          <CircularProgressRing
            percent={safetyScore}
            size={62}
            strokeWidth={6}
            tone={safetyScore >= 75 ? 'emerald' : safetyScore >= 50 ? 'amber' : 'rose'}
            sublabel="score"
          />
          <div className="mt-2.5 text-xs font-extrabold text-slate-900">Safety Health</div>
          <div className="font-mono-num mt-0.5 text-[10px] font-semibold text-slate-500">
            {deviceAlerts.length} open alerts
          </div>
        </div>

        <div className="crystal-panel flex flex-col items-center justify-center rounded-3xl px-2.5 py-4 text-center">
          <CircularProgressRing
            percent={screenPct}
            size={62}
            strokeWidth={6}
            tone={screenPct >= 90 ? 'rose' : 'sky'}
            sublabel="quota"
          />
          <div className="mt-2.5 text-xs font-extrabold text-slate-900">Screen Time</div>
          <div className="font-mono-num mt-0.5 text-[10px] font-semibold text-slate-500">
            {device.screenTimeUsedMin}m / {device.dailyScreenTimeLimitMin}m
          </div>
        </div>

        <div className="crystal-panel flex flex-col items-center justify-center rounded-3xl px-2.5 py-4 text-center">
          <CircularProgressRing
            percent={device.battery}
            size={62}
            strokeWidth={6}
            tone={device.battery <= 20 ? 'rose' : 'emerald'}
            sublabel={device.charging ? 'chg' : 'batt'}
          />
          <div className="mt-2.5 text-xs font-extrabold text-slate-900">Device Link</div>
          <div className="font-mono-num mt-0.5 text-[10px] font-semibold text-slate-500">
            {device.networkType} · ±{device.accuracy}m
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
                <div className="airdroid-badge-rose flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl">
                  <Siren className="h-5 w-5" />
                </div>
              ) : (
                <AppBrand3DIcon appName={latestUrgentAlert.appName} size="sm" />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                  <span className="truncate">{latestUrgentAlert.childName}</span>
                </div>
                <div className="font-mono-num text-[11px] font-semibold text-slate-600">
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

          <p className="mt-2.5 text-xs font-medium leading-relaxed text-slate-800">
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

      {/* 7. PARENT APP vs CHILD APP — GMAIL SYNC GUIDE */}
      <section className="crystal-panel rounded-[2rem] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-blue-600" />
            <h2 className="font-display text-sm font-extrabold text-slate-900">
              Parent App &amp; Child App — Same Gmail Sync
            </h2>
          </div>
          <span className="font-mono-num text-[11px] font-bold text-blue-600">
            {fleetSummary.online}/{fleetSummary.total} linked
          </span>
        </div>

        <div className="mt-3.5 space-y-2.5">
          <div className="crystal-tile flex flex-col gap-3 rounded-2xl p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-extrabold text-slate-900">
                  Child Shield App (/?mode=child · PIN 2468)
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Bacche ke phone par <code className="font-mono-num font-bold text-emerald-700">/?mode=child</code>{' '}
                kholein aur <strong>{parentEmail}</strong> se sign in karein — saare added children
                automatically load ho jayenge.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleCopyChildLink}
                className="crystal-btn-ice inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
              >
                {copiedChildLink ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-blue-600" />
                )}
                {copiedChildLink ? 'Copied' : 'Copy Link'}
              </button>
              <button
                type="button"
                onClick={onOpenStandaloneChild}
                className="crystal-btn-emerald inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap"
              >
                <Smartphone className="h-3.5 w-3.5" />
                Open Child App
              </button>
            </div>
          </div>

          <div className="crystal-tile flex flex-col gap-3 rounded-2xl p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-violet-500" />
                <span className="text-xs font-extrabold text-slate-900">
                  Native Android Studio Kotlin APK (/child-android)
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Real Android background service, OwnDroid Device Owner, Acutis Local VPN &amp; CST
                kiosk lock ke liye full Kotlin source ready hai.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('kotlin')}
              className="crystal-btn-ice inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap"
            >
              <Code2 className="h-3.5 w-3.5 text-violet-600" />
              Android Source
              <ExternalLink className="h-3 w-3 text-slate-400" />
            </button>
          </div>
        </div>
      </section>

      {/* 8. CLEAN CATEGORY BREAKDOWN TILES */}
      <section className="crystal-panel rounded-[2rem] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="font-display text-sm font-extrabold text-slate-900">
              App Usage Breakdown — {device.childName}
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Foreground app:{' '}
              <span className="font-bold text-blue-600">{device.activeApp}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('apps')}
            className="crystal-btn-ice inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
          >
            <Clock className="h-3.5 w-3.5 text-blue-600" />
            Limits
          </button>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {categoryBreakdown.map((item) => {
            const dot = CATEGORY_DOT[item.category] || 'bg-blue-500';
            return (
              <div key={item.category} className="crystal-tile rounded-2xl p-3.5">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <span className={`h-2 w-2 rounded-full ${dot}`} />
                    {item.category}
                  </span>
                  <span className="font-mono-num text-[11px] font-bold text-slate-500">
                    {item.percent}%
                  </span>
                </div>
                <div className="font-mono-num mt-2 text-lg font-extrabold text-slate-900">
                  {item.minutes}m
                </div>
                <div
                  className={`mt-0.5 text-[10px] font-bold ${
                    item.blockedCount > 0 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  {item.blockedCount > 0 ? `${item.blockedCount} blocked` : 'All allowed'}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 9. QUICK APP BLOCKER LIST */}
      <section className="crystal-panel rounded-[2rem] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 className="font-display text-sm font-extrabold text-slate-900">Quick App Blocker</h2>
          <button
            type="button"
            onClick={() => onNavigate('apps')}
            className="text-xs font-bold text-blue-600 transition hover:text-blue-700"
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
                  <div className="truncate text-xs font-extrabold text-slate-900">
                    {app.appName}
                  </div>
                  <div className="font-mono-num text-[11px] text-slate-500">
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
