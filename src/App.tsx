import React, { useMemo, useState } from 'react';
import {
  Bell,
  ChevronDown,
  Clock,
  Code2,
  HardDrive,
  Home,
  LogOut,
  Map as MapIcon,
  Menu,
  MonitorPlay,
  Phone,
  PhoneCall,
  Plus,
  Search,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { Google1Logo } from './components/Google1Logo';
import { AddChildWizardModal } from './components/AddChildWizardModal';
import { AlertFeedSidebar } from './components/AlertFeedSidebar';
import { AppScreenTimeView } from './components/AppScreenTimeView';
import { AuthGate } from './components/AuthGate';
import { ChildClientSimulator } from './components/ChildClientSimulator';
import { ContactsCallsView } from './components/ContactsCallsView';
import { DualAirDroidHub } from './components/DualAirDroidHub';
import { FleetCommandView } from './components/FleetCommandView';
import { FleetMapView } from './components/FleetMapView';
import { LuxeQuickHubModal } from './components/LuxeQuickHubModal';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import { QuadScreenCastView } from './components/QuadScreenCastView';
import { StandaloneChildApp } from './components/StandaloneChildApp';
import { useGuardianSocket } from './hooks/useGuardianSocket';
import { useLuxeUiPrefs } from './theme/luxeTheme';

type NavSection = 'dual' | 'contacts' | 'map' | 'mirror' | 'apps' | 'fleet' | 'kotlin';

// Exact user-requested order: Home -> Calls -> GPS -> Mirror -> Apps
const PRIMARY_DOCK_TABS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dual', label: 'Home', icon: Home },
  { id: 'contacts', label: 'Calls', icon: PhoneCall },
  { id: 'map', label: 'GPS', icon: MapIcon },
  { id: 'mirror', label: 'Mirror', icon: MonitorPlay },
  { id: 'apps', label: 'Apps', icon: Clock },
];

export default function App() {
  const initialMode =
    new URLSearchParams(window.location.search).get('mode') === 'child' ? 'child' : 'parent';

  const [roleMode, setRoleMode] = useState<'parent' | 'child'>(initialMode);
  const [activeNav, setActiveNav] = useState<NavSection>('dual');
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [activeChildId, setActiveChildId] = useState(() => {
    return localStorage.getItem('guardianshield_child_device_id') || '';
  });
  const [showAddChildModal, setShowAddChildModal] = useState(false);
  const [showQuickHub, setShowQuickHub] = useState(false);
  const [luxePrefs, updateLuxePrefs] = useLuxeUiPrefs();
  const [drawer, setDrawer] = useState<'none' | 'alerts' | 'children' | 'menu'>('none');
  const [childSearch, setChildSearch] = useState('');
  const [showAllChildren, setShowAllChildren] = useState(false);

  const {
    isCheckingAuth,
    needsAuth,
    authNotice,
    user,
    cloudConnected,
    cloudSyncLoaded,
    fleet,
    mirrorFrames,
    toasts,
    dismissToast,
    signInWithGoogle,
    signInWithGoogleCloudOnly,
    signInWithGoogleRedirect,
    connectGoogleDrive,
    registerServerAccount,
    signInWithServerEmail,
    getAuthCapabilities,
    checkRegistrationAvailable,
    checkRegisteredPhone,
    sendServerPhoneOtp,
    verifyServerPhoneOtp,
    sendPhoneOtp,
    confirmPhoneOtp,
    registerWithFirebasePhone,
    completePhoneLogin,
    logout,
    driveConnected,
    driveFiles,
    driveFolderUrl,
    driveLoading,
    driveSyncing,
    driveError,
    driveAutoSyncEnabled,
    lastDriveSyncAt,
    refreshDriveBackups,
    setDriveAutoSync,
    backupDeviceToDriveNow,
    deleteDriveBackup,
    sendCommandWithAck,
    emitTelemetry,
    emitMirrorFrame,
    pairDevice,
    deleteDevice,
    bulkAction,
    applyPreset,
    updateDevicePolicy,
    toggleAppRule,
    updateRestrictions,
    adjustCredits,
    updateWebFilter,
    updateContactTrust,
    addContactRecord,
    syncDeviceMetadata,
    addGeofence,
    toggleGeofence,
    deleteGeofence,
    addCustomKeyword,
    removeCustomKeyword,
    ackAlert,
    triggerSosAlert,
    ingestAlert,
    syncWhatsAppAudit,
    downloadWhatsAppAuditDb,
    updateQuadSlots,
    saveSnapshot,
    deleteSnapshot,
  } = useGuardianSocket(roleMode, activeChildId);

  const devices = fleet.devices;
  const groups = fleet.groups;
  const geofences = fleet.geofences;
  const alerts = fleet.alerts;
  const snapshots = fleet.snapshots;
  const quadSlots = fleet.quadSlots;
  const customKeywords = fleet.customKeywords || [];

  const selectedDevice = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) || devices[0],
    [devices, selectedDeviceId]
  );

  const effectiveSelectedId = selectedDevice?.id || '';

  const matchingChildren = useMemo(() => {
    const q = childSearch.trim().toLowerCase();
    if (!q) return devices;
    return devices.filter(
      (d) =>
        d.childName.toLowerCase().includes(q) ||
        d.id.toLowerCase().includes(q) ||
        d.phone.toLowerCase().includes(q) ||
        d.groupName.toLowerCase().includes(q)
    );
  }, [devices, childSearch]);

  const filteredChildren = useMemo(() => {
    if (showAllChildren || childSearch.trim().length > 0) {
      return matchingChildren;
    }
    return matchingChildren.slice(0, 60);
  }, [matchingChildren, showAllChildren, childSearch]);

  const handleJumpToLiveScreen = (deviceId: string) => {
    setSelectedDeviceId(deviceId);
    setRoleMode('parent');
    setActiveNav('mirror');
    void sendCommandWithAck(deviceId, 'START_CAST');
  };

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 text-[#241242]">
        <div className="crystal-panel flex items-center gap-3 rounded-3xl px-6 py-5 text-sm font-bold text-[#241242]">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#9b26df] border-t-transparent" />
          Checking Account &amp; Live Sync...
        </div>
      </div>
    );
  }

  if (needsAuth || !user) {
    return (
      <AuthGate
        modeContext={roleMode}
        authNotice={authNotice}
        onGoogleSignIn={signInWithGoogle}
        onGoogleSignInCloudOnly={signInWithGoogleCloudOnly}
        onGoogleSignInRedirect={signInWithGoogleRedirect}
        onServerEmailLogin={signInWithServerEmail}
        onRegisterAccount={registerServerAccount}
        onGetAuthCapabilities={getAuthCapabilities}
        onCheckRegistrationAvailable={checkRegistrationAvailable}
        onCheckRegisteredPhone={checkRegisteredPhone}
        onSendServerOtp={sendServerPhoneOtp}
        onVerifyServerOtp={verifyServerPhoneOtp}
        onSendFirebaseOtp={sendPhoneOtp}
        onConfirmFirebaseOtp={confirmPhoneOtp}
        onRegisterWithFirebasePhone={registerWithFirebasePhone}
        onCompletePhoneLogin={completePhoneLogin}
        onSwitchRoleMode={() => setRoleMode((m) => (m === 'child' ? 'parent' : 'child'))}
      />
    );
  }

  // Dedicated Child App Mode (linked to the exact same Parent account)
  if (roleMode === 'child') {
    return (
      <>
        <StandaloneChildApp
          parentEmail={user.email}
          parentPhone={user.phone}
          devices={devices}
          activeChildId={activeChildId || effectiveSelectedId}
          onSelectChildId={(id) => {
            setActiveChildId(id);
            localStorage.setItem('guardianshield_child_device_id', id);
          }}
          onPairDevice={pairDevice}
          onEmitTelemetry={emitTelemetry}
          onEmitMirrorFrame={emitMirrorFrame}
          onSyncMetadata={syncDeviceMetadata}
          onIngestAlert={ingestAlert}
          onTriggerSos={triggerSosAlert}
          onStopAlarmSelf={(id) => sendCommandWithAck(id, 'STOP_ALARM')}
          onUpdateRestrictions={updateRestrictions}
          onReturnToParentConsole={() => setRoleMode('parent')}
        />
        <OfflineBanner />
      </>
    );
  }

  const openAlertsCount = alerts.filter((a) => !a.acknowledged).length;

  const renderNoChildPrompt = (tabTitle: string) => (
    <section className="crystal-panel rounded-[2rem] p-6 text-center">
      <Google1Logo size="lg" className="mx-auto" />
      <h2 className="mt-3 font-display text-base font-extrabold text-[#241242]">
        No Children Linked to {user.phone || user.email} Yet
      </h2>
      <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[#52357d]">
        Add your first child device to unlock live {tabTitle} synced automatically across your
        Control+ parent account.
      </p>
      <button
        type="button"
        onClick={() => setShowAddChildModal(true)}
        className="crystal-btn-primary mt-4 inline-flex h-11 items-center gap-2 rounded-2xl px-5 text-xs font-extrabold"
      >
        <Plus className="h-4 w-4" />
        Add Your First Child
      </button>
    </section>
  );

  return (
    <div className="min-h-screen overflow-x-hidden pb-28 text-[#241242]">
      {/* Luminous Translucent Crystal Top Bar */}
      <header className="crystal-nav-bar sticky top-0 z-30">
        <div className="mx-auto flex h-16 w-full max-w-[680px] items-center justify-between gap-1.5 px-2.5 sm:gap-2 sm:px-5">
          {/* Left: Brand Badge + Active Child Switcher */}
          <button
            type="button"
            onClick={() => setDrawer('children')}
            aria-label="Switch active child"
            className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden rounded-2xl py-1 pr-1 text-left transition hover:opacity-90 active:scale-[0.98] sm:gap-2.5 sm:pr-2"
          >
            <span className="luxe-gold-ring-thin inline-flex shrink-0 rounded-full">
              <Google1Logo size="sm" className="sm:h-10 sm:w-10" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-display text-[13px] font-extrabold text-[#241242] sm:text-[15px]">
                  {selectedDevice ? selectedDevice.childName : 'Control+'}
                </span>
                <span className="crystal-btn-emerald hidden rounded-full px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider sm:inline-flex">
                  FREE
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#8c24d0]" />
              </div>
              <div className="font-mono-num flex items-center gap-1.5 text-[10px] font-semibold text-[#5a3a8a]">
                <span
                  className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${
                    cloudConnected ? 'bg-amber-300' : 'bg-orange-400'
                  }`}
                />
                <span className="truncate">
                  {selectedDevice ? (
                    <>
                      <span className="hidden sm:inline">Control+ · Live ({devices.length}) · </span>
                      {selectedDevice.battery}% ·{' '}
                      {selectedDevice.accuracy > 0 ? `±${selectedDevice.accuracy}m` : 'Awaiting GPS'}
                    </>
                  ) : (
                    `Control+ · ${user.email || user.phone}`
                  )}
                </span>
              </div>
            </div>
          </button>

          {/* Right: Polished Parent / Child Switcher + Alerts + Menu */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="crystal-track flex items-center rounded-2xl p-0.5">
              <button
                type="button"
                onClick={() => setRoleMode('parent')}
                className="crystal-btn-primary rounded-[14px] px-2.5 py-1.5 text-[11px] font-bold whitespace-nowrap sm:px-3"
              >
                Parent<span className="hidden sm:inline"> App</span>
              </button>
              <button
                type="button"
                onClick={() => setRoleMode('child')}
                className="rounded-[14px] px-2.5 py-1.5 text-[11px] font-bold text-[#52357d] transition hover:text-[#7c1bd0] whitespace-nowrap sm:px-3"
              >
                Child<span className="hidden sm:inline"> App</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowQuickHub(true)}
              aria-label="Open Controls & Quick Hub"
              className="luxe-gold-ring-thin inline-flex h-9 w-9 items-center justify-center rounded-full transition hover:scale-105 sm:h-10 sm:w-10"
            >
              <span className="flex h-full w-full items-center justify-center rounded-full bg-[#7a5216] text-amber-200">
                <SlidersHorizontal className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDrawer('alerts')}
              aria-label="Open live safety alerts"
              className="crystal-btn-ice relative inline-flex h-9 items-center gap-1 rounded-2xl px-2.5 text-xs font-bold sm:h-10 sm:gap-1.5"
            >
              <Bell className="h-3.5 w-3.5 text-rose-500 sm:h-4 sm:w-4" />
              <span className="font-mono-num text-rose-600">{openAlertsCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setDrawer('menu')}
              aria-label="Open command menu"
              className="crystal-btn-ice inline-flex h-9 w-9 items-center justify-center rounded-2xl text-[#3f2269] sm:h-10 sm:w-10"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Centered Vertical Flagship AirDroid App Workspace */}
      <main className="mx-auto w-full max-w-[680px] px-3.5 pt-4 sm:px-5 sm:pt-5">
        {activeNav === 'dual' && (
          <DualAirDroidHub
            parentName={user.name}
            parentEmail={user.email}
            parentPhone={user.phone}
            authProvider={user.provider}
            cloudSyncLoaded={cloudSyncLoaded}
            devices={devices}
            alerts={alerts}
            selectedDeviceId={effectiveSelectedId}
            driveConnected={driveConnected}
            driveFiles={driveFiles}
            driveFolderUrl={driveFolderUrl}
            driveLoading={driveLoading}
            driveSyncing={driveSyncing}
            driveError={driveError}
            driveAutoSyncEnabled={driveAutoSyncEnabled}
            lastDriveSyncAt={lastDriveSyncAt}
            onConnectDrive={connectGoogleDrive}
            onRefreshDrive={refreshDriveBackups}
            onToggleDriveAutoSync={setDriveAutoSync}
            onBackupDeviceToDrive={backupDeviceToDriveNow}
            onDeleteDriveBackup={deleteDriveBackup}
            onSelectDevice={(id) => {
              setSelectedDeviceId(id);
              setActiveChildId(id);
            }}
            onNavigate={(section) => setActiveNav(section)}
            onJumpToMirror={handleJumpToLiveScreen}
            onSendCommand={sendCommandWithAck}
            onApplyPreset={applyPreset}
            onTriggerSos={triggerSosAlert}
            onEmitTelemetry={emitTelemetry}
            onIngestAlert={ingestAlert}
            onToggleAppRule={toggleAppRule}
            onUpdateRestrictions={updateRestrictions}
            onAckAlert={ackAlert}
            onOpenAlertsSheet={() => setDrawer('alerts')}
            onOpenChildPickerSheet={() => setDrawer('children')}
            onOpenAddChild={() => setShowAddChildModal(true)}
            onOpenStandaloneChild={() => setRoleMode('child')}
            onDownloadWhatsAppDb={downloadWhatsAppAuditDb}
            luxePrefs={luxePrefs}
            onOpenQuickHub={() => setShowQuickHub(true)}
          />
        )}

        {activeNav === 'contacts' &&
          (devices.length === 0 ? (
            renderNoChildPrompt('Calls & SMS Logs')
          ) : (
            <ContactsCallsView
              devices={devices}
              alerts={alerts}
              customKeywords={customKeywords}
              selectedDeviceId={effectiveSelectedId}
              onSelectDevice={setSelectedDeviceId}
              onUpdateContactTrust={updateContactTrust}
              onAddContactRecord={addContactRecord}
              onAddCustomKeyword={addCustomKeyword}
              onRemoveCustomKeyword={removeCustomKeyword}
              onSyncWhatsAppAudit={syncWhatsAppAudit}
              onDownloadWhatsAppDb={downloadWhatsAppAuditDb}
            />
          ))}

        {activeNav === 'map' &&
          (devices.length === 0 ? (
            renderNoChildPrompt('Exact GPS & Geofences')
          ) : (
            <FleetMapView
              devices={devices}
              geofences={geofences}
              selectedDeviceId={effectiveSelectedId}
              onSelectDevice={setSelectedDeviceId}
              onJumpToMirror={handleJumpToLiveScreen}
              onSendCommand={sendCommandWithAck}
              onAddGeofence={addGeofence}
              onToggleGeofence={toggleGeofence}
              onDeleteGeofence={deleteGeofence}
            />
          ))}

        {activeNav === 'mirror' &&
          (devices.length === 0 ? (
            renderNoChildPrompt('Live Screen Mirroring')
          ) : (
            <QuadScreenCastView
              devices={devices}
              quadSlots={quadSlots}
              selectedDeviceId={effectiveSelectedId}
              snapshots={snapshots}
              mirrorFrames={mirrorFrames}
              onSelectDevice={setSelectedDeviceId}
              onUpdateQuadSlots={updateQuadSlots}
              onSendCommand={sendCommandWithAck}
              onSaveSnapshot={saveSnapshot}
              onDeleteSnapshot={deleteSnapshot}
            />
          ))}

        {activeNav === 'apps' &&
          (devices.length === 0 ? (
            renderNoChildPrompt('OwnDroid, Acutis DNS & CST Controls')
          ) : (
            <AppScreenTimeView
              devices={devices}
              selectedDeviceId={effectiveSelectedId}
              onSelectDevice={setSelectedDeviceId}
              onToggleAppRule={toggleAppRule}
              onUpdateDevicePolicy={updateDevicePolicy}
              onUpdateRestrictions={updateRestrictions}
              onAdjustCredits={adjustCredits}
              onUpdateWebFilter={updateWebFilter}
            />
          ))}

        {activeNav === 'fleet' && (
          <FleetCommandView
            devices={devices}
            groups={groups}
            alerts={alerts}
            selectedDeviceId={effectiveSelectedId}
            onSelectDevice={setSelectedDeviceId}
            onJumpToMirror={handleJumpToLiveScreen}
            onSendCommand={sendCommandWithAck}
            onBulkAction={bulkAction}
            onPairDevice={pairDevice}
            onDeleteDevice={deleteDevice}
          />
        )}

        {activeNav === 'kotlin' && (
          <ChildClientSimulator
            devices={devices}
            activeChildId={activeChildId || effectiveSelectedId}
            onSelectChildId={setActiveChildId}
            onEmitTelemetry={emitTelemetry}
            onEmitMirrorFrame={emitMirrorFrame}
            onIngestAlert={ingestAlert}
            onStopAlarmSelf={(id) => sendCommandWithAck(id, 'STOP_ALARM')}
            onOpenStandaloneChild={() => setRoleMode('child')}
          />
        )}
      </main>

      {/* Floating AirDroid Frosted Porcelain Bottom Dock — Exact Order: Home -> Calls -> GPS -> Mirror -> Apps */}
      <nav
        aria-label="Primary navigation"
        className="crystal-dock fixed bottom-3 left-1/2 z-40 grid w-[calc(100%-1rem)] max-w-[520px] -translate-x-1/2 grid-cols-5 items-center gap-0.5 rounded-[24px] p-1 sm:bottom-3.5 sm:w-[calc(100%-1.5rem)] sm:gap-1 sm:rounded-[26px] sm:p-1.5"
      >
        {PRIMARY_DOCK_TABS.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveNav(item.id)}
              className={`flex min-h-[50px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 py-1.5 text-[10px] font-bold tracking-tight transition sm:min-h-[52px] sm:gap-1 sm:rounded-[20px] sm:px-1.5 sm:text-[11px] ${
                isActive ? 'crystal-dock-active' : 'crystal-dock-idle'
              }`}
            >
              <Icon className="h-[18px] w-[18px] shrink-0 transition sm:h-[19px] sm:w-[19px]" />
              <span className="max-w-full truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Unified Luminous Crystal Sheet: Child Switcher / Live Alerts / Command Menu */}
      {drawer !== 'none' && (
        <div
          className="crystal-modal-backdrop fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
          onClick={() => setDrawer('none')}
        >
          <div
            className="crystal-panel max-h-[86vh] w-full max-w-[520px] overflow-y-auto rounded-t-[2rem] p-5 sm:rounded-[2rem]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3.5 h-1.5 w-10 rounded-full bg-white/75 sm:hidden" />

            {drawer === 'children' && (
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-display text-base font-extrabold text-[#241242]">
                      Children ({devices.length})
                    </h3>
                    <p className="truncate text-[11px] text-[#5a3a8a]">
                      Synced live to {user.email || user.phone} · Showing {filteredChildren.length} of{' '}
                      {matchingChildren.length}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawer('none');
                      setShowAddChildModal(true);
                    }}
                    className="crystal-btn-amber inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Child
                  </button>
                </div>

                {devices.length > 0 && (
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8c24d0]" />
                    <input
                      type="text"
                      value={childSearch}
                      onChange={(e) => setChildSearch(e.target.value)}
                      placeholder={`Search all ${devices.length} child profiles by name, ID, or phone...`}
                      className="crystal-input h-10 w-full rounded-2xl pl-10 pr-3 text-xs"
                    />
                  </div>
                )}

                <div className="max-h-[54vh] space-y-2 overflow-y-auto pr-1">
                  {filteredChildren.length === 0 ? (
                    <div className="crystal-tile rounded-2xl p-5 text-center text-xs text-[#52357d]">
                      {devices.length === 0 ? (
                        <>
                          No children registered under <strong>{user.email || user.phone}</strong>{' '}
                          yet. Tap <strong>Add Child</strong> above to link your first child phone.
                        </>
                      ) : (
                        <>No child profiles matched &ldquo;{childSearch}&rdquo;.</>
                      )}
                    </div>
                  ) : (
                    <>
                      {filteredChildren.map((child) => (
                        <div
                          key={child.id}
                          className={`flex min-h-[60px] w-full items-center justify-between gap-2 rounded-2xl p-3 transition ${
                            child.id === effectiveSelectedId ? 'crystal-chip-sky' : 'crystal-tile'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDeviceId(child.id);
                              setActiveChildId(child.id);
                              setDrawer('none');
                            }}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          >
                            <img
                              src={child.avatarUrl}
                              alt={child.childName}
                              className="h-10 w-10 shrink-0 rounded-full border border-white/85 object-cover"
                            />
                            <div className="min-w-0">
                              <div className="truncate text-xs font-extrabold text-[#241242]">
                                {child.childName}
                              </div>
                              <div className="font-mono-num truncate text-[11px] text-[#5a3a8a]">
                                {child.id} · {child.phone || child.locationLabel}
                              </div>
                            </div>
                          </button>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span className="font-mono-num text-xs font-bold text-[#8c24d0]">
                              {child.battery}%
                            </span>
                            <button
                              type="button"
                              aria-label={`Remove ${child.childName}`}
                              onClick={() => void deleteDevice(child.id)}
                              className="crystal-btn-ice flex h-8 w-8 items-center justify-center rounded-xl text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                      {!showAllChildren &&
                        childSearch.trim().length === 0 &&
                        matchingChildren.length > filteredChildren.length && (
                          <button
                            type="button"
                            onClick={() => setShowAllChildren(true)}
                            className="crystal-btn-ice mt-2 flex min-h-[42px] w-full items-center justify-center rounded-2xl text-xs font-bold"
                          >
                            Show All {matchingChildren.length} Child Profiles
                          </button>
                        )}
                    </>
                  )}
                </div>
              </div>
            )}

            {drawer === 'alerts' && (
              <div className="h-[70vh]">
                <AlertFeedSidebar
                  alerts={alerts}
                  onAckAlert={ackAlert}
                  onJumpToLiveScreen={(id) => {
                    setDrawer('none');
                    handleJumpToLiveScreen(id);
                  }}
                />
              </div>
            )}

            {drawer === 'menu' && (
              <div className="space-y-3 pb-2">
                <div className="flex items-start justify-between gap-2 border-b border-white/60 pb-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 shrink-0 rounded-full border border-white/85 object-cover"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-display text-sm font-extrabold text-[#241242]">
                          {user.name}
                        </span>
                        <span className="crystal-chip-emerald rounded-md px-1.5 py-0.5 text-[9px] font-extrabold uppercase">
                          {user.provider === 'phone'
                            ? 'Phone OTP'
                            : user.provider === 'google'
                              ? 'Google'
                              : 'Email'}
                        </span>
                      </div>
                      {user.email && (
                        <div className="truncate text-[11px] font-semibold text-[#8c24d0]">
                          {user.email}
                        </div>
                      )}
                      {user.phone && (
                        <div className="font-mono-num flex items-center gap-1 truncate text-[11px] font-bold text-emerald-700">
                          <Phone className="h-3 w-3 shrink-0" />
                          <span>{user.phone}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDrawer('none')}
                    aria-label="Close menu"
                    className="crystal-btn-ice flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setDrawer('none');
                    setShowAddChildModal(true);
                  }}
                  className="crystal-btn-amber flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-xs font-extrabold"
                >
                  <Plus className="h-4 w-4" />
                  Add Child to {user.phone || user.email}
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDrawer('none');
                      setRoleMode('child');
                    }}
                    className="crystal-btn-primary flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl text-xs font-bold"
                  >
                    <Smartphone className="h-4 w-4" />
                    Open Child App
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawer('none');
                      setActiveNav('fleet');
                    }}
                    className="crystal-btn-ice flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl text-xs font-bold"
                  >
                    <Users className="h-4 w-4 text-[#8c24d0]" />
                    All Children ({devices.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawer('none');
                      setActiveNav('kotlin');
                    }}
                    className="crystal-btn-ice flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl text-xs font-bold"
                  >
                    <Code2 className="h-4 w-4 text-emerald-600" />
                    Android APK Code
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawer('none');
                      setActiveNav('dual');
                      void refreshDriveBackups();
                    }}
                    className="crystal-btn-ice flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl text-xs font-bold"
                  >
                    <HardDrive className="h-4 w-4 text-[#8c24d0]" />
                    Sync Drive Vault
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setDrawer('none');
                    setShowQuickHub(true);
                  }}
                  className="crystal-btn-emerald flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-xs font-extrabold"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  Controls, Themes &amp; Quick Hub
                </button>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <PWAInstallButton label="Install Parent PWA" />
                  <button
                    type="button"
                    onClick={() => {
                      setDrawer('none');
                      void logout();
                    }}
                    className="crystal-btn-rose flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-2xl text-xs font-bold"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <LuxeQuickHubModal
        isOpen={showQuickHub}
        onClose={() => setShowQuickHub(false)}
        prefs={luxePrefs}
        onUpdatePrefs={updateLuxePrefs}
        device={selectedDevice}
        devicesCount={devices.length}
        unreadAlertsCount={openAlertsCount}
        stealthEnabled={Boolean(selectedDevice?.restrictions?.stealthAppHidden)}
        driveAutoSync={driveAutoSyncEnabled}
        onToggleStealth={() => {
          if (selectedDevice) {
            void updateRestrictions(selectedDevice.id, {
              stealthAppHidden: !selectedDevice.restrictions?.stealthAppHidden,
              uninstallBlocked: true,
            });
          }
        }}
        onToggleDriveAutoSync={() => {
          void setDriveAutoSync(!driveAutoSyncEnabled, effectiveSelectedId);
        }}
        onNavigate={(section) => setActiveNav(section)}
        onOpenAddChild={() => setShowAddChildModal(true)}
        onOpenChildPicker={() => setDrawer('children')}
        onOpenChildApp={() => setRoleMode('child')}
      />

      {/* Add Child & Child App Setup Wizard */}
      <AddChildWizardModal
        isOpen={showAddChildModal}
        parentEmail={user.email}
        parentPhone={user.phone}
        authProvider={user.provider}
        onClose={() => setShowAddChildModal(false)}
        onPairDevice={pairDevice}
        onOpenStandaloneChild={(newId) => {
          setActiveChildId(newId);
          localStorage.setItem('guardianshield_child_device_id', newId);
          setRoleMode('child');
        }}
      />

      {/* Clean AirDroid Toast Stack */}
      <div className="fixed top-20 right-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex items-start justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-bold shadow-lg ${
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
              className="shrink-0 opacity-70 hover:opacity-100"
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
