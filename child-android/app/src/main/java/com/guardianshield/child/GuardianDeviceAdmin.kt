package com.guardianshield.child

import android.app.admin.DeviceAdminReceiver
import android.content.Context
import android.content.Intent
import android.widget.Toast

class GuardianDeviceAdmin : DeviceAdminReceiver() {

    override fun onEnabled(context: Context, intent: Intent) {
        Toast.makeText(context, "GuardianShield Device Protection Enabled", Toast.LENGTH_SHORT).show()
    }

    override fun onDisableRequested(context: Context, intent: Intent): CharSequence {
        return "Parent PIN verification is required in GuardianShield to disable device protection."
    }

    override fun onDisabled(context: Context, intent: Intent) {
        Toast.makeText(context, "GuardianShield Device Admin Disabled", Toast.LENGTH_LONG).show()
    }
}
