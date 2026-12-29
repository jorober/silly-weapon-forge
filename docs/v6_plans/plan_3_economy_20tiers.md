# Plan 3: 20-Tier Progression, Economy Rebalance, Personas & Shop Sinks

> **Covers User Items:** `#13` (Free Starter `T0` unsellable + `<=50%` paid craft resale cap), `#16` (1 starting Arsenal slot + steep escalating unlocks), `#17` (Expensive late-game Fusion Shop unlock), `#20` (20 Tiers × 5 items + new Personas), `#24` (Access & fight previous tiers), `#25` (Post-battle & post-forge contextual upsells).

---

## 1. Current Economy & Exploit Audit (Verified Against Live Code)
1. **Free `T1` Money Printer ([items.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/items.js#L6), [game.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L3639)):** `bat+pen` (`★0` craft) sells for `★24–25` (`∞%` ROI); saturation bottoms at `★2` → infinite free coins with 0 battles.
2. **100% Star Recipe Bench Arbitrage:** All `90/90` Star Recipes profit directly at the workbench (`blackholejar+goldenduck+cosmic` costs `★910` and sells to Zorp w/ Craving for **`★3,011` = `+★2,101` net profit in 3 taps**, 5× a T5 Boss payout!).
3. **Blunder Double-Dip ([game.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L3426-L3434)):** Refunds craft fee + `★25`, then lets you sell the blunder weapon too.
4. **Over-Generous Start:** Starting at `5/10` Arsenal slots + immediate free Fusion leaves minimal early-to-late-game sink tension (`★42,895` total one-time sinks).
5. **5-Tier Bottleneck & One-Way Arena Lock:** `20–24` items per tier swamps the Shop, progression ends after 4 Gate Bosses, and unlocking Tier `N` permanently erases Tiers `1..N-1`.

---

## 2. Anti-Exploit Economy Model (`#13`)

### Three Ironclad Invariants (Verified Across All 18,648 Weapon × Mutation States)
1. **Tier 0 Free Crafts (`paidCraftCost === 0`) CANNOT Be Sold:**
   - All **6 `T0` Free Starter items** (`bat`, `rocks`, `sponge`, `torch`, `battery`, `pen` — 1 per element, **only 15 free combos**) have `cost: 0, craftFee: 0`.
   - Keeping `T0` lean at **6 items** (instead of 11 / 55 combos) hooks players with 2 quick early discoveries (`bat+pen` Star + `battery+torch` Egg) while creating immediate excitement to beat Tier 1 and buy Tier 1 items!
   - Any weapon crafted purely from `T0` items (no mutation) sets `isSellable = false`. `SELL` is replaced by **`SCRAP (FREE)`** (instant slot clear, `★0`, prevents 1-slot softlock!).
2. **Paid Crafts Strictly Capped at `<= 50%` of `paidCraftCost`:**
   - Persist `paidCraftCost = feeA + feeB + crossGap + mutFee` on every weapon (for Fusions: `parentA.paidCraftCost + parentB.paidCraftCost + fusionFee`).
   - Customer preferences (`calcMult`), Star/Egg status (`+4%`), active Craving match (`+6%`), Dummy stamp (`+2–4%`), and Battle wins (`+3%/win`, up to `+8%`) lift salvage rate from **`24%` up toward `50%`**, strictly clamped by `Math.min(Math.floor(paidCraftCost * 0.50), ...)`.
   - **Exhaustive Node Check:** `0` free-sell violations and `0` paid `>50%` violations across all `18,648` combos at max buyer mult `1.90×` + Craving + 5 Wins + max jitter!
   - **Positive UX Framing:** Replace red `Net -★X` with **`Spent ★X · Recoup 48% (Max 50%)`**, color-tiered (`<30%` Lowball → `47–50%` **MAX SALVAGE!** gold).
   - **Blunder Discovery Fix:** Flat one-time `+★25` Dex trophy (no craft-fee refund).
3. **Provable Zero Softlock from `★0` + `0` Weapons:** `T0` covers **all 6 physics elements** (`WOOD, METAL, NEUTRAL, WATER, FIRE, ELECTRIC`). A bankrupt player can ALWAYS craft a `★0` elemental counter, select **Tier 1 Rookie (`★0` free wager)**, win `+★20`, and climb right back up.

### Unified `1.24×/Tier` Economic Curve (Battle Faucets vs Sinks)
| Tier | Craft Fee (1x / 2x) | Max 50% Salvage | 5 Shop Items Range (Sum) | Rookie Win (`★0`) | Contender Win (Low/Std) | Gate Boss Win (`★0`/Std) | Brace / Parry / Counter / Shield |
|---|---:|---:|---|---:|---:|---:|---:|
| **T0** | `0 / 0` | **UNSELLABLE** | 6 Free (`★0`, 1/el) | — | — | — | *(T1 single prices)* |
| **T1** | `5 / 10` | `★5` | `★19–26` (`★111`) | `★20` | `★36 / ★44` | `★44 / ★62` | `8 / 12 / 18 / 22` |
| **T5** | `12 / 24` | `★12` | `★44–62` (`★262`) | `★48` | `★84 / ★104` | `★104 / ★146` | `17 / 26 / 40 / 50` |
| **T10** | `34 / 68` | `★34` | `★130–180` (`★765`) | `★140` | `★247 / ★305` | `★305 / ★429` | `50 / 80 / 120 / 150` |
| **T15** | `100 / 200` | `★100` | `★380–530` (`★2,250`) | `★417` | `★736 / ★907` | `★907 / ★1,275` | `145 / 235 / 355 / 440` |
| **T20** | `300 / 600` | `★300` | `★1,110–1,550` (`★6,600`) | `★1,216` | `★2,146 / ★2,646` | `★2,646 / ★3,719` | `430 / 690 / 1,030 / 1,290` |

*All Supply Kits are sold as **Singles** (1 tap = 1 kit, no discounted multi-packs until playtested — **LOCKED**) and lock strictly to **`state.maxUnlockedTier`** (never `selectedArenaTier`) so stepping down to Tier 1 never discounts kits!*

---

## 3. Shop Sinks Re-Architecture (`#16`, `#17`, `#21`-Budget, `#25`)

### A. 1-Slot Start & Steep Arsenal Slot Unlocks (`#16`)
- **`BASE_RACK_SLOTS = 1`** (fresh v6 saves start `1/1`; existing v5 saves grandfathered!).
- **Core Unlock Ladder (`Slots 2–8` = `★114,500` total; `Slots 9–10` prestige):**
  `Slot 2: ★250` (T2–3) → `Slot 3: ★750` (T5–6) → `Slot 4: ★2,000` (T9) → `Slot 5: ★5,000` (T13) → `Slot 6: ★14,000` (T18) → `Slot 7: ★30,000` → `Slot 8: ★62,500` → *(Prestige `Slot 9: ★110,000`, `Slot 10: ★185,000`)*.

### B. Master Fusion Forge License (`#17`)
- **Shop Location:** `SHOP > GEAR` (visible from Tier 1 as an aspirational late-game goal).
- **Requirements:** **`Tier 14`** unlocked + **`>= 2` Arsenal slots** + **`★8,500`**.
- **Pre-Unlock UX:** Forge `FUSE` tab displays `🔒 FUSE · T14` with 1-line unlock target; once purchased (`state.fusionUnlocked = true`), players fuse Dual-Element Chimeras to conquer `T15–T20`!

### C. Complete Lifetime Sink Budget (`★195,000+` Core One-Time Sinks + Consumables)
| Sink Category | Total Coin Sink |
|---|---:|
| 100 Tiered Shop Supplies (`T1–T20`, 5/tier) + 5 Workshop Tools (`SHOP > GEAR`) | `~★34,400` |
| Arsenal Slots `2–8` | `★114,500` |
| Master Fusion Forge License (`T14`) | `★8,500` |
| 5 Paid Target Dummies (`★160` → `★8,500`) | `★13,590` |
| **Plan 5 Avatar Wardrobe Reserve** (`18` coin-bought cosmetics; `6` prestige pieces reserved as Boss/Dex trophy drops!) | `~★24,000` |
| **Ongoing Hard Sinks** (Craft Fees, Mutations, Fusion Fees, Single-Use Battle Kits, Shields) | ~35–45% of battle inflow |

### D. Contextual Upsell Rule Engine (`#25` — Single-Use Only, LOCKED)
Zero blocking popups — max **2 compact 1-tap single-buy cards** on Post-Battle (`#battleResultBox`, encouraging players to linger on Victory music; `victory_01` continues playing if they tap Sell!) and max **1 chip** on Forge/Post-Forge:
- **On Defeat (Shattered):** Slot 1 = **1× Duct-Tape Shield**; Slot 2 = lowest-stock **1× Brace / Parry / Counter Kit** (tap repeatedly if buying multiple: 3 taps = 3 kits).
- **On Shield Save:** Slot 1 = **1× Replace Shield**; Slot 2 = depleted **1× Brace / Parry Kit**.
- **On Boss Defeat (No Shatter):** Slot 1 = **1× Parry / Counter Kit**; Slot 2 = **1× Brace Kit**.
- **On Victory:** Slot 1 = **1× Shield** (if winning weapon has `2+` wins unshielded) OR **1× Restock spent Kit**; Slot 2 = **Next Arsenal Slot** (if affordable), **Fusion License** (`T14+` & affordable), OR 1 unowned **current-tier Shop Item**.
- **On Forge / Post-Forge:** When Arsenal is full → **`+1 SLOT · ★{cost}`** inside `#rackFullNotice`; after crafting a pricey/mutated weapon with 0 shields → **`BUY & ATTACH 🛡 · ★{cost}`** chip.

---

## 4. Complete 20-Tier Re-Mapping (All 111 Items) & 20-Boss Persona Roster (`#20`)

*100% of existing 111 item IDs preserved with **LOCKED Lean `T0` (6 Free Starters)** + **`20 × 5 = 100` Shop Supplies** + **`5` Special Workshop Tools in `SHOP > GEAR`** (`6 + 100 + 5 = 111` exact!); zero consecutive Tier Gate Bosses repeat an element!*

### Special Workshop Tools in `SHOP > GEAR` (`2` Permanent Precision + `3` Tier-Unlocked Consumable Boosters — LOCKED)
- **Permanent Precision Tools (`2` reusable items — balanced by low PWR, low DEF/HP, and 0 Traits):**
  - `ruler` (**Slap Ruler**, unlocks **T1**, `★28` buy / `★5` craft fee) — Precision I (`WIDE` Crit Bar).
  - `calipers` (**Laser Calipers**, unlocks **T12**, `★250` buy / `★54` craft fee) — Precision II (Max Crit Aim).
- **Single-Use Consumable Boosters (`3` high-impact consumables — LOCKED Option A, unlocked by climbing tiers!):**
  - Bought **1 charge at a time** in `SHOP > GEAR` (carry cap `3` each, stored in `state.boosterStock`) and **consumed when forged** onto a weapon (preventing infinite Booster spam and turning them into a high-stakes Boss-prep coin sink; booster buy cost counts into `paidCraftCost` for salvage math!).
  - `guitaramp` (**Mini Guitar Amp** · Boost I): unlocks at **T3**, **`★45`/use** (`★0` extra craft fee; `+25%` power, `+8` speed, `+0.10` super mult).
  - `carturbo` (**Car Turbocharger** · Boost II): unlocks at **T9**, **`★160`/use** (`★0` extra craft fee; `+45%` power, `+18` speed, `-6 DEF`, `-5` crit, `+0.15` super mult).
  - `nitrokit` (**Nitro Injection Kit** · Boost III): unlocks at **T15**, **`★550`/use** (`★0` extra craft fee; `+65%` power, `+26` speed, `-12 DEF`, `-10` crit, `+0.20` super mult).
  - *(v5 → v6 Migration: Any existing v5 save that already unlocked a Booster receives `2` starter consumable charges in `state.boosterStock`!)*

### Free Starter Tier (`T0`) & 20 Paid Supply Tiers (`T1–T20`, Strictly 5 Items/Tier)

| Tier | Theme Name | 1x Fee | Items (`id`, Element, Buy Cost) | Gate Boss (Element) | Mutation Unlock |
|---|---|---:|---|---|---|
| **T0** | **Junk Drawer Basics** *(FREE · 6 Items)* | `★0` | `bat`(W), `rocks`(M), `sponge`(Wa), `torch`(F), `battery`(E), `pen`(N) *(1 of each element · only 15 free combos!)* | *Free Starter* | **Fizzy Soda** (`★10`) |
| **T1** | Classroom & Couch Chaos | `★5` | `cushion`(W,19), `ducttape`(N,20), `banana`(N,22), `paperplane`(W,24), `plasticfork`(W,26) | **Principal Strict** *(WOOD)* | — |
| **T2** | Recess & Prank Locker | `★6` | `nunchucks`(W,24), `hairbobble`(W,26), `rubberband`(W,28), `yoyo`(W,30), `whoopee`(N,32) | **Coach Whistle** *(NEW · WATER)* | — |
| **T3** | Garage Band & Gag Bag | `★8` | `stinkysock`(N,28), `marbles`(N,32), `waterballoon`(Wa,34), `screwdriver`(M,36), `kazoo`(N,40) | **Bobo the Clown** *(NEUTRAL)* | **Slime Goop** (`★28`) |
| **T4** | Breakfast Brawl | `★10` | `bubblewrap`(W,36), `chicken`(N,38), `bikehorn`(N,42), `woodenspoon`(W,46), `toaster`(F,50) | **Chef Sizzle** *(NEW · FIRE)* | — |
| **T5** | Poolside Patio | `★12` | `whisk`(M,44), `duster`(W,48), `glue`(N,52), `poolnoodle`(Wa,56), `gardenhose`(Wa,62) | **Splashy Stan** *(WATER)* | **Frostbite** (`★55`) |
| **T6** | Chef's Panic Kitchen | `★15` | `hammock`(W,54), `frisbee`(W,60), `bubblegum`(N,64), `pan`(M,70), `rollingpin`(W,76) | **Grandma Betty** *(WOOD)* | — |
| **T7** | Suburban Street Turf | `★18` | `cheesegrater`(M,68), `spaghettipot`(M,74), `mop`(Wa,80), `trashlid`(M,86), `trafficcone`(W,94) | **Sir Clank** *(METAL)* | — |
| **T8** | Plumber & DIY Workshop | `★22` | `pogostick`(W,84), `dogbone`(N,92), `hedgehog`(W,100), `hammer`(M,105), `plunger`(N,115) | **Hank the Wrench** *(NEW · FIRE)* | **Inferno** (`★110`) |
| **T9** | Backyard Turbo Shed | `★28` | `paintroller`(N,105), `springcoil`(M,115), `waffleiron`(F,125), `leafblower`(N,135), `magnet`(E,145) | **Skater Zeke** *(NEW · ELECTRIC)* | — |
| **T10** | Spicy Block Party | `★34` | `vacuum`(E,130), `skateboard`(W,140), `hotsauce`(F,150), `firework`(F,165), `discoball`(N,180) | **DJ Sparkles** *(FIRE)* | **Rainbow Disco** (`★185`) |
| **T11** | Retro Arcade Alley | `★42` | `megaphone`(N,160), `airhorn`(N,175), `bowlingball`(M,190), `boxingglove`(M,205), `pinballbumper`(M,225) | **Arcade Ace Penny** *(NEW · METAL)* | — |
| **T12** | Street Tech & Stealth | `★54` | `slushie`(Wa,200), `boomerang`(W,215), `clawgrabber`(M,235), `trafficlight`(E,255), `laserpointer`(E,275) | **Ninja Kev** *(WOOD)* | — |
| **T13** | Slime & Science Fair | `★66` | `springboot`(W,245), `slimevat`(N,265), `acidflask`(N,290), `stinkbomb`(N,315), `freezegun`(Wa,345) | **Professor Goop** *(NEW · WATER)* | — |
| **T14** | Voltage & Hover Lab *(Fusion!)* | `★82` | `xraygoggles`(E,305), `teslacoil`(E,330), `hoverboard`(E,360), `drone`(E,390), `confetticannon`(N,425) | **Dr. Fizz** *(ELECTRIC)* | **Volt-Zap** (`★310`) |
| **T15** | Nitro Overdrive Hangar | `★100` | `gravityboots`(M,380), `jetpack`(F,410), `robotarm`(M,445), `nitrocan`(F,485), `cloningjar`(N,530) | **Rocket Ronnie** *(NEW · FIRE)* | — |
| **T16** | Jurassic & Deep-Freeze | `★125` | `sabretooth`(M,470), `trextooth`(M,510), `yetisnowball`(Wa,550), `shrinkray`(E,600), `giantmagnet`(E,650) | **Collector Carl** *(METAL)* | **Shadow Void** (`★480`) |
| **T17** | Abyssal Ocean & Arcane | `★155` | `ninjastarfish`(Wa,580), `krakententacle`(Wa,630), `wizardstaff`(W,690), `lavalamp`(F,740), `plasmaglobe`(E,810) | **Capt. Crunchbeard** *(WATER)* | — |
| **T18** | Royal & Dragon Treasury | `★195` | `goldenduck`(N,720), `spooncrown`(N,780), `rainbowcrystal`(N,850), `dragonchili`(F,920), `phoenixfeather`(F,1010) | **Queen Butterscotch** *(NEW · FIRE)* | — |
| **T19** | Storm & Mythic Forge | `★240` | `lightninghammer`(M,900), `hauntedguitar`(N,970), `unicornhorn`(N,1060), `portalring`(E,1140), `meteorchunk`(M,1250) | **Archmage Wobble** *(NEW · METAL)* | **Cosmic Nova** (`★750`) |
| **T20** | Omega Chaos Vault | `★300` | `blackholejar`(N,1110), `alienraygun`(E,1210), `timestopwatch`(N,1310), `pixelsword`(E,1420), `kazoozilla`(N,1550) | **Zorp from Mars** *(ELECTRIC · Grand Champ)* | *Crown Trophy!* |

### 9 New Personas (Unified with Plan 5 Art Pipeline & Grounded Comedy Bible)
*All 9 new persona banter packs (`preTaunts`, `hurtLines`, `bigHitLines`, `winLines`, `loseLines`), Opponent Dex bios, and tier names MUST follow the **Grounded Comedy Standard** in [COMBO_DESCS_BATCH_PLAN.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/COMBO_DESCS_BATCH_PLAN.md#L69-L81) (promoted to `docs/writing_and_comedy_bible.md` in Wave 0 — funny & physically grounded, zero random non-sequiturs, plain ASCII). Also update `tools/next_desc_batch.mjs` bucketing from `T1–T5` to Biome Eras (`E0–E5`) and finish the remaining **`2,610` combo descriptions** (Batches 9–13: `3,495 → 6,105` = `100%`) in the parallel Writing Track without touching any of the 3,495 already-written entries in `src/combo_descs.js`!*
1. **Coach Whistle** (`T2`, `WATER`, `waterballoon+yoyo`): Gym-class tyrant — *"Drop and give me 20 dodges, rookie!"*
2. **Chef Sizzle** (`T4`, `FIRE`, `toaster+woodenspoon`): Panic line cook — *"ORDER UP! Extra crispy knuckles comin' hot!"*
3. **Hank the Wrench** (`T8`, `FIRE`, `waffleiron+plunger`): DIY overlord — *"Needs more torque — and probably more fire!"*
4. **Skater Zeke** (`T9`, `ELECTRIC`, `vacuum+skateboard`): Driveway daredevil — *"Watch this kickflip straight into your HP bar!"*
5. **Arcade Ace Penny** (`T11`, `METAL`, `bowlingball+pinballbumper`): 80s token queen — *"Insert coin to keep losing, chump!"*
6. **Professor Goop** (`T13`, `WATER`, `freezegun+slimevat`): Cafeteria alchemist — *"Mystery meat was only Phase One!"*
7. **Rocket Ronnie** (`T15`, `FIRE`, `jetpack+nitrocan`): Stunt daredevil — *"Brakes are just extra weight, baby!"*
8. **Queen Butterscotch** (`T18`, `FIRE`, `dragonchili+spooncrown`): Snack monarch — *"Off with their lunchbox!"*
9. **Archmage Wobble** (`T19`, `METAL`, `lightninghammer+meteorchunk`): Clumsy storm wizard — *"I cast — oops — BIG BONK!"*

---

## 5. Previous-Tier Access & Replay Rules (`#24`)
- **Brisk 3-Rung Ladder per Tier (`Rookie → Contender → Gate Boss` = 60 rungs total):** No artificial craft-count walls! Beating Gate Boss unlocks `Tier N+1` + Mutation (if milestone) + one-time Boss Supply Drop (`+2 Brace, +1 Parry, +1 Counter`).
- **Any Unlocked Tier Selectable (`state.selectedArenaTier ∈ [1..maxUnlockedTier]`):** Per-tier rival rosters are persisted in `state.tierRivals[tier]` so switching tiers can't free-reroll rivals — **AND fixes the post-win rival reset bug ([game.js:3362](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L3362)):** winning Rung 1 NEVER regenerates Rung 2 or the Boss, guaranteeing the exact opponent announced in `"NEXT RIVAL UNLOCKED"` is waiting in the Arena! Only explicit `↻ REROLL` (or rematching an already-cleared non-boss rung) refreshes that rung.
- **Anti-Exploit Guardrails:**
  1. **Tier-Matched Payouts:** Tier `K` always pays Tier `K` coins (plus existing Overkill `35%` prize / `0.25×` wager scaling).
  2. **Exhibition Win Guard:** Fighting `>= 3` tiers below your weapon's tier pays coins & marks clears, but tags **`EXHIBITION WIN`** (does NOT inflate win streaks, Hall of Fame, or `veteranRank`).
  3. **Boss Rematch Stakes:** First Gate Boss fight is `NO SHATTER`; rematches keep `NO SHATTER` only on `★0` Free Wager (coin wagers restore normal shatter stakes, and supply drop is one-time only).

---

## 6. Locked Decisions & Remaining Open Choices
- ✅ **Lean Free Starter Tier & Tier-Unlocked Consumable Boosters (`#13`, `#20`) — LOCKED:** **`6` Free Starters in `T0`** (`bat`, `rocks`, `sponge`, `torch`, `battery`, `pen` — 1 per element, only 15 free combos!) + **`20 × 5 = 100` Shop Supplies** + **`2` Permanent Precision Tools** (`ruler` T1, `calipers` T12) + **`3` Single-Use Consumable Boosters** (`guitaramp` T3, `carturbo` T9, `nitrokit` T15 in `SHOP > GEAR`, consumed on forge).
- ✅ **Single-Use Battle Kits (`#10`, `#25`) — LOCKED:** Singles only everywhere (1 click = 1 kit, 3 clicks = 3 parries; no discounted packs until balance is playtested).
- ✅ **Wardrobe Trophy Drops (`#21`) — LOCKED:** 6 prestige cosmetics drop as Boss / Opponent Dex trophies; 18 coin-bought in Shop (`~★24k` sink).

### Remaining Optional Tuning Knobs
1. **Strict `50%` Cap vs `65%` Veteran Trophy Salvage:** Keep strict `50%` cap on everything (cleanest rule), OR allow `3+` win Champions to salvage up to `65%` (still net-negative)?
2. **New Personas as Salvage Customers:** Keep the 9 new personas **Arena-exclusive** (like `Splashy Stan`, keeping the 10 classic Customers in Sell Counter), OR add them to the Buyer queue too?
3. **Master Fusion License Tier:** Unlock at **`T14` (`★8,500`)** (4–5 campaign tiers to enjoy fusing before Zorp) vs **`T16` (`★14,000`)** (rarer endgame prestige)?
