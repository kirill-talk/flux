package com.flux.app.twa

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Handler
import android.os.Looper
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.browser.customtabs.CustomTabsCallback
import androidx.browser.customtabs.CustomTabsClient
import androidx.browser.customtabs.CustomTabsIntent
import androidx.browser.customtabs.CustomTabsServiceConnection
import androidx.browser.customtabs.CustomTabsSession
import androidx.browser.trusted.TrustedWebActivityIntentBuilder

/** Launches a Trusted Web Activity via CustomTabsService, with Custom Tabs / browser fallback. */
object TwaLauncher {
    private const val FALLBACK_TIMEOUT_MS = 3500L
    private const val CHROME_PKG = "com.android.chrome"

    fun launch(activity: Context, uri: Uri) {
        val packageName = CustomTabsClient.getPackageName(activity, null) ?: CHROME_PKG
        val handler = Handler(Looper.getMainLooper())
        var finished = false
        var bound = false
        lateinit var connection: CustomTabsServiceConnection

        val finishLaunch: () -> Unit = {
            handler.removeCallbacksAndMessages(null)
            if (bound) {
                try { activity.unbindService(connection) } catch (_: Exception) { /* ignore */ }
                bound = false
            }
        }

        fun openFallback() {
            if (finished) return
            finished = true
            try {
                buildCustomTabsIntent().launchUrl(activity, uri)
            } catch (_: Exception) {
                try { activity.startActivity(Intent(Intent.ACTION_VIEW, uri)) } catch (_: Exception) { }
            }
            finishLaunch()
        }

        connection = object : CustomTabsServiceConnection() {
            override fun onCustomTabsServiceConnected(name: android.content.ComponentName, client: CustomTabsClient) {
                handler.post {
                    if (finished) return@post
                    try {
                        client.warmup(0L)
                        val session: CustomTabsSession? = client.newSession(object : CustomTabsCallback() {})
                        if (session != null) {
                            finished = true
                            TrustedWebActivityIntentBuilder(uri)
                                .setDefaultColorSchemeParams(colorParams())
                                .build(session)
                                .launchTrustedWebActivity(activity)
                            finishLaunch()
                            return@post
                        }
                    } catch (_: Exception) {
                        // fall through to Custom Tabs fallback
                    }
                    openFallback()
                }
            }

            override fun onServiceDisconnected(name: android.content.ComponentName) {
                handler.post { if (!finished) openFallback() }
            }
        }

        val fallbackRunnable = Runnable { openFallback() }
        handler.postDelayed(fallbackRunnable, FALLBACK_TIMEOUT_MS)

        bound = try {
            CustomTabsClient.bindCustomTabsService(activity, packageName, connection)
        } catch (_: Exception) { false }

        if (!bound) openFallback()
    }

    private fun buildCustomTabsIntent(): CustomTabsIntent =
        CustomTabsIntent.Builder()
            .setShowTitle(false)
            .setUrlBarHidingEnabled(true)
            .setDefaultColorSchemeParams(colorParams())
            .build()

    private fun colorParams(): CustomTabColorSchemeParams =
        CustomTabColorSchemeParams.Builder()
            .setToolbarColor(Color.parseColor("#292F37"))
            .setNavigationBarColor(Color.parseColor("#292F37"))
            .build()
}
