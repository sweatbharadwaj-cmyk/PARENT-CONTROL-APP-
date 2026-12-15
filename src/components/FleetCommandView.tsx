import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  BatteryLow,
  Bell,
  BellOff,
  CheckSquare,
  LayoutGrid,
  Lock,
  MonitorPlay,
  Plus,
  Search,
  ShieldCheck,
  Table2,
  Unlock,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { computeFleetSummary, filterFleetDevices } from '../shared/safetyRules';
import type {
  ChildGroup,
  FleetDevice,
  FleetFilterTab,
  NotificationAlert,
  ParentCommandType,
} from '../shared/types';

interface FleetCommandViewProps {
  devices: FleetDevice[];
  groups: ChildGroup[];
  alerts: NotificationAlert[];
  selectedDeviceId: string;
  onSelectDevice: (deviceId: string) => void;
  onJumpToMirror: (deviceId: string) => void;
  onSendCommand: (deviceId: string, command: ParentCommandType) => Promise<unknown>;
  onBulkAction: (payload: {
    deviceIds: string[];
    action: string;
    packageName?: string;
    groupId?: string;
  }) => Promise<unknown>;
  onPairDevice: (payload: {
    code: string;
    childName: string;
    phone: string;
    deviceModel: string;
  }) => Promise<unknown>;
}

const FILTER_TABS: Array<{ id: FleetFilterTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'online', label: 'Online' },
  { id: 'offline', label: 'Offline' },
  { id: 'alerts', label: 'High-Risk Alerts' },
  { id: 'low_battery', label: 'Low Battery' },
];

export const FleetCommandView: React.FC<FleetCommandViewProps> = ({
  devices,
  groups,
  alerts,
  selectedDeviceId,
  onSelectDevice,
  onJumpToMirror,
  onSendCommand,
  onBulkAction,
  onPairDevice,
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<FleetFilterTab>('all');
  const [groupId, setGroupId] = useState<string>('ALL');
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [showPairModal, setShowPairModal] = useState(false);

  const [pairCode, setPairCode] = useState('GRP-FAM101');
  const [pairChildName, setPairChildName] = useState('');
  const [pairPhone, setPairPhone] = useState('+91 98118 44012');
  const [pairModel, setPairModel] = useState('Pixel 8a');
  const [pairError, setPairError] = useState('');
  const [pairingBusy, setPairingBusy] = useState(false);

  const summary = useMemo(() => computeFleetSummary(devices, alerts), [devices, alerts]);

  const filteredDevices = useMemo(
    () =>
      filterFleetDevices(devices, {
        searchQuery,
        filterTab,
        groupId,
        alerts,
      }),
    [devices, searchQuery, filterTab, groupId, alerts]
  );

  const pageSize = viewMode === 'grid' ? 18 : 25;
  const totalPages = Math.max(1, Math.ceil(filteredDevices.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedDevices = filteredDevices.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectPage = () => {
    const pageIds = pagedDevices.map((d) => d.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => checkedIds.includes(id));
    if (allSelected) {
      setCheckedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setCheckedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handlePairSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPairError('');
    setPairingBusy(true);
    try {
      await onPairDevice({
        code: pairCode,
        childName: pairChildName || 'New Child Profile',
        phone: pairPhone,
        deviceModel: pairModel,
      });
      setShowPairModal(false);
      setPairChildName('');
    } catch (err) {
      setPairError(err instanceof Error ? err.message : 'Unable to pair device');
    } finally {
      setPairingBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Metrics Strip */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="crystal-tile rounded-2xl p-4">
          <div className="text-xs font-semibold text-slate-500">Managed Fleet</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono-num text-2xl font-extrabold text-slate-900">
              {summary.total}
            </span>
            <span className="text-xs font-semibold text-sky-700">{groups.length} groups</span>
          </div>
        </div>

        <div className="crystal-tile rounded-2xl p-4">
          <div className="text-xs font-semibold text-slate-500">Online Live</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono-num text-2xl font-extrabold text-emerald-600">
              {summary.online}
            </span>
            <span className="font-mono-num text-xs text-slate-500">{summary.offline} offline</span>
          </div>
        </div>

        <div className="crystal-tile rounded-2xl p-4">
          <div className="text-xs font-semibold text-slate-500">Critical / High Alerts</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono-num text-2xl font-extrabold text-rose-600">
              {summary.criticalAlerts}
            </span>
            <span className="text-xs text-slate-500">{summary.outsideGeofence} outside zone</span>
          </div>
        </div>

        <div className="crystal-tile rounded-2xl p-4">
          <div className="text-xs font-semibold text-slate-500">Low Battery (&le;20%)</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="font-mono-num text-2xl font-extrabold text-amber-600">
              {summary.lowBattery}
            </span>
            <span className="font-mono-num text-xs text-slate-500">
              {summary.lockedCount} locked
            </span>
          </div>
        </div>
      </div>

      {/* Crystal Controls Bar */}
      <div className="crystal-panel rounded-3xl p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-sky-600" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search name, phone, or DEV-ID..."
                className="h-9 w-full rounded-xl border border-sky-200 bg-white/90 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by child group"
              value={groupId}
              onChange={(e) => {
                setGroupId(e.target.value);
                setPage(1);
              }}
              className="crystal-btn-ice h-9 rounded-xl pl-3 pr-8 text-xs font-semibold"
            >
              <option value="ALL">All Groups ({devices.length})</option>
              {groups.map((grp) => (
                <option key={grp.id} value={grp.id}>
                  {grp.name} ({grp.masterCode})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-sky-200/80 bg-white/80 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  viewMode === 'grid' ? 'crystal-btn-primary' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  viewMode === 'table' ? 'crystal-btn-primary' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                Table
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowPairModal(true)}
              className="crystal-btn-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Pair Child / Group
            </button>
          </div>
        </div>

        {/* Crystal Segmented Filter Buttons & Bulk Bar */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-sky-200/60 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilterTab(tab.id);
                  setPage(1);
                }}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  filterTab === tab.id ? 'crystal-btn-primary' : 'crystal-btn-ice'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleSelectPage}
              className="crystal-btn-ice inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <CheckSquare className="h-3.5 w-3.5 text-sky-600" />
              Select Page ({pagedDevices.length})
            </button>

            {checkedIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-sky-300 bg-sky-50/90 px-2.5 py-1">
                <span className="font-mono-num text-xs font-bold text-sky-900">
                  {checkedIds.length} selected
                </span>
                <button
                  type="button"
                  onClick={() => onBulkAction({ deviceIds: checkedIds, action: 'LOCK_ALL' })}
                  className="crystal-btn-rose rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                >
                  Lock Selected
                </button>
                <button
                  type="button"
                  onClick={() => onBulkAction({ deviceIds: checkedIds, action: 'UNLOCK_ALL' })}
                  className="crystal-btn-emerald rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                >
                  Unlock
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onBulkAction({
                      deviceIds: checkedIds,
                      action: 'BLOCK_APP',
                      packageName: 'com.snapchat.android',
                    })
                  }
                  className="crystal-btn-amber rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                >
                  Block Snapchat
                </button>
                <button
                  type="button"
                  onClick={() => setCheckedIds([])}
                  className="p-1 text-slate-500 hover:text-slate-900"
                  aria-label="Clear selected devices"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Devices Grid or Table */}
      {filteredDevices.length === 0 ? (
        <div className="crystal-panel rounded-3xl p-10 text-center">
          <p className="text-sm font-bold text-slate-900">No child devices match current filters</p>
          <p className="mt-1 text-xs text-slate-500">
            Clear your search query or switch back to All devices.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {pagedDevices.map((device) => {
            const isSelected = device.id === selectedDeviceId;
            const isChecked = checkedIds.includes(device.id);
            const hasAlert = device.unreadAlerts > 0 || !device.insideSafeZone;
            return (
              <div
                key={device.id}
                className={`crystal-tile rounded-2xl p-4 ${
                  isSelected
                    ? 'ring-2 ring-sky-500'
                    : hasAlert
                      ? 'border-rose-300 bg-gradient-to-b from-white to-rose-50/75'
                      : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleCheck(device.id)}
                      aria-label={`Select ${device.childName}`}
                      className="h-4 w-4 rounded border-sky-300 accent-sky-600"
                    />
                    <img
                      src={device.avatarUrl}
                      alt={device.childName}
                      className="h-10 w-10 shrink-0 rounded-xl border border-white object-cover shadow-sm"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectDevice(device.id)}
                          className="truncate text-left font-display text-sm font-bold text-slate-900 hover:text-sky-700"
                        >
                          {device.childName}
                        </button>
                        <span
                          className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                            device.online ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                      </div>
                      <div className="font-mono-num truncate text-[11px] text-slate-500">
                        {device.id} · {device.groupName}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`font-mono-num inline-flex shrink-0 items-center gap-1 text-xs font-bold ${
                      device.battery <= 20 ? 'text-rose-600' : 'text-slate-700'
                    }`}
                  >
                    {device.charging ? (
                      <BatteryCharging className="h-3.5 w-3.5 text-emerald-600" />
                    ) : device.battery <= 20 ? (
                      <BatteryLow className="h-3.5 w-3.5 text-rose-600" />
                    ) : null}
                    {device.battery}%
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-sky-100 pt-2.5 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1 truncate">
                    {device.online ? (
                      <Wifi className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <WifiOff className="h-3.5 w-3.5 text-slate-400" />
                    )}
                    {device.networkType} · {device.activeApp}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                      device.insideSafeZone ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {device.insideSafeZone ? (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    {device.locationLabel}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onSendCommand(device.id, device.screenLocked ? 'UNLOCK_DEVICE' : 'LOCK_DEVICE')
                    }
                    aria-label={`${device.screenLocked ? 'Unlock' : 'Lock'} ${device.childName}`}
                    className={`inline-flex h-8 items-center justify-center gap-1 rounded-xl text-[11px] font-semibold ${
                      device.screenLocked ? 'crystal-btn-rose' : 'crystal-btn-ice'
                    }`}
                  >
                    {device.screenLocked ? (
                      <Unlock className="h-3 w-3" />
                    ) : (
                      <Lock className="h-3 w-3 text-sky-700" />
                    )}
                    {device.screenLocked ? 'Unlock' : 'Lock'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onSendCommand(device.id, device.alarmRinging ? 'STOP_ALARM' : 'RING_ALARM')
                    }
                    aria-label={`${device.alarmRinging ? 'Stop alarm' : 'Ring alarm'} for ${device.childName}`}
                    className={`inline-flex h-8 items-center justify-center gap-1 rounded-xl text-[11px] font-semibold ${
                      device.alarmRinging ? 'crystal-btn-amber' : 'crystal-btn-ice'
                    }`}
                  >
                    {device.alarmRinging ? (
                      <BellOff className="h-3 w-3" />
                    ) : (
                      <Bell className="h-3 w-3 text-amber-600" />
                    )}
                    {device.alarmRinging ? 'Stop' : 'Ring'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onJumpToMirror(device.id)}
                    aria-label={`Live screen mirror for ${device.childName}`}
                    className="crystal-btn-primary inline-flex h-8 items-center justify-center gap-1 rounded-xl text-[11px] font-semibold"
                  >
                    <MonitorPlay className="h-3 w-3" />
                    Mirror
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="crystal-panel overflow-hidden rounded-3xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-sky-200/70 bg-sky-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3">Select</th>
                  <th className="px-4 py-3">Child Profile</th>
                  <th className="px-4 py-3">Group &amp; Phone</th>
                  <th className="px-4 py-3">Status &amp; Battery</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-100">
                {pagedDevices.map((device) => (
                  <tr key={device.id} className="hover:bg-sky-50/60">
                    <td className="px-4 py-2.5">
                      <input
                        type="checkbox"
                        checked={checkedIds.includes(device.id)}
                        onChange={() => toggleCheck(device.id)}
                        aria-label={`Select row ${device.childName}`}
                        className="h-4 w-4 rounded accent-sky-600"
                      />
                    </td>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectDevice(device.id)}
                        className="font-bold text-slate-900 hover:text-sky-700"
                      >
                        {device.childName}
                      </button>
                      <div className="font-mono-num text-[11px] text-slate-500">
                        {device.id} · {device.deviceModel}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      <div>{device.groupName}</div>
                      <div className="font-mono-num text-[11px] text-slate-500">{device.phone}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-block h-2 w-2 rounded-full ${
                            device.online ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        <span className="font-medium text-slate-800">{device.networkType}</span>
                        <span className="font-mono-num text-slate-600">{device.battery}%</span>
                      </div>
                      <div className="text-[11px] text-slate-500">App: {device.activeApp}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`font-medium ${
                          device.insideSafeZone ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {device.locationLabel}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onSendCommand(
                              device.id,
                              device.screenLocked ? 'UNLOCK_DEVICE' : 'LOCK_DEVICE'
                            )
                          }
                          aria-label={`Table lock toggle ${device.childName}`}
                          className="crystal-btn-ice rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                        >
                          {device.screenLocked ? 'Unlock' : 'Lock'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onJumpToMirror(device.id)}
                          aria-label={`Table mirror ${device.childName}`}
                          className="crystal-btn-primary rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                        >
                          Mirror
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="crystal-panel flex items-center justify-between rounded-2xl px-4 py-2.5 text-xs text-slate-700">
          <span className="font-mono-num">
            Showing {(safePage - 1) * pageSize + 1}–
            {Math.min(safePage * pageSize, filteredDevices.length)} of {filteredDevices.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="crystal-btn-ice rounded-lg px-3 py-1 font-semibold disabled:opacity-40"
            >
              Prev
            </button>
            <span className="font-mono-num font-semibold">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="crystal-btn-ice rounded-lg px-3 py-1 font-semibold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Pair Child Modal */}
      {showPairModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-950/25 p-4 backdrop-blur-sm">
          <div className="crystal-panel w-full max-w-md rounded-3xl p-6">
            <div className="flex items-center justify-between border-b border-sky-200/70 pb-3">
              <h3 className="font-display text-base font-bold text-slate-900">
                Pair New Child Device
              </h3>
              <button
                type="button"
                onClick={() => setShowPairModal(false)}
                className="text-slate-500 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePairSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  6-Digit OTP or Master Group Code (e.g. GRP-FAM101)
                </label>
                <input
                  type="text"
                  required
                  value={pairCode}
                  onChange={(e) => setPairCode(e.target.value)}
                  className="font-mono-num h-10 w-full rounded-xl border border-sky-200 bg-white/90 px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Child Name
                </label>
                <input
                  type="text"
                  required
                  value={pairChildName}
                  onChange={(e) => setPairChildName(e.target.value)}
                  placeholder="Kabir Malhotra"
                  className="h-10 w-full rounded-xl border border-sky-200 bg-white/90 px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Phone</label>
                  <input
                    type="text"
                    value={pairPhone}
                    onChange={(e) => setPairPhone(e.target.value)}
                    className="h-10 w-full rounded-xl border border-sky-200 bg-white/90 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Model</label>
                  <input
                    type="text"
                    value={pairModel}
                    onChange={(e) => setPairModel(e.target.value)}
                    className="h-10 w-full rounded-xl border border-sky-200 bg-white/90 px-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              {pairError && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {pairError}
                </div>
              )}

              <button
                type="submit"
                disabled={pairingBusy}
                className="crystal-btn-primary h-10 w-full rounded-xl text-xs font-semibold disabled:opacity-60"
              >
                {pairingBusy ? 'Pairing...' : 'Activate & Link Child Device'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
