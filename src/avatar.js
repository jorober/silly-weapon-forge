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
    headX: 162,
    headY: 108,
    crownY: 50,
    browY: 84,
    eyeY: 108,
    earY: 132,
    mouthY: 135,
    neckY: 166,
    shoulderY: 176,
    gripX: 242,
    gripY: 230,
    groundY: 304,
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
    { id: "aura_supernova_wings", name: "Supernova Wings", slot: "aura", source: "trophy", milestone: "boss_t20_alien", milestoneLabel: "Beat Zorp from Mars (T20)", tag: "Radiant wings awarded for defeating Zorp from Mars at Tier 20." }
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
      eyewear: null,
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

  function parseHexRGB(hex) {
    const clean = String(hex || "#f5c7a3").replace("#", "");
    const full = clean.length === 3 ? clean.split("").map(c => c + c).join("") : clean;
    const num = parseInt(full, 16);
    if (isNaN(num)) return [245, 199, 163];
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function tintImageToCanvas(img, hex, alpha, mode) {
    if (!img || !hex || typeof document === "undefined") return img;
    const w = img.naturalWidth || img.width || 320;
    const h = img.naturalHeight || img.height || 320;
    const tc = document.createElement("canvas");
    tc.width = w;
    tc.height = h;
    const tctx = tc.getContext("2d", { willReadFrequently: true });
    tctx.drawImage(img, 0, 0, w, h);

    // Luminance-aware pixel tinting: preserves crisp dark comic ink outlines & cel highlights
    try {
      const [tr, tg, tb] = parseHexRGB(hex);
      const imgData = tctx.getImageData(0, 0, w, h);
      const d = imgData.data;
      const isHair = mode === "hair";
      const isSkin = mode === "skin";
      const strength = typeof alpha === "number" ? alpha : (isHair ? 0.94 : 0.88);

      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3];
        if (a === 0) continue;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        // Protect dark ink outlines (#2b1612 / #472318) from ever getting washed out
        const inkLo = isSkin ? 72 : 62;
        const inkHi = isSkin ? 112 : 102;
        if (lum <= inkLo) continue;
        const inkWeight = lum >= inkHi ? 1 : (lum - inkLo) / (inkHi - inkLo);
        const eff = inkWeight * strength;

        let nr, ng, nb;
        if (isHair) {
          // Hair sources are neutral cel-shaded grayscale: multiply by swatch color + crisp highlight lift
          const shade = Math.min(1.12, lum / 216);
          nr = tr * shade;
          ng = tg * shade;
          nb = tb * shade;
          if (lum > 232) {
            const spec = ((lum - 232) / 23) * 0.42;
            nr = nr + (255 - nr) * spec;
            ng = ng + (255 - ng) * spec;
            nb = nb + (255 - nb) * spec;
          }
        } else if (isSkin) {
          // Mannequin source is warm peach (#f5c7a3): re-map color ratios while preserving cel shading
          nr = r * (tr / 245);
          ng = g * (tg / 199);
          nb = b * (tb / 163);
        } else {
          nr = tr;
          ng = tg;
          nb = tb;
        }

        d[i]     = Math.max(0, Math.min(255, Math.round(r + (nr - r) * eff)));
        d[i + 1] = Math.max(0, Math.min(255, Math.round(g + (ng - g) * eff)));
        d[i + 2] = Math.max(0, Math.min(255, Math.round(b + (nb - b) * eff)));
      }
      tctx.putImageData(imgData, 0, 0);
      return tc;
    } catch (_) {
      // Safe fallback if canvas pixel read is unavailable
      tctx.globalCompositeOperation = "source-atop";
      tctx.fillStyle = hex;
      tctx.globalAlpha = typeof alpha === "number" ? alpha : 0.42;
      tctx.fillRect(0, 0, w, h);
      tctx.globalCompositeOperation = "source-over";
      tctx.globalAlpha = 1;
      return tc;
    }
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
    if (!HD_AVATAR_ART[k]) return null;
    if (_avatarPreviewCache[k]) return _avatarPreviewCache[k];
    if (typeof document === "undefined") return HD_AVATAR_ART[k];
    const img = getAvatarLayerImg(k);
    if (!img) return HD_AVATAR_ART[k];
    const backKey = BACK_LAYER_MAP[k] || null;
    const backImg = backKey ? getAvatarLayerImg(backKey) : null;
    if (backKey && !backImg) return HD_AVATAR_ART[k];

    // Auto-crop canonical 320x320 registration layer into a clean centered 160x160 shop thumbnail
    try {
      const srcC = document.createElement("canvas");
      srcC.width = GRID.width;
      srcC.height = GRID.height;
      const sctx = srcC.getContext("2d");
      if (backImg) sctx.drawImage(backImg, 0, 0, GRID.width, GRID.height);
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
        const pad = 12;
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
        _avatarPreviewCache[k] = url;
        return url;
      }
    } catch (_) {}
    return HD_AVATAR_ART[k];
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

  const BACK_LAYER_MAP = {
    hair_bob: "hair_bob_back",
    hair_ponytail: "hair_ponytail_back",
    hat_headphones: "hat_headphones_back"
  };

  // Optional per-asset draw-rect overrides on canonical 320x320 grid (default is 1:1 [0, 0, 320, 320])
  const LAYER_TRANSFORMS = {};

  // Per-hat hair interaction rules: "hide" (full helm), "tuck" (clips tall hair at brim), "none" (headbands)
  const HAT_HAIR_MODE = {
    hat_knight:     { mode: "hide" },
    hat_bucket:     { mode: "tuck", cutY: 74, clipBack: true },
    hat_toque:      { mode: "tuck", cutY: 72, clipBack: true },
    hat_wizard:     { mode: "tuck", cutY: 74, clipBack: true },
    hat_tricorne:   { mode: "tuck", cutY: 72, clipBack: true },
    hat_cardboard:  { mode: "tuck", cutY: 60, clipBack: false },
    hat_duckcrown:  { mode: "tuck", cutY: 64, clipBack: false },
    hat_headphones: { mode: "none" },
    hat_tesla:      { mode: "none" }
  };

  const OUTFIT_CUFF_ANCHORS = {
    outfit_apron:     { lx: 70, ly: 233, la: 2.05, rx: 243, ry: 220, ra: -0.32 },
    outfit_hoodie:    { lx: 67, ly: 265, la: 1.88, rx: 246, ry: 229, ra: -0.22 },
    outfit_ducttape:  { lx: 72, ly: 248, la: 1.65, rx: 239, ry: 242, ra: 0.34 },
    outfit_sweater:   { lx: 67, ly: 256, la: 1.85, rx: 246, ry: 243, ra: 0.28 },
    outfit_pirate:    { lx: 77, ly: 239, la: 1.78, rx: 233, ry: 229, ra: 0.34 },
    outfit_ninja:     { lx: 76, ly: 246, la: 1.72, rx: 235, ry: 230, ra: 0.34 },
    outfit_hazmat:    { lx: 81, ly: 238, la: 1.78, rx: 231, ry: 234, ra: 0.34 },
    outfit_goldarmor: { lx: 83, ly: 229, la: 1.74, rx: 230, ry: 234, ra: 0.38 }
  };

  function drawCanonicalLayer(ctx, key, img) {
    if (!ctx || !img) return;
    const t = LAYER_TRANSFORMS[key];
    if (t && t.length === 4) {
      ctx.drawImage(img, t[0], t[1], t[2], t[3]);
    } else {
      ctx.drawImage(img, 0, 0, GRID.width, GRID.height);
    }
  }

  function applyHairHatTuck(img, cutY) {
    if (!img || !cutY || typeof document === "undefined") return img;
    const hc = document.createElement("canvas");
    hc.width = GRID.width;
    hc.height = GRID.height;
    const hctx = hc.getContext("2d");
    hctx.drawImage(img, 0, 0, GRID.width, GRID.height);
    hctx.globalCompositeOperation = "destination-out";
    // Softly erase upper spikes/rolls above the hat crown so tall hair never pokes through hats
    const grad = hctx.createLinearGradient(0, cutY - 10, 0, cutY + 10);
    grad.addColorStop(0, "rgba(0,0,0,1)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    hctx.fillStyle = "#000";
    hctx.fillRect(0, 0, GRID.width, Math.max(0, cutY - 10));
    hctx.fillStyle = grad;
    hctx.fillRect(0, Math.max(0, cutY - 10), GRID.width, 20);
    hctx.globalCompositeOperation = "source-over";
    return hc;
  }

  function adjustHex(hex, amount) {
    const clean = String(hex || "#f5c7a3").replace("#", "");
    const num = parseInt(clean.length === 3 ? clean.split("").map(c => c + c).join("") : clean, 16);
    if (isNaN(num)) return "#d99f78";
    const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
    const r = clamp(((num >> 16) & 255) + amount);
    const g = clamp(((num >> 8) & 255) + amount);
    const b = clamp((num & 255) + amount);
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  function maskMannequinLowerArms(img) {
    if (!img || typeof document === "undefined") return img;
    const mc = document.createElement("canvas");
    mc.width = GRID.width;
    mc.height = GRID.height;
    const mctx = mc.getContext("2d");
    mctx.imageSmoothingEnabled = true;
    mctx.imageSmoothingQuality = "high";
    mctx.drawImage(img, 0, 0, GRID.width, GRID.height);
    // Erase bare lower arms/hands on canonical 320x320 mannequin so limbs never poke out of sleeves
    mctx.globalCompositeOperation = "destination-out";
    mctx.fillStyle = "#000";
    // Left bare forearm & hanging hand
    mctx.beginPath();
    mctx.moveTo(0, 190);
    mctx.lineTo(124, 200);
    mctx.lineTo(120, 320);
    mctx.lineTo(0, 320);
    mctx.closePath();
    mctx.fill();
    // Right bare forearm & raised fist
    mctx.beginPath();
    mctx.moveTo(192, 180);
    mctx.lineTo(320, 175);
    mctx.lineTo(320, 275);
    mctx.lineTo(196, 260);
    mctx.closePath();
    mctx.fill();
    mctx.globalCompositeOperation = "source-over";
    return mc;
  }

  function drawChibiCuffHand(ctx, x, y, angle, skinHex, side, mood, isFrontGrip) {
    const base = skinHex || "#f5c7a3";
    const shade = adjustHex(base, -30);
    const hi = adjustHex(base, 24);
    const ink = "#2b1612";
    const isAttack = mood === "attack";
    const isHit = mood === "hit" || mood === "defeat";

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.84, 0.84);
    const moodRot = isAttack ? (side === "right" ? -0.18 : 0.14) : (isHit ? (side === "right" ? 0.22 : -0.20) : 0);
    ctx.rotate(angle + moodRot);

    if (isFrontGrip) {
      // Compact front-of-handle grip fingers over held weapon
      ctx.fillStyle = base;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(6, 2, 10.5, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.ellipse(6, 5.2, 8.5, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.beginPath();
      ctx.ellipse(6, 2, 10.5, 8.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Subtle wrist connector tucked inside cuff opening
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.ellipse(-3, 0, 7.5, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main rounded chibi hand / fist silhouette
    const rx = side === "right" ? 13.5 : 12.2;
    const ry = side === "right" ? 11.2 : 10.2;
    ctx.beginPath();
    ctx.ellipse(6.5, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = base;
    ctx.fill();

    // 2-tone cel shadow on underside
    ctx.save();
    ctx.clip();
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.ellipse(7, ry * 0.62, rx * 1.05, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    // Soft warm top highlight
    ctx.fillStyle = hi;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(5, -ry * 0.42, rx * 0.48, ry * 0.28, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Bold dark ink outline matching base_mannequin style
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.ellipse(6.5, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Chibi thumb + knuckle creases
    const thumbY = side === "right" ? -ry * 0.78 : -ry * 0.72;
    ctx.beginPath();
    ctx.ellipse(4.5, thumbY, 5.2, 4.0, side === "right" ? -0.35 : 0.35, 0, Math.PI * 2);
    ctx.fillStyle = base;
    ctx.fill();
    ctx.stroke();

    // Finger/knuckle notches for clean chibi readability
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    if (side === "right" || isAttack) {
      ctx.moveTo(11, -4.2);
      ctx.lineTo(17.2, -3.4);
      ctx.moveTo(11.5, 0.8);
      ctx.lineTo(18.0, 1.2);
      ctx.moveTo(10.5, 5.4);
      ctx.lineTo(16.2, 5.6);
    } else {
      ctx.moveTo(10.5, -3.4);
      ctx.lineTo(16.0, -2.8);
      ctx.moveTo(10.5, 2.2);
      ctx.lineTo(15.8, 2.6);
    }
    ctx.stroke();

    ctx.restore();
  }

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

    const skinHex = getSkinHex(cfg.skin);

    // L0: Aura / Cape (canonical 1:1 320x320)
    if (cfg.aura && AURA_KEY_MAP[cfg.aura]) {
      const auraKey = AURA_KEY_MAP[cfg.aura];
      const auraImg = getAvatarLayerImg(auraKey);
      if (auraImg) drawCanonicalLayer(ctx, auraKey, auraImg);
    }

    // L1: Back Hair & Back Hat Planes (behind body, neck, collars, and head)
    const hairKey = HAIR_KEY_MAP[cfg.hairStyle] || "hair_spiky";
    const hatKey = (cfg.hat && HAT_KEY_MAP[cfg.hat]) ? HAT_KEY_MAP[cfg.hat] : null;
    const hatHairRule = hatKey ? (HAT_HAIR_MODE[hatKey] || { mode: "none" }) : { mode: "none" };
    const hideHair = hatHairRule.mode === "hide";

    const backHairKey = BACK_LAYER_MAP[hairKey] || null;
    if (backHairKey && !hideHair) {
      const backHairImg = getAvatarLayerImg(backHairKey);
      if (backHairImg) {
        const clippedBack = (hatHairRule.mode === "tuck" && hatHairRule.clipBack && hatHairRule.cutY)
          ? applyHairHatTuck(backHairImg, hatHairRule.cutY)
          : backHairImg;
        const backHairDraw = cfg.hairColor
          ? tintImageToCanvas(clippedBack, getHairHex(cfg.hairColor), 0.94, "hair")
          : clippedBack;
        drawCanonicalLayer(ctx, backHairKey, backHairDraw);
      }
    }
    const backHatKey = hatKey ? (BACK_LAYER_MAP[hatKey] || null) : null;
    if (backHatKey) {
      const backHatImg = getAvatarLayerImg(backHatKey);
      if (backHatImg) drawCanonicalLayer(ctx, backHatKey, backHatImg);
    }

    // L2a/L3: Base Mannequin (lower bare arms/hands masked out, outline-preserving skin tone tint)
    const maskedBase = maskMannequinLowerArms(baseImg);
    const skinDraw = (cfg.skin && cfg.skin !== "peach")
      ? tintImageToCanvas(maskedBase, skinHex, 0.88, "skin")
      : maskedBase;
    drawCanonicalLayer(ctx, "base_mannequin", skinDraw);

    // L2b: Outfit + clean cel-shaded chibi hands anchored at canonical sleeve cuffs
    const outKey = OUTFIT_KEY_MAP[cfg.outfit] || "outfit_apron";
    const outImg = getAvatarLayerImg(outKey);
    const cuff = OUTFIT_CUFF_ANCHORS[outKey] || OUTFIT_CUFF_ANCHORS.outfit_apron;
    if (outImg) drawCanonicalLayer(ctx, outKey, outImg);

    // Draw skin-tone-matched cel-shaded hands cleanly attached to sleeve cuffs
    drawChibiCuffHand(ctx, cuff.lx, cuff.ly, cuff.la, skinHex, "left", m, false);
    drawChibiCuffHand(ctx, cuff.rx, cuff.ry, cuff.ra, skinHex, "right", m, false);

    // L4: Face (canonical 1:1 320x320, unified eye-line)
    const faceKey = m === "hit" ? "face_hit" : (m === "attack" ? "face_attack" : (FACE_KEY_MAP[cfg.faceStyle] || "face_idle"));
    const faceImg = getAvatarLayerImg(faceKey);
    if (faceImg) drawCanonicalLayer(ctx, faceKey, faceImg);

    // L5: Front Hair (canonical 1:1 320x320, outline-preserving tint, respects HAT_HAIR_MODE hide/tuck/none)
    if (!hideHair) {
      const hairImg = getAvatarLayerImg(hairKey);
      if (hairImg) {
        const tuckedHair = (hatHairRule.mode === "tuck" && hatHairRule.cutY)
          ? applyHairHatTuck(hairImg, hatHairRule.cutY)
          : hairImg;
        const hairDraw = cfg.hairColor
          ? tintImageToCanvas(tuckedHair, getHairHex(cfg.hairColor), 0.94, "hair")
          : tuckedHair;
        drawCanonicalLayer(ctx, hairKey, hairDraw);
      }
    }

    // L6: Eyewear (canonical 1:1 320x320, centered on unified eye-line)
    if (cfg.eyewear && EYE_KEY_MAP[cfg.eyewear]) {
      const eyeKey = EYE_KEY_MAP[cfg.eyewear];
      const eyeImg = getAvatarLayerImg(eyeKey);
      if (eyeImg) drawCanonicalLayer(ctx, eyeKey, eyeImg);
    }

    // L7: Hat / Crown (canonical 1:1 320x320)
    if (hatKey) {
      const hatImg = getAvatarLayerImg(hatKey);
      if (hatImg) drawCanonicalLayer(ctx, hatKey, hatImg);
    }

    // L8a: Optional held weapon anchored at right-hand cuff grip
    let drewWeapon = false;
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
          const wSize = 96;
          const drawX = cuff.rx - wSize * GRID.weaponHandleX;
          const drawY = cuff.ry - wSize * GRID.weaponHandleY;
          ctx.drawImage(wImg, drawX, drawY, wSize, wSize);
          drewWeapon = true;
        }
      }
    }

    // L8b: Front grip fingers over weapon handle
    if (drewWeapon) {
      drawChibiCuffHand(ctx, cuff.rx, cuff.ry, cuff.ra, skinHex, "right", m, true);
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
    for (const k in _avatarPreviewCache) {
      if (Object.prototype.hasOwnProperty.call(_avatarPreviewCache, k)) delete _avatarPreviewCache[k];
    }
    return true;
  }

  return {
    GRID: GRID,
    LAYERS: LAYERS,
    LAYER_TRANSFORMS: LAYER_TRANSFORMS,
    HAT_HAIR_MODE: HAT_HAIR_MODE,
    OUTFIT_CUFF_ANCHORS: OUTFIT_CUFF_ANCHORS,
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
