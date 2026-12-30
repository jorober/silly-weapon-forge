# Plan 5: HD Art Pipeline, Transparency Fixes, Opponent Dex & Player Avatar System

> **Covers User Items:** `#5` (Transparency audit & fix), `#6` (Complete HD art plan for dummies, battle/dummy BGs, newly introduced weapons, vector items & HD Crit Strike meter), `#7` (Large clear Victory opponent portrait), `#8` (Opponent Dex profiles & lightly animated HD battle impact/attack cut-ins), `#20` (Painted art for new 20-Tier Personas), `#21` (Player Avatar Creator + Shop Clothing + Held Weapons + Player Battle Cut-Ins).

---

## 1. Transparency Audit & Fix Plan (`#5`)

Pixel-level inspection of all **429 WebP assets** proved that the PNG/WebP base items already have alpha channels — the reason **"certain items lack transparency while others work well"** is **four specific rendering & pipeline defects**:

| Defect Source | Exact File & Lines | Why It Breaks Transparency | Concrete Fix |
|---|---|---|---|
| **1. Baked Opaque Box in Weapon Snapshots *(Main Culprit!)*** | [fusion_renderer.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/fusion_renderer.js#L1856-L1865) (`getWeaponSnapshotURL`) | Paints a **100% opaque `#131622–#272c42` `fillRect`** behind EVERY forged weapon thumbnail across 12+ surfaces (Arsenal, Battle HUD, Rival cards, Pre-Battle, Picker, Dex, Sell, Fuse), while base items float cleanly! | Remove `baseGrad` `fillRect`; keep canvas 100% transparent (`clearRect`) with only a soft radial rarity aura fading to `rgba(0,0,0,0)` before the edges. |
| **2. Opaque Portrait Boxes + Swimmer Tear Bug** | [personas.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/personas.js#L676-L681), [L777](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/personas.js#L777), [L862-L873](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/personas.js#L862-L873) | Clips portraits in opaque boxes (blocking `.b-res-sunburst` on Victory!), and `L777` misses `avatar_swimmer_defeat`, painting ugly solid blue tear bars over Splashy Stan. | Add `transparentBg: true` for Victory/Dex/Card hero portraits; fix `hasHDPortraitKey()` check and move painted `swimmer` into `HD_CUSTOMER_ART`. |
| **3. Solid Hex CSS Thumbnail Wrappers** | [styles.css](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/styles.css) (17 selectors: `.weapon-preview-wrap`, `.b-res-portrait`, `.dex-row img`, `.sell-weapon-img`, `.rival-portrait`, `.pb-weapon-img`, `.gear-card-icon`, `.dummy-shop-thumb`, etc.) | Solid dark hex gradients sit behind transparent cutouts, hiding living scene animations and golden sunbursts. | Replace with `background: transparent` (or `rgba(14,12,24,0.22)`) + crisp `drop-shadow(0 4px 6px rgba(0,0,0,0.52))` over Plan 4's frosted glass cards. |
| **4. Cream Edge Halos, Letter Counters & Dead Asset** | `tools/pack_hd_*.ps1`, `tools/export_backgrounds.mjs:288`, `assets/hd_ui_cutout/scene_menu_workshop.png` | 9 base items (`pixelsword`, `hauntedguitar`, `hoverboard`, etc.) & 73 weapons carry `#F6F3EC` cream fringe halos; `logo.webp` skips small enclosed letter holes (`ct >= 300`); opaque `scene_menu_workshop.png` is dead weight (`-35 KB`). | Port color-decontamination defringing into C# packers & re-pack from existing sheets (0 AI cost!); lower `logo.webp` pocket threshold to `ct >= 25`; add closed-pocket sweep to `pack_hd_customers.ps1`; prune dead menu PNG; auto-hash `sw.js` `ASSET_CACHE`. |

- **Automated Regression Gate (`tools/verify_transparency.mjs`):** Wired into `verify.ps1` to verify corner alpha `<= 10`, transparent area `>= 10%`, cream halo `< 8%`, zero enclosed `#F6F3EC` pockets `> 20px`, and zero opaque `fillRect` in `getWeaponSnapshotURL`.

---

## 2. Art Bible Update (Mandatory Source-of-Truth Gate Before Wave 2) & Non-HD Asset Inventory (`#6`)

### Why We Must Update the Art Bible FIRST
Auditing [weapon_art_bible.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/weapon_art_bible.md) revealed two risks if we start generating Wave 2/3 art before updating it:
1. **Stale Pixel-Art Prompt Hazard:** Section 1 (`L10–18`) still holds the retired *"Lush 64-Bit Neo-Arcade HD Pixel Art"* prompt above Section 1b's real **Saturday-Morning HD Cartoon** style — any batch script or subagent referencing §1 would create clashing pixel art!
2. **Five New Asset Domains Have Zero Style Rules Yet:** `weapon_art_bible.md` only covers Weapons (and misses the 19 new recipes). It has no rules for Chibi Personas, Cut-Ins, Modular Avatars/Wardrobe, Target Dummies, or Stage Backgrounds.

### Mandatory Bible Upgrade Step (Wave 0 / Pre-Wave 2 Gate — `docs/art_bible.md`)
Promote/expand [weapon_art_bible.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/weapon_art_bible.md) into a unified **`docs/art_bible.md`** (keeping `weapon_art_bible.md` linked as the 90-Star-Recipe catalog appendix) and lock **6 canonical style & taste chapters** before any generation call fires:
1. **House Style Lock:** Delete the stale pixel-art prompt; lock Saturday-Morning HD Cartoon (`#120D1D` tapered ink, vibrant two-tone cel-shading, glossy comic speculars, `#F6F3EC` backdrop, zero shadows/text), referencing `assets/hd_weapons_sheets/batch_001.jpg` (props) and `assets/hd_customers_sheets/cust_01.png` (characters).
2. **Weapons, Base Items, UI Icons & Dummies Addendum:** Add concrete sight-gag briefs for all **19 missing recipes** (10 Easter Eggs + 9 Blunders), the **11 upgraded base items**, **13 painted UI/mutation/gear icons**, **6 Target Dummies** (pristine + battered + wreckage), and the forged-iron **HD Critical Strike Gauge**.
3. **Chibi Persona Style Guide (`320×320`):** Lock `assets/hd_customers_qa.png` proportions (~1:1 chibi head-to-body, expressive brows, band-aid + waterfall-tear slapstick defeat grammar) + character design sheets for `Splashy Stan` and all **9 new 20-tier personas**.
4. **Battle Cut-In Action Pose Guide (`320×256`):** Rules for `_atk` (dynamic forward-leaning strike pose) and `_hit` (squished/launching-back slapstick recoil) — explicitly forbidding baked-in speedlines/backgrounds so Canvas 2D animates them cleanly behind the transparent sprite.
5. **Modular Player Avatar & Wardrobe Registration Spec (`320×320`):** Lock the canonical pixel anchor grid (head `(160,128)`, crown `y=66`, eyes `y=144`, neck `y=204`, right-hand weapon grip `(252,218)`), skin-independent outfit layering, neutral-light HSL-tintable hair shading, and visual taste briefs for all **24 cosmetics** (`18` Shop + `6` Trophy Drops).
6. **Stage & Biome Background Guide (`16:9`):** Lock camera perspective, horizon lines (`y = 70%` battle arenas / `y = 78%` dummy workshops), and controlled mid-frame contrast/saturation so foreground weapons, avatars, and bright damage popups stay razor-readable!

### Complete Non-HD Asset Upgrade Inventory (`#6`)

| Asset Group | Exact Scope | Current State | Target Dim | Sheets | Net WebP | Wave |
|---|---|---|---:|---|---:|---|
| **19 Missing HD Recipes** | **10 Easter Eggs** (*Light Sabre*, *Sonic Screwdriver*, *Auto Hammer*, *Swimmer's Speedo*, *Double-Worthy Mjolnir*, etc.) + **9 Blunders** (*Damp Dud Rocket*, *Grounded Paper Brick*, *Never-Leaves-Hand Rang*, etc.) | Tape-grafted procedural contraption | `160×160` | **3 × `3×3` @ 2K** *(API Batch)* | `+155 KB` | Wave 2 |
| **11 Vector Base Items + 13 UI Icons** | 11 items (`guitaramp`, `torch`, `screwdriver`, `battery`, `carturbo`, `hammer`, `hammock`, `hedgehog`, `nitrokit`, `calipers`, `sabretooth`) + 8 Mutation Vials + 5 Battle Gear (`shield`, `parry`, `counter`, `brace`, `slot`) | Flat SVG (`render_hd_art.mjs`) | `112–160px` | **3 × `3×3` @ 2K** *(24 sprites packed! API Batch)* | `+17 KB` | Wave 2 |
| **6 HD Target Dummies** | `straw`, `tincan`, `splash`, `bbq`, `toasterbot`, `goldtrophy` — **Pristine + Battered** (12 sprites) + shared **Wreckage** (1 prop) | Flat SVG + procedural `arena.js` | `256×256` | **3 × `2×2` @ 2K** *(API Batch)* + 1 prop *(AG NB)* | `+180 KB` | Wave 2 |
| **5 Biome Battle Arena BGs** | 4 Tiers per Biome across `T1–T20`: **B1 (T1–4)** Backyard Scrapyard · **B2 (T5–8)** Kitchen & Poolside · **B3 (T9–12)** Neon Arcade & Garage · **B4 (T13–16)** Mad Scientist Reactor · **B5 (T17–20)** Cosmic Chaos Vault *(Boss fights tint lighting live!)* | Flat purple gradient in `battle.js` | `720×440` | **5 × `16:9`** *(Low-Vol AG NB)* | `+190 KB` | Wave 2 |
| **3 Dummy Workshop BGs** | Timber Pegboard (Straw/Tin) · Backyard Patio (Splash/BBQ) · Armored Vault Bay (Bot/Trophy) | Flat canvas pegboard in `arena.js` | `560×312` | **3 × `16:9`** *(Low-Vol AG NB)* | `+75 KB` | Wave 2 |
| **HD Critical Strike Gauge** | Forged gunmetal-iron housing with brass rivets, miniature painted anvil end-caps, molten-gold sweet-spot crystal w/ top & bottom diamond notches (colorblind-safe), and 60fps HiDPI `<canvas id="critGaugeCanvas">` sweeping hammer-diamond striker + spark burst! | Flat 22px CSS bar | Trim `720×96` + Canvas `360×52` | **1 UI trim** *(Low-Vol AG NB)* | `+12 KB` | Wave 1/2 |

---

## 3. Enlarged Victory Portrait, Opponent Dex & Battle Cut-In Overlays (`#7`, `#8`, `#20`)

### A. Zero-Quota `320×320` Victory Portrait Upgrade — Pure Floating Cutout LOCKED (`#7`)
- All 5 existing customer source sheets (`assets/hd_customers_sheets/`) are already **`1024×1024`** (`~460px` native art per portrait!). Re-packing at **`320×320`** (up from `128×128`) makes `#bResultPortrait` razor-sharp at **`168–188px`** CSS size on Retina phones with **zero AI calls**.
- **LOCKED Framing:** Pure **transparent floating cutout** with subtle `drop-shadow` directly over the spinning golden `.b-res-sunburst` (zero square frame or medallion ring blocking the background!).

### B. 20-Tier Painted Persona Art Roster (`#20`)
Unified with Plan 3's exact **20 unique Tier Gate Bosses**:
- **10 Existing Re-Packed at `320×320`** (0 new sheets): `knight`, `clown`, `ninja`, `grandma`, `alien`, `collector`, `scientist`, `dj`, `pirate`, `principal`.
- **10 Painted Character Upgrades/Additions** (`swimmer` painted upgrade + Plan 3's 9 new bosses: `Coach Whistle`, `Chef Sizzle`, `Hank the Wrench`, `Skater Zeke`, `Arcade Ace Penny`, `Professor Goop`, `Rocket Ronnie`, `Queen Butterscotch`, `Archmage Wobble`) = 20 portraits (`normal` + `defeat`) = **5 × `2×2` sheets** (`~340 KB` WebP)!

### C. Opponent Dex (`DEX → OPPONENTS`, `#8a`)
- Adds **`OPPONENTS`** sub-tab to `#dexModeTabs` (`RECIPES | OPPONENTS | RECORDS`).
- 3-column collectible card grid grouped by Biome Era (`T1–4`..`T17–20`) showing silhouette until encountered, portrait + W/L record once met, and gold `"KO'd"` stamp once defeated.
- **Detail Modal:** `180×180px` transparent portrait with **`NORMAL ↔ DEFEATED`** toggle, Title/Era/Element/Gate Boss badge, clickable **Signature Weapon**, Career Record (`W/L`, `Best Hit`, `Fastest KO`), bio, and unlocked battle banter quotes (`state.opponentDex[id]`).

### D. Lightly Animated HD Battle Cut-In Overlays — Curated High-Impact Triggers LOCKED (`#8b`)
*Persona / Puzzle Fighter* dramatic diagonal overlays rendered directly on `#battleCanvas` with **zero GIF/video bloat**:
- **LOCKED Trigger Events (Curated so Cut-Ins Stay Special & Never Overused):**
  1. **Active Mutation Blasts** (`650ms`, left→right slash featuring **Player's Custom Avatar + Held Weapon!**)
  2. **Boss Special Attacks** (`620ms`, right→left crimson slash featuring Boss's `_atk` pose)
  3. **Crits from Non-Boss Opponents** (`580ms`, gives regular rivals a punchy spotlight moment when they land a big critical blow, plus Victim `_hit` recoil!)
  4. **KO Finishers** (`820ms`, dual split-screen climax cut-in: Winner triumph vs Loser slapstick knock-back!)
  *(Regular player standard hits & routine crits stay crisp on the battle canvas without interrupting combat flow!)*
- **"Lightly Animated" Technique:** 2 bespoke transparent cutout poses (`320×256`, `~15 KB` each: `<id>_atk.webp` + `<id>_hit.webp`) driven by 60fps Canvas spring physics — diagonal parallelogram banner ease-out-back (`0–110ms`), parallax comic speedlines, damped squash-stretch + secondary slide impulse, 45ms rim-flash pop, and floating comic sweat drops/sparks!
- **Flagship Sheet Rollout:** 16 core bosses/personas × 2 poses = 32 cutouts (**8 × `2×2` sheets**, `~480 KB`, lazy-loaded per fight — only `~30 KB` per battle!); remaining 4 personas use crisp `320×320` auto-rigged lean/recoil fallback on Day 1.
- **Settings Control:** **`Battle Cut-Ins: FULL | COMPACT | OFF`** (auto-simplifies to static badge under `Reduce Shake & Flash`).

---

## 4. Player Avatar Creator, Shop Wardrobe & Held-Weapon Rig (`#21`)

### A. Layered Paper-Doll Rig (`AvatarComposer`, `320×320` Canonical Grid)
Fixed anchor alignment (head `(160,128)`, crown `y=66`, eyes `y=144`, hand grip `(252,218)`) composited onto an LRU-cached offscreen canvas (`< 0.1ms` blit in battle!):
`L0 Aura` → `L1 Back Cape/Hair` → `L2a Body Skin` → `L2b Outfit/Armor` → `L3 Head Skin` → `L4 Face (4 styles × 3 combat moods: idle/attack/hit)` → `L5 Front Hair (HSL-tinted)` → `L6 Eyewear` → `L7 Hat/Helmet` → **`L8a Dynamically Held Equipped Weapon`** → `L8b Front Hand Fingers Overlay`!

- **Held Weapon Rig:** Anchors ANY weapon (`HD_WEAPONS`, procedural contraption, or Gen-2 Chimera!) into the avatar's hand using `weapon_art_bible.md`'s consistent `(0.24, 0.78)` diagonal handle anchor (with tiny per-chassis overrides for shields/chucks/blasters), rotating smoothly across `idle`, `attack` (raised forward!), and `hit` (flung wide!) poses!
- **Where Your Avatar Appears:** Top HUD badge (`40×40`, tap to open Wardrobe!), Main Menu save card (`76×76`), Arena/Pre-Battle face-off (`68×68`), Live Battle HUD (`48×48`), and **Player Battle Cut-In Overlays (`320×320`)**!

### B. Free Base Creator + 24 Wardrobe Cosmetics (`18` Shop + `6` Trophy Drops LOCKED)
- **Free Day-1 Base:** 6 Skin Tones · 6 Hairstyles × 8 Hair Colors (48 combos!) · 4 Face Styles · 2 Starter Outfits (Forge Apron, Cozy Hoodie) + Starter Brass Goggles.
- **18 Coin-Bought Shop Cosmetics (`SHOP > WARDROBE`, `~★24,000` sink coordinated with Plan 3, zero pay-to-win):**
  - **4 Hats:** Backyard Bucket Helm (T3), Pirate Tricorne (T8), Knight Plume Helm (T12), Wizard Starry Hat (T16).
  - **5 Eyewear:** Googly Prank Glasses (T1), Pixel Shades (T4), Pool Champ Goggles (T7), Appraiser's Monocle (T11), X-Ray Cyber Visor (T15).
  - **5 Outfits:** Duct-Tape Jacket (T2), Grandma's Battle Sweater (T5), Pirate Galley Coat (T9), Ninja Stealth Gi (T12), Hazmat Lab Coat (T16).
  - **4 Capes & Auras:** Towel Cape (T3), Bubble Stream Aura (T7), Disco Sparkle Halo (T11), Void Nebula Mantle (T17).
- **6 Exclusive Trophy-Drop Prestige Cosmetics (LOCKED — Earned via Bosses & Opponent Dex!):**
  1. **Cardboard Crown** *(Hat)* — Defeat T1 Gate Boss (*Principal Strict*)
  2. **Chef's Flame Toque** *(Hat)* — Defeat T4 Gate Boss (*Chef Sizzle*)
  3. **Arcade Neon Headphones** *(Hat)* — Defeat T10 Gate Boss (*DJ Sparkles*) or KO 10 Opponents in Dex
  4. **Tesla Coil Crown** *(Hat)* — Defeat T14 Gate Boss (*Dr. Fizz*)
  5. **Golden Duck Monarch Crown** *(Hat)* + **Golden Forge Armor** *(Outfit)* — Defeat T18 Boss (*Queen Butterscotch*) / Complete 18 Opponent Dex Entries
  6. **Supernova Wings** *(Aura)* — Defeat T20 Grand Champion (*Zorp from Mars*)!
- **Art Sheet Budget:** 3 × `2×2` Base/Outfit sheets + 4 × `3×3` Hat/Eyewear/Aura/Hair sheets = **7 × 2K sheets (`~340 KB` WebP)**.

---

## 5. Art Generation Execution Workflow & Cost-Control Plan

### Channel Routing Strategy (3-Tier Cost Optimization)

| Channel | Used For | Model / Tool | Unit Cost | Volume in Plan | Est. Total Cost |
|---|---|---|---:|---:|---:|
| **Channel 0: Zero-Gen Local Code** | Transparency fixes, defringe re-pack, `320×320` re-pack of 20 existing portraits, `forge_anim.webp` diet, Canvas Crit Gauge | Local PowerShell / Node (`pack_hd_*.ps1`, `export_webp.mjs`) | `\$0.00` | All existing 416 sprites | **`\$0.00`** |
| **Channel 1: Low-Volume Interactive** | 5 Battle Biome BGs, 3 Dummy Workshop BGs, 1 HD Crit Gauge trim, 1 Dummy Wreckage, + any 1-off single-cell rerolls | **Antigravity built-in Nano Banana** *(verified LIVE & not paused!)* — **Fallback:** Gemini Web prompt-pack handoff (`docs/gemini_web_batch_pack.md` style + Google Drive drop) if AG NB pauses/throttles | `\$0.00` API credits | **10 single images** | **`\$0.00`** API credits |
| **Channel 2: High-Volume API Batch** | All grid-packed sprite sheets: 19 Recipes (`3×3`×3), 11 Items + 13 UI Icons (`3×3`×3), 12 Dummy States (`2×2`×3), 20 Persona Portraits (`2×2`×5), 32 Cut-In Poses (`2×2`×8), ~36 Avatar/Wardrobe Layers (`7` sheets) | **Gemini API `gemini-nano-banana-2.1`** via **Batch API (`50%` off!)** @ `2K (2048×2048)` *(official pricing: `\$0.0252`/2K Batch, `\$0.0504`/2K Standard, `\$0.0168`/1K Batch)* | **`~\$0.027`** / sheet *(Batch 2K incl. input tokens)* | **29 sheets** *(~124 painted HD sprites!)* | **Batch: `~\$0.78`** *(cap `\$1.00` w/ 25% retries)*<br>**Sync: `~\$1.54`** *(cap `\$2.00`)* |

> [!TIP]
> **Why this saves ~93% vs naive API generation:** Generating ~124 individual sprites synchronously on a Pro/Flash 2K model would cost `\$12–\$25+`. Packing **4–9 sprites per 2K sheet** (`2×2` for detailed heroes/portraits/cut-ins, `3×3` for `112–160px` weapons/items/icons/accessories) + using **`gemini-nano-banana-2.1`** + **50%-off Gemini Batch API** brings the **entire Wave 2 + Wave 3 art overhaul under `\$1.00` in API credits**!

### Exact Budget Breakdown by Wave (`gemini-nano-banana-2.1`, 2K Sheets)

| Wave | Batch Scope | Sheets (Sprites) | Batch API Cost (50% Off) | Standard Sync Fallback | Hard Spend Cap (`--max-usd`) |
|---|---|---|---:|---:|---:|
| **Wave 1** | Zero-Gen Transparency, `320px` Re-Pack & Canvas Crit Gauge | 0 API sheets | `\$0.00` | `\$0.00` | `\$0.00` |
| **Wave 2 (Low-Vol)** | 5 Battle BGs + 3 Dummy BGs + 1 Crit Trim + 1 Wreckage | 10 AG NB / Gemini Web | `\$0.00` credits | `\$0.00` credits | `\$0.00` |
| **Wave 2 (High-Vol)** | 19 Recipes (`3`×`3×3`) + 11 Items & 13 UI Icons (`3`×`3×3`) + 12 Dummy States (`3`×`2×2`) | **9 sheets** (`55` sprites) | **`\$0.24`** | `\$0.48` | **`\$0.50`** |
| **Wave 3A (Personas)** | 10 Painted Personas (`swimmer` + 9 new bosses × 2 moods) | **5 sheets** (`20` portraits) | **`\$0.14`** | `\$0.27` | **`\$0.35`** |
| **Wave 3B (Cut-Ins)** | 16 Flagship Personas (`_atk` + `_hit` action poses) | **8 sheets** (`32` poses) | **`\$0.22`** | `\$0.42` | **`\$0.50`** |
| **Wave 3C (Avatars)** | Player Base Rig + 24 Wardrobe Cosmetics (`18` Shop + `6` Trophies) | **7 sheets** (`~36` layers) | **`\$0.19`** | `\$0.37` | **`\$0.45`** |
| **TOTAL** | **Complete v6 Full-HD Overhaul** | **10 AG + 29 API sheets** | **`~\$0.79` base** | `~\$1.54` base | **`\$1.80` max hard cap** |

### Step-by-Step Generation Runbook & 5 Hard Cost Guardrails

#### Setup (One-Time Before Wave 2 High-Vol)
1. **Update & lock `docs/art_bible.md` first** (retire stale §1 pixel-art template; add Chibi Personas, Cut-Ins, Modular Avatar `320×320` Registration Grid, Dummies, Stage Horizons, and 19-Recipe Sight Gags) — every prompt in `docs/wave*_prompts.md` and `tools/gen_art_batch.mjs` pulls directly from `docs/art_bible.md` as the single source of truth!
2. Configure Gemini API key for the paid AI credits project (currently `GEMINI_API_KEY` is unset locally; install/auth `gemini-api` CLI or set `$env:GEMINI_API_KEY` for our lightweight Node batch runner `tools/gen_art_batch.mjs` using `@google/genai`).
3. Upload 2 tiny style-anchor reference images (`assets/hd_weapons_sheets/batch_001.jpg` for props/weapons/dummies and `assets/hd_customers_sheets/cust_01.png` for chibi personas/cut-ins/avatars) once via Gemini Files API (`48h` TTL) so every batch prompt stays visually locked to the art bible without re-sending megabytes.

#### Step-by-Step Per-Wave Execution (Zero Waste)
1. **Step 1 — Low-Vol Interactive Pass (Channel 1):**
   - Run Antigravity `image-generator` (Nano Banana) for the single/small-batch scenes (5 Battle BGs, 3 Dummy BGs, 1 Crit Trim, 1 Wreckage), saving directly into `assets/hd_stages_raw/`.
   - *If AG NB pauses mid-wave:* Antigravity automatically emits a ready-to-paste prompt file (`docs/wave2_lowvol_prompts.md`) for Gemini Web (same workflow as `docs/gemini_web_batch_pack.md`); drop generated images into `assets/hd_stages_raw/` (or your connected Google Drive folder) to resume.
2. **Step 2 — Mandatory 1-Sheet Pilot Calibration (Guardrail #1):**
   - Before submitting ANY multi-sheet Batch job, run `node tools/gen_art_batch.mjs --wave 2 --pilot --dry-run` (verifies prompt count + exact `\$` estimate offline), then generate **1 single pilot sheet** (`\$0.05` sync).
   - Slice with `pack_hd_*.ps1` and visually inspect the QA contact sheet (`assets/hd_*_qa.png`) for outline weight, `#F6F3EC` cleanliness, and gutter spacing. Only after pilot passes do we submit the full wave!
3. **Step 3 — Idempotent Batch Submission with Hard Spend Cap (Guardrails #2 & #3):**
   - Run `node tools/gen_art_batch.mjs --wave <2|3a|3b|3c> --batch --max-usd 0.50`:
     - **Idempotent skip:** Checks `assets/hd_*_sheets/` first and skips every sheet already present on disk — never double-bills on re-runs!
     - **Hard budget guard:** Aborts immediately if estimated cost exceeds `--max-usd`.
     - Submits one **Gemini Batch API JSONL** job (50% discount!) and saves the job ID to `tools/.batch_jobs.json` for polling & auto-download.
4. **Step 4 — Pack, Defringe, Export & Automated QA Gate:**
   - Run `pack_hd_*.ps1` → `node tools/export_webp.mjs` → `node tools/verify_transparency.mjs` → generate visual QA contact sheet (`assets/hd_wave*_qa.png`) for your approval.
5. **Step 5 — Single-Cell Surgical Patching (Guardrail #4 — Never Re-Gen Whole Sheets!):**
   - If 1 sprite out of 9 on a sheet has a stray artifact or clipped edge, regenerate **ONLY that 1 sprite** via **1 free Antigravity NB call** (or 1 single `1K` API call = `\$0.017` Batch / `\$0.034` Sync) and drop it directly into `assets/hd_*_cutout/<id>.png` — never waste credits regenerating the other 8 good sprites!

---

## 6. Bundle Size & Rollout Waves
- **Re-encoding `forge_anim.webp`** (`1,101 KB → ~550 KB` @ q=0.78/0.72) offsets all 8 new Stage BGs + 19 missing weapons!
- **Projected Totals:** `dist/assets/webp/` goes `4.95 MB → ~6.35 MB` with **First-Paint Mobile Load `< 850 KB`** via per-screen/per-battle lazy loading; offline single-file `index.html` goes `8.26 MB → ~10.1 MB` (well under `15 MB` cap).
- **Wave 1 (Zero AI Calls · `\$0.00`):** Transparency fixes (`fusion_renderer.js`, `personas.js`, `styles.css`, defringe re-pack), `320×320` Victory Portraits, `verify_transparency.mjs`, `sw.js` hash cache, HiDPI Canvas Crit Gauge.
- **Wave 2 (10 AG NB Scenes + 9 API Batch Sheets · `~\$0.24` Batch):** 5 Battle Biome BGs, 3 Dummy Workshop BGs, 1 Crit Trim, 1 Wreckage (Channel 1) + 19 missing recipes, 11 painted items, 13 painted UI icons, 6 HD dummies × 2 states (Channel 2).
- **Wave 3 (20 API Batch Sheets · `~\$0.55` Batch):** Wave 3A: 10 painted personas (`5` sheets) + Opponent Dex → Wave 3B: 16 flagship Battle Cut-Ins (`8` sheets) → Wave 3C: Modular Player Avatar Creator + 24 Wardrobe cosmetics (`7` sheets).
- **Wave 3 Asset Audit & HD Cleanup (`docs/wave3_gemini_prompt_pack.md`):** Replace the remaining 2 legacy pixel-art weapon cutouts (`hairbobble+rocks`, `cushion+rocks` from the retired Dec 20 sheet) with HD cartoon singletons, optionally upgrade the 4 flat vector UI avatar icons (`avatar_player`, `avatar_player_defeat`, `avatar_swimmer`, `avatar_swimmer_defeat`) to painted HD cartoon, and add the 3 HD Combat UI frames (`ui_brace_frame`, `ui_parry_frame`, `ui_counter_frame`), per-tier arena backgrounds (`bg_tier_01`–`20`), and Wave 3 music tracks.

---

## 7. Locked Decisions & Remaining Open Choices
- ✅ **Victory Portrait (`#7`) — LOCKED:** Pure **transparent floating cutout** directly over the spinning golden sunburst.
- ✅ **Battle Cut-In Frequency (`#8`) — LOCKED:** Trigger on **Mutations, Boss Specials, Crits from Non-Boss Opponents, and KOs** (kept impactful without overuse; `FULL | COMPACT | OFF` in Settings).
- ✅ **Wardrobe Trophy Drops (`#21`) — LOCKED:** **6 prestige cosmetics** earned as Boss / Opponent Dex trophies; **18** coin-bought in `SHOP > WARDROBE`.

### Remaining Optional Tuning Knob
1. **Persona Roster Customization (`#20`):** Happy with the 9 new personas listed in Plans 3 & 5, or any custom silly character ideas you'd love swapped in?
