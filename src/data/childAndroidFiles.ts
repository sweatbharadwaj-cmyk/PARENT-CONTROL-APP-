export interface AndroidSourceDoc {
  path: string;
  title: string;
  summary: string;
  code: string;
}

export const CHILD_ANDROID_DOCS: AndroidSourceDoc[] = [
  {
    path: 'child-android/app/src/main/AndroidManifest.xml',
    title: 'AndroidManifest.xml',
    summary: 'Foreground location & media projection types, NotificationListenerService, DeviceAdminReceiver, and boot recovery.',
    code: `<manifest package="com.guardianshield.child">
  <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
  <uses-permission android:name="android.permission.ACCESS_BACKGROUND_LOCATION" />
  <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
  <uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION" />
  <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION" />
  <uses-permission android:name="android.permission.PACKAGE_USAGE_STATS" />
  <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
  <uses-permission android:name="android.permission.READ_CONTACTS" />
  <uses-permission android:name="android.permission.READ_CALL_LOG" />
  <!-- Visible Services: GuardianForegroundService, GuardianNotificationListener, GuardianDeviceAdmin -->
</manifest>`,
  },
  {
    path: 'child-android/app/src/main/java/com/guardianshield/child/GuardianForegroundService.kt',
    title: 'GuardianForegroundService.kt',
    summary: 'Persistent notification ("Device Protected by GuardianShield"), PRIORITY_HIGH_ACCURACY GNSS (1m update threshold), and Socket.io ACK execution.',
    code: `class GuardianForegroundService : Service() {
  // Uses Priority.PRIORITY_HIGH_ACCURACY + 1m minUpdateDistanceMeters + REQUEST_GPS_PING
  // Emits live telemetry:update (6-decimal GNSS lat/lng, accuracy, battery, activeApp)
  // Listens for parent:command (LOCK_DEVICE, RING_ALARM, STOP_ALARM, BLOCK_APP, REQUEST_GPS_PING)
  // Invokes ack?.call(JSONObject().put("ok", true).put("status", "DEVICE_LOCKED"))
  // Runs foreground UsageStatsManager watcher -> launches AppBlockOverlayActivity
}`,
  },
  {
    path: 'child-android/app/src/main/java/com/guardianshield/child/GuardianNotificationListener.kt',
    title: 'GuardianNotificationListener.kt',
    summary: 'Reads WhatsApp, Instagram, Telegram & Snapchat notifications locally and uploads ONLY high-risk keyword hits.',
    code: `class GuardianNotificationListener : NotificationListenerService() {
  private val highRiskKeywords = listOf("package", "stash", "meetup", "drop point", "cash only", "smuggle")
  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    // Local scan only — non-matching private messages never leave the Android device
  }
}`,
  },
  {
    path: 'child-android/app/src/main/java/com/guardianshield/child/GuardianDeviceAdmin.kt',
    title: 'GuardianDeviceAdmin.kt',
    summary: 'Executes DevicePolicyManager.lockNow() and enforces Parent PIN verification before disabling or accessing Admin Area.',
    code: `class GuardianDeviceAdmin : DeviceAdminReceiver() {
  override fun onDisableRequested(context: Context, intent: Intent): CharSequence {
    return "Parent PIN verification is required in GuardianShield to disable device protection."
  }
}`,
  },
  {
    path: 'child-android/app/src/main/java/com/guardianshield/child/DataSyncWorker.kt',
    title: 'DataSyncWorker.kt',
    summary: 'WorkManager background sync every 15 minutes for contacts, call logs, and daily app usage summary.',
    code: `class DataSyncWorker(appContext: Context, params: WorkerParameters) : CoroutineWorker(appContext, params) {
  override suspend fun doWork(): Result {
    // Reads ContactsContract & CallLog.Calls + AppUsageTracker.collectDailyUsageSummary()
    // Syncs securely via POST /api/devices/{id}/sync-metadata with Bearer JWT
  }
}`,
  },
];
