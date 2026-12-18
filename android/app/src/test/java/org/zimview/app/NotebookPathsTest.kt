package org.zimview.app

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class NotebookPathsTest {

    private fun tmpTree(): File {
        val root = File(System.getProperty("java.io.tmpdir"), "zimtest-" + System.nanoTime())
        File(root, "X").mkdirs()
        File(root, "X/page.txt").writeText("====== Page ======\n", Charsets.UTF_8)
        File(root, "X/pic.png").writeBytes(byteArrayOf(1, 2, 3))
        return root
    }

    @Test
    fun `обычный путь превращается в файл`() {
        val root = tmpTree()
        val file = NotebookPaths.resolveIn(root, "/X/page.txt")
        assertNotNull(file)
        assertEquals("page.txt", file!!.name)
        root.deleteRecursively()
    }

    @Test
    fun `кириллица и амперсанд декодируются`() {
        val root = tmpTree()
        File(root, "X/Документ & LLM.txt").writeText("x", Charsets.UTF_8)
        val file = NotebookPaths.resolveIn(root, "/X/%D0%94%D0%BE%D0%BA%D1%83%D0%BC%D0%B5%D0%BD%D1%82%20%26%20LLM.txt")
        assertNotNull(file)
        assertEquals("Документ & LLM.txt", file!!.name)
        root.deleteRecursively()
    }

    @Test
    fun `выход за пределы папки запрещён`() {
        val root = tmpTree()
        val secret = File(root.parentFile, "secret-" + System.nanoTime() + ".txt")
        secret.writeText("nope", Charsets.UTF_8)
        assertNull(NotebookPaths.resolveIn(root, "/../" + secret.name))
        assertNull(NotebookPaths.resolveIn(root, "/X/../../" + secret.name))
        secret.delete()
        root.deleteRecursively()
    }

    @Test
    fun `закодированный обход тоже запрещён`() {
        val root = tmpTree()
        assertNull(NotebookPaths.resolveIn(root, "/%2e%2e/secret.txt"))
        assertNull(NotebookPaths.resolveIn(root, "/X/%2E%2E/%2e%2e/etc/passwd"))
        root.deleteRecursively()
    }

    @Test
    fun `плюс в пути не превращается в пробел`() {
        val root = tmpTree()
        File(root, "X/a+b.txt").writeText("x", Charsets.UTF_8)
        assertNotNull(NotebookPaths.resolveIn(root, "/X/a+b.txt"))
        root.deleteRecursively()
    }

    @Test
    fun `нет файла - нет ответа`() {
        val root = tmpTree()
        assertNull(NotebookPaths.resolveIn(root, "/X/none.txt"))
        assertNull(NotebookPaths.resolveIn(root, "/X"))
        root.deleteRecursively()
    }

    @Test
    fun `MIME по расширению`() {
        assertEquals("image/png", NotebookPaths.mimeOf("pic.PNG"))
        assertEquals("image/jpeg", NotebookPaths.mimeOf("photo.jpeg"))
        assertEquals("text/plain", NotebookPaths.mimeOf("page.txt"))
        assertEquals("application/pdf", NotebookPaths.mimeOf("doc.pdf"))
        assertEquals("application/octet-stream", NotebookPaths.mimeOf("archive.unknown"))
        assertEquals("utf-8", NotebookPaths.encodingFor("text/plain"))
        assertNull(NotebookPaths.encodingFor("image/png"))
    }

    @Test
    fun `индекс совпадает по форме с zimserve`() {
        val root = File(System.getProperty("java.io.tmpdir"), "zimidx-" + System.nanoTime())
        root.mkdirs()
        File(root, "notebook.zim").writeText(
            "[Notebook]\nversion=0.5\nname=wiki\nhome=Home\n\n[SpellPlugin]\nlanguage=ru\n",
            Charsets.UTF_8,
        )
        File(root, "Home.txt").writeText("====== Home ======\n", Charsets.UTF_8)
        File(root, "Sub").mkdirs()
        File(root, "Sub/Page.txt").writeText("====== Page ======\n", Charsets.UTF_8)
        File(root, ".git").mkdirs()
        File(root, ".git/Ignored.txt").writeText("x", Charsets.UTF_8)

        val json = JSONObject(String(Notebooks.buildIndex(root), Charsets.UTF_8))
        assertEquals("zimview", json.getString("app"))
        assertEquals("../", json.getString("base"))
        assertEquals("wiki", json.getJSONObject("notebook").getString("name"))
        assertEquals("Home", json.getJSONObject("notebook").getString("home"))

        val pages = json.getJSONArray("pages")
        val names = (0 until pages.length()).map { pages.getJSONObject(it).getString("name") }
        assertEquals(listOf("Home", "Sub:Page"), names)

        val page = pages.getJSONObject(1)
        assertEquals("Sub/Page.txt", page.getString("path"))
        assertTrue(page.getLong("size") > 0)
        assertTrue(page.getLong("mtime") > 0)

        root.deleteRecursively()
    }

    @Test
    fun `имя папки с подчёркиванием остаётся как на диске`() {
        val root = File(System.getProperty("java.io.tmpdir"), "zimname-" + System.nanoTime())
        File(root, "CLI_Apps&Tools").mkdirs()
        File(root, "CLI_Apps&Tools/cron.txt").writeText("x", Charsets.UTF_8)

        val json = JSONObject(String(Notebooks.buildIndex(root), Charsets.UTF_8))
        val page = json.getJSONArray("pages").getJSONObject(0)
        assertEquals("CLI_Apps&Tools:cron", page.getString("name"))
        assertEquals("CLI_Apps&Tools/cron.txt", page.getString("path"))

        root.deleteRecursively()
    }
}
