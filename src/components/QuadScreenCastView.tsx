import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Columns2,
  Download,
  Lock,
  Maximize2,
  Mic,
  MicOff,
  MonitorPlay,
  MonitorStop,
  ScreenShare,
  Trash2,
  Unlock,
  Video,
  X,
} from 'lucide-react';
import type { FleetDevice, ParentCommandType, SnapshotEntry } from '../shared/types';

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
  onDeleteSnapshot: (snapshotId: string) => Promise<unknown>;
}

function captureVideoFrame(video: HTMLVideoElement, maxWidth = 720): string {
  const vw = video.videoWidth || 480;
  const vh = video.videoHeight || 640;
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(maxWidth, vw);
  canvas.height = Math.round(canvas.width * (vh / Math.max(1, vw)));
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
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
  onDeleteSnapshot,
}) => {
  const [layoutMode, setLayoutMode] = useState<'quad' | 'single'>('single');
  const [lightboxSnap, setLightboxSnap] = useState<SnapshotEntry | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [streamNotice, setStreamNotice] = useState<string>('');
  const [liveTick, setLiveTick] = useState(() => Date.now());
  const localVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setLiveTick(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
    }
    return () => {
      if (localStream) {
        localStream.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, [localStream]);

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

  const handleCaptureSnap = async (device: FleetDevice, mode: 'screen' | 'frontcam' = 'screen') => {
    setStreamNotice('');
    if (mode === 'frontcam') {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStreamNotice('Camera capture is not supported in this browser.');
        return;
      }
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        });
        const video = document.createElement('video');
        video.srcObject = camStream;
        video.muted = true;
        await video.play();
        await new Promise((res) => window.setTimeout(res, 250));
        const dataUrl = captureVideoFrame(video, 640);
        camStream.getTracks().forEach((tr) => tr.stop());
        if (dataUrl) {
          await onSendCommand(device.id, 'CAPTURE_FRONT_CAM');
          await onSaveSnapshot(device.id, dataUrl);
        }
      } catch {
        setStreamNotice('Camera access denied or unavailable in this browser.');
      }
      return;
    }

    const liveFrameUrl = mirrorFrames[device.id]?.frameUrl;
    const localVideoUrl =
      localStream && localVideoRef.current && localVideoRef.current.videoWidth > 0
        ? captureVideoFrame(localVideoRef.current, 720)
        : '';
    const dataUrl = localVideoUrl || liveFrameUrl;

    if (!dataUrl) {
      setStreamNotice(
        'No live screen stream frame available yet — start Share Live Screen or push a screen frame from the Child App.'
      );
      return;
    }
    await onSendCommand(device.id, 'TAKE_SCREENSHOT');
    await onSaveSnapshot(device.id, dataUrl);
  };

  const handleToggleBrowserScreenShare = async () => {
    setStreamNotice('');
    if (localStream) {
      localStream.getTracks().forEach((tr) => tr.stop());
      setLocalStream(null);
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      setStreamNotice('Live browser screen capture is unavailable in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      stream.getVideoTracks()[0]?.addEventListener('ended', () => setLocalStream(null));
      setLocalStream(stream);
    } catch {
      setStreamNotice('Screen share permission cancelled or blocked by browser.');
    }
  };

  const handleDownloadSnap = (snap: SnapshotEntry) => {
    const a = document.createElement('a');
    a.href = snap.dataUrl;
    a.download = `GuardianShield-${snap.deviceId}-${snap.id}.png`;
    a.click();
  };

  return (
    <div className="space-y-4">
      {/* AirDroid Sapphire Header Controls */}
      <section className="crystal-hero rounded-[28px] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-base font-extrabold text-white sm:text-lg">
              Live Screen Mirror, Ambient Audio &amp; Camera
            </h2>
            <p className="mt-0.5 text-xs text-blue-100">
              Watch live child screens, listen to one-way ambient audio, check front cam, or archive snapshots
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleBrowserScreenShare}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap ${
                localStream ? 'crystal-btn-rose' : 'crystal-btn-hero-glass'
              }`}
            >
              <ScreenShare className="h-3.5 w-3.5" />
              {localStream ? 'Stop Local Mirror' : 'Share Live Screen'}
            </button>

            <div className="flex items-center gap-1 rounded-xl border border-white/25 bg-white/15 p-0.5 backdrop-blur-md">
              <button
                type="button"
                onClick={() => setLayoutMode('single')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                  layoutMode === 'single'
                    ? 'crystal-btn-hero-white'
                    : 'text-blue-50 hover:text-white'
                }`}
              >
                <Maximize2 className="h-3.5 w-3.5" />
                Focus
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('quad')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                  layoutMode === 'quad'
                    ? 'crystal-btn-hero-white'
                    : 'text-blue-50 hover:text-white'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                2x2 Quad
              </button>
            </div>
          </div>
        </div>
      </section>

      {streamNotice && (
        <div className="crystal-chip-sky rounded-2xl px-4 py-2.5 text-xs font-semibold">
          {streamNotice}
        </div>
      )}

      {/* Mirror Slots Grid */}
      <div className={`grid gap-4 ${layoutMode === 'quad' ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
        {activeSlots.map((device, idx) => {
          const liveFrame = mirrorFrames[device.id];
          const hasRecentFrame = liveFrame && liveTick - liveFrame.timestamp < 15_000;
          const showLocalStreamHere = idx === 0 && Boolean(localStream);

          return (
            <div
              key={`${device.id}-${idx}`}
              className="crystal-panel flex flex-col rounded-[26px] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      device.castActive || showLocalStreamHere ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                  {layoutMode === 'quad' ? (
                    <select
                      aria-label={`Assign child device to Quad Slot ${idx + 1}`}
                      value={device.id}
                      onChange={(e) => handleChangeSlotDevice(idx, e.target.value)}
                      className="crystal-btn-ice min-w-0 max-w-full flex-1 rounded-xl px-2.5 py-1.5 text-xs font-bold sm:flex-none"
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
                      className="crystal-btn-ice min-w-0 max-w-full flex-1 rounded-xl px-2.5 py-1.5 text-xs font-bold sm:flex-none"
                    >
                      {devices.slice(0, 30).map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.childName} ({d.id})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <span className="font-mono-num shrink-0 text-[11px] font-bold text-blue-600">
                  {showLocalStreamHere
                    ? 'LIVE BROWSER STREAM'
                    : hasRecentFrame
                      ? 'LIVE WEBSOCKET STREAM'
                      : device.castActive
                        ? 'AWAITING CHILD STREAM'
                        : 'CAST STANDBY'}
                </span>
              </div>

              {/* Screen Surface */}
              <div className="mt-3 flex min-h-[290px] flex-1 flex-col items-center justify-center overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-b from-slate-100 to-blue-50/60 p-4">
                {showLocalStreamHere ? (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="max-h-[340px] w-full rounded-xl object-contain shadow-lg"
                  />
                ) : hasRecentFrame ? (
                  <img
                    src={liveFrame.frameUrl}
                    alt={`Live screen stream from ${device.childName}`}
                    className="max-h-[340px] w-auto rounded-xl object-contain shadow-lg"
                  />
                ) : (
                  <div className="crystal-phone-shell w-full max-w-[270px] rounded-[28px] p-4">
                    <div className="font-mono-num flex items-center justify-between text-[11px] font-bold text-slate-500">
                      <span>
                        {new Date(liveTick).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                      <span>
                        {device.networkType} · {device.battery}%
                      </span>
                    </div>

                    <div className="crystal-chip-sky mt-3 rounded-2xl p-3.5">
                      <div className="flex items-center justify-between text-[11px] font-bold text-blue-700">
                        <span>{device.castActive ? 'Live Foreground Feed' : 'Foreground App'}</span>
                        {device.ambientAudioActive && (
                          <span className="text-emerald-600">Audio Live</span>
                        )}
                      </div>
                      <div className="mt-1 font-display text-base font-extrabold text-slate-900">
                        {device.activeApp}
                      </div>
                      <div className="mt-2 text-xs font-medium text-slate-700">
                        {device.locationLabel}
                      </div>
                      <div className="font-mono-num mt-1 text-[11px] text-slate-500">
                        {device.lat !== 0 || device.lng !== 0
                          ? `${device.lat.toFixed(4)}, ${device.lng.toFixed(4)} · ±${device.accuracy}m`
                          : 'Awaiting live GPS ping'}
                      </div>
                      <div className="mt-2 text-xs font-bold text-slate-800">
                        Screen: {device.screenLocked ? 'Locked by Parent' : 'Unlocked'}
                      </div>
                    </div>

                    <p className="mt-3 text-center text-[11px] text-slate-500">
                      {device.castActive
                        ? 'Cast requested · Open Child App and tap Share Real Screen Frame'
                        : 'Tap Cast to request live screen stream'}
                    </p>
                  </div>
                )}
              </div>

              {/* 5 Precision AirDroid Mirror Controls */}
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                <button
                  type="button"
                  onClick={() =>
                    onSendCommand(device.id, device.castActive ? 'STOP_CAST' : 'START_CAST')
                  }
                  aria-label={`${device.castActive ? 'Stop cast' : 'Start cast'} for ${device.childName}`}
                  className={`inline-flex h-10 items-center justify-center gap-1 rounded-xl px-2 text-xs font-bold whitespace-nowrap ${
                    device.castActive ? 'crystal-btn-rose' : 'crystal-btn-primary'
                  }`}
                >
                  {device.castActive ? (
                    <MonitorStop className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <MonitorPlay className="h-3.5 w-3.5 shrink-0" />
                  )}
                  {device.castActive ? 'Stop' : 'Cast'}
                </button>

                <button
                  type="button"
                  onClick={() => handleCaptureSnap(device, 'screen')}
                  aria-label={`Capture snapshot for ${device.childName}`}
                  className="crystal-btn-ice inline-flex h-10 items-center justify-center gap-1 rounded-xl px-2 text-xs font-bold whitespace-nowrap"
                >
                  <Camera className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  Snap
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onSendCommand(
                      device.id,
                      device.ambientAudioActive ? 'STOP_AMBIENT_AUDIO' : 'START_AMBIENT_AUDIO'
                    )
                  }
                  aria-label={`Toggle ambient audio for ${device.childName}`}
                  className={`inline-flex h-10 items-center justify-center gap-1 rounded-xl px-2 text-xs font-bold whitespace-nowrap ${
                    device.ambientAudioActive ? 'crystal-btn-emerald' : 'crystal-btn-ice'
                  }`}
                >
                  {device.ambientAudioActive ? (
                    <MicOff className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Mic className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                  )}
                  Audio
                </button>

                <button
                  type="button"
                  onClick={() => handleCaptureSnap(device, 'frontcam')}
                  aria-label={`Front camera safety check for ${device.childName}`}
                  className="crystal-btn-ice inline-flex h-10 items-center justify-center gap-1 rounded-xl px-2 text-xs font-bold whitespace-nowrap"
                >
                  <Video className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                  Cam
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onSendCommand(device.id, device.screenLocked ? 'UNLOCK_DEVICE' : 'LOCK_DEVICE')
                  }
                  aria-label={`Mirror lock toggle for ${device.childName}`}
                  className={`col-span-2 inline-flex h-10 items-center justify-center gap-1 rounded-xl px-2 text-xs font-bold whitespace-nowrap sm:col-span-1 ${
                    device.screenLocked ? 'crystal-btn-rose' : 'crystal-btn-ice'
                  }`}
                >
                  {device.screenLocked ? (
                    <Unlock className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                  )}
                  {device.screenLocked ? 'Unlock' : 'Lock'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Snapshot Vault */}
      <section className="crystal-panel rounded-[26px] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h3 className="font-display text-sm font-extrabold text-slate-900">
            Captured Screenshot &amp; Camera Vault ({snapshots.length})
          </h3>
          <span className="text-xs text-slate-500">Tap any capture to preview or download PNG</span>
        </div>

        {snapshots.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No captures saved yet. Tap Snap or Cam on any device stream above to archive evidence.
          </p>
        ) : (
          <div className="mt-3.5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {snapshots.map((snap) => (
              <div key={snap.id} className="crystal-tile overflow-hidden rounded-2xl">
                <button
                  type="button"
                  onClick={() => setLightboxSnap(snap)}
                  className="block w-full overflow-hidden text-left"
                >
                  <img
                    src={snap.dataUrl}
                    alt={`Snapshot of ${snap.childName}`}
                    className="h-32 w-full object-cover transition duration-200 hover:scale-[1.03]"
                  />
                </button>
                <div className="flex items-center justify-between gap-1 p-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-[11px] font-extrabold text-slate-900">
                      {snap.childName}
                    </div>
                    <div className="font-mono-num truncate text-[10px] text-slate-500">
                      {snap.activeApp} ·{' '}
                      {new Date(snap.capturedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleDownloadSnap(snap)}
                      aria-label={`Download snapshot ${snap.id}`}
                      className="rounded-lg p-1 text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSnapshot(snap.id)}
                      aria-label={`Delete snapshot ${snap.id}`}
                      className="rounded-lg p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Snapshot Lightbox Modal */}
      {lightboxSnap && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setLightboxSnap(null)}
        >
          <div
            className="crystal-panel max-h-[90vh] w-full max-w-lg overflow-hidden rounded-[28px] p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h4 className="font-display text-sm font-extrabold text-slate-900">
                  {lightboxSnap.childName} · {lightboxSnap.activeApp}
                </h4>
                <div className="font-mono-num text-[11px] text-slate-500">
                  {lightboxSnap.deviceId} · {new Date(lightboxSnap.capturedAt).toLocaleString()}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxSnap(null)}
                aria-label="Close snapshot preview"
                className="crystal-btn-ice flex h-8 w-8 items-center justify-center rounded-xl"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex justify-center rounded-2xl bg-slate-100 p-3">
              <img
                src={lightboxSnap.dataUrl}
                alt={`Full preview of ${lightboxSnap.childName}`}
                className="max-h-[60vh] w-auto rounded-xl object-contain shadow-md"
              />
            </div>

            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  onDeleteSnapshot(lightboxSnap.id);
                  setLightboxSnap(null);
                }}
                className="crystal-btn-rose inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
              <button
                type="button"
                onClick={() => handleDownloadSnap(lightboxSnap)}
                className="crystal-btn-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-bold"
              >
                <Download className="h-3.5 w-3.5" />
                Download PNG
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
