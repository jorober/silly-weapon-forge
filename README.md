# Silly Weapon Forge v6

A mobile-first arcade crafting, arena battle, and collection game where you combine **111 household & contraption items across 20 unlockable tiers** into **HD cartoon weapons** with **6,105 bespoke grounded-comedy descriptions**, infuse them with **8 Elemental Mutations**, test them on **6 destructible HD Target Dummies**, clash against **20 unique Chibi Tier Gate Bosses**, and customize your **Modular Player Avatar** with **24 Wardrobe cosmetics**.

Builds cleanly into both a **zero-dependency offline single-file `index.html`** and a **synced `dist/` WebP PWA** with hashed Service Worker asset caching.

---

## Highlights in v6
- **Lean Starter Tier & 20-Tier Progression (`schemaVersion: 6`)**: `6` free `T0` starters + `20 × 5 = 100` Shop Supplies + `2` Permanent Precision Tools (`ruler`, `calipers`) + `3` Single-Use Consumable Boosters (`guitaramp`, `carturbo`, `nitrokit`) = **111 unique items**, all with `defense` (`10–95`) linked to Max HP and Brace bonuses.
- **100% Bespoke Grounded Comedy (`6,105 / 6,105`)**: Every pair across `STAR_RECIPES` (90), `ANTI_RECIPES` (12), `EASTER_EGG_RECIPES` (10), and `COMBO_DESCS` (5,993) is unique, plain-ASCII, and validated via `tools/next_desc_batch.mjs --validate`.
- **Deep Turn-Order Combat & Skill Bars**: Shared `28px` Turn-Order Race Track above `#battleCanvas`, continuous `T0–T20` HP curve, paid single-use `Brace Kit` (5-tap dial), dynamic Crit Gauge (`<canvas id="critGaugeCanvas">` + forged-iron trim), Parry pattern trace, Counter rhythm taps, 7 visual Physical Traits (`0–1` cap with tappable popovers), and anti-exploit `<= 50%` paid salvage cap (unsellable `T0` crafts use `SCRAP (FREE)`).
- **Mobile-First 5-Tab Frosted Glass UI**: `FORGE | ARENA | ARSENAL | SHOP | DEX` with `>= 44px` touch targets, `>= 12px` typography floor, universal tap-to-inspect (`🔍`), `SILLY` retired from UI, Forge `[Slot 1] + [Slot 2] = [Preview / ???]` with `⇄` priority swap, **Option A** `🧪 MUTATE`, and **Arena Layout A** (*Duel Stage Carousel*) with persisted `tierRivals`.
- **Full Saturday-Morning HD Cartoon Pipeline**: `547` transparency-verified assets (`111` items, `281` weapons, `40` `320×320` chibi portraits, `31` UI/dummy sprites incl. battered states & `dummy_wreckage`, `40` battle cut-ins, `43` modular avatar layers, `5` biome arena BGs, `3` dummy workshop BGs).
- **Opponent Dex, Battle Cut-Ins & Avatar Creator**: `DEX > OPPONENTS` 3-column Biome Era grid with `NORMAL ↔ DEFEATED` portraits, signature weapon inspection, bios & collected quotes; lightly animated Cut-Ins (`FULL | COMPACT | OFF` in Settings); `SHOP > WARDROBE` (`18` coin-bought cosmetics + `6` prestige trophy drops); and HUD-accessible Avatar Creator.
- **Equal-Power Adaptive Soundtrack**: Unified `ambient` shuffle bag (`forge_01..03`, `shop_01`), `arena_01`, `victory_01` (carries smoothly into Sell after Victory), landing autoplay with `♪ TAP FOR MUSIC` fallback, and dynamic stinger ducking.

---

## How to Play on Your Phone
- **Option A — Offline File**: Send `index.html` to your phone and open it in your browser (100% self-contained, zero external network dependencies).
- **Option B — Live PWA**: Deploy `dist/` (GitHub Pages or static hosting) to install **Add to Home Screen** with automatic hashed `ASSET_CACHE` updates (`dist/sw.js` + `dist/version.json`).

---

## Source Layout
- `src/items.js`, `src/types.js`, `src/mutations.js` — 111 items, 6 physics types, 7 traits, 8 mutations
- `src/recipes.js`, `src/combo_descs.js` — 90 Star + 12 Anti + 10 Egg + 5,993 bespoke combo descriptions
- `src/personas.js`, `src/customers.js`, `src/avatar.js` — 20 rival personas, banter packs, `dexBio`, modular `AvatarComposer` + 24 wardrobe items
- `src/battle.js`, `src/arena.js` — ATB/Race-Track combat, QTEs, cut-ins, biomes, and 6 HD Target Dummies
- `src/ui_inspect.js`, `src/ui_arena.js`, `src/ui_dex_shop.js` — universal inspector/trait popovers, Arena Layout A, Tier Jump Grid & post-battle upsells
- `src/music.js`, `src/sfx.js`, `src/storage.js`, `src/updater.js` — Web Audio equal-power mixer, synth SFX + prefs, `schemaVersion: 6` migration, PWA updater
- `src/game.js`, `src/template.html`, `src/styles.css` — main loop, screens, modals, frosted glass design system

---

## Build & Verification Commands (Windows PowerShell)
```powershell
# 1. Dual build (offline single-file index.html + synced dist/ WebP PWA)
powershell -ExecutionPolicy Bypass -File .\build.ps1

# 2. Complete static, asset, transparency & headless simulation suite
powershell -ExecutionPolicy Bypass -File .\verify.ps1

# 3. Validate 6,105 bespoke combo descriptions
node tools/next_desc_batch.mjs --validate
node tools/next_desc_batch.mjs --stats

# 4. Run full live Playwright & Visual QA suite against dist/
node playtest/playtest_full.mjs
```
