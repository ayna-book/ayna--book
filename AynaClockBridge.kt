package com.aynabook.clock

import android.app.AlarmManager
import android.content.Context
import android.os.Build
import android.webkit.JavascriptInterface

class AynaClockBridge(private val context: Context) {

    private val controller = AlarmDndController(context)
    private val store = AlarmToggleStore(context)

    @JavascriptInterface
    fun setAlarm(enabled: Boolean, intervalHours: Int, hour: Int, minute: Int, localeTag: String) {
        controller.setAlarmEnabled(
            enabled = enabled,
            intervalHours = intervalHours,
            hour = hour,
            minute = minute,
            localeTag = localeTag.ifBlank { "bn-BD" }
        )
    }

    @JavascriptInterface
    fun getAlarmConfigJson(): String {
        val cfg = store.load()
        return """{"enabled":${cfg.enabled},"intervalHours":${cfg.intervalHours},"hour":${cfg.hour},"minute":${cfg.minute},"locale":"${cfg.localeTag}"}"""
    }

    @JavascriptInterface
    fun canBypassDnd(): Boolean = AlarmChannelManager.canChannelBypassDnd(context)

    @JavascriptInterface
    fun canScheduleExactAlarms(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        return am.canScheduleExactAlarms()
    }

    @JavascriptInterface
    fun openChannelSettings() {
        val intent = AlarmChannelManager.channelSettingsIntent(context).apply {
            addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }

    @JavascriptInterface
    fun openDndPolicySettings() {
        val intent = AlarmChannelManager.policyAccessSettingsIntent().apply {
            addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }
}