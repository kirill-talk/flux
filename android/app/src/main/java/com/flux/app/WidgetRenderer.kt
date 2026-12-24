package com.flux.app

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.text.SpannableString
import android.text.style.RelativeSizeSpan
import android.text.style.StyleSpan
import android.util.TypedValue
import android.widget.RemoteViews
import com.flux.app.data.local.AppStore
import com.flux.app.data.remote.ScheduleParsers
import com.flux.app.domain.BatteryEtaCalculator
import com.flux.app.domain.BatteryState
import com.flux.app.domain.ScheduleLogic
import com.flux.app.domain.SlotStatus
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

object WidgetRenderer {
    private fun hm(epochMs: Long) = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(epochMs))

    fun updateAll(context: Context, manager: AppWidgetManager = AppWidgetManager.getInstance(context)) {
        val ids = manager.getAppWidgetIds(ComponentName(context, BatteryWidgetProvider::class.java))
        updateWidgets(context, manager, ids, isLoading = false)
    }

    fun updateWidgets(
        context: Context,
        manager: AppWidgetManager,
        appWidgetIds: IntArray,
        isLoading: Boolean
    ) {
        if (appWidgetIds.isEmpty()) return
        val palette = WidgetPaletteResolver.resolve(context)
        val hasSnapshot = AppStore.hasSnapshot(context)
        val soc = AppStore.getLastSoc(context)
        val fetchedAt = AppStore.getFetchedAtEpochMs(context)
        val gridOnline = AppStore.getLastGridOnline(context)
        val state = AppStore.getLastState(context)
        val etaSeconds = AppStore.getLastEtaSeconds(context)
        val lastError = AppStore.getLastError(context)
        val config = AppStore.getBatteryConfig(context)
        val outage = AppStore.getOutageState(context)
        val schedule = AppStore.getScheduleCacheJson(context)?.let { ScheduleParsers.parseNormalized(it) }

        val nowCal = Calendar.getInstance()
        val nowMinute = nowCal.get(Calendar.HOUR_OF_DAY) * 60 + nowCal.get(Calendar.MINUTE)
        val stale = lastError.isNotBlank() && hasSnapshot
        val emergency = schedule?.emergency?.active == true

        val socRaw = if (soc >= 0) "$soc%" else context.getString(R.string.widget_placeholder_soc)
        val socText: CharSequence = SpannableString(socRaw).apply {
            val pctIdx = socRaw.lastIndexOf('%')
            if (pctIdx >= 0) {
                setSpan(RelativeSizeSpan(0.66f), pctIdx, pctIdx + 1, SpannableString.SPAN_EXCLUSIVE_EXCLUSIVE)
                setSpan(StyleSpan(Typeface.NORMAL), pctIdx, pctIdx + 1, SpannableString.SPAN_EXCLUSIVE_EXCLUSIVE)
            }
        }
        val etaText: String
        val etaColor: Int
        when {
            soc < 0 -> { etaText = ""; etaColor = palette.textSecondary }
            stale -> { etaText = "Дані старі"; etaColor = palette.textSecondary }
            state == BatteryState.CHARGING -> {
                etaText = if (soc >= config.targetSoc) "Заряджено" else if (etaSeconds >= 0) BatteryEtaCalculator.formatDurationCompact(etaSeconds) else "Зарядка"
                etaColor = Color.parseColor("#2E9E77")
            }
            state == BatteryState.DISCHARGING -> {
                etaText = if (etaSeconds >= 0) BatteryEtaCalculator.formatDurationCompact(etaSeconds) else "Розряд"
                etaColor = palette.textPrimary
            }
            else -> {
                etaText = if (soc >= config.targetSoc) "Заряджено" else "Очікування"
                etaColor = palette.textSecondary
            }
        }

        val dotColor: Int
        val statusLine: String
        val endLine: String
        val nextOn = schedule?.let { ScheduleLogic.nextOn(it, nowMinute) }
        val nextOff = schedule?.let { ScheduleLogic.nextSlotStart(it, nowMinute, SlotStatus.OFF) }
        when {
            emergency -> {
                dotColor = Color.parseColor("#E06C60")
                statusLine = if (gridOnline == false) "Без світла" else "Світло є"
                endLine = "Без графіка"
            }
            stale -> {
                dotColor = palette.textSecondary
                statusLine = "Дані від ${hm(fetchedAt)}"
                endLine = ""
            }
            hasSnapshot && gridOnline == false -> {
                dotColor = Color.parseColor("#E5A83B")
                statusLine = outage.lastOutageEpochMs?.let { "Немає з ${hm(it)}" } ?: "Немає світла"
                endLine = nextOn?.let { "Увімк. ${ScheduleLogic.formatNextOn(it)}" } ?: ""
            }
            hasSnapshot && gridOnline == true -> {
                dotColor = Color.parseColor("#2E9E77")
                statusLine = "Світло є"
                endLine = nextOff?.let { "Відкл. ${ScheduleLogic.formatMinute(it.minuteOfDay)}" } ?: ""
            }
            else -> {
                dotColor = palette.textSecondary
                statusLine = context.getString(R.string.widget_waiting_short)
                endLine = ""
            }
        }

        val timeText = when {
            hasSnapshot -> hm(fetchedAt)
            isLoading -> "…"
            else -> "--:--"
        }
        val extraLine = buildString {
            AppStore.getLastVoltageVolts(context)?.let { append(String.format(Locale.US, "%.1f В", it)); append(" · ") }
            when (state) {
                BatteryState.CHARGING -> append("Заряд ${AppStore.getLastPChargeW(context)} Вт")
                BatteryState.DISCHARGING -> append("Розряд ${AppStore.getLastPowerW(context)} Вт")
                BatteryState.IDLE -> append("Очікування")
            }
            AppStore.getLastHomeLoadW(context)?.let { append(" · Дім $it Вт") }
        }

        val opts = manager.getAppWidgetOptions(appWidgetIds.first())
        val widgetWidthDp = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 330).takeIf { it > 0 } ?: 330
        val insetDp = 1f / context.resources.displayMetrics.density
        val stripBitmap = try {
            WidgetStripBitmap.create(
                schedule, nowMinute, emergency, stale, palette.trackColor, palette.cardRadiusDp, widgetWidthDp.toFloat(), insetDp
            )
        } catch (_: Exception) {
            Bitmap.createBitmap(1080, 36, Bitmap.Config.ARGB_8888).apply { eraseColor(palette.trackColor) }
        }

        val openHome = WidgetIntents.openAppPendingIntent(context, WidgetIntents.ROUTE_HOME, 10)
        val openSched = WidgetIntents.openAppPendingIntent(context, WidgetIntents.ROUTE_SCHEDULE, 11)
        val refreshPi = WidgetIntents.refreshPendingIntent(context)

        for (id in appWidgetIds) {
            val options = manager.getAppWidgetOptions(id)
            val isBig = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 56) >= 100
            val layoutRes = if (isBig) R.layout.widget_flux_big_v1 else R.layout.widget_flux_v1
            val views = RemoteViews(context.packageName, layoutRes).apply {
                setInt(R.id.widget_flux_root, "setBackgroundResource", palette.bgRes)
                setInt(R.id.widget_flux_divider, "setBackgroundColor", palette.dividerColor)
                setTextViewText(R.id.widget_flux_soc, socText)
                setTextColor(R.id.widget_flux_soc, palette.textPrimary)
                setProgressBar(R.id.widget_flux_progress, 100, if (soc >= 0) soc.coerceIn(0, 100) else 0, false)
                setTextViewText(R.id.widget_flux_eta, etaText)
                setTextColor(R.id.widget_flux_eta, etaColor)
                setTextViewText(R.id.widget_flux_dot, "●")
                setTextColor(R.id.widget_flux_dot, dotColor)
                setTextViewText(R.id.widget_flux_status, statusLine)
                setTextColor(R.id.widget_flux_status, palette.textPrimary)
                setTextViewText(R.id.widget_flux_time, timeText)
                setTextColor(R.id.widget_flux_time, palette.textSecondary)
                setTextViewText(R.id.widget_flux_end, endLine)
                setTextColor(R.id.widget_flux_end, palette.textPrimary)
                setImageViewBitmap(R.id.widget_flux_strip, stripBitmap)

                if (isBig) {
                    setTextViewText(R.id.widget_flux_extra, extraLine)
                    setTextColor(R.id.widget_flux_extra, palette.textSecondary)
                    setTextViewTextSize(R.id.widget_flux_extra, TypedValue.COMPLEX_UNIT_SP, 12f)
                }

                setOnClickPendingIntent(R.id.widget_flux_root, openHome)
                setOnClickPendingIntent(R.id.widget_flux_status_row, openSched)
                setOnClickPendingIntent(R.id.widget_flux_strip, openSched)
                setOnClickPendingIntent(R.id.widget_flux_btn_refresh, refreshPi)
            }
            manager.updateAppWidget(id, views)
        }
    }
}
