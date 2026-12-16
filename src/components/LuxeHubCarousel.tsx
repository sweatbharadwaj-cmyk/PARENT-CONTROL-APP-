import React, { useMemo, useState } from 'react';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutGrid,
  Lock,
  MonitorPlay,
  Navigation,
  PhoneCall,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Unlock,
} from 'lucide-react';
import type { FleetDevice } from '../shared/types';
import type { HubViewStyle } from '../theme/luxeTheme';
import { LuxeSparkles } from './LuxeSparkles';

export interface HubActionItem {
  id: string;
  category: 'monitor' | 'safety' | 'controls';
  title: string;
  subtitle: string;
  gelGradient: string;
  medallionGradient: string;
  icon: React.ComponentType<{ className?: string }>;
  onAction: () => void;
  active?: boolean;
}

interface LuxeHubCarouselProps {
  device: FleetDevice;
  hubStyle: HubViewStyle;
  onJumpToMirror: () => void;
  onOpenMap: () => void;
  onOpenContacts: () => void;
  onToggleLock: () => void;
  onToggleAlarm: () => void;
  onOpenApps: () => void;
  onOpenQuickHub: () => void;
}

type CategoryFilter = 'all' | 'monitor' | 'safety' | 'controls';

export const LuxeHubCarousel: React.FC<LuxeHubCarouselProps> = ({
  device,
  hubStyle,
  onJumpToMirror,
  onOpenMap,
  onOpenContacts,
  onToggleLock,
  onToggleAlarm,
  onOpenApps,
  onOpenQuickHub,
}) => {
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const items = useMemo<HubActionItem[]>(
    () => [
      {
        id: 'mirror',
        category: 'monitor',
        title: 'Screen Mirroring',
        subtitle: 'Watch phone live',
        gelGradient: 'linear-gradient(155deg, #fb923c 0%, #c2410c 100%)',
        medallionGradient: 'radial-gradient(circle at 30% 25%, #fdba74 0%, #9a3412 75%)',
        icon: MonitorPlay,
        onAction: onJumpToMirror,
      },
      {
        id: 'gps',
        category: 'safety',
        title: 'Exact GPS Map',
        subtitle: device.accuracy > 0 ? `±${device.accuracy}m geofence` : 'Awaiting GPS ping',
        gelGradient: 'linear-gradient(155deg, #fbbf24 0%, #b45309 100%)',
        medallionGradient: 'radial-gradient(circle at 30% 25%, #fde047 0%, #78350f 75%)',
        icon: Navigation,
        onAction: onOpenMap,
      },
      {
        id: 'calls',
        category: 'monitor',
        title: 'Calls & SMS Logs',
        subtitle: 'KidSafe & audit',
        gelGradient: 'linear-gradient(155deg, #f472b6 0%, #be185d 100%)',
        medallionGradient: 'radial-gradient(circle at 30% 25%, #f9a8d4 0%, #831843 75%)',
        icon: PhoneCall,
        onAction: onOpenContacts,
      },
      {
        id: 'lock',
        category: 'controls',
        title: device.screenLocked ? 'Unlock Phone' : 'Lock Phone',
        subtitle: device.screenLocked ? 'Locked right now' : 'Instant remote lock',
        gelGradient: device.screenLocked
          ? 'linear-gradient(155deg, #f59e0b 0%, #b45309 100%)'
          : 'linear-gradient(155deg, #fb7185 0%, #be123c 100%)',
        medallionGradient: device.screenLocked
          ? 'radial-gradient(circle at 30% 25%, #fde047 0%, #78350f 75%)'
          : 'radial-gradient(circle at 30% 25%, #fb7185 0%, #881337 75%)',
        icon: device.screenLocked ? Unlock : Lock,
        onAction: onToggleLock,
        active: device.screenLocked,
      },
      {
        id: 'alarm',
        category: 'safety',
        title: device.alarmRinging ? 'Silence Alarm' : 'Ring Device',
        subtitle: device.alarmRinging ? 'Siren ringing now' : 'Find child phone',
        gelGradient: 'linear-gradient(155deg, #fde047 0%, #d97706 100%)',
        medallionGradient: 'radial-gradient(circle at 30% 25%, #fbbf24 0%, #78350f 75%)',
        icon: Bell,
        onAction: onToggleAlarm,
        active: device.alarmRinging,
      },
      {
        id: 'apps',
        category: 'controls',
        title: 'Apps & Schedules',
        subtitle: `${device.apps.filter((a) => a.blocked).length}/${device.apps.length} blocked`,
        gelGradient: 'linear-gradient(155deg, #c084fc 0%, #6d28d9 100%)',
        medallionGradient: 'radial-gradient(circle at 30% 25%, #e879f9 0%, #581c87 75%)',
        icon: Clock,
        onAction: onOpenApps,
      },
    ],
    [device, onJumpToMirror, onOpenMap, onOpenContacts, onToggleLock, onToggleAlarm, onOpenApps]
  );

  const [focusIdx, setFocusIdx] = useState(0);
  const activeItem = items[focusIdx] || items[0];

  const stepPrev = () => setFocusIdx((i) => (i - 1 + items.length) % items.length);
  const stepNext = () => setFocusIdx((i) => (i + 1) % items.length);

  const filteredItems = useMemo(
    () => (filter === 'all' ? items : items.filter((item) => item.category === filter)),
    [items, filter]
  );

  const orbFilters: Array<{
    id: CategoryFilter;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    bg: string;
  }> = [
    {
      id: 'all',
      label: 'All',
      icon: LayoutGrid,
      bg: 'radial-gradient(circle at 30% 25%, #fde047 0%, #b45309 80%)',
    },
    {
      id: 'monitor',
      label: 'Monitor',
      icon: MonitorPlay,
      bg: 'radial-gradient(circle at 30% 25%, #fdba74 0%, #c2410c 80%)',
    },
    {
      id: 'safety',
      label: 'Safety',
      icon: ShieldCheck,
      bg: 'radial-gradient(circle at 30% 25%, #f9a8d4 0%, #be185d 80%)',
    },
    {
      id: 'controls',
      label: 'Controls',
      icon: Lock,
      bg: 'radial-gradient(circle at 30% 25%, #e879f9 0%, #701a75 80%)',
    },
  ];

  const renderBottomDock = () => (
    <div className="flex items-center justify-between gap-2 pt-2">
      {/* Left: 4-Dot Grid Quick Hub Orb */}
      <button
        type="button"
        onClick={onOpenQuickHub}
        aria-label="Open Hub & Themes Menu"
        className="luxe-gold-ring-thin relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition hover:scale-105"
      >
        <LuxeSparkles />
        <span className="flex h-full w-full items-center justify-center rounded-full bg-[#744b11] text-amber-100">
          <LayoutGrid className="h-4 w-4" />
        </span>
      </button>

      {/* Center: Chamfered Hexagonal Diamond Plaque */}
      <button
        type="button"
        onClick={activeItem.onAction}
        className="luxe-diamond-plaque relative max-w-[260px] flex-1 transition hover:brightness-110 sm:flex-none sm:min-w-[230px]"
      >
        <LuxeSparkles dense />
        <span className="luxe-diamond-plaque-inner flex h-9 w-full items-center justify-center gap-2 px-5 text-[11px] font-extrabold tracking-wider uppercase">
          <span className="text-amber-300">◆</span>
          <span className="truncate">{activeItem.title}</span>
          <span className="text-amber-200">◆</span>
        </span>
      </button>

      {/* Right: < , Glossy Rose-Pink Play Orb , > , Sliders */}
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={stepPrev}
          aria-label="Previous control"
          className="luxe-gold-ring-thin flex h-9 w-9 items-center justify-center rounded-full transition hover:scale-105"
        >
          <span className="flex h-full w-full items-center justify-center rounded-full bg-[#744b11] text-white">
            <ChevronLeft className="h-4 w-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={activeItem.onAction}
          aria-label={`Launch ${activeItem.title}`}
          className="luxe-rose-play-orb flex h-10 w-10 items-center justify-center rounded-full transition hover:scale-105"
        >
          <Play className="ml-0.5 h-4 w-4 fill-white text-white" />
        </button>

        <button
          type="button"
          onClick={stepNext}
          aria-label="Next control"
          className="luxe-gold-ring-thin flex h-9 w-9 items-center justify-center rounded-full transition hover:scale-105"
        >
          <span className="flex h-full w-full items-center justify-center rounded-full bg-[#744b11] text-white">
            <ChevronRight className="h-4 w-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenQuickHub}
          aria-label="Open Studio Preferences"
          className="luxe-gold-ring-thin hidden h-9 w-9 items-center justify-center rounded-full transition hover:scale-105 sm:flex"
        >
          <span className="flex h-full w-full items-center justify-center rounded-full bg-[#744b11] text-amber-100">
            <SlidersHorizontal className="h-4 w-4" />
          </span>
        </button>
      </div>
    </div>
  );

  // STYLE 1: Glossy Gel Grid (Image 3 — circular gold-rimmed top category orbs + specular gel tiles)
  if (hubStyle === 'glossy-grid') {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-center gap-3 overflow-x-auto py-1">
          {orbFilters.map((orb) => {
            const Icon = orb.icon;
            const isSelected = filter === orb.id;
            return (
              <button
                key={orb.id}
                type="button"
                onClick={() => setFilter(orb.id)}
                className="flex shrink-0 flex-col items-center gap-1 text-center transition hover:scale-105"
              >
                <span
                  className={`luxe-gold-ring-thin relative flex h-12 w-12 items-center justify-center rounded-full ${
                    isSelected ? 'ring-2 ring-amber-200 ring-offset-2 ring-offset-amber-950/60' : 'opacity-85'
                  }`}
                >
                  <LuxeSparkles />
                  <span
                    className="flex h-full w-full items-center justify-center rounded-full text-white"
                    style={{ background: orb.bg }}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                </span>
                <span className="text-[10px] font-extrabold text-amber-100">{orb.label}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {filteredItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onAction}
                style={{ background: item.gelGradient }}
                className="luxe-gel-card flex min-h-[116px] flex-col items-center justify-center gap-2 rounded-3xl p-3.5 text-center text-white"
              >
                <LuxeSparkles />
                <div className="luxe-gold-ring-thin relative flex h-12 w-12 items-center justify-center rounded-full">
                  <div
                    className="flex h-full w-full items-center justify-center rounded-full"
                    style={{ background: item.medallionGradient }}
                  >
                    <Icon className="h-5 w-5 text-white" />
                  </div>
                </div>
                <div className="min-w-0 w-full">
                  <div className="truncate text-xs font-extrabold text-white">{item.title}</div>
                  <div className="mt-0.5 truncate text-[10px] font-semibold text-white/90">
                    {item.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        {renderBottomDock()}
      </div>
    );
  }

  // STYLE 2: Golden 3D Wheel (Images 5–6 — 7 overlapping multi-ring bevelled gold coin medallions)
  if (hubStyle === 'golden-wheel') {
    const offsets = [-3, -2, -1, 0, 1, 2, 3];
    return (
      <div className="space-y-2">
        <div className="relative flex min-h-[198px] items-center justify-center overflow-hidden px-1 py-4">
          {offsets.map((offset) => {
            const idx = (focusIdx + offset + items.length) % items.length;
            const item = items[idx];
            const Icon = item.icon;
            const abs = Math.abs(offset);
            const isCenter = offset === 0;
            const sizeClass =
              abs === 0
                ? 'h-28 w-28 sm:h-36 sm:w-36 z-30'
                : abs === 1
                  ? 'h-20 w-20 sm:h-24 sm:w-24 z-20 -mx-3 opacity-95'
                  : abs === 2
                    ? 'h-16 w-16 sm:h-20 sm:w-20 z-10 -mx-3 opacity-80 hidden xs:flex sm:flex'
                    : 'h-12 w-12 sm:h-16 sm:w-16 z-0 -mx-3 opacity-65 hidden md:flex';

            return (
              <button
                key={`${offset}-${item.id}`}
                type="button"
                onClick={() => (isCenter ? item.onAction() : setFocusIdx(idx))}
                aria-label={item.title}
                className={`group relative flex shrink-0 flex-col items-center justify-center transition duration-200 hover:scale-105 ${sizeClass}`}
              >
                {isCenter && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-2.5 rounded-full border border-dashed border-amber-200/80"
                  />
                )}
                <div className="luxe-coin-bezel relative flex h-full w-full items-center justify-center rounded-full p-2 sm:p-2.5">
                  <LuxeSparkles dense={isCenter} />
                  <div className="flex h-full w-full items-center justify-center rounded-full border-2 border-amber-950/60 bg-amber-950/85 p-1">
                    <div
                      className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full"
                      style={{ background: item.medallionGradient }}
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-2 top-1 h-2.5 rounded-full bg-white/35 blur-[1px]"
                      />
                      <Icon
                        className={`relative z-10 text-white drop-shadow ${
                          isCenter ? 'h-10 w-10 sm:h-12 sm:w-12' : 'h-6 w-6 sm:h-7 sm:w-7'
                        }`}
                      />
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        {renderBottomDock()}
      </div>
    );
  }

  // STYLE 3: Square Glass (Images 1–2 — 5 overlapping 3D perspective frosted crystal cards)
  const squareOffsets = [-2, -1, 0, 1, 2];

  return (
    <div className="space-y-2">
      <div className="relative flex min-h-[224px] items-center justify-center overflow-hidden px-1 py-3">
        {squareOffsets.map((offset) => {
          const idx = (focusIdx + offset + items.length) % items.length;
          const item = items[idx];
          const Icon = item.icon;
          const abs = Math.abs(offset);
          const isCenter = offset === 0;
          const tiltDeg = offset * -14;

          const cardLayoutClass =
            abs === 0
              ? 'crystal-hero z-30 w-[166px] sm:w-[206px] rounded-[28px] px-4 py-4'
              : abs === 1
                ? 'crystal-tile z-20 -mx-4 w-[112px] sm:w-[144px] rounded-[24px] px-3 py-3 opacity-92'
                : 'crystal-tile z-10 -mx-5 hidden w-[92px] sm:flex sm:w-[116px] rounded-[22px] px-2.5 py-2.5 opacity-75';

          return (
            <button
              key={`${offset}-${item.id}`}
              type="button"
              onClick={() => (isCenter ? item.onAction() : setFocusIdx(idx))}
              aria-label={item.title}
              style={{
                transform: `perspective(620px) rotateY(${tiltDeg}deg) scale(${
                  abs === 0 ? 1 : abs === 1 ? 0.87 : 0.74
                })`,
              }}
              className={`group relative flex shrink-0 flex-col items-center justify-center text-center transition duration-200 hover:brightness-105 ${cardLayoutClass}`}
            >
              <LuxeSparkles dense={isCenter} />
              {/* Inner Bronze Squircle Container Holding Bevelled Gold Medallion */}
              <div
                className={`flex items-center justify-center rounded-2xl border border-amber-200/35 bg-[#462907]/90 shadow-inner ${
                  isCenter ? 'h-24 w-24 sm:h-28 sm:w-28' : 'h-16 w-16 sm:h-20 sm:w-20'
                }`}
              >
                <div
                  className={`luxe-gold-ring flex items-center justify-center rounded-full ${
                    isCenter ? 'h-20 w-20 sm:h-24 sm:w-24' : 'h-12 w-12 sm:h-16 sm:w-16'
                  }`}
                >
                  <div
                    className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full"
                    style={{ background: item.medallionGradient }}
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-2 top-1 h-2.5 rounded-full bg-white/35 blur-[1px]"
                    />
                    <Icon
                      className={`relative z-10 text-white drop-shadow ${
                        isCenter ? 'h-9 w-9 sm:h-10 sm:w-10' : 'h-5 w-5 sm:h-6 sm:w-6'
                      }`}
                    />
                  </div>
                </div>
              </div>

              <div
                className={`mt-2 w-full truncate font-extrabold ${
                  isCenter ? 'text-xs text-white sm:text-sm' : 'text-[10.5px] text-amber-50'
                }`}
              >
                {item.title}
              </div>
              {isCenter && (
                <div className="mt-0.5 w-full truncate text-[10px] font-semibold text-amber-200">
                  {item.subtitle}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {renderBottomDock()}
    </div>
  );
};
