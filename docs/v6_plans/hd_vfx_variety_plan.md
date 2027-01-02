# Silly Weapon Forge — Cohesive Nano Banana HD Battle VFX Variety Plan

> **Why this direction:** Side-by-side in-arena testing (`vfx_original_vs_veo_compare_v1.png` and `vfx_basic_attacks_compare_v1.png`) proved that our existing **Nano Banana HD Cartoon WebP VFX** match our weapons, characters, and cel-shaded backgrounds vastly better than black-keyed Veo video clips (exact ink outline weight, zero rectangular frame cutoffs, crisp scale, ~15–24 KB each).
> Rather than using Veo video overlays for weapon impacts, we get far better battle variety — and 100% cohesive Saturday-morning cartoon art — by **expanding our Nano Banana HD VFX library** and distributing varied impacts, slashes, beams, drops, and projectiles across elements, traits, and flagship combos.

---

## 1. Current Baseline (32 Nano Banana HD VFX Sprites)
Already live in `assets/webp/vfx/` (lossless cutouts in `assets/hd_vfx_cutout/`):
- **Core impacts (3):** `vfx_hit_star`, `vfx_crit_burst`, `vfx_spark_burst`
- **Motion overlays (10):** `vfx_slash_arc`, `vfx_beam_stream`, `vfx_drop_anvil`, `vfx_drop_bomb`, `vfx_proj_{electric,fire,metal,neutral,water,wood}`
- **Mutation blasts (8):** `vfx_mut_{fizzy,slime,frost,inferno,disco,volt,void,cosmic}`
- **Status / trait overlays (11):** `vfx_banana_peel`, `vfx_goo_splat`, `vfx_ice_block`, `vfx_ink_splat`, `vfx_lightning_bolt`, `vfx_scorch_mark`, `vfx_shield_bubble`, `vfx_smoke_puff`, `vfx_sonic_wave`, `vfx_spring_coil`, `vfx_stink_cloud`

### Unused / Underused Gems Already in the Repo!
Notice several existing crisp Nano Banana VFX sprites aren't even distributed across weapons yet:
- `vfx_drop_bomb` (currently only `vfx_drop_anvil` is used for all `drop` weapons!)
- `vfx_spark_burst`, `vfx_ink_splat`, `vfx_lightning_bolt`, `vfx_scorch_mark`, `vfx_smoke_puff`

---

## 2. Proposed Expansion (~20–24 New Nano Banana HD Cartoon VFX)

All generated on flat cream `#F4EFE6` using the exact existing Nano Banana cartoon cutout pipeline (`assets/hd_vfx_cutout/` → `tools/export_webp.mjs` → `verify_transparency.mjs`), guaranteed `< 25 KB` WebP each and 100% consistent line weight:

### A. Element-Specific Impact Bursts (7–8 sprites)
Right now, every basic hit uses `vfx_hit_star` regardless of whether you hit with Water, Fire, Wood, Metal, Electric, Astral, or Chaos!
- `vfx_hit_fire` — fiery comic ember burst
- `vfx_hit_water` — bubbly aqua splash burst
- `vfx_hit_electric` — spiky yellow zig-zag zap pop
- `vfx_hit_wood` — cartoon leaf/splinter/bonk burst
- `vfx_hit_metal` — gleaming metallic clang star-flash
- `vfx_hit_astral` — indigo/cyan starlight nova burst (T10+ Apex)
- `vfx_hit_chaos` — glitchy magenta/lime cartoon wild-splat burst (T15+ Apex)

### B. Motion-Specific & Element-Colored Overlays (~10 sprites)
Give each of the 5 weapon motions (`swing`, `beam`, `shoot`, `spin`, `drop`) multiple visual flavors tied to the weapon's element/items:
- **Projectiles (`shoot`):** Add missing Apex projectiles `vfx_proj_astral` & `vfx_proj_chaos` (currently fall back to `vfx_proj_neutral`).
- **Slashes (`swing`):** Add 3 flavored arcs (`vfx_slash_fire`, `vfx_slash_electric`, `vfx_slash_water` / `vfx_slash_astral`) alongside `vfx_slash_arc`.
- **Beams (`beam`):** Add 3 flavored beams (`vfx_beam_fire`, `vfx_beam_electric`, `vfx_beam_astral`) alongside cyan `vfx_beam_stream`.
- **Drops (`drop`):** Wire existing `vfx_drop_bomb` for Fire/Chaos/Explosive combos + add 2 fun silly cartoon drops (`vfx_drop_piano` or `vfx_drop_rubberduck` / `vfx_drop_meteor` for Astral) so `drop` weapons feel hilariously varied!
- **Spin (`spin`):** Add `vfx_spin_whirl` (clean cel-shaded wind/motion swirl ring around spinning weapons, matching ink style).

### C. Crit & Combo Signature Accents (3–4 sprites)
- `vfx_crit_astral` & `vfx_crit_chaos` — distinct late-game Apex crit bursts so unlocking Astral (T10) and Chaos (T15) feels visually thrilling on every crit!
- `vfx_parry_clang` — crisp golden cartoon parry-deflect cross-flash when landing `PERFECT PARRY!`.
- `vfx_counter_flash` — vibrant cyan/gold counter-clash burst on `GODLIKE COUNTER!`.

---

## 3. Distribution Rules in `src/battle.js`
1. **Element-driven defaults:** `spawnHitVfx(element, isCrit)` picks `vfx_hit_<element>` (or `vfx_crit_<element>` / `vfx_crit_burst`) with deterministic variation so every element *feels* visually distinct on contact.
2. **Weapon-recipe flavor mapping (`getMotionVfxKey(weapon, motion)`):**
   - `drop`: Explosive/Fire items → `vfx_drop_bomb`, Astral/Space items → `vfx_drop_meteor`, Silly/Rubber/Pool items → `vfx_drop_rubberduck`, Heavy/Metal items → `vfx_drop_anvil`.
   - `beam` / `swing` / `shoot`: Automatically select element-matched HD sprite (`vfx_beam_<el>`, `vfx_slash_<el>`, `vfx_proj_<el>`) with clean fallback to the base sprite.
3. **Engine-driven kinetic juice (zero AI video artifacts):**
   - Pair each crisp HD sprite with brief squash/pop tweening (`0.55 → 1.15 → 1.0`), directional flip/tilt matching attacker side, hit-stop, and element-colored Canvas 2D sparks/streaks.
   - Keep `vfx_mut_*` spinning/pulsing cleanly on Mutation Blasts and ensure they never collide with the diagonal Cut-In band.

---

## 4. Acceptance Criteria (for Fresh Chat Implementation)
- All new VFX cutouts pass `tools/verify_transparency.mjs` (`0` cream halos, `0` corner leaks).
- All 8 elements (including `ASTRAL` & `CHAOS`) and all 5 weapon motions visually verified via live arena contact sheets before sign-off.
- `build.ps1` + `verify.ps1` pass 100%, keeping offline `index.html < 15 MB`.
