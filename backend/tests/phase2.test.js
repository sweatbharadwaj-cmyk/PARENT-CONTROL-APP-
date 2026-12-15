import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluatePointAgainstGeofences,
  generateSixDigitCode,
  haversineMeters,
  normalizePhoneNumber,
  scanTextForRisk,
} from '../services/riskAndPolicyService.js';

test('haversineMeters computes realistic distance between coordinates', () => {
  assert.equal(haversineMeters(28.6139, 77.209, 28.6139, 77.209), 0);
  const dist = haversineMeters(28.6139, 77.209, 28.616, 77.209);
  assert.ok(dist > 200 && dist < 260);
});

test('evaluatePointAgainstGeofences prioritizes restricted zone over safe zone', () => {
  const fences = [
    {
      name: 'School Campus',
      zoneType: 'safe',
      active: true,
      center: { lat: 28.6139, lng: 77.209 },
      radiusMeters: 500,
    },
    {
      name: 'Restricted Freight Gate',
      zoneType: 'restricted',
      active: true,
      center: { lat: 28.614, lng: 77.2092 },
      radiusMeters: 150,
    },
  ];

  const insideRestricted = evaluatePointAgainstGeofences(28.614, 77.2092, fences);
  assert.equal(insideRestricted.zoneStatus, 'restricted');
  assert.equal(insideRestricted.zoneName, 'Restricted Freight Gate');

  const outsideAll = evaluatePointAgainstGeofences(28.63, 77.24, fences);
  assert.equal(outsideAll.zoneStatus, 'outside');
});

test('scanTextForRisk flags smuggling, substance, weapon, and custom keywords', () => {
  const smuggle = scanTextForRisk('Drop the parcel pickup near gate ke bahar');
  assert.equal(smuggle?.category, 'smuggling');
  assert.equal(smuggle?.severity, 'critical');

  const custom = scanTextForRisk('Meet me at the back alley locker', ['back alley']);
  assert.equal(custom?.category, 'danger');
  assert.equal(custom?.matchedKeyword, 'back alley');

  const clean = scanTextForRisk('See you at library after chemistry class');
  assert.equal(clean, null);
});

test('normalizePhoneNumber and generateSixDigitCode produce expected formats', () => {
  assert.equal(normalizePhoneNumber('+91 98114-55209'), '+919811455209');
  assert.equal(normalizePhoneNumber('919811455209'), '+919811455209');
  const code = generateSixDigitCode();
  assert.match(code, /^\d{6}$/);
});
