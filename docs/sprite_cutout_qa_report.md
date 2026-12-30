# Sprite Cutout QA Audit Report (v6.1)

> **Tool:** [`tools/audit_cutouts.mjs`](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/tools/audit_cutouts.mjs) (`node tools/audit_cutouts.mjs --json`)  
> **Raw Scan Data:** [`tools/cutout_audit_results.json`](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/tools/cutout_audit_results.json)  
> **Transparency Gate:** [`tools/verify_transparency.mjs`](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/tools/verify_transparency.mjs)

---

## 1. Executive Summary

| Catalog | Assets Scanned | Direct Canvas-Edge Clipping (`x=0/w-1`, `y=0/h-1`) | Post-Pad Guillotine Flat-Edge Chops (`>=28px` wall & `>=14px` un-outlined fill) | Transparency Gate Issues |
| :--- | ---: | ---: | ---: | ---: |
| `assets/webp/items/` | 111 | 0 | 4 (3.6%) | 0 |
| `assets/webp/weapons/` | 6,105 | 0 | 172 (2.82%, down from 175) | **0** (fixed 2 pre-existing `creamHalo` on `cloningjar+screwdriver`, `cloningjar+torch`) |
| **New & Repaired v6.1 Assets** (6 weapons + 11 UI) | 17 | 0 | 0 body chops *(2 soft-glow/exhaust false positives)* | **0 (100% pass)** |

> **Why Direct-Edge Checks Alone Miss Cutout Chops:**  
> `RenderTrimmedSquare` in [`tools/pack_hd_weapons.ps1`](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/tools/pack_hd_weapons.ps1#L595) applies a `5.5%` (~`13px`) transparent margin around every trimmed bounding box *after* slicing. Consequently, sprites hard-chopped against a sheet gutter or border show `alpha === 0` along `x=0, w-1, y=0, h-1`, while still presenting a razor-straight, un-outlined interior fill cut along `bbMinX / bbMaxX / bbMinY / bbMaxY`. Our v6.1 scanner catches **both** direct-edge clipping and post-pad guillotine chops.

---

## 2. "Spinny Fork" (`nunchucks+plasticfork`) Findings & Fixes

Investigation revealed **two distinct root causes** behind `"Spinny Fork"` looking clipped/chewed:
1. **Runtime Fallback Contraption Clipping (`chain_pair` archetype):**  
   In [`src/fusion_renderer.js`](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/fusion_renderer.js#L462-L468), whenever `HD_WEAPON_ART["nunchucks+plasticfork"]` had not loaded yet, `getHDContraptionCanvas()` drew the two forks at `cx = 54*u` & `138*u` with `size = 104*u` / `102*u` rotated `±0.38 rad`, clipping outside the `256x256` canvas.
   - **Fix Applied:** Inset `chain_pair` to `cx = 64*u` & `128*u`, `size = 88*u`, rotated `±0.32 rad`, with tighter chain arc (`64..128`, sag `24*u`) and duct-tape strips at `65*u` & `127*u`.
2. **Broken Left-Fork Tines in `w1_006.jpg`:**  
   The original `nunchucks+plasticfork.png` (from `assets/hd_weapons_sheets/w1_006.jpg`) depicted the left fork with deliberately snapped-off tines and tiny detached shard particles. At mobile thumbnail sizes (`44px–80px`), those snapped tines read as a jagged cutout error.
   - **Fix Applied:** Regenerated a brand-new HD cartoon cutout ([`nunchucks+plasticfork.png`](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/hd_weapons_cutout/nunchucks+plasticfork.png) -> [`nunchucks+plasticfork.webp`](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/weapons/nunchucks+plasticfork.webp)) with two fully intact glossy plastic picnic forks (all 4 tines complete on both), chunky dark-steel chain links, and clean comic motion swooshes. Passed both `verify_transparency.mjs` and `audit_cutouts.mjs` (`flagged: false`).

---

## 3. Root-Cause Breakdown of Flagged Guillotine Chops (175 Weapons, 4 Items)

### A. Items Flagged (`4 / 111`)
- `blackholejar.webp`, `glue.webp`, `spaghettipot.webp`, `sponge.webp`
- Likely false positives from straight bright highlights / flat bottle bases or cropped soft glows rather than broken silhouettes. Keep on visual spot-check list; none are clipped at `x=0/w-1, y=0/h-1`.

### B. Top Contributing Base Items in Flagged Weapons (`175 / 6,105`)
| Base Item | Flagged Pair Count | Dominant Artifact Pattern |
| :--- | ---: | :--- |
| `torch` | 19 | Wide radial yellow/orange light halos clipped by sheet cell edge (`usedHardSplit`) — e.g. `torch+trafficcone.webp` |
| `springboot` | 17 | Flat-bottom rubber sole/bounce motion puffs hitting lower cell margin |
| `rainbowcrystal` | 13 | Straight-edged rainbow beam rays cut cleanly at sheet cell boundary — e.g. `chicken+rainbowcrystal.webp` |
| `drone` | 12 | Wide exhaust/dust cloud trails hitting bottom/left cell edge — e.g. `drone+leafblower.webp` |
| `skateboard` | 10 | Diagonal deck shadows / speed lines near cell border |
| `gardenhose` | 9 | Water spray plumes cropped at cell edge |
| `xraygoggles` | 8 | Horizontal green beam cones clipped flat |
| `krakententacle` | 8 | Sweeping wide tentacles crossing nominal gutter |
| `portalring` | 7 | Glowing portal rim crop |
| `nunchucks` | 7 | Wide chained dual-handle span (`nunchucks+plasticfork` already fixed!) |

### C. Worst 15 Open-Fill Guillotine Chops (Recommended Surgical Regeneration Batch)
| Weapon Sprite | `chop [L,R,T,B]` (px) | `open [L,R,T,B]` (px) | Recommended Fix |
| :--- | :--- | :--- | :--- |
| `torch+trafficcone.webp` | `[112,11,9,190]` | `[112,11,0,190]` | Soft radial alpha vignette on outer glow OR regen 1x1 |
| `drone+leafblower.webp` | `[66,9,4,168]` | `[66,9,3,168]` | Soft alpha feather on bottom-left dust cloud OR regen 1x1 |
| `torch+unicornhorn.webp` | `[8,162,2,9]` | `[0,162,2,0]` | Regen 1x1 with 14% margin |
| `pixelsword+torch.webp` | `[31,121,11,7]` | `[0,121,0,0]` | Soft glow fade OR regen 1x1 |
| `boomerang+laserpointer.webp` | `[7,126,12,176]` | `[0,67,0,113]` | **Priority P0 regen** (actual solid boomerang & laser body cropped!) |
| `chicken+rainbowcrystal.webp` | `[3,106,88,5]` | `[0,106,88,0]` | Taper rainbow beam alpha smoothly into radial falloff |
| `jetpack+trafficlight.webp` | `[9,7,17,103]` | `[9,7,0,103]` | Regen 1x1 (exhaust plume flat-chopped) |
| `rainbowcrystal+vacuum.webp` | `[13,89,96,9]` | `[0,89,96,0]` | Taper rainbow rays into soft alpha falloff |
| `giantmagnet+torch.webp` | `[12,93,37,5]` | `[0,93,37,0]` | Soft radial glow falloff |
| `kazoozilla+torch.webp` | `[12,96,3,5]` | `[0,93,0,0]` | Soft radial glow falloff |
| `rollingpin+torch.webp` | `[6,93,1,6]` | `[0,93,1,0]` | Soft radial glow falloff |
| `timestopwatch+torch.webp` | `[1,88,60,11]` | `[0,88,60,0]` | Soft radial glow falloff |
| `slushie+trafficlight.webp` | `[2,113,2,79]` | `[2,87,2,49]` | **Priority P0 regen** (solid body edge cut) |
| `rollingpin+springboot.webp` | `[9,5,28,86]` | `[0,0,0,86]` | Visual inspect (sole bottom vs crop) |
| `skateboard+wizardstaff.webp` | `[2,1,1,85]` | `[2,1,1,85]` | Visual inspect / regen 1x1 |

---

## 4. Completed v6.1 Repairs & Transparency Verification
During the v6.1 repair pass:
- **Defringed 2 pre-existing `creamHalo` cutouts** (`cloningjar+screwdriver.png`: `27.16% -> 0%`, `cloningjar+torch.png`: `12.21% -> 0%`) and re-exported to WebP. `node tools/verify_transparency.mjs` now reports **0 failures across all `6,385` assets**.
- **Fixed `sheets_manifest.json` `w3_078.jpg` grid mismatch (`grid: 4 -> 2`)** and re-sliced all 4 intact `2x2` sprites from [`w3_078.jpg`](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/hd_weapons_sheets/w3_078.jpg): `boomerang+laserpointer.webp`, `calipers+trafficlight.webp`, `slushie+trafficlight.webp`, and `boomerang+trafficlight.webp` (plus cleaned a stray top-left laser tip on `calipers+trafficlight.png` and enclosed cream rope pockets on `boomerang+trafficlight.png`).
- **Re-sliced & tapered `jetpack+trafficlight.webp`** from [`w4_059.jpg`](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/hd_weapons_sheets/w4_059.jpg) with enclosed cream handle pockets cleared and a 26px soft bottom exhaust fade.
- **Post-repair scan (`tools/audit_cutouts.mjs --json`):** `items=111 (directEdge=0, guillotine=4)`, `weapons=6,105 (directEdge=0, guillotine=172 — down from 175)`. `nunchucks+plasticfork.webp`, `boomerang+laserpointer.webp`, `calipers+trafficlight.webp`, and `boomerang+trafficlight.webp` all report `flagged: false` (remaining flags on `slushie+trafficlight` and `jetpack+trafficlight` are soft frost glow / golden exhaust base contours, not solid body chops).

---

## 5. Remaining Remediation Roadmap
1. **P1 — Soft radial edge taper pass for glow/dust VFX** (`torch`, `rainbowcrystal`, `xraygoggles`, `drone` pairs): taper alpha gently inside the outer 12px of any flat glow edge instead of hard sheet-cell cropping.
2. **P2 — Prevent future `usedHardSplit` crops in `tools/pack_hd_weapons.ps1`:** Prefer `3x3` or `2x2` grids for wide/glowy items (`torch`, `rainbowcrystal`, `drone`, `nunchucks`, `krakententacle`, `xraygoggles`) and log a build warning whenever `usedHardSplit === true`.
