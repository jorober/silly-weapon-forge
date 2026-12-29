/* ============================================================================
   SILLY WEAPON FORGE v5 - LAYERED ARCADE / CHIPTUNE WEB AUDIO SYNTHESIZER
   Bus dynamics (SFX compressor + master safety limiter), stereo panning,
   FM metallic bells, soft-clipped sub-punch, randomized noise transients,
   and expressive SFX across Battle, Forge, Dummy Arena, and Shop.
   ============================================================================ */

const SFX = (() => {
  const MUTE_KEY = "silly_weapon_forge_muted";
  const VOL_KEY = "silly_weapon_forge_sfx_vol";
  const HAPTICS_KEY = "silly_weapon_forge_haptics";
  const MOTION_KEY = "silly_weapon_forge_reduce_motion";
  const CUTIN_KEY = "silly_weapon_forge_cutin_mode";
  let ctx = null;
  let masterGain = null;
  let masterLimiter = null;
  let sfxPreGain = null;
  let sfxComp = null;
  let sfxGain = null;
  let debugAnalyser = null;
  let noiseBuffer = null;
  let softClipCurve = null;
  let voiceMod = null;
  let muted = false;
  let volume = 0.85;
  let hapticsEnabled = true;
  let reduceMotion = false;
  let cutinMode = "full";
  try {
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
      } else if (typeof Music !== "undefined" && Music.onForeground) {
        Music.onForeground();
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

  function unlockAudio() {
    const c = getAudioContext();
    if (c && c.state === "suspended") {
      c.resume().catch(() => {});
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
    if (c.state === "suspended") {
      c.resume().catch(() => {});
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

  function connectOut(c, node, pan) {
    const dest = sfxPreGain || sfxGain || c.destination;
    const p = pan != null ? pan : (voiceMod && voiceMod.pan != null ? voiceMod.pan : 0);
    if (p && Math.abs(p) > 0.005 && typeof c.createStereoPanner === "function") {
      const panner = c.createStereoPanner();
      panner.pan.value = Math.max(-0.5, Math.min(0.5, p));
      node.connect(panner);
      panner.connect(dest);
    } else {
      node.connect(dest);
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
      osc.connect(flt);
      flt.connect(gain);
    } else {
      osc.connect(gain);
    }

    connectOut(c, gain, o.pan);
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
    if (lpFreq != null && typeof c.createBiquadFilter === "function") {
      const flt = c.createBiquadFilter();
      flt.type = o.filterType || "lowpass";
      flt.frequency.setValueAtTime(Math.max(40, lpFreq), t0);
      osc.connect(flt);
      flt.connect(gain);
    } else {
      osc.connect(gain);
    }

    connectOut(c, gain, o.pan);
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
    const d = Math.max(0.015, dur || 0.12);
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
    connectOut(c, gain, o.pan);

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
    if (typeof c.createWaveShaper === "function") {
      const shaper = c.createWaveShaper();
      shaper.curve = getSoftClipCurve();
      shaper.oversample = "2x";
      gain.connect(shaper);
      connectOut(c, shaper, pan);
    } else {
      connectOut(c, gain, pan);
    }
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

    if (voiceMod && voiceMod.lowpassHz && typeof c.createBiquadFilter === "function") {
      const flt = c.createBiquadFilter();
      flt.type = "lowpass";
      flt.frequency.setValueAtTime(voiceMod.lowpassHz, t0);
      gain.connect(flt);
      connectOut(c, flt, pan);
    } else {
      connectOut(c, gain, pan);
    }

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

  // ---- UI & Flow Sounds ----
  function tap() {
    tone("square", vary(620, 0.05), vary(880, 0.05), 0.042, 0.085, 0);
  }

  function nav() {
    tone("triangle", vary(420, 0.04), vary(660, 0.04), 0.05, 0.11, 0);
    tone("sine", vary(880, 0.03), vary(990, 0.03), 0.04, 0.05, 0.02);
  }

  function open() {
    tone("triangle", 392, 587, 0.065, 0.11, 0);
    tone("sine", 587, 880, 0.08, 0.09, 0.035);
  }

  function close() {
    tone("triangle", 587, 370, 0.06, 0.09, 0);
    tone("sine", 392, 262, 0.065, 0.07, 0.03);
  }

  function zoom() {
    arp([659, 880, 1175], "triangle", 0.028, 0.08, 0.085, 0);
  }

  function slot(slotIdx) {
    const pm = slotIdx === 1 ? 1.26 : 1.0;
    const pan = slotIdx === 1 ? 0.12 : (slotIdx === 0 ? -0.12 : 0);
    tone("triangle", vary(270 * pm, 0.04), vary(540 * pm, 0.04), 0.07, 0.14, 0, "exp", { pan: pan });
    tone("square", vary(540 * pm, 0.035), vary(760 * pm, 0.035), 0.055, 0.075, 0.028, "exp", { pan: pan, filterFreq: 3200 });
    vibrate(8);
  }

  function boosterHum() {
    tone("sawtooth", 140, 440, 0.24, 0.08, 0, "exp", { filterFreq: 600, filterEnd: 2600 });
    fmBell(587.33, 2.0, 1.1, 0.18, 0.07, 0.08, 0);
    noise(0.18, 1200, 1.8, "bandpass", 0.055, 0.02, 3400);
    vibrate(10);
  }

  function unslot() {
    tone("triangle", vary(480, 0.05), vary(240, 0.05), 0.065, 0.11, 0);
  }

  function randomize() {
    arp([392, 494, 587, 784], "square", 0.032, 0.05, 0.075, 0, { filterFreq: 3000 });
  }

  function denied() {
    tone("sawtooth", 190, 145, 0.075, 0.10, 0, "exp", { filterFreq: 1600 });
    tone("sawtooth", 145, 110, 0.09, 0.09, 0.065, "exp", { filterFreq: 1300 });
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
    const dur = Math.max(0.45, durationSec || (isFuse ? 0.96 : 0.78));

    const spawnTrackedTone = (type, f0, f1, d, vol, delay, opts) => {
      const o = opts || {};
      const st = t0 + (delay || 0);
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, st);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), st + d);
      gain.gain.setValueAtTime(0.0001, st);
      gain.gain.linearRampToValueAtTime(vol, st + Math.min(0.08, d * 0.18));
      gain.gain.setValueAtTime(vol, st + Math.max(0.09, d * 0.84));
      gain.gain.exponentialRampToValueAtTime(0.0001, st + d);
      if (o.filterFreq && typeof c.createBiquadFilter === "function") {
        const flt = c.createBiquadFilter();
        flt.type = "lowpass";
        flt.frequency.setValueAtTime(o.filterFreq, st);
        if (o.filterEnd) flt.frequency.exponentialRampToValueAtTime(o.filterEnd, st + d);
        osc.connect(flt);
        flt.connect(gain);
      } else {
        osc.connect(gain);
      }
      connectOut(c, gain, o.pan);
      registerForgeHandle(osc, gain);
      osc.start(st);
      osc.stop(st + d + 0.02);
    };

    const spawnTrackedNoise = (d, f0, f1, vol, delay) => {
      const st = t0 + (delay || 0);
      const buf = getNoiseBuffer(c);
      const src = c.createBufferSource();
      src.buffer = buf;
      const flt = c.createBiquadFilter();
      flt.type = "bandpass";
      flt.Q.value = 1.4;
      flt.frequency.setValueAtTime(f0, st);
      flt.frequency.exponentialRampToValueAtTime(f1, st + d);
      const gain = c.createGain();
      gain.gain.setValueAtTime(0.0001, st);
      gain.gain.linearRampToValueAtTime(vol, st + Math.min(0.09, d * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, st + d);
      src.connect(flt);
      flt.connect(gain);
      connectOut(c, gain, 0);
      registerForgeHandle(src, gain);
      const maxStart = Math.max(0.01, buf.duration - d - 0.05);
      src.start(st, Math.random() * maxStart, d + 0.02);
      src.stop(st + d + 0.025);
    };

    // Rising metallic furnace anticipation swell paced to 2150ms / 2750ms forge ceremony
    spawnTrackedTone("triangle", isFuse ? 165 : 145, isFuse ? 540 : 370, dur, 0.095, 0);
    spawnTrackedTone("sine", isFuse ? 245 : 210, isFuse ? 720 : 490, dur * 0.94, 0.068, 0.04);
    spawnTrackedNoise(dur * 0.95, 760, isFuse ? 3800 : 2700, 0.055, 0.02);
    if (isFuse) {
      spawnTrackedTone("sawtooth", 196, 784, dur * 0.92, 0.072, 0.04, { filterFreq: 680, filterEnd: 3200, pan: -0.18 });
      spawnTrackedTone("sawtooth", 680, 392, dur * 0.80, 0.054, 0.12, { filterFreq: 2600, filterEnd: 1100, pan: 0.18 });
    }
  }

  function forge(isFuse) {
    // Punchy anvil strike + realistic FM metallic clang + furnace hiss
    punch(190, 46, 0.20, 0.26, 0, 0);
    noise(0.085, 2900, 2.2, "bandpass", 0.19, 0, 900);
    fmBell(vary(1046.5, 0.025), 2.756, 2.3, 0.28, 0.14, 0.008, -0.12);
    fmBell(vary(1568.0, 0.025), 2.0, 1.6, 0.22, 0.09, 0.016, 0.12);
    noise(0.16, 1700, 1.0, "highpass", 0.09, 0.08, 600);
    if (isFuse) {
      chord([523.25, 659.25, 987.77, 1318.5], "triangle", 0.36, 0.08, 0.10);
      fmBell(1568.0, 2.0, 1.4, 0.34, 0.09, 0.12, 0.2);
    } else {
      tone("square", 523.25, 783.99, 0.12, 0.09, 0.13, "exp", { filterFreq: 2800 });
    }
    vibrate(isFuse ? [24, 16, 26] : 22);
  }

  function fusionReveal() {
    // Sparkling sci-fi alchemy chimera fanfare
    duckMusic(-5, 520, 460, 12);
    tone("sawtooth", 220, 880, 0.24, 0.07, 0, "exp", { filterFreq: 800, filterEnd: 3600 });
    fmBell(523.25, 2.0, 1.8, 0.30, 0.12, 0.04, -0.22);
    fmBell(783.99, 2.0, 1.6, 0.32, 0.12, 0.10, 0.22);
    fmBell(1046.5, 2.0, 1.5, 0.38, 0.12, 0.17, -0.14);
    fmBell(1318.5, 2.0, 1.2, 0.44, 0.11, 0.24, 0.14);
    fmBell(1568.0, 2.0, 1.0, 0.52, 0.12, 0.32, 0);
    noise(0.24, 5200, 2.2, "highpass", 0.05, 0.22, 8200);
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
    const isJackpot = tier === "jackpot" || tier === "big";
    fmBell(987.77, 2.0, 1.4, 0.09, 0.12, 0, -0.10);
    tone("square", 988, 988, 0.06, 0.075, 0, "exp", { filterFreq: 3400, pan: -0.10 });
    fmBell(1318.51, 2.0, 1.2, isJackpot ? 0.26 : 0.20, 0.13, 0.06, 0.10);
    tone("square", 1319, 1319, 0.16, 0.07, 0.06, "exp", { filterFreq: 3600, pan: 0.10 });
    if (isJackpot) {
      const cascade = [1568.0, 1975.5, 2093.0, 2637.0];
      for (let i = 0; i < cascade.length; i++) {
        fmBell(cascade[i], 2.0, 1.1, 0.28, 0.09, 0.11 + i * 0.042, i % 2 === 0 ? -0.26 : 0.26);
      }
      vibrate([12, 16, 20]);
    }
  }

  function shopBuy() {
    // Snappy non-pumping cash-register/acquire blip (no heavy ducking)
    fmBell(783.99, 2.0, 1.1, 0.08, 0.10, 0, -0.08);
    fmBell(1174.66, 2.0, 1.0, 0.16, 0.11, 0.045, 0.08);
    tone("triangle", 523.25, 659.25, 0.08, 0.07, 0);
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
    // Crisp duct-tape rip + firm stick thump + confirm chime
    noise(0.11, 2600, 1.6, "bandpass", 0.16, 0, 5200);
    punch(170, 72, 0.09, 0.16, 0.095, 0);
    fmBell(880, 2.0, 1.0, 0.12, 0.08, 0.13, 0.1);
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
    // Crisp crystalline ice break
    noise(0.16, 4600, 3.0, "highpass", 0.18, 0, 1900);
    noise(0.10, 7200, 4.0, "bandpass", 0.12, 0.03, 3400);
    const shards = [2349, 2794, 3136, 1976, 3520, 2637];
    for (let i = 0; i < shards.length; i++) {
      fmBell(shards[i], 2.756, 1.2, 0.095, 0.075, i * 0.020, (i % 2 === 0 ? -0.25 : 0.25));
    }
    tone("square", 1568, 880, 0.06, 0.065, 0.01, "exp", { filterFreq: 3800 });
  }

  function dummyMaterial(dummyId, dmg) {
    const scale = Math.max(0.75, Math.min(1.25, 0.78 + (dmg || 20) / 140));
    const pan = 0.14;
    switch (dummyId) {
      case "tincan":
        fmBell(vary(698, 0.06), 2.756, 2.6, 0.24, 0.12 * scale, 0.01, pan);
        fmBell(vary(1174, 0.06), 2.0, 1.8, 0.18, 0.08 * scale, 0.018, pan + 0.08);
        break;
      case "splash":
        tone("triangle", vary(180, 0.06), vary(95, 0.06), 0.11, 0.11 * scale, 0.005, "exp", { pan: pan });
        noise(0.16, vary(1450, 0.08), 1.8, "bandpass", 0.11 * scale, 0.015, 580, { pan: pan });
        break;
      case "bbq":
        fmBell(vary(520, 0.05), 2.756, 1.9, 0.16, 0.08 * scale, 0.008, pan);
        noise(0.24, vary(4800, 0.06), 1.1, "highpass", 0.085 * scale, 0.02, 2600, { pan: pan });
        break;
      case "toasterbot":
        noise(0.08, 3800, 2.4, "bandpass", 0.10 * scale, 0.005, 1100, { pan: pan });
        fmBell(vary(1760, 0.03), 2.0, 1.1, 0.28, 0.095 * scale, 0.06, pan);
        break;
      case "goldtrophy":
        fmBell(vary(1046.5, 0.02), 2.0, 1.7, 0.34, 0.115 * scale, 0.008, pan);
        fmBell(vary(1568.0, 0.02), 2.756, 1.2, 0.30, 0.08 * scale, 0.022, pan - 0.14);
        break;
      case "straw":
      default:
        tone("triangle", vary(175, 0.07), vary(88, 0.07), 0.08, 0.09 * scale, 0, "exp", { pan: pan });
        noise(0.075, vary(1150, 0.08), 1.2, "bandpass", 0.09 * scale, 0, 520, { pan: pan });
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

  function strikeConfirm(grade, opts) {
    const o = opts || {};
    if (grade === "CRIT") {
      // Instant 0ms metallic SHING! + pre-duck so impact owns the mix
      duckMusic(-3.5, 260, 260, 10);
      fmBell(1318.5, 2.0, 1.4, 0.14, 0.16, 0, 0.12);
      fmBell(1975.5, 2.0, 1.0, 0.18, 0.12, 0.025, -0.12);
      noise(0.04, 4800, 1.4, "highpass", 0.12, 0);
      vibrate(14);
    } else if (grade === "GOOD") {
      tone("triangle", vary(520, 0.04), vary(780, 0.04), 0.055, 0.11, 0);
      const motion = o.motion || "swing";
      if (motion === "beam" || motion === "laser") {
        noise(0.08, 2200, 2.0, "bandpass", 0.08, 0.01, 4600);
      } else if (motion === "drop") {
        tone("sine", 540, 190, 0.09, 0.075, 0.01);
      } else {
        noise(0.07, 1400, 1.2, "bandpass", 0.09, 0.01, 620);
      }
      vibrate(8);
    } else {
      tone("triangle", 310, 165, 0.085, 0.09, 0);
      noise(0.09, 680, 1.0, "lowpass", 0.08, 0.01, 240);
    }
  }

  function crit(opts) {
    const o = opts || {};
    const pan = o.pan != null ? o.pan : 0.16;
    duckMusic(-6.5, 320, 380, 10);

    // Sub-bass kick punch + transient crack + airy snap
    punch(195, 38, 0.22, 0.34, 0, pan);
    noise(0.11, 2800, 0.9, "bandpass", 0.24, 0, 720, { pan: pan });
    noise(0.05, 5600, 1.2, "highpass", 0.14, 0, 2400, { pan: pan });

    // Wide stereo heroic bell triad
    fmBell(vary(1046.5, 0.015), 2.0, 2.2, 0.26, 0.16, 0.012, -0.24);
    fmBell(vary(1568.0, 0.015), 2.0, 1.8, 0.30, 0.14, 0.034, 0.24);
    fmBell(vary(2093.0, 0.015), 2.0, 1.4, 0.38, 0.12, 0.058, 0);

    // Warm resonant brass swell
    tone("sawtooth", 261.63, 523.25, 0.15, 0.12, 0.01, "exp", { filterFreq: 2800, filterEnd: 900, pan: pan });

    if (o.bouncy) {
      vibratoTone("triangle", 480, 24, 65, 0.20, 0.12, 0.03, { pan: pan });
      tone("sine", 340, 880, 0.14, 0.10, 0.03, "exp", { pan: pan });
    }
    if (o.stagger) {
      punch(110, 28, 0.28, 0.28, 0.04, pan);
      tone("sawtooth", 110, 52, 0.22, 0.12, 0.04, "exp", { filterFreq: 680, filterEnd: 220, pan: pan });
    }
    if (o.superEffective) {
      matchup("super", 0.05);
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
      duckMusic(-7, 500, 450, 10);
      punch(160, 32, 0.34, 0.36, 0, 0.15);
      noise(0.32, 760, 0.8, "lowpass", 0.26, 0, 140, { pan: 0.15 });
      fmBell(1046.5, 2.756, 2.0, 0.48, 0.15, 0.03, 0);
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
    if (kind === "brace") {
      punch(160, 82, 0.08, 0.16, 0, -0.10);
      tone("triangle", 320, 480, 0.065, 0.09, 0.01);
    } else if (kind === "parry") {
      fmBell(1174.66, 2.756, 1.3, 0.10, 0.09, 0, 0.12);
      noise(0.05, 4200, 2.0, "highpass", 0.08, 0, 2200);
    } else {
      tone("square", 660, 990, 0.045, 0.085, 0, "exp", { filterFreq: 3000 });
      fmBell(990, 2.0, 1.0, 0.08, 0.07, 0.03, 0.10);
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
    fmBell(1318.5, 2.756, 1.8, 0.18, 0.13, 0, -0.12);
    noise(0.075, 3600, 2.2, "highpass", 0.12, 0, 1400);
    tone("triangle", 880, 659, 0.10, 0.08, 0.02);
    vibrate(14);
  }

  function shieldBlock(redPct) {
    const k = Math.max(0.4, Math.min(1.25, 0.55 + (redPct || 10) / 35));
    punch(165, 58, 0.14, 0.24 * k, 0, -0.14);
    noise(0.07, 1400, 1.6, "bandpass", 0.14 * k, 0, 520, { pan: -0.14 });
    tone("triangle", 420, 260, 0.09, 0.09 * k, 0.01, "exp", { pan: -0.14 });
    vibrate(12);
  }

  function ironBrace() {
    duckMusic(-4.5, 240, 300, 10);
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

  function parryNode(step, isPlayer) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1046.5];
    const idx = Math.max(0, Math.min(scale.length - 1, step || 0));
    const f = scale[idx];
    if (isPlayer) {
      const pan = (idx % 2 === 0 ? -0.18 : 0.18);
      fmBell(f, 2.0, 1.3, 0.16, 0.12, 0, pan);
      tone("triangle", f, f * 1.01, 0.10, 0.08, 0, "exp", { pan: pan });
    } else {
      tone("triangle", f, f * 1.01, 0.11, 0.11, 0);
      tone("sine", f * 2, f * 2, 0.08, 0.04, 0.01);
    }
  }

  function counterCue(freq) {
    const f = typeof freq === "number" ? freq : 523.25;
    tone("square", f, f, 0.06, 0.08, 0, "exp", { filterFreq: 3000 });
    tone("triangle", f * 0.5, f * 0.5, 0.09, 0.06, 0);
  }

  function counterHit(freq, grade) {
    const f = typeof freq === "number" ? freq : 523.25;
    if (grade === "MARVELOUS") {
      fmBell(f, 2.0, 1.5, 0.22, 0.13, 0, -0.12);
      fmBell(f * 2, 2.0, 1.1, 0.24, 0.10, 0.018, 0.12);
      noise(0.045, 5400, 2.0, "highpass", 0.055, 0);
    } else if (grade === "PERFECT") {
      fmBell(f, 2.0, 1.2, 0.16, 0.115, 0, 0);
      tone("triangle", f * 1.5, f * 1.5, 0.10, 0.065, 0.012);
    } else if (grade === "GOOD") {
      counterCue(f);
    } else if (grade === "WRONG") {
      tone("sawtooth", 170, 125, 0.095, 0.11, 0, "exp", { filterFreq: 1100 });
      noise(0.05, 650, 1.5, "lowpass", 0.08, 0);
    } else {
      // OFF-BEAT / LATE / EARLY
      tone("triangle", f * 0.92, f * 0.80, 0.09, 0.095, 0, "exp", { filterFreq: 950 });
    }
  }

  function braceTick(step) {
    const scale = [392, 440, 493.88, 523.25, 587.33, 659.25, 739.99, 783.99, 880, 1046.5];
    const f = scale[Math.max(0, Math.min(scale.length - 1, step || 0))];
    fmBell(f, 2.0, 1.1, 0.11, 0.10, 0);
    tone("triangle", f, f * 1.04, 0.075, 0.09, 0);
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
    forge,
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
