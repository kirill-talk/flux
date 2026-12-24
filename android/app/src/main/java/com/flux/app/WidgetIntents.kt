package com.flux.app

import android.app.PendingIntent
import android.content.Context
import android.content.Intent

object WidgetIntents {
    const val ROUTE_HOME = "overview"
    // Switch to "schedule" once FEATURE_SCHEDULE_PAGE is enabled on the PWA.
    const val ROUTE_SCHEDULE = "uptime"

    fun openAppPendingIntent(context: Context, route: String, requestCode: Int): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra(MainActivity.EXTRA_LAUNCH_PATH, route)
        }
        return PendingIntent.getActivity(
            context, requestCode, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    fun refreshPendingIntent(context: Context): PendingIntent {
        val intent = Intent(context, BatteryWidgetProvider::class.java).apply {
            action = BatteryWidgetProvider.ACTION_REFRESH
        }
        return PendingIntent.getBroadcast(
            context, 12, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }
}
