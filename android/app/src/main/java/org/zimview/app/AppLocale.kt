package org.zimview.app

import android.content.Context
import android.content.res.Configuration
import java.util.Locale

/**
 * Язык интерфейса: «ru» или «en», выбранный в настройках. Если не выбран — системный:
 * английский для en-системы, иначе русский (язык ресурсов по умолчанию).
 */
object AppLocale {
    const val PREFS = "zimview"
    const val KEY_LANG = "lang"
    const val RU = "ru"
    const val EN = "en"

    /** Сохранённый в настройках язык или null, если пользователь ещё не выбирал. */
    fun saved(context: Context): String? {
        val value = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_LANG, null)
        return if (value == RU || value == EN) value else null
    }

    /** Язык, на котором реально говорит интерфейс приложения. */
    fun code(context: Context): String {
        saved(context)?.let { return it }
        val locales = context.resources.configuration.locales
        val system = if (locales.isEmpty) "" else locales[0].language.lowercase(Locale.ROOT)
        return if (system == EN) EN else RU
    }

    /** Контекст с ресурсами на выбранном языке — для attachBaseContext у Activity и Service. */
    fun wrap(base: Context): Context {
        val lang = saved(base) ?: return base
        val config = Configuration(base.resources.configuration)
        config.setLocale(Locale(lang))
        return base.createConfigurationContext(config)
    }

    /** Адрес вьюера с языком интерфейса: его понимает viewer/zimview.js (?lang=ru|en). */
    fun viewerUrl(context: Context, port: Int, path: String = "/__zim/"): String =
        "http://127.0.0.1:$port$path?lang=${code(context)}"
}
