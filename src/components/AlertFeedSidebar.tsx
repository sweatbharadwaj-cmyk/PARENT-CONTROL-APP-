import React, { useMemo, useState } from 'react';
import { CheckCircle2, MonitorPlay, ShieldAlert, Siren } from 'lucide-react';
import type { NotificationAlert } from '../shared/types';
import { AppBrand3DIcon } from './AppBrand3DIcon';

interface AlertFeedSidebarProps {
  alerts: NotificationAlert[];
  onAckAlert: (alertId: string) => void;
  onJumpToLiveScreen: (deviceId: string) => void;
}

type AlertFilterMode = 'open' | 'critical' | 'all';

export const AlertFeedSidebar: React.FC<AlertFeedSidebarProps> = ({
  alerts,
  onAckAlert,
  onJumpToLiveScreen,
}) => {
  const [filterMode, setFilterMode] = useState<AlertFilterMode>('open');
  const openCount = useMemo(() => alerts.filter((a) => !a.acknowledged).length, [alerts]);

  const visibleAlerts = useMemo(() => {
    const filtered = alerts.filter((a) => {
      if (filterMode === 'open') return !a.acknowledged;
      if (filterMode === 'critical') {
        return a.severity === 'CRITICAL' || a.type === 'SOS_EMERGENCY';
      }
      return true;
    });
    return filtered.slice(0, 200);
  }, [alerts, filterMode]);

  return (
    <aside className="flex h-full flex-col">
      <div className="border-b border-white/55 pb-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-rose-500" />
            <h2 className="font-display text-base font-extrabold text-[#241242]">Safety Alerts</h2>
          </div>
          <span className="font-mono-num text-xs font-bold text-rose-600">{openCount} open</span>
        </div>

        {/* Segmented Filter Track */}
        <div className="crystal-track mt-3 grid grid-cols-3 gap-1 rounded-2xl p-1">
          {(
            [
              { id: 'open', label: 'Open' },
              { id: 'critical', label: 'Critical' },
              { id: 'all', label: 'All' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`rounded-xl py-1.5 text-[11px] font-bold transition whitespace-nowrap ${
                filterMode === tab.id
                  ? 'crystal-btn-primary text-white'
                  : 'text-[#52357d] hover:text-[#241242]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
        {visibleAlerts.length === 0 ? (
          <div className="crystal-tile rounded-2xl p-6 text-center text-xs text-[#52357d]">
            No matching alerts right now. All monitored child channels look safe.
          </div>
        ) : (
          visibleAlerts.map((alert) => {
            const isSos = alert.type === 'SOS_EMERGENCY';
            const surfaceClass = alert.acknowledged
              ? 'crystal-tile opacity-70'
              : isSos || alert.severity === 'CRITICAL'
                ? 'crystal-chip-rose'
                : alert.severity === 'HIGH'
                  ? 'crystal-chip-amber'
                  : 'crystal-tile';

            return (
              <div key={alert.id} className={`group rounded-2xl p-3.5 transition ${surfaceClass}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {isSos ? (
                      <div className="airdroid-badge-rose flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
                        <Siren className="h-4 w-4" />
                      </div>
                    ) : (
                      <AppBrand3DIcon appName={alert.appName} size="sm" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-[#241242]">
                        {alert.childName}
                      </div>
                      <div className="font-mono-num truncate text-[10px] font-semibold text-[#52357d]">
                        {alert.appName} ·{' '}
                        <span
                          className={
                            isSos || alert.severity === 'CRITICAL'
                              ? 'text-rose-600'
                              : 'text-amber-700'
                          }
                        >
                          {isSos ? 'SOS' : alert.severity}
                        </span>
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-num shrink-0 text-[10px] text-[#6c4b9e]">
                    {new Date(alert.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-[#3b2069]">{alert.snippet}</p>

                {alert.matchedKeywords.length > 0 && (
                  <div className="mt-1.5 text-[10px] font-bold text-rose-600">
                    Matched: {alert.matchedKeywords.join(' · ')}
                  </div>
                )}

                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onJumpToLiveScreen(alert.deviceId)}
                    className="crystal-btn-primary inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-[11px] font-bold whitespace-nowrap"
                  >
                    <MonitorPlay className="h-3.5 w-3.5" />
                    Live Screen
                  </button>

                  {!alert.acknowledged && (
                    <button
                      type="button"
                      onClick={() => onAckAlert(alert.id)}
                      aria-label={`Acknowledge alert for ${alert.childName}`}
                      className="crystal-btn-ice inline-flex h-9 items-center justify-center gap-1 rounded-xl px-3 text-[11px] font-bold whitespace-nowrap"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      Ack
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
