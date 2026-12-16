package com.guardianshield.child

import android.app.Activity
import android.app.admin.DevicePolicyManager
import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build

/**
 * Child Screen Time (CST) Tamper & Kiosk Guard:
 * 1) Auto-pauses background video/audio streams (YouTube, Spotify, Reels) via AudioFocus takeover
 * 2) Engages LockTask Mode when running under Device Owner / permitted kiosk allowlist
 * 3) Stores synchronized credit balance & blocked-package enforcement locally
 */
class ScreenTimeKioskGuard(private val context: Context) {

    fun autoPauseBackgroundMedia() {
        val am = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                .setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build()
                )
                .setAcceptsDelayedFocusGain(false)
                .build()
            am.requestAudioFocus(req)
        } else {
            @Suppress("DEPRECATION")
            am.requestAudioFocus(
                null,
                AudioManager.STREAM_MUSIC,
                AudioManager.AUDIOFOCUS_GAIN_TRANSIENT
            )
        }
    }

    fun engageKioskBlock(activity: Activity) {
        autoPauseBackgroundMedia()
        val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
        try {
            if (dpm.isDeviceOwnerApp(context.packageName) || dpm.isLockTaskPermitted(context.packageName)) {
                activity.startLockTask()
            }
        } catch (_: Exception) {
            // Safe fallback if activity lock task is not yet whitelisted by DPM
        }
    }

    fun releaseKioskBlock(activity: Activity) {
        try {
            activity.stopLockTask()
        } catch (_: Exception) {
        }
    }

    fun updateLocalCreditBalance(creditsMin: Int) {
        context.getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
            .edit()
            .putInt("cst_credit_balance_min", creditsMin.coerceAtLeast(0))
            .apply()
    }

    fun getLocalCreditBalance(): Int {
        return context.getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
            .getInt("cst_credit_balance_min", 60)
    }
}
