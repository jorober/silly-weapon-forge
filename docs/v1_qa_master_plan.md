# Silly Weapon Forge v1.0 — QA Master & Edge-Case Playtest Plan

> **Execution Prompt for a New Chat (Carbon):**
> *"Read `docs/v1_qa_master_plan.md` and execute Suites A–I against `dist/` (and `index.html` where noted). Capture screenshots across all 4 viewports, visually inspect the rendered PNGs, and write the prioritized triage report to `playtest/qa_master_v1_report.md`. **Pause after delivering the report and wait for my approval before editing any game code.**"*
>
> **Purpose:** Break the tiring fix-and-recheck loop by shifting to a **QA-First, Report-Before-Implement** workflow, and provide a self-contained **V1.0 QA Master Playtest Plan** ready to execute on **Carbon**.

---

## 1. The New "Report-Before-Implement" QA Gate

To stop regressions and design drift from reaching you:

1. **No Silent Implementations on Visual/Feel Changes:** Before editing UI layout, art, or combat feel, the agent produces a **1-page visual/logic proposal** (or interactive HTML snippet / annotated screenshot) and pauses for your opinion.
2. **Pre-Delivery Visual & State Sign-Off (Mandatory):** After any fix is implemented, an automated Playwright sweep captures screenshots at **`390×844`** (modern phone) and **`375×667`** (small phone) across every affected state, inspects the actual rendered PNGs (not just DOM assertions), and flags any clipping, overlap, dead space, or stale state *before* handing the build to you.
3. **Edge-Case Regression Ledger:** Every bug you report (like the Shop → Forge filter bug or ELECTRIC pill clipping) gets turned into a permanent automated assertion in `playtest/qa_master_v1.mjs` so it can never regress silently.

---

## 2. Shipped V1.0 Pre-QA Polish Pass (Ready for Carbon Regression Verification)

All 10 approved fixes & assets from the design review are now **implemented & built** — Carbon's QA Master run should regression-test every single one across viewports and edge cases:

1. **Forge Output Preview (Option B):** Compact frosted-translucent glass element pill (`ELECTRIC` never clips), capped `44px` weapon preview with visible weapon name, zero red `×` on slots, zero `🔍`.
2. **Shop → Forge Filter Reconciliation:** Buying a shop item clears conflicting element filters and aligns the tier filter so returning to Forge immediately shows the newly purchased item while keeping slotted items intact.
3. **Arsenal 5-Column Mini Stat Strip:** Aligned `PWR`, `HP`, `DEF`, `SPD`, `CRIT` columns on every Arsenal card, with `2W` win-streak chip placed directly after the weapon name (never wrapping onto a separate row).
4. **Plain-English Traits (`TRAIT:` Prefix):** All 7 weapon traits updated with `TRAIT:` frosted-glass pills, tightened names (`SLIPPERY`, `STINK CLOUD`, `STICKY GOO`, `LOUD START`, `BOUNCE HIT`, `COSMIC PIERCE`, `ROYAL SHIELD`), and punchy plain-English descriptions.
5. **Magnifying Glass (`🔍`) Scope & Placement:** Removed from live battle (`#battleModal`) and Forge/Fuse previews; kept only on **Arena** and **Arsenal** at bottom-right slightly outside the card corner at `50%` resting opacity.
6. **Shrunk HD Crit Striker Needle (`12×28px`) & Restored Speed:** `crit_striker_diamond.webp` scaled to match the slim pre-v6.3 silhouette, with Tier 0 speed floor restored (`Math.max(1, t)`).
7. **No Bottom Dead-Zone Barrier:** `#battleModalBox` bottom padding reduced from ~140px to comfortable `18px` bezel clearance across Crit, Brace, Parry, and Counter.
8. **Full-Screen Reward Screen Showcase:** Centered `160–192px` chibi portrait + sunburst, bold `SwfDisplay` victory/defeat title, and high-contrast dark-ink comic quote bubble.
9. **Tactile Parry & Counter HD Button Art (`9` new `128×128` WebPs):**
   - **Parry (`parry_node_idle` / `parry_node_cue` / `parry_node_active`):** Forged iron-and-brass octagonal rune-gem studs with swipe-over elastic press/rebound, glowing cyan state, and outlined sequence numbers (`1, 2, 3...`).
   - **Counter (`counter_btn_idle` / `counter_btn_cue` / `counter_btn_pressed` / `counter_btn_done` / `counter_btn_wrong`):** Chunky brass-collared raised 3D arcade-fantasy plunger buttons that light up golden on `LISTEN`, physically slam down (`+2.5px` travel + flush pressed sprite) on click, cool to slate-iron when done, and flash cracked crimson on wrong taps.

---

## 3. V1.0 QA Master Edge-Case Playtest Plan (Carbon Execution Spec)

This section is written as a complete, standalone mission brief to run on **Carbon** once you approve it.

### Execution Architecture
- **Runner:** Automated headless Chromium Playwright suite (`playtest/qa_master_v1.mjs`) + static asset/code audit + **visual PNG inspection pass** by the QA agent.
- **Viewports Tested:**
  1. `390×844` (iPhone 14/15 portrait — primary)
  2. `375×667` (iPhone SE compact portrait — overflow stress test)
  3. `844×390` (Mobile landscape — battle & forge split-view check)
  4. `1280×800` (Desktop / tablet portrait container check)
- **Zero-Tolerance Gates:**
  - `0` uncaught `pageerror` / `console.error`
  - `0` broken `<img>` (`naturalWidth === 0`) or failed network requests (`>= 400`)
  - `0` horizontal overflow (`scrollWidth > clientWidth`) on any screen or modal
  - `0` clipped text badges (`el.scrollWidth > el.clientWidth + 2`) on Forge preview, Shop cards, Arena cards, or Dex pills
  - `0` overlapping interactive controls or off-screen primary buttons

### Edge-Case Test Matrix (9 Suites)

#### Suite A — Cold Boot, Save Slots & State Recovery
- [ ] **Fresh boot (0 saves):** Landing screen loads with animated/still background, hero logo, and `PLAY` CTA unobstructed.
- [ ] **Multi-slot isolation:** Create Slot 1 (Hero A, coins modified) and Slot 2 (Hero B, fresh) → verify avatar, tier, coins, rack, and filters never bleed across slots.
- [ ] **Legacy save migration:** Inject pre-v6.3 save JSON (missing Tier 0, missing `bonusTrait`, old `avatarConfig`) → verify clean load without NaN, missing items, or locked Tier 1.
- [ ] **Phone-lock / background recovery:** Dispatch `visibilitychange` (hidden → visible) on Forge, Arena, and mid-Battle → verify avatar redraws, audio resumes cleanly, and no frozen RAF loop.
- [ ] **Reset confirmation:** Cancel reset keeps save intact; confirm reset wipes only active slot.

#### Suite B — Forge, Slotting, Filters & Shop Round-Trips (Regression Focus)
- [ ] **All 6 elements in Forge Output Preview:** Slot combos producing `ELECTRIC`, `WATER`, `FIRE`, `METAL`, `WOOD`, `NEUTRAL` (both Mystery `???` and Known) → assert zero pill clipping, readable weapon name on Known, and zero red `×` icon.
- [ ] **Tap-to-unslot discovery:** Tap Slot 1, tap Slot 2, tap Swap (`⇄`) → verify state updates cleanly and priority element swaps accurately.
- [ ] **Shop → Forge filter edge case:** Slot T0 item → set Forge filter to `T1` (empty) → click `GO TO SHOP` → buy a T1 item → return to Forge → assert T0 item is still slotted AND the newly bought T1 item is immediately visible (no stale empty-state message).
- [ ] **Element filter + Shop buy edge case:** Filter Forge by `ELECTRIC` → go to Shop → buy a `FIRE` item → return to Forge → assert new item is visible or filter gracefully resets.
- [ ] **Arsenal-full gate:** Fill rack to `rackCapacity` → verify Forge button swaps cleanly to Arsenal-full notice; sell/discard 1 weapon → Forge button returns immediately.
- [ ] **Fuse Mode (Hybrids):** Fuse two weapons → verify dual-element pills fit without clipping, hybrid art renders, and original weapons are consumed properly.
- [ ] **Bonus Trait Gamble:** Craft 10+ weapons (standard + Iconic) → verify traits stay hidden on Forge ingredient cards and `BONUS TRAIT!` callout triggers cleanly on Reveal modal when rolled.

#### Suite C — Shop, Economy & Progression Gates
- [ ] **Exact-coin boundary:** Buy item when `coins === cost` (balance hits `0`) and verify next item button disables immediately; verify crafting with `coins < craftFee` is blocked gracefully.
- [ ] **Locked tier mystery cards:** Inspect locked T2+ shop tab → verify `???` mystery boxes, zero leaked art/names, and clear unlock requirement.
- [ ] **Gear & Wardrobe tabs:** Buy 1 of each kit (`Brace`, `Parry`, `Counter`, `Shield`), Arsenal slot expansion, and a Wardrobe skin → verify stock increments, avatar updates live across HUD + Battle + Main Menu.
- [ ] **Tier 0 → Tier 1 → Tier 2 progression:** Beat Tier 0 Gate Boss (`Handy Hank`) → verify multi-step Unlock modal advances cleanly, unlocks Tier 1 shop items, and updates Arena tier selector.

#### Suite D — Combat, Crit Bar & Full-Space Layout
- [ ] **No bottom dead-zone barrier:** Capture screenshots during `READY_STRIKE` (Crit), `QTE` prompt, `BRACE`, `PARRY`, and `COUNTER` → verify bottom padding is comfortable (`~16–24px`), zero cramped canvas, and zero overlap with bottom bezel.
- [ ] **Crit bar speed & needle audit:** Verify needle dimensions match the slim pre-v6.3 profile and measure sweep duration across T0, T1, T10, T20 + Win Streaks (0–5 wins) + Reduced Motion mode.
- [ ] **All 3 defensive minigames end-to-end:**
  - **Brace:** Tap anywhere on `#minigameDeck` (including corners/edges) → verify hits register, shockwave VFX plays, 5/5 triggers `IRON BRACE`.
  - **Parry:** Verify forged octagonal rune-gem sprites (`parry_node_idle` / `cue` / `active`) render cleanly inside `ui_parry_frame`, sequence numbers are crisp over `cue`, and drag-over + tap-sequence both trigger tactile depression/rebound and `PERFECT` / `CLEAN` / `PARTIAL` / `GUARD_BREAK` outcomes.
  - **Counter:** Verify chunky raised brass plunger buttons (`counter_btn_idle` / `cue` / `pressed` / `done` / `wrong`) render cleanly inside `ui_counter_frame` with zero overlap on 5–6 pad high-tier patterns, physically slam down on click, flash cracked crimson on wrong taps, and resolve `MARVELOUS` / `PERFECT` / `GOOD` / `WRONG` / `WHIFF`.
- [ ] **Zero-kit auto-skip:** Enter battle with 0 Brace/Parry/Counter kits → verify rival attack resolves without soft-locking on an unclickable QTE deck.
- [ ] **Duress & Winning portraits + Cut-ins:** Verify player faces right, rival faces left, `_duress` triggers at `<= 40%` HP, `_winning` triggers when ahead by `>= 30%`, and `Battle Cut-Ins: FULL | COMPACT | OFF` all behave cleanly.
- [ ] **Battle VFX sprite coverage (32 sprites):** Confirm trait procs (`SLIPPY` banana peel, `LOUD` sonic wave, `BOUNCY` spring coil, `COSMIC` warp) plus slash/beam/projectile/anvil/hit/crit/mutation effects render crisp `HD_VFX_ART` sprites (no raw canvas fallback circles/arcs in `dist/`).
- [ ] **High-tier 5-digit HP HUD spacing:** Verify late-game 5-digit HP numbers (e.g. `12067/12101`) do not crowd or overlap the center battle element pills in the live battle header.

#### Suite E — Reward Screen, Shattered Weapon & Quick Restock
- [ ] **Victory screen layout (`390×844` & `375×667`):** Verify large chibi reaction art, stylized title/quote, Victor-vs-Shattered weapon clash, `victory_coin_burst.webp`, and Quick Restock buttons fit cleanly without cramped scrolling or huge dead gaps.
- [ ] **Silent re-slice Easter egg:** Tap shattered weapon canvas → verify shards re-slice cleanly with zero instructional text.
- [ ] **Defeat screen:** Lose a match → verify player defeat reaction, weak-to element hint pill (zero clipping), and Rematch / Return flow.

#### Suite F — Arsenal, Dex, Inspector & Magnifying Glass Audit
- [ ] **Arsenal 5-Col Stat Strip & Traits:** Verify `PWR`, `HP`, `DEF`, `SPD`, `CRIT` columns align across cards at `390×844` and `375×667`, `2W` stays inline with the weapon name (no orphan wrap), `TRAIT:` pills show tightened names and open Alternative A plain-English popovers on tap.
- [ ] **Magnifying glass placement sweep:** Screenshot Arena and Arsenal → verify `.inspect-pip` sits cleanly bottom-right outside the square at low resting opacity without covering art or text, and assert **0** `.inspect-pip` elements exist in `#battleModal` or Forge `#slotPreview`.
- [ ] **Weapon Inspector modal:** Open inspector from every surface (Forge, Arsenal, Arena, Hall of Fame) → verify stats, element pills, trait popovers, and art zoom open/close cleanly without stacking modals.
- [ ] **Dex 4-tab sweep:** `ICONIC WEAPONS`, `SECRETS`, `BACKFIRES`, `COMBINATIONS` + `RECORDS` → verify Mastery Badge popovers open/close, search/tier filters work, and zero `EGG`/`FAIL` legacy pills remain.

#### Suite G — Audio, Reduced Motion & Settings
- [ ] **Reduced Motion toggle:** Enable Reduced Motion → verify animated `<video>` falls back to crisp `*_still.webp`, crit drift/pendulum disables, and minigame timing windows widen gracefully.
- [ ] **Mute / Volume toggles:** Toggle SFX & Music mute → verify persistence across reload and zero WebAudio exceptions when AudioContext is locked.

#### Suite H — Target Dummy Arena (5-Stage Destruction, Grounding, Facing & VFX)
- [ ] **5-stage destruction progression (all 6 dummies):** Step each dummy (`straw`, `tincan`, `splash`, `bbq`, `toasterbot`, `goldtrophy`) through `PRISTINE` (76–100%) → `SCUFFED` (51–75%) → `BATTERED` (26–50%) → `BY A THREAD` (1–25%) → `OBLITERATED!` (0%) → verify each stage swaps to its bespoke sprite, plays the stage-break pop, and respawns cleanly on tap with zero leftover decals, smoke, or sparks.
- [ ] **One-shot overkill & 0-DMG edge cases:** Verify a single ≥100% HP hit jumps directly to bespoke `_obliterated` wreckage + `ONE-SHOT OVERKILL!!` banner + `vfx_crit_burst`, and a 0-DMG (`COMFY!`) weapon does not advance destruction stages.
- [ ] **Ground anchoring & zero floating shadow:** Across all 3 backdrops (Pegboard, Patio, Vault), verify every living dummy's wooden stand and every `_obliterated` wreckage pile sit flush on the floor plane with no hovering gap or disconnected oval shadow underneath, and pivot cleanly from the base on recoil.
- [ ] **Battle-style left facing:** Confirm right-angled dummies (`straw`, `tincan`, `toasterbot`) face left toward the attacking weapon — including during white hit-flash and Volt X-ray silhouette frames — while recoiling backward to the right.
- [ ] **Shop unlock & `⇄` backdrop swap:** Purchase/equip a Pegboard (`straw`/`tincan`), Patio (`splash`/`bbq`), and Vault (`toasterbot`/`goldtrophy`) dummy, cycle via `⇄`, and verify the backdrop switches cleanly with reset HP/wreckage.
- [ ] **Dummy VFX sprites & offline fallback parity:** In `dist/`, verify `swing`, `shoot`, `beam`, `drop`, `zap`, `freeze`, `ink`, `slime`, `honk`, `slip`, and all 8 mutations render animated `HD_VFX_ART` sprites; in single-file offline `index.html`, verify clean fallback to base/`_battered`/`dummy_wreckage` + Canvas 2D FX with zero console errors.

#### Suite I — Final QA Report Deliverable (Before Any Code Touch)
Carbon outputs a structured **V1.0 QA Triage Report** (`playtest/qa_master_v1_report.md`) grouped into:
1. **P0 Blockers** (soft-locks, crashes, broken progression)
2. **P1 Visual/UX Defects** (clipping, overlap, dead space, misaligned badges — each linked to its exact screenshot)
3. **P2 Polish Suggestions** (optional improvements for your yes/no vote)

**Carbon pauses after delivering the report** so you can approve which items get fixed — zero unrequested edits.
