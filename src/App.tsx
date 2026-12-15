import React, { useMemo, useState } from 'react';
import {
  Bell,
  ChevronDown,
  Clock,
  Code2,
  Home,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  MonitorPlay,
  PanelLeftClose,
  PanelLeftOpen,
  PhoneCall,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import { AddChildWizardModal } from './components/AddChildWizardModal';
import { AlertFeedSidebar } from './components/AlertFeedSidebar';
import { AppScreenTimeView } from './components/AppScreenTimeView';
import { AuthGate } from './components/AuthGate';
import { ChildClientSimulator } from './components/ChildClientSimulator';
import { ContactsCallsView } from './components/ContactsCallsView';
import { DualAirDroidHub } from './components/DualAirDroidHub';
import { FleetCommandView } from './components/FleetCommandView';
import { FleetMapView } from './components/FleetMapView';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import { QuadScreenCastView } from './components/QuadScreenCastView';
import { StandaloneChildApp } from './components/StandaloneChildApp';
import { useGuardianSocket } from './hooks/useGuardianSocket';

type NavSection = 'dual' | 'fleet' | 'map' | 'mirror' | 'apps' | 'contacts' | 'kotlin';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dual', label: 'Dual AirDroid', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'fleet', label: 'Fleet (120+)', shortLabel: 'Fleet', icon: Users },
  { id: 'map', label: 'Exact GPS Map', shortLabel: 'GPS', icon: MapIcon },
  { id: 'mirror', label: 'Quad Mirror', shortLabel: 'Mirror', icon: MonitorPlay },
  { id: 'apps', label: 'Apps & Web', shortLabel: 'Apps', icon: Clock },
  { id: 'contacts', label: 'Contacts & Calls', shortLabel: 'Calls', icon: PhoneCall },
  { id: 'kotlin', label: 'Android Source', shortLabel: 'Android', icon: Smartphone },
];

const MOBILE_BOTTOM_TABS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dual', label: 'Home', icon: Home },
  { id: 'map', label: 'GPS', icon: MapIcon },
  { id: 'mirror', label: 'Mirror', icon: MonitorPlay },
  { id: 'apps', label: 'Apps', icon: Clock },
  { id: 'contacts', label: 'Calls', icon: PhoneCall },
];

export default function App() {
  const initialMode =
    new URLSearchParams(window.location.search).get('mode') === 'child' ? 'child' : 'parent';

  const [roleMode, setRoleMode] = useState<'parent' | 'child'>(initialMode);
  const [activeNav, setActiveNav] = useState<NavSection>('dual');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [selectedDeviceId, setSelectedDeviceId] = useState('DEV-001');
  const [activeChildId, setActiveChildId] = useState(() => {
    return localStorage.getItem('guardianshield_child_device_id') || 'DEV-001';
  });
  const [showAddChildModal, setShowAddChildModal] = useState(false);
  const [mobileSheet, setMobileSheet] = useState<'none' | 'alerts' | 'children' | 'menu'>('none');
  const [mobileChildSearch, setMobileChildSearch] = useState('');

  const {
    user,
    fleet,
    loading,
    socketConnected,
    mirrorFrames,
    toasts,
    dismissToast,
    loginWithEmail,
    registerWithEmail,
    loginWithGoogleOrDemo,
    logout,
    sendCommandWithAck,
    emitTelemetry,
    emitMirrorFrame,
    pairDevice,
    bulkAction,
    toggleAppRule,
    updateWebFilter,
    updateContactTrust,
    addContactRecord,
    syncDeviceMetadata,
    addGeofence,
    deleteGeofence,
    ackAlert,
    ingestAlert,
    syncWhatsAppAudit,
    downloadWhatsAppAuditDb,
    updateQuadSlots,
    saveSnapshot,
    resetFleet,
  } = useGuardianSocket(roleMode, activeChildId);

  const selectedDevice = useMemo(
    () => fleet?.devices.find((d) => d.id === selectedDeviceId) || fleet?.devices[0],
    [fleet, selectedDeviceId]
  );

  const filteredMobileChildren = useMemo(() => {
    const allDevices = fleet?.devices || [];
    const q = mobileChildSearch.trim().toLowerCase();
    if (!q) return allDevices.slice(0, 30);
    return allDevices
      .filter(
        (d) =>
          d.childName.toLowerCase().includes(q) ||
          d.id.toLowerCase().includes(q) ||
          d.phone.toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [fleet, mobileChildSearch]);

  const handleJumpToLiveScreen = (deviceId: string) => {
    setSelectedDeviceId(deviceId);
    setRoleMode('parent');
    setActiveNav('mirror');
    sendCommandWithAck(deviceId, 'START_CAST');
  };

  if (loading && !fleet) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-700">
        <div className="crystal-panel rounded-2xl px-6 py-4 text-sm font-semibold">
          Connecting to GuardianShield Command Server...
        </div>
      </div>
    );
  }

  // Dedicated Standalone Child App Mode (?mode=child or switched to Child App)
  if (roleMode === 'child') {
    return (
      <>
        <StandaloneChildApp
          devices={fleet?.devices || []}
          activeChildId={activeChildId}
          onSelectChildId={(id) => {
            setActiveChildId(id);
            localStorage.setItem('guardianshield_child_device_id', id);
          }}
          onPairDevice={pairDevice}
          onEmitTelemetry={emitTelemetry}
          onEmitMirrorFrame={emitMirrorFrame}
          onSyncMetadata={syncDeviceMetadata}
          onIngestAlert={ingestAlert}
          onStopAlarmSelf={(id) => sendCommandWithAck(id, 'STOP_ALARM')}
          onReturnToParentConsole={() => setRoleMode('parent')}
        />
        <OfflineBanner />
      </>
    );
  }

  if (!user) {
    return (
      <AuthGate
        onLoginEmail={loginWithEmail}
        onRegisterEmail={registerWithEmail}
        onGoogleOrDemo={loginWithGoogleOrDemo}
        onSwitchToChildMode={() => setRoleMode('child')}
      />
    );
  }

  const devices = fleet?.devices || [];
  const groups = fleet?.groups || [];
  const geofences = fleet?.geofences || [];
  const alerts = fleet?.alerts || [];
  const snapshots = fleet?.snapshots || [];
  const quadSlots = fleet?.quadSlots || ['DEV-001', 'DEV-002', 'DEV-004', 'DEV-008'];

  const openAlertsCount = alerts.filter((a) => !a.acknowledged).length;

  return (
    <div className="min-h-screen pb-20 text-slate-900 md:pb-0">
      {/* Compact Sticky Mobile Top App Bar (< md, h-14 = 56px) */}
      <header className="sticky top-0 z-30 border-b border-white/85 bg-white/90 backdrop-blur-xl shadow-sm md:hidden">
        <div className="flex h-14 items-center justify-between gap-2 px-3">
          <button
            type="button"
            onClick={() => setMobileSheet('children')}
            aria-label="Switch active child"
            className="flex min-w-0 items-center gap-2 rounded-xl py-1 pr-2 text-left active:scale-[0.98]"
          >
            <div className="crystal-btn-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
              <ShieldCheck className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="truncate font-display text-sm font-extrabold text-slate-900">
                  {selectedDevice ? selectedDevice.childName : 'GuardianShield'}
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-sky-600" />
              </div>
              <div className="font-mono-num flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                <span
                  className={`inline-block h-1.5 w-1.5 rounded-sm ${
                    socketConnected ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                <span>
                  {selectedDevice
                    ? `${selectedDevice.battery}% · ±${selectedDevice.accuracy}m`
                    : `${devices.length} profiles`}
                </span>
              </div>
            </div>
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRoleMode('child')}
              aria-label="Open Child App"
              className="crystal-btn-emerald inline-flex h-10 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold"
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0" />
              <span>Child</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileSheet('alerts')}
              aria-label="Open live safety alerts"
              className="crystal-btn-ice relative inline-flex h-10 items-center gap-1 rounded-xl px-2.5 text-xs font-bold text-slate-800"
            >
              <Bell className="h-4 w-4 text-rose-600" />
              <span className="font-mono-num text-rose-600">{openAlertsCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileSheet('menu')}
              aria-label="Open mobile menu"
              className="crystal-btn-ice inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-800"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Desktop Top Crystal Command Bar (md+) */}
      <header className="sticky top-0 z-30 hidden border-b border-white/85 bg-white/85 backdrop-blur-xl shadow-sm md:block">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-2 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label="Toggle sidebar"
              className="crystal-btn-ice inline-flex h-9 w-9 items-center justify-center rounded-xl"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4 text-sky-700" />
              ) : (
                <PanelLeftClose className="h-4 w-4 text-sky-700" />
              )}
            </button>

            <div className="flex min-w-0 items-center gap-2">
              <div className="crystal-btn-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                <ShieldCheck className="h-5 w-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="font-display truncate text-sm font-extrabold tracking-tight text-slate-900">
                  GuardianShield
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 whitespace-nowrap">
                  <span
                    className={`inline-block h-2 w-2 shrink-0 rounded-sm ${
                      socketConnected ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  <span>Parent Console · {devices.length} profiles</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddChildModal(true)}
              className="crystal-btn-emerald hidden h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 lg:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Child
            </button>

            <div className="flex rounded-xl border border-sky-200/80 bg-white/90 p-0.5 shadow-sm">
              <button
                type="button"
                onClick={() => setRoleMode('parent')}
                className="crystal-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0"
              >
                Parent App
              </button>
              <button
                type="button"
                onClick={() => setRoleMode('child')}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:text-emerald-700 whitespace-nowrap shrink-0"
              >
                Child App
              </button>
            </div>

            <PWAInstallButton />

            <button
              type="button"
              onClick={resetFleet}
              title="Reset 120-device demo fleet"
              aria-label="Reset fleet data"
              className="crystal-btn-ice inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5 text-sky-700" />
              <span className="hidden lg:inline">Reset</span>
            </button>

            {user && (
              <div className="crystal-btn-ice flex items-center gap-2 rounded-xl py-1 pl-1.5 pr-2">
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="h-7 w-7 shrink-0 rounded-lg object-cover"
                />
                <span className="hidden max-w-[110px] truncate text-xs font-bold text-slate-900 md:inline">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Sign out"
                  className="rounded-lg p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Parent Workspace */}
      <div className="mx-auto flex max-w-[1600px] gap-4 px-3 py-3 md:px-4 md:py-5">
        {/* Desktop Sidebar */}
        <aside
          className={`hidden shrink-0 flex-col gap-2 md:flex ${
            sidebarCollapsed ? 'w-[68px]' : 'w-56'
          }`}
        >
          <div className="crystal-panel rounded-3xl p-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveNav(item.id)}
                  title={item.label}
                  className={`mb-1.5 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition whitespace-nowrap ${
                    isActive
                      ? 'crystal-btn-primary'
                      : 'text-slate-700 hover:bg-sky-50 hover:text-sky-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!sidebarCollapsed && <span>{item.label}</span>}
                </button>
              );
            })}
          </div>

          {!sidebarCollapsed && selectedDevice && (
            <div className="crystal-panel rounded-3xl p-3.5">
              <div className="text-[11px] font-semibold text-slate-500">Active Child</div>
              <div className="mt-1 truncate font-display text-sm font-extrabold text-slate-900">
                {selectedDevice.childName}
              </div>
              <div className="font-mono-num text-[11px] font-semibold text-sky-700">
                {selectedDevice.id} · {selectedDevice.battery}% · ±{selectedDevice.accuracy}m
              </div>
              <div className="mt-1.5 text-[11px] text-slate-500">
                {selectedDevice.locationLabel}
              </div>
              <button
                type="button"
                onClick={() => setShowAddChildModal(true)}
                className="crystal-btn-emerald mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-1.5 text-[11px] font-semibold"
              >
                <Plus className="h-3.5 w-3.5" />
                Add / Pair Child
              </button>
              <button
                type="button"
                onClick={() => setActiveNav('kotlin')}
                className="crystal-btn-ice mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-1.5 text-[11px] font-semibold"
              >
                <Code2 className="h-3.5 w-3.5 text-sky-600" />
                /child-android APK
              </button>
            </div>
          )}
        </aside>

        {/* Primary View Content */}
        <main className="min-w-0 flex-1">
          {activeNav === 'dual' && (
            <DualAirDroidHub
              devices={devices}
              alerts={alerts}
              selectedDeviceId={selectedDeviceId}
              onSelectDevice={(id) => {
                setSelectedDeviceId(id);
                setActiveChildId(id);
              }}
              onNavigate={(section) => setActiveNav(section)}
              onJumpToMirror={handleJumpToLiveScreen}
              onSendCommand={sendCommandWithAck}
              onEmitTelemetry={emitTelemetry}
              onIngestAlert={ingestAlert}
              onToggleAppRule={toggleAppRule}
              onAckAlert={ackAlert}
              onOpenAlertsSheet={() => setMobileSheet('alerts')}
              onOpenChildPickerSheet={() => setMobileSheet('children')}
              onOpenAddChild={() => setShowAddChildModal(true)}
              onOpenStandaloneChild={() => setRoleMode('child')}
              onDownloadWhatsAppDb={downloadWhatsAppAuditDb}
            />
          )}

          {activeNav === 'fleet' && (
            <FleetCommandView
              devices={devices}
              groups={groups}
              alerts={alerts}
              selectedDeviceId={selectedDeviceId}
              onSelectDevice={setSelectedDeviceId}
              onJumpToMirror={handleJumpToLiveScreen}
              onSendCommand={sendCommandWithAck}
              onBulkAction={bulkAction}
              onPairDevice={pairDevice}
            />
          )}

          {activeNav === 'map' && (
            <FleetMapView
              devices={devices}
              geofences={geofences}
              selectedDeviceId={selectedDeviceId}
              onSelectDevice={setSelectedDeviceId}
              onJumpToMirror={handleJumpToLiveScreen}
              onSendCommand={sendCommandWithAck}
              onAddGeofence={addGeofence}
              onDeleteGeofence={deleteGeofence}
            />
          )}

          {activeNav === 'mirror' && (
            <QuadScreenCastView
              devices={devices}
              quadSlots={quadSlots}
              selectedDeviceId={selectedDeviceId}
              snapshots={snapshots}
              mirrorFrames={mirrorFrames}
              onSelectDevice={setSelectedDeviceId}
              onUpdateQuadSlots={updateQuadSlots}
              onSendCommand={sendCommandWithAck}
              onSaveSnapshot={saveSnapshot}
            />
          )}

          {activeNav === 'apps' && (
            <AppScreenTimeView
              devices={devices}
              selectedDeviceId={selectedDeviceId}
              onSelectDevice={setSelectedDeviceId}
              onToggleAppRule={toggleAppRule}
              onUpdateWebFilter={updateWebFilter}
            />
          )}

          {activeNav === 'contacts' && (
            <ContactsCallsView
              devices={devices}
              alerts={alerts}
              selectedDeviceId={selectedDeviceId}
              onSelectDevice={setSelectedDeviceId}
              onUpdateContactTrust={updateContactTrust}
              onAddContactRecord={addContactRecord}
              onSyncWhatsAppAudit={syncWhatsAppAudit}
              onDownloadWhatsAppDb={downloadWhatsAppAuditDb}
            />
          )}

          {activeNav === 'kotlin' && (
            <ChildClientSimulator
              devices={devices}
              activeChildId={activeChildId}
              onSelectChildId={setActiveChildId}
              onEmitTelemetry={emitTelemetry}
              onEmitMirrorFrame={emitMirrorFrame}
              onIngestAlert={ingestAlert}
              onStopAlarmSelf={(id) => sendCommandWithAck(id, 'STOP_ALARM')}
              onOpenStandaloneChild={() => setRoleMode('child')}
            />
          )}
        </main>

        {/* Right Live Safety Alert Feed Sidebar */}
        {activeNav !== 'kotlin' && (
          <div className="hidden w-80 shrink-0 xl:block">
            <div className="sticky top-20 h-[calc(100vh-6.5rem)]">
              <AlertFeedSidebar
                alerts={alerts}
                onAckAlert={ackAlert}
                onJumpToLiveScreen={handleJumpToLiveScreen}
              />
            </div>
          </div>
        )}
      </div>

      {/* Mobile Bottom Thumb Navigation Bar (5 evenly distributed destinations) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-5 items-center border-t border-sky-200/80 bg-white/95 px-1.5 backdrop-blur-xl md:hidden">
        {MOBILE_BOTTOM_TABS.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveNav(item.id)}
              className={`mx-auto flex min-h-[44px] w-full max-w-[68px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-bold transition whitespace-nowrap ${
                isActive ? 'crystal-btn-primary' : 'text-slate-600'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Bottom Sheet: Child Switcher / Alerts Feed / App Menu */}
      {mobileSheet !== 'none' && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-slate-900/40 backdrop-blur-sm md:hidden"
          onClick={() => setMobileSheet('none')}
        >
          <div
            className="max-h-[84vh] w-full overflow-y-auto rounded-t-3xl border-t border-white bg-gradient-to-b from-white to-sky-50/95 p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-sky-200" />

            {mobileSheet === 'children' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-extrabold text-slate-900">
                    Select Child ({devices.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileSheet('none');
                      setShowAddChildModal(true);
                    }}
                    className="crystal-btn-emerald inline-flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-bold"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Child
                  </button>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-sky-600" />
                  <input
                    type="text"
                    value={mobileChildSearch}
                    onChange={(e) => setMobileChildSearch(e.target.value)}
                    placeholder="Search child name, ID, or phone..."
                    className="h-10 w-full rounded-xl border border-sky-200 bg-white pl-9 pr-3 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </div>

                <div className="max-h-[52vh] space-y-2 overflow-y-auto">
                  {filteredMobileChildren.map((child) => (
                    <button
                      key={child.id}
                      type="button"
                      onClick={() => {
                        setSelectedDeviceId(child.id);
                        setActiveChildId(child.id);
                        setMobileSheet('none');
                      }}
                      className={`flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left ${
                        child.id === selectedDeviceId ? 'crystal-chip-sky' : 'crystal-tile'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <img
                          src={child.avatarUrl}
                          alt={child.childName}
                          className="h-9 w-9 shrink-0 rounded-xl object-cover"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-extrabold text-slate-900">
                            {child.childName}
                          </div>
                          <div className="font-mono-num truncate text-[11px] text-slate-500">
                            {child.id} · {child.locationLabel}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-num shrink-0 text-xs font-bold text-sky-700">
                        {child.battery}%
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mobileSheet === 'alerts' && (
              <div className="h-[68vh]">
                <AlertFeedSidebar
                  alerts={alerts}
                  onAckAlert={ackAlert}
                  onJumpToLiveScreen={(id) => {
                    setMobileSheet('none');
                    handleJumpToLiveScreen(id);
                  }}
                />
              </div>
            )}

            {mobileSheet === 'menu' && (
              <div className="space-y-2.5 pb-3">
                <div className="flex items-center justify-between border-b border-sky-200/70 pb-3">
                  <div>
                    <div className="font-display text-sm font-extrabold text-slate-900">
                      {user?.name}
                    </div>
                    <div className="text-[11px] text-slate-500">GuardianShield Parent App</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileSheet('none')}
                    className="crystal-btn-ice flex h-9 w-9 items-center justify-center rounded-xl"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMobileSheet('none');
                    setShowAddChildModal(true);
                  }}
                  className="crystal-btn-emerald flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-xs font-bold"
                >
                  <Plus className="h-4 w-4" />
                  Add New Child &amp; Pairing Link
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileSheet('none');
                      setRoleMode('child');
                    }}
                    className="crystal-btn-primary flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl text-xs font-bold"
                  >
                    <Smartphone className="h-4 w-4" />
                    Child Phone App
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileSheet('none');
                      setActiveNav('fleet');
                    }}
                    className="crystal-btn-ice flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl text-xs font-bold"
                  >
                    <Users className="h-4 w-4 text-sky-600" />
                    All {devices.length} Fleet
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileSheet('none');
                      setActiveNav('kotlin');
                    }}
                    className="crystal-btn-ice flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl text-xs font-bold"
                  >
                    <Code2 className="h-4 w-4 text-sky-600" />
                    Android Source
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileSheet('none');
                      resetFleet();
                    }}
                    className="crystal-btn-ice flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl text-xs font-bold"
                  >
                    <RotateCcw className="h-4 w-4 text-amber-600" />
                    Reset Demo Data
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMobileSheet('none');
                    logout();
                  }}
                  className="crystal-btn-rose flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-xs font-bold"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Child & Child App Setup Wizard */}
      <AddChildWizardModal
        isOpen={showAddChildModal}
        onClose={() => setShowAddChildModal(false)}
        onPairDevice={pairDevice}
        onOpenStandaloneChild={(newId) => {
          setActiveChildId(newId);
          localStorage.setItem('guardianshield_child_device_id', newId);
          setRoleMode('child');
        }}
      />

      {/* Crystal Toast Stack */}
      <div className="fixed top-20 right-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex items-start justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold shadow-xl backdrop-blur-xl ${
              toast.tone === 'danger'
                ? 'crystal-chip-rose'
                : toast.tone === 'warning'
                  ? 'crystal-chip-amber'
                  : toast.tone === 'success'
                    ? 'crystal-chip-emerald'
                    : 'crystal-chip-sky'
            }`}
          >
            <span className="leading-snug">{toast.title}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="shrink-0 text-slate-500 hover:text-slate-900"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <OfflineBanner />
    </div>
  );
}
