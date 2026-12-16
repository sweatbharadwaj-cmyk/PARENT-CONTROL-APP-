package com.guardianshield.child

import android.content.Context
import android.content.Intent
import android.net.VpnService
import android.os.ParcelFileDescriptor
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import org.json.JSONArray
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.nio.ByteBuffer

/**
 * Acutis-inspired On-Device Local VPN DNS Firewall:
 * Captures DNS packets sent to virtual DNS 10.111.222.2, sinkholes Adult, Gambling,
 * Proxy & Parent-blocked domains to 0.0.0.0, and forwards allowed DNS queries over
 * a protected UDP socket to upstream resolver 1.1.1.1.
 */
class LocalDnsVpnService : VpnService() {

    companion object {
        const val ACTION_START = "com.guardianshield.child.VPN_START"
        const val ACTION_STOP = "com.guardianshield.child.VPN_STOP"
        const val ACTION_RELOAD_RULES = "com.guardianshield.child.VPN_RELOAD"
        private const val VPN_ADDRESS = "10.111.222.1"
        private const val VIRTUAL_DNS = "10.111.222.2"
        private const val UPSTREAM_DNS = "1.1.1.1"
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var vpnInterface: ParcelFileDescriptor? = null
    private var workerJob: Job? = null

    @Volatile
    private var internetPaused = false

    @Volatile
    private var safeSearchEnabled = true

    @Volatile
    private var blockSocialMedia = false

    @Volatile
    private var blockGamingSites = false

    @Volatile
    private var blockVideoStreams = false

    @Volatile
    private var blockedDomains: Set<String> = emptySet()

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                stopLocalFirewall()
                stopSelf()
                return START_NOT_STICKY
            }
            ACTION_RELOAD_RULES -> {
                reloadPolicyFromPrefs()
                return START_STICKY
            }
            else -> {
                reloadPolicyFromPrefs()
                startLocalFirewall()
                return START_STICKY
            }
        }
    }

    private fun reloadPolicyFromPrefs() {
        val prefs = getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
        internetPaused = prefs.getBoolean("vpn_internet_paused", false)
        safeSearchEnabled = prefs.getBoolean("vpn_safe_search", true)
        blockSocialMedia = prefs.getBoolean("vpn_block_social", false)
        blockGamingSites = prefs.getBoolean("vpn_block_gaming", false)
        blockVideoStreams = prefs.getBoolean("vpn_block_video", false)
        val raw = prefs.getString("vpn_blocked_domains", "[]").orEmpty()
        val loaded = mutableSetOf<String>()
        try {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val d = arr.optString(i).lowercase().trim()
                if (d.isNotEmpty()) loaded.add(d)
            }
        } catch (_: Exception) {
        }
        blockedDomains = loaded
    }

    private fun startLocalFirewall() {
        if (vpnInterface != null) return
        val builder = Builder()
            .setSession("Control+ Acutis Local DNS")
            .addAddress(VPN_ADDRESS, 32)
            .addDnsServer(VIRTUAL_DNS)
            .addRoute(VIRTUAL_DNS, 32)

        try {
            builder.addDisallowedApplication(packageName)
        } catch (_: Exception) {
        }

        vpnInterface = builder.establish() ?: return
        workerJob?.cancel()
        workerJob = scope.launch { runDnsPacketLoop() }
    }

    private fun stopLocalFirewall() {
        workerJob?.cancel()
        workerJob = null
        try {
            vpnInterface?.close()
        } catch (_: Exception) {
        }
        vpnInterface = null
    }

    fun shouldSinkhole(domain: String): Boolean {
        if (internetPaused) return true
        val host = domain.lowercase().trim().trimEnd('.')
        if (host.isEmpty()) return false
        if (blockedDomains.any { host == it || host.endsWith(".$it") }) return true

        val adultKeywords = listOf("pornhub", "xvideos", "xnxx", "bet365", "1xbet", "dark-proxy", "anon-drop")
        if (safeSearchEnabled && adultKeywords.any { host.contains(it) }) return true

        val socialHosts = listOf("instagram.com", "tiktok.com", "snapchat.com", "facebook.com", "x.com")
        if (blockSocialMedia && socialHosts.any { host == it || host.endsWith(".$it") }) return true

        val gamingHosts = listOf("roblox.com", "poki.com", "crazygames.com", "epicgames.com")
        if (blockGamingSites && gamingHosts.any { host == it || host.endsWith(".$it") }) return true

        val videoHosts = listOf("youtube.com", "youtu.be", "netflix.com", "twitch.tv")
        if (blockVideoStreams && videoHosts.any { host == it || host.endsWith(".$it") }) return true

        return false
    }

    private fun runDnsPacketLoop() {
        val fd = vpnInterface?.fileDescriptor ?: return
        val input = FileInputStream(fd)
        val output = FileOutputStream(fd)
        val packet = ByteArray(32767)

        while (scope.isActive && vpnInterface != null) {
            val length = try {
                input.read(packet)
            } catch (_: Exception) {
                break
            }
            if (length <= 28) continue

            val ipVersion = (packet[0].toInt() ushr 4) and 0x0F
            val ihl = (packet[0].toInt() and 0x0F) * 4
            val proto = packet[9].toInt() and 0xFF
            if (ipVersion != 4 || proto != 17 || length < ihl + 8 + 12) continue

            val dstPort = ((packet[ihl + 2].toInt() and 0xFF) shl 8) or (packet[ihl + 3].toInt() and 0xFF)
            if (dstPort != 53) continue

            val dnsOffset = ihl + 8
            val dnsLen = length - dnsOffset
            val dnsQuery = packet.copyOfRange(dnsOffset, dnsOffset + dnsLen)
            val queriedHost = extractDnsQueryName(dnsQuery)

            val responseDns: ByteArray? = if (queriedHost != null && shouldSinkhole(queriedHost)) {
                incrementBlockedCounter()
                buildSinkholeDnsResponse(dnsQuery)
            } else {
                forwardDnsQuery(dnsQuery)
            }

            if (responseDns != null) {
                val ipReply = buildIpv4UdpReply(packet, ihl, responseDns)
                try {
                    output.write(ipReply)
                } catch (_: Exception) {
                }
            }
        }
    }

    private fun incrementBlockedCounter() {
        val prefs = getSharedPreferences("guardianshield_prefs", Context.MODE_PRIVATE)
        val prev = prefs.getInt("dns_blocked_count", 0)
        prefs.edit().putInt("dns_blocked_count", prev + 1).apply()
    }

    private fun extractDnsQueryName(dns: ByteArray): String? {
        if (dns.size < 13) return null
        var idx = 12
        val sb = StringBuilder()
        while (idx < dns.size) {
            val len = dns[idx].toInt() and 0xFF
            if (len == 0) break
            if ((len and 0xC0) != 0 || idx + 1 + len > dns.size) return null
            if (sb.isNotEmpty()) sb.append('.')
            sb.append(String(dns, idx + 1, len))
            idx += 1 + len
        }
        return sb.toString().ifEmpty { null }
    }

    private fun buildSinkholeDnsResponse(query: ByteArray): ByteArray {
        val out = ByteBuffer.allocate(query.size + 16)
        val headerAndQ = query.copyOf()
        headerAndQ[2] = (0x81).toByte() // Standard query response, recursion desired
        headerAndQ[3] = (0x80).toByte() // No error
        headerAndQ[6] = 0
        headerAndQ[7] = 1 // 1 Answer RR
        out.put(headerAndQ)
        // Pointer to QNAME (0xC00C), Type A (1), Class IN (1), TTL 60s, RDLENGTH 4, 0.0.0.0
        out.putShort(0xC00C.toShort())
        out.putShort(1)
        out.putShort(1)
        out.putInt(60)
        out.putShort(4)
        out.put(byteArrayOf(0, 0, 0, 0))
        return out.array()
    }

    private fun forwardDnsQuery(query: ByteArray): ByteArray? {
        var sock: DatagramSocket? = null
        return try {
            sock = DatagramSocket()
            protect(sock)
            sock.soTimeout = 3000
            val req = DatagramPacket(query, query.size, InetAddress.getByName(UPSTREAM_DNS), 53)
            sock.send(req)
            val buf = ByteArray(4096)
            val resp = DatagramPacket(buf, buf.size)
            sock.receive(resp)
            buf.copyOfRange(0, resp.length)
        } catch (_: Exception) {
            null
        } finally {
            sock?.close()
        }
    }

    private fun buildIpv4UdpReply(reqPacket: ByteArray, reqIhl: Int, dnsPayload: ByteArray): ByteArray {
        val totalLen = 20 + 8 + dnsPayload.size
        val reply = ByteArray(totalLen)
        // IPv4 header
        reply[0] = 0x45
        reply[2] = ((totalLen ushr 8) and 0xFF).toByte()
        reply[3] = (totalLen and 0xFF).toByte()
        reply[8] = 64 // TTL
        reply[9] = 17 // UDP
        // Swap src and dst IPs
        System.arraycopy(reqPacket, 16, reply, 12, 4)
        System.arraycopy(reqPacket, 12, reply, 16, 4)
        // IP checksum
        var sum = 0
        for (i in 0 until 20 step 2) {
            if (i == 10) continue
            sum += ((reply[i].toInt() and 0xFF) shl 8) or (reply[i + 1].toInt() and 0xFF)
        }
        while ((sum ushr 16) != 0) sum = (sum and 0xFFFF) + (sum ushr 16)
        val ipCsum = sum.inv() and 0xFFFF
        reply[10] = ((ipCsum ushr 8) and 0xFF).toByte()
        reply[11] = (ipCsum and 0xFF).toByte()

        // Swap UDP ports
        reply[20] = reqPacket[reqIhl + 2]
        reply[21] = reqPacket[reqIhl + 3]
        reply[22] = reqPacket[reqIhl]
        reply[23] = reqPacket[reqIhl + 1]
        val udpLen = 8 + dnsPayload.size
        reply[24] = ((udpLen ushr 8) and 0xFF).toByte()
        reply[25] = (udpLen and 0xFF).toByte()
        // Copy DNS payload
        System.arraycopy(dnsPayload, 0, reply, 28, dnsPayload.size)
        return reply
    }

    override fun onDestroy() {
        stopLocalFirewall()
        scope.cancel()
        super.onDestroy()
    }
}
