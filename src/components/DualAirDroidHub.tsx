import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Database,
  ExternalLink,
  Lock,
  MapPin,
  MonitorPlay,
  Navigation,
  PhoneCall,
  Pin,
  Plus,
  Send,
  Shield,
  ShieldAlert,
  Smartphone,
  Unlock,
  Users,
  Wifi,
} from 'lucide-react';
import type {
  FleetDevice,
  NotificationAlert,
  ParentCommandType,
} from '../shared/types';
import { AppBrand3DIcon } from './AppBrand3DIcon';
import { CircularProgressRing } from './CircularProgressRing';

interface DualAirDroidHubProps {
  devices: FleetDevice[];
  alerts: NotificationAlert[];
  selectedDeviceId: string;
  onSelectDevice: (deviceId: string) => void;
  onNavigate: (
    section: 'dual' | 'fleet' | 'map' | 'mirror' | 'apps' | 'contacts' | 'kotlin'
  ) => void;
  onJumpToMirror: (deviceId: string) => void;
  onSendCommand: (deviceId: string, command: ParentCommandType) => Promise<unknown>;
  onEmitTelemetry: (payload: {
    deviceId: string;
    lat?: number;
    lng?: number;
    battery?: number;
    networkType?: FleetDevice['networkType'];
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
    patch: { blocked?: boolean }
  ) => Promise<unknown>;
  onAckAlert?: (alertId: string) => void;
  onOpenAlertsSheet?: () => void;
  onOpenChildPickerSheet?: () => void;
  onOpenAddChild: () => void;
  onOpenStandaloneChild: () => void;
  onDownloadWhatsAppDb?: (
    deviceId: string,
    childName: string,
    mode: 'download' | 'share'
  ) => Promise<unknown>;
}

const PIN_ANDROID_PERMISSIONS = [
  { key: 'accessibility', label: 'Accessibility Service', detail: 'App & browser supervision' },
  { key: 'notifications', label: 'Notification Listener', detail: 'WhatsApp / Snap keyword scan' },
  { key: 'usage', label: 'Usage Access Stats', detail: 'Daily screen time tracking' },
  { key: 'admin', label: 'Device Admin Lock', detail: 'Anti-uninstall PIN protection' },
  { key: 'gps', label: 'Background GPS', detail: 'School geofence tracking' },
];

export const DualAirDroidHub: React.FC<DualAirDroidHubProps> = ({
  devices,
  alerts,
  selectedDeviceId,
  onSelectDevice,
  onNavigate,
  onJumpToMirror,
  onSendCommand,
  onEmitTelemetry,
  onIngestAlert,
  onToggleAppRule,
  onAckAlert,
  onOpenAlertsSheet,
  onOpenChildPickerSheet,
  onOpenAddChild,
  onOpenStandaloneChild,
  onDownloadWhatsAppDb,
}) => {
  const device = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) || devices[0],
    [devices, selectedDeviceId]
  );

  const [blockedOverlayApp, setBlockedOverlayApp] = useState<string | null>(null);
  const [pinLockedScreen, setPinLockedScreen] = useState(true);
  const [testSnippet, setTestSnippet] = useState(
    'Meet at the drop point with the package — cash only'
  );

  if (!device) return null;

  const deviceAlerts = alerts.filter((a) => a.deviceId === device.id && !a.acknowledged);
  const latestUrgentAlert =
    deviceAlerts[0] || alerts.find((a) => !a.acknowledged) || alerts[0];
  const screenPct = Math.min(
    100,
    Math.round((device.screenTimeUsedMin / Math.max(1, device.dailyScreenTimeLimitMin)) * 100)
  );

  const handleChildTapApp = (appName: string, isBlocked: boolean) => {
    if (isBlocked) {
      setBlockedOverlayApp(appName);
    } else {
      onEmitTelemetry({ deviceId: device.id, activeApp: appName });
    }
  };

  return (
    <div className="space-y-4 md:space-y-5">
      {/* ==================== VERTICAL MOBILE NATIVE VIEW (< md) ==================== */}
      <div className="space-y-3.5 md:hidden">
        {/* Vertical Child Status Hero Card */}
        <div className="rounded-3xl bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 p-4 text-white shadow-lg shadow-sky-500/20">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <img
                src={device.avatarUrl}
                alt={device.childName}
                className="h-12 w-12 shrink-0 rounded-2xl border-2 border-white/80 object-cover"
              />
              <div className="min-w-0">
                <div className="truncate font-display text-base font-extrabold leading-tight">
                  {device.childName}
                </div>
                <div className="font-mono-num mt-0.5 truncate text-[11px] text-sky-100">
                  {device.deviceModel} · {device.networkType} · ±{device.accuracy}m
                </div>
              </div>
            </div>

            <div className="shrink-0 text-right">
              <div className="font-mono-num inline-flex items-center gap-1 text-sm font-extrabold">
                <BatteryCharging className="h-4 w-4" />
                {device.battery}%
              </div>
              <div className="text-[11px] font-medium text-sky-100">
                {device.online ? 'Online Live' : 'Offline'}
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-white/15 px-3 py-2 text-xs backdrop-blur-sm">
            <span className="flex min-w-0 items-center gap-1.5 truncate font-medium">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-200" />
              <span className="truncate">{device.locationLabel}</span>
            </span>
            <span
              className={`shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                device.insideSafeZone
                  ? 'bg-emerald-400/25 text-emerald-50'
                  : 'bg-rose-500/80 text-white'
              }`}
            >
              {device.insideSafeZone ? 'Safe Zone' : 'Breach'}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenChildPickerSheet}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/20 px-3 text-xs font-bold text-white backdrop-blur-sm active:scale-[0.98]"
            >
              <Users className="h-3.5 w-3.5 shrink-0" />
              Switch Child ({devices.length})
            </button>
            <button
              type="button"
              onClick={onOpenAddChild}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-xs font-extrabold text-sky-700 shadow-sm active:scale-[0.98]"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              Add Child
            </button>
          </div>
        </div>

        {/* Today's Event Card with Vertical SVG Ring (NO linear horizontal bar) */}
        <div className="crystal-panel flex items-center justify-between gap-3 rounded-3xl p-4">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-extrabold text-slate-900">Today&apos;s Event</div>
            <div className="font-mono-num mt-0.5 text-lg font-extrabold text-sky-700">
              {device.screenTimeUsedMin}m{' '}
              <span className="text-xs font-semibold text-slate-500">
                / {device.dailyScreenTimeLimitMin}m limit
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-600">
              <span>Active: {device.activeApp}</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onOpenAlertsSheet}
                className="font-bold text-rose-600 underline decoration-rose-300 underline-offset-2"
              >
                {deviceAlerts.length} open alerts
              </button>
            </div>
          </div>

          <CircularProgressRing
            percent={screenPct}
            size={68}
            strokeWidth={7}
            tone={screenPct >= 90 ? 'rose' : 'sky'}
            sublabel="used"
          />
        </div>

        {/* 2x2 Primary Thumb-Zone Quick Controls */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onJumpToMirror(device.id)}
            className="crystal-btn-primary flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-3 text-xs font-bold"
          >
            <MonitorPlay className="h-4 w-4 shrink-0" />
            Screen Mirror
          </button>

          <button
            type="button"
            onClick={() =>
              onSendCommand(device.id, device.screenLocked ? 'UNLOCK_DEVICE' : 'LOCK_DEVICE')
            }
            aria-label={`Parent phone lock toggle ${device.childName}`}
            className={`${
              device.screenLocked ? 'crystal-btn-emerald' : 'crystal-btn-rose'
            } flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-3 text-xs font-bold`}
          >
            {device.screenLocked ? (
              <Unlock className="h-4 w-4 shrink-0" />
            ) : (
              <Lock className="h-4 w-4 shrink-0" />
            )}
            {device.screenLocked ? 'Unlock Phone' : 'Lock Phone'}
          </button>

          <button
            type="button"
            onClick={() =>
              onSendCommand(device.id, device.alarmRinging ? 'STOP_ALARM' : 'RING_ALARM')
            }
            className={`${
              device.alarmRinging ? 'crystal-btn-amber' : 'crystal-btn-ice'
            } flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-3 text-xs font-bold`}
          >
            {device.alarmRinging ? (
              <BellOff className="h-4 w-4 shrink-0" />
            ) : (
              <Bell className="h-4 w-4 shrink-0 text-amber-600" />
            )}
            {device.alarmRinging ? 'Silence Alarm' : 'Ring Device'}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('map')}
            className="crystal-btn-emerald flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-3 text-xs font-bold"
          >
            <Navigation className="h-4 w-4 shrink-0" />
            Exact GPS
          </button>
        </div>

        {/* Urgent Social / Geofence Alert Preview on Mobile Home */}
        {latestUrgentAlert && (
          <div
            className={`rounded-3xl border p-3.5 ${
              latestUrgentAlert.severity === 'CRITICAL'
                ? 'crystal-chip-rose'
                : 'crystal-chip-amber'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <AppBrand3DIcon appName={latestUrgentAlert.appName} size="sm" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                    <span className="truncate">{latestUrgentAlert.childName}</span>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-600">
                    {latestUrgentAlert.appName} · {latestUrgentAlert.severity}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenAlertsSheet}
                className="crystal-btn-ice shrink-0 rounded-xl px-2.5 py-1 text-[11px] font-bold text-sky-800"
              >
                All Alerts
              </button>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-800">
              {latestUrgentAlert.snippet}
            </p>

            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onJumpToMirror(latestUrgentAlert.deviceId)}
                className="crystal-btn-primary inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
              >
                <MonitorPlay className="h-3.5 w-3.5" />
                Jump to Screen
              </button>
              {!latestUrgentAlert.acknowledged && onAckAlert && (
                <button
                  type="button"
                  onClick={() => onAckAlert(latestUrgentAlert.id)}
                  className="crystal-btn-ice inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl px-3 text-xs font-semibold"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Ack
                </button>
              )}
            </div>
          </div>
        )}

        {/* Quick App Controls (Vertical Mobile List with 3D Icons & Circular Usage Rings) */}
        <div className="crystal-panel rounded-3xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-extrabold text-slate-900">
              Quick App Blocker
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('apps')}
              className="text-xs font-bold text-sky-700"
            >
              All Apps
            </button>
          </div>

          <div className="space-y-2.5">
            {device.apps.slice(0, 4).map((app) => {
              const pct = Math.min(
                100,
                Math.round((app.minutesUsedToday / Math.max(1, app.dailyLimitMinutes)) * 100)
              );
              return (
                <div
                  key={app.id}
                  className="crystal-tile flex items-center justify-between gap-2.5 rounded-2xl p-2.5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <AppBrand3DIcon appName={app.appName} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-slate-900">
                        {app.appName}
                      </div>
                      <div className="font-mono-num text-[11px] text-slate-500">
                        {app.minutesUsedToday}m / {app.dailyLimitMinutes}m
                      </div>
                    </div>
                  </div>

                  <CircularProgressRing
                    percent={pct}
                    size={38}
                    strokeWidth={4}
                    tone={app.blocked || pct >= 100 ? 'rose' : 'sky'}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      onToggleAppRule(device.id, app.id, { blocked: !app.blocked })
                    }
                    aria-label={`Mobile quick toggle ${app.appName}`}
                    className={`min-h-[40px] min-w-[74px] shrink-0 rounded-xl px-3 text-xs font-bold ${
                      app.blocked ? 'crystal-btn-rose' : 'crystal-btn-emerald'
                    }`}
                  >
                    {app.blocked ? 'Blocked' : 'Active'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Vertical Navigation Links for Secondary Modules */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('contacts')}
            className="crystal-tile flex min-h-[52px] items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left"
          >
            <span className="crystal-btn-ice flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
              <PhoneCall className="h-4 w-4 text-emerald-600" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-slate-900">Contacts &amp; Calls</div>
              <div className="truncate text-[10px] text-slate-500">
                {device.contacts.length} saved · {device.callLogs.length} calls
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenStandaloneChild}
            className="crystal-tile flex min-h-[52px] items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left"
          >
            <span className="crystal-btn-emerald flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
              <Smartphone className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-slate-900">Child Phone App</div>
              <div className="truncate text-[10px] font-semibold text-emerald-700">
                Open /?mode=child
              </div>
            </div>
          </button>
        </div>

        {/* WhatsApp .db Monitoring & Send Card on Mobile Home */}
        {onDownloadWhatsAppDb && (
          <div className="crystal-panel rounded-3xl p-4">
            <div className="flex items-center gap-3">
              <AppBrand3DIcon appName="WhatsApp" size="sm" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-slate-900">
                  WhatsApp Safety Audit (.db)
                </div>
                <div className="text-[11px] text-slate-600">
                  Download or send SQLite .db logs from {device.childName}&apos;s phone
                </div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onDownloadWhatsAppDb(device.id, device.childName, 'download')}
                className="crystal-btn-emerald flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold"
              >
                <Database className="h-3.5 w-3.5 shrink-0" />
                Download .db
              </button>
              <button
                type="button"
                onClick={() => onDownloadWhatsAppDb(device.id, device.childName, 'share')}
                className="crystal-btn-primary flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold"
              >
                <Send className="h-3.5 w-3.5 shrink-0" />
                Send .db
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ==================== DESKTOP DUAL STUDIO VIEW (md+) ==================== */}
      <div className="hidden space-y-5 md:block">
        {/* Top AirDroid Control Header & Quick Crystal Tiles */}
        <div className="crystal-panel rounded-3xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-sky-200/70 pb-4">
            <div>
              <h1 className="font-display text-xl font-extrabold text-slate-900 sm:text-2xl">
                AirDroid Parental Control &amp; Pin Android Studio
              </h1>
              <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
                Live side-by-side preview of the Parent Mobile UI and Child Pin Android App synced via Socket.io
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Switch active child profile"
                value={device.id}
                onChange={(e) => onSelectDevice(e.target.value)}
                className="crystal-btn-ice h-10 rounded-xl pl-3 pr-8 text-xs font-semibold"
              >
                {devices.slice(0, 40).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.childName} ({d.id})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={onOpenAddChild}
                className="crystal-btn-emerald inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Child &amp; Child App
              </button>

              <button
                type="button"
                onClick={onOpenStandaloneChild}
                className="crystal-btn-ice inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-sky-800 whitespace-nowrap shrink-0"
              >
                <ExternalLink className="h-3.5 w-3.5 text-sky-600" />
                Separate Child App
              </button>

              <button
                type="button"
                onClick={() => onNavigate('fleet')}
                className="crystal-btn-primary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <Users className="h-3.5 w-3.5" />
                All {devices.length} Profiles
              </button>
            </div>
          </div>

          {/* 6 Crystal 3D Quick-Access Feature Tiles */}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <button
              type="button"
              onClick={() => onJumpToMirror(device.id)}
              className="crystal-tile flex flex-col items-start rounded-2xl p-3.5 text-left"
            >
              <span className="crystal-btn-primary flex h-9 w-9 items-center justify-center rounded-xl">
                <MonitorPlay className="h-4 w-4" />
              </span>
              <span className="mt-2.5 text-xs font-bold text-slate-900">Screen Mirror</span>
              <span className="text-[11px] text-slate-500">Live 2x2 Cast</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onSendCommand(device.id, device.screenLocked ? 'UNLOCK_DEVICE' : 'LOCK_DEVICE')
              }
              className="crystal-tile flex flex-col items-start rounded-2xl p-3.5 text-left"
            >
              <span
                className={`${
                  device.screenLocked ? 'crystal-btn-rose' : 'crystal-btn-ice'
                } flex h-9 w-9 items-center justify-center rounded-xl`}
              >
                {device.screenLocked ? (
                  <Unlock className="h-4 w-4" />
                ) : (
                  <Lock className="h-4 w-4 text-sky-700" />
                )}
              </span>
              <span className="mt-2.5 text-xs font-bold text-slate-900">
                {device.screenLocked ? 'Unlock Child' : 'Lock Child'}
              </span>
              <span className="text-[11px] text-slate-500">Socket ACK</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onSendCommand(device.id, device.alarmRinging ? 'STOP_ALARM' : 'RING_ALARM')
              }
              className="crystal-tile flex flex-col items-start rounded-2xl p-3.5 text-left"
            >
              <span
                className={`${
                  device.alarmRinging ? 'crystal-btn-amber' : 'crystal-btn-ice'
                } flex h-9 w-9 items-center justify-center rounded-xl`}
              >
                {device.alarmRinging ? (
                  <BellOff className="h-4 w-4" />
                ) : (
                  <Bell className="h-4 w-4 text-amber-600" />
                )}
              </span>
              <span className="mt-2.5 text-xs font-bold text-slate-900">
                {device.alarmRinging ? 'Stop Ring' : 'Ring Alarm'}
              </span>
              <span className="text-[11px] text-slate-500">Find Phone</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="crystal-tile flex flex-col items-start rounded-2xl p-3.5 text-left"
            >
              <span className="crystal-btn-emerald flex h-9 w-9 items-center justify-center rounded-xl">
                <Navigation className="h-4 w-4" />
              </span>
              <span className="mt-2.5 text-xs font-bold text-slate-900">School GPS</span>
              <span className="text-[11px] text-slate-500">Geofences</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('apps')}
              className="crystal-tile flex flex-col items-start rounded-2xl p-3.5 text-left"
            >
              <span className="crystal-btn-ice flex h-9 w-9 items-center justify-center rounded-xl">
                <Clock className="h-4 w-4 text-indigo-600" />
              </span>
              <span className="mt-2.5 text-xs font-bold text-slate-900">App Limits</span>
              <span className="text-[11px] text-slate-500">Block &amp; Time</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('contacts')}
              className="crystal-tile flex flex-col items-start rounded-2xl p-3.5 text-left"
            >
              <span className="crystal-btn-ice flex h-9 w-9 items-center justify-center rounded-xl">
                <PhoneCall className="h-4 w-4 text-emerald-600" />
              </span>
              <span className="mt-2.5 text-xs font-bold text-slate-900">Contacts</span>
              <span className="text-[11px] text-slate-500">Call &amp; Watch</span>
            </button>
          </div>
        </div>

        {/* SIDE-BY-SIDE DUAL PHONE UI: AirDroid Parent App + Child Pin Android App */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* LEFT PHONE: AirDroid Parent App Mobile UI */}
          <div className="crystal-panel flex flex-col items-center rounded-3xl p-5">
            <div className="mb-3 flex w-full items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-base font-extrabold text-slate-900">
                  1. AirDroid Parent App (Mobile UI)
                </h2>
                <p className="text-xs text-slate-500">
                  What the parent sees and controls on their Android phone
                </p>
              </div>
              <span className="text-xs font-semibold text-sky-700 whitespace-nowrap shrink-0">
                Parent View
              </span>
            </div>

            <div className="crystal-phone-shell w-full max-w-[380px] overflow-hidden rounded-[2.2rem] p-4">
              {/* Phone Status & AirDroid Header */}
              <div className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 p-3.5 text-white shadow-md">
                <div className="flex items-center gap-2.5">
                  <img
                    src={device.avatarUrl}
                    alt={device.childName}
                    className="h-10 w-10 rounded-xl border-2 border-white/80 object-cover"
                  />
                  <div>
                    <div className="text-sm font-bold leading-tight">{device.childName}</div>
                    <div className="font-mono-num text-[11px] text-sky-100">
                      {device.deviceModel} · {device.networkType}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono-num flex items-center justify-end gap-1 text-xs font-bold">
                    <BatteryCharging className="h-3.5 w-3.5" />
                    {device.battery}%
                  </div>
                  <div className="text-[10px] text-sky-100">
                    {device.online ? 'Online Live' : 'Offline'}
                  </div>
                </div>
              </div>

              {/* Today's Event Card with Circular Ring */}
              <div className="crystal-tile mt-3 flex items-center justify-between gap-3 rounded-2xl p-3.5">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900">Today&apos;s Event</div>
                  <div className="font-mono-num mt-0.5 text-sm font-extrabold text-sky-700">
                    {device.screenTimeUsedMin}m / {device.dailyScreenTimeLimitMin}m
                  </div>
                  <div className="mt-1.5 text-[11px] text-slate-600">
                    Active: {device.activeApp} · {deviceAlerts.length} alerts
                  </div>
                </div>
                <CircularProgressRing
                  percent={screenPct}
                  size={54}
                  strokeWidth={6}
                  tone={screenPct >= 90 ? 'rose' : 'sky'}
                />
              </div>

              {/* Parent Phone Crystal Quick Controls */}
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onJumpToMirror(device.id)}
                  className="crystal-btn-primary flex h-11 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold"
                >
                  <MonitorPlay className="h-4 w-4" />
                  Screen Mirror
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendCommand(device.id, device.screenLocked ? 'UNLOCK_DEVICE' : 'LOCK_DEVICE')
                  }
                  aria-label={`Parent phone lock toggle ${device.childName}`}
                  className={`${
                    device.screenLocked ? 'crystal-btn-emerald' : 'crystal-btn-rose'
                  } flex h-11 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold`}
                >
                  {device.screenLocked ? (
                    <Unlock className="h-4 w-4" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                  {device.screenLocked ? 'Unlock Phone' : 'Lock Phone'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendCommand(device.id, device.alarmRinging ? 'STOP_ALARM' : 'RING_ALARM')
                  }
                  className="crystal-btn-ice flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold"
                >
                  <Bell className="h-3.5 w-3.5 text-amber-600" />
                  {device.alarmRinging ? 'Silence Alarm' : 'Ring Device'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('map')}
                  className="crystal-btn-ice flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold"
                >
                  <Navigation className="h-3.5 w-3.5 text-sky-600" />
                  Locate &amp; Track
                </button>
              </div>

              {/* Live Location & App Blocker Quick Switches */}
              <div className="crystal-tile mt-3 rounded-2xl p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                    {device.locationLabel}
                  </span>
                  <span
                    className={`text-[11px] font-bold ${
                      device.insideSafeZone ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {device.insideSafeZone ? 'Safe Zone' : 'Breach'}
                  </span>
                </div>

                <div className="mt-2.5 space-y-2 border-t border-sky-100 pt-2.5">
                  {device.apps.slice(0, 4).map((app) => (
                    <div
                      key={app.id}
                      className="group flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <AppBrand3DIcon appName={app.appName} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate font-bold text-slate-900">{app.appName}</div>
                          <div className="font-mono-num text-[10px] text-slate-500">
                            {app.minutesUsedToday}m today
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onToggleAppRule(device.id, app.id, { blocked: !app.blocked })
                        }
                        aria-label={`Parent quick toggle ${app.appName}`}
                        className={`h-8 min-w-[74px] rounded-xl px-2.5 text-[11px] font-bold transition ${
                          app.blocked ? 'crystal-btn-rose' : 'crystal-btn-emerald'
                        }`}
                      >
                        {app.blocked ? 'Blocked' : 'Active'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT PHONE: AirDroid Kids / Pin Android (Child Mobile UI) */}
          <div className="crystal-panel flex flex-col items-center rounded-3xl p-5">
            <div className="mb-3 flex w-full items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-base font-extrabold text-slate-900">
                  2. Child Android &amp; Pin Android UI
                </h2>
                <p className="text-xs text-slate-500">
                  Live child phone screen, Pin permissions &amp; real-time lock/block enforcement
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('kotlin')}
                className="crystal-btn-ice rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0"
              >
                Kotlin Source
              </button>
            </div>

            <div className="crystal-phone-shell relative w-full max-w-[380px] overflow-hidden rounded-[2.2rem] p-4">
              {/* Persistent Transparent Protection Banner */}
              <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-300/80 bg-gradient-to-r from-emerald-50 to-teal-50 p-3 shadow-sm">
                <div className="crystal-btn-emerald flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                  <Shield className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-emerald-950">
                    Device Protected by GuardianShield
                  </div>
                  <div className="truncate text-[11px] text-emerald-700">
                    AirDroid Kids Service · Pin Android Locked
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPinLockedScreen((v) => !v)}
                  className="crystal-btn-ice inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-sky-800"
                >
                  <Pin className="h-3 w-3" />
                  {pinLockedScreen ? 'Pinned' : 'Pin'}
                </button>
              </div>

              {/* Alarm Ringing Banner */}
              {device.alarmRinging && (
                <div className="mt-2.5 flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                  <span className="flex items-center gap-1.5">
                    <Bell className="h-4 w-4 text-amber-600" />
                    Find-Device Alarm Ringing!
                  </span>
                  <button
                    type="button"
                    onClick={() => onSendCommand(device.id, 'STOP_ALARM')}
                    className="crystal-btn-amber rounded-lg px-2.5 py-1 text-[11px]"
                  >
                    Silence
                  </button>
                </div>
              )}

              {/* Pin Android Permissions Checklist */}
              <div className="crystal-tile mt-3 rounded-2xl p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">
                    Pin Android Permissions Wizard
                  </span>
                  <span className="font-mono-num text-[11px] font-semibold text-emerald-700">
                    5/5 Active
                  </span>
                </div>
                <div className="space-y-1.5">
                  {PIN_ANDROID_PERMISSIONS.map((perm) => (
                    <div
                      key={perm.key}
                      className="flex items-center justify-between rounded-xl bg-white/80 px-2.5 py-1.5 text-[11px]"
                    >
                      <div>
                        <span className="font-semibold text-slate-800">{perm.label}</span>
                        <span className="ml-1.5 text-slate-500">· {perm.detail}</span>
                      </div>
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Child Installed Apps Launcher */}
              <div className="mt-3">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>Child App Launcher (Tap to test block)</span>
                  <span className="flex items-center gap-1 text-sky-700">
                    <Wifi className="h-3 w-3" /> {device.networkType}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {device.apps.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => handleChildTapApp(app.appName, app.blocked)}
                      className={`group flex flex-col items-center justify-center rounded-2xl px-2 py-2.5 text-center text-[11px] font-semibold transition ${
                        app.blocked ? 'crystal-chip-rose' : 'crystal-tile text-slate-800'
                      }`}
                    >
                      <AppBrand3DIcon appName={app.appName} size="sm" />
                      <span className="mt-1.5 w-full truncate font-bold text-slate-900">
                        {app.appName}
                      </span>
                      <span
                        className={`mt-0.5 text-[9px] font-bold ${
                          app.blocked ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {app.blocked ? 'Blocked' : `${app.minutesUsedToday}m`}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Child -> Parent Live Simulator Triggers */}
              <div className="mt-3 space-y-2 border-t border-sky-200/70 pt-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onEmitTelemetry({
                        deviceId: device.id,
                        lat: 28.6139,
                        lng: 77.209,
                        locationLabel: 'Central Public School Campus',
                      })
                    }
                    className="crystal-btn-emerald h-8 rounded-xl text-[11px] font-semibold"
                  >
                    Arrive at School
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onEmitTelemetry({
                        deviceId: device.id,
                        lat: 28.6365,
                        lng: 77.2412,
                        locationLabel: 'Old Freight Yard (Restricted)',
                      })
                    }
                    className="crystal-btn-rose h-8 rounded-xl text-[11px] font-semibold"
                  >
                    Restricted Breach
                  </button>
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={testSnippet}
                    onChange={(e) => setTestSnippet(e.target.value)}
                    aria-label="Test child social message"
                    className="h-8 flex-1 rounded-xl border border-sky-200 bg-white/90 px-2.5 text-[11px] text-slate-800 focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onIngestAlert({
                        deviceId: device.id,
                        appName: 'Snapchat',
                        sender: 'Unknown Peer',
                        snippet: testSnippet,
                      })
                    }
                    className="crystal-btn-primary inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-semibold"
                  >
                    <Send className="h-3 w-3" />
                    Alert
                  </button>
                </div>
              </div>

              {/* Remote Lock Crystal Overlay on Child Phone */}
              {device.screenLocked && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-sky-50/95 p-6 text-center backdrop-blur-xl">
                  <div className="crystal-btn-rose flex h-14 w-14 items-center justify-center rounded-2xl">
                    <Lock className="h-7 w-7" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-extrabold text-slate-900">
                    Device Locked by Parent
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600">
                    AirDroid Kids Pin Android enforced DevicePolicyManager.lockNow() via Socket.io ACK.
                  </p>
                  <button
                    type="button"
                    onClick={() => onSendCommand(device.id, 'UNLOCK_DEVICE')}
                    className="crystal-btn-primary mt-4 rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    Unlock from Parent App
                  </button>
                </div>
              )}

              {/* Blocked App Overlay on Child Phone */}
              {blockedOverlayApp && !device.screenLocked && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-sky-50/95 p-6 text-center backdrop-blur-xl">
                  <div className="crystal-btn-amber flex h-12 w-12 items-center justify-center rounded-2xl">
                    <AlertTriangle className="h-6 w-6" />
                  </div>
                  <h3 className="mt-3 font-display text-base font-extrabold text-slate-900">
                    Time Limit Reached
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    {blockedOverlayApp} is blocked by GuardianShield Parent Policy.
                  </p>
                  <button
                    type="button"
                    onClick={() => setBlockedOverlayApp(null)}
                    className="crystal-btn-primary mt-4 rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    Return to Home Screen
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
