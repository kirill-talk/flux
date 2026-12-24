package com.flux.app

import android.content.Context
import android.graphics.Color

data class WidgetPalette(
    val bgRes: Int,
    val textPrimary: Int,
    val textSecondary: Int,
    val trackColor: Int,
    val dividerColor: Int
)

object WidgetPaletteResolver {
    /** Widget design is always light sky-blue with dark ink text (never dark theme). */
    fun resolve(@Suppress("UNUSED_PARAMETER") context: Context): WidgetPalette =
        WidgetPalette(
            bgRes = R.drawable.widget_flux_bg_sky,
            textPrimary = Color.parseColor("#1B2633"),
            textSecondary = Color.parseColor("#2E3D4D"),
            trackColor = Color.parseColor("#8FA9BC"),
            dividerColor = Color.parseColor("#38233344")
        )
}
