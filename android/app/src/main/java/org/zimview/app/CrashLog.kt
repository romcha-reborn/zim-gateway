package org.zimview.app

import android.content.Context
import android.os.Build
import android.util.Log
import java.io.File
import java.util.Date

/**
 * Если приложение упало — сохраняем стектрейс в filesDir и показываем при следующем запуске,
 * чтобы было что прислать для разбора (logcat на телефоне без компьютера недоступен).
 */
object CrashLog {

    private const val FILE_NAME = "last-crash.txt"

    fun install(context: Context) {
        val app = context.applicationContext
        val previous = Thread.getDefaultUncaughtExceptionHandler()

        Thread.setDefaultUncaughtExceptionHandler { thread, error ->
            try {
                val text = buildString {
                    append("Время: ").append(Date()).append('\n')
                    append("Устройство: ").append(Build.MANUFACTURER).append(' ').append(Build.MODEL)
                    append(", Android ").append(Build.VERSION.RELEASE)
                    append(" (API ").append(Build.VERSION.SDK_INT).append(")\n")
                    append("Поток: ").append(thread.name).append("\n\n")
                    append(Log.getStackTraceString(error))
                }
                File(app.filesDir, FILE_NAME).writeText(text, Charsets.UTF_8)
            } catch (ignored: Exception) {
                // не смогли записать — не мешаем системе обработать падение
            }
            previous?.uncaughtException(thread, error)
        }
    }

    fun read(context: Context): String? {
        val file = File(context.filesDir, FILE_NAME)
        if (!file.isFile) return null
        return try {
            val text = file.readText(Charsets.UTF_8)
            if (text.isBlank()) null else text
        } catch (err: Exception) {
            null
        }
    }

    fun clear(context: Context) {
        try {
            File(context.filesDir, FILE_NAME).delete()
        } catch (err: Exception) {
            // ignore
        }
    }
}
