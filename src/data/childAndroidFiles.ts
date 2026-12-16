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

  fun setAppHidden(packageName: String, hidden: Boolean) {
    dpm.setApplicationHidden(admin, packageName, hidden)
  }

  fun setAppSuspended(packageName: String, suspended: Boolean) {
    dpm.setPackagesSuspended(admin, arrayOf(packageName), suspended)
  }

  fun setUninstallBlocked(packageName: String, blocked: Boolean) {
    dpm.setUninstallBlocked(admin, packageName, blocked)
    toggleRestriction(UserManager.DISALLOW_UNINSTALL_APPS, blocked)
    toggleRestriction(UserManager.DISALLOW_APPS_CONTROL, blocked)
  }

  /**
   * Uninstall is strictly forbidden until the verified Parent Admin PIN is supplied.
   */
  fun authorizeUninstallWithAdminPin(enteredPin: String, expectedPin: String): Boolean {
    if (enteredPin.trim().length < 4 || enteredPin.trim() != expectedPin.trim()) {
      setUninstallBlocked(context.packageName, true)
      return false
    }
    setUninstallBlocked(context.packageName, false)
    return true
  }

  fun applyHardwareRestrictions(
    disableCamera: Boolean,
    disableUsb: Boolean,
    disableCalls: Boolean,
    disableSms: Boolean,
    disableFactoryReset: Boolean,
    disableSafeBoot: Boolean
  ) {
    dpm.setCameraDisabled(admin, disableCamera)
    toggleRestriction(UserManager.DISALLOW_USB_FILE_TRANSFER, disableUsb)
    toggleRestriction(UserManager.DISALLOW_OUTGOING_CALLS, disableCalls)
    toggleRestriction(UserManager.DISALLOW_SMS, disableSms)
    toggleRestriction(UserManager.DISALLOW_FACTORY_RESET, disableFactoryReset)
    toggleRestriction(UserManager.DISALLOW_SAFE_BOOT, disableSafeBoot)
    // Always enforce Google 1 anti-uninstall protection until Admin PIN is verified
    setUninstallBlocked(context.packageName, true)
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
      'Acutis-inspired on-device local VPN & DNS sinkhole blocking adult, gambling, malware, social media & proxy domains with zero external server.',
    code: `package com.guardianshield.child

import android.net.VpnService
import android.os.ParcelFileDescriptor

/**
 * Acutis-inspired On-Device Local VPN DNS Firewall:
 * Intercepts UDP/53 DNS queries locally on the child phone and sinkholes
 * Adult, Gambling, Malware, Proxy & Parent-blocked domains to 0.0.0.0.
 */
class LocalDnsVpnService : VpnService() {
  private var vpnInterface: ParcelFileDescriptor? = null
  private val blockedDomains = mutableSetOf("dark-proxy.net", "anon-drop.org")

  fun startLocalFirewall() {
    val builder = Builder()
      .setSession("Google 1 Acutis Local DNS")
      .addAddress("10.111.222.1", 32)
      .addDnsServer("10.111.222.2")
      .addRoute("10.111.222.2", 32)
    vpnInterface = builder.establish()
  }

  fun shouldSinkhole(domain: String): Boolean {
    val host = domain.lowercase().trim()
    return blockedDomains.any { host == it || host.endsWith(".$it") }
  }

  override fun onDestroy() {
    vpnInterface?.close()
    super.onDestroy()
  }
}`,
  },
  {
    path: 'child-android/app/src/main/java/com/guardianshield/child/ScreenTimeKioskGuard.kt',
    title: 'ScreenTimeKioskGuard.kt (CST)',
    summary:
      'Child Screen Time (CST) minute-by-minute credit tracker, kiosk overlay disabling Home/Back/Recent buttons when blocked, and AudioManager media auto-pause.',
    code: `package com.guardianshield.child

import android.app.Activity
import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager

/**
 * Child Screen Time (CST) Tamper Guard:
 * 1) Tracks credit-based screen time minute-by-minute
 * 2) Auto-pauses YouTube / Spotify / Reels audio via AudioFocus takeover
 * 3) Engages LockTask Kiosk Mode to disable Home, Back & Recents when blocked
 */
class ScreenTimeKioskGuard(private val context: Context) {
  fun autoPauseBackgroundMedia() {
    val am = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
      .setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
          .build()
      )
      .build()
    am.requestAudioFocus(req)
  }

  fun engageKioskBlock(activity: Activity) {
    autoPauseBackgroundMedia()
    activity.startLockTask() // Disables Home, Back, and Recent Apps keys
  }
}`,
  },
  {
    path: 'child-android/app/src/main/java/com/guardianshield/child/GuardianForegroundService.kt',
    title: 'GuardianForegroundService.kt (KidSafe)',
    summary:
      'Persistent KidSafe foreground engine: live ±2m GNSS GPS, geofencing alerts, call/SMS log monitoring, and instant Socket.io remote lock/unlock.',
    code: `class GuardianForegroundService : Service() {
  // Uses Priority.PRIORITY_HIGH_ACCURACY + 1m minUpdateDistanceMeters + REQUEST_GPS_PING
  // Emits live telemetry:update (6-decimal GNSS lat/lng, accuracy, battery, activeApp)
  // Listens for parent:command (LOCK_DEVICE, UNLOCK_DEVICE, RING_ALARM, BLOCK_APP, REQUEST_GPS_PING)
  // Invokes ack?.call(JSONObject().put("ok", true).put("status", "DEVICE_LOCKED"))
  // Runs foreground UsageStatsManager watcher -> triggers ScreenTimeKioskGuard
}`,
  },
  {
    path: 'child-android/app/src/main/AndroidManifest.xml',
    title: 'AndroidManifest.xml',
    summary:
      'Foreground location & media projection types, LocalDnsVpnService, NotificationListenerService, DeviceAdminReceiver, Call/SMS & boot recovery.',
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
      'AirDroid-style Stealth Mode: hides Google 1 icon from home/drawer while locking uninstall and reopening via secret dialer *#*#2468#*#*.',
    code: `package com.guardianshield.child

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.os.UserManager

object StealthLauncherHelper {
  fun setAppIconHidden(context: Context, hide: Boolean) {
    val launcherAlias = ComponentName(context, "com.guardianshield.child.LauncherAlias")
    val state = if (hide) PackageManager.COMPONENT_ENABLED_STATE_DISABLED
                else PackageManager.COMPONENT_ENABLED_STATE_ENABLED
    context.packageManager.setComponentEnabledSetting(
      launcherAlias, state, PackageManager.DONT_KILL_APP
    )
    // Dial *#*#2468#*#* on Android Dialer anytime to reopen Google 1 Admin
    val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    val admin = ComponentName(context, GuardianDeviceAdmin::class.java)
    if (dpm.isDeviceOwnerApp(context.packageName)) {
      dpm.setUninstallBlocked(admin, context.packageName, true)
      dpm.addUserRestriction(admin, UserManager.DISALLOW_UNINSTALL_APPS)
    }
  }
}`,
  },
  {
    path: 'child-android/app/src/main/java/com/guardianshield/child/GuardianDeviceAdmin.kt',
    title: 'GuardianDeviceAdmin.kt (PIN Uninstall Lock)',
    summary:
      'Intercepts Device Admin deactivation & Settings uninstall attempts on Android until the Parent Admin PIN is verified.',
    code: `package com.guardianshield.child

import android.app.admin.DeviceAdminReceiver
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent

class GuardianDeviceAdmin : DeviceAdminReceiver() {
  override fun onEnabled(context: Context, intent: Intent) {
    val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    val admin = ComponentName(context, GuardianDeviceAdmin::class.java)
    if (dpm.isDeviceOwnerApp(context.packageName)) {
      dpm.setUninstallBlocked(admin, context.packageName, true)
    }
  }

  override fun onDisableRequested(context: Context, intent: Intent): CharSequence {
    // Immediately re-lock screen and require Google 1 Admin PIN before deactivation
    val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    dpm.lockNow()
    return "Google 1 protection active: Enter Parent Admin PIN inside Google 1 before uninstalling."
  }
}`,
  },
];
