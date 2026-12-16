package com.guardianshield.child

import android.content.Intent
import android.os.Bundle
import android.widget.Button
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity

class AppBlockOverlayActivity : AppCompatActivity() {

    private lateinit var kioskGuard: ScreenTimeKioskGuard

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_app_block_overlay)
        kioskGuard = ScreenTimeKioskGuard(this)

        val blockedPackage = intent.getStringExtra("blocked_package") ?: "Restricted App"
        findViewById<TextView>(R.id.tvBlockedAppTitle).text = "Time Limit Reached"
        findViewById<TextView>(R.id.tvBlockedPackage).text =
            "$blockedPackage is blocked by Control+ Parent Policy."

        kioskGuard.engageKioskBlock(this)

        findViewById<Button>(R.id.btnReturnHome).setOnClickListener {
            kioskGuard.releaseKioskBlock(this)
            val homeIntent = Intent(Intent.ACTION_MAIN).apply {
                addCategory(Intent.CATEGORY_HOME)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            startActivity(homeIntent)
            finish()
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                kioskGuard.releaseKioskBlock(this@AppBlockOverlayActivity)
                val homeIntent = Intent(Intent.ACTION_MAIN).apply {
                    addCategory(Intent.CATEGORY_HOME)
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK
                }
                startActivity(homeIntent)
            }
        })
    }
}
