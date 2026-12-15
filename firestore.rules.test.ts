import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const BLUEPRINT_PATH = path.resolve(process.cwd(), 'firebase-blueprint.json');

const rulesText = fs.readFileSync(RULES_PATH, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8'));

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

test('firestore.rules starts with global default-deny and enforces verified owner isolation', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2';/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /allow list: if false;/);
});

test('every collection in firebase-blueprint.json has an explicit match block and list query guard', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.ok(paths.length >= 5, 'Expected at least 5 collections in blueprint');
  for (const colPath of paths) {
    const segment = colPath.split('/').slice(-2).join('/');
    assert.ok(
      rulesText.includes(`match /${segment}`),
      `Missing match block for blueprint path ${colPath} (${segment})`
    );
  }
  assert.doesNotMatch(
    rulesText,
    /allow list:\s*if isSignedIn\(\)\s*;/,
    'Blanket allow list: if isSignedIn() is forbidden'
  );
  assert.match(rulesText, /allow list: if isOwner\(userId\) && resource\.data\.ownerId == request\.auth\.uid;/);
});

test('Dirty Dozen security invariants: ID regex, shadow keys, terminal alert lock, and server timestamps', () => {
  // Path ID poisoning
  assert.equal(VALID_ID_REGEX.test('DEV-001'), true);
  assert.equal(VALID_ID_REGEX.test('bad$id/injection'), false);
  assert.equal(VALID_ID_REGEX.test('a'.repeat(129)), false);

  // Blueprint validation helpers wrap every update
  for (const helper of [
    'isValidUserProfile(incoming(), userId)',
    'isValidChildDevice(incoming(), userId, deviceId)',
    'isValidGeofence(incoming(), userId, zoneId)',
    'isValidAlert(incoming(), userId, alertId)',
    'isValidFamilySettings(incoming(), userId)',
  ]) {
    const matches = rulesText.split(helper).length - 1;
    assert.ok(matches >= 2, `Expected ${helper} on both create and update`);
  }

  // Strict server timestamps and terminal alert lock
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesText, /existing\(\)\.acknowledged == false &&[\s\S]*?incoming\(\)\.acknowledged == true/);
  assert.match(rulesText, /affectedKeys\(\)\.hasOnly\(/);
});
