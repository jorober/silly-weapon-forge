# Silly Weapon Forge — Master QA v2 End-to-End Playthrough & Copy/UI Audit

- **Audit Date:** 2027-01-02
- **Target Build:** `dist/index.html` (`v6.20270101235701-6d6d112`)
- **Standards Enforced:** `docs/v1_qa_master_plan.md` (4-viewport rigor, Report-Before-Implement gate) & `docs/writing_and_comedy_bible.md` (§1 Grounded Comedy, §7 Plain-English Rule, Locked Terminology, Zero-Slop UI Copy, Progressive Disclosure)
- **Viewports Audited:** `390×844` (Modern iOS), `375×667` (iPhone SE Stress), `844×390` (Landscape Mobile), `1280×800` (Desktop / Tablet)
- **Code Edits Made:** **0** (Strict Audit-Only Gate — awaiting sign-off)

---

## 1. Executive Summary

- **Part 1 Automated Baseline:**
  - `verify.ps1`: **PASSED (Exit 0)** — 111 items, 90 Iconic recipes, 12 Backfires, 10 Secrets, 5,993 `COMBO_DESCS`, 6,685 transparent assets, 36 paired music/stem files, 23 sampled SFX, 59 VFX WebPs (32 static + 27 animated `3×2` Veo sheets), 230 avatar sprites, and `sim_combat.mjs` all green.
  - `playtest/playtest_full.mjs`: **FAILED (Exit 1 — 5 failed sections, 7 uncaught `pageErrors`)** — directly exposing 3 real game regressions (`P0-1`, `P0-3`, `P0-6`) plus 1 outdated test fixture in `playtest_full.mjs` (seeding legacy global `state.braceCharges` instead of per-weapon `entry.kits`).
- **Part 2 End-to-End Playthrough & Visual PNG Inspection (49 PNGs inspected):**
  - Uncovered **6 P0 bugs/regressions** (including two showstoppers that unit tests missed because they live in UI event wiring: **Forge crashes to a blank item grid on boot for Tiers 0–14**, and **`#confirmFuseBtn` has duplicate object literal keys that wipe 100% of Veteran Fusions and carried-over Defense Kits**).
  - Uncovered **11 P1 UX / mobile ergonomics / visual layout issues** (only catchable by inspecting rendered pixels: e.g., Weapon Reveal CTAs pushed off-screen on `390×844`, `#minigameDeck` overlapping rival chins/mouths on `375×667`, `GEN 1` badge overflowing the Fusion preview box, `VETERAN UNLOCKED!` tile stuck flush-left off-center from its sunburst, baked `"Squeaky Bone Pen"` text rendering mirrored backwards in `HD_WEAPON_ART["bone+pen"]`, and `FREE / FREE` double-stacked button text in Pre-Battle).
- **Part 3 Copy, Labelling & Zero-Slop Sweep:**
  - Cataloged **27 P2 copy/labelling items** with exact `file:line` and `Current -> Proposed` rewrites (removing leaked RPG/dev jargon `Overclock`, `2× Ward`, `ATB`, `Rack`, `STD`, `MASTER OF SILLY`, legacy `STAR`/`EGG`/`FAIL` pills, `TAP ORDER!`, triple-redundant Secret Weapon blurbs, and stale Parry/Guide descriptions).

---

## 2. Part 1 & Part 2 Verification Matrix

### 2A. Part 1 Baseline Suites
| Suite | Result | Details |
| :--- | :---: | :--- |
| `verify.ps1` | **PASS** | All static schema, recipe, asset transparency (6,685 files), stem pairing (36 files), combat sim, and SFX checks passed. |
| `playtest_full.mjs` -> `autoplayBlocked` | **FAIL** | `#menuSoundToggleBtn` displays `"SOUND: ON"` without `.tap-music-prompt` when `autoplayBlocked === true` (`P0-3`). |
| `playtest_full.mjs` -> `forgeAndPacing390` & `viewport375x667` | **FAIL** | `Uncaught ReferenceError: ITEM_BY_ID is not defined` inside `renderInvFilters()` leaves `#invElFilterRow` at height `0` and aborts `switchTab("forge")` before `renderItemGrid()` (`P0-1`). |
| `playtest_full.mjs` -> `arenaBattleVictory390` & `wave4bDexWardrobeAvatar` | **FAIL** | Test fixture drift: `playtest_full.mjs:810-812` still seeds legacy global `state.braceCharges = 2` on an un-kitted T0 weapon (`bat+pen`) against T1 Arena, causing `SHATTERED` instead of `VICTORY` and cascading a modal timeout into `wave4bDexWardrobeAvatar`. |
| `playtest_full.mjs` -> `ambientCrossfadeRMS` | **FAIL** | `forge_04 -> forge_03` crossfade recorded `dipDb: -8.03 dB` against `>= -4.0 dB` gate (`P0-6`). |
| Network / Asset Requests | **PASS** | `0` failed HTTP requests and `0` broken visible `<img>` elements across all 4 viewports. |

### 2B. Part 2 End-to-End Playthrough Matrix (`390×844`, `375×667`, `844×390`, `1280×800`)
| System / Requirement | Status | Measured Evidence |
| :--- | :---: | :--- |
| **2.1a** Active save custom avatar + aura on first paint | **PARTIAL (`P1-8`)** | Does **not** flash `hero_01` (renders `skin_pirate_idle.webp` immediately at `RAF1`), **but** flashes without the equipped `aura_disco_halo` for ~100ms until `AvatarComposer.preloadConfig` finishes compositing to `data:image/png`. |
| **2.1b** Translucent glass landing dock & animated background | **PASS** | Compact dock occupies `196px` (`23.2%` of `390×844`), leaving `~77%` of the living cottage/anvil scene visible across `390×844` and `375×667`. |
| **2.1c** `100svh` viewport lock + `touch-action: none` in minigames | **PASS** | `0px` horizontal overflow across all 4 viewports; `getComputedStyle(battleModal).touchAction === "none"` & `minigameCanvas` `touchmove` `defaultPrevented === true` during Parry, Counter, and Brace. |
| **2.2a** All 20 unique `bg_tier_01..20.webp` stage backgrounds | **PASS** | `20/20` decode cleanly (`640×1138`); visually verified T1 Schoolyard, T5 Pool Deck, T14 High Voltage, T19 Mythic Forge, T20 Cosmic Vault. |
| **2.2b** **0px canvas/sprite shift** across all battle phases | **PASS (`0.00px`)** | `#battleCanvas` rect held `0px` delta across `READY_STRIKE` → `RIVAL_QTE` → `PARRY` → `MG_CLEAR_BEAT` → `RIVAL_ANIM` → `COUNTER` → `BRACE` on `390×844` (`0,0,390,844`), `375×667` (`0,0,375,667`), `844×390` (`22,147.58,437.77,181.45`), and `1280×800` (`380,0,520,800`). |
| **2.2c** Slim Nano Banana frames (`ui_parry/counter/brace_frame`) & stage clearance | **ISSUE (`P1-2`)** | All 3 `512×512` frames load cleanly. Clear below chins on `390×844` (`mgDeckTop: 521px`, `37.1%`), **but overlaps rival chin/mouth on `375×667`** (`mgDeckTop: 378px`, `42.1%`). |
| **2.2d** 220ms `MG_CLEAR_BEAT` dismisses overlay before payoff | **PASS** | Verified `phase === "MG_CLEAR_BEAT"` hides `#minigameDeck` (`display: none`) for 220ms prior to `RIVAL_ANIM`. |
| **2.3a** Crit Streak `1.55× → 1.75× → 2.00×` + Aura + `🔥` badge | **PASS** | Verified `critStreak` `1 → 2 → 3` (`1.55× → 1.75× → 2.00×`), `GOOD` holds `critStreak: 3`, `MISS` resets `critStreak: 0`. Golden Super Saiyan aura + `🔥 2.0×` badge verified in PNG. |
| **2.3b** Hybrid Rhythm Counter (`1.00×–1.60×` + `"ON-BEAT"`) | **PASS (Copy `P2`)** | Correct order passes, rhythm timing scales `1.00×–1.60×` with `"ON-BEAT +X%!"` popup; header currently reads `"WATCH"` / `"TAP ORDER!"` instead of locked `"LISTEN"` / `"TAP!"`. |
| **2.3c** 27 animated `3×2` Veo VFX (`vfx_anim_*`) & radial Hyper KO | **PASS (Note `P1-10`)** | `27/27` `768×512` `vfx_anim_*` sheets decode and cycle without repeat. True Crit `HYPER K.O.` (`hyperKoActive: true`) renders pure radial gold/cream flash + speedlines (zero explosion clipart); standard non-Crit `KO_BEAT` still shows comic starburst inside rival `_hit` cut-in art. |
| **2.3d** Adaptive Music: 2-layer Demucs stems + 6.5s grace window | **PARTIAL (`P1-11`)** | `activeTrackHasStems: true` confirmed on `arena_01..05` and `boss_01..02`; 6.5s grace window holds current tension, **but** `BattleSystem.startBattle` doesn't call `Music.resetBattleTension()` if `Music.state` is already `"battle"`. |
| **2.4a** Newly forged weapon rolls 1 free random kit | **PASS** | Forging `bat + vacuum` rolled `totalFreeKits === 1` (`{ brace: 0, parry: 0, counter: 1 }`). |
| **2.4b** `SHOP > GEAR` global-only items (zero kit buy buttons) | **PASS (Copy `P2`)** | `0` kit buy buttons in `SHOP > GEAR`; shows Shields, Arsenal Slot, Fusion License, Tools/Boosters, Dummies (contains `+1 Rack Slot` & `Arsenal -> Full Stats` copy). |
| **2.4c** Arsenal `🛡 ✦ ⚡` + `+ KITS` & Inspector `3/3/2` + Over-Cap | **FAIL ON FUSE (`P0-2`)** | Inspector 1-tap kit buying stops cleanly at `3/3/2`, shows shatter warning, and handles Boss Supply Drop over-cap (`4/3` usable, blocks buying). **However, UI Fusion (`#confirmFuseBtn`) wipes all parent kits to 1 random kit (`P0-2`)!** |
| **2.4d** Legacy global-kit migration + Shatter vs Shield | **PASS** | `SaveManager.normalizeState` sets `kitsMigratedToWeapons: true` and distributes legacy `3/2/1` kits; unshielded `SHATTERED` destroys weapon + kits; `SHIELD_SAVE` consumes Shield and preserves weapon + `3/2/1` kits. |
| **2.5a** Mixed-tier forging (`T{maxTier}` badges & `crossGap = 0`) | **PASS (Note `P1-9`)** | `T0 + T10` produces `maxTier: 10` (`T10` pill on Forge preview, Arsenal card, and Inspector; `crossGap = 0`). Note: Weapon Reveal modal header omits `T10` badge. |
| **2.5b** 10-Win Veteran (`isVeteran` + distinct 2nd trait + stepped card) | **PASS (Layout `P1-4`)** | 10th non-exhibition win sets `isVeteran: true`, rolls distinct `veteranTrait`, and shows `VETERAN UNLOCKED!` stepped card (tile currently left-aligned off-center `P1-4`; leaks `Overclock`/`Ward` `P2`). |
| **2.5c** Veteran + Veteran Fusion (4 traits, `1.85×`, `1.0×`/`1.10×`) | **FAIL IN UI (`P0-2`)** | Math in `TypeSystem` & `fuseWeapons` works in isolation, **but `#confirmFuseBtn` overwrites `isVeteranFusion: false`, stripping all UI-fused Veteran weapons down to 1 trait and `1.5×`/`0.75×`!** Also, 4 trait pills stack 1-per-row on `375×667` (`P1-5`). |
| **2.6** Secret Weapon (`"Bin Bag & CD Case"`) | **FAIL MUTATE (`P0-5`)** | `ITEMS.length === 111` (not in Forge), `1.5×` vs all 8 elements, guaranteed T10 Boss drop, shatters after 1 fight even when shielded with comedic toast, blocked from Fusion, **but NOT blocked from `MUTATE` on Arsenal cards (`P0-5`)!** |
| **2.7** Option A Apex Elements (`ASTRAL` T10+ ↔ `CHAOS` T15+) | **PASS (Bug `P0-1`)** | Zero spoilers at T0–T9 in Guide, Rivals, and (once `P0-1` fixed) Forge filters; `NEW ELEMENT: ASTRAL!` at T9→T10; `NEW ELEMENT: CHAOS!` at T14→T15; mutual `1.5×` vs each other and `1.0×` vs 6 other elements; crisp `128×128` `el_astral`/`el_chaos` icons. |

---

## 3. Prioritized Triage Report

### P0 — Blockers, Bugs & Regressions

#### P0-1: Uncaught `ReferenceError: ITEM_BY_ID is not defined` crashes Forge on boot for Tiers 0–14
- **Location:** `src/game.js:2203-2206` (called via `enterGameWithSlot` -> `switchTab("forge")` at `src/game.js:725, 1836`)
- **Evidence:** Screenshot `06_forge_boot_crash_390x844.png` + 7 uncaught `pageErrors` in `playtest/playtest_full.mjs`.
- **Root Cause:** `renderInvFilters()` defines `const hasOwnedEl = (elId) => state.unlocked.some(id => { const it = ITEM_BY_ID[id]; return it && it.physicsType === elId; });`, referencing a non-existent global `ITEM_BY_ID` (the codebase uses `getItem(id)`). Whenever `maxT < 15` (the first 75% of the game!), checking `ASTRAL` (`maxT < 10`) or `CHAOS` (`maxT < 15`) invokes `hasOwnedEl()` and throws `ReferenceError: ITEM_BY_ID is not defined`.
- **Player Impact:** Aborts `switchTab("forge")` *before* `renderItemGrid()` (`line 1837`) and `renderSlots()` (`line 1838`), leaving **both `#invElFilterRow` and the entire `#itemGrid` completely blank** on game entry until another interaction re-triggers `renderItemGrid()`, and prevents `#resumeBattleModal` (`line 726`) from opening on interrupted battles.
- **Proposed Fix:** Replace `ITEM_BY_ID[id]` with `getItem(id)` at `src/game.js:2204`.

#### P0-2: Duplicate object literal keys in `#confirmFuseBtn` wipe out 100% of UI Veteran Fusions AND Fusion Kit Carry-Over
- **Location:** `src/game.js:6120-6148` (interacting with `src/recipes.js:1157, 1228-1230`)
- **Evidence:** Screenshots `29_inspector_4trait_vet_fusion_375x667.png` & `33_secret_binbag_arsenal_card_390x844.png`.
- **Root Cause:** Inside `#confirmFuseBtn`'s `state.rack.push({ ... })` literal:
  - Lines `6127-6130` set `isVeteran: false, veteranTrait: null, isVeteranFusion: !!hybrid.isVeteranFusion, kits: carriedKits,`
  - Lines `6140-6143` **duplicate the exact same keys** with `isVeteran: false, veteranTrait: null, isVeteranFusion: false, kits: rollFreeRandomKit(),`!
  - Because `entry.isVeteranFusion` is overwritten to `false`, `hydrateWeaponSpec(entry)` (`src/recipes.js:1157`) passes `isVeteranFusionOverride: false` (a boolean!) into `fuseWeapons()`, which overrides `isVetA && isVetB` (`src/recipes.js:1228-1230`).
- **Player Impact:**
  1. **Every Veteran + Veteran Fusion performed in the UI loses `isVeteranFusion` immediately:** 4 traits collapse to **1 trait**, `1.85×` dual-element bonus collapses to `1.5×`, and resistance bypass/incoming super reduction disappear.
  2. **All Defense Kits loaded onto both parent weapons are permanently destroyed on fuse** (e.g. `3/3/2` + `2/2/1` = `5/5/3` expected over-cap carry-over becomes `0/1/0`).
- **Proposed Fix:** Delete the duplicate lines `6140-6143` in `src/game.js`, and in `src/recipes.js:1157` pass `isVeteranFusionOverride: spec.isVeteranFusion ? true : undefined` so `isVetA && isVetB` from serialized `parents` also remains a resilient fallback.

#### P0-3: Autoplay-Blocked `♪ TAP FOR MUSIC` Prompt Regression & First-Tap Accidental Mute
- **Location:** `src/game.js:7459-7465` (`syncSettingsUI`) & `src/game.js:7598-7614` (`#menuSoundToggleBtn` click handler)
- **Evidence:** `playtest_full.mjs` `autoplayBlocked` failure + `01_landing_custom_390x844.png`.
- **Root Cause:** `syncSettingsUI()` unconditionally strips `.tap-music-prompt` and renders `"SOUND: ON"` even when `Music.isAutoplayBlocked()` is `true`. When the user taps `#menuSoundToggleBtn` to turn on music while blocked, `anyOn` evaluates `true` (`!SFX.muted || !Music.muted`) and **mutes both SFX and Music (`SOUND: OFF`)** instead of unlocking audio.
- **Player Impact:** Directly violates `docs/writing_and_comedy_bible.md` §7 (`♪ TAP FOR MUSIC` locked string) and causes players tapping the sound button on mobile/desktop cold load to mute the game by mistake.
- **Proposed Fix:** In `syncSettingsUI()`, when `!Music.muted && Music.isAutoplayBlocked()`, display `"♪ TAP FOR MUSIC"` and add `.tap-music-prompt`. In `#menuSoundToggleBtn`'s click handler, if `Music.isAutoplayBlocked() || Music.wasJustUnlocked(600)`, call `Music.unlockAndResume()` and `syncSettingsUI()` without toggling mute off.

#### P0-4: Save-Slot Rank Formula Mismatch & Leaked Forbidden `"MASTER OF SILLY"`
- **Location:** `src/storage.js:414-426` (`SaveManager.computeRank`) vs `src/game.js:872-898`
- **Evidence:** `qa_v2_results_partial.json` (`storageRank: "RANK 5: MASTER OF SILLY"` at Tier 10 vs HUD `"MASTER OF FORGE"`).
- **Root Cause:** `SaveManager.computeRank()` still uses pre-v1.0 tier thresholds (`maxT >= 10` for Rank 5 instead of `maxT >= 12`) and returns the retired title `"RANK 5: MASTER OF SILLY"` (violating the zero-`SILLY` gate in `docs/v1_qa_master_plan.md` Suite F).
- **Proposed Fix:** Align `SaveManager.computeRank()` thresholds (`maxT >= 12, 10, 6, 4` -> `"RANK 5: MASTER OF FORGE"`, etc.) with `src/game.js:872-898` and sanitize existing slot index rank strings on load.

#### P0-5: Secret Weapon (`"Bin Bag & CD Case"`) is NOT blocked from `MUTATE` on Arsenal cards
- **Location:** `src/game.js:4086` (`renderRack` card HTML) & `src/game.js:4128` (`data-act="mutate"` handler / `openMutModal`)
- **Evidence:** Screenshot `33_secret_binbag_arsenal_card_390x844.png` + `qa_v2_final_results.json` (`hasMutateBtnRenderedOnCard: true`, `mutModalOpened: true`).
- **Root Cause:** Weapon Inspector hides `MUTATE` when `weapon.isSecretOneShot` is true, and `openFuseModal` excludes `isSecretOneShot`, **but** `renderRack()` unconditionally renders `<button data-act="mutate">MUTATE</button>` on every Arsenal card and clicking it opens `#mutModal`, allowing players to waste coins/mutations on a 1-fight self-shattering weapon. (Also verify `data-act="shield"` / Pre-Battle `SHIELD` button cannot waste a Shield on `isSecretOneShot`, since `Bin Bag & CD Case` shatters after 1 fight even when `insured === true`!)
- **Proposed Fix:** Hide/disable `MUTATE` and `SHIELD` actions for `fighter.isSecretOneShot` in `renderRack()`, `openPreBattleModal()`, and guard `openMutModal()` with an `isSecretOneShot` deny toast.

#### P0-6: Ambient Crossfade `-8.03 dB` RMS Dip (`forge_04 -> forge_03`) + `playtest_full.mjs` Per-Weapon Kit Fixture Drift
- **Location:** `src/music.js:74, 954-970` (`AMBIENT_CROSSFADE_SEC = 3.6`) & `playtest/playtest_full.mjs:808-820`
- **Evidence:** `playtest_full.mjs` `ambientCrossfadeRMS` (`dipDb: -8.03` vs `>= -4.0 dB` gate) & `arenaBattleVictory390` (`Expected VICTORY, got SHATTERED`).
- **Root Cause:**
  1. Optional ambient tracks `forge_04..06` have quieter natural tail/intro envelopes over the 3.6s `equal` crossfade window, dipping `-8.03 dB` below pre-fade steady-state RMS.
  2. `playtest_full.mjs:810-818` still seeds removed global `state.braceCharges = 2` on a T0 `bat+pen` entry without `kits: { brace: 2, parry: 2, counter: 1 }`, causing the automated battle regression test to fight T1 un-kitted and shatter.
- **Proposed Fix:** Trim/tighten crossfade lead/offset on quiet-tail ambient tracks (or overlap `staggerSec` / trim silence threshold in `Music`) so `dipDb >= -4.0 dB`, and update `playtest_full.mjs:815` to seed `kits: { brace: 2, parry: 2, counter: 1 }` on the test rack entry.

---

### P1 — UX, Mobile Ergonomics, Art & Layout Polish

1. **P1-1 — Weapon Reveal Modal (`#weaponModal`) pushes all 4 primary CTAs (`SELL`, `BATTLE`, `MUTATE`, `KEEP`) below the scroll fold on `390×844` (`src/styles.css:10057-10103`):**
   - *Visual Proof:* Compare `09_reveal_mixed_tier_390x844.png` (all 4 buttons invisible off-screen!) vs `10_reveal_mixed_tier_375x667.png` (all 4 buttons visible!).
   - *Cause:* The compact horizontal `.weapon-hero-showcase` media query only activates at `@media (max-height: 700px)`. At `390×844`, the tall vertical hero card + stats + `FULL STATS` + dummy canvas exceeds `844px` modal height.
   - *Fix:* Extend the compact reveal sizing (or tighter vertical showcase/dummy height `max-height: 148px`) up to `max-height: 880px` so all 4 primary CTAs are 100% above the fold on `390×844` with zero internal modal scroll.

2. **P1-2 — Minigame Overlay (`#minigameDeck`) overlaps Rival Chin/Mouth on `375×667` (`src/styles.css:10401-10407`, `src/battle.js` stage Y layout):**
   - *Visual Proof:* `14_minigame_parry_375x667.png`, `15_minigame_counter_375x667.png`, `16_minigame_brace_375x667.png`.
   - *Cause:* On `375×667`, `#minigameDeck` starts at `y = 378px` (`42.1%` of viewport height), cutting directly across the rival's chin/mouth/hand while `390×844` (`y = 521px`) clears faces cleanly.
   - *Fix:* On `@media (max-height: 700px) and (orientation: portrait)`, tighten `#minigameCanvas` `max-height` from `min(232px, 35svh)` to `min(198px, 30.5svh)` (keeping nodes/pads >=44px) and/or nudge `ARENA_CHAR_Y` / `ARENA_WPN_Y` up ~22px when `CH <= 680` (constant across all phases so `0px` shift is preserved!).

3. **P1-3 — Baked Mirrored Text `"Squeaky Bone Pen"` inside `HD_WEAPON_ART["bone+pen"]` (`assets/webp/weapons/...`):**
   - *Visual Proof:* `15_minigame_counter_390x844.png` & `16_minigame_brace_390x844.png` (top-right weapon `Inky Bone` has dark text `"neP enoB ykaeuqS"` floating underneath it!).
   - *Fix:* Strip the baked bottom label pixels from `bone+pen` weapon cutout (and run a quick bottom-strip alpha check across `HD_WEAPON_ART` for any other stray baked caption text).

4. **P1-4 — `VETERAN UNLOCKED!` Stepped Reward Tile is Stranded Flush-Left Off-Center from Sunburst (`src/game.js:5340`, `src/styles.css` `.unlock-gear-row`):**
   - *Visual Proof:* `30_veteran_10win_stepped_unlock_390x844.png`.
   - *Cause:* `.unlock-gear-row` uses a multi-column grid designed for 3 Boss Supply Drop tiles; a single `.unlock-gear-tile` sits in column 1 on the far left instead of centered over `#unlockStepSunburst`. (Same issue affects `ARSENAL SLOT #2 UNLOCKED!` at `src/game.js:5199`.)
   - *Fix:* Use `display: flex; justify-content: center;` (or `.unlock-gear-row:has(> :only-child)` / centered flex) on `.unlock-gear-row`.

5. **P1-5 — `GEN 1` Badge Overflows Out of Fusion Hybrid Preview Slot & Overlaps Picker List (`src/styles.css` / `src/game.js` `#fuseSlotPreview`):**
   - *Visual Proof:* `27_fusion_modal_vet_preview_390x844.png` (bottom-right of the 3-slot bench: `GEN 1` pill spills out of the orange preview box onto the cyan border of `Clacky Sling`, and a tiny cyan `F1` badge overlaps the top-left of the tiny preview thumbnail).
   - *Fix:* Remove or scale the redundant `GEN 1` pill inside `#fuseSlotPreview` (the thumbnail already carries `F1` or keep only the clean `GEN 1` chip inside slot padding).

6. **P1-6 — 4-Trait Veteran Fusion Pills Stack 1-Per-Row (4 Rows Tall) on `375×667` + Un-preloaded Hybrid Snapshot Shows 16×16 Pixel Fallback (`28b_arsenal_true_4trait_375x667.png`, `29b_inspector_true_4trait_375x667.png`):**
   - *Visual Proof:* `28b_arsenal_true_4trait_375x667.png` & `29b_inspector_true_4trait_375x667.png`.
   - *Cause:* Each `.trait-chip.is-compact` is `123px–165px` wide, slightly too wide to pair 2-up inside Arsenal's right column (`~255px`) or Inspector's `.wi-meta` column on `375×667`, forcing 4 stacked rows and pushing Inspector's `MUTATE` button below the fold. Also, `renderRack()` calls `FusionRenderer.getWeaponSnapshotURL` synchronously before parent HD art finishes loading, rendering a pixelated fallback thumbnail until re-rendered.
   - *Fix:* Allow 2-column compact trait grid (`font-size: 12px; padding: 2px 6px` or full-width traits row below `.wi-hero-row` when `traits.length >= 3`), and trigger a rack thumbnail refresh callback in `FusionRenderer.preloadWeapon` once parent HD images decode.

7. **P1-7 — Sub-44px Touch Targets on `375×667` Victory Buttons (`41.2px`), Trait Info Chips (`24px`), and Arena Carousel Arrows (`30×44px`):**
   - *Measured:*
     - `#bDoneBtn` & `#bSellAfterWinBtn` on `375×667`: `321 × 41.2px` (`src/styles.css:10043` `min-height: clamp(40px, 5.5dvh, 48px)`).
     - `#arenaPrevRivalBtn` & `#arenaNextRivalBtn`: `30 × 44px`.
     - `.trait-chip-btn`: `h: 24px` (`src/styles.css:9580`).
     - Forge `#invElFilterRow` at T10+ clips the 8th/9th Apex element filter (`ASTRAL`/`CHAOS`) half-off the right edge on `390×844` (`08_forge_mixed_tier_preview_390x844.png`) without scroll fade hint.
   - *Fix:* Set Victory `.b-res-btns .btn` floor to `44px`, widen `.arena-arrow-btn` hit target to `44×44px`, and add subtle horizontal scroll fade or tighter gap on `#invElFilterRow` when 8–9 pills are visible.

8. **P1-8 — Landing Page Custom Avatar Flashes Without Equipped Aura for ~100ms + Battle HP Meta Wraps Asymmetrically at 5-Digit HP:**
   - *Visual Proof:* `qa_v2_results_partial.json` (`RAF1` `skin_pirate_idle.webp` -> `data:image/png` 100ms later) & `11_stage_bg_T14_390x844.png` (left side wraps `6023/6023` above `WOOD`, right side wraps `ASTRAL` above `17667/17667`; also `CHARGING...` gold text disappears against bright T5 pool tiles in `11_stage_bg_T05_390x844.png`).
   - *Fix:* Hold `#menuAvatarImg` opacity `0 -> 1` (or cache last composited dataURL in `SaveManager` slot summary) until `AvatarComposer.preloadConfig` resolves (~60ms); keep `.b-hp-meta` consistent order on both sides and add dark stroke to canvas `CHARGING...` / `STRIKE!` status text.

9. **P1-9 — Rival Standing Stage Uses Waist-Up Bust Portraits on Full-Body Floor Shadows (`11_stage_bg_T01..20`) & Landscape `844×390` Draws Empty Floor Shadows Under Corner Portraits (`14_minigame_parry_844x390.png`):**
   - *Visual Proof:* `11_stage_bg_T01_390x844.png`, `12_battle_strike_390x844.png`, `14_minigame_parry_844x390.png`.
   - *Observation:* On tall `9:16` stages, the Hero is a full-body standing sprite with legs/boots while rivals are waist-up busts sitting directly on floor ovals; in `844×390` landscape, characters move to top-corner portrait frames (`78×78`) while empty dark oval shadows remain painted on the floor. Also, Weapon Reveal Modal (`09_reveal_mixed_tier_390x844.png`) omits the `T{maxTier}` pill shown on Forge preview, Arsenal, and Inspector.
   - *Fix:* Hide floor character shadows when `!ARENA_IS_TALL` (landscape), add a subtle rim/pedestal ring or soft base shadow under rival busts on tall stages, and include the `T{maxTier}` badge on Weapon Reveal (`#weaponModal`).

10. **P1-10 — Normal (Non-Crit) KO Cut-In Still Displays Comic Starburst Explosion Art (`18_battle_hyper_ko_sunburst_390x844.png`) & Low-Contrast Orange `⚡` Icon on Green `#qteCounterBtn` (`13_battle_qte_390x844.png`):**
    - *Visual Proof:* Compare `18b_battle_true_hyper_ko_390x844.png` (Crit `HYPER K.O.` — pure radial flash + speedlines, zero clipart) vs `18_battle_hyper_ko_sunburst_390x844.png` (non-Crit `K.O.!!` — `dr_fizz_hit` cut-in artwork contains a red/yellow comic explosion burst). Also on `13_battle_qte_390x844.png`, `#qteCounterBtn` renders an orange `⚡` emoji against bright `#4ce08a` green fill.
    - *Fix:* Force dark monochrome/SVG bolt icon (`#062617`) on `#qteCounterBtn`, and confirm whether non-Crit KO should also use the clean radial KO flash or keep the character `_hit` cut-in portrait.

11. **P1-11 — `BattleSystem.startBattle` Does Not Reset Battle Music Tension When `Music.state` Is Already `"battle"` (`src/battle.js:6457`, `src/music.js:991`):**
    - *Cause:* `Music.setState("arena")` early-returns if `desiredState === "battle"`, leaving `committedTension` and `battleMusicStartMs` from a prior unfinished/aborted fight instead of resetting the 6.5s grace window to `"neutral"`.
    - *Fix:* Call `if (typeof Music !== "undefined" && Music.resetBattleTension) Music.resetBattleTension();` at the start of `BattleSystem.startBattle()`.

---

### P2 — Copy Cuts, Plain-English Rewrites & Better Labels

Every violation of `docs/writing_and_comedy_bible.md` (§7 Plain-English Rule, Locked Terminology, Zero-Slop UI Copy) and `unslop-ui` across all screens and modals:

| # | Screen / Surface | File : Line | Issue Type | Current Copy / Label | Proposed Plain-English Rewrite |
| :- | :--- | :--- | :--- | :--- | :--- |
| **1** | Inspector — Veteran Fusion Box | `src/game.js:376` | Forbidden RPG jargon (`Overclock`, `2× Ward`) + leaked math (`0.75×`, `1.10×`) | `★ VETERAN FUSION ACTIVE: 1.85× Overclock on both elements, 2× Ward (blocks 0.75× resist & cuts rival Super to 1.10×) & up to 4 Traits!` | `★ VETERAN FUSION: 1.85× Super hits on both elements, ignores elemental resist, softens rival Super hits & holds up to 4 Traits!` |
| **2** | Inspector — Veteran 10/10 Box | `src/game.js:380` | Forbidden `Overclock` & `2× Ward` jargon | `★ VETERAN (10/10): +1 Bonus Trait active. Fuse with another Veteran for 1.85× Overclock, 2× Ward & 4 Traits!` | `★ VETERAN (10/10): +1 Bonus Trait unlocked! Fuse two Veterans for 1.85× Super hits, tough elemental defense & 4 Traits.` |
| **3** | Stepped Unlock — Veteran 10th Win | `src/game.js:5339` | Forbidden `Overclock` & `2x Ward` jargon | `...reached 10 wins and earned +1 Trait: {Trait}! Fuse two Veterans for 1.85x Overclock, 2x Ward & 4 Traits.` | `...reached 10 wins and earned {Trait}! Fuse two Veterans for 1.85x Super hits, tough defense & up to 4 Traits.` |
| **4** | Fused Weapon Auto-Description | `src/recipes.js:1277` | Forbidden `Overclock` & `2x Ward` jargon | `Veteran Overclock (1.85x) & 2x Ward active.` | `1.85x Super hits & Veteran armor active.` |
| **5** | Combat Popups / Matchup Tags | `src/types.js:167, 172-173, 187` | Forbidden `OVERCLOCK` & `WARD` in live combat | `VETERAN OVERCLOCK!` / `VETERAN WARD!` / `wards past resistance!` / `VETERAN WARDED!` | `VETERAN SUPER!` / `NO RESIST!` / `ignores resistance!` / `ARMOR BLOCK!` |
| **6** | Pre-Battle Modal — Rookie Wager Pill | `src/game.js:4383, 4394-4395` | Duplicate stacked word (`FREE / FREE`) | `FREE` over `FREE` (`40_prebattle_modal_390x844.png`) | `NO BET` over `FREE` (or `SAFE` over `FREE`) |
| **7** | Pre-Battle Modal — 0 Shields Pill | `src/game.js:4441` | Ambiguous disabled button label | `0 SHIELDS` | `NO SHIELD` |
| **8** | Inspector — Secret Weapon Card | `src/game.js:372`, `src/ui_inspect.js` & `src/recipes.js:1096` | **Triple-redundant copy** (repeats same sentence 3 times on 1 card — `34_secret_binbag_inspector_390x844.png`) | 1) `★ SUPER EFFECTIVE (1.5×) vs EVERY ELEMENT!` + 2) `✦ 1-USE SECRET NUKE: Super Effective (1.5×) vs EVERY element. Shatters into 1,000 pieces after 1 fight!` + 3) `A legendary 1-use nuke stuffed with cracked jewel cases. Super Effective against EVERY element, then explodes into 1,000 pieces after 1 fight!` | Keep `★ 1.5× vs EVERY ELEMENT`, shorten `#wiVetBox` to `✦ 1-FIGHT SECRET WEAPON: Shatters after 1 battle (even with a Shield).`, and make `#wiDesc` pure grounded comedy: `A bin liner stuffed with cracked jewel cases. Hits terrifyingly hard once, then splits everywhere.` |
| **9** | Shop > Gear — Arsenal Slot Card | `src/game.js:2729` | Forbidden `Rack` terminology (Bible §7) | `+1 Rack Slot` (`22_shop_gear_no_kits_390x844.png`) | `+1 Arsenal Slot` |
| **10** | Shop > Gear — Defense Kits Hint | `src/game.js:2784` (`.shop-kits-hint`) | Misleading navigation label (`Full Stats` does not exist on Arsenal cards; the button is `+ KITS`) | `Weapon Defense Kits (🛡 Brace / ✦ Parry / ⚡ Counter) are loaded per-weapon inside Arsenal → Full Stats.` | `Load Defense Kits (🛡 Brace / ✦ Parry / ⚡ Counter) onto any weapon via Arsenal → + KITS.` |
| **11** | Arsenal Card — 5-Col Stat Strip | `src/game.js:4023` | Forbidden `STD` abbreviation (Bible §7) & cross-screen inconsistency (`STD` vs `NORM` vs `NORMAL`) | `STD` | `NORM` (or `NORMAL` — unify with Weapon Reveal & Inspector) |
| **12** | Inspector — Over-Cap Kit Button | `src/game.js:1038` | Dev jargon (`OVER-CAP`) on disabled buy button (`26_inspector_kits_overcap_375x667.png`) | `OVER-CAP` | `BONUS FULL` (or `MAX+`) |
| **13** | Weapon Fusion Lab — Modal Subtitle | `src/template.html:390` | Outdated/inaccurate mechanic description & verbose | `Combine 2 Gen 0/I Arsenal weapons into a higher-generation hybrid (+18% stats, dual traits).` | `Fuse 2 weapons for dual elements & higher power. Fuse two 10-win Veterans for 4 traits!` |
| **14** | Battle — Counter Minigame Prompts | `src/battle.js:3007, 6068` | Violates Bible §7 Locked Prompts (`LISTEN` / `TAP!`) | `WATCH` (when non-rhythm) & `TAP ORDER!` (`15_minigame_counter_390x844.png`) | `LISTEN` & `TAP!` |
| **15** | Dex > Recipes > All (Discovered List) | `src/game.js:3201, 3203, 3205` | Legacy retired pills (`STAR`, `EGG`, `FAIL` — `38_dex_recipes_legacy_badges_390x844.png`) | `STAR` / `EGG` / `FAIL` | `ICONIC` / `SECRET` / `BACKFIRE` |
| **16** | Dex > Recipes — Empty Filter State | `src/game.js:3845` | Retired `Star Recipes` term | `No Star Recipes match this filter.` | `No Iconic Weapons match this filter.` |
| **17** | Save Slots — Delete Confirmation | `src/game.js:637` | Retired `Stars` term (`05b_delete_slot_stars_copy_390x844.png`) | `This permanently deletes Slot 1 (★5000, T10, 20 Stars).` | `This permanently deletes Slot 1 (★5000, T10, 20 Iconic).` |
| **18** | Forge — Slam Animation Banner | `src/game.js:6641` | Retired `STAR FORGED!` term | `STAR FORGED!` | `ICONIC FORGED!` |
| **19** | Customer Counter — Collector Carl | `src/customers.js:131, 147` | Retired `Star Recipes` / `STARS` chip | `Pays top coin for Star Recipes...` / `♥ STARS` | `Pays top coin for Iconic Weapons...` / `♥ ICONIC` |
| **20** | Dex > Guide — Combat Actions Header & Descriptions | `src/ui_dex_shop.js:417, 421-423` | Forbidden `ATB` jargon (3×) + **stale Parry description** (describes single timing block instead of 3×3 pattern trace!) | Tag: `ACTIVE ATB`; Brace: `...gain bonus ATB charge.`; Parry: `Precision timing block that negates the incoming hit and surges your ATB counter-momentum.`; Counter: `High-risk clash reversal...` | Tag: `TURN BAR`; Brace: `Tap the rotating arc 5 times to cut damage up to 48% and boost your Turn Bar.`; Parry: `Watch the 3×3 pattern, then trace it to block up to 100% damage.`; Counter: `Listen to the beat sequence, then tap the pads in order to strike back.` |
| **21** | Dex > Guide — Weapon Stats Section | `src/ui_dex_shop.js:398, 401` | Mismatched stat name (`PREC` vs `CRIT` everywhere else) + legacy `Star/Secret` & `Veteran Rank` | `PREC` / `Scales sharply with weapon Tier, Star/Secret recipes, Fusion, and Veteran Rank.` | `CRIT` / `Scales with weapon Tier, Iconic recipes, and Fusion.` |
| **22** | Dex > Guide — Tier Progression Card | `src/ui_dex_shop.js:411` | Verbose botsplaining wall of text | 3-sentence paragraph (`"Each Arena Tier climbs from Rookie challengers... Power and HP grow exponentially per tier, so crafting with newly unlocked supplies is the key..."`) | `Beat each tier's Gate Boss to unlock higher-tier Shop supplies (T1–T20). Higher-tier parts deal and soak way more damage.` |
| **23** | Stepped Unlock — Astral Element (T10) | `src/game.js:5208` | Raw ASCII double-hyphen `--` (`31_unlock_element_astral_t10_390x844.png`) | `...against the 5 basic elements -- watch for its rival at Tier 15.` | `...against the 5 basic elements. Watch for its rival at Tier 15!` |
| **24** | Stepped Unlock — Mutation Fallback | `src/game.js:5242` | Inaccurate terminology (`element`, `Forge Anvil`) + em-dash | `Equip this new element in the Forge Anvil.` | `Apply this mutation to any weapon via MUTATE.` |
| **25** | Mutations — Descriptions & Labels | `src/mutations.js:19, 103, 124, 166` | Inconsistent Turn Bar naming (`attack bar` vs `rival bar`) + RPG jargon (`true damage`) | `attack bar` / `2.15x true damage ignoring resistance` | `rival Turn Bar` / `2.15x damage (ignores resistance)` |
| **26** | Settings & Info — Bottom How-To Strip | `src/template.html:309-313` | Decorative `1 / 2 / 3` onboarding filler (`unslop-ui` rule) clipped above `.nav` (`44_settings_screen_390x844.png`) | `1 FORGE Combine 2 items | 2 ARENA Clash & climb | 3 UPGRADE Unlock T1-T20` | Remove redundant 3-step strip from Settings (already covered by `DEX > GUIDE` and frees vertical space above Danger Zone). |
| **27** | Legacy Em-Dashes (`—`) & Banned Crutch Words in `items.js` / `recipes.js` | `src/ui_inspect.js:11,19`, `src/types.js:78,94`, `src/game.js:3675,5187,5242,5981,7833,8359`, `src/ui_dex_shop.js:388`; `src/items.js:49,56,70,121,149,171,200,229,250` | Remaining non-ASCII em-dashes (`—`) in UI strings + legacy item blurbs containing §1 crutch words (`mystery dishwater`, `shadow puppets`, `pretzel`, `2019`, `spacetime`, `raccoon`) | Em-dashes & legacy item flavor crutches (outside `combo_descs.js` validator) | Replace UI em-dashes with `·` or periods; optionally refresh the ~11 legacy `items.js` / `recipes.js` flavor lines to match `combo_descs.js` grounded standard. |

---

## 4. Recommended Approval Checklist

Awaiting your sign-off before touching any game files:
1. **Fix all 6 P0 Blockers/Regressions (`P0-1` through `P0-6`)?**
2. **Which P1 UX / Mobile Ergonomics / Visual Layout items (`P1-1` through `P1-11`) should we include?**
3. **Approve the P2 Plain-English & Zero-Slop Copy Table (`#1` through `#27`), or any specific rows you want adjusted?**
