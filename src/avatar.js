/* ============================================================================
   SILLY WEAPON FORGE v6 - MODULAR PLAYER AVATAR COMPOSER SEAM (WAVE 0)
   Canonical 320x320 Registration Grid, 10-layer pipeline order, wardrobe
   metadata catalog, and safe v5 bridge delegating to AvatarRenderer.
   Zero DOM lookups or side effects on load.
   ============================================================================ */

const AvatarComposer = (() => {
  const GRID = {
    width: 320,
    height: 320,
    headX: 160,
    headY: 128,
    crownY: 66,
    eyeY: 144,
    neckY: 204,
    gripX: 252,
    gripY: 218,
    weaponHandleX: 0.24,
    weaponHandleY: 0.78
  };

  const LAYERS = [
    "L0_aura",
    "L1_back_cape_hair",
    "L2a_body_skin",
    "L2b_outfit",
    "L3_head_skin",
    "L4_face",
    "L5_front_hair",
    "L6_eyewear",
    "L7_hat",
    "L8a_weapon_held",
    "L8b_hand_front"
  ];

  const SKIN_TONES = [
    { id: "peach", label: "Peach", hex: "#f5c7a3" },
    { id: "honey", label: "Honey", hex: "#e6a875" },
    { id: "apricot", label: "Apricot", hex: "#f2b28b" },
    { id: "caramel", label: "Caramel", hex: "#c68652" },
    { id: "chestnut", label: "Chestnut", hex: "#8f5634" },
    { id: "espresso", label: "Espresso", hex: "#5e3622" }
  ];

  const HAIR_STYLES = [
    { id: "spiky", label: "Spiky" },
    { id: "bob", label: "Bob" },
    { id: "curly", label: "Curly" },
    { id: "ponytail", label: "Ponytail" },
    { id: "parted", label: "Side Part" },
    { id: "puff", label: "Cloud Puff" }
  ];

  const HAIR_COLORS = [
    { id: "espresso", label: "Dark Brown", hex: "#3b2620" },
    { id: "chestnut", label: "Auburn", hex: "#7d3d28" },
    { id: "gold", label: "Blonde", hex: "#e8b94d" },
    { id: "raven", label: "Raven", hex: "#21212e" },
    { id: "crimson", label: "Crimson", hex: "#c93844" },
    { id: "teal", label: "Teal", hex: "#2ab7ca" },
    { id: "plum", label: "Plum", hex: "#7e4fb8" },
    { id: "silver", label: "Silver", hex: "#c9d1e0" }
  ];

  const FACE_STYLES = [
    { id: "classic", label: "Classic Grin" },
    { id: "determined", label: "Bold Brow" },
    { id: "cheeky", label: "Cheeky Smirk" },
    { id: "wide", label: "Wide-Eyed" }
  ];

  const STARTER_OUTFITS = [
    { id: "forge_apron", label: "Forge Apron" },
    { id: "cozy_hoodie", label: "Cozy Hoodie" }
  ];

  const STARTER_EYEWEAR = [
    { id: "brass_goggles", label: "Brass Goggles" }
  ];

  // 18 Coin-Bought Shop Cosmetics + 6 Exclusive Trophy-Drop Milestones (zero P2W)
  const WARDROBE_CATALOG = [
    // Hats (Shop - 4)
    { id: "hat_bucket", name: "Backyard Bucket Helm", slot: "hat", source: "shop", tier: 3, cost: 280, tag: "Dented tin pail upgraded with one piece of red tape." },
    { id: "hat_tricorne", name: "Pirate Tricorne", slot: "hat", source: "shop", tier: 8, cost: 720, tag: "Captain hat rescued from a cardboard dinghy sale." },
    { id: "hat_knight_plume", name: "Knight Plume Helm", slot: "hat", source: "shop", tier: 12, cost: 1450, tag: "Toy visor helmet topped with a brave red feather." },
    { id: "hat_wizard_star", name: "Wizard Starry Hat", slot: "hat", source: "shop", tier: 16, cost: 2650, tag: "Tall indigo cone dusted with painted gold stars." },

    // Eyewear (Shop - 5)
    { id: "eye_googly", name: "Googly Prank Glasses", slot: "eyewear", source: "shop", tier: 1, cost: 120, tag: "Oversized rims that wobble on every single blink." },
    { id: "eye_pixel", name: "Pixel Shades", slot: "eyewear", source: "shop", tier: 4, cost: 340, tag: "Blocky retro sunglasses with dramatic white glare." },
    { id: "eye_pool_goggles", name: "Pool Champ Goggles", slot: "eyewear", source: "shop", tier: 7, cost: 620, tag: "Bright cyan swim goggles for splashy duels." },
    { id: "eye_monocle", name: "Appraiser's Monocle", slot: "eyewear", source: "shop", tier: 11, cost: 1180, tag: "Brass loupe for inspecting questionable contraptions." },
    { id: "eye_cyber_visor", name: "X-Ray Cyber Visor", slot: "eyewear", source: "shop", tier: 15, cost: 2150, tag: "Neon-green wraparound visor with zero actual X-rays." },

    // Outfits (Shop - 5)
    { id: "out_duct_jacket", name: "Duct-Tape Jacket", slot: "outfit", source: "shop", tier: 2, cost: 210, tag: "Quilted silver tape vest built in one driveway hour." },
    { id: "out_battle_sweater", name: "Grandma's Battle Sweater", slot: "outfit", source: "shop", tier: 5, cost: 480, tag: "Cozy knitted crewneck packed with maximum pep." },
    { id: "out_pirate_coat", name: "Pirate Galley Coat", slot: "outfit", source: "shop", tier: 9, cost: 920, tag: "Navy captain coat with shiny brass-style buttons." },
    { id: "out_ninja_gi", name: "Ninja Stealth Gi", slot: "outfit", source: "shop", tier: 12, cost: 1550, tag: "Dark dojo wrap that still squeaks on sneakers." },
    { id: "out_hazmat_coat", name: "Hazmat Lab Coat", slot: "outfit", source: "shop", tier: 16, cost: 2800, tag: "Bright yellow coat ready for cafeteria science." },

    // Capes & Auras (Shop - 4)
    { id: "aura_towel_cape", name: "Towel Cape", slot: "aura", source: "shop", tier: 3, cost: 260, tag: "Striped beach towel fastened with a trusty clothespin." },
    { id: "aura_bubble_stream", name: "Bubble Stream Aura", slot: "aura", source: "shop", tier: 7, cost: 690, tag: "Swirling soap bubbles drifting off both shoulders." },
    { id: "aura_disco_halo", name: "Disco Sparkle Halo", slot: "aura", source: "shop", tier: 11, cost: 1380, tag: "Floating ring of tiny mirror-ball star glints." },
    { id: "aura_void_mantle", name: "Void Nebula Mantle", slot: "aura", source: "shop", tier: 17, cost: 3200, tag: "Deep-violet starfield cloak edged in glowing teal." },

    // Exclusive Prestige Trophy Drops (6 Milestones)
    { id: "hat_cardboard_crown", name: "Cardboard Crown", slot: "hat", source: "trophy", milestone: "boss_t1_principal", milestoneLabel: "Beat Principal Strict (T1)", tag: "Won off Principal Strict's desk. Still slightly bent." },
    { id: "hat_chef_toque", name: "Chef's Flame Toque", slot: "hat", source: "trophy", milestone: "boss_t4_chef", milestoneLabel: "Beat Chef Sizzle (T4)", tag: "Pleated chef hat toasted crisp by Chef Sizzle." },
    { id: "hat_arcade_phones", name: "Arcade Neon Headphones", slot: "hat", source: "trophy", milestone: "boss_t10_dj_or_dex10", milestoneLabel: "Beat DJ Sparkles (T10) or 10 KOs", tag: "Claimed from DJ Sparkles after surviving the bass." },
    { id: "hat_tesla_crown", name: "Tesla Coil Crown", slot: "hat", source: "trophy", milestone: "boss_t14_scientist", milestoneLabel: "Beat Dr. Fizz (T14)", tag: "Dr. Fizz's spare copper coils, still faintly buzzing." },
    { id: "set_golden_monarch", name: "Golden Duck Monarch Set", slot: "hat_outfit", source: "trophy", milestone: "boss_t18_butterscotch_or_dex18", milestoneLabel: "Beat Queen Butterscotch (T18) or 18 KOs", tag: "Royal duck crown plus gilded apron. Pure bragging rights." },
    { id: "aura_supernova_wings", name: "Supernova Wings", slot: "aura", source: "trophy", milestone: "boss_t20_alien", milestoneLabel: "Beat Zorp from Mars (T20)", tag: "Radiant wings awarded for conquering the Cosmic Vault." }
  ];

  const VALID_SKINS = SKIN_TONES.map(function (x) { return x.id; });
  const VALID_HAIR = HAIR_STYLES.map(function (x) { return x.id; });
  const VALID_HAIR_COLORS = HAIR_COLORS.map(function (x) { return x.id; });
  const VALID_FACES = FACE_STYLES.map(function (x) { return x.id; });

  function createDefaultConfig() {
    return {
      skin: "peach",
      hairStyle: "spiky",
      hairColor: "espresso",
      faceStyle: "classic",
      outfit: "forge_apron",
      eyewear: "brass_goggles",
      hat: null,
      aura: null
    };
  }

  function normalizeConfig(raw) {
    const def = createDefaultConfig();
    if (!raw || typeof raw !== "object") return def;
    return {
      skin: VALID_SKINS.indexOf(raw.skin) !== -1 ? raw.skin : def.skin,
      hairStyle: VALID_HAIR.indexOf(raw.hairStyle) !== -1 ? raw.hairStyle : def.hairStyle,
      hairColor: VALID_HAIR_COLORS.indexOf(raw.hairColor) !== -1 ? raw.hairColor : def.hairColor,
      faceStyle: VALID_FACES.indexOf(raw.faceStyle) !== -1 ? raw.faceStyle : def.faceStyle,
      outfit: (typeof raw.outfit === "string" && raw.outfit) ? raw.outfit : def.outfit,
      eyewear: (raw.eyewear === null || typeof raw.eyewear === "string") ? raw.eyewear : def.eyewear,
      hat: (raw.hat === null || typeof raw.hat === "string") ? raw.hat : null,
      aura: (raw.aura === null || typeof raw.aura === "string") ? raw.aura : null
    };
  }

  const _avatarImgCache = {};
  const _avatarCompCache = {};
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

  function preloadAll(onReady) {
    if (typeof onReady === "function" && _avatarReadyListeners.indexOf(onReady) === -1) {
      _avatarReadyListeners.push(onReady);
    }
    if (typeof HD_AVATAR_ART === "undefined" || !HD_AVATAR_ART) return false;
    let pending = 0;
    const keys = Object.keys(HD_AVATAR_ART);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (!_avatarImgCache[k]) {
        const img = new Image();
        pending++;
        img.onload = () => {
          clearCache();
          if (typeof onReady === "function") { try { onReady(); } catch (_) {} }
          notifyAvatarReady();
        };
        img.src = HD_AVATAR_ART[k];
        _avatarImgCache[k] = img;
      }
    }
    if (pending === 0 && typeof onReady === "function") {
      try { onReady(); } catch (_) {}
    }
    return true;
  }

  function tintImageToCanvas(img, hex, alpha) {
    if (!img || !hex || typeof document === "undefined") return img;
    const w = img.naturalWidth || img.width || 320;
    const h = img.naturalHeight || img.height || 320;
    const tc = document.createElement("canvas");
    tc.width = w;
    tc.height = h;
    const tctx = tc.getContext("2d");
    tctx.drawImage(img, 0, 0, w, h);
    tctx.globalCompositeOperation = "source-atop";
    tctx.fillStyle = hex;
    tctx.globalAlpha = typeof alpha === "number" ? alpha : 0.42;
    tctx.fillRect(0, 0, w, h);
    tctx.globalCompositeOperation = "source-over";
    tctx.globalAlpha = 1;
    return tc;
  }

  function getWardrobeItem(id) {
    if (!id) return null;
    for (let i = 0; i < WARDROBE_CATALOG.length; i++) {
      if (WARDROBE_CATALOG[i].id === id) return WARDROBE_CATALOG[i];
    }
    return null;
  }

  function getSkinHex(id) {
    for (let i = 0; i < SKIN_TONES.length; i++) {
      if (SKIN_TONES[i].id === id) return SKIN_TONES[i].hex;
    }
    return "#f5c7a3";
  }

  function getHairHex(id) {
    for (let i = 0; i < HAIR_COLORS.length; i++) {
      if (HAIR_COLORS[i].id === id) return HAIR_COLORS[i].hex;
    }
    return "#3b2620";
  }

  function getLayerPreviewURL(wardrobeId) {
    if (typeof HD_AVATAR_ART === "undefined" || !HD_AVATAR_ART) return null;
    const k = HAT_KEY_MAP[wardrobeId] || EYE_KEY_MAP[wardrobeId] || OUTFIT_KEY_MAP[wardrobeId] || AURA_KEY_MAP[wardrobeId] || HAIR_KEY_MAP[wardrobeId] || FACE_KEY_MAP[wardrobeId] || wardrobeId;
    return HD_AVATAR_ART[k] || null;
  }

  const OUTFIT_KEY_MAP = {
    forge_apron: "outfit_apron",
    cozy_hoodie: "outfit_hoodie",
    out_duct_jacket: "outfit_ducttape",
    out_battle_sweater: "outfit_sweater",
    out_pirate_coat: "outfit_pirate",
    out_ninja_gi: "outfit_ninja",
    out_hazmat_coat: "outfit_hazmat",
    set_golden_monarch: "outfit_goldarmor"
  };

  const EYE_KEY_MAP = {
    brass_goggles: "eye_brass",
    eye_googly: "eye_googly",
    eye_pixel: "eye_pixel",
    eye_pool_goggles: "eye_pool",
    eye_monocle: "eye_monocle",
    eye_cyber_visor: "eye_cyber"
  };

  const HAT_KEY_MAP = {
    hat_bucket: "hat_bucket",
    hat_tricorne: "hat_tricorne",
    hat_knight_plume: "hat_knight",
    hat_wizard_star: "hat_wizard",
    hat_cardboard_crown: "hat_cardboard",
    hat_chef_toque: "hat_toque",
    hat_arcade_phones: "hat_headphones",
    hat_tesla_crown: "hat_tesla",
    set_golden_monarch: "hat_duckcrown"
  };

  const AURA_KEY_MAP = {
    aura_towel_cape: "aura_towel",
    aura_bubble_stream: "aura_bubbles",
    aura_disco_halo: "aura_disco",
    aura_void_mantle: "aura_void",
    aura_supernova_wings: "aura_wings"
  };

  const HAIR_KEY_MAP = {
    spiky: "hair_spiky",
    bob: "hair_bob",
    curly: "hair_curly",
    ponytail: "hair_ponytail",
    parted: "hair_pompadour",
    puff: "hair_mohawk"
  };

  const FACE_KEY_MAP = {
    classic: "face_style_hero",
    determined: "face_style_cool",
    cheeky: "face_style_goofy",
    wide: "face_style_chaotic"
  };

  function getComposedCanvas(config, mood, weapon) {
    if (typeof document === "undefined") return null;
    const cfg = normalizeConfig(config);
    const m = mood || "idle";
    const baseImg = getAvatarLayerImg("base_mannequin");
    if (!baseImg) return null;

    const wKey = (weapon && weapon.key) ? weapon.key : "";
    const cacheKey = [cfg.skin, cfg.hairStyle, cfg.hairColor, cfg.faceStyle, cfg.outfit, cfg.eyewear || "", cfg.hat || "", cfg.aura || "", m, wKey].join("|");
    if (_avatarCompCache[cacheKey]) return _avatarCompCache[cacheKey];

    const c = document.createElement("canvas");
    c.width = GRID.width;
    c.height = GRID.height;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    // L0: Aura / Cape
    if (cfg.aura && AURA_KEY_MAP[cfg.aura]) {
      const auraImg = getAvatarLayerImg(AURA_KEY_MAP[cfg.aura]);
      if (auraImg) ctx.drawImage(auraImg, 0, 0, GRID.width, GRID.height);
    }

    // L2a/L3: Base Mannequin (tinted gently by selected skin tone)
    const skinDraw = (cfg.skin && cfg.skin !== "peach")
      ? tintImageToCanvas(baseImg, getSkinHex(cfg.skin), 0.34)
      : baseImg;
    ctx.drawImage(skinDraw, 0, 0, GRID.width, GRID.height);

    // L2b: Outfit
    const outKey = OUTFIT_KEY_MAP[cfg.outfit] || "outfit_apron";
    const outImg = getAvatarLayerImg(outKey);
    if (outImg) ctx.drawImage(outImg, 12, 134, 286, 188);

    // L4: Face (aligned to 3/4 head center of base_mannequin)
    const faceKey = m === "hit" ? "face_hit" : (m === "attack" ? "face_attack" : (FACE_KEY_MAP[cfg.faceStyle] || "face_idle"));
    const faceImg = getAvatarLayerImg(faceKey);
    if (faceImg) ctx.drawImage(faceImg, 106, 86, 108, 68);

    // L5: Hair (tinted by selected hair color, covers full upper cranium)
    const hairKey = HAIR_KEY_MAP[cfg.hairStyle] || "hair_spiky";
    const hairImg = getAvatarLayerImg(hairKey);
    if (hairImg) {
      const hairDraw = cfg.hairColor
        ? tintImageToCanvas(hairImg, getHairHex(cfg.hairColor), 0.44)
        : hairImg;
      ctx.drawImage(hairDraw, 34, -22, 232, 206);
    }

    // L6: Eyewear (centered over eyes line)
    if (cfg.eyewear && EYE_KEY_MAP[cfg.eyewear]) {
      const eyeImg = getAvatarLayerImg(EYE_KEY_MAP[cfg.eyewear]);
      if (eyeImg) ctx.drawImage(eyeImg, 84, 70, 150, 84);
    }

    // L7: Hat / Crown
    if (cfg.hat && HAT_KEY_MAP[cfg.hat]) {
      const hatImg = getAvatarLayerImg(HAT_KEY_MAP[cfg.hat]);
      if (hatImg) ctx.drawImage(hatImg, 36, -18, 228, 156);
    }

    // L8a: Optional held weapon anchored at canonical right-hand grip
    if (weapon && typeof FusionRenderer !== "undefined" && FusionRenderer.getWeaponSnapshotURL) {
      const wUrl = FusionRenderer.getWeaponSnapshotURL(weapon);
      if (wUrl && typeof Image !== "undefined") {
        const wImg = _avatarImgCache["wpn:" + wKey] || new Image();
        if (!_avatarImgCache["wpn:" + wKey]) {
          wImg.onload = notifyAvatarReady;
          wImg.src = wUrl;
          _avatarImgCache["wpn:" + wKey] = wImg;
        }
        if (wImg.complete && wImg.naturalWidth > 0) {
          const wSize = 112;
          const drawX = GRID.gripX - wSize * GRID.weaponHandleX;
          const drawY = GRID.gripY - wSize * GRID.weaponHandleY;
          ctx.drawImage(wImg, drawX, drawY, wSize, wSize);
        }
      }
    }

    _avatarCompCache[cacheKey] = c;
    return c;
  }

  function getPortraitURL(config, mood, weapon) {
    const composed = getComposedCanvas(config, mood, weapon);
    if (composed) {
      try { return composed.toDataURL("image/png"); } catch (_) {}
    }
    if (typeof AvatarRenderer !== "undefined" && AvatarRenderer && typeof AvatarRenderer.getPortraitURL === "function") {
      return AvatarRenderer.getPortraitURL("player", mood || "main");
    }
    return null;
  }

  function drawPlayerAvatar(ctx, x, y, size, opts) {
    if (!ctx) return;
    const o = opts || {};
    const composed = getComposedCanvas(o.config, o.mood || "idle", o.weapon || null);
    if (composed) {
      ctx.drawImage(composed, x, y, size, size);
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
    return true;
  }

  return {
    GRID: GRID,
    LAYERS: LAYERS,
    SKIN_TONES: SKIN_TONES,
    HAIR_STYLES: HAIR_STYLES,
    HAIR_COLORS: HAIR_COLORS,
    FACE_STYLES: FACE_STYLES,
    STARTER_OUTFITS: STARTER_OUTFITS,
    STARTER_EYEWEAR: STARTER_EYEWEAR,
    WARDROBE_CATALOG: WARDROBE_CATALOG,
    getWardrobeItem: getWardrobeItem,
    getLayerPreviewURL: getLayerPreviewURL,
    preloadAll: preloadAll,
    getComposedCanvas: getComposedCanvas,
    createDefaultConfig: createDefaultConfig,
    normalizeConfig: normalizeConfig,
    getPortraitURL: getPortraitURL,
    drawPlayerAvatar: drawPlayerAvatar,
    clearCache: clearCache
  };
})();
