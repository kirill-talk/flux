package com.flux.app

import android.app.Application
import androidx.appcompat.app.AppCompatDelegate
import com.flux.app.data.local.AppStore
import com.flux.app.data.local.CredentialsStore
import com.flux.app.data.repository.AppContainer
import com.flux.app.domain.ThemeMode

class FluxApplication : Application() {

    override fun onCreate() {
        super.onCreate()
        CredentialsStore.migrateLegacy(this)
        AppContainer.init(this)
        applyTheme(AppStore.getThemeMode(this))
    }

    companion object {
        fun applyTheme(mode: ThemeMode) {
            val nightMode = when (mode) {
                ThemeMode.SYSTEM -> AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM
                ThemeMode.LIGHT -> AppCompatDelegate.MODE_NIGHT_NO
                ThemeMode.DARK -> AppCompatDelegate.MODE_NIGHT_YES
            }
            AppCompatDelegate.setDefaultNightMode(nightMode)
        }
    }
}
