import React, { useMemo, useState } from 'react';
import {
  Database,
  Download,
  MapPin,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { filterCallLogs, filterContacts } from '../shared/safetyRules';
import type { ContactTrustStatus, FleetDevice, NotificationAlert } from '../shared/types';
import { AppBrand3DIcon } from './AppBrand3DIcon';

interface ContactsCallsViewProps {
  devices: FleetDevice[];
  alerts?: NotificationAlert[];
  selectedDeviceId: string;
  onSelectDevice: (deviceId: string) => void;
  onUpdateContactTrust: (
    deviceId: string,
    contactId: string,
    trustStatus: ContactTrustStatus
  ) => Promise<unknown>;
  onAddContactRecord: (
    deviceId: string,
    payload: {
      name: string;
      phone: string;
      trustStatus?: ContactTrustStatus;
      category?: string;
      savedOnDevice?: boolean;
      riskNote?: string;
    }
  ) => Promise<unknown>;
  onSyncWhatsAppAudit: (deviceId: string) => Promise<unknown>;
  onDownloadWhatsAppDb: (
    deviceId: string,
    childName: string,
    mode: 'download' | 'share'
  ) => Promise<unknown>;
}

export const ContactsCallsView: React.FC<ContactsCallsViewProps> = ({
  devices,
  alerts = [],
  selectedDeviceId,
  onSelectDevice,
  onUpdateContactTrust,
  onAddContactRecord,
  onSyncWhatsAppAudit,
  onDownloadWhatsAppDb,
}) => {
  const [waBusy, setWaBusy] = useState(false);
  const device = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) || devices[0],
    [devices, selectedDeviceId]
  );

  const [query, setQuery] = useState('');
  const [contactFilter, setContactFilter] = useState<
    'all' | 'saved' | 'unsaved' | 'watch' | 'blocked'
  >('all');
  const [callDirection, setCallDirection] = useState<
    'ALL' | 'INCOMING' | 'OUTGOING' | 'MISSED' | 'UNSAVED'
  >('ALL');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newStatus, setNewStatus] = useState<ContactTrustStatus>('watch');

  const filteredContacts = useMemo(
    () => (device ? filterContacts(device.contacts, { query, filter: contactFilter }) : []),
    [device, query, contactFilter]
  );

  const filteredCalls = useMemo(
    () => (device ? filterCallLogs(device.callLogs, { query, direction: callDirection }) : []),
    [device, query, callDirection]
  );

  if (!device) return null;

  const savedCount = device.contacts.filter((c) => c.savedOnDevice !== false).length;
  const unsavedCallCount = device.callLogs.filter((c) => c.isUnsaved).length;
  const blockedCount = device.contacts.filter((c) => c.trustStatus === 'blocked').length;

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPhone.trim()) return;
    await onAddContactRecord(device.id, {
      name: newName.trim() || 'Flagged Number',
      phone: newPhone.trim(),
      trustStatus: newStatus,
      category: newStatus === 'blocked' ? 'Blocked' : 'Unknown',
      savedOnDevice: true,
    });
    setNewName('');
    setNewPhone('');
  };

  const handleExportCsv = () => {
    const rows = [
      ['Type', 'Name', 'Phone', 'Status/Direction', 'DurationSec', 'Location', 'Time'],
      ...device.contacts.map((c) => [
        c.savedOnDevice === false ? 'Unsaved Contact' : 'Saved Contact',
        c.name,
        c.phone,
        c.trustStatus,
        String(c.callCount || 0),
        c.category || 'General',
        new Date(c.lastContactedAt).toISOString(),
      ]),
      ...device.callLogs.map((l) => [
        'Call History',
        l.displayName,
        l.phone,
        l.direction,
        String(l.durationSec),
        l.locationLabel || device.locationLabel,
        new Date(l.timestamp).toISOString(),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${device.id}-contacts-calls.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header + Device Switcher + CSV Export */}
      <div className="crystal-panel flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4">
        <div>
          <h2 className="font-display text-base font-extrabold text-slate-900">
            Full Contacts Address Book &amp; Call History Audit
          </h2>
          <p className="text-xs text-slate-600">
            Inspect every saved contact number, outgoing/incoming/missed calls, call location, and block suspicious callers
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select child device for contacts audit"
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

          <button
            type="button"
            onClick={handleExportCsv}
            className="crystal-btn-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* 4 Summary Metrics Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="crystal-tile rounded-2xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">Saved Numbers</div>
          <div className="font-mono-num mt-1 text-xl font-extrabold text-sky-700">{savedCount}</div>
        </div>
        <div className="crystal-tile rounded-2xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">Call Logs Tracked</div>
          <div className="font-mono-num mt-1 text-xl font-extrabold text-emerald-700">
            {device.callLogs.length}
          </div>
        </div>
        <div className="crystal-tile rounded-2xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">Unsaved Callers</div>
          <div className="font-mono-num mt-1 text-xl font-extrabold text-amber-700">
            {unsavedCallCount}
          </div>
        </div>
        <div className="crystal-tile rounded-2xl p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">Blocked Contacts</div>
          <div className="font-mono-num mt-1 text-xl font-extrabold text-rose-600">
            {blockedCount}
          </div>
        </div>
      </div>

      {/* WhatsApp Notification Audit Log & SQLite .db Export Card */}
      {(() => {
        const waLogs = alerts.filter(
          (a) =>
            a.deviceId === device.id &&
            (a.appName.toLowerCase().includes('whatsapp') ||
              a.appName.toLowerCase().includes('telegram') ||
              a.appName.toLowerCase().includes('snapchat'))
        );
        return (
          <div className="crystal-panel rounded-3xl p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AppBrand3DIcon appName="WhatsApp" size="md" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-sm font-extrabold text-slate-900">
                      WhatsApp Safety Audit Database (.db)
                    </h3>
                    <span className="font-mono-num text-[11px] font-bold text-emerald-700">
                      {waLogs.length} monitored logs
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Exports GuardianShield NotificationListener audit logs, monitored contacts &amp; call records as a real SQLite3 <code className="font-mono-num font-bold">.db</code> file (sandbox-safe).
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:flex sm:shrink-0">
                <button
                  type="button"
                  disabled={waBusy}
                  onClick={async () => {
                    setWaBusy(true);
                    try {
                      await onSyncWhatsAppAudit(device.id);
                    } finally {
                      setWaBusy(false);
                    }
                  }}
                  className="crystal-btn-ice inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                >
                  <RefreshCw className={`h-3.5 w-3.5 text-sky-700 ${waBusy ? 'animate-spin' : ''}`} />
                  Sync
                </button>
                <button
                  type="button"
                  onClick={() => onDownloadWhatsAppDb(device.id, device.childName, 'download')}
                  className="crystal-btn-emerald inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap"
                >
                  <Database className="h-3.5 w-3.5 shrink-0" />
                  Download .db
                </button>
                <button
                  type="button"
                  onClick={() => onDownloadWhatsAppDb(device.id, device.childName, 'share')}
                  className="crystal-btn-primary inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap"
                >
                  <Send className="h-3.5 w-3.5 shrink-0" />
                  Send .db
                </button>
              </div>
            </div>

            {waLogs.length > 0 && (
              <div className="mt-3 space-y-2 border-t border-sky-200/70 pt-3">
                {waLogs.slice(0, 3).map((log) => (
                  <div
                    key={log.id}
                    className="crystal-tile flex flex-col gap-1 rounded-2xl px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900">
                        {log.appName} · {log.sender}
                      </span>
                      <span className="mx-1.5 text-slate-400">·</span>
                      <span className="text-slate-700">{log.snippet}</span>
                    </div>
                    <span className="font-mono-num shrink-0 text-[10px] font-bold text-rose-600">
                      {log.severity}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* Search & Add Flagged Number Bar */}
      <div className="crystal-panel grid gap-3 rounded-3xl p-4 lg:grid-cols-12">
        <div className="relative lg:col-span-5">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-sky-600" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved name, phone number, or call location..."
            className="h-10 w-full rounded-xl border border-sky-200 bg-white/95 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <form onSubmit={handleAddContact} className="flex flex-wrap items-center gap-2 lg:col-span-7">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Contact name..."
            className="h-10 min-w-[130px] flex-1 rounded-xl border border-sky-200 bg-white/95 px-3 text-xs text-slate-900"
          />
          <input
            type="text"
            required
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            placeholder="+91 98..."
            className="font-mono-num h-10 min-w-[130px] flex-1 rounded-xl border border-sky-200 bg-white/95 px-3 text-xs text-slate-900"
          />
          <select
            value={newStatus}
            onChange={(e) => setNewStatus(e.target.value as ContactTrustStatus)}
            className="crystal-btn-ice h-10 rounded-xl px-2.5 text-xs font-semibold"
          >
            <option value="watch">Watch</option>
            <option value="blocked">Block</option>
            <option value="trusted">Trust</option>
          </select>
          <button
            type="submit"
            className="crystal-btn-emerald inline-flex h-10 items-center gap-1 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Add / Rule
          </button>
        </form>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* LEFT: Full Synced Address Book */}
        <div className="crystal-panel rounded-3xl p-4 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200/70 pb-3">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
              <UserCheck className="h-4 w-4 text-sky-600" />
              Saved &amp; Unsaved Contacts ({filteredContacts.length})
            </h3>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'saved', label: 'Saved' },
                  { id: 'unsaved', label: 'Unsaved' },
                  { id: 'watch', label: 'Watch' },
                  { id: 'blocked', label: 'Blocked' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setContactFilter(tab.id)}
                  className={`rounded-xl px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap shrink-0 ${
                    contactFilter === tab.id ? 'crystal-btn-primary' : 'crystal-btn-ice'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 max-h-[560px] space-y-2.5 overflow-y-auto pr-1">
            {filteredContacts.map((contact) => (
              <div
                key={contact.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                  contact.trustStatus === 'blocked'
                    ? 'crystal-chip-rose'
                    : contact.trustStatus === 'watch'
                      ? 'crystal-chip-amber'
                      : 'crystal-tile'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{contact.name}</span>
                    <span
                      className={`rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase ${
                        contact.trustStatus === 'blocked'
                          ? 'crystal-chip-rose'
                          : contact.trustStatus === 'watch'
                            ? 'crystal-chip-amber'
                            : 'crystal-chip-emerald'
                      }`}
                    >
                      {contact.trustStatus}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {contact.savedOnDevice === false ? 'Unsaved' : contact.category || 'Saved'}
                    </span>
                  </div>
                  <div className="font-mono-num mt-0.5 text-xs font-semibold text-slate-700">
                    {contact.phone} · {contact.callCount || 1} calls
                  </div>
                  {contact.riskNote && (
                    <div className="mt-1 text-[11px] font-semibold text-amber-900">
                      {contact.riskNote}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateContactTrust(device.id, contact.id, 'trusted')}
                    aria-label={`Trust contact ${contact.name}`}
                    className={`rounded-xl px-2.5 py-1.5 text-[11px] font-semibold ${
                      contact.trustStatus === 'trusted' ? 'crystal-btn-emerald' : 'crystal-btn-ice'
                    }`}
                  >
                    Trust
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateContactTrust(device.id, contact.id, 'watch')}
                    aria-label={`Put ${contact.name} under watch`}
                    className={`rounded-xl px-2.5 py-1.5 text-[11px] font-semibold ${
                      contact.trustStatus === 'watch' ? 'crystal-btn-amber' : 'crystal-btn-ice'
                    }`}
                  >
                    Watch
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateContactTrust(device.id, contact.id, 'blocked')}
                    aria-label={`Block contact ${contact.name}`}
                    className={`rounded-xl px-2.5 py-1.5 text-[11px] font-semibold ${
                      contact.trustStatus === 'blocked' ? 'crystal-btn-rose' : 'crystal-btn-ice'
                    }`}
                  >
                    Block
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT: Complete Call History with Locations */}
        <div className="crystal-panel rounded-3xl p-4 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200/70 pb-3">
            <div className="flex items-center gap-2">
              <PhoneCall className="h-4 w-4 text-sky-600" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Complete Call History ({filteredCalls.length})
              </h3>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'OUTGOING', 'INCOMING', 'MISSED', 'UNSAVED'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setCallDirection(dir)}
                  className={`rounded-xl px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap shrink-0 ${
                    callDirection === dir ? 'crystal-btn-primary' : 'crystal-btn-ice'
                  }`}
                >
                  {dir === 'ALL'
                    ? 'All'
                    : dir === 'UNSAVED'
                      ? 'Unsaved'
                      : dir.charAt(0) + dir.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 max-h-[560px] space-y-2.5 overflow-y-auto pr-1">
            {filteredCalls.map((call) => (
              <div
                key={call.id}
                className={`rounded-2xl border p-3.5 ${
                  call.isUnsaved ? 'crystal-chip-amber' : 'crystal-tile'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {call.direction === 'INCOMING' ? (
                      <PhoneIncoming className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : call.direction === 'OUTGOING' ? (
                      <PhoneOutgoing className="h-4 w-4 shrink-0 text-sky-600" />
                    ) : (
                      <PhoneMissed className="h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <span className="truncate text-xs font-bold text-slate-900">
                      {call.displayName}
                    </span>
                    <span
                      className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                        call.direction === 'MISSED'
                          ? 'crystal-chip-rose'
                          : call.direction === 'INCOMING'
                            ? 'crystal-chip-emerald'
                            : 'crystal-chip-sky'
                      }`}
                    >
                      {call.direction}
                    </span>
                    {call.isUnsaved && (
                      <span className="crystal-chip-amber inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[10px] font-bold">
                        <ShieldAlert className="h-3 w-3" />
                        Unsaved
                      </span>
                    )}
                  </div>
                  <span className="font-mono-num shrink-0 text-[11px] font-bold text-slate-700">
                    {call.durationSec > 0 ? `${Math.floor(call.durationSec / 60)}m ${call.durationSec % 60}s` : 'Missed'}
                  </span>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                  <span className="font-mono-num font-semibold">{call.phone}</span>
                  <span className="inline-flex items-center gap-1 font-medium text-sky-800">
                    <MapPin className="h-3 w-3 text-emerald-600" />
                    {call.locationLabel || device.locationLabel}
                  </span>
                </div>

                <div className="font-mono-num mt-1 flex items-center justify-between text-[10px] text-slate-500">
                  <span>{call.towerOrWifi || '5G · GNSS'}</span>
                  <span>
                    {new Date(call.timestamp).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
