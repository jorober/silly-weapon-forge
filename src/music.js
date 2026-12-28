/* ============================================================================
   SILLY WEAPON FORGE v3 - ADAPTIVE WEB AUDIO SOUNDTRACK ENGINE
   Two-gear late-90s console soundtrack (Forge chill <-> Arena bass-funk).
   Shares the single AudioContext owned by SFX so iOS Safari unlocks cleanly.
   Smooth dipped perceptual crossfades, ambient dwell debounce, and live rescue.
   ============================================================================ */

const Music = (() => {
  const MUTE_KEY = "silly_weapon_forge_music_muted";
  const VOL_KEY = "silly_weapon_forge_music_vol";
  const AUDIO_BASE = "assets/audio/";
  const MANIFEST = {
    forge: ["forge_01", "forge_02", "forge_03"],
    shop: ["shop_01"],
    arena: ["arena_01"],
    victory: ["victory_01"],
    stingers: {
      battle: "stinger_battle",
      shop: "stinger_shop",
      fusion: "stinger_fusion"
    }
  };

  const AMBIENT_DEBOUNCE_MS = 320;
  const FADE_CURVE_STEPS = 16;
  const FADE_EXPONENT = 2.2;
  const FORGE_FADE_OUT_SEC = 3.2;
  const FORGE_STAGGER_SEC = 1.2;
  const FORGE_FADE_IN_SEC = 2.6;
  const FORGE_PREFETCH_LEAD_SEC = 12.0;

  let muted = false;
  let volume = 0.72;
  try {
    muted = localStorage.getItem(MUTE_KEY) === "1";
    const savedVol = parseFloat(localStorage.getItem(VOL_KEY));
    if (!Number.isNaN(savedVol)) volume = Math.max(0, Math.min(1, savedVol));
  } catch (_) {}

  let ext = ".webm";
  try {
    if (typeof document !== "undefined") {
      const probe = document.createElement("audio");
      const canOpus = probe.canPlayType('audio/webm; codecs="opus"');
      ext = canOpus ? ".webm" : ".m4a";
    }
  } catch (_) {
    ext = ".m4a";
  }

  let ctx = null;
  let musicVolGain = null;
  let musicDuckGain = null;
  let volEnv = { startVal: 0.72 * 0.72, endVal: 0.72 * 0.72, startTime: 0, endTime: 0 };
  let duckEnv = { startVal: 1.0, endVal: 1.0, startTime: 0, endTime: 0 };

  let unlocked = false;
  let desiredState = "forge";
  let activeTrack = null; // { id, state, src, gain, startedAt, startOffset, duration, loop, env, stopTimer }
  const liveTracks = [];
  let forgeTrackIndex = 0;
  let forgeResumeOffset = 0;
  let forgeResumeTrackId = MANIFEST.forge[0] || null;
  let shopResumeOffset = 0;
  let transitionSeq = 0;
  let initialized = false;
  let prefetchedSecondary = false;
  let playlistTimer = null;
  let prefetchTimer = null;
  let stateDebounceTimer = null;
  let duckTimer = null;
  let duckToken = 0;
  let duckCurrentTarget = 1.0;
  let duckUntilMs = 0;

  const bufferCache = new Map();
  const inFlight = new Map();

  function isFileProtocol() {
    try {
      return typeof location !== "undefined" && location.protocol === "file:";
    } catch (_) {
      return false;
    }
  }

  function isAmbientState(s) {
    return s === "forge" || s === "shop";
  }

  function targetVolLinear() {
    return (muted || volume <= 0) ? 0 : (volume * volume);
  }

  function evalLinearEnv(env, now) {
    if (!env) return 1.0;
    if (now <= env.startTime) return env.startVal;
    if (now >= env.endTime) return env.endVal;
    const u = (now - env.startTime) / Math.max(0.0001, env.endTime - env.startTime);
    return env.startVal + (env.endVal - env.startVal) * u;
  }

  function getTrackGainAt(env, now) {
    if (!env) return 1.0;
    if (now <= env.startTime) return env.startVal;
    if (now >= env.endTime) return env.endVal;
    const u = (now - env.startTime) / Math.max(0.0001, env.endTime - env.startTime);
    const exp = env.exp || FADE_EXPONENT;
    if (env.endVal >= env.startVal) {
      return env.startVal + (env.endVal - env.startVal) * Math.pow(u, exp);
    }
    return env.endVal + (env.startVal - env.endVal) * Math.pow(1 - u, exp);
  }

  function schedulePerceptualFade(gainParam, env, now, targetVal, durationSec, delaySec) {
    if (!gainParam || !env) return;
    const cur = Math.max(0.0001, Math.min(1.0, getTrackGainAt(env, now)));
    const target = Math.max(0.0001, Math.min(1.0, targetVal));
    const d = Math.max(0.02, durationSec || 0.5);
    const delay = Math.max(0, delaySec || 0);
    const t0 = now + delay;
    const t1 = t0 + d;
    const exp = FADE_EXPONENT;
    const rising = target >= cur;

    try {
      gainParam.cancelScheduledValues(now);
      gainParam.setValueAtTime(cur, now);
      if (delay > 0) {
        gainParam.setValueAtTime(cur, t0);
      }
      for (let s = 1; s <= FADE_CURVE_STEPS; s++) {
        const u = s / FADE_CURVE_STEPS;
        const val = rising
          ? (cur + (target - cur) * Math.pow(u, exp))
          : (target + (cur - target) * Math.pow(1 - u, exp));
        gainParam.linearRampToValueAtTime(Math.max(0.0001, Math.min(1.0, val)), t0 + u * d);
      }
    } catch (_) {
      try {
        gainParam.cancelScheduledValues(now);
        gainParam.setValueAtTime(cur, now);
        gainParam.linearRampToValueAtTime(target, t1);
      } catch (__) {
        gainParam.value = target;
      }
    }

    env.startVal = cur;
    env.endVal = target;
    env.startTime = t0;
    env.endTime = t1;
    env.exp = exp;
  }

  function ensureGraph() {
    if (typeof SFX === "undefined" || !SFX.getContext) return null;
    const c = SFX.getContext();
    if (!c) return null;
    if (ctx !== c || !musicVolGain || !musicDuckGain) {
      ctx = c;
      const vLin = targetVolLinear();
      musicVolGain = ctx.createGain();
      musicVolGain.gain.value = vLin;
      volEnv = { startVal: vLin, endVal: vLin, startTime: ctx.currentTime, endTime: ctx.currentTime };
      const master = SFX.getMasterBus ? SFX.getMasterBus() : ctx.destination;
      musicVolGain.connect(master || ctx.destination);

      musicDuckGain = ctx.createGain();
      musicDuckGain.gain.value = 1.0;
      duckEnv = { startVal: 1.0, endVal: 1.0, startTime: ctx.currentTime, endTime: ctx.currentTime };
      musicDuckGain.connect(musicVolGain);
    }
    return ctx;
  }

  function applyMusicVolume(fadeSec) {
    if (!ctx || !musicVolGain) return;
    const now = ctx.currentTime;
    const cur = Math.max(0, Math.min(1, evalLinearEnv(volEnv, now)));
    const g = targetVolLinear();
    const d = Math.max(0.02, fadeSec || 0.08);
    try {
      musicVolGain.gain.cancelScheduledValues(now);
      musicVolGain.gain.setValueAtTime(cur, now);
      musicVolGain.gain.linearRampToValueAtTime(g, now + d);
    } catch (_) {
      musicVolGain.gain.value = g;
    }
    volEnv.startVal = cur;
    volEnv.endVal = g;
    volEnv.startTime = now;
    volEnv.endTime = now + d;
  }

  function clearPlaylistTimers() {
    if (playlistTimer) {
      clearTimeout(playlistTimer);
      playlistTimer = null;
    }
    if (prefetchTimer) {
      clearTimeout(prefetchTimer);
      prefetchTimer = null;
    }
  }

  function clearDebounceTimer() {
    if (stateDebounceTimer) {
      clearTimeout(stateDebounceTimer);
      stateDebounceTimer = null;
    }
  }

  function loadBuffer(trackId) {
    if (!trackId || isFileProtocol()) return Promise.resolve(null);
    if (bufferCache.has(trackId)) return Promise.resolve(bufferCache.get(trackId));
    if (inFlight.has(trackId)) return inFlight.get(trackId);

    const c = ensureGraph();
    if (!c) return Promise.resolve(null);

    const url = AUDIO_BASE + trackId + ext;
    const p = fetch(url)
      .then((res) => {
        if (!res || !res.ok) return null;
        return res.arrayBuffer();
      })
      .then((arr) => {
        if (!arr) return null;
        return new Promise((resolve) => {
          try {
            const ret = c.decodeAudioData(
              arr,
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
      .then((buf) => {
        inFlight.delete(trackId);
        if (buf) bufferCache.set(trackId, buf);
        return buf || null;
      })
      .catch(() => {
        inFlight.delete(trackId);
        return null;
      });

    inFlight.set(trackId, p);
    return p;
  }

  function saveTrackClockIfActive(track) {
    if (!track || !ctx || !(track.duration > 0)) return;
    const elapsed = Math.max(0, ctx.currentTime - track.startedAt);
    const pos = (track.startOffset + elapsed) % track.duration;
    if (track.state === "forge") {
      forgeResumeOffset = pos;
      forgeResumeTrackId = track.id;
    } else if (track.state === "shop") {
      shopResumeOffset = pos;
    }
  }

  function saveForgeClockIfActive() {
    saveTrackClockIfActive(activeTrack);
  }

  function disposeTrack(track) {
    if (!track) return;
    if (track.stopTimer) {
      clearTimeout(track.stopTimer);
      track.stopTimer = null;
    }
    const idx = liveTracks.indexOf(track);
    if (idx !== -1) liveTracks.splice(idx, 1);
    try { track.src.stop(); } catch (_) {}
    try { track.src.disconnect(); } catch (_) {}
    try { track.gain.disconnect(); } catch (_) {}
    if (activeTrack === track) activeTrack = null;
  }

  function fadeOutTrack(track, fadeSec) {
    if (!track || !ctx) return;
    if (track.stopTimer) {
      clearTimeout(track.stopTimer);
      track.stopTimer = null;
    }
    const d = Math.max(0.05, fadeSec || 0.8);
    schedulePerceptualFade(track.gain.gain, track.env, ctx.currentTime, 0.0001, d, 0);
    track.stopTimer = setTimeout(() => {
      disposeTrack(track);
    }, Math.ceil((d + 0.18) * 1000));
  }

  function pickNextForgeIndex() {
    const list = MANIFEST.forge;
    if (list.length <= 1) return 0;
    return (forgeTrackIndex + 1) % list.length;
  }

  function scheduleForgePlaylistTimers(track) {
    clearPlaylistTimers();
    if (!track || track.state !== "forge" || MANIFEST.forge.length <= 1) return;
    const now = ctx ? ctx.currentTime : 0;
    const leadWait = Math.max(0, track.startedAt - now);
    const elapsed = Math.max(0, now - track.startedAt);
    const pos = track.duration > 0 ? ((track.startOffset + elapsed) % track.duration) : 0;
    const remaining = Math.max(0, track.duration - pos) + leadWait;
    const nextIdx = pickNextForgeIndex();
    const nextId = MANIFEST.forge[nextIdx];

    const prefetchMs = Math.max(100, (remaining - FORGE_PREFETCH_LEAD_SEC) * 1000);
    prefetchTimer = setTimeout(() => {
      if (activeTrack === track && desiredState === "forge") {
        loadBuffer(nextId);
      }
    }, prefetchMs);

    const crossfadeMs = Math.max(200, (remaining - FORGE_FADE_OUT_SEC) * 1000);
    playlistTimer = setTimeout(() => {
      if (activeTrack === track && desiredState === "forge" && !muted && volume > 0) {
        forgeTrackIndex = nextIdx;
        forgeResumeOffset = 0;
        forgeResumeTrackId = nextId;
        crossfadeToTrack(nextId, "forge", {
          fadeOutSec: FORGE_FADE_OUT_SEC,
          fadeInSec: FORGE_FADE_IN_SEC,
          staggerSec: FORGE_STAGGER_SEC,
          startOffset: 0,
          isPlaylistAdvance: true
        });
      }
    }, crossfadeMs);
  }

  function prefetchSecondaryAssets() {
    if (prefetchedSecondary || isFileProtocol()) return;
    prefetchedSecondary = true;
    setTimeout(() => {
      if (!unlocked || muted || volume <= 0) return;
      if (MANIFEST.shop && MANIFEST.shop[0]) loadBuffer(MANIFEST.shop[0]);
      if (MANIFEST.arena[0]) loadBuffer(MANIFEST.arena[0]);
      if (MANIFEST.victory && MANIFEST.victory[0]) loadBuffer(MANIFEST.victory[0]);
      Object.keys(MANIFEST.stingers).forEach((k) => {
        if (MANIFEST.stingers[k]) loadBuffer(MANIFEST.stingers[k]);
      });
    }, 300);
  }

  function findLiveTrack(trackId, targetState) {
    for (let i = liveTracks.length - 1; i >= 0; i--) {
      const t = liveTracks[i];
      if (t && t.id === trackId && t.state === targetState) return t;
    }
    return null;
  }

  function fadeOutOtherTracks(keepTrack, fadeOutSec) {
    const snapshot = liveTracks.slice();
    for (let i = 0; i < snapshot.length; i++) {
      const t = snapshot[i];
      if (t && t !== keepTrack) {
        fadeOutTrack(t, fadeOutSec);
      }
    }
  }

  function crossfadeToTrack(trackId, targetState, opts) {
    if (!trackId || !unlocked || muted || volume <= 0) return Promise.resolve(false);
    const c = ensureGraph();
    if (!c) return Promise.resolve(false);
    if (c.state === "suspended") {
      c.resume().catch(() => {});
    }

    const o = opts || {};
    const fadeOutSec = o.fadeOutSec != null ? o.fadeOutSec : 1.4;
    const fadeInSec = o.fadeInSec != null ? o.fadeInSec : 1.4;
    const staggerSec = o.staggerSec != null ? o.staggerSec : 0.3;
    const startOffset = o.startOffset || 0;
    const isPlaylistAdvance = !!o.isPlaylistAdvance;

    const seq = ++transitionSeq;

    // Mid-fade rescue: if the exact track is already live (e.g. fading out after a rapid flip),
    // smoothly fade it back up instead of spawning a duplicate node!
    const existing = findLiveTrack(trackId, targetState);
    if (existing) {
      if (activeTrack && activeTrack !== existing && !isPlaylistAdvance) {
        saveTrackClockIfActive(activeTrack);
      }
      clearPlaylistTimers();
      if (existing.stopTimer) {
        clearTimeout(existing.stopTimer);
        existing.stopTimer = null;
      }
      activeTrack = existing;
      schedulePerceptualFade(existing.gain.gain, existing.env, c.currentTime, 1.0, fadeInSec, 0);
      fadeOutOtherTracks(existing, fadeOutSec);
      if (targetState === "forge") {
        scheduleForgePlaylistTimers(existing);
      }
      prefetchSecondaryAssets();
      return Promise.resolve(true);
    }

    return loadBuffer(trackId).then((buf) => {
      if (!buf || seq !== transitionSeq || desiredState !== targetState || muted || volume <= 0) {
        return false;
      }

      // Guard again in case a live node exists when decode finishes
      const lateExisting = findLiveTrack(trackId, targetState);
      if (lateExisting) {
        if (activeTrack && activeTrack !== lateExisting && !isPlaylistAdvance) {
          saveTrackClockIfActive(activeTrack);
        }
        clearPlaylistTimers();
        if (lateExisting.stopTimer) {
          clearTimeout(lateExisting.stopTimer);
          lateExisting.stopTimer = null;
        }
        activeTrack = lateExisting;
        schedulePerceptualFade(lateExisting.gain.gain, lateExisting.env, c.currentTime, 1.0, fadeInSec, 0);
        fadeOutOtherTracks(lateExisting, fadeOutSec);
        if (targetState === "forge") {
          scheduleForgePlaylistTimers(lateExisting);
        }
        prefetchSecondaryAssets();
        return true;
      }

      if (activeTrack && !isPlaylistAdvance) {
        saveTrackClockIfActive(activeTrack);
      }
      clearPlaylistTimers();

      const offset = (startOffset && buf.duration > 0)
        ? (Math.max(0, startOffset) % buf.duration)
        : 0;
      // Keep Forge tracks looping as a safety net against throttled timers
      const shouldLoop = (targetState === "arena") || (targetState === "shop") || (targetState === "forge");
      const now = c.currentTime;
      const startAt = now + Math.max(0, staggerSec);

      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = shouldLoop;
      if (shouldLoop) {
        src.loopStart = 0;
        src.loopEnd = buf.duration;
      }

      const gain = c.createGain();
      const env = {
        startVal: 0.0001,
        endVal: 0.0001,
        startTime: now,
        endTime: now,
        exp: FADE_EXPONENT
      };
      gain.gain.value = 0.0001;
      src.connect(gain);
      gain.connect(musicDuckGain);

      try {
        src.start(startAt, offset);
      } catch (_) {
        try {
          src.disconnect();
          gain.disconnect();
        } catch (__) {}
        return false;
      }

      if (fadeInSec > 0.03) {
        schedulePerceptualFade(gain.gain, env, now, 1.0, fadeInSec, Math.max(0, staggerSec));
      } else {
        gain.gain.setValueAtTime(1.0, startAt);
        env.startVal = 1.0;
        env.endVal = 1.0;
        env.startTime = startAt;
        env.endTime = startAt;
      }

      const nextTrack = {
        id: trackId,
        state: targetState,
        src: src,
        gain: gain,
        startedAt: startAt,
        startOffset: offset,
        duration: buf.duration,
        loop: shouldLoop,
        env: env,
        stopTimer: null
      };
      liveTracks.push(nextTrack);
      activeTrack = nextTrack;

      fadeOutOtherTracks(nextTrack, fadeOutSec);

      if (targetState === "forge") {
        scheduleForgePlaylistTimers(nextTrack);
      }

      prefetchSecondaryAssets();
      return true;
    });
  }

  function startDesiredState(fadeInSec) {
    if (!unlocked || muted || volume <= 0) return;
    const fIn = fadeInSec == null ? 1.2 : fadeInSec;
    if (desiredState === "arena") {
      const id = MANIFEST.arena[0];
      if (!id) return;
      if (activeTrack && activeTrack.id === id && activeTrack.state === "arena") return;
      crossfadeToTrack(id, "arena", { fadeOutSec: 0.85, fadeInSec: fIn, staggerSec: 0, startOffset: 0 });
    } else if (desiredState === "shop") {
      const id = MANIFEST.shop && MANIFEST.shop[0];
      if (!id) return;
      if (activeTrack && activeTrack.id === id && activeTrack.state === "shop") return;
      crossfadeToTrack(id, "shop", { fadeOutSec: 1.4, fadeInSec: fIn, staggerSec: 0, startOffset: shopResumeOffset });
    } else if (desiredState === "victory") {
      const id = MANIFEST.victory && MANIFEST.victory[0];
      if (!id) return;
      if (activeTrack && activeTrack.id === id && activeTrack.state === "victory") return;
      crossfadeToTrack(id, "victory", { fadeOutSec: 1.1, fadeInSec: fIn, staggerSec: 0, startOffset: 0 });
    } else {
      const id = forgeResumeTrackId || MANIFEST.forge[forgeTrackIndex] || MANIFEST.forge[0];
      if (!id) return;
      if (activeTrack && activeTrack.id === id && activeTrack.state === "forge") return;
      crossfadeToTrack(id, "forge", { fadeOutSec: 1.4, fadeInSec: fIn, staggerSec: 0, startOffset: forgeResumeOffset });
    }
  }

  function applyStateTransition(target, prev) {
    if (!unlocked || muted || volume <= 0) return;
    if (target === "arena") {
      if (MANIFEST.stingers.battle) {
        playStinger("battle", 0);
      }
      const id = MANIFEST.arena[0];
      if (id) {
        crossfadeToTrack(id, "arena", {
          fadeOutSec: 0.85,
          fadeInSec: 1.1,
          staggerSec: 0.35,
          startOffset: 0
        });
      }
    } else if (target === "shop") {
      const id = MANIFEST.shop && MANIFEST.shop[0];
      const fromUrgent = prev === "arena" || prev === "victory";
      if (id) {
        crossfadeToTrack(id, "shop", {
          fadeOutSec: 1.4,
          fadeInSec: fromUrgent ? 1.6 : 1.4,
          staggerSec: fromUrgent ? 0.35 : 0.30,
          startOffset: shopResumeOffset
        });
      }
    } else if (target === "victory") {
      const id = MANIFEST.victory && MANIFEST.victory[0];
      if (id) {
        crossfadeToTrack(id, "victory", {
          fadeOutSec: 1.1,
          fadeInSec: 0.9,
          staggerSec: 0.25,
          startOffset: 0
        });
      }
    } else {
      const id = forgeResumeTrackId || MANIFEST.forge[forgeTrackIndex] || MANIFEST.forge[0];
      const fromUrgent = prev === "arena" || prev === "victory";
      if (id) {
        crossfadeToTrack(id, "forge", {
          fadeOutSec: 1.4,
          fadeInSec: fromUrgent ? 1.6 : 1.4,
          staggerSec: fromUrgent ? 0.35 : 0.30,
          startOffset: forgeResumeOffset
        });
      }
    }
  }

  function setState(nextState) {
    const target = (nextState === "arena" || nextState === "victory" || nextState === "shop") ? nextState : "forge";
    if (target === desiredState) return;
    const prev = desiredState;
    desiredState = target;
    clearDebounceTimer();

    if (!unlocked || muted || volume <= 0) return;

    if (isAmbientState(prev) && isAmbientState(target)) {
      if (activeTrack && activeTrack.state === target) {
        return;
      }
      stateDebounceTimer = setTimeout(() => {
        stateDebounceTimer = null;
        if (desiredState !== target || !unlocked || muted || volume <= 0) return;
        if (activeTrack && activeTrack.state === target) return;
        applyStateTransition(target, activeTrack ? activeTrack.state : prev);
      }, AMBIENT_DEBOUNCE_MS);
      return;
    }

    applyStateTransition(target, prev);
  }

  function duck(db, holdMs, releaseMs, attackMs) {
    if (!ctx || !musicDuckGain || muted || volume <= 0) return;
    const dB = db == null ? -6 : db;
    if (dB >= 0) return;
    const hold = holdMs == null ? 300 : Math.max(40, holdMs);
    const relSec = Math.max(0.15, (releaseMs == null ? 500 : releaseMs) / 1000);
    const lin = Math.max(0.05, Math.min(1.0, Math.pow(10, dB / 20)));
    const nowMs = Date.now();
    const candidateUntil = nowMs + hold;

    if (candidateUntil > duckUntilMs) duckUntilMs = candidateUntil;
    if (lin < duckCurrentTarget || nowMs >= duckUntilMs - hold) {
      duckCurrentTarget = Math.min(duckCurrentTarget, lin);
    }

    const token = ++duckToken;
    const now = ctx.currentTime;
    const cur = Math.max(0.05, Math.min(1.0, evalLinearEnv(duckEnv, now)));
    const atkSec = Math.max(0.006, Math.min(0.12, (attackMs == null ? 15 : attackMs) / 1000));
    try {
      musicDuckGain.gain.cancelScheduledValues(now);
      musicDuckGain.gain.setValueAtTime(cur, now);
      musicDuckGain.gain.linearRampToValueAtTime(duckCurrentTarget, now + atkSec);
    } catch (_) {
      musicDuckGain.gain.value = duckCurrentTarget;
    }
    duckEnv.startVal = cur;
    duckEnv.endVal = duckCurrentTarget;
    duckEnv.startTime = now;
    duckEnv.endTime = now + atkSec;

    if (duckTimer) clearTimeout(duckTimer);
    const waitMs = Math.max(40, duckUntilMs - Date.now());
    duckTimer = setTimeout(() => {
      if (token !== duckToken || !ctx || !musicDuckGain) return;
      duckCurrentTarget = 1.0;
      duckUntilMs = 0;
      const t = ctx.currentTime;
      const curRel = Math.max(0.05, Math.min(1.0, evalLinearEnv(duckEnv, t)));
      try {
        musicDuckGain.gain.cancelScheduledValues(t);
        musicDuckGain.gain.setValueAtTime(curRel, t);
        musicDuckGain.gain.linearRampToValueAtTime(1.0, t + relSec);
      } catch (_) {
        musicDuckGain.gain.value = 1.0;
      }
      duckEnv.startVal = curRel;
      duckEnv.endVal = 1.0;
      duckEnv.startTime = t;
      duckEnv.endTime = t + relSec;
    }, waitMs);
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
      g.gain.value = 0.9;
      src.connect(g);
      g.connect(musicVolGain);

      const dbVal = duckDb == null ? -6 : duckDb;
      if (dbVal < 0) {
        const holdMs = Math.min(2200, Math.max(250, Math.round(buf.duration * 1000)));
        duck(dbVal, holdMs, 500);
      }

      try {
        src.start(now);
      } catch (_) {
        try {
          src.disconnect();
          g.disconnect();
        } catch (__) {}
        return false;
      }
      src.onended = () => {
        try {
          src.disconnect();
          g.disconnect();
        } catch (_) {}
      };
      return true;
    });
  }

  function unlockAndStart() {
    const c = (typeof SFX !== "undefined" && SFX.unlockAudio) ? SFX.unlockAudio() : ensureGraph();
    if (c) ensureGraph();
    unlocked = true;
    if (!muted && volume > 0 && !activeTrack) {
      startDesiredState(1.2);
    }
  }

  function onForeground() {
    if (!unlocked || muted || volume <= 0) return;
    if (typeof document !== "undefined" && document.hidden) return;
    const c = ensureGraph();
    if (c && c.state === "suspended") {
      c.resume().catch(() => {});
    }
    if (!activeTrack) {
      startDesiredState(1.2);
    } else if (activeTrack.state === "forge" && MANIFEST.forge.length > 1) {
      scheduleForgePlaylistTimers(activeTrack);
    }
  }

  function toggle() {
    muted = !muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch (_) {}
    if (!unlocked) {
      unlockAndStart();
    }
    ensureGraph();
    applyMusicVolume(0.12);
    if (!muted && volume > 0 && (!activeTrack || activeTrack.state !== desiredState)) {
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
    if (unlocked && !muted && volume > 0 && (!activeTrack || activeTrack.state !== desiredState)) {
      startDesiredState(0.9);
    }
    return volume;
  }

  function getDebugStats() {
    return {
      desiredState: desiredState,
      activeTrackId: activeTrack ? activeTrack.id : null,
      liveTrackCount: liveTracks.length,
      liveTrackIds: liveTracks.map((t) => t.id),
      pendingDebounce: !!stateDebounceTimer,
      forgeResumeOffset: forgeResumeOffset,
      shopResumeOffset: shopResumeOffset
    };
  }

  function onFirstGesture() {
    unlockAndStart();
    if (ctx && ctx.state === "running") {
      try {
        window.removeEventListener("pointerdown", onFirstGesture, true);
        window.removeEventListener("keydown", onFirstGesture, true);
      } catch (_) {}
    }
  }

  function init() {
    if (initialized) return;
    initialized = true;
    if (typeof window !== "undefined") {
      window.addEventListener("pointerdown", onFirstGesture, { capture: true, passive: true });
      window.addEventListener("keydown", onFirstGesture, { capture: true });
      window.addEventListener("pagehide", () => {
        saveForgeClockIfActive();
        clearPlaylistTimers();
        clearDebounceTimer();
      });
    }
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          saveForgeClockIfActive();
          clearPlaylistTimers();
          clearDebounceTimer();
        } else {
          onForeground();
        }
      });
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
      return !!(activeTrack && !muted && volume > 0 && ctx && ctx.state === "running");
    },
    get activeTrackId() {
      return activeTrack ? activeTrack.id : null;
    },
    get manifest() {
      return MANIFEST;
    },
    getDebugStats,
    init,
    setState,
    playStinger,
    duck,
    toggle,
    setVolume,
    onForeground
  };
})();
