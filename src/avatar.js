/* ============================================================================
   SILLY WEAPON FORGE v6.2 - COHESIVE SPRITE AVATAR COMPOSER
   Composites L0 optional back-layer aura behind L1 cohesive hero/skin pose
   sprite (_idle / _attack / _hit) on canonical 320x320 canvas.
   Includes legacy v6 modular save migration and 16-item wardrobe catalog.
   Zero DOM lookups or side effects on load.
   ============================================================================ */

const AvatarComposer = (() => {
  const GRID = {
    width: 320,
    height: 320
  };

  const LAYERS = [
    "L0_aura",
    "L1_character_pose"
  ];

  // 6 Free Starter Heroes (cohesive 3-pose sprites: _idle, _attack, _hit)
  const HERO_PRESETS = [
    { id: "hero_01", label: "Sparks" },
    { id: "hero_02", label: "Bolt" },
    { id: "hero_03", label: "Pip" },
    { id: "hero_04", label: "Sunny" },
    { id: "hero_05", label: "Rocco" },
    { id: "hero_06", label: "Nova" }
  ];

  // 16 Wardrobe Items: 6 Shop Costume Skins + 4 Shop Auras + 6 Prestige Boss Trophies (zero P2W)
  // Boss Trophies preserve your chosen Starter Hero's identity (hero_01..hero_06) via dedicated drawn variants!
  const WARDROBE_CATALOG = [
    // Costume Skins (Shop - 6)
    { id: "skin_ducttape", name: "Duct-Tape Defender", slot: "skin", source: "shop", tier: 1, cost: 120, tag: "Quilted silver tape armor & cardboard crest built in one driveway hour." },
    { id: "skin_pirate",   name: "Captain Tinkers",    slot: "skin", source: "shop", tier: 5, cost: 480, tag: "Navy captain coat, eyepatch & rubber-duck tricorne from a garage sale." },
    { id: "skin_knight",   name: "Backyard Knight",    slot: "skin", source: "shop", tier: 9, cost: 960, tag: "Dented tin-can visor helmet with silver tape patch and red feather plume." },
    { id: "skin_ninja",    name: "Sneaker Ninja",      slot: "skin", source: "shop", tier: 12, cost: 1550, tag: "Dark indigo stealth hood, star headband & crimson scarf that squeaks on sneakers." },
    { id: "skin_hazmat",   name: "Cafeteria Hazmat",   slot: "skin", source: "shop", tier: 15, cost: 2250, tag: "Hazard-yellow lab coat, cyan wrap goggles & puffy teal gloves for chaotic science." },
    { id: "skin_wizard",   name: "Backyard Wizard",    slot: "skin", source: "shop", tier: 17, cost: 2850, tag: "Floppy starry indigo wizard hat, violet robe & glowing cyan gem clasp." },

    // Capes & Auras (Shop - 4)
    { id: "aura_towel_cape",    name: "Towel Cape",         slot: "aura", source: "shop", tier: 3,  cost: 260,  tag: "Striped beach towel fastened behind your hero with a trusty clothespin." },
    { id: "aura_bubble_stream", name: "Bubble Stream Aura", slot: "aura", source: "shop", tier: 7,  cost: 690,  tag: "Swirling soap bubbles drifting behind both shoulders." },
    { id: "aura_disco_halo",    name: "Disco Sparkle Halo", slot: "aura", source: "shop", tier: 11, cost: 1380, tag: "Floating ring of mirror-ball star glints framing your hero." },
    { id: "aura_void_mantle",   name: "Void Nebula Mantle", slot: "aura", source: "shop", tier: 17, cost: 3200, tag: "Deep-violet starfield cloak edged in glowing teal." },

    // Exclusive Prestige Trophy Drops (6 Boss Milestones — keep your Starter Hero's face & hair!)
    { id: "skin_principal",       name: "Detention Monarch",   slot: "skin", source: "trophy", milestone: "boss_t1_principal",               milestoneLabel: "Beat Principal Strict (T1)",            tag: "Outfits your hero in Principal Strict's bent cardboard crown, glasses, blazer & brass whistle." },
    { id: "skin_chef",            name: "Flame Sous-Chef",     slot: "skin", source: "trophy", milestone: "boss_t4_chef",                    milestoneLabel: "Beat Chef Sizzle (T4)",                 tag: "Outfits your hero in Chef Sizzle's flame-toasted toque, red neckerchief & chef jacket." },
    { id: "skin_dj",              name: "Neon Turntablist",    slot: "skin", source: "trophy", milestone: "boss_t10_dj_or_dex10",            milestoneLabel: "Beat DJ Sparkles (T10) or 10 KOs",      tag: "Outfits your hero in DJ Sparkles' neon headphones, star shades & holographic bomber." },
    { id: "skin_tesla",           name: "Mad Coil Inventor",   slot: "skin", source: "trophy", milestone: "boss_t14_scientist",              milestoneLabel: "Beat Dr. Fizz (T14)",                   tag: "Outfits your hero in Dr. Fizz's sparking copper Tesla coils, cyan goggles & lab coat." },
    { id: "skin_monarch",         name: "Golden Duck Monarch", slot: "skin", source: "trophy", milestone: "boss_t18_butterscotch_or_dex18",  milestoneLabel: "Beat Queen Butterscotch (T18) or 18 KOs", tag: "Outfits your hero in the royal rubber-duck crown & gilded ermine armor." },
    { id: "aura_supernova_wings", name: "Supernova Wings",     slot: "aura", source: "trophy", milestone: "boss_t20_alien",                  milestoneLabel: "Beat Zorp from Mars (T20)",             tag: "Radiant supernova wings worn behind your hero for defeating Zorp from Mars at Tier 20." }
  ];

  const TROPHY_SKIN_MAP = {
    skin_principal: "principal",
    skin_chef:      "chef",
    skin_dj:        "dj",
    skin_tesla:     "tesla",
    skin_monarch:   "monarch"
  };

  function isTrophySkin(skinId) {
    return !!(skinId && TROPHY_SKIN_MAP[skinId]);
  }

  function resolveCharacterId(cfg) {
    const heroId = (cfg && cfg.heroId && VALID_HERO_IDS.indexOf(cfg.heroId) !== -1) ? cfg.heroId : "hero_01";
    const skinId = (cfg && cfg.skinId) ? cfg.skinId : null;
    if (skinId && TROPHY_SKIN_MAP[skinId]) {
      const heroTrophyId = heroId + "_" + TROPHY_SKIN_MAP[skinId];
      if (typeof HD_AVATAR_ART !== "undefined" && HD_AVATAR_ART && HD_AVATAR_ART[heroTrophyId + "_idle"]) {
        return heroTrophyId;
      }
      return skinId;
    }
    return skinId || heroId;
  }

  function normalizeMood(mood) {
    if (mood === "attack" || mood === "hit" || mood === "duress" || mood === "winning") return mood;
    return "idle";
  }

  const AURA_KEY_MAP = {
    aura_towel_cape:      "aura_towel",
    aura_bubble_stream:   "aura_bubbles",
    aura_disco_halo:      "aura_disco",
    aura_void_mantle:     "aura_void",
    aura_supernova_wings: "aura_wings"
  };

  // Legacy modular v6 ID -> cohesive skin ID migration map
  const LEGACY_COSMETIC_TO_SKIN = {
    out_duct_jacket:     "skin_ducttape",
    out_pirate_coat:     "skin_pirate",
    hat_tricorne:        "skin_pirate",
    hat_knight_plume:    "skin_knight",
    out_ninja_gi:        "skin_ninja",
    out_hazmat_coat:     "skin_hazmat",
    hat_wizard_star:     "skin_wizard",
    hat_cardboard_crown: "skin_principal",
    hat_chef_toque:      "skin_chef",
    hat_arcade_phones:   "skin_dj",
    hat_tesla_crown:     "skin_tesla",
    set_golden_monarch:  "skin_monarch"
  };

  const VALID_HERO_IDS = HERO_PRESETS.map(function (h) { return h.id; });
  const VALID_SKIN_IDS = WARDROBE_CATALOG.filter(function (c) { return c.slot === "skin"; }).map(function (c) { return c.id; });

  function createDefaultConfig() {
    return {
      heroId: "hero_01",
      skinId: null,
      aura: null
    };
  }

  function hashLegacyHero(skin, hairStyle) {
    const str = String(skin || "") + "|" + String(hairStyle || "");
    if (!skin && !hairStyle) return "hero_01";
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return VALID_HERO_IDS[(h >>> 0) % VALID_HERO_IDS.length];
  }

  function normalizeConfig(raw) {
    const def = createDefaultConfig();
    if (!raw || typeof raw !== "object") return def;

    let heroId = (typeof raw.heroId === "string" && VALID_HERO_IDS.indexOf(raw.heroId) !== -1)
      ? raw.heroId
      : hashLegacyHero(raw.skin, raw.hairStyle);

    let skinId = null;
    if (typeof raw.skinId === "string" && VALID_SKIN_IDS.indexOf(raw.skinId) !== -1) {
      skinId = raw.skinId;
    } else {
      // Migrate legacy modular outfit / hat to matching cohesive costume skin
      const legacyHat = typeof raw.hat === "string" ? LEGACY_COSMETIC_TO_SKIN[raw.hat] : null;
      const legacyOut = typeof raw.outfit === "string" ? LEGACY_COSMETIC_TO_SKIN[raw.outfit] : null;
      skinId = legacyOut || legacyHat || null;
    }

    const aura = (typeof raw.aura === "string" && AURA_KEY_MAP[raw.aura]) ? raw.aura : null;

    return {
      heroId: heroId,
      skinId: skinId,
      aura: aura
    };
  }

  const _avatarImgCache = {};
  const _avatarCompCache = {};
  const _avatarPreviewCache = {};
  const _avatarReadyListeners = [];

  function notifyAvatarReady() {
    clearCache();
    for (let i = 0; i < _avatarReadyListeners.length; i++) {
      try { _avatarReadyListeners[i](); } catch (_) {}
    }
  }

  function getAvatarLayerImg(key) {
    if (!key || typeof HD_AVATAR_ART === "undefined" || !HD_AVATAR_ART || !HD_AVATAR_ART[key] || typeof Image === "undefined") return null;
    let img = _avatarImgCache[key];
    if (!img) {
      img = new Image();
      img.onload = notifyAvatarReady;
      img.src = HD_AVATAR_ART[key];
      _avatarImgCache[key] = img;
    }
    return (img && img.complete && img.naturalWidth > 0) ? img : null;
  }

  function preloadConfig(config, onReady) {
    if (typeof onReady === "function" && _avatarReadyListeners.indexOf(onReady) === -1) {
      _avatarReadyListeners.push(onReady);
    }
    if (typeof HD_AVATAR_ART === "undefined" || !HD_AVATAR_ART) return false;
    const cfg = normalizeConfig(config);
    const charId = resolveCharacterId(cfg);
    const keys = [
      charId + "_idle", charId + "_attack", charId + "_hit",
      charId + "_duress", charId + "_winning"
    ];
    if (cfg.aura && AURA_KEY_MAP[cfg.aura]) keys.push(AURA_KEY_MAP[cfg.aura]);
    let pending = 0;
    let remaining = 0;
    const onAssetSettled = () => {
      remaining--;
      clearCache();
      if (remaining <= 0 && typeof onReady === "function") {
        try { onReady(); } catch (_) {}
      }
      notifyAvatarReady();
    };
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (!HD_AVATAR_ART[k]) continue;
      const existing = _avatarImgCache[k];
      if (!existing) {
        const img = new Image();
        pending++;
        remaining++;
        img.onload = onAssetSettled;
        img.onerror = onAssetSettled;
        img.src = HD_AVATAR_ART[k];
        _avatarImgCache[k] = img;
      } else if (!existing.complete) {
        pending++;
        remaining++;
        existing.addEventListener("load", onAssetSettled, { once: true });
        existing.addEventListener("error", onAssetSettled, { once: true });
      }
    }
    if (pending === 0 && typeof onReady === "function") {
      try { onReady(); } catch (_) {}
    }
    return true;
  }

  function preloadAll(onReady) {
    if (typeof onReady === "function" && _avatarReadyListeners.indexOf(onReady) === -1) {
      _avatarReadyListeners.push(onReady);
    }
    if (typeof HD_AVATAR_ART === "undefined" || !HD_AVATAR_ART) return false;
    // Preload base hero/skin poses + auras in gentle idle batches (hero×trophy variants load lazily on select/equip)
    const keys = Object.keys(HD_AVATAR_ART).filter(function (k) {
      return (k.indexOf("aura_") === 0 || /^hero_0[1-6]_(idle|attack|hit|duress|winning)$/.test(k) || /^skin_[a-z]+_idle$/.test(k)) && !_avatarImgCache[k];
    });
    if (keys.length === 0) {
      if (typeof onReady === "function") { try { onReady(); } catch (_) {} }
      return true;
    }
    let idx = 0;
    const pump = () => {
      const end = Math.min(keys.length, idx + 6);
      for (; idx < end; idx++) {
        const k = keys[idx];
        if (!_avatarImgCache[k]) {
          const img = new Image();
          img.onload = () => {
            clearCache();
            if (typeof onReady === "function") { try { onReady(); } catch (_) {} }
            notifyAvatarReady();
          };
          img.src = HD_AVATAR_ART[k];
          _avatarImgCache[k] = img;
        }
      }
      if (idx < keys.length) {
        if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
          window.requestIdleCallback(pump, { timeout: 260 });
        } else {
          setTimeout(pump, 60);
        }
      }
    };
    pump();
    return true;
  }

  function getWardrobeItem(id) {
    if (!id) return null;
    for (let i = 0; i < WARDROBE_CATALOG.length; i++) {
      if (WARDROBE_CATALOG[i].id === id) return WARDROBE_CATALOG[i];
    }
    return null;
  }

  function getLayerPreviewURL(wardrobeOrHeroId, activeHeroId) {
    if (!wardrobeOrHeroId || typeof HD_AVATAR_ART === "undefined" || !HD_AVATAR_ART) return null;
    if (AURA_KEY_MAP[wardrobeOrHeroId]) {
      const auraKey = AURA_KEY_MAP[wardrobeOrHeroId];
      if (!HD_AVATAR_ART[auraKey]) return null;
      if (_avatarPreviewCache[auraKey]) return _avatarPreviewCache[auraKey];
      if (typeof document === "undefined") return HD_AVATAR_ART[auraKey];
      const img = getAvatarLayerImg(auraKey);
      if (!img) return HD_AVATAR_ART[auraKey];
      // Auto-crop aura layer cleanly into centered 160x160 shop thumbnail
      try {
        const srcC = document.createElement("canvas");
        srcC.width = GRID.width;
        srcC.height = GRID.height;
        const sctx = srcC.getContext("2d");
        sctx.drawImage(img, 0, 0, GRID.width, GRID.height);
        const d = sctx.getImageData(0, 0, GRID.width, GRID.height).data;
        let x0 = GRID.width, y0 = GRID.height, x1 = -1, y1 = -1;
        for (let y = 0; y < GRID.height; y++) {
          for (let x = 0; x < GRID.width; x++) {
            if (d[(y * GRID.width + x) * 4 + 3] > 16) {
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
          }
        }
        if (x1 > x0 && y1 > y0) {
          const bw = x1 - x0 + 1;
          const bh = y1 - y0 + 1;
          const outSz = 160;
          const pad = 10;
          const scale = Math.min((outSz - pad * 2) / bw, (outSz - pad * 2) / bh);
          const dw = bw * scale;
          const dh = bh * scale;
          const outC = document.createElement("canvas");
          outC.width = outSz;
          outC.height = outSz;
          const octx = outC.getContext("2d");
          octx.imageSmoothingEnabled = true;
          octx.imageSmoothingQuality = "high";
          octx.drawImage(srcC, x0, y0, bw, bh, (outSz - dw) * 0.5, (outSz - dh) * 0.5, dw, dh);
          const url = outC.toDataURL("image/png");
          _avatarPreviewCache[auraKey] = url;
          return url;
        }
      } catch (_) {}
      return HD_AVATAR_ART[auraKey];
    }

    if (TROPHY_SKIN_MAP[wardrobeOrHeroId]) {
      const hid = (activeHeroId && VALID_HERO_IDS.indexOf(activeHeroId) !== -1) ? activeHeroId : "hero_01";
      const htIdle = hid + "_" + TROPHY_SKIN_MAP[wardrobeOrHeroId] + "_idle";
      if (HD_AVATAR_ART[htIdle]) return HD_AVATAR_ART[htIdle];
    }
    const idleKey = wardrobeOrHeroId + "_idle";
    if (HD_AVATAR_ART[idleKey]) return HD_AVATAR_ART[idleKey];
    if (HD_AVATAR_ART[wardrobeOrHeroId]) return HD_AVATAR_ART[wardrobeOrHeroId];
    return null;
  }

  function getComposedCanvas(config, mood) {
    if (typeof document === "undefined") return null;
    const cfg = normalizeConfig(config);
    const m = normalizeMood(mood);
    const charId = resolveCharacterId(cfg);
    const poseKey = charId + "_" + m;
    const duressFallback = m === "duress" ? getAvatarLayerImg(charId + "_hit") : null;
    const fallbackIdleKey = charId + "_idle";
    const charImg = getAvatarLayerImg(poseKey) || duressFallback || getAvatarLayerImg(fallbackIdleKey) || getAvatarLayerImg("hero_01_idle");
    if (!charImg) return null;

    const auraKey = (cfg.aura && AURA_KEY_MAP[cfg.aura]) ? AURA_KEY_MAP[cfg.aura] : "";
    const auraImg = auraKey ? getAvatarLayerImg(auraKey) : null;

    const cacheKey = [charId, m, auraKey, auraImg ? "1" : "0"].join("|");
    if (_avatarCompCache[cacheKey]) return _avatarCompCache[cacheKey];

    const c = document.createElement("canvas");
    c.width = GRID.width;
    c.height = GRID.height;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    // L0: Optional Back-Layer Aura / Cape
    if (auraImg) {
      ctx.drawImage(auraImg, 0, 0, GRID.width, GRID.height);
    }

    // L1: Cohesive Character Pose Sprite
    ctx.drawImage(charImg, 0, 0, GRID.width, GRID.height);

    // Only cache when requested pose (or fallback if pose doesn't exist) and requested aura are loaded
    const poseReady = !!(getAvatarLayerImg(poseKey) || !(typeof HD_AVATAR_ART !== "undefined" && HD_AVATAR_ART && HD_AVATAR_ART[poseKey]));
    const auraReady = !auraKey || !!auraImg || !(typeof HD_AVATAR_ART !== "undefined" && HD_AVATAR_ART && HD_AVATAR_ART[auraKey]);
    if (poseReady && auraReady) {
      _avatarCompCache[cacheKey] = c;
    }
    return c;
  }

  function getPortraitURL(config, mood) {
    const composed = getComposedCanvas(config, mood);
    if (composed) {
      try { return composed.toDataURL("image/png"); } catch (_) {}
    }
    const cfg = normalizeConfig(config);
    const charId = resolveCharacterId(cfg);
    const m = normalizeMood(mood);
    if (typeof HD_AVATAR_ART !== "undefined" && HD_AVATAR_ART) {
      if (HD_AVATAR_ART[charId + "_" + m]) return HD_AVATAR_ART[charId + "_" + m];
      if (m === "duress" && HD_AVATAR_ART[charId + "_hit"]) return HD_AVATAR_ART[charId + "_hit"];
      if (HD_AVATAR_ART[charId + "_idle"]) return HD_AVATAR_ART[charId + "_idle"];
      if (HD_AVATAR_ART["hero_01_idle"]) return HD_AVATAR_ART["hero_01_idle"];
    }
    if (typeof AvatarRenderer !== "undefined" && AvatarRenderer && typeof AvatarRenderer.getPortraitURL === "function") {
      return AvatarRenderer.getPortraitURL("player", mood || "main");
    }
    return null;
  }

  function drawPlayerAvatar(ctx, x, y, size, opts) {
    if (!ctx) return;
    const o = opts || {};
    const hpPct = typeof o.hpPct === "number" ? o.hpPct : 1;
    const leadPct = typeof o.leadPct === "number" ? o.leadPct : 0;
    let resolvedMood = o.mood || "idle";
    if (resolvedMood === "idle") {
      if (o.outcome === "win_gloat") resolvedMood = "winning";
      else if (o.outcome === "ko_cry") resolvedMood = "hit";
      else if (hpPct <= 0.40) resolvedMood = "duress";
      else if (leadPct >= 0.30) resolvedMood = "winning";
    }
    const composed = getComposedCanvas(o.config, resolvedMood);
    if (composed) {
      const transparentBg = !!o.transparentBg;
      const t = o.tick || 0;
      const reduced = !!o.reducedMotion;
      const critStreak = typeof o.critStreak === "number" ? o.critStreak : 0;
      let cardMood = "smug";
      if (o.outcome === "win_gloat") cardMood = "win_gloat";
      else if (o.outcome === "ko_cry") cardMood = "ko_cry";
      else if (hpPct <= 0.40) cardMood = "battered";
      else if (leadPct >= 0.30) cardMood = "winning";

      const s = Math.round(size);
      const r = Math.max(4, Math.round(s * 0.14));
      const cx = Math.round(x + s / 2);
      const cy = Math.round(y + s / 2);
      let bobY = 0;
      let rot = 0;
      let jx = 0;
      if (!reduced) {
        if (cardMood === "smug") bobY = Math.sin(t * 0.08 + (o.isRightSide ? 1.4 : 0)) * 1.4;
        else if (cardMood === "battered") jx = Math.sin(t * 0.75) * 1.2;
        else if (cardMood === "ko_cry") rot = o.isRightSide ? 0.14 : -0.14;
        else if (cardMood === "win_gloat") bobY = -Math.abs(Math.sin(t * 0.14)) * 2.2;
      }

      ctx.save();
      ctx.translate(cx + jx, cy + bobY);
      if (rot) ctx.rotate(rot);

      if (!transparentBg) {
        ctx.beginPath();
        ctx.roundRect(-s / 2, -s / 2, s, s, r);
        ctx.fillStyle = cardMood === "ko_cry" ? "#1e1a36" : (cardMood === "win_gloat" ? "#4f3206" : "#1c1f2e");
        ctx.fill();

        ctx.save();
        ctx.clip();

        if (cardMood === "win_gloat") {
          ctx.save();
          const spin = reduced ? 0 : t * 0.03;
          ctx.rotate(spin);
          ctx.fillStyle = "#ffd447";
          for (let i = 0; i < 8; i++) {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.arc(0, 0, s * 0.9, i * Math.PI / 4, i * Math.PI / 4 + Math.PI / 8);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
      }

      if (critStreak >= 1 && !reduced && cardMood !== "ko_cry") {
        // Super Saiyan On-Fire Aura behind avatar (works both inside cards AND frameless on the 9:16 battle stage!)
        ctx.save();
        const pulse = 0.88 + Math.sin(t * 0.24) * 0.12;
        const auraR = (critStreak >= 3 ? s * 0.66 : (critStreak === 2 ? s * 0.56 : s * 0.48)) * pulse;
        const rg = ctx.createRadialGradient(0, s * 0.05, s * 0.06, 0, 0, auraR);
        if (critStreak >= 3) {
          rg.addColorStop(0, "rgba(255, 250, 175, 0.92)");
          rg.addColorStop(0.5, "rgba(255, 202, 58, 0.62)");
          rg.addColorStop(1, "rgba(255, 130, 0, 0)");
        } else if (critStreak === 2) {
          rg.addColorStop(0, "rgba(255, 210, 90, 0.72)");
          rg.addColorStop(0.58, "rgba(255, 145, 32, 0.34)");
          rg.addColorStop(1, "rgba(255, 120, 0, 0)");
        } else {
          rg.addColorStop(0, "rgba(255, 224, 110, 0.42)");
          rg.addColorStop(0.65, "rgba(255, 180, 40, 0.16)");
          rg.addColorStop(1, "rgba(255, 140, 0, 0)");
        }
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(0, 0, auraR, 0, Math.PI * 2);
        ctx.fill();
        if (critStreak >= 3) {
          const saiyanImg = getAvatarLayerImg("aura_saiyan");
          if (saiyanImg) {
            ctx.drawImage(saiyanImg, -s * 0.58, -s * 0.58, s * 1.16, s * 1.16);
          } else {
            ctx.fillStyle = "rgba(255, 224, 92, 0.72)";
            ctx.beginPath();
            const spikes = 10;
            for (let si = 0; si < spikes * 2; si++) {
              const ang = (si / (spikes * 2)) * Math.PI * 2 + Math.sin(t * 0.18 + si) * 0.06;
              const rad = (si % 2 === 0 ? s * 0.52 : s * 0.32) * pulse;
              const sx = Math.cos(ang) * rad;
              const sy = Math.sin(ang) * rad - s * 0.02;
              if (si === 0) ctx.moveTo(sx, sy);
              else ctx.lineTo(sx, sy);
            }
            ctx.closePath();
            ctx.fill();
          }
        }
        if (critStreak >= 2) {
          ctx.fillStyle = critStreak >= 3 ? "#fff8b8" : "#ffca3a";
          for (let mi = 0; mi < (critStreak >= 3 ? 6 : 4); mi++) {
            const my = ((s * 0.46) - ((t * 1.6 + mi * 19) % (s * 0.92)));
            const mx = Math.sin(mi * 2.4 + t * 0.12) * (s * 0.38);
            ctx.beginPath();
            ctx.arc(mx, my, critStreak >= 3 ? 2.2 : 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const shouldFlip = (o.faceLeft === true) || (o.faceRight === false);
      if (shouldFlip) {
        ctx.save();
        ctx.scale(-1, 1);
        ctx.drawImage(composed, -s / 2, -s / 2, s, s);
        ctx.restore();
      } else {
        ctx.drawImage(composed, -s / 2, -s / 2, s, s);
      }

      if (!transparentBg && o.hitFlash > 0) {
        ctx.fillStyle = reduced ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.68)";
        ctx.fillRect(-s / 2, -s / 2, s, s);
      }

      if (!transparentBg && cardMood === "ko_cry") {
        ctx.fillStyle = "rgba(38, 46, 92, 0.14)";
        ctx.fillRect(-s / 2, -s / 2, s, s);
      }

      if (!transparentBg) {
        ctx.restore(); // end clip
        let borderCol = "#120d1d";
        if (cardMood === "battered" && !reduced && (Math.floor(t / 8) % 2 === 0)) borderCol = "#ff5c6c";
        else if (critStreak >= 3) borderCol = (!reduced && (Math.floor(t / 6) % 2 === 0)) ? "#fff8b8" : "#ffca3a";
        else if (critStreak === 2) borderCol = "#ff9f43";
        else if (critStreak === 1) borderCol = "rgba(255, 212, 71, 0.85)";
        else if (cardMood === "win_gloat") borderCol = "#ffd447";
        else if (cardMood === "ko_cry") borderCol = "#5ce1e6";
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = Math.max(2, s * (critStreak >= 2 ? 0.08 : 0.065));
        ctx.beginPath();
        ctx.roundRect(-s / 2, -s / 2, s, s, r);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    if (typeof AvatarRenderer !== "undefined" && AvatarRenderer && typeof AvatarRenderer.drawBattleAvatar === "function") {
      AvatarRenderer.drawBattleAvatar(ctx, "player", x, y, size, o);
    }
  }

  function clearCache() {
    for (const k in _avatarCompCache) {
      if (Object.prototype.hasOwnProperty.call(_avatarCompCache, k)) delete _avatarCompCache[k];
    }
    for (const k in _avatarPreviewCache) {
      if (Object.prototype.hasOwnProperty.call(_avatarPreviewCache, k)) delete _avatarPreviewCache[k];
    }
    return true;
  }

  return {
    GRID: GRID,
    LAYERS: LAYERS,
    HERO_PRESETS: HERO_PRESETS,
    WARDROBE_CATALOG: WARDROBE_CATALOG,
    AURA_KEY_MAP: AURA_KEY_MAP,
    TROPHY_SKIN_MAP: TROPHY_SKIN_MAP,
    LEGACY_COSMETIC_TO_SKIN: LEGACY_COSMETIC_TO_SKIN,
    isTrophySkin: isTrophySkin,
    resolveCharacterId: resolveCharacterId,
    createDefaultConfig: createDefaultConfig,
    normalizeConfig: normalizeConfig,
    getWardrobeItem: getWardrobeItem,
    getLayerPreviewURL: getLayerPreviewURL,
    preloadConfig: preloadConfig,
    preloadAll: preloadAll,
    getComposedCanvas: getComposedCanvas,
    getPortraitURL: getPortraitURL,
    drawPlayerAvatar: drawPlayerAvatar,
    clearCache: clearCache
  };
})();
