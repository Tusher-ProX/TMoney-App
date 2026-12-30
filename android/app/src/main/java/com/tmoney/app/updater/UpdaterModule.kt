package com.tmoney.app.updater

import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors

private class UpdateFailure(val code: String) : Exception(code)

/** Downloads, checks and hands the official APK to Android's installer. Never installs silently. */
class UpdaterModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val checks = Executors.newSingleThreadExecutor()
    private val downloads = Executors.newSingleThreadExecutor()
    @Volatile private var cancelled = false

    private val directory get() = File(context.filesDir, "updates")
    private val apk get() = File(directory, "update.apk")
    private val partial get() = File(directory, "update.apk.part")

    override fun getName() = "TmoneyUpdater"

    // Required by NativeEventEmitter.
    @ReactMethod fun addListener(eventName: String) {}
    @ReactMethod fun removeListeners(count: Double) {}

    @Suppress("DEPRECATION")
    private fun versionCodeOf(info: PackageInfo): Long =
        if (Build.VERSION.SDK_INT >= 28) info.longVersionCode else info.versionCode.toLong()

    @ReactMethod
    fun installedInfo(promise: Promise) {
        try {
            val info = context.packageManager.getPackageInfo(context.packageName, 0)
            val result = Arguments.createMap()
            result.putString("version", info.versionName)
            result.putDouble("versionCode", versionCodeOf(info).toDouble())
            promise.resolve(result)
        } catch (error: Exception) {
            promise.reject("INVALID_APK", error)
        }
    }

    /** HTTPS only; every redirect hop must be one of the exact allowed hosts. */
    private fun open(address: String, hosts: Set<String>, headers: Map<String, String>): HttpURLConnection {
        var url = URL(address)
        repeat(6) {
            if (url.protocol != "https" || url.host.lowercase() !in hosts || url.userInfo != null ||
                (url.port != -1 && url.port != 443)
            ) {
                throw UpdateFailure("INVALID_METADATA")
            }
            val connection = url.openConnection() as HttpURLConnection
            connection.instanceFollowRedirects = false
            connection.connectTimeout = 15_000
            connection.readTimeout = 30_000
            connection.setRequestProperty("User-Agent", "Tmoney-Android-Updater")
            connection.setRequestProperty("Accept-Encoding", "identity")
            headers.forEach { (key, value) -> connection.setRequestProperty(key, value) }
            val status = connection.responseCode
            if (status !in listOf(301, 302, 303, 307, 308)) {
                return connection
            }
            val next = connection.getHeaderField("Location")
            connection.disconnect()
            url = URL(url, next ?: throw UpdateFailure("SERVICE_UNAVAILABLE"))
        }
        throw UpdateFailure("INVALID_METADATA")
    }

    private fun hostSet(hosts: ReadableArray) =
        (0 until hosts.size()).mapNotNull { hosts.getString(it)?.lowercase() }.toSet()

    @ReactMethod
    fun getText(url: String, hosts: ReadableArray, headers: ReadableMap, maxBytes: Double, promise: Promise) {
        val allowed = hostSet(hosts)
        val extra = headers.toHashMap().mapValues { it.value.toString() }
        checks.execute {
            try {
                val connection = open(url, allowed, extra)
                try {
                    val status = connection.responseCode
                    val body = ByteArrayOutputStream()
                    if (status == 200) {
                        connection.inputStream.use { input ->
                            val buffer = ByteArray(8192)
                            while (true) {
                                val count = input.read(buffer)
                                if (count < 0) break
                                body.write(buffer, 0, count)
                                if (body.size() > maxBytes) throw UpdateFailure("INVALID_METADATA")
                            }
                        }
                    }
                    val result = Arguments.createMap()
                    result.putInt("status", status)
                    result.putString("body", body.toString("UTF-8"))
                    promise.resolve(result)
                } finally {
                    connection.disconnect()
                }
            } catch (error: UpdateFailure) {
                promise.reject(error.code, error.code)
            } catch (error: Exception) {
                promise.reject("SERVICE_UNAVAILABLE", "SERVICE_UNAVAILABLE")
            }
        }
    }

    private fun networkAllowed(allowMobile: Boolean): Boolean {
        val manager = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val capabilities = manager.getNetworkCapabilities(manager.activeNetwork) ?: return false
        if (allowMobile) return true
        val local = capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ||
            capabilities.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
        return local && !capabilities.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)
    }

    private fun hex(bytes: ByteArray) = bytes.joinToString("") { "%02x".format(it) }

    /** Always starts from zero; partial files are never resumed. */
    @ReactMethod
    fun download(url: String, hosts: ReadableArray, expectedSize: Double, allowMobile: Boolean, promise: Promise) {
        val allowed = hostSet(hosts)
        val expected = expectedSize.toLong()
        cancelled = false
        downloads.execute {
            try {
                directory.deleteRecursively()
                directory.mkdirs()
                if (directory.usableSpace < expected * 2) throw UpdateFailure("DOWNLOAD_FAILED")
                if (!networkAllowed(allowMobile)) throw UpdateFailure("NETWORK_CHANGED")
                val connection = open(url, allowed, emptyMap())
                val digest = MessageDigest.getInstance("SHA-256")
                var received = 0L
                try {
                    if (connection.responseCode != 200) throw UpdateFailure("DOWNLOAD_FAILED")
                    connection.inputStream.use { input ->
                        partial.outputStream().use { output ->
                            val buffer = ByteArray(64 * 1024)
                            var reported = 0L
                            while (true) {
                                if (cancelled) throw UpdateFailure("CANCELLED")
                                if (!networkAllowed(allowMobile)) throw UpdateFailure("NETWORK_CHANGED")
                                val count = input.read(buffer)
                                if (count < 0) break
                                received += count
                                if (received > expected) throw UpdateFailure("CHECKSUM_MISMATCH")
                                output.write(buffer, 0, count)
                                digest.update(buffer, 0, count)
                                val now = System.currentTimeMillis()
                                if (now - reported > 250 || received == expected) {
                                    reported = now
                                    emitProgress(received)
                                }
                            }
                        }
                    }
                } finally {
                    connection.disconnect()
                }
                if (cancelled) throw UpdateFailure("CANCELLED")
                if (received != expected) throw UpdateFailure("DOWNLOAD_FAILED")
                if (!partial.renameTo(apk)) throw UpdateFailure("DOWNLOAD_FAILED")
                val result = Arguments.createMap()
                result.putDouble("size", received.toDouble())
                result.putString("sha256", hex(digest.digest()))
                promise.resolve(result)
            } catch (error: UpdateFailure) {
                directory.deleteRecursively()
                promise.reject(error.code, error.code)
            } catch (error: IOException) {
                directory.deleteRecursively()
                val code = when {
                    cancelled -> "CANCELLED"
                    !networkAllowed(allowMobile) -> "NETWORK_CHANGED"
                    else -> "DOWNLOAD_FAILED"
                }
                promise.reject(code, code)
            } catch (error: Exception) {
                directory.deleteRecursively()
                promise.reject("DOWNLOAD_FAILED", "DOWNLOAD_FAILED")
            }
        }
    }

    private fun emitProgress(received: Long) {
        val event = Arguments.createMap()
        event.putDouble("received", received.toDouble())
        context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("tmoneyUpdateProgress", event)
    }

    @ReactMethod
    fun cancelDownload() {
        cancelled = true
    }

    @Suppress("DEPRECATION")
    private fun signers(info: PackageInfo): Set<String>? {
        val signatures = if (Build.VERSION.SDK_INT >= 28) info.signingInfo?.apkContentsSigners else info.signatures
        return signatures?.map { it.toCharsString() }?.toSet()?.takeIf { it.isNotEmpty() }
    }

    @Suppress("DEPRECATION")
    @ReactMethod
    fun inspectApk(promise: Promise) {
        checks.execute {
            try {
                val manager = context.packageManager
                val flags = if (Build.VERSION.SDK_INT >= 28) {
                    PackageManager.GET_SIGNING_CERTIFICATES
                } else {
                    PackageManager.GET_SIGNATURES
                }
                val candidate = manager.getPackageArchiveInfo(apk.absolutePath, flags)
                    ?: throw UpdateFailure("INVALID_APK")
                val current = manager.getPackageInfo(context.packageName, flags)
                val theirs = signers(candidate)
                val ours = signers(current)
                val result = Arguments.createMap()
                result.putString("packageName", candidate.packageName)
                result.putString("version", candidate.versionName)
                result.putDouble("versionCode", versionCodeOf(candidate).toDouble())
                if (theirs == null || ours == null) {
                    result.putNull("signatureMatches")
                } else {
                    result.putBoolean("signatureMatches", theirs == ours)
                }
                promise.resolve(result)
            } catch (error: Exception) {
                promise.reject("INVALID_APK", "INVALID_APK")
            }
        }
    }

    private fun installAllowed() =
        Build.VERSION.SDK_INT < 26 || context.packageManager.canRequestPackageInstalls()

    @ReactMethod
    fun canInstall(promise: Promise) {
        promise.resolve(installAllowed())
    }

    @ReactMethod
    fun openInstallSettings(promise: Promise) {
        try {
            val intent = if (Build.VERSION.SDK_INT >= 26) {
                Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${context.packageName}"))
            } else {
                Intent(Settings.ACTION_SECURITY_SETTINGS)
            }
            context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            promise.resolve(null)
        } catch (error: Exception) {
            promise.reject("SERVICE_UNAVAILABLE", error)
        }
    }

    /** Re-hashes the file right before handing it to the system installer. */
    @ReactMethod
    fun install(sha256: String, promise: Promise) {
        checks.execute {
            try {
                val digest = MessageDigest.getInstance("SHA-256")
                apk.inputStream().use { input ->
                    val buffer = ByteArray(64 * 1024)
                    while (true) {
                        val count = input.read(buffer)
                        if (count < 0) break
                        digest.update(buffer, 0, count)
                    }
                }
                if (!hex(digest.digest()).equals(sha256, ignoreCase = true) || !installAllowed()) {
                    throw UpdateFailure("INVALID_APK")
                }
                val uri = FileProvider.getUriForFile(context, "${context.packageName}.updates", apk)
                val intent = Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intent)
                promise.resolve(null)
            } catch (error: Exception) {
                promise.reject("INVALID_APK", "INVALID_APK")
            }
        }
    }

    @ReactMethod
    fun deleteDownload(promise: Promise) {
        downloads.execute {
            directory.deleteRecursively()
            promise.resolve(null)
        }
    }
}
