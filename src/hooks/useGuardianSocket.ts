import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  CommandAckResponse,
  ContactTrustStatus,
  FleetDevice,
  FleetStatePayload,
  NotificationAlert,
  ParentCommandType,
  ParentUser,
} from '../shared/types';

export interface ToastNotice {
  id: string;
  title: string;
  tone: 'success' | 'warning' | 'danger' | 'info';
}

export function useGuardianSocket(role: 'parent' | 'child', activeChildId: string) {
  const [user, setUser] = useState<ParentUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [fleet, setFleet] = useState<FleetStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);
  const [mirrorFrames, setMirrorFrames] = useState<Record<string, { frameUrl: string; activeApp: string; timestamp: number }>>({});
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const socketRef = useRef<Socket | null>(null);

  const pushToast = useCallback((title: string, tone: ToastNotice['tone'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ id, title, tone }, ...prev].slice(0, 4));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshFleet = useCallback(async () => {
    try {
      const res = await fetch('/api/fleet');
      const data = await res.json();
      if (data?.ok && data.state) {
        setFleet(data.state);
      }
    } catch {
      pushToast('Unable to reach GuardianShield server', 'danger');
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  // Initial load + URL ?autostart=1 support for seamless verification
  useEffect(() => {
    refreshFleet();
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' || params.get('mode') === 'child') {
      fetch('/api/auth/google-demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'demo' }),
      })
        .then((r) => r.json())
        .then((d) => {
          if (d?.ok && d.user && d.token) {
            setUser(d.user);
            setAuthToken(d.token);
          }
        })
        .catch(() => {});
    }
  }, [refreshFleet]);

  // Socket.io connection
  useEffect(() => {
    const socket = io({
      transports: ['websocket', 'polling'],
      auth: {
        role,
        deviceId: role === 'child' ? activeChildId : undefined,
        token: authToken || undefined,
      },
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketConnected(true);
      if (role === 'child') {
        socket.emit('child:join', { deviceId: activeChildId });
      } else {
        socket.emit('parent:join');
      }
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('fleet:sync', (nextState: FleetStatePayload) => {
      setFleet(nextState);
    });

    socket.on('device:updated', (payload: { device: FleetDevice; quadSlots?: string[] }) => {
      setFleet((prev) => {
        if (!prev) return prev;
        const exists = prev.devices.some((d) => d.id === payload.device.id);
        const devices = exists
          ? prev.devices.map((d) => (d.id === payload.device.id ? payload.device : d))
          : [payload.device, ...prev.devices];
        return {
          ...prev,
          devices,
          quadSlots: payload.quadSlots || prev.quadSlots,
        };
      });
    });

    socket.on('telemetry:broadcast', (telemetry: Partial<FleetDevice> & { deviceId: string }) => {
      setFleet((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          devices: prev.devices.map((d) =>
            d.id === telemetry.deviceId ? { ...d, ...telemetry } : d
          ),
        };
      });
    });

    socket.on('alert:new', (alert: NotificationAlert) => {
      setFleet((prev) => {
        if (!prev) return prev;
        if (prev.alerts.some((a) => a.id === alert.id)) return prev;
        return {
          ...prev,
          alerts: [alert, ...prev.alerts].slice(0, 120),
          devices: prev.devices.map((d) =>
            d.id === alert.deviceId ? { ...d, unreadAlerts: d.unreadAlerts + 1 } : d
          ),
        };
      });
      pushToast(`${alert.childName}: ${alert.snippet}`, alert.severity === 'CRITICAL' ? 'danger' : 'warning');
    });

    socket.on(
      'mirror:frame',
      (payload: { deviceId: string; frameUrl: string; activeApp: string; timestamp: number }) => {
        setMirrorFrames((prev) => ({
          ...prev,
          [payload.deviceId]: {
            frameUrl: payload.frameUrl,
            activeApp: payload.activeApp,
            timestamp: payload.timestamp,
          },
        }));
      }
    );

    socket.on(
      'parent:command',
      (
        payload: { deviceId: string; command: ParentCommandType; packageName?: string; blocked?: boolean },
        ack?: (res: CommandAckResponse) => void
      ) => {
        if (typeof ack === 'function') {
          ack({
            ok: true,
            deviceId: payload.deviceId,
            command: payload.command,
            status: `CLIENT_ACK_${payload.command}`,
            executedAt: Date.now(),
          });
        }
      }
    );

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [role, activeChildId, authToken, pushToast]);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || 'Login failed');
    setUser(data.user);
    setAuthToken(data.token);
    return data.user as ParentUser;
  }, []);

  const registerWithEmail = useCallback(async (name: string, email: string, password: string) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || 'Registration failed');
    setUser(data.user);
    setAuthToken(data.token);
    return data.user as ParentUser;
  }, []);

  const loginWithGoogleOrDemo = useCallback(async (provider: 'google' | 'demo') => {
    const res = await fetch('/api/auth/google-demo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || 'Sign-in failed');
    setUser(data.user);
    setAuthToken(data.token);
    return data.user as ParentUser;
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setAuthToken(null);
  }, []);

  const sendCommandWithAck = useCallback(
    async (
      deviceId: string,
      command: ParentCommandType,
      extra?: { packageName?: string; blocked?: boolean }
    ): Promise<CommandAckResponse> => {
      const socket = socketRef.current;
      if (socket && socket.connected) {
        const res = await new Promise<CommandAckResponse>((resolve) => {
          const timer = setTimeout(() => {
            resolve({
              ok: false,
              deviceId,
              command,
              status: 'ACK_TIMEOUT',
              executedAt: Date.now(),
              error: 'Timeout waiting for ACK',
            });
          }, 4000);

          socket.emit(
            'parent:command',
            { deviceId, command, ...extra },
            (ack: CommandAckResponse) => {
              clearTimeout(timer);
              resolve(ack);
            }
          );
        });
        if (res.ok) {
          pushToast(`ACK: ${res.status} (${deviceId})`, 'success');
          return res;
        }
      }

      const httpRes = await fetch(`/api/devices/${deviceId}/command`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command, ...extra }),
      });
      const json = (await httpRes.json()) as CommandAckResponse;
      if (json.ok) {
        pushToast(`ACK: ${json.status} (${deviceId})`, 'success');
      } else {
        pushToast(json.error || 'Command failed', 'danger');
      }
      return json;
    },
    [pushToast]
  );

  const emitTelemetry = useCallback(
    (payload: {
      deviceId: string;
      battery?: number;
      charging?: boolean;
      networkType?: FleetDevice['networkType'];
      lat?: number;
      lng?: number;
      accuracy?: number;
      activeApp?: string;
      locationLabel?: string;
    }) => {
      socketRef.current?.emit('telemetry:update', payload);
    },
    []
  );

  const emitMirrorFrame = useCallback((deviceId: string, frameUrl: string, activeApp: string) => {
    socketRef.current?.emit('mirror:frame', {
      deviceId,
      frameUrl,
      activeApp,
      timestamp: Date.now(),
    });
  }, []);

  const pairDevice = useCallback(
    async (payload: { code: string; childName: string; phone: string; deviceModel: string }) => {
      const res = await fetch('/api/fleet/pair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Pairing failed');
      await refreshFleet();
      pushToast(`Paired ${data.device.childName} (${data.device.id})`, 'success');
      return data.device as FleetDevice;
    },
    [pushToast, refreshFleet]
  );

  const bulkAction = useCallback(
    async (payload: { deviceIds: string[]; action: string; packageName?: string; groupId?: string }) => {
      const res = await fetch('/api/fleet/bulk-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Bulk action failed');
      pushToast(`Applied ${payload.action} to ${data.updatedCount} devices`, 'success');
      return data;
    },
    [pushToast]
  );

  const toggleAppRule = useCallback(
    async (deviceId: string, appId: string, patch: { blocked?: boolean; dailyLimitMinutes?: number }) => {
      const res = await fetch(`/api/devices/${deviceId}/apps/${appId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (data.ok) {
        pushToast(
          patch.blocked !== undefined
            ? `${patch.blocked ? 'Blocked' : 'Unblocked'} app policy updated`
            : 'Daily screen time limit saved',
          'info'
        );
      }
    },
    [pushToast]
  );

  const updateWebFilter = useCallback(
    async (deviceId: string, patch: { safeSearchEnabled?: boolean; addDomain?: string; removeDomain?: string }) => {
      await fetch(`/api/devices/${deviceId}/web-filter`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      pushToast('Web safety policy updated', 'info');
    },
    [pushToast]
  );

  const updateContactTrust = useCallback(
    async (deviceId: string, contactId: string, trustStatus: ContactTrustStatus) => {
      await fetch(`/api/devices/${deviceId}/contacts/${contactId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trustStatus }),
      });
      pushToast(`Contact marked as ${trustStatus}`, 'info');
    },
    [pushToast]
  );

  const addContactRecord = useCallback(
    async (
      deviceId: string,
      payload: {
        name: string;
        phone: string;
        trustStatus?: ContactTrustStatus;
        category?: string;
        savedOnDevice?: boolean;
        riskNote?: string;
      }
    ) => {
      const res = await fetch(`/api/devices/${deviceId}/contacts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Unable to add contact');
      pushToast(`Contact ${payload.name} synced to ${deviceId}`, 'success');
      return data;
    },
    [pushToast]
  );

  const syncDeviceMetadata = useCallback(
    async (
      deviceId: string,
      payload: {
        contacts?: Array<{ name: string; phone: string }>;
        callLogs?: Array<{
          phone: string;
          displayName?: string;
          direction?: string;
          durationSec?: number;
          isUnsaved?: boolean;
          locationLabel?: string;
        }>;
      }
    ) => {
      const res = await fetch(`/api/devices/${deviceId}/sync-metadata`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.ok) {
        pushToast(`Synced ${data.syncedContacts} contacts & ${data.syncedCalls} calls`, 'success');
      }
      return data;
    },
    [pushToast]
  );

  const syncWhatsAppAudit = useCallback(
    async (deviceId: string) => {
      const res = await fetch(`/api/devices/${deviceId}/whatsapp-sync`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'WhatsApp sync failed');
      pushToast(`Synced ${data.totalWhatsAppAuditRows} monitored WhatsApp audit rows`, 'success');
      return data;
    },
    [pushToast]
  );

  const downloadWhatsAppAuditDb = useCallback(
    async (deviceId: string, childName: string, mode: 'download' | 'share' = 'download') => {
      const res = await fetch(`/api/devices/${deviceId}/whatsapp-audit.db`);
      if (!res.ok) throw new Error('Unable to export WhatsApp audit .db');
      const blob = await res.blob();
      const safeName = childName.replace(/[^a-zA-Z0-9_-]+/g, '_');
      const fileName = `GuardianShield-${deviceId}-${safeName}-whatsapp-audit.db`;

      if (mode === 'share' && typeof navigator !== 'undefined' && 'share' in navigator) {
        try {
          const file = new File([blob], fileName, { type: 'application/x-sqlite3' });
          if (!navigator.canShare || navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `${childName} — WhatsApp Audit DB`,
              text: 'GuardianShield Monitored WhatsApp Notification & Contact SQLite Database (.db)',
              files: [file],
            });
            pushToast(`Sent ${fileName} via Share Sheet`, 'success');
            return;
          }
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') return;
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      pushToast(`Downloaded ${fileName}`, 'success');
    },
    [pushToast]
  );

  const addGeofence = useCallback(
    async (payload: { name: string; lat: number; lng: number; radiusMeters: number; type: 'SAFE' | 'RESTRICTED'; groupId: string }) => {
      const res = await fetch('/api/geofences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Failed to add zone');
      pushToast(`Geofence "${payload.name}" added`, 'success');
    },
    [pushToast]
  );

  const deleteGeofence = useCallback(
    async (zoneId: string) => {
      await fetch(`/api/geofences/${zoneId}`, { method: 'DELETE' });
      pushToast('Geofence removed', 'info');
    },
    [pushToast]
  );

  const ackAlert = useCallback(async (alertId: string) => {
    await fetch(`/api/alerts/${alertId}/ack`, { method: 'PATCH' });
  }, []);

  const ingestAlert = useCallback(
    async (payload: { deviceId: string; appName: string; sender: string; snippet: string }) => {
      const res = await fetch('/api/alerts/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Failed to ingest alert');
      return data;
    },
    []
  );

  const updateQuadSlots = useCallback(async (quadSlots: string[]) => {
    await fetch('/api/quad-slots', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quadSlots }),
    });
  }, []);

  const saveSnapshot = useCallback(
    async (deviceId: string, dataUrl: string) => {
      const res = await fetch('/api/snapshots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId, dataUrl }),
      });
      if (res.ok) pushToast('Live screenshot saved to Snapshot Vault', 'success');
    },
    [pushToast]
  );

  const resetFleet = useCallback(async () => {
    await fetch('/api/reset', { method: 'POST' });
    pushToast('Fleet reset to 120 baseline devices', 'info');
  }, [pushToast]);

  return {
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
    syncWhatsAppAudit,
    downloadWhatsAppAuditDb,
    addGeofence,
    deleteGeofence,
    ackAlert,
    ingestAlert,
    updateQuadSlots,
    saveSnapshot,
    resetFleet,
  };
}
