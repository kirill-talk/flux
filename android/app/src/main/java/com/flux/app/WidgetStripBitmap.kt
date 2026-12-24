package com.flux.app

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import com.flux.app.domain.ScheduleLogic
import com.flux.app.domain.ScheduleSnapshot
import com.flux.app.domain.SlotStatus

/**
 * Segmented 24h schedule strip matching the widget design:
 * capsule segments with transparent background gaps (card color shows through),
 * slim 5dp-equivalent bar centered inside an 8dp band, and a crisp now-marker
 * extending slightly above and below the bar. Never clipped against card corners
 * because the strip sits inside margins above the bottom edge.
 */
object WidgetStripBitmap {
    private const val W = 1216
    private const val H = 32
    private const val SEG_TOP = 6f
    private const val SEG_BOTTOM = 26f
    private const val GAP_PX = 20f

    fun create(
        schedule: ScheduleSnapshot?,
        nowMinute: Int,
        emergency: Boolean,
        dimmed: Boolean,
        trackColor: Int
    ): Bitmap {
        val bitmap = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        val radius = (SEG_BOTTOM - SEG_TOP) / 2f

        val offColor = android.graphics.Color.parseColor("#E2C285")
        val maybeColor = android.graphics.Color.parseColor("#C9AE6E")
        val onColor = android.graphics.Color.parseColor("#7BB8D4")

        if (emergency) {
            paint.color = offColor
            paint.alpha = if (dimmed) 120 else 245
            canvas.drawRoundRect(RectF(0f, SEG_TOP, W.toFloat(), SEG_BOTTOM), radius, radius, paint)
        } else if (schedule != null && schedule.today.isNotEmpty()) {
            val slots = ScheduleLogic.merged(schedule.today)
            val pxPerMin = W / 1440f
            for ((idx, slot) in slots.withIndex()) {
                paint.color = when (slot.status) {
                    SlotStatus.ON -> onColor
                    SlotStatus.OFF -> offColor
                    SlotStatus.MAYBE -> maybeColor
                }
                paint.alpha = if (dimmed) 110 else 255
                val left = (slot.startMin * pxPerMin).coerceIn(0f, W.toFloat())
                val right = (slot.endMin.coerceAtMost(1440) * pxPerMin).coerceIn(0f, W.toFloat())
                val drawRight = if (idx == slots.lastIndex) W.toFloat() else (right - GAP_PX).coerceAtLeast(left + 8f)
                if (drawRight - left > 3f) {
                    canvas.drawRoundRect(RectF(left, SEG_TOP, drawRight, SEG_BOTTOM), radius, radius, paint)
                }
            }
        } else {
            paint.color = trackColor
            paint.alpha = 255
            canvas.drawRoundRect(RectF(0f, SEG_TOP, W.toFloat(), SEG_BOTTOM), radius, radius, paint)
        }

        if (!dimmed) {
            paint.color = android.graphics.Color.parseColor("#141A22")
            paint.alpha = 255
            val x = (nowMinute.coerceIn(0, 1440) * (W / 1440f)).coerceIn(5f, W - 5f)
            canvas.drawRoundRect(RectF(x - 3.5f, 1f, x + 3.5f, H - 1f), 3f, 3f, paint)
        }

        return bitmap
    }
}
