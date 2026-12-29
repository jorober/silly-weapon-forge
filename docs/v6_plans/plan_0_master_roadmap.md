# Silly Weapon Forge v6 — Master Improvement Roadmap & Plan Index

> [!NOTE]
> All **26 playtest items** have been split into **5 focused, independently reviewable plans** plus an **interactive UI mockup** so you can review, comment, and lock decisions per area before any implementation begins.

---

## 1. Plan Directory & 26-Item Traceability Matrix

| Plan Artifact | Focus Area | User Items Covered | Key Deliverable |
|---|---|---|---|
| **[Plan 1: Audio & Pacing](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/v6_plans/plan_1_audio_pacing.md)** | Music mixing, landing autoplay, slower readable animation & VFX pacing | `#1`, `#2`, `#3`, `#4` *(+ `#25` victory music linger)* | Equal-power Web Audio mixer, shuffled 4-track ambient pool, autoplay fix, 2x slower forge/battle/coin/confetti timing |
| **[Plan 2: Combat & Stats](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/v6_plans/plan_2_combat_stats.md)** | Longer fights, `DEF`-linked HP, paid Brace Kit, harder skill bars, clearer stats/traits | `#9`, `#10`, `#11`, `#12`, `#18` | 400-run Monte Carlo verified `T0–T20` combat math, `DEF` across 111 items, 5-tap paid Brace Kit, tighter Crit/Parry/Counter, 7 visual trait VFX |
| **[Plan 3: Economy & 20 Tiers](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/v6_plans/plan_3_economy_20tiers.md)** | Anti-exploit economy, 1-slot start, Fusion unlock, 20 tiers + personas, old tiers, upsells | `#13`, `#16`, `#17`, `#20`, `#24`, `#25` | Verified `<=50%` salvage cap (`0` exploits), lean `6` Free `T0` + `20×5` Supplies + `5` Workshop Tools, 20 unique Tier Gate Bosses, single-use upsells |
| **[Plan 4: UI/UX & Arena Redesign](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/v6_plans/plan_4_ui_ux_redesign.md)** | 5-tab split, tap-to-inspect everywhere, text declutter, Forge preview, Arena redesign | `#14`, `#15`, `#19`, `#22`, `#23`, `#26` *(+ `#5` UI glass, `#7`, `#24`, `#25`)* | 27-item text-cut table, `FORGE\|ARENA\|ARSENAL\|SHOP\|DEX` nav, `[Slot1]+[Slot2]=[Preview/???]`, 3 Arena concepts, frosted glass tokens |
| **[Plan 5: Art, Opponents & Avatars](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/v6_plans/plan_5_art_opponents_avatars.md)** | Transparency fixes, cost-capped HD art pipeline, big victory portrait, Opponent Dex, cut-ins, Avatars | `#5`, `#6`, `#7`, `#8`, `#21` *(+ `#20` persona art)* | Root-cause transparency audit, 3-channel cost-capped art pipeline (`~\$0.79` Batch API across 29 packed sheets + 10 AG NB scenes), Cut-In rig, Avatar Creator + 24 cosmetics |
| **Content Track: Writing & Comedy Completion** *(governed by `docs/writing_and_comedy_bible.md`)* | Finish remaining `2,610` combo descriptions (`3,495 → 6,105` = `100%`) + 9 new Persona banter packs + Opponent Dex bios + 24 Wardrobe tags | `#8`, `#20`, `#21` + [COMBO_DESCS_BATCH_PLAN.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/COMBO_DESCS_BATCH_PLAN.md) | 5 zero-conflict batches (`Batches 9–13`) merged into `src/combo_descs.js` & validated with `tools/next_desc_batch.mjs --validate` (runs in parallel with any code wave!) |
| **[Interactive UI Mockups](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/v6_plans/ui_mockups_interactive.html)** | Clickable mobile wireframe sandbox (`390×844` frame) | `#7`, `#14`, `#15`, `#22`, `#23`, `#24`, `#25`, `#26` | Compare all 3 Arena redesign concepts, test Forge Preview & Elements, test Inspect vs Switch, preview Victory Portrait + Upsells |

---

## 2. Cross-Plan Director Rulings (Reconciling All 5 Plans)

Six cross-cutting decisions have been aligned across all 5 plans so there are zero contradictions:

| Cross-Plan Seam | Unified Ruling |
|---|---|
| **1. Tier Split (`111` Existing Items)** | **LOCKED:** **`T0` Free Starter (`6` items — 1 per element, only 15 free combos)** + **`T1–T20` Shop Supplies (`5` items/tier = `100` items)** + **`2` Permanent Precision Tools** (`ruler` @ T1, `calipers` @ T12 — low PWR/DEF tradeoff) + **`3` Tier-Unlocked Single-Use Consumable Boosters** (`guitaramp` @ T3, `carturbo` @ T9, `nitrokit` @ T15 in `SHOP > GEAR`) = exact `111` items preserved, zero dominant spam, zero softlocks. |
| **2. 20-Tier Persona Roster** | **11 existing personas + 9 new painted personas = 20 unique Tier Gate Bosses** (zero consecutive bosses share an element): `Coach Whistle` (T2), `Chef Sizzle` (T4), `Hank the Wrench` (T8), `Skater Zeke` (T9), `Arcade Ace Penny` (T11), `Professor Goop` (T13), `Rocket Ronnie` (T15), `Queen Butterscotch` (T18), `Archmage Wobble` (T19). |
| **3. Arena Ladder Structure** | **Brisk 3-rung ladder per tier** (`1: Rookie` → `2: Contender` → `3: Tier Gate Boss`) = 60 snappy rungs across 20 tiers, with zero tedious craft-count gates and full previous-tier replay (`selectedArenaTier`). |
| **4. Combat HP vs Economy Curve** | Combat HP uses Plan 2's Monte Carlo-verified curve `tierHpRef(t) = round(210 * 1.105^t) * defHpMult(def)` (true 2.5×–4× longer fights). All Shop prices (items, craft fees, kits, shields) lock to Plan 3's unified `1.24^(t-1)` curve anchored to `maxUnlockedTier` (preventing T1 discount exploits). |
| **5. Weapon Stat & Trait Layout** | **LOCKED:** **4-column combat stat grid (`PWR \| DEF (HP) \| SPD \| CRIT`)** + **`ELEMENT`** + **at most `1` Physical Trait (`0–1`, Slot 1 priority on ties)** with **tap-to-explain micro-tooltips** everywhere. **`SILLY` is retired from all UI.** |
| **6. Brace Kit & Supply Purchasing** | **LOCKED:** Paid **single-use** kits everywhere (Shop & Post-Battle Upsell — 1 tap = 1 kit, 3 taps = 3 kits, no discounted multi-packs until balance is playtested). `Brace Kit` (`braceCharges`, start `3`, carry cap `9`, per-battle cap `3` / `4` vs Boss; upgraded to a tense 5-tap `-40%` to `-48%` DEF-synergy guard with `+10%` ATB on 5/5). At `0` kits, skip QTE wait cleanly (`TAKE HIT` — zero softlock, zero free-spam). |
| **7. Combat Tempo Visualization** | **LOCKED:** **Shared Turn-Order Race Track (Visual Wait-ATB)** above `#battleCanvas` — replaces the hidden 5px slivers with your & rival's mini icons visibly racing left→right toward `⚔`, so `SPEED`, `STICKY` slow, `LOUD` boost, `Frost` freeze, and Heavy `STAGGER` knockback read at a glance with zero text. |
| **8. Arena Layout & Mutate Placement** | **LOCKED:** **Arena Layout A (*Duel Stage Carousel*)** with synchronized swipeable Fight Poster + swipeable/scrollable bottom rung carousel. **`🧪 MUTATE`** moves off the Forge Anvil (replaced by Visual Output Preview) onto Arsenal cards, Weapon Inspector, and Post-Forge Reveal (**Option A**). |
| **9. Victory Presentation, Cut-Ins & Wardrobe** | **LOCKED:** Victory portrait floats as a **pure transparent cutout** (`168–188px`) over the spinning golden sunburst; `victory_01` continues playing if jumping to Sell after victory. Battle Cut-Ins fire on **Mutations, Boss Specials, Crits from Non-Bosses, and KOs** (high-impact without overuse). **6 prestige Avatar cosmetics** drop as exclusive Boss / Opponent Dex trophies; **18** are coin-bought in Shop. |

---

## 3. Unified v6 State Schema & Lossless v5 → v6 Migration

### New / Updated Persisted Fields (`src/game.js` & `src/storage.js`, `schemaVersion: 6`)
- **`state`**:
  - `unlockedTiers`: `[0, 1]` on fresh saves (`0` always unlocked; `1..20` via Gate Bosses).
  - `selectedArenaTier`: `1..maxUnlockedTier` (enables replaying previous tiers cleanly).
  - `tierProgress`: `{ "1": { clearedRungs: 0..3, bossDefeated: false, supplyDropClaimed: false }, ... }`.
  - `tierRivals`: `{ "1": [...], ... }` — persists each tier's active rival lineup so beating Rung 1 NEVER rerolls the newly unlocked Rung 2 rival (fixes the [game.js:3362](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L3362) post-battle reset bug!) and switching tiers never free-rerolls rivals.
  - `rackCapacity`: defaults to **`1`** on fresh v6 saves (`BASE_RACK_SLOTS = 1`, `MAX_RACK_SLOTS = 10`).
  - `fusionUnlocked`: `false` on fresh saves (purchased in `SHOP > GEAR` at `T14` for `★8,500`).
  - `braceCharges`: `3` (joins `parryCharges`, `counterCharges`, `shields`).
  - `boosterStock`: `{ guitaramp: 0, carturbo: 0, nitrokit: 0 }` (single-use consumable Booster inventory; each unlocks by tier in `SHOP > GEAR`, max carry `3` each, consumed on forge).
  - `craftedCombos`: **reused** (already persisted & backfilled) to power Forge Output Preview (`known` vs `???`).
  - `opponentDex`: `{ [personaId]: { seen, wins, losses, bestHit, fastestKoSec, quotesSeen } }`.
  - `avatarConfig` & `ownedCosmetics`: player avatar customization + purchased wardrobe gear.
  - `upsellCounters`: cooldown & rate-limit state for contextual upsells.
- **`state.rack[]` weapon entries**:
  - `paidCraftCost`: exact coins spent forging/fusing/mutating (enforces `<=50%` resale cap immutably).
  - `isSellable`: `paidCraftCost > 0` (`false` for `T0` free crafts → replaced by `SCRAP (FREE)`).
  - Hydrated dynamically: `defense` (`10–100`) derived from `ITEMS[].defense`.

### Lossless v5 → v6 Migration Guardrails (`minCompatSchema: 1`)
1. Write rolling backup `swf_slot_<id>_v5_bak` before mutating.
2. **Proportional Tier Upgrade**: Map old `maxTier` `{1:1, 2:5, 3:10, 4:15, 5:20}`, taking `Math.max(floor, highestOwnedItemNewTier)` so **no player ever loses access to an owned item**.
3. **Grandfather Slots & Fusion**: Existing v5 saves **keep** their `rackCapacity` (`>= 5`); only brand-new v6 saves start at `1`. Auto-grant `fusionUnlocked = true` if `fusedCount > 0`, any fused weapon is in Arsenal, or `newMaxTier >= 14`.
4. **Preserve Starter Items on Migration**: Grant `sponge`, `torch`, `battery` into `T0` (refunding their v5 buy prices, max `★73`, if already purchased), and keep all previously owned v5 starters (`cushion`, `nunchucks`, `hairbobble`, `ducttape`, `banana`) unlocked in the migrated player's inventory (only fresh v6 saves buy them in `T1–T2`).
5. **Backfills**: Backfill `braceCharges = 3`, `paidCraftCost` on existing weapons, `opponentDex = {}`, and default `avatarConfig`.

---

## 4. Recommended Execution Waves & Critical Guardrails

To prevent merge conflicts in the large files ([game.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js), [battle.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js), [styles.css](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/styles.css)) and ship playable, verified checkpoints at every wave:

```mermaid
flowchart TD
  W0["Wave 0: Architecture & 4-Bible Sync<br/>Lock art / writing / ui_ux / audio_feel bibles + requirements.md<br/>Extract ui_inspect/ui_arena/ui_dex_shop/avatar stubs<br/>Schema v6 migration + sw.js ASSET_CACHE hash"]
  W1A["Wave 1A: Plan 1<br/>Smooth Equal-Power Music + Landing Autoplay<br/>+ Slower Readable Forge/Battle/Coin/Confetti Pacing"]
  W1B["Wave 1B: Plan 5 Quick Wins<br/>Transparency Fixes + 320px Victory Portraits<br/>+ HiDPI Canvas Crit Gauge"]
  W1C["Parallel Content Track: Writing Bible<br/>Finish Batches 9-13 (2,610 combo descs -> 6,105/6,105)<br/>+ 9 Persona Banter Packs & Dex Bios"]
  W2["Wave 2: Plan 3 + Plan 2 Core<br/>T0 + 20 Tiers + <=50% Salvage + 1-Slot + Fusion Gate<br/>+ DEF/HP 2x-3x Combat + Paid Brace + Harder QTEs + 7 Traits"]
  W3["Wave 3: Plan 4 UI/UX Overhaul<br/>5-Tab Split + Tap-Inspect Everywhere + Text Declutter<br/>+ Forge Preview & Elements + Chosen Arena Redesign + Upsells"]
  W4A["Wave 4A: Plan 5 Core HD Art (~$0.24 Batch)<br/>10 AG NB Stages/Props + 9 API 2K Sheets<br/>(19 Recipes, 11 Items, 13 UI, 6 HD Dummies)"]
  W4B["Wave 4B: Plan 5 Personas, Cut-Ins & Avatars (~$0.55 Batch)<br/>20 API 2K Sheets: 10 Personas + Opponent Dex<br/>+ 16 Cut-Ins + Avatar Creator & 24 Cosmetics"]
  W5["Wave 5: Full QA & Balance Sign-Off<br/>verify.ps1 + sim_combat.mjs + Playwright 390/844/1280"]

  W0 --> W1A
  W0 --> W1B
  W0 --> W1C
  W0 --> W2
  W1A --> W3
  W2 --> W3
  W1B --> W4A
  W3 --> W4A
  W3 --> W4B
  W1C --> W5
  W4A --> W5
  W4B --> W5
```

### Source-of-Truth Bibles to Sync in Wave 0 (Before Generating Art, Copy, or UI)
| Bible Doc (`docs/`) | Current State | Wave 0 Update Required | Plans Governed |
|---|---|---|---|
| **`docs/art_bible.md`** *(unifies `weapon_art_bible.md` + `base_item_art_plan.md`)* | Weapon-only; still has a stale pixel-art prompt in §1 (`L10–18`) | Retire pixel-art §1; lock Saturday-Morning HD Cartoon, Chibi Personas (`320px`), Battle Cut-Ins (`_atk`/`_hit`), Modular Avatar `320×320` Registration Grid, 6 Dummies, 8 Stage Horizons, and 19-Recipe Sight Gags. | Plan 5 |
| **`docs/writing_and_comedy_bible.md`** *(promoted from `COMBO_DESCS_BATCH_PLAN.md` §Style Rules)* | Strong "Grounded Comedy Standard" rules exist, buried in combo-desc batch doc | Elevate into canonical voice bible covering 9 new Persona banter packs, Opponent Dex bios, 24 Wardrobe names, Trait micro-tooltips, and Zero-Slop UI copy (also update `tools/next_desc_batch.mjs` for 20-tier buckets!). | Plans 3, 4, 5 |
| **`docs/ui_and_ux_bible.md`** *(distilled from 70 KB `ui_cleanup_plan.md`)* | Scattered across `ui_cleanup_plan.md` & CSS | Distill locked v6 rules: Frosted Glass tokens, 5-tab nav, universal tap-to-inspect `🔍`, 4-stat grid (zero `SILLY`), `0–1` tappable trait chip, Layout A Duel Carousel, pure floating portrait, `≥44px` touch & Reduced-Motion floors. | Plans 2, 4 |
| **`docs/audio_and_feel_bible.md`** *(NEW)* | No audio/feel bible exists today | Lock `-18 LUFS` / `-1.0 dBTP` bus graph, 3-state playlist (`ambient`/`battle`/`victory`), equal-power `3.6s` crossfades, anticipation → hit-stop (`55/115/150ms`) → linger pacing rules, and Reduced-Motion parity. | Plans 1, 2 |
| **`docs/requirements.md`** *(+ `README.md` at Wave 5)* | Frozen at v4 / README at v3 | Append all 26 locked v6 requirements (`REQ-V6-*`) in Wave 0; refresh `README.md` to v6 in Wave 5. | All Plans |

### Critical Softlock & Technical Guardrails Caught During Audit
1. **1-Slot + Unsellable `T0` Softlock Prevention**: Every unsellable `T0` weapon gets an instant **`SCRAP (FREE)`** action in Arsenal (and a 1-tap replace prompt if forging at `1/1`), so a player with 1 slot can never get trapped holding an unsellable starter weapon!
2. **0-Kit Defensive Softlock Prevention**: When `brace === 0 && parry === 0 && counter === 0`, combat fast-skips the QTE prompt (`0.55s` `"INCOMING!"`) instead of stalling; when kits remain, a slim `TAKE HIT` option lets players save kits for boss bursts.
3. **PWA Stale-Cache Trap (`sw.js`)**: `ASSET_CACHE = "swf-assets-v1"` currently caches WebPs forever. Wave 0 auto-hashes `assets/webp/` into `ASSET_CACHE` so transparency & HD upgrades immediately reach phones.
4. **Unlocked-Rival Reset Bug Fix ([game.js:3222-3234](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L3222-L3234) vs [L3362](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L3362))**: Currently `onBattleComplete` announces `"NEXT RIVAL UNLOCKED"` using `activeRivals[stage + 1]`, then immediately wipes `activeRivals` via `BattleSystem.generateRivals(...)` at `L3362` — replacing the promised rival with someone else! **Fix:** Persist `tierRivals[tier]` and never regenerate untouched/newly unlocked rungs on victory (only reroll on explicit `↻ REROLL` or refresh *only* a rematched cleared rung), and auto-focus the Arena Carousel onto the newly unlocked rival!
5. **Bundle Budget Discipline**: Re-encoding `forge_anim.webp` (`1,101 KB → ~550 KB`) pays for all 8 new stage BGs and 19 missing weapons, keeping first-paint mobile load `< 850 KB` and offline `index.html` ~`10.2 MB` (well below the `15 MB` cap).

---

## 5. Locked Decisions & Remaining Minor Tuning Knobs

### Locked Decisions (Updated Across All 5 Plans & Interactive Mockup)
- ✅ **Arena Layout (`#26`):** **Concept A (*Duel Stage Carousel*)** with horizontal swipeable Fight Poster + synchronized swipeable/scrollable bottom rung carousel.
- ✅ **Mutate Relocation (`#23`):** **Option A** — `🧪 MUTATE` lives on Arsenal cards, Weapon Inspector, and Post-Forge reveal modal.
- ✅ **Lean Free Starter Tier & Consumable Boosters (`#13`, `#20`):** **`6` Free Starters in `T0`** (`bat`, `rocks`, `sponge`, `torch`, `battery`, `pen` — 1 per element, only 15 free combos!) + **`20 × 5 = 100` Shop Supplies** + **`2` Permanent Precision Tools** (`ruler` T1, `calipers` T12) + **`3` Tier-Unlocked Single-Use Consumable Boosters** (`guitaramp` T3, `carturbo` T9, `nitrokit` T15 in `SHOP > GEAR`, consumed on forge!).
- ✅ **Supply Kit Sales (`#10`, `#25`):** **Singles only** (1 tap = 1 kit, 3 taps = 3 kits; no discounted multi-packs until playtesting validates balance).
- ✅ **Victory Portrait (`#7`):** **Pure floating transparent cutout** directly over the spinning golden sunburst.
- ✅ **Battle Cut-Ins (`#8`):** Fire on **Mutations, Boss Specials, Crits from Non-Bosses, and KOs** (kept high-impact; `FULL | COMPACT | OFF` in Settings).
- ✅ **Wardrobe Trophy Drops (`#21`):** **6 prestige cosmetics** earned as Boss / Opponent Dex trophies; **18** coin-bought in `SHOP > WARDROBE`.
- ✅ **Stat & Trait Clarity (`#18`):** **`SILLY` cut from all UI** (4 stats: `PWR | DEF (HP) | SPD | CRIT` + `ELEMENT`); **traits capped at `0–1` per weapon** (Slot 1 priority) with **tap-to-explain micro-tooltips** everywhere.
- ✅ **Visual Wait-ATB Race Track (`#18`):** Replace 5px ATB slivers with a **shared Turn-Order Race Track** above `#battleCanvas` where your icon and the rival's icon visibly race left→right toward `⚔`.
- ✅ **Victory Music Carry-Over (`#1`, `#25`):** Keep `victory_01` playing continuously when jumping from Victory to Sell Weapon.

### Remaining Optional Tuning Knobs (Review While Reading Plans 1–5)
1. **Plan 1 (`#2`, `#4`):** Ambient-to-ambient crossfade (`3.6s` equal-power vs `3.2s` warm S-curve) & whether to add an optional `"Quick Forge"` toggle in Settings alongside `380ms` tap-to-skip.
2. **Plan 2 (`#11`, `#18`):** Rival trait symmetry (rivals also trigger visual traits at 60% power vs Player + Boss only) & Crit bar anti-camp (`+12%` bounce acceleration vs 6s shot clock).
3. **Plan 3 (`#13`, `#17`, `#20`):** Strict `50%` salvage cap on all paid weapons vs `65%` cap on 3+ win Champions; Fusion License at `T14 (★8,500)` vs `T16 (★14,000)`; and whether the 9 new personas stay Arena-exclusive or also visit the Salvage Counter.
4. **Plan 4 (`#20`):** Confirm Scrollable Pills (Forge/Dex) + Compact Stepper/Jump Grid (Shop/Arena) for 21-tier navigation.
5. **Plan 5 (`#20`):** Confirm or customize the 9 new persona concepts (`Coach Whistle`, `Chef Sizzle`, `Hank the Wrench`, `Skater Zeke`, `Arcade Ace Penny`, `Professor Goop`, `Rocket Ronnie`, `Queen Butterscotch`, `Archmage Wobble`).
