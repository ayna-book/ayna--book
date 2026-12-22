import android.os.Handler
import android.os.Looper
import android.util.Log
import org.webrtc.IceCandidate
import org.webrtc.MediaStream
import org.webrtc.PeerConnection
import org.webrtc.RtpReceiver
import java.util.concurrent.atomic.AtomicInteger

class AynaIceRecoveryObserver(
    private val peerConnectionProvider: () -> PeerConnection?,
    private val onTriggerIceRestartOffer: () -> Unit,
    private val onCallFailed: (reason: String) -> Unit
) : PeerConnection.Observer {

    private val mainHandler = Handler(Looper.getMainLooper())
    private val retryCount = AtomicInteger(0)
    private val maxRetries = 3
    private var pendingRetry: Runnable? = null

    override fun onIceConnectionChange(newState: PeerConnection.IceConnectionState?) {
        Log.d("AynaWebRTC", "ICE connection state: $newState")
        when (newState) {
            PeerConnection.IceConnectionState.CONNECTED,
            PeerConnection.IceConnectionState.COMPLETED -> {
                cancelPendingRetry()
                retryCount.set(0)
            }
            PeerConnection.IceConnectionState.DISCONNECTED -> {
                // Transient drop (common on cellular handoff); wait briefly before restarting ICE
                scheduleIceRestart(baseDelayMs = 1500L)
            }
            PeerConnection.IceConnectionState.FAILED -> {
                // Hard failure; escalate retry faster
                scheduleIceRestart(baseDelayMs = 500L)
            }
            PeerConnection.IceConnectionState.CLOSED -> {
                cancelPendingRetry()
            }
            else -> Unit
        }
    }

    private fun scheduleIceRestart(baseDelayMs: Long) {
        if (pendingRetry != null) return
        val attempt = retryCount.incrementAndGet()
        if (attempt > maxRetries) {
            cancelPendingRetry()
            onCallFailed("ICE recovery exhausted after $maxRetries attempts")
            return
        }

        val delay = baseDelayMs * (1L shl (attempt - 1))
        val task = Runnable {
            pendingRetry = null
            val pc = peerConnectionProvider() ?: return@Runnable
            if (pc.iceConnectionState() == PeerConnection.IceConnectionState.CONNECTED ||
                pc.iceConnectionState() == PeerConnection.IceConnectionState.COMPLETED
            ) {
                retryCount.set(0)
                return@Runnable
            }
            Log.w("AynaWebRTC", "Restarting ICE (attempt $attempt/$maxRetries)")
            onTriggerIceRestartOffer()
        }
        pendingRetry = task
        mainHandler.postDelayed(task, delay)
    }

    private fun cancelPendingRetry() {
        pendingRetry?.let { mainHandler.removeCallbacks(it) }
        pendingRetry = null
    }

    fun release() {
        cancelPendingRetry()
    }

    // Standard PeerConnection.Observer stubs
    override fun onSignalingChange(state: PeerConnection.SignalingState?) = Unit
    override fun onIceConnectionReceivingChange(receiving: Boolean) = Unit
    override fun onIceGatheringChange(state: PeerConnection.IceGatheringState?) = Unit
    override fun onIceCandidate(candidate: IceCandidate?) = Unit
    override fun onIceCandidatesRemoved(candidates: Array<out IceCandidate>?) = Unit
    override fun onAddStream(stream: MediaStream?) = Unit
    override fun onRemoveStream(stream: MediaStream?) = Unit
    override fun onDataChannel(channel: org.webrtc.DataChannel?) = Unit
    override fun onRenegotiationNeeded() = Unit
    override fun onAddTrack(receiver: RtpReceiver?, streams: Array<out MediaStream>?) = Unit
}