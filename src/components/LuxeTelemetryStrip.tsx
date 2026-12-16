import React, { useEffect, useState } from 'react';
import {
  BatteryCharging,
  Bell,
  Cloud,
  MapPin,
  Moon,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Wifi,
} from 'lucide-react';
import type { FleetDevice, NotificationAlert } from '../shared/types';
import type { LuxeUiPrefs } from '../theme/luxeTheme';
import { CircularProgressRing } from './CircularProgressRing';
import { LuxeSparkles } from './LuxeSparkles';

interface LuxeTelemetryStripProps {
  device?: FleetDevice;
  devices: FleetDevice[];
  alerts: NotificationAlert[];
  safetyScore: number;
  prefs: LuxeUiPrefs;
  onOpenAlerts?: () => void;
  onOpenQuickHub?: () => void;
  onNavigateMap?: () => void;
}

interface LiveWeatherState {
  coordKey: string;
  tempC: number | null;
  condition: string;
  todayHi: number | null;
  todayLo: number | null;
  tomHi: number | null;
  tomLo: number | null;
  isDay: boolean;
  isCloudy: boolean;
}

function mapWmoCode(code: number): { label: string; isCloudy: boolean } {
  if (code === 0) return { label: 'Clear sky', isCloudy: false };
  if (code === 1 || code === 2) return { label: 'Partly clear', isCloudy: false };
  if (code === 3) return { label: 'Overcast', isCloudy: true };
  if (code === 45 || code === 48) return { label: 'Foggy', isCloudy: true };
  if (code >= 51 && code <= 67) return { label: 'Light rain', isCloudy: true };
  if (code >= 71 && code <= 77) return { label: 'Snow', isCloudy: true };
  if (code >= 80 && code <= 82) return { label: 'Rain showers', isCloudy: true };
  if (code >= 95) return { label: 'Thunderstorm', isCloudy: true };
  return { label: 'Clear sky', isCloudy: false };
}

export const LuxeTelemetryStrip: React.FC<LuxeTelemetryStripProps> = ({
  device,
  devices,
  alerts,
  safetyScore,
  prefs,
  onOpenAlerts,
  onOpenQuickHub,
  onNavigateMap,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [weather, setWeather] = useState<LiveWeatherState | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hasValidGps = Boolean(device && (device.lat !== 0 || device.lng !== 0));
  const coordKey = hasValidGps && device ? `${device.lat.toFixed(2)},${device.lng.toFixed(2)}` : '';

  useEffect(() => {
    if (!hasValidGps || !device || !coordKey) {
      return;
    }

    const controller = new AbortController();
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(device.lat)}` +
      `&longitude=${encodeURIComponent(device.lng)}` +
      `&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=2`;

    fetch(url, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !data.current) return;
        const code = Number(data.current.weather_code ?? 0);
        const mapped = mapWmoCode(code);
        const hi = Array.isArray(data.daily?.temperature_2m_max)
          ? data.daily.temperature_2m_max
          : [];
        const lo = Array.isArray(data.daily?.temperature_2m_min)
          ? data.daily.temperature_2m_min
          : [];
        setWeather({
          coordKey,
          tempC:
            typeof data.current.temperature_2m === 'number'
              ? Math.round(data.current.temperature_2m)
              : null,
          condition: mapped.label,
          todayHi: typeof hi[0] === 'number' ? Math.round(hi[0]) : null,
          todayLo: typeof lo[0] === 'number' ? Math.round(lo[0]) : null,
          tomHi: typeof hi[1] === 'number' ? Math.round(hi[1]) : null,
          tomLo: typeof lo[1] === 'number' ? Math.round(lo[1]) : null,
          isDay: data.current.is_day !== 0,
          isCloudy: mapped.isCloudy,
        });
      })
      .catch(() => undefined);

    return () => controller.abort();
  }, [hasValidGps, coordKey, device]);

  if (!prefs.showTelemetryStrip) return null;

  const seconds = now.getSeconds();
  const minutes = now.getMinutes();
  const hours = now.getHours() % 12;
  const secDeg = seconds * 6;
  const minDeg = minutes * 6 + seconds * 0.1;
  const hrDeg = hours * 30 + minutes * 0.5;

  const dayStr = now.toLocaleDateString(undefined, { weekday: 'short' }).toUpperCase();
  const dateStr = now
    .toLocaleDateString(undefined, { day: '2-digit', month: 'short' })
    .toUpperCase();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const openAlerts = alerts.filter((a) => !a.acknowledged);
  const topAlerts = (openAlerts.length > 0 ? openAlerts : alerts).slice(0, 3);
  const onlineCount = devices.filter((d) => d.online).length;
  const onlinePct = devices.length > 0 ? Math.round((onlineCount / devices.length) * 100) : 0;

  const screenPct = device
    ? Math.min(
        100,
        Math.round(
          (device.screenTimeUsedMin / Math.max(1, device.dailyScreenTimeLimitMin)) * 100
        )
      )
    : 0;
  const batteryPct = device ? Math.max(0, Math.min(100, device.battery)) : 0;

  const activeWeather = weather && weather.coordKey === coordKey ? weather : null;
  const isNightOrb = activeWeather ? !activeWeather.isDay : now.getHours() >= 18 || now.getHours() < 6;

  return (
    <section
      aria-label="Live telemetry dock"
      className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12"
    >
      {/* CARD 1: ALERTS / SAFETY FEED */}
      <button
        type="button"
        onClick={onOpenAlerts}
        className="luxe-crystal-dock-card flex min-w-0 flex-col justify-between rounded-2xl p-2.5 text-left transition hover:brightness-105 lg:col-span-2"
      >
        <LuxeSparkles />
        <div className="flex w-full items-center justify-between gap-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-300/20 px-2 py-0.5 text-[9.5px] font-extrabold tracking-wider text-amber-200 uppercase">
            <Bell className="h-2.5 w-2.5" />
            ALERTS
          </span>
          <span className="font-mono-num text-[9.5px] font-bold text-amber-100">
            {openAlerts.length} open
          </span>
        </div>

        <div className="mt-1.5 w-full space-y-1">
          {topAlerts.length === 0 ? (
            <div className="flex items-center gap-1.5 py-2 text-[10.5px] font-semibold text-amber-100">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span className="truncate">All devices safe</span>
            </div>
          ) : (
            topAlerts.map((item, idx) => (
              <div
                key={item.id}
                className="crystal-surface-sub flex items-center justify-between gap-1 rounded-lg border px-1.5 py-0.5 text-[9.5px]"
              >
                <span className="flex min-w-0 items-center gap-1">
                  <span
                    className={`font-mono-num inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded text-[8.5px] font-extrabold text-white ${
                      idx === 0 ? 'bg-rose-600' : idx === 1 ? 'bg-amber-600' : 'bg-fuchsia-600'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="truncate font-semibold text-ink-primary">
                    {item.childName}: {item.appName}
                  </span>
                </span>
                <span className="font-mono-num shrink-0 text-[8.5px] font-bold text-amber-200">
                  {item.severity === 'CRITICAL' ? 'SOS' : item.severity}
                </span>
              </div>
            ))
          )}
        </div>
      </button>

      {/* CARD 2: CHILD & FLEET LIVE STATUS TILE */}
      <button
        type="button"
        onClick={onOpenQuickHub}
        className="luxe-crystal-dock-card flex min-w-0 flex-col justify-between rounded-2xl p-2.5 text-left transition hover:brightness-105 lg:col-span-2"
      >
        <LuxeSparkles />
        <div className="flex w-full items-center justify-between gap-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-300/20 px-2 py-0.5 text-[9.5px] font-extrabold tracking-wider text-amber-200 uppercase">
            <Wifi className="h-2.5 w-2.5" />
            CHILD LIVE
          </span>
          <span className="font-mono-num rounded-full border border-amber-200/35 px-1.5 py-0.2 text-[9px] font-bold text-amber-100">
            {onlineCount}/{devices.length}
          </span>
        </div>

        <div className="mt-1.5 min-w-0 space-y-1">
          <div className="truncate text-xs font-extrabold text-white">
            {device ? device.childName : 'No child linked'}
          </div>
          <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-amber-100">
            <span className="truncate">{device ? device.activeApp : 'Standby'}</span>
            <span className="font-mono-num shrink-0 inline-flex items-center gap-0.5 text-amber-200">
              <BatteryCharging className="h-3 w-3" />
              {batteryPct}%
            </span>
          </div>
          <div className="flex items-center justify-between gap-1">
            <span className="inline-flex items-center rounded-full border border-amber-200/30 bg-amber-950/45 px-2 py-0.5 text-[8.5px] font-bold text-amber-100">
              {device ? device.networkType : 'OFFLINE'}
            </span>
            <span className="text-[9px] font-extrabold text-amber-200">
              {device ? (device.insideSafeZone ? 'Safe Zone' : 'Breach') : 'Ready'}
            </span>
          </div>
        </div>
      </button>

      {/* CARD 3: GOLD-BEZELED ANALOG WATCH DIAL */}
      {prefs.showWatchDial && (
        <div className="luxe-crystal-dock-card flex items-center justify-center rounded-2xl p-2 lg:col-span-2">
          <LuxeSparkles />
          <div
            className="luxe-gold-ring relative flex h-[86px] w-[86px] items-center justify-center rounded-full"
            title={`Local Time: ${timeStr}`}
          >
            <div className="relative flex h-full w-full items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#7c5218_0%,#4b2f0b_72%,#2e1b05_100%)]">
              <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
                {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
                  <line
                    key={deg}
                    x1="50"
                    y1="7"
                    x2="50"
                    y2={deg % 90 === 0 ? '13' : '11'}
                    stroke={deg % 90 === 0 ? '#fde047' : 'rgba(255,248,220,0.55)'}
                    strokeWidth={deg % 90 === 0 ? '2.2' : '1.2'}
                    transform={`rotate(${deg} 50 50)`}
                  />
                ))}
                {/* 12 / 3 / 6 / 9 Watch Numerals */}
                <text x="50" y="23" textAnchor="middle" fill="#fffdf5" fontSize="9.5" fontWeight="800">
                  12
                </text>
                <text x="82" y="53.5" textAnchor="middle" fill="#fffdf5" fontSize="9.5" fontWeight="800">
                  3
                </text>
                <text x="50" y="85" textAnchor="middle" fill="#fffdf5" fontSize="9.5" fontWeight="800">
                  6
                </text>
                <text x="18" y="53.5" textAnchor="middle" fill="#fffdf5" fontSize="9.5" fontWeight="800">
                  9
                </text>
                {/* Weekday at top center */}
                <text x="50" y="34" textAnchor="middle" fill="#fde68a" fontSize="7" fontWeight="700">
                  {dayStr}
                </text>

                {/* Date Capsule above 6 */}
                <rect
                  x="33"
                  y="62"
                  width="34"
                  height="11.5"
                  rx="5.5"
                  fill="#2f1d06"
                  stroke="#f59e0b"
                  strokeWidth="1"
                />
                <text x="50" y="70" textAnchor="middle" fill="#fef3c7" fontSize="6.5" fontWeight="800">
                  {dateStr}
                </text>

                {/* Hour hand */}
                <line
                  x1="50"
                  y1="50"
                  x2="50"
                  y2="29"
                  stroke="#ffffff"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  transform={`rotate(${hrDeg} 50 50)`}
                />
                {/* Minute hand */}
                <line
                  x1="50"
                  y1="50"
                  x2="50"
                  y2="19"
                  stroke="#fde68a"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  transform={`rotate(${minDeg} 50 50)`}
                />
                {/* Crimson second hand */}
                <line
                  x1="50"
                  y1="57"
                  x2="50"
                  y2="14"
                  stroke="#f43f5e"
                  strokeWidth="1.35"
                  strokeLinecap="round"
                  transform={`rotate(${secDeg} 50 50)`}
                />
                <circle cx="50" cy="50" r="3.6" fill="#fde047" />
                <circle cx="50" cy="50" r="1.4" fill="#5c3509" />
              </svg>
            </div>
          </div>
        </div>
      )}

      {/* CARD 4: LIVE CHILD GPS & REAL OPEN-METEO WEATHER CARD */}
      <button
        type="button"
        onClick={onNavigateMap}
        className={`luxe-crystal-dock-card flex min-w-0 items-center justify-between gap-2 rounded-2xl p-3 text-left transition hover:brightness-105 ${
          prefs.showWatchDial ? 'lg:col-span-3' : 'lg:col-span-4'
        }`}
      >
        <LuxeSparkles />
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-1 text-[10px] font-extrabold tracking-wider text-amber-200 uppercase">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">
              {hasValidGps && device ? device.locationLabel : 'Awaiting Child GPS'}
            </span>
          </div>
          <div className="font-mono-num text-2xl font-extrabold leading-tight text-white">
            {hasValidGps && activeWeather?.tempC !== null && activeWeather?.tempC !== undefined
              ? `${activeWeather.tempC}°C`
              : '--°C'}
          </div>
          <div className="truncate text-[11px] font-bold text-amber-100">
            {hasValidGps
              ? activeWeather?.condition || 'Fetching live weather...'
              : 'Tap to open live GPS map'}
          </div>
          <div className="font-mono-num truncate text-[9.5px] font-semibold text-amber-200/90">
            {hasValidGps && activeWeather && activeWeather.todayHi !== null
              ? `Today ${activeWeather.todayHi}°/${activeWeather.todayLo}° · Tom ${activeWeather.tomHi}°/${activeWeather.tomLo}°`
              : device && hasValidGps
                ? `GPS ±${device.accuracy}m`
                : 'No static weather fallback'}
          </div>
        </div>

        {/* Crisp 3D Sun / Moon + Cloud Orb */}
        <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-amber-100/50 bg-[radial-gradient(circle_at_35%_30%,#fffdf5_0%,#fde68a_42%,#b45309_100%)] shadow-lg">
          {isNightOrb ? (
            <Moon className="h-7 w-7 text-amber-950/85" />
          ) : (
            <Sun className="h-7 w-7 text-amber-900" />
          )}
          {activeWeather?.isCloudy && (
            <Cloud className="absolute -right-1 -bottom-0.5 h-6 w-6 fill-amber-50 text-amber-200 drop-shadow" />
          )}
        </div>
      </button>

      {/* CARD 5: 4 ANALOG SPEEDOMETER GAUGES */}
      {prefs.showFourGauges ? (
        <div
          className={`luxe-crystal-dock-card flex min-w-0 flex-col justify-between rounded-2xl p-2.5 ${
            prefs.showWatchDial ? 'lg:col-span-3' : 'lg:col-span-4'
          }`}
        >
          <LuxeSparkles />
          <div className="grid grid-cols-4 gap-1">
            <div className="flex flex-col items-center text-center">
              <CircularProgressRing
                percent={safetyScore}
                size={46}
                strokeWidth={4}
                tone="emerald"
                dialStyle="luxe-radial"
              />
              <span className="mt-1 text-[8.5px] font-extrabold tracking-wide text-amber-100 uppercase">
                Safety
              </span>
            </div>
            <div className="flex flex-col items-center text-center">
              <CircularProgressRing
                percent={screenPct}
                size={46}
                strokeWidth={4}
                tone="amber"
                dialStyle="luxe-radial"
              />
              <span className="mt-1 text-[8.5px] font-extrabold tracking-wide text-amber-100 uppercase">
                Screen
              </span>
            </div>
            <div className="flex flex-col items-center text-center">
              <CircularProgressRing
                percent={batteryPct}
                size={46}
                strokeWidth={4}
                tone="violet"
                dialStyle="luxe-radial"
              />
              <span className="mt-1 text-[8.5px] font-extrabold tracking-wide text-amber-100 uppercase">
                Battery
              </span>
            </div>
            <div className="flex flex-col items-center text-center">
              <CircularProgressRing
                percent={onlinePct}
                size={46}
                strokeWidth={4}
                tone={onlinePct >= 50 ? 'sky' : 'rose'}
                label={`${onlineCount}/${devices.length}`}
                dialStyle="luxe-radial"
              />
              <span className="mt-1 text-[8.5px] font-extrabold tracking-wide text-amber-100 uppercase">
                Fleet
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`luxe-crystal-dock-card flex min-w-0 items-center justify-between gap-2 rounded-2xl p-3 ${
            prefs.showWatchDial ? 'lg:col-span-3' : 'lg:col-span-4'
          }`}
        >
          <LuxeSparkles />
          <div className="min-w-0 space-y-0.5">
            <div className="truncate text-xs font-extrabold text-white">
              {device ? device.childName : 'Ready'}
            </div>
            <div className="font-mono-num text-[10.5px] text-amber-100">
              {timeStr} · {batteryPct}% batt
            </div>
          </div>
          {onOpenQuickHub && (
            <button
              type="button"
              onClick={onOpenQuickHub}
              className="crystal-btn-amber inline-flex h-8 shrink-0 items-center gap-1 rounded-xl px-2.5 text-[10.5px] font-extrabold whitespace-nowrap"
            >
              <SlidersHorizontal className="h-3 w-3" />
              Hub
            </button>
          )}
        </div>
      )}
    </section>
  );
};
