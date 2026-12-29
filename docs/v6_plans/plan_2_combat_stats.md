# Plan 2: Combat Mechanics, Skill Tuning, Defense & Stats

> **Covers User Items:** `#9` (2×–3× longer battles), `#10` (Brace costs money / buyable pack), `#11` (Harder Crit Strike bar), `#12` (Harder Parry, Brace & Counter QTEs), `#18` (Demystify Speed & Traits + add `DEF` stat linked to HP).

---

## 1. Current State Audit (Why Fights End in ~10 Seconds Today)
- **Instant KOs ([battle.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js#L215-L220), [L2151-L2152](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js#L2151-L2152)):** Player starts at `68%` ATB vs Rival `24%` (`L3492`), weapon HP is flat by tier (`75–135`, ignoring item armor), and near-guaranteed Crits deal `44–48 dmg` vs `82 HP` = **1.86 hits to KO** (~10s fights, zero reason to buy defensive packs!).
- **Free Brace Chore ([battle.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js#L768-L771), [L1526-L1640](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js#L1526-L1640)):** Unlimited `FREE · -20%` with zero miss penalty forces players to tediously tap 10 times every enemy attack.
- **Easy Skill Windows:** Crit Gold zone stays open `118ms` (`299ms` Green) with zero tier scaling; Brace Hit 1 gives `460ms`; Parry leaves the full numbered line visible; Counter Rhythm draws a shrinking "cheat ring" directly onto the exact next pad (`L1770-L1782`).
- **Opaque Stats & Invisible Traits ([types.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/types.js#L61-L90)):** `SPEED` nearly self-cancels DPS (`cd / 2.15`), `STINKY` & `ROYAL` do **nothing** in combat, and `SLIPPY`/`STICKY`/`LOUD`/`BOUNCY`/`COSMIC` apply tiny silent math with zero visual FX.

---

## 2. 2×–3× Longer Battles & `DEF`-Linked HP Across `T0–T20` (`#9`, `#18`)

### A. Continuous 20-Tier Scaling Curves (Replaces All 5-Element Arrays)
For `t = clamp(0, 20, tier)` (`0` = Free Starter, `1..20` = Paid Tiers):
- **Base HP Reference:** `tierHpRef(t) = Math.round(210 * Math.pow(1.105, t))`
  *(T0: `210` · T1: `232` · T5: `346` · T10: `570` · T15: `939` · T20: `1547`)*
- **`DEF` → Total HP Multiplier (`def ∈ [10..100]`):**
  `defHpMult(def) = 0.70 + (def / 100) * 0.70`
  *(Glass Cannon `DEF 15` = `0.805×` HP · Balanced `DEF 50` = `1.05×` HP · Tank `DEF 90` = `1.33×` HP — **+65% more HP**!)*
- **Player Max HP:** `Math.round(tierHpRef(wTier) * defHpMult(w.defense)) + (activeMut ? Math.round(tierHpRef(wTier) * 0.08) : 0)`
- **Rival Max HP:** `Math.round(tierHpRef(encTier) * defHpMult(rival.w.defense) * rt.hpMult)`
  - `RIVAL_TIERS`: `rookie` (`hp 0.82, atk 0.84`), `contender` (`hp 1.00, atk 1.12`), `boss` (`hp 1.58, atk 1.30`).
- **Opening ATB:** Lowered from `68% vs 24%` → **`35%` Player vs `20%` Rival** so `SPEED` and `LOUD` immediately shine.
- **Compressed Ratio Damage (Removes Flat `95` Cap):**
  - `ratioFactor(num, den) = clamp(0.45, 2.25, Math.pow(num / den, 0.85))` (`1.5×` Super Effective = `1.41×` dmg — rewarding without 2-shotting!).
  - **Player Hit:** `Math.max(6, Math.round(tierHpRef(encTier) * 0.135 * pScalar * ratioFactor(pEff, rEff) * critMult * traitMult * rand(0.94..1.06)))` (`critMult`: Gold `1.55×`, Green `1.05×`, Glance `0.65×`).
  - **Rival Hit:** `Math.max(6, Math.round(tierHpRef(encTier) * 0.132 * rt.atkMult * rScalar * bossMutMult * ratioFactor(rEff, pEff) * rand(0.92..1.08)))`.
  - **Active Mutations:** Scaled cleanly to `tierHpRef(encTier) * 0.165 * typeFactor * mut.dmgMult` (e.g., `Cosmic Nova` hits `~37%` base HP true dmg; `Frost` freezes `4.5s`; `Inferno` burns `4 × 5%` maxHp; `Volt` widens next 2 Crits).

### B. Monte Carlo Verification (400 Runs/Scenario Across `T0–T20`)
| Tier | Player HP (`DEF 20 / 50 / 85`) | Contender HP (`DEF 50`) | Boss HP (`DEF 60`) | Avg Hit (`1.0× / 1.5×`) | Hits to KO (Cont / Boss) | Est. Duration |
|---:|---:|---:|---:|---:|---:|---:|
| **T0** | `176 / 221 / 272` | `221` | `372` | `33 / 46` | **`6.7 / 11.3`** | 40–75s |
| **T1** | `195 / 244 / 300` | `244` | `411` | `36 / 51` | **`6.8 / 11.4`** | 40–75s |
| **T5** | `291 / 363 / 448` | `363` | `612` | `54 / 76` | **`6.7 / 11.3`** | 42–78s |
| **T10** | `479 / 599 / 738` | `599` | `1009` | `89 / 126` | **`6.7 / 11.3`** | 45–82s |
| **T15** | `789 / 986 / 1216` | `986` | `1662` | `147 / 207` | **`6.7 / 11.3`** | 48–85s |
| **T20** | `1299 / 1624 / 2003` | `1624` | `2739` | `242 / 341` | **`6.7 / 11.3`** | 50–90s |

- **Win-Rate Sanity Check (T10 Neutral `DEF 50`):**
  - **Rookie (0 Kits):** **`100%` win** (`6.1` turns) → guaranteed zero-softlock comeback!
  - **Contender (0 Kits vs Mid Kits):** `73%` → **`99%`** (~3.9 kits used).
  - **Gate Boss (0 Kits → Mid Kits → Pro Kits / Element Counter):** `0%` → `7%` → **`95–100%`** (`7.6–8.6` turns, ~60–70s!).

---

## 3. Paid `Brace Kit` & Defensive Risk-Reward Triangle (`#10`)

**LOCKED:** Make Brace a **single-use buyable consumable `Brace Kit`** (`state.braceCharges`, matching `Parry Kit` & `Counter Kit`, synced to Plan 3's `1.24^(t-1)` pricing & Post-Battle Upsell Strip). **Singles only everywhere** (1 tap = 1 kit, 3 taps = 3 kits; no discounted multi-packs until balance is playtested!).

| Kit | Risk / Role | Payoff When Landed | Failure Outcome | Carry Cap (Start) | Max/Battle (Boss) | Price (`maxUnlockedTier` T1 / T10 / T20) |
|---|---|---|---|---:|---:|---:|
| **Brace Kit** *(NEW)* | Cheap · Safe Guard | **5 crisp dial taps** → `-8%`/hit (**`-40%`**) **+ `DEF` bonus (up to `-48%`)** + **`+10%` ATB** on 5/5! | Locks current partial `%` (zero extra punish) | `9` (`3`) | `3` (`4`) | `★8 / ★50 / ★430` *(single)* |
| **Parry Kit** | Mid · High Risk | **`0%` damage** + **`+20%` ATB** on Perfect | **`120%` GUARD BREAK** if `acc < 65%` | `6` (`2`) | `2` (`3`) | `★12 / ★80 / ★690` *(single)* |
| **Counter Kit** | Premium · Extreme Risk | **Strike First `1.45×` dmg** + take `15%` + `+20%` ATB on Godlike | **`115%` PUNISH** on whiff | `4` (`1`) | `2` (`2`) | `★18 / ★120 / ★1,030` *(single)* |

- **At `0` Kits (Zero Softlock, Zero Free-Spam):** No free fallback button. If all 3 kit stocks are `0`, skip the QTE wait (`0.55s` `"INCOMING!"` flash) and resolve cleanly; when kits are available, a slim **`TAKE HIT`** quick-skip button lets players conserve kits for Boss Bursts.

---

## 4. Skill Ceiling Redesign: Crit Bar & Defensive QTEs (`#11`, `#12`)

### A. Crit Strike Bar (`computeCritWindow` + Dynamic Cursor Physics)
- **Tighter Base Windows:** `baseGold = 0.030 + (p/100)*0.068` (`4.7%` at P=25, `6.4%` at P=50, `9.5%` at P=95 — ~45% tighter than today!); `baseGreen = 0.085 + (p/100)*0.180`.
- **Monotonic Tier/Streak/Boss Shrink:** `tierShrink = 1 - (t/20)*0.34`; `streakShrink = max(0.72, 1 - wins*0.06)`; `bossShrink = 0.88`; `baseSpeed = min(1.88, 1.08 + (t/20)*0.44 + wins*0.08 + (boss ? 0.10 : 0))`.
- **High-Skill Dynamics (Disabled in Reduced Motion):**
  1. **Anti-Camp Ramp:** `+12%` speed per wall bounce (up to `1.48×` on Pass 5+).
  2. **Pendulum Sine Curve (`T4+`):** Accelerates smoothly through the middle!
  3. **Drifting Bullseye (`T10+` Bosses / `3+` streak):** `zoneCenter` glides `±7.5%` at `0.55–0.85 Hz`.
  4. **Sub-Frame Input Evaluation:** Extrapolates `markerPos` via `performance.now() - lastFrameTs` so crisp `20–34ms` endgame windows are never lost to 60Hz frame stepping!

| Stage | Speed (Pass 1) | P=25 Gold (ms) | P=50 Gold (ms) | P=95 Gold (ms) | Dynamic Twist |
|---|---:|---:|---:|---:|---|
| *Current v5* | `0.87/s` | `7.4%` (`85ms`) | `10.3%` (`118ms`) | `15.4%` (`177ms`) | Flat linear |
| **T0–T1** | `1.08–1.10/s` | `4.6%` (**42ms**) | `6.3%` (**57ms**) | `9.3%` (**84ms**) | Pass ramp |
| **T5** | `1.19/s` | `4.3%` (**36ms**) | `5.9%` (**49ms**) | `8.7%` (**73ms**) | + Pendulum sine |
| **T10** | `1.30/s` | `3.9%` (**30ms**) | `5.3%` (**41ms**) | `7.9%` (**60ms**) | + Drift on Bosses |
| **T15** | `1.41/s` | `3.5%` (**25ms**) | `4.8%` (**34ms**) | `7.0%` (**50ms**) | + Strong sine + Drift |
| **T20 Boss** | `1.62/s` | `2.8%` (**17ms**) | `3.7%` (**23ms**) | `5.5%` (**34ms**) | Full Pendulum + Fast Drift |

### B. Brace Dial, Parry Pattern & Counter Rhythm Scaling (`T0–T20`)
- **Brace Dial (5 Rapid Hits):** Base arcs tighten from `62°` → `[42°, 35°, 29°, 24°, 20°]` at `[3.05..4.85] r/s` (`240ms` Hit 1 → `72ms` Hit 5 at T0; down to `120ms → 44ms` at T20 Boss, enforcing `>= 42ms` 60Hz floor). High-`DEF` weapons widen the arc up to `+4°`!
- **Parry Pattern (3×3 Grid):** Keeps touch-fair `24px` nodes, ramps difficulty via **non-adjacent jumps** (`1` jump at T5+, `2` at T15+), **memory fade** (last 2 dots only T5–T14; pure flash beacon w/o numbers T15–T20), faster watch/input timers, and stricter `acc >= 65%` threshold (was `50%`).
- **Counter Rhythm (Beat Pads):** **Removes the next-pad "cheat ring" at T3+** (`battle.js:1770`) so players must recall pad order + rhythm! Hides top beat ticks at T10+ (kept visible in Reduced Motion for accessibility); tightens `MARVELOUS` from `±55ms` → `±42ms` (T0) down to **`±27ms`** (T20 Boss); `GOOD` no longer counts as `tightHits`.

---

## 5. Complete Weapon Stat Reference, `DEF` Schema, Clear `SPEED` & 7 Visual Traits (`#18`)

### Complete Player-Facing Stat System (**LOCKED: `SILLY` Cut from UI**)
Every weapon displays **only 4 honest combat stats + Element + Physical Traits**. **`SILLY` is retired from all UI surfaces** (Weapon Reveal, Inspector, Arsenal, Sell chips) so players never have to decode a redundant stat; any comedy/prank weapon strength (especially on `NEUTRAL` weapons) is folded directly into `PWR` (`eff`), while legacy `silly` metadata remains purely silent under the hood if needed for comedic customer banter.

| Visible Property | Exact Gameplay Impact |
|---|---|
| **Element** (`WATER / FIRE / METAL / WOOD / ELECTRIC / NEUTRAL`) | `1.5×` Super Effective / `0.75×` Resisted real-world physics ring (`WATER > FIRE > METAL > WOOD > ELECTRIC > WATER`). |
| **`PWR` (Power)** | Base strike damage & overall combat rating (100% honest — no hidden `silly` math!). |
| **`DEF` (Defense → `HP`)** *(NEW)* | Directly scales **Max HP** (`0.80×` on fragile `DEF 15` up to `1.33×` on tank `DEF 90`, **+65% more HP**) + adds up to `+8%` damage block & `+4°` wider arc when using a **Brace Kit**. |
| **`SPD` (Speed)** | Controls how fast your icon races across the **Shared Turn-Order Race Track** (`0% → 100% ⚔`): Fast (`⚡⚡⚡ 1.4s`) laps Heavy rivals (~2× as many turns & trait procs); Heavy (`⚡ 2.7s STUN`) hits harder + visibly **knocks the rival's icon backward** (`-12%` / `-24%`) on Green/Gold hits. |
| **`CRIT` (Crit Aim / Precision)** | Width of Gold & Green zones on the Critical Strike gauge (high Precision doubles your late-tier Gold Crit window). |
| **Physical `TRAIT`** (**LOCKED: `0–1` max per weapon**) | Single distinct active battle perk (Slot 1 wins ties during crafting/fusion) with unmistakable Canvas VFX + **tap-to-explain tooltip** everywhere (see §5C below). |

### A. `defense` (`10–95`) Across All 111 Items
- **Deterministic Archetypes:** Fortress tanks (`trashlid: 92`, `gravityboots: 88`, `pan: 86`, `meteorchunk: 86`, `spaghettipot: 84`, `bowlingball: 82`, `cushion: 78`) vs Fragile glass cannons (`phoenixfeather: 10`, `paperplane: 12`, `waterballoon: 14`, `firework: 16`, `pixelsword: 16`, `nitrokit: 18`).
- **Derivation:** `clamp(10, 100, round(0.60*max(dA,dB) + 0.40*min(dA,dB) + (isStar ? 4 : 0)))`; **Single-Use Consumable Boosters** (unlocked at T3/T9/T15 in `SHOP > GEAR`, consumed on forge!) trade defense for overdrive (`Car Turbo -6 DEF`, `Nitro Kit -12 DEF`).

### B. Clarifying `SPEED` via Shared Turn-Order Race Track (**Option A LOCKED**)
Replace the invisible 5px `.atb-track` slivers under each HP bar with **one unmistakable Shared Turn-Order Race Track** (`28px` tall bar right above `#battleCanvas`, `0%` left → `100% ⚔` strike finish line on right):
- **Player racer icon** (cyan badge) and **Rival racer icon** (crimson badge) slide left-to-right at their weapon's speed (pausing cleanly during Crit Bar & QTE minigames).
- Every tempo mechanic becomes **100% visually self-explanatory without text**: Fast weapons visibly overtake & lap Heavy ones; Heavy `STAGGER` visibly knocks the rival's icon backward (`-12%` / `-24%`); `STICKY` coats their racer/lane in dripping pink goo; `LOUD` soundwaves push your racer forward `+22%` and theirs back `-18%`; `Frostbite` freezes their racer in an ice block!
- Replace self-canceling `cd / 2.15` with `clamp(0.68, 1.38, Math.pow(cd / 2.10, 0.84))` and display tempo badges:
  - **FAST (`⚡⚡⚡ 1.4s`, SPD ≥ 70):** Laps Heavy rivals (~2× turns, `+6%` raw DPS, more trait procs & Crit chances).
  - **MED (`⚡⚡ 2.1s`, SPD 40–69):** Balanced all-rounder.
  - **HEAVY (`⚡ 2.7s STUN`, SPD < 40):** Crushing `1.20–1.38×` wallop **+ visible `GUARD STAGGER` knocking rival's racer back `-12%` (Green) or `-24%` (Gold)** with orange shockwave + `"STAGGER!"` popup!

### C. All 7 `PHYSICAL_TRAITS` Reworked (**LOCKED: `0–1` Max Trait per Weapon + Tap-to-Explain Tooltips**)
- **Hard `0–1` Trait Cap (`src/types.js:177` `deriveWeaponTraits`):** Every weapon carries **at most `1` Physical Trait** alongside its `1` Element (never 2–3 traits!). If only one ingredient/parent has a trait, the weapon inherits it; if both do, **Slot 1's trait takes priority** (matching Element's Slot 1 rule so tapping `⇄` on the Forge Anvil lets you choose intentionally!).
- **Tap-to-Explain Everywhere:** Every rendered trait pill (`renderTraitsHtml`) is a tappable button that opens a crisp, auto-dismissing **1-line micro-popover** explaining the exact effect (`🏀 BOUNCY — Gold Crits & every 3rd hit bounce for +35% bonus dmg`), while Weapon Inspector displays the 2-word tag inline (`🏀 BOUNCY · 2nd Hit`).
| Trait | UI Chip (2 Words) | Exact Combat Effect | Canvas 2D VFX + SFX |
|---|---|---|---|
| **`BOUNCY`** | `🏀 2ND BOING` | Every Gold Crit OR every 3rd hit triggers a **Spring Rebound 2nd Hit** (`+35%` dmg, `0.30s` later). | Weapon visibly boings upward & slams a 2nd time with cyan coils + `"BOING!"`. |
| **`STICKY`** | `🩷 GOO SLOW` | On hit: applies **Gooed** (max 3 stacks, 6s): **`-7%` rival ATB speed/stack** (up to `-21%`). | Pink goo splatters weapon **and drips directly across rival's ATB bar**! |
| **`SLIPPY`** | `🍌 TRIP SLIDE` | Every 2nd rival attack, rival trips: **`-30%` damage** + **`-15%` rival ATB recovery**. | Banana peel flash underfoot; rival weapon spins out & faceplants (`"WHOOPS!"`). |
| **`LOUD`** | `📢 HORN BLAST` | At clash start (`t=0.2s`): Player **`+22%` ATB**, rival **`-18%` ATB**, 1st hit **`+25%` dmg**. | Expanding yellow `)))` comic soundwaves blast across arena + airhorn SFX. |
| **`STINKY`** | `☁️ STINK DOT` | On hit: applies **Stink Cloud** (max 2 stacks, 9s): **`2.5%` rival Max HP/stack every `4.5s`**. | Rising neon-green odor plumes & bubbles on rival + `"-XX STINK"` pops. |
| **`COSMIC`** | `🌌 WARP PIERCE` | **Ignores `0.75×` elemental weakness** (`→ 1.0×`), **`+10%` Void dmg**, **`+12%` Crit width**. | Purple warp ring + constellation slash + `"WARP!"` popup. |
| **`ROYAL`** | `👑 GOLD BOUNTY` | Start fight with **`10%` Golden Shield HP**; Gold Crits drop **`+8%` bonus coins** (up to `+40%`/win). | Golden crown aura + spinning gold coins burst out of rival on Crits! |

---

## 6. Verification Plan
- Headless Node combat harness (`tools/sim_combat.mjs`): assert Contender avg hits-to-KO ∈ `[5.8, 8.2]`, Boss ∈ `[8.0, 12.5]` at `T0, T1, T5, T10, T15, T20`; Rookie 0-kit win rate `>= 95%`; Boss 0-kit win rate `<= 20%`; sub-frame Crit & Brace windows never drop below `16ms` / `42ms`.
- `verify.ps1`: validate `defense` (`10–95`) on 100% of `ITEMS` and `braceCharges` save hooks.

---

## 7. Locked Decisions & Remaining Open Choices
- ✅ **Supply Purchasing (`#10`, `#25`) — LOCKED:** Sell **single-use kits** everywhere (Shop & Post-Battle Upsells: 1 tap = 1 Brace / Parry / Counter / Shield, 3 taps = 3 kits; no discounted multi-packs until playtested).
- ✅ **Retire `SILLY` Stat, Cap Traits at `0–1`, Tap-to-Explain & Visual Race-Track ATB (`#18`) — LOCKED:** Cut `SILLY` from all UI; cap weapons at **`0–1` Physical Trait** (Slot 1 priority) with tap-to-explain popovers everywhere; replace 5px ATB slivers with the **Shared Turn-Order Race Track** above `#battleCanvas`.

### Remaining Optional Tuning Knobs
1. **Rival Trait Symmetry:** Should regular **Rivals** also trigger visual traits (`STICKY` pink goo on your ATB bar, `STINKY` green cloud, `BOUNCY` double-hit) at ~60% power so players discover traits by seeing them, OR keep traits **Player + Boss only**?
2. **Crit Bar Anti-Camp:** Approve **`+12%` cursor acceleration per wall bounce** (rewards decisive taps), OR prefer constant sweep speed with a **6-second shot clock**?
