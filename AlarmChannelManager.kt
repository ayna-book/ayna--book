package com.aynabook.clock

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.os.Build
import android.provider.Settings

object AlarmChannelManager {

    const val ALARM_CHANNEL_ID = "ayna_alarm_channel_v1"

    fun ensureAlarmChannel(context: Context, bypassDndRequested: Boolean = false): NotificationChannel? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return null

        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val existing = nm.getNotificationChannel(ALARM_CHANNEL_ID)
        if (existing != null) return existing

        val audioAttributes = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()

        val channel = NotificationChannel(
            ALARM_CHANNEL_ID,
            "AYNA BOOK Alarm & Spoken Clock",
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "User-approved alarms and spoken time announcements"
            enableVibration(true)
            setSound(Settings.System.DEFAULT_ALARM_ALERT_URI, audioAttributes)
            if (bypassDndRequested && nm.isNotificationPolicyAccessGranted) {
                setBypassDnd(true)
            }
        }

        nm.createNotificationChannel(channel)
        return channel
    }

    fun canChannelBypassDnd(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val ch = nm.getNotificationChannel(ALARM_CHANNEL_ID) ?: return false
        return ch.canBypassDnd()
    }

    fun channelSettingsIntent(context: Context): Intent {
        return Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).apply {
            putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
            putExtra(Settings.EXTRA_CHANNEL_ID, ALARM_CHANNEL_ID)
        }
    }

    fun policyAccessSettingsIntent(): Intent {
        return Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)
    }
}