# Silly Weapon Forge v6.3 — Master Execution Plan & Animated Background Guide

> **Execution Gate**: Complete **Phase 0** first and pause for user review & approval of the UI prototypes (`playtest/prototype_v63.html`) and SFX audition picks (`tools/sfx_audition.html`) before implementing **Phases 1–3**.

---

## Part 1: Animated Background Quality & Manual Creation Guide

### Why the Current Backgrounds Look Fuzzy (and How to Fix It)

Right now, `BackgroundStage` (`src/game.js`) renders animated backgrounds as `*_anim.webp` files inside `<img>` tags stretched with `object-fit: cover` across high-DPI phone screens. Animated WebP compresses video poorly, so keeping PWA file sizes reasonable forces heavy downscaling and aggressive lossy compression — which turns crisp cartoon linework into mush.

**The Quality Upgrade (included in Phase 2 below):**
- Upgrade `BackgroundStage` to render `<video autoplay loop muted playsinline poster="./assets/webp/bg/{scene}_still.webp">` for `dist/` PWA builds (falling back cleanly to the crisp `*_still.webp` in offline single-file `index.html` and Reduced-Motion mode).
- **Target Export Spec**: `720×1280` (or `1080×1920` for Landing), `9:16` portrait, `24 fps`, `4–6 second` seamless loop, dual-encoded H.264 `.mp4` + VP9 `.webm`. At `~1.5–3 MB`, H.264/VP9 looks 3–4× sharper than animated WebP while decoding smoothly on mobile hardware.

### Workflow for Creating Them Manually in Gemini
1. **Generate the Keyframe Still First (Nano Banana 3 / NB 2.1)**: Always generate a razor-sharp 9:16 still image first and iterate until the composition, linework, and color palette pop. This image becomes both your `*_still.webp` poster and the first frame for video generation.
2. **Keep the Middle/Lower Zone Readable**: For the Landing Page, leave breathing room at the top 25% (floating logo) and bottom 28% (frosted CONTINUE dock), placing the funniest focal storytelling right in the center 45% window.
3. **Animate with Subtle, Looping Motion (Veo)**: Ask for a locked-off tripod camera (zero camera pan/zoom) so the start and end frames blend into a seamless loop without jarring cuts.

### Scene Concepts & Starter Prompt Packs (Fantasy × Modern City Mashup)

#### 1. Landing Page (`landing_anim` — Hero Showpiece, Highest Priority)
- **Concept**: A crooked, glowing medieval timber-and-stone blacksmith hut (Crazy Weapon Forge) wedged hilariously between two towering glass-and-steel downtown skyscrapers on a bustling modern street. Warm forge chimney smoke rises past neon billboards, while a modern crosswalk and yellow taxi sit right outside the wooden anvil awning.
- **Still Keyframe Prompt (9:16)**:
  > Vibrant Saturday-morning cartoon illustration, crisp bold dark ink outlines, rich cel-shaded colors, 9:16 vertical composition. A cozy crooked medieval timber-and-stone blacksmith workshop hut squeezed tightly between two sleek modern glass skyscrapers on a lively downtown city street at golden hour twilight. Warm orange hearth glow spills out of the hut's open archway onto the concrete sidewalk, showing a tiny glowing anvil and silly hanging gadgets inside. Chimney puffs warm embers upward between neon city signs and modern streetlamps. Clear twilight sky at top 25% for a title logo, wet reflective asphalt street at bottom 25% for UI buttons. Sharp details, Studio Ghibli meets Spider-Verse cartoon polish, no text, no watermark.
- **Video Motion Prompt (from Still)**:
  > Locked-off static camera, seamless gentle loop. Warm golden embers and soft chimney smoke drift lazily upward from the medieval hut roof. Flickering orange forge firelight dances inside the archway. Subtle twinkling reflections shimmer on the skyscraper windows and wet street. A distant traffic light blinks gently. Smooth 24fps cartoon animation, crisp linework preserved, no camera movement.

#### 2. Arena Background (`battle_anim` — Medium Priority, Softly Visible Behind Glass)
- **Concept**: A rooftop urban coliseum perched atop a modern apartment/parking structure — chain-link fences and city water towers decorated with medieval tournament banners, stadium floodlights, and distant glowing city skyline.
- **Still Keyframe Prompt (9:16)**:
  > Vibrant Saturday-morning cartoon illustration, bold dark outlines, cel-shaded, 9:16 vertical. A whimsical rooftop battle arena on top of a modern city building at dusk, blending urban concrete and chain-link fencing with medieval tournament pennant flags, wooden grandstands, and glowing stadium floodlights. Deep twilight blue-purple city skyline with lit skyscraper windows in the background. Clean uncluttered center space, rich contrast, no characters, no text.
- **Video Motion Prompt (from Still)**:
  > Locked-off static camera, seamless loop. Colorful medieval pennant banners flutter gently in the evening rooftop breeze. Stadium floodlight beams subtly shimmer with drifting dust motes. Distant skyscraper windows softly twinkle. No camera movement.

#### 3. Dex Background (`dex_anim` — Optional / Re-consider)
- **Concept**: A cozy urban-fantasy museum / pawn-shop archive — tall mahogany apothecary shelves and glass display cases packed with absurd everyday-meets-fantasy relics, with a big arched industrial loft window overlooking neon city rooftops at night.
- **Still Keyframe Prompt (9:16)**:
  > Vibrant Saturday-morning cartoon illustration, bold dark ink outlines, cel-shaded, 9:16 vertical. Interior of a quirky urban-fantasy collector's loft archive at night. Tall wooden curiosity shelves and glowing glass display cabinets filled with whimsical household relics and brass gears, lit by warm desk lamps. A large arched factory window in the center looks out onto a glowing modern city skyline at night. Warm amber and deep indigo palette, clean composition, no characters, no text.
- **Video Motion Prompt (from Still)**:
  > Locked-off static camera, seamless loop. Warm dust motes float lazily through golden desk-lamp beams. Subtle reflections glint on glass display cases and distant city lights softly twinkle through the arched loft window. No camera movement.

---

## Part 2: Master Execution Plan

### Phase 0 — Interactive Prototypes & SFX Audition (Review Gate)

#### 0.1 UI & Flow Prototype Sandbox (`playtest/prototype_v63.html`)
- [x] Standalone interactive HTML prototype mirroring `docs/v6_plans/ui_mockups_interactive.html`
- [x] **Typography Pairing (APPROVED)**: `SwfDisplay` (Lilita One) paired with **Nunito**
- [x] **Premium Badges & Pills (APPROVED)**: Dark frosted-glass beveled badges using HD `el_*.webp` icons + colored text + subtle rim borders
- [x] **Full-Height Victory/Defeat Screen (Iterated on existing `#battleResultBox`)**:
  - Preserves **Victor vs Loser** weapon clash (intact glowing victor weapon vs dynamically Canvas 2D shattered defeated weapon, with silent tap-to-re-slice Easter egg — zero instructional text)
  - Preserves **`victory_coin_burst.webp`** coin-win starburst logo & payout stage
  - Upgrades cramped `58px` reaction strip to an enlarged `132px–148px` defeated persona reaction portrait + quote, tightly paced to fill full height with zero dead space between sections or at the bottom
  - Clean `QUICK RESTOCK` header (zero redundant `SPEND COINS` or `1 tap = +1 kit` copy)
- [x] **Expanded Minigame Frames (APPROVED)**: Full-width Brace (`280×280`, tappable across entire `#minigameDeck`, zero dead zone, shockwave ring VFX, **zero instructional hint text**), Parry (`280×280` 3×3 grid), and Counter (`320×230` rhythm pads) with transient 180ms press/rebound button states
- [x] **Forge, Shop & Dex Clarity (APPROVED)**:
  - Shop renamed to `WEAPONS`, spelled-out `Tier 1`, `Craft cost: ★6` per item, `★` prefix on Forge item corner fees
  - Post-Forge Reveal mockup showing celebratory `BONUS TRAIT ROLLED!` banner (traits hidden on Forge ingredients)
  - Dex tabs renamed to `ICONIC WEAPONS`, `SECRETS`, `BACKFIRES` (no redundant `EGG`/`FAIL` pills), clickable Mastery Badges with plain-English unlock popovers, HD element icons on Hall of Fame, explicit Records labels (`Weapons Forged`, `Weapons Sold`, `Best Sale ★`, `Total ★ Earned`)
- [x] **Zero Micro-Instructions / Intuitive Discovery Rule** added to `docs/ui_and_ux_bible.md` (never tell the player obvious/discoverable touches like full-deck Brace tap or shattered-weapon re-slice)

#### 0.2 Interactive SFX Audition Workbench (`tools/sfx_audition.html`)
- [x] Standalone Web Audio / sample audition page with 6 selectable candidates + current A/B baseline per action:
  - **Carousel / Tab Nav (APPROVED)**: `nav_pneumatic` (*Soft Pneumatic Switch*)
  - **Brace Hit (APPROVED)**: `brace_padded_iron` (*Padded Iron Lock*)
  - **Parry Node Connect (APPROVED)**: `parry_socket_wrench` (*Socket Wrench Clunk*)
  - **Counter Pad Tap (APPROVED)**: `counter_keycap_brass` (*Thocky Keycap + Warm Chime*)
  - **Forge Ceremony (APPROVED & LOCKED)**: CC0 cozy crackling hearth + 4 weighty cast-iron anvil blows (`forge_fire_clanks.webm/.m4a`, `1.86s`, zero whoosh) → full `500ms` iron ringout beat → **Deep Warm "Item Crafted!" Chime** in Ab Major (`forge_tada.webm/.m4a`, `-27 LUFS` at `1.66s`) and **Deep Magical Treasure Reveal** (`forge_tada_iconic.webm/.m4a`, `-25.5 LUFS`) for Iconic / Secret / Fusion weapons.

---

### Phase 1 — Critical Bugs, Stability & Core Mechanics (COMPLETE)

- [x] **Lock Bottom Nav Bar & Fix Scroll Button-Lock Bug** (`src/styles.css`)
  - Lock `.app` to `height: 100dvh; overflow: hidden; padding-bottom: 0;`.
  - Make `.screen.active` the internal scroll container (`flex: 1 1 0; min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch;`).
  - Change `.nav` from `position: fixed; bottom: 0;` to a non-scrolling flex footer (`position: relative; flex-shrink: 0;`).
- [x] **Avatar Sync Across All Screens & Phone-Lock Recovery** (`src/game.js`, `src/storage.js`, `src/avatar.js`)
  - Call `syncPlayerAvatarUI()` in `enterGameWithSlot()`, `returnToMainMenu()`, `renderHUD()`, and `closeAvatarModal()`.
  - Persist `avatarConfig` in `SaveManager.buildSummary()` so `renderMainMenu()` renders the active slot's avatar on cold boot.
  - In `document.addEventListener("visibilitychange")`, when `!document.hidden`, call `AvatarComposer.clearCache()` and `syncPlayerAvatarUI()`.
- [x] **Canonical Avatar & Cut-In Facing** (`src/avatar.js`, `src/battle.js`)
  - Add `faceRight` / `faceLeft` horizontal-flip support in `AvatarComposer.drawPlayerAvatar()` and `drawActiveCutin()`.
  - Enforce: Player always faces right toward rival; Rival always faces left toward player.
  - Audited existing `assets/webp/avatar/*.webp` and `assets/webp/cutins/*.webp`, flipping 33 misoriented assets in-place.
- [x] **Tier 0 / Tutorial Arena Alignment** (`src/battle.js`, `src/items.js`, `src/storage.js`)
  - Introduced Tier 0 Starter/Tutorial Arena (`Handy Hank` Gate Boss) before Tier 1 so Tier N unlocked weapons match Tier N Arena opponents.
  - Migrates existing saves cleanly in `SaveManager.normalizeV6Fields()`.
- [x] **Rebalance Shop Element Distribution** (`src/items.js`)
  - Redistributed `physicsType` across Tiers 1–6 so every 5-item tier covers 5 distinct elements.
- [x] **Move Precision Tools Back to Standard Pool** (`src/items.js`, `src/game.js`)
  - Removed `isWorkshopTool: true` / `isPrecisionTool: true` from `ruler` and `calipers` so they live in the standard Weapons shop/pool (T1 and T12); `SHOP > GEAR` is strictly for kits, slots, and 1-use boosters.
- [x] **Bonus Trait Gamble System** (`src/recipes.js`, `src/game.js`, `src/storage.js`)
  - Traits hidden on Forge ingredient cards.
  - `craftWeapon()` rolls a random chance (30% standard, 45% Iconic) to grant a Bonus Trait (persisted as `bonusTrait` on `state.rack`).
  - Celebratory `BONUS TRAIT!` callout on the Forge Reveal modal when rolled.

---

### Phase 2 — UI, Typography, Copy & Combat Polish (COMPLETE)

- [x] **Bundled UI Body Font & Badge Styling** (`src/styles.css`, `build.ps1`, `assets/fonts/nunito-latin.woff2`)
  - Bundled approved **Nunito** rounded UI font (`SwfBody`) in `build.ps1` alongside `SwfDisplay`.
  - Restyled `.btype-*`, `.fate-*`, `.win-chip`, `.trait-chip-btn`, etc. as dark frosted-glass beveled badges with HD `el_*.webp` icons.
  - Wired HD element icons via `TypeSystem.renderElementPill()` in `renderHallOfFame()`, `renderFuseModal()`, and `renderPreBattleModal()`.
- [x] **Terminology, Records & Style Bible Updates** (`docs/ui_and_ux_bible.md`, `src/template.html`, `src/game.js`, `src/ui_dex_shop.js`, `src/ui_inspect.js`)
  - Added Visual-First / Zero-Redundancy & Intuitive Discovery Rule to `docs/ui_and_ux_bible.md`.
  - Renamed Star Weapons → Iconic Weapons everywhere; reserved `★` strictly for Coins.
  - Renamed Shop `SUPPLIES` → `WEAPONS`; spelled out `Tier 1`, `Craft cost: ★6` per item; prefixed Forge corner fees with `★`; changed `QUICK RESTOCK · SPEND COINS` → `QUICK RESTOCK`.
  - Renamed Dex `EGGS` → `SECRETS` and `BLUNDERS` → `BACKFIRES`; removed redundant `EGG`/`FAIL` pills and added 1-line tab subtitles.
  - Updated Records labels to `Weapons Forged`, `Best Sale (★)`, `Weapons Sold`, `Total ★ Earned`.
  - Made all 8 Mastery Badges clickable with plain-English unlock popovers and raised thresholds (25/75 Arena Wins, 15/50 Iconic Weapons, 5/10 Win Streak, Tier 10/20).
  - Removed ambiguous `• UNDERDOG!` stamp from Hall of Fame rows (replaced with clear `UPSET WIN` badge inside Weapon Inspector).
  - Rewrote all 7 trait popovers and live battle popups into plain English (`ATB` → `Turn Bar`, `STAGGER` → `Pushed Back`, `GOO ×2` → `Slowed ×2`).
- [x] **Full-Height Victory/Defeat Screen & Dynamic Shattered Weapon** (`src/styles.css`, `src/game.js`, `src/battle.js`, `src/template.html`)
  - Toggles `.is-result-view` on `#battleModalBox` when `#battleResultBox` / `#unlockStepBox` is open, removing live-combat bottom thumb-lift padding.
  - Preserved Victor-vs-Loser clash and `victory_coin_burst.webp`, enlarged `#battleResultBox .b-res-portrait-stage` to `136px`.
  - Replaced generic `weapon_shatter_overlay.webp` in `renderResultWeaponClash()` with Canvas 2D `drawShatteredWeaponOnCanvas()` slicing the defeated weapon into 4 offset/rotated shards + silent tap-to-reslice Easter egg.
- [x] **Minigame Frame Expansion & Tactile Feedback** (`src/battle.js`, `src/styles.css`)
  - Enlarged `#minigameCanvas` (`width: min(100%, 340px)`) and logical dimensions (BRACE `280×280`, PARRY `280×280`, COUNTER `320×230`).
  - Bound Brace tap input to the entire `#minigameDeck` container (zero dead zone, zero hint text).
  - Added transient 180ms press/rebound visual state on Parry/Counter nodes/pads + shockwave ring VFX on Brace hits.
- [x] **Dummy Arena Polish** (`src/arena.js`, `src/template.html`, `src/game.js`)
  - Removed `#respawnDummyBtn`.
  - Grounded `dummy_wreckage` onto floor shadow (`DUMMY_BASE_Y - 46`) and added visual `SCUFFED` (`<=75%`), `BATTERED` (`<=50%`), and `BY A THREAD` (`<=25%`) tilt/scuff/smoke/spark overlays on HD dummies.
- [x] **High-Quality `<video>` Background Support** (`src/game.js`, `src/template.html`, `src/styles.css`, `build.ps1`)
  - Upgraded `BackgroundStage` & `build.ps1` to support `<video autoplay loop muted playsinline poster="..._still.webp">` for `.mp4`/`.webm` loops in `assets/video/bg/` (`dist/assets/video/bg/`), keeping crisp `*_still.webp` fallback for offline `index.html` and Reduced Motion.

---

### Phase 3 — HD Art & Audio Asset Generation (COMPLETE)

- [x] **Option A Avatar & Trophy Unlockables Pack (Nano Banana 3)**
  - Kept the 6 Starter Heroes (`hero_01`–`hero_06`) as persistent identity; generated 30 cohesive `Hero × Boss Trophy` drawn variants (`6 heroes × 5 boss trophies × 5 poses = 150 sprites`) + 5-pose player & shop skin coverage (`230` total WebPs in `assets/webp/avatar/`).
  - Updated `src/avatar.js` (`WARDROBE_CATALOG`, `TROPHY_SKIN_MAP`, `resolveCharacterId()`, `getLayerPreviewURL()`) and `src/game.js` so Boss Trophies keep your Starter Hero's face & hair and match labels/descriptions 1:1 with art.
  - Canonical Facing: Every player avatar sprite (`_idle`, `_attack`, `_hit`, `_duress`, `_winning`) faces right.
- [x] **Mid-Battle Duress & Winning HD Portraits (All 20 Personas + Player Avatars)**
  - Generated bespoke HD `_duress.webp` (`hpPct <= 0.40`) and `_winning.webp` (leading HP by `>= 30%`) portraits for all 20 rivals (natively facing left, `80` WebPs in `assets/webp/customers/`) and all 6 starter heroes + 6 shop skins (facing right), wired in `src/fusion_renderer.js`, `src/personas.js`, `src/avatar.js`, and `src/battle.js`.
- [x] **Remaining SVG → HD WebP Replacements (`assets/webp/ui/`)**
  - Generated and wired `crit_striker_diamond.webp`, `ui_coin.webp`, and `ui_settings.webp` in `src/battle.js`, `src/template.html`, `src/styles.css`, and `src/game.js` (plus offline allowlists in `build.ps1` keeping `index.html < 15,000 KB` and updated gates in `verify.ps1`).
- [x] **Lock Approved SFX (`src/sfx.js`, `assets/audio/sfx/`)**
  - Integrated the 4 approved Phase 0.2 synth winners (`nav_pneumatic`, `brace_padded_iron`, `parry_socket_wrench`, `counter_keycap_brass`) and mastered + locked the approved CC0 Forge Ceremony SFX (`forge_fire_clanks`, `forge_anvil_clang`, `forge_tada` at `-27 LUFS`, `forge_tada_iconic` at `-25.5 LUFS`) synced with `playForgeAnimation()` (`1.66s` standard / `1.82s` special) in `src/game.js` and `src/sfx.js`.
