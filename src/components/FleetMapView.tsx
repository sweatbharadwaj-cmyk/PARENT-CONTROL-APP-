import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import {
  Bell,
  Crosshair,
  ExternalLink,
  Lock,
  MapPin,
  MonitorPlay,
  Navigation,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import { formatGpsPrecisionStatus } from '../shared/safetyRules';
import type { FleetDevice, GeofenceZone, ParentCommandType } from '../shared/types';

interface FleetMapViewProps {
  devices: FleetDevice[];
  geofences: GeofenceZone[];
  selectedDeviceId: string;
  onSelectDevice: (deviceId: string) => void;
  onJumpToMirror: (deviceId: string) => void;
  onSendCommand: (deviceId: string, command: ParentCommandType) => Promise<unknown>;
  onAddGeofence: (payload: {
    name: string;
    lat: number;
    lng: number;
    radiusMeters: number;
    type: 'SAFE' | 'RESTRICTED';
    groupId: string;
  }) => Promise<unknown>;
  onDeleteGeofence: (zoneId: string) => Promise<unknown>;
}

export const FleetMapView: React.FC<FleetMapViewProps> = ({
  devices,
  geofences,
  selectedDeviceId,
  onSelectDevice,
  onJumpToMirror,
  onSendCommand,
  onAddGeofence,
  onDeleteGeofence,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const clusterGroupRef = useRef<MarkerClusterGroup | null>(null);
  const geofenceLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);

  const selectedDevice = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) || devices[0],
    [devices, selectedDeviceId]
  );

  const [playbackIdx, setPlaybackIdx] = useState<number>(3);
  const [zoneName, setZoneName] = useState('');
  const [zoneRadius, setZoneRadius] = useState(450);
  const [zoneType, setZoneType] = useState<'SAFE' | 'RESTRICTED'>('SAFE');

  useEffect(() => {
    if (!selectedDevice) return;
    setPlaybackIdx(Math.max(0, selectedDevice.routeHistory.length - 1));
  }, [selectedDevice?.id]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [28.605, 77.21],
      zoom: 12,
      zoomControl: true,
    });

    // Bright Daylight OpenStreetMap Tiles (Zero Dark/Black Background)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const clusterGroup = new MarkerClusterGroup({
      chunkedLoading: true,
      maxClusterRadius: 48,
    });
    const geofenceLayer = L.layerGroup().addTo(map);
    const routeLayer = L.layerGroup().addTo(map);

    map.addLayer(clusterGroup as unknown as L.Layer);
    mapRef.current = map;
    clusterGroupRef.current = clusterGroup;
    geofenceLayerRef.current = geofenceLayer;
    routeLayerRef.current = routeLayer;

    return () => {
      map.remove();
      mapRef.current = null;
      clusterGroupRef.current = null;
      geofenceLayerRef.current = null;
      routeLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const cluster = clusterGroupRef.current;
    if (!cluster) return;
    cluster.clearLayers();

    const markers: L.Marker[] = [];
    for (const dev of devices) {
      const hasRisk = dev.unreadAlerts > 0 || !dev.insideSafeZone;
      const color = !dev.online ? '#64748B' : hasRisk ? '#E11D48' : '#059669';
      const icon = L.divIcon({
        className: 'custom-fleet-pin',
        html: `<div style="width:16px;height:16px;border-radius:9999px;background:${color};border:2.5px solid #FFFFFF;box-shadow:0 3px 10px ${color};"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });

      const marker = L.marker([dev.lat, dev.lng], { icon });
      const popupEl = document.createElement('div');
      const titleEl = document.createElement('strong');
      titleEl.textContent = `${dev.childName} (${dev.id})`;
      const detailEl = document.createElement('div');
      detailEl.textContent = `${dev.locationLabel} · ${dev.battery}%`;
      popupEl.appendChild(titleEl);
      popupEl.appendChild(detailEl);

      marker.bindPopup(popupEl);
      marker.on('click', () => {
        onSelectDevice(dev.id);
      });
      markers.push(marker);
    }

    cluster.addLayers(markers);
  }, [devices, onSelectDevice]);

  useEffect(() => {
    const layer = geofenceLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const zone of geofences) {
      if (!zone.active) continue;
      const color = zone.type === 'SAFE' ? '#059669' : '#E11D48';
      const circle = L.circle([zone.lat, zone.lng], {
        radius: zone.radiusMeters,
        color,
        fillColor: color,
        fillOpacity: 0.14,
        weight: 2,
      });
      const tip = document.createElement('span');
      tip.textContent = `${zone.name} (${zone.type})`;
      circle.bindTooltip(tip);
      circle.addTo(layer);
    }
  }, [geofences]);

  useEffect(() => {
    const layer = routeLayerRef.current;
    if (!layer || !selectedDevice) return;
    layer.clearLayers();

    const points = selectedDevice.routeHistory;
    if (points.length === 0) return;

    const latLngs: L.LatLngExpression[] = points.map((p) => [p.lat, p.lng]);
    L.polyline(latLngs, { color: '#0284C7', weight: 3.5, dashArray: '6 6' }).addTo(layer);

    const activePoint = points[Math.min(playbackIdx, points.length - 1)];
    if (activePoint) {
      L.circle([activePoint.lat, activePoint.lng], {
        radius: Math.max(2, selectedDevice.accuracy),
        color: '#0284C7',
        fillColor: '#38BDF8',
        fillOpacity: 0.2,
        weight: 1.5,
      }).addTo(layer);

      L.circleMarker([activePoint.lat, activePoint.lng], {
        radius: 9,
        color: '#FFFFFF',
        fillColor: '#0284C7',
        fillOpacity: 1,
        weight: 2.5,
      }).addTo(layer);
    }
  }, [selectedDevice, playbackIdx]);

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!zoneName.trim() || !selectedDevice) return;
    await onAddGeofence({
      name: zoneName.trim(),
      lat: selectedDevice.lat,
      lng: selectedDevice.lng,
      radiusMeters: zoneRadius,
      type: zoneType,
      groupId: 'ALL',
    });
    setZoneName('');
  };

  const activeRoutePoint =
    selectedDevice?.routeHistory[
      Math.min(playbackIdx, Math.max(0, (selectedDevice?.routeHistory.length || 1) - 1))
    ];

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Daylight Crystal Map Canvas */}
      <div className="space-y-4 lg:col-span-8">
        <div className="crystal-panel overflow-hidden rounded-3xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <Navigation className="h-4 w-4 text-sky-600" />
              <h2 className="font-display text-sm font-bold text-slate-900">
                Live Fleet GPS Map ({devices.length} Devices Clustered)
              </h2>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                Safe Online
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
                Alert / Breach
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
                Offline
              </span>
            </div>
          </div>

          <div ref={mapContainerRef} className="h-[430px] w-full" />

          {selectedDevice && selectedDevice.routeHistory.length > 0 && (
            <div className="border-t border-sky-200/70 bg-white/75 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-900">
                  Route Playback: {selectedDevice.childName}
                </span>
                <span className="font-mono-num font-semibold text-sky-700">
                  {activeRoutePoint
                    ? `${activeRoutePoint.label} · ${new Date(activeRoutePoint.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : 'Current'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, selectedDevice.routeHistory.length - 1)}
                value={playbackIdx}
                aria-label="Route history playback slider"
                onChange={(e) => setPlaybackIdx(Number(e.target.value))}
                className="mt-2 w-full accent-sky-600"
              />
            </div>
          )}
        </div>
      </div>

      {/* Pin Quick-Action Drawer & Geofence Creator */}
      <div className="space-y-4 lg:col-span-4">
        {selectedDevice && (
          <div className="crystal-panel rounded-3xl p-4">
            <div className="flex items-start justify-between gap-2 border-b border-sky-200/70 pb-3">
              <div>
                <div className="font-mono-num text-[11px] font-bold text-sky-700">
                  {selectedDevice.id}
                </div>
                <h3 className="font-display text-base font-extrabold text-slate-900">
                  {selectedDevice.childName}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedDevice.locationLabel} · Accuracy {selectedDevice.accuracy}m
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                  selectedDevice.insideSafeZone ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {selectedDevice.insideSafeZone ? (
                  <ShieldCheck className="h-3.5 w-3.5" />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5" />
                )}
                {selectedDevice.insideSafeZone ? 'Safe Zone' : 'Breach'}
              </span>
            </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="crystal-tile rounded-xl p-2.5">
                <div className="text-[11px] text-slate-500">Exact Pin (6-Decimal)</div>
                <div className="font-mono-num mt-0.5 text-[11px] font-bold text-slate-900">
                  {selectedDevice.lat.toFixed(6)}, {selectedDevice.lng.toFixed(6)}
                </div>
              </div>
              <div className="crystal-tile rounded-xl p-2.5">
                <div className="text-[11px] text-slate-500">GNSS Precision</div>
                <div className="font-mono-num mt-0.5 text-[11px] font-bold text-emerald-700">
                  {formatGpsPrecisionStatus(selectedDevice.accuracy).modeLabel}
                </div>
              </div>
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSendCommand(selectedDevice.id, 'REQUEST_GPS_PING')}
                className="crystal-btn-emerald inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold whitespace-nowrap"
              >
                <Crosshair className="h-3.5 w-3.5 shrink-0" />
                Ping GPS Now
              </button>
              <a
                href={`https://maps.google.com/?q=${selectedDevice.lat},${selectedDevice.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="crystal-btn-ice inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-sky-800 whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                Google Maps
              </a>
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onJumpToMirror(selectedDevice.id)}
                className="crystal-btn-primary inline-flex h-9 items-center justify-center gap-1 rounded-xl text-xs font-semibold"
              >
                <MonitorPlay className="h-3.5 w-3.5" />
                Mirror
              </button>
              <button
                type="button"
                onClick={() =>
                  onSendCommand(
                    selectedDevice.id,
                    selectedDevice.screenLocked ? 'UNLOCK_DEVICE' : 'LOCK_DEVICE'
                  )
                }
                className="crystal-btn-ice inline-flex h-9 items-center justify-center gap-1 rounded-xl text-xs font-semibold"
              >
                {selectedDevice.screenLocked ? (
                  <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-rose-600" />
                )}
                {selectedDevice.screenLocked ? 'Unlock' : 'Lock'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onSendCommand(
                    selectedDevice.id,
                    selectedDevice.alarmRinging ? 'STOP_ALARM' : 'RING_ALARM'
                  )
                }
                className="crystal-btn-ice inline-flex h-9 items-center justify-center gap-1 rounded-xl text-xs font-semibold"
              >
                <Bell className="h-3.5 w-3.5 text-amber-600" />
                {selectedDevice.alarmRinging ? 'Stop' : 'Ring'}
              </button>
            </div>
          </div>
        )}

        <div className="crystal-panel rounded-3xl p-4">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
            <MapPin className="h-4 w-4 text-emerald-600" />
            Geofence Zones ({geofences.length})
          </h3>

          <form onSubmit={handleCreateZone} className="mt-3 space-y-2.5">
            <input
              type="text"
              value={zoneName}
              onChange={(e) => setZoneName(e.target.value)}
              placeholder="New School / Restricted Zone..."
              className="h-9 w-full rounded-xl border border-sky-200 bg-white/90 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={zoneType}
                onChange={(e) => setZoneType(e.target.value as 'SAFE' | 'RESTRICTED')}
                className="crystal-btn-ice h-9 rounded-xl px-2.5 text-xs font-semibold"
              >
                <option value="SAFE">Safe Zone</option>
                <option value="RESTRICTED">Restricted Zone</option>
              </select>
              <input
                type="number"
                min={100}
                max={3000}
                step={50}
                value={zoneRadius}
                onChange={(e) => setZoneRadius(Number(e.target.value))}
                className="font-mono-num h-9 rounded-xl border border-sky-200 bg-white/90 px-2.5 text-xs text-slate-900"
              />
            </div>
            <button
              type="submit"
              className="crystal-btn-emerald inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              Drop Zone at Selected Child Coords
            </button>
          </form>

          <div className="mt-3 max-h-48 space-y-2 overflow-y-auto pr-1">
            {geofences.map((zone) => (
              <div
                key={zone.id}
                className="crystal-tile flex items-center justify-between rounded-xl px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-bold text-slate-900">{zone.name}</div>
                  <div className="font-mono-num text-[11px] text-slate-500">
                    {zone.type} · {zone.radiusMeters}m
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteGeofence(zone.id)}
                  aria-label={`Remove geofence ${zone.name}`}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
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
