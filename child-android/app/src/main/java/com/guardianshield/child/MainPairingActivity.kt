package com.guardianshield.child

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import java.util.concurrent.TimeUnit

class MainPairingActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val prefs = getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
        if (!prefs.getString("device_jwt", "").isNullOrEmpty()) {
            startProtectionPipeline()
        }
    }

    fun requestDeviceAdminActivation() {
        val adminComponent = ComponentName(this, GuardianDeviceAdmin::class.java)
        val intent = Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
            putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, adminComponent)
            putExtra(
                DevicePolicyManager.EXTRA_ADD_EXPLANATION,
                "Allows GuardianShield Parent Command Center to lock the device remotely and prevent unauthorized removal."
            )
        }
        startActivity(intent)
    }

    fun openUsageStatsSettings() {
        startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
    }

    fun openNotificationAccessSettings() {
        startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
    }

    fun verifyParentPinForAdmin(enteredPin: String): Boolean {
        val prefs = getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
        val savedPin = prefs.getString("parent_admin_pin", "2468") ?: "2468"
        return enteredPin.trim() == savedPin
    }

    fun startProtectionPipeline() {
        ContextCompat.startForegroundService(
            this,
            Intent(this, GuardianForegroundService::class.java)
        )
        val syncRequest = PeriodicWorkRequestBuilder<DataSyncWorker>(15, TimeUnit.MINUTES).build()
        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            "guardianshield_periodic_sync",
            ExistingPeriodicWorkPolicy.UPDATE,
            syncRequest
        )
    }
}

