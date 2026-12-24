package com.flux.app.ui

import android.appwidget.AppWidgetManager
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.Switch
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.flux.app.BatteryWidgetProvider
import com.flux.app.MainActivity
import com.flux.app.R
import com.flux.app.WidgetWorkScheduler
import com.flux.app.data.local.AppStore
import com.flux.app.data.repository.AppContainer
import com.flux.app.domain.TelemetryMode
import kotlinx.coroutines.launch

/** Standalone settings screen used when placing or reconfiguring the Flux home-screen widget. */
class WidgetConfigureActivity : AppCompatActivity() {

    private var appWidgetId: Int = AppWidgetManager.INVALID_APPWIDGET_ID
    private lateinit var statusText: TextView
    private lateinit var saveBtn: Button

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setResult(RESULT_CANCELED)
        AppContainer.ensure(this)
        setContentView(R.layout.activity_configure)

        appWidgetId = intent?.extras?.getInt(
            AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID
        ) ?: AppWidgetManager.INVALID_APPWIDGET_ID

        val accountEdit = findViewById<EditText>(R.id.edit_account)
        val passEdit = findViewById<EditText>(R.id.edit_password)
        val urlEdit = findViewById<EditText>(R.id.edit_api_url)
        val groupEdit = findViewById<EditText>(R.id.edit_group)
        val intervalEdit = findViewById<EditText>(R.id.edit_interval)
        val directSwitch = findViewById<Switch>(R.id.switch_direct)
        statusText = findViewById(R.id.text_status)
        saveBtn = findViewById(R.id.btn_save)

        accountEdit.setText(AppStore.getAccount(this))
        urlEdit.setText(AppStore.getProxyUrl(this))
        groupEdit.setText(AppStore.getScheduleGroup(this))
        intervalEdit.setText(AppStore.getUpdateIntervalMinutes(this).toString())
        directSwitch.isChecked = AppStore.getMode(this) == TelemetryMode.DIRECT

        findViewById<Button>(R.id.btn_open_app).setOnClickListener {
            val i = Intent(this, MainActivity::class.java)
            i.putExtra(MainActivity.EXTRA_LAUNCH_PATH, "overview")
            startActivity(i)
        }

        saveBtn.setOnClickListener {
            val account = accountEdit.text.toString().trim()
            val pass = passEdit.text.toString()
            val storedPass = com.flux.app.data.local.CredentialsStore.getPassword(this)
            if (account.isBlank() || (pass.isBlank() && storedPass.isBlank())) {
                showStatus("Введіть логін і пароль LuxpowerTek", true)
                return@setOnClickListener
            }
            val mode = if (directSwitch.isChecked) TelemetryMode.DIRECT else TelemetryMode.PROXY
            val proxyUrl = urlEdit.text.toString().trim().ifBlank { AppStore.DEFAULT_PROXY_URL }
            val interval = intervalEdit.text.toString().toIntOrNull()?.coerceIn(15, 120) ?: 15

            AppStore.saveConnectionConfig(this, mode, proxyUrl, "", account, pass.ifBlank { null }, AppStore.getSerial(this))
            AppStore.saveScheduleConfig(
                this, AppStore.getScheduleSourceMode(this), groupEdit.text.toString().trim(),
                AppStore.getScheduleCustomUrl(this)
            )
            AppStore.saveAppearanceConfig(
                this, AppStore.getThemeMode(this), AppStore.getWidgetThemeMode(this), interval
            )

            saveBtn.isEnabled = false
            showStatus("Збережено. Перевіряю підключення…", false)
            lifecycleScope.launch {
                val result = AppContainer.telemetryRepository.refreshTelemetry()
                AppContainer.scheduleRepository.refreshScheduleIfStale()
                runOnUiThread {
                    saveBtn.isEnabled = true
                    if (result.isSuccess) {
                        WidgetWorkScheduler.schedulePeriodic(this@WidgetConfigureActivity)
                        BatteryWidgetProvider.updateAllWidgets(this@WidgetConfigureActivity)
                        showStatus("Підключено · віджет оновлено ✓", false)
                        finishWithResultOk()
                    } else {
                        showStatus("Збережено, але помилка з’єднання. Перевірте логін/URL.", true)
                    }
                }
            }
        }
    }

    private fun finishWithResultOk() {
        val out = Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
        setResult(RESULT_OK, out)
        statusText.postDelayed({ finish() }, 700)
    }

    private fun showStatus(text: String, isError: Boolean) {
        statusText.text = text
        statusText.setTextColor(Color.parseColor(if (isError) "#E58E82" else "#8CCDB9"))
    }
}
