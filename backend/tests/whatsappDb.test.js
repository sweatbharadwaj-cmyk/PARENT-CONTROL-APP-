import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { buildWhatsAppAuditDbBuffer } from '../whatsappDbBuilder.ts';

test('buildWhatsAppAuditDbBuffer generates a valid SQLite3 .db file with expected audit tables', () => {
  const fakeDevice = {
    id: 'DEV-001',
    childName: 'Aarav Sharma',
    age: 14,
    phone: '+91 98111 00001',
    deviceModel: 'Pixel 8a',
    groupId: 'GRP-1',
    groupName: 'Family Group',
    avatarUrl: '',
    pairingCode: '123456',
    paired: true,
    online: true,
    battery: 68,
    charging: false,
    networkType: '5G',
    lastSeenAt: Date.now(),
    lat: 28.6084,
    lng: 77.2025,
    accuracy: 2,
    locationLabel: 'Central Public School Campus',
    insideSafeZone: true,
    routeHistory: [],
    activeApp: 'WhatsApp',
    screenLocked: false,
    alarmRinging: false,
    castActive: false,
    dailyScreenTimeLimitMin: 180,
    screenTimeUsedMin: 65,
    apps: [],
    contacts: [
      {
        id: 'cnt-1',
        name: 'Mom',
        phone: '+91 98100 11001',
        trustStatus: 'trusted',
        lastContactedAt: Date.now(),
        category: 'Family',
        savedOnDevice: true,
        callCount: 10,
      },
    ],
    callLogs: [
      {
        id: 'call-1',
        phone: '+91 98100 11001',
        displayName: 'Mom',
        direction: 'INCOMING',
        durationSec: 95,
        timestamp: Date.now(),
        isUnsaved: false,
        locationLabel: 'School Gate',
      },
    ],
    webFilter: { safeSearchEnabled: true, blockedDomains: [] },
    riskScore: 40,
    unreadAlerts: 1,
  };

  const fakeAlerts = [
    {
      id: 'ALT-WA-1',
      deviceId: 'DEV-001',
      childName: 'Aarav Sharma',
      groupName: 'Family Group',
      type: 'KEYWORD_ALERT',
      severity: 'CRITICAL',
      appName: 'WhatsApp',
      sender: 'Unknown Peer',
      snippet: 'Meet near the drop point — cash only',
      matchedKeywords: ['drop point', 'cash only'],
      timestamp: Date.now(),
      acknowledged: false,
    },
  ];

  const buffer = buildWhatsAppAuditDbBuffer(fakeDevice, fakeAlerts);
  assert.equal(buffer.subarray(0, 15).toString('utf8'), 'SQLite format 3');

  const verifyPath = path.join(os.tmpdir(), `verify-wa-${Date.now()}.db`);
  fs.writeFileSync(verifyPath, buffer);
  try {
    const db = new DatabaseSync(verifyPath);
    const profiles = db.prepare('SELECT device_id, child_name FROM device_profile').all();
    assert.equal(profiles.length, 1);
    assert.equal(profiles[0].device_id, 'DEV-001');

    const logs = db.prepare('SELECT app_name, sender, severity FROM whatsapp_notification_logs').all();
    assert.equal(logs.length, 1);
    assert.equal(logs[0].app_name, 'WhatsApp');
    assert.equal(logs[0].severity, 'CRITICAL');

    const contacts = db.prepare('SELECT name FROM whatsapp_monitored_contacts').all();
    assert.equal(contacts.length, 1);

    const calls = db.prepare('SELECT display_name FROM whatsapp_related_calls').all();
    assert.equal(calls.length, 1);
    db.close();
  } finally {
    if (fs.existsSync(verifyPath)) fs.unlinkSync(verifyPath);
  }
});
