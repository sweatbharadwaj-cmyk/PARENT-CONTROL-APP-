import React from 'react';
import { CheckCircle2, MonitorPlay, ShieldAlert } from 'lucide-react';
import type { NotificationAlert } from '../shared/types';
import { AppBrand3DIcon } from './AppBrand3DIcon';

interface AlertFeedSidebarProps {
  alerts: NotificationAlert[];
  onAckAlert: (alertId: string) => void;
  onJumpToLiveScreen: (deviceId: string) => void;
}

export const AlertFeedSidebar: React.FC<AlertFeedSidebarProps> = ({
  alerts,
  onAckAlert,
  onJumpToLiveScreen,
}) => {
  const unackCount = alerts.filter((a) => !a.acknowledged).length;

  return (
    <aside className="crystal-panel flex h-full flex-col rounded-3xl p-4">
      <div className="flex items-center justify-between border-b border-sky-200/70 pb-3">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-rose-600" />
          <h3 className="font-display text-sm font-bold text-slate-900">Live Safety Alert Feed</h3>
        </div>
        <span className="font-mono-num crystal-chip-rose rounded-lg px-2 py-0.5 text-[11px] font-bold">
          {unackCount} open
        </span>
      </div>

      <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
        {alerts.slice(0, 18).map((alert) => {
          const isCritical = alert.severity === 'CRITICAL';
          return (
            <div
              key={alert.id}
              className={`group rounded-2xl border p-3 transition ${
                alert.acknowledged
                  ? 'border-sky-100 bg-white/55 opacity-65'
                  : isCritical
                    ? 'crystal-chip-rose'
                    : 'crystal-chip-amber'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <AppBrand3DIcon appName={alert.appName} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-bold text-slate-900">
                        {alert.childName}
                      </span>
                      <span className="font-mono-num text-[10px] text-slate-500">
                        {alert.deviceId}
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-slate-600">
                      {alert.appName} · {alert.severity}
                    </p>
                  </div>
                </div>
                <span className="font-mono-num shrink-0 text-[10px] text-slate-500">
                  {new Date(alert.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-slate-700">{alert.snippet}</p>

              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onJumpToLiveScreen(alert.deviceId)}
                  aria-label={`Jump to live screen for ${alert.childName}`}
                  className="crystal-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap"
                >
                  <MonitorPlay className="h-3 w-3" />
                  Jump to Screen
                </button>
                {!alert.acknowledged && (
                  <button
                    type="button"
                    onClick={() => onAckAlert(alert.id)}
                    aria-label={`Acknowledge alert ${alert.id}`}
                    className="crystal-btn-ice inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold"
                  >
                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                    Ack
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
