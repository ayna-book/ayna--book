package com.aynabook.clock

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import java.util.Calendar

class AlarmDndController(private val context: Context) {

    private val store = AlarmToggleStore(context)
    private val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

    companion object {
        const val REQ_MAIN_ALARM = 4001
        const val ACTION_SPOKEN_ALARM = "com.aynabook.clock.ACTION_SPOKEN_ALARM"
    }

    fun setAlarmEnabled(enabled: Boolean, intervalHours: Int = 0, hour: Int = 7, minute: Int = 0, localeTag: String = "bn-BD") {
        val cfg = AlarmConfig(enabled, intervalHours, hour, minute, localeTag)
        store.save(cfg)

        if (!enabled) {
            cancel()
            return
        }

        AlarmChannelManager.ensureAlarmChannel(context, bypassDndRequested = false)

        val triggerAt = if (intervalHours == 1 || intervalHours == 2) {
            System.currentTimeMillis() + intervalHours * 3600_000L
        } else {
            Calendar.getInstance().apply {
                set(Calendar.HOUR_OF_DAY, cfg.hour)
                set(Calendar.MINUTE, cfg.minute)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
                if (timeInMillis <= System.currentTimeMillis()) add(Calendar.DAY_OF_YEAR, 1)
            }.timeInMillis
        }

        val intent = Intent(context, ClockAlarmReceiver::class.java).apply {
            action = ACTION_SPOKEN_ALARM
            putExtra(ClockAlarmScheduler.EXTRA_LOCALE, cfg.localeTag)
            putExtra(ClockAlarmScheduler.EXTRA_LABEL, "AYNA BOOK Spoken Clock")
        }

        val pi = PendingIntent.getBroadcast(
            context,
            REQ_MAIN_ALARM,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
        } else {
            alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
        }
    }

    fun rescheduleNextIfRecurring() {
        val cfg = store.load()
        if (!cfg.enabled) return
        if (cfg.intervalHours == 1 || cfg.intervalHours == 2) {
            setAlarmEnabled(
                enabled = true,
                intervalHours = cfg.intervalHours,
                hour = cfg.hour,
                minute = cfg.minute,
                localeTag = cfg.localeTag
            )
        } else {
            setAlarmEnabled(
                enabled = true,
                intervalHours = 0,
                hour = cfg.hour,
                minute = cfg.minute,
                localeTag = cfg.localeTag
            )
        }
    }

    fun cancel() {
        val intent = Intent(context, ClockAlarmReceiver::class.java).apply {
            action = ACTION_SPOKEN_ALARM
        }
        val pi = PendingIntent.getBroadcast(
            context,
            REQ_MAIN_ALARM,
            intent,
            PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
        )
        if (pi != null) alarmManager.cancel(pi)
    }
}