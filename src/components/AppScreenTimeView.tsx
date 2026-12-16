import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CameraOff,
  Check,
  Clock,
  Coins,
  Copy,
  EyeOff,
  Gamepad2,
  Globe,
  HardDrive,
  Lock,
  MessageSquareOff,
  Moon,
  PauseCircle,
  PhoneOff,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Sliders,
  Terminal,
  Trash2,
  Usb,
  VolumeX,
} from 'lucide-react';
import {
  canAuthorizeAppUninstall,
  createDefaultSystemRestrictions,
  isScheduleActiveNow,
  isValidAdminPinFormat,
} from '../shared/safetyRules';
import type {
  DeviceSchedules,
  DeviceSystemRestrictions,
  FleetDevice,
} from '../shared/types';
import { AppBrand3DIcon } from './AppBrand3DIcon';
import { CircularProgressRing } from './CircularProgressRing';

interface AppScreenTimeViewProps {
  devices: FleetDevice[];
  selectedDeviceId: string;
  onSelectDevice: (deviceId: string) => void;
  onToggleAppRule: (
    deviceId: string,
    appId: string,
    patch: { blocked?: boolean; hidden?: boolean; suspended?: boolean; dailyLimitMinutes?: number }
  ) => Promise<unknown>;
  onUpdateDevicePolicy: (
    deviceId: string,
    patch: {
      dailyScreenTimeLimitMin?: number;
      schedules?: Partial<DeviceSchedules>;
      categoryAction?: { category: string; blocked: boolean };
    }
  ) => Promise<unknown>;
  onUpdateRestrictions: (
    deviceId: string,
    patch: Partial<DeviceSystemRestrictions>
  ) => Promise<unknown>;
  onAdjustCredits: (deviceId: string, deltaMin: number) => Promise<unknown>;
  onUpdateWebFilter: (
    deviceId: string,
    patch: {
      safeSearchEnabled?: boolean;
      addDomain?: string;
      removeDomain?: string;
      toggleCategory?: string;
    }
  ) => Promise<unknown>;
}

const WEB_CATEGORIES = [
  { id: 'Adult', label: 'Adult & Explicit', desc: '18+ domains & mirror sites' },
  { id: 'Gambling', label: 'Gambling & Betting', desc: 'Casinos, betting & fantasy wagers' },
  { id: 'Malware', label: 'Malware & Phishing', desc: 'Malicious APKs, spyware & scams' },
  { id: 'Social Media', label: 'Social Media & Reels', desc: 'Unfiltered social feeds & chats' },
  { id: 'Proxy / VPN', label: 'VPN & Bypass Proxies', desc: 'DNS tunnels & unblocker proxies' },
  { id: 'Violence', label: 'Violence & Gore', desc: 'Graphic & weapon sites' },
];

const BUDGET_PRESETS = [60, 120, 180, 240];

const ADB_DEVICE_OWNER_CMD =
  'adb shell dpm set-device-owner com.guardianshield.child/.GuardianDeviceAdmin';

export const AppScreenTimeView: React.FC<AppScreenTimeViewProps> = ({
  devices,
  selectedDeviceId,
  onSelectDevice,
  onToggleAppRule,
  onUpdateDevicePolicy,
  onUpdateRestrictions,
  onAdjustCredits,
  onUpdateWebFilter,
}) => {
  const device = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) || devices[0],
    [devices, selectedDeviceId]
  );

  const [activeTab, setActiveTab] = useState<'apps' | 'owndroid' | 'acutis'>('apps');
  const [domainInput, setDomainInput] = useState('');
  const [domainError, setDomainError] = useState('');
  const [draftBudget, setDraftBudget] = useState<number | null>(null);
  const [copiedAdb, setCopiedAdb] = useState(false);
  const [showUninstallPinModal, setShowUninstallPinModal] = useState(false);
  const [uninstallPinInput, setUninstallPinInput] = useState('');
  const [uninstallPinError, setUninstallPinError] = useState('');
  const [adminPinDraft, setAdminPinDraft] = useState('');
  const [adminPinMsg, setAdminPinMsg] = useState('');

  if (!device) return null;

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const restrictions: DeviceSystemRestrictions =
    device.restrictions || createDefaultSystemRestrictions();
  const creditBalanceMin = typeof device.creditBalanceMin === 'number' ? device.creditBalanceMin : 120;

  const schedules: DeviceSchedules = device.schedules || {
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
  };

  const schoolActiveNow = isScheduleActiveNow(schedules.schoolMode, currentMinutes);
  const bedtimeActiveNow = isScheduleActiveNow(schedules.bedtime, currentMinutes);
  const blockedCategories = device.webFilter.blockedCategories || [
    'Adult',
    'Gambling',
    'Malware',
    'Proxy / VPN',
  ];

  const effectiveBudget = draftBudget ?? device.dailyScreenTimeLimitMin;
  const budgetPct = Math.min(
    100,
    Math.round((device.screenTimeUsedMin / Math.max(1, effectiveBudget)) * 100)
  );
  const blockedAppsCount = device.apps.filter((a) => a.blocked || a.hidden || a.suspended).length;

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setDomainError('');
    if (!domainInput.trim()) return;
    try {
      await onUpdateWebFilter(device.id, { addDomain: domainInput.trim() });
      setDomainInput('');
    } catch (err) {
      setDomainError(err instanceof Error ? err.message : 'Invalid domain name');
    }
  };

  const handleCommitBudget = async (minutes: number) => {
    setDraftBudget(null);
    await onUpdateDevicePolicy(device.id, { dailyScreenTimeLimitMin: minutes });
  };

  const updateScheduleField = async (
    key: 'schoolMode' | 'bedtime',
    patch: Partial<DeviceSchedules['schoolMode']>
  ) => {
    await onUpdateDevicePolicy(device.id, {
      schedules: {
        [key]: { ...schedules[key], ...patch },
      },
    });
  };

  const handleCopyAdb = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(ADB_DEVICE_OWNER_CMD).catch(() => {});
    }
    setCopiedAdb(true);
    setTimeout(() => setCopiedAdb(false), 2000);
  };

  const ownDroidToggles: Array<{
    key: keyof Omit<DeviceSystemRestrictions, 'dnsBlockedQueriesCount' | 'stealthAccessCode'>;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      key: 'stealthAppHidden',
      label: 'Hide Child App Icon (Stealth Mode)',
      desc: 'Disguises app as Calculator (unlock 2468=) & hides APK launcher icon (*#*#2468#*#*)',
      icon: EyeOff,
    },
    {
      key: 'uninstallBlocked',
      label: 'Block App Uninstall (Admin PIN Lock)',
      desc: 'Prevent child from deleting Google 1 without Admin PIN',
      icon: ShieldCheck,
    },
    {
      key: 'cameraDisabled',
      label: 'Disable Camera Hardware',
      desc: 'DevicePolicyManager setCameraDisabled(true)',
      icon: CameraOff,
    },
    {
      key: 'usbTransferDisabled',
      label: 'Disable USB Data Transfer',
      desc: 'DISALLOW_USB_FILE_TRANSFER & ADB block',
      icon: Usb,
    },
    {
      key: 'outgoingCallsDisabled',
      label: 'Disable Outgoing Calls',
      desc: 'DISALLOW_OUTGOING_CALLS (SOS always allowed)',
      icon: PhoneOff,
    },
    {
      key: 'smsDisabled',
      label: 'Disable SMS Messaging',
      desc: 'DISALLOW_SMS system-wide restriction',
      icon: MessageSquareOff,
    },
    {
      key: 'factoryResetDisabled',
      label: 'Block Factory Reset',
      desc: 'DISALLOW_FACTORY_RESET anti-tamper guard',
      icon: HardDrive,
    },
    {
      key: 'safeBootDisabled',
      label: 'Block Android Safe Boot',
      desc: 'DISALLOW_SAFE_BOOT bypass protection',
      icon: ShieldAlert,
    },
  ];

  return (
    <div className="space-y-4">
      {/* AirDroid Sapphire Header + 3-Engine Segmented Switcher */}
      <section className="crystal-hero rounded-[28px] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-base font-extrabold text-white sm:text-lg">
              Apps, OwnDroid Device Owner, Acutis VPN &amp; CST
            </h2>
            <p className="mt-0.5 text-xs text-blue-100">
              Credit-based screen limits, system-level hide/suspend &amp; on-device local DNS firewall
            </p>
          </div>

          <select
            aria-label="Select child device for app policies"
            value={device.id}
            onChange={(e) => {
              setDraftBudget(null);
              onSelectDevice(e.target.value);
            }}
            className="crystal-btn-hero-glass h-9 w-full min-w-0 max-w-full rounded-xl pl-3 pr-8 text-xs font-bold sm:w-auto"
          >
            {devices.slice(0, 40).map((d) => (
              <option key={d.id} value={d.id}>
                {d.childName} ({d.id})
              </option>
            ))}
          </select>
        </div>

        {/* 3-Tab Frosted Hero Switcher */}
        <div className="mt-4 grid grid-cols-3 gap-1 rounded-2xl border border-white/25 bg-white/15 p-1 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setActiveTab('apps')}
            className={`inline-flex min-h-[40px] min-w-0 items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-bold transition sm:gap-1.5 sm:px-2 sm:text-xs ${
              activeTab === 'apps' ? 'crystal-btn-hero-white' : 'text-blue-50 hover:text-white'
            }`}
          >
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Apps &amp; CST</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('owndroid')}
            className={`inline-flex min-h-[40px] min-w-0 items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-bold transition sm:gap-1.5 sm:px-2 sm:text-xs ${
              activeTab === 'owndroid' ? 'crystal-btn-hero-white' : 'text-blue-50 hover:text-white'
            }`}
          >
            <Shield className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">OwnDroid</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('acutis')}
            className={`inline-flex min-h-[40px] min-w-0 items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-bold transition sm:gap-1.5 sm:px-2 sm:text-xs ${
              activeTab === 'acutis' ? 'crystal-btn-hero-white' : 'text-blue-50 hover:text-white'
            }`}
          >
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Acutis VPN</span>
          </button>
        </div>
      </section>

      {/* ==================== TAB 1: APPS + CST CREDITS & KIOSK ==================== */}
      {activeTab === 'apps' && (
        <div className="space-y-4">
          {/* CST Credit-Based Screen Time Bank & Kiosk Tamper Guard */}
          <section className="crystal-panel rounded-[26px] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Coins className="h-4 w-4 text-amber-500" />
                <h3 className="font-display text-sm font-extrabold text-slate-900">
                  CST Credit-Based Screen Time Bank
                </h3>
              </div>
              <span className="font-mono-num text-xs font-bold text-amber-600">
                {creditBalanceMin}m credits available
              </span>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-mono-num text-2xl font-extrabold text-slate-900">
                  {Math.floor(creditBalanceMin / 60)}h {creditBalanceMin % 60}m
                </div>
                <p className="text-[11px] text-slate-500">
                  Reward homework or deduct minutes instantly on {device.childName}&apos;s phone
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onAdjustCredits(device.id, 15)}
                  className="crystal-btn-emerald h-10 rounded-xl px-3.5 text-xs font-bold"
                >
                  +15m
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustCredits(device.id, 30)}
                  className="crystal-btn-primary h-10 rounded-xl px-3.5 text-xs font-bold"
                >
                  +30m
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustCredits(device.id, -15)}
                  className="crystal-btn-rose h-10 rounded-xl px-3.5 text-xs font-bold"
                >
                  -15m
                </button>
              </div>
            </div>

            {/* CST Anti-Tamper Kiosk Toggles */}
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="crystal-tile flex items-center justify-between gap-2 rounded-2xl p-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Lock className="h-4 w-4 shrink-0 text-rose-500" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-slate-900">
                      Disable Home / Back / Recents
                    </div>
                    <div className="truncate text-[11px] text-slate-500">
                      CST Kiosk lock when time expires
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateRestrictions(device.id, {
                      kioskNavButtonsDisabled: !restrictions.kioskNavButtonsDisabled,
                    })
                  }
                  className={`rounded-xl px-3 py-1.5 text-[11px] font-bold whitespace-nowrap ${
                    restrictions.kioskNavButtonsDisabled ? 'crystal-btn-emerald' : 'crystal-btn-ice'
                  }`}
                >
                  {restrictions.kioskNavButtonsDisabled ? 'Locked' : 'Off'}
                </button>
              </div>

              <div className="crystal-tile flex items-center justify-between gap-2 rounded-2xl p-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <VolumeX className="h-4 w-4 shrink-0 text-blue-600" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-slate-900">
                      Auto-Pause Media on Block
                    </div>
                    <div className="truncate text-[11px] text-slate-500">
                      Stops YouTube/Spotify audio instantly
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateRestrictions(device.id, {
                      autoPauseMedia: !restrictions.autoPauseMedia,
                    })
                  }
                  className={`rounded-xl px-3 py-1.5 text-[11px] font-bold whitespace-nowrap ${
                    restrictions.autoPauseMedia ? 'crystal-btn-emerald' : 'crystal-btn-ice'
                  }`}
                >
                  {restrictions.autoPauseMedia ? 'Active' : 'Off'}
                </button>
              </div>
            </div>
          </section>

          {/* Daily Screen Time Budget */}
          <section className="crystal-panel rounded-[26px] p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-blue-600" />
                <h3 className="font-display text-sm font-extrabold text-slate-900">
                  Daily Screen Budget
                </h3>
              </div>
              <span className="font-mono-num text-xs font-bold text-blue-600">
                {device.screenTimeUsedMin}m / {effectiveBudget}m
              </span>
            </div>

            <div className="mt-4 flex items-center gap-4">
              <CircularProgressRing
                percent={budgetPct}
                size={66}
                strokeWidth={6}
                tone={budgetPct >= 95 ? 'rose' : budgetPct >= 75 ? 'amber' : 'sky'}
                label={`${budgetPct}%`}
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-slate-900">
                  {device.childName}&apos;s Daily Allowance
                </div>
                <div className="font-mono-num mt-0.5 text-[11px] text-slate-500">
                  {Math.max(0, effectiveBudget - device.screenTimeUsedMin)}m left today ·{' '}
                  {blockedAppsCount}/{device.apps.length} restricted
                </div>
                <input
                  type="range"
                  min={30}
                  max={480}
                  step={15}
                  aria-label="Daily screen time budget in minutes"
                  value={effectiveBudget}
                  onChange={(e) => setDraftBudget(Number(e.target.value))}
                  onMouseUp={(e) => handleCommitBudget(Number((e.target as HTMLInputElement).value))}
                  onTouchEnd={(e) => handleCommitBudget(Number((e.target as HTMLInputElement).value))}
                  onKeyUp={(e) => handleCommitBudget(Number((e.target as HTMLInputElement).value))}
                  className="mt-2.5 w-full accent-blue-600"
                />
              </div>
            </div>

            <div className="mt-3.5 grid grid-cols-4 gap-2">
              {BUDGET_PRESETS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => handleCommitBudget(mins)}
                  className={`font-mono-num h-9 rounded-xl text-xs font-bold whitespace-nowrap ${
                    effectiveBudget === mins ? 'crystal-btn-primary' : 'crystal-btn-ice'
                  }`}
                >
                  {mins >= 60 ? `${mins / 60}h` : `${mins}m`}
                </button>
              ))}
            </div>
          </section>

          {/* Smart Downtime Schedules */}
          <section className="crystal-panel rounded-[26px] p-4 sm:p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-indigo-600" />
                <h3 className="font-display text-sm font-extrabold text-slate-900">
                  Bedtime &amp; School Downtime Schedules
                </h3>
              </div>
              <span className="text-[11px] font-semibold text-slate-500">Auto-enforced</span>
            </div>

            <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
              <div className="crystal-tile rounded-2xl p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <BookOpen className="h-4 w-4 shrink-0 text-blue-600" />
                    <span className="truncate text-xs font-extrabold text-slate-900">
                      School Hours
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateScheduleField('schoolMode', { enabled: !schedules.schoolMode.enabled })
                    }
                    className={`rounded-xl px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${
                      schedules.schoolMode.enabled ? 'crystal-btn-emerald' : 'crystal-btn-ice'
                    }`}
                  >
                    {schedules.schoolMode.enabled ? 'Enabled' : 'Paused'}
                  </button>
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  Blocks games &amp; social ·{' '}
                  <span className={schoolActiveNow ? 'font-bold text-emerald-600' : ''}>
                    {schoolActiveNow ? 'Active now' : 'Scheduled'}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Start
                    </span>
                    <input
                      type="time"
                      value={schedules.schoolMode.startTime}
                      onChange={(e) =>
                        updateScheduleField('schoolMode', { startTime: e.target.value })
                      }
                      className="crystal-input font-mono-num mt-1 h-9 w-full rounded-xl px-2 text-xs font-semibold"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      End
                    </span>
                    <input
                      type="time"
                      value={schedules.schoolMode.endTime}
                      onChange={(e) =>
                        updateScheduleField('schoolMode', { endTime: e.target.value })
                      }
                      className="crystal-input font-mono-num mt-1 h-9 w-full rounded-xl px-2 text-xs font-semibold"
                    />
                  </label>
                </div>
              </div>

              <div className="crystal-tile rounded-2xl p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <Moon className="h-4 w-4 shrink-0 text-violet-600" />
                    <span className="truncate text-xs font-extrabold text-slate-900">
                      Bedtime Lock
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateScheduleField('bedtime', { enabled: !schedules.bedtime.enabled })
                    }
                    className={`rounded-xl px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${
                      schedules.bedtime.enabled ? 'crystal-btn-violet' : 'crystal-btn-ice'
                    }`}
                  >
                    {schedules.bedtime.enabled ? 'Enabled' : 'Paused'}
                  </button>
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  Locks screen overnight ·{' '}
                  <span className={bedtimeActiveNow ? 'font-bold text-violet-600' : ''}>
                    {bedtimeActiveNow ? 'Active now' : 'Scheduled'}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Sleep
                    </span>
                    <input
                      type="time"
                      value={schedules.bedtime.startTime}
                      onChange={(e) => updateScheduleField('bedtime', { startTime: e.target.value })}
                      className="crystal-input font-mono-num mt-1 h-9 w-full rounded-xl px-2 text-xs font-semibold"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Wake
                    </span>
                    <input
                      type="time"
                      value={schedules.bedtime.endTime}
                      onChange={(e) => updateScheduleField('bedtime', { endTime: e.target.value })}
                      className="crystal-input font-mono-num mt-1 h-9 w-full rounded-xl px-2 text-xs font-semibold"
                    />
                  </label>
                </div>
              </div>
            </div>
          </section>

          {/* Installed Apps with OwnDroid Hide / Suspend / Block */}
          <section className="crystal-panel rounded-[26px] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-sm font-extrabold text-slate-900">
                  Installed Apps — Block, Hide &amp; Suspend
                </h3>
                <p className="text-[11px] text-slate-500">
                  OwnDroid Device Owner Hide/Suspend + per-app minute timers
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDevicePolicy(device.id, {
                      categoryAction: { category: 'Gaming', blocked: true },
                    })
                  }
                  className="crystal-btn-rose inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold"
                >
                  <Gamepad2 className="h-3.5 w-3.5" />
                  Block Gaming
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDevicePolicy(device.id, {
                      categoryAction: { category: 'Social', blocked: true },
                    })
                  }
                  className="crystal-btn-amber inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold"
                >
                  <ShieldOff className="h-3.5 w-3.5" />
                  Block Social
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDevicePolicy(device.id, {
                      categoryAction: { category: 'ALL', blocked: false },
                    })
                  }
                  className="crystal-btn-emerald inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Unblock All
                </button>
              </div>
            </div>

            <div className="mt-3.5 space-y-2.5">
              {device.apps.map((app) => {
                const pct = Math.min(
                  100,
                  Math.round((app.minutesUsedToday / Math.max(1, app.dailyLimitMinutes)) * 100)
                );
                const overLimit = app.minutesUsedToday >= app.dailyLimitMinutes;
                return (
                  <div key={app.id} className="crystal-tile rounded-2xl p-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <AppBrand3DIcon appName={app.appName} size="md" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="text-sm font-extrabold text-slate-900">
                              {app.appName}
                            </span>
                            <span className="text-[11px] font-bold text-blue-600">
                              {app.category}
                            </span>
                            {app.hidden && (
                              <span className="text-[10px] font-bold uppercase text-violet-600">
                                Hidden
                              </span>
                            )}
                            {app.suspended && (
                              <span className="text-[10px] font-bold uppercase text-amber-600">
                                Suspended
                              </span>
                            )}
                            {app.blocked && (
                              <span className="text-[10px] font-bold uppercase text-rose-600">
                                Blocked
                              </span>
                            )}
                          </div>
                          <div className="font-mono-num mt-0.5 truncate text-[11px] text-slate-500">
                            {app.minutesUsedToday}m / {app.dailyLimitMinutes}m · {app.packageName}
                          </div>
                        </div>
                      </div>
                      <CircularProgressRing
                        percent={pct}
                        size={42}
                        strokeWidth={4}
                        tone={app.blocked || overLimit ? 'rose' : 'sky'}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                      <select
                        aria-label={`Daily limit for ${app.appName}`}
                        value={app.dailyLimitMinutes}
                        onChange={(e) =>
                          onToggleAppRule(device.id, app.id, {
                            dailyLimitMinutes: Number(e.target.value),
                          })
                        }
                        className="font-mono-num crystal-btn-ice h-8 rounded-xl px-2.5 text-[11px] font-bold"
                      >
                        {[15, 30, 45, 60, 90, 120, 180].map((m) => (
                          <option key={m} value={m}>
                            {m}m limit
                          </option>
                        ))}
                      </select>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onToggleAppRule(device.id, app.id, { hidden: !app.hidden })
                          }
                          aria-label={`${app.hidden ? 'Unhide' : 'Hide'} ${app.appName}`}
                          className={`inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold ${
                            app.hidden ? 'crystal-btn-violet' : 'crystal-btn-ice'
                          }`}
                        >
                          <EyeOff className="h-3 w-3" />
                          {app.hidden ? 'Unhide' : 'Hide'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onToggleAppRule(device.id, app.id, { suspended: !app.suspended })
                          }
                          aria-label={`${app.suspended ? 'Resume' : 'Suspend'} ${app.appName}`}
                          className={`inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold ${
                            app.suspended ? 'crystal-btn-amber' : 'crystal-btn-ice'
                          }`}
                        >
                          <PauseCircle className="h-3 w-3" />
                          {app.suspended ? 'Resume' : 'Suspend'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onToggleAppRule(device.id, app.id, { blocked: !app.blocked })
                          }
                          aria-label={`${app.blocked ? 'Unblock' : 'Block'} ${app.appName}`}
                          className={`inline-flex h-8 min-w-[78px] items-center justify-center gap-1 rounded-xl px-2.5 text-[11px] font-bold ${
                            app.blocked ? 'crystal-btn-emerald' : 'crystal-btn-rose'
                          }`}
                        >
                          {app.blocked ? 'Unblock' : 'Block'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 2: OWNDROID DEVICE OWNER ==================== */}
      {activeTab === 'owndroid' && (
        <div className="space-y-4">
          <section className="crystal-panel rounded-[26px] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-sm font-extrabold text-slate-900">
                  OwnDroid System-Level Restrictions
                </h3>
                <p className="text-[11px] text-slate-500">
                  Deep Android Device Owner API controls (no root required via ADB or Shizuku)
                </p>
              </div>
              <span className="text-[11px] font-bold text-emerald-600">Device Owner API</span>
            </div>

            <div className="mt-3.5 space-y-2.5">
              {ownDroidToggles.map((item) => {
                const Icon = item.icon;
                const active = Boolean(restrictions[item.key]);
                return (
                  <div
                    key={item.key}
                    className={`flex items-center justify-between gap-3 rounded-2xl p-3.5 ${
                      active ? 'crystal-chip-sky' : 'crystal-tile'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                          active ? 'airdroid-badge-sky' : 'crystal-pill text-slate-600'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-slate-900">
                          {item.label}
                        </div>
                        <div className="truncate text-[11px] text-slate-600">{item.desc}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (item.key === 'uninstallBlocked' && active) {
                          setUninstallPinInput('');
                          setUninstallPinError('');
                          setShowUninstallPinModal(true);
                          return;
                        }
                        void onUpdateRestrictions(device.id, { [item.key]: !active });
                      }}
                      aria-label={`Toggle ${item.label}`}
                      className={`h-9 min-w-[84px] shrink-0 rounded-xl px-3 text-xs font-bold ${
                        active ? 'crystal-btn-rose' : 'crystal-btn-ice'
                      }`}
                    >
                      {active ? 'Blocked' : 'Allowed'}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Admin PIN Configuration for Anti-Uninstall & Stealth Access */}
            <div className="crystal-tile mt-4 space-y-2.5 rounded-2xl p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-slate-900">
                    Admin &amp; Anti-Uninstall PIN
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Google 1 cannot be uninstalled on the child phone until this 4–6 digit PIN is entered.
                  </div>
                </div>
                <span className="crystal-pill font-mono-num rounded-full px-3 py-1 text-xs font-extrabold text-blue-700">
                  Active PIN: {restrictions.stealthAccessCode || '2468'}
                </span>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAdminPinMsg('');
                  const next = adminPinDraft.trim();
                  if (!isValidAdminPinFormat(next)) {
                    setAdminPinMsg('Enter a valid 4–6 digit numeric Admin PIN.');
                    return;
                  }
                  await onUpdateRestrictions(device.id, {
                    stealthAccessCode: next,
                    uninstallBlocked: true,
                  });
                  setAdminPinDraft('');
                  setAdminPinMsg(`Admin PIN updated to ${next} · Anti-Uninstall Lock active.`);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={adminPinDraft}
                  onChange={(e) => setAdminPinDraft(e.target.value.replace(/\D/g, ''))}
                  placeholder="Set new 4–6 digit Admin PIN"
                  className="crystal-input font-mono-num h-9 min-w-0 flex-1 rounded-xl px-3 text-xs font-bold"
                />
                <button
                  type="submit"
                  className="crystal-btn-primary h-9 shrink-0 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap"
                >
                  Save Admin PIN
                </button>
              </form>
              {adminPinMsg && (
                <div className="text-[11px] font-bold text-blue-700">{adminPinMsg}</div>
              )}
            </div>
          </section>

          {/* ADB / Shizuku Provisioning Command Card */}
          <section className="crystal-panel rounded-[26px] p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-emerald-600" />
              <h3 className="font-display text-sm font-extrabold text-slate-900">
                ADB / Shizuku Non-Root Device Owner Setup
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Run once on the child Android phone via USB ADB or Shizuku to unlock OwnDroid hardware
              locks, hidden apps, and uninstall protection without root:
            </p>
            <div className="crystal-tile mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl p-3">
              <code className="font-mono-num break-all text-[11px] font-bold text-emerald-700">
                {ADB_DEVICE_OWNER_CMD}
              </code>
              <button
                type="button"
                onClick={handleCopyAdb}
                className="crystal-btn-primary inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-[11px] font-bold"
              >
                {copiedAdb ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedAdb ? 'Copied' : 'Copy ADB'}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 3: ACUTIS LOCAL VPN / DNS FIREWALL ==================== */}
      {activeTab === 'acutis' && (
        <div className="space-y-4">
          <section className="crystal-panel rounded-[26px] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="airdroid-badge-emerald flex h-10 w-10 items-center justify-center rounded-full">
                  <Globe className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-extrabold text-slate-900">
                    Acutis On-Device Local VPN &amp; DNS Firewall
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Zero external server · Filters adult, gambling, malware &amp; social DNS locally
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdateRestrictions(device.id, {
                    localDnsVpnActive: !restrictions.localDnsVpnActive,
                  })
                }
                aria-label="Toggle Acutis Local VPN DNS Firewall"
                className={`h-10 rounded-2xl px-4 text-xs font-bold whitespace-nowrap ${
                  restrictions.localDnsVpnActive ? 'crystal-btn-emerald' : 'crystal-btn-rose'
                }`}
              >
                {restrictions.localDnsVpnActive ? 'Local VPN Active' : 'VPN Paused'}
              </button>
            </div>

            {/* Firewall Live Telemetry */}
            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              <div className="crystal-tile rounded-2xl p-3">
                <div className="text-[11px] font-semibold text-slate-500">
                  DNS Threats Sinkholed Today
                </div>
                <div className="font-mono-num mt-1 text-xl font-extrabold text-emerald-600">
                  {restrictions.dnsBlockedQueriesCount}
                </div>
              </div>
              <div className="crystal-tile flex items-center justify-between gap-2 rounded-2xl p-3">
                <div>
                  <div className="text-[11px] font-semibold text-slate-500">Safe Search</div>
                  <div className="mt-1 text-xs font-extrabold text-slate-900">
                    {device.webFilter.safeSearchEnabled ? 'Strict Active' : 'Disabled'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateWebFilter(device.id, {
                      safeSearchEnabled: !device.webFilter.safeSearchEnabled,
                    })
                  }
                  className={`rounded-xl px-3 py-1.5 text-[11px] font-bold ${
                    device.webFilter.safeSearchEnabled ? 'crystal-btn-emerald' : 'crystal-btn-ice'
                  }`}
                >
                  {device.webFilter.safeSearchEnabled ? 'On' : 'Off'}
                </button>
              </div>
            </div>

            {/* Category Block Grid */}
            <div className="mt-4">
              <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                DNS Block Categories ({blockedCategories.length} active)
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {WEB_CATEGORIES.map((cat) => {
                  const isBlocked = blockedCategories.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => onUpdateWebFilter(device.id, { toggleCategory: cat.id })}
                      className={`flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left transition ${
                        isBlocked ? 'crystal-chip-rose' : 'crystal-tile'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-slate-900">
                          {cat.label}
                        </div>
                        <div className="truncate text-[10px] text-slate-600">{cat.desc}</div>
                      </div>
                      <span
                        className={`shrink-0 text-[11px] font-bold ${
                          isBlocked ? 'text-rose-700' : 'text-emerald-600'
                        }`}
                      >
                        {isBlocked ? 'Blocked' : 'Allowed'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Blocked Domains */}
            <div className="mt-4 border-t border-slate-100 pt-4">
              <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Custom DNS Blocklist ({device.webFilter.blockedDomains.length})
              </div>
              <form onSubmit={handleAddDomain} className="flex gap-2">
                <input
                  type="text"
                  value={domainInput}
                  onChange={(e) => {
                    setDomainInput(e.target.value);
                    if (domainError) setDomainError('');
                  }}
                  placeholder="e.g. anon-chat.io or betting-site.com"
                  className="crystal-input h-10 min-w-0 flex-1 rounded-xl px-3 text-xs"
                />
                <button
                  type="submit"
                  className="crystal-btn-primary h-10 shrink-0 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap sm:px-4"
                >
                  Block Domain
                </button>
              </form>
              {domainError && (
                <div className="crystal-chip-rose mt-2 rounded-xl px-3 py-2 text-xs font-semibold">
                  {domainError}
                </div>
              )}

              <div className="mt-3 max-h-48 space-y-2 overflow-y-auto pr-0.5">
                {device.webFilter.blockedDomains.map((domain) => (
                  <div
                    key={domain}
                    className="crystal-tile flex items-center justify-between rounded-xl px-3.5 py-2 text-xs"
                  >
                    <span className="font-mono-num truncate font-bold text-rose-600">
                      {domain}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateWebFilter(device.id, { removeDomain: domain })}
                      aria-label={`Remove blocked domain ${domain}`}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Admin PIN Gate Modal before Anti-Uninstall Lock can be disabled */}
      {showUninstallPinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-sm sm:p-4">
          <div className="crystal-panel w-full max-w-sm rounded-[28px] p-5">
            <div className="flex items-center gap-2.5">
              <div className="airdroid-badge-rose flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
                <Lock className="h-5 w-5 text-white" />
              </div>
              <div>
                <h3 className="font-display text-sm font-extrabold text-slate-900">
                  Admin PIN Required to Unlock Uninstall
                </h3>
                <p className="text-[11px] text-slate-500">
                  Google 1 cannot be deleted until the Admin PIN is verified.
                </p>
              </div>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const check = canAuthorizeAppUninstall(restrictions, uninstallPinInput);
                if (!check.allowed) {
                  setUninstallPinError(check.reason);
                  return;
                }
                await onUpdateRestrictions(device.id, { uninstallBlocked: false });
                setShowUninstallPinModal(false);
                setUninstallPinInput('');
                setUninstallPinError('');
              }}
              className="mt-4 space-y-3"
            >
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
                placeholder={`Enter Admin PIN (${restrictions.stealthAccessCode || '2468'})`}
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
                    setShowUninstallPinModal(false);
                    setUninstallPinError('');
                  }}
                  className="crystal-btn-ice h-10 rounded-xl text-xs font-semibold"
                >
                  Keep Locked
                </button>
                <button
                  type="submit"
                  className="crystal-btn-rose h-10 rounded-xl text-xs font-bold"
                >
                  Verify &amp; Unlock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
