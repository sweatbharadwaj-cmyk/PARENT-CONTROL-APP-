package com.guardianshield.child

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.os.UserManager

/**
 * OwnDroid-grade Device Owner & Device Admin policy controller (non-root via ADB/Shizuku):
 * Provision Device Owner once on a clean device with:
 * adb shell dpm set-device-owner com.guardianshield.child/.GuardianDeviceAdmin
 */
class DeviceOwnerController(private val context: Context) {
    private val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    private val admin = ComponentName(context, GuardianDeviceAdmin::class.java)

    fun isDeviceOwner(): Boolean = dpm.isDeviceOwnerApp(context.packageName)

    fun isDeviceAdmin(): Boolean = dpm.isAdminActive(admin)

    fun lockNow(): Boolean {
        if (!isDeviceAdmin()) return false
        dpm.lockNow()
        return true
    }

    fun setAppHidden(packageName: String, hidden: Boolean): Boolean {
        if (!isDeviceOwner()) return false
        return dpm.setApplicationHidden(admin, packageName, hidden)
    }

    fun setAppSuspended(packageName: String, suspended: Boolean): Boolean {
        if (!isDeviceOwner() || Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return false
        val failed = dpm.setPackagesSuspended(admin, arrayOf(packageName), suspended)
        return failed.isEmpty()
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
        uninstallBlocked: Boolean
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
        if (enabled) {
            dpm.addUserRestriction(admin, key)
        } else {
            dpm.clearUserRestriction(admin, key)
        }
    }
}
