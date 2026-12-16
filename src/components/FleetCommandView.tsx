import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  BatteryLow,
  Bell,
  BellOff,
  BookOpen,
  CheckSquare,
  LayoutGrid,
  Lock,
  MonitorPlay,
  Plus,
  Search,
  ShieldCheck,
  Table2,
  Trash2,
  Unlock,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  computeFleetSummary,
  computeSafetyScore,
  filterFleetDevices,
  validateInternationalPhone,
} from '../shared/safetyRules';
import type {
  ChildGroup,
  FleetDevice,
  FleetFilterTab,
  NotificationAlert,
  ParentCommandType,
} from '../shared/types';
import { InternationalPhoneInput } from './InternationalPhoneInput';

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
  onDeleteDevice?: (deviceId: string) => Promise<unknown>;
}

const FILTER_TABS: Array<{ id: FleetFilterTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'online', label: 'Online' },
  { id: 'offline', label: 'Offline' },
  { id: 'alerts', label: 'Alerts' },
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
  onDeleteDevice,
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<FleetFilterTab>('all');
  const [groupId, setGroupId] = useState<string>('ALL');
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [showPairModal, setShowPairModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [pairCode, setPairCode] = useState('GRP-FAM101');
  const [pairChildName, setPairChildName] = useState('');
  const [pairPhoneCountryIso, setPairPhoneCountryIso] = useState('IN');
  const [pairPhoneDigits, setPairPhoneDigits] = useState('');
  const [pairModel, setPairModel] = useState('');
  const [pairSubmitted, setPairSubmitted] = useState(false);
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

  const pageSize = viewMode === 'grid' ? 12 : 20;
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
    setPairSubmitted(true);
    setPairError('');

    const cleanName = pairChildName.trim();
    if (cleanName.length < 2) {
      setPairError('Please enter child full name (at least 2 characters).');
      return;
    }

    const phoneCheck = validateInternationalPhone(pairPhoneDigits, pairPhoneCountryIso);
    if (!phoneCheck.valid) {
      setPairError(phoneCheck.error || 'Please enter a valid international mobile number.');
      return;
    }

    setPairingBusy(true);
    try {
      await onPairDevice({
        code: pairCode,
        childName: cleanName,
        phone: phoneCheck.formatted,
        deviceModel: pairModel.trim() || 'Android Smartphone',
      });
      setShowPairModal(false);
      setPairChildName('');
      setPairPhoneDigits('');
      setPairModel('');
      setPairSubmitted(false);
    } catch (err) {
      setPairError(err instanceof Error ? err.message : 'Unable to pair device');
    } finally {
      setPairingBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI Metrics Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="crystal-tile rounded-2xl p-3.5">
          <div className="text-[11px] font-semibold text-[#52357d]">Managed Fleet</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-mono-num text-xl font-extrabold text-[#241242]">
              {summary.total}
            </span>
            <span className="text-[11px] font-bold text-[#8c24d0]">{groups.length} groups</span>
          </div>
        </div>
        <div className="crystal-tile rounded-2xl p-3.5">
          <div className="text-[11px] font-semibold text-[#52357d]">Online Live</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-mono-num text-xl font-extrabold text-emerald-600">
              {summary.online}
            </span>
            <span className="font-mono-num text-[11px] font-medium text-[#52357d]">
              {summary.offline} offline
            </span>
          </div>
        </div>
        <div className="crystal-tile rounded-2xl p-3.5">
          <div className="text-[11px] font-semibold text-[#52357d]">Urgent Alerts</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-mono-num text-xl font-extrabold text-rose-600">
              {summary.criticalAlerts}
            </span>
            <span className="text-[11px] font-medium text-[#52357d]">
              {summary.outsideGeofence} outside
            </span>
          </div>
        </div>
        <div className="crystal-tile rounded-2xl p-3.5">
          <div className="text-[11px] font-semibold text-[#52357d]">Low Battery</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-mono-num text-xl font-extrabold text-amber-600">
              {summary.lowBattery}
            </span>
            <span className="font-mono-num text-[11px] font-medium text-[#52357d]">
              {summary.lockedCount} locked
            </span>
          </div>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="crystal-panel rounded-[26px] p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full min-w-0 sm:min-w-[200px] sm:flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8c24d0]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, phone, or DEV-ID..."
              className="crystal-input h-9 w-full rounded-xl pl-9 pr-3 text-xs"
            />
          </div>

          <select
            aria-label="Filter by child group"
            value={groupId}
            onChange={(e) => {
              setGroupId(e.target.value);
              setPage(1);
            }}
            className="crystal-btn-ice h-9 w-full min-w-0 max-w-full rounded-xl pl-3 pr-8 text-xs font-semibold sm:w-auto"
          >
            <option value="ALL">All Groups ({devices.length})</option>
            {groups.map((grp) => (
              <option key={grp.id} value={grp.id}>
                {grp.name} ({grp.masterCode})
              </option>
            ))}
          </select>

          <div className="crystal-track flex rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                viewMode === 'grid'
                  ? 'crystal-btn-primary'
                  : 'text-[#52357d] hover:text-[#241242]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                viewMode === 'table'
                  ? 'crystal-btn-primary'
                  : 'text-[#52357d] hover:text-[#241242]'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              Table
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowPairModal(true)}
            className="crystal-btn-emerald inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Pair Child
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/55 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilterTab(tab.id);
                  setPage(1);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
                  filterTab === tab.id ? 'crystal-btn-primary' : 'crystal-btn-ice'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleSelectPage}
            className="crystal-btn-ice inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
          >
            <CheckSquare className="h-3.5 w-3.5 text-[#8c24d0]" />
            Select Page ({pagedDevices.length})
          </button>
        </div>

        {checkedIds.length > 0 && (
          <div className="crystal-chip-sky mt-3 flex flex-wrap items-center gap-1.5 rounded-2xl px-3 py-2">
            <span className="font-mono-num mr-1 text-xs font-bold text-[#241242]">
              {checkedIds.length} selected
            </span>
            <button
              type="button"
              onClick={() => onBulkAction({ deviceIds: checkedIds, action: 'STUDY_MODE' })}
              className="crystal-btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold"
            >
              <BookOpen className="h-3 w-3" />
              Study
            </button>
            <button
              type="button"
              onClick={() => onBulkAction({ deviceIds: checkedIds, action: 'LOCK_ALL' })}
              className="crystal-btn-rose rounded-lg px-2.5 py-1 text-[11px] font-bold"
            >
              Lock
            </button>
            <button
              type="button"
              onClick={() => onBulkAction({ deviceIds: checkedIds, action: 'UNLOCK_ALL' })}
              className="crystal-btn-emerald rounded-lg px-2.5 py-1 text-[11px] font-bold"
            >
              Unlock
            </button>
            <button
              type="button"
              onClick={() => onBulkAction({ deviceIds: checkedIds, action: 'RING_ALL' })}
              className="crystal-btn-amber rounded-lg px-2.5 py-1 text-[11px] font-bold"
            >
              Ring
            </button>
            <button
              type="button"
              onClick={() => setCheckedIds([])}
              className="ml-auto p-1 text-[#52357d] hover:text-[#241242]"
              aria-label="Clear selected devices"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Devices Grid or Table */}
      {filteredDevices.length === 0 ? (
        <div className="crystal-panel rounded-[26px] p-10 text-center">
          <p className="text-sm font-bold text-[#241242]">No child devices match current filters</p>
          <p className="mt-1 text-xs text-[#52357d]">
            Clear your search query or switch back to All devices.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {pagedDevices.map((device) => {
            const isSelected = device.id === selectedDeviceId;
            const isChecked = checkedIds.includes(device.id);
            const hasAlert = device.unreadAlerts > 0 || !device.insideSafeZone;
            const safetyScore = computeSafetyScore(device);
            return (
              <div
                key={device.id}
                className={`rounded-2xl p-4 ${
                  isSelected
                    ? 'crystal-chip-sky'
                    : hasAlert
                      ? 'crystal-chip-rose'
                      : 'crystal-tile'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleCheck(device.id)}
                      aria-label={`Select ${device.childName}`}
                      className="h-4 w-4 rounded accent-fuchsia-600"
                    />
                    <img
                      src={device.avatarUrl}
                      alt={device.childName}
                      className="h-10 w-10 shrink-0 rounded-xl border border-white/75 object-cover shadow-xs"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectDevice(device.id)}
                          className="truncate text-left font-display text-sm font-extrabold text-[#241242] hover:text-[#8c24d0]"
                        >
                          {device.childName}
                        </button>
                        <span
                          className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                            device.online ? 'bg-emerald-500' : 'bg-purple-300'
                          }`}
                        />
                      </div>
                      <div className="font-mono-num truncate text-[11px] text-[#52357d]">
                        {device.id} · {device.groupName}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <span
                      className={`font-mono-num inline-flex items-center gap-1 text-xs font-bold ${
                        device.battery <= 20 ? 'text-rose-600' : 'text-[#3b2069]'
                      }`}
                    >
                      {device.charging ? (
                        <BatteryCharging className="h-3.5 w-3.5 text-emerald-600" />
                      ) : device.battery <= 20 ? (
                        <BatteryLow className="h-3.5 w-3.5 text-rose-600" />
                      ) : null}
                      {device.battery}%
                    </span>
                    <div
                      className={`font-mono-num text-[10px] font-bold ${
                        safetyScore >= 80
                          ? 'text-emerald-600'
                          : safetyScore >= 60
                            ? 'text-amber-600'
                            : 'text-rose-600'
                      }`}
                    >
                      Health {safetyScore}%
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/55 pt-2.5 text-xs text-[#52357d]">
                  <span className="inline-flex items-center gap-1 truncate font-medium">
                    {device.online ? (
                      <Wifi className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <WifiOff className="h-3.5 w-3.5 text-purple-300" />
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

                <div className="mt-3 grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onSendCommand(device.id, device.screenLocked ? 'UNLOCK_DEVICE' : 'LOCK_DEVICE')
                    }
                    className={`inline-flex h-8 items-center justify-center gap-1 rounded-xl text-[11px] font-bold ${
                      device.screenLocked ? 'crystal-btn-rose' : 'crystal-btn-ice'
                    }`}
                  >
                    {device.screenLocked ? (
                      <Unlock className="h-3 w-3" />
                    ) : (
                      <Lock className="h-3 w-3 text-[#8c24d0]" />
                    )}
                    {device.screenLocked ? 'Unlock' : 'Lock'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onSendCommand(device.id, device.alarmRinging ? 'STOP_ALARM' : 'RING_ALARM')
                    }
                    className={`inline-flex h-8 items-center justify-center gap-1 rounded-xl text-[11px] font-bold ${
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
                    className="crystal-btn-primary inline-flex h-8 items-center justify-center gap-1 rounded-xl text-[11px] font-bold"
                  >
                    <MonitorPlay className="h-3 w-3" />
                    Mirror
                  </button>

                  {onDeleteDevice && (
                    <button
                      type="button"
                      onClick={() => {
                        if (confirmDeleteId === device.id) {
                          void onDeleteDevice(device.id);
                          setConfirmDeleteId(null);
                        } else {
                          setConfirmDeleteId(device.id);
                        }
                      }}
                      aria-label={`Delete ${device.childName}`}
                      className={`inline-flex h-8 items-center justify-center gap-1 rounded-xl text-[11px] font-bold ${
                        confirmDeleteId === device.id ? 'crystal-btn-rose' : 'crystal-btn-ice text-rose-600'
                      }`}
                    >
                      <Trash2 className="h-3 w-3" />
                      {confirmDeleteId === device.id ? 'Sure?' : 'Remove'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="crystal-panel overflow-hidden rounded-[26px]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-left text-xs">
              <thead className="border-b border-white/55 bg-white/50 text-[11px] font-bold uppercase tracking-wider text-[#52357d]">
                <tr>
                  <th className="px-4 py-3">Sel</th>
                  <th className="px-4 py-3">Child</th>
                  <th className="px-4 py-3">Health</th>
                  <th className="px-4 py-3">Location</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/50">
                {pagedDevices.map((device) => {
                  const safetyScore = computeSafetyScore(device);
                  return (
                    <tr key={device.id} className="hover:bg-white/45">
                      <td className="px-4 py-2.5">
                        <input
                          type="checkbox"
                          checked={checkedIds.includes(device.id)}
                          onChange={() => toggleCheck(device.id)}
                          className="h-4 w-4 rounded accent-fuchsia-600"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => onSelectDevice(device.id)}
                          className="font-extrabold text-[#241242] hover:text-[#8c24d0]"
                        >
                          {device.childName}
                        </button>
                        <div className="font-mono-num text-[11px] text-[#52357d]">
                          {device.id} · {device.deviceModel}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="font-mono-num font-bold text-emerald-600">
                          {safetyScore}%
                        </span>
                        <span className="font-mono-num text-[#52357d]"> · {device.battery}%</span>
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`font-semibold ${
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
                            className="crystal-btn-ice rounded-lg px-2.5 py-1 text-[11px] font-bold"
                          >
                            {device.screenLocked ? 'Unlock' : 'Lock'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onJumpToMirror(device.id)}
                            className="crystal-btn-primary rounded-lg px-2.5 py-1 text-[11px] font-bold"
                          >
                            Mirror
                          </button>
                          {onDeleteDevice && (
                            <button
                              type="button"
                              onClick={() => {
                                if (confirmDeleteId === device.id) {
                                  void onDeleteDevice(device.id);
                                  setConfirmDeleteId(null);
                                } else {
                                  setConfirmDeleteId(device.id);
                                }
                              }}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                                confirmDeleteId === device.id ? 'crystal-btn-rose' : 'crystal-btn-ice text-rose-600'
                              }`}
                            >
                              {confirmDeleteId === device.id ? 'Confirm' : 'Remove'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="crystal-panel flex items-center justify-between rounded-2xl px-4 py-2.5 text-xs text-[#52357d]">
          <span className="font-mono-num font-medium">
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
            <span className="font-mono-num font-bold text-[#241242]">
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

      {/* Pair Modal */}
      {showPairModal && (
        <div className="crystal-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="crystal-panel max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[28px] p-4 sm:p-6">
            <div className="flex items-center justify-between border-b border-white/55 pb-3">
              <h3 className="font-display text-base font-extrabold text-[#241242]">
                Pair New Child Device
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowPairModal(false);
                  setPairError('');
                  setPairSubmitted(false);
                }}
                aria-label="Close pair child modal"
                className="crystal-btn-ice flex h-8 w-8 items-center justify-center rounded-xl"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePairSubmit} noValidate className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3b2069]">
                  6-Digit OTP or Master Group Code <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={pairCode}
                  onChange={(e) => setPairCode(e.target.value)}
                  className="crystal-input font-mono-num h-10 w-full rounded-xl px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3b2069]">
                  Child Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={pairChildName}
                  onChange={(e) => setPairChildName(e.target.value)}
                  placeholder="e.g. Kabir Malhotra"
                  className="crystal-input h-10 w-full rounded-xl px-3 text-sm"
                />
              </div>

              <InternationalPhoneInput
                id="fleet-pair-phone"
                label="Child Mobile Number"
                countryIso={pairPhoneCountryIso}
                nationalNumber={pairPhoneDigits}
                onCountryChange={setPairPhoneCountryIso}
                onNumberChange={setPairPhoneDigits}
                required
                showValidation={pairSubmitted}
              />

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3b2069]">Phone Model</label>
                <input
                  type="text"
                  value={pairModel}
                  onChange={(e) => setPairModel(e.target.value)}
                  placeholder="e.g. Samsung Galaxy A15"
                  className="crystal-input h-10 w-full rounded-xl px-3 text-xs"
                />
              </div>

              {pairError && (
                <div className="crystal-chip-rose rounded-xl px-3 py-2 text-xs font-semibold">
                  {pairError}
                </div>
              )}

              <button
                type="submit"
                disabled={pairingBusy}
                className="crystal-btn-primary h-10 w-full rounded-xl text-xs font-bold disabled:opacity-60"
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
