/* ============================================================================
   SILLY WEAPON FORGE v6 - ADAPTIVE WEB AUDIO SOUNDTRACK ENGINE
   Unified 3-state playlist (ambient / battle / victory), Fisher-Yates bag,
   128-sample equal-power & warm S-curve mixing, 250ms audio-clock scheduler,
   boot pre-fetch + autoplay probe, and zero-pop Web Audio clock teardown.
   ============================================================================ */

const Music = (() => {
  const MUTE_KEY = "silly_weapon_forge_music_muted";
  const VOL_KEY = "silly_weapon_forge_music_vol";
  const AUDIO_BASE = "assets/audio/";
  const MANIFEST = {
    ambient: ["forge_01", "forge_02", "forge_03", "shop_01"],
    battle: ["arena_01"],
    victory: ["victory_01"],
    stingers: {
      battle: "stinger_battle",
      shop: "stinger_shop",
      fusion: "stinger_fusion"
    }
  };
  const OPTIONAL_SLOTS = {
    ambient: ["forge_04", "forge_05", "forge_06", "shop_02"],
    battle: ["arena_02", "arena_03", "arena_04", "arena_05"],
    boss: ["boss_01", "boss_02"],
    victory: ["victory_02"]
  };
  const OPTIONAL_STINGERS = {
    starDiscovery: "stinger_star_discovery",
    victory: "stinger_victory",
    defeat: "stinger_defeat",
    tierUp: "stinger_tier_up"
  };
  MANIFEST.boss = [];
  (function registerAvailableOptionalTracks() {
    const avail = (typeof window !== "undefined" && window.__SWF_BUILD__ && Array.isArray(window.__SWF_BUILD__.audioFiles))
      ? new Set(window.__SWF_BUILD__.audioFiles)
      : null;
    if (!avail) return;
    Object.keys(OPTIONAL_SLOTS).forEach((stateKey) => {
      const list = OPTIONAL_SLOTS[stateKey];
      if (!Array.isArray(MANIFEST[stateKey])) MANIFEST[stateKey] = [];
      for (let i = 0; i < list.length; i++) {
        const id = list[i];
        if (avail.has(id) && MANIFEST[stateKey].indexOf(id) === -1) {
          MANIFEST[stateKey].push(id);
        }
      }
    });
    Object.keys(OPTIONAL_STINGERS).forEach((stingerKey) => {
      const id = OPTIONAL_STINGERS[stingerKey];
      if (avail.has(id)) {
        MANIFEST.stingers[stingerKey] = id;
      }
    });
  })();

  const CURVE_SAMPLES = 128;
  const UNIT_EQ_IN = new Float32Array(CURVE_SAMPLES);
  const UNIT_EQ_OUT = new Float32Array(CURVE_SAMPLES);
  const UNIT_WARM_IN = new Float32Array(CURVE_SAMPLES);
  const UNIT_WARM_OUT = new Float32Array(CURVE_SAMPLES);
  for (let i = 0; i < CURVE_SAMPLES; i++) {
    const u = i / (CURVE_SAMPLES - 1);
    UNIT_EQ_IN[i] = Math.sin(u * Math.PI * 0.5);
    UNIT_EQ_OUT[i] = Math.cos(u * Math.PI * 0.5);
    UNIT_WARM_IN[i] = Math.pow(u, 1.25);
    UNIT_WARM_OUT[i] = Math.pow(1 - u, 1.25);
  }

  const SCHEDULER_INTERVAL_MS = 250;
  const PREDECODE_LEAD_SEC = 12.0;
  const AMBIENT_CROSSFADE_SEC = 3.6;
  const MAX_CROSSFADE_LEAD_SEC = 3.75;
  const RESUME_MIN_REMAINING_SEC = 8.0;

  const SOUND_DEFAULT_MIG_KEY = "silly_weapon_forge_sound_on_v2";
  let muted = false;
  let volume = 0.72;
  try {
    if (localStorage.getItem(SOUND_DEFAULT_MIG_KEY) !== "1") {
      localStorage.setItem(SOUND_DEFAULT_MIG_KEY, "1");
      localStorage.setItem(MUTE_KEY, "0");
      localStorage.setItem("silly_weapon_forge_muted", "0");
    }
    muted = localStorage.getItem(MUTE_KEY) === "1";
    const savedVol = parseFloat(localStorage.getItem(VOL_KEY));
    if (!Number.isNaN(savedVol)) volume = Math.max(0, Math.min(1, savedVol));
  } catch (_) {}

  let ext = ".webm";
  try {
    const ua = (typeof navigator !== "undefined" && navigator.userAgent) ? navigator.userAgent : "";
    const isAppleWebKit = /AppleWebKit/i.test(ua) && !/(Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS)/i.test(ua);
    if (isAppleWebKit) {
      ext = ".m4a";
    } else if (typeof document !== "undefined") {
      const probe = document.createElement("audio");
      const canOpus = probe.canPlayType('audio/webm; codecs="opus"');
      ext = canOpus ? ".webm" : ".m4a";
    }
  } catch (_) {
    ext = ".m4a";
  }

  let ctx = null;
  let stateChangeBoundCtx = null;
  let musicDuckGain = null;
  let musicTrimGain = null;
  let musicVolGain = null;
  let stingerBusGain = null;

  let unlocked = false;
  let autoplayBlocked = false;
  let lastAutoplayUnlockAt = 0;
  let unlockListenersAttached = false;
  let autoplayListener = null;

  let desiredState = "ambient";
  let activeTrack = null; // { id, state, src, gain, startedAt, startOffset, duration, endCtxTime, loop, env, stopping, nextId, crossfadeScheduled }
  let pendingTrackLoad = null; // { state, trackId, seq, promise }
  const liveTracks = [];
  const activeVoices = new Set();

  const bags = { ambient: [], battle: [], boss: [], victory: [] };
  const lastPlayedTrack = { ambient: null, battle: null, boss: null, victory: null };
  let bootAmbientTrackId = null;
  let ambientResume = null; // { trackId, offset, duration }

  let transitionSeq = 0;
  let transitionCount = 0;
  let initialized = false;
  let prefetchedSecondary = false;
  let schedulerTimer = null;
  let duckHoldUntilCtx = 0;
  let duckCurrentTarget = 1.0;

  const rawCache = new Map();
  const rawInFlight = new Map();
  const bufferCache = new Map();
  const decodeInFlight = new Map();
  const stingerTrackSet = new Set(
    Object.keys(MANIFEST.stingers).map((k) => MANIFEST.stingers[k]).filter(Boolean)
  );
  let lastPrewarmedId = null;

  function pruneBufferCache(extraKeepId) {
    // Keep tiny stinger buffers permanently cached for instant one-shot playback.
    // Across all full-track/loop pools (ambient, battle, boss, victory), evict
    // decoded AudioBuffers not currently live, pending, queued, or resumable so
    // mobile Safari never hits PCM RAM pressure.
    const keep = new Set();
    stingerTrackSet.forEach((id) => keep.add(id));
    if (extraKeepId) keep.add(extraKeepId);
    if (activeTrack && activeTrack.id) keep.add(activeTrack.id);
    if (activeTrack && activeTrack.nextId) keep.add(activeTrack.nextId);
    if (pendingTrackLoad && pendingTrackLoad.trackId) keep.add(pendingTrackLoad.trackId);
    if (ambientResume && ambientResume.trackId) keep.add(ambientResume.trackId);
    if (bootAmbientTrackId) keep.add(bootAmbientTrackId);
    if (lastPrewarmedId) keep.add(lastPrewarmedId);
    for (let i = 0; i < liveTracks.length; i++) {
      if (liveTracks[i] && liveTracks[i].id) keep.add(liveTracks[i].id);
    }
    bufferCache.forEach((_, id) => {
      if (!keep.has(id)) {
        bufferCache.delete(id);
      }
    });
  }

  function dbToGain(db) {
    return Math.pow(10, db / 20);
  }

  function isFileProtocol() {
    try {
      return typeof location !== "undefined" && location.protocol === "file:";
    } catch (_) {
      return false;
    }
  }

  function normalizeState(s) {
    if (s === "boss") return (MANIFEST.boss && MANIFEST.boss.length > 0) ? "boss" : "battle";
    if (s === "arena" || s === "battle") return "battle";
    if (s === "victory") return "victory";
    return "ambient"; // maps "forge", "shop", "ambient", or default
  }

  function targetVolLinear() {
    return (muted || volume <= 0) ? 0 : (volume * volume);
  }

  function notifyAutoplayChange() {
    if (typeof autoplayListener === "function") {
      try { autoplayListener(autoplayBlocked); } catch (_) {}
    }
  }

  function safeCancelAndHold(param, time) {
    if (!param) return;
    try {
      if (typeof param.cancelAndHoldAtTime === "function") {
        param.cancelAndHoldAtTime(time);
      } else {
        param.cancelScheduledValues(time);
        param.setValueAtTime(param.value, time);
      }
    } catch (_) {
      try {
        param.cancelScheduledValues(time);
        param.setValueAtTime(param.value, time);
      } catch (__) {}
    }
  }

  function evalTrackGain(env, t) {
    if (!env) return 1.0;
    if (t <= env.startTime) return env.startVal;
    if (t >= env.endTime) return env.endVal;
    const u = (t - env.startTime) / Math.max(0.0001, env.endTime - env.startTime);
    if (env.mode === "warm") {
      return env.endVal >= env.startVal
        ? env.startVal + (env.endVal - env.startVal) * Math.pow(u, 1.25)
        : env.endVal + (env.startVal - env.endVal) * Math.pow(1 - u, 1.25);
    }
    // Equal-power sin/cos shape
    return env.endVal >= env.startVal
      ? env.startVal + (env.endVal - env.startVal) * Math.sin(u * Math.PI * 0.5)
      : env.endVal + (env.startVal - env.endVal) * Math.cos(u * Math.PI * 0.5);
  }

  function buildScaledCurve(startVal, endVal, mode) {
    const arr = new Float32Array(CURVE_SAMPLES);
    const rising = endVal >= startVal;
    const unit = mode === "warm"
      ? (rising ? UNIT_WARM_IN : UNIT_WARM_OUT)
      : (rising ? UNIT_EQ_IN : UNIT_EQ_OUT);
    for (let i = 0; i < CURVE_SAMPLES; i++) {
      const v = rising
        ? startVal + (endVal - startVal) * unit[i]
        : endVal + (startVal - endVal) * unit[i];
      arr[i] = Math.max(0, Math.min(1, v));
    }
    return arr;
  }

  function scheduleCurveFade(gainParam, env, now, startAt, targetVal, durationSec, mode) {
    if (!gainParam || !env) return now;
    const tStart = Math.max(now + 0.001, startAt || now);
    const cur = Math.max(0, Math.min(1, evalTrackGain(env, now)));
    const target = Math.max(0, Math.min(1, targetVal));
    const d = Math.max(0.02, durationSec || 0.5);
    const m = mode === "warm" ? "warm" : "equal";
    const curve = buildScaledCurve(cur, target, m);

    try {
      safeCancelAndHold(gainParam, now);
      gainParam.setValueAtTime(cur, now);
      if (tStart > now + 0.002) {
        gainParam.setValueAtTime(cur, tStart);
      }
      gainParam.setValueCurveAtTime(curve, tStart, d);
    } catch (_) {
      try {
        gainParam.cancelScheduledValues(now);
        gainParam.setValueAtTime(cur, now);
        gainParam.linearRampToValueAtTime(target, tStart + d);
      } catch (__) {
        gainParam.value = target;
      }
    }

    env.startVal = cur;
    env.endVal = target;
    env.startTime = tStart;
    env.endTime = tStart + d;
    env.mode = m;
    return tStart + d;
  }

  function ensureGraph() {
    if (typeof SFX === "undefined" || !SFX.getContext) return null;
    const c = SFX.getContext();
    if (!c) return null;
    if (ctx !== c || !musicVolGain || !musicTrimGain || !musicDuckGain || !stingerBusGain) {
      ctx = c;
      const master = SFX.getMasterBus ? SFX.getMasterBus() : ctx.destination;
      const dest = master || ctx.destination;

      musicVolGain = ctx.createGain();
      musicVolGain.gain.value = targetVolLinear();
      musicVolGain.connect(dest);

      musicTrimGain = ctx.createGain();
      musicTrimGain.gain.value = dbToGain(-2.0); // -2.0 dB music trim
      musicTrimGain.connect(musicVolGain);

      musicDuckGain = ctx.createGain();
      musicDuckGain.gain.value = 1.0;
      musicDuckGain.connect(musicTrimGain);

      stingerBusGain = ctx.createGain();
      stingerBusGain.gain.value = dbToGain(-1.5); // -1.5 dB stinger bus (bypasses musicDuckGain)
      stingerBusGain.connect(dest);

      duckHoldUntilCtx = 0;
      duckCurrentTarget = 1.0;

      if (stateChangeBoundCtx !== c && typeof c.addEventListener === "function") {
        stateChangeBoundCtx = c;
        c.addEventListener("statechange", () => {
          if (c.state === "running") {
            unlocked = true;
            if (autoplayBlocked) {
              lastAutoplayUnlockAt = Date.now();
            }
            autoplayBlocked = false;
            removeUnlockListeners();
            notifyAutoplayChange();
            if (!muted && volume > 0 && (!activeTrack || activeTrack.stopping)) {
              startDesiredState(0.35);
            }
          } else if (unlocked && !muted && volume > 0 && c.state !== "closed") {
            attachUnlockListeners();
            if (typeof document === "undefined" || !document.hidden) {
              c.resume().catch(() => {});
            }
          }
        });
      }
    }
    return ctx;
  }

  function applyMusicVolume(fadeSec) {
    if (!ctx || !musicVolGain) return;
    const now = ctx.currentTime;
    const g = targetVolLinear();
    const tau = Math.max(0.015, (fadeSec || 0.08) / 3);
    try {
      safeCancelAndHold(musicVolGain.gain, now);
      musicVolGain.gain.setTargetAtTime(g, now, tau);
    } catch (_) {
      musicVolGain.gain.value = g;
    }
  }

  function refillBag(stateKey) {
    const pool = (MANIFEST[stateKey] || MANIFEST.ambient).slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    if (pool.length > 1 && pool[0] === lastPlayedTrack[stateKey]) {
      const swapIdx = 1 + Math.floor(Math.random() * (pool.length - 1));
      const tmp = pool[0];
      pool[0] = pool[swapIdx];
      pool[swapIdx] = tmp;
    }
    bags[stateKey] = pool;
  }

  function drawNextFromBag(stateKey) {
    const key = normalizeState(stateKey);
    if (!bags[key] || bags[key].length === 0) {
      refillBag(key);
    }
    const id = bags[key].shift();
    lastPlayedTrack[key] = id;
    return id;
  }

  function prefetchRaw(trackId, overrideExt) {
    if (!trackId || isFileProtocol()) return Promise.resolve(null);
    const useExt = overrideExt || ext;
    if (!overrideExt && bufferCache.has(trackId)) return Promise.resolve(null);
    if (!overrideExt && rawCache.has(trackId)) return Promise.resolve(rawCache.get(trackId));
    const cacheKey = trackId + useExt;
    if (rawInFlight.has(cacheKey)) return rawInFlight.get(cacheKey);

    const url = AUDIO_BASE + trackId + useExt;
    const p = fetch(url)
      .then((res) => (res && res.ok ? res.arrayBuffer() : null))
      .then((arr) => {
        rawInFlight.delete(cacheKey);
        if (arr && !overrideExt) rawCache.set(trackId, arr);
        return arr || null;
      })
      .catch(() => {
        rawInFlight.delete(cacheKey);
        return null;
      });
    rawInFlight.set(cacheKey, p);
    return p;
  }

  function decodeRawBuffer(c, arr) {
    if (!arr) return Promise.resolve(null);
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
  }

  function loadBuffer(trackId) {
    if (!trackId || isFileProtocol()) return Promise.resolve(null);
    if (bufferCache.has(trackId)) return Promise.resolve(bufferCache.get(trackId));
    if (decodeInFlight.has(trackId)) return decodeInFlight.get(trackId);

    const c = ensureGraph();
    if (!c) return Promise.resolve(null);

    const altExt = ext === ".webm" ? ".m4a" : ".webm";
    const p = prefetchRaw(trackId)
      .then((arr) => decodeRawBuffer(c, arr))
      .then((buf) => {
        if (buf) return buf;
        return prefetchRaw(trackId, altExt).then((altArr) => decodeRawBuffer(c, altArr));
      })
      .then((buf) => {
        decodeInFlight.delete(trackId);
        if (buf) {
          bufferCache.set(trackId, buf);
          rawCache.delete(trackId);
        }
        return buf || null;
      })
      .catch(() => {
        decodeInFlight.delete(trackId);
        return null;
      });

    decodeInFlight.set(trackId, p);
    return p;
  }

  function saveAmbientClockIfActive(track) {
    const tr = track || activeTrack;
    if (!tr || !ctx || !(tr.duration > 0) || tr.state !== "ambient") return;
    const elapsed = Math.max(0, ctx.currentTime - tr.startedAt);
    const pos = Math.min(tr.duration, tr.startOffset + elapsed);
    ambientResume = {
      trackId: tr.id,
      offset: pos,
      duration: tr.duration
    };
  }

  function removeLiveTrack(track) {
    const idx = liveTracks.indexOf(track);
    if (idx !== -1) liveTracks.splice(idx, 1);
    activeVoices.delete(track);
    if (activeTrack === track) activeTrack = null;
  }

  function fadeOutTrack(track, fadeSec, mode) {
    if (!track || !ctx || track.stopping) return;
    track.stopping = true;
    const d = Math.max(0.04, fadeSec || 0.8);
    const now = ctx.currentTime;
    const fadeEnd = scheduleCurveFade(track.gain.gain, track.env, now, now, 0.0, d, mode || "equal");
    try {
      track.src.stop(fadeEnd + 0.04);
    } catch (_) {
      removeLiveTrack(track);
      try { track.src.disconnect(); } catch (__) {}
      try { track.gain.disconnect(); } catch (__) {}
    }
  }

  function fadeOutOtherTracks(keepTrack, fadeOutSec, mode) {
    const snapshot = liveTracks.slice();
    for (let i = 0; i < snapshot.length; i++) {
      const t = snapshot[i];
      if (t && t !== keepTrack) {
        fadeOutTrack(t, fadeOutSec, mode);
      }
    }
  }

  function findLiveTrack(trackId, targetState) {
    for (let i = liveTracks.length - 1; i >= 0; i--) {
      const t = liveTracks[i];
      if (t && !t.stopping && t.id === trackId && t.state === targetState) return t;
    }
    return null;
  }

  function prefetchSecondaryAssets() {
    if (prefetchedSecondary || isFileProtocol()) return;
    prefetchedSecondary = true;
    setTimeout(() => {
      if (!unlocked || muted || volume <= 0) return;
      if (MANIFEST.battle[0]) prefetchRaw(MANIFEST.battle[0]);
      if (MANIFEST.victory[0]) prefetchRaw(MANIFEST.victory[0]);
      Object.keys(MANIFEST.stingers).forEach((k) => {
        if (MANIFEST.stingers[k]) loadBuffer(MANIFEST.stingers[k]);
      });
    }, 300);
  }

  function crossfadeToTrack(trackId, targetState, opts) {
    if (!trackId || !unlocked || muted || volume <= 0) return Promise.resolve(false);
    const c = ensureGraph();
    if (!c) return Promise.resolve(false);
    if (c.state !== "running" && c.state !== "closed") {
      c.resume().catch(() => {});
    }

    const o = opts || {};
    const fadeOutSec = o.fadeOutSec != null ? o.fadeOutSec : 1.2;
    const fadeInSec = o.fadeInSec != null ? o.fadeInSec : 1.2;
    const staggerSec = o.staggerSec != null ? o.staggerSec : 0;
    const startOffset = o.startOffset || 0;
    const curveMode = o.curveMode || "equal";
    const blendStartTime = o.blendStartTime || null;
    const isPlaylistAdvance = !!o.isPlaylistAdvance;

    const seq = ++transitionSeq;

    if (!isPlaylistAdvance && pendingTrackLoad && pendingTrackLoad.state === targetState && pendingTrackLoad.trackId === trackId) {
      return pendingTrackLoad.promise;
    }

    const existing = findLiveTrack(trackId, targetState);
    if (existing && !isPlaylistAdvance) {
      if (activeTrack && activeTrack !== existing) {
        saveAmbientClockIfActive(activeTrack);
      }
      activeTrack = existing;
      scheduleCurveFade(existing.gain.gain, existing.env, c.currentTime, c.currentTime, 1.0, fadeInSec, curveMode);
      fadeOutOtherTracks(existing, fadeOutSec, curveMode);
      prefetchSecondaryAssets();
      return Promise.resolve(true);
    }

    const loadPromise = loadBuffer(trackId).then((buf) => {
      if (pendingTrackLoad && pendingTrackLoad.seq === seq) {
        pendingTrackLoad = null;
      }
      if (!buf || seq !== transitionSeq || desiredState !== targetState || muted || volume <= 0) {
        return false;
      }

      if (!isPlaylistAdvance) {
        const lateExisting = findLiveTrack(trackId, targetState);
        if (lateExisting) {
          if (activeTrack && activeTrack !== lateExisting) {
            saveAmbientClockIfActive(activeTrack);
          }
          activeTrack = lateExisting;
          scheduleCurveFade(lateExisting.gain.gain, lateExisting.env, c.currentTime, c.currentTime, 1.0, fadeInSec, curveMode);
          fadeOutOtherTracks(lateExisting, fadeOutSec, curveMode);
          prefetchSecondaryAssets();
          return true;
        }
      }

      if (activeTrack && !isPlaylistAdvance && activeTrack.state === "ambient" && targetState !== "ambient") {
        saveAmbientClockIfActive(activeTrack);
      }

      const offset = (startOffset && buf.duration > 0)
        ? (Math.max(0, startOffset) % buf.duration)
        : 0;
      const shouldLoop = targetState === "battle" || targetState === "boss" || targetState === "victory";
      const now = c.currentTime;
      const startAt = blendStartTime != null
        ? Math.max(now + 0.01, blendStartTime)
        : (now + Math.max(0, staggerSec));

      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = shouldLoop;
      if (shouldLoop) {
        src.loopStart = 0;
        src.loopEnd = buf.duration;
      }

      const gain = c.createGain();
      const env = {
        startVal: 0.0,
        endVal: 0.0,
        startTime: now,
        endTime: now,
        mode: curveMode
      };
      gain.gain.setValueAtTime(0.0, now);
      src.connect(gain);
      gain.connect(musicDuckGain);

      const track = {
        id: trackId,
        state: targetState,
        src: src,
        gain: gain,
        startedAt: startAt,
        startOffset: offset,
        duration: buf.duration,
        endCtxTime: shouldLoop ? Infinity : (startAt + Math.max(0, buf.duration - offset)),
        loop: shouldLoop,
        env: env,
        stopping: false,
        nextId: null,
        crossfadeScheduled: false
      };

      src.onended = () => {
        if (track.src !== src) return;
        removeLiveTrack(track);
        try { src.disconnect(); } catch (_) {}
        try { gain.disconnect(); } catch (_) {}
        pruneBufferCache();
      };

      try {
        src.start(startAt, offset);
      } catch (_) {
        try { src.disconnect(); } catch (__) {}
        try { gain.disconnect(); } catch (__) {}
        return false;
      }

      const hadPriorTrack = liveTracks.length > 0;
      liveTracks.push(track);
      activeVoices.add(track);
      activeTrack = track;

      scheduleCurveFade(gain.gain, env, now, startAt, 1.0, fadeInSec, curveMode);

      if (isPlaylistAdvance && blendStartTime != null) {
        // Outgoing ambient tracks fade out starting at exact blendStartTime
        const snapshot = liveTracks.slice();
        for (let i = 0; i < snapshot.length; i++) {
          const ot = snapshot[i];
          if (ot && ot !== track && !ot.stopping) {
            ot.stopping = true;
            const outEnd = scheduleCurveFade(ot.gain.gain, ot.env, now, startAt, 0.0, fadeOutSec, curveMode);
            try { ot.src.stop(outEnd + 0.04); } catch (_) {}
          }
        }
      } else {
        fadeOutOtherTracks(track, fadeOutSec, curveMode);
      }

      if (hadPriorTrack || isPlaylistAdvance) {
        transitionCount++;
      }

      if (lastPrewarmedId === trackId) {
        lastPrewarmedId = null;
      }
      pruneBufferCache(trackId);

      startScheduler();
      prefetchSecondaryAssets();
      return true;
    });
    if (!isPlaylistAdvance) {
      pendingTrackLoad = { state: targetState, trackId: trackId, seq: seq, promise: loadPromise };
    }
    return loadPromise;
  }

  function startDesiredState(fadeInSec) {
    if (!unlocked || muted || volume <= 0) return;
    if (pendingTrackLoad && pendingTrackLoad.state === desiredState) return;
    if (desiredState === "battle" || desiredState === "boss") {
      const id = drawNextFromBag(desiredState);
      if (!id) return;
      if (activeTrack && !activeTrack.stopping && activeTrack.state === desiredState) return;
      crossfadeToTrack(id, desiredState, {
        fadeOutSec: 1.2,
        fadeInSec: fadeInSec == null ? 1.4 : fadeInSec,
        staggerSec: 0,
        startOffset: 0,
        curveMode: "warm"
      });
    } else if (desiredState === "victory") {
      const id = drawNextFromBag("victory");
      if (!id) return;
      if (activeTrack && !activeTrack.stopping && activeTrack.state === "victory") return;
      crossfadeToTrack(id, "victory", {
        fadeOutSec: 1.1,
        fadeInSec: fadeInSec == null ? 0.85 : fadeInSec,
        staggerSec: 0,
        startOffset: 0,
        curveMode: "equal"
      });
    } else {
      let id = null;
      let offset = 0;
      if (ambientResume && (ambientResume.duration - ambientResume.offset) >= RESUME_MIN_REMAINING_SEC) {
        id = ambientResume.trackId;
        offset = ambientResume.offset;
        ambientResume = null;
      } else {
        ambientResume = null;
        id = bootAmbientTrackId || drawNextFromBag("ambient");
        bootAmbientTrackId = null;
      }
      if (!id) return;
      if (activeTrack && !activeTrack.stopping && activeTrack.id === id && activeTrack.state === "ambient") return;
      crossfadeToTrack(id, "ambient", {
        fadeOutSec: 2.2,
        fadeInSec: fadeInSec == null ? 0.9 : fadeInSec,
        staggerSec: 0,
        startOffset: offset,
        curveMode: "equal"
      });
    }
  }

  function applyStateTransition(target, prev, opts) {
    if (!unlocked || muted || volume <= 0) return;
    if (pendingTrackLoad && pendingTrackLoad.state === target) return;
    const o = opts || {};
    if (target === "battle" || target === "boss") {
      if (MANIFEST.stingers.battle) {
        playStinger("battle", -5);
      }
      const id = drawNextFromBag(target);
      if (id) {
        crossfadeToTrack(id, target, {
          fadeOutSec: o.fadeOutSec != null ? o.fadeOutSec : 1.2,
          fadeInSec: o.fadeInSec != null ? o.fadeInSec : 1.4,
          staggerSec: o.staggerSec != null ? o.staggerSec : 0.45,
          startOffset: 0,
          curveMode: "warm"
        });
      }
    } else if (target === "victory") {
      const id = drawNextFromBag("victory");
      if (id) {
        crossfadeToTrack(id, "victory", {
          fadeOutSec: o.fadeOutSec != null ? o.fadeOutSec : 1.1,
          fadeInSec: o.fadeInSec != null ? o.fadeInSec : 0.85,
          staggerSec: o.staggerSec != null ? o.staggerSec : 0.15,
          startOffset: 0,
          curveMode: "equal"
        });
      }
    } else {
      // Returning to ambient (from battle or victory)
      let id = null;
      let offset = 0;
      if (ambientResume && (ambientResume.duration - ambientResume.offset) >= RESUME_MIN_REMAINING_SEC) {
        id = ambientResume.trackId;
        offset = ambientResume.offset;
        ambientResume = null;
      } else {
        ambientResume = null;
        id = bootAmbientTrackId || drawNextFromBag("ambient");
        bootAmbientTrackId = null;
      }
      const fromVictory = prev === "victory";
      if (id) {
        crossfadeToTrack(id, "ambient", {
          fadeOutSec: fromVictory ? 2.2 : 1.4,
          fadeInSec: fromVictory ? 2.4 : 1.6,
          staggerSec: fromVictory ? 0.30 : 0.35,
          startOffset: offset,
          curveMode: "warm"
        });
      }
    }
  }

  function tickScheduler() {
    if (!ctx || ctx.state !== "running" || !unlocked || muted || volume <= 0) return;
    const tr = activeTrack;
    if (!tr || tr.stopping || tr.loop || tr.state !== "ambient") return;

    const remaining = tr.endCtxTime - ctx.currentTime;
    if (remaining <= PREDECODE_LEAD_SEC && !tr.nextId) {
      tr.nextId = drawNextFromBag("ambient");
      loadBuffer(tr.nextId);
    }

    const fadeTrigger = Math.min(MAX_CROSSFADE_LEAD_SEC, (tr.duration || 30) * 0.28);
    if (remaining <= fadeTrigger && !tr.crossfadeScheduled) {
      tr.crossfadeScheduled = true;
      const nextId = tr.nextId || drawNextFromBag("ambient");
      tr.nextId = nextId;
      const fadeSec = Math.max(0.35, Math.min(AMBIENT_CROSSFADE_SEC, remaining - 0.05));
      const blendStart = Math.max(ctx.currentTime + 0.02, tr.endCtxTime - fadeSec);
      ambientResume = null;
      crossfadeToTrack(nextId, "ambient", {
        fadeOutSec: fadeSec,
        fadeInSec: fadeSec,
        staggerSec: 0,
        startOffset: 0,
        curveMode: "equal",
        blendStartTime: blendStart,
        isPlaylistAdvance: true
      });
    }
  }

  function startScheduler() {
    if (schedulerTimer) return;
    schedulerTimer = setInterval(tickScheduler, SCHEDULER_INTERVAL_MS);
  }

  function stopScheduler() {
    if (schedulerTimer) {
      clearInterval(schedulerTimer);
      schedulerTimer = null;
    }
  }

  function setState(nextState, opts) {
    const target = normalizeState(nextState);
    if (opts && opts.keepVictoryMusic && desiredState === "victory" && target === "ambient") {
      return;
    }
    if (target === desiredState) return;
    const prev = desiredState;
    desiredState = target;

    if (!unlocked || muted || volume <= 0) return;
    applyStateTransition(target, prev, opts);
  }

  function prewarmState(stateName) {
    const key = normalizeState(stateName);
    if (isFileProtocol()) return Promise.resolve(null);
    const pool = MANIFEST[key];
    if (!pool || !pool.length) return Promise.resolve(null);
    const id = key === "ambient" ? (bootAmbientTrackId || pool[0]) : pool[0];
    lastPrewarmedId = id;
    return loadBuffer(id);
  }

  function hasStinger(name) {
    return Boolean(!isFileProtocol() && MANIFEST.stingers && MANIFEST.stingers[name]);
  }

  function canPlayStinger(name) {
    return Boolean(!isFileProtocol() && unlocked && !muted && volume > 0 && MANIFEST.stingers && MANIFEST.stingers[name]);
  }

  function debugSeekNearEnd(secRemaining) {
    const tr = activeTrack;
    if (!ctx || ctx.state !== "running" || !tr || tr.stopping || tr.loop || tr.state !== "ambient") {
      return false;
    }
    const buf = bufferCache.get(tr.id);
    if (!buf || !(buf.duration > 0)) return false;
    const rem = Math.max(4.2, Number(secRemaining) || 6.5);
    const now = ctx.currentTime;
    if ((tr.endCtxTime - now) <= rem + 0.5 || buf.duration <= rem + 0.5) {
      return false;
    }
    const newOffset = Math.max(0, buf.duration - rem);
    const newSrc = ctx.createBufferSource();
    newSrc.buffer = buf;
    newSrc.loop = false;
    newSrc.connect(tr.gain);

    try {
      safeCancelAndHold(tr.gain.gain, now);
      tr.gain.gain.setValueAtTime(1.0, now);
    } catch (_) {
      tr.gain.gain.value = 1.0;
    }
    if (tr.env) {
      tr.env.startVal = 1.0;
      tr.env.endVal = 1.0;
      tr.env.startTime = now;
      tr.env.endTime = now;
    }

    const oldSrc = tr.src;
    if (oldSrc) {
      oldSrc.onended = null;
    }
    newSrc.onended = () => {
      if (tr.src !== newSrc) return;
      removeLiveTrack(tr);
      try { newSrc.disconnect(); } catch (_) {}
      try { tr.gain.disconnect(); } catch (_) {}
      pruneBufferCache();
    };

    try {
      newSrc.start(now, newOffset);
    } catch (_) {
      try { newSrc.disconnect(); } catch (__) {}
      return false;
    }
    if (oldSrc) {
      try { oldSrc.stop(now); } catch (_) {}
      try { oldSrc.disconnect(); } catch (_) {}
    }

    tr.src = newSrc;
    tr.startedAt = now;
    tr.startOffset = newOffset;
    tr.duration = buf.duration;
    tr.endCtxTime = now + (buf.duration - newOffset);
    tr.crossfadeScheduled = false;
    tickScheduler();
    return true;
  }

  function duck(db, holdMs, releaseMs) {
    const c = ensureGraph();
    if (!c || !musicDuckGain || muted || volume <= 0) return;
    const dB = db == null ? -6 : db;
    if (dB >= 0) return;

    const holdSec = Math.max(0.04, (holdMs == null ? 300 : holdMs) / 1000);
    const relTau = Math.max(0.04, (releaseMs == null ? 240 : releaseMs) / 3000);
    const targetLin = Math.max(0.05, Math.min(1.0, dbToGain(dB)));
    const t0 = c.currentTime;
    const endHold = t0 + holdSec;

    if (t0 >= duckHoldUntilCtx) {
      duckCurrentTarget = targetLin;
      duckHoldUntilCtx = endHold;
    } else {
      duckCurrentTarget = Math.min(duckCurrentTarget, targetLin);
      duckHoldUntilCtx = Math.max(duckHoldUntilCtx, endHold);
    }

    try {
      safeCancelAndHold(musicDuckGain.gain, t0);
      musicDuckGain.gain.setTargetAtTime(duckCurrentTarget, t0, 0.015);
      musicDuckGain.gain.setTargetAtTime(1.0, duckHoldUntilCtx, relTau);
    } catch (_) {
      musicDuckGain.gain.value = 1.0;
    }
  }

  function playStinger(name, duckDb) {
    if (!unlocked || muted || volume <= 0) return Promise.resolve(false);
    const trackId = MANIFEST.stingers && MANIFEST.stingers[name];
    if (!trackId) return Promise.resolve(false);
    const c = ensureGraph();
    if (!c) return Promise.resolve(false);

    return loadBuffer(trackId).then((buf) => {
      if (!buf || muted || volume <= 0) return false;
      const now = c.currentTime;
      const src = c.createBufferSource();
      src.buffer = buf;
      const g = c.createGain();
      g.gain.value = 1.0;
      src.connect(g);
      g.connect(stingerBusGain);

      const voiceToken = { src: src, gain: g, stinger: true };
      activeVoices.add(voiceToken);

      const dbVal = duckDb == null ? -6 : duckDb;
      if (dbVal < 0) {
        const holdMs = Math.min(4200, Math.max(250, Math.round((buf.duration || 3.0) * 780)));
        const relMs = Math.round(Math.min(850, Math.max(750, (buf.duration || 3.0) * 180)));
        duck(dbVal, holdMs, relMs);
      }

      src.onended = () => {
        activeVoices.delete(voiceToken);
        try { src.disconnect(); } catch (_) {}
        try { g.disconnect(); } catch (_) {}
      };

      try {
        src.start(now);
      } catch (_) {
        activeVoices.delete(voiceToken);
        try { src.disconnect(); } catch (__) {}
        try { g.disconnect(); } catch (__) {}
        return false;
      }
      return true;
    });
  }

  function removeUnlockListeners() {
    if (!unlockListenersAttached || typeof document === "undefined") return;
    unlockListenersAttached = false;
    try {
      document.removeEventListener("pointerdown", onUnlockGesture, true);
      document.removeEventListener("pointerup", onUnlockGesture, true);
      document.removeEventListener("mousedown", onUnlockGesture, true);
      document.removeEventListener("touchstart", onUnlockGesture, true);
      document.removeEventListener("touchend", onUnlockGesture, true);
      document.removeEventListener("click", onUnlockGesture, true);
      document.removeEventListener("keydown", onUnlockGesture, true);
    } catch (_) {}
  }

  function unlockAndResume() {
    const c = (typeof SFX !== "undefined" && SFX.unlockAudio) ? SFX.unlockAudio() : ensureGraph();
    if (c) ensureGraph();
    unlocked = true;
    if (!c) return Promise.resolve(false);

    const finalize = () => {
      const running = c.state === "running";
      if (running) {
        if (autoplayBlocked) {
          lastAutoplayUnlockAt = Date.now();
        }
        autoplayBlocked = false;
        removeUnlockListeners();
        notifyAutoplayChange();
        if (!muted && volume > 0 && (!activeTrack || activeTrack.stopping)) {
          startDesiredState(0.35);
        }
      } else {
        autoplayBlocked = !muted && !isFileProtocol();
        notifyAutoplayChange();
      }
      return running;
    };

    if (c.state === "running") {
      return Promise.resolve(finalize());
    }
    try {
      return c.resume().then(finalize).catch(() => finalize());
    } catch (_) {
      return Promise.resolve(finalize());
    }
  }

  function onUnlockGesture(e) {
    const targetEl = (e && e.target)
      ? (e.target.nodeType === 1 ? e.target : (e.target.parentElement || null))
      : null;
    if (targetEl && targetEl.closest && targetEl.closest("#menuSoundToggleBtn")) {
      return;
    }
    unlockAndResume();
  }

  function onBackground() {
    saveAmbientClockIfActive();
    stopScheduler();
  }

  function onForeground() {
    if (typeof document !== "undefined" && document.hidden) return;
    const c = ensureGraph();
    if (!unlocked || muted || volume <= 0) return;
    if (c && c.state !== "running" && c.state !== "closed") {
      c.resume().then(() => {
        autoplayBlocked = c.state !== "running";
        if (autoplayBlocked) attachUnlockListeners();
        notifyAutoplayChange();
      }).catch(() => {
        attachUnlockListeners();
      });
    }
    if (!activeTrack || activeTrack.stopping) {
      startDesiredState(0.9);
    } else if (activeTrack.state === "ambient" && ambientResume && (ambientResume.duration - ambientResume.offset) < RESUME_MIN_REMAINING_SEC) {
      ambientResume = null;
      const nextId = drawNextFromBag("ambient");
      crossfadeToTrack(nextId, "ambient", {
        fadeOutSec: 1.2,
        fadeInSec: 1.2,
        staggerSec: 0,
        startOffset: 0,
        curveMode: "equal",
        isPlaylistAdvance: true
      });
    }
    startScheduler();
  }

  function toggle() {
    muted = !muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch (_) {}
    if (!muted) {
      unlockAndResume();
    } else {
      autoplayBlocked = false;
      notifyAutoplayChange();
    }
    ensureGraph();
    applyMusicVolume(0.12);
    if (!muted && volume > 0 && unlocked && ctx && ctx.state === "running" && activeTrack && !activeTrack.stopping && activeTrack.state !== desiredState) {
      startDesiredState(0.9);
    }
    return muted;
  }

  function setVolume(v01) {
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
    ensureGraph();
    applyMusicVolume(0.05);
    if (unlocked && !muted && volume > 0 && (!activeTrack || activeTrack.stopping || activeTrack.state !== desiredState)) {
      startDesiredState(0.9);
    }
    return volume;
  }

  function getDebugStats() {
    const nextSwitchCtxTime = (activeTrack && !activeTrack.stopping && !activeTrack.loop && Number.isFinite(activeTrack.endCtxTime))
      ? activeTrack.endCtxTime
      : null;
    return {
      state: desiredState,
      desiredState: desiredState,
      currentTrack: activeTrack ? activeTrack.id : null,
      activeTrackId: activeTrack ? activeTrack.id : null,
      activeTrackLoop: activeTrack ? !!activeTrack.loop : false,
      autoplayBlocked: autoplayBlocked,
      muted: muted,
      ctxState: ctx ? ctx.state : "none",
      activeVoiceCount: activeVoices.size,
      liveTrackCount: liveTracks.length,
      liveTrackIds: liveTracks.map((t) => t.id),
      bagRemaining: (bags[desiredState] || []).length,
      nextSwitchCtxTime: nextSwitchCtxTime,
      startedAt: activeTrack ? activeTrack.startedAt : null,
      transitionCount: transitionCount,
      pendingDebounce: false,
      ambientResumeOffset: ambientResume ? ambientResume.offset : 0
    };
  }

  function attachUnlockListeners() {
    if (unlockListenersAttached || typeof document === "undefined") return;
    unlockListenersAttached = true;
    document.addEventListener("pointerdown", onUnlockGesture, { capture: true, passive: true });
    document.addEventListener("pointerup", onUnlockGesture, { capture: true, passive: true });
    document.addEventListener("mousedown", onUnlockGesture, { capture: true, passive: true });
    document.addEventListener("touchstart", onUnlockGesture, { capture: true, passive: true });
    document.addEventListener("touchend", onUnlockGesture, { capture: true, passive: true });
    document.addEventListener("click", onUnlockGesture, { capture: true, passive: true });
    document.addEventListener("keydown", onUnlockGesture, { capture: true });
  }

  function init() {
    if (initialized) return;
    initialized = true;

    bootAmbientTrackId = drawNextFromBag("ambient");
    attachUnlockListeners();

    if (typeof window !== "undefined") {
      window.addEventListener("pagehide", onBackground);
    }
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) onBackground();
        else onForeground();
      });
    }

    if (!isFileProtocol() && !muted) {
      // Pre-decode initial ambient buffer immediately during landing page boot so playback starts with zero lag
      const c = ensureGraph();
      loadBuffer(bootAmbientTrackId);
      if (c) {
        let probeSettled = false;
        const resolveProbe = () => {
          if (probeSettled) return;
          probeSettled = true;
          if (c.state === "running") {
            unlocked = true;
            autoplayBlocked = false;
            removeUnlockListeners();
            notifyAutoplayChange();
            if (!muted && volume > 0 && !activeTrack) {
              startDesiredState(0.35);
            }
          } else {
            autoplayBlocked = !muted && !isFileProtocol();
            notifyAutoplayChange();
          }
        };
        if (c.state === "running") {
          resolveProbe();
        } else {
          try {
            c.resume().then(resolveProbe).catch(resolveProbe);
          } catch (_) {}
          setTimeout(resolveProbe, 150);
        }
      } else {
        autoplayBlocked = !muted && !isFileProtocol();
        notifyAutoplayChange();
      }
    }
  }

  return {
    get muted() {
      return muted;
    },
    get volume() {
      return volume;
    },
    get state() {
      return desiredState;
    },
    get isPlaying() {
      return !!(activeTrack && !activeTrack.stopping && !muted && volume > 0 && ctx && ctx.state === "running");
    },
    get activeTrackId() {
      return activeTrack ? activeTrack.id : null;
    },
    get manifest() {
      return MANIFEST;
    },
    isAutoplayBlocked() {
      return !!autoplayBlocked;
    },
    wasJustUnlocked(withinMs) {
      return lastAutoplayUnlockAt > 0 && (Date.now() - lastAutoplayUnlockAt) < (withinMs || 600);
    },
    setAutoplayListener(fn) {
      autoplayListener = typeof fn === "function" ? fn : null;
    },
    unlockAndResume,
    prewarmState,
    hasStinger,
    canPlayStinger,
    debugSeekNearEnd,
    getDebugStats,
    init,
    setState,
    playStinger,
    duck,
    toggle,
    setVolume,
    onBackground,
    onForeground
  };
})();
