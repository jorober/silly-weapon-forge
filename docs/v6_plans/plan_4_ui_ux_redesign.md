# Plan 4: UI/UX Overhaul, Arena Redesign, Forge Preview & Decluttering

> **Covers User Items:** `#14` (Split Arena & Arsenal tabs), `#15` (Tap weapon icon to inspect everywhere), `#19` (Strip explanatory UI prose), `#22` (Show elements in Forge + output preview), `#23` (Visual Output Preview replacing Mutate slot), `#26` (Complete Battle/Arena screen redesign + interactive mockups), plus `#5` (UI frosted glass), `#7` (Large Victory portrait), `#24` (Old-tier navigation), and `#25` (Upsell strip layout).
>
> **Interactive Sandbox:** Open **[ui_mockups_interactive.html](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/v6_plans/ui_mockups_interactive.html)** to click through all 3 Arena concepts, the new Forge Output Preview, Tap-to-Inspect, and the enlarged Victory Screen!

---

## 1. Bible Alignment & Text-Declutter ("Unslop") Audit (`#19`)

- **Wave 0 Bible Sync:** Distill our locked UI patterns (Frosted Glass tokens, 5-tab nav, universal `🔍` tap-to-inspect, 4-stat grid w/ zero `SILLY`, `0–1` tappable trait chips, Layout A Swipeable Carousel, pure floating portrait, `≥44px` touch & typography floors) from the 70 KB [ui_cleanup_plan.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/ui_cleanup_plan.md) into a crisp **`docs/ui_and_ux_bible.md`**, and ensure all replacement micro-labels & trait tooltips obey **`docs/writing_and_comedy_bible.md`** (grounded, terse, plain ASCII).

**27 concrete text cuts** replacing explanatory prose and redundant labels with clean visual affordances across the whole game:

| Screen / Location | Current Verbose Copy | Clean Visual Replacement |
|---|---|---|
| **Forge (`#comboHint`)** [game.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L1373-L1391) | `"Pick 2 items"`, `"??? Mystery combo"`, `"▲ BOOST! Pair any item to supercharge"` | **Deleted.** Visual Output Preview Slot (`[Art]` or `???`) + element pill + cyan booster rim glow speak immediately. |
| **Pre-Battle (`#pbWagerNote`, `#pbRivalSide`)** [template.html](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/template.html#L420-L435) | `"Tap to inspect"`, `"Win pays back your ★10 stake + ★25 profit (1.5x)."`, `"Free match — or choose a wager above..."` | **Deleted.** Corner `🔍` pip on icons; single crisp readout **`★10 ➔ +★25`** + **`1.5x`** chip; Boss shows `[🛡 Safe]` `[🔓 T2]`. |
| **Live Battle (`#battleLogLine`, `#critWindowHint`, `.atb-track`)** [template.html](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/template.html#L596-L626) | `"Tap STRIKE in the gold zone!"`, `"GOLD CRIT · GREEN HIT"`, narration bar, and invisible 5px ATB slivers | **Deleted** narration & hint text (reclaims `40px`!). Replace 5px slivers with **1 shared `28px` Turn-Order Race Track** above `#battleCanvas` showing your & rival's icons racing toward `⚔`! |
| **QTE Deck & Minigames** [battle.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js#L1272-L1637) | `"BRACE / FREE · -20%"`, `"Remember the swipe order"`, `"Tap inside arc — 1 miss ends it!"` | **`🛡 BRACE ×3`**, **`✦ PARRY ×2`**, **`⚡ COUNTER ×1`**; minigame headers shrink to 1 word (**`WATCH` / `TRACE!`**, **`LISTEN` / `TAP!`**, **`BRACE`**) + progress pips. Delete `#minigameSub`. |
| **Victory / Defeat** [battle.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js#L2074-L2115) | `"+★65 profit (★85 returned)"`, `"Weapon returned safely. Try WATER weapons."` | Big **`+★65`** + `🏆 2W`; Defeat shows **`🛡 SAFE`** + **`WEAK TO [💧]`** + 1-tap **`FORGE 💧`**. |
| **Weapon Reveal, Inspector, Arsenal & Sell** [template.html](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/template.html#L491-L493), [L815](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/template.html#L815) | **`SILLY` stat tile & chip** + unexplained bare trait chips (`STICKY`, `BOUNCY`) | **Delete `SILLY` globally (`#18` LOCKED).** Show **`PWR \| DEF (HP) \| SPD \| CRIT`** + `ELEMENT` + **at most `1` tappable Trait chip** (`0–1` cap; tapping opens a clean 1-line explanation popover!). |
| **Customer / Shop / Dex / Settings** | Customer math sentences, `"Hold more weapons"`, `"140 HP · Clangs loudly. Weak to FIRE."`, `"??? (Locked Star Recipe)"`, 3-paragraph How-To-Play | Preference chips (**`♥ PWR` `✕ SOFT`**), 2-word gear tags (**`+1 Slot`**, **`Save KO`**), Dummy chips (**`140 HP` `▼🔥`**), Dex **`??? [T2]`** + `Bat + C...`, compact visual pills in Settings. |

---

## 2. 5-Tab Navigation & Universal Tap-to-Inspect (`#14`, `#15`)

### A. 5-Tab Bottom Nav (`FORGE | ARENA | ARSENAL | SHOP | DEX`)
- Deletes `#battleSubTabs` (`ARENA | ARSENAL`) completely and expands `.nav` to `grid-template-columns: repeat(5, 1fr);` (`75px` width/tab even on `375px` iPhone SE — well above `44px` minimum!).
- Moves the weapon count badge (`#navRackBadge`, e.g., `1/1` or `3/5`) onto **`ARSENAL`** (new Armory Crest SVG) so it no longer confuses players on `ARENA`.
- **`#screen-arsenal`** gets a dedicated clean layout: compact top Supply Strip (`[🛡] [✦] [⚡] [⚗ FUSE]`), visual weapon cards with 1-tap `EQUIP` / `INSPECT` / `MUTATE` / `SELL` (or `SCRAP` for `T0`), and a **Locked Next-Slot Card (`🔒 SLOT #2 · BUY ★250`)** at the end!

### B. Universal Weapon-Icon Inspect Contract (`#15`)
**Invariant:** *Every weapon thumbnail anywhere in the UI opens `#weaponInspectModal` on tap; `SWITCH` / `EQUIP` is ALWAYS a separate tap target.*
1. **Arena Equipped Bar (`#equippedFighterBar`):** Tapping weapon thumbnail + name opens Inspector (with subtle corner `🔍` pip); right-side **`SWITCH`** opens `#fighterPickerModal`.
2. **Quick Fighter Picker (`#fighterPickerModal`):** Fixes current single-button bug! Splits each `.fp-row` into `<button class="fp-inspect-btn">` (48×48 thumb → opens Inspector stacked at `z-index: 84`) and `<button class="fp-select-btn">` (row body + `EQUIP` → equips & closes).
3. **Pre-Battle Modal (`#preBattleModal`):** Fixes `#pbPlayerSide` bug! Tapping either `#pbPlayerSide` or `#pbRivalSide` thumbnail **always inspects**; `#pbSwitchFighterBtn` (`44px` hit target) is the exclusive switcher.
4. **Live Battle HUD (`#battleModal`):** Adds crisp inspect-ring & corner pip on both weapon icons; shows `⏸ PAUSED` badge inside Inspector and keeps ATB paused even if zooming artwork (`#artZoomModal` at `z-index: 86`).

---

## 3. Forge Upgrade: Item Elements, Visual Output Preview & 21-Tier Nav (`#22`, `#23`)

### A. Element Badges & Live Output Element (`#22`)
- Every Forge item card gets a crisp **`18×18px` color+icon element badge** (`💧🔥⚡▲🪵★` custom duotone SVGs, colorblind-safe) pinned bottom-right of the sprite area.
- Compact **Element Filter Row** `[ALL] [💧] [🔥] [⚡] [▲] [🪵] [★]` sits below Tier pills — also enabling 1-tap **`FORGE [💧]`** jumps straight from Arena!
- When two different non-Neutral items are slotted, Slot 1 shows a subtle **`1°`** priority marker and the `+` between slots becomes a tappable **`⇄` Swap button** so players can flip output element in 1 tap!

### B. Visual Output Preview Bench Replacing Mutate Slot (`#23`)
```text
┌────────────┐       ┌────────────┐       ┌──────────────────┐
│ [Slot 1]   │  + /  │ [Slot 2]   │   =   │ [OUTPUT PREVIEW] │
│ 💧 Hose    │   ⇄   │ ▲ Pan      │       │  [Thumb / ???]   │
│ ★12    1°  │       │ ★12        │       │  [💧 WATER]      │
└────────────┘       └────────────┘       └──────────────────┘
            [  FORGE · ★24  ]   [ 🎲 ]
```
- **Known Combo (`state.craftedCombos[key]`):** Displays the **actual weapon thumbnail** + rarity rim + element pill; **tapping opens Inspector** to preview stats (`PWR / DEF / SPD / CRIT`) before spending coins!
- **Undiscovered Combo:** Displays bold stylized **`???`** mystery emblem glowing in the predicted output element color + element pill (`💧 WATER`)!
- **Fuse Mode (once unlocked at T14):** `[Weapon 1] + [Weapon 2] = [Chimera Preview]` showing dual elements + `GEN I/II`.

### C. Mutate Relocation — Option A LOCKED (`#23`)
- **LOCKED Placement:** **`🧪 MUTATE`** lives as a dedicated action button inside:
  1. **Arsenal weapon cards** (`#screen-arsenal`),
  2. **Universal Weapon Inspector** (`#weaponInspectModal` for owned weapons), and
  3. **Post-Forge Weapon Reveal modal** (`#weaponModal` `#phaseTest`).
- **Benefits:** Keeps the Forge Anvil cleanly focused (`[Slot 1] + [Slot 2] = [Output Preview / ???]`), lets players inspect weapon stats & Star status *before* paying mutation coins, and supports mutating Fusions or re-infusing favorite weapons later!

### D. Scaling Navigation Cleanly to 21 Tiers (`T0..T20`)
- **Forge & Dex:** Sticky `[ALL]` + **horizontal snap-scrolling Tier Pill Rail** (`T0..maxUnlocked` only, never floods early game).
- **Shop & Arena:** Compact **Tier Stepper `[ ◀ ] T4 · Breakfast Brawl ▾ [ ▶ ]`** where tapping center opens a 4-column **Era Jump Grid (`T0..T20`)** showing ownership/clear stamps!

---

## 4. Arena Screen Complete Redesign — Layout A LOCKED (`#24`, `#26`)

**LOCKED Concept: Layout A — *Duel Stage Carousel* (`~575px` tall on `390×844`; `~512px` compact on `375×667` iPhone SE — zero vertical scroll needed above the fold!)**

### Anatomy & Synchronized Swipe Interactivity
1. **Top Secondary Tier Bar (`36px`, Item `#24`):** Compact `< T4 · BREAKFAST BRAWL >` stepper (tap center to open compact `T1–T20` jump popover with `✓` stamps) + subtle `↻ ★20` reroll chip.
2. **Pinned Equipped Weapon Strip (`64px`, Item `#14` & `#15`):** Active weapon thumbnail (`🔍` corner pip → tap to inspect!) + Element & PWR + live **`▲ 1.5x SUPER` / `▼ 0.75x WEAK`** pill dynamically matched against the currently focused opponent + right-side **`SWITCH`** button.
3. **Swipeable Hero Fight Poster (`~350px`):**
   - Full **horizontal touch swipe** (`pointerdown`/`scroll-snap`) to flick left/right through opponents (previous defeated rivals on the left, next opponent centered by default, Tier Gate Boss on the right!), with subtle peeking card edges + `‹ / ›` arrows as visual affordances.
   - **Auto-Focus Newly Unlocked Rival (Fixes [game.js:3362](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L3362) Reset Bug):** Returning to Arena after beating Rung 1 automatically centers the carousel on the **exact** Rung 2 opponent announced in `"NEXT RIVAL UNLOCKED"` (persisted in `state.tierRivals[tier]`, never randomly overwritten!).
   - Displays big crisp Opponent Portrait, Name, Rank pill, Payout (`+★62`), tappable Enemy Weapon (`🔍`), **Weakness + Smart 1-Tap Counter Bar** (`WEAK TO [💧]` → `✓ COUNTER READY` / `EQUIP 💧` / `FORGE 💧`), and dominant red **`FIGHT!`** CTA.
4. **Synchronized Swipeable Bottom Rung Carousel (`~94px`):**
   - Horizontal scrollable/swipeable snap-carousel (`overflow-x: auto; scroll-snap-type: x proximity`) holding compact opponent pills (`✓ R1`, `◉ R2`, `👑 T4 BOSS [🔥 弱💧]`, plus any optional roaming boss/rivals!).
   - **Two-way sync:** Swiping or tapping any pill in the bottom carousel smoothly slides the main Fight Poster to that opponent; swiping the main Fight Poster smoothly scrolls and centers the matching pill in the bottom carousel!
   - Keeps the upcoming **Tier Gate Boss** (element, weakness, unlock badge) immediately visible above the fold for forward planning.
- **Landscape (`844×390`):** Left `40%` = Tier bar + Equipped strip + scrollable Rung/Boss carousel; Right `60%` = Swipeable Hero Fight Poster + `FIGHT!`.

> **Test the live swipeable Layout A Duel Stage Carousel + synchronized bottom carousel in [ui_mockups_interactive.html](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/v6_plans/ui_mockups_interactive.html)!**

---

## 5. Victory Portrait, Single-Buy Upsell Strip & Frosted Glass Surfaces (`#5`, `#7`, `#25`)
- **Enlarged Victory Portrait (LOCKED Pure Floating Cutout):** `.b-res-portrait-stage` grows from `96px` → **`clamp(148px, 42vw, 188px)`** (`172px` on 390px phone), floating as a **pure transparent cutout** (zero box or medallion ring) directly over the spinning golden `.b-res-sunburst`.
- **Contextual Single-Use Supply Upsell Strip (LOCKED Singles Only):** Compact inline frosted row above `CONTINUE` showing up to 2 relevant **1-tap single-buy** pills (`[🛡 ★45]`, `[🛡 Brace ★17]`, `[✦ Parry ★26]`, `[⚡ Counter ★40]` — tap repeatedly to buy multiple: 3 taps = 3 kits, no discounted packs). Purchases in-place while `victory_01` keeps looping!
- **Frosted Glass Transparency (`#5` UI-side):** Lower `.px-box` / `.item-card` / `.rival-card` / `.supply-card` / `.dex-row` opacity from `0.87–0.96` → **`0.60–0.72` + `blur(10px)`**; convert opaque hex `.nav`, `.slot`, `.dummy-shop-card`, `.upgrade-card`, `.rival-gate-boss`, `.modal`, and `.customer-card` to frosted glass wells (`--glass-well: rgba(14,12,24,0.54)`), lighten mid `.atmo-scrim` bands (`0.12–0.24`), and raise `--muted` text to `#bcc3db` for `>= 5.2:1` WCAG AA contrast!

---

## 6. Locked Decisions & Remaining Open Choices
- ✅ **Arena Layout (`#26`) — LOCKED:** **Layout A (*Duel Stage Carousel*)** with swipeable main Fight Poster + synchronized swipeable/scrollable bottom rung carousel.
- ✅ **Mutate Relocation (`#23`) — LOCKED:** **Option A** (`🧪 MUTATE` on Arsenal cards, Weapon Inspector, and Post-Forge reveal).
- ✅ **Stat Grid, `0–1` Trait Cap, Tap-to-Explain & Race-Track ATB (`#18`) — LOCKED:** Clean **4-column combat grid (`PWR | DEF (HP) | SPD | CRIT`)** + `ELEMENT` + **max `1` tappable Trait chip** (1-line popover on tap); `SILLY` removed from all UI; shared **Turn-Order Race Track** replaces hidden 5px ATB slivers in battle.
- ✅ **Victory Portrait (`#7`) & Upsell Format (`#25`) — LOCKED:** Pure floating transparent cutout over sunburst + single-use 1-tap upsell pills.

### Remaining Optional Tuning Knob
1. **21-Tier Nav Pattern:** Approve **Scrollable Pills** (Forge/Dex) + **Compact Stepper + Jump Grid** (Shop/Arena)?
