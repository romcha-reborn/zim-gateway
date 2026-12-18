package org.zimview.app

import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.BufferedInputStream
import java.io.File
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.Socket
import java.net.URL

/**
 * Настоящие HTTP-запросы к ZimServer на JVM: то же, что делает браузер.
 * Вьюер подменён парой файлов в памяти, блокнот — временной папкой.
 */
class ZimServerTest {

    private lateinit var root: File
    private lateinit var server: ZimServer
    private var port = 0

    private val viewerAssets = mapOf(
        "index.html" to "<!doctype html><html><body>viewer</body></html>",
        "zimview.js" to "console.log('ok');",
    )

    @Before
    fun setUp() {
        root = File(System.getProperty("java.io.tmpdir"), "zimserver-" + System.nanoTime())
        File(root, "X").mkdirs()
        File(root, "notebook.zim").writeText("[Notebook]\nname=wiki\nhome=Start\nversion=0.5\n", Charsets.UTF_8)
        File(root, "Start.txt").writeText("====== Start ======\n\nПривет\n", Charsets.UTF_8)
        File(root, "X/Page.txt").writeText("====== Страница ======\n\nтекст\n", Charsets.UTF_8)
        File(root, "X/pic.png").writeBytes(byteArrayOf(1, 2, 3, 4))

        server = ZimServer({ name -> viewerAssets[name]?.byteInputStream() }, root)
        port = server.start()
    }

    @After
    fun tearDown() {
        server.stop()
        root.deleteRecursively()
    }

    private fun fetch(path: String, method: String = "GET"): Triple<Int, String, ByteArray> {
        val conn = URL("http://127.0.0.1:$port$path").openConnection() as HttpURLConnection
        conn.requestMethod = method
        conn.connectTimeout = 3000
        conn.readTimeout = 3000
        val code = conn.responseCode
        val type = conn.contentType ?: ""
        val body = (if (code in 200..299) conn.inputStream else conn.errorStream)?.use { it.readBytes() } ?: ByteArray(0)
        conn.disconnect()
        return Triple(code, type, body)
    }

    private fun rawRequest(path: String): String {
        Socket("127.0.0.1", port).use { socket ->
            socket.soTimeout = 3000
            socket.getOutputStream().write("GET $path HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n".toByteArray())
            socket.getOutputStream().flush()
            val input = BufferedInputStream(socket.getInputStream())
            return String(input.readBytes(), Charsets.ISO_8859_1)
        }
    }

    @Test
    fun `корень вьюера отдаёт index html`() {
        val (code, type, body) = fetch("/__zim/")
        assertEquals(200, code)
        assertTrue(type, type.startsWith("text/html"))
        assertTrue(type, type.contains("charset=utf-8"))
        assertTrue(String(body).contains("viewer"))
    }

    @Test
    fun `без слэша тоже работает`() {
        val (code, _, body) = fetch("/__zim")
        assertEquals(200, code)
        assertTrue(String(body).contains("viewer"))
    }

    @Test
    fun `скрипт вьюера отдаётся с javascript и charset`() {
        val (code, type, body) = fetch("/__zim/zimview.js")
        assertEquals(200, code)
        assertTrue(type, type.startsWith("application/javascript"))
        assertTrue(type, type.contains("charset=utf-8"))
        assertEquals("console.log('ok');", String(body))
    }

    @Test
    fun `index json собирается на лету и содержит страницы`() {
        val (code, type, body) = fetch("/__zim/index.json")
        assertEquals(200, code)
        assertTrue(type, type.startsWith("application/json"))
        val json = JSONObject(String(body, Charsets.UTF_8))
        assertEquals("../", json.getString("base"))
        assertEquals("Start", json.getJSONObject("notebook").getString("home"))
        val names = (0 until json.getJSONArray("pages").length()).map { json.getJSONArray("pages").getJSONObject(it).getString("name") }
        assertEquals(listOf("Start", "X:Page"), names)
    }

    @Test
    fun `страница блокнота отдаётся как text plain в utf-8`() {
        val (code, type, body) = fetch("/Start.txt")
        assertEquals(200, code)
        assertTrue(type, type.startsWith("text/plain"))
        assertTrue(type, type.contains("charset=utf-8"))
        assertTrue(String(body, Charsets.UTF_8).contains("Привет"))
    }

    @Test
    fun `кириллица в имени файла декодируется`() {
        File(root, "X/Страница.txt").writeText("====== Страница ======\n", Charsets.UTF_8)
        val (code, _, body) = fetch("/X/%D0%A1%D1%82%D1%80%D0%B0%D0%BD%D0%B8%D1%86%D0%B0.txt")
        assertEquals(200, code)
        assertTrue(String(body, Charsets.UTF_8).contains("Страница"))
    }

    @Test
    fun `картинка отдаётся байт-в-байт без charset`() {
        val (code, type, body) = fetch("/X/pic.png")
        assertEquals(200, code)
        assertEquals("image/png", type)
        assertEquals(listOf<Byte>(1, 2, 3, 4), body.toList())
    }

    @Test
    fun `несуществующий файл даёт 404`() {
        assertEquals(404, fetch("/X/nope.txt").first)
        assertEquals(404, fetch("/__zim/nope.js").first)
    }

    @Test
    fun `выход за пределы блокнота невозможен даже сырым запросом`() {
        val secret = File(root.parentFile, "zim-secret-" + System.nanoTime() + ".txt")
        secret.writeText("секрет", Charsets.UTF_8)
        try {
            val response = rawRequest("/../${secret.name}")
            assertTrue(response.lineSequence().first(), response.startsWith("HTTP/1.1 404"))
            assertTrue(!response.contains("секрет"))
        } finally {
            secret.delete()
        }
    }

    @Test
    fun `HEAD возвращает заголовки без тела`() {
        val conn = URL("http://127.0.0.1:$port/__zim/").openConnection() as HttpURLConnection
        conn.requestMethod = "HEAD"
        conn.connectTimeout = 3000
        conn.readTimeout = 3000
        assertEquals(200, conn.responseCode)
        assertTrue(conn.contentLengthLong > 0)
        val body = conn.inputStream?.use { it.readBytes() } ?: ByteArray(0)
        assertEquals(0, body.size)
        conn.disconnect()
    }

    @Test
    fun `посторонний метод отклоняется`() {
        val socket = Socket("127.0.0.1", port)
        socket.soTimeout = 3000
        socket.use {
            it.getOutputStream().write("POST /__zim/ HTTP/1.1\r\nHost: x\r\nContent-Length: 0\r\n\r\n".toByteArray())
            it.getOutputStream().flush()
            val text = String(BufferedInputStream(it.getInputStream()).readBytes(), Charsets.ISO_8859_1)
            assertTrue(text.lineSequence().first(), text.startsWith("HTTP/1.1 405"))
        }
    }

    @Test
    fun `после остановки порт закрыт`() {
        server.stop()
        var failed = false
        try {
            Socket("127.0.0.1", port).use { }
        } catch (err: Exception) {
            failed = true
        }
        assertTrue("сокет должен быть закрыт", failed)
        port = server.start().also { assertNotNull(it) }
    }
}
