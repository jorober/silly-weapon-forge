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
    { id: "hat_bucket", name: "Backyard Bucket Helm", slot: "hat", source: "shop", tier: 3, cost: 280 },
    { id: "hat_tricorne", name: "Pirate Tricorne", slot: "hat", source: "shop", tier: 8, cost: 720 },
    { id: "hat_knight_plume", name: "Knight Plume Helm", slot: "hat", source: "shop", tier: 12, cost: 1450 },
    { id: "hat_wizard_star", name: "Wizard Starry Hat", slot: "hat", source: "shop", tier: 16, cost: 2650 },

    // Eyewear (Shop - 5)
    { id: "eye_googly", name: "Googly Prank Glasses", slot: "eyewear", source: "shop", tier: 1, cost: 120 },
    { id: "eye_pixel", name: "Pixel Shades", slot: "eyewear", source: "shop", tier: 4, cost: 340 },
    { id: "eye_pool_goggles", name: "Pool Champ Goggles", slot: "eyewear", source: "shop", tier: 7, cost: 620 },
    { id: "eye_monocle", name: "Appraiser's Monocle", slot: "eyewear", source: "shop", tier: 11, cost: 1180 },
    { id: "eye_cyber_visor", name: "X-Ray Cyber Visor", slot: "eyewear", source: "shop", tier: 15, cost: 2150 },

    // Outfits (Shop - 5)
    { id: "out_duct_jacket", name: "Duct-Tape Jacket", slot: "outfit", source: "shop", tier: 2, cost: 210 },
    { id: "out_battle_sweater", name: "Grandma's Battle Sweater", slot: "outfit", source: "shop", tier: 5, cost: 480 },
    { id: "out_pirate_coat", name: "Pirate Galley Coat", slot: "outfit", source: "shop", tier: 9, cost: 920 },
    { id: "out_ninja_gi", name: "Ninja Stealth Gi", slot: "outfit", source: "shop", tier: 12, cost: 1550 },
    { id: "out_hazmat_coat", name: "Hazmat Lab Coat", slot: "outfit", source: "shop", tier: 16, cost: 2800 },

    // Capes & Auras (Shop - 4)
    { id: "aura_towel_cape", name: "Towel Cape", slot: "aura", source: "shop", tier: 3, cost: 260 },
    { id: "aura_bubble_stream", name: "Bubble Stream Aura", slot: "aura", source: "shop", tier: 7, cost: 690 },
    { id: "aura_disco_halo", name: "Disco Sparkle Halo", slot: "aura", source: "shop", tier: 11, cost: 1380 },
    { id: "aura_void_mantle", name: "Void Nebula Mantle", slot: "aura", source: "shop", tier: 17, cost: 3200 },

    // Exclusive Prestige Trophy Drops (6 Milestones)
    { id: "hat_cardboard_crown", name: "Cardboard Crown", slot: "hat", source: "trophy", milestone: "boss_t1_principal" },
    { id: "hat_chef_toque", name: "Chef's Flame Toque", slot: "hat", source: "trophy", milestone: "boss_t4_chef" },
    { id: "hat_arcade_phones", name: "Arcade Neon Headphones", slot: "hat", source: "trophy", milestone: "boss_t10_dj_or_dex10" },
    { id: "hat_tesla_crown", name: "Tesla Coil Crown", slot: "hat", source: "trophy", milestone: "boss_t14_scientist" },
    { id: "set_golden_monarch", name: "Golden Duck Monarch Set", slot: "hat_outfit", source: "trophy", milestone: "boss_t18_butterscotch_or_dex18" },
    { id: "aura_supernova_wings", name: "Supernova Wings", slot: "aura", source: "trophy", milestone: "boss_t20_alien" }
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

  function getPortraitURL(config, mood) {
    if (typeof AvatarRenderer !== "undefined" && AvatarRenderer && typeof AvatarRenderer.getPortraitURL === "function") {
      return AvatarRenderer.getPortraitURL("player", mood || "main");
    }
    return null;
  }

  function drawPlayerAvatar(ctx, x, y, size, opts) {
    if (!ctx) return;
    if (typeof AvatarRenderer !== "undefined" && AvatarRenderer && typeof AvatarRenderer.drawBattleAvatar === "function") {
      AvatarRenderer.drawBattleAvatar(ctx, "player", x, y, size, opts || {});
    }
  }

  function clearCache() {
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
    createDefaultConfig: createDefaultConfig,
    normalizeConfig: normalizeConfig,
    getPortraitURL: getPortraitURL,
    drawPlayerAvatar: drawPlayerAvatar,
    clearCache: clearCache
  };
})();
