# Silly Weapon Forge — Phase 5 Master Plan (v3 → v4)

> [!NOTE]
> **Scope:** Synthesized by the **Game Director** from dedicated deep-dive reports by the **Lead Product Owner**, **Lead Game Designer**, **Lead Architect**, **Lead Developer**, and **Lead Art Designer**, grounded directly in the live v3 codebase.
> **Excluded:** `REQ-AUDIO-01` (Chillhop / Light-Jazz Soundtrack) is marked **In Progress** in a parallel stream; a zero-collision `AudioBus` integration seam is locked into Milestone 5A so both tracks merge cleanly.

---

## 1. Executive Summary & Cross-Lead Director Rulings

Phase 5 transforms *Silly Weapon Forge* from a tight v3 crafting/crit-bar arcade game into a deeply replayable, expressive mobile action-crafter with quirky comedic types, active Shenmue-style QTE combat, Weapon-to-Weapon Fusion, *Road Rash* / *Puzzle Fighter* rival spectacle, multi-slot saves, and bulletproof forced GitHub `main` PWA updates.

During cross-discipline review, six key design/technical tensions surfaced across the five leads. Below are the **Director Rulings** reconciling them:

| Topic | Lead Tension | Director Ruling |
|---|---|---|
| **Type System** (`REQ-COMBO-01`) | Earlier 6/7-type quirky rings forced unintuitive matchups (e.g., `Media`, `Poor`, `Loud > Springy`). **Owner ruled Classic Real-World Physics (No Silly Type).** | **LOCKED (Owner Approved): 5 Real-World Physics Types** (`WATER`, `FIRE`, `ELECTRIC`, `METAL`, `WOOD`) + **`NEUTRAL`** fallback, where **only obvious real-world physics matchups apply** (`Water > Fire`, `Fire > Wood`, `Electric > Water & Metal`, `Metal > Wood`, `Wood > Electric`). Quirky physical properties (`Slippy`, `Stinky`, `Sticky`, `Loud`, `Cosmic`) live as **inheritable Weapon Traits** (`REQ-COMBO-02`), and **`Precision`** is a Weapon Quality Stat (`REQ-COMBO-07`). |
| **Weapon Fusion Depth** (`REQ-COMBO-06`) | PO urged Depth-1 MVP; Designer, Architect, and Developer converged on Depth-2 (`MAX_FUSION_GEN = 2`, max 4 leaf items). | **LOCKED (Owner Approved): Cap at `MAX_FUSION_GEN = 2`** (Gen I Hybrid → Gen II Apex Chimera). Symbolic `parents` serialization + 192×192 procedural compositing keeps saves tiny (~180 bytes/entry) and eliminates art bottlenecks. |
| **Fusion UI Entry** (`REQ-COMBO-06`) | Developer proposed a Forge screen toggle (`ITEMS \| FUSE WEAPONS`) reusing the 2-slot bench; Art Designer proposed a Rack toggle reusing `.bench-dock`. | **Both, cleanly linked:** Primary `ITEMS \| FUSE WEAPONS` segmented switch on `#screen-forge` (preserving the proven portrait & landscape 2-slot anvil layout), plus a 1-tap `FUSE` shortcut in `#rackGearStrip` that jumps directly into Forge Fusion mode. |
| **Active Mutation Consumption** (`REQ-BATTLE-03`) | PO & Designer favored per-battle charges; Developer noted permanent single-use per craft; **Owner ruled permanent finite burn** to prevent infinite stacking and create real jeopardy. | **LOCKED (Owner Ruling): Permanent finite charges per crafted weapon** (1–2 max charges depending on tier/power, **never** freely recharged). Burning a charge permanently decrements `entry.mutationCharges`; at `0`, the mutation aura dims and resale value drops to unmutated base value. |
| **Gateway Boss Stakes** (`REQ-BATTLE-05`) | Losing both coins and your best weapon to a Tier Gate Boss creates softlock frustration. | **LOCKED (Owner Approved): Tier Gateway Bosses have `★0` wager and NEVER shatter your weapon** (losing clears active streak only). High-stakes wagers & weapon shattering remain opt-in for repeatable Arena farming. Defeating a Boss **always unlocks its Mutation** even if burst down before 65% HP. |
| **HD Bundle Bloat** (Audit Discovery) | `src/hd_weapons.js` already grew to **209** PNGs (`7.73 MB`), while `assets/webp/weapons/` only synced 90 WebPs—rebuilding root `index.html` today would balloon it to `~10.4 MB`. | **WebP Diet in Milestone 5A:** Re-run [export_webp.mjs](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/tools/export_webp.mjs) for all 209 weapons, embed base64 **WebP** instead of PNG in single-file `index.html` (`~10.4 MB` → **`~2.2 MB`**), and cap bespoke Phase 5 art at **7 generation calls** (`~245 KB` WebP). |

---

## 2. Phased Vertical-Slice Roadmap (Milestones 5A–5D)

Every milestone ships a **complete, playable, `verify.ps1` + Playwright-verified** build to GitHub `main`.

```mermaid
flowchart LR
    M5A["5A: Foundation & Core\nPWA Updates · Multi-Slot\n7 Types · Traits · Precision\nAudioBus Seam · WebP Diet"]
    M5B["5B: Active Combat & Bosses\nATB Speed/DPS · QTE Parry\nActive Mutations · Boss Gates\nAmbiguous Odds · Battle Escrow"]
    M5C["5C: Crafting Depth & Fusion\nAnti-Synergies · Boosters\nPop-Culture Easter Eggs\nWeapon Fusion + Renderer"]
    M5D["5D: Personas & Spectacle\nRoad Rash Banter · Avatar FX\nComic Callouts · 7-Call Art Pack\nOrganic Onboarding QA"]

    M5A --> M5B --> M5C --> M5D
```

| Milestone | In-Scope Requirements | Why Here? | Exit Gate (Definition of Done) |
|---|---|---|---|
| **5A — Foundation, Live Updates & Type/Stat Core** | `REQ-PWA-01`, `REQ-MENU-01`, `REQ-COMBO-01`, `REQ-COMBO-02`, `REQ-COMBO-07`, `REQ-ONBOARD-01` *(phase 1)* | Establishes auto-updating PWA, versioned 3-slot saves (migrating v3 → Slot 1), clean `AudioBus` seam, and final v4 item/type/precision schemas *before* combat or fusion builds on them. | v3 save auto-imports to Slot 1; `version.json` + SW forced update reloads safely without losing saves; 7-type matrix & `Precision` crit-bar widths active; landscape modals & WebP diet shipped. |
| **5B — Active Arcade Combat & Boss Gateways** | `REQ-BATTLE-01`, `REQ-BATTLE-02`, `REQ-BATTLE-03`, `REQ-BATTLE-04`, `REQ-BATTLE-05`, `REQ-BATTLE-06` | All 6 Battle REQs touch the same state machine & rival generator in [battle.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js). Shipping together avoids rewriting combat 3 times and validates full fight pacing & rival loadout variety holistically. | Ambiguous scout vibes replace `%`; Wait-ATB Speed/DPS works at 60/120Hz; touch `DODGE`/`PARRY` QTE + active Mutation button pass mobile QA; regular rivals wield varied procedural contraptions while Bosses/Signatures wield Star Weapons; 4 Tier Gate Bosses unlock tiers & mutations with `pendingBattle` crash recovery. |
| **5C — Deep Crafting: Anti-Synergy, Boosters, Easter Eggs, Fusion & Target Dummies** | `REQ-COMBO-03`, `REQ-COMBO-04`, `REQ-COMBO-05`, `REQ-COMBO-06`, `REQ-DUMMY-01` | Manipulates the exact types, Precision, Speed, and Boss economy stabilized in 5A–5B. Adds both the mid/endgame Fusion Rack sink and purchasable/swappable typed Target Dummies. | 15+ Anti-Synergies (w/ first-discovery Science Fail Grant), 3 Tiered Boosters (`Guitar Amp` → `Car Turbo` → `Nitro Kit`), 12 Easter Eggs, Depth-2 Weapon Fusion with unified-outline HD compositing & bounded LRU cache, and 6 purchasable/swappable Target Dummies with distinct physics types & hit FX. |
| **5D — Rival Personas, Battle Spectacle & Bespoke Art Drop** | `REQ-CHAR-01`, `REQ-CHAR-02`, `REQ-CHAR-03`, `REQ-ONBOARD-01` *(cold-start QA)* | Layers *Road Rash* banter, signature combos, expressive `AvatarRenderer` states, comic callouts, and the 7-call HD art drop onto locked mechanics. | All rivals have pre/mid/win/lose banter & signature combos (incl. Swimmer's *Speedo*); `battleCanvas` renders expressive damage/cry/gloat avatars + `CRITICAL ATTACK!` banners; 43 new HD cutouts packed; cold-start zero-tutorial playtest passes. |

---

## 3. Game Systems & Economy Design (`Lead Game Designer`)

### 3.1 Classic Real-World Physics Types & Inheritable Traits (`REQ-COMBO-01`, `REQ-COMBO-02`)
Replaces v3's artificial 5-type ring (dropping `SILLY` and any non-obvious arrows) with **5 Real-World Physics Types + `NEUTRAL`** where **only intuitive physical matchups apply** (`1.5x` super effective / `0.75x` resisted / `1.0x` neutral):

| Type | Physical Identity | Beats (`1.5x`) — Real-World Physics | Resisted By (`0.75x`) | Example Base Items (`src/items.js`) |
|---|---|---|---|---|
| **WATER / ICE** | Wet, splashy, icy, liquid | **FIRE** (*douses flames!*) | **ELECTRIC** (*conducts shocks!*) | `sponge`, `gardenhose`, `poolnoodle`, `waterballoon`, `mop`, `slushie`, `freezegun`, `ninjastarfish`, `yetisnowball`, `krakententacle` |
| **FIRE / HEAT** | Flame, hot, spicy, explosive | **WOOD / FLUFF** (*burns wood, paper & cushions!*) | **WATER / ICE** (*doused!*), **METAL** (*fireproof iron!*) | `toaster`, `hotsauce`, `firework`, `waffleiron`, `jetpack`, `nitrocan`, `dragonchili`, `phoenixfeather`, `lavalamp` |
| **ELECTRIC / TECH** | Zappy, magnetic, lasers, sci-fi | **WATER / ICE** (*shocks water!*), **METAL** (*zaps & magnetizes metal!*) | **WOOD / FLUFF** (*wood & rubber insulate!*) | `battery`, `torch`, `magnet`, `trafficlight`, `vacuum`, `teslacoil`, `shrinkray`, `laserpointer`, `hoverboard`, `xraygoggles`, `drone`, `plasmaglobe`, `giantmagnet`, `alienraygun`, `pixelsword` |
| **HEAVY / METAL** | Iron, rock, solid blunt impact | **WOOD / FLUFF** (*crushes wood, plastic & pillows!*) | **ELECTRIC / TECH** (*conducts & magnetized!*) | `rocks`, `pan`, `cheesegrater`, `spaghettipot`, `trashlid`, `bowlingball`, `boxingglove`, `robotarm`, `gravityboots`, `meteorchunk`, `trextooth`, `lightninghammer`, `hammer` |
| **WOOD / FLUFF** | Wood, paper, rubber, cloth, springs | **ELECTRIC / TECH** (*insulates zaps & bounces rays!*) | **FIRE / HEAT** (*burns!*), **METAL** (*smashes!*) | `bat`, `nunchucks`, `woodenspoon`, `cushion`, `hairbobble`, `rubberband`, `paperplane`, `plasticfork`, `yoyo`, `bubblewrap`, `ruler`, `duster`, `rollingpin`, `frisbee`, `pogostick`, `boomerang`, `skateboard` |
| **NEUTRAL / PRANK** | Slapstick & comedic gear | Neutral (`1.0x`) all-rounder — relies on **inheritable physical Traits** instead of elemental swings | None | `banana`, `marbles`, `ducttape`, `pen`, `stinkysock`, `whoopee`, `kazoo`, `chicken`, `glue`, `bubblegum`, `bikehorn`, `plunger`, `megaphone`, `airhorn`, `slimevat`, `stinkbomb`, `discoball`, `hauntedguitar`, `kazoozilla`, `blackholejar`, `portalring`, `timestopwatch` |

- **Deterministic Trait Inheritance (`REQ-COMBO-02`):** Fixes v3's bug in [recipes.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/recipes.js#L597-L598) where raw `power` erased `Banana`'s slippy trait.
  - **Physics Type Inheritance:** Non-neutral physics type (`WATER`, `FIRE`, `ELECTRIC`, `METAL`, `WOOD`) beats `NEUTRAL`; when two non-neutral types combine, **Slot 1** sets Primary Type (giving players intentional control!).
  - **Physical Trait Inheritance:** Items also carry grounded physical traits (`SLIPPY`, `STINKY`, `STICKY`, `LOUD`, `BOUNCY`, `COSMIC`, `ROYAL`) that **always pass onto the forged weapon** (e.g., `Baseball Bat [WOOD]` + `Banana [NEUTRAL, SLIPPY]` → `WOOD` weapon with the **`SLIPPY`** trait!), driving comedic combat micro-perks (e.g., `SLIPPY` trips heavy foes, `STICKY` slows ATB, `LOUD` rattles enemies), customer favorites, and physical anti-synergies (`pan + glue` → *Non-Stick Glue*).

### 3.2 Anti-Synergy, Boosters & Easter Eggs (`REQ-COMBO-03`, `04`, `05`)
- **Anti-Synergy ("Backfire") Combos (`REQ-COMBO-03`):** 15–20 curated `BAD_RECIPES` (e.g., `glue+pan` → *Non-Stick Glue*, `sponge+toaster` → *Soggy Burnt Toast*, `firework+waterballoon` → *Damp Dud Rocket*, `Booster+Booster` → *Overheated Feedback Loop*). Low combat `eff` (`5–12`) with funny misfire text, **protected from coin-trap frustration** by:
  1. One-time **Science Fail Grant** (`max(25, craftCost × 1.20)`) on first discovery in the *Hall of Blunders*.
  2. Quirk-loving customers (`Bobo +65%`, `Collector Carl +55%`, `Principal Strict +40%`, gated by normal saturation).
  3. **`2.0x` prestige bonus** + `"HOW DID THAT WIN?!"` Hall of Fame stamp if you actually win an Arena fight with one.
- **Tiered Boosters (`REQ-COMBO-04`):** `T1 guitaramp` (`★28` / `★10` craft), `T2 carturbo` (`★68` / `★24`), `T3/4 nitrokit` (`★340` / `★85`). Pairing `Item A + Booster B` preserves `A`'s type/effect/chassis, amplifies `A`'s standout stat (cold colder, fast faster, heavy heavier), boosts Super-Effective multiplier from `1.50x → 1.65x`, and adds a trade-off on T2/T3 (`-5/-10 Precision` because Nitro is wilder!).
- **Pop-Culture Easter Eggs (`REQ-COMBO-05`):** 12 iconic combos (incl. `torch+sabretooth` → *Light Sabre*, `hedgehog+screwdriver` → *Sonic Screwdriver*, `battery+hammer` → *Auto Hammer*, `banana+hammock` → *The Swimmer's Speedo*) stored with `isEasterEgg: true`, `1.15x` combat bonus, and hidden `???` silhouettes in a Secret Easter Eggs Dex tab.

### 3.3 Weapon-to-Weapon Fusion (`REQ-COMBO-06`)
- **Inputs:** Two Rack weapons (`Parent A` Chassis + `Parent B` Infusion). Consumes both → produces 1 Hybrid (frees 1 Rack slot, so allowed even when Rack is full!).
- **Cap & Fee:** `MAX_FUSION_GEN = 2` (Gen I `+12%` power, Gen II `+22%` power). Fee: `round((A.craftCost + B.craftCost) * 0.45 + [0, 15, 35, 75, 160, 320][maxTier])`.
- **Stat & Veteran Inheritance:** Each stat `S = min(100, round(0.65*max + 0.35*min + genBonus))`. **Rogue Galaxy Veteran Hook:** `veteranRank = min(4, floor((A.wins + B.wins) / 2))` banks permanent **`+4%` Combat Power per rank (max `+16%`)** while resetting active streak `wins = 0` (widening the crit bar again!).
- **Dual-Type Coverage:** Defends with Primary Type (`A`) only; attacks at `1.5x` if `A` is super-effective, or `1.35x` (`"HYBRID EFFECTIVE!"`) if `B`'s Secondary Type hits a weakness.
- **Anti-Arbitrage Economy Guard:** `baseValue_child = round((A.baseValue + B.baseValue) * 0.72)` — bench-fusing and immediately selling is net-negative; value is realized in Arena dominance or Collector Carl's `+20%` Hybrid bonus.

### 3.4 Combat Overhaul: Precision, Speed/DPS, QTE, Mutations & Bosses (`REQ-COMBO-07`, `REQ-BATTLE-01..05`)
- **Precision Crit Bar (`REQ-COMBO-07`):** `goldWidth` scales from `6.2%` (Precision 15) to `16.0%` (Precision 100); `greenWidth` scales from `17.6%` to `38.0%`. Streak shrinkage softens (`floor 0.45x` instead of v3's crushing `0.04`), while `barSpeed` caps at `1.65x`. Glancing drops to `0.65x` (from `0.78x`) so crits always matter.
- **Wait-ATB Speed vs. Heavy-Hit DPS (`REQ-BATTLE-04`):** Both fighters fill ATB bars (`cooldownSec = 3.2 - (speed/100)*1.9`, ranging `1.30s–2.91s`), **pausing** during crit aiming, QTE prompts, and animations so mobile play stays focused. Per-hit damage scales with `cooldownSec` for equal baseline DPS across speeds, while **Fast** (`≥70`) gains 100% Dodge negation and rapid tempo, and **Heavy** (`<40`) inflicts **-15% Rival ATB Stagger** on Crits.
- **Ambiguous Win Odds (`REQ-BATTLE-01`):** Strips `winChance + '% win'` from [game.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L1230) and replaces it with 5 jittered qualitative Scout Vibes (`CAKEWALK?`, `LOOKS GOOD`, `TOSS-UP!`, `SPICY RISK`, `DANGER ZONE!`).
- **Shenmue-Style Active QTE Dodge / Parry (`REQ-BATTLE-02`):** During `RIVAL_TELEGRAPH → RIVAL_QTE`, the bottom action deck swaps in-place (`pointerdown`, `130ms` accidental-tap guard, `>=58px` targets):
  - **`DODGE` (Left / Cyan / `≪`):** Generous outer window (`550–700ms`) → `-80%` damage (`-100%` on Fast weapons); zero failure penalty.
  - **`PARRY!` (Right / Gold / `✦`):** Tight inner window (`220–300ms`) → `0%` damage + `55%` counter-hit + `-20%` Rival ATB; mistimed = `115%` *"GUARD BROKEN!"*.
  - **Boss 2-Beat Combos:** Boss special attacks prompt a 2-beat chain (`DODGE → PARRY`) rewarding a `2.5s` Boss Stun. `Reduce Motion` switches the shrinking ring to a high-contrast linear bar with `+20%` wider windows.
- **Expendable Active Mutations (`REQ-BATTLE-03` — LOCKED Permanent Finite Burn):** All 8 mutations gain bespoke active tactical bursts (`#mutBlastBtn` next to `STRIKE!`) with a **small permanent finite charge pool per crafted weapon** (`2` charges for T1–T3 utility/mid bursts; `1` charge for T4–T5 mega-nukes like `Void`/`Cosmic`; **no free recharging**): `Fizzy` (Foam Burst +40% ATB), `Slime` (-35% Rival ATB speed), `Frost` (3.5s Freeze), `Inferno` (Burn DoT), `Volt` (-45% Rival ATB + wider next Gold Crit), `Void` (Auto-parry + heal), `Disco` (Skip Rival swing +25% KO coins), `Cosmic` (`2.20x` true damage). Once `mutationCharges` hits `0`, the aura dims on the Rack/Canvas and resale drops to unmutated value—creating genuine jeopardy over when to burn your charges vs. save for a Boss or sell mint! Passive combat bonus trimmed to `+8%`.
- **Boss Tier Gateways & Mutation Unlocks (`REQ-BATTLE-05`):** 4 Tier Gate Bosses (`T1→T2` .. `T4→T5`, `★0` wager, no weapon shatter) unlock the next Item Tier **for free** + unlock their signature Mutation after showcasing it in combat; 4 optional roaming Arena Bosses unlock the remaining 4 mutations. **`rollCustomerCraving`** in [customers.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/customers.js#L235-L261) must filter strictly by `state.unlockedMutations`.
- **Procedural Rival Loadouts (`REQ-BATTLE-06`):** Update `pickRivalWeapon()` in [battle.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js#L241-L275) so standard Arena rivals (Rookie / Contender / Veteran) wield **procedural auto-mixed contraption weapons** (showcasing the 100 upgraded HD base items & 192×192 HD contraption sprites, plus occasional Booster combos). Reserve **Star Weapons, Easter Eggs, and Persona Signature Combos** for Tier Gate Bosses, High-Roller Bosses, and special themed rivals so encountering a Star Weapon feels memorable and earned.
- **Purchasable & Swappable Target Dummies (`REQ-DUMMY-01`):** Add 6 swappable Target Dummies (persisted in `state.unlockedDummies` & `state.equippedDummy`, swappable in Shop and right inside `#phaseTest` Dummy Arena) that double as a fun coin sink **and** an organic sandbox to test Real-World Physics matchups (`REQ-ONBOARD-01`):
  1. **Straw Dummy** (`Free` · `100 HP` · `WOOD/FLUFF`) — Classic starter.
  2. **Tin-Can Knight Dummy** (`★120` · `140 HP` · `HEAVY/METAL`) — Clangs & sparks; tests `ELECTRIC` weakness & `FIRE` resistance.
  3. **Splash Balloon Dummy** (`★240` · `120 HP` · `WATER/ICE`) — Pops with splash FX; tests `ELECTRIC` weakness.
  4. **BBQ Grill Dummy** (`★420` · `160 HP` · `FIRE/HEAT`) — Sizzles & puffs smoke; tests `WATER/ICE` weakness.
  5. **Toaster-Bot Dummy** (`★750` · `200 HP` · `ELECTRIC/TECH`) — Sparks & spits coins; tests `WOOD/FLUFF` insulation.
  6. **Golden Boss Trophy Dummy** (`★1,500` · `300 HP` · `NEUTRAL`) — Endgame DPS stress-test dummy with a `GOLD CRUSHER` novelty stamp.
- **Economy Rebalance:** Removing `★5,900` in Tier License fees is balanced by Fusion fees (`★15–★320`), 12–18 new Shop item unlocks, **Target Dummy unlocks (`★3,030` total)**, active Mutation/Booster crafting, smoother `RACK_SLOT_COSTS` (`[250, 700, 1800, 4200, 9500]`), and tiered Shields (`[0, 45, 95, 180, 240, 320]`).

---

## 4. Technical Architecture & Live Update Pipeline (`Lead Architect`)

### 4.1 Multi-Slot Save & Zero-Loss Migration (`REQ-MENU-01`, `REQ-PWA-01`)
Replaces v3's single `silly_weapon_forge_v2` key ([game.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L5-L114)) with a structured `SaveManager` (`src/storage.js`):

| `localStorage` Key | Purpose | Size Budget |
|---|---|---|
| `swf_profile_v1` | Global device prefs (`sfxMuted`, `hapticsEnabled`, `reduceMotion`, reserved `musicEnabled`/`musicVolume`) synced with legacy `silly_weapon_forge_*` keys | `< 1 KB` |
| `swf_slots_index_v1` | Fast Main Menu slot summaries (`1..3`: rank, coins, maxTier, starsFound, updatedAt, `incompatible` flag) | `< 2 KB` |
| `swf_slot_1..3` | Enveloped slot payload `{ schemaVersion, buildVersion, savedAt, checksum, data }` | `15–40 KB` ea |
| `swf_slot_1..3_bak` | Rolling last-good backup (auto-fallback on JSON/checksum corruption) | `15–40 KB` ea |
| `swf_legacy_archive_v1` | Archived raw payload if an explicit breaking release flags an older slot incompatible | `≤ 40 KB` |

- **Seamless v3 → v4 Auto-Migration:** On first v4 boot, detects `silly_weapon_forge_v2` (or `v1`), writes backup to `swf_slot_1_bak` (leaving the legacy key untouched as safety net), upgrades into `swf_slot_1`, backfills `defeatedBosses` & `unlockedMutations` for already-unlocked tiers, upgrades Rack entries with `fusionGen: 0` / `components[]`, and highlights **`CONTINUE (SLOT 1)`** with a `"v3 Save Imported!"` badge.
- **Transactional `pendingBattle` Journal:** Escrows Boss/Arena wagers and checkpoints HP + mutation charges before opening `#battleModal` and on every turn/`pagehide`. Reloading mid-fight offers **[RESUME BATTLE]** or **[FORFEIT BATTLE]** — protecting mobile players from iOS tab-kills while eliminating wager/charge reload-scumming.

### 4.2 Forced GitHub `main` PWA Update Pipeline (`REQ-PWA-01`)
Fixes the 5 caching gaps in [sw.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/sw.js) and [build.ps1](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/build.ps1):

1. **Build-Time Stamping (`build.ps1`):** Generates `BUILD_VERSION = "v4.<yyyyMMddHHmm>-<gitShortSha>"` and injects it into:
   - `dist/version.json` (`{ version, schemaVersion, minCompatibleSchemaVersion, breaking, builtAt }`)
   - `dist/sw.js` (`SHELL_CACHE = "swf-shell-<BUILD_VERSION>"`, separate from long-lived `ASSET_CACHE = "swf-assets-v1"`)
   - `index.html` & `dist/index.html` (`window.__SWF_BUILD__`)
2. **SW Caching Rules:** `version.json` is strictly network-only (`cache: "no-store"`). HTML uses network-first (`cache: "no-cache"` to bypass GitHub Pages' 10-minute CDN TTL). WebP assets use cache-first (with `?v=` hash busting when art updates).
3. **Client `AppUpdater` (`src/updater.js`):**
   - **Strict no-op on `file://`** (preserves offline sharing and Playwright file tests).
   - Polls `./version.json?t=<now>` + `reg.update()` on boot, `visibilitychange` resume (60s throttle), and `online`.
   - **Safe-Boundary Gate:** Never reloads mid-battle (`BattleSystem.isActive()`); defers reload with a subtle pill (*"Update ready — applying after battle"*) until battle result commits.
   - **Loop Guard:** Tracks `sessionStorage.setItem("swf_reloaded_ver", remote.version)` so a CDN hiccup can never cause an infinite reload loop.
   - **Breaking Release Guard:** Only if `remote.minCompatibleSchemaVersion > slot.schemaVersion`, archives raw save, offers 1-tap **"Copy Backup JSON"**, and confirms fresh start.

### 4.3 Module Decomposition & Parallel `REQ-AUDIO-01` Seam
To keep [game.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js) (`2,147` lines) and [battle.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js) (`1,049` lines) maintainable while staying zero-dependency in `build.ps1`:
- **New Focused Modules:** `version.js`, `types.js`, `rivals.js`, `audio_bus.js`, `storage.js`, `updater.js`, `battle_engine.js`, `battle_renderer.js` (keeping `battle.js` as thin public facade), `ui_menu.js`, `ui_forge.js`, `ui_screens.js`.
- **Zero-Collision Seam for Parallel `REQ-AUDIO-01` Soundtrack:**
  1. `src/audio_bus.js` (35-line pub/sub): Phase 5 emits `user:gesture`, `screen:change`, `battle:start`, `battle:phase`, `battle:end`, `sfx:duck`, `app:visibility` (complete no-op until `music.js` subscribes).
  2. Reserved DOM mounts in [template.html](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/template.html): `#hudMusicMount` (next to `#soundBtn`) and `#settingsMusicSlot` (below `#settingSfxBtn`).
  3. Reserved storage keys: `swf_music_enabled`, `swf_music_volume` (never alter `silly_weapon_forge_muted`).
  4. Reserved `build.ps1` auto-include slot for `src/music.js` right after `audio_bus.js`.

---

## 5. Engineering Implementation & QA Plan (`Lead Developer`)

### 5.1 Hidden v3 Couplings to Clean Up First
- Hardcoded 5 old types across `battle.js` (`L20–53`, `L107–138`, **`L153 bt === "SILLY"`**), `styles.css` (`L1572–1587`), `template.html` (`L118`), and [verify.ps1](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/verify.ps1#L247-L257).
- Hardcoded 2-item assumptions in `hydrateRackWeapon`, `recordHallOfFame`, `customers.js` (`grandma`/`pirate`/`principal` indexing `w.items[0/1]` instead of `.some()`), and `FusionRenderer.parsePairIds` (splits on first `+`).
- Hardcoded counts: `game.js:718` (`ownedCount + '/20'`), `verify.ps1` (`100` items, `20`/tier, `10` customers, 100% HD PNG Star coverage, only scanning 4 JS files for DOM IDs).
- `#battleCanvas` click directly bound to `BattleSystem.triggerStrike()` (`game.js:1796`) → must become a phase-aware input dispatcher so canvas taps during QTE don't misfire.

### 5.2 Key Engineering Safeguards
- **Input Race & 120Hz Safety:** Convert all battle phase timers to seconds (`dt` clamped to `0.05s`), pause QTE clocks on `document.hidden`, use `pointerdown` (`<16ms` mobile response), and enforce a `130ms` `phaseEnteredAt` debounce lock on phase transitions so carry-over Strike taps never trigger premature QTE failure.
- **Bounded Memory Caches in `FusionRenderer`:** Add LRU eviction (`max 32` 192×192 offscreen canvases ≈ `4.7 MB` RAM cap; `max 48` snapshot URLs) and guard against caching undecoded async WebP images (`!img.complete`).
- **Clean Slot Switching:** `enterGameWithSlot(slotId)` explicitly resets all transient globals (`slots`, `selectedFighterUid`, `activeRivals`, `currentWeapon`, `DummyArena`) so Slot 1 state can never bleed into Slot 2.
- **Shield Safety on Fusion:** If a player fuses a Duct-Tape Shielded weapon, prompt/refund 1 shield to `state.shields` (up to cap) so paid shields aren't silently destroyed.

### 5.3 Effort Sizing & Verification Plan
- **T-Shirt Sizing:** PWA Auto-Update (**S**) · Main Menu & Multi-Slot Saves (**M**) · Data/Combo/Type/Booster/Easter-Egg Core (**L**) · Weapon Fusion + Renderer (**L**) · Battle Engine Overhaul + Personas (**XL**).
- **Automated Verification (`verify.ps1` + [playtest_full.mjs](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/playtest_full.mjs)):**
  - Upgrade `verify.ps1` to scan **all** `src/*.js` for DOM IDs, validate the 7-type symmetric matrix, validate `traits`/`speed`/`precision`/Booster/Anti-Synergy schemas, and assert WebP/build-stamp consistency.
  - Expand `playtest_full.mjs` across `390×844` portrait, `844×390` landscape, and `1280×720` desktop to exercise: Main Menu & v3→v4 migration, multi-slot switch/delete, quirky type inheritance (`Bat + Banana` → `SLIPPY`), `Ruler` crit-bar width expansion, ATB + QTE Dodge/Parry + Active Mutation burst, Gate Boss unlock, Anti-Synergy grant, Booster amp, and Gen I/II Weapon Fusion.

---

## 6. Art Direction, Animations & Mobile UI/UX (`Lead Art Designer`)

### 6.1 Lean 7-Call Bespoke HD Art Pack (`~245 KB` WebP Total)
Reuses existing v3 HD items (`ruler`, `pan`, `glue`, `nitrocan`, `banana`, `stinkysock`, `goldenduck`, `shrinkray`, `blackholejar`, etc.) and adds only **43 crisp cutouts** across **7 generation calls** using existing `3×3` and `2×2` packing scripts:
- **2 Base-Item Sheets (`3×3`, 18 items, `~70 KB`):** Boosters (`guitaramp`, `carturbo`, `nitrokit`), Precision (`laserlevel`, `calipers`), Easter-Egg parts (`torch`, `sabretooth`, `hedgehog`, `screwdriver`, `battery`, `hammer`, `hammock`), and Quirky-Type anchors (`paparazzicam`, `vippass`, `emptywallet`, `cardboardbox`, `tabloidmag`, `magnifyingglass`).
- **4 Hero Weapon Sheets (`2×2`, 16 weapons, `~125 KB`):** 8 Headline Easter Eggs (*Light Sabre*, *Sonic Screwdriver*, *Auto Hammer*, etc.), 4 Signature Anti-Synergies (*Non-Stick Glue*, etc.), and 4 New Rival/Boss Signatures (incl. Swimmer's *Speedo*).
- **1 Portrait Sheet (`3×3`, 9 portraits, `~50 KB`):** Player Blacksmith Kid + Swimmer + up to 7 new Personas/Tier Gate Bosses.

### 6.2 Procedural Visual Engines (Zero Asset Bottleneck)
- **Weapon Fusion Composer (`FusionRenderer.getHybridWeaponCanvas`):** 5 deterministic structural graft layouts (`graft_head`, `underbarrel_rig`, `twin_linked`, `shield_mount`, `overclock_core`) bridged by weld collars/pipe clamps/chains/duct tape, wrapped in a **Unified `#120d1d` Ink Silhouette Pass** (8-offset radial outline) + Fusion Tier Corner Crest (`F1` cyan / `F2` gold hex) so fused hybrids read as one intentional cartoon prop even at `64×64`.
- **Hybrid *Road Rash* / *Puzzle Fighter* `AvatarRenderer`:** Uses 1 base `128×128` HD portrait + per-character `PORTRAIT_ANCHORS` (`eyeL/R, cheek, crown, isHelmeted`) to render 4 dynamic expression states without needing 60+ static portraits:
  1. **Smug/Taunting (71–100% HP):** Confident bob + comic banter speech bubble.
  2. **Scuffed/Rattled (41–70% HP):** Hit squash-stretch + cheek Band-Aid + sliding sweat drop.
  3. **Battered/Panic (1–40% HP):** Purple shiner (or dented tin + sparks for `Sir Clank`; green goo sweat for `Zorp`!), forehead bump + steam, micro-tremble.
  4. **KO Crying vs. Win Gloat:** Loser tilts `-12°` with animated **anime waterfall tears** + orbiting dizzy stars; Winner pops over a golden sunburst with dropping pixel deal-with-it shades.
- **Battle Stage & Callouts (`#battleCanvas` `320×184`):** Embeds Player (`48×48`) and Rival (`48×48`) avatar frames on canvas flanks, ports `DummyArena`'s 5 weapon motions + persona signatures, and fires slanted comic banners (`CRITICAL ATTACK!`, `PERFECT PARRY!`, `MUTATION BLAST!`) with capped `<=140ms` hit-stop and WCAG-safe `Reduce Motion` borders.

### 6.3 Mobile Viewport & Landscape Modal Upgrades
- **Weapon Stats 2×2 Grid:** Upgrades `.stat-bars` to `PWR`, `SPD` (`⚡⚡⚡ FAST` / `⚡ HEAVY HIT`), `PREC` (mini visual crit-zone bar preview), and `SILLY` — keeping `>=11px` text and `>=44px` touch targets.
- **NEW `844×390` Landscape Modal Grids:** Adds `@media (orientation: landscape) and (max-height: 500px)` 2-column grids for **both** `#battleModal` (Left: HP + Canvas; Right: Log + Crit/QTE/Strike/Mutate under right thumb) and `#weaponModal` (Left: Hero/Dummy; Right: Stats + Actions) so zero modals overflow on landscape phones.

---

## 7. Organic Onboarding Strategy (`REQ-ONBOARD-01`)

Zero blocking tutorial popups; every mechanic teaches itself through immediate, funny feedback and persistent memory:
- **Strip spoilers:** Remove the static type-ring bar ([template.html](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/template.html#L118)) and upfront How-To-Play rule dumps.
- **Reactive Field Notes:** The 7-type wheel starts as `???` arrows and permanently fills in with its punchline the first time the player triggers or takes that matchup in combat.
- **Bosses as Teachers:** Gate Bosses telegraph and fire locked Mutations mid-fight so players witness them firsthand before earning them.
- **Playful Micro-Signifiers:** 1-word comedic item tags (`SLIP`, `STINK`, `PRECISE`), glowing `▲ BOOST!` bench aura when slotting a Booster, first-turn slightly slowed QTE ring, and post-loss Gate Boss shopkeeper counter-hints.

---

## 8. Top Cross-Cutting Risks & Mitigations

1. **Safari / iOS PWA Reload Loops (`REQ-PWA-01`):** Mitigated via uncached `version.json`, `sessionStorage` per-version reload guard, `file://` no-op, and `AppUpdater.isSafeToReload()` deferring reloads during active battles.
2. **Battle Input Race Conditions (`REQ-BATTLE-02`):** Mitigated via `pointerdown`, `130ms` phase-entry debounce, `dt` clamping + `document.hidden` QTE pause, and `Reduce Motion` wider linear-bar mode.
3. **Economy & Softlock Cascades (`REQ-BATTLE-05`, `REQ-COMBO-03/06`):** Mitigated via `★0`-wager no-shatter Gate Bosses, `0.72x` anti-arbitrage fusion resale, one-time Anti-Synergy grants, `unlockedMutations`-filtered cravings, and eternal `★0` T1 crafting.
4. **Bundle & Memory Bloat (`REQ-COMBO-06`, Art):** Mitigated via WebP embedding for `index.html` (`~2.2 MB`), `dist/` lazy WebP build, 7-call art cap, and bounded LRU canvas caches (`~4.7 MB` cap).
5. **Parallel Music Stream Collisions (`REQ-AUDIO-01`):** Mitigated by locking `AudioBus`, `#hudMusicMount`, `#settingsMusicSlot`, and `swf_music_*` keys in Milestone 5A.

---

## 9. Sign-Off Status — Ready for Milestone 5A Execution

- ✅ **Decision 1 — Real-World Physics Types + Inheritable Traits (`REQ-COMBO-01`, `02`):** **LOCKED** (`WATER/ICE`, `FIRE/HEAT`, `ELECTRIC/TECH`, `HEAVY/METAL`, `WOOD/FLUFF`, + `NEUTRAL/PRANK` with inheritable physical traits like `Slippy`, `Stinky`, `Sticky`, `Loud`, `Cosmic`; `Precision` as Weapon Quality Stat).
- ✅ **Decision 2 — Permanent Finite Mutation Burn (`REQ-BATTLE-03`):** **LOCKED** (1–2 finite permanent charges per crafted weapon, no easy recharging; dimmed aura & base resale once spent).
- ✅ **Decision 3 — Gateway Boss Risk (`REQ-BATTLE-05`):** **LOCKED** (`★0` wager & no weapon shattering on Tier Gate Bosses; stakes stay on optional High-Roller Arena farming).
- ✅ **Decision 4 — Weapon Fusion Cap (`REQ-COMBO-06`):** **LOCKED** (`MAX_FUSION_GEN = 2`, Forge `ITEMS | FUSE WEAPONS` toggle + Rack shortcut).

All 4 decisions are locked! Ready to kick off **Milestone 5A** upon your go-ahead.
