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
        className="crystal-btn-ice inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5 text-sky-600" />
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
          className="crystal-btn-ice inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-sky-600" />
          {label}
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-sky-950/25 p-4 backdrop-blur-sm">
            <div className="crystal-panel w-full max-w-sm rounded-3xl p-6">
              <h3 className="font-display text-base font-bold text-slate-900">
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
                className="crystal-btn-primary mt-4 w-full min-h-[42px] rounded-xl py-2 text-sm font-semibold"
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
    <div className="fixed bottom-20 left-4 z-50 rounded-xl border border-amber-300 bg-amber-50/95 px-3.5 py-2 text-xs font-semibold text-amber-900 shadow-lg backdrop-blur-md md:bottom-4">
      Network Offline — Showing latest synced fleet state
    </div>
  );
};
