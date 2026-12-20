package com.aynabook.clock

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.IBinder
import android.speech.tts.TextToSpeech
import androidx.core.app.NotificationCompat
import java.text.DateFormat
import java.util.Date
import java.util.Locale

class SpokenClockForegroundService : Service(), TextToSpeech.OnInitListener {

    private var tts: TextToSpeech? = null
    private var pendingSpeech: String? = null
    private var targetLocale: Locale = Locale.forLanguageTag("bn-BD")
    private var ttsReady = false

    companion object {
        const val CHANNEL_ID = "ayna_spoken_clock_channel"
        const val NOTIF_ID = 7001
    }

    override fun onCreate() {
        super.onCreate()
        createChannel()
        tts = TextToSpeech(this, this)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val label = intent?.getStringExtra(ClockAlarmScheduler.EXTRA_LABEL) ?: "AYNA BOOK Clock"
        val localeTag = intent?.getStringExtra(ClockAlarmScheduler.EXTRA_LOCALE) ?: "bn-BD"
        targetLocale = Locale.forLanguageTag(localeTag)

        val nowText = DateFormat.getTimeInstance(DateFormat.SHORT, targetLocale).format(Date())
        val message = "$label। এখন সময় $nowText"

        startForeground(NOTIF_ID, buildNotification(label, nowText))

        if (ttsReady) {
            speakNow(message)
        } else {
            pendingSpeech = message
        }
        return START_NOT_STICKY
    }

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            ttsReady = true
            pendingSpeech?.let {
                speakNow(it)
                pendingSpeech = null
            }
        } else {
            stopSelf()
        }
    }

    private fun speakNow(text: String) {
        val engine = tts ?: return
        engine.language = targetLocale
        val utteranceId = "ayna_clock_${System.currentTimeMillis()}"
        engine.setOnUtteranceProgressListener(object : android.speech.tts.UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {}
            override fun onDone(utteranceId: String?) {
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
            }
            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) {
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
            }
        })
        engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, utteranceId)
    }

    private fun buildNotification(title: String, timeText: String): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(title)
            .setContentText("সময়: $timeText")
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setOngoing(true)
            .build()
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "AYNA Spoken Clock",
                NotificationManager.IMPORTANCE_HIGH
            )
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(channel)
        }
    }

    override fun onDestroy() {
        tts?.stop()
        tts?.shutdown()
        tts = null
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}