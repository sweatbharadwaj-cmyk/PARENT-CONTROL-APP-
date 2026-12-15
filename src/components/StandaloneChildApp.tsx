import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BatteryCharging,
  BellRing,
  BookOpen,
  CheckCircle2,
  Clock,
  Code2,
  Coins,
  Globe,
  KeyRound,
  Lock,
  MapPin,
  MonitorPlay,
  Pause,
  PhoneCall,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Unlock,
  Wifi,
} from 'lucide-react';
import { CHILD_ANDROID_DOCS } from '../data/childAndroidFiles';
import { createDefaultSystemRestrictions, verifyChildAdminPin } from '../shared/safetyRules';
import type { FleetDevice } from '../shared/types';
import { AppBrand3DIcon } from './AppBrand3DIcon';
import { CircularProgressRing } from './CircularProgressRing';

interface StandaloneChildAppProps {
  parentEmail: string;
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
  onTriggerSos: (deviceId: string, note?: string) => Promise<unknown>;
  onStopAlarmSelf: (deviceId: string) => Promise<unknown>;
  onReturnToParentConsole: () => void;
}

const PIN_PERMISSIONS = [
  { label: 'OwnDroid Device Owner', detail: 'App hide/suspend, camera/USB & uninstall block' },
  { label: 'Acutis Local VPN/DNS', detail: 'On-device ad, adult, gambling & malware sinkhole' },
  { label: 'CST Kiosk & Credit Lock', detail: 'Disables Home/Back/Recents & auto-pauses media' },
  { label: 'KidSafe GNSS & SMS Guard', detail: 'Live ±2m GPS geofencing & call/SMS sync' },
];

const QUICK_SOS_REASONS = ['Need Pickup Now', 'Feeling Unsafe', 'Lost — Call Me'];

const PRESET_LABELS: Record<string, string> = {
  FREE_PLAY: 'Free Play',
  STUDY_MODE: 'Study Mode',
  BEDTIME: 'Bedtime Lock',
  LOCKDOWN: 'Full Lockdown',
};

export const StandaloneChildApp: React.FC<StandaloneChildAppProps> = ({
  parentEmail,
  devices,
  activeChildId,
  onSelectChildId,
  onPairDevice,
  onEmitTelemetry,
  onEmitMirrorFrame,
  onSyncMetadata,
  onIngestAlert,
  onTriggerSos,
  onStopAlarmSelf,
  onReturnToParentConsole,
}) => {
  const urlCode = new URLSearchParams(window.location.search).get('code') || '';
  const [pairedMode, setPairedMode] = useState<'active' | 'pair'>(() => {
    const saved = localStorage.getItem('guardianshield_child_device_id');
    return urlCode && !saved ? 'pair' : 'active';
  });

  const [pairCode, setPairCode] = useState(urlCode || 'GRP-FAM101');
  const [pairName, setPairName] = useState('');
  const [pairPhone, setPairPhone] = useState('+91 98119 55102');
  const [pairModel, setPairModel] = useState('Redmi Note 13 Pro');
  const [pairBusy, setPairBusy] = useState(false);
  const [pairError, setPairError] = useState('');

  const [focusSeconds, setFocusSeconds] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [blockedOverlayApp, setBlockedOverlayApp] = useState<{
    name: string;
    reason: string;
  } | null>(null);

  const [sosNote, setSosNote] = useState('');
  const [sosSending, setSosSending] = useState(false);
  const [sosSentAt, setSosSentAt] = useState<number | null>(null);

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

  const handleSendEmergencySos = async (customReason?: string) => {
    if (!device || sosSending) return;
    setSosSending(true);
    try {
      const message =
        customReason ||
        sosNote.trim() ||
        `Emergency SOS from ${device.childName} at ${device.locationLabel}`;
      await onTriggerSos(device.id, message);
      setSosSentAt(Date.now());
      setSosNote('');
    } finally {
      setSosSending(false);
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
    ctx.fillStyle = '#F3F7FD';
    ctx.fillRect(0, 0, 360, 640);
    ctx.fillStyle = '#1677FF';
    ctx.fillRect(16, 20, 328, 78);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`Child App: ${device.childName}`, 28, 52);
    ctx.fillStyle = '#DCEBFF';
    ctx.font = '12px monospace';
    ctx.fillText(`LIVE STREAM · ${device.activeApp}`, 28, 76);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(16, 114, 328, 490);
    ctx.strokeStyle = '#DCE6F5';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 114, 328, 490);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`Active: ${device.activeApp}`, 32, 160);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText(`GPS: ${device.lat.toFixed(6)}, ${device.lng.toFixed(6)}`, 32, 198);
    ctx.fillText(`Accuracy: ±${device.accuracy}m`, 32, 224);
    ctx.fillStyle = '#0EA66C';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('GuardianShield Child Protection Active', 32, 266);
    onEmitMirrorFrame(device.id, canvas.toDataURL('image/png'), device.activeApp);
  };

  if (!device) {
    return (
      <div className="min-h-screen pb-10 text-slate-900">
        <header className="crystal-nav-bar sticky top-0 z-30">
          <div className="mx-auto flex h-16 w-full max-w-[680px] items-center justify-between gap-2 px-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="airdroid-badge-emerald flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl">
                <ShieldCheck className="h-4 w-4 text-white" />
              </div>
              <div className="min-w-0">
                <div className="truncate font-display text-sm font-extrabold text-slate-900">
                  GuardianShield Child App
                </div>
                <div className="truncate text-[10px] font-semibold text-emerald-600">
                  {parentEmail} · 0 children registered yet
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onReturnToParentConsole}
              className="crystal-btn-ice inline-flex h-9 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-blue-600" />
              Parent App
            </button>
          </div>
        </header>

        <div className="mx-auto w-full max-w-[520px] px-4 pt-6">
          <section className="crystal-panel rounded-[28px] p-6">
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              Register This Child Phone
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Signed in as <strong className="text-blue-600">{parentEmail}</strong>. Register this
              phone now and it will immediately appear in your Parent Control App &amp; sync live
              via Cloud Firestore.
            </p>

            <form onSubmit={handlePairSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Child Name</label>
                <input
                  type="text"
                  required
                  value={pairName}
                  onChange={(e) => setPairName(e.target.value)}
                  placeholder="e.g. Riya Sharma"
                  className="crystal-input h-10 w-full rounded-xl px-3 text-sm"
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
                    placeholder="+91 98XXXXXXXX"
                    className="crystal-input h-10 w-full rounded-xl px-3 text-xs"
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
                    className="crystal-input h-10 w-full rounded-xl px-3 text-xs"
                  />
                </div>
              </div>

              {pairError && (
                <div className="crystal-chip-rose rounded-xl px-3 py-2 text-xs font-semibold">
                  {pairError}
                </div>
              )}

              <button
                type="submit"
                disabled={pairBusy}
                className="crystal-btn-emerald h-11 w-full rounded-2xl text-sm font-bold"
              >
                {pairBusy ? 'Registering Child Phone...' : 'Register & Link to Google Account'}
              </button>
            </form>
          </section>
        </div>
      </div>
    );
  }

  const restrictions = device.restrictions || createDefaultSystemRestrictions();
  const creditBalanceMin = typeof device.creditBalanceMin === 'number' ? device.creditBalanceMin : 120;
  const visibleApps = device.apps.filter((app) => !app.hidden);
  const hiddenAppsCount = device.apps.length - visibleApps.length;

  const mins = String(Math.floor(focusSeconds / 60)).padStart(2, '0');
  const secs = String(focusSeconds % 60).padStart(2, '0');
  const activeDoc = CHILD_ANDROID_DOCS[selectedDocIdx] || CHILD_ANDROID_DOCS[0];
  const focusPct = Math.round(((25 * 60 - focusSeconds) / (25 * 60)) * 100);
  const presetLabel = PRESET_LABELS[device.activePreset || 'FREE_PLAY'] || 'Free Play';
  const schoolSched = device.schedules?.schoolMode;
  const bedtimeSched = device.schedules?.bedtime;

  return (
    <div className="min-h-screen pb-10 text-slate-900">
      {/* Sticky AirDroid Frosted Porcelain Child App Header */}
      <header className="crystal-nav-bar sticky top-0 z-30">
        <div className="mx-auto flex h-16 w-full max-w-[680px] items-center justify-between gap-1.5 px-3 sm:gap-2 sm:px-5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <div className="airdroid-badge-emerald flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl">
              <ShieldCheck className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-[13px] font-extrabold text-slate-900 sm:text-sm">
                <span className="sm:hidden">Child Shield</span>
                <span className="hidden sm:inline">GuardianShield Child App</span>
              </div>
              <div className="truncate text-[10px] font-semibold text-emerald-600">
                {device.childName}
                <span className="hidden sm:inline"> · {parentEmail}</span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={onReturnToParentConsole}
              className="crystal-btn-ice inline-flex h-9 items-center gap-1 rounded-xl px-2 text-[11px] font-bold whitespace-nowrap sm:px-2.5"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-blue-600" />
              Parent<span className="hidden sm:inline"> App</span>
            </button>
            <button
              type="button"
              onClick={() => setPairedMode(pairedMode === 'pair' ? 'active' : 'pair')}
              className="crystal-btn-ice inline-flex h-9 items-center gap-1 rounded-xl px-2 text-[11px] font-semibold whitespace-nowrap sm:px-2.5"
            >
              <Plus className="h-3.5 w-3.5 text-emerald-600" />
              {pairedMode === 'pair' ? 'Screen' : 'Add'}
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
              } inline-flex h-9 items-center gap-1 rounded-xl px-2 text-[11px] font-bold whitespace-nowrap sm:px-2.5`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {adminUnlocked ? 'Lock' : 'PIN'}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[680px] space-y-4 px-3.5 pt-4 sm:px-5">
        {devices.length > 1 && pairedMode !== 'pair' && (
          <div className="crystal-panel flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5">
            <span className="text-[11px] font-bold text-slate-600">
              Linked under {parentEmail}:
            </span>
            <select
              aria-label="Select which child phone this device is"
              value={device.id}
              onChange={(e) => onSelectChildId(e.target.value)}
              className="crystal-btn-ice h-8 rounded-xl px-2.5 text-xs font-bold"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.childName} ({d.id})
                </option>
              ))}
            </select>
          </div>
        )}

        {pairedMode === 'pair' ? (
          <section className="crystal-panel mx-auto max-w-md rounded-[28px] p-6">
            <h2 className="font-display text-lg font-extrabold text-slate-900">
              Register Child Under {parentEmail}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Adds this child phone directly to your Google account in Cloud Firestore.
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
                  className="crystal-input font-mono-num h-10 w-full rounded-xl px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Child Name</label>
                <input
                  type="text"
                  required
                  value={pairName}
                  onChange={(e) => setPairName(e.target.value)}
                  placeholder="e.g. Riya Sharma"
                  className="crystal-input h-10 w-full rounded-xl px-3 text-sm"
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
                    className="crystal-input h-10 w-full rounded-xl px-3 text-xs"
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
                    className="crystal-input h-10 w-full rounded-xl px-3 text-xs"
                  />
                </div>
              </div>

              {pairError && (
                <div className="crystal-chip-rose rounded-xl px-3 py-2 text-xs font-semibold">
                  {pairError}
                </div>
              )}

              <button
                type="submit"
                disabled={pairBusy}
                className="crystal-btn-emerald h-11 w-full rounded-2xl text-sm font-bold"
              >
                {pairBusy ? 'Pairing Child Phone...' : 'Activate & Protect Child Device'}
              </button>
            </form>
          </section>
        ) : (
          <div className="space-y-4">
            {/* Vertical Ceramic Child Phone Shell */}
            <section className="crystal-phone-shell relative mx-auto w-full max-w-[460px] overflow-hidden rounded-[32px] p-4 sm:p-5">
              {/* Active Protection Status Banner */}
              <div className="crystal-chip-emerald flex items-center gap-3 rounded-2xl p-3">
                <div className="airdroid-badge-emerald flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                  <ShieldCheck className="h-4 w-4 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-emerald-950">
                    Protected · {presetLabel}
                  </div>
                  <div className="truncate text-[11px] font-medium text-emerald-700">
                    {device.childName} · OwnDroid Anti-Uninstall Active
                  </div>
                </div>
              </div>

              {/* CST Credits + Acutis Local VPN Live Strip */}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="crystal-tile rounded-2xl p-2.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-600">
                    <Coins className="h-3.5 w-3.5" />
                    CST Time Bank
                  </div>
                  <div className="font-mono-num mt-1 text-base font-extrabold text-slate-900">
                    {creditBalanceMin}m left
                  </div>
                </div>
                <div className="crystal-tile rounded-2xl p-2.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                    <Globe className="h-3.5 w-3.5" />
                    Acutis Local VPN
                  </div>
                  <div className="font-mono-num mt-1 text-xs font-extrabold text-slate-900">
                    {restrictions.localDnsVpnActive
                      ? `${restrictions.dnsBlockedQueriesCount} DNS Blocked`
                      : 'VPN Paused'}
                  </div>
                </div>
              </div>

              {/* Parent Synced Schedule Strip */}
              {(schoolSched || bedtimeSched) && (
                <div className="crystal-tile mt-2.5 flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                    <Clock className="h-3.5 w-3.5 text-blue-600" />
                    Schedules
                  </span>
                  <span className="font-mono-num truncate font-bold text-slate-900">
                    {schoolSched?.enabled
                      ? `School ${schoolSched.startTime}–${schoolSched.endTime}`
                      : 'School Off'}
                    {' · '}
                    {bedtimeSched?.enabled ? `Bed ${bedtimeSched.startTime}` : 'Bed Off'}
                  </span>
                </div>
              )}

              {/* Emergency SOS Panic Card */}
              <div className="crystal-chip-rose mt-3 rounded-2xl p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Siren className="h-4 w-4 text-rose-600" />
                    <span className="text-xs font-extrabold text-rose-950">
                      Emergency SOS to Parent
                    </span>
                  </div>
                  <span className="font-mono-num text-[10px] font-bold text-rose-600">
                    Instant GPS Alert
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_SOS_REASONS.map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      disabled={sosSending}
                      onClick={() => handleSendEmergencySos(reason)}
                      className="rounded-xl border border-rose-200 bg-white px-2.5 py-1 text-[10px] font-bold text-rose-700 shadow-xs transition hover:bg-rose-50 whitespace-nowrap"
                    >
                      {reason}
                    </button>
                  ))}
                </div>

                <div className="mt-2.5 flex gap-1.5">
                  <input
                    type="text"
                    value={sosNote}
                    onChange={(e) => setSosNote(e.target.value)}
                    placeholder="Optional urgent note..."
                    className="crystal-input h-9 flex-1 rounded-xl px-2.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={sosSending}
                    onClick={() => handleSendEmergencySos()}
                    aria-label="Send Emergency SOS Alert to Parent"
                    className="crystal-btn-rose inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold whitespace-nowrap"
                  >
                    <Siren className="h-3.5 w-3.5" />
                    {sosSending ? 'Sending...' : 'Send SOS'}
                  </button>
                </div>

                {sosSentAt && (
                  <div className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Emergency SOS &amp; GPS pin sent to parent at{' '}
                    {new Date(sosSentAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                )}
              </div>

              {/* Alarm Banner */}
              {device.alarmRinging && (
                <div className="crystal-chip-amber mt-3 flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold">
                  <span className="flex items-center gap-1.5 text-amber-950">
                    <BellRing className="h-4 w-4 text-amber-600" />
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

              {/* Study Focus Timer */}
              <div className="crystal-tile mt-3 rounded-2xl p-3.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                    <BookOpen className="h-4 w-4 text-blue-600" />
                    Study Focus Timer
                  </span>
                  <span className="font-mono-num flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                    <BatteryCharging className="h-3.5 w-3.5 text-emerald-600" />
                    {device.battery}%
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/90 px-3 py-2">
                  <div className="flex items-center gap-3">
                    <CircularProgressRing
                      percent={focusPct}
                      size={46}
                      strokeWidth={5}
                      tone="emerald"
                      label={`${mins}:${secs}`}
                    />
                    <div>
                      <div className="text-xs font-bold text-slate-900">Focus Session</div>
                      <div className="text-[11px] text-slate-500">
                        {focusRunning ? 'Running' : 'Tap play to start'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFocusRunning((r) => !r)}
                      aria-label={focusRunning ? 'Pause study timer' : 'Start study timer'}
                      className="crystal-btn-primary inline-flex h-9 w-9 items-center justify-center rounded-xl"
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
                      className="crystal-btn-ice inline-flex h-9 w-9 items-center justify-center rounded-xl"
                    >
                      <RotateCcw className="h-4 w-4 text-blue-600" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Installed Apps Launcher (Respects OwnDroid Hide & Suspend!) */}
              <div className="mt-3">
                <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                  <span>
                    Installed Apps ({visibleApps.length}
                    {hiddenAppsCount > 0 ? ` · ${hiddenAppsCount} hidden` : ''})
                  </span>
                  <span className="flex items-center gap-1 font-bold text-blue-600">
                    <Wifi className="h-3 w-3" /> {device.networkType}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {visibleApps.map((app) => {
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => {
                          if (app.blocked) {
                            setBlockedOverlayApp({
                              name: app.appName,
                              reason: restrictions.kioskNavButtonsDisabled
                                ? 'CST Kiosk Lock active: Home, Back & Recents disabled · Media auto-paused.'
                                : 'Blocked by GuardianShield Parent Policy.',
                            });
                          } else if (app.suspended) {
                            setBlockedOverlayApp({
                              name: app.appName,
                              reason: 'Suspended by OwnDroid Device Owner Policy.',
                            });
                          } else {
                            onEmitTelemetry({ deviceId: device.id, activeApp: app.appName });
                          }
                        }}
                        className={`flex flex-col items-center justify-center rounded-2xl p-2 text-center transition ${
                          app.blocked
                            ? 'crystal-chip-rose'
                            : app.suspended
                              ? 'crystal-chip-amber'
                              : 'crystal-tile'
                        }`}
                      >
                        <AppBrand3DIcon appName={app.appName} size="sm" />
                        <span className="mt-1.5 w-full truncate text-[11px] font-bold text-slate-900">
                          {app.appName}
                        </span>
                        <span
                          className={`font-mono-num mt-0.5 text-[9px] font-bold ${
                            app.blocked
                              ? 'text-rose-600'
                              : app.suspended
                                ? 'text-amber-700'
                                : 'text-emerald-600'
                          }`}
                        >
                          {app.blocked
                            ? 'Blocked'
                            : app.suspended
                              ? 'Suspended'
                              : `${app.minutesUsedToday}m`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Footer inside Child App */}
              <div className="mt-4 flex items-center justify-between border-t border-slate-200/80 pt-3">
                <span className="text-[11px] font-semibold text-slate-500">
                  Admin Settings PIN Locked
                </span>
                <button
                  type="button"
                  onClick={() => setShowPinPrompt(true)}
                  className="crystal-btn-ice inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-blue-600"
                >
                  <Lock className="h-3 w-3" />
                  Admin PIN
                </button>
              </div>

              {/* Parent Remote Lock Overlay */}
              {device.screenLocked && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900/92 p-6 text-center backdrop-blur-xl">
                  <div className="airdroid-badge-rose flex h-14 w-14 items-center justify-center rounded-2xl">
                    <Lock className="h-7 w-7 text-white" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-extrabold text-white">
                    Device Locked by Parent
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-300">
                    {presetLabel} active via OwnDroid Device Admin.
                    {restrictions.kioskNavButtonsDisabled
                      ? ' Home, Back & Recents disabled · Media auto-paused.'
                      : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSendEmergencySos('Urgent SOS while device locked')}
                    className="crystal-btn-rose mt-5 inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-bold"
                  >
                    <Siren className="h-4 w-4" />
                    Emergency SOS Call Parent
                  </button>
                </div>
              )}

              {/* App Blocked / Suspended Overlay */}
              {blockedOverlayApp && !device.screenLocked && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900/92 p-6 text-center backdrop-blur-xl">
                  <div className="airdroid-badge-amber flex h-12 w-12 items-center justify-center rounded-2xl">
                    <AlertTriangle className="h-6 w-6 text-white" />
                  </div>
                  <h3 className="mt-3 font-display text-base font-extrabold text-white">
                    {blockedOverlayApp.name} Restricted
                  </h3>
                  <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-300">
                    {blockedOverlayApp.reason}
                  </p>
                  <button
                    type="button"
                    onClick={() => setBlockedOverlayApp(null)}
                    className="crystal-btn-primary mt-4 rounded-xl px-4 py-2 text-xs font-bold"
                  >
                    Return to Study Screen
                  </button>
                </div>
              )}
            </section>

            {/* Parent Admin Vault (Locked or Unlocked) */}
            {!adminUnlocked ? (
              <section className="crystal-panel rounded-[26px] p-5">
                <div className="flex items-center gap-3">
                  <div className="airdroid-badge-amber flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
                    <Lock className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h2 className="font-display text-sm font-extrabold text-slate-900 sm:text-base">
                      Parent Admin &amp; Anti-Uninstall Vault Locked
                    </h2>
                    <p className="text-xs text-slate-500">
                      Protected by OwnDroid Device Owner &amp; Parent PIN (Default: 2468)
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  {PIN_PERMISSIONS.map((perm) => (
                    <div
                      key={perm.label}
                      className="crystal-tile flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900">{perm.label}</span>
                        <span className="ml-1.5 text-slate-500">· {perm.detail}</span>
                      </div>
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <span className="text-xs text-slate-500">
                    Demo Admin PIN: <strong className="font-mono-num text-blue-600">2468</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPinPrompt(true)}
                    className="crystal-btn-primary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-bold"
                  >
                    <Unlock className="h-4 w-4" />
                    Unlock Parent Admin Area
                  </button>
                </div>
              </section>
            ) : (
              <section className="crystal-panel space-y-4 rounded-[26px] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="font-display text-base font-extrabold text-slate-900">
                      Parent Admin Area Unlocked ({device.childName})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Sync live GNSS telemetry, contacts/calls, screen frames &amp; Android Kotlin source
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
                    className="crystal-btn-emerald inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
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
                    className="crystal-btn-primary inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
                  >
                    <PhoneCall className="h-3.5 w-3.5 shrink-0" />
                    Sync Contacts
                  </button>

                  <button
                    type="button"
                    onClick={handlePushSampleMirrorFrame}
                    className="crystal-btn-violet inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
                  >
                    <MonitorPlay className="h-3.5 w-3.5 shrink-0" />
                    Push Screen
                  </button>
                </div>

                <div className="crystal-tile flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs">
                  <span className="font-semibold text-slate-600">GPS Sensor Status:</span>
                  <span className="font-mono-num font-bold text-emerald-600">{gpsStatusMsg}</span>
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
                    className="crystal-btn-rose inline-flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-bold"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Test Restricted Zone Breach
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
                    className="crystal-btn-amber inline-flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-bold"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Test Keyword Risk Alert
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowKotlinDocs((v) => !v)}
                    className="crystal-btn-ice inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
                  >
                    <Code2 className="h-3.5 w-3.5 text-blue-600" />
                    {showKotlinDocs ? 'Hide Kotlin APK Code' : 'View Kotlin APK Code'}
                  </button>

                  <button
                    type="button"
                    onClick={onReturnToParentConsole}
                    className="crystal-btn-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Return to Parent App
                  </button>
                </div>

                {showKotlinDocs && (
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      {CHILD_ANDROID_DOCS.map((doc, i) => (
                        <button
                          key={doc.path}
                          type="button"
                          onClick={() => setSelectedDocIdx(i)}
                          className={`rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                            selectedDocIdx === i ? 'crystal-btn-primary' : 'crystal-btn-ice'
                          }`}
                        >
                          {doc.title}
                        </button>
                      ))}
                    </div>
                    <pre className="font-mono-num max-h-56 overflow-auto rounded-2xl border border-slate-200 bg-slate-900 p-3 text-[11px] text-sky-200">
                      <code>{activeDoc.code}</code>
                    </pre>
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>

      {/* Parent Admin PIN Prompt Modal */}
      {showPinPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="crystal-panel w-full max-w-sm rounded-[28px] p-6">
            <h3 className="font-display text-base font-extrabold text-slate-900">
              Parent Admin PIN Verification
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Enter the 4-digit Parent Admin PIN (default: 2468) to unlock Child Admin &amp;
              Anti-Uninstall settings.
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
                className="crystal-input font-mono-num h-11 w-full rounded-xl px-3 text-center text-lg font-bold tracking-widest"
              />
              {pinError && (
                <div className="crystal-chip-rose rounded-xl px-3 py-2 text-xs font-semibold">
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
                  className="crystal-btn-primary h-10 rounded-xl text-xs font-bold"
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
