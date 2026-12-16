import React, { useState } from 'react';
import {
  BatteryCharging,
  Bell,
  ChevronLeft,
  Clock,
  Code2,
  HardDrive,
  Home,
  Lock,
  MapPin,
  MonitorPlay,
  Navigation,
  Palette,
  PhoneCall,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import type { FleetDevice } from '../shared/types';
import {
  HUB_STYLE_OPTIONS,
  LUXE_THEME_OPTIONS,
  type HubViewStyle,
  type LuxeThemeId,
  type LuxeUiPrefs,
} from '../theme/luxeTheme';
import { AppBrand3DIcon } from './AppBrand3DIcon';
import { LuxeSparkles } from './LuxeSparkles';

interface LuxeQuickHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  prefs: LuxeUiPrefs;
  onUpdatePrefs: (patch: Partial<LuxeUiPrefs>) => void;
  device?: FleetDevice;
  devicesCount: number;
  unreadAlertsCount: number;
  stealthEnabled: boolean;
  driveAutoSync: boolean;
  onToggleStealth: () => void;
  onToggleDriveAutoSync: () => void;
  onNavigate: (
    section: 'dual' | 'fleet' | 'map' | 'mirror' | 'apps' | 'contacts' | 'kotlin'
  ) => void;
  onOpenAddChild: () => void;
  onOpenChildPicker: () => void;
  onOpenChildApp: () => void;
}

type HubSection = 'controls' | 'themes';

export const LuxeQuickHubModal: React.FC<LuxeQuickHubModalProps> = ({
  isOpen,
  onClose,
  prefs,
  onUpdatePrefs,
  device,
  devicesCount,
  unreadAlertsCount,
  stealthEnabled,
  driveAutoSync,
  onToggleStealth,
  onToggleDriveAutoSync,
  onNavigate,
  onOpenAddChild,
  onOpenChildPicker,
  onOpenChildApp,
}) => {
  const [leftSection, setLeftSection] = useState<HubSection>('controls');

  if (!isOpen) return null;

  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString([], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  const railButtons: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    orbBg: string;
    active?: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'controls',
      label: 'Controls',
      icon: Home,
      orbBg: 'radial-gradient(circle at 30% 25%, #fde047 0%, #b45309 80%)',
      active: leftSection === 'controls',
      onClick: () => setLeftSection('controls'),
    },
    {
      id: 'themes',
      label: 'Themes',
      icon: Palette,
      orbBg: 'radial-gradient(circle at 30% 25%, #fb7185 0%, #9f1239 80%)',
      active: leftSection === 'themes',
      onClick: () => setLeftSection('themes'),
    },
    {
      id: 'children',
      label: 'Children',
      icon: Users,
      orbBg: 'radial-gradient(circle at 30% 25%, #fdba74 0%, #c2410c 80%)',
      onClick: () => {
        onClose();
        onOpenChildPicker();
      },
    },
    {
      id: 'mirror',
      label: 'Mirror',
      icon: MonitorPlay,
      orbBg: 'radial-gradient(circle at 30% 25%, #fb923c 0%, #9a3412 80%)',
      onClick: () => {
        onClose();
        onNavigate('mirror');
      },
    },
    {
      id: 'gps',
      label: 'GPS Map',
      icon: Navigation,
      orbBg: 'radial-gradient(circle at 30% 25%, #f59e0b 0%, #78350f 80%)',
      onClick: () => {
        onClose();
        onNavigate('map');
      },
    },
    {
      id: 'calls',
      label: 'Calls',
      icon: PhoneCall,
      orbBg: 'radial-gradient(circle at 30% 25%, #f472b6 0%, #9d174d 80%)',
      onClick: () => {
        onClose();
        onNavigate('contacts');
      },
    },
    {
      id: 'apps',
      label: 'App Locks',
      icon: Clock,
      orbBg: 'radial-gradient(circle at 30% 25%, #e879f9 0%, #701a75 80%)',
      onClick: () => {
        onClose();
        onNavigate('apps');
      },
    },
    {
      id: 'fleet',
      label: 'All Fleet',
      icon: SlidersHorizontal,
      orbBg: 'radial-gradient(circle at 30% 25%, #fbbf24 0%, #92400e 80%)',
      onClick: () => {
        onClose();
        onNavigate('fleet');
      },
    },
    {
      id: 'apk',
      label: 'Android APK',
      icon: Code2,
      orbBg: 'radial-gradient(circle at 30% 25%, #fb7185 0%, #881337 80%)',
      onClick: () => {
        onClose();
        onNavigate('kotlin');
      },
    },
    {
      id: 'childapp',
      label: 'Child App',
      icon: Smartphone,
      orbBg: 'radial-gradient(circle at 30% 25%, #c084fc 0%, #6b21a8 80%)',
      onClick: () => {
        onClose();
        onOpenChildApp();
      },
    },
  ];

  const quickLaunchers = railButtons.slice(2, 10);

  const amberRows: Array<{
    id: string;
    label: string;
    checked: boolean;
    onToggle: () => void;
  }> = [
    {
      id: 'telemetry',
      label: 'Top 5-Card Telemetry Dock',
      checked: prefs.showTelemetryStrip,
      onToggle: () => onUpdatePrefs({ showTelemetryStrip: !prefs.showTelemetryStrip }),
    },
    {
      id: 'watch',
      label: 'Gold Analog Watch Dial',
      checked: prefs.showWatchDial,
      onToggle: () => onUpdatePrefs({ showWatchDial: !prefs.showWatchDial }),
    },
    {
      id: 'gauges',
      label: '4-Gauge Speedometer Strip',
      checked: prefs.showFourGauges,
      onToggle: () => onUpdatePrefs({ showFourGauges: !prefs.showFourGauges }),
    },
    {
      id: 'stealth',
      label: 'Hide Child App Icon (Stealth)',
      checked: stealthEnabled,
      onToggle: onToggleStealth,
    },
    {
      id: 'drive',
      label: 'Google Drive Auto-Sync Vault',
      checked: driveAutoSync,
      onToggle: onToggleDriveAutoSync,
    },
  ];

  return (
    <div
      className="crystal-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="luxe-obsidian-modal relative grid max-h-[90vh] w-full max-w-[820px] grid-cols-1 overflow-hidden rounded-[28px] md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        <LuxeSparkles dense />

        {/* Left Navigation Rail (Frosted Bronze Panel + 2-Column Gold Medallions + < & Rose X) */}
        <aside className="flex flex-col justify-between border-b border-amber-200/20 bg-amber-950/45 p-3.5 md:col-span-4 md:border-r md:border-b-0">
          <div>
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="font-display text-xs font-extrabold tracking-wide text-amber-200">
                Menu &amp; Settings
              </span>
              <span className="font-mono-num text-[10px] font-bold text-amber-100">
                {devicesCount} linked
              </span>
            </div>

            <div className="rounded-2xl border border-amber-200/20 bg-amber-900/25 p-2">
              <div className="grid grid-cols-5 gap-2 md:grid-cols-2 md:gap-2.5">
                {railButtons.map((btn) => {
                  const Icon = btn.icon;
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={btn.onClick}
                      className={`flex flex-col items-center gap-1 rounded-2xl p-1.5 text-center transition ${
                        btn.active ? 'bg-white/15 ring-1 ring-amber-300/80' : 'hover:bg-white/10'
                      }`}
                    >
                      <span className="luxe-gold-ring-thin relative flex h-10 w-10 items-center justify-center rounded-full">
                        <LuxeSparkles />
                        <span
                          className="flex h-full w-full items-center justify-center rounded-full text-white"
                          style={{ background: btn.orbBg }}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                      </span>
                      <span className="max-w-full truncate text-[10px] font-bold text-amber-50">
                        {btn.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-center gap-3 border-t border-amber-200/20 pt-3">
            <button
              type="button"
              onClick={() => setLeftSection('controls')}
              aria-label="Back to controls"
              className="luxe-gold-ring-thin relative flex h-9 w-9 items-center justify-center rounded-full transition hover:scale-105"
            >
              <LuxeSparkles />
              <span className="flex h-full w-full items-center justify-center rounded-full bg-[#7a5216] text-white">
                <ChevronLeft className="h-4 w-4" />
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Controls & Quick Hub"
              className="luxe-gold-ring-thin relative flex h-9 w-9 items-center justify-center rounded-full transition hover:scale-105"
            >
              <LuxeSparkles />
              <span className="flex h-full w-full items-center justify-center rounded-full bg-rose-800 text-white">
                <X className="h-4 w-4" />
              </span>
            </button>
          </div>
        </aside>

        {/* Right Pane: Controls & Quick Hub */}
        <div className="max-h-[68vh] space-y-3.5 overflow-y-auto p-4 md:col-span-8 md:max-h-[88vh]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-extrabold text-white sm:text-base">
              Controls &amp; Quick Hub
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenChildPicker();
                }}
                className="crystal-btn-ice inline-flex h-8 items-center gap-1 rounded-full px-3 text-[11px] font-bold whitespace-nowrap"
              >
                <Users className="h-3.5 w-3.5 text-amber-200" />
                Switch Child
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAddChild();
                }}
                className="crystal-btn-amber inline-flex h-8 items-center gap-1 rounded-full px-3 text-[11px] font-extrabold whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Child
              </button>
            </div>
          </div>

          {/* 3x2 Glossy Specular Warm Bento Tiles (Zero Blue / Green / Black) */}
          <div className="rounded-2xl border border-amber-200/20 bg-amber-950/35 p-2.5">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div
                className="luxe-gel-card rounded-2xl p-3 text-white"
                style={{ background: 'linear-gradient(155deg, #fb923c 0%, #c2410c 100%)' }}
              >
                <LuxeSparkles />
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                  <MapPin className="h-3.5 w-3.5 text-amber-100" />
                  <span className="truncate">{device ? device.childName : 'Console'}</span>
                </div>
                <div className="font-mono-num mt-1.5 text-xs font-bold text-white/95">
                  {dateStr} · {timeStr}
                </div>
              </div>

              <div
                className="luxe-gel-card rounded-2xl p-3 text-white"
                style={{ background: 'linear-gradient(155deg, #f472b6 0%, #be185d 100%)' }}
              >
                <LuxeSparkles />
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                  <BatteryCharging className="h-3.5 w-3.5 text-amber-200" />
                  <span>Device Telemetry</span>
                </div>
                <div className="font-mono-num mt-1.5 text-xs font-bold text-white/95">
                  {device ? `${device.battery}% · ${device.networkType}` : 'No child'}
                </div>
              </div>

              <div
                className="luxe-gel-card rounded-2xl p-3 text-white"
                style={{ background: 'linear-gradient(155deg, #c084fc 0%, #6b21a8 100%)' }}
              >
                <LuxeSparkles />
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                  <Lock className="h-3.5 w-3.5 text-amber-200" />
                  <span>Protection Mode</span>
                </div>
                <div className="font-mono-num mt-1.5 text-xs font-bold text-white/95">
                  {device ? device.activePreset || 'FREE_PLAY' : 'STANDBY'}
                </div>
              </div>

              <div
                className="luxe-gel-card rounded-2xl p-3 text-white"
                style={{ background: 'linear-gradient(155deg, #eab308 0%, #92400e 100%)' }}
              >
                <LuxeSparkles />
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-100" />
                  <span>GNSS Signal</span>
                </div>
                <div className="font-mono-num mt-1.5 text-xs font-bold text-white/95">
                  {device && device.accuracy > 0 ? `±${device.accuracy}m Live` : 'Awaiting ping'}
                </div>
              </div>

              <div
                className="luxe-gel-card rounded-2xl p-3 text-white"
                style={{ background: 'linear-gradient(155deg, #fb7185 0%, #be123c 100%)' }}
              >
                <LuxeSparkles />
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                  <Bell className="h-3.5 w-3.5 text-amber-200" />
                  <span>Safety Alerts</span>
                </div>
                <div className="font-mono-num mt-1.5 text-xs font-bold text-white/95">
                  {unreadAlertsCount} unread
                </div>
              </div>

              <div
                className="luxe-gel-card rounded-2xl p-3 text-white"
                style={{ background: 'linear-gradient(155deg, #f59e0b 0%, #b45309 100%)' }}
              >
                <LuxeSparkles />
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                  <HardDrive className="h-3.5 w-3.5 text-white" />
                  <span>Cloud Backup</span>
                </div>
                <div className="font-mono-num mt-1.5 text-xs font-bold text-white/95">
                  {driveAutoSync ? 'Auto-Sync ON' : 'Manual Sync'}
                </div>
              </div>
            </div>
          </div>

          {/* Quick 360° Orb Launcher Grid (Image 7 2x4 grid) */}
          <div className="rounded-2xl border border-amber-200/20 bg-amber-950/35 p-3">
            <div className="mb-2 text-[10px] font-extrabold tracking-wider text-amber-200 uppercase">
              Quick Launchers &amp; Tools
            </div>
            <div className="grid grid-cols-4 gap-2">
              {quickLaunchers.map((btn) => {
                const Icon = btn.icon;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={btn.onClick}
                    className="flex flex-col items-center gap-1 rounded-xl p-1.5 text-center transition hover:bg-white/10"
                  >
                    <span className="luxe-gold-ring-thin relative flex h-10 w-10 items-center justify-center rounded-full">
                      <LuxeSparkles />
                      <span
                        className="flex h-full w-full items-center justify-center rounded-full text-white"
                        style={{ background: btn.orbBg }}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                    </span>
                    <span className="max-w-full truncate text-[10px] font-bold text-amber-50">
                      {btn.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Home Wheel / Hub Card Style Selector */}
          <div className="rounded-2xl border border-amber-200/20 bg-amber-950/35 p-3">
            <div className="mb-2 text-[10px] font-extrabold tracking-wider text-amber-200 uppercase">
              Home Hub Style
            </div>
            <div className="grid grid-cols-3 gap-2">
              {HUB_STYLE_OPTIONS.map((styleOpt) => {
                const active = prefs.hubStyle === styleOpt.id;
                return (
                  <button
                    key={styleOpt.id}
                    type="button"
                    onClick={() => onUpdatePrefs({ hubStyle: styleOpt.id as HubViewStyle })}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition ${
                      active
                        ? 'border-amber-300 bg-white/20 shadow-md'
                        : 'border-amber-200/20 bg-amber-950/45 hover:bg-white/10'
                    }`}
                  >
                    <AppBrand3DIcon appName="Control+" size="sm" goldRim />
                    <span className="text-[11px] font-extrabold text-white">{styleOpt.label}</span>
                    <span className="text-[9px] text-amber-200">{styleOpt.sublabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Backdrop Theme Studio */}
          <div className="rounded-2xl border border-amber-200/20 bg-amber-950/35 p-3">
            <div className="mb-2 text-[10px] font-extrabold tracking-wider text-amber-200 uppercase">
              Backdrop Theme Studio
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {LUXE_THEME_OPTIONS.map((opt) => {
                const active = prefs.theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdatePrefs({ theme: opt.id as LuxeThemeId })}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition ${
                      active
                        ? 'border-amber-300 bg-white/20 shadow-lg'
                        : 'border-amber-200/20 bg-amber-950/45 hover:bg-white/10'
                    }`}
                  >
                    <span className="luxe-gold-ring-thin h-8 w-8 rounded-full">
                      <span
                        className="block h-full w-full rounded-full"
                        style={{ background: opt.swatch }}
                      />
                    </span>
                    <span className="text-[11px] font-extrabold text-white">{opt.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sunlit Honey-Amber Backlit Pill Toggle Switches (Zero Green) */}
          <div className="space-y-2 rounded-2xl border border-amber-200/20 bg-amber-950/35 p-3">
            <div className="mb-1 text-[10px] font-extrabold tracking-wider text-amber-200 uppercase">
              Home Widgets &amp; Guards
            </div>
            {amberRows.map((row) => (
              <button
                key={row.id}
                type="button"
                role="switch"
                aria-checked={row.checked}
                onClick={row.onToggle}
                className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-full px-3.5 py-1.5 text-left transition ${
                  row.checked ? 'luxe-olive-switch-pill' : 'luxe-olive-switch-pill-off'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      row.checked ? 'bg-amber-100 shadow-[0_0_6px_#fef08a]' : 'bg-amber-200/40'
                    }`}
                  />
                  <span className="truncate text-xs font-extrabold">{row.label}</span>
                </span>
                <span
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition ${
                    row.checked
                      ? 'border-amber-100 bg-amber-900/35'
                      : 'border-amber-200/40 bg-amber-950/55'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                      row.checked ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
