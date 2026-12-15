import React, { useMemo, useState } from 'react';
import { Clock, Globe, Lock, Shield, ShieldOff, Trash2 } from 'lucide-react';
import type { FleetDevice } from '../shared/types';
import { AppBrand3DIcon } from './AppBrand3DIcon';
import { CircularProgressRing } from './CircularProgressRing';

interface AppScreenTimeViewProps {
  devices: FleetDevice[];
  selectedDeviceId: string;
  onSelectDevice: (deviceId: string) => void;
  onToggleAppRule: (
    deviceId: string,
    appId: string,
    patch: { blocked?: boolean; dailyLimitMinutes?: number }
  ) => Promise<unknown>;
  onUpdateWebFilter: (
    deviceId: string,
    patch: { safeSearchEnabled?: boolean; addDomain?: string; removeDomain?: string }
  ) => Promise<unknown>;
}

export const AppScreenTimeView: React.FC<AppScreenTimeViewProps> = ({
  devices,
  selectedDeviceId,
  onSelectDevice,
  onToggleAppRule,
  onUpdateWebFilter,
}) => {
  const device = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) || devices[0],
    [devices, selectedDeviceId]
  );

  const [domainInput, setDomainInput] = useState('');

  if (!device) return null;

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainInput.trim()) return;
    await onUpdateWebFilter(device.id, { addDomain: domainInput.trim() });
    setDomainInput('');
  };

  return (
    <div className="space-y-5">
      <div className="crystal-panel flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            App Blocker, Screen Time &amp; Web Filter
          </h2>
          <p className="text-xs text-slate-500">
            Configure daily minute limits, block social/gaming apps, and enforce Safe Search
          </p>
        </div>

        <select
          aria-label="Select child device for app policies"
          value={device.id}
          onChange={(e) => onSelectDevice(e.target.value)}
          className="crystal-btn-ice h-9 rounded-xl pl-3 pr-8 text-xs font-semibold"
        >
          {devices.slice(0, 40).map((d) => (
            <option key={d.id} value={d.id}>
              {d.childName} ({d.id})
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="crystal-panel rounded-3xl p-4 lg:col-span-8">
          <div className="flex items-center justify-between border-b border-sky-200/70 pb-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-sky-600" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Installed Apps — {device.childName}
              </h3>
            </div>
            <span className="font-mono-num text-xs font-semibold text-slate-600">
              {device.screenTimeUsedMin}m / {device.dailyScreenTimeLimitMin}m daily budget
            </span>
          </div>

          <div className="mt-3 space-y-2.5">
            {device.apps.map((app) => {
              const pct = Math.min(
                100,
                Math.round((app.minutesUsedToday / Math.max(1, app.dailyLimitMinutes)) * 100)
              );
              const overLimit = app.minutesUsedToday >= app.dailyLimitMinutes;
              return (
                <div key={app.id} className="group crystal-tile rounded-2xl p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3 sm:flex-nowrap">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <AppBrand3DIcon appName={app.appName} size="md" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-extrabold text-slate-900">
                            {app.appName}
                          </span>
                          <span className="crystal-chip-sky rounded-lg px-2 py-0.5 text-[10px] font-bold">
                            {app.category}
                          </span>
                          {app.blocked && (
                            <span className="crystal-chip-rose inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold">
                              <Lock className="h-3 w-3" />
                              Blocked
                            </span>
                          )}
                        </div>
                        <div className="font-mono-num mt-0.5 truncate text-[11px] text-slate-500">
                          {app.packageName} · Used {app.minutesUsedToday}m
                        </div>
                      </div>
                    </div>

                    <div className="flex w-full shrink-0 items-center justify-between gap-2.5 sm:w-auto sm:justify-end">
                      <CircularProgressRing
                        percent={pct}
                        size={42}
                        strokeWidth={4}
                        tone={app.blocked || overLimit ? 'rose' : 'sky'}
                      />

                      <select
                        aria-label={`Daily limit for ${app.appName}`}
                        value={app.dailyLimitMinutes}
                        onChange={(e) =>
                          onToggleAppRule(device.id, app.id, {
                            dailyLimitMinutes: Number(e.target.value),
                          })
                        }
                        className="font-mono-num crystal-btn-ice h-9 rounded-xl px-2.5 text-xs font-semibold"
                      >
                        {[15, 30, 45, 60, 90, 120, 180].map((m) => (
                          <option key={m} value={m}>
                            {m}m limit
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          onToggleAppRule(device.id, app.id, { blocked: !app.blocked })
                        }
                        aria-label={`${app.blocked ? 'Unblock' : 'Block'} ${app.appName} on ${device.childName}`}
                        className={`inline-flex h-9 min-w-[92px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold ${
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
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="crystal-panel rounded-3xl p-4 lg:col-span-4">
          <div className="flex items-center gap-2 border-b border-sky-200/70 pb-3">
            <Globe className="h-4 w-4 text-emerald-600" />
            <h3 className="font-display text-sm font-bold text-slate-900">Web &amp; DNS Filter</h3>
          </div>

          <div className="crystal-tile mt-3 flex items-center justify-between rounded-2xl p-3">
            <div>
              <div className="text-xs font-bold text-slate-900">Enforce Safe Search</div>
              <div className="text-[11px] text-slate-500">
                Blocks adult, proxy &amp; darkweb search results
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateWebFilter(device.id, {
                  safeSearchEnabled: !device.webFilter.safeSearchEnabled,
                })
              }
              aria-label="Toggle Safe Search"
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                device.webFilter.safeSearchEnabled ? 'crystal-btn-emerald' : 'crystal-btn-ice'
              }`}
            >
              {device.webFilter.safeSearchEnabled ? 'Active' : 'Off'}
            </button>
          </div>

          <form onSubmit={handleAddDomain} className="mt-3 flex gap-2">
            <input
              type="text"
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="Block domain (e.g. anon-chat.io)"
              className="h-9 flex-1 rounded-xl border border-sky-200 bg-white/90 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
            />
            <button
              type="submit"
              className="crystal-btn-primary h-9 rounded-xl px-3.5 text-xs font-semibold"
            >
              Block
            </button>
          </form>

          <div className="mt-3 space-y-2">
            {device.webFilter.blockedDomains.map((domain) => (
              <div
                key={domain}
                className="crystal-tile flex items-center justify-between rounded-xl px-3 py-2 text-xs"
              >
                <span className="font-mono-num font-semibold text-rose-600">{domain}</span>
                <button
                  type="button"
                  onClick={() => onUpdateWebFilter(device.id, { removeDomain: domain })}
                  aria-label={`Remove blocked domain ${domain}`}
                  className="text-slate-500 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
