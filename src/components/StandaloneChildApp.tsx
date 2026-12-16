import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  MapPin,
  MonitorPlay,
  Palette,
  Pause,
  PhoneCall,
  Play,
  Plus,
  Radio,
  RotateCcw,
  ShieldCheck,
  Siren,
  Unlock,
  Wifi,
} from 'lucide-react';
import { CHILD_ANDROID_DOCS } from '../data/childAndroidFiles';
import {
  canAuthorizeAppUninstall,
  createDefaultSystemRestrictions,
  isValidAdminPinFormat,
  validateInternationalPhone,
  verifyChildAdminPin,
} from '../shared/safetyRules';
import type { DeviceSystemRestrictions, FleetDevice } from '../shared/types';
import { LUXE_THEME_OPTIONS, useLuxeUiPrefs } from '../theme/luxeTheme';
import { AppBrand3DIcon } from './AppBrand3DIcon';
import { CircularProgressRing } from './CircularProgressRing';
import { Google1Logo } from './Google1Logo';
import { InternationalPhoneInput } from './InternationalPhoneInput';
import { StealthCalculatorDisguise } from './StealthCalculatorDisguise';

interface StandaloneChildAppProps {
  parentEmail: string;
  parentPhone?: string;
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
    screenTimeDeltaMin?: number;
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
  onUpdateRestrictions: (
    deviceId: string,
    patch: Partial<DeviceSystemRestrictions>
  ) => Promise<unknown>;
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
  parentPhone,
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
  onUpdateRestrictions,
  onReturnToParentConsole,
}) => {
  const [luxePrefs, updateLuxePrefs] = useLuxeUiPrefs();
  const cycleNextTheme = () => {
    const idx = LUXE_THEME_OPTIONS.findIndex((t) => t.id === luxePrefs.theme);
    const next = LUXE_THEME_OPTIONS[(idx + 1) % LUXE_THEME_OPTIONS.length];
    updateLuxePrefs({ theme: next.id });
  };
  const urlCode = new URLSearchParams(window.location.search).get('code') || '';
  const [pairedMode, setPairedMode] = useState<'active' | 'pair'>(() => {
    const saved = localStorage.getItem('guardianshield_child_device_id');
    return urlCode && !saved ? 'pair' : 'active';
  });

  const [pairCode, setPairCode] = useState(urlCode || 'GRP-FAM101');
  const [pairName, setPairName] = useState('');
  const [pairPhoneCountryIso, setPairPhoneCountryIso] = useState('IN');
  const [pairPhoneDigits, setPairPhoneDigits] = useState('');
  const [pairModel, setPairModel] = useState('');
  const [pairSubmitted, setPairSubmitted] = useState(false);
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
  const [syncNotice, setSyncNotice] = useState('');
  const [showManualContactSync, setShowManualContactSync] = useState(false);
  const [syncContactName, setSyncContactName] = useState('');
  const [syncContactCountryIso, setSyncContactCountryIso] = useState('IN');
  const [syncContactDigits, setSyncContactDigits] = useState('');
  const [syncContactSubmitted, setSyncContactSubmitted] = useState(false);
  const [syncContactError, setSyncContactError] = useState('');
  const [stealthBusy, setStealthBusy] = useState(false);
  const [justActivatedStealth, setJustActivatedStealth] = useState(false);
  const [showUninstallGate, setShowUninstallGate] = useState(false);
  const [uninstallPinInput, setUninstallPinInput] = useState('');
  const [uninstallPinError, setUninstallPinError] = useState('');
  const [uninstallNotice, setUninstallNotice] = useState('');
  const [newAdminPin, setNewAdminPin] = useState('');
  const [pinUpdateMsg, setPinUpdateMsg] = useState('');
  const alarmIntervalRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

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

  // Real foreground app usage tracker: logs 1m every 60s when child actively keeps an unlocked app open
  useEffect(() => {
    if (!device || device.screenLocked) return;
    const activeName = (device.activeApp || '').trim();
    if (!activeName || activeName.toLowerCase() === 'home') return;
    const matchedApp = device.apps.find((a) => a.appName.toLowerCase() === activeName.toLowerCase());
    if (!matchedApp || matchedApp.blocked || matchedApp.suspended) return;

    const timer = window.setInterval(() => {
      onEmitTelemetry({
        deviceId: device.id,
        activeApp: matchedApp.appName,
        screenTimeDeltaMin: 1,
      });
    }, 60000);
    return () => window.clearInterval(timer);
  }, [device, onEmitTelemetry]);

  // Audible Web Audio Siren when Parent triggers Ring Device alarm
  useEffect(() => {
    const stopAudio = () => {
      if (alarmIntervalRef.current) {
        window.clearInterval(alarmIntervalRef.current);
        alarmIntervalRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };

    if (!device?.alarmRinging) {
      stopAudio();
      return;
    }

    const playChime = () => {
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1180, ctx.currentTime + 0.25);
        gain.gain.setValueAtTime(0.18, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.46);
      } catch {
        // Browser may block autoplay before first tap
      }
    };

    playChime();
    alarmIntervalRef.current = window.setInterval(playChime, 950);
    return stopAudio;
  }, [device?.alarmRinging]);

  const handlePairSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPairSubmitted(true);
    setPairError('');

    const cleanName = pairName.trim();
    if (cleanName.length < 2) {
      setPairError('Please enter child full name (at least 2 characters).');
      return;
    }

    const phoneCheck = validateInternationalPhone(pairPhoneDigits, pairPhoneCountryIso);
    if (!phoneCheck.valid) {
      setPairError(phoneCheck.error || 'Please enter a valid international mobile number.');
      return;
    }

    setPairBusy(true);
    try {
      const created = await onPairDevice({
        code: pairCode,
        childName: cleanName,
        phone: phoneCheck.formatted,
        deviceModel: pairModel.trim() || 'Android Smartphone',
      });
      localStorage.setItem('guardianshield_child_device_id', created.id);
      onSelectChildId(created.id);
      setPairName('');
      setPairPhoneDigits('');
      setPairModel('');
      setPairSubmitted(false);
      setPairedMode('active');
    } catch (err) {
      setPairError(err instanceof Error ? err.message : 'Unable to pair child phone');
    } finally {
      setPairBusy(false);
    }
  };

  const handleVerifyAdminPin = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = (device?.restrictions?.stealthAccessCode || '2468').trim() || '2468';
    if (verifyChildAdminPin(pinInput, expected)) {
      setAdminUnlocked(true);
      setShowPinPrompt(false);
      setPinError('');
      setPinInput('');
    } else {
      setPinError(`Incorrect Parent Admin PIN. Enter the ${expected.length}-digit Admin PIN.`);
    }
  };

  const handleUninstallAttemptWithPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!device) return;
    setUninstallPinError('');
    setUninstallNotice('');
    const currentRestrictions = device.restrictions || createDefaultSystemRestrictions();
    const verdict = canAuthorizeAppUninstall(currentRestrictions, uninstallPinInput);
    if (!verdict.allowed) {
      setUninstallPinError(verdict.reason);
      // Notify Parent immediately on unauthorized uninstall attempt
      void onTriggerSos(
        device.id,
        `Tamper Alert: Failed Admin PIN attempt to uninstall Control+ from ${device.childName}'s phone`
      );
      return;
    }
    await onUpdateRestrictions(device.id, {
      uninstallBlocked: false,
      stealthAppHidden: false,
    });
    setShowUninstallGate(false);
    setUninstallPinInput('');
    setUninstallNotice(
      'Admin PIN verified: Control+ uninstall lock is temporarily unlocked for authorized removal.'
    );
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
    if (!('geolocation' in navigator)) {
      setGpsStatusMsg('Geolocation API is not supported in this browser.');
      return;
    }
    setGpsStatusMsg('Acquiring live GNSS GPS lock...');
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
        setGpsStatusMsg(
          `Locked: ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)} (±${acc}m)`
        );
      },
      (geoErr) => {
        const msg =
          geoErr.code === 1
            ? 'Location permission denied — allow browser GPS to sync real location.'
            : geoErr.code === 3
              ? 'GPS request timed out — move near a window and retry.'
              : 'Location unavailable from device sensors.';
        setGpsStatusMsg(msg);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  };

  const handleRealBatteryAndNetworkSync = async () => {
    if (!device) return;
    setSyncNotice('');
    let batteryLevel = device.battery;
    let charging = device.charging;
    try {
      const navWithBattery = navigator as Navigator & {
        getBattery?: () => Promise<{ level: number; charging: boolean }>;
      };
      if (typeof navWithBattery.getBattery === 'function') {
        const bat = await navWithBattery.getBattery();
        batteryLevel = Math.round(bat.level * 100);
        charging = Boolean(bat.charging);
      }
    } catch {
      // Browser does not expose battery API
    }
    const navConn = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
    const netType: FleetDevice['networkType'] = !navigator.onLine
      ? 'Offline'
      : navConn?.effectiveType === '4g'
        ? '4G'
        : 'Wi-Fi';
    onEmitTelemetry({
      deviceId: device.id,
      battery: batteryLevel,
      charging,
      networkType: netType,
    });
    setSyncNotice(`Synced real battery (${batteryLevel}%) & network (${netType}) to Cloud.`);
  };

  const handleRealContactPickerSync = async () => {
    if (!device) return;
    setSyncNotice('');
    const navContacts = navigator as Navigator & {
      contacts?: {
        select?: (
          props: string[],
          opts?: { multiple?: boolean }
        ) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
      };
    };

    if (navContacts.contacts && typeof navContacts.contacts.select === 'function') {
      try {
        const picked = await navContacts.contacts.select(['name', 'tel'], { multiple: true });
        const normalized = picked
          .map((item) => {
            const rawPhone = item.tel?.[0] || '';
            const check = validateInternationalPhone(rawPhone, 'IN');
            if (!check.valid) return null;
            return {
              name: (item.name?.[0] || '').trim() || check.formatted,
              phone: check.formatted,
            };
          })
          .filter((x): x is { name: string; phone: string } => x !== null);

        if (normalized.length > 0) {
          await onSyncMetadata(device.id, { contacts: normalized });
          setSyncNotice(`Synced ${normalized.length} verified contact(s) from phone book.`);
          return;
        }
        setSyncNotice('No valid international contacts were selected.');
        return;
      } catch {
        // Fallback to real manual contact entry if cancelled or unsupported in context
      }
    }
    setShowManualContactSync((v) => !v);
  };

  const handleManualContactSyncSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!device) return;
    setSyncContactSubmitted(true);
    setSyncContactError('');

    const cleanName = syncContactName.trim();
    if (cleanName.length < 2) {
      setSyncContactError('Please enter contact name (at least 2 characters).');
      return;
    }

    const phoneCheck = validateInternationalPhone(syncContactDigits, syncContactCountryIso);
    if (!phoneCheck.valid) {
      setSyncContactError(phoneCheck.error || 'Please enter a valid international mobile number.');
      return;
    }

    try {
      await onSyncMetadata(device.id, {
        contacts: [{ name: cleanName, phone: phoneCheck.formatted }],
      });
      setSyncContactName('');
      setSyncContactDigits('');
      setSyncContactSubmitted(false);
      setShowManualContactSync(false);
      setSyncNotice(`Saved ${cleanName} (${phoneCheck.formatted}) to Control+ Cloud.`);
    } catch (err) {
      setSyncContactError(err instanceof Error ? err.message : 'Unable to sync contact.');
    }
  };

  const handlePushRealScreenFrame = async () => {
    if (!device) return;
    setSyncNotice('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      setSyncNotice('Screen capture (getDisplayMedia) is not supported on this mobile browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      await new Promise((res) => window.setTimeout(res, 200));
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(720, video.videoWidth || 480);
      canvas.height = Math.round(
        canvas.width * ((video.videoHeight || 640) / Math.max(1, video.videoWidth || 480))
      );
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        onEmitMirrorFrame(device.id, canvas.toDataURL('image/jpeg', 0.8), device.activeApp);
        setSyncNotice('Real screen frame streamed to Parent Mirror tab.');
      }
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      setSyncNotice('Screen capture cancelled or permission denied by browser.');
    }
  };

  if (!device) {
    return (
      <div className="min-h-screen overflow-x-hidden pb-10 text-[#241242]">
        <header className="crystal-nav-bar sticky top-0 z-30">
          <div className="mx-auto flex h-16 w-full max-w-[680px] items-center justify-between gap-2 px-3 sm:px-5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <Google1Logo size="sm" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-display text-sm font-extrabold text-[#241242]">
                  Control+ Child App
                </div>
                <div className="truncate text-[10px] font-semibold text-emerald-700">
                  {parentPhone ? `${parentPhone} · ` : ''}
                  {parentEmail} · 0 children registered yet
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onReturnToParentConsole}
              className="crystal-btn-ice inline-flex h-9 shrink-0 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#8c24d0]" />
              Parent App
            </button>
          </div>
        </header>

        <div className="mx-auto w-full max-w-[520px] px-3 pt-6 sm:px-4">
          <section className="crystal-panel rounded-[28px] p-4 sm:p-6">
            <h2 className="font-display text-lg font-extrabold text-[#241242]">
              Register This Child Phone
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#52357d]">
              Signed in as{' '}
              {parentPhone ? (
                <strong className="text-emerald-700">{parentPhone} · </strong>
              ) : null}
              <strong className="break-all text-[#8c24d0]">{parentEmail}</strong>. Register this
              phone now and it will immediately appear in your Parent Control App &amp; sync live.
            </p>

            <form onSubmit={handlePairSubmit} noValidate className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3b2069]">
                  Child Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={pairName}
                  onChange={(e) => setPairName(e.target.value)}
                  placeholder="e.g. Riya Sharma"
                  className="crystal-input h-10 w-full rounded-xl px-3 text-sm"
                />
              </div>

              <InternationalPhoneInput
                id="child-empty-phone"
                label="Child Mobile Number"
                countryIso={pairPhoneCountryIso}
                nationalNumber={pairPhoneDigits}
                onCountryChange={setPairPhoneCountryIso}
                onNumberChange={setPairPhoneDigits}
                required
                showValidation={pairSubmitted}
              />

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3b2069]">
                  Phone Model
                </label>
                <input
                  type="text"
                  value={pairModel}
                  onChange={(e) => setPairModel(e.target.value)}
                  placeholder="e.g. Redmi Note 13"
                  className="crystal-input h-10 w-full rounded-xl px-3 text-xs"
                />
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
                {pairBusy ? 'Registering Child Phone...' : 'Register & Link to Parent Account'}
              </button>
            </form>
          </section>
        </div>
      </div>
    );
  }

  const restrictions = device.restrictions || createDefaultSystemRestrictions();
  const isStealthHidden = Boolean(restrictions.stealthAppHidden);
  const stealthPin = restrictions.stealthAccessCode || '2468';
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

  const handleToggleAppHide = async (nextHidden: boolean) => {
    if (stealthBusy) return;
    if (!nextHidden && !adminUnlocked) {
      setShowPinPrompt(true);
      return;
    }
    setStealthBusy(true);
    try {
      await onUpdateRestrictions(device.id, {
        stealthAppHidden: nextHidden,
        uninstallBlocked: true,
      });
      if (nextHidden) {
        setJustActivatedStealth(true);
        setAdminUnlocked(false);
      } else {
        setJustActivatedStealth(false);
      }
    } finally {
      setStealthBusy(false);
    }
  };

  // When App Hide (Stealth Mode) is active and Parent Admin is locked (and device isn't in SOS lockdown),
  // show the genuine working Calculator Disguise so the child never sees or uninstalls GuardianShield!
  if (isStealthHidden && !adminUnlocked && !device.screenLocked && pairedMode !== 'pair') {
    return (
      <StealthCalculatorDisguise
        expectedPin={stealthPin}
        justHiddenBanner={justActivatedStealth}
        onDismissBanner={() => setJustActivatedStealth(false)}
        onUnlockSecretAdmin={() => {
          setAdminUnlocked(true);
          setJustActivatedStealth(false);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden pb-10 text-[#241242]">
      {/* Sticky Transparent Crystal Child App Header */}
      <header className="crystal-nav-bar sticky top-0 z-30">
        <div className="mx-auto flex h-16 w-full max-w-[680px] items-center justify-between gap-1.5 px-2.5 sm:gap-2 sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
            <span className="luxe-gold-ring-thin inline-flex shrink-0 rounded-full">
              <Google1Logo size="sm" />
            </span>
            <div className="min-w-0">
              <div className="truncate font-display text-[13px] font-extrabold text-[#241242] sm:text-sm">
                <span className="sm:hidden">Control+</span>
                <span className="hidden sm:inline">Control+ Child App</span>
              </div>
              <div className="truncate text-[10px] font-semibold text-emerald-700">
                {device.childName}
                <span className="hidden sm:inline">
                  {' '}
                  · {parentPhone || parentEmail}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={cycleNextTheme}
              aria-label="Switch theme colorway"
              className="luxe-gold-ring-thin inline-flex h-9 w-9 items-center justify-center rounded-full transition hover:scale-105"
            >
              <span className="flex h-full w-full items-center justify-center rounded-full bg-[#7a5216] text-amber-200">
                <Palette className="h-3.5 w-3.5" />
              </span>
            </button>
            <button
              type="button"
              onClick={onReturnToParentConsole}
              className="crystal-btn-ice inline-flex h-9 items-center gap-1 rounded-xl px-2 text-[11px] font-bold whitespace-nowrap sm:px-2.5"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#8c24d0]" />
              Parent<span className="hidden sm:inline"> App</span>
            </button>
            <button
              type="button"
              onClick={() => setPairedMode(pairedMode === 'pair' ? 'active' : 'pair')}
              className="crystal-btn-amber inline-flex h-9 items-center gap-1 rounded-xl px-2 text-[11px] font-bold whitespace-nowrap sm:px-2.5"
            >
              <Plus className="h-3.5 w-3.5" />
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
                adminUnlocked ? 'crystal-btn-violet' : 'crystal-btn-primary'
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
            <span className="truncate text-[11px] font-bold text-[#52357d]">
              Linked under {parentPhone || parentEmail}:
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
          <section className="crystal-panel mx-auto max-w-md rounded-[28px] p-4 sm:p-6">
            <h2 className="font-display text-lg font-extrabold text-[#241242]">
              Register Child Under {parentPhone || parentEmail}
            </h2>
            <p className="mt-1 text-xs text-[#52357d]">
              Adds this child phone directly to your Control+ parent account.
            </p>

            <form onSubmit={handlePairSubmit} noValidate className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3b2069]">
                  Parent Pairing OTP or Group Code <span className="text-rose-500">*</span>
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
                <label className="mb-1 block text-xs font-semibold text-[#3b2069]">
                  Child Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={pairName}
                  onChange={(e) => setPairName(e.target.value)}
                  placeholder="e.g. Riya Sharma"
                  className="crystal-input h-10 w-full rounded-xl px-3 text-sm"
                />
              </div>

              <InternationalPhoneInput
                id="child-pair-phone"
                label="Child Mobile Number"
                countryIso={pairPhoneCountryIso}
                nationalNumber={pairPhoneDigits}
                onCountryChange={setPairPhoneCountryIso}
                onNumberChange={setPairPhoneDigits}
                required
                showValidation={pairSubmitted}
              />

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3b2069]">
                  Phone Model
                </label>
                <input
                  type="text"
                  value={pairModel}
                  onChange={(e) => setPairModel(e.target.value)}
                  placeholder="e.g. Redmi Note 13"
                  className="crystal-input h-10 w-full rounded-xl px-3 text-xs"
                />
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
            {/* Vertical Iridescent Crystal Child Phone Shell */}
            <section className="crystal-phone-shell relative mx-auto w-full max-w-[460px] overflow-hidden rounded-[34px] p-4 sm:p-5">
              {/* Crystal Status Strip */}
              <div className="mb-3 flex items-center justify-between px-1 text-[11px] font-semibold text-[#52357d]">
                <span className="truncate">{device.deviceModel}</span>
                <div className="font-mono-num flex shrink-0 items-center gap-2">
                  <span>{device.networkType}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-[#241242]">{device.battery}%</span>
                </div>
              </div>

              {/* Flagship 8D Emerald-Teal Crystal Protection Hero Card */}
              <div className="crystal-hero-emerald rounded-[26px] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="luxe-gold-ring inline-flex shrink-0 rounded-full">
                      <Google1Logo size="md" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-display text-sm font-extrabold text-white sm:text-base">
                        Control+ · {presetLabel}
                      </div>
                      <div className="truncate text-[11px] font-medium text-emerald-50/95">
                        {device.childName} ·{' '}
                        {restrictions.uninstallBlocked !== false
                          ? 'Admin-PIN Anti-Uninstall Active'
                          : 'Uninstall Unlocked by Admin'}
                      </div>
                    </div>
                  </div>
                  <span className="crystal-btn-hero-glass shrink-0 rounded-full px-3 py-1 text-[10px] font-extrabold tracking-wide text-white uppercase">
                    {isStealthHidden ? 'Stealth ON' : 'Visible'}
                  </span>
                </div>

                {/* 3D Frosted Crystal Stealth App Hide Switch + Polished Number Pill */}
                <div className="crystal-hero-inner-bar mt-3.5 flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/45 bg-white/20 shadow-inner">
                      {isStealthHidden ? (
                        <EyeOff className="h-4 w-4 text-amber-200" />
                      ) : (
                        <Eye className="h-4 w-4 text-white" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-xs font-extrabold text-white">
                          Hide App Icon (Stealth Mode)
                        </span>
                        <span className="crystal-btn-hero-glass font-mono-num inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-extrabold text-white">
                          PIN {stealthPin}=
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[10px] text-emerald-50/90">
                        {isStealthHidden
                          ? `Disguised as Calculator · Dial *#*#${stealthPin}#*#* or ${stealthPin}=`
                          : 'Turn ON to hide icon so child cannot uninstall'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isStealthHidden}
                    aria-label="Toggle Hide App Icon Stealth Mode"
                    disabled={stealthBusy}
                    onClick={() => void handleToggleAppHide(!isStealthHidden)}
                    className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition duration-200 ${
                      isStealthHidden ? 'luxe-olive-switch-pill' : 'luxe-olive-switch-pill-off'
                    }`}
                  >
                    <span
                      className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-[0_3px_8px_rgba(0,40,30,0.28)] transition duration-200 ${
                        isStealthHidden ? 'translate-x-7' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Symmetrical 3D Crystal CST Credits + Acutis Local VPN Pair */}
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div className="crystal-tile rounded-2xl p-3.5">
                  <div className="flex items-center gap-2">
                    <span className="airdroid-badge-amber flex h-7 w-7 shrink-0 items-center justify-center rounded-full">
                      <Coins className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate text-[10px] font-extrabold tracking-wider text-amber-700 uppercase">
                      CST Time Bank
                    </span>
                  </div>
                  <div className="font-mono-num mt-2 text-lg font-extrabold text-[#241242]">
                    {creditBalanceMin}m left
                  </div>
                  <div className="mt-0.5 truncate text-[10px] font-semibold text-[#52357d]">
                    Daily screen credits
                  </div>
                </div>

                <div className="crystal-tile rounded-2xl p-3.5">
                  <div className="flex items-center gap-2">
                    <span className="airdroid-badge-emerald flex h-7 w-7 shrink-0 items-center justify-center rounded-full">
                      <Globe className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate text-[10px] font-extrabold tracking-wider text-emerald-700 uppercase">
                      Acutis Local VPN
                    </span>
                  </div>
                  <div className="font-mono-num mt-2 truncate text-lg font-extrabold text-[#241242]">
                    {restrictions.localDnsVpnActive
                      ? restrictions.dnsBlockedQueriesCount > 0
                        ? `${restrictions.dnsBlockedQueriesCount} Blocked`
                        : 'Active'
                      : 'Paused'}
                  </div>
                  <div className="mt-0.5 truncate text-[10px] font-semibold text-[#52357d]">
                    {restrictions.localDnsVpnActive
                      ? 'DNS sinkhole protecting'
                      : 'Local filter disabled'}
                  </div>
                </div>
              </div>

              {/* 3D Crystal Parent Synced Schedule Strip */}
              {(schoolSched || bedtimeSched) && (
                <div className="crystal-tile mt-2.5 flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-[11px]">
                  <span className="inline-flex shrink-0 items-center gap-2 font-extrabold text-[#3b2069]">
                    <span className="airdroid-badge-violet flex h-7 w-7 shrink-0 items-center justify-center rounded-full">
                      <Clock className="h-3.5 w-3.5" />
                    </span>
                    Schedules
                  </span>
                  <span className="crystal-pill font-mono-num truncate rounded-full px-3 py-1 text-[11px] font-extrabold text-[#241242]">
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
                      className="crystal-pill rounded-xl px-2.5 py-1 text-[10px] font-bold text-rose-700 transition hover:brightness-105 whitespace-nowrap"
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
                    className="crystal-input h-9 min-w-0 flex-1 rounded-xl px-2.5 text-xs"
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
                  <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#241242]">
                    <BookOpen className="h-4 w-4 text-[#8c24d0]" />
                    Study Focus Timer
                  </span>
                  <span className="font-mono-num flex items-center gap-1 text-[11px] font-semibold text-[#52357d]">
                    <BatteryCharging className="h-3.5 w-3.5 text-emerald-600" />
                    {device.battery}%
                  </span>
                </div>

                <div className="crystal-pill mt-2.5 flex items-center justify-between rounded-xl px-3 py-2">
                  <div className="flex items-center gap-3">
                    <CircularProgressRing
                      percent={focusPct}
                      size={46}
                      strokeWidth={5}
                      tone="emerald"
                      label={`${mins}:${secs}`}
                      dialStyle="luxe-radial"
                    />
                    <div>
                      <div className="text-xs font-bold text-[#241242]">Focus Session</div>
                      <div className="text-[11px] text-[#52357d]">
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
                      <RotateCcw className="h-4 w-4 text-[#8c24d0]" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Installed Apps Launcher (Respects OwnDroid Hide & Suspend!) */}
              <div className="mt-3">
                <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-[#52357d]">
                  <span>
                    Installed Apps ({visibleApps.length}
                    {hiddenAppsCount > 0 ? ` · ${hiddenAppsCount} hidden` : ''})
                  </span>
                  <span className="flex items-center gap-1 font-bold text-[#8c24d0]">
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
                                : 'Blocked by Control+ Parent Policy.',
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
                        <span className="mt-1.5 w-full truncate text-[11px] font-bold text-[#241242]">
                          {app.appName}
                        </span>
                        <span
                          className={`font-mono-num mt-0.5 text-[9px] font-bold ${
                            app.blocked
                              ? 'text-rose-600'
                              : app.suspended
                                ? 'text-amber-700'
                                : 'text-emerald-700'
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
              <div className="mt-4 flex items-center justify-between border-t border-white/55 pt-3">
                <span className="text-[11px] font-semibold text-[#52357d]">
                  Admin Settings PIN Locked
                </span>
                <button
                  type="button"
                  onClick={() => setShowPinPrompt(true)}
                  className="crystal-btn-ice inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-[#8c24d0]"
                >
                  <Lock className="h-3 w-3" />
                  Admin PIN
                </button>
              </div>

              {/* Parent Remote Lock Overlay */}
              {device.screenLocked && (
                <div className="crystal-phone-overlay absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center">
                  <div className="airdroid-badge-rose flex h-14 w-14 items-center justify-center rounded-full">
                    <Lock className="h-7 w-7 text-white" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-extrabold text-white">
                    Device Locked by Parent
                  </h3>
                  <p className="mt-1.5 text-xs text-fuchsia-100">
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
                <div className="crystal-phone-overlay absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center">
                  <div className="airdroid-badge-amber flex h-12 w-12 items-center justify-center rounded-full">
                    <AlertTriangle className="h-6 w-6 text-white" />
                  </div>
                  <h3 className="mt-3 font-display text-base font-extrabold text-white">
                    {blockedOverlayApp.name} Restricted
                  </h3>
                  <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-fuchsia-100">
                    {blockedOverlayApp.reason}
                  </p>
                  <button
                    type="button"
                    onClick={() => setBlockedOverlayApp(null)}
                    className="crystal-btn-hero-white mt-4 rounded-xl px-4 py-2 text-xs font-bold"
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
                  <div className="airdroid-badge-amber flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
                    <Lock className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h2 className="font-display text-sm font-extrabold text-[#241242] sm:text-base">
                      Control+ Admin &amp; Anti-Uninstall Vault
                    </h2>
                    <p className="text-xs text-[#52357d]">
                      {restrictions.uninstallBlocked !== false
                        ? 'Cannot be deleted without Admin PIN (OwnDroid Device Owner Locked)'
                        : 'Uninstall lock temporarily opened — re-lock anytime'}
                    </p>
                  </div>
                </div>

                <div className="crystal-tile mt-4 divide-y divide-white/60 rounded-2xl px-3.5">
                  {PIN_PERMISSIONS.map((perm) => (
                    <div
                      key={perm.label}
                      className="flex items-center justify-between gap-2.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-[#241242]">{perm.label}</span>
                        <span className="ml-1.5 text-[#52357d]">· {perm.detail}</span>
                      </div>
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    </div>
                  ))}
                </div>

                {uninstallNotice && (
                  <div className="crystal-chip-emerald mt-3 rounded-2xl px-3.5 py-2.5 text-xs font-bold">
                    {uninstallNotice}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/60 pt-4">
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#52357d]">
                    Admin PIN:{' '}
                    <span className="crystal-pill font-mono-num rounded-full px-2.5 py-0.5 font-extrabold text-[#8c24d0]">
                      {stealthPin}
                    </span>
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setUninstallPinInput('');
                        setUninstallPinError('');
                        setShowUninstallGate(true);
                      }}
                      className="crystal-btn-rose inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Uninstall Control+
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPinPrompt(true)}
                      className="crystal-btn-primary inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-bold"
                    >
                      <Unlock className="h-4 w-4" />
                      Unlock Admin Area
                    </button>
                  </div>
                </div>
              </section>
            ) : (
              <section className="crystal-panel space-y-4 rounded-[26px] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/55 pb-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-display text-base font-extrabold text-[#241242]">
                      Parent Admin Area Unlocked ({device.childName})
                    </h2>
                    <p className="text-xs text-[#52357d]">
                      Sync real browser GNSS GPS, device contacts, live screen &amp; battery telemetry
                    </p>
                  </div>
                  <select
                    aria-label="Select child device in admin area"
                    value={device.id}
                    onChange={(e) => onSelectChildId(e.target.value)}
                    className="crystal-btn-ice h-9 w-full min-w-0 max-w-full rounded-xl px-3 text-xs font-semibold sm:w-auto"
                  >
                    {devices.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.childName} ({d.id})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Stealth Mode (App Hide) Control Inside Parent Admin Vault */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5 ${
                    isStealthHidden ? 'crystal-chip-violet' : 'crystal-tile'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                        isStealthHidden ? 'airdroid-badge-violet' : 'crystal-pill text-[#3b2069]'
                      }`}
                    >
                      {isStealthHidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#241242]">
                        App Hide &amp; Calculator Disguise ({isStealthHidden ? 'ON' : 'OFF'})
                      </div>
                      <div className="text-[11px] text-[#52357d]">
                        {isStealthHidden
                          ? `Icon hidden from child. Lock admin to return to Calculator (Unlock: ${stealthPin}=)`
                          : 'Hides Control+ behind System Calculator & locks APK icon'}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={stealthBusy}
                      onClick={() => void handleToggleAppHide(!isStealthHidden)}
                      className={`h-9 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap ${
                        isStealthHidden ? 'crystal-btn-rose' : 'crystal-btn-violet'
                      }`}
                    >
                      {isStealthHidden ? 'Unhide App Icon' : 'Enable App Hide'}
                    </button>
                    {isStealthHidden && (
                      <button
                        type="button"
                        onClick={() => setAdminUnlocked(false)}
                        className="crystal-btn-ice h-9 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
                      >
                        Return to Disguise
                      </button>
                    )}
                  </div>
                </div>

                {/* Strict Admin-PIN Anti-Uninstall Lock & Custom PIN Control */}
                <div
                  className={`space-y-3 rounded-2xl p-3.5 ${
                    restrictions.uninstallBlocked !== false ? 'crystal-chip-emerald' : 'crystal-chip-amber'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                          restrictions.uninstallBlocked !== false ? 'airdroid-badge-emerald' : 'airdroid-badge-amber'
                        }`}
                      >
                        <ShieldCheck className="h-4 w-4 text-white" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#241242]">
                          Anti-Uninstall Lock ({restrictions.uninstallBlocked !== false ? 'ACTIVE — PIN Required' : 'Temporarily Unlocked'})
                        </div>
                        <div className="text-[11px] text-[#52357d]">
                          Control+ cannot be deleted until Admin PIN ({stealthPin}) is entered.
                        </div>
                      </div>
                    </div>
                    {restrictions.uninstallBlocked !== false ? (
                      <button
                        type="button"
                        onClick={() => {
                          setUninstallPinInput('');
                          setUninstallPinError('');
                          setShowUninstallGate(true);
                        }}
                        className="crystal-btn-rose h-9 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
                      >
                        Verify PIN to Uninstall
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void onUpdateRestrictions(device.id, { uninstallBlocked: true })}
                        className="crystal-btn-emerald h-9 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
                      >
                        Re-Lock Anti-Uninstall
                      </button>
                    )}
                  </div>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setPinUpdateMsg('');
                      const clean = newAdminPin.trim();
                      if (!isValidAdminPinFormat(clean)) {
                        setPinUpdateMsg('Enter 4–6 numeric digits for Admin PIN.');
                        return;
                      }
                      await onUpdateRestrictions(device.id, {
                        stealthAccessCode: clean,
                        uninstallBlocked: true,
                      });
                      setNewAdminPin('');
                      setPinUpdateMsg(`Admin PIN changed to ${clean} & Anti-Uninstall Lock active.`);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={newAdminPin}
                      onChange={(e) => setNewAdminPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="New 4–6 digit Admin PIN"
                      className="crystal-input font-mono-num h-9 min-w-0 flex-1 rounded-xl px-3 text-xs font-bold"
                    />
                    <button
                      type="submit"
                      className="crystal-btn-primary h-9 shrink-0 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
                    >
                      Update PIN
                    </button>
                  </form>
                  {pinUpdateMsg && (
                    <div className="text-[11px] font-bold text-[#8c24d0]">{pinUpdateMsg}</div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleRealHighAccuracyGps}
                    className="crystal-btn-emerald inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    Sync Live GNSS GPS
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleRealBatteryAndNetworkSync()}
                    className="crystal-btn-ice inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
                  >
                    <Radio className="h-3.5 w-3.5 shrink-0 text-[#8c24d0]" />
                    Sync Battery &amp; Network
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleRealContactPickerSync()}
                    className="crystal-btn-primary inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
                  >
                    <PhoneCall className="h-3.5 w-3.5 shrink-0" />
                    Sync Phone Contact
                  </button>

                  <button
                    type="button"
                    onClick={() => void handlePushRealScreenFrame()}
                    className="crystal-btn-violet inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
                  >
                    <MonitorPlay className="h-3.5 w-3.5 shrink-0" />
                    Share Real Screen Frame
                  </button>
                </div>

                {showManualContactSync && (
                  <form
                    onSubmit={handleManualContactSyncSubmit}
                    noValidate
                    className="crystal-tile space-y-2.5 rounded-2xl p-3.5"
                  >
                    <div className="text-xs font-extrabold text-[#241242]">
                      Sync a Verified Phone Contact to Parent Cloud
                    </div>
                    <input
                      type="text"
                      value={syncContactName}
                      onChange={(e) => setSyncContactName(e.target.value)}
                      placeholder="Contact name (min 2 chars)..."
                      className="crystal-input h-9 w-full rounded-xl px-3 text-xs"
                    />
                    <InternationalPhoneInput
                      id="child-sync-contact-phone"
                      label="Contact Mobile Number"
                      countryIso={syncContactCountryIso}
                      nationalNumber={syncContactDigits}
                      onCountryChange={setSyncContactCountryIso}
                      onNumberChange={setSyncContactDigits}
                      required
                      showValidation={syncContactSubmitted}
                      compact
                    />
                    {syncContactError && (
                      <div className="crystal-chip-rose rounded-xl px-3 py-1.5 text-[11px] font-semibold">
                        {syncContactError}
                      </div>
                    )}
                    <button
                      type="submit"
                      className="crystal-btn-primary h-9 w-full rounded-xl text-xs font-bold"
                    >
                      Save Verified Contact to Cloud
                    </button>
                  </form>
                )}

                <div className="crystal-tile flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs">
                  <span className="font-semibold text-[#52357d]">GPS Sensor Status:</span>
                  <span className="font-mono-num font-bold text-emerald-700">{gpsStatusMsg}</span>
                </div>

                {syncNotice && (
                  <div className="crystal-chip-sky rounded-2xl px-4 py-2.5 text-xs font-semibold">
                    {syncNotice}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/55 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowKotlinDocs((v) => !v)}
                    className="crystal-btn-ice inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
                  >
                    <Code2 className="h-3.5 w-3.5 text-[#8c24d0]" />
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
                  <div className="space-y-2 border-t border-white/55 pt-3">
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
                    <pre className="crystal-code-surface font-mono-num max-h-56 overflow-auto rounded-2xl p-3 text-[11px]">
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
        <div className="crystal-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="crystal-panel max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-[28px] p-4 sm:p-6">
            <h3 className="font-display text-base font-extrabold text-[#241242]">
              Parent Admin PIN Verification
            </h3>
            <p className="mt-1 text-xs text-[#52357d]">
              Enter your Parent Admin PIN (default: 2468) to unlock Control+ Child Admin &amp;
              Anti-Uninstall settings.
            </p>
            <form onSubmit={handleVerifyAdminPin} className="mt-4 space-y-3">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                placeholder={`Enter PIN (${stealthPin})`}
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

      {/* Strict Anti-Uninstall PIN Gate Modal */}
      {showUninstallGate && (
        <div className="crystal-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="crystal-panel max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-[28px] p-5">
            <div className="flex items-center gap-3">
              <Google1Logo size="md" />
              <div>
                <h3 className="font-display text-base font-extrabold text-[#241242]">
                  Control+ Uninstall Locked
                </h3>
                <p className="text-[11px] font-semibold text-rose-600">
                  Admin PIN required before app can be deleted
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#52357d]">
              Nothing can remove or disable <strong>Control+</strong> until the exact Parent Admin
              PIN is entered. Failed attempts immediately alert the Parent App.
            </p>
            <form onSubmit={handleUninstallAttemptWithPin} className="mt-4 space-y-3">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={uninstallPinInput}
                onChange={(e) => {
                  setUninstallPinInput(e.target.value.replace(/\D/g, ''));
                  if (uninstallPinError) setUninstallPinError('');
                }}
                placeholder="Enter Admin PIN to Uninstall"
                className="crystal-input font-mono-num h-11 w-full rounded-xl px-3 text-center text-lg font-bold tracking-widest"
              />
              {uninstallPinError && (
                <div className="crystal-chip-rose rounded-xl px-3 py-2 text-xs font-semibold">
                  {uninstallPinError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowUninstallGate(false);
                    setUninstallPinError('');
                  }}
                  className="crystal-btn-ice h-10 rounded-xl text-xs font-semibold"
                >
                  Keep Protected
                </button>
                <button
                  type="submit"
                  className="crystal-btn-rose h-10 rounded-xl text-xs font-bold"
                >
                  Verify PIN &amp; Unlock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
