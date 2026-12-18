package org.zimview.app

import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.InputStream
import java.io.OutputStream
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * Мини-сервер внутри приложения: то же, что делает tools/zimserve.py, но на Kotlin.
 * Слушает только 127.0.0.1 (порт выбирает система), отдаёт:
 *   /__zim/...        — вьюер из assets
 *   /__zim/index.json — индекс страниц
 *   остальное         — файлы блокнота (.txt, картинки, вложения)
 *
 * Открытие asset-файла передано лямбдой, чтобы сервер не зависел от Android
 * и его можно было прогнать обычными тестами на JVM.
 */
class ZimServer(private val openAsset: (String) -> InputStream?, private val notebook: File) {

    @Volatile
    var port: Int = 0
        private set

    private var socket: ServerSocket? = null
    private var pool: ExecutorService? = null
    private var acceptor: Thread? = null

    @Synchronized
    fun start(): Int {
        if (socket != null && port != 0) return port

        val server = ServerSocket(0, 32, InetAddress.getByName("127.0.0.1"))
        val workers = Executors.newFixedThreadPool(4)

        socket = server
        pool = workers
        port = server.localPort

        val thread = Thread({ acceptLoop(server, workers) }, "zim-accept")
        thread.isDaemon = true
        acceptor = thread
        thread.start()
        return port
    }

    @Synchronized
    fun stop() {
        try {
            socket?.close()
        } catch (err: Exception) {
            // уже закрыт
        }
        socket = null
        port = 0
        pool?.shutdownNow()
        pool = null
        acceptor = null
    }

    private fun acceptLoop(server: ServerSocket, workers: ExecutorService) {
        while (!server.isClosed) {
            val client = try {
                server.accept()
            } catch (err: Exception) {
                break
            }
            try {
                workers.execute { handle(client) }
            } catch (err: Exception) {
                closeQuietly(client)
            }
        }
    }

    private fun handle(client: Socket) {
        try {
            client.soTimeout = 15000
            val input = BufferedInputStream(client.getInputStream())
            val out = BufferedOutputStream(client.getOutputStream())

            val requestLine = readLine(input) ?: return
            // заголовки нам не нужны, но прочитать их нужно до конца
            var guard = 0
            while (guard++ < 100) {
                val line = readLine(input) ?: break
                if (line.isEmpty()) break
            }

            val parts = requestLine.split(' ')
            if (parts.size < 2) {
                sendText(out, 400, "Bad Request", "bad request", false)
                out.flush()
                return
            }
            val method = parts[0].uppercase()
            if (method != "GET" && method != "HEAD") {
                sendText(out, 405, "Method Not Allowed", "only GET", false)
                out.flush()
                return
            }
            val headOnly = method == "HEAD"
            val raw = parts[1].substringBefore('?').substringBefore('#')
            route(out, raw, headOnly)
            out.flush()
        } catch (err: Exception) {
            // клиент отвалился — не наша проблема
        } finally {
            closeQuietly(client)
        }
    }

    private fun route(out: OutputStream, rawPath: String, headOnly: Boolean) {
        val path = NotebookPaths.decode(rawPath)

        when {
            path == "/__zim" || path == "/__zim/" -> sendAsset(out, "index.html", headOnly)
            path == "/__zim/index.json" -> {
                val payload = try {
                    Notebooks.buildIndex(notebook)
                } catch (err: Exception) {
                    sendText(out, 500, "Internal Server Error", "index error", headOnly)
                    return
                }
                sendBytes(out, 200, "OK", "application/json", payload, headOnly)
            }
            path.startsWith("/__zim/") -> sendAsset(out, path.removePrefix("/__zim/"), headOnly)
            else -> sendNotebookFile(out, path, headOnly)
        }
    }

    private fun sendAsset(out: OutputStream, name: String, headOnly: Boolean) {
        if (name.isEmpty() || name.contains("..")) {
            sendText(out, 404, "Not Found", "not found", headOnly)
            return
        }
        val bytes = try {
            openAsset(name)?.use { it.readBytes() }
        } catch (err: Exception) {
            null
        }
        if (bytes == null) {
            sendText(out, 404, "Not Found", "not found", headOnly)
            return
        }
        val mime = NotebookPaths.mimeOf(name)
        sendBytes(out, 200, "OK", mime, bytes, headOnly)
    }

    private fun sendNotebookFile(out: OutputStream, path: String, headOnly: Boolean) {
        val file = NotebookPaths.resolveIn(notebook, path)
        if (file == null) {
            sendText(out, 404, "Not Found", "not found", headOnly)
            return
        }
        val length = file.length()
        val mime = NotebookPaths.mimeOf(file.name)
        writeHead(out, 200, "OK", mime, length)
        if (!headOnly) {
            FileInputStream(file).use { input -> copy(input, out) }
        }
    }

    private fun sendText(out: OutputStream, status: Int, reason: String, message: String, headOnly: Boolean) {
        sendBytes(out, status, reason, "text/plain", message.toByteArray(Charsets.UTF_8), headOnly)
    }

    private fun sendBytes(out: OutputStream, status: Int, reason: String, mime: String, body: ByteArray, headOnly: Boolean) {
        writeHead(out, status, reason, mime, body.size.toLong())
        if (!headOnly) out.write(body)
    }

    private fun writeHead(out: OutputStream, status: Int, reason: String, mime: String, length: Long) {
        val charset = NotebookPaths.encodingFor(mime)
        val type = if (charset != null) "$mime; charset=$charset" else mime
        val head = buildString {
            append("HTTP/1.1 ").append(status).append(' ').append(reason).append("\r\n")
            append("Content-Type: ").append(type).append("\r\n")
            append("Content-Length: ").append(length).append("\r\n")
            append("Cache-Control: no-store\r\n")
            append("X-Content-Type-Options: nosniff\r\n")
            append("Connection: close\r\n")
            append("\r\n")
        }
        out.write(head.toByteArray(Charsets.ISO_8859_1))
    }

    private fun copy(input: InputStream, out: OutputStream) {
        val buffer = ByteArray(16 * 1024)
        while (true) {
            val read = input.read(buffer)
            if (read < 0) break
            out.write(buffer, 0, read)
        }
    }

    /** Читает строку до \n побайтно (заголовки HTTP — ASCII). */
    private fun readLine(input: InputStream): String? {
        val bytes = java.io.ByteArrayOutputStream(128)
        while (true) {
            val b = input.read()
            if (b < 0) return if (bytes.size() == 0) null else bytes.toString("ISO-8859-1")
            if (b == '\n'.code) return bytes.toString("ISO-8859-1").trimEnd('\r')
            if (bytes.size() > 8192) return bytes.toString("ISO-8859-1")
            bytes.write(b)
        }
    }

    private fun closeQuietly(client: Socket) {
        try {
            client.close()
        } catch (err: Exception) {
            // ignore
        }
    }
}
