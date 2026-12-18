package org.zimview.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.IBinder
import java.io.File

/**
 * Держит ZimServer запущенным, пока пользователь читает блокнот в браузере.
 * Уведомление с кнопками «Открыть» и «Остановить» — чтобы вернуться или выключить сервер.
 */
class ServerService : Service() {

    private var server: ZimServer? = null
    private var currentDir: String? = null

    override fun attachBaseContext(newBase: Context) {
        super.attachBaseContext(AppLocale.wrap(newBase))
    }

    override fun onCreate() {
        super.onCreate()
        createChannel()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopServer()
            stopSelf()
            return START_NOT_STICKY
        }

        val path = intent?.getStringExtra(EXTRA_NOTEBOOK) ?: lastNotebook(this)
        val dir = if (path != null) File(path) else null
        if (dir == null || !Notebooks.looksLikeNotebook(dir)) {
            stopSelf()
            return START_NOT_STICKY
        }

        startServer(dir)
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        stopServer()
        super.onDestroy()
    }

    private fun startServer(dir: File) {
        if (server != null && currentDir == dir.absolutePath) return
        if (server != null) stopServer()

        val zim = ZimServer({ name ->
            try {
                assets.open(name)
            } catch (err: Exception) {
                null
            }
        }, dir)
        val boundPort = try {
            zim.start()
        } catch (err: Exception) {
            lastError = err.message ?: err.javaClass.simpleName
            stopSelf()
            return
        }

        server = zim
        currentDir = dir.absolutePath
        port = boundPort
        running = true
        lastError = null

        val notification = buildNotification(boundPort)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
            } else {
                startForeground(NOTIFICATION_ID, notification)
            }
        } catch (err: Exception) {
            // без foreground-режима сервер живёт недолго — лучше честно остановиться
            lastError = err.message ?: err.javaClass.simpleName
            stopServer()
            stopSelf()
        }
    }

    private fun stopServer() {
        server?.stop()
        server = null
        currentDir = null
        port = 0
        running = false
        stopForeground(STOP_FOREGROUND_REMOVE)
    }

    private fun buildNotification(boundPort: Int): Notification {
        val url = AppLocale.viewerUrl(this, boundPort)

        val open = PendingIntent.getActivity(
            this,
            1,
            Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        val stop = PendingIntent.getService(
            this,
            2,
            Intent(this, ServerService::class.java).setAction(ACTION_STOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        val builder = Notification.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_zim)
            .setContentTitle(getString(R.string.notif_title))
            .setContentText(url)
            .setContentIntent(open)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(Notification.CATEGORY_SERVICE)
            .addAction(Notification.Action.Builder(null, getString(R.string.notif_open), open).build())
            .addAction(Notification.Action.Builder(null, getString(R.string.notif_stop), stop).build())

        return builder.build()
    }

    private fun createChannel() {
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (manager.getNotificationChannel(CHANNEL_ID) != null) return

        val channel = NotificationChannel(
            CHANNEL_ID,
            getString(R.string.notif_channel),
            NotificationManager.IMPORTANCE_LOW,
        ).apply {
            description = getString(R.string.notif_channel_desc)
            setShowBadge(false)
        }
        manager.createNotificationChannel(channel)
    }

    private fun lastNotebook(context: Context): String? {
        return context.getSharedPreferences(PREFS, MODE_PRIVATE).getString(KEY_NOTEBOOK, null)
    }

    companion object {
        const val ACTION_START = "org.zimview.app.action.START"
        const val ACTION_STOP = "org.zimview.app.action.STOP"
        const val EXTRA_NOTEBOOK = "notebook"

        private const val CHANNEL_ID = "server"
        private const val NOTIFICATION_ID = 1
        private const val PREFS = "zimview"
        private const val KEY_NOTEBOOK = "notebook"

        @Volatile
        var port: Int = 0
            internal set

        @Volatile
        var running: Boolean = false
            internal set

        @Volatile
        var lastError: String? = null
    }
}
