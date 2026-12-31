/* ============================================================================
   SILLY WEAPON FORGE v6.1 - WORKSHOP / CARTOON WEB AUDIO SYNTHESIZER
   Bus dynamics (SFX compressor + master safety limiter), stereo panning,
   FM metallic bells, soft-clipped body thuds, cast-iron wrench chimes,
   spring coils, and expressive DIY workshop SFX across all game scenes.
   ============================================================================ */

const SFX = (() => {
  const MUTE_KEY = "silly_weapon_forge_muted";
  const VOL_KEY = "silly_weapon_forge_sfx_vol";
  const HAPTICS_KEY = "silly_weapon_forge_haptics";
  const MOTION_KEY = "silly_weapon_forge_reduce_motion";
  const CUTIN_KEY = "silly_weapon_forge_cutin_mode";
  const SOUND_DEFAULT_MIG_KEY = "silly_weapon_forge_sound_on_v2";
  let ctx = null;
  let iosBufferUnlocked = false;
  let masterGain = null;
  let masterLimiter = null;
  let sfxPreGain = null;
  let sfxComp = null;
  let sfxGain = null;
  let debugAnalyser = null;
  let noiseBuffer = null;
  let softClipCurve = null;
  let voiceMod = null;
  let lastSlotSwitchCtx = null;
  let lastSlotSwitchTime = -1;
  const SLOT_ANTIMASH_SEC = 0.045;
  const SFX_BASE = "assets/audio/sfx/";
  const SFX_PRELOAD_ORDER = [
    // Priority 1: Core Forge Ceremony (3 beat-locked stems) + UI (6; ui_unslot derived from ui_slot)
    "forge_windup", "forge_impact", "forge_reveal",
    "ui_tap", "ui_slot", "ui_denied", "ui_coin", "ui_buy", "ui_tape_rip",
    // Priority 2: Combat & Weapon Foley (13)
    "hit_whack", "hit_crit", "hit_boom", "hit_zap", "hit_splash", "hit_slime",
    "hit_freeze", "hit_honk", "hit_laser", "parry_clang", "shield_block", "shatter_crash", "ko_bell"
  ];
  let sfxExt = ".webm";
  try {
    const ua = (typeof navigator !== "undefined" && navigator.userAgent) ? navigator.userAgent : "";
    const isAppleWebKit = /AppleWebKit/i.test(ua) && !/(Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS)/i.test(ua);
    if (isAppleWebKit) {
      sfxExt = ".m4a";
    } else if (typeof document !== "undefined" && typeof document.createElement === "function") {
      const probe = document.createElement("audio");
      const canOpus = probe && typeof probe.canPlayType === "function" && probe.canPlayType('audio/webm; codecs="opus"');
      sfxExt = canOpus ? ".webm" : ".m4a";
    }
  } catch (_) {
    sfxExt = ".m4a";
  }
  const availSfxSet = (() => {
    try {
      if (typeof window !== "undefined" && window.__SWF_BUILD__ && Array.isArray(window.__SWF_BUILD__.sfxFiles)) {
        return new Set(window.__SWF_BUILD__.sfxFiles);
      }
    } catch (_) {}
    return new Set();
  })();
  const sampleBuffers = new Map();
  const sampleInFlight = new Map();
  let samplePreloadScheduled = false;

  function isFileProtocol() {
    try {
      return typeof location !== "undefined" && location.protocol === "file:";
    } catch (_) {
      return false;
    }
  }

  function canFetchSamples() {
    return availSfxSet.size > 0 && !isFileProtocol() && typeof fetch === "function";
  }
  let muted = false;
  let volume = 0.85;
  let hapticsEnabled = true;
  let reduceMotion = false;
  let cutinMode = "full";
  try {
    if (localStorage.getItem(SOUND_DEFAULT_MIG_KEY) !== "1") {
      localStorage.setItem(SOUND_DEFAULT_MIG_KEY, "1");
      localStorage.setItem(MUTE_KEY, "0");
      localStorage.setItem("silly_weapon_forge_music_muted", "0");
    }
    muted = localStorage.getItem(MUTE_KEY) === "1";
    const savedVol = parseFloat(localStorage.getItem(VOL_KEY));
    if (!Number.isNaN(savedVol)) volume = Math.max(0, Math.min(1, savedVol));
    hapticsEnabled = localStorage.getItem(HAPTICS_KEY) !== "0";
    reduceMotion = localStorage.getItem(MOTION_KEY) === "1";
    const savedCutin = localStorage.getItem(CUTIN_KEY);
    if (savedCutin === "full" || savedCutin === "compact" || savedCutin === "off") cutinMode = savedCutin;
  } catch (_) {}

  function isReducedMotion() {
    if (reduceMotion) return true;
    try {
      if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
        return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      }
    } catch (_) {}
    return false;
  }

  function vary(freq, pct) {
    const p = pct == null ? 0.04 : pct;
    return freq * (1 + (Math.random() * 2 - 1) * p);
  }

  function varyVol(v, pct) {
    const p = pct == null ? 0.06 : pct;
    return Math.max(0.001, v * (1 + (Math.random() * 2 - 1) * p));
  }

  function withVoiceMod(mod, fn) {
    const prev = voiceMod;
    voiceMod = mod || null;
    try {
      fn();
    } finally {
      voiceMod = prev;
    }
  }

  function vibrate(pattern) {
    if (!hapticsEnabled || muted || (typeof document !== "undefined" && document.hidden)) return;
    if (typeof NativeBridge !== "undefined" && NativeBridge.isNative && NativeBridge.isNative() && NativeBridge.vibrate(pattern)) {
      return;
    }
    try {
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate(pattern);
      }
    } catch (_) {}
  }

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (typeof Music !== "undefined" && Music.onBackground) {
          Music.onBackground();
        }
        if (ctx && ctx.state === "running") {
          ctx.suspend().catch(() => {});
        }
      } else {
        if (typeof Music !== "undefined" && Music.onForeground) {
          Music.onForeground();
        }
        if (ctx && !muted && volume > 0 && iosBufferUnlocked && ctx.state !== "running" && ctx.state !== "closed") {
          ctx.resume().catch(() => {});
        }
      }
    });
  }
  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", () => {
      if (typeof Music !== "undefined" && Music.onBackground) {
        Music.onBackground();
      }
      if (ctx && ctx.state === "running") {
        ctx.suspend().catch(() => {});
      }
    });
  }

  function targetSfxLinear() {
    return (muted || volume <= 0) ? 0 : (volume * volume);
  }

  function applySfxGain(immediate) {
    if (!ctx || !sfxGain) return;
    const g = targetSfxLinear();
    try {
      if (immediate) {
        sfxGain.gain.cancelScheduledValues(ctx.currentTime);
        sfxGain.gain.setValueAtTime(g, ctx.currentTime);
      } else {
        sfxGain.gain.setTargetAtTime(g, ctx.currentTime, 0.015);
      }
    } catch (_) {
      sfxGain.gain.value = g;
    }
  }

  function getAudioContext() {
    try {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();

        masterGain = ctx.createGain();
        masterGain.gain.value = 1.0;

        if (typeof ctx.createDynamicsCompressor === "function") {
          masterLimiter = ctx.createDynamicsCompressor();
          masterLimiter.threshold.value = -1.5;
          masterLimiter.knee.value = 0;
          masterLimiter.ratio.value = 20;
          masterLimiter.attack.value = 0.002;
          masterLimiter.release.value = 0.080;
          masterGain.connect(masterLimiter);
          masterLimiter.connect(ctx.destination);
        } else {
          masterLimiter = masterGain;
          masterGain.connect(ctx.destination);
        }

        sfxGain = ctx.createGain();
        sfxGain.gain.value = targetSfxLinear();
        sfxGain.connect(masterGain);

        sfxPreGain = ctx.createGain();
        sfxPreGain.gain.value = Math.pow(10, 1.0 / 20); // +1.0 dB

        if (typeof ctx.createDynamicsCompressor === "function") {
          sfxComp = ctx.createDynamicsCompressor();
          sfxComp.threshold.value = -14;
          sfxComp.knee.value = 6;
          sfxComp.ratio.value = 4;
          sfxComp.attack.value = 0.004;
          sfxComp.release.value = 0.140;
          sfxPreGain.connect(sfxComp);
          sfxComp.connect(sfxGain);
        } else {
          sfxComp = null;
          sfxPreGain.connect(sfxGain);
        }
      }
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function getMasterBus() {
    const c = getAudioContext();
    return c ? masterGain : null;
  }

  function getDebugAnalyser() {
    const c = getAudioContext();
    if (!c || !masterLimiter) return null;
    if (!debugAnalyser) {
      debugAnalyser = c.createAnalyser();
      debugAnalyser.fftSize = 2048;
      // Never connect debugAnalyser to destination (avoids double output).
      masterLimiter.connect(debugAnalyser);
    }
    return debugAnalyser;
  }

  function addResampledGrain(dst, src, sr, dstStartSec, srcStartSec, srcEndSec, rate, gain, fadeInSec, fadeOutSec) {
    const srcLen = src.length;
    const s0 = Math.max(0, Math.min(srcLen - 1, srcStartSec * sr));
    const s1 = Math.max(s0, Math.min(srcLen - 1, srcEndSec * sr));
    const outFrames = Math.floor((s1 - s0) / Math.max(0.25, rate));
    if (outFrames <= 2) return;
    const d0 = Math.max(0, Math.round(dstStartSec * sr));
    const fi = Math.max(1, Math.round(fadeInSec * sr));
    const fo = Math.max(1, Math.round(fadeOutSec * sr));
    for (let i = 0; i < outFrames && (d0 + i) < dst.length; i++) {
      const sp = s0 + i * rate;
      const idx = Math.floor(sp);
      const frac = sp - idx;
      const a = src[idx] || 0;
      const b = src[Math.min(srcLen - 1, idx + 1)] || 0;
      let env = 1.0;
      if (i < fi) env *= (i / fi);
      if (i > outFrames - fo) {
        const u = Math.max(0, (outFrames - i) / fo);
        env *= 0.5 - 0.5 * Math.cos(u * Math.PI);
      }
      dst[d0 + i] += (a + (b - a) * frac) * gain * env;
    }
  }

  function buildUnlockBufferFromSlot(c, slotBuf) {
    try {
      if (!c || !slotBuf || typeof c.createBuffer !== "function") return null;
      const sr = slotBuf.sampleRate;
      const nCh = Math.max(1, slotBuf.numberOfChannels || 1);
      if (!(sr > 0) || !(slotBuf.duration >= 0.12)) return null;
      const outLen = Math.ceil(0.118 * sr);
      const outBuf = c.createBuffer(nCh, outLen, sr);
      for (let ch = 0; ch < nCh; ch++) {
        const src = slotBuf.getChannelData(ch);
        const dst = outBuf.getChannelData(ch);
        // 1. Latch pawl unhook (0ms): crisp metallic catch release from ui_slot's 39..86ms pawl click
        addResampledGrain(dst, src, sr, 0.000, 0.039, 0.086, 1.06, 0.86, 0.0012, 0.012);
        // 2. Spring-tumbler slide (22ms): quick mechanical slip as the item clears the detent
        addResampledGrain(dst, src, sr, 0.022, 0.000, 0.022, 1.12, 0.34, 0.0015, 0.008);
        // 3. Reverse detent clunk out (46ms): ui_slot's 103..154ms heavy lock clunk pitched down 0.82x
        addResampledGrain(dst, src, sr, 0.046, 0.103, Math.min(slotBuf.duration, 0.154), 0.82, 0.98, 0.0012, 0.016);
        let pk = 0;
        for (let i = 0; i < outLen; i++) {
          const a = Math.abs(dst[i]);
          if (a > pk) pk = a;
        }
        if (pk > 0.84) {
          const scale = 0.84 / pk;
          for (let i = 0; i < outLen; i++) dst[i] *= scale;
        }
      }
      return outBuf;
    } catch (_) {
      return null;
    }
  }

  function loadSampleBuffer(id) {
    if (id === "ui_unslot") {
      if (sampleBuffers.has("ui_unslot")) return Promise.resolve(sampleBuffers.get("ui_unslot"));
      return loadSampleBuffer("ui_slot").then(() => sampleBuffers.get("ui_unslot") || null);
    }
    if (!id || !availSfxSet.has(id) || isFileProtocol() || typeof fetch !== "function") {
      return Promise.resolve(null);
    }
    if (sampleBuffers.has(id)) {
      return Promise.resolve(sampleBuffers.get(id));
    }
    if (sampleInFlight.has(id)) {
      return sampleInFlight.get(id);
    }
    const c = getAudioContext();
    if (!c || typeof c.decodeAudioData !== "function") {
      return Promise.resolve(null);
    }
    const fetchAndDecode = (extToTry) =>
      fetch(SFX_BASE + id + extToTry)
        .then((res) => (res && res.ok ? res.arrayBuffer() : null))
        .then((arr) => {
          if (!arr) return null;
          const copy = arr.slice(0);
          return new Promise((resolve) => {
            try {
              const ret = c.decodeAudioData(
                copy,
                (buf) => resolve(buf),
                () => resolve(null)
              );
              if (ret && typeof ret.then === "function") {
                ret.then(resolve).catch(() => resolve(null));
              }
            } catch (_) {
              resolve(null);
            }
          });
        })
        .catch(() => null);
    const altExt = sfxExt === ".webm" ? ".m4a" : ".webm";
    const p = fetchAndDecode(sfxExt)
      .then((buf) => buf || fetchAndDecode(altExt))
      .then((buf) => {
        sampleInFlight.delete(id);
        if (buf) {
          sampleBuffers.set(id, buf);
          if (id === "ui_slot") {
            const unlockBuf = buildUnlockBufferFromSlot(c, buf);
            if (unlockBuf) sampleBuffers.set("ui_unslot", unlockBuf);
          }
        }
        return buf || null;
      })
      .catch(() => {
        sampleInFlight.delete(id);
        return null;
      });
    sampleInFlight.set(id, p);
    return p;
  }

  let sfxPreloadStarted = false;
  let startSfxPump = null;

  function scheduleSfxPreload(immediate) {
    if (immediate && startSfxPump) {
      startSfxPump();
      return;
    }
    if (samplePreloadScheduled || !canFetchSamples() || typeof setTimeout !== "function") return;
    samplePreloadScheduled = true;
    const queue = SFX_PRELOAD_ORDER.filter((id) => availSfxSet.has(id));
    // Also append any additional files declared in sfxFiles not listed in SFX_PRELOAD_ORDER
    availSfxSet.forEach((id) => {
      if (queue.indexOf(id) === -1) queue.push(id);
    });
    if (queue.length === 0) return;

    const BATCH_SIZE = 4;
    let cursor = 0;
    const pumpBatch = () => {
      if (cursor >= queue.length) return;
      const slice = queue.slice(cursor, cursor + BATCH_SIZE);
      cursor += BATCH_SIZE;
      Promise.all(slice.map((id) => loadSampleBuffer(id))).finally(() => {
        if (cursor < queue.length) {
          setTimeout(pumpBatch, 55);
        }
      });
    };
    startSfxPump = () => {
      if (sfxPreloadStarted) return;
      sfxPreloadStarted = true;
      pumpBatch();
    };
    if (immediate || iosBufferUnlocked || (typeof document !== "undefined" && document.readyState === "complete")) {
      setTimeout(startSfxPump, immediate ? 0 : 250);
    } else if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
      window.addEventListener("load", () => setTimeout(startSfxPump, 250), { once: true });
    } else {
      setTimeout(startSfxPump, 250);
    }
  }

  function hasSample(id) {
    return Boolean(id && sampleBuffers.has(id));
  }

  function playSample(id, opts) {
    try {
      if (!id) return false;
      const buf = sampleBuffers.get(id);
      if (!buf) {
        if (canFetchSamples() && availSfxSet.has(id)) {
          loadSampleBuffer(id);
        }
        return false;
      }
      const c = ensureContext();
      if (!c) return false;

      const o = opts || {};
      const pMult = (voiceMod && voiceMod.pitchMult) ? voiceMod.pitchMult : 1;
      const vMult = (voiceMod && voiceMod.volMult) ? voiceMod.volMult : 1;
      const basePitch = o.pitch != null ? o.pitch : 1.0;
      const jitter = o.jitter != null ? o.jitter : 0.04;
      const pitched = jitter > 0 ? vary(basePitch, jitter) : basePitch;
      const rate = Math.max(0.25, Math.min(4.0, pitched * pMult));
      const baseVol = o.vol != null ? o.vol : 0.75;
      const v = Math.max(0.001, baseVol * vMult);
      const t0 = c.currentTime + Math.max(0, o.delay || 0);

      const src = c.createBufferSource();
      src.buffer = buf;
      if (src.playbackRate) {
        if (typeof src.playbackRate.setValueAtTime === "function") {
          src.playbackRate.setValueAtTime(rate, t0);
        } else {
          src.playbackRate.value = rate;
        }
      }

      const lpFreq = o.lowpassHz != null ? o.lowpassHz : (voiceMod && voiceMod.lowpassHz ? voiceMod.lowpassHz : null);
      let chain = src;
      if (lpFreq != null && typeof c.createBiquadFilter === "function") {
        const flt = c.createBiquadFilter();
        flt.type = "lowpass";
        flt.frequency.setValueAtTime(Math.max(60, lpFreq), t0);
        chain.connect(flt);
        chain = flt;
      }

      const gain = c.createGain();
      const offsetSec = o.offset != null ? Math.max(0, Math.min(Math.max(0, buf.duration - 0.01), o.offset)) : 0;
      const availDur = Math.max(0.01, (buf.duration - offsetSec) / rate);
      const playDur = o.duration != null ? Math.max(0.01, Math.min(availDur, o.duration)) : availDur;
      if (o.fadeIn > 0) {
        const fi = Math.min(o.fadeIn, playDur * 0.45);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(v, t0 + fi);
      } else {
        gain.gain.setValueAtTime(v, t0);
      }
      if (o.fadeOut > 0) {
        const fo = Math.min(o.fadeOut, playDur * 0.5);
        const foStart = Math.max(t0 + (o.fadeIn || 0), t0 + playDur - fo);
        gain.gain.setValueAtTime(v, foStart);
        gain.gain.linearRampToValueAtTime(0.0001, t0 + playDur);
      }
      chain.connect(gain);
      const outNode = connectOut(c, gain, o.pan);

      if (o.trackForgeHandle) {
        registerForgeHandle(src, gain);
      } else {
        cleanupNodesOnEnd(src, [src, chain !== src ? chain : null, gain, outNode]);
      }

      if (o.duration != null) {
        src.start(t0, offsetSec, Math.max(0.01, o.duration * rate));
      } else if (offsetSec > 0) {
        src.start(t0, offsetSec);
      } else {
        src.start(t0);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function unlockAudio() {
    try {
      if (typeof navigator !== "undefined" && navigator.audioSession && (!navigator.audioSession.type || navigator.audioSession.type === "none")) {
        navigator.audioSession.type = "ambient";
      }
    } catch (_) {}
    const c = getAudioContext();
    if (c) {
      if (!iosBufferUnlocked && c.state !== "running" && typeof c.createBuffer === "function" && typeof c.createBufferSource === "function") {
        try {
          const sb = c.createBuffer(1, 1, c.sampleRate || 22050);
          const ss = c.createBufferSource();
          ss.buffer = sb;
          ss.connect(c.destination);
          ss.start(0);
          iosBufferUnlocked = true;
        } catch (_) {}
      }
      if (c.state !== "running" && c.state !== "closed") {
        c.resume().catch(() => {});
      }
      scheduleSfxPreload(true);
    }
    return c;
  }

  function duckMusic(db, holdMs, releaseMs, attackMs) {
    if (typeof Music !== "undefined" && Music.duck) {
      Music.duck(db, holdMs, releaseMs, attackMs);
    }
  }

  function ensureContext() {
    if (muted || volume <= 0) return null;
    const c = getAudioContext();
    if (!c) return null;
    if (c.state !== "running" && c.state !== "closed") {
      c.resume().catch(() => {});
    }
    if (!samplePreloadScheduled) {
      scheduleSfxPreload(true);
    }
    return c;
  }

  function getNoiseBuffer(c) {
    if (noiseBuffer && noiseBuffer.sampleRate === c.sampleRate) {
      return noiseBuffer;
    }
    const len = Math.floor(c.sampleRate * 2.0);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buf;
    return buf;
  }

  function getSoftClipCurve() {
    if (softClipCurve) return softClipCurve;
    const n = 256;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      curve[i] = Math.tanh(x * 1.9);
    }
    softClipCurve = curve;
    return curve;
  }

  function cleanupNodesOnEnd(srcNode, nodes) {
    if (!srcNode) return;
    try {
      srcNode.onended = () => {
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          if (n && typeof n.disconnect === "function") {
            try { n.disconnect(); } catch (_) {}
          }
        }
      };
    } catch (_) {}
  }

  function connectOut(c, node, pan) {
    const dest = sfxPreGain || sfxGain || c.destination;
    const p = pan != null ? pan : (voiceMod && voiceMod.pan != null ? voiceMod.pan : 0);
    if (p && Math.abs(p) > 0.005 && typeof c.createStereoPanner === "function") {
      const panner = c.createStereoPanner();
      panner.pan.value = Math.max(-0.5, Math.min(0.5, p));
      node.connect(panner);
      panner.connect(dest);
      return panner;
    } else {
      node.connect(dest);
      return node;
    }
  }

  function tone(type, f0, f1, dur, vol, delay, ramp, opts) {
    const c = ensureContext();
    if (!c) return;
    const o = opts || {};
    const pMult = (voiceMod && voiceMod.pitchMult) ? voiceMod.pitchMult : 1;
    const vMult = (voiceMod && voiceMod.volMult) ? voiceMod.volMult : 1;
    const t0 = c.currentTime + (delay || 0);
    const d = Math.max(0.012, dur || 0.08);
    const v = Math.max(0.001, (vol == null ? 0.14 : vol) * vMult);
    const startFreq = Math.max(20, (f0 || 440) * pMult);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || "square";
    osc.frequency.setValueAtTime(startFreq, t0);
    if (f1 != null && f1 !== f0) {
      const target = Math.max(20, f1 * pMult);
      if (ramp === "lin") {
        osc.frequency.linearRampToValueAtTime(target, t0 + d);
      } else {
        osc.frequency.exponentialRampToValueAtTime(target, t0 + d);
      }
    }

    const atk = o.attack != null ? Math.max(0.001, Math.min(d * 0.45, o.attack)) : Math.min(0.006, d * 0.25);
    const hold = o.hold != null ? Math.max(0, Math.min(d - atk - 0.004, o.hold)) : 0;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(v, t0 + atk);
    if (hold > 0) {
      gain.gain.setValueAtTime(v, t0 + atk + hold);
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

    const lpFreq = o.filterFreq != null ? o.filterFreq : (voiceMod && voiceMod.lowpassHz ? voiceMod.lowpassHz : null);
    let chain = osc;
    if (o.highpassHz != null && typeof c.createBiquadFilter === "function") {
      const hp = c.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(Math.max(20, o.highpassHz), t0);
      hp.Q.setValueAtTime(0.707, t0);
      chain.connect(hp);
      chain = hp;
    }
    if (lpFreq != null && typeof c.createBiquadFilter === "function") {
      const flt = c.createBiquadFilter();
      flt.type = o.filterType || "lowpass";
      flt.frequency.setValueAtTime(Math.max(40, lpFreq), t0);
      if (o.filterEnd != null) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(40, o.filterEnd), t0 + d);
      }
      if (o.filterQ != null) {
        flt.Q.setValueAtTime(o.filterQ, t0);
      }
      chain.connect(flt);
      chain = flt;
    }
    chain.connect(gain);

    const outNode = connectOut(c, gain, o.pan);
    cleanupNodesOnEnd(osc, [osc, chain !== osc ? chain : null, gain, outNode]);
    osc.start(t0);
    osc.stop(t0 + d + 0.015);
  }

  function vibratoTone(type, baseFreq, vibRate, vibDepth, dur, vol, delay, opts) {
    const c = ensureContext();
    if (!c) return;
    const o = opts || {};
    const pMult = (voiceMod && voiceMod.pitchMult) ? voiceMod.pitchMult : 1;
    const vMult = (voiceMod && voiceMod.volMult) ? voiceMod.volMult : 1;
    const t0 = c.currentTime + (delay || 0);
    const d = Math.max(0.04, dur || 0.22);
    const v = Math.max(0.001, (vol == null ? 0.12 : vol) * vMult);
    const osc = c.createOscillator();
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    const gain = c.createGain();
    osc.type = type || "square";
    osc.frequency.setValueAtTime(Math.max(20, baseFreq * pMult), t0);
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(vibRate || 18, t0);
    lfoGain.gain.setValueAtTime((vibDepth || 18) * pMult, t0);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(v, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

    const lpFreq = o.filterFreq != null ? o.filterFreq : (voiceMod && voiceMod.lowpassHz ? voiceMod.lowpassHz : null);
    let fltNode = null;
    if (lpFreq != null && typeof c.createBiquadFilter === "function") {
      fltNode = c.createBiquadFilter();
      fltNode.type = o.filterType || "lowpass";
      fltNode.frequency.setValueAtTime(Math.max(40, lpFreq), t0);
      osc.connect(fltNode);
      fltNode.connect(gain);
    } else {
      osc.connect(gain);
    }

    const outNode = connectOut(c, gain, o.pan);
    cleanupNodesOnEnd(osc, [lfo, lfoGain, osc, fltNode, gain, outNode]);
    lfo.start(t0);
    osc.start(t0);
    lfo.stop(t0 + d + 0.02);
    osc.stop(t0 + d + 0.02);
  }

  function noise(dur, freq, q, filterType, vol, delay, endFreq, opts) {
    const c = ensureContext();
    if (!c) return;
    const o = opts || {};
    const pMult = (voiceMod && voiceMod.pitchMult) ? voiceMod.pitchMult : 1;
    const vMult = (voiceMod && voiceMod.volMult) ? voiceMod.volMult : 1;
    const t0 = c.currentTime + (delay || 0);
    const d = Math.max(0.009, dur || 0.12);
    const v = Math.max(0.001, (vol == null ? 0.16 : vol) * vMult);
    const buf = getNoiseBuffer(c);
    const src = c.createBufferSource();
    src.buffer = buf;
    const flt = c.createBiquadFilter();
    flt.type = filterType || "bandpass";
    let startF = Math.max(60, (freq || 1200) * pMult);
    if (voiceMod && voiceMod.lowpassHz && flt.type !== "lowpass") {
      startF = Math.min(startF, voiceMod.lowpassHz);
    }
    flt.frequency.setValueAtTime(startF, t0);
    if (endFreq != null) {
      let eF = Math.max(60, endFreq * pMult);
      if (voiceMod && voiceMod.lowpassHz && flt.type !== "lowpass") {
        eF = Math.min(eF, voiceMod.lowpassHz);
      }
      flt.frequency.exponentialRampToValueAtTime(eF, t0 + d);
    }
    flt.Q.setValueAtTime(q == null ? 1.2 : q, t0);
    const atk = o.attack != null ? Math.max(0.001, Math.min(d * 0.4, o.attack)) : 0.004;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(v, t0 + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    src.connect(flt);
    flt.connect(gain);
    const outNode = connectOut(c, gain, o.pan);
    cleanupNodesOnEnd(src, [src, flt, gain, outNode]);

    const maxStart = Math.max(0.01, buf.duration - d - 0.05);
    const offset = Math.random() * maxStart;
    src.start(t0, offset, d + 0.02);
    src.stop(t0 + d + 0.025);
  }

  function punch(f0, f1, dur, vol, delay, pan) {
    const c = ensureContext();
    if (!c) return;
    const pMult = (voiceMod && voiceMod.pitchMult) ? voiceMod.pitchMult : 1;
    const vMult = (voiceMod && voiceMod.volMult) ? voiceMod.volMult : 1;
    const t0 = c.currentTime + (delay || 0);
    const d = Math.max(0.05, dur || 0.20);
    const v = Math.max(0.001, (vol == null ? 0.28 : vol) * vMult);

    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(Math.max(40, (f0 || 180) * pMult), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, (f1 || 38) * pMult), t0 + d * 0.85);

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(v, t0 + 0.002);
    gain.gain.setValueAtTime(v, t0 + Math.min(0.014, d * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

    osc.connect(gain);
    let shaper = null;
    let outNode = null;
    if (typeof c.createWaveShaper === "function") {
      shaper = c.createWaveShaper();
      shaper.curve = getSoftClipCurve();
      shaper.oversample = "2x";
      gain.connect(shaper);
      outNode = connectOut(c, shaper, pan);
    } else {
      outNode = connectOut(c, gain, pan);
    }
    cleanupNodesOnEnd(osc, [osc, gain, shaper, outNode]);
    osc.start(t0);
    osc.stop(t0 + d + 0.02);

    // Tiny crisp high-passed transient click so mobile speakers cut through
    noise(0.009, 3600, 1.0, "highpass", Math.min(0.18, v * 0.45), delay || 0, 1800, { pan: pan, attack: 0.001 });
  }

  function fmBell(carrierFreq, modRatio, modIndex, dur, vol, delay, pan) {
    const c = ensureContext();
    if (!c) return;
    const pMult = (voiceMod && voiceMod.pitchMult) ? voiceMod.pitchMult : 1;
    const vMult = (voiceMod && voiceMod.volMult) ? voiceMod.volMult : 1;
    const t0 = c.currentTime + (delay || 0);
    const d = Math.max(0.04, dur || 0.24);
    const v = Math.max(0.001, (vol == null ? 0.12 : vol) * vMult);
    const cf = Math.max(40, (carrierFreq || 880) * pMult);

    const modOsc = c.createOscillator();
    modOsc.type = "sine";
    modOsc.frequency.setValueAtTime(cf * (modRatio || 2.0), t0);

    const modGain = c.createGain();
    const peakDev = Math.max(1, cf * (modIndex == null ? 1.6 : modIndex));
    modGain.gain.setValueAtTime(peakDev, t0);
    modGain.gain.exponentialRampToValueAtTime(0.01, t0 + Math.max(0.025, d * 0.45));

    const carOsc = c.createOscillator();
    carOsc.type = "sine";
    carOsc.frequency.setValueAtTime(cf, t0);

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(v, t0 + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

    modOsc.connect(modGain);
    modGain.connect(carOsc.frequency);
    carOsc.connect(gain);

    let fltNode = null;
    let outNode = null;
    if (voiceMod && voiceMod.lowpassHz && typeof c.createBiquadFilter === "function") {
      fltNode = c.createBiquadFilter();
      fltNode.type = "lowpass";
      fltNode.frequency.setValueAtTime(voiceMod.lowpassHz, t0);
      gain.connect(fltNode);
      outNode = connectOut(c, fltNode, pan);
    } else {
      outNode = connectOut(c, gain, pan);
    }
    cleanupNodesOnEnd(carOsc, [modOsc, modGain, carOsc, gain, fltNode, outNode]);

    modOsc.start(t0);
    carOsc.start(t0);
    modOsc.stop(t0 + d + 0.02);
    carOsc.stop(t0 + d + 0.02);
  }

  function arp(notes, type, step, dur, vol, delay, opts) {
    const d0 = delay || 0;
    for (let i = 0; i < notes.length; i++) {
      tone(type || "square", notes[i], notes[i], dur || step * 1.15, vol, d0 + i * step, "exp", opts);
    }
  }

  function chord(notes, type, dur, vol, delay, opts) {
    for (let i = 0; i < notes.length; i++) {
      tone(type || "triangle", notes[i], notes[i], dur, vol, delay || 0, "exp", opts);
    }
  }

  function allowSlotSwitch(c) {
    if (!c) return false;
    if (lastSlotSwitchCtx !== c) {
      lastSlotSwitchCtx = c;
      lastSlotSwitchTime = -1;
    }
    const now = c.currentTime;
    if (lastSlotSwitchTime >= 0 && (now - lastSlotSwitchTime) < SLOT_ANTIMASH_SEC) {
      return false;
    }
    lastSlotSwitchTime = now;
    return true;
  }

  function softBodyTone(f0, f1, dur, vol, delay, opts) {
    const c = ensureContext();
    if (!c) return;
    const o = opts || {};
    const pMult = (voiceMod && voiceMod.pitchMult) ? voiceMod.pitchMult : 1;
    const vMult = (voiceMod && voiceMod.volMult) ? voiceMod.volMult : 1;
    const t0 = c.currentTime + (delay || 0);
    const d = Math.max(0.02, dur || 0.072);
    const v = Math.max(0.001, (vol == null ? 0.18 : vol) * vMult);
    const startFreq = Math.max(24, (f0 || 148) * pMult);
    const endFreq = Math.max(24, (f1 || 60) * pMult);

    const osc = c.createOscillator();
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(startFreq, t0);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + d);
    }

    const gain = c.createGain();
    const atk = o.attack != null ? Math.max(0.001, Math.min(d * 0.35, o.attack)) : 0.002;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(v, t0 + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

    osc.connect(gain);
    let tail = gain;
    let shaper = null;
    if (typeof c.createWaveShaper === "function") {
      shaper = c.createWaveShaper();
      shaper.curve = getSoftClipCurve();
      shaper.oversample = "2x";
      tail.connect(shaper);
      tail = shaper;
    }
    let hpNode = null;
    if (o.highpassHz != null && typeof c.createBiquadFilter === "function") {
      hpNode = c.createBiquadFilter();
      hpNode.type = "highpass";
      hpNode.frequency.setValueAtTime(Math.max(20, o.highpassHz), t0);
      hpNode.Q.setValueAtTime(0.707, t0);
      tail.connect(hpNode);
      tail = hpNode;
    }
    let lpNode = null;
    if (o.filterFreq != null && typeof c.createBiquadFilter === "function") {
      lpNode = c.createBiquadFilter();
      lpNode.type = o.filterType || "lowpass";
      lpNode.frequency.setValueAtTime(Math.max(40, o.filterFreq), t0);
      if (o.filterEnd != null) {
        lpNode.frequency.exponentialRampToValueAtTime(Math.max(40, o.filterEnd), t0 + d);
      }
      tail.connect(lpNode);
      tail = lpNode;
    }
    const outNode = connectOut(c, tail, o.pan);
    cleanupNodesOnEnd(osc, [osc, gain, shaper, hpNode, lpNode, outNode]);
    osc.start(t0);
    osc.stop(t0 + d + 0.018);
  }

  function tapeRipNoise(dur, f0, f1, vol, delay, opts) {
    // Sticky vinyl tear: bandpass noise sweep modulated by irregular 28-44Hz AM grit
    const c = ensureContext();
    if (!c) return;
    const o = opts || {};
    const pMult = (voiceMod && voiceMod.pitchMult) ? voiceMod.pitchMult : 1;
    const vMult = (voiceMod && voiceMod.volMult) ? voiceMod.volMult : 1;
    const t0 = c.currentTime + (delay || 0);
    const d = Math.max(0.025, dur || 0.09);
    const v = Math.max(0.001, (vol == null ? 0.14 : vol) * vMult);
    const buf = getNoiseBuffer(c);
    const src = c.createBufferSource();
    src.buffer = buf;

    const flt = c.createBiquadFilter();
    flt.type = "bandpass";
    flt.Q.setValueAtTime(o.q == null ? 1.9 : o.q, t0);
    flt.frequency.setValueAtTime(Math.max(120, (f0 || 1400) * pMult), t0);
    if (f1 != null) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(120, f1 * pMult), t0 + d);
    }

    // Irregular dual-rate AM wobble (28-44Hz primary + non-harmonic secondary flutter)
    const amGain = c.createGain();
    amGain.gain.setValueAtTime(0.72, t0);
    const am1 = c.createOscillator();
    am1.type = "triangle";
    am1.frequency.setValueAtTime(vary(34, 0.16), t0);
    const am1Depth = c.createGain();
    am1Depth.gain.setValueAtTime(0.28, t0);
    am1.connect(am1Depth);
    am1Depth.connect(amGain.gain);

    const am2 = c.createOscillator();
    am2.type = "sine";
    am2.frequency.setValueAtTime(vary(43, 0.14), t0);
    const am2Depth = c.createGain();
    am2Depth.gain.setValueAtTime(0.16, t0);
    am2.connect(am2Depth);
    am2Depth.connect(amGain.gain);

    const env = c.createGain();
    const atk = o.attack != null ? Math.max(0.001, Math.min(d * 0.3, o.attack)) : 0.003;
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(v, t0 + atk);
    env.gain.setValueAtTime(v, t0 + Math.max(atk, d * 0.72));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

    src.connect(flt);
    flt.connect(amGain);
    amGain.connect(env);
    const outNode = connectOut(c, env, o.pan);
    cleanupNodesOnEnd(src, [src, am1, am2, am1Depth, am2Depth, flt, amGain, env, outNode]);

    const maxStart = Math.max(0.01, buf.duration - d - 0.05);
    const offset = Math.random() * maxStart;
    src.start(t0, offset, d + 0.02);
    am1.start(t0);
    am2.start(t0);
    src.stop(t0 + d + 0.025);
    am1.stop(t0 + d + 0.025);
    am2.stop(t0 + d + 0.025);
  }

  function springWobble(f0, f1, vibRate, vibDepth, dur, vol, delay, opts) {
    const c = ensureContext();
    if (!c) return;
    const o = opts || {};
    const pMult = (voiceMod && voiceMod.pitchMult) ? voiceMod.pitchMult : 1;
    const vMult = (voiceMod && voiceMod.volMult) ? voiceMod.volMult : 1;
    const t0 = c.currentTime + (delay || 0);
    const d = Math.max(0.05, dur || 0.28);
    const v = Math.max(0.001, (vol == null ? 0.13 : vol) * vMult);
    const startF = Math.max(30, (f0 || 220) * pMult);
    const endF = Math.max(30, (f1 || 90) * pMult);

    const osc = c.createOscillator();
    osc.type = o.type || "triangle";
    osc.frequency.setValueAtTime(startF, t0);
    if (endF !== startF) {
      osc.frequency.exponentialRampToValueAtTime(endF, t0 + d);
    }

    const lfo = c.createOscillator();
    lfo.type = "sine";
    const r0 = vibRate || 18;
    lfo.frequency.setValueAtTime(r0, t0);
    lfo.frequency.exponentialRampToValueAtTime(Math.max(5, r0 * 0.55), t0 + d);

    const lfoGain = c.createGain();
    lfoGain.gain.setValueAtTime((vibDepth || 42) * pMult, t0);
    lfoGain.gain.exponentialRampToValueAtTime(Math.max(2, (vibDepth || 42) * 0.18 * pMult), t0 + d);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(v, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

    let fltNode = null;
    if (o.filterFreq != null && typeof c.createBiquadFilter === "function") {
      fltNode = c.createBiquadFilter();
      fltNode.type = o.filterType || "lowpass";
      fltNode.frequency.setValueAtTime(Math.max(60, o.filterFreq), t0);
      osc.connect(fltNode);
      fltNode.connect(gain);
    } else {
      osc.connect(gain);
    }

    const outNode = connectOut(c, gain, o.pan);
    cleanupNodesOnEnd(osc, [lfo, lfoGain, osc, fltNode, gain, outNode]);
    lfo.start(t0);
    osc.start(t0);
    lfo.stop(t0 + d + 0.02);
    osc.stop(t0 + d + 0.02);
  }

  function wrenchChime(freq, dur, vol, delay, pan, bright) {
    const f = Math.max(120, freq || 523.25);
    const d = Math.max(0.05, dur || 0.16);
    const v = vol == null ? 0.11 : vol;
    const t = delay || 0;
    fmBell(f, 2.756, bright ? 1.45 : 1.1, d, v, t, pan);
    tone("triangle", f, f * 1.006, Math.min(0.095, d * 0.65), v * 0.62, t, "exp", {
      filterFreq: bright ? 2800 : 1900,
      pan: pan,
      attack: 0.002
    });
    noise(0.011, Math.min(4600, f * 3.0), 3.0, "bandpass", v * 0.55, t, null, {
      pan: pan,
      attack: 0.001
    });
  }

  // ---- UI & Flow Sounds (v6.1 Tactile Workshop) ----
  function tap() {
    if (playSample("ui_tap", { vol: 0.68, jitter: 0.05 })) return;
    // Warm wooden peg "tok" with ±8% filter cutoff jitter (random noise offset inside noise())
    tone("triangle", vary(340, 0.04), vary(190, 0.04), 0.046, 0.21, 0, "exp", {
      filterFreq: vary(1180, 0.08),
      attack: 0.002,
      hold: 0.008
    });
    noise(0.012, vary(1900, 0.08), 2.8, "bandpass", 0.145, 0, vary(1150, 0.08), { attack: 0.001 });
  }

  function nav() {
    // Phase 0.2 Approved Winner: Soft Pneumatic Switch (warm low body + velvety air release)
    softBodyTone(vary(155, 0.03), vary(78, 0.03), 0.042, 0.17, 0, {
      type: "sine",
      filterFreq: 520
    });
    noise(0.024, vary(1080, 0.05), 1.6, "bandpass", 0.075, 0.008, 620, { attack: 0.004 });
  }

  function open() {
    // Toolbox woody knock + soft pneumatic latch pop (very subtle warm hinge hint to avoid fatigue)
    tone("triangle", vary(410, 0.04), vary(600, 0.04), 0.036, 0.05, 0, "exp", {
      filterFreq: 1350,
      attack: 0.005
    });
    tone("sine", vary(240, 0.04), vary(540, 0.04), 0.054, 0.125, 0.018, "exp", {
      filterFreq: 1550,
      attack: 0.002
    });
    noise(0.024, vary(1620, 0.06), 2.2, "bandpass", 0.095, 0.020, 960, { attack: 0.001 });
  }

  function close() {
    // Toolbox dull padded latch thud
    tone("triangle", vary(185, 0.04), vary(78, 0.04), 0.068, 0.15, 0, "exp", {
      filterFreq: 540,
      attack: 0.002
    });
    noise(0.016, vary(1350, 0.05), 2.4, "bandpass", 0.08, 0.022, 720, { attack: 0.001 });
    tone("sine", vary(240, 0.04), vary(125, 0.04), 0.048, 0.065, 0.022, "exp", { filterFreq: 700 });
  }

  function zoom() {
    arp([659, 880, 1175], "triangle", 0.028, 0.08, 0.085, 0);
  }

  function slot(slotIdx) {
    // Weighted iron-detent "KER-CHUNK" switch (~115ms, mono-safe, 45ms anti-mash guard)
    const c = ensureContext();
    if (!c) return;
    if (!allowSlotSwitch(c)) return;
    const pm = slotIdx === 1 ? 1.122 : 1.0;
    const pan = slotIdx === 1 ? 0.12 : (slotIdx === 0 ? -0.12 : 0);

    if (playSample("ui_slot", { vol: 0.76, pitch: pm, jitter: 0.025, pan: pan })) {
      vibrate(14);
      return;
    }

    // 1. Transient Snap (0ms) — switch lever contacting housing
    noise(0.016, vary(2200 * pm, 0.04), 2.6, "bandpass", 0.16, 0, null, { pan: pan, attack: 0.001 });

    // 2. Heavy Body Thud (0ms) — warm 65Hz HP + 620Hz LP triangle + soft-clipped sine (<=60ms, 3ms attack so snap owns t=0)
    const bodyF0 = vary(148 * pm, 0.03);
    const bodyF1 = vary(60 * pm, 0.03);
    tone("triangle", bodyF0, bodyF1, 0.058, 0.16, 0, "exp", {
      pan: pan,
      highpassHz: 65,
      filterFreq: 620,
      attack: 0.003
    });
    softBodyTone(bodyF0, bodyF1, 0.058, 0.14, 0, {
      type: "sine",
      pan: pan,
      highpassHz: 65,
      filterFreq: 620,
      attack: 0.003
    });

    // 3. Magnetic Latch Lock Ping (+28ms) — completes the tactile ker-CHUNK double-beat
    fmBell(vary(680 * pm, 0.02), 1.53, 1.1, 0.075, 0.095, 0.028, pan);
    tone("triangle", vary(1040 * pm, 0.025), vary(720 * pm, 0.025), 0.014, 0.08, 0.028, "exp", {
      pan: pan,
      filterFreq: 3200,
      attack: 0.001
    });

    // 4. Spring-Ratchet Micro-Tail (+46ms)
    noise(0.022, 3600, 2.2, "highpass", 0.038, 0.046, 2600, { pan: pan, attack: 0.002 });

    vibrate(14);
  }

  function boosterHum() {
    tone("sawtooth", 140, 440, 0.24, 0.08, 0, "exp", { filterFreq: 600, filterEnd: 2600 });
    fmBell(587.33, 2.0, 1.1, 0.18, 0.07, 0.08, 0);
    noise(0.18, 1200, 1.8, "bandpass", 0.055, 0.02, 3400);
    vibrate(10);
  }

  function unslot(slotIdx) {
    // Reverse-clunk mechanical "KLICK-CLUNK" unlock (~115ms, 45ms anti-mash guard)
    const c = ensureContext();
    if (!c) return;
    if (!allowSlotSwitch(c)) return;
    const pm = slotIdx === 1 ? 1.05 : (slotIdx === 0 ? 0.98 : 1.0);
    const pan = slotIdx === 1 ? 0.10 : (slotIdx === 0 ? -0.10 : 0);

    if (sampleBuffers.has("ui_unslot") && playSample("ui_unslot", { vol: 0.78, pitch: pm, jitter: 0.025, pan: pan })) {
      vibrate(10);
      return;
    }
    if (canFetchSamples() && availSfxSet.has("ui_slot") && !sampleBuffers.has("ui_slot")) {
      loadSampleBuffer("ui_slot");
    }

    // 1. Metallic Latch Pawl Unhook (0ms) — reverse of slot()'s lock ping: crisp catch release, zero beep
    noise(0.015, vary(2850 * pm, 0.04), 2.8, "bandpass", 0.15, 0, 1450, { pan: pan, attack: 0.001 });
    tone("triangle", vary(780 * pm, 0.03), vary(410 * pm, 0.03), 0.016, 0.088, 0, "exp", {
      pan: pan,
      filterFreq: 2100,
      attack: 0.001
    });
    withVoiceMod({ lowpassHz: 1750 }, () => {
      fmBell(vary(490 * pm, 0.025), 1.53, 1.25, 0.046, 0.082, 0.002, pan);
    });

    // 2. Spring-Tumbler Detent Slide (+18ms) — brief mechanical friction as piece clears the jaw
    noise(0.020, vary(1650 * pm, 0.05), 2.0, "bandpass", 0.062, 0.018, 820, { pan: pan, attack: 0.002 });

    // 3. Heavy Reverse Detent Clunk Out (+38ms) — lower, looser release clunk mirroring slot()'s entry thud
    noise(0.014, vary(1520 * pm, 0.04), 2.4, "bandpass", 0.13, 0.038, 680, { pan: pan, attack: 0.001 });
    const outF0 = vary(126 * pm, 0.03);
    const outF1 = vary(46 * pm, 0.03);
    tone("triangle", vary(245 * pm, 0.03), vary(96 * pm, 0.03), 0.048, 0.135, 0.038, "exp", {
      pan: pan,
      highpassHz: 65,
      filterFreq: 760,
      attack: 0.002
    });
    softBodyTone(outF0, outF1, 0.058, 0.155, 0.040, {
      type: "sine",
      pan: pan,
      highpassHz: 65,
      filterFreq: 540,
      attack: 0.002
    });

    vibrate(10);
  }

  function randomize() {
    // Rapid wooden dice-cup / junk-drawer rattle (6 jittered LP woody clacks over 160ms + tiny bell)
    const freqs = [310, 355, 290, 390, 330, 425];
    for (let i = 0; i < 6; i++) {
      const jitter = i === 0 ? 0 : (Math.random() - 0.5) * 0.008;
      const t = Math.max(0, i * 0.029 + jitter);
      const pan = (i % 2 === 0 ? -0.14 : 0.14);
      tone("triangle", vary(freqs[i], 0.10), vary(freqs[i] * 0.54, 0.10), 0.026, 0.09, t, "exp", {
        filterFreq: 1150,
        pan: pan,
        attack: 0.001
      });
      noise(0.012, vary(1750 + i * 150, 0.10), 2.8, "bandpass", 0.075, t, 920, {
        pan: pan,
        attack: 0.001
      });
    }
    fmBell(vary(1318.5, 0.02), 2.0, 1.1, 0.14, 0.085, 0.166, 0);
  }

  function denied() {
    if (playSample("ui_denied", { vol: 0.74, jitter: 0.03 })) return;
    // Comedic rubber-duck / hollow wooden "bunk-bunk" (240->140Hz, 160->105Hz damped LP)
    tone("triangle", vary(240, 0.03), vary(140, 0.03), 0.078, 0.15, 0, "exp", {
      filterFreq: 760,
      filterEnd: 380,
      attack: 0.002
    });
    tone("sawtooth", vary(240, 0.03), vary(140, 0.03), 0.065, 0.055, 0, "exp", {
      filterType: "bandpass",
      filterFreq: 540,
      filterQ: 2.6
    });
    noise(0.015, 950, 2.2, "bandpass", 0.05, 0, 520, { attack: 0.001 });

    tone("triangle", vary(160, 0.03), vary(105, 0.03), 0.095, 0.16, 0.072, "exp", {
      filterFreq: 620,
      filterEnd: 300,
      attack: 0.002
    });
    tone("sawtooth", vary(160, 0.03), vary(105, 0.03), 0.082, 0.05, 0.072, "exp", {
      filterType: "bandpass",
      filterFreq: 420,
      filterQ: 2.6
    });
    noise(0.015, 760, 2.2, "bandpass", 0.048, 0.072, 420, { attack: 0.001 });
  }

  let forgeWindupHandles = [];

  function registerForgeHandle(src, gain) {
    forgeWindupHandles.push({ src: src, gain: gain });
    try {
      src.onended = () => {
        forgeWindupHandles = forgeWindupHandles.filter((h) => h.src !== src);
        try { src.disconnect(); } catch (_) {}
        try { gain.disconnect(); } catch (_) {}
      };
    } catch (_) {}
  }

  function stopForgeWindup() {
    if (!ctx || forgeWindupHandles.length === 0) {
      forgeWindupHandles = [];
      return;
    }
    const now = ctx.currentTime;
    const snap = forgeWindupHandles.slice();
    forgeWindupHandles = [];
    for (let i = 0; i < snap.length; i++) {
      const h = snap[i];
      try {
        if (typeof h.gain.gain.cancelAndHoldAtTime === "function") {
          h.gain.gain.cancelAndHoldAtTime(now);
        } else {
          h.gain.gain.cancelScheduledValues(now);
          h.gain.gain.setValueAtTime(h.gain.gain.value, now);
        }
        h.gain.gain.linearRampToValueAtTime(0.0001, now + 0.04);
        h.src.stop(now + 0.05);
      } catch (_) {}
    }
  }

  function coinTick(progress01) {
    const p = Math.max(0, Math.min(1, progress01 == null ? 0 : progress01));
    const rise = 1 + p * 0.42;
    tone("sine", vary(1174.66 * rise, 0.015), vary(1479.98 * rise, 0.015), 0.042, 0.045, 0, "exp", { pan: (p - 0.5) * 0.24 });
    fmBell(vary(1567.98 * rise, 0.015), 2.0, 0.9, 0.065, 0.032, 0.008, (p - 0.5) * 0.24);
  }

  function mutate() {
    arp([330, 494, 659, 988, 784, 1175], "sawtooth", 0.036, 0.09, 0.08, 0, { filterFreq: 2800 });
    noise(0.18, 2200, 3.0, "bandpass", 0.08, 0.02, 5200);
    tone("triangle", 196, 587, 0.22, 0.11, 0.01);
  }

  function forgeWindup(isFuse, durationSec) {
    stopForgeWindup();
    const c = ensureContext();
    if (!c) return;
    const t0 = c.currentTime;
    const dur = Math.max(0.28, durationSec || 1.61);

    // Beat 1: Subtle rising tension whoosh/hum (forge_windup.webm/.m4a) — zero early clanks.
    // Anchored to the tail of the buffer so the climax & 30ms clean fade-out always finish
    // right at `dur` (leaving a crisp 50ms silence pocket before the impact frame).
    const wBuf = sampleBuffers.get("forge_windup");
    if (wBuf) {
      const basePitch = isFuse ? 1.06 : 1.0;
      const effBufDur = wBuf.duration / basePitch;
      const pitch = effBufDur < dur ? Math.max(0.75, wBuf.duration / dur) : basePitch;
      const offset = Math.max(0, wBuf.duration - dur * pitch);
      if (playSample("forge_windup", {
        vol: isFuse ? 0.17 : 0.14,
        pitch: pitch,
        jitter: 0,
        offset: offset,
        fadeIn: offset > 0.02 ? 0.035 : 0,
        trackForgeHandle: true
      })) {
        return;
      }
    } else if (canFetchSamples() && availSfxSet.has("forge_windup")) {
      loadSampleBuffer("forge_windup");
    }

    // Offline fallback: clean rising 600Hz low-passed whoosh + 55->190Hz warm hum (no early metallic hits)
    const fadeOut = Math.min(0.035, dur * 0.15);
    const peakT = Math.max(0.05, dur - fadeOut);

    const osc = c.createOscillator();
    const humGain = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(isFuse ? 62 : 55, t0);
    osc.frequency.exponentialRampToValueAtTime(isFuse ? 210 : 190, t0 + peakT);
    humGain.gain.setValueAtTime(0.0001, t0);
    humGain.gain.exponentialRampToValueAtTime(isFuse ? 0.11 : 0.095, t0 + peakT);
    humGain.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(humGain);
    connectOut(c, humGain, 0);
    registerForgeHandle(osc, humGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.015);

    const buf = getNoiseBuffer(c);
    const src = c.createBufferSource();
    src.buffer = buf;
    const flt = c.createBiquadFilter();
    flt.type = "lowpass";
    flt.Q.value = 0.75;
    flt.frequency.setValueAtTime(420, t0);
    flt.frequency.exponentialRampToValueAtTime(620, t0 + peakT);
    const noiseGain = c.createGain();
    noiseGain.gain.setValueAtTime(0.0001, t0);
    noiseGain.gain.exponentialRampToValueAtTime(isFuse ? 0.085 : 0.072, t0 + peakT);
    noiseGain.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt);
    flt.connect(noiseGain);
    connectOut(c, noiseGain, 0);
    registerForgeHandle(src, noiseGain);
    const maxStart = Math.max(0.01, buf.duration - dur - 0.05);
    src.start(t0, Math.random() * maxStart, dur + 0.015);
    src.stop(t0 + dur + 0.02);
  }

  function forgeAnvilHit() {
    // Setup hammer strike (Hit 1 of Special/Star/Fusion double-slam): lighter, slightly brighter impact
    stopForgeWindup();
    if (playSample("forge_impact", { vol: 0.68, pitch: 1.08, jitter: 0.012 })) {
      vibrate(18);
      return;
    }
    softBodyTone(175, 50, 0.20, 0.22, 0, { type: "sine", filterFreq: 900, attack: 0.003 });
    noise(0.015, 1400, 1.0, "highpass", 0.14, 0, null, { attack: 0.001 });
    withVoiceMod({ lowpassHz: 3200 }, () => {
      fmBell(850, 2.0, 1.15, 0.36, 0.11, 0.003, 0);
      fmBell(1700, 1.48, 0.85, 0.42, 0.095, 0.003, 0);
    });
    vibrate(18);
  }

  function forge(isFuse, isSpecial) {
    // Beat 2 ("CLANG!" Impact Frame): heavy saturated bass thunk + 15ms transient crack + pitched-down anvil ring
    stopForgeWindup();
    const special = !!(isFuse || isSpecial);
    duckMusic(special ? -6 : -4.5, 950, 550, 12);
    if (playSample("forge_impact", {
      vol: special ? 0.86 : 0.82,
      pitch: isFuse ? 0.95 : (special ? 0.98 : 1.0),
      jitter: 0
    })) {
      vibrate(special ? [24, 16, 26] : 22);
      return;
    }
    // Offline fallback: saturated 160->45Hz bass slam + 15ms HP crack + heavy pitched-down G6 cast-iron ring
    softBodyTone(160, 45, 0.22, 0.26, 0, { type: "sine", filterFreq: 1050, attack: 0.006 });
    punch(155, 45, 0.18, 0.22, 0.008, 0);
    noise(0.015, 1200, 0.9, "highpass", 0.15, 0, null, { attack: 0.001 });
    withVoiceMod({ lowpassHz: 3400 }, () => {
      fmBell(785, 2.0, 1.1, 0.22, 0.14, 0.012, -0.06);
      fmBell(1570, 1.48, 0.85, 0.24, 0.12, 0.016, 0.06);
    });
    vibrate(special ? [24, 16, 26] : 22);
  }

  function forgeReveal(isFuse, isSpecial, opts) {
    // Beat 3 (Weapon Reveal Frame): Option 3i studio treasure-chest reveal (hero_chest @ 1.00x, -6.5dB shelf @ 1.95kHz)
    const o = opts || {};
    const delay = Math.max(0, o.delay || 0);
    const special = !!(isFuse || isSpecial);
    if (playSample("forge_reveal", {
      vol: special ? 0.66 : 0.62,
      pitch: 1.0,
      jitter: 0,
      delay: delay
    })) {
      return;
    }
    // Offline fallback matching forge_sfx_v2 make_arcade_chime()
    const notes = [392.00, 493.88, 587.33]; // G4, B4, D5
    const offsets = [0.0, 0.065, 0.13];
    for (let i = 0; i < notes.length; i++) {
      const f = notes[i];
      const d0 = delay + offsets[i];
      const dur = i < 2 ? 0.26 : 0.58;
      tone("sine", f, f, dur, 0.16, d0, "exp", { attack: 0.004, filterFreq: 2800 });
      tone("sine", f * 2.0, f * 2.0, 0.11, 0.048, d0, "exp", { attack: 0.003, filterFreq: 2800 });
      tone("sine", f * 3.0, f * 3.0, 0.045, 0.018, d0, "exp", { attack: 0.002, filterFreq: 2800 });
    }
  }

  function fusionReveal() {
    // Cartoon cauldron pop-bloop + bubbling chime cascade leading into stinger_fusion
    duckMusic(-5, 520, 460, 12);
    // Cauldron pop-bloop bubbles
    const bloops = [
      { f0: 185, f1: 540, t: 0.00, p: -0.16 },
      { f0: 245, f1: 700, t: 0.048, p: 0.16 },
      { f0: 315, f1: 920, t: 0.096, p: -0.08 }
    ];
    for (let i = 0; i < bloops.length; i++) {
      const b = bloops[i];
      tone("sine", vary(b.f0, 0.04), vary(b.f1, 0.04), 0.058, 0.11, b.t, "exp", { pan: b.p, attack: 0.003 });
      noise(0.022, vary(1250 + i * 260, 0.06), 2.8, "bandpass", 0.055, b.t + 0.014, 620, { pan: b.p, attack: 0.002 });
    }
    tone("sawtooth", 220, 880, 0.24, 0.065, 0.05, "exp", { filterFreq: 800, filterEnd: 3600 });
    fmBell(523.25, 2.0, 1.7, 0.28, 0.11, 0.09, -0.22);
    fmBell(783.99, 2.0, 1.5, 0.30, 0.11, 0.15, 0.22);
    fmBell(1046.5, 2.0, 1.4, 0.36, 0.115, 0.22, -0.14);
    fmBell(1318.5, 2.0, 1.2, 0.42, 0.105, 0.29, 0.14);
    fmBell(1568.0, 2.0, 1.0, 0.48, 0.115, 0.36, 0);
    noise(0.22, 5200, 2.2, "highpass", 0.048, 0.25, 8200);
    vibrate([20, 20, 32]);
  }

  function star() {
    // Clean, non-jarring sparkle chime for re-crafted Stars
    duckMusic(-3, 240, 300, 15);
    arp([523.25, 659.25, 783.99, 1046.5], "triangle", 0.048, 0.18, 0.10, 0);
    fmBell(1046.5, 2.0, 1.2, 0.28, 0.07, 0.18, -0.16);
    fmBell(1568.0, 2.0, 1.0, 0.30, 0.06, 0.22, 0.16);
    vibrate([14, 18]);
  }

  function starDiscovery() {
    // Celebratory Cmaj9 crystalline bell cascade for NEW Star Weapons
    duckMusic(-5, 420, 420, 12);
    tone("triangle", 261.63, 523.25, 0.24, 0.11, 0.00);
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    for (let i = 0; i < notes.length; i++) {
      const pan = (i % 2 === 0 ? -0.22 : 0.22);
      tone("triangle", notes[i], notes[i], 0.24, 0.115, 0.02 + i * 0.058, "exp", { pan: pan });
      fmBell(notes[i] * 2, 2.0, 1.1, 0.28, 0.065, 0.045 + i * 0.058, -pan);
    }
    chord([523.25, 659.25, 783.99, 1174.66, 1567.98], "triangle", 0.54, 0.072, 0.36);
    fmBell(2093.0, 2.0, 0.9, 0.42, 0.06, 0.42, 0);
    noise(0.20, 5800, 2.5, "bandpass", 0.045, 0.34, 8400);
    vibrate([16, 24, 42]);
  }

  function easterEgg() {
    // Cheeky 7-note retro secret-discovered jingle with FM sparkle bells
    duckMusic(-4.5, 420, 380, 12);
    const seq = [
      { f: 783.99, t: 0.00, d: 0.09, p: -0.18 },
      { f: 739.99, t: 0.085, d: 0.09, p: 0.18 },
      { f: 622.25, t: 0.17, d: 0.09, p: -0.18 },
      { f: 440.00, t: 0.255, d: 0.09, p: 0.18 },
      { f: 415.30, t: 0.34, d: 0.09, p: -0.15 },
      { f: 659.25, t: 0.425, d: 0.10, p: 0.15 },
      { f: 830.61, t: 0.51, d: 0.11, p: -0.12 },
      { f: 1046.5, t: 0.60, d: 0.36, p: 0.0 }
    ];
    for (let i = 0; i < seq.length; i++) {
      const s = seq[i];
      fmBell(s.f, 2.0, 1.4, s.d + 0.06, i === seq.length - 1 ? 0.14 : 0.10, s.t, s.p);
      tone("triangle", s.f, s.f, s.d, 0.07, s.t, "exp", { pan: -s.p });
    }
    vibrate([14, 16, 28]);
  }

  function blunder() {
    // Cartoon misfire sputter + spring boing + sad descending kazoo, then grant chime
    duckMusic(-3.5, 360, 340, 15);
    noise(0.16, 950, 1.5, "bandpass", 0.14, 0, 260);
    vibratoTone("triangle", 220, 24, 65, 0.18, 0.12, 0.06);
    const wah = [311.13, 293.66, 261.63, 233.08];
    for (let i = 0; i < wah.length; i++) {
      const dur = i === 3 ? 0.28 : 0.10;
      tone("sawtooth", wah[i], wah[i] * (i === 3 ? 0.90 : 0.98), dur, 0.095, 0.16 + i * 0.10, "exp", {
        filterFreq: 1450,
        filterEnd: 780
      });
    }
    // Grant stipend ding after the goof
    fmBell(1046.5, 2.0, 1.2, 0.18, 0.09, 0.60, 0.12);
    fmBell(1318.5, 2.0, 1.0, 0.24, 0.10, 0.67, -0.12);
    vibrate([24, 18, 12]);
  }

  function rarityShimmer(rarityLabel) {
    const lbl = String(rarityLabel || "").toUpperCase();
    const isTop = lbl === "MYTHIC" || lbl === "LEGENDARY";
    const notes = isTop ? [1046.5, 1318.5, 1568.0, 2093.0, 2637.0] : [880, 1174.66, 1568.0];
    for (let i = 0; i < notes.length; i++) {
      fmBell(notes[i], 2.0, 1.0, 0.24, isTop ? 0.08 : 0.06, 0.08 + i * 0.042, i % 2 === 0 ? -0.22 : 0.22);
    }
    noise(0.18, 5400, 2.2, "highpass", isTop ? 0.045 : 0.03, 0.08, 8600);
  }

  function coin(tier) {
    // Brass cash-register ka-CHING drawer rattle + bright dual bell harmonics (2093 + 2637Hz)
    const isJackpot = tier === "jackpot" || tier === "big";
    if (playSample("ui_coin", { vol: isJackpot ? 0.82 : 0.74, jitter: 0.03 })) {
      if (isJackpot) {
        const cascade = [1568.0, 1975.5, 2093.0, 2637.0];
        for (let i = 0; i < cascade.length; i++) {
          fmBell(cascade[i], 2.0, 1.05, 0.28, 0.085, 0.11 + i * 0.042, i % 2 === 0 ? -0.24 : 0.24);
        }
        vibrate([12, 16, 20]);
      }
      return;
    }
    noise(0.052, 2300, 2.0, "bandpass", 0.10, 0, 3700, { pan: -0.10, attack: 0.002 });
    tone("triangle", 340, 190, 0.032, 0.085, 0.012, "exp", { filterFreq: 1350, pan: -0.08 });
    fmBell(2093.0, 2.0, 1.2, isJackpot ? 0.28 : 0.22, 0.115, 0.048, -0.10);
    fmBell(2637.0, 2.0, 1.0, isJackpot ? 0.30 : 0.24, 0.10, 0.054, 0.10);
    tone("sine", 1046.5, 1046.5, 0.14, 0.055, 0.048);
    if (isJackpot) {
      const cascade = [1568.0, 1975.5, 2093.0, 2637.0];
      for (let i = 0; i < cascade.length; i++) {
        fmBell(cascade[i], 2.0, 1.05, 0.28, 0.085, 0.11 + i * 0.042, i % 2 === 0 ? -0.24 : 0.24);
      }
      vibrate([12, 16, 20]);
    }
  }

  function shopBuy() {
    if (playSample("ui_buy", { vol: 0.76, jitter: 0.03 })) {
      vibrate(10);
      return;
    }
    // Brass cash-register "ka-CHING" drawer slide (noise rattle + dual bell harmonics 2093 + 2637Hz)
    noise(0.062, 2400, 2.0, "bandpass", 0.115, 0, 3900, { pan: -0.10, attack: 0.002 });
    tone("triangle", 320, 175, 0.036, 0.095, 0.014, "exp", { filterFreq: 1400, pan: -0.08 });
    fmBell(2093.0, 2.0, 1.15, 0.24, 0.11, 0.052, -0.08);
    fmBell(2637.0, 2.0, 0.95, 0.26, 0.095, 0.058, 0.10);
    tone("sine", 1046.5, 1046.5, 0.13, 0.05, 0.052);
    vibrate(10);
  }

  function buyerReaction(tier) {
    if (tier === "jackpot") {
      fmBell(1046.5, 2.0, 1.2, 0.16, 0.09, 0, -0.18);
      fmBell(1318.5, 2.0, 1.1, 0.18, 0.09, 0.04, 0.18);
      fmBell(1568.0, 2.0, 1.0, 0.24, 0.095, 0.08, 0);
      noise(0.10, 5600, 2.0, "highpass", 0.035, 0.03, 8200);
    } else if (tier === "lowball") {
      tone("sawtooth", 240, 155, 0.11, 0.075, 0, "exp", { filterFreq: 1100, filterEnd: 520 });
      tone("triangle", 190, 130, 0.13, 0.07, 0.055);
    }
  }

  function tapeAttach() {
    if (playSample("ui_tape_rip", { vol: 0.76, jitter: 0.04 })) {
      vibrate([10, 12]);
      return;
    }
    // Real sticky "ZIIIP-thwap" vinyl duct-tape tear (irregular AM grit) + firm press + confirm ping
    tapeRipNoise(0.058, 1550, 3300, 0.16, 0, { q: 2.1, pan: -0.08, attack: 0.002 });
    tapeRipNoise(0.070, 2800, 5600, 0.18, 0.042, { q: 2.4, pan: 0.08, attack: 0.002 });
    punch(168, 68, 0.085, 0.165, 0.105, 0);
    noise(0.022, 1200, 1.8, "bandpass", 0.125, 0.105, 520, { attack: 0.001 });
    fmBell(987.77, 2.0, 1.0, 0.11, 0.075, 0.14, 0.10);
    vibrate([10, 12]);
  }

  function unlockSfx() {
    duckMusic(-5, 320, 420, 15);
    arp([392, 523, 659, 784], "square", 0.058, 0.12, 0.095, 0, { filterFreq: 3200 });
    chord([523.25, 659.25, 783.99, 1046.5], "triangle", 0.28, 0.08, 0.24);
    fmBell(1046.5, 2.0, 1.2, 0.28, 0.08, 0.24, 0);
  }

  function mutationUnlock() {
    // Arcane ascending chord/bell fanfare for Roaming Boss mutation unlocks
    duckMusic(-6, 480, 460, 12);
    const notes = [392.0, 493.88, 587.33, 739.99, 987.77, 1174.66];
    for (let i = 0; i < notes.length; i++) {
      fmBell(notes[i], 2.0, 1.6, 0.26, 0.10, i * 0.055, i % 2 === 0 ? -0.20 : 0.20);
    }
    chord([392.0, 587.33, 739.99, 987.77], "triangle", 0.44, 0.08, 0.30);
    noise(0.24, 4200, 2.2, "bandpass", 0.045, 0.22, 7400);
    vibrate([18, 22, 30]);
  }

  function tierUp() {
    duckMusic(-7, 500, 500, 12);
    arp([330, 440, 554, 659, 880, 1109], "square", 0.055, 0.14, 0.105, 0, { filterFreq: 3400 });
    tone("sawtooth", 220, 440, 0.18, 0.07, 0, "exp", { filterFreq: 2000 });
    chord([880, 1109, 1319, 1760], "triangle", 0.42, 0.09, 0.34);
    fmBell(1760, 2.0, 1.2, 0.46, 0.10, 0.34, 0);
    vibrate([22, 18, 34]);
  }

  function scoutRivals() {
    // Quick brisk card-shuffle / radar sweep
    noise(0.05, 2400, 2.2, "bandpass", 0.09, 0, 4200, { pan: -0.20 });
    noise(0.05, 2800, 2.2, "bandpass", 0.09, 0.048, 4800, { pan: 0.20 });
    tone("triangle", 440, 880, 0.085, 0.085, 0.06);
  }

  function skip() {
    tone("triangle", 420, 250, 0.09, 0.11, 0);
    tone("square", 280, 180, 0.07, 0.06, 0.03, "exp", { filterFreq: 2200 });
  }

  // ---- Target Dummy Destruction & Comedy Sounds ----
  function shatter() {
    if (playSample("shatter_crash", { vol: 0.82, jitter: 0.03 })) return;
    // Ceramic/metal crash + tragic-funny single bouncing spring coil (220->90Hz damped FM wobble)
    noise(0.15, 4600, 3.0, "highpass", 0.17, 0, 1900);
    noise(0.095, 7000, 3.8, "bandpass", 0.115, 0.028, 3400);
    const shards = [2349, 2794, 3136, 1976, 3520, 2637];
    for (let i = 0; i < shards.length; i++) {
      fmBell(shards[i], 2.756, 1.2, 0.09, 0.07, i * 0.019, (i % 2 === 0 ? -0.24 : 0.24));
    }
    // Lone bouncing spring coil tumbling across the floor
    springWobble(220, 90, 18, 46, 0.34, 0.14, 0.11, { type: "triangle", filterFreq: 1600, pan: 0.08 });
    fmBell(210, 1.73, 1.6, 0.22, 0.065, 0.115, 0.08);
  }

  function dummyMaterial(dummyId, dmg, opts) {
    const o = opts || {};
    const isKill = !!o.isKill;
    const scale = Math.max(0.75, Math.min(1.22, 0.78 + (dmg || 20) / 140));
    const pan = 0.14;
    switch (dummyId) {
      case "tincan":
        // Comedic hollow tin "BONGG"
        fmBell(vary(415, 0.05), 2.756, 2.8, 0.30, 0.13 * scale, 0.006, pan);
        fmBell(vary(1046, 0.06), 1.53, 1.8, 0.20, 0.085 * scale, 0.016, pan + 0.08);
        vibratoTone("triangle", vary(360, 0.05), 22, 18, 0.18, 0.065 * scale, 0.01, { filterFreq: 1400, pan: pan });
        break;
      case "splash":
        // Splashing bucket "GLORP"
        tone("sine", vary(170, 0.06), vary(460, 0.06), 0.062, 0.11 * scale, 0.004, "exp", { pan: pan });
        tone("triangle", vary(380, 0.06), vary(112, 0.06), 0.095, 0.12 * scale, 0.048, "exp", { filterFreq: 1100, pan: pan });
        noise(0.18, vary(1650, 0.08), 1.6, "bandpass", 0.115 * scale, 0.012, 540, { pan: pan });
        break;
      case "bbq":
        fmBell(vary(490, 0.05), 2.756, 2.0, 0.18, 0.09 * scale, 0.006, pan);
        noise(0.28, vary(5000, 0.06), 1.2, "highpass", 0.09 * scale, 0.018, 2400, { pan: pan });
        break;
      case "toasterbot":
        // Mechanical spring lever + unmistakable chrome toaster DING! on kill
        noise(0.07, 3600, 2.4, "bandpass", 0.095 * scale, 0.004, 1100, { pan: pan });
        if (isKill) {
          tone("triangle", 220, 580, 0.055, 0.095 * scale, 0.018, "exp", { filterFreq: 1800, pan: pan });
          fmBell(vary(2093, 0.015), 2.0, 1.1, 0.42, 0.13 * scale, 0.052, pan);
          fmBell(vary(3136, 0.015), 2.0, 0.85, 0.34, 0.08 * scale, 0.058, pan - 0.10);
        } else {
          tone("triangle", vary(260, 0.05), vary(440, 0.05), 0.045, 0.07 * scale, 0.014, "exp", { filterFreq: 1600, pan: pan });
          fmBell(vary(1760, 0.03), 2.0, 1.1, 0.24, 0.09 * scale, 0.05, pan);
        }
        break;
      case "goldtrophy":
        fmBell(vary(1046.5, 0.02), 2.0, 1.7, 0.34, 0.115 * scale, 0.008, pan);
        fmBell(vary(1568.0, 0.02), 2.756, 1.2, 0.30, 0.08 * scale, 0.022, pan - 0.14);
        break;
      case "straw":
      default:
        tone("triangle", vary(195, 0.07), vary(92, 0.07), 0.085, 0.10 * scale, 0, "exp", { filterFreq: 760, pan: pan });
        noise(0.085, vary(1350, 0.08), 1.3, "bandpass", 0.095 * scale, 0.004, 540, { pan: pan });
        break;
    }
  }

  function dummyCrack(stageIdx) {
    const pitch = stageIdx >= 3 ? 1.2 : 1.0;
    noise(0.09, 1900 * pitch, 2.4, "bandpass", 0.16, 0, 620, { pan: 0.12 });
    tone("square", 380 * pitch, 140 * pitch, 0.065, 0.10, 0, "exp", { filterFreq: 2000, pan: 0.12 });
    tone("triangle", 260 * pitch, 105 * pitch, 0.075, 0.11, 0.035, "exp", { pan: 0.12 });
  }

  function cometImpact() {
    duckMusic(-5, 280, 360, 12);
    punch(170, 32, 0.30, 0.32, 0, 0.12);
    noise(0.28, 1200, 0.9, "lowpass", 0.22, 0, 220, { pan: 0.12 });
    fmBell(1318.5, 2.0, 1.5, 0.32, 0.10, 0.02, -0.16);
    fmBell(1975.5, 2.0, 1.1, 0.36, 0.08, 0.05, 0.20);
    vibrate([24, 16, 22]);
  }

  function stampEarned() {
    punch(140, 58, 0.12, 0.22, 0, 0);
    fmBell(1046.5, 2.0, 1.3, 0.22, 0.11, 0.05, -0.12);
    fmBell(1568.0, 2.0, 1.1, 0.28, 0.11, 0.11, 0.12);
    vibrate([16, 12, 16]);
  }

  function destroy() {
    // Dramatic exploding dummy boom + tumbling wood splinters
    duckMusic(-5.5, 300, 400, 12);
    punch(150, 30, 0.36, 0.32, 0, 0.10);
    tone("sawtooth", 140, 28, 0.42, 0.20, 0, "exp", { filterFreq: 950, filterEnd: 240, pan: 0.10 });
    noise(0.38, 650, 0.8, "lowpass", 0.24, 0, 140, { pan: 0.10 });
    noise(0.16, 2100, 1.4, "bandpass", 0.15, 0.04, 700, { pan: 0.10 });
    // Splinter clacks falling
    const wood = [340, 520, 290, 440, 250];
    for (let i = 0; i < wood.length; i++) {
      const t = 0.16 + i * 0.065;
      const pan = (i % 2 === 0 ? -0.18 : 0.22);
      tone("square", wood[i], wood[i] * 0.65, 0.045, 0.08, t, "exp", { filterFreq: 2400, pan: pan });
      noise(0.035, 1600 + i * 180, 3.0, "bandpass", 0.08, t, null, { pan: pan });
    }
    vibrate([26, 20, 22]);
  }

  function overkill() {
    // Explosive impact + triumphant retro arcade fanfare!
    destroy();
    duckMusic(-8, 650, 500, 10);
    arp([523, 523, 523, 659, 784, 1047], "square", 0.07, 0.14, 0.11, 0.20, { filterFreq: 3400 });
    tone("square", 784, 784, 0.10, 0.10, 0.64, "exp", { filterFreq: 3400 });
    chord([523, 659, 784, 1047, 1568], "triangle", 0.55, 0.09, 0.74);
    fmBell(1046.5, 2.0, 1.4, 0.45, 0.10, 0.74, -0.2);
    fmBell(1568.0, 2.0, 1.2, 0.48, 0.09, 0.78, 0.2);
    noise(0.28, 5200, 2.0, "highpass", 0.06, 0.74, 8000);
    vibrate([32, 24, 40]);
  }

  function respawn() {
    // Bouncy spring-up boing!
    vibratoTone("triangle", 280, 22, 55, 0.24, 0.16, 0);
    tone("sine", 160, 540, 0.16, 0.15, 0);
    tone("square", 440, 784, 0.08, 0.065, 0.10, "exp", { filterFreq: 2800 });
  }

  function comfy() {
    // Gentle squeaky pillow sigh for 0-DMG cozy hits!
    tone("sine", 540, 720, 0.08, 0.11, 0);
    tone("sine", 720, 420, 0.16, 0.11, 0.07);
    noise(0.18, 900, 1.5, "bandpass", 0.07, 0.02, 480);
    tone("triangle", 880, 1047, 0.11, 0.06, 0.19);
    tone("triangle", 1047, 880, 0.16, 0.05, 0.29);
  }

  // ---- All 16 Weapon Effect SFX ----
  // Direct samples (8): whack, boom, zap, water, slime, freeze, honk, laser
  // Pitch/filter hybrids (2): sticky -> hit_slime (1.18x), ink -> hit_splash (1.22x)
  // Expressive bespoke synth (6): poof, twang, slip, glitter, sonic, void
  const EFFECT_SAMPLE_SPECS = {
    whack: { id: "hit_whack", vol: 0.78, pitch: 1.0 },
    boom: { id: "hit_boom", vol: 0.84, pitch: 1.0 },
    zap: { id: "hit_zap", vol: 0.76, pitch: 1.0 },
    water: { id: "hit_splash", vol: 0.76, pitch: 1.0 },
    slime: { id: "hit_slime", vol: 0.76, pitch: 1.0 },
    freeze: { id: "hit_freeze", vol: 0.76, pitch: 1.0 },
    honk: { id: "hit_honk", vol: 0.78, pitch: 1.0 },
    laser: { id: "hit_laser", vol: 0.76, pitch: 1.0 },
    sticky: { id: "hit_slime", vol: 0.74, pitch: 1.18, lowpassHz: 2800 },
    ink: { id: "hit_splash", vol: 0.74, pitch: 1.22, lowpassHz: 3200 },
    poof: null,
    twang: null,
    slip: null,
    glitter: null,
    sonic: null,
    void: null
  };

  function effect(kind, opts) {
    const o = opts || {};
    const muffled = !!o.muffled;
    const mod = {
      pitchMult: (o.pitchMult != null ? o.pitchMult : 1) * vary(1, 0.04) * (muffled ? 0.84 : 1),
      volMult: (o.volMult != null ? o.volMult : 1) * varyVol(1, 0.06) * (muffled ? 0.68 : 1),
      pan: o.pan != null ? o.pan : 0,
      lowpassHz: o.lowpassHz != null ? o.lowpassHz : (muffled ? 1150 : null)
    };
    withVoiceMod(mod, () => {
      const normalizedKind = Object.prototype.hasOwnProperty.call(EFFECT_SAMPLE_SPECS, kind) ? kind : "whack";
      const sampleSpec = EFFECT_SAMPLE_SPECS[normalizedKind];
      if (sampleSpec) {
        const effLp = mod.lowpassHz != null ? mod.lowpassHz : (sampleSpec.lowpassHz || null);
        if (playSample(sampleSpec.id, { vol: sampleSpec.vol, pitch: sampleSpec.pitch, jitter: 0, lowpassHz: effLp })) {
          return;
        }
      }
      switch (kind) {
        case "ink":
          tone("sine", 240, 620, 0.06, 0.12, 0);
          tone("triangle", 520, 170, 0.11, 0.14, 0.04);
          noise(0.11, 1400, 2.5, "bandpass", 0.12, 0.04, 520);
          tone("sine", 680, 920, 0.04, 0.07, 0.12);
          break;
        case "poof":
          noise(0.20, 760, 1.0, "lowpass", 0.16, 0, 280);
          tone("sine", 210, 110, 0.11, 0.12, 0);
          tone("triangle", 340, 210, 0.09, 0.06, 0.04);
          break;
        case "twang":
          vibratoTone("sawtooth", 210, 28, 42, 0.26, 0.10, 0);
          tone("triangle", 160, 410, 0.12, 0.15, 0);
          tone("triangle", 410, 230, 0.14, 0.12, 0.08);
          break;
        case "honk":
          // Classic ear-splitting rubber chicken / horn HONK!
          tone("sawtooth", 392, 415, 0.09, 0.12, 0);
          tone("sawtooth", 408, 365, 0.16, 0.12, 0.07);
          tone("square", 784, 710, 0.17, 0.06, 0.02);
          noise(0.08, 1300, 3.0, "bandpass", 0.07, 0.01);
          break;
        case "boom":
          punch(140, 34, 0.28, 0.26, 0, mod.pan);
          tone("sawtooth", 120, 32, 0.34, 0.20, 0);
          tone("triangle", 180, 46, 0.26, 0.16, 0);
          noise(0.32, 720, 0.8, "lowpass", 0.23, 0, 160);
          break;
        case "zap":
          tone("sawtooth", 1850, 240, 0.055, 0.11, 0);
          tone("square", 1420, 380, 0.055, 0.11, 0.045);
          tone("sawtooth", 2100, 310, 0.065, 0.10, 0.09);
          noise(0.11, 3400, 2.0, "bandpass", 0.12, 0, 900);
          break;
        case "slip":
          // Cartoon slide whistle + bonk
          tone("sine", 340, 1480, 0.16, 0.12, 0);
          tone("sine", 1480, 520, 0.09, 0.10, 0.16);
          tone("triangle", 150, 68, 0.11, 0.16, 0.24);
          noise(0.06, 620, 1.2, "lowpass", 0.10, 0.24);
          break;
        case "glitter":
          arp([1047, 1319, 1568, 2093, 1760, 2349, 2637], "triangle", 0.032, 0.14, 0.09, 0);
          noise(0.16, 6000, 3.0, "highpass", 0.05, 0.04, 8500);
          break;
        case "sticky":
          tone("sine", 560, 140, 0.09, 0.14, 0);
          tone("triangle", 190, 480, 0.07, 0.11, 0.07);
          tone("sine", 420, 120, 0.08, 0.10, 0.13);
          noise(0.09, 980, 4.0, "bandpass", 0.10, 0.01, 320);
          break;
        case "freeze":
          chord([1319, 1760, 2349], "triangle", 0.24, 0.08, 0);
          tone("square", 2637, 1976, 0.09, 0.06, 0.04);
          noise(0.22, 4200, 2.5, "bandpass", 0.11, 0, 1800);
          break;
        case "slime":
          vibratoTone("sine", 240, 18, 90, 0.22, 0.14, 0);
          tone("triangle", 160, 390, 0.07, 0.11, 0.02);
          tone("triangle", 390, 130, 0.08, 0.11, 0.09);
          tone("sine", 220, 520, 0.06, 0.09, 0.16);
          break;
        case "laser":
          tone("sawtooth", 1760, 220, 0.15, 0.12, 0);
          tone("square", 1320, 165, 0.14, 0.09, 0.01);
          tone("triangle", 880, 120, 0.18, 0.08, 0.03);
          break;
        case "sonic":
          tone("sawtooth", 440, 110, 0.22, 0.12, 0);
          vibratoTone("square", 280, 36, 60, 0.26, 0.09, 0.01);
          noise(0.22, 1100, 5.0, "bandpass", 0.12, 0, 260);
          break;
        case "void":
          tone("sawtooth", 110, 48, 0.34, 0.16, 0);
          tone("triangle", 311, 98, 0.30, 0.11, 0.02);
          tone("square", 220, 73, 0.24, 0.06, 0.06);
          noise(0.28, 320, 3.0, "bandpass", 0.12, 0.01, 1400);
          break;
        case "water":
          noise(0.18, 1900, 1.5, "bandpass", 0.14, 0, 720);
          arp([440, 587, 740, 523, 880], "sine", 0.032, 0.06, 0.09, 0.01);
          noise(0.12, 3200, 2.0, "highpass", 0.06, 0.07, 1400);
          break;
        case "whack":
        default:
          punch(195, 58, 0.11, 0.20, 0, mod.pan);
          tone("square", 320, 95, 0.08, 0.14, 0);
          tone("triangle", 190, 55, 0.11, 0.16, 0);
          noise(0.065, 1900, 1.4, "bandpass", 0.16, 0, 620);
          break;
      }
    });
  }

  // ---- All 8 Elemental Mutation SFX ----
  function mutation(mutId, opts) {
    const o = opts || {};
    const mod = {
      pitchMult: (o.pitchMult != null ? o.pitchMult : 1) * vary(1, 0.03),
      volMult: (o.volMult != null ? o.volMult : 1) * varyVol(1, 0.05),
      pan: o.pan != null ? o.pan : 0,
      lowpassHz: o.lowpassHz != null ? o.lowpassHz : null
    };
    withVoiceMod(mod, () => {
      switch (mutId) {
        case "fizzy":
          noise(0.26, 3800, 1.2, "highpass", 0.10, 0, 6800);
          arp([587, 784, 1047, 1319, 1568], "sine", 0.038, 0.06, 0.09, 0.02);
          break;
        case "slime":
          vibratoTone("sine", 210, 15, 75, 0.24, 0.14, 0);
          tone("triangle", 150, 460, 0.09, 0.11, 0.05);
          tone("sine", 340, 120, 0.12, 0.10, 0.13);
          break;
        case "frost":
          chord([1047, 1568, 2093, 2637], "triangle", 0.26, 0.075, 0);
          noise(0.24, 5200, 2.2, "bandpass", 0.09, 0, 2200);
          break;
        case "inferno":
          punch(140, 42, 0.20, 0.22, 0, mod.pan);
          noise(0.32, 950, 0.9, "bandpass", 0.17, 0, 320);
          tone("sawtooth", 196, 82, 0.24, 0.12, 0);
          arp([392, 494, 587, 784], "sawtooth", 0.04, 0.09, 0.06, 0.05);
          break;
        case "volt":
          tone("sawtooth", 1980, 320, 0.06, 0.11, 0);
          tone("square", 1540, 240, 0.07, 0.11, 0.055);
          tone("sawtooth", 2400, 480, 0.08, 0.10, 0.11);
          noise(0.16, 4200, 2.5, "bandpass", 0.12, 0, 1200);
          break;
        case "void":
          punch(110, 34, 0.28, 0.24, 0, mod.pan);
          tone("sawtooth", 98, 42, 0.36, 0.15, 0);
          chord([147, 220, 277], "triangle", 0.30, 0.08, 0.02);
          noise(0.28, 360, 4.0, "bandpass", 0.10, 0, 980);
          break;
        case "disco":
          // Groovy funky major-7th stabs!
          chord([523, 659, 784, 988], "square", 0.09, 0.055, 0);
          chord([587, 740, 880, 1109], "triangle", 0.09, 0.065, 0.10);
          chord([659, 831, 988, 1245], "square", 0.14, 0.055, 0.20);
          tone("triangle", 131, 262, 0.11, 0.13, 0);
          tone("triangle", 165, 330, 0.12, 0.12, 0.10);
          break;
        case "cosmic":
          punch(165, 32, 0.30, 0.26, 0, mod.pan);
          tone("sawtooth", 220, 880, 0.28, 0.08, 0);
          arp([523, 784, 1047, 1568, 2093, 2637], "triangle", 0.042, 0.22, 0.09, 0.04);
          noise(0.30, 6200, 2.0, "highpass", 0.06, 0.12, 2400);
          break;
        default:
          break;
      }
    });
  }

  // ---- v5 Battle Arena SFX ----
  function atbReady() {
    fmBell(880, 2.0, 1.0, 0.11, 0.085, 0, -0.14);
    fmBell(1318.5, 2.0, 1.0, 0.15, 0.095, 0.055, 0.14);
  }

  function mutCharge() {
    tone("sawtooth", 200, 860, 0.26, 0.10, 0, "exp", { filterFreq: 650, filterEnd: 3400 });
    noise(0.24, 1200, 1.8, "bandpass", 0.09, 0, 4200);
    fmBell(659.25, 2.0, 1.4, 0.18, 0.08, 0.04, 0);
    vibrate(14);
  }

  function burnTick() {
    noise(0.11, vary(3800, 0.10), 2.0, "bandpass", 0.11, 0, 1900, { pan: 0.16 });
    tone("sawtooth", vary(240, 0.08), 110, 0.075, 0.07, 0.01, "exp", { filterFreq: 1600, pan: 0.16 });
  }

  function statusBuff(kind) {
    if (kind === "heal") {
      arp([523.25, 659.25, 783.99], "sine", 0.045, 0.18, 0.09, 0.06, { pan: -0.14 });
      fmBell(1046.5, 2.0, 0.9, 0.24, 0.07, 0.14, -0.14);
    } else if (kind === "stun") {
      vibratoTone("triangle", 520, 14, 70, 0.20, 0.09, 0.08, { pan: 0.16 });
      tone("sine", 420, 220, 0.16, 0.07, 0.10, "exp", { pan: 0.16 });
    } else {
      tone("triangle", 440, 987.77, 0.12, 0.09, 0.06, "exp", { pan: -0.12 });
      fmBell(1174.66, 2.0, 1.0, 0.16, 0.07, 0.11, -0.12);
    }
  }

  function matchup(cls, delay) {
    const d = delay || 0;
    if (cls === "super") {
      fmBell(1174.66, 2.0, 1.5, 0.20, 0.095, d, -0.18);
      fmBell(1760.0, 2.0, 1.2, 0.24, 0.09, d + 0.036, 0.18);
      noise(0.10, 5200, 2.2, "highpass", 0.05, d, 8400);
    } else if (cls === "weak") {
      tone("triangle", 260, 145, 0.11, 0.10, d, "exp", { pan: 0.12 });
      fmBell(311, 2.756, 1.1, 0.12, 0.06, d + 0.01, 0.12);
    }
  }

  function resolveWeaponChassis(opts) {
    const o = opts || {};
    if (o.chassis === "heavy" || o.chassis === "spring" || o.chassis === "silly") {
      return o.chassis;
    }
    const traits = Array.isArray(o.traits) ? o.traits : [];
    const eff = o.effect || "";
    const motion = o.motion || "";
    if (traits.indexOf("BOUNCY") >= 0 || eff === "twang" || eff === "slip" || motion === "spin") {
      return "spring";
    }
    if (
      eff === "honk" || eff === "poof" || eff === "slime" || eff === "sticky" ||
      eff === "glitter" || eff === "ink" || (typeof o.silly === "number" && o.silly >= 82)
    ) {
      return "silly";
    }
    if (motion === "drop" || o.battleType === "METAL" || eff === "boom" || eff === "whack" || traits.indexOf("LOUD") >= 0) {
      return "heavy";
    }
    return "standard";
  }

  function strikeConfirm(grade, opts) {
    const o = opts || {};
    const chassis = resolveWeaponChassis(o);
    if (grade === "CRIT") {
      // Instant 0ms metallic SHING! + pre-duck + chassis-matched punch accent
      duckMusic(-3.5, 260, 260, 10);
      fmBell(1318.5, 2.0, 1.4, 0.14, 0.15, 0, 0.12);
      fmBell(1975.5, 2.0, 1.0, 0.18, 0.115, 0.025, -0.12);
      noise(0.04, 4800, 1.4, "highpass", 0.115, 0);
      if (chassis === "heavy") {
        softBodyTone(155, 62, 0.08, 0.15, 0, { filterFreq: 560 });
      } else if (chassis === "spring") {
        springWobble(280, 560, 28, 42, 0.11, 0.11, 0.01, { filterFreq: 2100 });
      } else if (chassis === "silly") {
        tone("triangle", vary(720, 0.04), vary(1280, 0.04), 0.05, 0.095, 0.01, "exp", { filterFreq: 2600 });
      }
      vibrate(14);
    } else if (grade === "GOOD") {
      if (chassis === "heavy") {
        // Heavy anvil thump + iron hammer ring
        softBodyTone(vary(155, 0.04), vary(64, 0.04), 0.078, 0.16, 0, { filterFreq: 580 });
        fmBell(vary(740, 0.04), 1.53, 1.2, 0.075, 0.075, 0.008, 0);
      } else if (chassis === "spring") {
        // Elastic coil boing + spring snap
        springWobble(vary(240, 0.04), vary(520, 0.04), 26, 48, 0.12, 0.125, 0, { filterFreq: 1900 });
        noise(0.016, 2600, 2.4, "bandpass", 0.08, 0, 1400, { attack: 0.001 });
      } else if (chassis === "silly") {
        // Cheeky cartoon rubber-squeak chirp
        tone("triangle", vary(640, 0.05), vary(1180, 0.05), 0.042, 0.105, 0, "exp", { filterFreq: 2400, attack: 0.002 });
        tone("sine", vary(1120, 0.05), vary(740, 0.05), 0.048, 0.09, 0.036, "exp");
      } else {
        tone("triangle", vary(460, 0.04), vary(700, 0.04), 0.055, 0.11, 0, "exp", { filterFreq: 1800 });
      }
      const motion = o.motion || "swing";
      if (motion === "beam" || motion === "laser") {
        noise(0.08, 2200, 2.0, "bandpass", 0.075, 0.01, 4600);
      } else if (motion === "drop") {
        tone("sine", 480, 175, 0.085, 0.07, 0.01);
      } else {
        noise(0.068, 1450, 1.3, "bandpass", 0.08, 0.01, 620);
      }
      vibrate(8);
    } else {
      tone("triangle", chassis === "heavy" ? 210 : 310, chassis === "heavy" ? 95 : 165, 0.085, 0.09, 0, "exp", { filterFreq: 950 });
      noise(0.085, 680, 1.0, "lowpass", 0.075, 0.01, 240);
    }
  }

  function crit(opts) {
    const o = opts || {};
    const pan = o.pan != null ? o.pan : 0.16;
    // Zero-lag 12ms anticipation zip/click at t=0 -> crisp 20ms breath pocket -> +32ms slam (synced inside 115ms hitstop)
    const POCKET = 0.032;
    duckMusic(-7.5, 340, 380, 5);
    noise(0.011, 3200, 2.4, "bandpass", 0.085, 0, 5600, { pan: pan, attack: 0.001 });

    if (!playSample("hit_crit", { vol: 0.84, jitter: 0.03, delay: POCKET, pan: pan })) {
      // Sub-bass kick punch + transient crack + airy snap (at +32ms)
      punch(195, 38, 0.22, 0.275, POCKET, pan);
      noise(0.11, 2800, 0.9, "bandpass", 0.20, POCKET, 720, { pan: pan });
      noise(0.05, 5600, 1.2, "highpass", 0.13, POCKET, 2400, { pan: pan });

      // Cartoon brass horn sting (punchy detuned brass triad)
      tone("sawtooth", 261.63, 261.63 * 1.01, 0.18, 0.09, POCKET + 0.008, "exp", {
        filterFreq: 920,
        filterEnd: 2600,
        pan: -0.14,
        attack: 0.008
      });
      tone("sawtooth", 392.0, 392.0 * 1.01, 0.18, 0.08, POCKET + 0.008, "exp", {
        filterFreq: 1100,
        filterEnd: 2800,
        pan: 0.14,
        attack: 0.008
      });
      tone("sawtooth", 523.25, 523.25, 0.16, 0.075, POCKET + 0.014, "exp", {
        filterFreq: 2600,
        filterEnd: 1100,
        pan: pan,
        attack: 0.006
      });

      // Wide stereo heroic bell triad + gleaming star-ping sting
      fmBell(vary(1046.5, 0.015), 2.0, 2.0, 0.26, 0.135, POCKET + 0.012, -0.24);
      fmBell(vary(1568.0, 0.015), 2.0, 1.6, 0.30, 0.12, POCKET + 0.032, 0.24);
      fmBell(vary(2093.0, 0.015), 2.0, 1.3, 0.36, 0.105, POCKET + 0.052, 0);
      fmBell(vary(2637.0, 0.012), 2.0, 0.95, 0.30, 0.085, POCKET + 0.068, 0);
    }

    if (o.bouncy) {
      springWobble(480, 340, 24, 60, 0.20, 0.11, POCKET + 0.03, { pan: pan, filterFreq: 2200 });
      tone("sine", 340, 880, 0.14, 0.09, POCKET + 0.03, "exp", { pan: pan });
    }
    if (o.stagger) {
      punch(110, 28, 0.26, 0.24, POCKET + 0.04, pan);
      tone("sawtooth", 110, 52, 0.22, 0.11, POCKET + 0.04, "exp", { filterFreq: 680, filterEnd: 220, pan: pan });
    }
    if (o.superEffective) {
      matchup("super", POCKET + 0.05);
    }
    vibrate([26, 16, 34]);
  }

  function shieldSave() {
    duckMusic(-6, 350, 450, 12);
    noise(0.14, 2900, 1.8, "bandpass", 0.17, 0, 5200);
    punch(170, 62, 0.16, 0.24, 0.04, -0.14);
    noise(0.18, 3600, 2.0, "bandpass", 0.14, 0.06, 900);
    chord([523.25, 659.25, 783.99, 1046.5], "triangle", 0.30, 0.09, 0.10);
    fmBell(1046.5, 2.0, 1.2, 0.30, 0.10, 0.12, 0);
    tone("sine", 784, 1568, 0.24, 0.10, 0.16);
    vibrate([16, 20, 24]);
  }

  function koImpact(kind) {
    if (kind === "WIN") {
      // Deep bass impact + audience puff + comic boxing-bell DING-DING-DING!
      duckMusic(-7, 500, 450, 10);
      if (playSample("ko_bell", { vol: 0.84, jitter: 0.02, pan: 0.06 })) {
        vibrate([35, 20, 45]);
        return;
      }
      punch(160, 32, 0.34, 0.32, 0, 0.12);
      noise(0.30, 740, 0.8, "lowpass", 0.22, 0, 140, { pan: 0.12 });
      // Crowd gasp / audience puff swell
      noise(0.34, 980, 1.1, "bandpass", 0.095, 0.04, 2100, { attack: 0.035 });
      // Classic 3-strike brass boxing bell DING-DING-DING!
      const dings = [0.045, 0.165, 0.285];
      for (let i = 0; i < dings.length; i++) {
        const dt = dings[i];
        const bellDur = i === 2 ? 0.50 : 0.22;
        const p = i === 0 ? -0.14 : (i === 1 ? 0.14 : 0);
        fmBell(1396.91, 2.756, 2.1, bellDur, 0.125, dt, p);
        fmBell(2793.83, 2.0, 1.1, bellDur * 0.78, 0.075, dt + 0.004, -p);
        noise(0.012, 3400, 2.6, "bandpass", 0.085, dt, null, { pan: p, attack: 0.001 });
      }
      vibrate([35, 20, 45]);
    } else if (kind === "SHATTERED") {
      duckMusic(-7, 500, 450, 10);
      punch(130, 34, 0.28, 0.30, 0, -0.15);
      shatter();
      tone("sawtooth", 280, 62, 0.40, 0.14, 0.06, "exp", { filterFreq: 1600, filterEnd: 280, pan: -0.15 });
      vibrate([40, 25, 45]);
    } else if (kind === "GATE_DEFEAT") {
      duckMusic(-5, 320, 360, 12);
      punch(135, 42, 0.22, 0.26, 0, -0.14);
      noise(0.22, 620, 1.0, "lowpass", 0.18, 0, 180, { pan: -0.14 });
      vibrate([26, 18]);
    } else if (kind === "SHIELD_SAVE") {
      shieldSave();
    }
  }

  function victoryFanfare(isUnderdog) {
    duckMusic(-3, 380, 320, 12);
    const notes = isUnderdog
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0]
      : [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      const t = i * 0.065;
      const pan = i % 2 === 0 ? -0.20 : 0.20;
      fmBell(notes[i], 2.0, 1.3, i === notes.length - 1 ? 0.50 : 0.18, 0.12, t, pan);
      tone("triangle", notes[i] * 0.5, notes[i] * 0.5, 0.16, 0.075, t, "exp", { pan: -pan });
    }
    chord(
      isUnderdog ? [523.25, 659.25, 783.99, 1046.5, 1568.0] : [523.25, 659.25, 783.99, 1046.5],
      "triangle", 0.52, 0.085, notes.length * 0.065
    );
    if (isUnderdog) {
      noise(0.22, 5400, 2.0, "highpass", 0.05, 0.36, 8600);
    }
    vibrate([18, 16, 26, 16, 36]);
  }

  function defeat() {
    duckMusic(-6, 550, 500, 15);
    tone("sawtooth", 330, 294, 0.18, 0.11, 0, "exp", { filterFreq: 1600 });
    tone("sawtooth", 294, 262, 0.18, 0.11, 0.19, "exp", { filterFreq: 1400 });
    vibratoTone("sawtooth", 247, 7, 14, 0.42, 0.11, 0.38, { filterFreq: 1150 });
    vibrate([35, 30, 45]);
  }

  function qteWarn() {
    tone("square", 880, 1175, 0.055, 0.10, 0, "exp", { filterFreq: 3400 });
    tone("square", 1175, 1320, 0.065, 0.11, 0.06, "exp", { filterFreq: 3600 });
  }

  function bossWarn() {
    duckMusic(-4, 340, 320, 12);
    punch(130, 55, 0.18, 0.24, 0, 0);
    tone("sawtooth", 220, 466.16, 0.14, 0.12, 0, "exp", { filterFreq: 1800, filterEnd: 2800 });
    tone("sawtooth", 246.94, 523.25, 0.18, 0.12, 0.15, "exp", { filterFreq: 2000, filterEnd: 3200 });
    vibrate([24, 16, 24]);
  }

  function qteSelect(kind) {
    // Mechanical lever throw click + distinct stance latch color
    noise(0.014, vary(2400, 0.04), 2.8, "bandpass", 0.11, 0, 1200, { attack: 0.001 });
    tone("triangle", vary(185, 0.04), vary(92, 0.04), 0.038, 0.115, 0, "exp", {
      filterFreq: 680,
      attack: 0.002
    });
    if (kind === "brace") {
      punch(160, 78, 0.075, 0.15, 0.016, -0.10);
      tone("triangle", 300, 450, 0.06, 0.085, 0.022, "exp", { filterFreq: 1400, pan: -0.10 });
    } else if (kind === "parry") {
      fmBell(1174.66, 2.756, 1.3, 0.10, 0.09, 0.016, 0.12);
      noise(0.042, 4200, 2.0, "highpass", 0.075, 0.016, 2200, { pan: 0.12 });
    } else {
      fmBell(880.0, 1.53, 1.1, 0.085, 0.085, 0.016, 0.10);
      tone("triangle", 660, 990, 0.045, 0.08, 0.02, "exp", { filterFreq: 2600, pan: 0.10 });
    }
    vibrate(8);
  }

  function minigameGo() {
    fmBell(987.77, 2.0, 1.0, 0.08, 0.09, 0, -0.12);
    fmBell(1479.98, 2.0, 1.0, 0.12, 0.10, 0.045, 0.12);
  }

  function counterLeadTick() {
    noise(0.025, 2200, 3.0, "bandpass", 0.09, 0, 1100);
    tone("triangle", 820, 520, 0.03, 0.055, 0);
  }

  function dodge() {
    noise(0.14, 1600, 1.4, "bandpass", 0.15, 0, 420);
    tone("sine", 520, 960, 0.08, 0.08, 0.01);
    vibrate(10);
  }

  function parry() {
    // Iconic steel-on-steel SHING-CLANG!
    duckMusic(-5, 240, 280, 10);
    if (playSample("parry_clang", { vol: 0.82, jitter: 0.03, pan: -0.10 })) {
      vibrate([20, 14, 18]);
      return;
    }
    punch(210, 68, 0.12, 0.22, 0, -0.10);
    fmBell(1568.0, 2.756, 2.4, 0.26, 0.16, 0, -0.20);
    fmBell(2093.0, 2.756, 1.8, 0.22, 0.12, 0.015, 0.20);
    noise(0.09, 4200, 2.5, "highpass", 0.16, 0, 1800);
    arp([1046.5, 1568.0, 2093.0], "triangle", 0.028, 0.12, 0.085, 0.03);
    vibrate([20, 14, 18]);
  }

  function deflect() {
    // Lighter glancing metallic clang (PARRY_CLEAN)
    duckMusic(-3.5, 180, 240, 12);
    if (playSample("parry_clang", { vol: 0.66, pitch: 1.12, jitter: 0.03, pan: -0.12, lowpassHz: 4200 })) {
      vibrate(14);
      return;
    }
    fmBell(1318.5, 2.756, 1.8, 0.18, 0.13, 0, -0.12);
    noise(0.075, 3600, 2.2, "highpass", 0.12, 0, 1400);
    tone("triangle", 880, 659, 0.10, 0.08, 0.02);
    vibrate(14);
  }

  function shieldBlock(redPct) {
    const k = Math.max(0.4, Math.min(1.25, 0.55 + (redPct || 10) / 35));
    if (playSample("shield_block", { vol: Math.min(0.88, 0.68 * k), jitter: 0.03, pan: -0.14 })) {
      vibrate(12);
      return;
    }
    punch(165, 58, 0.14, 0.24 * k, 0, -0.14);
    noise(0.07, 1400, 1.6, "bandpass", 0.14 * k, 0, 520, { pan: -0.14 });
    tone("triangle", 420, 260, 0.09, 0.09 * k, 0.01, "exp", { pan: -0.14 });
    vibrate(12);
  }

  function ironBrace() {
    duckMusic(-4.5, 240, 300, 10);
    if (playSample("shield_block", { vol: 0.84, pitch: 0.92, jitter: 0.025, pan: -0.10 })) {
      chord([523.25, 659.25, 783.99, 1046.5], "triangle", 0.28, 0.085, 0.04);
      vibrate([22, 14, 24]);
      return;
    }
    punch(150, 44, 0.22, 0.28, 0, -0.10);
    fmBell(783.99, 2.756, 2.0, 0.34, 0.14, 0.01, -0.18);
    chord([523.25, 659.25, 783.99, 1046.5], "triangle", 0.28, 0.085, 0.04);
    vibrate([22, 14, 24]);
  }

  function braceMiss() {
    tone("triangle", 360, 140, 0.12, 0.12, 0);
    fmBell(440, 2.756, 1.0, 0.11, 0.07, 0.01, -0.08);
    vibrate(12);
  }

  function counterStrike(tier) {
    const godlike = tier === "godlike";
    duckMusic(godlike ? -6.5 : -4.5, 320, 340, 10);
    punch(godlike ? 200 : 180, 40, godlike ? 0.24 : 0.18, godlike ? 0.34 : 0.26, 0, 0.14);
    fmBell(1480, 2.756, 2.2, 0.22, godlike ? 0.15 : 0.12, 0, -0.18);
    noise(0.09, 4400, 1.8, "highpass", 0.16, 0, 1800, { pan: 0.14 });
    if (godlike) {
      chord([523.25, 659.25, 783.99, 987.77, 1174.66], "triangle", 0.42, 0.085, 0.04);
      fmBell(1568.0, 2.0, 1.5, 0.36, 0.13, 0.04, 0.22);
      fmBell(2093.0, 2.0, 1.2, 0.40, 0.12, 0.07, -0.22);
      vibrate([28, 16, 36]);
    } else {
      arp([659.25, 880.0, 1174.66], "triangle", 0.032, 0.16, 0.095, 0.03);
      fmBell(1174.66, 2.0, 1.2, 0.24, 0.10, 0.05, 0.16);
      vibrate([20, 14, 22]);
    }
  }

  function guardBreak() {
    duckMusic(-4, 220, 280, 12);
    punch(140, 46, 0.20, 0.26, 0, -0.15);
    tone("sawtooth", 160, 85, 0.18, 0.15, 0, "exp", { filterFreq: 1200, pan: -0.15 });
    noise(0.14, 700, 1.0, "lowpass", 0.16, 0, 180, { pan: -0.15 });
    vibrate([28, 14, 28]);
  }

  const PENTATONIC_WRENCH = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
  let counterComboStep = 0;
  let lastCounterHitTime = -1;

  function parryNode(step, isPlayer) {
    // Phase 0.2 Approved Winner: Socket Wrench Clunk (ratchet click + dry steel socket thud)
    const idx = Math.max(0, Math.min(7, step || 0));
    const m = 1 + idx * 0.12;
    const pan = isPlayer ? (idx % 2 === 0 ? -0.14 : 0.14) : 0;
    const vs = isPlayer ? 1.0 : 0.72;
    noise(0.011, 3100, 3.2, "bandpass", 0.13 * vs, 0, 1400, { attack: 0.001, pan: pan });
    tone("triangle", 390 * m, 175 * m, 0.042, 0.19 * vs, 0.002, "exp", { filterFreq: 1350, pan: pan });
    tone("sine", 145 * m, 76, 0.044, 0.16 * vs, 0, "exp", { filterFreq: 460, pan: pan });
  }

  function counterCue(freq) {
    // Soft warm keycap-chime preview matching counterHit timbre
    const f = typeof freq === "number" ? freq : 523.25;
    tone("triangle", 260, 130, 0.028, 0.11, 0, "exp", { filterFreq: 840 });
    withVoiceMod({ lowpassHz: 2400 }, () => {
      fmBell(f, 2.0, 0.75, 0.14, 0.095, 0.004, 0);
    });
  }

  function counterHit(freq, grade) {
    // Phase 0.2 Approved Winner: Thocky Keycap + Warm Chime
    const f = typeof freq === "number" ? freq : 523.25;
    const c = ensureContext();
    const now = c ? c.currentTime : 0;
    if (lastCounterHitTime < 0 || (now - lastCounterHitTime) > 1.4 || grade === "WRONG") {
      counterComboStep = 0;
    }
    const pan = (counterComboStep % 2 === 0 ? -0.14 : 0.14);
    const climbNote = PENTATONIC_WRENCH[Math.min(PENTATONIC_WRENCH.length - 1, counterComboStep)];
    if (grade === "MARVELOUS" || grade === "PERFECT" || grade === "GOOD") {
      tone("triangle", 290, 125, 0.036, 0.20, 0, "exp", { filterFreq: 900, pan: pan });
      noise(0.011, 1900, 2.2, "bandpass", 0.11, 0, 880, { attack: 0.001, pan: pan });
      withVoiceMod({ lowpassHz: 2600 }, () => {
        fmBell(f, 2.0, 0.9, grade === "MARVELOUS" ? 0.24 : (grade === "PERFECT" ? 0.22 : 0.17), 0.14, 0.005, pan);
      });
      tone("triangle", f, f, 0.14, 0.09, 0.005, "exp", { filterFreq: 2000, pan: pan });
      if (grade === "MARVELOUS") {
        withVoiceMod({ lowpassHz: 3000 }, () => {
          fmBell(Math.max(f * 1.5, climbNote), 2.0, 0.75, 0.22, 0.085, 0.018, -pan);
        });
        noise(0.035, 5200, 2.0, "highpass", 0.04, 0);
      } else if (grade === "PERFECT") {
        withVoiceMod({ lowpassHz: 2800 }, () => {
          fmBell(Math.max(f * 1.5, climbNote), 2.0, 0.7, 0.15, 0.06, 0.014, -pan);
        });
      }
      counterComboStep = Math.min(PENTATONIC_WRENCH.length - 1, counterComboStep + 1);
      lastCounterHitTime = now;
    } else if (grade === "WRONG") {
      // Dropped-wrench dull iron clunk
      tone("triangle", 190, 108, 0.09, 0.12, 0, "exp", { filterFreq: 680 });
      fmBell(260, 1.73, 1.4, 0.085, 0.075, 0.008, 0);
      noise(0.045, 680, 1.5, "lowpass", 0.075, 0);
      counterComboStep = 0;
      lastCounterHitTime = now;
    } else {
      // OFF-BEAT / LATE / EARLY
      tone("triangle", f * 0.92, f * 0.78, 0.085, 0.09, 0, "exp", { filterFreq: 950 });
      counterComboStep = 0;
      lastCounterHitTime = now;
    }
  }

  function braceTick(step) {
    // Phase 0.2 Approved Winner: Padded Iron Lock (escalating sub chest thump + damped iron resonance)
    const idx = Math.max(0, Math.min(4, Math.floor((step || 0) / 2)));
    const rise = 1 + idx * 0.09;
    punch(135 * rise, 42, 0.18, 0.34, 0, 0);
    withVoiceMod({ lowpassHz: 1100 }, () => {
      fmBell(240 * rise, 1.53, 0.9, 0.10, 0.11, 0.004, 0);
    });
  }

  return {
    get muted() {
      return muted;
    },
    get volume() {
      return volume;
    },
    get hapticsEnabled() {
      return hapticsEnabled;
    },
    get reduceMotion() {
      return reduceMotion;
    },
    get cutinMode() {
      return cutinMode;
    },
    setCutinMode(mode) {
      const m = (mode === "compact" || mode === "off") ? mode : "full";
      cutinMode = m;
      try {
        localStorage.setItem(CUTIN_KEY, cutinMode);
      } catch (_) {}
      return cutinMode;
    },
    cycleCutinMode() {
      const next = cutinMode === "full" ? "compact" : (cutinMode === "compact" ? "off" : "full");
      cutinMode = next;
      try {
        localStorage.setItem(CUTIN_KEY, cutinMode);
      } catch (_) {}
      tap();
      return cutinMode;
    },
    isReducedMotion,
    getContext: getAudioContext,
    getMasterBus,
    getDebugAnalyser,
    unlockAudio,
    hasSample,
    playSample,
    getSampleStats() {
      return {
        ext: sfxExt,
        configuredCount: availSfxSet.size,
        loadedCount: sampleBuffers.size,
        ids: Array.from(sampleBuffers.keys())
      };
    },
    _debugRegisterSample(id, audioBuf) {
      if (id && audioBuf) {
        sampleBuffers.set(id, audioBuf);
        if (id === "ui_slot") {
          const c = getAudioContext();
          const unlockBuf = buildUnlockBufferFromSlot(c, audioBuf);
          if (unlockBuf) sampleBuffers.set("ui_unslot", unlockBuf);
        }
      }
    },
    preload: scheduleSfxPreload,
    setVolume(v01) {
      const clamped = Math.max(0, Math.min(1, Number(v01)));
      if (Number.isNaN(clamped)) return volume;
      volume = clamped;
      try {
        localStorage.setItem(VOL_KEY, String(volume));
      } catch (_) {}
      if (volume > 0 && muted) {
        muted = false;
        try {
          localStorage.setItem(MUTE_KEY, "0");
        } catch (_) {}
      }
      applySfxGain(false);
      return volume;
    },
    toggle() {
      muted = !muted;
      try {
        localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
      } catch (_) {}
      applySfxGain(false);
      if (!muted) {
        tap();
      }
      return muted;
    },
    toggleHaptics() {
      hapticsEnabled = !hapticsEnabled;
      try {
        localStorage.setItem(HAPTICS_KEY, hapticsEnabled ? "1" : "0");
      } catch (_) {}
      if (hapticsEnabled) {
        vibrate(10);
      }
      return hapticsEnabled;
    },
    toggleReduceMotion() {
      reduceMotion = !reduceMotion;
      try {
        localStorage.setItem(MOTION_KEY, reduceMotion ? "1" : "0");
      } catch (_) {}
      return reduceMotion;
    },
    tap,
    nav,
    open,
    close,
    zoom,
    slot,
    boosterHum,
    unslot,
    randomize,
    denied,
    coinTick,
    vibrate,
    mutate,
    forgeWindup,
    stopForgeWindup,
    forgeAnvilHit,
    forge,
    forgeReveal,
    fusionReveal,
    star,
    starDiscovery,
    easterEgg,
    blunder,
    rarityShimmer,
    coin,
    shopBuy,
    buyerReaction,
    tapeAttach,
    unlock: unlockSfx,
    mutationUnlock,
    tierUp,
    scoutRivals,
    skip,
    shatter,
    dummyMaterial,
    dummyCrack,
    cometImpact,
    stampEarned,
    destroy,
    overkill,
    respawn,
    comfy,
    effect,
    mutation,
    atbReady,
    mutCharge,
    burnTick,
    statusBuff,
    matchup,
    strikeConfirm,
    crit,
    shieldSave,
    koImpact,
    victoryFanfare,
    defeat,
    qteWarn,
    bossWarn,
    qteSelect,
    minigameGo,
    counterLeadTick,
    dodge,
    parry,
    deflect,
    shieldBlock,
    ironBrace,
    braceMiss,
    counterStrike,
    guardBreak,
    parryNode,
    counterCue,
    counterHit,
    braceTick
  };
})();

if (typeof SFX !== "undefined" && SFX && typeof SFX.preload === "function") {
  SFX.preload();
}
