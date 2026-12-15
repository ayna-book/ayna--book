
/* =========================================================
   AYNA BOOK — UHD SOUND ENGINE
   Version: 1.0.0

   Features:
   1. Audio playback
   2. Play / Pause / Stop
   3. Volume control
   4. Mute / Unmute
   5. Seek / Duration
   6. Playback speed
   7. Audio recording
   8. Recording download
   9. Audio event callbacks
   10. Mobile + PC support

   Browser: HTTPS required for microphone access
========================================================= */

const DEFAULT_VOLUME = 0.8;
const MAX_AUDIO_SIZE = 50 * 1024 * 1024;

function validateAudioUrl(url) {
  if (typeof url !== 'string' || !url.trim()) {
    throw new Error('সঠিক Audio URL দিন।');
  }

  const parsed = new URL(url, window.location.href);

  if (!['https:', 'http:', 'blob:'].includes(parsed.protocol)) {
    throw new Error('এই Audio URL নিরাপদ নয়।');
  }

  return parsed.href;
}

function validateVolume(value) {
  const volume = Number(value);

  if (!Number.isFinite(volume) || volume < 0 || volume > 1) {
    throw new RangeError('Volume 0 থেকে 1-এর মধ্যে হতে হবে।');
  }

  return volume;
}

export function createAynaSoundEngine({
  volume = DEFAULT_VOLUME,
  muted = false,
  playbackRate = 1,
  onStateChange = null,
  onError = null
} = {}) {

  if (typeof Audio === 'undefined') {
    throw new Error('এই ডিভাইসে Audio API পাওয়া যায়নি।');
  }

  let audio = new Audio();
  let recorder = null;
  let recordingStream = null;
  let recordingChunks = [];
  let recordingUrl = null;
  let destroyed = false;

  audio.preload = 'metadata';
  audio.volume = validateVolume(volume);
  audio.muted = Boolean(muted);
  audio.playbackRate = Number(playbackRate);

  function ensureActive() {
    if (destroyed) {
      throw new Error('Sound Engine বন্ধ করা হয়েছে।');
    }
  }

  function emitState(event) {
    if (typeof onStateChange === 'function') {
      onStateChange({
        event,
        playing: !audio.paused && !audio.ended,
        paused: audio.paused,
        muted: audio.muted,
        volume: audio.volume,
        currentTime: audio.currentTime || 0,
        duration: Number.isFinite(audio.duration)
          ? audio.duration
          : 0
      });
    }
  }

  function handleError(error) {
    console.error('[AYNA SOUND]', error);

    if (typeof onError === 'function') {
      onError(error);
    }
  }

  [
    'play',
    'pause',
    'ended',
    'loadedmetadata',
    'timeupdate',
    'volumechange',
    'seeking',
    'seeked'
  ].forEach(event => {
    audio.addEventListener(event, () => emitState(event));
  });

  audio.addEventListener('error', () => {
    handleError(new Error('Audio চালানো যায়নি।'));
  });

  /* ================================================
     LOAD AUDIO
  ================================================ */

  function load(url) {
    ensureActive();

    const safeUrl = validateAudioUrl(url);

    audio.pause();
    audio.src = safeUrl;
    audio.load();

    return {
      success: true,
      url: safeUrl
    };
  }

  /* ================================================
     PLAY
  ================================================ */

  async function play() {
    ensureActive();

    if (!audio.src) {
      throw new Error('প্রথমে Audio নির্বাচন করুন।');
    }

    try {
      await audio.play();
      return true;
    } catch (error) {
      handleError(error);
      throw error;
    }
  }

  /* ================================================
     PAUSE
  ================================================ */

  function pause() {
    ensureActive();
    audio.pause();
    return true;
  }

  /* ================================================
     STOP
  ================================================ */

  function stop() {
    ensureActive();
    audio.pause();
    audio.currentTime = 0;
    return true;
  }

  /* ================================================
     VOLUME
  ================================================ */

  function setVolume(value) {
    ensureActive();

    audio.volume = validateVolume(value);

    return audio.volume;
  }

  function getVolume() {
    return audio.volume;
  }

  /* ================================================
     MUTE
  ================================================ */

  function mute() {
    ensureActive();
    audio.muted = true;
    return true;
  }

  function unmute() {
    ensureActive();
    audio.muted = false;
    return true;
  }

  function toggleMute() {
    ensureActive();
    audio.muted = !audio.muted;
    return audio.muted;
  }

  /* ================================================
     SEEK
  ================================================ */

  function seek(seconds) {
    ensureActive();

    const position = Number(seconds);

    if (!Number.isFinite(position) || position < 0) {
      throw new Error('সঠিক Audio position দিন।');
    }

    if (Number.isFinite(audio.duration)) {
      audio.currentTime = Math.min(
        position,
        audio.duration
      );
    }

    return audio.currentTime;
  }

  function getProgress() {
    const duration = audio.duration || 0;
    const currentTime = audio.currentTime || 0;

    return {
      currentTime,
      duration,
      percentage: duration > 0
        ? Math.min(100, (currentTime / duration) * 100)
        : 0
    };
  }

  /* ================================================
     PLAYBACK SPEED
  ================================================ */

  function setPlaybackRate(rate) {
    ensureActive();

    const value = Number(rate);

    if (!Number.isFinite(value) || value < 0.5 || value > 2) {
      throw new RangeError(
        'Playback speed 0.5x থেকে 2x হতে হবে।'
      );
    }

    audio.playbackRate = value;

    return value;
  }

  /* ================================================
     AUDIO RECORDING
  ================================================ */

  async function startRecording({
    mimeType = 'audio/webm'
  } = {}) {
    ensureActive();

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        'এই ব্রাউজারে Microphone API নেই।'
      );
    }

    if (typeof MediaRecorder === 'undefined') {
      throw new Error(
        'এই ব্রাউজারে Audio Recording সমর্থিত নয়।'
      );
    }

    if (recorder && recorder.state === 'recording') {
      throw new Error('Recording ইতিমধ্যে চালু আছে।');
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      }
    });

    recordingStream = stream;
    recordingChunks = [];

    const supportedType = MediaRecorder.isTypeSupported(mimeType)
      ? mimeType
      : '';

    recorder = new MediaRecorder(
      stream,
      supportedType ? { mimeType: supportedType } : {}
    );

    recorder.addEventListener('dataavailable', event => {
      if (event.data?.size > 0) {
        recordingChunks.push(event.data);
      }
    });

    recorder.start();

    return {
      success: true,
      state: 'recording'
    };
  }

  /* ================================================
     STOP RECORDING
  ================================================ */

  function stopRecording() {
    ensureActive();

    if (!recorder || recorder.state === 'inactive') {
      throw new Error('কোনো Recording চালু নেই।');
    }

    return new Promise((resolve, reject) => {
      recorder.addEventListener('stop', () => {
        const blob = new Blob(recordingChunks, {
          type: recorder.mimeType || 'audio/webm'
        });

        if (recordingUrl) {
          URL.revokeObjectURL(recordingUrl);
        }

        recordingUrl = URL.createObjectURL(blob);

        recordingStream?.getTracks().forEach(track => {
          track.stop();
        });

        recordingStream = null;

        resolve({
          success: true,
          blob,
          url: recordingUrl,
          size: blob.size,
          type: blob.type
        });
      }, { once: true });

      recorder.addEventListener('error', event => {
        reject(event.error || new Error('Recording failed.'));
      }, { once: true });

      recorder.stop();
    });
  }

  /* ================================================
     PAUSE / RESUME RECORDING
  ================================================ */

  function pauseRecording() {
    if (!recorder || recorder.state !== 'recording') {
      throw new Error('Recording চলছে না।');
    }

    recorder.pause();
    return true;
  }

  function resumeRecording() {
    if (!recorder || recorder.state !== 'paused') {
      throw new Error('Recording Pause অবস্থায় নেই।');
    }

    recorder.resume();
    return true;
  }

  /* ================================================
     DOWNLOAD RECORDING
  ================================================ */

  function downloadRecording(filename = 'ayna-audio.webm') {
    ensureActive();

    if (!recordingUrl) {
      throw new Error('আগে Recording তৈরি করুন।');
    }

    const link = document.createElement('a');

    link.href = recordingUrl;
    link.download = filename;
    link.click();

    return true;
  }

  /* ================================================
     AUDIO INFORMATION
  ================================================ */

  function getState() {
    return {
      playing: !audio.paused && !audio.ended,
      paused: audio.paused,
      muted: audio.muted,
      volume: audio.volume,
      playbackRate: audio.playbackRate,
      currentTime: audio.currentTime || 0,
      duration: Number.isFinite(audio.duration)
        ? audio.duration
        : 0,
      readyState: audio.readyState,
      networkState: audio.networkState
    };
  }

  /* ================================================
     CLEANUP
  ================================================ */

  function destroy() {
    if (destroyed) return;

    audio.pause();
    audio.removeAttribute('src');
    audio.load();

    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }

    recordingStream?.getTracks().forEach(track => {
      track.stop();
    });

    if (recordingUrl) {
      URL.revokeObjectURL(recordingUrl);
    }

    recordingStream = null;
    recordingChunks = [];
    recordingUrl = null;
    destroyed = true;

    return true;
  }

  /* ================================================
     PUBLIC API
  ================================================ */

  return Object.freeze({
    load,
    play,
    pause,
    stop,
    setVolume,
    getVolume,
    mute,
    unmute,
    toggleMute,
    seek,
    getProgress,
    setPlaybackRate,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    downloadRecording,
    getState,
    destroy
  });
}

/* =========================================================
   END — AYNA BOOK SOUND ENGINE
========================================================= */
