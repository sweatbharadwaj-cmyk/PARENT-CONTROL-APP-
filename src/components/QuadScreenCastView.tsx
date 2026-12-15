import React, { useMemo, useState } from 'react';
import {
  Camera,
  Columns2,
  Lock,
  Maximize2,
  MonitorPlay,
  MonitorStop,
  Unlock,
} from 'lucide-react';
import type {
  FleetDevice,
  ParentCommandType,
  SnapshotEntry,
} from '../shared/types';

interface QuadScreenCastViewProps {
  devices: FleetDevice[];
  quadSlots: string[];
  selectedDeviceId: string;
  snapshots: SnapshotEntry[];
  mirrorFrames: Record<string, { frameUrl: string; activeApp: string; timestamp: number }>;
  onSelectDevice: (deviceId: string) => void;
  onUpdateQuadSlots: (slots: string[]) => Promise<unknown>;
  onSendCommand: (deviceId: string, command: ParentCommandType) => Promise<unknown>;
  onSaveSnapshot: (deviceId: string, dataUrl: string) => Promise<unknown>;
}

function renderSyntheticSnapshot(device: FleetDevice): string {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 800;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#F4F9FF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#0284C7';
  ctx.fillRect(24, 36, 432, 92);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(device.childName, 44, 78);
  ctx.fillStyle = '#E0F2FE';
  ctx.font = '16px monospace';
  ctx.fillText(`${device.id} · ${device.activeApp} · ${device.battery}%`, 44, 108);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(24, 152, 432, 420);
  ctx.fillStyle = '#0369A1';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`Active App: ${device.activeApp}`, 44, 200);
  ctx.fillStyle = '#334155';
  ctx.font = '16px sans-serif';
  ctx.fillText(`Location: ${device.locationLabel}`, 44, 240);
  ctx.fillText(`Network: ${device.networkType}`, 44, 272);
  ctx.fillText(`Safe Zone: ${device.insideSafeZone ? 'Protected' : 'BREACH DETECTED'}`, 44, 304);
  ctx.fillText(`Captured: ${new Date().toLocaleTimeString()}`, 44, 344);

  return canvas.toDataURL('image/png');
}

export const QuadScreenCastView: React.FC<QuadScreenCastViewProps> = ({
  devices,
  quadSlots,
  selectedDeviceId,
  snapshots,
  mirrorFrames,
  onSelectDevice,
  onUpdateQuadSlots,
  onSendCommand,
  onSaveSnapshot,
}) => {
  const [layoutMode, setLayoutMode] = useState<'quad' | 'single'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'single' : 'quad'
  );

  const deviceMap = useMemo(() => {
    const map = new Map<string, FleetDevice>();
    devices.forEach((d) => map.set(d.id, d));
    return map;
  }, [devices]);

  const activeSlots = useMemo(() => {
    if (layoutMode === 'single') {
      const target = deviceMap.get(selectedDeviceId) || devices[0];
      return target ? [target] : [];
    }
    const list: FleetDevice[] = [];
    for (let i = 0; i < 4; i++) {
      const slotId = quadSlots[i] || devices[i]?.id;
      const dev = slotId ? deviceMap.get(slotId) : undefined;
      if (dev) list.push(dev);
    }
    return list;
  }, [layoutMode, quadSlots, selectedDeviceId, deviceMap, devices]);

  const handleChangeSlotDevice = async (slotIndex: number, newDeviceId: string) => {
    const next = [...quadSlots];
    while (next.length < 4) next.push(devices[next.length]?.id || 'DEV-001');
    next[slotIndex] = newDeviceId;
    await onUpdateQuadSlots(next);
  };

  const handleCaptureSnap = async (device: FleetDevice) => {
    const liveFrame = mirrorFrames[device.id]?.frameUrl;
    const dataUrl = liveFrame || renderSyntheticSnapshot(device);
    if (!dataUrl) return;
    await onSendCommand(device.id, 'TAKE_SCREENSHOT');
    await onSaveSnapshot(device.id, dataUrl);
  };

  return (
    <div className="space-y-5">
      <div className="crystal-panel flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Live Screen Mirror &amp; Snapshot Vault
          </h2>
          <p className="text-xs text-slate-500">
            Stream up to 4 concurrent child screens in 2x2 Quad-View or expand a single device
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-sky-200/80 bg-white/80 p-1">
          <button
            type="button"
            onClick={() => setLayoutMode('quad')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              layoutMode === 'quad' ? 'crystal-btn-primary' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            2x2 Quad-View
          </button>
          <button
            type="button"
            onClick={() => setLayoutMode('single')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              layoutMode === 'single' ? 'crystal-btn-primary' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Single Full Screen
          </button>
        </div>
      </div>

      <div className={`grid gap-4 ${layoutMode === 'quad' ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
        {activeSlots.map((device, idx) => {
          const liveFrame = mirrorFrames[device.id];
          const hasRecentFrame = liveFrame && Date.now() - liveFrame.timestamp < 15_000;

          return (
            <div
              key={`${device.id}-${idx}`}
              className="crystal-panel flex flex-col rounded-3xl p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200/70 pb-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      device.castActive ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                  {layoutMode === 'quad' ? (
                    <select
                      aria-label={`Assign child device to Quad Slot ${idx + 1}`}
                      value={device.id}
                      onChange={(e) => handleChangeSlotDevice(idx, e.target.value)}
                      className="crystal-btn-ice rounded-lg px-2.5 py-1 text-xs font-semibold"
                    >
                      {devices.slice(0, 30).map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.childName} ({d.id})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      aria-label="Select device for full-screen mirror"
                      value={device.id}
                      onChange={(e) => onSelectDevice(e.target.value)}
                      className="crystal-btn-ice rounded-lg px-2.5 py-1 text-xs font-semibold"
                    >
                      {devices.slice(0, 30).map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.childName} ({d.id})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <span className="font-mono-num text-[11px] font-semibold text-sky-700">
                  {hasRecentFrame
                    ? 'LIVE WEBSOCKET STREAM'
                    : device.castActive
                      ? 'MEDIA PROJECTION READY'
                      : 'CAST STANDBY'}
                </span>
              </div>

              <div className="mt-3 flex min-h-[260px] flex-1 flex-col items-center justify-center overflow-hidden rounded-2xl border border-sky-200/80 bg-gradient-to-b from-sky-50/90 to-white/90 p-4">
                {hasRecentFrame ? (
                  <img
                    src={liveFrame.frameUrl}
                    alt={`Live screen stream from ${device.childName}`}
                    className="max-h-[320px] w-auto rounded-xl object-contain shadow-md"
                  />
                ) : (
                  <div className="crystal-phone-shell w-full max-w-[260px] rounded-3xl p-4">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                      <span className="font-mono-num">{device.networkType}</span>
                      <span className="font-mono-num">{device.battery}%</span>
                    </div>
                    <div className="mt-3 rounded-2xl border border-sky-100 bg-white/90 p-3">
                      <div className="text-[11px] font-semibold text-sky-700">
                        Active Foreground App
                      </div>
                      <div className="mt-1 font-display text-base font-bold text-slate-900">
                        {device.activeApp}
                      </div>
                      <div className="mt-2 text-xs text-slate-600">
                        Location: {device.locationLabel}
                      </div>
                      <div className="mt-1 text-xs text-slate-600">
                        Screen: {device.screenLocked ? 'Locked by Parent' : 'Unlocked'}
                      </div>
                    </div>
                    <p className="mt-3 text-center text-[11px] text-slate-500">
                      {device.castActive
                        ? 'Stream Live Screen from Child App tab to push frames'
                        : 'Click Start Cast to activate MediaProjection feed'}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onSendCommand(device.id, device.castActive ? 'STOP_CAST' : 'START_CAST')
                  }
                  aria-label={`${device.castActive ? 'Stop cast' : 'Start cast'} for ${device.childName}`}
                  className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold ${
                    device.castActive ? 'crystal-btn-rose' : 'crystal-btn-primary'
                  }`}
                >
                  {device.castActive ? (
                    <MonitorStop className="h-3.5 w-3.5" />
                  ) : (
                    <MonitorPlay className="h-3.5 w-3.5" />
                  )}
                  {device.castActive ? 'Stop Cast' : 'Start Cast'}
                </button>

                <button
                  type="button"
                  onClick={() => handleCaptureSnap(device)}
                  aria-label={`Capture snapshot for ${device.childName}`}
                  className="crystal-btn-ice inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold"
                >
                  <Camera className="h-3.5 w-3.5 text-emerald-600" />
                  Snap
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onSendCommand(device.id, device.screenLocked ? 'UNLOCK_DEVICE' : 'LOCK_DEVICE')
                  }
                  aria-label={`Mirror lock toggle for ${device.childName}`}
                  className="crystal-btn-ice inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold"
                >
                  {device.screenLocked ? (
                    <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-rose-600" />
                  )}
                  {device.screenLocked ? 'Unlock' : 'Lock'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Snapshot Vault */}
      <div className="crystal-panel rounded-3xl p-4">
        <div className="flex items-center justify-between border-b border-sky-200/70 pb-3">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Captured Screenshot Vault ({snapshots.length})
          </h3>
          <span className="text-xs text-slate-500">Instant snaps saved to server storage</span>
        </div>

        {snapshots.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No screenshots saved yet. Click Snap on any device stream above to capture evidence.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {snapshots.map((snap) => (
              <div key={snap.id} className="crystal-tile overflow-hidden rounded-2xl">
                <img
                  src={snap.dataUrl}
                  alt={`Snapshot of ${snap.childName}`}
                  className="h-28 w-full object-cover"
                />
                <div className="p-2">
                  <div className="truncate text-[11px] font-bold text-slate-900">
                    {snap.childName}
                  </div>
                  <div className="font-mono-num text-[10px] text-slate-500">
                    {snap.activeApp} ·{' '}
                    {new Date(snap.capturedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
