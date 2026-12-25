/* ============================================================================
   SILLY WEAPON FORGE v3 - ADAPTIVE WEB AUDIO SOUNDTRACK ENGINE
   Two-gear late-90s console soundtrack (Forge chill <-> Arena bass-funk).
   Shares the single AudioContext owned by SFX so iOS Safari unlocks cleanly.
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
  let unlocked = false;
  let desiredState = "forge";
  let activeTrack = null; // { id, state, src, gain, startedAt, startOffset, duration, loop }
  let forgeTrackIndex = 0;
  let forgeResumeOffset = 0;
  let forgeResumeTrackId = MANIFEST.forge[0] || null;
  let transitionSeq = 0;
  let initialized = false;
  let prefetchedSecondary = false;
  let playlistTimer = null;
  let prefetchTimer = null;
  let duckTimer = null;
  let duckToken = 0;
  let duckCurrentTarget = 1.0;
  let duckUntilMs = 0;

  const bufferCache = new Map();
  const inFlight = new Map();

  // Equal-power fade curves (32 samples)
  const FADE_IN_CURVE = new Float32Array(32);
  const FADE_OUT_CURVE = new Float32Array(32);
  for (let i = 0; i < 32; i++) {
    const t = i / 31;
    FADE_IN_CURVE[i] = Math.sin(t * Math.PI * 0.5);
    FADE_OUT_CURVE[i] = Math.cos(t * Math.PI * 0.5);
  }

  function isFileProtocol() {
    try {
      return typeof location !== "undefined" && location.protocol === "file:";
    } catch (_) {
      return false;
    }
  }

  function targetVolLinear() {
    return (muted || volume <= 0) ? 0 : (volume * volume);
  }

  function ensureGraph() {
    if (typeof SFX === "undefined" || !SFX.getContext) return null;
    const c = SFX.getContext();
    if (!c) return null;
    if (ctx !== c || !musicVolGain || !musicDuckGain) {
      ctx = c;
      musicVolGain = ctx.createGain();
      musicVolGain.gain.value = targetVolLinear();
      const master = SFX.getMasterBus ? SFX.getMasterBus() : ctx.destination;
      musicVolGain.connect(master || ctx.destination);

      musicDuckGain = ctx.createGain();
      musicDuckGain.gain.value = 1.0;
      musicDuckGain.connect(musicVolGain);
    }
    return ctx;
  }

  function applyMusicVolume(fadeSec) {
    if (!ctx || !musicVolGain) return;
    const now = ctx.currentTime;
    const g = targetVolLinear();
    try {
      musicVolGain.gain.cancelScheduledValues(now);
      if (fadeSec && fadeSec > 0) {
        musicVolGain.gain.setValueAtTime(musicVolGain.gain.value, now);
        musicVolGain.gain.linearRampToValueAtTime(g, now + fadeSec);
      } else {
        musicVolGain.gain.setTargetAtTime(g, now, 0.015);
      }
    } catch (_) {
      musicVolGain.gain.value = g;
    }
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

  function evictUnusedForgeBuffers(keepIds) {
    const keep = new Set(keepIds || []);
    for (let i = 0; i < MANIFEST.forge.length; i++) {
      const id = MANIFEST.forge[i];
      if (!keep.has(id) && bufferCache.has(id)) {
        bufferCache.delete(id);
      }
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

  function applyFade(gainParam, now, durationSec, isIn) {
    if (!gainParam) return;
    const d = Math.max(0.02, durationSec || 0.5);
    const startVal = isIn ? 0.0001 : Math.max(0.0001, gainParam.value);
    const endVal = isIn ? 1.0 : 0.0001;
    try {
      gainParam.cancelScheduledValues(now);
      gainParam.setValueAtTime(startVal, now);
      if (isIn) {
        gainParam.setValueCurveAtTime(FADE_IN_CURVE, now, d);
      } else {
        const scaled = new Float32Array(FADE_OUT_CURVE.length);
        for (let i = 0; i < scaled.length; i++) {
          scaled[i] = FADE_OUT_CURVE[i] * startVal;
        }
        gainParam.setValueCurveAtTime(scaled, now, d);
      }
    } catch (_) {
      try {
        gainParam.setValueAtTime(startVal, now);
        gainParam.linearRampToValueAtTime(endVal, now + d);
      } catch (__) {
        gainParam.value = isIn ? 1.0 : 0.0;
      }
    }
  }

  function saveForgeClockIfActive() {
    if (activeTrack && activeTrack.state === "forge" && ctx && activeTrack.duration > 0) {
      const elapsed = Math.max(0, ctx.currentTime - activeTrack.startedAt);
      forgeResumeOffset = (activeTrack.startOffset + elapsed) % activeTrack.duration;
      forgeResumeTrackId = activeTrack.id;
    }
  }

  function stopTrackNode(track, fadeSec) {
    if (!track || !ctx) return;
    const d = Math.max(0.02, fadeSec || 0.08);
    const now = ctx.currentTime;
    try {
      applyFade(track.gain.gain, now, d, false);
      track.src.stop(now + d + 0.04);
    } catch (_) {
      try { track.src.stop(); } catch (__) {}
    }
    setTimeout(() => {
      try {
        track.src.disconnect();
        track.gain.disconnect();
      } catch (_) {}
    }, Math.ceil((d + 0.1) * 1000));
  }

  function pickNextForgeIndex() {
    const list = MANIFEST.forge;
    if (list.length <= 1) return 0;
    let next = (forgeTrackIndex + 1) % list.length;
    if (next === forgeTrackIndex) next = (forgeTrackIndex + 1) % list.length;
    return next;
  }

  function scheduleForgePlaylistTimers(track) {
    clearPlaylistTimers();
    if (!track || track.state !== "forge" || MANIFEST.forge.length <= 1) return;
    const fadeSec = 2.0;
    const elapsed = (ctx && track.startedAt != null) ? Math.max(0, ctx.currentTime - track.startedAt) : 0;
    const pos = track.duration > 0 ? ((track.startOffset + elapsed) % track.duration) : 0;
    const remaining = Math.max(0, track.duration - pos);
    const nextIdx = pickNextForgeIndex();
    const nextId = MANIFEST.forge[nextIdx];

    const prefetchMs = Math.max(100, (remaining - 10.0) * 1000);
    prefetchTimer = setTimeout(() => {
      if (activeTrack === track && desiredState === "forge") {
        loadBuffer(nextId);
      }
    }, prefetchMs);

    const crossfadeMs = Math.max(120, (remaining - fadeSec) * 1000);
    playlistTimer = setTimeout(() => {
      if (activeTrack === track && desiredState === "forge" && !muted && volume > 0) {
        forgeTrackIndex = nextIdx;
        forgeResumeOffset = 0;
        forgeResumeTrackId = nextId;
        crossfadeToTrack(nextId, "forge", fadeSec, 0, true);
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

  function crossfadeToTrack(trackId, targetState, fadeSec, startOffset, isPlaylistAdvance) {
    if (!trackId || !unlocked || muted || volume <= 0) return Promise.resolve(false);
    const c = ensureGraph();
    if (!c) return Promise.resolve(false);
    if (c.state === "suspended") {
      c.resume().catch(() => {});
    }

    const seq = ++transitionSeq;
    return loadBuffer(trackId).then((buf) => {
      if (!buf || seq !== transitionSeq || desiredState !== targetState || muted || volume <= 0) {
        return false;
      }

      const oldTrack = activeTrack;
      if (oldTrack && oldTrack.state === "forge" && !isPlaylistAdvance) {
        saveForgeClockIfActive();
      }
      clearPlaylistTimers();

      const offset = (startOffset && buf.duration > 0)
        ? (Math.max(0, startOffset) % buf.duration)
        : 0;
      const shouldLoop = (targetState === "arena") || (targetState === "shop") || (targetState === "forge" && MANIFEST.forge.length <= 1);
      const now = c.currentTime;

      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = shouldLoop;
      if (shouldLoop) {
        src.loopStart = 0;
        src.loopEnd = buf.duration;
      }

      const gain = c.createGain();
      gain.gain.value = fadeSec > 0.03 ? 0.0001 : 1.0;
      src.connect(gain);
      gain.connect(musicDuckGain);

      if (fadeSec > 0.03) {
        applyFade(gain.gain, now, fadeSec, true);
      } else {
        gain.gain.setValueAtTime(1.0, now);
      }

      try {
        src.start(now, offset);
      } catch (_) {
        try {
          src.disconnect();
          gain.disconnect();
        } catch (__) {}
        return false;
      }

      const nextTrack = {
        id: trackId,
        state: targetState,
        src: src,
        gain: gain,
        startedAt: now,
        startOffset: offset,
        duration: buf.duration,
        loop: shouldLoop
      };
      activeTrack = nextTrack;

      if (oldTrack) {
        stopTrackNode(oldTrack, fadeSec);
        if (targetState === "forge" && oldTrack.state === "forge") {
          setTimeout(() => {
            if (activeTrack === nextTrack) {
              evictUnusedForgeBuffers([trackId]);
            }
          }, Math.ceil((Math.max(0.1, fadeSec) + 0.25) * 1000));
        }
      } else if (targetState === "forge") {
        evictUnusedForgeBuffers([trackId]);
      }

      if (targetState === "forge") {
        scheduleForgePlaylistTimers(nextTrack);
      }

      prefetchSecondaryAssets();
      return true;
    });
  }

  function startDesiredState(fadeSec) {
    if (!unlocked || muted || volume <= 0) return;
    if (desiredState === "arena") {
      const id = MANIFEST.arena[0];
      if (!id) return;
      if (activeTrack && activeTrack.id === id && activeTrack.state === "arena") return;
      crossfadeToTrack(id, "arena", fadeSec == null ? 0.6 : fadeSec, 0, false);
    } else if (desiredState === "shop") {
      const id = MANIFEST.shop && MANIFEST.shop[0];
      if (!id) return;
      if (activeTrack && activeTrack.id === id && activeTrack.state === "shop") return;
      crossfadeToTrack(id, "shop", fadeSec == null ? 0.8 : fadeSec, 0, false);
    } else if (desiredState === "victory") {
      const id = MANIFEST.victory && MANIFEST.victory[0];
      if (!id) return;
      if (activeTrack && activeTrack.id === id && activeTrack.state === "victory") return;
      crossfadeToTrack(id, "victory", fadeSec == null ? 0.45 : fadeSec, 0, false);
    } else {
      const id = forgeResumeTrackId || MANIFEST.forge[forgeTrackIndex] || MANIFEST.forge[0];
      if (!id) return;
      if (activeTrack && activeTrack.id === id && activeTrack.state === "forge") return;
      crossfadeToTrack(id, "forge", fadeSec == null ? 0.6 : fadeSec, forgeResumeOffset, false);
    }
  }

  function setState(nextState) {
    const target = (nextState === "arena" || nextState === "victory" || nextState === "shop") ? nextState : "forge";
    if (target === desiredState) return;
    const prev = desiredState;
    desiredState = target;

    if (!unlocked || muted || volume <= 0) return;

    if (target === "arena") {
      if (MANIFEST.stingers.battle) {
        playStinger("battle", -4);
      }
      const id = MANIFEST.arena[0];
      if (id) crossfadeToTrack(id, "arena", 1.0, 0, false);
    } else if (target === "shop") {
      const id = MANIFEST.shop && MANIFEST.shop[0];
      if (id) crossfadeToTrack(id, "shop", 0.8, 0, false);
    } else if (target === "victory") {
      const id = MANIFEST.victory && MANIFEST.victory[0];
      if (id) crossfadeToTrack(id, "victory", 0.45, 0, false);
    } else {
      const id = forgeResumeTrackId || MANIFEST.forge[forgeTrackIndex] || MANIFEST.forge[0];
      const fadeBack = (prev === "shop") ? 1.2 : 1.5;
      if (id) crossfadeToTrack(id, "forge", fadeBack, forgeResumeOffset, false);
    }
  }

  function duck(db, holdMs, releaseMs) {
    if (!ctx || !musicDuckGain || muted || volume <= 0) return;
    const dB = db == null ? -6 : db;
    const hold = holdMs == null ? 300 : Math.max(40, holdMs);
    const relSec = Math.max(0.08, (releaseMs == null ? 400 : releaseMs) / 1000);
    const lin = Math.max(0.05, Math.min(1.0, Math.pow(10, dB / 20)));
    const nowMs = Date.now();
    const candidateUntil = nowMs + hold;

    if (candidateUntil > duckUntilMs) duckUntilMs = candidateUntil;
    if (lin < duckCurrentTarget || nowMs >= duckUntilMs - hold) {
      duckCurrentTarget = Math.min(duckCurrentTarget, lin);
    }

    const token = ++duckToken;
    const now = ctx.currentTime;
    try {
      musicDuckGain.gain.cancelScheduledValues(now);
      musicDuckGain.gain.setValueAtTime(musicDuckGain.gain.value, now);
      musicDuckGain.gain.linearRampToValueAtTime(duckCurrentTarget, now + 0.025);
    } catch (_) {
      musicDuckGain.gain.value = duckCurrentTarget;
    }

    if (duckTimer) clearTimeout(duckTimer);
    const waitMs = Math.max(40, duckUntilMs - Date.now());
    duckTimer = setTimeout(() => {
      if (token !== duckToken || !ctx || !musicDuckGain) return;
      duckCurrentTarget = 1.0;
      duckUntilMs = 0;
      const t = ctx.currentTime;
      try {
        musicDuckGain.gain.cancelScheduledValues(t);
        musicDuckGain.gain.setValueAtTime(musicDuckGain.gain.value, t);
        musicDuckGain.gain.linearRampToValueAtTime(1.0, t + relSec);
      } catch (_) {
        musicDuckGain.gain.value = 1.0;
      }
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

      const holdMs = Math.min(2200, Math.max(250, Math.round(buf.duration * 1000)));
      duck(duckDb == null ? -6 : duckDb, holdMs, 400);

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
    const c = (typeof SFX !== "undefined" && SFX.unlock) ? SFX.unlock() : ensureGraph();
    if (c) ensureGraph();
    unlocked = true;
    if (!muted && volume > 0 && !activeTrack) {
      startDesiredState(0.35);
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
      startDesiredState(0.35);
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
    if (!muted && volume > 0 && !activeTrack) {
      startDesiredState(0.3);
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
    if (unlocked && !muted && volume > 0 && !activeTrack) {
      startDesiredState(0.3);
    }
    return volume;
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
      });
    }
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          saveForgeClockIfActive();
          clearPlaylistTimers();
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
    init,
    setState,
    playStinger,
    duck,
    toggle,
    setVolume,
    onForeground
  };
})();
