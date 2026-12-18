package org.zimview.app

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.Settings
import android.view.View
import android.view.WindowInsetsController
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import java.io.File
import android.app.Activity

/**
 * Приложение — только пульт для локального сервера: выбрать блокнот, запустить сервер,
 * открыть его в системном браузере, остановить. Весь просмотр — на стороне браузера.
 */
class MainActivity : Activity() {

    private var notebook: File? = null
    private var screen = SCREEN_MAIN
    private var statusView: TextView? = null

    override fun attachBaseContext(newBase: Context) {
        super.attachBaseContext(AppLocale.wrap(newBase))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        CrashLog.install(this)

        val saved = prefs().getString(KEY_NOTEBOOK, null)
        if (!saved.isNullOrBlank()) {
            val dir = File(saved)
            if (Notebooks.looksLikeNotebook(dir)) notebook = dir
        }

        // после recreate() (например, при смене языка) остаёмся на том же экране
        screen = savedInstanceState?.getString(STATE_SCREEN) ?: SCREEN_MAIN
        paintBars()
        if (screen == SCREEN_SETTINGS) showSettings() else showMain()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putString(STATE_SCREEN, screen)
    }

    override fun onResume() {
        super.onResume()
        // главный экран перерисовывается всегда: могли вернуться из настроек доступа или из браузера
        if (screen == SCREEN_MAIN) showMain()
    }

    // ------------------------------------------------------------------ экран

    private fun showMain() {
        screen = SCREEN_MAIN

        val col = column(getString(R.string.app_name), getString(R.string.tagline))

        // если прошлый запуск упал — показываем отчёт
        val crash = CrashLog.read(this)
        if (crash != null) col.add(crashCard(crash), 16)

        if (!hasStorageAccess()) {
            col.add(card(getString(R.string.perm_title), getString(R.string.perm_body)), 18)
            col.add(button(getString(R.string.perm_button)) { openAllFilesSettings() }, 10)
            bind(col)
            return
        }

        val dir = notebook
        val running = ServerService.running && ServerService.port != 0

        val status = TextView(this).apply {
            textSize = 15f
            setTextIsSelectable(true)
            setPadding(dp(14), dp(12), dp(14), dp(12))
            text = when {
                running -> getString(R.string.status_running, AppLocale.viewerUrl(this@MainActivity, ServerService.port))
                dir == null -> getString(R.string.status_no_notebook)
                else -> getString(R.string.status_stopped, dir.absolutePath)
            }
        }
        col.add(status, 20)
        statusView = status

        col.add(button(getString(R.string.open_browser), primary = true) { openNotebook() }, 16)

        val stop = button(getString(R.string.stop_server)) { stopServer() }
        stop.isEnabled = running
        col.add(stop, 10)

        col.add(button(getString(R.string.settings)) { showSettings() }, 10)

        if (running) {
            col.add(card(getString(R.string.hint_running_title), getString(R.string.hint_running)), 20)
        } else {
            col.add(card(getString(R.string.hint_title), getString(R.string.hint_body)), 20)
        }

        bind(col)
    }

    private fun crashCard(text: String): LinearLayout {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(12), dp(14), dp(12))
            setBackgroundColor(0xFFFFF3E0.toInt())
        }

        box.add(TextView(this).apply {
            this.text = getString(R.string.crash_title)
            textSize = 16f
            setTypeface(typeface, Typeface.BOLD)
            setTextColor(0xFF7A3E00.toInt())
        })
        box.add(TextView(this).apply {
            this.text = text.take(900)
            textSize = 12f
            setTextIsSelectable(true)
            setPadding(0, dp(6), 0, dp(6))
            setTextColor(0xFF3E2A00.toInt())
        })

        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        row.add(button(getString(R.string.copy)) {
            copyToClipboard(text)
            toast(getString(R.string.copied))
        }, 0, weight = 1f)
        row.add(button(getString(R.string.close)) {
            CrashLog.clear(this)
            showMain()
        }, 0, weight = 1f, leftMarginDp = 8)
        box.add(row, 4)
        return box
    }

    private fun showSettings() {
        screen = SCREEN_SETTINGS

        val col = column(getString(R.string.settings), getString(R.string.settings_body))

        val input = EditText(this).apply {
            hint = getString(R.string.path_hint)
            setText(notebook?.absolutePath ?: Notebooks.DEFAULT_PATH)
            setSingleLine()
            setSelection(text.length)
        }
        col.add(input, 18)

        col.add(button(getString(R.string.save)) {
            val dir = File(input.text.toString().trim())
            if (Notebooks.looksLikeNotebook(dir)) choose(dir) else toast(getString(R.string.bad_path))
        }, 8)

        val status = TextView(this).apply {
            text = getString(R.string.scan_running)
            textSize = 14f
            setPadding(0, dp(12), 0, dp(4))
        }
        col.add(status, 14)

        val found = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        col.add(found, 4)

        Thread {
            val dirs = Notebooks.findCandidates()
            runOnUiThread {
                if (isFinishing || screen != SCREEN_SETTINGS) return@runOnUiThread
                status.text = if (dirs.isEmpty()) getString(R.string.scan_empty) else getString(R.string.scan_found)
                for (dir in dirs) {
                    found.add(button(dir.absolutePath) {
                        input.setText(dir.absolutePath)
                        choose(dir)
                    }, 6)
                }
            }
        }.start()

        // язык интерфейса: приложение и вьюер в браузере
        val currentLang = AppLocale.code(this)
        val langBox = card(getString(R.string.lang_title), getString(R.string.lang_body))
        val langRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        langRow.add(button(getString(R.string.lang_ru), primary = currentLang == AppLocale.RU) {
            setLanguage(AppLocale.RU)
        }, 0, weight = 1f)
        langRow.add(button(getString(R.string.lang_en), primary = currentLang == AppLocale.EN) {
            setLanguage(AppLocale.EN)
        }, 0, weight = 1f, leftMarginDp = 8)
        langBox.add(langRow, 10)
        col.add(langBox, 18)

        col.add(button(getString(R.string.back)) { showMain() }, 20)

        bind(col)
    }

    private fun setLanguage(lang: String) {
        if (AppLocale.saved(this) == lang) return
        prefs().edit().putString(AppLocale.KEY_LANG, lang).apply()
        recreate()
    }

    private fun choose(dir: File) {
        prefs().edit().putString(KEY_NOTEBOOK, dir.absolutePath).apply()
        notebook = dir
        showMain()
    }

    private fun bind(content: View) {
        val scroll = ScrollView(this).apply {
            isFillViewport = true
            addView(content)
        }
        setContentView(scroll)
    }

    // ---------------------------------------------------------------- сервер

    private fun openNotebook() {
        if (!hasStorageAccess()) {
            openAllFilesSettings()
            return
        }
        val dir = notebook
        if (dir == null || !Notebooks.looksLikeNotebook(dir)) {
            showSettings()
            return
        }

        if (ServerService.running && ServerService.port != 0) {
            launchBrowser(ServerService.port)
            return
        }

        askNotifications()

        val intent = Intent(this, ServerService::class.java)
            .setAction(ServerService.ACTION_START)
            .putExtra(ServerService.EXTRA_NOTEBOOK, dir.absolutePath)
        startForegroundService(intent)

        statusView?.text = getString(R.string.status_starting)

        // порт выбирает система — ждём его появления (обычно это единицы миллисекунд)
        Thread {
            var waited = 0
            while (waited < 4000 && ServerService.port == 0 && ServerService.lastError == null) {
                try {
                    Thread.sleep(40)
                } catch (err: InterruptedException) {
                    break
                }
                waited += 40
            }
            runOnUiThread {
                if (isFinishing) return@runOnUiThread
                val port = ServerService.port
                if (port != 0) {
                    launchBrowser(port)
                } else {
                    val reason = ServerService.lastError
                    toast(if (reason != null) getString(R.string.err_server, reason) else getString(R.string.err_server_timeout))
                }
                showMain()
            }
        }.start()
    }

    private fun stopServer() {
        stopService(Intent(this, ServerService::class.java))
        ServerService.port = 0
        ServerService.running = false
        showMain()
    }

    private fun launchBrowser(port: Int) {
        val url = AppLocale.viewerUrl(this, port)
        try {
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (err: ActivityNotFoundException) {
            toast(getString(R.string.no_browser, url))
        }
    }

    private fun askNotifications() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
        if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return
        requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQ_NOTIFICATIONS)
    }

    // ---------------------------------------------------------------- доступ

    private fun hasStorageAccess(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Environment.isExternalStorageManager()
        } else {
            checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED
        }
    }

    private fun openAllFilesSettings() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            try {
                startActivity(
                    Intent(
                        Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
                        Uri.parse("package:$packageName"),
                    )
                )
                return
            } catch (err: Exception) {
                // некоторые прошивки не открывают настройки конкретного приложения
            }
            try {
                startActivity(Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION))
                return
            } catch (err: Exception) {
                // ниже — общий запрос разрешения
            }
        }
        requestPermissions(arrayOf(Manifest.permission.READ_EXTERNAL_STORAGE), REQ_STORAGE)
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray,
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQ_STORAGE) showMain()
    }

    // ------------------------------------------------------------------ мелочи

    private fun paintBars() {
        val night = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
            Configuration.UI_MODE_NIGHT_YES
        window.statusBarColor = getColor(R.color.status_bar)

        // window.insetsController у PhoneWindow берётся у DecorView и падает с NPE, пока тот не создан,
        // поэтому сначала создаём DecorView (на API < 30 он нужен и для systemUiVisibility).
        val decor = window.decorView

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val controller = window.insetsController ?: return
            val mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
            controller.setSystemBarsAppearance(if (night) 0 else mask, mask)
        } else {
            @Suppress("DEPRECATION")
            decor.systemUiVisibility = if (night) 0 else View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
        }
    }

    private fun copyToClipboard(text: String) {
        try {
            val manager = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            manager.setPrimaryClip(ClipData.newPlainText("Zim Gateway", text))
        } catch (err: Exception) {
            toast(getString(R.string.copy_failed))
        }
    }

    private fun column(title: String, body: String): LinearLayout {
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(22), dp(28), dp(22), dp(28))
        }
        col.add(TextView(this).apply {
            text = title
            textSize = 24f
            setTypeface(typeface, Typeface.BOLD)
        })
        col.add(TextView(this).apply {
            text = body
            textSize = 15f
            setPadding(0, dp(6), 0, 0)
        }, 2)
        return col
    }

    private fun card(title: String, body: String): LinearLayout {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(12), dp(14), dp(12))
            setBackgroundColor(getColor(R.color.card))
        }
        box.add(TextView(this).apply {
            text = title
            textSize = 15f
            setTypeface(typeface, Typeface.BOLD)
        })
        box.add(TextView(this).apply {
            text = body
            textSize = 14f
            setPadding(0, dp(4), 0, 0)
        })
        return box
    }

    private fun button(label: String, primary: Boolean = false, action: () -> Unit): Button {
        return Button(this).apply {
            text = label
            isAllCaps = false
            if (primary) {
                textSize = 17f
            }
            setOnClickListener { action() }
        }
    }

    private fun LinearLayout.add(view: View, topMarginDp: Int = 0) {
        addView(
            view,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(topMarginDp) }
        )
    }

    private fun LinearLayout.add(view: View, topMarginDp: Int, weight: Float, leftMarginDp: Int = 0) {
        addView(
            view,
            LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, weight).apply {
                topMargin = dp(topMarginDp)
                marginStart = dp(leftMarginDp)
            }
        )
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun toast(message: String) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show()
    }

    private fun prefs() = getSharedPreferences(PREFS, MODE_PRIVATE)

    companion object {
        private const val PREFS = "zimview"
        private const val KEY_NOTEBOOK = "notebook"
        private const val REQ_STORAGE = 1001
        private const val REQ_NOTIFICATIONS = 1002

        private const val SCREEN_MAIN = "main"
        private const val SCREEN_SETTINGS = "settings"
        private const val STATE_SCREEN = "screen"
    }
}
