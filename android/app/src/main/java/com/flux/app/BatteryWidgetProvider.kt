package com.flux.app

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent

/** Thin AppWidgetProvider facade: delegates layout work, work scheduling and intents. */
class BatteryWidgetProvider : AppWidgetProvider() {

    override fun onEnabled(context: Context) {
        super.onEnabled(context)
        WidgetWorkScheduler.schedulePeriodic(context)
    }

    override fun onDisabled(context: Context) {
        super.onDisabled(context)
        WidgetWorkScheduler.cancelAll(context)
    }

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        WidgetWorkScheduler.schedulePeriodic(context)
        WidgetRenderer.updateWidgets(context, appWidgetManager, appWidgetIds, isLoading = false)
        WidgetWorkScheduler.enqueueRefreshIfStale(context)
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACTION_REFRESH) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(android.content.ComponentName(context, BatteryWidgetProvider::class.java))
            WidgetRenderer.updateWidgets(context, manager, ids, isLoading = true)
            WidgetWorkScheduler.enqueueOneTimeRefresh(context)
        }
    }

    companion object {
        const val ACTION_REFRESH = "com.flux.app.ACTION_REFRESH"

        fun updateAllWidgets(context: Context) {
            WidgetRenderer.updateAll(context)
        }
    }
}
