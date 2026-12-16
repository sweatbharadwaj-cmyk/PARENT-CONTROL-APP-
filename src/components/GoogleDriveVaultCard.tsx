import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  ExternalLink,
  FileJson,
  FolderOpen,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { formatGoogleAuthError } from '../firebase';
import { DRIVE_FOLDER_NAME, type DriveBackupFile } from '../services/googleDriveService';

interface GoogleDriveVaultCardProps {
  parentEmail: string;
  parentPhone?: string;
  authProvider?: 'email' | 'google' | 'phone';
  activeChildName?: string;
  activeChildId?: string;
  driveConnected: boolean;
  driveFiles: DriveBackupFile[];
  driveFolderUrl: string | null;
  driveLoading: boolean;
  driveSyncing: boolean;
  driveError: string | null;
  driveAutoSyncEnabled: boolean;
  lastDriveSyncAt: number | null;
  onConnectDrive: () => Promise<unknown>;
  onRefresh: () => Promise<unknown>;
  onToggleAutoSync: (enabled: boolean, activeDeviceId?: string) => Promise<unknown>;
  onBackupNow: (deviceId: string, reason?: string) => Promise<unknown>;
  onDeleteFile: (fileId: string, fileName?: string) => Promise<unknown>;
}

type ConfirmAction =
  | { type: 'enable_auto' }
  | { type: 'backup_now'; deviceId: string; childName: string }
  | { type: 'delete_file'; file: DriveBackupFile };

function formatBytes(size?: string): string {
  const num = Number(size);
  if (!Number.isFinite(num) || num <= 0) return 'JSON';
  if (num < 1024) return `${num} B`;
  return `${(num / 1024).toFixed(1)} KB`;
}

export const GoogleDriveVaultCard: React.FC<GoogleDriveVaultCardProps> = ({
  parentEmail,
  parentPhone,
  authProvider = 'google',
  activeChildName,
  activeChildId,
  driveConnected,
  driveFiles,
  driveFolderUrl,
  driveLoading,
  driveSyncing,
  driveError,
  driveAutoSyncEnabled,
  lastDriveSyncAt,
  onConnectDrive,
  onRefresh,
  onToggleAutoSync,
  onBackupNow,
  onDeleteFile,
}) => {
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmAction | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [connectingDrive, setConnectingDrive] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);

  const handleConnectDriveClick = async () => {
    setConnectingDrive(true);
    setConnectError(null);
    try {
      await onConnectDrive();
    } catch (err) {
      const formatted = formatGoogleAuthError(err);
      setConnectError(formatted.message);
    } finally {
      setConnectingDrive(false);
    }
  };

  const handleConfirmExecute = async () => {
    if (!pendingConfirm) return;
    setConfirmBusy(true);
    try {
      if (pendingConfirm.type === 'enable_auto') {
        await onToggleAutoSync(true, activeChildId);
      } else if (pendingConfirm.type === 'backup_now') {
        await onBackupNow(pendingConfirm.deviceId, 'Confirmed Parent Backup');
      } else if (pendingConfirm.type === 'delete_file') {
        await onDeleteFile(pendingConfirm.file.id, pendingConfirm.file.name);
      }
      setPendingConfirm(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  return (
    <>
      <section className="crystal-panel rounded-[2rem] p-4 sm:p-5">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/55 pb-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="airdroid-badge-violet flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
              <HardDrive className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-display text-sm font-extrabold text-[#241242]">
                Google Drive Auto-Backup Vault
              </h2>
              <p className="truncate text-[11px] font-medium text-[#52357d]">
                {parentPhone ? `${parentPhone} · ` : ''}{parentEmail} · Folder:{' '}
                <span className="font-bold text-[#3b2069]">{DRIVE_FOLDER_NAME}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {driveConnected && (
              <button
                type="button"
                disabled={driveLoading || driveSyncing}
                onClick={() => void onRefresh()}
                aria-label="Refresh Google Drive backups"
                className="crystal-btn-ice inline-flex h-9 w-9 items-center justify-center rounded-xl disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[#8c24d0] ${driveLoading ? 'animate-spin' : ''}`}
                />
              </button>
            )}
            {driveFolderUrl && (
              <a
                href={driveFolderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="crystal-btn-ice inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[11px] font-bold whitespace-nowrap"
              >
                <FolderOpen className="h-3.5 w-3.5 text-[#8c24d0]" />
                Open Drive
                <ExternalLink className="h-3 w-3 text-[#6c4b9e]" />
              </a>
            )}
          </div>
        </div>

        {/* If user signed in with Cloud-Only or refreshed page (in-memory token cleared), show Connect Google Drive CTA */}
        {!driveConnected ? (
          <div className="mt-3.5 space-y-2.5">
            <div className="crystal-tile flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#241242]">
                  Connect Google Drive for Real Child Backups
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#52357d]">
                  {authProvider === 'google'
                    ? 'Your Cloud Firestore sync is already live.'
                    : 'Your private SQLite server sync is already live.'}{' '}
                  Authorize Google Drive once per session to upload child reports &amp; GPS logs into{' '}
                  <strong>{DRIVE_FOLDER_NAME}</strong>.
                </p>
              </div>
              <button
                type="button"
                disabled={connectingDrive}
                onClick={() => void handleConnectDriveClick()}
                className="crystal-btn-primary inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-extrabold whitespace-nowrap disabled:opacity-60"
              >
                <HardDrive className="h-3.5 w-3.5" />
                {connectingDrive ? 'Connecting Drive...' : 'Connect Google Drive'}
              </button>
            </div>

            {(connectError || driveError) && (
              <div className="crystal-chip-rose flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-semibold">
                <p className="min-w-0 leading-relaxed">{connectError || driveError}</p>
                <button
                  type="button"
                  onClick={() => void handleConnectDriveClick()}
                  className="crystal-btn-ice inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[11px] font-bold whitespace-nowrap"
                >
                  Retry
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Auto-Sync Toggle + Manual Backup Controls */}
            <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
              <div className="crystal-tile flex items-center justify-between gap-2.5 rounded-2xl p-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#241242]">
                    <Cloud className="h-3.5 w-3.5 text-[#8c24d0]" />
                    Auto-Sync to Drive
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#52357d]">
                    {driveAutoSyncEnabled
                      ? 'Uploads child changes & SOS automatically'
                      : 'Paused — tap Enable to authorize auto-upload'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={driveSyncing}
                  onClick={() => {
                    if (driveAutoSyncEnabled) {
                      void onToggleAutoSync(false);
                    } else {
                      setPendingConfirm({ type: 'enable_auto' });
                    }
                  }}
                  className={`shrink-0 rounded-xl px-3 py-2 text-[11px] font-extrabold whitespace-nowrap ${
                    driveAutoSyncEnabled ? 'crystal-btn-emerald' : 'crystal-btn-primary'
                  }`}
                >
                  {driveAutoSyncEnabled ? 'Auto ON' : 'Enable Auto'}
                </button>
              </div>

              <button
                type="button"
                disabled={!activeChildId || driveSyncing}
                onClick={() => {
                  if (activeChildId && activeChildName) {
                    setPendingConfirm({
                      type: 'backup_now',
                      deviceId: activeChildId,
                      childName: activeChildName,
                    });
                  }
                }}
                className="crystal-btn-primary flex min-h-[60px] items-center justify-center gap-2 rounded-2xl px-4 text-xs font-extrabold disabled:opacity-50"
              >
                <UploadCloud className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {driveSyncing
                    ? 'Syncing to Google Drive...'
                    : activeChildName
                      ? `Backup ${activeChildName} to Drive`
                      : 'Add a Child to Backup to Drive'}
                </span>
              </button>
            </div>

            {lastDriveSyncAt && (
              <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Last verified upload to Google Drive:{' '}
                {new Date(lastDriveSyncAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </div>
            )}

            {driveError && (
              <div className="crystal-chip-rose mt-3 flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold">
                <span className="min-w-0 truncate">{driveError}</span>
                <button
                  type="button"
                  onClick={() => void onRefresh()}
                  className="shrink-0 underline"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Real Google Drive Backup Files List */}
            <div className="mt-3.5">
              <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-[#52357d]">
                <span>Saved Backups in Your Google Drive ({driveFiles.length})</span>
                <span>Real Drive API v3</span>
              </div>

          {driveLoading ? (
            <div className="space-y-2">
              <div className="crystal-tile h-12 animate-pulse rounded-2xl opacity-70" />
              <div className="crystal-tile h-12 animate-pulse rounded-2xl opacity-70" />
            </div>
          ) : driveFiles.length === 0 ? (
            <div className="crystal-tile rounded-2xl p-4 text-center">
              <FileJson className="mx-auto h-6 w-6 text-[#6c4b9e]" />
              <div className="mt-1.5 text-xs font-bold text-[#3b2069]">
                No backups saved in Google Drive yet
              </div>
              <p className="mt-0.5 text-[11px] text-[#52357d]">
                Enable Auto-Sync or tap Backup to save real child reports, GPS history &amp; OwnDroid
                policies into <span className="font-semibold">{DRIVE_FOLDER_NAME}</span>.
              </p>
            </div>
          ) : (
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {driveFiles.map((file) => (
                <div
                  key={file.id}
                  className="crystal-tile flex items-center justify-between gap-2.5 rounded-2xl p-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="crystal-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#8c24d0]">
                      <FileJson className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-[#241242]">{file.name}</div>
                      <div className="font-mono-num text-[10px] text-[#52357d]">
                        {formatBytes(file.size)} ·{' '}
                        {file.modifiedTime
                          ? new Date(file.modifiedTime).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Just now'}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {file.webViewLink && (
                      <a
                        href={file.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="crystal-btn-ice inline-flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold"
                      >
                        Open
                        <ExternalLink className="h-3 w-3 text-[#8c24d0]" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setPendingConfirm({ type: 'delete_file', file })}
                      aria-label={`Delete ${file.name} from Google Drive`}
                      className="crystal-btn-rose inline-flex h-8 w-8 items-center justify-center rounded-xl"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
            </div>
          </>
        )}
      </section>

      {/* Mandatory User Confirmation Dialog for all Mutating / Destructive Google Drive Operations */}
      {pendingConfirm && (
        <div className="crystal-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="crystal-panel max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[28px] p-4 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                    pendingConfirm.type === 'delete_file'
                      ? 'airdroid-badge-rose'
                      : 'airdroid-badge-violet'
                  }`}
                >
                  {pendingConfirm.type === 'delete_file' ? (
                    <AlertTriangle className="h-5 w-5 text-white" />
                  ) : (
                    <ShieldCheck className="h-5 w-5 text-white" />
                  )}
                </div>
                <div>
                  <h3 className="font-display text-base font-extrabold text-[#241242]">
                    {pendingConfirm.type === 'enable_auto'
                      ? 'Confirm Automatic Google Drive Sync'
                      : pendingConfirm.type === 'backup_now'
                        ? 'Confirm Backup to Google Drive'
                        : 'Confirm Permanent Drive File Deletion'}
                  </h3>
                  <p className="text-[11px] text-[#52357d]">{parentEmail}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                aria-label="Close confirmation dialog"
                className="crystal-btn-ice flex h-8 w-8 items-center justify-center rounded-xl"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="crystal-tile mt-4 rounded-2xl p-3.5 text-xs leading-relaxed text-[#3b2069]">
              {pendingConfirm.type === 'enable_auto' && (
                <>
                  Enabling Auto-Sync will automatically create timestamped JSON backup files in your
                  Google Drive folder <strong>{DRIVE_FOLDER_NAME}</strong> whenever you add a child,
                  update OwnDroid/Acutis/CST policies, lock a phone, or receive an SOS/GPS alert.
                </>
              )}
              {pendingConfirm.type === 'backup_now' && (
                <>
                  This will upload a timestamped JSON safety report for{' '}
                  <strong>{pendingConfirm.childName}</strong> (GPS, OwnDroid restrictions, Acutis
                  DNS rules, CST credits, apps &amp; alerts) into your Google Drive folder{' '}
                  <strong>{DRIVE_FOLDER_NAME}</strong>.
                </>
              )}
              {pendingConfirm.type === 'delete_file' && (
                <>
                  Are you sure you want to permanently delete{' '}
                  <strong className="break-all">{pendingConfirm.file.name}</strong> from your Google
                  Drive? This action cannot be undone.
                </>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setPendingConfirm(null)}
                className="crystal-btn-ice h-11 rounded-2xl text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => void handleConfirmExecute()}
                className={`h-11 rounded-2xl text-xs font-extrabold ${
                  pendingConfirm.type === 'delete_file'
                    ? 'crystal-btn-rose'
                    : 'crystal-btn-primary'
                }`}
              >
                {confirmBusy
                  ? 'Working...'
                  : pendingConfirm.type === 'enable_auto'
                    ? 'Confirm & Enable Auto-Sync'
                    : pendingConfirm.type === 'backup_now'
                      ? 'Confirm & Upload'
                      : 'Delete from Drive'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
