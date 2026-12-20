package com.aynabook.clock

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

class ClockAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val label = intent.getStringExtra(ClockAlarmScheduler.EXTRA_LABEL) ?: "AYNA BOOK Clock"
        val localeTag = intent.getStringExtra(ClockAlarmScheduler.EXTRA_LOCALE) ?: "bn-BD"
        val hour = intent.getIntExtra(ClockAlarmScheduler.EXTRA_HOUR, -1)
        val minute = intent.getIntExtra(ClockAlarmScheduler.EXTRA_MINUTE, -1)

        val serviceIntent = Intent(context, SpokenClockForegroundService::class.java).apply {
            putExtra(ClockAlarmScheduler.EXTRA_LABEL, label)
            putExtra(ClockAlarmScheduler.EXTRA_LOCALE, localeTag)
        }
        ContextCompat.startForegroundService(context, serviceIntent)

        // Reschedule next day's occurrence
        if (hour in 0..23 && minute in 0..59) {
            val reqCode = hour * 100 + minute
            ClockAlarmScheduler.scheduleDailySpokenClock(
                context = context,
                requestCode = reqCode,
                hourOfDay = hour,
                minute = minute,
                label = label,
                localeTag = localeTag
            )
        }
    }
}