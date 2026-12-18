package org.zimview.app

import android.Manifest
import android.app.Notification
import android.content.Context
import android.content.Intent
import android.os.Environment
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.android.controller.ActivityController
import org.robolectric.annotation.Config
import org.robolectric.annotation.Implementation
import org.robolectric.annotation.Implements
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/**
 * Robolectric не умеет Environment.isExternalStorageManager() и падает внутри android.os.Environment,
 * поэтому подменяем ответ «доступ ко всем файлам выдан».
 */
@Implements(Environment::class)
class ShadowEnvironmentCompat {
    companion object {
        @JvmStatic
        var granted = false

        @JvmStatic
        @Implementation
        fun isExternalStorageManager(): Boolean = granted
    }
}

/**
 * Запуск настоящего MainActivity на JVM против реальных ресурсов и манифеста.
 * Ловит падения старта, которые не видны обычным юнит-тестам (например, NPE в paintBars на API 30+).
 */
@RunWith(RobolectricTestRunner::class)
@Config(shadows = [ShadowEnvironmentCompat::class], qualifiers = "ru")
class LaunchSmokeTest {

    @Before
    fun setUp() {
        ShadowEnvironmentCompat.granted = false
    }

    @After
    fun tearDown() {
        ShadowEnvironmentCompat.granted = false
        ServerService.port = 0
        ServerService.running = false
    }

    private fun launch(): ActivityController<MainActivity> =
        Robolectric.buildActivity(MainActivity::class.java).setup()

    private fun views(root: View): List<View> {
        val out = ArrayList<View>()
        fun walk(view: View) {
            out.add(view)
            if (view is ViewGroup) {
                for (i in 0 until view.childCount) walk(view.getChildAt(i))
            }
        }
        walk(root)
        return out
    }

    private fun texts(root: View): List<String> =
        views(root).filterIsInstance<TextView>().map { it.text.toString() }

    private fun buttons(root: View): List<Button> = views(root).filterIsInstance<Button>()

    private fun assertPermissionScreen(sdk: Int) {
        val activity = launch().get()
        val texts = texts(activity.window.decorView)
        assertTrue("API $sdk: $texts", texts.any { it.contains("Нужен доступ к файлам") })
        assertTrue(buttons(activity.window.decorView).any { it.text.toString() == "Открыть настройки доступа" })
    }

    @Test
    @Config(sdk = [29])
    fun `запуск без доступа к файлам не падает на API 29`() {
        assertPermissionScreen(29)
    }

    @Test
    @Config(sdk = [35])
    fun `запуск без доступа к файлам не падает на API 35`() {
        assertPermissionScreen(35)
    }

    @Test
    @Config(sdk = [29])
    fun `с выданным разрешением на чтение показывается главный экран`() {
        shadowOf(RuntimeEnvironment.getApplication())
            .grantPermissions(Manifest.permission.READ_EXTERNAL_STORAGE)
        val activity = launch().get()
        assertTrue(texts(activity.window.decorView).any { it.contains("Блокнот не выбран") })
    }

    @Test
    @Config(sdk = [35])
    fun `без выбранного блокнота кнопка открытия ведёт в настройки`() {
        ShadowEnvironmentCompat.granted = true
        val activity = launch().get()
        val root = activity.window.decorView
        assertTrue(texts(root).any { it.contains("Блокнот не выбран") })

        buttons(root).first { it.text.toString() == "Открыть блокнот в браузере" }.performClick()

        val input = views(root).filterIsInstance<EditText>().single()
        assertEquals(Notebooks.DEFAULT_PATH, input.text.toString())
    }

    @Test
    @Config(sdk = [35])
    fun `главный экран и настройки показывают новое название и текст про notebook zim`() {
        ShadowEnvironmentCompat.granted = true
        val activity = launch().get()
        val root = activity.window.decorView

        val main = texts(root)
        assertTrue(main.toString(), main.any { it == "Zim Gateway" })
        assertTrue(main.toString(), main.none { it == "Zim" })
        assertTrue(main.toString(), main.none { it.contains("Zim Viewer") })

        buttons(root).first { it.text.toString() == "Настройки" }.performClick()

        val settings = texts(root)
        assertTrue(
            settings.toString(),
            settings.any { it == "Папка блокнота Zim — та, где лежит notebook.zim." },
        )
        assertFalse(settings.toString(), settings.any { it.contains("страницы .txt") })
        assertTrue(settings.toString(), settings.any { it == "Язык интерфейса" })
        assertTrue(buttons(root).any { it.text.toString() == "Русский" })
        assertTrue(buttons(root).any { it.text.toString() == "English" })
    }

    @Test
    @Config(sdk = [35], qualifiers = "en")
    fun `для en-системы интерфейс английский, есть переключатель языка`() {
        ShadowEnvironmentCompat.granted = true
        val activity = launch().get()
        val root = activity.window.decorView

        val main = texts(root)
        assertTrue(main.toString(), main.any { it == "Zim Gateway" })
        assertTrue(main.toString(), main.any { it == "Settings" })
        assertTrue(main.toString(), main.any { it.contains("Server stopped") })
        assertFalse(main.toString(), main.any { it.contains("Настройки") || it.contains("Блокнот не выбран") })

        buttons(root).first { it.text.toString() == "Settings" }.performClick()
        val settings = texts(root)
        assertTrue(settings.toString(), settings.any { it == "Interface language" })
        assertTrue(settings.toString(), settings.any { it.contains("notebook.zim") })
        assertTrue(buttons(root).any { it.text.toString() == "Русский" })
        assertEquals("en", AppLocale.code(activity))
        assertEquals("http://127.0.0.1:8765/__zim/?lang=en", AppLocale.viewerUrl(activity, 8765))
    }

    @Test
    @Config(sdk = [35], qualifiers = "ru")
    fun `выбранный в настройках язык сохраняется и переключает интерфейс`() {
        ShadowEnvironmentCompat.granted = true
        val activity = launch().get()
        val root = activity.window.decorView
        buttons(root).first { it.text.toString() == "Настройки" }.performClick()
        assertEquals("http://127.0.0.1:8765/__zim/?lang=ru", AppLocale.viewerUrl(activity, 8765))

        buttons(root).first { it.text.toString() == "English" }.performClick()

        val prefs = RuntimeEnvironment.getApplication().getSharedPreferences("zimview", Context.MODE_PRIVATE)
        assertEquals("en", prefs.getString("lang", null))
        assertEquals("en", AppLocale.code(RuntimeEnvironment.getApplication()))

        // новый запуск идёт уже на английском
        val fresh = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        val freshTexts = texts(fresh.window.decorView)
        assertTrue(freshTexts.toString(), freshTexts.any { it == "Zim Gateway" })
        assertTrue(freshTexts.toString(), freshTexts.any { it == "Settings" })
        assertFalse(freshTexts.toString(), freshTexts.any { it == "Настройки" })
    }

    @Test
    @Config(sdk = [35], qualifiers = "ru")
    fun `язык из настроек важнее системного`() {
        ShadowEnvironmentCompat.granted = true
        val app = RuntimeEnvironment.getApplication()
        app.getSharedPreferences("zimview", Context.MODE_PRIVATE).edit().putString("lang", "en").apply()

        val activity = launch().get()
        val main = texts(activity.window.decorView)
        assertTrue(main.toString(), main.any { it == "Zim Gateway" })
        assertTrue(main.toString(), main.any { it == "Settings" })
        assertFalse(main.toString(), main.any { it == "Настройки" })
        assertEquals("http://127.0.0.1:8765/__zim/?lang=en", AppLocale.viewerUrl(activity, 8765))
    }

    @Test
    @Config(sdk = [35])
    fun `карточка прошлого падения показывается и закрывается`() {
        ShadowEnvironmentCompat.granted = true
        val files = RuntimeEnvironment.getApplication().filesDir
        val crashFile = File(files, "last-crash.txt")
        crashFile.writeText("Время: тест\njava.lang.RuntimeException: boom", Charsets.UTF_8)

        val activity = launch().get()
        val root = activity.window.decorView
        val texts = texts(root)
        assertTrue(texts.toString(), texts.any { it.contains("Прошлый запуск завершился ошибкой") })
        assertTrue(texts.toString(), texts.any { it.contains("boom") })

        buttons(root).first { it.text.toString() == "Закрыть" }.performClick()

        assertFalse(crashFile.exists())
        assertFalse(texts(root).any { it.contains("Прошлый запуск завершился ошибкой") })
    }

    @Test
    @Config(sdk = [35])
    fun `служба поднимает сервер и отдаёт вьюер и индекс`() {
        val notebook = File(RuntimeEnvironment.getApplication().cacheDir, "nb-" + System.nanoTime())
        notebook.mkdirs()
        File(notebook, "notebook.zim").writeText("[Notebook]\nname=t\nhome=Start\n", Charsets.UTF_8)
        File(notebook, "Start.txt").writeText("====== Start ======\n", Charsets.UTF_8)

        val intent = Intent(RuntimeEnvironment.getApplication(), ServerService::class.java)
            .setAction(ServerService.ACTION_START)
            .putExtra(ServerService.EXTRA_NOTEBOOK, notebook.absolutePath)
        val controller = Robolectric.buildService(ServerService::class.java, intent).create().startCommand(0, 1)

        try {
            val port = ServerService.port
            assertTrue("сервер должен занять порт", port != 0)
            assertTrue(ServerService.running)

            val viewer = get("http://127.0.0.1:$port/__zim/")
            assertEquals(200, viewer.first)
            assertTrue(viewer.second.contains("<html", ignoreCase = true))

            val index = get("http://127.0.0.1:$port/__zim/index.json")
            assertEquals(200, index.first)
            assertTrue(index.second.contains("Start"))

            val notification = shadowOf(controller.get()).lastForegroundNotification
            assertNotNull("уведомление о работающем сервере должно быть", notification)
            assertEquals(
                "Zim Gateway: сервер работает",
                notification.extras.getCharSequence(Notification.EXTRA_TITLE)?.toString(),
            )
            assertTrue(
                "в адресе уведомления должен быть язык интерфейса: " + notification.extras.getCharSequence(Notification.EXTRA_TEXT),
                notification.extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty().contains("?lang=ru"),
            )
        } finally {
            controller.destroy()
            notebook.deleteRecursively()
        }
        assertFalse(ServerService.running)
    }

    private fun get(url: String): Pair<Int, String> {
        val conn = URL(url).openConnection() as HttpURLConnection
        conn.connectTimeout = 3000
        conn.readTimeout = 3000
        return try {
            val code = conn.responseCode
            val body = (if (code in 200..299) conn.inputStream else conn.errorStream)
                ?.use { it.readBytes() }?.toString(Charsets.UTF_8) ?: ""
            code to body
        } finally {
            conn.disconnect()
        }
    }
}
