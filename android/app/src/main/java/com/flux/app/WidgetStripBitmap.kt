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
 * Gapless 24h schedule strip with clean margins from card edges (5dp sides, 4dp bottom)
 * so it always sits fully inside the rounded 15dp card outline. Ends of the strip
 * have a soft 2dp corner radius; contiguous slots are drawn flush with no gaps.
 */
object WidgetStripBitmap {
    private const val W = 1200
    private const val H = 60
    private const val STRIP_RADIUS_DP = 2f

    fun create(
        schedule: ScheduleSnapshot?,
        nowMinute: Int,
        emergency: Boolean,
        dimmed: Boolean,
        trackColor: Int,
        cardRadiusDp: Float = 15f,
        widgetWidthDp: Float = 330f,
        insetDp: Float = 0.33f
    ): Bitmap {
        val bitmap = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        @Suppress("UNUSED_VARIABLE") val unusedCard = cardRadiusDp
        @Suppress("UNUSED_VARIABLE") val unusedInset = insetDp

        val rx = STRIP_RADIUS_DP * (W / widgetWidthDp.coerceAtLeast(120f))
        val ry = STRIP_RADIUS_DP * (H / 6f)
        val clipPath = Path().apply {
            addRoundRect(RectF(0f, 0f, W.toFloat(), H.toFloat()), rx, ry, Path.Direction.CW)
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
            canvas.drawRect(0f, 0f, W.toFloat(), H.toFloat(), paint)
        } else if (schedule != null && schedule.today.isNotEmpty()) {
            val slots = ScheduleLogic.merged(schedule.today)
            val pxPerMin = W / 1440f
            for (slot in slots) {
                paint.color = when (slot.status) {
                    SlotStatus.ON -> onColor
                    SlotStatus.OFF -> offColor
                    SlotStatus.MAYBE -> maybeColor
                }
                paint.alpha = if (dimmed) 110 else 255
                val left = (slot.startMin * pxPerMin).coerceIn(0f, W.toFloat())
                val right = (slot.endMin.coerceAtMost(1440) * pxPerMin).coerceIn(0f, W.toFloat())
                if (right - left > 0.5f) {
                    canvas.drawRect(left, 0f, right, H.toFloat(), paint)
                }
            }
        } else {
            paint.color = trackColor
            paint.alpha = 255
            canvas.drawRect(0f, 0f, W.toFloat(), H.toFloat(), paint)
        }

        if (!dimmed) {
            paint.color = android.graphics.Color.parseColor("#1B2633")
            paint.alpha = 255
            val x = (nowMinute.coerceIn(0, 1440) * (W / 1440f)).coerceIn(5f, W - 5f)
            canvas.drawRect(x - 3f, 0f, x + 3f, H.toFloat(), paint)
        }

        canvas.restore()
        return bitmap
    }
}
