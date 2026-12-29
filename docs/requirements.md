# Silly Weapon Forge — Playtest & Feature Requirements

Structured requirements distilled from playtester feedback and owner feature specs.

> **Status Summary:** Phase 5 (Milestones 5A–5D) and **Silly Weapon Forge v6 (Waves 0–5: `REQ-V6-01` – `REQ-V6-26`)** are **implemented and signed off**. Governed by the 4 v6 Source-of-Truth Bibles and verified via `build.ps1`, `verify.ps1`, `tools/verify_transparency.mjs`, `tools/next_desc_batch.mjs --validate`, `tools/sim_combat.mjs`, and `playtest/playtest_full.mjs` — see **§5** and [plan_0_master_roadmap.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/v6_plans/plan_0_master_roadmap.md).

---

## 1. Combo System, Types & Weapon Qualities

- **REQ-COMBO-01 — Real-World Physics Type System & Matchup Matrix** *(✅ Implemented — Milestone 5A; owner revised from quirky 7-type ring to intuitive physics types)*
  Expand beyond (or replace) generic elemental types with intuitive real-world physics types (`WATER`, `FIRE`, `ELECTRIC`, `METAL`, `WOOD`, `NEUTRAL`).

- **REQ-COMBO-02 — Intuitive Trait Inheritance** *(✅ Implemented — Milestone 5A)*
  Base items must naturally pass their obvious physical/comedic properties onto the forged weapon (e.g., `Banana` → `Slippy`).
- **REQ-COMBO-03 — Bad / Anti-Synergy Combos** *(✅ Implemented — Milestone 5C)*
  Support comical "bad" combinations that backfire and reduce weapon effectiveness (e.g., `Frying Pan + PVA Glue` → *Non-Stick Glue*).
- **REQ-COMBO-04 — Tiered Booster Items** *(✅ Implemented — Milestone 5C)*
  Add dedicated "Booster" ingredients that amplify an existing property/type of the paired item rather than replacing it (e.g., T1 `Guitar Amp`, T2 `Car Turbo`, T3 `Nitro Injection Kit` — making cold colder, big bigger, fast faster).
- **REQ-COMBO-05 — Famous / Pop-Culture Easter-Egg Combos** *(✅ Implemented — Milestone 5C)*
  Include recognizable iconic combinations (e.g., `Torch + Sabre-Tooth Tiger Tooth` → *Light Sabre*, `Hedgehog + Screwdriver` → *Sonic Screwdriver*, `Battery + Hammer` → *Auto Hammer*).
- **REQ-COMBO-06 — Weapon-to-Weapon Fusion** *(✅ Implemented — Milestone 5C, `MAX_FUSION_GEN = 2`)*
  Allow players to combine two already-forged weapons from the Rack into a new hybrid/upgraded weapon (inspired by *Jade Cocoon* and *Rogue Galaxy*'s Frog Log).
- **REQ-COMBO-07 — Precision Stat for Crit Bar Width** *(✅ Implemented — Milestone 5A)*
  Make crit-bar width a **Precision** weapon quality influenced by ingredients (e.g., `Ruler` widens the crit zone; higher-tier `Calipers` widen it further), complementing or replacing flat per-use bar shrinkage.

---

## 2. Battle System & Progression

- **REQ-BATTLE-01 — Ambiguous Win Odds** *(✅ Implemented — Milestone 5B)*
  Remove or obscure the exact numerical win percentage (where >67% currently lets players ignore crits) so outcomes feel uncertain and crits/active play always matter.
- **REQ-BATTLE-02 — Active QTE Dodge / Parry** *(✅ Implemented — Milestone 5B)*
  Add timed QTE prompts (Shenmue-style) during enemy attacks allowing the player to **Dodge** or **Parry** incoming hits.
- **REQ-BATTLE-03 — Mutations as Expendable Combat Abilities** *(✅ Implemented — Milestone 5B, permanent finite burn)*
  Convert weapon mutations into active, expendable battle resources (a button to trigger an extra/special strike) rather than purely passive value/stat multipliers.
- **REQ-BATTLE-04 — Speed vs. Heavy-Hit DPS Model** *(✅ Implemented — Milestone 5B)*
  Give weapons a **Speed** quality so light/fast weapons attack more frequently while bulky weapons hit harder less often, balancing combat around DPS.
- **REQ-BATTLE-05 — Bosses as Tier Gateways & Mutation Unlocks** *(✅ Implemented — Milestone 5B, `★0` wager / no shatter)*
  Use Boss battles to gate access to higher item tiers, and unlock new mutations for the player after a boss uses them in combat.
- **REQ-BATTLE-06 — Procedural Rival Loadouts (Reserve Star Weapons for Bosses & Signatures)** *(✅ Implemented — Milestone 5B)*
  Stop giving every standard Arena rival a Star Recipe weapon. Regular rivals should wield varied procedural/contraption combos (showcasing the upgraded HD base item & contraption sprites), reserving Star Weapons, Easter Eggs, and Signature Combos for Bosses and special themed rivals.
- **REQ-DUMMY-01 — Purchasable & Swappable Target Dummies** *(✅ Implemented — Milestone 5C)*
  Let players buy and swap different Target Dummies (varying visuals, HP, physics types, and hit/KO reactions) as an extra progression/coin-sink hook and organic way to test real-world type matchups before risking weapons in the Arena.

---

## 3. Characters, Visuals & Organic Discovery

- **REQ-CHAR-01 — Road Rash-Style Rival Personas** *(✅ Implemented — Milestone 5D)*
  Opponents should mock/trash-talk before battle, show beaten-up states as they take damage, and deliver distinct post-match victory/defeat lines.
- **REQ-CHAR-02 — Persona-Themed Signature Combos** *(✅ Implemented — Milestone 5D)*
  Give rivals custom weapon combos reflecting their identity (e.g., a Swimmer combining `Banana + Hammock` → *Speedo*).
- **REQ-CHAR-03 — Exaggerated Battle Animations & Avatar Statuses** *(✅ Implemented — Milestone 5D, procedural Canvas 2D)*
  Render opponent-specific enemies and animations on the battle screen with exaggerated combat callouts (`CRITICAL ATTACK!`) and expressive winning/crying avatar states (inspired by *Micro Machines* and *Super Puzzle Fighter*).
- **REQ-ONBOARD-01 — Organic, Low-Handholding Learning** *(✅ Implemented — Milestones 5A–5D)*
  Hold back explicit upfront tutorials; let players discover mechanics, type matchups, and combo rules organically through experimentation, NPCs, and bosses.

---

## 4. Application Shell, Audio & Live Updates

- **REQ-MENU-01 — Main Menu & Multi-Slot Saves** *(✅ Implemented — Milestone 5A)*
  Add a Main Menu screen with Start/Continue and multiple Save Slots (create, load, overwrite, delete).
- **REQ-PWA-01 — Forced Version Updates Without Save Loss** *(✅ Implemented — Milestone 5A)*
  Support pushing updates to GitHub `main` and forcing clients (PWA / Service Worker / cache-busting) onto the latest build automatically while preserving existing save slots (unless a release explicitly marks a breaking schema change).
- **REQ-AUDIO-01 — Chillhop / Light-Jazz Soundtrack** *(✅ Implemented — `src/music.js` + `assets/audio/`; upgraded in v6 `REQ-V6-01..03`)*
  Add a relaxing, non-repetitive chillhop / subdued-jazz soundtrack (inspired by *Cities: Skylines* and *SimCity 4*, slightly less jazzy) with mute/volume controls.

---

## 5. Silly Weapon Forge v6 Locked Requirements (`REQ-V6-01` – `REQ-V6-26`)

Traceable 1:1 to all **26 playtest items** across Plans 1–5 and governed by the 4 v6 Source-of-Truth Bibles:
[art_bible.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/art_bible.md) ·
[writing_and_comedy_bible.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/writing_and_comedy_bible.md) ·
[ui_and_ux_bible.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/ui_and_ux_bible.md) ·
[audio_and_feel_bible.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/audio_and_feel_bible.md)

### Audio & Pacing (`Plan 1` · `audio_and_feel_bible.md`)
- **REQ-V6-01 (Item `#1`) — Shop Music in General Ambient Mix** *(Locked · Wave 1A)*
  Collapse `"forge"` and `"shop"` into a unified `ambient` playlist state (`forge_01..03`, `shop_01`) using a non-repeating Fisher-Yates shuffled bag (`nextBag[0] !== lastPlayed`) with zero track switching on non-battle tab navigation.
- **REQ-V6-02 (Item `#2`) — Smooth Equal-Power Music Blending** *(Locked · Wave 1A)*
  Replace the `-17.3 dB` fade trough with 128-sample `setValueCurveAtTime` equal-power `sin/cos` (`3600ms` ambient↔ambient) and warm `pow 1.25` S-curves, `cancelAndHoldAtTime` reversals, audio-clock `stop(fadeEnd + 0.04)` teardown, dual-stage `250ms` lookahead scheduler, dynamic stinger hold, and `-18 LUFS` / `<= -1.0 dBTP` bus mix.
- **REQ-V6-03 (Item `#3`) — Landing Page Default Music & Autoplay Unlock** *(Locked · Wave 1A)*
  Default `muted = false`; pre-fetch first shuffled ambient track bytes on boot with a `150ms` `ctx.resume()` probe; capture-phase unlock listeners (`pointerdown`, `pointerup`, `touchend`, `click`, `keydown`); show `♪ TAP FOR MUSIC` when blocked so tapping unlocks playback without accidentally muting.
- **REQ-V6-04 (Item `#4`) — Slower Readable Forge, Battle, Coin & Confetti Pacing** *(Locked · Wave 1A)*
  Re-time Normal Forge `2150ms` / Special `2750ms` (`380ms` skip), Strike `840ms`, Mutation `1120ms`, Rival `580/820/920/1060ms`, real-`dt` hit-stop `55/115/150ms` (particles/rings/popups stepped strictly in `loop(dt)` with flashes held during freeze), `KO_BEAT` `1350ms`, arrival-synced Coin Flight (`880–1080ms`, `#coinPill` `z-index: 97`), multi-wave Confetti + `750ms` tap guard, and full Reduced-Motion parity.

### Art, Transparency, Opponents & Player Avatars (`Plan 5` · `art_bible.md`)
- **REQ-V6-05 (Item `#5`) — Full Transparency Audit, Defringe & Frosted Glass** *(Locked · Wave 1B / Wave 3)*
  Remove opaque `fillRect` from `getWeaponSnapshotURL`, add `transparentBg: true` for hero portraits, fix Swimmer defeat key bug, defringe `#F6F3EC` halos & enclosed pockets (`>= 25px`), prune dead `scene_menu_workshop.png`, replace 17 opaque CSS thumbnail wells with transparent `drop-shadow` wells, adopt frosted glass UI tokens (`0.60–0.72` + `blur(10px)`), and enforce `tools/verify_transparency.mjs` in `verify.ps1`.
- **REQ-V6-06 (Item `#6`) — Complete HD Cartoon Asset Upgrade** *(Locked · Wave 4A)*
  Upgrade all non-HD game visuals under Saturday-Morning HD Cartoon style lock: 19 missing recipes (10 Easter Eggs + 9 Blunders), 11 vector base items, 13 painted UI icons (8 mutations + 5 gear incl. `gear_brace`), 6 HD Target Dummies (pristine + battered + 1 shared wreckage prop), 5 Biome Battle Arena BGs (`720×440`, `y=70%`), 3 Dummy Workshop BGs (`560×312`, `y=78%`), and forged-iron HD Critical Strike Gauge + HiDPI `<canvas id="critGaugeCanvas">`.
- **REQ-V6-07 (Item `#7`) — Large Pure Floating Victory Portrait** *(Locked · Wave 1B / Wave 3)*
  Re-pack existing portraits at `320×320` (zero AI calls) and display `#bResultPortrait` at `clamp(148px, 42vw, 188px)` as a pure transparent floating cutout directly over the spinning golden `.b-res-sunburst` (zero box/ring).
- **REQ-V6-08 (Item `#8`) — Opponent Dex & Lightly Animated Battle Cut-Ins** *(Locked · Wave 4B)*
  Add `DEX > OPPONENTS` 3-col Biome Era collectible grid + detail modal (`NORMAL ↔ DEFEATED`, signature weapon, record, bio, quotes persisted in `state.opponentDex`). Ship `320×256` `_atk`/`_hit` transparent cut-in poses (16 flagship personas + 4 auto-rigged fallbacks) triggered strictly on **Active Mutation Blasts, Boss Specials, Crits from Non-Boss Opponents, and KO Finishers**, with `Battle Cut-Ins: FULL | COMPACT | OFF` in Settings.

### Combat Mechanics, Stats & Skill Ceiling (`Plan 2` · `ui_and_ux_bible.md`)
- **REQ-V6-09 (Item `#9`) — 2×–3× Longer Battles Across `T0–T20`** *(Locked · Wave 2)*
  Adopt continuous curves `tierHpRef(t) = round(210 * 1.105^t)`, `defHpMult(def) = 0.70 + (def/100)*0.70`, opening ATB `35%` vs `20%`, compressed `ratioFactor`, and 400-run Monte Carlo verified pacing (`~6.7` hits Contender, `~11.3` hits Boss, `40–90s` fights; Rookie 0-kit `>= 95%` win rate).
- **REQ-V6-10 (Item `#10`) — Paid Single-Use `Brace Kit` & Zero-Softlock QTE Skip** *(Locked · Wave 2)*
  Replace unlimited free Brace with paid **single-use** `Brace Kit` (`state.braceCharges`, start `3`, carry cap `9`, per-battle `3`/`4` Boss; 5-tap dial up to `-40%` / `-48%` w/ `DEF` + `+10%` ATB on 5/5). Singles only across Shop & Upsells (no discounted packs). At `0` total kits, auto-skip QTE cleanly (`0.55s` `"INCOMING!"`); when kits remain, show slim `TAKE HIT` skip.
- **REQ-V6-11 (Item `#11`) — Higher-Skill Dynamic Crit Strike Bar** *(Locked · Wave 2)*
  Tighten base Gold/Green zones (`~45%` tighter), add monotonic tier/streak/boss scaling, anti-camp `+12%` bounce acceleration, `T4+` pendulum sine curve, `T10+` Boss/streak drifting bullseye, and sub-frame `performance.now()` extrapolation (`>= 16ms` floor; twists disabled in Reduced Motion).
- **REQ-V6-12 (Item `#12`) — Harder Brace, Parry & Counter QTE Scaling** *(Locked · Wave 2)*
  Scale Brace dial arcs `[42°..20°]` (`>= 42ms` floor, up to `+4°` `DEF` bonus); Parry 3×3 adds non-adjacent jumps (`T5+`), memory fade, and `acc >= 65%`; Counter removes the next-pad cheat ring at `T3+`, hides top beat ticks at `T10+` (kept in Reduced Motion), and tightens `MARVELOUS` to `±42ms` → `±27ms`.

### Economy, 20 Tiers, Progression & Upsells (`Plan 3` · `plan_0_master_roadmap.md`)
- **REQ-V6-13 (Item `#13`) — Unsellable `T0` Free Crafts & `<= 50%` Salvage Cap** *(Locked · Wave 2)*
  Keep `T0` lean at `6` free starters (`bat`, `rocks`, `sponge`, `torch`, `battery`, `pen` — 1 per element, 15 free combos). Pure `T0` crafts set `isSellable = false` (`SCRAP (FREE)` action prevents 1-slot softlock). Paid crafts persist `paidCraftCost` and clamp salvage strictly to `<= floor(paidCraftCost * 0.50)` (`0` exploits); Blunder trophy becomes flat one-time `+★25`.
- **REQ-V6-14 (Item `#14`) — Split `ARENA` & `ARSENAL` into 5-Tab Bottom Nav** *(Locked · Wave 3)*
  Expand `.nav` to `FORGE | ARENA | ARSENAL | SHOP | DEX` (`repeat(5, 1fr)`), delete `#battleSubTabs`, move `#navRackBadge` to `ARSENAL`, and give `#screen-arsenal` a dedicated Supply Strip + Locked Next-Slot card.
- **REQ-V6-15 (Item `#15`) — Universal Tap-to-Inspect Everywhere** *(Locked · Wave 3)*
  Tapping ANY weapon thumbnail across Arena Equipped Bar, Fighter Picker (`fp-inspect-btn` vs `fp-select-btn`), Pre-Battle (`#pbPlayerSide` / `#pbRivalSide` vs `#pbSwitchFighterBtn`), Live Battle HUD (pausing ATB even under `#artZoomModal`), and Forge Output Preview opens `#weaponInspectModal`.
- **REQ-V6-16 (Item `#16`) — 1-Slot Start & Steep Arsenal Slot Unlocks** *(Locked · Wave 2)*
  Fresh v6 saves start at `BASE_RACK_SLOTS = 1` (existing v5 saves grandfathered `>= 5`). Escalating unlocks: Slot 2 `★250` → Slot 8 `★62,500` (`★114,500` core; Prestige Slots 9–10 `★110k`/`★185k`).
- **REQ-V6-17 (Item `#17`) — Late-Game Master Fusion Forge License** *(Locked · Wave 2)*
  Gate Weapon Fusion behind `SHOP > GEAR` purchase (`T14`, `>= 2` Arsenal slots, `★8,500`); show `🔒 FUSE · T14` pre-unlock. Grandfathered `true` on migrated v5 saves with prior fusions or `newMaxTier >= 14`.
- **REQ-V6-18 (Item `#18`) — Honest 4-Stat Grid, `DEF`→HP, `0–1` Trait Cap & Race-Track ATB** *(Locked · Wave 2 / Wave 3)*
  Add `defense` (`10–95`) across all 111 items linked to Max HP & Brace bonus. Retire **`SILLY`** from all UI (`PWR | DEF (HP) | SPD | CRIT` + `ELEMENT`). Cap Physical Traits at **`0–1` per weapon** (Slot 1 priority) with tappable 1-line popovers and distinct Canvas 2D VFX for all 7 traits. Replace 5px ATB slivers with the **Shared `28px` Turn-Order Race Track** above `#battleCanvas`.
- **REQ-V6-19 (Item `#19`) — Zero-Slop Text Declutter & Accessibility Floors** *(Locked · Wave 3)*
  Apply all 27 text cuts from `plan_4_ui_ux_redesign.md` §1; standardize terminology (`Arsenal`, `Turn Bar`, `Standard`, `TOTAL EARNED`); eliminate all `font-size: 11px` rules; maintain `>= 44px` touch floor & `--muted: #bcc3db`.
- **REQ-V6-20 (Item `#20`) — 20 Tiers × 5 Supplies + 5 Workshop Tools + 20 Unique Personas** *(Locked · Wave 2 / Wave 4B)*
  Remap all 111 items exactly: `6` Free `T0` + `20 × 5 = 100` Shop Supplies (`1.24^(t-1)` curve) + `2` Permanent Precision Tools (`ruler` T1, `calipers` T12) + `3` Tier-Unlocked Single-Use Consumable Boosters (`guitaramp` T3, `carturbo` T9, `nitrokit` T15 in `state.boosterStock`, cap 3 each, consumed on forge). Ship 11 existing + 9 new painted Tier Gate Bosses (`Coach Whistle`, `Chef Sizzle`, `Hank the Wrench`, `Skater Zeke`, `Arcade Ace Penny`, `Professor Goop`, `Rocket Ronnie`, `Queen Butterscotch`, `Archmage Wobble`) with zero consecutive element repeats.
- **REQ-V6-21 (Item `#21`) — Modular Player Avatar Creator & 24 Wardrobe Cosmetics** *(Locked · Wave 4B)*
  `320×320` 10-layer paper-doll `AvatarComposer` with held equipped weapon rig (`(252,218)` ↔ `(0.24,0.78)`). Free base (6 skins, 6 hair × 8 colors, 4 faces × 3 moods, 2 outfits, brass goggles) + **18 coin-bought Shop cosmetics** (`~★24,000` sink, zero P2W) + **6 exclusive Boss / Opponent Dex trophy-drop cosmetics**.
- **REQ-V6-22 (Item `#22`) — Forge Element Badges, Filter Row & Swap Priority** *(Locked · Wave 3)*
  Add `18×18px` colorblind-safe element badges on every Forge item card, Element Filter Row supporting `FORGE [💧]` jumps, Slot 1 `1°` priority marker, and tappable `⇄` Swap button.
- **REQ-V6-23 (Item `#23`) — Visual Output Preview Bench & Mutate Relocation (Option A)** *(Locked · Wave 3)*
  Replace the Forge Anvil Mutate slot with `[Slot 1] + [Slot 2] = [Output Preview / ???]` (tappable thumbnail for known `state.craftedCombos`, glowing `???` otherwise). Relocate `🧪 MUTATE` onto Arsenal cards, Weapon Inspector, and Post-Forge Reveal modal.
- **REQ-V6-24 (Item `#24`) — Previous-Tier Arena Access & Persisted Rival Fix** *(Locked · Wave 2 / Wave 3)*
  Brisk 3-rung ladder (`Rookie → Contender → Gate Boss`, 60 total rungs, zero craft-count gates), selectable `state.selectedArenaTier ∈ [1..maxUnlockedTier]`, Exhibition Win guard (`>= 3` tiers below), and persisted `state.tierRivals[tier]` fixing the `game.js:3362` post-victory rival reset bug.
- **REQ-V6-25 (Item `#25`) — Contextual Single-Use Upsells & Victory Music Carry-Over** *(Locked · Wave 3)*
  Max 2 compact 1-tap **single-buy** pills inline above `CONTINUE` on post-battle result (plus 1-chip Forge full/shield nudges). Tapping **SELL WEAPON** from Victory carries `victory_01` continuously until sale finishes/closes.
- **REQ-V6-26 (Item `#26`) — Arena Redesign: Layout A (*Duel Stage Carousel*)** *(Locked · Wave 3)*
  Implement Layout A above the fold (`~575px` on `390×844`, `~512px` on `375×667`, 40/60 landscape): Tier Stepper + Jump Grid, Pinned Equipped Strip w/ live matchup badge, swipeable Hero Fight Poster auto-focusing newly unlocked rival, and two-way synced swipeable Bottom Rung Carousel.

### Wave 0 Cross-Cutting Guardrails & Parallel Content Track
- **PWA Asset Cache Auto-Hash:** `build.ps1` hashes `assets/webp/` into `ASSET_CACHE = "swf-assets-__ASSET_HASH__"` inside `dist/sw.js` and `dist/version.json` (`assetHash`) so mobile devices receive WebP updates immediately.
- **Lossless v5 → v6 Migration Scaffolding (`src/storage.js`):** Preserve rolling `swf_slot_<id>_v5_bak`, proportional tier map `{1:1, 2:5, 3:10, 4:15, 5:20}`, grandfathered `rackCapacity >= 5` & `fusionUnlocked`, `T0` refunds (`<= ★73`), booster starter charges (`2` each), and backfills. Dormant while `schemaVersion: 4` until Wave 2 activates `schemaVersion: 6`.
- **Parallel Writing Track (`Batches 9–13`):** Complete remaining `2,610` grounded ASCII combo descriptions (`3,495 → 6,105`) in `src/combo_descs.js` using Biome-Era-compatible `tools/next_desc_batch.mjs` plus 9 Persona banter packs, Opponent Dex bios, and 24 Wardrobe tags.

