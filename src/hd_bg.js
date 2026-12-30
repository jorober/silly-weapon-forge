// Fallback empty map; build.ps1 injects assets/webp/bg/ as embedded base64 (index.html) or external WebP paths (dist/index.html).
// Supported per-tier battle keys: "bg_tier_01" .. "bg_tier_20" (with automatic fallback to nearest lower tier / "bg_biome_1_scrapyard" .. "bg_biome_5_vault").
const HD_BG_ART = {};
