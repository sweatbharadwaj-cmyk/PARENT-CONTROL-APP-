package com.guardianshield.child

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager

/**
 * AirDroid-style App Hide & Anti-Uninstall Helper:
 * 1) Hides or restores the Home Launcher icon using PackageManager on .LauncherAlias
 *    while keeping GuardianForegroundService running cleanly in the background.
 * 2) When Device Owner is provisioned, enforces setUninstallBlocked so the child
 *    cannot uninstall the protected app from Android Settings -> Apps.
 */
object StealthLauncherHelper {

    fun setAppIconHidden(context: Context, hide: Boolean) {
        val pm = context.packageManager
        val launcherAlias = ComponentName(context, "com.guardianshield.child.LauncherAlias")
        val state = if (hide) {
            PackageManager.COMPONENT_ENABLED_STATE_DISABLED
        } else {
            PackageManager.COMPONENT_ENABLED_STATE_ENABLED
        }
        pm.setComponentEnabledSetting(
            launcherAlias,
            state,
            PackageManager.DONT_KILL_APP
        )

        context.getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
            .edit()
            .putBoolean("stealth_app_hidden", hide)
            .apply()

        enforceAntiUninstallIfDeviceOwner(context, enabled = true)
    }

    fun isAppIconHidden(context: Context): Boolean {
        val pm = context.packageManager
        val launcherAlias = ComponentName(context, "com.guardianshield.child.LauncherAlias")
        return pm.getComponentEnabledSetting(launcherAlias) == PackageManager.COMPONENT_ENABLED_STATE_DISABLED
    }

    fun enforceAntiUninstallIfDeviceOwner(context: Context, enabled: Boolean) {
        val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
        val admin = ComponentName(context, GuardianDeviceAdmin::class.java)
        if (dpm.isDeviceOwnerApp(context.packageName)) {
            dpm.setUninstallBlocked(admin, context.packageName, enabled)
        }
    }
}
