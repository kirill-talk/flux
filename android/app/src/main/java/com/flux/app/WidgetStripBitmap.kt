package com.flux.app

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import com.flux.app.domain.ScheduleLogic
import com.flux.app.domain.ScheduleSnapshot
import com.flux.app.domain.SlotStatus

/**
 * Full-bleed 24h schedule strip pinned flush to the bottom and side edges of the widget card.
 * Bottom corners are clipped with an elliptical path in bitmap coordinates that maps under
 * fitXY to an exact circle of cardRadiusDp on screen (no overhang outside rounded corners).
 * View height is 8dp: bar occupies bottom 6dp, marker protrudes 2dp above the bar to bottom edge.
 */
object WidgetStripBitmap {
    private const val W = 1200
    private const val H = 80
    private const val SEG_TOP = 20f
    private const val SEG_BOTTOM = H.toFloat()
    private const val VIEW_HEIGHT_DP = 8f
    private const val GAP_PX = 12f

    fun create(
        schedule: ScheduleSnapshot?,
        nowMinute: Int,
        emergency: Boolean,
        dimmed: Boolean,
        trackColor: Int,
        cardRadiusDp: Float = 20f,
        widgetWidthDp: Float = 330f
    ): Bitmap {
        val bitmap = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        // Clip only bottom corners to exact card radius; top edge stays open for the protruding now-marker.
        val sx = widgetWidthDp.coerceAtLeast(120f) / W
        val sy = VIEW_HEIGHT_DP / H
        val rxBmp = cardRadiusDp / sx
        val ryBmp = cardRadiusDp / sy
        val clipPath = Path().apply {
            addRoundRect(RectF(0f, -1000f, W.toFloat(), H.toFloat()), rxBmp, ryBmp, Path.Direction.CW)
        }
        canvas.save()
        canvas.clipPath(clipPath)

        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        val offColor = android.graphics.Color.parseColor("#DFC08E")
        val maybeColor = android.graphics.Color.parseColor("#CBB077")
        val onColor = android.graphics.Color.parseColor("#85B6D2")

        if (emergency) {
            paint.color = offColor
            paint.alpha = if (dimmed) 120 else 255
            canvas.drawRect(0f, SEG_TOP, W.toFloat(), SEG_BOTTOM, paint)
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
                val drawRight = if (idx == slots.lastIndex) W.toFloat() else (right - GAP_PX).coerceAtLeast(left + 6f)
                if (drawRight - left > 2f) {
                    canvas.drawRect(left, SEG_TOP, drawRight, SEG_BOTTOM, paint)
                }
            }
        } else {
            paint.color = trackColor
            paint.alpha = 255
            canvas.drawRect(0f, SEG_TOP, W.toFloat(), SEG_BOTTOM, paint)
        }

        if (!dimmed) {
            paint.color = android.graphics.Color.parseColor("#1B2633")
            paint.alpha = 255
            val x = (nowMinute.coerceIn(0, 1440) * (W / 1440f)).coerceIn(6f, W - 6f)
            canvas.drawRect(x - 3.5f, 0f, x + 3.5f, H.toFloat(), paint)
        }

        canvas.restore()
        return bitmap
    }
}
