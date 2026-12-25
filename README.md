# Silly Weapon Forge v3

A mobile-first arcade crafting & battle game where you combine **100 silly items across 5 unlockable tiers** into **HD cartoon fused weapons**, infuse them with **8 Elemental Mutations**, test them on a **destructible 100 HP pixel target dummy**, fight rivals in the **5-type Battle Arena**, and sell them to **10 quirky shop customers**!

Everything bundles into a **single zero-dependency `index.html`** (plus synced `dist/` for GitHub Pages / static hosting) — no internet required.

---

## What's New in v3
- **100 HD Cartoon Base Items & 90 HD Star Weapons**: Complete HD artwork across all 5 tiers, presented on unified dark-slate radial pedestals with pixel-art fallbacks for procedural blends.
- **5-Type Battle Arena & Weapon Rack**: Risk weapons in timed crit-bar clashes (`Water > Fire > Silly > Heavy > Electric > Water`), protect champions with tier-scaled Duct-Tape Insurance Shields, and climb the Hall of Fame.
- **Rebalanced Mutations & Actionable Shop Cravings**: Preview the active `+35%` Shop Craving directly on the Forge Anvil, with softened saturation curves and mutation-scoped market saturation.
- **Settings, Accessibility & Mobile Polish**: Landscape 2-column Forge layout, `>=44px` touch targets, readable `11px+` typography, `Escape` modal dismissal, `:focus-visible` outlines, styled Reset Confirmation modal, and SFX / Haptics / Reduce Shake & Flash toggles.
- **Weapon Dex & Mastery Badges**: Track crafted stats, Star Recipe clues, and 6 Mastery Badges.

---

## How to Play on Your Phone
- **Option A — Offline File**: Send `index.html` to your phone (Google Drive, email, AirDrop, WhatsApp, USB) and open it in your browser.
- **Option B — Remote Link**: Deploy the synced `dist/` folder (GitHub Pages or [Netlify Drop](https://app.netlify.com/drop)) to get a live PWA link you can **Add to Home Screen** on iPhone or Android.

---

## Editing & Rebuilding
All source modules live cleanly in `src/`:
- `src/items.js` — 100 items across 5 tiers
- `src/mutations.js` — 8 elemental mutations
- `src/recipes.js` — 90 Star Recipes + auto-mixer
- `src/customers.js` — 10 quirky customers & cravings
- `src/sprites_items_1.js`, `src/sprites_items_2.js`, `src/sprites_weapons.js` — pixel sprites & portraits
- `src/hd_items.js`, `src/hd_weapons.js` — 100 HD base items & 90 HD Star weapon artworks
- `src/fusion_renderer.js` — sprite engine, procedural fusion & dark-slate thumbnail pedestals
- `src/arena.js`, `src/battle.js`, `src/sfx.js` — dummy arena, 5-type clash battle system, and 8-bit synth + preferences
- `src/game.js`, `src/template.html`, `src/styles.css` — main loop, screens, modals & responsive styles

After editing any file in `src/`, run:
```powershell
powershell -ExecutionPolicy Bypass -File .\build.ps1
powershell -ExecutionPolicy Bypass -File .\verify.ps1
```
to regenerate and validate the single self-contained `index.html` and sync `dist/`!
