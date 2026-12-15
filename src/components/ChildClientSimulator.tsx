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
  const [subTab, setSubTab] = useState<'kotlin' | 'companion'>('kotlin');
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

    ctx.fillStyle = '#F3F7FD';
    ctx.fillRect(0, 0, 360, 640);
    ctx.fillStyle = '#1677FF';
    ctx.fillRect(16, 20, 328, 72);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`Child Screen: ${device.childName}`, 28, 52);
    ctx.fillStyle = '#DCEBFF';
    ctx.font = '13px monospace';
    ctx.fillText(`LIVE · ${device.activeApp} · ${new Date().toLocaleTimeString()}`, 28, 76);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(16, 112, 328, 496);
    ctx.strokeStyle = '#DCE6F5';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 112, 328, 496);
    ctx.fillStyle = '#1677FF';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(device.activeApp, 32, 160);
    ctx.fillStyle = '#334155';
    ctx.font = '14px sans-serif';
    ctx.fillText(`Zone: ${device.locationLabel}`, 32, 200);
    ctx.fillText(`Battery: ${device.battery}% (${device.networkType})`, 32, 228);
    ctx.fillStyle = device.screenLocked ? '#E11D48' : '#059669';
    ctx.font = 'bold 14px sans-serif';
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
      <section className="crystal-hero rounded-[28px] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/30 bg-white/18 shadow-sm backdrop-blur-sm">
              <Code2 className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold text-white">
                Child Android APK Source &amp; Live Simulator
              </h2>
              <p className="text-xs text-blue-100">
                OwnDroid DeviceOwner, Acutis Local VPN, CST Kiosk &amp; KidSafe Kotlin modules
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select simulated child device"
              value={device.id}
              onChange={(e) => onSelectChildId(e.target.value)}
              className="crystal-btn-hero-glass h-9 rounded-xl pl-3 pr-8 text-xs font-semibold"
            >
              {devices.slice(0, 20).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.childName} ({d.id})
                </option>
              ))}
            </select>

            <div className="flex rounded-xl border border-white/25 bg-white/14 p-0.5 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => setSubTab('kotlin')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition ${
                  subTab === 'kotlin'
                    ? 'crystal-btn-hero-white'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                Kotlin APK
              </button>
              <button
                type="button"
                onClick={() => setSubTab('companion')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition ${
                  subTab === 'companion'
                    ? 'crystal-btn-hero-white'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Simulator
              </button>
            </div>
          </div>
        </div>

        {/* Clear Parent App vs Child App Map */}
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-white/25 bg-white/14 p-3.5 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1 text-xs text-blue-50">
            <div>
              <strong className="text-white">Parent App:</strong> Current console (Home · Calls · GPS
              · Mirror · Apps)
            </div>
            <div>
              <strong className="text-emerald-200">Child Web App:</strong>{' '}
              <code className="font-mono-num rounded bg-white/18 px-1.5 py-0.5 text-white">
                /?mode=child
              </code>{' '}
              (Admin PIN <code className="font-mono-num font-bold text-white">2468</code>)
            </div>
            <div>
              <strong className="text-sky-100">Child Native Android APK:</strong>{' '}
              <code className="font-mono-num rounded bg-white/18 px-1.5 py-0.5 text-white">
                /child-android/
              </code>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 sm:shrink-0">
            {onOpenStandaloneChild && (
              <button
                type="button"
                onClick={onOpenStandaloneChild}
                className="crystal-btn-hero-white inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5" />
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
              className="crystal-btn-hero-glass inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap"
            >
              {copiedChildUrl ? (
                <Check className="h-3.5 w-3.5 text-emerald-200" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-white" />
              )}
              {copiedChildUrl ? 'Copied!' : 'Copy Child Link'}
            </button>
          </div>
        </div>
      </section>

      {subTab === 'kotlin' ? (
        <section className="crystal-panel space-y-3 rounded-[26px] p-4 sm:p-5">
          <div className="flex flex-wrap gap-1.5">
            {CHILD_ANDROID_DOCS.map((doc, idx) => (
              <button
                key={doc.path}
                type="button"
                onClick={() => setSelectedDocIdx(idx)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  idx === selectedDocIdx ? 'crystal-btn-primary' : 'crystal-btn-ice'
                }`}
              >
                {doc.title}
              </button>
            ))}
          </div>

          <div className="crystal-tile rounded-2xl p-3.5">
            <div className="font-mono-num text-xs font-bold text-blue-600">{activeDoc.path}</div>
            <p className="mt-1 text-xs text-slate-600">{activeDoc.summary}</p>
          </div>

          <pre className="font-mono-num max-h-[420px] overflow-auto rounded-2xl border border-slate-200 bg-slate-900 p-4 text-xs leading-relaxed text-sky-200">
            <code>{activeDoc.code}</code>
          </pre>
        </section>
      ) : (
        <div className="space-y-4">
          <div className="crystal-panel rounded-[26px] p-5">
            <h3 className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900">
              <Radio className="h-4 w-4 text-emerald-600" />
              Live Telemetry &amp; Screen Mirror Emitter
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Emit real Socket.io telemetry updates to test Parent Map Geofencing and Live Cast
            </p>

            <div className="mt-3.5 grid gap-2.5 sm:grid-cols-3">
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
                className="crystal-btn-emerald inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold"
              >
                <MapPin className="h-3.5 w-3.5" />
                School Safe Zone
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
                className="crystal-btn-rose inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Restricted Breach
              </button>

              <button
                type="button"
                onClick={toggleLiveStream}
                className={`${
                  streaming ? 'crystal-btn-amber' : 'crystal-btn-primary'
                } inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold`}
              >
                <MonitorPlay className="h-3.5 w-3.5" />
                {streaming ? 'Stop Cast Feed' : 'Stream Live Screen'}
              </button>
            </div>
          </div>

          <div className="crystal-panel rounded-[26px] p-5">
            <h3 className="font-display text-sm font-extrabold text-slate-900">
              Simulate Incoming Social / SMS Alert
            </h3>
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
                className="crystal-input h-10 rounded-xl px-3 text-xs sm:col-span-2"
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
                className="crystal-btn-primary inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold"
              >
                <Send className="h-3.5 w-3.5" />
                Send Alert
              </button>
            </div>
          </div>

          {/* Mini Phone Preview */}
          <div className="crystal-phone-shell relative mx-auto w-full max-w-[380px] overflow-hidden rounded-[28px] p-4">
            <div className="crystal-chip-emerald flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[11px]">
              <Shield className="h-4 w-4 shrink-0 text-emerald-600" />
              <div className="min-w-0">
                <div className="font-bold text-emerald-950">Device Protected by GuardianShield</div>
                <div className="truncate text-[10px] font-medium text-emerald-700">
                  OwnDroid + Acutis VPN + CST Kiosk active
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
              <span className="font-bold text-slate-900">{device.childName}</span>
              <span className="font-mono-num flex items-center gap-1.5 font-semibold text-slate-700">
                <Battery className="h-3.5 w-3.5 text-emerald-600" />
                {device.battery}% · {device.networkType}
              </span>
            </div>

            {device.alarmRinging && (
              <div className="crystal-chip-amber mt-3 flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold text-amber-950">
                <span className="flex items-center gap-1.5">
                  <BellRing className="h-4 w-4 text-amber-600" />
                  Parent Alarm Ringing!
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

            <div className="mt-3 grid grid-cols-2 gap-2">
              {device.apps
                .filter((a) => !a.hidden)
                .map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => handleLaunchApp(app.appName, app.blocked)}
                    className={`flex items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left text-xs font-semibold ${
                      app.blocked
                        ? 'crystal-chip-rose text-rose-950'
                        : 'crystal-tile text-slate-900'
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

            {blockedOverlayApp && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900/92 p-6 text-center backdrop-blur-xl">
                <AlertTriangle className="h-10 w-10 text-amber-400" />
                <h3 className="mt-3 font-display text-base font-extrabold text-white">
                  Time Limit Reached
                </h3>
                <p className="mt-1 text-xs text-slate-300">
                  {blockedOverlayApp} is blocked by GuardianShield Parent Policy.
                </p>
                <button
                  type="button"
                  onClick={() => setBlockedOverlayApp(null)}
                  className="crystal-btn-primary mt-4 rounded-xl px-4 py-2 text-xs font-bold"
                >
                  Close Overlay
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
