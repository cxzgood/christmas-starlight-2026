/**
 * Dual-Mode Web Audio Controller:
 * - Supports custom MP3/M4A/WAV BGM tracks (from /bgm/playlist.json or local file import)
 *   routed through AnalyserNode for real-time audio-reactive tree & aurora visuals.
 * - Includes the built-in polyphonic Crystal Music Box medley with stereo reverb.
 */

import { sampleChristmasListBands } from './beatmap.js';

const MIDI = {
  G3: 55, A3: 57, B3: 59,
  C4: 60, D4: 62, E4: 64, F4: 65, Fs4: 66, G4: 67, A4: 69, B4: 71,
  C5: 72, D5: 74, E5: 76, F5: 77, G5: 79,
};

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

const MEDLEY = [
  [MIDI.G4, 1.5, MIDI.C4], [MIDI.A4, 0.5, null], [MIDI.G4, 1.0, null], [MIDI.E4, 3.0, MIDI.G3],
  [MIDI.G4, 1.5, MIDI.C4], [MIDI.A4, 0.5, null], [MIDI.G4, 1.0, null], [MIDI.E4, 3.0, MIDI.G3],
  [MIDI.D5, 2.0, MIDI.G3], [MIDI.D5, 1.0, null], [MIDI.B4, 3.0, MIDI.G3],
  [MIDI.C5, 2.0, MIDI.C4], [MIDI.C5, 1.0, null], [MIDI.G4, 3.0, MIDI.E4],
  [MIDI.A4, 2.0, MIDI.F4], [MIDI.A4, 1.0, null], [MIDI.C5, 1.5, MIDI.F4], [MIDI.B4, 0.5, null], [MIDI.A4, 1.0, null],
  [MIDI.G4, 1.5, MIDI.C4], [MIDI.A4, 0.5, null], [MIDI.G4, 1.0, null], [MIDI.E4, 3.0, MIDI.G3],

  [MIDI.D4, 1.0, MIDI.G3], [MIDI.G4, 1.0, MIDI.G3], [MIDI.G4, 0.5, null], [MIDI.A4, 0.5, null], [MIDI.G4, 0.5, null], [MIDI.Fs4, 0.5, null],
  [MIDI.E4, 1.0, MIDI.C4], [MIDI.E4, 1.0, null], [MIDI.E4, 1.0, null],
  [MIDI.A4, 1.0, MIDI.D4], [MIDI.A4, 0.5, null], [MIDI.B4, 0.5, null], [MIDI.A4, 0.5, null], [MIDI.G4, 0.5, null],
  [MIDI.Fs4, 1.0, MIDI.D4], [MIDI.D4, 1.0, null], [MIDI.D4, 1.0, null],
  [MIDI.B4, 1.0, MIDI.G3], [MIDI.B4, 0.5, null], [MIDI.C5, 0.5, null], [MIDI.B4, 0.5, null], [MIDI.A4, 0.5, null],
  [MIDI.G4, 1.0, MIDI.E4], [MIDI.E4, 1.0, null], [MIDI.D4, 0.5, null], [MIDI.D4, 0.5, null],
  [MIDI.E4, 1.0, MIDI.C4], [MIDI.A4, 1.0, MIDI.D4], [MIDI.Fs4, 1.0, MIDI.D4], [MIDI.G4, 3.0, MIDI.G3],

  [MIDI.E4, 1.0, MIDI.C4], [MIDI.E4, 1.0, null], [MIDI.E4, 2.0, null],
  [MIDI.E4, 1.0, MIDI.C4], [MIDI.E4, 1.0, null], [MIDI.E4, 2.0, null],
  [MIDI.E4, 1.0, MIDI.C4], [MIDI.G4, 1.0, null], [MIDI.C4, 1.5, null], [MIDI.D4, 0.5, null], [MIDI.E4, 3.0, MIDI.E4],
  [MIDI.F4, 1.0, MIDI.F4], [MIDI.F4, 1.0, null], [MIDI.F4, 1.5, null], [MIDI.F4, 0.5, null],
  [MIDI.F4, 1.0, MIDI.C4], [MIDI.E4, 1.0, null], [MIDI.E4, 1.0, null], [MIDI.E4, 0.5, null], [MIDI.E4, 0.5, null],
  [MIDI.E4, 1.0, MIDI.G3], [MIDI.D4, 1.0, null], [MIDI.D4, 1.0, null], [MIDI.E4, 1.0, null], [MIDI.D4, 2.0, MIDI.G3], [MIDI.G4, 2.0, null],
];

function resolvePublicPath(src) {
  if (!src || /^(https?:|blob:|data:)/i.test(src)) return src;
  return './' + src.replace(/^(\.\/|\/)+/, '');
}

const DEFAULT_BGM_TRACK = {
  id: 'custom-0',
  title: 'Christmas List - Anson Seabra',
  type: 'audio',
  src: './bgm/christmas-list.mp3',
};

const BUILTIN_TRACK = {
  id: 'builtin-musicbox',
  title: '内置水晶八音盒 · 圣诞组曲',
  type: 'synth',
  src: null,
};

const isMobileDevice =
  /iP(hone|ad|od)|Mobi|Android/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function createMusicBox() {
  let ctx = null;
  let master = null;
  let reverb = null;
  let analyser = null;
  let freqData = null;

  let gestureRetryActive = false;

  const audioEl = new Audio();
  audioEl.preload = isMobileDevice ? 'metadata' : 'auto';
  audioEl.playsInline = true;
  audioEl.setAttribute('playsinline', '');
  audioEl.setAttribute('webkit-playsinline', '');

  let tracks = [DEFAULT_BGM_TRACK, BUILTIN_TRACK];
  let currentIndex = 0;
  let playing = false;
  let volume = 0.78;
  audioEl.volume = volume;
  audioEl.src = DEFAULT_BGM_TRACK.src;
  let stepIndex = 0;
  let timerId = null;
  let smoothedEnergy = 0;
  let smoothedBass = 0;
  let smoothedMid = 0;
  let avgBass = 0.15;
  let beatImpulse = 0;
  let synthBassBoost = 0;
  let beatCooldown = 0;
  let pulseBoost = 0;
  let lastBeatPeak = -99;
  const listeners = new Set();

  function notify() {
    const snapshot = getState();
    listeners.forEach((cb) => cb(snapshot));
  }

  function createImpulse(audioCtx, duration = 2.4, decay = 2.8) {
    const rate = audioCtx.sampleRate;
    const length = Math.floor(rate * duration);
    const buf = audioCtx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return buf;
  }

  function ensureContext() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx();

    master = ctx.createGain();
    master.gain.value = volume * 0.65;

    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.72;
    freqData = new Uint8Array(analyser.frequencyBinCount);

    reverb = ctx.createConvolver();
    reverb.buffer = createImpulse(ctx);

    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.42;
    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.78;

    master.connect(dryGain);
    master.connect(reverb);
    reverb.connect(wetGain);
    dryGain.connect(analyser);
    wetGain.connect(analyser);

    analyser.connect(ctx.destination);
  }

  function handleGestureRetry() {
    if (!gestureRetryActive) return;
    clearGestureRetry();
    play();
  }

  function registerGestureRetry() {
    if (gestureRetryActive) return;
    gestureRetryActive = true;
    window.addEventListener('pointerdown', handleGestureRetry, { once: true, passive: true });
    window.addEventListener('touchstart', handleGestureRetry, { once: true, passive: true });
    window.addEventListener('keydown', handleGestureRetry, { once: true });
  }

  function clearGestureRetry() {
    if (!gestureRetryActive) return;
    gestureRetryActive = false;
    window.removeEventListener('pointerdown', handleGestureRetry);
    window.removeEventListener('touchstart', handleGestureRetry);
    window.removeEventListener('keydown', handleGestureRetry);
  }

  audioEl.addEventListener('ended', () => {
    if (!playing) return;
    const audioIndices = [];
    tracks.forEach((t, i) => {
      if (t.type === 'audio') audioIndices.push(i);
    });
    if (audioIndices.length <= 1) {
      audioEl.currentTime = 0;
      audioEl.play().catch(() => {});
      return;
    }
    const pos = audioIndices.indexOf(currentIndex);
    const nextIdx = audioIndices[(pos + 1) % audioIndices.length];
    selectTrack(nextIdx, true);
  });

  audioEl.addEventListener('play', () => {
    clearGestureRetry();
    if (!playing) {
      playing = true;
      notify();
    }
  });

  audioEl.addEventListener('pause', () => {
    if (!audioEl.ended && playing) {
      playing = false;
      registerGestureRetry();
      notify();
    }
  });

  const handleAudioStall = () => {
    if (!playing || audioEl.ended) return;
    audioEl.addEventListener(
      'canplay',
      () => {
        if (playing && audioEl.paused && !audioEl.ended) {
          audioEl.play().catch(() => {});
        }
      },
      { once: true }
    );
  };
  audioEl.addEventListener('stalled', handleAudioStall);
  audioEl.addEventListener('waiting', handleAudioStall);

  function playBell(freq, duration = 1.6, vol = 0.16) {
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.0, now);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.22, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc1.connect(gain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(master);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  }

  function playPad(freq, duration = 2.4, vol = 0.065) {
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  function stopSynth() {
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
  }

  function scheduleNext() {
    if (!playing) return;
    const track = tracks[currentIndex];
    if (!track || track.type !== 'synth') return;

    const [note, beats, bass] = MEDLEY[stepIndex];
    stepIndex = (stepIndex + 1) % MEDLEY.length;

    const beatMs = 460;
    const durSec = Math.max(0.9, ((beats * beatMs) / 1000) * 1.45);
    playBell(midiToFreq(note), durSec, 0.16);
    if (bass) {
      playPad(midiToFreq(bass), durSec * 1.35, 0.07);
      synthBassBoost = Math.min(1, synthBassBoost + 0.78);
      beatImpulse = Math.max(beatImpulse, 0.55);
    }
    pulseBoost = Math.min(1, pulseBoost + 0.45);

    timerId = setTimeout(scheduleNext, beats * beatMs);
  }

  async function startCurrentTrack() {
    stopSynth();

    const track = tracks[currentIndex] || BUILTIN_TRACK;
    if (track.type === 'audio' && track.src) {
      const resolvedSrc = new URL(track.src, window.location.href).href;
      if (audioEl.src !== resolvedSrc) {
        audioEl.pause();
        audioEl.src = track.src;
      }
      audioEl.muted = false;
      audioEl.volume = volume;
      // Trigger direct native HTML5 audio playback synchronously without routing through AudioContext
      try {
        await audioEl.play();
        clearGestureRetry();
      } catch {
        // Fallback smoothly if browser blocks autoplay or file fails to decode
        playing = false;
        registerGestureRetry();
      }
    } else {
      audioEl.pause();
      clearGestureRetry();
      ensureContext();
      const resumePromise = ctx.state === 'suspended' ? ctx.resume() : Promise.resolve();
      await resumePromise;
      scheduleNext();
    }
  }

  async function play() {
    playing = true;
    await startCurrentTrack();
    notify();
    return playing;
  }

  function pause() {
    playing = false;
    clearGestureRetry();
    stopSynth();
    if (audioEl) audioEl.pause();
    notify();
    return playing;
  }

  async function toggle() {
    if (playing) return pause();
    return play();
  }

  async function selectTrack(idx, autoPlay = true) {
    if (tracks.length === 0) return;
    currentIndex = ((idx % tracks.length) + tracks.length) % tracks.length;
    if (autoPlay || playing) {
      playing = true;
      await startCurrentTrack();
    }
    notify();
  }

  async function nextTrack() {
    await selectTrack(currentIndex + 1, true);
  }

  async function prevTrack() {
    await selectTrack(currentIndex - 1, true);
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, Number(v)));
    if (master) master.gain.value = volume * 0.65;
    if (audioEl) audioEl.volume = volume;
    notify();
  }

  async function addLocalTracks(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    const added = files.map((file, i) => ({
      id: `local-${Date.now()}-${i}`,
      title: file.name.replace(/\.[^/.]+$/, '').slice(0, 36) || `本地歌曲 ${i + 1}`,
      type: 'audio',
      src: URL.createObjectURL(file),
      isLocal: true,
    }));
    const insertIdx = tracks.filter((t) => t.type === 'audio').length;
    tracks = [
      ...tracks.slice(0, insertIdx),
      ...added,
      ...tracks.slice(insertIdx),
    ];
    await selectTrack(insertIdx, true);
  }

  async function loadPlaylist() {
    try {
      const res = await fetch('./bgm/playlist.json', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.tracks) && data.tracks.length > 0) {
          const custom = data.tracks
            .filter((t) => t && t.src)
            .map((t, i) => ({
              id: `custom-${i}`,
              title: t.title || `BGM ${i + 1}`,
              type: 'audio',
              src: resolvePublicPath(t.src),
            }));
          if (custom.length > 0) {
            const activeTrack = tracks[currentIndex];
            tracks = [...custom, BUILTIN_TRACK];
            const sameSrc =
              activeTrack &&
              custom[0] &&
              new URL(activeTrack.src || '', window.location.href).href ===
                new URL(custom[0].src, window.location.href).href;
            if (!sameSrc && !playing) {
              currentIndex = 0;
              audioEl.src = custom[0].src;
            }
            notify();
          }
        }
      }
    } catch {
      // Keep default preloaded BGM + built-in music box track
    }
  }

  loadPlaylist();

  function getState() {
    return {
      playing,
      volume,
      currentIndex,
      tracks: tracks.map((t) => ({ id: t.id, title: t.title, type: t.type, isLocal: !!t.isLocal })),
    };
  }

  return {
    toggle,
    play,
    pause,
    nextTrack,
    prevTrack,
    selectTrack,
    setVolume,
    addLocalTracks,
    getState,
    seek(seconds) {
      if (audioEl && Number.isFinite(Number(seconds))) {
        audioEl.currentTime = Math.max(0, Number(seconds));
      }
    },
    getPlaybackInfo() {
      const track = tracks[currentIndex] || BUILTIN_TRACK;
      const audioPlaying =
        track.type === 'audio'
          ? Boolean(playing && audioEl && !audioEl.paused && !audioEl.ended)
          : playing;
      return {
        playing: audioPlaying,
        trackType: track.type,
        trackTitle: track.title || '',
        trackSrc: track.src || '',
        currentTime: track.type === 'audio' && audioEl ? audioEl.currentTime || 0 : 0,
        duration:
          track.type === 'audio' && audioEl && Number.isFinite(audioEl.duration)
            ? audioEl.duration
            : 0,
      };
    },
    onChange(cb) {
      listeners.add(cb);
      cb(getState());
      return () => listeners.delete(cb);
    },
    isPlaying: () => playing,
    triggerChime(kind = 'wave') {
      const activeTrack = tracks[currentIndex];
      if (activeTrack && activeTrack.type === 'audio') return;
      if (!ctx || ctx.state !== 'running') return;
      if (kind === 'burst') {
        playBell(midiToFreq(MIDI.C5), 0.7, 0.05);
      } else if (kind === 'scatter') {
        playBell(midiToFreq(MIDI.G4), 1.2, 0.1);
        setTimeout(() => playBell(midiToFreq(MIDI.D5), 1.4, 0.09), 90);
      } else if (kind === 'ice') {
        playBell(midiToFreq(MIDI.E5), 1.15, 0.09);
        setTimeout(() => playBell(midiToFreq(MIDI.G5), 1.25, 0.085), 55);
        setTimeout(() => playBell(midiToFreq(MIDI.B4), 1.1, 0.065), 110);
      } else if (kind === 'heart') {
        const notes = [MIDI.C4, MIDI.E4, MIDI.G4, MIDI.B4, MIDI.E5];
        notes.forEach((n, idx) => {
          setTimeout(() => playBell(midiToFreq(n), 1.5, 0.075), idx * 55);
        });
      } else {
        playBell(midiToFreq(MIDI.E5), 1.1, 0.085);
      }
      pulseBoost = Math.min(1, pulseBoost + 0.35);
    },
    getAudioBands(dt) {
      let rawBass = 0;
      let rawMid = 0;
      let rawAll = 0;
      let realPeakPulse = 0;
      let realBeatTriggered = false;
      const activeTrack = tracks[currentIndex] || BUILTIN_TRACK;
      if (analyser && playing && freqData && activeTrack.type === 'synth') {
        analyser.getByteFrequencyData(freqData);
        const bassBins = Math.min(7, freqData.length);
        for (let i = 0; i < bassBins; i++) rawBass += freqData[i];
        rawBass = rawBass / (bassBins * 255);

        const midStart = 7;
        const midEnd = Math.min(29, freqData.length);
        for (let i = midStart; i < midEnd; i++) rawMid += freqData[i];
        rawMid = midEnd > midStart ? rawMid / ((midEnd - midStart) * 255) : 0;

        const allBins = Math.min(33, freqData.length);
        for (let i = 0; i < allBins; i++) rawAll += freqData[i];
        rawAll = rawAll / (allBins * 255);
      } else if (playing && activeTrack.type === 'audio') {
        const songT = audioEl.currentTime || 0;
        const isChristmasList =
          (activeTrack.src || '').toLowerCase().includes('christmas-list') ||
          /christmas\s+list/i.test(activeTrack.title || '');
        if (isChristmasList) {
          const bm = sampleChristmasListBands(songT);
          rawBass = bm.bass * 0.78;
          rawMid = Math.max(bm.flux * 0.72, bm.energy * 0.48);
          rawAll = bm.energy * 0.68;
          realPeakPulse = bm.peakPulse;
          if (bm.prevPeak >= 0 && bm.prevPeak !== lastBeatPeak) {
            lastBeatPeak = bm.prevPeak;
            realBeatTriggered = true;
            beatImpulse = Math.min(1, Math.max(beatImpulse, 0.68 + bm.flux * 0.38));
          }
        } else {
          // Tempo-synced synthetic energy for custom imported MP3 tracks
          const bpm = 104;
          const beatPhase = (songT * bpm) / 60;
          const frac = beatPhase - Math.floor(beatPhase);
          rawBass = Math.min(0.65, Math.exp(-frac * 4.4) * 0.45);
          rawMid = Math.min(0.62, 0.20 + 0.18 * Math.sin(beatPhase * Math.PI * 2.0) ** 2);
          rawAll = Math.min(0.65, 0.22 + rawBass * 0.55);
        }
      } else {
        lastBeatPeak = -99;
      }

      const targetBass = Math.min(1, rawBass * 1.25 + synthBassBoost * 0.72);
      const targetMid = Math.min(1, rawMid * 1.45 + pulseBoost * 0.35);
      const targetAll = Math.min(1, rawAll * 1.65);

      avgBass += (targetBass - avgBass) * Math.min(1, dt * 2.2);
      beatCooldown = Math.max(0, beatCooldown - dt);
      let beatHit = realBeatTriggered;
      if (!realPeakPulse && targetBass > avgBass * 1.16 + 0.055 && beatCooldown <= 0) {
        beatImpulse = Math.min(1, beatImpulse + 0.88);
        beatCooldown = 0.24;
        beatHit = true;
      }

      synthBassBoost = Math.max(0, synthBassBoost - dt * 2.6);
      beatImpulse = Math.max(0, beatImpulse - dt * 5.2);
      pulseBoost = Math.max(0, pulseBoost - dt * 1.8);

      const combinedEnergy = Math.max(targetAll, pulseBoost * 0.45, targetBass * 0.55);
      smoothedEnergy += (combinedEnergy - smoothedEnergy) * Math.min(1, dt * 8.0);
      smoothedBass += (targetBass - smoothedBass) * Math.min(1, dt * 11.0);
      smoothedMid += (targetMid - smoothedMid) * Math.min(1, dt * 9.5);

      return {
        energy: smoothedEnergy,
        bass: smoothedBass,
        mid: smoothedMid,
        beat: Math.max(beatImpulse, realPeakPulse * 0.92),
        beatHit,
      };
    },
    getEnergy(dt) {
      return this.getAudioBands(dt).energy;
    },
  };
}
