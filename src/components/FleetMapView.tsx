import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import {
  Bell,
  Crosshair,
  ExternalLink,
  Layers,
  Lock,
  MapPin,
  MonitorPlay,
  Navigation,
  Pause,
  Play,
  Plus,
  Power,
  Search,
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
  onToggleGeofence: (zoneId: string) => Promise<unknown>;
  onDeleteGeofence: (zoneId: string) => Promise<unknown>;
}

type MapLayerKey = 'street' | 'satellite' | 'terrain';

const MAP_LAYERS: Record<
  MapLayerKey,
  { label: string; url: string; attribution: string; maxZoom: number }
> = {
  street: {
    label: 'Street',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri World Imagery',
    maxZoom: 18,
  },
  terrain: {
    label: 'Terrain',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenTopoMap contributors',
    maxZoom: 17,
  },
};

const QUICK_ZONE_PRESETS = ['School Gate', 'Home Safe Zone', 'Coaching Center', 'Restricted Area'];

export const FleetMapView: React.FC<FleetMapViewProps> = ({
  devices,
  geofences,
  selectedDeviceId,
  onSelectDevice,
  onJumpToMirror,
  onSendCommand,
  onAddGeofence,
  onToggleGeofence,
  onDeleteGeofence,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const clusterGroupRef = useRef<MarkerClusterGroup | null>(null);
  const geofenceLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);

  const selectedDevice = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) || devices[0],
    [devices, selectedDeviceId]
  );

  const [mapLayer, setMapLayer] = useState<MapLayerKey>('street');
  const [playbackIdx, setPlaybackIdx] = useState<number>(3);
  const [isPlayingRoute, setIsPlayingRoute] = useState(false);
  const [childQuery, setChildQuery] = useState('');
  const [zoneName, setZoneName] = useState('');
  const [zoneRadius, setZoneRadius] = useState(450);
  const [zoneType, setZoneType] = useState<'SAFE' | 'RESTRICTED'>('SAFE');

  const quickMatches = useMemo(() => {
    const q = childQuery.trim().toLowerCase();
    if (!q) return [];
    return devices
      .filter(
        (d) =>
          d.childName.toLowerCase().includes(q) ||
          d.id.toLowerCase().includes(q) ||
          d.locationLabel.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [devices, childQuery]);

  const hasRealCoords = (dev?: FleetDevice | null): boolean =>
    Boolean(dev && (dev.lat !== 0 || dev.lng !== 0));

  useEffect(() => {
    if (!selectedDevice) return;
    setIsPlayingRoute(false);
    setPlaybackIdx(Math.max(0, selectedDevice.routeHistory.length - 1));
    if (mapRef.current && hasRealCoords(selectedDevice)) {
      mapRef.current.flyTo([selectedDevice.lat, selectedDevice.lng], 14, {
        duration: 0.7,
      });
    }
  }, [selectedDevice?.id]);

  useEffect(() => {
    if (!isPlayingRoute || !selectedDevice) return;
    const total = selectedDevice.routeHistory.length;
    if (total <= 1) {
      setIsPlayingRoute(false);
      return;
    }
    const timer = window.setInterval(() => {
      setPlaybackIdx((prev) => {
        const next = prev + 1;
        if (next >= total) {
          setIsPlayingRoute(false);
          return total - 1;
        }
        return next;
      });
    }, 1100);
    return () => window.clearInterval(timer);
  }, [isPlayingRoute, selectedDevice]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [28.605, 77.21],
      zoom: 12,
      zoomControl: true,
    });

    const initial = MAP_LAYERS.street;
    const tileLayer = L.tileLayer(initial.url, {
      attribution: initial.attribution,
      maxZoom: initial.maxZoom,
    }).addTo(map);

    const clusterGroup = new MarkerClusterGroup({
      chunkedLoading: true,
      maxClusterRadius: 48,
    });
    const geofenceLayer = L.layerGroup().addTo(map);
    const routeLayer = L.layerGroup().addTo(map);

    map.addLayer(clusterGroup as unknown as L.Layer);
    mapRef.current = map;
    tileLayerRef.current = tileLayer;
    clusterGroupRef.current = clusterGroup;
    geofenceLayerRef.current = geofenceLayer;
    routeLayerRef.current = routeLayer;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 140);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && mapContainerRef.current) {
      observer = new ResizeObserver(() => {
        map.invalidateSize();
      });
      observer.observe(mapContainerRef.current);
    }

    return () => {
      window.clearTimeout(resizeTimer);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      clusterGroupRef.current = null;
      geofenceLayerRef.current = null;
      routeLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const cfg = MAP_LAYERS[mapLayer];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);
  }, [mapLayer]);

  useEffect(() => {
    const cluster = clusterGroupRef.current;
    if (!cluster) return;
    cluster.clearLayers();

    const markers: L.Marker[] = [];
    for (const dev of devices) {
      if (!hasRealCoords(dev)) continue;
      const hasRisk = dev.unreadAlerts > 0 || !dev.insideSafeZone;
      const color = !dev.online ? '#a876c8' : hasRisk ? '#ED2849' : '#0EA66C';
      const isSelected = dev.id === selectedDeviceId;
      const size = isSelected ? 20 : 15;
      const icon = L.divIcon({
        className: 'custom-fleet-pin',
        html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid #FFFFFF;box-shadow:0 3px 12px ${color};"></div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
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
  }, [devices, selectedDeviceId, onSelectDevice]);

  useEffect(() => {
    const layer = geofenceLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const zone of geofences) {
      if (!zone.active) continue;
      const color = zone.type === 'SAFE' ? '#0EA66C' : '#ED2849';
      const circle = L.circle([zone.lat, zone.lng], {
        radius: zone.radiusMeters,
        color,
        fillColor: color,
        fillOpacity: 0.16,
        weight: 2,
      });
      const tip = document.createElement('span');
      tip.textContent = `${zone.name} (${zone.type} · ${zone.radiusMeters}m)`;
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
    L.polyline(latLngs, { color: '#9B26DF', weight: 3.5, dashArray: '6 6' }).addTo(layer);

    const activePoint = points[Math.min(playbackIdx, points.length - 1)];
    if (activePoint) {
      L.circle([activePoint.lat, activePoint.lng], {
        radius: Math.max(4, selectedDevice.accuracy),
        color: '#9B26DF',
        fillColor: '#9B26DF',
        fillOpacity: 0.2,
        weight: 1.5,
      }).addTo(layer);

      L.circleMarker([activePoint.lat, activePoint.lng], {
        radius: 9,
        color: '#FFFFFF',
        fillColor: '#9B26DF',
        fillOpacity: 1,
        weight: 2.5,
      }).addTo(layer);
    }
  }, [selectedDevice, playbackIdx]);

  const [zoneError, setZoneError] = useState('');

  const handleFlyToChild = (dev: FleetDevice) => {
    onSelectDevice(dev.id);
    if (mapRef.current && hasRealCoords(dev)) {
      mapRef.current.flyTo([dev.lat, dev.lng], 15, { duration: 0.75 });
    }
  };

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    setZoneError('');
    if (!zoneName.trim() || !selectedDevice) return;
    if (!hasRealCoords(selectedDevice)) {
      setZoneError(
        'Cannot drop a geofence yet — open Child App and sync real GPS location first.'
      );
      return;
    }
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
    <div className="space-y-4">
      {/* Live GNSS & Satellite Map Card */}
      <section className="crystal-panel overflow-hidden rounded-[28px]">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/55 px-3.5 py-3.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <Navigation className="h-4 w-4 shrink-0 text-[#8c24d0]" />
            <h2 className="truncate font-display text-sm font-extrabold text-[#241242] sm:text-base">
              KidSafe Live GPS &amp; Geofence Radar
            </h2>
          </div>

          <div className="crystal-track flex max-w-full flex-wrap items-center gap-1 rounded-xl p-0.5">
            <Layers className="ml-1.5 h-3.5 w-3.5 shrink-0 text-[#8c24d0]" />
            {(Object.keys(MAP_LAYERS) as MapLayerKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setMapLayer(key)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition whitespace-nowrap ${
                  mapLayer === key ? 'crystal-btn-primary' : 'text-[#52357d] hover:text-[#241242]'
                }`}
              >
                {MAP_LAYERS[key].label}
              </button>
            ))}
          </div>
        </div>

        <div ref={mapContainerRef} className="h-[380px] w-full sm:h-[430px]" />

        {/* Route Playback Scrubber */}
        {selectedDevice && selectedDevice.routeHistory.length > 0 && (
          <div className="border-t border-white/55 bg-white/50 px-4 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!isPlayingRoute && playbackIdx >= selectedDevice.routeHistory.length - 1) {
                      setPlaybackIdx(0);
                    }
                    setIsPlayingRoute((p) => !p);
                  }}
                  aria-label={isPlayingRoute ? 'Pause route playback' : 'Play route playback'}
                  className="crystal-btn-primary inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap"
                >
                  {isPlayingRoute ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      Play Route
                    </>
                  )}
                </button>
                <span className="font-extrabold text-[#241242]">{selectedDevice.childName}</span>
              </div>

              <span className="font-mono-num text-[11px] font-bold text-[#8c24d0]">
                {activeRoutePoint
                  ? `${activeRoutePoint.label} · ${activeRoutePoint.speedKmh} km/h · ${new Date(activeRoutePoint.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : 'Current'}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0, selectedDevice.routeHistory.length - 1)}
              value={playbackIdx}
              aria-label="Route history playback slider"
              onChange={(e) => {
                setIsPlayingRoute(false);
                setPlaybackIdx(Number(e.target.value));
              }}
              className="mt-2.5 w-full accent-fuchsia-600"
            />
          </div>
        )}
      </section>

      {/* Quick Child Jump Search */}
      <section className="crystal-panel rounded-[26px] p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8c24d0]" />
          <input
            type="text"
            value={childQuery}
            onChange={(e) => setChildQuery(e.target.value)}
            placeholder="Jump to any child on map (name, ID, or location)..."
            className="crystal-input h-10 w-full rounded-2xl pl-10 pr-3 text-xs"
          />
        </div>
        {quickMatches.length > 0 && (
          <div className="mt-2.5 space-y-1.5">
            {quickMatches.map((dev) => (
              <button
                key={dev.id}
                type="button"
                onClick={() => {
                  handleFlyToChild(dev);
                  setChildQuery('');
                }}
                className="crystal-tile flex w-full items-center justify-between rounded-xl px-3.5 py-2 text-left text-xs"
              >
                <span className="truncate font-bold text-[#241242]">
                  {dev.childName} <span className="font-mono-num text-[#52357d]">· {dev.id}</span>
                </span>
                <span className="font-mono-num shrink-0 text-[11px] font-bold text-[#8c24d0]">
                  Fly To
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Selected Child Telemetry & Remote Actions */}
      {selectedDevice && (
        <section className="crystal-panel rounded-[26px] p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2 border-b border-white/55 pb-3">
            <div className="min-w-0">
              <div className="font-mono-num text-[11px] font-bold text-[#8c24d0]">
                {selectedDevice.id} · {selectedDevice.battery}% Battery
              </div>
              <h3 className="truncate font-display text-base font-extrabold text-[#241242]">
                {selectedDevice.childName}
              </h3>
              <p className="truncate text-xs text-[#52357d]">
                {selectedDevice.locationLabel}
                {selectedDevice.accuracy > 0 ? ` · ±${selectedDevice.accuracy}m` : ''}
              </p>
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                selectedDevice.insideSafeZone ? 'crystal-chip-emerald' : 'crystal-chip-rose'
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

          <div className="mt-3 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
            <div className="crystal-tile rounded-2xl p-3">
              <div className="text-[11px] text-[#52357d]">Exact Coordinates</div>
              <div className="font-mono-num mt-0.5 truncate text-xs font-extrabold text-[#241242]">
                {hasRealCoords(selectedDevice)
                  ? `${selectedDevice.lat.toFixed(6)}, ${selectedDevice.lng.toFixed(6)}`
                  : 'Awaiting live GPS ping'}
              </div>
            </div>
            <div className="crystal-tile rounded-2xl p-3">
              <div className="text-[11px] text-[#52357d]">GNSS Precision</div>
              <div className="font-mono-num mt-0.5 truncate text-xs font-extrabold text-emerald-600">
                {selectedDevice.accuracy > 0
                  ? formatGpsPrecisionStatus(selectedDevice.accuracy).modeLabel
                  : 'Not yet locked'}
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                handleFlyToChild(selectedDevice);
                onSendCommand(selectedDevice.id, 'REQUEST_GPS_PING');
              }}
              className="crystal-btn-emerald inline-flex h-10 min-w-[140px] flex-1 items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-bold whitespace-nowrap"
            >
              <Crosshair className="h-3.5 w-3.5 shrink-0" />
              Ping &amp; Locate
            </button>
            {hasRealCoords(selectedDevice) && (
              <a
                href={`https://maps.google.com/?q=${selectedDevice.lat},${selectedDevice.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="crystal-btn-ice inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-2xl px-3.5 text-xs font-bold whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#8c24d0]" />
                Google Maps
              </a>
            )}
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onJumpToMirror(selectedDevice.id)}
              className="crystal-btn-primary inline-flex h-10 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold whitespace-nowrap"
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
              className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold whitespace-nowrap ${
                selectedDevice.screenLocked ? 'crystal-btn-rose' : 'crystal-btn-ice'
              }`}
            >
              {selectedDevice.screenLocked ? (
                <Unlock className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-rose-500" />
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
              className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold whitespace-nowrap ${
                selectedDevice.alarmRinging ? 'crystal-btn-amber' : 'crystal-btn-ice'
              }`}
            >
              <Bell
                className={`h-3.5 w-3.5 ${selectedDevice.alarmRinging ? 'text-white' : 'text-amber-500'}`}
              />
              {selectedDevice.alarmRinging ? 'Stop' : 'Ring'}
            </button>
          </div>
        </section>
      )}

      {/* Geofence Zones Manager */}
      <section className="crystal-panel rounded-[26px] p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-sm font-extrabold text-[#241242]">
            <MapPin className="h-4 w-4 text-emerald-600" />
            Geofence Safety Zones ({geofences.length})
          </h3>
          <span className="font-mono-num text-[11px] font-bold text-emerald-600">
            {geofences.filter((z) => z.active).length} active
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {QUICK_ZONE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setZoneName(preset);
                setZoneType(preset === 'Restricted Area' ? 'RESTRICTED' : 'SAFE');
              }}
              className="crystal-btn-ice rounded-xl px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap"
            >
              + {preset}
            </button>
          ))}
        </div>

        <form onSubmit={handleCreateZone} className="mt-3 space-y-2.5">
          <input
            type="text"
            value={zoneName}
            onChange={(e) => setZoneName(e.target.value)}
            placeholder="Zone name (e.g. DPS School Gate)..."
            className="crystal-input h-10 w-full rounded-xl px-3 text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={zoneType}
              onChange={(e) => setZoneType(e.target.value as 'SAFE' | 'RESTRICTED')}
              className="crystal-btn-ice h-10 min-w-0 rounded-xl px-3 text-xs font-bold"
            >
              <option value="SAFE">Safe Zone</option>
              <option value="RESTRICTED">Restricted Zone</option>
            </select>
            <input
              type="number"
              min={100}
              max={3000}
              step={50}
              aria-label="Geofence radius in meters"
              value={zoneRadius}
              onChange={(e) => setZoneRadius(Number(e.target.value))}
              className="crystal-input font-mono-num h-10 min-w-0 rounded-xl px-3 text-xs"
            />
          </div>
          {zoneError && (
            <div className="crystal-chip-rose rounded-xl px-3 py-2 text-xs font-semibold">
              {zoneError}
            </div>
          )}
          <button
            type="submit"
            className="crystal-btn-emerald inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-2xl text-xs font-bold"
          >
            <Plus className="h-4 w-4" />
            Drop Geofence at Selected Child
          </button>
        </form>

        <div className="mt-3.5 max-h-60 space-y-2 overflow-y-auto pr-0.5">
          {geofences.map((zone) => (
            <div
              key={zone.id}
              className={`crystal-tile flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs ${
                !zone.active ? 'opacity-55' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  if (mapRef.current) {
                    mapRef.current.flyTo([zone.lat, zone.lng], 14, { duration: 0.65 });
                  }
                }}
                className="min-w-0 flex-1 text-left"
              >
                <div className="truncate font-bold text-[#241242]">{zone.name}</div>
                <div className="font-mono-num text-[11px] text-[#52357d]">
                  <span
                    className={
                      zone.type === 'SAFE'
                        ? 'font-bold text-emerald-600'
                        : 'font-bold text-rose-600'
                    }
                  >
                    {zone.type}
                  </span>{' '}
                  · {zone.radiusMeters}m · {zone.active ? 'Active' : 'Paused'}
                </div>
              </button>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => onToggleGeofence(zone.id)}
                  aria-label={`${zone.active ? 'Pause' : 'Activate'} geofence ${zone.name}`}
                  className={`rounded-lg p-1.5 transition ${
                    zone.active
                      ? 'text-emerald-600 hover:bg-emerald-50'
                      : 'text-[#6c4b9e] hover:bg-white/60'
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteGeofence(zone.id)}
                  aria-label={`Remove geofence ${zone.name}`}
                  className="rounded-lg p-1.5 text-[#6c4b9e] hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
