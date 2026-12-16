import React, { useMemo, useState } from 'react';
import {
  Ban,
  Database,
  Download,
  MapPin,
  MessageSquareText,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import {
  filterCallLogs,
  filterContacts,
  HIGH_RISK_KEYWORDS,
  validateInternationalPhone,
} from '../shared/safetyRules';
import type { ContactTrustStatus, FleetDevice, NotificationAlert } from '../shared/types';
import { AppBrand3DIcon } from './AppBrand3DIcon';
import { InternationalPhoneInput } from './InternationalPhoneInput';

interface ContactsCallsViewProps {
  devices: FleetDevice[];
  alerts?: NotificationAlert[];
  customKeywords: string[];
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
  onAddCustomKeyword: (keyword: string) => Promise<unknown>;
  onRemoveCustomKeyword: (keyword: string) => Promise<unknown>;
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
  customKeywords,
  selectedDeviceId,
  onSelectDevice,
  onUpdateContactTrust,
  onAddContactRecord,
  onAddCustomKeyword,
  onRemoveCustomKeyword,
  onSyncWhatsAppAudit,
  onDownloadWhatsAppDb,
}) => {
  const [waBusy, setWaBusy] = useState(false);
  const [activeTab, setActiveTab] = useState<'calls' | 'sms' | 'contacts'>('calls');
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
  const [smsFilter, setSmsFilter] = useState<'ALL' | 'FLAGGED' | 'UNSAVED'>('ALL');
  const [newName, setNewName] = useState('');
  const [newPhoneCountryIso, setNewPhoneCountryIso] = useState('IN');
  const [newPhoneDigits, setNewPhoneDigits] = useState('');
  const [newStatus, setNewStatus] = useState<ContactTrustStatus>('watch');
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [contactFormError, setContactFormError] = useState('');
  const [keywordInput, setKeywordInput] = useState('');

  const filteredContacts = useMemo(
    () => (device ? filterContacts(device.contacts, { query, filter: contactFilter }) : []),
    [device, query, contactFilter]
  );

  const filteredCalls = useMemo(
    () => (device ? filterCallLogs(device.callLogs, { query, direction: callDirection }) : []),
    [device, query, callDirection]
  );

  const filteredSms = useMemo(() => {
    if (!device) return [];
    const list = device.smsLogs || [];
    const q = query.trim().toLowerCase();
    return list.filter((sms) => {
      if (smsFilter === 'FLAGGED' && !sms.flagged) return false;
      if (smsFilter === 'UNSAVED' && !sms.isUnsaved) return false;
      if (
        q &&
        !sms.sender.toLowerCase().includes(q) &&
        !sms.phone.toLowerCase().includes(q) &&
        !sms.body.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [device, query, smsFilter]);

  if (!device) return null;

  const savedCount = device.contacts.filter((c) => c.savedOnDevice !== false).length;
  const smsLogs = device.smsLogs || [];
  const flaggedSmsCount = smsLogs.filter((s) => s.flagged).length;
  const blockedCount = device.contacts.filter((c) => c.trustStatus === 'blocked').length;

  const waLogs = alerts.filter(
    (a) =>
      a.deviceId === device.id &&
      (a.appName.toLowerCase().includes('whatsapp') ||
        a.appName.toLowerCase().includes('telegram') ||
        a.appName.toLowerCase().includes('snapchat'))
  );

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactSubmitted(true);
    setContactFormError('');

    const cleanName = newName.trim();
    if (cleanName.length < 2) {
      setContactFormError('Please enter a contact name (at least 2 characters).');
      return;
    }

    const phoneCheck = validateInternationalPhone(newPhoneDigits, newPhoneCountryIso);
    if (!phoneCheck.valid) {
      setContactFormError(phoneCheck.error || 'Please enter a valid mobile number.');
      return;
    }

    try {
      await onAddContactRecord(device.id, {
        name: cleanName,
        phone: phoneCheck.formatted,
        trustStatus: newStatus,
        category: newStatus === 'blocked' ? 'Blocked' : 'Family',
        savedOnDevice: true,
      });
      setNewName('');
      setNewPhoneDigits('');
      setContactSubmitted(false);
    } catch (err) {
      setContactFormError(err instanceof Error ? err.message : 'Unable to save contact rule');
    }
  };

  const handleAddKeyword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (keywordInput.trim().length < 2) return;
    await onAddCustomKeyword(keywordInput.trim());
    setKeywordInput('');
  };

  const handleExportCsv = () => {
    const rows = [
      ['Type', 'Name', 'Phone', 'Status/Direction', 'DurationOrFlag', 'LocationOrText', 'Time'],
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
      ...smsLogs.map((s) => [
        'SMS Log',
        s.sender,
        s.phone,
        s.direction,
        s.flagged ? 'FLAGGED' : 'CLEAN',
        s.body,
        new Date(s.timestamp).toISOString(),
      ]),
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${device.id}-calls-sms-contacts.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* AirDroid Sapphire Header Banner */}
      <section className="crystal-hero rounded-[28px] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-extrabold text-white sm:text-lg">
              Calls, KidSafe SMS Logs &amp; WhatsApp Audit
            </h2>
            <p className="mt-0.5 text-xs text-fuchsia-100">
              Monitor incoming/outgoing calls &amp; SMS, block unknown callers, export SQLite .db &amp; CSV audit archive
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <select
              aria-label="Select child device for contacts audit"
              value={device.id}
              onChange={(e) => onSelectDevice(e.target.value)}
              className="crystal-btn-hero-glass h-9 w-full min-w-0 max-w-full rounded-xl pl-3 pr-8 text-xs font-bold sm:w-auto"
            >
              {devices.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.childName} ({d.id})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleExportCsv}
              className="crystal-btn-hero-white inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* 4 Frosted Glass Metric Tiles */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/25 bg-white/15 p-3 backdrop-blur-md">
            <div className="text-[11px] font-semibold text-fuchsia-100">Call Logs</div>
            <div className="font-mono-num mt-1 text-xl font-extrabold text-white">
              {device.callLogs.length}
            </div>
          </div>
          <div className="rounded-2xl border border-white/25 bg-white/15 p-3 backdrop-blur-md">
            <div className="text-[11px] font-semibold text-fuchsia-100">KidSafe SMS</div>
            <div className="font-mono-num mt-1 text-xl font-extrabold text-white">
              {smsLogs.length}
              {flaggedSmsCount > 0 && (
                <span className="ml-1.5 text-[11px] font-bold text-amber-200">
                  ({flaggedSmsCount} risk)
                </span>
              )}
            </div>
          </div>
          <div className="rounded-2xl border border-white/25 bg-white/15 p-3 backdrop-blur-md">
            <div className="text-[11px] font-semibold text-fuchsia-100">Saved Numbers</div>
            <div className="font-mono-num mt-1 text-xl font-extrabold text-white">{savedCount}</div>
          </div>
          <div className="rounded-2xl border border-white/25 bg-white/15 p-3 backdrop-blur-md">
            <div className="text-[11px] font-semibold text-fuchsia-100">Blocked</div>
            <div className="font-mono-num mt-1 text-xl font-extrabold text-white">
              {blockedCount}
            </div>
          </div>
        </div>
      </section>

      {/* Primary Segmented Switcher: Calls | SMS Logs (KidSafe) | Contacts */}
      <section className="crystal-panel rounded-[26px] p-4 sm:p-5">
        <div className="crystal-track grid grid-cols-3 gap-1 rounded-2xl p-1">
          <button
            type="button"
            onClick={() => setActiveTab('calls')}
            className={`inline-flex min-h-[42px] min-w-0 items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-bold transition sm:gap-1.5 sm:px-2 sm:text-xs ${
              activeTab === 'calls' ? 'crystal-btn-primary' : 'text-[#52357d] hover:text-[#241242]'
            }`}
          >
            <PhoneCall className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Calls ({device.callLogs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sms')}
            className={`inline-flex min-h-[42px] min-w-0 items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-bold transition sm:gap-1.5 sm:px-2 sm:text-xs ${
              activeTab === 'sms' ? 'crystal-btn-primary' : 'text-[#52357d] hover:text-[#241242]'
            }`}
          >
            <MessageSquareText className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">SMS ({smsLogs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('contacts')}
            className={`inline-flex min-h-[42px] min-w-0 items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-bold transition sm:gap-1.5 sm:px-2 sm:text-xs ${
              activeTab === 'contacts'
                ? 'crystal-btn-primary'
                : 'text-[#52357d] hover:text-[#241242]'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Contacts ({device.contacts.length})</span>
          </button>
        </div>

        {/* Search Input */}
        <div className="relative mt-3.5">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8c24d0]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, phone number, SMS text, or call location..."
            className="crystal-input h-10 w-full rounded-2xl pl-10 pr-3 text-xs"
          />
        </div>

        {/* TAB 1: CALL LOGS */}
        {activeTab === 'calls' && (
          <div className="mt-3.5">
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'OUTGOING', 'INCOMING', 'MISSED', 'UNSAVED'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setCallDirection(dir)}
                  className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition whitespace-nowrap ${
                    callDirection === dir ? 'crystal-btn-primary' : 'crystal-btn-ice'
                  }`}
                >
                  {dir === 'ALL'
                    ? 'All Calls'
                    : dir === 'UNSAVED'
                      ? 'Unsaved'
                      : dir.charAt(0) + dir.slice(1).toLowerCase()}
                </button>
              ))}
            </div>

            <div className="mt-3 max-h-[480px] space-y-2.5 overflow-y-auto pr-1">
              {filteredCalls.map((call) => {
                const alreadyBlocked = device.contacts.some(
                  (c) => c.phone === call.phone && c.trustStatus === 'blocked'
                );
                return (
                  <div
                    key={call.id}
                    className={`rounded-2xl p-3.5 ${
                      call.isUnsaved ? 'crystal-chip-amber' : 'crystal-tile'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        {call.direction === 'INCOMING' ? (
                          <PhoneIncoming className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : call.direction === 'OUTGOING' ? (
                          <PhoneOutgoing className="h-4 w-4 shrink-0 text-[#8c24d0]" />
                        ) : (
                          <PhoneMissed className="h-4 w-4 shrink-0 text-rose-600" />
                        )}
                        <span className="truncate text-xs font-extrabold text-[#241242]">
                          {call.displayName}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase ${
                            call.direction === 'MISSED'
                              ? 'text-rose-600'
                              : call.direction === 'INCOMING'
                                ? 'text-emerald-600'
                                : 'text-[#8c24d0]'
                          }`}
                        >
                          {call.direction}
                        </span>
                        {call.isUnsaved && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700">
                            <ShieldAlert className="h-3 w-3" />
                            Unsaved
                          </span>
                        )}
                      </div>
                      <span className="font-mono-num shrink-0 text-[11px] font-bold text-[#3b2069]">
                        {call.durationSec > 0
                          ? `${Math.floor(call.durationSec / 60)}m ${call.durationSec % 60}s`
                          : 'Missed'}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#52357d]">
                      <span className="font-mono-num font-semibold text-[#3b2069]">{call.phone}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#8c24d0]">
                        <MapPin className="h-3 w-3 text-emerald-600" />
                        {call.locationLabel || device.locationLabel}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#52357d]">
                      <span className="font-mono-num">
                        {call.towerOrWifi || '5G · GNSS'} ·{' '}
                        {new Date(call.timestamp).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {call.isUnsaved && (
                        <button
                          type="button"
                          disabled={alreadyBlocked}
                          onClick={() =>
                            onAddContactRecord(device.id, {
                              name: call.displayName || 'Blocked Caller',
                              phone: call.phone,
                              trustStatus: 'blocked',
                              category: 'Blocked',
                              savedOnDevice: false,
                              riskNote: 'Blocked directly from Call History audit',
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[10px] font-bold whitespace-nowrap ${
                            alreadyBlocked ? 'text-rose-600 opacity-70' : 'crystal-btn-rose'
                          }`}
                        >
                          <Ban className="h-3 w-3" />
                          {alreadyBlocked ? 'Blocked' : 'Block Caller'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: KIDSAFE SMS LOGS */}
        {activeTab === 'sms' && (
          <div className="mt-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', 'FLAGGED', 'UNSAVED'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setSmsFilter(f)}
                    className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition whitespace-nowrap ${
                      smsFilter === f ? 'crystal-btn-primary' : 'crystal-btn-ice'
                    }`}
                  >
                    {f === 'ALL' ? 'All SMS' : f === 'FLAGGED' ? 'Flagged Risk' : 'Unsaved Sender'}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-bold text-[#8c24d0]">
                SMS Log Archive (Native Android APK Sync)
              </span>
            </div>

            <div className="mt-3 max-h-[480px] space-y-2.5 overflow-y-auto pr-1">
              {filteredSms.length === 0 ? (
                <div className="crystal-tile rounded-2xl p-5 text-center text-xs text-[#52357d]">
                  No SMS logs synced yet. Web browsers cannot read device SMS inboxes automatically — real SMS/Call/WhatsApp log sync requires the native Android Child APK permissions.
                </div>
              ) : (
                filteredSms.map((sms) => {
                  const alreadyBlocked = device.contacts.some(
                    (c) => c.phone === sms.phone && c.trustStatus === 'blocked'
                  );
                  return (
                    <div
                      key={sms.id}
                      className={`rounded-2xl p-3.5 ${
                        sms.flagged ? 'crystal-chip-rose' : 'crystal-tile'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-xs font-extrabold text-[#241242]">
                            {sms.sender}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase ${
                              sms.direction === 'INCOMING' ? 'text-[#8c24d0]' : 'text-emerald-600'
                            }`}
                          >
                            {sms.direction}
                          </span>
                          {sms.flagged && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700">
                              <ShieldAlert className="h-3 w-3" />
                              Risk Detected
                            </span>
                          )}
                        </div>
                        <span className="font-mono-num shrink-0 text-[10px] text-[#52357d]">
                          {new Date(sms.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <p className="mt-1.5 text-xs leading-relaxed text-[#3b2069]">{sms.body}</p>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-num text-[11px] text-[#52357d]">{sms.phone}</span>
                        {sms.isUnsaved && (
                          <button
                            type="button"
                            disabled={alreadyBlocked}
                            onClick={() =>
                              onAddContactRecord(device.id, {
                                name: sms.sender,
                                phone: sms.phone,
                                trustStatus: 'blocked',
                                category: 'Blocked',
                                savedOnDevice: false,
                                riskNote: 'Blocked from KidSafe SMS Monitor',
                              })
                            }
                            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[10px] font-bold ${
                              alreadyBlocked ? 'text-rose-600 opacity-70' : 'crystal-btn-rose'
                            }`}
                          >
                            <Ban className="h-3 w-3" />
                            {alreadyBlocked ? 'Sender Blocked' : 'Block Sender'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TAB 3: CONTACTS */}
        {activeTab === 'contacts' && (
          <div className="mt-3.5">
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
                  className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition whitespace-nowrap ${
                    contactFilter === tab.id ? 'crystal-btn-primary' : 'crystal-btn-ice'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="mt-3 max-h-[480px] space-y-2.5 overflow-y-auto pr-1">
              {filteredContacts.map((contact) => (
                <div
                  key={contact.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5 ${
                    contact.trustStatus === 'blocked'
                      ? 'crystal-chip-rose'
                      : contact.trustStatus === 'watch'
                        ? 'crystal-chip-amber'
                        : 'crystal-tile'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-extrabold text-[#241242]">{contact.name}</span>
                      <span
                        className={`text-[10px] font-bold uppercase ${
                          contact.trustStatus === 'blocked'
                            ? 'text-rose-600'
                            : contact.trustStatus === 'watch'
                              ? 'text-amber-700'
                              : 'text-emerald-600'
                        }`}
                      >
                        {contact.trustStatus}
                      </span>
                      <span className="text-[11px] text-[#52357d]">
                        · {contact.savedOnDevice === false ? 'Unsaved' : contact.category || 'Saved'}
                      </span>
                    </div>
                    <div className="font-mono-num mt-0.5 text-xs font-semibold text-[#52357d]">
                      {contact.phone} · {contact.callCount || 1} calls
                    </div>
                    {contact.riskNote && (
                      <div className="mt-1 text-[11px] font-semibold text-amber-700">
                        {contact.riskNote}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUpdateContactTrust(device.id, contact.id, 'trusted')}
                      aria-label={`Trust contact ${contact.name}`}
                      className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold ${
                        contact.trustStatus === 'trusted' ? 'crystal-btn-emerald' : 'crystal-btn-ice'
                      }`}
                    >
                      Trust
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateContactTrust(device.id, contact.id, 'watch')}
                      aria-label={`Put ${contact.name} under watch`}
                      className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold ${
                        contact.trustStatus === 'watch' ? 'crystal-btn-amber' : 'crystal-btn-ice'
                      }`}
                    >
                      Watch
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateContactTrust(device.id, contact.id, 'blocked')}
                      aria-label={`Block contact ${contact.name}`}
                      className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold ${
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
        )}
      </section>

      {/* Add / Block Number Rule */}
      <section className="crystal-panel rounded-[26px] p-4 sm:p-5">
        <h3 className="font-display text-sm font-extrabold text-[#241242]">
          Add or Block a Phone Number
        </h3>
        <form onSubmit={handleAddContact} noValidate className="mt-3 space-y-3">
          <InternationalPhoneInput
            id="contact-rule-phone"
            label="Mobile Number"
            countryIso={newPhoneCountryIso}
            nationalNumber={newPhoneDigits}
            onCountryChange={setNewPhoneCountryIso}
            onNumberChange={setNewPhoneDigits}
            required
            showValidation={contactSubmitted}
            compact
          />

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Contact name (min 2 chars)..."
              className="crystal-input h-10 min-w-0 rounded-xl px-3 text-xs sm:col-span-1"
            />
            <select
              aria-label="Contact trust status"
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as ContactTrustStatus)}
              className="crystal-btn-ice h-10 min-w-0 rounded-xl px-3 text-xs font-bold"
            >
              <option value="watch">Watch</option>
              <option value="blocked">Block</option>
              <option value="trusted">Trust</option>
            </select>
            <button
              type="submit"
              className="crystal-btn-emerald inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Save Rule
            </button>
          </div>

          {contactFormError && (
            <div className="crystal-chip-rose rounded-xl px-3 py-2 text-xs font-semibold">
              {contactFormError}
            </div>
          )}
        </form>
      </section>

      {/* WhatsApp & Safety Audit Archive */}
      <section className="crystal-panel rounded-[26px] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <AppBrand3DIcon appName="WhatsApp" size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-sm font-extrabold text-[#241242]">
                  WhatsApp Safety Audit Archive
                </h3>
                <span className="font-mono-num text-[11px] font-bold text-emerald-600">
                  {waLogs.length} monitored logs
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#52357d]">
                Exports contacts, call/SMS history &amp; WhatsApp audit alerts as a verifiable{' '}
                <code className="font-mono-num font-bold text-[#241242]">.db / .json</code> archive.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:flex sm:shrink-0 sm:gap-2">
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
              className="crystal-btn-ice inline-flex min-h-[40px] min-w-0 items-center justify-center gap-1 rounded-xl px-2 text-[11px] font-bold sm:px-3 sm:text-xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 text-[#8c24d0] ${waBusy ? 'animate-spin' : ''}`}
              />
              <span className="truncate">Sync</span>
            </button>
            <button
              type="button"
              onClick={() => onDownloadWhatsAppDb(device.id, device.childName, 'download')}
              className="crystal-btn-emerald inline-flex min-h-[40px] min-w-0 items-center justify-center gap-1 rounded-xl px-2 text-[11px] font-bold sm:px-3 sm:text-xs"
            >
              <Database className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Export Audit</span>
            </button>
            <button
              type="button"
              onClick={() => onDownloadWhatsAppDb(device.id, device.childName, 'share')}
              className="crystal-btn-primary inline-flex min-h-[40px] min-w-0 items-center justify-center gap-1 rounded-xl px-2 text-[11px] font-bold sm:px-3 sm:text-xs"
            >
              <Send className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Share</span>
            </button>
          </div>
        </div>

        {waLogs.length > 0 && (
          <div className="mt-3.5 space-y-2 border-t border-white/55 pt-3">
            {waLogs.slice(0, 3).map((log) => (
              <div
                key={log.id}
                className="crystal-tile flex flex-col gap-1 rounded-2xl px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <span className="font-bold text-[#241242]">
                    {log.appName} · {log.sender}
                  </span>
                  <span className="mx-1.5 text-[#6c4b9e]">·</span>
                  <span className="text-[#52357d]">{log.snippet}</span>
                </div>
                <span className="font-mono-num shrink-0 text-[10px] font-bold text-rose-600">
                  {log.severity}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Social & SMS Risk Keyword Watchlist */}
      <section className="crystal-panel rounded-[26px] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-white/55 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-500" />
            <h3 className="font-display text-sm font-extrabold text-[#241242]">
              Social &amp; SMS Keyword Watchlist
            </h3>
          </div>
          <span className="font-mono-num text-[11px] font-bold text-[#8c24d0]">
            {customKeywords.length} custom · {HIGH_RISK_KEYWORDS.length} built-in
          </span>
        </div>

        <form onSubmit={handleAddKeyword} className="mt-3 flex gap-2">
          <input
            type="text"
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
            placeholder="Add alert keyword or phrase (e.g. secret otp)..."
            className="crystal-input h-10 min-w-0 flex-1 rounded-xl px-3 text-xs"
          />
          <button
            type="submit"
            className="crystal-btn-amber inline-flex h-10 shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-bold whitespace-nowrap sm:px-3.5"
          >
            <Plus className="h-3.5 w-3.5" />
            Watch
          </button>
        </form>

        {customKeywords.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {customKeywords.map((kw) => (
              <button
                key={kw}
                type="button"
                onClick={() => onRemoveCustomKeyword(kw)}
                aria-label={`Remove watched keyword ${kw}`}
                className="crystal-chip-amber inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[11px] font-bold"
              >
                <span>{kw}</span>
                <X className="h-3 w-3 text-amber-700" />
              </button>
            ))}
          </div>
        )}
        <div className="mt-2.5 text-[11px] text-[#52357d]">
          Built-in scan active:{' '}
          <span className="font-mono-num text-[#3b2069]">
            {HIGH_RISK_KEYWORDS.slice(0, 6).join(' · ')}
          </span>
        </div>
      </section>
    </div>
  );
};
