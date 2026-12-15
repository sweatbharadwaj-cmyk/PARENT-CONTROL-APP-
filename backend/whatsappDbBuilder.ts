import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { FleetDevice, NotificationAlert } from '../src/shared/types.ts';

export function buildWhatsAppAuditDbBuffer(
  device: FleetDevice,
  alerts: NotificationAlert[]
): Buffer {
  const tmpFile = path.join(
    os.tmpdir(),
    `gs-wa-audit-${device.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.db`
  );

  const db = new DatabaseSync(tmpFile);
  try {
    db.exec(`
      CREATE TABLE device_profile (
        device_id TEXT PRIMARY KEY,
        child_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        device_model TEXT NOT NULL,
        battery INTEGER NOT NULL,
        location_label TEXT NOT NULL,
        lat REAL NOT NULL,
        lng REAL NOT NULL,
        exported_at TEXT NOT NULL,
        source_note TEXT NOT NULL
      );

      CREATE TABLE whatsapp_notification_logs (
        id TEXT PRIMARY KEY,
        device_id TEXT NOT NULL,
        app_name TEXT NOT NULL,
        sender TEXT NOT NULL,
        message_snippet TEXT NOT NULL,
        severity TEXT NOT NULL,
        matched_keywords TEXT NOT NULL,
        location_label TEXT NOT NULL,
        captured_at TEXT NOT NULL,
        acknowledged INTEGER NOT NULL
      );

      CREATE TABLE whatsapp_monitored_contacts (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        trust_status TEXT NOT NULL,
        category TEXT NOT NULL,
        call_count INTEGER NOT NULL,
        saved_on_device INTEGER NOT NULL,
        risk_note TEXT
      );

      CREATE TABLE whatsapp_related_calls (
        id TEXT PRIMARY KEY,
        phone TEXT NOT NULL,
        display_name TEXT NOT NULL,
        direction TEXT NOT NULL,
        duration_sec INTEGER NOT NULL,
        location_label TEXT NOT NULL,
        captured_at TEXT NOT NULL
      );
    `);

    const insertProfile = db.prepare(`
      INSERT INTO device_profile (
        device_id, child_name, phone, device_model, battery,
        location_label, lat, lng, exported_at, source_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertProfile.run(
      device.id,
      device.childName,
      device.phone,
      device.deviceModel,
      device.battery,
      device.locationLabel,
      device.lat,
      device.lng,
      new Date().toISOString(),
      'GuardianShield NotificationListenerService & Safety Audit Export (SQLite3 .db)'
    );

    const waAlerts = alerts.filter(
      (a) =>
        a.deviceId === device.id &&
        (a.appName.toLowerCase().includes('whatsapp') ||
          a.appName.toLowerCase().includes('telegram') ||
          a.appName.toLowerCase().includes('snapchat'))
    );

    const insertAlert = db.prepare(`
      INSERT OR REPLACE INTO whatsapp_notification_logs (
        id, device_id, app_name, sender, message_snippet,
        severity, matched_keywords, location_label, captured_at, acknowledged
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    if (waAlerts.length > 0) {
      for (const a of waAlerts) {
        insertAlert.run(
          a.id,
          a.deviceId,
          a.appName,
          a.sender,
          a.snippet,
          a.severity,
          a.matchedKeywords.join(', '),
          device.locationLabel,
          new Date(a.timestamp).toISOString(),
          a.acknowledged ? 1 : 0
        );
      }
    } else {
      insertAlert.run(
        `WA-AUDIT-${device.id}`,
        device.id,
        'WhatsApp',
        'GuardianShield Listener',
        'NotificationListenerService active · 0 flagged WhatsApp alerts on this device yet.',
        'LOW',
        'none',
        device.locationLabel,
        new Date().toISOString(),
        1
      );
    }

    const insertContact = db.prepare(`
      INSERT OR REPLACE INTO whatsapp_monitored_contacts (
        id, name, phone, trust_status, category, call_count, saved_on_device, risk_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of device.contacts) {
      insertContact.run(
        c.id,
        c.name,
        c.phone,
        c.trustStatus,
        c.category || 'General',
        c.callCount || 1,
        c.savedOnDevice === false ? 0 : 1,
        c.riskNote || null
      );
    }

    const insertCall = db.prepare(`
      INSERT OR REPLACE INTO whatsapp_related_calls (
        id, phone, display_name, direction, duration_sec, location_label, captured_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const call of device.callLogs) {
      insertCall.run(
        call.id,
        call.phone,
        call.displayName,
        call.direction,
        call.durationSec,
        call.locationLabel || device.locationLabel,
        new Date(call.timestamp).toISOString()
      );
    }

    db.close();
    return fs.readFileSync(tmpFile);
  } finally {
    try {
      db.close();
    } catch {
      // already closed
    }
    if (fs.existsSync(tmpFile)) {
      fs.unlinkSync(tmpFile);
    }
  }
}
