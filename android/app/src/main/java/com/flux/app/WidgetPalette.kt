package com.flux.app

import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import com.flux.app.data.local.AppStore
import com.flux.app.domain.ThemeMode

data class WidgetPalette(
    val bgRes: Int,
    val textPrimary: Int,
    val textSecondary: Int,
    val trackColor: Int,
    val dividerColor: Int
)

object WidgetPaletteResolver {
    fun resolve(context: Context): WidgetPalette {
        val night = when (AppStore.getWidgetThemeMode(context)) {
            ThemeMode.LIGHT -> false
            ThemeMode.DARK -> true
            ThemeMode.SYSTEM -> (context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        }
        return if (night) {
            WidgetPalette(
                bgRes = R.drawable.widget_flux_bg_dark,
                textPrimary = Color.parseColor("#F1F5F9"),
                textSecondary = Color.parseColor("#BAC4D0"),
                trackColor = Color.parseColor("#20262D"),
                dividerColor = Color.parseColor("#40FFFFFF")
            )
        } else {
            WidgetPalette(
                bgRes = R.drawable.widget_flux_bg_light,
                textPrimary = Color.parseColor("#1C222A"),
                textSecondary = Color.parseColor("#4B5563"),
                trackColor = Color.parseColor("#B0C4D0"),
                dividerColor = Color.parseColor("#30000000")
            )
        }
    }
}
