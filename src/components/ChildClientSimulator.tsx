import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Battery,
  BellRing,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Lock,
  MapPin,
  MonitorPlay,
  Radio,
  Send,
  Shield,
  Smartphone,
} from 'lucide-react';
import { CHILD_ANDROID_DOCS } from '../data/childAndroidFiles';
import type { FleetDevice } from '../shared/types';
import { AppBrand3DIcon } from './AppBrand3DIcon';

interface ChildClientSimulatorProps {
  devices: FleetDevice[];
  activeChildId: string;
  onSelectChildId: (deviceId: string) => void;
  onEmitTelemetry: (payload: {
    deviceId: string;
    battery?: number;
    charging?: boolean;
    networkType?: FleetDevice['networkType'];
    lat?: number;
    lng?: number;
    activeApp?: string;
    locationLabel?: string;
  }) => void;
  onEmitMirrorFrame: (deviceId: string, frameUrl: string, activeApp: string) => void;
  onIngestAlert: (payload: {
    deviceId: string;
    appName: string;
    sender: string;
    snippet: string;
  }) => Promise<unknown>;
  onStopAlarmSelf: (deviceId: string) => Promise<unknown>;
  onOpenStandaloneChild?: () => void;
}

export const ChildClientSimulator: React.FC<ChildClientSimulatorProps> = ({
  devices,
  activeChildId,
  onSelectChildId,
  onEmitTelemetry,
  onEmitMirrorFrame,
  onIngestAlert,
  onStopAlarmSelf,
  onOpenStandaloneChild,
}) => {
  const [subTab, setSubTab] = useState<'companion' | 'kotlin'>('companion');
  const [selectedDocIdx, setSelectedDocIdx] = useState(0);
  const [streaming, setStreaming] = useState(false);
  const [customMsg, setCustomMsg] = useState(
    'Meet near the drop point after 4pm with the package — cash only'
  );
  const [customApp, setCustomApp] = useState('Snapchat');
  const [blockedOverlayApp, setBlockedOverlayApp] = useState<string | null>(null);
  const [copiedChildUrl, setCopiedChildUrl] = useState(false);
  const streamTimerRef = useRef<number | null>(null);

  const device = useMemo(
    () => devices.find((d) => d.id === activeChildId) || devices[0],
    [devices, activeChildId]
  );

  useEffect(() => {
    return () => {
      if (streamTimerRef.current) {
        window.clearInterval(streamTimerRef.current);
      }
    };
  }, []);

  if (!device) return null;

  const pushSimulatedFrame = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 360;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#F4F9FF';
    ctx.fillRect(0, 0, 360, 640);
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(16, 20, 328, 72);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`Child Screen: ${device.childName}`, 28, 52);
    ctx.fillStyle = '#E0F2FE';
    ctx.font = '13px monospace';
    ctx.fillText(`LIVE · ${device.activeApp} · ${new Date().toLocaleTimeString()}`, 28, 76);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(16, 112, 328, 496);
    ctx.fillStyle = '#0369A1';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(device.activeApp, 32, 160);
    ctx.fillStyle = '#334155';
    ctx.font = '14px sans-serif';
    ctx.fillText(`Zone: ${device.locationLabel}`, 32, 200);
    ctx.fillText(`Battery: ${device.battery}% (${device.networkType})`, 32, 228);
    ctx.fillText(
      device.screenLocked ? 'STATUS: LOCKED BY PARENT' : 'STATUS: ACTIVE & PROTECTED',
      32,
      268
    );

    onEmitMirrorFrame(device.id, canvas.toDataURL('image/png'), device.activeApp);
  };

  const toggleLiveStream = () => {
    if (streaming) {
      if (streamTimerRef.current) window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
      setStreaming(false);
    } else {
      pushSimulatedFrame();
      streamTimerRef.current = window.setInterval(pushSimulatedFrame, 1500);
      setStreaming(true);
    }
  };

  const handleLaunchApp = (appName: string, isBlocked: boolean) => {
    if (isBlocked) {
      setBlockedOverlayApp(appName);
    } else {
      onEmitTelemetry({ deviceId: device.id, activeApp: appName });
    }
  };

  const activeDoc = CHILD_ANDROID_DOCS[selectedDocIdx] || CHILD_ANDROID_DOCS[0];

  return (
    <div className="space-y-4">
      <div className="crystal-panel flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4">
        <div className="flex items-center gap-3">
          <div className="crystal-btn-primary flex h-10 w-10 items-center justify-center rounded-xl">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Child Android Client &amp; Native Kotlin Source
            </h2>
            <p className="text-xs text-slate-500">
              Live Socket.io device telemetry, remote lock/ring ACK execution, and /child-android Kotlin files
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select simulated child device"
            value={device.id}
            onChange={(e) => onSelectChildId(e.target.value)}
            className="crystal-btn-ice h-9 rounded-xl pl-3 pr-8 text-xs font-semibold"
          >
            {devices.slice(0, 20).map((d) => (
              <option key={d.id} value={d.id}>
                {d.childName} ({d.id})
              </option>
            ))}
          </select>

          <div className="flex rounded-xl border border-sky-200/80 bg-white/80 p-0.5">
            <button
              type="button"
              onClick={() => setSubTab('companion')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                subTab === 'companion' ? 'crystal-btn-primary' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Live Child App
            </button>
            <button
              type="button"
              onClick={() => setSubTab('kotlin')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                subTab === 'kotlin' ? 'crystal-btn-primary' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              /child-android Kotlin
            </button>
          </div>
        </div>
      </div>

      {/* Clear Answer Card: Where the Child App Is & Where It Was Created */}
      <div className="crystal-panel rounded-3xl p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h3 className="font-display text-sm font-extrabold text-slate-900">
              Where the Child App Lives &amp; Was Created
            </h3>
            <p className="text-xs text-slate-600">
              <strong>1. Standalone Child Mobile App:</strong>{' '}
              <code className="font-mono-num rounded bg-sky-100 px-1.5 py-0.5 font-bold text-sky-900">
                /?mode=child
              </code>{' '}
              (Component:{' '}
              <code className="font-mono-num text-[11px] font-semibold text-slate-700">
                src/components/StandaloneChildApp.tsx
              </code>
              , Admin PIN <code className="font-mono-num font-bold">2468</code>)
            </p>
            <p className="text-xs text-slate-600">
              <strong>2. Native Android Studio Kotlin APK:</strong>{' '}
              <code className="font-mono-num rounded bg-emerald-100 px-1.5 py-0.5 font-bold text-emerald-900">
                /child-android/
              </code>{' '}
              (<span className="font-mono-num text-[11px]">MainPairingActivity.kt</span>,{' '}
              <span className="font-mono-num text-[11px]">GuardianForegroundService.kt</span>,{' '}
              <span className="font-mono-num text-[11px]">GuardianNotificationListener.kt</span>,{' '}
              <span className="font-mono-num text-[11px]">GuardianDeviceAdmin.kt</span>)
            </p>
          </div>

          <div className="flex flex-wrap gap-2 sm:shrink-0">
            {onOpenStandaloneChild && (
              <button
                type="button"
                onClick={onOpenStandaloneChild}
                className="crystal-btn-emerald inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                Open Child App
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const url = `${window.location.origin}/?mode=child`;
                navigator.clipboard?.writeText(url).catch(() => undefined);
                setCopiedChildUrl(true);
                window.setTimeout(() => setCopiedChildUrl(false), 2000);
              }}
              className="crystal-btn-ice inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap"
            >
              {copiedChildUrl ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-sky-700" />
              )}
              {copiedChildUrl ? 'Copied Link!' : 'Copy Child Link'}
            </button>
          </div>
        </div>
      </div>

      {subTab === 'companion' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="flex justify-center lg:col-span-5">
            <div className="crystal-panel md:crystal-phone-shell relative w-full max-w-[380px] overflow-hidden rounded-3xl p-4 md:rounded-[2.2rem]">
              <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-300 bg-gradient-to-r from-emerald-50 to-teal-50 px-3 py-2.5 text-[11px] text-emerald-900">
                <Shield className="h-4 w-4 shrink-0 text-emerald-600" />
                <div className="min-w-0">
                  <div className="font-bold">Device Protected by GuardianShield</div>
                  <div className="truncate text-[10px] text-emerald-700">
                    Foreground location, app guard &amp; alert scan active
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs text-slate-700">
                <span className="font-bold text-slate-900">{device.childName}</span>
                <span className="font-mono-num flex items-center gap-1.5 font-semibold">
                  <Battery className="h-3.5 w-3.5 text-emerald-600" />
                  {device.battery}% · {device.networkType}
                </span>
              </div>

              {device.alarmRinging && (
                <div className="mt-3 flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                  <span className="flex items-center gap-1.5">
                    <BellRing className="h-4 w-4 text-amber-600" />
                    Parent Find-Device Alarm Ringing!
                  </span>
                  <button
                    type="button"
                    onClick={() => onStopAlarmSelf(device.id)}
                    className="crystal-btn-amber rounded-lg px-2 py-1 text-[11px]"
                  >
                    Silence
                  </button>
                </div>
              )}

              <div className="mt-4">
                <div className="mb-2 text-[11px] font-semibold text-slate-500">
                  Installed Apps (Tap to test Block Policy)
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {device.apps.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => handleLaunchApp(app.appName, app.blocked)}
                      className={`group flex items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left text-xs font-semibold ${
                        app.blocked ? 'crystal-chip-rose' : 'crystal-tile text-slate-800'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <AppBrand3DIcon appName={app.appName} size="sm" />
                        <span className="truncate font-bold">{app.appName}</span>
                      </span>
                      {app.blocked && <Lock className="h-3.5 w-3.5 shrink-0 text-rose-600" />}
                    </button>
                  ))}
                </div>
              </div>

              {device.screenLocked && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-sky-50/95 p-6 text-center backdrop-blur-xl">
                  <div className="crystal-btn-rose flex h-14 w-14 items-center justify-center rounded-2xl">
                    <Lock className="h-7 w-7" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-extrabold text-slate-900">
                    Device Locked by Parent
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600">
                    GuardianDeviceAdmin.lockNow() executed via Socket.io ACK.
                  </p>
                </div>
              )}

              {blockedOverlayApp && !device.screenLocked && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-sky-50/95 p-6 text-center backdrop-blur-xl">
                  <AlertTriangle className="h-10 w-10 text-amber-600" />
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

          <div className="space-y-4 lg:col-span-7">
            <div className="crystal-panel rounded-3xl p-5">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
                <Radio className="h-4 w-4 text-emerald-600" />
                Live Telemetry &amp; Screen Mirror Emitter
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Emit real Socket.io telemetry updates to test Parent Map Geofencing and Live Cast
              </p>

              <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() =>
                    onEmitTelemetry({
                      deviceId: device.id,
                      lat: 28.6139,
                      lng: 77.209,
                      locationLabel: 'Central Public School Campus',
                      battery: 82,
                      networkType: '5G',
                    })
                  }
                  className="crystal-btn-emerald inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Move to School Safe Zone
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onEmitTelemetry({
                      deviceId: device.id,
                      lat: 28.6365,
                      lng: 77.2412,
                      locationLabel: 'Old Freight Yard (Restricted)',
                      battery: 14,
                      networkType: '4G',
                    })
                  }
                  className="crystal-btn-rose inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Trigger Restricted Breach
                </button>

                <button
                  type="button"
                  onClick={toggleLiveStream}
                  className={`${
                    streaming ? 'crystal-btn-amber' : 'crystal-btn-primary'
                  } inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold`}
                >
                  <MonitorPlay className="h-3.5 w-3.5" />
                  {streaming ? 'Stop Live Cast Feed' : 'Stream Live Screen'}
                </button>
              </div>
            </div>

            <div className="crystal-panel rounded-3xl p-5">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Simulate Incoming Social Media Notification
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Runs GuardianShield&apos;s keyword scanner and pushes a real-time alert to the Parent Alert Feed
              </p>

              <div className="mt-3 grid gap-2.5 sm:grid-cols-4">
                <select
                  value={customApp}
                  onChange={(e) => setCustomApp(e.target.value)}
                  className="crystal-btn-ice h-10 rounded-xl px-3 text-xs font-semibold"
                >
                  <option value="Snapchat">Snapchat</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Instagram">Instagram</option>
                  <option value="Telegram">Telegram</option>
                </select>
                <input
                  type="text"
                  value={customMsg}
                  onChange={(e) => setCustomMsg(e.target.value)}
                  className="h-10 rounded-xl border border-sky-200 bg-white/90 px-3 text-xs text-slate-900 sm:col-span-2"
                />
                <button
                  type="button"
                  onClick={() =>
                    onIngestAlert({
                      deviceId: device.id,
                      appName: customApp,
                      sender: 'Unsaved Peer (+91 97...)',
                      snippet: customMsg,
                    })
                  }
                  className="crystal-btn-primary inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send Alert
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-4">
            {CHILD_ANDROID_DOCS.map((doc, idx) => (
              <button
                key={doc.path}
                type="button"
                onClick={() => setSelectedDocIdx(idx)}
                className={`w-full rounded-2xl p-3 text-left transition ${
                  idx === selectedDocIdx ? 'crystal-btn-primary' : 'crystal-tile text-slate-800'
                }`}
              >
                <div className="font-mono-num text-xs font-bold">{doc.title}</div>
                <div
                  className={`mt-1 text-[11px] ${
                    idx === selectedDocIdx ? 'text-sky-100' : 'text-slate-500'
                  }`}
                >
                  {doc.summary}
                </div>
              </button>
            ))}
          </div>

          <div className="crystal-panel rounded-3xl p-4 lg:col-span-8">
            <div className="font-mono-num border-b border-sky-200/70 pb-2 text-xs font-bold text-sky-700">
              {activeDoc.path}
            </div>
            <pre className="font-mono-num mt-3 overflow-x-auto rounded-2xl border border-sky-100 bg-white/90 p-4 text-xs leading-relaxed text-slate-800">
              <code>{activeDoc.code}</code>
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
