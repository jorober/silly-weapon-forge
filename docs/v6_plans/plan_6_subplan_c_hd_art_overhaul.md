# Silly Weapon Forge v6.2 — Sub-Plan C: HD Art Overhaul (Nav Icons, Cohesive Avatars & Battle VFX)

> **Target Repo:** `silly-weapon-forge` (Windows PowerShell 5.1 build/verify pipeline)
> **Architecture Invariants:** Zero runtime external dependencies; global script concat order in `build.ps1`; `schemaVersion: 6` save compatibility in `src/storage.js`; root offline `index.html < 15,000 KB` (`verify.ps1` Gate #8); mobile-first `>= 44px` touch targets and `>= 12px` typography floor.
> **Parallel Execution Safety:** Can run in parallel with **Sub-Plan D** on a separate git branch/worktree (merge shared files `build.ps1`, `verify.ps1`, `playtest/playtest_full.mjs`, and disjoint regions of `src/battle.js` & `src/game.js` once both finish, then run a single `build.ps1` + verification pass).

---

## 0. Pre-Flight Reality Checks & Guardrails

1. **Already-Built Assets (Do Not Re-Generate):** `assets/webp/ui/weapon_shatter_overlay.webp` and `assets/webp/ui/victory_coin_burst.webp` already exist and are checked by `verify.ps1`. Sub-Plan C only requires **6** AG UI images, not 8.
2. **Offline Bundle Size Ceiling (`index.html < 15,000 KB`):** Root `index.html` is currently `12,657.5 KB` (~`2.3 MB` headroom).
   * **Must prune** all 40 retired modular avatar layers (`base_mannequin`, `eye_*`, `face_*`, `hair_*`, `hat_*`, `outfit_*`) from `assets/hd_avatar_cutout/` and `assets/webp/avatar/`, keeping only the 5 `aura_*.webp` files plus the new cohesive hero/skin sprites.
   * **Keep `HD_VFX_ART` external in `dist/` only:** Do not base64-embed `assets/webp/vfx/` into the single-file offline `index.html` (let offline single-file mode fall back cleanly to the existing Canvas 2D primitives, mirroring how `Get-OfflineBgAllowSet` excludes `*_anim` BGs).
   * If embedded `HD_AVATAR_ART` still pushes `index.html` above `14,000 KB`, add an offline allowlist (`Get-OfflineAvatarAllowSet`) embedding only starter heroes + auras in root `index.html` while `dist/` serves all skins.
3. **Preserve All 6 Boss Trophies & Existing Saves:** Expanding the wardrobe skin list by 4 prestige trophy skins (costing `~$0.08` extra on Gemini Batch API) preserves all 6 boss milestones already wired into `checkWardrobeTrophies()` in `src/game.js` instead of cutting 4 trophies.

---

## 1. Asset Generation Routing

### Channel 1 — Generate in Antigravity (6 Images)
Save transparent PNG cutouts into `assets/hd_ui_cutout/` and export to `assets/webp/ui/`:
* **5 Bottom Nav Icons (`256×256` transparent cutouts, bold cel-shaded cartoon style matching `el_*.webp` & `gear_*.webp`):**
  * `nav_forge` (hammer & glowing anvil)
  * `nav_arena` (crossed silly swords / battle crest)
  * `nav_arsenal` (wooden rack / shield emblem)
  * `nav_shop` (striped workshop awning / coin pouch)
  * `nav_dex` (gold-starred encyclopedia book)
* **1 Turn-Order Race Track Frame (`720×72`, exact `10:1` aspect ratio matching `RACE_W=360, RACE_H=36`):**
  * `ui_race_track_frame` (riveted metallic/wood bezel with a transparent recessed central window and checkered/crossed-sword finish bezel on the right; measure exact inner-window pixel bounds after export, matching `crit_gauge_trim.webp`).

### Channel 2 — Generate via Paid Gemini Batch API (`gemini-nano-banana-2.1`, 50%-off Batch)
Create a dedicated reusable generator + sheet slicer script `tools/gen_art_pack_api.mjs` (modeled on `tools/gen_weapon_batch_api.mjs`, anchored to the chibi character style sheet `assets/hd_customers_sheets/knight__knight_defeat__grandma__principal.jpg` for avatars and crisp cel-shaded VFX anchor for effects):

1. **Cohesive Hero Presets & Wardrobe Costume Skins (48 sprites = 16 characters × 3 poses `_idle`, `_attack`, `_hit`, exported `320×320` transparent cutouts in `assets/hd_avatar_cutout/` → `assets/webp/avatar/`):**
   * **6 Free Starter Heroes:** `hero_01` .. `hero_06` (distinct, expressive chibi tinkerers with varied hair/skin/apron silhouettes — zero procedural hand overlays needed)
   * **6 Shop Costume Skins:** `skin_knight`, `skin_pirate`, `skin_ninja`, `skin_hazmat`, `skin_wizard`, `skin_ducttape` (mapped across shop tiers)
   * **4 Boss Trophy Skins + 1 Final Trophy Skin (preserves all 6 Boss Trophies alongside existing `aura_supernova_wings`):**
     * `skin_principal` (T1 Principal Strict trophy — replaces `hat_cardboard_crown`)
     * `skin_chef` (T4 Chef Sizzle trophy — replaces `hat_chef_toque`)
     * `skin_dj` (T10 DJ Sparkles / 10 KOs trophy — replaces `hat_arcade_phones`)
     * `skin_tesla` (T14 Dr. Fizz trophy — replaces `hat_tesla_crown`)
     * `skin_monarch` (T18 Queen Butterscotch / 18 KOs trophy — replaces `set_golden_monarch`)
   * **Retained Back-Layer Auras (5 existing files in `assets/webp/avatar/`):** `aura_towel`, `aura_bubbles`, `aura_disco`, `aura_void`, `aura_wings`.
   * *Estimated Batch API cost:* 16 `2×2` or `3×1` sheets @ `$0.027/sheet` ≈ **`$0.43 USD`**.

2. **Battle VFX Pack (23 sprites, `256×256` or `320×160` transparent cutouts in `assets/hd_vfx_cutout/` → `assets/webp/vfx/`):**
   * **Attack Motions (9):** `vfx_slash_arc`, `vfx_beam_stream`, `vfx_proj_fire`, `vfx_proj_water`, `vfx_proj_electric`, `vfx_proj_metal`, `vfx_proj_wood`, `vfx_proj_neutral`, `vfx_drop_anvil`
   * **Impact Bursts (2):** `vfx_hit_star`, `vfx_crit_burst`
   * **8 Mutation Blasts:** `vfx_mut_fizzy`, `vfx_mut_slime`, `vfx_mut_frost`, `vfx_mut_inferno`, `vfx_mut_volt`, `vfx_mut_void`, `vfx_mut_disco`, `vfx_mut_cosmic`
   * **4 Status Overlays:** `vfx_ice_block`, `vfx_goo_splat`, `vfx_stink_cloud`, `vfx_shield_bubble`
   * *Estimated Batch API cost:* 3 `3×3` sheets @ `$0.027/sheet` ≈ **`$0.08 USD`**.

---

## 2. Implementation Tasks

### C1. Replace Bottom 5 Nav SVGs with HD WebP Artwork
* **Files:** `src/template.html`, `src/styles.css`, `src/game.js`, `verify.ps1`
* **Changes:**
  1. **`src/template.html`:** Replace the 5 `<svg class="nav-svg">` blocks inside `<nav class="nav">` with `<img class="nav-icon-img" data-nav-art="nav_forge" width="24" height="24" alt="" />` (and `nav_arena`, `nav_arsenal`, `nav_shop`, `nav_dex`). Keep `<span class="nav-badge" id="navRackBadge">0/1</span>` inside `.nav-btn[data-tab="arsenal"]` (`playtest_full.mjs` asserts this).
  2. **`src/game.js`:** At boot, hydrate all `img[data-nav-art]` elements using `SpriteEngine.getUIArtURL(key)`.
  3. **`src/styles.css`:** Replace `.nav-btn.active .nav-svg`, `.nav-fill-hi`, `.nav-fill-base`, `.nav-accent` rules (lines ~5194–5216) with `.nav-icon-img` rules:
     * Inactive: `width: 24px; height: 24px; object-fit: contain; opacity: 0.78; filter: saturate(0.75); transition: transform 140ms var(--ease-spring), filter 140ms ease, opacity 140ms ease;`
     * Active (`.nav-btn.active .nav-icon-img`): `opacity: 1; filter: saturate(1.15) drop-shadow(0 2px 6px rgba(255, 202, 58, 0.48)); animation: navIconPop 260ms var(--ease-spring);`
  4. **`verify.ps1`:** Add `nav_forge.webp`, `nav_arena.webp`, `nav_arsenal.webp`, `nav_shop.webp`, `nav_dex.webp`, and `ui_race_track_frame.webp` to `$reqUiFiles`.

### C2. Cohesive Sprite Avatars, Wardrobe Refactor & Save Migration
* **Files:** `src/avatar.js`, `src/storage.js`, `src/game.js`, `src/template.html`, `src/styles.css`, `verify.ps1`, `playtest/playtest_full.mjs`
* **Changes:**
  1. **`src/avatar.js`:**
     * Delete `drawChibiCuffHand()`, `maskMannequinLowerArms()`, `tintImageToCanvas()`, `applyHairHatTuck()`, `OUTFIT_CUFF_ANCHORS`, `HAT_HAIR_MODE`, `SKIN_TONES`, `HAIR_STYLES`, `HAIR_COLORS`, `FACE_STYLES`.
     * Define `HERO_PRESETS` (`hero_01`..`hero_06`) and updated `WARDROBE_CATALOG` (16 items: 6 shop costume skins + 4 shop auras + 6 prestige boss trophy drops: `skin_principal`, `skin_chef`, `skin_dj`, `skin_tesla`, `skin_monarch`, `aura_supernova_wings`).
     * Update `createDefaultConfig()` to `{ heroId: "hero_01", skinId: null, aura: null }`.
     * Update `normalizeConfig(raw)` to migrate legacy v6 modular saves cleanly:
       * Map legacy `outfit` / `hat` IDs (e.g., `out_pirate_coat` / `hat_tricorne` → `skin_pirate`, `out_ninja_gi` → `skin_ninja`, `out_hazmat_coat` → `skin_hazmat`, `hat_knight_plume` → `skin_knight`, `hat_wizard_star` → `skin_wizard`, `out_duct_jacket` → `skin_ducttape`, `set_golden_monarch` → `skin_monarch`, `hat_cardboard_crown` → `skin_principal`, `hat_chef_toque` → `skin_chef`, `hat_arcade_phones` → `skin_dj`, `hat_tesla_crown` → `skin_tesla`).
       * Preserve valid `aura` IDs (`aura_towel_cape`, `aura_bubble_stream`, `aura_disco_halo`, `aura_void_mantle`, `aura_supernova_wings`).
       * Deterministically hash legacy `skin`/`hairStyle` into one of `hero_01`..`hero_06` when no `heroId` exists.
     * Update `getComposedCanvas(config, mood)` to composite `L0` optional aura (`AURA_KEY_MAP[cfg.aura]`) behind `L1` cohesive sprite (`(cfg.skinId || cfg.heroId) + "_" + (mood || "idle")`, falling back to `_idle`). Keep `getLayerPreviewURL(wardrobeId)` returning the `_idle` sprite or cropped aura thumbnail.
  2. **`src/storage.js`:**
     * Update fallback `avatarConfig` (lines 167–177) to `{ heroId: "hero_01", skinId: null, aura: null }`.
     * Add `ownedCosmetics` migration in `normalizeV6Fields()`: map owned legacy IDs to their new skin IDs, and refund full coin cost once (via a one-time `legacyCosmeticRefunded` guard) for retired standalone eyewear/hat items (`eye_googly`, `eye_pixel`, `eye_pool_goggles`, `eye_monocle`, `eye_cyber_visor`, `hat_bucket`, `out_battle_sweater`) so no player loses coins.
  3. **`src/game.js`:**
     * Update `checkWardrobeTrophies()` to award the 6 new trophy IDs (`skin_principal`, `skin_chef`, `skin_dj`, `skin_tesla`, `skin_monarch`, `aura_supernova_wings`).
     * Update `equipCosmetic()` / `isCosmeticEquipped()` for `slot: "skin"` and `slot: "aura"`.
     * Update `renderShopWardrobe()` to show 3 clean sections: `COSTUME SKINS`, `AURAS & CAPES`, and `PRESTIGE TROPHIES`.
     * Update `renderAvatarModal()` to display visual thumbnail tiles for **Starter Hero (`hero_01`..`hero_06`)**, **Owned Costume Skins** (`None` + unlocked skins), and **Owned Auras** (`None` + unlocked auras), keeping the `IDLE` / `ATTACK` / `HIT` mood preview tabs and updating `#avatarRandomBtn` to randomize across `HERO_PRESETS`, owned skins, and owned auras.
  4. **Asset Cleanup & Gate Updates:**
     * Delete the 40 retired modular PNGs from `assets/hd_avatar_cutout/` and run `node tools/export_webp.mjs` (which auto-prunes stale `.webp` files in `assets/webp/avatar/`).
     * Update `verify.ps1` lines 508–514: assert `hero_01_idle.webp` exists and `$avSrcCnt -ge 53` (`48` character pose sprites + `5` auras).
     * Update `playtest/playtest_full.mjs` lines 976–998 to match the new 16-card wardrobe (`wardCards === 16`), buying/equipping an unlocked T1 shop skin/aura, and selecting a hero/skin tile in `#avatarModal`.

### C3. Wire HD Race Track, Attack Animations & Battle VFX
* **Files:** `tools/export_webp.mjs`, `tools/verify_transparency.mjs`, `build.ps1`, `src/fusion_renderer.js`, `src/battle.js`, `verify.ps1`
* **Changes:**
  1. **`tools/export_webp.mjs`:** Add `{ name: 'vfx', src: path.join(ROOT, 'assets', 'hd_vfx_cutout'), dst: path.join(ROOT, 'assets', 'webp', 'vfx') }` to `GROUPS`.
  2. **`tools/verify_transparency.mjs`:** Add `vfx` to `GROUPS`. Allow translucent glow VFX (`vfx_beam_stream`, `vfx_shield_bubble`, `vfx_stink_cloud`) an exemption or relaxed `creamHaloPct` threshold if needed while keeping `cornerAlpha <= 10` and `transPct >= 10%` strict.
  3. **`build.ps1`:**
     * Detect `$webpVfxDir = Join-Path $webpSrc "vfx"`.
     * Emit `HD_VFX_ART` in the `dist/` external WebP map (`./assets/webp/vfx/`) via `New-WebpMapJs`.
     * In root single-file `index.html`, emit `const HD_VFX_ART = {};` (so offline `index.html` stays comfortably below `15,000 KB` and falls back to Canvas 2D primitives).
  4. **`src/fusion_renderer.js` (`SpriteEngine`):** Add `hasVfxArt(key)`, `getVfxArtImage(key)` with an image cache (`hdVfxImgCache`), and lazy/battle-entry preload helper `preloadVfxArt()` so VFX never pop in late.
  5. **`src/battle.js` (`drawTurnRaceTrack`):**
     * Preload `ui_race_track_frame` in `COMBAT_UI_ART_KEYS`.
     * Draw `ui_race_track_frame` over `RACE_W × RACE_H` (`360×36`), align `padL`/`padR`/lane Y coordinates to the measured transparent inner track window, clip lane fills and sticky-goo strips inside the window, and keep racer tokens crisp above the frame (preserving `playtest_full.mjs`'s `racePixels > 400 && rcH >= 28` check).
  6. **`src/battle.js` (`drawArenaFrame` & `session.vfxAnims`):**
     * Store `element` (`session.matchup.pType` / `rType`) and `dir` (`1` / `-1`) on `activeMotionBeam`, `activeProj`, and `activeDrop`.
     * Add `session.vfxAnims = []` stepped in `loop(now)` (`spawnVfxAnim(key, x, y, opts)`) for transient impacts (`vfx_hit_star`, `vfx_crit_burst`) and all 8 mutation blasts (`vfx_mut_<id>` triggered in `applyMutationAbility()`).
     * Replace primitive Canvas 2D drawing in `drawArenaFrame()` when `SpriteEngine.getVfxArtImage(key)` is loaded (retaining primitive Canvas 2D as automatic fallback when offline or unloaded):
       * `activeSwingArc` → rotated/flipped `vfx_slash_arc`
       * `activeMotionBeam` → tiled/stretched `vfx_beam_stream`
       * `activeProj` → directional `vfx_proj_<element>`
       * `activeDrop` → falling `vfx_drop_anvil`
       * Status overlays → `vfx_ice_block` (freeze), `vfx_goo_splat` (goo stacks), `vfx_stink_cloud` (stink stacks), `vfx_shield_bubble` (shield HP / void auto-parry / insured / shield flash)
     * Respect `SFX.isReducedMotion()` by skipping rapid rotation/strobe on VFX sprites.
  7. **`verify.ps1`:** Add a check confirming `assets/webp/vfx` and `dist/assets/webp/vfx` both contain all 23 VFX `.webp` files.

---

## 3. Verification Gates (Sub-Plan C)

```powershell
node tools/export_webp.mjs
powershell -ExecutionPolicy Bypass -File .\build.ps1
powershell -ExecutionPolicy Bypass -File .\verify.ps1
node tools/next_desc_batch.mjs --validate
node playtest/playtest_full.mjs
```

**Additional Acceptance Checks:**
* `index.html` size stays `< 15,000 KB` (target `< 14,000 KB`).
* Zero `requestfailed` / 404 errors in `playtest_full.mjs`.
* Visual screenshot review (`playtest-run-latest/*.png`): crisp bottom nav icons, cohesive avatars in HUD/Arena/Battle/Wardrobe/Avatar Modal, aligned race track frame, and live battle VFX sprites.
