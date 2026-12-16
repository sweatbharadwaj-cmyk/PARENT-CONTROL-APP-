export interface AndroidSourceDoc {
  path: string;
  title: string;
  summary: string;
  code: string;
}

export const CHILD_ANDROID_DOCS: AndroidSourceDoc[] = [
  {
    path: 'child-android/app/src/main/java/com/guardianshield/child/DeviceOwnerController.kt',
    title: 'DeviceOwnerController.kt (OwnDroid)',
    summary:
      'OwnDroid-inspired Android Device Owner controller: hide/suspend apps, block uninstall, disable camera/USB/calls/SMS & factory reset without root via ADB/Shizuku.',
    code: `package com.guardianshield.child

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.os.UserManager

/**
 * OwnDroid-grade Device Owner Controller (Non-root via ADB / Shizuku):
 * Provision once:
 * adb shell dpm set-device-owner com.guardianshield.child/.GuardianDeviceAdmin
 */
class DeviceOwnerController(private val context: Context) {
  private val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
  private val admin = ComponentName(context, GuardianDeviceAdmin::class.java)

  fun isDeviceOwner(): Boolean = dpm.isDeviceOwnerApp(context.packageName)

  fun setAppHidden(packageName: String, hidden: Boolean) {
    if (!isDeviceOwner()) return
    dpm.setApplicationHidden(admin, packageName, hidden)
  }

  fun setAppSuspended(packageName: String, suspended: Boolean) {
    if (!isDeviceOwner()) return
    dpm.setPackagesSuspended(admin, arrayOf(packageName), suspended)
  }

  fun setUninstallBlocked(packageName: String, blocked: Boolean) {
    if (!isDeviceOwner()) return
    dpm.setUninstallBlocked(admin, packageName, blocked)
    toggleRestriction(UserManager.DISALLOW_UNINSTALL_APPS, blocked)
    toggleRestriction(UserManager.DISALLOW_APPS_CONTROL, blocked)
  }

  fun applyHardwareRestrictions(
    disableCamera: Boolean,
    disableUsb: Boolean,
    disableCalls: Boolean,
    disableSms: Boolean,
    disableFactoryReset: Boolean,
    disableSafeBoot: Boolean,
    uninstallBlocked: Boolean = true
  ) {
    if (!isDeviceOwner()) return
    dpm.setCameraDisabled(admin, disableCamera)
    toggleRestriction(UserManager.DISALLOW_USB_FILE_TRANSFER, disableUsb)
    toggleRestriction(UserManager.DISALLOW_OUTGOING_CALLS, disableCalls)
    toggleRestriction(UserManager.DISALLOW_SMS, disableSms)
    toggleRestriction(UserManager.DISALLOW_FACTORY_RESET, disableFactoryReset)
    toggleRestriction(UserManager.DISALLOW_SAFE_BOOT, disableSafeBoot)
    setUninstallBlocked(context.packageName, uninstallBlocked)
  }

  private fun toggleRestriction(key: String, enabled: Boolean) {
    if (enabled) dpm.addUserRestriction(admin, key)
    else dpm.clearUserRestriction(admin, key)
  }
}`,
  },
  {
    path: 'child-android/app/src/main/java/com/guardianshield/child/LocalDnsVpnService.kt',
    title: 'LocalDnsVpnService.kt (Acutis VPN)',
    summary:
      'On-device VpnService intercepting UDP/53 DNS queries locally, sinkholing blocked/adult/social/gaming domains to 0.0.0.0, and forwarding allowed queries via protected socket.',
    code: `class LocalDnsVpnService : VpnService() {
  // Establishes 10.111.222.1/32 TUN interface with virtual DNS 10.111.222.2
  // Reads IPv4 UDP/53 packets, extracts QNAME, checks shouldSinkhole(domain)
  // Replies 0.0.0.0 for blocked queries & forwards allowed queries over protect(DatagramSocket) -> 1.1.1.1
}`,
  },
  {
    path: 'child-android/app/src/main/java/com/guardianshield/child/ScreenTimeKioskGuard.kt',
    title: 'ScreenTimeKioskGuard.kt (CST)',
    summary:
      'Child Screen Time (CST) guard: requests transient AudioFocus to auto-pause background YouTube/Spotify/Reels playback and engages LockTask Mode on blocked apps.',
    code: `class ScreenTimeKioskGuard(private val context: Context) {
  fun autoPauseBackgroundMedia() { /* Requests AudioFocusRequest AUDIOFOCUS_GAIN_TRANSIENT */ }
  fun engageKioskBlock(activity: Activity) {
    autoPauseBackgroundMedia()
    if (dpm.isDeviceOwnerApp(context.packageName) || dpm.isLockTaskPermitted(context.packageName)) {
      activity.startLockTask()
    }
  }
}`,
  },
  {
    path: 'child-android/app/src/main/java/com/guardianshield/child/GuardianForegroundService.kt',
    title: 'GuardianForegroundService.kt (KidSafe)',
    summary:
      'Persistent foreground telemetry & command engine: live GNSS GPS + speedKmh, UsageStats appUsage reporting, LocalDnsVpnService policy sync, and Socket.IO remote lock/ring.',
    code: `class GuardianForegroundService : Service() {
  // Uses Priority.PRIORITY_HIGH_ACCURACY + 1m minUpdateDistanceMeters + REQUEST_GPS_PING
  // Emits telemetry:update (lat, lng, accuracy, speedKmh, battery, activeApp, appUsage[])
  // Syncs device:restrictions -> StealthLauncherHelper, LocalDnsVpnService, ScreenTimeKioskGuard, DeviceOwnerController
}`,
  },
  {
    path: 'child-android/app/src/main/AndroidManifest.xml',
    title: 'AndroidManifest.xml',
    summary:
      'Foreground location & media projection types, LocalDnsVpnService (BIND_VPN_SERVICE), NotificationListenerService, DeviceAdminReceiver, Call/SMS & boot recovery.',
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
  <uses-permission android:name="android.permission.READ_SMS" />
  <uses-permission android:name="android.permission.BIND_VPN_SERVICE" />
</manifest>`,
  },
  {
    path: 'child-android/app/src/main/java/com/guardianshield/child/StealthLauncherHelper.kt',
    title: 'StealthLauncherHelper.kt (App Hide)',
    summary:
      'Hides launcher alias icon from drawer while locking uninstall and reopening via secret dialer *#*#2468#*#*.',
    code: `object StealthLauncherHelper {
  fun setAppIconHidden(context: Context, hide: Boolean) {
    val launcherAlias = ComponentName(context, "com.guardianshield.child.LauncherAlias")
    val state = if (hide) PackageManager.COMPONENT_ENABLED_STATE_DISABLED
                else PackageManager.COMPONENT_ENABLED_STATE_ENABLED
    context.packageManager.setComponentEnabledSetting(
      launcherAlias, state, PackageManager.DONT_KILL_APP
    )
  }
}`,
  },
  {
    path: 'child-android/app/src/main/java/com/guardianshield/child/GuardianDeviceAdmin.kt',
    title: 'GuardianDeviceAdmin.kt (PIN Uninstall Lock)',
    summary:
      'Intercepts Device Admin deactivation & Settings uninstall attempts on Android until the Parent Admin PIN is verified.',
    code: `class GuardianDeviceAdmin : DeviceAdminReceiver() {
  override fun onDisableRequested(context: Context, intent: Intent): CharSequence {
    val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    dpm.lockNow()
    return "Control+ protection active: Enter Parent Admin PIN inside Control+ before uninstalling."
  }
}`,
  },
];
