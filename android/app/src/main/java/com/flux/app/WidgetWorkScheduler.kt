package com.flux.app

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import com.flux.app.data.local.AppStore
import com.flux.app.worker.TelemetryUpdateWorker
import java.util.concurrent.TimeUnit

object WidgetWorkScheduler {
    private const val WORK_TELEMETRY = "flux_telemetry_periodic"
    private const val WORK_SCHEDULE = "flux_schedule_periodic"
    private const val WORK_REFRESH = "flux_refresh_once"
    private const val STALE_MS = 5 * 60 * 1000L

    private fun networkConstraints() = Constraints.Builder()
        .setRequiredNetworkType(NetworkType.CONNECTED)
        .build()

    fun schedulePeriodic(context: Context) {
        val wm = WorkManager.getInstance(context)
        val interval = AppStore.getUpdateIntervalMinutes(context).toLong().coerceIn(15, 240)
        val telemetry = PeriodicWorkRequestBuilder<TelemetryUpdateWorker>(interval, TimeUnit.MINUTES)
            .setConstraints(networkConstraints())
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 1, TimeUnit.MINUTES)
            .build()
        val schedule = PeriodicWorkRequestBuilder<TelemetryUpdateWorker>(60, TimeUnit.MINUTES)
            .setConstraints(networkConstraints())
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 5, TimeUnit.MINUTES)
            .build()
        wm.enqueueUniquePeriodicWork(WORK_TELEMETRY, ExistingPeriodicWorkPolicy.UPDATE, telemetry)
        wm.enqueueUniquePeriodicWork(WORK_SCHEDULE, ExistingPeriodicWorkPolicy.UPDATE, schedule)
    }

    fun cancelAll(context: Context) {
        val wm = WorkManager.getInstance(context)
        wm.cancelUniqueWork(WORK_TELEMETRY)
        wm.cancelUniqueWork(WORK_SCHEDULE)
        wm.cancelUniqueWork(WORK_REFRESH)
    }

    fun enqueueOneTimeRefresh(context: Context) {
        val request = OneTimeWorkRequestBuilder<TelemetryUpdateWorker>()
            .setConstraints(networkConstraints())
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 1, TimeUnit.MINUTES)
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork(WORK_REFRESH, ExistingWorkPolicy.REPLACE, request)
    }

    fun enqueueRefreshIfStale(context: Context) {
        val fetchedAt = AppStore.getFetchedAtEpochMs(context)
        if (fetchedAt == 0L || System.currentTimeMillis() - fetchedAt > STALE_MS) enqueueOneTimeRefresh(context)
    }
}
