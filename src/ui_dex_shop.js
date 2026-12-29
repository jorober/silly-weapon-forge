/* ============================================================================
   SILLY WEAPON FORGE v6 - OPPONENT DEX, SHOP WARDROBE & UPSELL SEAM (WAVE 0)
   Canonical Biome Era metadata (E0-E5), Opponent Dex record normalization,
   and safe hook seams for Waves 3-4 extraction.
   Zero DOM lookups or side effects on load.
   ============================================================================ */

const UIDexShop = (() => {
  const BIOME_ERAS = [
    { id: "E0", label: "Junk Drawer Basics", minTier: 0, maxTier: 0 },
    { id: "E1", label: "Backyard Scrapyard", minTier: 1, maxTier: 4 },
    { id: "E2", label: "Kitchen & Poolside", minTier: 5, maxTier: 8 },
    { id: "E3", label: "Neon Arcade & Garage", minTier: 9, maxTier: 12 },
    { id: "E4", label: "Mad Scientist Reactor", minTier: 13, maxTier: 16 },
    { id: "E5", label: "Cosmic Chaos Vault", minTier: 17, maxTier: 20 }
  ];

  let deps = {
    renderOpponentDex: null,
    renderShopWardrobe: null,
    renderUpsellStrip: null
  };

  function init(overrides) {
    if (!overrides || typeof overrides !== "object") return;
    if (typeof overrides.renderOpponentDex === "function") deps.renderOpponentDex = overrides.renderOpponentDex;
    if (typeof overrides.renderShopWardrobe === "function") deps.renderShopWardrobe = overrides.renderShopWardrobe;
    if (typeof overrides.renderUpsellStrip === "function") deps.renderUpsellStrip = overrides.renderUpsellStrip;
  }

  function getBiomeEraForTier(tier, is20TierMode) {
    const t = typeof tier === "number" && !isNaN(tier) ? Math.floor(tier) : 1;
    if (!is20TierMode) {
      const idx = Math.max(1, Math.min(5, t));
      return BIOME_ERAS[idx];
    }
    if (t <= 0) return BIOME_ERAS[0];
    const eraIdx = Math.min(5, Math.ceil(t / 4));
    return BIOME_ERAS[eraIdx];
  }

  function createEmptyOpponentDexEntry() {
    return {
      seen: false,
      wins: 0,
      losses: 0,
      bestHit: 0,
      fastestKoSec: null,
      quotesSeen: []
    };
  }

  function normalizeOpponentDexEntry(raw) {
    const def = createEmptyOpponentDexEntry();
    if (!raw || typeof raw !== "object") return def;
    return {
      seen: !!raw.seen,
      wins: (typeof raw.wins === "number" && raw.wins >= 0) ? Math.floor(raw.wins) : 0,
      losses: (typeof raw.losses === "number" && raw.losses >= 0) ? Math.floor(raw.losses) : 0,
      bestHit: (typeof raw.bestHit === "number" && raw.bestHit >= 0) ? Math.floor(raw.bestHit) : 0,
      fastestKoSec: (typeof raw.fastestKoSec === "number" && raw.fastestKoSec >= 0) ? raw.fastestKoSec : null,
      quotesSeen: Array.isArray(raw.quotesSeen) ? raw.quotesSeen.slice() : []
    };
  }

  function renderOpponentDex(ctx) {
    if (deps.renderOpponentDex) return deps.renderOpponentDex(ctx);
    return false;
  }

  function renderShopWardrobe(ctx) {
    if (deps.renderShopWardrobe) return deps.renderShopWardrobe(ctx);
    return false;
  }

  function renderUpsellStrip(ctx) {
    if (deps.renderUpsellStrip) return deps.renderUpsellStrip(ctx);
    return false;
  }

  return {
    BIOME_ERAS: BIOME_ERAS,
    init: init,
    getBiomeEraForTier: getBiomeEraForTier,
    createEmptyOpponentDexEntry: createEmptyOpponentDexEntry,
    normalizeOpponentDexEntry: normalizeOpponentDexEntry,
    renderOpponentDex: renderOpponentDex,
    renderShopWardrobe: renderShopWardrobe,
    renderUpsellStrip: renderUpsellStrip
  };
})();
