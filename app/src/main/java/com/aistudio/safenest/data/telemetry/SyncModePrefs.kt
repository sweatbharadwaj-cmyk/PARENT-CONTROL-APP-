package com.aistudio.safenest.data.telemetry

import android.content.Context
import java.security.MessageDigest

data class SyncModeState(
    val enabled: Boolean = false,
    val pairedDeviceId: String = "",
    val pairedProfileName: String = "",
    val pairingCode: String = "",
    val hasPin: Boolean = false
)

/**
 * Persists PIN-Locked Device Sync Mode across app restarts using SHA-256 PIN hashing.
 */
class SyncModePrefs(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("control_plus_sync_prefs", Context.MODE_PRIVATE)

    fun read(): SyncModeState = SyncModeState(
        enabled = prefs.getBoolean(KEY_ENABLED, false),
        pairedDeviceId = prefs.getString(KEY_DEVICE_ID, "").orEmpty(),
        pairedProfileName = prefs.getString(KEY_PROFILE_NAME, "").orEmpty(),
        pairingCode = prefs.getString(KEY_PAIRING_CODE, "").orEmpty(),
        hasPin = !prefs.getString(KEY_PIN_HASH, null).isNullOrBlank()
    )

    fun activateSyncMode(
        deviceId: String,
        profileName: String,
        pairingCode: String,
        adminPin: String
    ): SyncModeState {
        val pinHash = sha256(adminPin.trim())
        prefs.edit()
            .putBoolean(KEY_ENABLED, true)
            .putString(KEY_DEVICE_ID, deviceId)
            .putString(KEY_PROFILE_NAME, profileName)
            .putString(KEY_PAIRING_CODE, pairingCode)
            .putString(KEY_PIN_HASH, pinHash)
            .apply()
        return read()
    }

    fun verifyPinAndExit(pinAttempt: String): Boolean {
        val storedHash = prefs.getString(KEY_PIN_HASH, null) ?: return true
        if (sha256(pinAttempt.trim()) != storedHash) return false
        prefs.edit()
            .putBoolean(KEY_ENABLED, false)
            .apply()
        return true
    }

    fun clearAll() {
        prefs.edit().clear().apply()
    }

    private fun sha256(input: String): String {
        val bytes = MessageDigest.getInstance("SHA-256").digest("cp_salt_v1:$input".toByteArray(Charsets.UTF_8))
        return bytes.joinToString("") { "%02x".format(it) }
    }

    private companion object {
        const val KEY_ENABLED = "sync_mode_enabled"
        const val KEY_DEVICE_ID = "paired_device_id"
        const val KEY_PROFILE_NAME = "paired_profile_name"
        const val KEY_PAIRING_CODE = "paired_code"
        const val KEY_PIN_HASH = "admin_pin_sha256"
    }
}
