/* ============================================================================
   SILLY WEAPON FORGE v6.1 - AUTOMATED SFX DSP & HEADROOM VERIFICATION SUITE
   Renders live src/sfx.js cues through a 48 kHz OfflineAudioContext +
   AnalyserNode graph matching the exact production bus:
     sfxPreGain (+1.0 dB) -> sfxComp (-14 dB, 4:1) -> sfxGain (slider^2)
       -> masterGain -> masterLimiter (-1.5 dB, 20:1) -> destination
   Verifies zero NaNs, single-voice & burst peak ceilings, active-burst RMS,
   45ms slot/unslot anti-mash guard, crit 32ms pre-transient silence pocket,
   and positive 50-250Hz body energy delta vs legacy slot().
   ============================================================================ */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const sfxCode = fs.readFileSync(path.join(root, "src", "sfx.js"), "utf8");

const SR = 48000;
const failures = [];

function assert(cond, msg) {
  if (!cond) {
    failures.push(msg);
    console.log("[FAIL] " + msg);
  }
}

function pass(msg) {
  console.log("[PASS] " + msg);
}

// ----------------------------------------------------------------------------
// Deterministic PRNG helper for repeatable tests
// ----------------------------------------------------------------------------
function makeSeededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ----------------------------------------------------------------------------
// Sample-Accurate OfflineAudioContext + AnalyserNode DSP Engine (48 kHz stereo)
// ----------------------------------------------------------------------------
class MiniAudioParam {
  constructor(defaultVal) {
    this.defaultValue = defaultVal;
    this._value = defaultVal;
    this.events = [];
    this.inputs = [];
  }
  get value() {
    return this._value;
  }
  set value(v) {
    this._value = Number(v);
    this.events.push({ type: "set", time: 0, value: this._value });
  }
  setValueAtTime(v, t) {
    this.events.push({ type: "set", time: Math.max(0, t), value: Number(v) });
    return this;
  }
  linearRampToValueAtTime(v, t) {
    this.events.push({ type: "linear", time: Math.max(0, t), value: Number(v) });
    return this;
  }
  exponentialRampToValueAtTime(v, t) {
    this.events.push({ type: "exp", time: Math.max(0, t), value: Math.max(1e-6, Number(v)) });
    return this;
  }
  setTargetAtTime(target, startTime, timeConstant) {
    this.events.push({
      type: "target",
      time: Math.max(0, startTime),
      value: Number(target),
      tc: Math.max(1e-4, Number(timeConstant))
    });
    return this;
  }
  cancelScheduledValues(t) {
    this.events = this.events.filter((e) => e.time < t);
    return this;
  }
  cancelAndHoldAtTime(t) {
    const cur = this.valueAt(t);
    this.events = this.events.filter((e) => e.time < t);
    this.events.push({ type: "set", time: t, value: cur });
    return this;
  }
  valueAt(t) {
    if (this.events.length === 0) return this._value;
    let val = this._value;
    let prevT = 0;
    for (let i = 0; i < this.events.length; i++) {
      const e = this.events[i];
      if (e.type === "set") {
        if (t >= e.time) {
          val = e.value;
          prevT = e.time;
        } else {
          break;
        }
      } else if (e.type === "linear") {
        if (t >= e.time) {
          val = e.value;
          prevT = e.time;
        } else {
          const span = Math.max(1e-9, e.time - prevT);
          const u = Math.max(0, Math.min(1, (t - prevT) / span));
          return val + (e.value - val) * u;
        }
      } else if (e.type === "exp") {
        if (t >= e.time) {
          val = e.value;
          prevT = e.time;
        } else {
          const span = Math.max(1e-9, e.time - prevT);
          const u = Math.max(0, Math.min(1, (t - prevT) / span));
          const v0 = Math.max(1e-6, Math.abs(val));
          const v1 = Math.max(1e-6, Math.abs(e.value));
          return v0 * Math.pow(v1 / v0, u);
        }
      } else if (e.type === "target") {
        if (t >= e.time) {
          val = e.value + (val - e.value) * Math.exp(-(t - e.time) / e.tc);
          prevT = e.time;
        } else {
          break;
        }
      }
    }
    return val;
  }
  renderCurve(numSamples, sampleRate, renderedCache) {
    const out = new Float32Array(numSamples);
    if (this.events.length === 0) {
      out.fill(this._value);
    } else {
      for (let i = 0; i < numSamples; i++) {
        out[i] = this.valueAt(i / sampleRate);
      }
    }
    if (this.inputs.length > 0) {
      for (const src of this.inputs) {
        const [l] = src._render(numSamples, renderedCache);
        for (let i = 0; i < numSamples; i++) {
          out[i] += l[i];
        }
      }
    }
    return out;
  }
}

class MiniAudioNode {
  constructor(ctx) {
    this.ctx = ctx;
    this.inputs = [];
    this.outputs = [];
  }
  connect(dest) {
    if (dest instanceof MiniAudioParam) {
      if (!dest.inputs.includes(this)) dest.inputs.push(this);
      return dest;
    }
    if (dest && Array.isArray(dest.inputs)) {
      if (!dest.inputs.includes(this)) dest.inputs.push(this);
      if (!this.outputs.includes(dest)) this.outputs.push(dest);
    }
    return dest;
  }
  disconnect() {
    for (const out of this.outputs) {
      const idx = out.inputs.indexOf(this);
      if (idx >= 0) out.inputs.splice(idx, 1);
    }
    this.outputs = [];
  }
  _sumInputs(numSamples, cache) {
    const L = new Float32Array(numSamples);
    const R = new Float32Array(numSamples);
    for (const src of this.inputs) {
      const [sL, sR] = src._render(numSamples, cache);
      for (let i = 0; i < numSamples; i++) {
        L[i] += sL[i];
        R[i] += sR[i];
      }
    }
    return [L, R];
  }
  _render(numSamples, cache) {
    if (cache.has(this)) return cache.get(this);
    const res = this._process(numSamples, cache);
    cache.set(this, res);
    return res;
  }
  _process(numSamples, cache) {
    return this._sumInputs(numSamples, cache);
  }
}

class MiniOscillatorNode extends MiniAudioNode {
  constructor(ctx) {
    super(ctx);
    this.type = "sine";
    this.frequency = new MiniAudioParam(440);
    this.startTime = 0;
    this.stopTime = Infinity;
  }
  start(t = 0) {
    this.startTime = Math.max(0, t);
  }
  stop(t) {
    this.stopTime = Math.max(0, t);
  }
  _process(numSamples, cache) {
    const sr = this.ctx.sampleRate;
    const L = new Float32Array(numSamples);
    const iStart = Math.max(0, Math.ceil(this.startTime * sr));
    const iStop = Math.min(numSamples, Math.ceil(this.stopTime * sr));
    if (iStart >= iStop) return [L, new Float32Array(L)];
    const freqArr = this.frequency.renderCurve(numSamples, sr, cache);
    let phase = 0;
    const TWO_PI = Math.PI * 2;
    for (let i = iStart; i < iStop; i++) {
      const f = Math.max(0, Math.min(sr * 0.48, freqArr[i]));
      phase += f / sr;
      phase -= Math.floor(phase);
      let y = 0;
      if (this.type === "sine") {
        y = Math.sin(phase * TWO_PI);
      } else if (this.type === "triangle") {
        y = 1 - 4 * Math.abs(Math.round(phase - 0.25) - (phase - 0.25));
      } else if (this.type === "sawtooth") {
        y = 2 * phase - 1;
      } else if (this.type === "square") {
        y = phase < 0.5 ? 1 : -1;
      }
      L[i] = y;
    }
    return [L, new Float32Array(L)];
  }
}

class MiniBufferSourceNode extends MiniAudioNode {
  constructor(ctx) {
    super(ctx);
    this.buffer = null;
    this.playbackRate = new MiniAudioParam(1.0);
    this.startTime = 0;
    this.offset = 0;
    this.duration = Infinity;
    this.stopTime = Infinity;
  }
  start(when = 0, offset = 0, duration = Infinity) {
    this.startTime = Math.max(0, when);
    this.offset = Math.max(0, offset);
    this.duration = duration == null ? Infinity : Math.max(0, duration);
  }
  stop(when) {
    this.stopTime = Math.max(0, when);
  }
  _process(numSamples, cache) {
    const sr = this.ctx.sampleRate;
    const L = new Float32Array(numSamples);
    if (!this.buffer) return [L, new Float32Array(L)];
    const data = this.buffer.getChannelData(0);
    const R = this.buffer.numberOfChannels > 1 ? new Float32Array(numSamples) : null;
    const dataR = this.buffer.numberOfChannels > 1 ? this.buffer.getChannelData(1) : data;
    const iStart = Math.max(0, Math.ceil(this.startTime * sr));
    const endSec = Math.min(this.stopTime, this.startTime + this.duration);
    const iStop = Math.min(numSamples, Math.ceil(endSec * sr));
    const rArr = this.playbackRate.renderCurve(numSamples, sr, cache || new Map());
    let pos = this.offset * sr;
    for (let i = iStart; i < iStop; i++) {
      const rate = Math.max(0.05, rArr[i]);
      if (Math.abs(rate - 1.0) < 1e-6 && Math.abs(pos - Math.round(pos)) < 1e-6) {
        const idx = Math.round(pos);
        if (idx >= 0 && idx < data.length) {
          L[i] = data[idx];
          if (R) R[i] = dataR[idx];
        }
      } else {
        const i0 = Math.floor(pos);
        if (i0 >= 0 && i0 < data.length) {
          const frac = pos - i0;
          const i1 = Math.min(data.length - 1, i0 + 1);
          L[i] = data[i0] * (1 - frac) + data[i1] * frac;
          if (R) R[i] = dataR[i0] * (1 - frac) + dataR[i1] * frac;
        }
      }
      pos += rate;
    }
    return [L, R || new Float32Array(L)];
  }
}

class MiniGainNode extends MiniAudioNode {
  constructor(ctx) {
    super(ctx);
    this.gain = new MiniAudioParam(1.0);
  }
  _process(numSamples, cache) {
    const [L, R] = this._sumInputs(numSamples, cache);
    const gArr = this.gain.renderCurve(numSamples, this.ctx.sampleRate, cache);
    for (let i = 0; i < numSamples; i++) {
      L[i] *= gArr[i];
      R[i] *= gArr[i];
    }
    return [L, R];
  }
}

class MiniStereoPannerNode extends MiniAudioNode {
  constructor(ctx) {
    super(ctx);
    this.pan = new MiniAudioParam(0);
  }
  _process(numSamples, cache) {
    const [L, R] = this._sumInputs(numSamples, cache);
    const pArr = this.pan.renderCurve(numSamples, this.ctx.sampleRate, cache);
    for (let i = 0; i < numSamples; i++) {
      const p = Math.max(-1, Math.min(1, pArr[i]));
      const x = (p + 1) * 0.5;
      const gL = Math.cos(x * Math.PI * 0.5);
      const gR = Math.sin(x * Math.PI * 0.5);
      const m = 0.5 * (L[i] + R[i]);
      L[i] = m * gL * Math.SQRT2;
      R[i] = m * gR * Math.SQRT2;
    }
    return [L, R];
  }
}

class MiniWaveShaperNode extends MiniAudioNode {
  constructor(ctx) {
    super(ctx);
    this.curve = null;
    this.oversample = "none";
  }
  _process(numSamples, cache) {
    const [L, R] = this._sumInputs(numSamples, cache);
    const c = this.curve;
    if (!c || c.length < 2) return [L, R];
    const n = c.length - 1;
    const shape = (x) => {
      const clamped = Math.max(-1, Math.min(1, x));
      const pos = ((clamped + 1) * 0.5) * n;
      const i0 = Math.floor(pos);
      const i1 = Math.min(n, i0 + 1);
      const f = pos - i0;
      return c[i0] * (1 - f) + c[i1] * f;
    };
    for (let i = 0; i < numSamples; i++) {
      L[i] = shape(L[i]);
      R[i] = shape(R[i]);
    }
    return [L, R];
  }
}

class MiniBiquadFilterNode extends MiniAudioNode {
  constructor(ctx) {
    super(ctx);
    this.type = "lowpass";
    this.frequency = new MiniAudioParam(350);
    this.Q = new MiniAudioParam(1);
  }
  _process(numSamples, cache) {
    const [inL, inR] = this._sumInputs(numSamples, cache);
    const outL = new Float32Array(numSamples);
    const outR = new Float32Array(numSamples);
    const sr = this.ctx.sampleRate;
    const fArr = this.frequency.renderCurve(numSamples, sr, cache);
    const qArr = this.Q.renderCurve(numSamples, sr, cache);

    let x1L = 0, x2L = 0, y1L = 0, y2L = 0;
    let x1R = 0, x2R = 0, y1R = 0, y2R = 0;
    let b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0;

    // Update biquad coefficients every 16 samples (0.33ms) for smooth automation
    for (let i = 0; i < numSamples; i++) {
      if ((i & 15) === 0) {
        const freq = Math.max(20, Math.min(sr * 0.45, fArr[i]));
        const Q = Math.max(0.1, Math.min(30, qArr[i]));
        const w0 = (2 * Math.PI * freq) / sr;
        const cosw = Math.cos(w0);
        const sinw = Math.sin(w0);
        const alpha = sinw / (2 * Q);
        let nb0, nb1, nb2, na0, na1, na2;
        if (this.type === "highpass") {
          nb0 = (1 + cosw) / 2;
          nb1 = -(1 + cosw);
          nb2 = (1 + cosw) / 2;
          na0 = 1 + alpha;
          na1 = -2 * cosw;
          na2 = 1 - alpha;
        } else if (this.type === "bandpass") {
          nb0 = alpha;
          nb1 = 0;
          nb2 = -alpha;
          na0 = 1 + alpha;
          na1 = -2 * cosw;
          na2 = 1 - alpha;
        } else {
          // lowpass
          nb0 = (1 - cosw) / 2;
          nb1 = 1 - cosw;
          nb2 = (1 - cosw) / 2;
          na0 = 1 + alpha;
          na1 = -2 * cosw;
          na2 = 1 - alpha;
        }
        b0 = nb0 / na0;
        b1 = nb1 / na0;
        b2 = nb2 / na0;
        a1 = na1 / na0;
        a2 = na2 / na0;
      }
      const xL = inL[i];
      const yL = b0 * xL + b1 * x1L + b2 * x2L - a1 * y1L - a2 * y2L;
      x2L = x1L; x1L = xL; y2L = y1L; y1L = yL;
      outL[i] = yL;

      const xR = inR[i];
      const yR = b0 * xR + b1 * x1R + b2 * x2R - a1 * y1R - a2 * y2R;
      x2R = x1R; x1R = xR; y2R = y1R; y1R = yR;
      outR[i] = yR;
    }
    return [outL, outR];
  }
}

class MiniDynamicsCompressorNode extends MiniAudioNode {
  constructor(ctx) {
    super(ctx);
    this.threshold = new MiniAudioParam(-24);
    this.knee = new MiniAudioParam(30);
    this.ratio = new MiniAudioParam(12);
    this.attack = new MiniAudioParam(0.003);
    this.release = new MiniAudioParam(0.25);
  }
  _process(numSamples, cache) {
    const [inL, inR] = this._sumInputs(numSamples, cache);
    const outL = new Float32Array(numSamples);
    const outR = new Float32Array(numSamples);
    const sr = this.ctx.sampleRate;
    const thresh = this.threshold.value;
    const knee = Math.max(0, this.knee.value);
    const ratio = Math.max(1, this.ratio.value);
    const atkCoef = Math.exp(-1 / (Math.max(0.0005, this.attack.value) * sr));
    const relCoef = Math.exp(-1 / (Math.max(0.005, this.release.value) * sr));

    let envDb = -100;
    for (let i = 0; i < numSamples; i++) {
      const pk = Math.max(Math.abs(inL[i]), Math.abs(inR[i]), 1e-7);
      const inDb = 20 * Math.log10(pk);
      if (inDb > envDb) {
        envDb = atkCoef * envDb + (1 - atkCoef) * inDb;
      } else {
        envDb = relCoef * envDb + (1 - relCoef) * inDb;
      }
      let grDb = 0;
      const halfKnee = knee * 0.5;
      if (knee > 0 && envDb > (thresh - halfKnee) && envDb < (thresh + halfKnee)) {
        const d = envDb - thresh + halfKnee;
        grDb = ((1 / ratio - 1) * d * d) / (2 * knee);
      } else if (envDb > thresh) {
        grDb = (thresh + (envDb - thresh) / ratio) - envDb;
      }
      const g = Math.pow(10, grDb / 20);
      outL[i] = inL[i] * g;
      outR[i] = inR[i] * g;
    }
    return [outL, outR];
  }
}

class MiniAnalyserNode extends MiniAudioNode {
  constructor(ctx) {
    super(ctx);
    this.fftSize = 2048;
  }
  getFloatTimeDomainData(arr) {
    arr.fill(0);
  }
}

class MiniAudioBuffer {
  constructor(channels, length, sampleRate) {
    this.numberOfChannels = channels;
    this.length = length;
    this.sampleRate = sampleRate;
    this.duration = length / sampleRate;
    this._channels = Array.from({ length: channels }, () => new Float32Array(length));
  }
  getChannelData(ch) {
    return this._channels[ch];
  }
}

class MiniOfflineAudioContext {
  constructor(channels, length, sampleRate) {
    this.numberOfChannels = channels;
    this.length = length;
    this.sampleRate = sampleRate;
    this.currentTime = 0;
    this.state = "running";
    this.destination = new MiniAudioNode(this);
  }
  resume() {
    this.state = "running";
    return Promise.resolve();
  }
  suspend() {
    this.state = "suspended";
    return Promise.resolve();
  }
  createGain() { return new MiniGainNode(this); }
  createOscillator() { return new MiniOscillatorNode(this); }
  createBufferSource() { return new MiniBufferSourceNode(this); }
  createBiquadFilter() { return new MiniBiquadFilterNode(this); }
  createStereoPanner() { return new MiniStereoPannerNode(this); }
  createWaveShaper() { return new MiniWaveShaperNode(this); }
  createDynamicsCompressor() { return new MiniDynamicsCompressorNode(this); }
  createAnalyser() { return new MiniAnalyserNode(this); }
  createBuffer(ch, len, sr) { return new MiniAudioBuffer(ch, len, sr); }
  startRendering() {
    const cache = new Map();
    const [L, R] = this.destination._render(this.length, cache);
    const out = new MiniAudioBuffer(2, this.length, this.sampleRate);
    out.getChannelData(0).set(L);
    out.getChannelData(1).set(R);
    return Promise.resolve(out);
  }
}

// ----------------------------------------------------------------------------
// Harness Utilities: Instantiate fresh SFX + Render + Analyze Metrics
// ----------------------------------------------------------------------------
async function renderCue(durationSec, triggerFn, seed = 1337) {
  const numSamples = Math.ceil(durationSec * SR);
  const octx = new MiniOfflineAudioContext(2, numSamples, SR);
  const rand = makeSeededRandom(seed);
  const fakeMath = Object.create(Math);
  fakeMath.random = rand;

  const store = new Map();
  store.set("silly_weapon_forge_sfx_vol", "1"); // Test at full slider = 1.0 worst-case headroom!
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); }
  };

  const sandbox = {
    Math: fakeMath,
    Number,
    String,
    Array,
    Object,
    Float32Array,
    parseFloat,
    localStorage,
    navigator: { vibrate: () => {} },
    document: { hidden: false, addEventListener: () => {} },
    window: {
      AudioContext: function () { return octx; },
      addEventListener: () => {},
      matchMedia: () => ({ matches: false })
    },
    Music: {
      duckCalls: [],
      duck(db, hold, rel, atk) {
        this.duckCalls.push({ db, hold, rel, atk, at: octx.currentTime });
      }
    }
  };
  vm.createContext(sandbox);
  const sfx = vm.runInContext(sfxCode + "\nSFX;", sandbox, { filename: "sfx.js" });

  triggerFn(sfx, octx, sandbox.Music);
  const buffer = await octx.startRendering();
  return { buffer, octx, sfx, music: sandbox.Music };
}

function analyzeBuffer(buf, activeThreshold = 0.008) {
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);
  let peak = 0;
  let nanCount = 0;
  let sumSqAll = 0;
  let sumSqActive = 0;
  let activeCount = 0;

  for (let i = 0; i < buf.length; i++) {
    const aL = L[i];
    const aR = R[i];
    if (!Number.isFinite(aL) || !Number.isFinite(aR)) {
      nanCount++;
      continue;
    }
    const m = Math.max(Math.abs(aL), Math.abs(aR));
    if (m > peak) peak = m;
    const e = 0.5 * (aL * aL + aR * aR);
    sumSqAll += e;
    if (m >= activeThreshold) {
      sumSqActive += e;
      activeCount++;
    }
  }
  const rmsAll = Math.sqrt(sumSqAll / Math.max(1, buf.length));
  const rmsActive = activeCount > 0 ? Math.sqrt(sumSqActive / activeCount) : 0;
  const peakDb = peak > 1e-9 ? 20 * Math.log10(peak) : -120;
  const rmsActiveDb = rmsActive > 1e-9 ? 20 * Math.log10(rmsActive) : -120;
  return { peak, peakDb, nanCount, rmsAll, rmsActive, rmsActiveDb, activeMs: (activeCount / buf.sampleRate) * 1000 };
}

function bandEnergyMono(buf, fLow, fHigh, stepHz = 10) {
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);
  const N = buf.length;
  const sr = buf.sampleRate;
  let totalPower = 0;
  for (let f = fLow; f <= fHigh; f += stepHz) {
    const w = (2 * Math.PI * f) / sr;
    let re = 0;
    let im = 0;
    for (let i = 0; i < N; i++) {
      const x = 0.5 * (L[i] + R[i]);
      const a = w * i;
      re += x * Math.cos(a);
      im -= x * Math.sin(a);
    }
    totalPower += (re * re + im * im) / (N * N);
  }
  return totalPower;
}

// Render exact legacy v5 slot(0) through the identical bus for A/B 50-250Hz comparison
async function renderLegacySlot0() {
  const numSamples = Math.ceil(0.25 * SR);
  const octx = new MiniOfflineAudioContext(2, numSamples, SR);
  const masterGain = octx.createGain();
  masterGain.gain.value = 1.0;
  const lim = octx.createDynamicsCompressor();
  lim.threshold.value = -1.5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.080;
  masterGain.connect(lim); lim.connect(octx.destination);

  const sfxGain = octx.createGain();
  sfxGain.gain.value = 1.0;
  sfxGain.connect(masterGain);

  const pre = octx.createGain();
  pre.gain.value = Math.pow(10, 1.0 / 20);
  const comp = octx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 6; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.140;
  pre.connect(comp); comp.connect(sfxGain);

  const addLegacyTone = (type, f0, f1, dur, vol, delay, filterFreq) => {
    const osc = octx.createOscillator();
    const g = octx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, delay);
    osc.frequency.exponentialRampToValueAtTime(f1, delay + dur);
    g.gain.setValueAtTime(0.0001, delay);
    g.gain.linearRampToValueAtTime(vol, delay + Math.min(0.006, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, delay + dur);
    if (filterFreq) {
      const flt = octx.createBiquadFilter();
      flt.type = "lowpass";
      flt.frequency.setValueAtTime(filterFreq, delay);
      osc.connect(flt); flt.connect(g);
    } else {
      osc.connect(g);
    }
    const pan = octx.createStereoPanner();
    pan.pan.value = -0.12;
    g.connect(pan); pan.connect(pre);
    osc.start(delay); osc.stop(delay + dur + 0.015);
  };
  // Legacy src/sfx.js:516-517
  addLegacyTone("triangle", 270, 540, 0.07, 0.14, 0, null);
  addLegacyTone("square", 540, 760, 0.055, 0.075, 0.028, 3200);
  return await octx.startRendering();
}

// ----------------------------------------------------------------------------
// Run Verification Gates
// ----------------------------------------------------------------------------
async function main() {
  const cues = [
    { name: "tap", dur: 0.18, maxPeak: 0.85, fn: (s) => s.tap() },
    { name: "nav", dur: 0.18, maxPeak: 0.85, fn: (s) => s.nav() },
    { name: "open", dur: 0.22, maxPeak: 0.85, fn: (s) => s.open() },
    { name: "close", dur: 0.22, maxPeak: 0.85, fn: (s) => s.close() },
    { name: "denied", dur: 0.30, maxPeak: 0.85, fn: (s) => s.denied() },
    { name: "slot(0)", dur: 0.25, maxPeak: 0.85, fn: (s) => s.slot(0) },
    { name: "slot(1)", dur: 0.25, maxPeak: 0.85, fn: (s) => s.slot(1) },
    { name: "unslot", dur: 0.22, maxPeak: 0.85, fn: (s) => s.unslot() },
    { name: "randomize", dur: 0.42, maxPeak: 0.85, fn: (s) => s.randomize() },
    { name: "forgeWindup(DIY)", dur: 1.65, maxPeak: 0.85, fn: (s) => s.forgeWindup(false, 1.61) },
    { name: "forgeWindup(Fuse)", dur: 1.15, maxPeak: 0.85, fn: (s) => s.forgeWindup(true, 1.11) },
    { name: "forgeAnvilHit", dur: 0.55, maxPeak: 0.89, fn: (s) => s.forgeAnvilHit() },
    { name: "forge(DIY)", dur: 0.65, maxPeak: 0.89, fn: (s) => s.forge(false, false) },
    { name: "forge(Star/Fuse)", dur: 0.65, maxPeak: 0.89, fn: (s) => s.forge(true, true) },
    { name: "forgeReveal", dur: 0.90, maxPeak: 0.85, fn: (s) => s.forgeReveal(false, false) },
    { name: "fusionReveal", dur: 0.95, maxPeak: 0.89, fn: (s) => s.fusionReveal() },
    { name: "tapeAttach", dur: 0.38, maxPeak: 0.85, fn: (s) => s.tapeAttach() },
    { name: "coin", dur: 0.45, maxPeak: 0.85, fn: (s) => s.coin() },
    { name: "coin(jackpot)", dur: 0.70, maxPeak: 0.89, fn: (s) => s.coin("jackpot") },
    { name: "shopBuy", dur: 0.42, maxPeak: 0.85, fn: (s) => s.shopBuy() },
    { name: "shatter", dur: 0.65, maxPeak: 0.89, fn: (s) => s.shatter() },
    { name: "dummy(tincan)", dur: 0.45, maxPeak: 0.85, fn: (s) => s.dummyMaterial("tincan", 65) },
    { name: "dummy(splash)", dur: 0.40, maxPeak: 0.85, fn: (s) => s.dummyMaterial("splash", 65) },
    { name: "dummy(toaster_kill)", dur: 0.58, maxPeak: 0.89, fn: (s) => s.dummyMaterial("toasterbot", 90, { isKill: true }) },
    { name: "strikeConfirm(heavy)", dur: 0.25, maxPeak: 0.85, fn: (s) => s.strikeConfirm("GOOD", { chassis: "heavy", motion: "drop" }) },
    { name: "strikeConfirm(spring)", dur: 0.25, maxPeak: 0.85, fn: (s) => s.strikeConfirm("GOOD", { chassis: "spring", motion: "spin" }) },
    { name: "strikeConfirm(silly)", dur: 0.25, maxPeak: 0.85, fn: (s) => s.strikeConfirm("GOOD", { chassis: "silly", motion: "swing" }) },
    { name: "strikeConfirm(CRIT)", dur: 0.30, maxPeak: 0.89, fn: (s) => s.strikeConfirm("CRIT", { chassis: "heavy" }) },
    { name: "crit", dur: 0.65, maxPeak: 0.89, fn: (s) => s.crit({ bouncy: true, stagger: false, superEffective: true }) },
    { name: "qteSelect(brace)", dur: 0.25, maxPeak: 0.85, fn: (s) => s.qteSelect("brace") },
    { name: "qteSelect(parry)", dur: 0.25, maxPeak: 0.85, fn: (s) => s.qteSelect("parry") },
    { name: "qteSelect(counter)", dur: 0.25, maxPeak: 0.85, fn: (s) => s.qteSelect("counter") },
    { name: "parryNode(player)", dur: 0.30, maxPeak: 0.85, fn: (s) => s.parryNode(4, true) },
    { name: "counterHit(MARVELOUS)", dur: 0.35, maxPeak: 0.85, fn: (s) => s.counterHit(659.25, "MARVELOUS") },
    { name: "koImpact(WIN)", dur: 0.90, maxPeak: 0.89, fn: (s) => s.koImpact("WIN") }
  ];

  const statsMap = {};
  let totalNaNs = 0;
  let peakFailures = 0;

  for (const cue of cues) {
    const { buffer } = await renderCue(cue.dur, cue.fn);
    const st = analyzeBuffer(buffer);
    statsMap[cue.name] = st;
    totalNaNs += st.nanCount;
    if (st.peak > cue.maxPeak) {
      peakFailures++;
      assert(false, `${cue.name}: peak ${st.peak.toFixed(4)} (${st.peakDb.toFixed(2)} dBFS) > ${cue.maxPeak}`);
    }
    assert(st.peak > 0.01, `${cue.name}: produced near-silent output (peak=${st.peak.toFixed(5)})`);
  }

  assert(totalNaNs === 0, `Detected ${totalNaNs} NaN/non-finite samples across rendered cues`);
  if (totalNaNs === 0 && peakFailures === 0) {
    pass(`ALL ${cues.length} REDESIGNED CUES: zero NaNs, all within peak guardrails (slot(0) peak=${statsMap["slot(0)"].peak.toFixed(3)}, rms=${statsMap["slot(0)"].rmsActiveDb.toFixed(1)} dBFS; tap rms=${statsMap["tap"].rmsActiveDb.toFixed(1)} dBFS; forge rms=${statsMap["forge(DIY)"].rmsActiveDb.toFixed(1)} dBFS)`);
  }

  // RMS target sanity checks (slot/tap around -22..-15 dBFS, forge around -17..-10 dBFS at 100% slider)
  const slotRms = statsMap["slot(0)"].rmsActiveDb;
  const tapRms = statsMap["tap"].rmsActiveDb;
  const forgeRms = statsMap["forge(DIY)"].rmsActiveDb;
  assert(slotRms >= -24 && slotRms <= -13, `slot(0) active RMS ${slotRms.toFixed(1)} dBFS outside target band [-24, -13]`);
  assert(tapRms >= -24 && tapRms <= -13, `tap active RMS ${tapRms.toFixed(1)} dBFS outside target band [-24, -13]`);
  assert(forgeRms >= -18 && forgeRms <= -8, `forge(DIY) active RMS ${forgeRms.toFixed(1)} dBFS outside target band [-18, -8]`);
  if (slotRms >= -24 && slotRms <= -13 && tapRms >= -24 && tapRms <= -13 && forgeRms >= -18 && forgeRms <= -8) {
    pass(`RMS TARGETS: slot(0)=${slotRms.toFixed(1)} dBFS, tap=${tapRms.toFixed(1)} dBFS, forge=${forgeRms.toFixed(1)} dBFS`);
  }

  // Rapid 5x slot(0)/slot(1)/unslot() burst test (tightened <= 0.85 sample peak for <= -1.0 dBTP true-peak safety)
  const burstSpaced = await renderCue(1.2, (s, octx) => {
    let t = 0;
    for (let i = 0; i < 5; i++) {
      octx.currentTime = t; s.slot(0); t += 0.06;
      octx.currentTime = t; s.slot(1); t += 0.06;
      octx.currentTime = t; s.unslot(); t += 0.06;
    }
  });
  const burstStats = analyzeBuffer(burstSpaced.buffer);
  assert(burstStats.nanCount === 0 && burstStats.peak <= 0.85, `Rapid 5x slot/unslot spaced burst failed: nan=${burstStats.nanCount}, peak=${burstStats.peak.toFixed(4)} (> 0.85)`);
  if (burstStats.nanCount === 0 && burstStats.peak <= 0.85) {
    pass(`RAPID 5x SLOT/UNSLOT BURST (15 triggers): zero NaNs, peak=${burstStats.peak.toFixed(4)} (${burstStats.peakDb.toFixed(2)} dBFS <= 0.85 true-peak safe)`);
  }

  // Anti-mash guard verification (5x mash inside 15ms intervals must cap voices and stay <= 0.85)
  const burstMashed = await renderCue(0.45, (s, octx) => {
    let t = 0;
    for (let i = 0; i < 5; i++) {
      octx.currentTime = t; s.slot(0); t += 0.015;
      octx.currentTime = t; s.slot(1); t += 0.015;
      octx.currentTime = t; s.unslot(); t += 0.015;
    }
  });
  const mashStats = analyzeBuffer(burstMashed.buffer);
  const singleSlot = await renderCue(0.25, (s) => s.slot(0));
  assert(mashStats.nanCount === 0 && mashStats.peak <= 0.85, `Mashed slot/unslot burst failed: nan=${mashStats.nanCount}, peak=${mashStats.peak.toFixed(4)} (> 0.85)`);
  // Also verify two calls at identical t=0 produce identical audio to one call (anti-mash drops 2nd voice)
  const doubleAtZero = await renderCue(0.25, (s) => { s.slot(0); s.slot(1); s.unslot(); }, 1337);
  const singleAtZero = await renderCue(0.25, (s) => { s.slot(0); }, 1337);
  let maxDiff = 0;
  const d0 = doubleAtZero.buffer.getChannelData(0);
  const s0 = singleAtZero.buffer.getChannelData(0);
  for (let i = 0; i < s0.length; i++) maxDiff = Math.max(maxDiff, Math.abs(d0[i] - s0[i]));
  assert(maxDiff < 1e-6, `45ms anti-mash guard failed: stacked t=0 calls differed by ${maxDiff}`);
  if (maxDiff < 1e-6 && mashStats.peak <= 0.85) {
    pass(`45ms ANTI-MASH GUARD: stacked t=0 spam blocked (diff=${maxDiff.toFixed(6)}), mashed peak=${mashStats.peak.toFixed(4)} (<= 0.85)`);
  }

  // Positive 50-250Hz body energy delta on new slot(0) vs legacy slot(0) + 65Hz HP mobile clarity check
  const legacyBuf = await renderLegacySlot0();
  const legacyBody = bandEnergyMono(legacyBuf, 50, 250, 10);
  const newBody = bandEnergyMono(singleSlot.buffer, 50, 250, 10);
  const newWarmBody = bandEnergyMono(singleSlot.buffer, 110, 250, 10);
  const newSubRumble = bandEnergyMono(singleSlot.buffer, 20, 60, 10);
  const deltaDb = 10 * Math.log10((newBody + 1e-12) / (legacyBody + 1e-12));
  const hpRatioDb = 10 * Math.log10((newWarmBody + 1e-12) / (newSubRumble + 1e-12));
  assert(newBody > legacyBody && deltaDb > 3.0, `Expected positive 50-250Hz body energy delta on new slot() vs legacy (got ${deltaDb.toFixed(2)} dB)`);
  assert(newWarmBody > newSubRumble * 2, `Expected 65Hz HP to keep 110-250Hz body well above <60Hz sub rumble (got ${hpRatioDb.toFixed(2)} dB)`);
  if (newBody > legacyBody && deltaDb > 3.0 && newWarmBody > newSubRumble * 2) {
    pass(`50-250Hz BODY & 65Hz HP: new slot() is +${deltaDb.toFixed(2)} dB warmer than legacy, body/sub ratio +${hpRatioDb.toFixed(1)} dB`);
  }

  // Crit 0ms anticipation zip + 20ms breath pocket + 32ms slam verification
  const critRun = await renderCue(0.45, (s) => s.crit({ pan: 0.16 }));
  const cL = critRun.buffer.getChannelData(0);
  const cR = critRun.buffer.getChannelData(1);
  let zipPeak = 0;
  let breathPeak = 0;
  let impactPeak = 0;
  const zipEnd = Math.floor(0.012 * SR);
  const breathStart = Math.floor(0.016 * SR);
  const breathEnd = Math.floor(0.030 * SR);
  const impactStart = Math.floor(0.032 * SR);
  const impactEnd = Math.floor(0.150 * SR);
  for (let i = 0; i < zipEnd; i++) {
    zipPeak = Math.max(zipPeak, Math.abs(cL[i]), Math.abs(cR[i]));
  }
  for (let i = breathStart; i < breathEnd; i++) {
    breathPeak = Math.max(breathPeak, Math.abs(cL[i]), Math.abs(cR[i]));
  }
  for (let i = impactStart; i < impactEnd; i++) {
    impactPeak = Math.max(impactPeak, Math.abs(cL[i]), Math.abs(cR[i]));
  }
  assert(zipPeak > 0.015 && zipPeak < 0.30 && breathPeak < 0.015 && impactPeak > 0.25 && critRun.music.duckCalls.length >= 1,
    `crit() 0ms zip + breath + 32ms slam check failed: zip=${zipPeak.toFixed(4)}, breath=${breathPeak.toFixed(4)}, impact=${impactPeak.toFixed(4)}`);
  if (zipPeak > 0.015 && zipPeak < 0.30 && breathPeak < 0.015 && impactPeak > 0.25) {
    pass(`CRIT ZERO-LAG POCKET: [0..12ms] zip=${zipPeak.toFixed(3)}, [16..30ms] breath=${breathPeak.toFixed(4)}, [32..150ms] slam=${impactPeak.toFixed(3)}`);
  }

  // Debug AnalyserNode & stopForgeWindup sanity check
  const utilRun = await renderCue(0.4, (s, octx) => {
    const an = s.getDebugAnalyser();
    assert(an && an.fftSize === 2048 && an.outputs.length === 0, "Debug AnalyserNode misconfigured or double-connected to destination");
    s.forgeWindup(true, 1.2);
    octx.currentTime = 0.12;
    s.stopForgeWindup();
  });
  const utilStats = analyzeBuffer(utilRun.buffer);
  assert(utilStats.nanCount === 0, `stopForgeWindup produced ${utilStats.nanCount} NaN samples`);
  if (utilStats.nanCount === 0) {
    pass("ANALYSER & STOP_WINDUP: debugAnalyser isolated from destination, forgeWindup cancels cleanly");
  }

  // Offline / no-fetch graceful sample fallback + all 16 SFX.effect() kinds + injected sample routing check
  const sampleFallbackRun = await renderCue(0.45, (s) => {
    assert(typeof s.hasSample === "function" && typeof s.playSample === "function", "SFX.hasSample / SFX.playSample missing");
    assert(s.hasSample("ui_tap") === false, "Expected SFX.hasSample('ui_tap') === false when fetch is unavailable");
    assert(s.hasSample(null) === false, "Expected SFX.hasSample(null) === false");
    assert(s.playSample("ui_tap") === false, "Expected SFX.playSample('ui_tap') === false when fetch is unavailable");
    assert(s.playSample("") === false, "Expected SFX.playSample('') === false");
  });
  assert(analyzeBuffer(sampleFallbackRun.buffer).nanCount === 0, "Sample fallback check produced NaNs");

  const effectKinds = [
    "whack", "boom", "zap", "water", "slime", "freeze", "honk", "laser",
    "sticky", "ink", "poof", "twang", "slip", "glitter", "sonic", "void"
  ];
  let effectErrs = 0;
  for (const ek of effectKinds) {
    const { buffer } = await renderCue(0.48, (s) => s.effect(ek, { pan: -0.1, muffled: ek === "sticky" }));
    const est = analyzeBuffer(buffer);
    if (est.nanCount > 0 || est.peak <= 0.01 || est.peak > 0.89) {
      effectErrs++;
      assert(false, `SFX.effect('${ek}') failed DSP bounds: nan=${est.nanCount}, peak=${est.peak.toFixed(4)}`);
    }
  }

  // Also test decoded AudioBuffer playback through playSample() + bus compressor/limiter + stopForgeWindup()
  const injectedSampleRun = await renderCue(0.35, (s, octx) => {
    const testBuf = octx.createBuffer(1, Math.floor(SR * 0.12), SR);
    const ch = testBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      const env = Math.exp(-i / (SR * 0.035));
      ch[i] = Math.sin((2 * Math.PI * 520 * i) / SR) * 0.5 * env;
    }
    s._debugRegisterSample("hit_whack", testBuf);
    s._debugRegisterSample("forge_windup", testBuf);
    s._debugRegisterSample("forge_impact", testBuf);
    s._debugRegisterSample("forge_reveal", testBuf);
    const slotFoleyBuf = octx.createBuffer(1, Math.floor(SR * 0.159), SR);
    const slotCh = slotFoleyBuf.getChannelData(0);
    for (let i = 0; i < slotCh.length; i++) {
      const t = i / SR;
      const b1 = t < 0.03 ? Math.exp(-t / 0.008) * Math.sin(2 * Math.PI * 160 * t) * 0.65 : 0;
      const b2 = (t >= 0.039 && t < 0.088) ? Math.exp(-(t - 0.039) / 0.012) * Math.sin(2 * Math.PI * 2400 * t) * 0.55 : 0;
      const b3 = t >= 0.103 ? Math.exp(-(t - 0.103) / 0.014) * Math.sin(2 * Math.PI * 140 * t) * 0.72 : 0;
      slotCh[i] = b1 + b2 + b3;
    }
    s._debugRegisterSample("ui_slot", slotFoleyBuf);
    assert(s.hasSample("ui_unslot") === true, "Expected derived reverse-clunk ui_unslot buffer after decoding ui_slot");
    assert(s.hasSample("hit_whack") === true, "Expected hasSample('hit_whack') === true after buffer decode");
    const played = s.playSample("hit_whack", { vol: 0.75, pitch: 1.08, pan: 0.15, lowpassHz: 2200 });
    assert(played === true, "Expected playSample('hit_whack') === true");
    octx.currentTime = 0.14;
    s.unslot(0);
    s.forgeWindup(false, 0.9);
    octx.currentTime = 0.19;
    s.stopForgeWindup();
  });
  const injStats = analyzeBuffer(injectedSampleRun.buffer);
  assert(injStats.nanCount === 0 && injStats.peak > 0.05 && injStats.peak <= 0.89,
    `Injected playSample() DSP routing failed: nan=${injStats.nanCount}, peak=${injStats.peak.toFixed(4)}`);
  if (effectErrs === 0 && injStats.nanCount === 0 && injStats.peak > 0.05 && injStats.peak <= 0.89) {
    pass(`SAMPLED FOLEY FALLBACK & ROUTING: hasSample/playSample return false cleanly offline, all 16 effect() cues pass, decoded sample peak=${injStats.peak.toFixed(3)}`);
  }

  console.log("");
  if (failures.length > 0) {
    console.error(`SFX VERIFICATION FAILED WITH ${failures.length} ISSUE(S)!`);
    process.exit(1);
  }
  console.log("ALL SFX VERIFICATION GATES PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
