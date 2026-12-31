# Silly Weapon Forge — UI & UX Bible (v6)

> **Status:** Canonical design system, layout architecture, interaction invariants, and accessibility floors for Silly Weapon Forge v6.
>
> **Distilled From:** [ui_cleanup_plan.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/ui_cleanup_plan.md) (baseline mobile audit) + [plan_4_ui_ux_redesign.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/v6_plans/plan_4_ui_ux_redesign.md)
> **Interactive Sandbox:** [ui_mockups_interactive.html](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/v6_plans/ui_mockups_interactive.html)
> **Copy Standards:** [writing_and_comedy_bible.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/writing_and_comedy_bible.md)

---

## 1. Mobile-First Floors, Accessibility & Z-Index Contract

### Target Viewports
| Viewport | Role | Key Fold / Layout Guarantee |
| :--- | :--- | :--- |
| **`390×844`** | Primary modern phone | Zero scroll needed on Arena (Layout A) & Forge above `.nav` |
| **`375×667`** | Short phone fold check | `#forgeBtn` clears `.nav` by `>= 8px`; first rival CTA visible above fold |
| **`844×390`** | Landscape phone | Arena splits 40% left (Tier + Equipped + Rung carousel) / 60% right (Hero Poster + `FIGHT!`) |
| **`1280×720`** | Desktop preview | Centered shell (`max-width: 480px` portrait / responsive battle stage), zero overflow |

### Touch, Typography & Contrast Floors
- **Typography Pairing (v6.3 LOCKED):** Display headlines use **`SwfDisplay` (Lilita One)** paired with bundled **`Nunito`** for all UI body copy, stat chips, prices, records, and popovers (replacing generic system `Segoe UI`).
- **Touch Targets:** **100%** of buttons, icon pills, search inputs, and slider wrappers measure **`>= 44×44px`** (primary CTAs **`52–58px`**).
- **Typography Floor:** **Zero `font-size: 11px` declarations** in `src/styles.css`.
  - Micro-badges / element chips: `>= 12px`
  - Body text / quotes / labels: `>= 13–14px`
  - Titles / stat values / coin readouts: `>= 16px` with `font-variant-numeric: tabular-nums`
- **WCAG AA Contrast:** `--muted` lifted from `#a6adc4` → **`#bcc3db`** (`>= 5.2:1` over frosted glass panels).
- **Safe Areas & Focus:** Preserve `env(safe-area-inset-top/bottom)` and `:focus-visible` outlines.
- **Reduced Motion:** Honor both `@media (prefers-reduced-motion: reduce)` and in-game *Reduce Shake & Flash* toggle (details in `docs/audio_and_feel_bible.md`).

### Visual-First, Zero-Redundancy & Intuitive Discovery Rule (v6.3 LOCKED)
> **Show, don't instruct.** Players discover intuitive controls and playful interactions naturally through clean visual affordances — never clutter screens with helper captions or redundant copy.
- **Zero Micro-Instructions:** Never add explanatory captions like *"Tap anywhere here"*, *"Tap to re-slice"*, *"1 tap = +1 kit"*, *"Tap row to inspect"*, *"Tap any badge"*, or *"Traits hidden until forged"*.
- **Zero Redundant Copy:** Never pair coin visuals with *"SPEND COINS"* (`QUICK RESTOCK`, not `QUICK RESTOCK · SPEND COINS`), and never stamp redundant `EGG`/`FAIL` pills inside the `SECRETS`/`BACKFIRES` tabs.
- **Intuitive Easter Eggs Stay Silent:** Delightful secondary touches (e.g., tapping a dynamically shattered weapon on the Result screen to re-slice its shards, or tapping anywhere inside `#minigameDeck` during Brace) work immediately with zero instructional callouts.
- **Explicit Metric Labels Only:** Reserve short text strictly for clear, unambiguous data labels (`Weapons Forged`, `Weapons Sold`, `Best Sale ★`, `Total ★ Earned`, `Tier 1`, `Craft cost: ★6`) and plain-English combat feedback (`Turn Bar`, `Pushed Back`, `Slowed ×2`).

### Z-Index Layer Contract
| Layer | `z-index` | Elements |
| :--- | :---: | :--- |
| Sticky Top HUD | `20` | `.hud` (Avatar + Rank, Coin pill, `⚙` Settings) |
| Bottom Navigation | `25` | `.nav` (5-tab grid) |
| Standard Modals | `70` | Reveal, Sell, Mutation, Save Slots, Settings, Reset, Stepped Rewards |
| Pre-Battle & Picker | `80` | `#preBattleModal`, `#fighterPickerModal` |
| Universal Inspector | `84` | `#weaponInspectModal` (pauses live battle ATB) |
| Artwork Zoom | `86` | `#artZoomModal` (keeps live battle paused) |
| Victory Coin Pill | `97` | `#coinPill` elevated cleanly during coin-flight deposit |
| FIFO Toast Queue | `99` | Sequential non-overlapping toasts (suppressed during Stepped Rewards) |

---

## 2. Frosted Glass Surface Tokens & Color Semantics

Living animated scene backdrops remain clearly visible behind translucent UI cards rather than opaque dark walls:

```css
/* Core v6 Frosted Glass Tokens */
--glass-card-top: rgba(30, 27, 46, 0.62);
--glass-card-bot: rgba(18, 16, 30, 0.72);
--glass-well:     rgba(14, 12, 24, 0.54);
--glass-border:   rgba(255, 255, 255, 0.16);
--glass-blur:     blur(10px);
--muted:          #bcc3db; /* >= 5.2:1 AA contrast */
```
- **Frosted Cards (`0.60–0.72` + `blur(10px)`):** `.px-box`, `.item-card`, `.rival-card`, `.supply-card`, `.dex-row`.
- **Frosted Wells (`--glass-well`):** Convert opaque hex `.nav`, `.slot`, `.dummy-shop-card`, `.upgrade-card`, `.rival-gate-boss`, `.modal`, and `.customer-card`.
- **Lighter Scrims:** Mid `.atmo-scrim` gradient bands drop to `0.12–0.24` opacity.
- **Transparent Thumbnail Wells:** Remove solid hex background boxes across all 17 thumbnail selectors; use `background: transparent` (or subtle `rgba(14,12,24,0.22)`) + `filter: drop-shadow(0 4px 6px rgba(0,0,0,0.52))`.
- **Semantic CTA Palette (Consistent Everywhere):**
  - **Gold:** Primary constructive / purchase (`BUY`, `FORGE`, `CONTINUE` / `PLAY`)
  - **Red:** Combat launch / irreversible danger (`FIGHT!`, `RESET ALL`)
  - **Cyan:** Equip / switch / inspect utility (`EQUIP`, `SWITCH`, secondary nav accent)
  - **Green:** Profit / completed gate requirement **ONLY** (`SELL · ★X`, `req-ok` when met)
  - **Ghost:** Dismiss / back / secondary / unaffordable buttons

---

## 3. Global Shell, Main Menu & 5-Tab Navigation

### Top HUD (`52–56px` Sticky)
- Left: **Player Avatar badge (`40×40`, tap opens Wardrobe)** + **Rank label** (`Rank 2 · Tape Apprentice`; drop redundant permanent game title).
- Right: **`#coinPill`** + single **`⚙` Settings button** (move `BGM`, `SFX`, and `?` out of the persistent header).

### Streamlined Main Menu (1 Unmistakable Primary CTA)
- **Empty save:** Logo + **`PLAY`** (auto-creates Slot 1) + quiet `Settings` link.
- **Existing save:** Logo + active **Player Avatar (`76×76`)** + **`CONTINUE`** (with `Rank · Tier · ★Coins` summary) + subtle ghost buttons **`Save Slots (N/3)`** and **`Settings`**.

### 5-Tab Bottom Navigation (LOCKED)
`grid-template-columns: repeat(5, 1fr);` (`75px`/tab on `375px` — comfortably exceeds `44px` floor):
**`FORGE | ARENA | ARSENAL | SHOP | DEX`**
- Delete `#battleSubTabs` (`ARENA | ARSENAL`).
- Move `#navRackBadge` (e.g., `1/1`, `3/5`) onto **`ARSENAL`** (Armory Crest SVG) so it never confuses players on `ARENA`.

---

## 4. Universal Tap-to-Inspect (`🔍`) & 4-Stat / `0–1` Trait Contract

### Universal Inspect Invariant
> **Every weapon thumbnail anywhere in the UI opens `#weaponInspectModal` on tap.** `SWITCH` / `EQUIP` is ALWAYS a separate tap target.

| Surface | Tap Weapon Icon / Name | Separate Equip / Switch Action |
| :--- | :--- | :--- |
| **Arena Equipped Bar (`#equippedFighterBar`)** | Opens Inspector (`🔍` corner pip) | Right-side **`SWITCH`** button → `#fighterPickerModal` |
| **Quick Fighter Picker (`#fighterPickerModal`)** | `<button class="fp-inspect-btn">` (`48×48` thumb → Inspector at `z-index: 84`) | `<button class="fp-select-btn">` (row body + `EQUIP` → closes picker) |
| **Pre-Battle Modal (`#preBattleModal`)** | Both `#pbPlayerSide` and `#pbRivalSide` icons **always inspect** | `#pbSwitchFighterBtn` (`44px` hit target) exclusively switches |
| **Live Battle HUD (`#battleModal`)** | Inspect ring + `🔍` pip on both weapon icons; shows `⏸ PAUSED` in Inspector | ATB remains paused even while viewing `#artZoomModal` (`z-index: 86`) |
| **Forge Output Preview** | Known combos (`state.craftedCombos[key]`) tap to inspect full stats | `⇄` Swap button flips Slot 1 element priority |

### 4-Stat Combat Grid & `0–1` Trait Cap (LOCKED — `SILLY` Retired!)
Every weapon surface (Reveal, Inspector, Arsenal, Sell chips) displays **strictly**:
- **4 Honest Combat Stats:** **`PWR` | `DEF (HP)` | `SPD` | `CRIT`**
- **`ELEMENT`** (`WATER`, `FIRE`, `ELECTRIC`, `METAL`, `WOOD`, `NEUTRAL` — colorblind-safe duotone SVG badge)
- **`0–1` Physical Trait Chip** (Slot 1 wins ties). Tapping any trait pill opens a crisp, auto-dismissing 1-line micro-popover using `docs/writing_and_comedy_bible.md` §6 text.
- **`SILLY` is retired from all UI surfaces.**

---

## 5. Screen-by-Screen Specifications

### 5.1 Forge (`#screen-forge`)
- **Element Badges:** Every item card displays an `18×18px` colorblind-safe duotone SVG element badge pinned bottom-right.
- **Filter Controls:** Horizontal snap-scrolling **Tier Pill Rail** (`[ALL]` + `T0..maxUnlocked` only; hide entire row if only starting tier unlocked) + compact **Element Filter Row** (`[ALL] [💧] [🔥] [⚡] [▲] [🪵] [★]`) supporting 1-tap `FORGE [💧]` jumps from Arena/Defeat.
- **Visual Output Preview Bench (Replaces Mutate Slot):**
  `[Slot 1 (1°)]  + / ⇄  [Slot 2]  =  [Output Preview / ???]`
  - Known combo: live thumbnail + rarity rim + element pill (tappable to inspect).
  - Undiscovered combo: bold **`???`** emblem glowing in predicted output element color.
  - Fuse mode (once unlocked at T14): `[Weapon 1] + [Weapon 2] = [Chimera Preview]` showing dual elements + `GEN I/II`; header shows `N/M weapons` (not items). Pre-unlock tab displays **`🔒 FUSE · T14`**.
- **Mutate Relocation (Option A — LOCKED):** `🧪 MUTATE` moves off the Forge Anvil into **Arsenal cards**, **Universal Weapon Inspector**, and **Post-Forge Reveal modal**.
- **Compact Sticky Dock:** Delete redundant `#costBar` and per-slot `FREE` labels; put total fee right on `#forgeBtn` (`FORGE · FREE` / `FORGE · ★15`). When Arsenal is full (`1/1` etc.), consolidate into 1 clean footer notice (`Arsenal full · 1/1`) with direct **`+1 SLOT · ★{cost}`** / **`OPEN ARSENAL`** / **`FUSE`** actions so `#forgeBtn` stays 100% clear of `.nav` on `375×667`.

### 5.2 Arena (`#screen-arena` — LOCKED Layout A: *Duel Stage Carousel*)
Fits above the fold without vertical scroll (`~575px` on `390×844`, `~512px` on `375×667`):
1. **Top Tier Stepper (`36px`):** `< T4 · BREAKFAST BRAWL >` (tap center → 4-col **`T1–T20` Era Jump Grid** with `✓` stamps) + subtle `↻ ★20` reroll chip.
2. **Pinned Equipped Weapon Strip (`64px`):** Active weapon thumb (`🔍` pip) + Element & PWR + live **`▲ 1.5x SUPER` / `▼ 0.75x WEAK`** badge matched against the focused opponent + **`SWITCH`** button.
3. **Swipeable Hero Fight Poster (`~350px`):** Horizontal touch-swipe (`pointerdown` / `scroll-snap`) with peeking card edges + `‹ / ›` arrows. Auto-focuses the **exact** newly unlocked persisted rival (`state.tierRivals[tier]`). Shows large transparent opponent portrait, unbroken Name, Rank pill, Payout (`+★62`), tappable Enemy Weapon (`🔍`), **Weakness + Smart 1-Tap Counter (`✓ COUNTER READY` / `EQUIP 💧` / `FORGE 💧`)**, and dominant red **`FIGHT!`**.
4. **Synchronized Swipeable Bottom Rung Carousel (`~94px`):** Two-way synced snap-scroll pills (`✓ R1`, `◉ R2`, `👑 T4 BOSS [🔥 弱💧]`) keeping the upcoming Gate Boss visible above the fold.
5. **Landscape (`844×390`):** Left `40%` (Tier Bar + Equipped Strip + Rung Carousel) / Right `60%` (Swipeable Fight Poster + `FIGHT!`).

### 5.3 Pre-Battle Modal & Live Battle (`#preBattleModal`, `#battleModal`)
- **Pre-Battle Sheet:** Player (`🔍`) `VS` Rival (`🔍`), `#pbSwitchFighterBtn` (`44px`), single crisp payout readout **`★10 ➔ +★25`** + **`1.5x`** chip (Boss shows `[🛡 Safe]` `[🔓 T2]`), named wager pills (`Free/Low | Standard | Bold | Max`), 1-tap Shield attach toggle, and dominant **`FIGHT!`**.
- **Shared Turn-Order Race Track (`28px`):** Mounted directly above `#battleCanvas` replacing the hidden 5px `.atb-track` slivers. Cyan player icon and crimson rival icon visibly race left→right toward `⚔` (showing `SPEED`, `STICKY` goo, `LOUD` boost, `Frost`, and Heavy `STAGGER` knockback with zero text).
- **Decluttered Combat Chrome:** Delete `#battleLogLine` and `#critWindowHint` (reclaiming `40px`). Mount weapon element badge on/under portrait icon so full weapon names fit cleanly. Wrap speech bubbles cleanly (`<= 48` chars, 3 short lines).
- **HD Crit Gauge & QTE Deck:** Gunmetal-iron trim + `<canvas id="critGaugeCanvas">`. Defense buttons read **`🛡 BRACE ×3`**, **`✦ PARRY ×2`**, **`⚡ COUNTER ×1`**, plus slim **`TAKE HIT`** quick-skip when kits remain (auto-skip `0.55s` `"INCOMING!"` flash when all kits = `0`). Minigame headers shrink to 1 word (`WATCH`/`TRACE!`, `LISTEN`/`TAP!`, `BRACE`) + progress pips; delete `#minigameSub`.
- **Exit Safety:** Hide `EXIT` immediately in `DONE` state; require confirm tap before forfeiting a wagered match.

### 5.4 Victory, Pure Floating Portrait, Upsells & Stepped Unlocks
- **Victory Portrait (LOCKED):** `.b-res-portrait-stage` enlarged to **`clamp(148px, 42vw, 188px)`**, pure **transparent floating cutout** directly over the spinning golden `.b-res-sunburst` (zero box/ring).
- **Single-Use Contextual Upsell Strip (LOCKED Singles Only):** Max **2** compact frosted 1-tap pills above `CONTINUE` (1 tap = 1 kit, 3 taps = 3 kits; no multi-pack discounts): `[🛡 ★45]`, `[🛡 Brace ★17]`, `[✦ Parry ★26]`, `[⚡ Counter ★40]`. Buys in place while `victory_01` loops continuously.
- **Stepped Reward Reveal Modal (`#rewardRevealModal`):** Multi-unlock milestones step **1 beat per card** with `1/N` dots and **`NEXT`** / **`DONE`** (1. Outcome + Payout → 2. Tier Unlocked w/ 3 item previews → 3. New Mutation emblem + plain power → 4. Bonus Gear / Trophy Cosmetics). Competing toasts are deferred/suppressed while active; `showToast()` runs as a FIFO queue.
- **Defeat Card:** Crisp **`🛡 SAFE`** (or shattered state) + **`WEAK TO [💧]`** + 1-tap **`FORGE 💧`**.

### 5.5 Arsenal, Shop, Dex & Settings
- **Arsenal (`#screen-arsenal`):** Compact top Supply Strip (`[🛡] [✦] [⚡] [⚗ FUSE]`), weapon cards with 1-tap `EQUIP` / `INSPECT` / `MUTATE` / `SELL` (or **`SCRAP (FREE)`** for T0), and a **Locked Next-Slot Card (`🔒 SLOT #2 · BUY ★250`)**.
- **Shop (`#screen-shop`):** Sub-tabs (`SUPPLIES | GEAR | WARDROBE`). Stepper + 4-col Jump Grid for `T1–T20` (`🔒 T#` replacing `T#*`). Sort **Unowned first (affordable → unaffordable), Owned last**; default to highest unlocked tier with buyable items. Uniform gold `BUY` button color (green `req-ok` strictly when requirement met). Aligned `.dummy-shop-head` flex layout + dummy chips (`140 HP` `▼🔥`). `SHOP > GEAR` sells single-use kits (anchored to `maxUnlockedTier`), Arsenal slots, Precision Tools, Consumable Boosters, and Master Fusion License (`T14`, `★8,500`).
- **Dex (`#screen-dex`):** Compact 2-row header (`#dexSearch` `44px` tall, unified active accent). Sub-tabs: **`RECIPES | OPPONENTS | RECORDS`**.
  - `RECIPES`: `STARS | EGGS | BLUNDERS` + snap-scroll Tier Pill Rail (`??? [T2]`).
  - `OPPONENTS`: 3-column collectible card grid grouped by Biome Era (`T1–4`..`T17–20`), silhouette until met, gold `"KO'd"` stamp on win, detail modal w/ `180×180` transparent `NORMAL ↔ DEFEATED` toggle, clickable signature weapon, record, bio, and unlocked quotes.
  - `RECORDS`: Hosts **Hall of Fame** (moved out of Battle), career stats, **`TOTAL EARNED`** (renamed from `TOTAL SALES`), and mastery badges.
- **Settings:** Top-left **`← BACK`**, `44px` slider hit areas, audio/haptics/motion toggles, **`Battle Cut-Ins: FULL | COMPACT | OFF`**, Save Slots summary, and **1 single `KEEP SAVE` + `RESET ALL`** button pair inside `#resetModal`.

---

## 6. Automated UI & Unslop Exit Criteria
1. **27 text cuts complete** per `plan_4_ui_ux_redesign.md` §1 (zero `SILLY` UI references, zero leaked math strings, zero duplicate warnings).
2. `verify_transparency.mjs` passes zero opaque thumbnail backgrounds across all 17 CSS selectors.
3. Playwright check at `390×844` and `375×667`: `#rivalBoard` / Fight Poster & `FIGHT!` above fold, `#forgeBtn` `>= 8px` above `.nav`, zero clipped rival names/taunts, `0` controls `< 44px`, `0` CSS rules at `font-size: 11px`, and `0` overlapping unlock toasts.
