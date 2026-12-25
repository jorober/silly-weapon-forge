/* ============================================================================
   SILLY WEAPON FORGE v3 - 8-BIT CHIPTUNE WEB AUDIO SYNTHESIZER
   ============================================================================ */

const SFX = (() => {
  const MUTE_KEY = "silly_weapon_forge_muted";
  const VOL_KEY = "silly_weapon_forge_sfx_vol";
  const HAPTICS_KEY = "silly_weapon_forge_haptics";
  const MOTION_KEY = "silly_weapon_forge_reduce_motion";
  let ctx = null;
  let masterGain = null;
  let sfxGain = null;
  let debugAnalyser = null;
  let noiseBuffer = null;
  let muted = false;
  let volume = 0.85;
  let hapticsEnabled = true;
  let reduceMotion = false;
  try {
    muted = localStorage.getItem(MUTE_KEY) === "1";
    const savedVol = parseFloat(localStorage.getItem(VOL_KEY));
    if (!Number.isNaN(savedVol)) volume = Math.max(0, Math.min(1, savedVol));
    hapticsEnabled = localStorage.getItem(HAPTICS_KEY) !== "0";
    reduceMotion = localStorage.getItem(MOTION_KEY) === "1";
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
        masterGain.connect(ctx.destination);
        sfxGain = ctx.createGain();
        sfxGain.gain.value = targetSfxLinear();
        sfxGain.connect(masterGain);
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
    if (!c || !masterGain) return null;
    if (!debugAnalyser) {
      debugAnalyser = c.createAnalyser();
      debugAnalyser.fftSize = 2048;
      // Never connect debugAnalyser to destination (avoids double output).
      masterGain.connect(debugAnalyser);
    }
    return debugAnalyser;
  }

  function unlock() {
    const c = getAudioContext();
    if (c && c.state === "suspended") {
      c.resume().catch(() => {});
    }
    return c;
  }

  function duckMusic(db, holdMs, releaseMs) {
    if (typeof Music !== "undefined" && Music.duck) {
      Music.duck(db, holdMs, releaseMs);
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
    const len = Math.floor(c.sampleRate * 1.0);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buf;
    return buf;
  }

  function tone(type, f0, f1, dur, vol, delay, ramp) {
    const c = ensureContext();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const d = Math.max(0.012, dur || 0.08);
    const v = Math.max(0.001, vol == null ? 0.14 : vol);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || "square";
    osc.frequency.setValueAtTime(Math.max(20, f0 || 440), t0);
    if (f1 != null && f1 !== f0) {
      const target = Math.max(20, f1);
      if (ramp === "lin") {
        osc.frequency.linearRampToValueAtTime(target, t0 + d);
      } else {
        osc.frequency.exponentialRampToValueAtTime(target, t0 + d);
      }
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(v, t0 + Math.min(0.006, d * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    osc.connect(gain);
    gain.connect(sfxGain || c.destination);
    osc.start(t0);
    osc.stop(t0 + d + 0.015);
  }

  function vibratoTone(type, baseFreq, vibRate, vibDepth, dur, vol, delay) {
    const c = ensureContext();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const d = Math.max(0.04, dur || 0.22);
    const osc = c.createOscillator();
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    const gain = c.createGain();
    osc.type = type || "square";
    osc.frequency.setValueAtTime(Math.max(20, baseFreq), t0);
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(vibRate || 18, t0);
    lfoGain.gain.setValueAtTime(vibDepth || 18, t0);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol == null ? 0.12 : vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    osc.connect(gain);
    gain.connect(sfxGain || c.destination);
    lfo.start(t0);
    osc.start(t0);
    lfo.stop(t0 + d + 0.02);
    osc.stop(t0 + d + 0.02);
  }

  function noise(dur, freq, q, filterType, vol, delay, endFreq) {
    const c = ensureContext();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const d = Math.max(0.015, dur || 0.12);
    const v = Math.max(0.001, vol == null ? 0.16 : vol);
    const src = c.createBufferSource();
    src.buffer = getNoiseBuffer(c);
    const flt = c.createBiquadFilter();
    flt.type = filterType || "bandpass";
    flt.frequency.setValueAtTime(Math.max(60, freq || 1200), t0);
    if (endFreq != null) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), t0 + d);
    }
    flt.Q.setValueAtTime(q == null ? 1.2 : q, t0);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(v, t0 + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    src.connect(flt);
    flt.connect(gain);
    gain.connect(sfxGain || c.destination);
    src.start(t0);
    src.stop(t0 + d + 0.02);
  }

  function arp(notes, type, step, dur, vol, delay) {
    const d0 = delay || 0;
    for (let i = 0; i < notes.length; i++) {
      tone(type || "square", notes[i], notes[i], dur || step * 1.15, vol, d0 + i * step);
    }
  }

  function chord(notes, type, dur, vol, delay) {
    for (let i = 0; i < notes.length; i++) {
      tone(type || "triangle", notes[i], notes[i], dur, vol, delay || 0);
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

  function slot() {
    tone("triangle", vary(270, 0.05), vary(540, 0.05), 0.07, 0.14, 0);
    tone("square", vary(540, 0.04), vary(760, 0.04), 0.055, 0.075, 0.028);
    vibrate(8);
  }

  function unslot() {
    tone("triangle", vary(480, 0.05), vary(240, 0.05), 0.065, 0.11, 0);
  }

  function randomize() {
    arp([392, 494, 587, 784], "square", 0.032, 0.05, 0.075, 0);
  }

  function denied() {
    tone("sawtooth", 190, 145, 0.075, 0.10, 0);
    tone("sawtooth", 145, 110, 0.09, 0.09, 0.065);
  }

  function coinTick() {
    tone("sine", vary(1319, 0.03), vary(1568, 0.03), 0.03, 0.055, 0);
  }

  function mutate() {
    arp([330, 494, 659, 988, 784, 1175], "sawtooth", 0.036, 0.09, 0.08, 0);
    noise(0.18, 2200, 3.0, "bandpass", 0.08, 0.02, 5200);
    tone("triangle", 196, 587, 0.22, 0.11, 0.01);
  }

  function forgeWindup() {
    // Rising metallic furnace anticipation swell
    tone("triangle", 150, 340, 0.28, 0.09, 0);
    tone("sine", 220, 440, 0.26, 0.06, 0.03);
    noise(0.28, 900, 1.4, "bandpass", 0.055, 0, 2600);
  }

  function forge() {
    // Anvil strike clangs + furnace hiss
    noise(0.08, 2800, 2.5, "bandpass", 0.18, 0);
    tone("square", 180, 72, 0.16, 0.18, 0);
    tone("triangle", 1320, 990, 0.18, 0.13, 0.01);
    tone("square", 1980, 1480, 0.12, 0.08, 0.015);
    noise(0.14, 1600, 1.0, "highpass", 0.09, 0.09, 600);
    tone("square", 523, 784, 0.12, 0.10, 0.14);
    vibrate(22);
  }

  function star() {
    // Clean, non-jarring sparkle chime for re-crafted Stars & victory
    duckMusic(-3, 240, 300);
    arp([523.25, 659.25, 783.99, 1046.5], "triangle", 0.048, 0.18, 0.10, 0);
    chord([523.25, 783.99, 1046.5], "sine", 0.28, 0.06, 0.19);
    vibrate([14, 18]);
  }

  function starDiscovery() {
    // Celebratory Cmaj9 crystalline bell cascade for NEW Star Weapons & Easter Eggs
    duckMusic(-4, 400, 400);
    tone("triangle", 261.63, 523.25, 0.24, 0.11, 0.00);
    arp([523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98], "triangle", 0.058, 0.24, 0.115, 0.02);
    arp([1046.5, 1318.5, 1568.0, 1975.5, 2349.3], "sine", 0.058, 0.28, 0.06, 0.05);
    chord([523.25, 659.25, 783.99, 1174.66, 1567.98], "triangle", 0.52, 0.072, 0.36);
    tone("sine", 2093.0, 2093.0, 0.38, 0.05, 0.42);
    noise(0.20, 5800, 2.5, "bandpass", 0.04, 0.34, 8400);
    vibrate([16, 24, 42]);
  }

  function coin() {
    tone("square", 988, 988, 0.065, 0.12, 0);
    tone("square", 1319, 1319, 0.18, 0.12, 0.06);
  }

  function unlock() {
    duckMusic(-6, 350, 450);
    arp([392, 523, 659, 784], "square", 0.06, 0.12, 0.10, 0);
    chord([523, 659, 784, 1047], "triangle", 0.28, 0.08, 0.25);
  }

  function tierUp() {
    duckMusic(-7, 500, 500);
    arp([330, 440, 554, 659, 880, 1109], "square", 0.055, 0.14, 0.11, 0);
    tone("sawtooth", 220, 440, 0.18, 0.07, 0);
    chord([880, 1109, 1319, 1760], "triangle", 0.42, 0.09, 0.34);
  }

  function skip() {
    tone("triangle", 420, 250, 0.09, 0.11, 0);
    tone("square", 280, 180, 0.07, 0.06, 0.03);
  }

  // ---- Target Dummy Destruction & Comedy Sounds ----
  function shatter() {
    // Crisp crystalline ice break
    noise(0.16, 4600, 3.0, "highpass", 0.18, 0, 1900);
    noise(0.10, 7200, 4.0, "bandpass", 0.12, 0.03, 3400);
    const shards = [2349, 2794, 3136, 1976, 3520, 2637];
    for (let i = 0; i < shards.length; i++) {
      tone("triangle", shards[i], shards[i] * 0.72, 0.075, 0.08, i * 0.022);
    }
    tone("square", 1568, 880, 0.06, 0.07, 0.01);
  }

  function destroy() {
    // Dramatic exploding dummy boom + tumbling wood splinters
    duckMusic(-5, 300, 400);
    tone("sawtooth", 140, 28, 0.42, 0.24, 0);
    tone("triangle", 220, 42, 0.34, 0.20, 0.02);
    noise(0.38, 650, 0.8, "lowpass", 0.25, 0, 140);
    noise(0.16, 2100, 1.4, "bandpass", 0.15, 0.04, 700);
    // Splinter clacks falling
    const wood = [340, 520, 290, 440, 250];
    for (let i = 0; i < wood.length; i++) {
      const t = 0.16 + i * 0.065;
      tone("square", wood[i], wood[i] * 0.65, 0.045, 0.08, t);
      noise(0.035, 1600 + i * 180, 3.0, "bandpass", 0.08, t);
    }
    vibrate([26, 20, 22]);
  }

  function overkill() {
    // Explosive impact + triumphant retro arcade fanfare!
    destroy();
    duckMusic(-8, 650, 500);
    arp([523, 523, 523, 659, 784, 1047], "square", 0.07, 0.14, 0.12, 0.20);
    tone("square", 784, 784, 0.10, 0.11, 0.64);
    chord([523, 659, 784, 1047, 1568], "triangle", 0.55, 0.09, 0.74);
    arp([1047, 1319, 1568, 2093], "square", 0.045, 0.18, 0.08, 0.74);
    noise(0.28, 5200, 2.0, "highpass", 0.06, 0.74, 8000);
    vibrate([32, 24, 40]);
  }

  function respawn() {
    // Bouncy spring-up boing!
    vibratoTone("triangle", 280, 22, 55, 0.24, 0.16, 0);
    tone("sine", 160, 540, 0.16, 0.15, 0);
    tone("square", 440, 784, 0.08, 0.07, 0.10);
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
  function effect(kind) {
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
        tone("sawtooth", 120, 32, 0.34, 0.22, 0);
        tone("triangle", 180, 46, 0.26, 0.18, 0);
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
        tone("square", 320, 95, 0.08, 0.16, 0);
        tone("triangle", 190, 55, 0.11, 0.18, 0);
        noise(0.065, 1900, 1.4, "bandpass", 0.16, 0, 620);
        break;
    }
  }

  // ---- All 8 Elemental Mutation SFX ----
  function mutation(mutId) {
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
        tone("sawtooth", 220, 880, 0.28, 0.08, 0);
        arp([523, 784, 1047, 1568, 2093, 2637], "triangle", 0.042, 0.22, 0.09, 0.04);
        noise(0.30, 6200, 2.0, "highpass", 0.06, 0.12, 2400);
        break;
      default:
        break;
    }
  }

  // ---- v3 Battle Arena SFX ----
  function crit() {
    duckMusic(-4.5, 220, 350);
    tone("sawtooth", 180, 70, 0.11, 0.18, 0);
    noise(0.08, 2200, 1.4, "bandpass", 0.16, 0, 700);
    arp([880, 1175, 1568, 2093], "square", 0.042, 0.13, 0.085, 0.02);
    vibrate([22, 18, 28]);
  }

  function shieldSave() {
    duckMusic(-6, 350, 450);
    noise(0.18, 3600, 2.0, "bandpass", 0.14, 0, 900);
    chord([523, 659, 784, 1047], "triangle", 0.28, 0.09, 0.10);
    tone("sine", 784, 1568, 0.24, 0.10, 0.16);
    vibrate([16, 20, 24]);
  }

  function defeat() {
    duckMusic(-6, 550, 500);
    tone("sawtooth", 330, 294, 0.18, 0.12, 0);
    tone("sawtooth", 294, 262, 0.18, 0.12, 0.19);
    vibratoTone("sawtooth", 247, 7, 14, 0.42, 0.12, 0.38);
    vibrate([35, 30, 45]);
  }

  function qteWarn() {
    tone("square", 880, 1175, 0.055, 0.10, 0);
    tone("square", 1175, 1320, 0.065, 0.11, 0.06);
  }

  function dodge() {
    noise(0.14, 1600, 1.4, "bandpass", 0.15, 0, 420);
    tone("sine", 520, 960, 0.08, 0.08, 0.01);
    vibrate(10);
  }

  function parry() {
    duckMusic(-4, 180, 260);
    tone("triangle", 1568, 1319, 0.14, 0.15, 0);
    tone("square", 2093, 1760, 0.10, 0.09, 0.01);
    noise(0.08, 3800, 3.0, "highpass", 0.14, 0, 1600);
    arp([1047, 1568, 2093], "triangle", 0.03, 0.10, 0.08, 0.03);
    vibrate([18, 16]);
  }

  function guardBreak() {
    tone("sawtooth", 160, 85, 0.18, 0.16, 0);
    noise(0.14, 700, 1.0, "lowpass", 0.16, 0, 180);
    vibrate([28, 14, 28]);
  }

  function parryNode(step) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1046.5];
    const f = scale[Math.max(0, Math.min(scale.length - 1, step || 0))];
    tone("triangle", f, f * 1.01, 0.11, 0.11, 0);
    tone("sine", f * 2, f * 2, 0.08, 0.04, 0.01);
  }

  function counterCue(freq) {
    const f = typeof freq === "number" ? freq : 523.25;
    tone("square", f, f, 0.06, 0.08, 0);
    tone("triangle", f * 0.5, f * 0.5, 0.09, 0.06, 0);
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
    isReducedMotion,
    getContext: getAudioContext,
    getMasterBus,
    getDebugAnalyser,
    unlock: function unlockAudio() {
      const c = getAudioContext();
      if (c && c.state === "suspended") {
        c.resume().catch(() => {});
      }
      return c;
    },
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
    unslot,
    randomize,
    denied,
    coinTick,
    vibrate,
    mutate,
    forgeWindup,
    forge,
    star,
    starDiscovery,
    coin,
    unlock,
    tierUp,
    skip,
    shatter,
    destroy,
    overkill,
    respawn,
    comfy,
    effect,
    mutation,
    crit,
    shieldSave,
    defeat,
    qteWarn,
    dodge,
    parry,
    guardBreak,
    parryNode,
    counterCue
  };
})();
