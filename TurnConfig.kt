package com.aynabook.call

import android.content.Context
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject

class TurnConfig(private val context: Context) {

    @JavascriptInterface
    fun getIceServersJson(): String {
        val prefs = context.getSharedPreferences("ayna_turn_v1", Context.MODE_PRIVATE)
        val turnUrl = prefs.getString("turn_url", "") ?: ""
        val username = prefs.getString("turn_user", "") ?: ""
        val credential = prefs.getString("turn_pass", "") ?: ""

        val arr = JSONArray().apply {
            put(JSONObject().put("urls", "stun:stun.l.google.com:19302"))
            put(JSONObject().put("urls", "stun:stun1.l.google.com:19302"))
            if (turnUrl.isNotBlank()) {
                val turnObj = JSONObject().put("urls", turnUrl)
                if (username.isNotBlank()) turnObj.put("username", username)
                if (credential.isNotBlank()) turnObj.put("credential", credential)
                put(turnObj)
            }
        }
        return arr.toString()
    }

    @JavascriptInterface
    fun saveTurnConfig(turnUrl: String, username: String, credential: String) {
        context.getSharedPreferences("ayna_turn_v1", Context.MODE_PRIVATE)
            .edit()
            .putString("turn_url", turnUrl.trim())
            .putString("turn_user", username.trim())
            .putString("turn_pass", credential.trim())
            .apply()
    }
}