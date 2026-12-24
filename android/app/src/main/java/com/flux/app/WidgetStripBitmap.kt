package com.flux.app

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import com.flux.app.domain.ScheduleSnapshot
import com.flux.app.domain.SlotStatus

/**
 * Full-bleed 24h schedule strip with clean bottom-corner rounding matching the card's bottom radius
 * and a crisp now-marker. Width is never over-clipped (uses a Path clip instead of ellipses).
 */
object WidgetStripBitmap {
    private const val W = 1080
    private const val H = 22
    private const val CORNER_PX = 46f // ~14dp radius at 344dp widget width

    fun create(
        schedule: ScheduleSnapshot?,
        nowMinute: Int,
        emergency: Boolean,
        dimmed: Boolean,
        trackColor: Int
    ): Bitmap {
        val bitmap = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        // Clip to bottom-rounded rect matching card radius (card corners at bottom only)
        val clipPath = Path().apply {
            addRoundRect(RectF(0f, -CORNER_PX, W.toFloat(), H.toFloat()), CORNER_PX, CORNER_PX, Path.Direction.CW)
        }
        canvas.save()
        canvas.clipPath(clipPath)

        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = trackColor }
        canvas.drawRect(0f, 0f, W.toFloat(), H.toFloat(), paint)

        val offColor = android.graphics.Color.parseColor("#E2C285")
        val maybeColor = android.graphics.Color.parseColor("#C9AE6E")
        val onColor = android.graphics.Color.parseColor("#7BB8D4")

        if (emergency) {
            paint.shader = LinearGradient(0f, 0f, W.toFloat(), 0f, intArrayOf(offColor, maybeColor, offColor), null, Shader.TileMode.CLAMP)
            canvas.drawRect(0f, 0f, W.toFloat(), H.toFloat(), paint)
            paint.shader = null
        } else if (schedule != null) {
            val pxPerMin = W / 1440f
            for (slot in schedule.today) {
                paint.color = when (slot.status) {
                    SlotStatus.ON -> onColor
                    SlotStatus.OFF -> offColor
                    SlotStatus.MAYBE -> maybeColor
                }
                val isCurrent = nowMinute in slot.startMin until slot.endMin
                paint.alpha = when { dimmed -> 96; isCurrent -> 255; else -> 220 }
                val left = slot.startMin * pxPerMin
                val right = slot.endMin.coerceAtMost(1440) * pxPerMin
                // 2px hairline gap between segments like Stitch widget design
                if (right - left > 2f) canvas.drawRect(left, 0f, right - 1.5f, H.toFloat(), paint)
            }
            paint.alpha = 255
            if (!dimmed) {
                paint.color = android.graphics.Color.parseColor("#1C222A")
                val x = (nowMinute * pxPerMin).coerceIn(2f, W - 4f)
                canvas.drawRect(x - 2.5f, -2f, x + 2.5f, H.toFloat() + 2f, paint)
            }
        }

        canvas.restore()
        return bitmap
    }
}
