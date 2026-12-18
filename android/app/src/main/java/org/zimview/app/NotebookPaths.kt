package org.zimview.app

import java.io.File
import java.util.Locale

/**
 * Разбор путей из URL вьюера в файлы блокнота.
 * Отдельно от WebView, чтобы это можно было проверить обычными тестами на JVM.
 */
object NotebookPaths {

    /** Путь запроса -> файл блокнота. null, если выходим за пределы папки или файла нет. */
    fun resolveIn(root: File, path: String): File? {
        val decoded = decode(path).trimStart('/')
        if (decoded.isEmpty()) return null
        if (decoded.split('/').any { it == ".." || it == "." }) return null

        val file = File(root, decoded)
        val rootPath = try {
            root.canonicalPath
        } catch (err: Exception) {
            return null
        }
        val canonical = try {
            file.canonicalPath
        } catch (err: Exception) {
            return null
        }
        if (canonical != rootPath && !canonical.startsWith(rootPath + File.separator)) return null
        return if (file.isFile) file else null
    }

    /** Процентное декодирование без поблажек: «+» остаётся плюсом, как в пути, а не в форме. */
    fun decode(value: String): String {
        if (value.indexOf('%') < 0) return value
        val out = StringBuilder(value.length)
        val bytes = java.io.ByteArrayOutputStream()
        var i = 0

        fun flush() {
            if (bytes.size() > 0) {
                out.append(String(bytes.toByteArray(), Charsets.UTF_8))
                bytes.reset()
            }
        }

        while (i < value.length) {
            val ch = value[i]
            if (ch == '%' && i + 2 < value.length) {
                val hex = value.substring(i + 1, i + 3)
                val code = try {
                    Integer.parseInt(hex, 16)
                } catch (err: NumberFormatException) {
                    -1
                }
                if (code >= 0) {
                    bytes.write(code)
                    i += 3
                    continue
                }
            }
            flush()
            out.append(ch)
            i++
        }
        flush()
        return out.toString()
    }

    private val TYPES = mapOf(
        "html" to "text/html",
        "txt" to "text/plain",
        "css" to "text/css",
        "js" to "application/javascript",
        "json" to "application/json",
        "webmanifest" to "application/manifest+json",
        "csv" to "text/csv",
        "svg" to "image/svg+xml",
        "png" to "image/png",
        "jpg" to "image/jpeg",
        "jpeg" to "image/jpeg",
        "gif" to "image/gif",
        "webp" to "image/webp",
        "bmp" to "image/bmp",
        "ico" to "image/x-icon",
        "pdf" to "application/pdf",
        "zip" to "application/zip",
        "gz" to "application/gzip",
        "7z" to "application/x-7z-compressed",
        "mp4" to "video/mp4",
        "webm" to "video/webm",
        "mp3" to "audio/mpeg",
        "ogg" to "audio/ogg",
        "wav" to "audio/wav",
    )

    fun mimeOf(name: String): String {
        val ext = name.substringAfterLast('.', "").lowercase(Locale.ROOT)
        return TYPES[ext] ?: "application/octet-stream"
    }

    /** Текстовым ответам нужен charset, картинкам — нет. */
    fun encodingFor(mime: String): String? {
        return if (mime.startsWith("text/") || mime.contains("json") || mime.contains("javascript") || mime.contains("svg")) {
            "utf-8"
        } else {
            null
        }
    }
}
