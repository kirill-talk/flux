package com.flux.app

import android.content.Context
import android.graphics.Color

data class WidgetPalette(
    val bgRes: Int,
    val textPrimary: Int,
    val textSecondary: Int,
    val trackColor: Int,
    val dividerColor: Int,
    val cardRadiusDp: Float = 15f
)

object WidgetPaletteResolver {
    /** Frosted glass widget design: translucent white card with light rim, dark ink text (never dark theme). */
    fun resolve(@Suppress("UNUSED_PARAMETER") context: Context): WidgetPalette =
        WidgetPalette(
            bgRes = R.drawable.widget_flux_bg_light,
            textPrimary = Color.parseColor("#1B2633"),
            textSecondary = Color.parseColor("#2E3D4D"),
            trackColor = Color.parseColor("#BFC9D2"),
            dividerColor = Color.parseColor("#2E1B2633"),
            cardRadiusDp = 15f
        )
}
