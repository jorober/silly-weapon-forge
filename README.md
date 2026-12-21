# Silly Weapon Forge v2 — Mega-Expansion

A mobile-first, pixel-art retro arcade game where you combine **100 silly items across 5 unlockable tiers** into **unified fused weapons**, infuse them with **8 Elemental Mutations**, test them on a **destructible 100 HP pixel target dummy**, and sell them to **10 quirky shop customers**!

Everything bundles into a **single zero-dependency `index.html`** — no internet required, ready to send to your phone or drag-and-drop onto free static hosting.

---

## What's New in v2
- **Unified Fused Weapon Pixel Art**: 64 bespoke hand-drawn **24×24 fused Star weapon sprites** + a **Modular 24×24 Weapon Fusion Engine** (10 chassis × 16 fused motifs × 10 surface textures + unified 1px outline) so *all 4,950 combos* look like one genuine weapon!
- **3rd Slot — Elemental Mutations**: Infuse *Fizzy Soda, Slime Goop, Frostbite, Inferno, Volt-Zap, Shadow Void, Rainbow Disco,* or *Cosmic Nova* at a high per-forge coin cost for live animated weapon auras, crazy dummy FX, and big price multipliers.
- **5 Progression Tiers & Per-Craft Fees**: *Junk Drawer → Backyard & Kitchen → Garage & Arcade → Mad Scientist Lab → Legendary Chaos Vault*. Tier 1 items are always **0 ★** to forge so you can never get stuck!
- **100 Pixel-Art Items (5×!) & 90 Star Recipes**: Includes the original trio (*Ink-Slugger Bat*, *Pillow-Chucks*, *Pebble Popper Slingshot*) plus dozens of hilarious new combos.
- **Destructible Target Dummy**: Live pixel HP bar (`100/100`) and **5 visual stages of destruction**: *Pristine → Scuffed → Battered → Hanging by a Thread → OBLITERATED!* (plus `ONE-SHOT OVERKILL!!`, cozy `0 DMG` hearts, and instant `NEW DUMMY` respawn!).
- **10 Quirky Customers + Elemental Cravings**: Bonus `+35%` payouts when you match a buyer's craving!

---

## How to Play on Your Phone
- **Option A — Offline File**: Send `index.html` to your phone (Google Drive, email, AirDrop, WhatsApp, USB) and open it in your browser.
- **Option B — Remote Link**: Drag and drop the `silly-weapon-forge` folder onto [Netlify Drop](https://app.netlify.com/drop) to get a live link you can **Add to Home Screen** on iPhone or Android.

---

## Editing & Rebuilding With Your Nephew
All source modules live cleanly in `src/`:
- `src/items.js` — 100 items across 5 tiers
- `src/mutations.js` — 8 elemental mutations
- `src/recipes.js` — 90 Star Recipes + auto-mixer
- `src/customers.js` — 10 quirky customers & cravings
- `src/sprites_items_1.js`, `src/sprites_items_2.js` — 100 item sprites + 10 customer portraits
- `src/sprites_weapons.js`, `src/fusion_renderer.js` — 64 fused Star sprites + modular fusion engine
- `src/arena.js`, `src/sfx.js` — dummy destruction, attack choreographies, and 8-bit synth

After editing any file in `src/`, run:
```powershell
powershell -ExecutionPolicy Bypass -File .\build.ps1
powershell -ExecutionPolicy Bypass -File .\verify.ps1
```
to regenerate and validate the single self-contained `index.html`!
