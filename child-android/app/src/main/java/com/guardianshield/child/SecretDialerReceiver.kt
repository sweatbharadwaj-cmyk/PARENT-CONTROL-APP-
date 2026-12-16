package com.guardianshield.child

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Re-opens GuardianShield Child Admin when parent dials *#*#2468#*#*
 * even while the Home Launcher icon is hidden in Stealth Mode.
 */
class SecretDialerReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == "android.provider.Telephony.SECRET_CODE") {
            val launch = Intent(context, MainPairingActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                putExtra("opened_via_secret_dialer", true)
            }
            context.startActivity(launch)
        }
    }
}
