package org.zimview.app

import android.os.Environment
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Всё, что связано с папкой блокнота: поиск, чтение notebook.zim, индекс для вьюера.
 * Повторяет поведение tools/zimserve.py, чтобы браузерная и нативная версии видели одинаковые данные.
 */
object Notebooks {

    const val DEFAULT_PATH = "/storage/emulated/0/backups/Notes"

    /** Служебные папки — как в zimserve.py */
    private val SKIP_DIRS = setOf(
        ".git", ".zim", ".hg", ".svn", "__pycache__", "__TRASH__", "node_modules",
        ".obsidian", ".stfolder", ".vscode", "Android",
    )

    fun looksLikeNotebook(dir: File): Boolean {
        if (!dir.isDirectory || !dir.canRead()) return false
        if (File(dir, "notebook.zim").isFile) return true
        val children = dir.listFiles() ?: return false
        return children.any { it.isFile && it.name.endsWith(".txt", ignoreCase = true) }
    }

    /** Короткий обход общей памяти в поисках notebook.zim — чтобы не заставлять вводить путь руками. */
    fun findCandidates(limit: Int = 8, maxDepth: Int = 3): List<File> {
        val root = Environment.getExternalStorageDirectory() ?: return emptyList()
        val result = ArrayList<File>()
        val queue = ArrayDeque<Pair<File, Int>>()
        queue.add(root to 0)

        var visited = 0
        val started = System.currentTimeMillis()

        while (queue.isNotEmpty() && result.size < limit) {
            if (visited > 4000 || System.currentTimeMillis() - started > 4000) break
            val (dir, depth) = queue.removeFirst()
            visited++

            if (File(dir, "notebook.zim").isFile) {
                result.add(dir)
                continue
            }
            if (depth >= maxDepth) continue

            val children = try {
                dir.listFiles()
            } catch (err: SecurityException) {
                null
            } ?: continue

            for (child in children) {
                if (!child.isDirectory) continue
                val name = child.name
                if (name.startsWith(".") || name in SKIP_DIRS) continue
                queue.add(child to depth + 1)
            }
        }
        return result
    }

    /** notebook.zim — INI-подобный файл, читаем секцию [Notebook]. */
    fun readConfig(dir: File): Map<String, String> {
        val file = File(dir, "notebook.zim")
        if (!file.isFile) return emptyMap()

        val values = HashMap<String, String>()
        var section = ""
        try {
            file.forEachLine(Charsets.UTF_8) { raw ->
                val line = raw.trim()
                if (line.isEmpty() || line.startsWith("#") || line.startsWith(";")) return@forEachLine
                if (line.startsWith("[") && line.endsWith("]")) {
                    section = line.substring(1, line.length - 1).trim().lowercase(Locale.ROOT)
                    return@forEachLine
                }
                if (section != "notebook") return@forEachLine
                val eq = line.indexOf('=')
                if (eq > 0) {
                    values[line.substring(0, eq).trim().lowercase(Locale.ROOT)] = line.substring(eq + 1).trim()
                }
            }
        } catch (err: Exception) {
            // битый конфиг не должен ронять приложение — работаем с пустыми значениями
        }
        return values
    }

    /** Индекс страниц в том же формате, что отдаёт /__zim/index.json. */
    fun buildIndex(dir: File): ByteArray {
        val pages = ArrayList<PageEntry>()
        collect(dir, dir, pages, 0)
        pages.sortBy { it.name.lowercase(Locale.ROOT) }

        val config = readConfig(dir)
        val home = config["home"].takeUnless { it.isNullOrBlank() }
            ?: pages.firstOrNull()?.name
            ?: ""

        val root = JSONObject()
        root.put("app", "zimview")
        root.put("version", 1)
        root.put("base", "../")
        root.put("generated", SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.ROOT).format(Date()))

        val notebook = JSONObject()
        notebook.put("name", config["name"].takeUnless { it.isNullOrBlank() } ?: dir.name)
        notebook.put("home", home)
        notebook.put("version", config["version"] ?: "")
        notebook.put("shared", config["shared"] ?: "")
        root.put("notebook", notebook)

        val array = JSONArray()
        for (page in pages) {
            val item = JSONObject()
            item.put("name", page.name)
            item.put("path", page.path)
            item.put("size", page.size)
            item.put("mtime", page.mtime)
            array.put(item)
        }
        root.put("pages", array)

        return root.toString().toByteArray(Charsets.UTF_8)
    }

    private fun collect(root: File, dir: File, out: MutableList<PageEntry>, depth: Int) {
        if (depth > 12) return
        val children = dir.listFiles() ?: return
        for (child in children) {
            if (child.isDirectory) {
                val name = child.name
                if (name.startsWith(".") || name in SKIP_DIRS) continue
                collect(root, child, out, depth + 1)
            } else if (child.name.endsWith(".txt", ignoreCase = true)) {
                val rel = child.relativeTo(root).invariantSeparatorsPath
                if (rel.startsWith("../")) continue
                out.add(
                    PageEntry(
                        name = rel.dropLast(4).replace('/', ':'),
                        path = rel,
                        size = child.length(),
                        mtime = child.lastModified() / 1000,
                    )
                )
            }
        }
    }

    private data class PageEntry(val name: String, val path: String, val size: Long, val mtime: Long)
}
