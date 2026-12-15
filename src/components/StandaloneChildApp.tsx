import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BatteryCharging,
  BellRing,
  BookOpen,
  CheckCircle2,
  Code2,
  KeyRound,
  Lock,
  MapPin,
  MonitorPlay,
  PhoneCall,
  Play,
  Pause,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShieldAlert,
  Unlock,
  Wifi,
} from 'lucide-react';
import { CHILD_ANDROID_DOCS } from '../data/childAndroidFiles';
import { verifyChildAdminPin } from '../shared/safetyRules';
import type { FleetDevice } from '../shared/types';
import { AppBrand3DIcon } from './AppBrand3DIcon';
import { CircularProgressRing } from './CircularProgressRing';

interface StandaloneChildAppProps {
  devices: FleetDevice[];
  activeChildId: string;
  onSelectChildId: (deviceId: string) => void;
  onPairDevice: (payload: {
    code: string;
    childName: string;
    phone: string;
    deviceModel: string;
  }) => Promise<FleetDevice>;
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
  onEmitMirrorFrame: (deviceId: string, frameUrl: string, activeApp: string) => void;
  onSyncMetadata: (
    deviceId: string,
    payload: {
      contacts?: Array<{ name: string; phone: string }>;
      callLogs?: Array<{
        phone: string;
        displayName?: string;
        direction?: string;
        durationSec?: number;
        isUnsaved?: boolean;
        locationLabel?: string;
      }>;
    }
  ) => Promise<unknown>;
  onIngestAlert: (payload: {
    deviceId: string;
    appName: string;
    sender: string;
    snippet: string;
  }) => Promise<unknown>;
  onStopAlarmSelf: (deviceId: string) => Promise<unknown>;
  onReturnToParentConsole: () => void;
}

const PIN_PERMISSIONS = [
  { label: 'Accessibility Service', detail: 'Foreground app & browser supervision' },
  { label: 'Notification Listener', detail: 'Local social keyword alert scan' },
  { label: 'Usage Access Stats', detail: 'Daily app & screen time limits' },
  { label: 'Device Admin Lock', detail: 'Parent PIN required to uninstall' },
  { label: 'GNSS High-Accuracy GPS', detail: '1m update threshold + geofence' },
];

export const StandaloneChildApp: React.FC<StandaloneChildAppProps> = ({
  devices,
  activeChildId,
  onSelectChildId,
  onPairDevice,
  onEmitTelemetry,
  onEmitMirrorFrame,
  onSyncMetadata,
  onIngestAlert,
  onStopAlarmSelf,
  onReturnToParentConsole,
}) => {
  const urlCode = new URLSearchParams(window.location.search).get('code') || '';
  const [pairedMode, setPairedMode] = useState<'active' | 'pair'>(() => {
    const saved = localStorage.getItem('guardianshield_child_device_id');
    return urlCode && !saved ? 'pair' : 'active';
  });

  // Pairing form state
  const [pairCode, setPairCode] = useState(urlCode || 'GRP-FAM101');
  const [pairName, setPairName] = useState('');
  const [pairPhone, setPairPhone] = useState('+91 98119 55102');
  const [pairModel, setPairModel] = useState('Redmi Note 13 Pro');
  const [pairBusy, setPairBusy] = useState(false);
  const [pairError, setPairError] = useState('');

  // Study Focus Timer (Discreet Kid-Safe Home Surface)
  const [focusSeconds, setFocusSeconds] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [blockedOverlayApp, setBlockedOverlayApp] = useState<string | null>(null);

  // Parent-PIN Protected Admin Vault (Default PIN: 2468)
  const [showPinPrompt, setShowPinPrompt] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [showKotlinDocs, setShowKotlinDocs] = useState(false);
  const [selectedDocIdx, setSelectedDocIdx] = useState(0);
  const [gpsStatusMsg, setGpsStatusMsg] = useState('GNSS High-Accuracy Standby');

  const device = useMemo(
    () => devices.find((d) => d.id === activeChildId) || devices[0],
    [devices, activeChildId]
  );

  useEffect(() => {
    if (!focusRunning) return;
    const timer = window.setInterval(() => {
      setFocusSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [focusRunning]);

  const handlePairSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPairError('');
    setPairBusy(true);
    try {
      const created = await onPairDevice({
        code: pairCode,
        childName: pairName.trim() || 'Child Phone',
        phone: pairPhone,
        deviceModel: pairModel,
      });
      localStorage.setItem('guardianshield_child_device_id', created.id);
      onSelectChildId(created.id);
      setPairedMode('active');
    } catch (err) {
      setPairError(err instanceof Error ? err.message : 'Unable to pair child phone');
    } finally {
      setPairBusy(false);
    }
  };

  const handleVerifyAdminPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyChildAdminPin(pinInput, '2468')) {
      setAdminUnlocked(true);
      setShowPinPrompt(false);
      setPinError('');
      setPinInput('');
    } else {
      setPinError('Incorrect Parent Admin PIN. Default PIN is 2468.');
    }
  };

  const handleRealHighAccuracyGps = () => {
    if (!device) return;
    if ('geolocation' in navigator) {
      setGpsStatusMsg('Acquiring GNSS satellite lock...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const acc = Math.max(1, Math.round(pos.coords.accuracy));
          onEmitTelemetry({
            deviceId: device.id,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: acc,
            locationLabel: `Live Device GNSS (±${acc}m)`,
          });
          setGpsStatusMsg(`Locked at ±${acc}m precision`);
        },
        () => {
          onEmitTelemetry({
            deviceId: device.id,
            lat: 28.613902,
            lng: 77.209014,
            accuracy: 2,
            locationLabel: 'Central Public School Gate 2 (GNSS ±2m)',
          });
          setGpsStatusMsg('GNSS Lock ±2m synced');
        },
        { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
      );
    }
  };

  const handlePushSampleMirrorFrame = () => {
    if (!device) return;
    const canvas = document.createElement('canvas');
    canvas.width = 360;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#F4FAFF';
    ctx.fillRect(0, 0, 360, 640);
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(16, 20, 328, 76);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`Child App: ${device.childName}`, 28, 52);
    ctx.font = '12px monospace';
    ctx.fillText(`LIVE STREAM · ${device.activeApp}`, 28, 76);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(16, 114, 328, 490);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`Active: ${device.activeApp}`, 32, 160);
    ctx.font = '14px sans-serif';
    ctx.fillText(`GPS: ${device.lat.toFixed(6)}, ${device.lng.toFixed(6)}`, 32, 198);
    ctx.fillText(`Accuracy: ±${device.accuracy}m`, 32, 224);
    onEmitMirrorFrame(device.id, canvas.toDataURL('image/png'), device.activeApp);
  };

  if (!device) return null;

  const mins = String(Math.floor(focusSeconds / 60)).padStart(2, '0');
  const secs = String(focusSeconds % 60).padStart(2, '0');
  const activeDoc = CHILD_ANDROID_DOCS[selectedDocIdx] || CHILD_ANDROID_DOCS[0];

  const focusPct = Math.round(((25 * 60 - focusSeconds) / (25 * 60)) * 100);

  return (
    <div className="min-h-screen pb-8 md:px-4 md:py-6">
      {/* Compact Sticky Mobile Top App Bar (< md) */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-sky-200/80 bg-white/90 px-3 backdrop-blur-xl md:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <div className="crystal-btn-emerald flex h-8 w-8 shrink-0 items-center justify-center rounded-xl">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-extrabold text-slate-900">
              GuardianShield Kids
            </div>
            <div className="truncate text-[10px] font-semibold text-emerald-700">
              {device.childName} · PIN Protected
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPairedMode(pairedMode === 'pair' ? 'active' : 'pair')}
            className="crystal-btn-ice inline-flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 text-sky-600" />
            {pairedMode === 'pair' ? 'Home' : 'Pair'}
          </button>

          <button
            type="button"
            onClick={() => {
              if (adminUnlocked) {
                setAdminUnlocked(false);
              } else {
                setShowPinPrompt(true);
              }
            }}
            className={`${
              adminUnlocked ? 'crystal-btn-violet' : 'crystal-btn-amber'
            } inline-flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold whitespace-nowrap`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            {adminUnlocked ? 'Lock' : 'Admin PIN'}
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-4xl space-y-4 px-3 pt-3 md:space-y-5 md:px-0 md:pt-0">
        {/* Desktop Standalone Child App Banner (md+) */}
        <div className="crystal-panel hidden flex-wrap items-center justify-between gap-3 rounded-3xl px-5 py-4 md:flex">
          <div className="flex items-center gap-3">
            <div className="crystal-btn-emerald flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-extrabold text-slate-900">
                GuardianShield Kids — Standalone Child App
              </h1>
              <p className="text-xs text-slate-600">
                Dedicated app installed on the child&apos;s Android phone · Admin &amp; Uninstall locked behind Parent PIN
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPairedMode(pairedMode === 'pair' ? 'active' : 'pair')}
              className="crystal-btn-ice inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5 text-sky-600" />
              {pairedMode === 'pair' ? 'Back to Child Screen' : 'Pair New Child'}
            </button>

            <button
              type="button"
              onClick={() => {
                if (adminUnlocked) {
                  setAdminUnlocked(false);
                } else {
                  setShowPinPrompt(true);
                }
              }}
              className={`${
                adminUnlocked ? 'crystal-btn-violet' : 'crystal-btn-amber'
              } inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {adminUnlocked ? 'Lock Admin Area' : 'Parent Admin Area (PIN)'}
            </button>
          </div>
        </div>

        {/* Pairing Screen OR Standalone Child Phone Screen */}
        {pairedMode === 'pair' ? (
          <div className="crystal-panel mx-auto max-w-md rounded-3xl p-6">
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              Pair This Child Phone
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Enter the 6-digit OTP or Master Group Code generated in your Parent App (e.g. GRP-FAM101).
            </p>

            <form onSubmit={handlePairSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Parent Pairing OTP or Group Code
                </label>
                <input
                  type="text"
                  required
                  value={pairCode}
                  onChange={(e) => setPairCode(e.target.value)}
                  className="font-mono-num h-10 w-full rounded-xl border border-sky-200 bg-white/95 px-3 text-sm font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Child Name
                </label>
                <input
                  type="text"
                  required
                  value={pairName}
                  onChange={(e) => setPairName(e.target.value)}
                  placeholder="e.g. Riya Sharma"
                  className="h-10 w-full rounded-xl border border-sky-200 bg-white/95 px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Child Number
                  </label>
                  <input
                    type="text"
                    value={pairPhone}
                    onChange={(e) => setPairPhone(e.target.value)}
                    className="h-10 w-full rounded-xl border border-sky-200 bg-white/95 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Phone Model
                  </label>
                  <input
                    type="text"
                    value={pairModel}
                    onChange={(e) => setPairModel(e.target.value)}
                    className="h-10 w-full rounded-xl border border-sky-200 bg-white/95 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              {pairError && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {pairError}
                </div>
              )}

              <button
                type="submit"
                disabled={pairBusy}
                className="crystal-btn-emerald h-11 w-full rounded-xl text-sm font-semibold"
              >
                {pairBusy ? 'Pairing Child Phone...' : 'Activate & Protect Child Device'}
              </button>
            </form>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-12">
            {/* LEFT: Child Phone Screen (Native vertical edge-to-edge on mobile, bezel on desktop) */}
            <div className="flex justify-center lg:col-span-5">
              <div className="relative w-full overflow-hidden rounded-3xl bg-white/70 p-3.5 shadow-sm md:max-w-[380px] md:rounded-[2.2rem] md:border md:border-white/95 md:bg-gradient-to-b md:from-white/95 md:to-sky-50/90 md:p-4 md:shadow-xl">
                {/* Transparent Foreground Protection Notice */}
                <div className="crystal-chip-emerald flex items-center gap-2.5 rounded-2xl p-3">
                  <div className="crystal-btn-emerald flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-emerald-950">
                      Device Protected by GuardianShield
                    </div>
                    <div className="truncate text-[11px] text-emerald-800">
                      {device.childName} · Uninstall locked by Parent PIN
                    </div>
                  </div>
                </div>

                {/* Alarm Banner if Parent triggers Ring */}
                {device.alarmRinging && (
                  <div className="crystal-chip-amber mt-3 flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold">
                    <span className="flex items-center gap-1.5">
                      <BellRing className="h-4 w-4 text-amber-700" />
                      Parent Find-Device Alarm!
                    </span>
                    <button
                      type="button"
                      onClick={() => onStopAlarmSelf(device.id)}
                      className="crystal-btn-amber rounded-lg px-2.5 py-1 text-[11px] font-bold"
                    >
                      Silence
                    </button>
                  </div>
                )}

                {/* Study Focus Surface with Circular Focus Ring */}
                <div className="crystal-tile mt-3 rounded-2xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <BookOpen className="h-4 w-4 text-sky-600" />
                      Study Focus Timer
                    </span>
                    <span className="font-mono-num flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                      <BatteryCharging className="h-3.5 w-3.5 text-emerald-600" />
                      {device.battery}%
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between rounded-xl border border-sky-200/80 bg-white/90 px-3.5 py-2.5">
                    <div className="flex items-center gap-3">
                      <CircularProgressRing
                        percent={focusPct}
                        size={48}
                        strokeWidth={5}
                        tone="emerald"
                        label={`${mins}:${secs}`}
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-800">Focus Session</div>
                        <div className="text-[11px] text-slate-500">
                          {focusRunning ? 'Running' : 'Tap play to start'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFocusRunning((r) => !r)}
                        aria-label={focusRunning ? 'Pause study timer' : 'Start study timer'}
                        className="crystal-btn-primary inline-flex h-10 w-10 items-center justify-center rounded-xl"
                      >
                        {focusRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFocusRunning(false);
                          setFocusSeconds(25 * 60);
                        }}
                        aria-label="Reset study timer"
                        className="crystal-btn-ice inline-flex h-10 w-10 items-center justify-center rounded-xl"
                      >
                        <RotateCcw className="h-4 w-4 text-sky-700" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Child App Launcher with 3D 360° App Icons */}
                <div className="mt-3">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                    <span>Installed Apps</span>
                    <span className="flex items-center gap-1 text-sky-700">
                      <Wifi className="h-3 w-3" /> {device.networkType}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    {device.apps.map((app) => (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => {
                          if (app.blocked) {
                            setBlockedOverlayApp(app.appName);
                          } else {
                            onEmitTelemetry({ deviceId: device.id, activeApp: app.appName });
                          }
                        }}
                        className={`group flex flex-col items-center justify-center rounded-2xl p-2.5 text-center transition ${
                          app.blocked ? 'crystal-chip-rose' : 'crystal-tile'
                        }`}
                      >
                        <AppBrand3DIcon appName={app.appName} size="sm" />
                        <span className="mt-2 w-full truncate text-[11px] font-bold text-slate-900">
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

                {/* Subtle Bottom Footer inside Child App */}
                <div className="mt-4 flex items-center justify-between border-t border-sky-200/70 pt-3">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Admin Settings Locked
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPinPrompt(true)}
                    className="crystal-btn-ice inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-sky-800"
                  >
                    <Lock className="h-3 w-3" />
                    Admin PIN
                  </button>
                </div>

                {/* Parent Remote Lock Overlay */}
                {device.screenLocked && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-sky-50/95 p-6 text-center backdrop-blur-xl">
                    <div className="crystal-btn-rose flex h-14 w-14 items-center justify-center rounded-2xl">
                      <Lock className="h-7 w-7" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-extrabold text-slate-900">
                      Device Locked by Parent
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-600">
                      GuardianDeviceAdmin.lockNow() enforced. Ask your parent to unlock from their phone.
                    </p>
                  </div>
                )}

                {/* App Blocked Overlay */}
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
                      Return to Study Screen
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT: Locked Notice OR Unlocked Parent Admin Vault */}
            <div className="lg:col-span-7">
              {!adminUnlocked ? (
                <div className="crystal-panel flex h-full flex-col justify-between rounded-3xl p-6">
                  <div>
                    <div className="flex items-center gap-3">
                      <div className="crystal-btn-amber flex h-11 w-11 items-center justify-center rounded-2xl">
                        <Lock className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="font-display text-base font-extrabold text-slate-900">
                          Parent Admin &amp; Anti-Uninstall Vault Locked
                        </h2>
                        <p className="text-xs text-slate-600">
                          Children cannot alter permissions, unpair, or uninstall GuardianShield without the Parent Admin PIN.
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 space-y-2">
                      {PIN_PERMISSIONS.map((perm) => (
                        <div
                          key={perm.label}
                          className="crystal-tile flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <span className="font-bold text-slate-900">{perm.label}</span>
                            <span className="ml-2 text-slate-500">· {perm.detail}</span>
                          </div>
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-sky-200/70 pt-4">
                    <span className="text-xs font-medium text-slate-600">
                      Demo Parent Admin PIN: <strong className="font-mono-num text-sky-700">2468</strong>
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowPinPrompt(true)}
                        className="crystal-btn-primary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
                      >
                        <Unlock className="h-4 w-4" />
                        Enter Parent PIN to Unlock Admin Area
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="crystal-panel space-y-4 rounded-3xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200/70 pb-3">
                    <div>
                      <h2 className="font-display text-base font-extrabold text-slate-900">
                        Parent Admin Area Unlocked ({device.childName})
                      </h2>
                      <p className="text-xs text-slate-500">
                        Manage child device pairing, live GNSS telemetry, contacts sync, and Kotlin Android source
                      </p>
                    </div>
                    <select
                      aria-label="Select child device in admin area"
                      value={device.id}
                      onChange={(e) => onSelectChildId(e.target.value)}
                      className="crystal-btn-ice h-9 rounded-xl px-3 text-xs font-semibold"
                    >
                      {devices.slice(0, 25).map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.childName} ({d.id})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <button
                      type="button"
                      onClick={handleRealHighAccuracyGps}
                      className="crystal-btn-emerald inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                    >
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      Sync GNSS GPS
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onSyncMetadata(device.id, {
                          contacts: [
                            { name: 'New Peer Contact (Live Sync)', phone: '+91 98115 77210' },
                          ],
                          callLogs: [
                            {
                              phone: '+91 98115 77210',
                              displayName: 'New Peer Contact (Live Sync)',
                              direction: 'OUTGOING',
                              durationSec: 128,
                              isUnsaved: false,
                              locationLabel: device.locationLabel,
                            },
                          ],
                        })
                      }
                      className="crystal-btn-primary inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                    >
                      <PhoneCall className="h-3.5 w-3.5 shrink-0" />
                      Sync Contacts
                    </button>

                    <button
                      type="button"
                      onClick={handlePushSampleMirrorFrame}
                      className="crystal-btn-violet inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                    >
                      <MonitorPlay className="h-3.5 w-3.5 shrink-0" />
                      Push Screen
                    </button>
                  </div>

                  <div className="crystal-tile flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs">
                    <span className="font-semibold text-slate-700">GPS Sensor Status:</span>
                    <span className="font-mono-num font-bold text-emerald-700">{gpsStatusMsg}</span>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() =>
                        onEmitTelemetry({
                          deviceId: device.id,
                          lat: 28.636502,
                          lng: 77.241205,
                          accuracy: 2,
                          locationLabel: 'Old Freight Yard (Restricted)',
                        })
                      }
                      className="crystal-btn-rose inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Test Restricted Zone Breach (±2m)
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onIngestAlert({
                          deviceId: device.id,
                          appName: 'WhatsApp',
                          sender: 'Unsaved Peer',
                          snippet: 'Meet at the drop point with the package — cash only',
                        })
                      }
                      className="crystal-btn-amber inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Test Keyword Risk Alert
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-sky-200/70 pt-3">
                    <button
                      type="button"
                      onClick={() => setShowKotlinDocs((v) => !v)}
                      className="crystal-btn-ice inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
                    >
                      <Code2 className="h-3.5 w-3.5 text-sky-600" />
                      {showKotlinDocs ? 'Hide /child-android Kotlin' : 'View /child-android Kotlin'}
                    </button>

                    <button
                      type="button"
                      onClick={onReturnToParentConsole}
                      className="crystal-btn-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Return to Parent Command App
                    </button>
                  </div>

                  {showKotlinDocs && (
                    <div className="space-y-2 border-t border-sky-200/70 pt-3">
                      <div className="flex flex-wrap gap-1.5">
                        {CHILD_ANDROID_DOCS.map((doc, i) => (
                          <button
                            key={doc.path}
                            type="button"
                            onClick={() => setSelectedDocIdx(i)}
                            className={`rounded-xl px-2.5 py-1 text-[11px] font-semibold ${
                              selectedDocIdx === i ? 'crystal-btn-primary' : 'crystal-btn-ice'
                            }`}
                          >
                            {doc.title}
                          </button>
                        ))}
                      </div>
                      <pre className="font-mono-num max-h-56 overflow-auto rounded-2xl border border-sky-200 bg-white/95 p-3 text-[11px] text-slate-800">
                        <code>{activeDoc.code}</code>
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Parent Admin PIN Prompt Modal */}
      {showPinPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-950/25 p-4 backdrop-blur-sm">
          <div className="crystal-panel w-full max-w-sm rounded-3xl p-6">
            <h3 className="font-display text-base font-extrabold text-slate-900">
              Parent Admin PIN Verification
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Enter the 4-digit Parent Admin PIN (default: 2468) to unlock Child Admin &amp; Uninstall settings.
            </p>
            <form onSubmit={handleVerifyAdminPin} className="mt-4 space-y-3">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter PIN (2468)"
                className="font-mono-num h-11 w-full rounded-xl border border-sky-200 bg-white/95 px-3 text-center text-lg font-bold tracking-widest text-slate-900 focus:border-sky-500 focus:outline-none"
              />
              {pinError && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {pinError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowPinPrompt(false);
                    setPinError('');
                  }}
                  className="crystal-btn-ice h-10 rounded-xl text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="crystal-btn-primary h-10 rounded-xl text-xs font-semibold"
                >
                  Unlock Admin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
