import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_control_123";
const BOB_UID = "bob_control_456";

const [emulatorHost, emulatorPortStr] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

function buildDevicePayload(uid, deviceId, ts) {
  return {
    id: deviceId,
    ownerId: uid,
    profileName: "Rohan Sharma",
    phone: "+91 98114 22019",
    deviceModel: "Pixel 8a 5G",
    groupId: "grp-primary",
    groupName: "Primary Fleet",
    online: true,
    battery: 82,
    charging: false,
    networkType: "5G",
    activeApp: "WhatsApp",
    screenLocked: false,
    alarmRinging: false,
    ambientAudioActive: false,
    activeMode: "NORMAL",
    dailyScreenTimeLimitMin: 240,
    lat: 28.6139,
    lng: 77.209,
    accuracy: 4,
    speedKmh: 18.4,
    locationLabel: "Connaught Place",
    insideSafeZone: true,
    restrictions: { uninstallBlocked: true },
    webFilter: { safeSearchEnabled: true, blockedDomains: [] },
    apps: [{ id: "app-wa", appName: "WhatsApp", blocked: false }],
    contacts: [{ id: "ct-1", name: "Home Office", phone: "+91 98110 10021" }],
    callLogs: [{ id: "cl-1", phone: "+91 98110 10021", direction: "INCOMING" }],
    routeHistory: [{ lat: 28.6139, lng: 77.209, label: "Start" }],
    createdAt: ts,
    updatedAt: ts,
  };
}

test("Unauthenticated user cannot read or write any Control+ collections", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const ts = new Date(Date.now() - 1000);

  await assertFails(unauthDb.collection("users").doc(ALICE_UID).get());
  await assertFails(unauthDb.collection("users").doc(ALICE_UID).collection("devices").get());
  await assertFails(
    unauthDb.collection("users").doc(ALICE_UID).set({
      uid: ALICE_UID,
      name: "Unauth",
      email: "unauth@example.com",
      createdAt: ts,
      updatedAt: ts,
    })
  );
});

test("Authenticated owner: profile, devices, movement updates, contacts, geofences, alerts, and settings succeed", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const created = new Date(Date.now() - 5000);
  const updated = new Date(Date.now() - 1000);

  // 1. User profile create + update
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).set({
      uid: ALICE_UID,
      name: "Alice Admin",
      email: "alice@gmail.com",
      createdAt: created,
      updatedAt: created,
    })
  );

  // 2. Device create + list (mirrors Kotlin repository observeDevices)
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("devices")
      .doc("dev-alpha-01")
      .set(buildDevicePayload(ALICE_UID, "dev-alpha-01", created))
  );
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("devices").get()
  );

  // 3. Remote command partial update
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("devices").doc("dev-alpha-01").update({
      screenLocked: true,
      alarmRinging: false,
      ambientAudioActive: false,
      activeMode: "LOCKDOWN",
      apps: [{ id: "app-wa", appName: "WhatsApp", blocked: true }],
      updatedAt: updated,
    })
  );

  // 4. Real-time movement partial update
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("devices").doc("dev-alpha-01").update({
      online: true,
      lat: 28.6152,
      lng: 77.211,
      accuracy: 4,
      speedKmh: 24.5,
      locationLabel: "Janpath Circle",
      insideSafeZone: true,
      routeHistory: [{ lat: 28.6152, lng: 77.211, label: "Janpath Circle" }],
      updatedAt: updated,
    })
  );

  // 5. Contacts & call logs partial update
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("devices").doc("dev-alpha-01").update({
      contacts: [{ id: "ct-99", name: "New Contact", phone: "+91 99999 00001" }],
      callLogs: [{ id: "cl-99", phone: "+91 99999 00001", direction: "OUTGOING" }],
      updatedAt: updated,
    })
  );

  // 6. Geofence create + toggle + list
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("geofences").doc("zone-1").set({
      id: "zone-1",
      ownerId: ALICE_UID,
      name: "Central Hub",
      lat: 28.6139,
      lng: 77.209,
      radiusMeters: 500,
      type: "SAFE",
      groupId: "ALL",
      active: true,
      createdAt: created,
      updatedAt: created,
    })
  );
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("geofences").doc("zone-1").update({
      active: false,
      updatedAt: updated,
    })
  );
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("geofences").get()
  );

  // 7. Alert create + acknowledge
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("alerts").doc("alrt-1").set({
      id: "alrt-1",
      ownerId: ALICE_UID,
      deviceId: "dev-alpha-01",
      profileName: "Rohan Sharma",
      appName: "WhatsApp",
      sender: "+91 99104 88321",
      snippet: "Unsaved contact activity detected",
      category: "KEYWORD",
      severity: "HIGH",
      acknowledged: false,
      createdAt: created,
      updatedAt: created,
    })
  );
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("alerts").doc("alrt-1").update({
      acknowledged: true,
      updatedAt: updated,
    })
  );

  // 8. Control settings create + update
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("settings").doc("control").set({
      ownerId: ALICE_UID,
      customKeywords: ["otp", "secret"],
      quadSlots: ["dev-alpha-01"],
      createdAt: created,
      updatedAt: created,
    })
  );
});

test("Cross-user isolation and invalid schema/timestamp/immutable mutations are rejected", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const created = new Date(Date.now() - 5000);
  const futureTs = new Date(Date.now() + 60000);

  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).set({
      uid: ALICE_UID,
      name: "Alice",
      email: "alice@gmail.com",
      createdAt: created,
      updatedAt: created,
    })
  );
  await assertSucceeds(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("devices")
      .doc("dev-alpha-01")
      .set(buildDevicePayload(ALICE_UID, "dev-alpha-01", created))
  );

  // Bob cannot read or mutate Alice's profile or devices
  await assertFails(bobDb.collection("users").doc(ALICE_UID).get());
  await assertFails(bobDb.collection("users").doc(ALICE_UID).collection("devices").get());
  await assertFails(
    bobDb.collection("users").doc(ALICE_UID).collection("devices").doc("dev-alpha-01").update({
      screenLocked: true,
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Reject future tampered timestamp
  await assertFails(
    aliceDb
      .collection("users")
      .doc(ALICE_UID)
      .collection("devices")
      .doc("dev-future")
      .set(buildDevicePayload(ALICE_UID, "dev-future", futureTs))
  );

  // Reject invalid activeMode (e.g. removed STUDY_MODE or BEDTIME)
  const badMode = buildDevicePayload(ALICE_UID, "dev-badmode", created);
  badMode.activeMode = "STUDY_MODE";
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).collection("devices").doc("dev-badmode").set(badMode)
  );

  // Reject shadow/ghost field injection
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).collection("devices").doc("dev-alpha-01").update({
      screenLocked: true,
      isAdmin: true,
      updatedAt: new Date(Date.now() - 1000),
    })
  );
});
