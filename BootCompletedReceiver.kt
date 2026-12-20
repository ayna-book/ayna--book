package com.aynabook.clock

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootCompletedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return

        // Load persisted alarm entries from SharedPreferences/Room and reschedule each
        val prefs = context.getSharedPreferences("ayna_alarms_prefs", Context.MODE_PRIVATE)
        val rawSet = prefs.getStringSet("alarms_hhmm", emptySet()) ?: emptySet()

        rawSet.forEachIndexed { idx, hhmm ->
            val parts = hhmm.split(":")
            if (parts.size == 2) {
                val h = parts[0].toIntOrNull() ?: return@forEachIndexed
                val m = parts[1].toIntOrNull() ?: return@forEachIndexed
                ClockAlarmScheduler.scheduleDailySpokenClock(
                    context = context,
                    requestCode = 1000 + idx,
                    hourOfDay = h,
                    minute = m,
                    label = "AYNA BOOK Clock",
                    localeTag = "bn-BD"
                )
            }
        }
    }
}