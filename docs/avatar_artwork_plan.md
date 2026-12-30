# Avatar Artwork Improvement Plan (v6.1)

> **Source Audit:** All `43` files in `assets/webp/avatar/` measured at pixel level against `AvatarComposer.GRID` (`320x320`) and `getComposedCanvas()` in [`src/avatar.js`](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/avatar.js).  
> **Automated Visual QA Test:** [`playtest/test_avatar_combinations.mjs`](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/test_avatar_combinations.mjs) -> outputs `playtest/screenshots/avatar_qa_matrix.png` (6×6 contact sheet across skin tones, hair, faces, moods, eyewear, hats, outfits, auras, and weapons).

---

## 1. Root-Cause Diagnosis

Every single avatar asset (`43 / 43`) is exported as a **`320×320` PNG/WebP**, **but they were auto-trimmed and zoomed independently with a ~`16px` margin** rather than rendered on a shared paper-doll coordinate canvas!

When `AvatarComposer.getComposedCanvas()` draws each layer into its fixed target rectangle (`outImg`, `faceImg`, `hairImg`, `eyeImg`, `hatImg`):
- **Aspect-ratio squash & stretch:** Tall/narrow assets (e.g., `eye_monocle` `290×249` due to its hanging chain) get vertically squashed into `eyeImg`'s wide horizontal slot (`150×84` at `(84, 70, 150, 84)`).
- **Floating or colliding hats:** Short wide hats (`hat_tricorne` `288×180`) vs tall hats (`hat_toque` `250×288`, `hat_knight` `282×290`) share one `(36, -18, 228, 156)` draw rect — clipping tall tips at `y < 0` or leaving wide brims misaligned over ears/brows.
- **Drifting eye-lines & collars:** Face styles (`face_style_goofy` `272×288` vs `face_style_cool` `288×215`) have wildly different height-to-width ratios, shifting eyes/mouths vertically relative to `eye_*` eyewear! Similarly, pauldrons/collars on `outfit_goldarmor` (`288×266`) sit higher than `outfit_hoodie` (`288×219`), drifting sleeves away from `OUTFIT_CUFF_ANCHORS`.
- **Single-layer occlusion:** Hair and hats lack front/back split planes (`hair_back` / `hair_front`, `hat_back` / `hat_front`), so long hair (`hair_bob`, `hair_ponytail`) can sit awkwardly on top of necklines or collide with wide collars.
- **Unused demo sheet:** `face_expressions_demo.webp` (`288×244`) is shipping in `assets/webp/avatar/` unused and should be archived/removed from bundle output.

---

## 2. Complete 43-Asset Bounding-Box Audit Table (`320×320` Native)

| Layer Group | File | Non-Zero Alpha BBox `[x0, y0, x1, y1]` | Content Size (`W×H`) | Current Issue / Diagnosis |
| :--- | :--- | :--- | :--- | :--- |
| **Base** | `base_mannequin.webp` | `[53, 16, 266, 303]` | `214×288` | Master reference silhouette; crown ~`y=16`, bottom `y=303` |
| **Aura** (5) | `aura_bubbles.webp` | `[15, 30, 304, 289]` | `290×260` | Centered; minor vertical padding difference |
| | `aura_disco.webp` | `[16, 45, 303, 274]` | `288×230` | Flatter vertically; halo height drifts vs `aura_wings` |
| | `aura_towel.webp` | `[16, 34, 303, 285]` | `288×252` | Needs back-shoulder anchor alignment |
| | `aura_void.webp` | `[16, 33, 303, 285]` | `288×253` | Good shoulder framing |
| | `aura_wings.webp` | `[16, 30, 303, 289]` | `288×260` | Good spread; verify behind `base_mannequin` |
| **Eyewear** (6) | `eye_brass.webp` | `[16, 76, 303, 243]` | `288×168` | Ratio `1.71` vs slot `1.79` (`150×84`) — close fit |
| | `eye_cyber.webp` | `[16, 76, 303, 243]` | `288×168` | Same as `eye_brass` |
| | `eye_googly.webp` | `[15, 85, 304, 234]` | `290×150` | Ratio `1.93` — closest fit to eye slot |
| | **`eye_monocle.webp`** | **`[15, 35, 304, 283]`** | **`290×249`** | **P0 CRITICAL: Ratio `1.16` squashed into `1.79` (`150×84`) by chain!** |
| | `eye_pixel.webp` | `[16, 84, 303, 234]` | `288×151` | Good fit |
| | `eye_pool.webp` | `[16, 69, 303, 250]` | `288×182` | Mild vertical squash |
| **Face** (8) | `face_attack.webp` | `[16, 43, 303, 275]` | `288×233` | Mood expression; eye-line differs from `face_idle` |
| | `face_expressions_demo.webp` | `[16, 38, 303, 281]` | `288×244` | **Unused demo asset — remove from `assets/webp/avatar/`** |
| | `face_hit.webp` | `[15, 34, 304, 285]` | `290×252` | Taller mouth/sweat drops shift eye-line slightly up |
| | `face_idle.webp` | `[16, 42, 303, 277]` | `288×236` | Baseline classic expression |
| | **`face_style_chaotic.webp`** | **`[16, 20, 303, 299]`** | **`288×280`** | **P0: Taller brow/grin shifts pupils vs eyewear** |
| | `face_style_cool.webp` | `[16, 52, 303, 266]` | `288×215` | Compact vertically; verify eyewear bridge sits right |
| | **`face_style_goofy.webp`** | **`[24, 16, 295, 303]`** | **`272×288`** | **P0: Narrow/tall (`0.94` ratio) stretches/shifts eyes!** |
| | `face_style_hero.webp` | `[16, 49, 303, 270]` | `288×222` | Reasonably aligned |
| **Hair** (6) | `hair_bob.webp` | `[16, 21, 303, 297]` | `288×277` | Needs `hair_back` split behind ears/neck |
| | `hair_curly.webp` | `[15, 30, 303, 288]` | `289×259` | Clean volume; verify hat tuck |
| | `hair_mohawk.webp` | `[38, 15, 281, 303]` | `244×289` | Tall crest; poke-through risk under low hats |
| | `hair_pompadour.webp` | `[31, 16, 288, 303]` | `258×288` | Tall front roll; tuck when wearing hats |
| | `hair_ponytail.webp` | `[16, 39, 304, 280]` | `289×242` | Asymmetric ponytail center shifts hair dome left/right |
| | `hair_spiky.webp` | `[16, 17, 303, 302]` | `288×286` | Standard baseline |
| **Hat** (9) | `hat_bucket.webp` | `[24, 16, 295, 303]` | `272×288` | Crown sits tall; check ear overhang |
| | `hat_cardboard.webp` | `[16, 53, 303, 265]` | `288×213` | Wide crown; good T1 silhouette |
| | `hat_duckcrown.webp` | `[15, 36, 304, 283]` | `290×248` | Check brow clearance |
| | **`hat_headphones.webp`** | **`[16, 25, 303, 293]`** | **`288×269`** | **P0: Earcups MUST align to head sides, not float above crown!** |
| | **`hat_knight.webp`** | **`[19, 15, 300, 304]`** | **`282×290`** | **P0: Full-helm visor clips face/eyewear unless sized as dome** |
| | **`hat_tesla.webp`** | **`[15, 22, 304, 297]`** | **`290×276`** | **P0: Tall coils clip above `y=0` in `drawImage(hat, 36, -18, ...)`** |
| | **`hat_toque.webp`** | **`[35, 16, 284, 303]`** | **`250×288`** | **P0: Tall puffy top risks top-edge crop** |
| | `hat_tricorne.webp` | `[16, 70, 303, 249]` | `288×180` | Wide pirate brim; check vertical seating |
| | **`hat_wizard.webp`** | **`[15, 42, 304, 277]`** | **`290×236`** | **P0: Cone tip tight against top margin** |
| **Outfit** (8) | `outfit_apron.webp` | `[16, 45, 303, 274]` | `288×230` | Default baseline |
| | `outfit_ducttape.webp` | `[16, 42, 303, 277]` | `288×236` | Good match to apron |
| | **`outfit_goldarmor.webp`** | **`[16, 27, 303, 292]`** | **`288×266`** | **P0: Broad pauldrons push neckline down & cuffs outward** |
| | **`outfit_hazmat.webp`** | **`[16, 28, 303, 291]`** | **`288×264`** | **P0: High collar overlaps chin & shifts sleeve height** |
| | `outfit_hoodie.webp` | `[16, 50, 303, 268]` | `288×219` | Compact torso height |
| | `outfit_ninja.webp` | `[16, 31, 303, 288]` | `288×258` | Good match |
| | `outfit_pirate.webp` | `[16, 30, 303, 289]` | `288×260` | Check lapel overlap with chin |
| | `outfit_sweater.webp` | `[16, 50, 304, 268]` | `289×219` | Matches hoodie |

---

## 3. Canonical `320×320` Master Paper-Doll Registration Template

All future avatar layers MUST be exported **un-trimmed at exact native `320×320`** using this fixed anatomical landmark grid so every layer draws at `(0, 0, 320, 320)` with zero offset guesswork:

| Landmark | Y-Coordinate (`px`) | X-Coordinate / Span (`px`) | Rule |
| :--- | ---: | :--- | :--- |
| Top safe margin (for tall hats/coils) | `>= 10` | `x = 20..300` | Tall hats (`toque`, `tesla`, `wizard`) keep tips inside `y >= 10` |
| Head crown | `56` | `center x = 160` | Hat brims & hair domes anchor here |
| Brow / Hairline | `84` | `x = 104..216` | Hat band sits across `y = 74..86` |
| Eye-line center | `108` | `L=136, R=184` | All `face_*` pupils AND `eye_*` frames center on `(160, 108)` |
| Ear centers | `116` | `L=94, R=226` | `hat_headphones` earcups snap directly over `(94, 116)` and `(226, 116)` |
| Mouth center | `134` | `center x = 160` | Smile/shout/hit mouths stay within `y = 122..150` |
| Chin / Collar seam | `160` | `x = 128..192` | All `outfit_*` necklines meet chin cleanly at `y = 158..164` |
| Shoulder crest | `172` | `x = 86..234` | Pauldrons rise no higher than `y = 156` (avoid chin collision) |
| Hand / Wrist cuff anchors | `222` | `L=78, R=242` | Held weapons anchor to right/left cuff points identically |
| Ground baseline | `304` | `x = 80..240` | Feet/hem bottom stays flush above `y = 304` |

---

## 4. Immediate Short-Term Mitigation (`LAYER_TRANSFORMS` in `src/avatar.js`)

Before full layer regeneration, add a per-asset draw-rect override map (`LAYER_TRANSFORMS`) inside `AvatarComposer.getComposedCanvas()` to restore true aspect ratio and fix the worst P0 collisions without breaking existing WebP assets:
- **`eye_monocle`:** Draw at `(102, 74, 128, 110)` (aspect ratio `1.16`!) so the monocle ring frames the right eye and the gold chain hangs naturally down the cheek instead of crushing into `140×62`.
- **`hat_headphones`:** Draw at `(46, 20, 228, 212)` so earcups drop down onto the ears instead of sitting on top of the forehead.
- **`hat_toque` / `hat_tesla`:** Shift `y` down and slightly narrower (`x=66, y=2, w=188, h=144`) so top tips stay unclipped inside `y >= 2`.
- **`hat_knight`:** Raise visor clearing or scale as crown-mounted half-helm `(56, 2, 208, 154)` so eyes remain visible.
- **`face_style_goofy` / `face_style_chaotic`:** Draw preserving native aspect ratio centered on `(160, 114)` so pupils match `eye_*` frames.
- **`outfit_goldarmor` / `outfit_hazmat`:** Shift down `+6px` (`y=140`) with adjusted `OUTFIT_CUFF_ANCHORS` so high collars clear the chin.

---

## 5. Layer-by-Layer Regeneration Priority List
- **P0 (High-impact readability & silhouette fixes):** `eye_monocle`, `hat_headphones`, `hat_knight`, `hat_tesla`, `hat_toque`, `hat_wizard`, `face_style_goofy`, `face_style_chaotic`, `outfit_goldarmor`, `outfit_hazmat`. Split `hair_bob` and `hair_ponytail` into `*_back` / `*_front` layers.
- **P1 (Native `320×320` registration unify pass):** Re-export remaining `hat_*`, `outfit_*`, `hair_*`, `eye_*`, `face_*`, and `aura_*` layers directly onto the canonical `320×320` template (`no auto-trim!`) so `getComposedCanvas()` becomes a clean 1:1 stack of `(0, 0, 320, 320)` draws.
- **P2 (Asset hygiene):** Remove unused `face_expressions_demo.webp` (and its source PNG in `assets/hd_avatar_cutout/`) to trim `~15 KB` from the bundle.
