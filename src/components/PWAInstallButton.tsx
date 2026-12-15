import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ label?: string }> = ({ label = 'Install App' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="crystal-btn-ice inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5 text-blue-600" />
        {label}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="crystal-btn-ice inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-blue-600" />
          {label}
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
            <div className="crystal-panel w-full max-w-sm rounded-3xl p-6">
              <h3 className="font-display text-base font-extrabold text-slate-900">
                Install GuardianShield on Phone
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                1. Tap Share in your mobile browser toolbar.
                <br />
                2. Choose Add to Home Screen to launch GuardianShield standalone.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="crystal-btn-primary mt-4 min-h-[44px] w-full rounded-xl py-2 text-sm font-bold"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="crystal-chip-amber fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-2xl px-4 py-2 text-xs font-bold shadow-xl backdrop-blur-xl">
      Network Offline — Showing latest synced fleet state
    </div>
  );
};
