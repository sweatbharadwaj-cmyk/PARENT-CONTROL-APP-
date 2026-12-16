import React, { useMemo, useState } from 'react';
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
    accuracy?: number;
    activeApp?: string;
    locationLabel?: string;
  }) => void;
  onEmitMirrorFrame: (deviceId: string, frameUrl: string, activeApp: string) => void;
  onIngestAlert?: (payload: {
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
  onStopAlarmSelf,
  onOpenStandaloneChild,
}) => {
  const [subTab, setSubTab] = useState<'kotlin' | 'companion'>('kotlin');
  const [selectedDocIdx, setSelectedDocIdx] = useState(0);
  const [blockedOverlayApp, setBlockedOverlayApp] = useState<string | null>(null);
  const [copiedChildUrl, setCopiedChildUrl] = useState(false);
  const [sensorStatus, setSensorStatus] = useState('');

  const device = useMemo(
    () => devices.find((d) => d.id === activeChildId) || devices[0],
    [devices, activeChildId]
  );

  const handleSyncRealGps = () => {
    if (!device) return;
    if (!('geolocation' in navigator)) {
      setSensorStatus('Geolocation is not supported in this browser.');
      return;
    }
    setSensorStatus('Reading real device GPS...');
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
        setSensorStatus(
          `Synced real GPS: ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)} (±${acc}m)`
        );
      },
      (err) => {
        setSensorStatus(
          err.code === 1
            ? 'GPS permission denied — allow location access in browser.'
            : 'Unable to acquire device GPS lock.'
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  };

  const handleSyncRealBattery = async () => {
    if (!device) return;
    let batteryLevel = device.battery;
    let charging = device.charging;
    try {
      const navBat = navigator as Navigator & {
        getBattery?: () => Promise<{ level: number; charging: boolean }>;
      };
      if (typeof navBat.getBattery === 'function') {
        const b = await navBat.getBattery();
        batteryLevel = Math.round(b.level * 100);
        charging = Boolean(b.charging);
      }
    } catch {
      // ignore unsupported
    }
    const netType: FleetDevice['networkType'] = navigator.onLine ? 'Wi-Fi' : 'Offline';
    onEmitTelemetry({
      deviceId: device.id,
      battery: batteryLevel,
      charging,
      networkType: netType,
    });
    setSensorStatus(`Synced battery (${batteryLevel}%) & network (${netType}) to Cloud.`);
  };

  const handlePushRealScreen = async () => {
    if (!device) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      setSensorStatus('Screen capture API is unsupported on this device/browser.');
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
        setSensorStatus('Streamed real screen frame to Parent Mirror.');
      }
      stream.getTracks().forEach((tr) => tr.stop());
    } catch {
      setSensorStatus('Screen capture permission cancelled or denied.');
    }
  };

  const handleLaunchApp = (appName: string, isBlocked: boolean) => {
    if (!device) return;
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
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/40 bg-white/22 shadow-sm backdrop-blur-sm">
              <Code2 className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-extrabold text-white">
                Child Android APK Source &amp; Diagnostics
              </h2>
              <p className="text-xs text-fuchsia-50">
                OwnDroid DeviceOwner, Acutis Local VPN, CST Kiosk &amp; KidSafe Kotlin modules
              </p>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {device && (
              <select
                aria-label="Select child device"
                value={device.id}
                onChange={(e) => onSelectChildId(e.target.value)}
                className="crystal-btn-hero-glass h-9 w-full min-w-0 max-w-full rounded-xl pl-3 pr-8 text-xs font-semibold sm:w-auto"
              >
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.childName} ({d.id})
                  </option>
                ))}
              </select>
            )}

            <div className="flex rounded-xl border border-white/30 bg-white/18 p-0.5 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => setSubTab('kotlin')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition ${
                  subTab === 'kotlin'
                    ? 'crystal-btn-hero-white'
                    : 'text-white/90 hover:text-white'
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
                    : 'text-white/90 hover:text-white'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Real Sensors
              </button>
            </div>
          </div>
        </div>

        {/* Clear Parent App vs Child App Map */}
        <div className="crystal-hero-inner-bar mt-4 flex flex-col gap-3 rounded-2xl p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1 text-xs text-fuchsia-50">
            <div>
              <strong className="text-white">Parent App:</strong> Current console (Home · Calls · GPS
              · Mirror · Apps)
            </div>
            <div>
              <strong className="text-emerald-200">Child Web App:</strong>{' '}
              <code className="font-mono-num rounded bg-white/20 px-1.5 py-0.5 text-white">
                /?mode=child
              </code>{' '}
              (Admin PIN <code className="font-mono-num font-bold text-white">2468</code>)
            </div>
            <div>
              <strong className="text-amber-100">Child Native Android APK:</strong>{' '}
              <code className="font-mono-num rounded bg-white/20 px-1.5 py-0.5 text-white">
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
            <div className="font-mono-num break-all text-xs font-bold text-[#8c24d0]">
              {activeDoc.path}
            </div>
            <p className="mt-1 text-xs text-[#52357d]">{activeDoc.summary}</p>
          </div>

          <pre className="crystal-code-surface font-mono-num max-h-[420px] overflow-auto rounded-2xl p-4 text-xs leading-relaxed">
            <code>{activeDoc.code}</code>
          </pre>
        </section>
      ) : !device ? (
        <section className="crystal-panel rounded-[26px] p-6 text-center">
          <Smartphone className="mx-auto h-8 w-8 text-[#8c24d0]" />
          <h3 className="mt-2 font-display text-sm font-extrabold text-[#241242]">
            No Child Device Linked Yet
          </h3>
          <p className="mt-1 text-xs text-[#52357d]">
            Add a child profile first from Home or open the Standalone Child Phone App to sync live
            GPS, battery, and screen mirror frames.
          </p>
          {onOpenStandaloneChild && (
            <button
              type="button"
              onClick={onOpenStandaloneChild}
              className="crystal-btn-primary mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-bold"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Child Phone App
            </button>
          )}
        </section>
      ) : (
        <div className="space-y-4">
          <div className="crystal-panel rounded-[26px] p-4 sm:p-5">
            <h3 className="flex items-center gap-2 font-display text-sm font-extrabold text-[#241242]">
              <Radio className="h-4 w-4 text-emerald-600" />
              Real Browser Telemetry &amp; Screen Sync
            </h3>
            <p className="mt-1 text-xs text-[#5a3a8a]">
              Reads genuine GPS coordinates, battery status, and live screen frames from this device
            </p>

            <div className="mt-3.5 grid gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                onClick={handleSyncRealGps}
                className="crystal-btn-emerald inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold"
              >
                <MapPin className="h-3.5 w-3.5" />
                Sync Real GPS
              </button>

              <button
                type="button"
                onClick={() => void handleSyncRealBattery()}
                className="crystal-btn-ice inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold"
              >
                <Battery className="h-3.5 w-3.5 text-[#8c24d0]" />
                Sync Battery
              </button>

              <button
                type="button"
                onClick={() => void handlePushRealScreen()}
                className="crystal-btn-primary inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold"
              >
                <MonitorPlay className="h-3.5 w-3.5" />
                Share Screen Frame
              </button>
            </div>

            {sensorStatus && (
              <div className="crystal-chip-sky mt-3 rounded-xl px-3 py-2 text-xs font-semibold">
                {sensorStatus}
              </div>
            )}
          </div>

          {/* Mini Crystal Phone Preview */}
          <div className="crystal-phone-shell relative mx-auto w-full max-w-[380px] overflow-hidden rounded-[28px] p-4">
            <div className="crystal-chip-emerald flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-[11px]">
              <Shield className="h-4 w-4 shrink-0 text-emerald-700" />
              <div className="min-w-0">
                <div className="font-bold text-emerald-950">Device Protected by Control+</div>
                <div className="truncate text-[10px] font-medium text-emerald-800">
                  OwnDroid + Acutis VPN + CST Kiosk active
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between text-xs text-[#52357d]">
              <span className="truncate font-bold text-[#241242]">{device.childName}</span>
              <span className="font-mono-num flex shrink-0 items-center gap-1.5 font-semibold text-[#3f2269]">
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
                    className={`flex min-w-0 items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left text-xs font-semibold ${
                      app.blocked
                        ? 'crystal-chip-rose text-rose-950'
                        : 'crystal-tile text-[#241242]'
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
              <div className="crystal-phone-overlay absolute inset-0 z-20 flex flex-col items-center justify-center rounded-[26px] p-6 text-center">
                <AlertTriangle className="h-10 w-10 text-amber-200" />
                <h3 className="mt-3 font-display text-base font-extrabold text-white">
                  Time Limit Reached
                </h3>
                <p className="mt-1 text-xs text-fuchsia-50">
                  {blockedOverlayApp} is blocked by Control+ Parent Policy.
                </p>
                <button
                  type="button"
                  onClick={() => setBlockedOverlayApp(null)}
                  className="crystal-btn-hero-white mt-4 rounded-xl px-4 py-2 text-xs font-extrabold"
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
