# Silly Weapon Forge — Mobile UI/UX Playthrough Audit & Cleanup Plan

**Audit Scope:** Read-only mobile playthrough audit of [index.html](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/index.html) (source in [src/template.html](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/template.html), [src/game.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js), [src/battle.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js), [src/styles.css](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/styles.css)). No game code was edited.  
**Test Devices:** Modern phone `390×844` (`deviceScaleFactor: 2`, `hasTouch: true`, 28 states) + short phone `375×667` (10 fold-sensitive states).  
**Runtime Health:** 38 screenshots captured, **0 console errors**, **0 page errors**, **0 failed requests**, **0 horizontal overflows**.  
**Evidence Folder:** [playtest/ui-audit-run/](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/) ([audit-metrics.json](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/audit-metrics.json)).

---

## Executive Summary

The core crafting-and-battle loop has real charm (strong HD cartoon weapon/character art, snappy touch targets, responsive combat minigames), **but the interface currently behaves like a desktop dashboard compressed onto a phone**:

1. **Structural fold failures (P0):**
   - Tapping **BATTLE** lands on a 640px-tall Arsenal management panel; the **first opponent card starts at `y=924`** (`80px` below the fold on `390×844`) and **`y=974`** (`307px` below the fold on `375×667`). The first fight button is buried at `y=1065` / `y=1115`.
   - On `375×667` (iPhone SE / compact Android), the primary **`FORGE WEAPON!`** button (`y=604..656`) is **physically covered by the fixed bottom nav bar (`y=607..667`)** without scrolling.
2. **Broken mental models & naming (P0):**
   - Global wager toggle (`SAFE | STD | BOLD | MAX`) floats above all rivals with no label or coin amounts, and renames rival battle buttons to **`STAKE ★4`** / **`STAKE ★11`** instead of **`BATTLE`**.
   - Internal jargon leaks onto live screens: `ATB`, `2 LEFT · 2 STK`, `STD`, `T3*`, `Rack` vs `Arsenal` (used interchangeably on the same screen), and `TOTAL SALES` counting battle winnings.
3. **Celebration & modal overload (P0):**
   - Beating a Gate Boss dumps **4 unlocks** into one pipe-delimited text strip (`TIER 2 UNLOCKED · MUTATION: SLIME GOOP · +2 PARRY · +1 COUNTER`) inside the cramped battle canvas modal, while synchronous `showToast()` calls overwrite `"TIER 2 UNLOCKED FREE!"` in 0ms and paint the surviving toast **over the boss title badge** on `375×667`.
   - The Weapon Reveal modal stacks 6 buttons in 4 competing bright colors (`WHACK`, `RESET`, `SWAP`, `SELL`, `BATTLE`, `KEEP`) plus 5+ badges, 4 equal stat tiles, a matchup bar, and a duplicated dummy label.
4. **Chronic micro-typography & visual noise (P1):**
   - **66 CSS rules use `font-size: 11px`** and **55 use `font-size: 12px`** (~75% of all typography declarations) because screens pack too many pills, descriptions, and redundant labels into tiny boxes.
   - Permanent top HUD devotes ~45% of its width to 3 utility buttons (`BGM`, `SFX`, `?`) on every screen, even inside Settings where `Music (BGM)` and `Sound Effects (SFX)` appear again.

---

## 1. Known Issues (From Your Notes — Verified With Evidence)

| # | Your Concern | Verified Reality (Screenshots & Metrics) | Root Cause & Target Fix |
|---|---|---|---|
| **K1** | **Battle / Rack merge hides battles below the fold** | [10-battle-top-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/10-battle-top-390x844.png), [34-375x667-battle-top.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/34-375x667-battle-top.png)<br>`#rivalBoard` starts at **`y=924`** (`390×844`) and **`y=974`** (`375×667`). First `.rival-fight-btn` is at **`y=1065` / `y=1115`**. Clicking **`BATTLE`** from Weapon Reveal also drops you at `y=0` with zero opponents visible. | `#screen-battle` stacks Gear Strip (`66–116px`) + Fighter Strip (`175px`) + Spotlight Card (`295px`) *above* Opponents. **Fix:** Lead with **Opponents** above the fold behind a clean 2-tab switch (`ARENA` \| `ARSENAL`) or a single compact `56px` equipped-fighter bar (`[Icon] Ink-Slugger Bat · WOOD · 73 PWR  [Change]`) at the top of Arena, moving full weapon management (`Sell`, `Dummy`, `Shield`, `Fuse`) to the `ARSENAL` sub-tab. |
| **K2** | **Battle CTA called `STAKE` / wager flow is confusing** | [11-battle-scrolled-rivals-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/11-battle-scrolled-rivals-390x844.png), [35-375x667-battle-rivals.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/35-375x667-battle-rivals.png)<br>`#battleWagerBar` shows cryptic `SAFE \| STD \| BOLD \| MAX` with no heading or amounts; rival CTA becomes `STAKE ★4` ([game.js:2147](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L2147)). | Wager tier is a global pre-filter instead of a per-match decision. **Fix:** Remove `#battleWagerBar` from the Opponent list. Every unlocked rival card gets one clear CTA: **`BATTLE`**. Tapping **`BATTLE`** opens a focused **Pre-Battle Matchup & Wager Sheet** showing Fighter vs Rival (with swap fighter option + Shield toggle), a clear **Set Wager** selector (`Free/Low` / `Standard` / `Bold` / `Max` showing exact `Stake ★X → Win +★Y`), and one dominant **`FIGHT!`** button. |
| **K3** | **Boss victory dumps multiple unlocks at once** | [18-boss-victory-multi-unlock-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/18-boss-victory-multi-unlock-390x844.png), [37-375x667-boss-victory.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/37-375x667-boss-victory.png)<br>All 4 rewards are jammed into one text banner (`TIER 2 UNLOCKED · MUTATION: SLIME GOOP · +2 PARRY · +1 COUNTER`) beneath the still-visible battle HUD, canvas, stale combat log, and duplicated crying portrait — while a toast covers the title on `375×667` and overwrites the Tier 2 toast. | `finishBattle()` ([battle.js:2000-2022](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js#L2000-L2022)) joins unlocks with ` · ` into `#bUnlockBanner` while leaving the battle arena DOM mounted. **Fix:** Build a reusable **Stepped Reward Reveal Modal** (`1 / N` progress dots, centered artwork/icon, title, 1-line description, single primary **`NEXT`** button, **`DONE`** on final card): Beat 1 = Victory + Coins → Beat 2 = Tier N Unlocked (preview of 3 new items) → Beat 3 = New Mutation (icon + plain-English power) → Beat 4 = Bonus Gear (`+2 Parry, +1 Counter`). |
| **K4** | **Too much text, data noise, and competing CTAs per screen** | [06-weapon-reveal-star-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/06-weapon-reveal-star-390x844.png) (6 buttons in 4 bright colors, 74 words, 5 badges, 15 tiny-text styles), [10-battle-top-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/10-battle-top-390x844.png) (209 words, 14 visible buttons), [25-dex-stars-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/25-dex-stars-390x844.png) (280px of 4 stacked filter rows). | Screens violate Hick's Law, Nielsen #8 (Aesthetic & Minimalist Design), and `unslop-ui` rules `U3`, `U4`, `U5`, `U6`, `U14`, `U23`. Every screen-by-screen plan below includes an explicit **Cut List** and **Visual Hierarchy** spec. |

---

## 2. Newly Discovered Issues (Not Mentioned in Your Notes)

These surfaced directly from the live `390×844` and `375×667` playthroughs and DOM/CSS measurements:

| Sev | ID | Screen(s) | Discovery & Evidence |
|---|---|---|---|
| **P0** | **N1** | **Forge (`375×667`)** | **Primary `FORGE WEAPON!` button is obscured by the bottom nav bar on short phones.** In [31-375x667-forge.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/31-375x667-forge.png), `#forgeBtn` renders at `y=604..656` directly underneath `.nav` (`y=607..667`). The Forge Anvil dock is `251px` tall because it packs 5 stacked rows (header + craving chip + slots + cost bar + action row). |
| **P0** | **N2** | **Boss Victory / Global Toast** | **Synchronous toast collision deletes unlock notifications and obscures modals.** `showToast()` ([game.js:544](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L544)) overwrites a single `#toast` node, so beating a Gate Boss fires `"TIER 2 UNLOCKED FREE!"` and `"MUTATION UNLOCKED: Slime Goop!"` in the same tick — erasing Tier 2 instantly, while the surviving toast overlaps the modal header at `375×667` ([37-375x667-boss-victory.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/37-375x667-boss-victory.png)). |
| **P1** | **N3** | **Main Menu (Empty & Populated)** | **Duplicate primary CTAs (4× `NEW GAME` or 2× `RESUME`).** On fresh launch ([01-main-menu-empty-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/01-main-menu-empty-390x844.png)), there is one giant gold `NEW GAME` button AND three bright cyan `NEW GAME` slot buttons. When populated ([29-main-menu-populated-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/29-main-menu-populated-390x844.png)), there are **two giant gold `RESUME` buttons** stacked vertically right above two cyan `NEW GAME` buttons. |
| **P1** | **N4** | **Global Top HUD** | **`BGM`, `SFX`, and `?` buttons eat ~45% of the persistent top bar on every screen.** Audio toggles are set-and-forget settings, not core-loop actions — and `?` opens **Settings** (70% settings, 30% how-to-play) while still showing `BGM` and `SFX` in the header right above the Music & SFX settings rows ([27-settings-info-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/27-settings-info-390x844.png)). |
| **P1** | **N5** | **Battle Rivals & Active Battle** | **Critical text truncation mid-word.** Rival names clip on cards: **`Ninj...`** (`41px`), **`Collector ...`**, **`Princi...`** ([11-battle-scrolled-rivals-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/11-battle-scrolled-rivals-390x844.png), [12-battle-scrolled-boss-hof-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/12-battle-scrolled-boss-hof-390x844.png), [35-375x667-battle-rivals.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/35-375x667-battle-rivals.png)). In battle, both weapon names clip to 54–62px (`Fizzy DI...`, `Slimy In...`) and Principal Strict's taunt clips mid-word to **`...to earn Tie..`** ([14-live-battle-strike-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/14-live-battle-strike-390x844.png), [battle.js:2538](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js#L2538)). |
| **P1** | **N6** | **Forge (Rack Full & Fuse Mode)** | **5× redundant "Full" alerts + terminology split (`Rack` vs `Arsenal`) + stale counter in Fuse mode.** In [20-forge-rack-full-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/20-forge-rack-full-390x844.png), "full" is communicated 5 separate ways (`5/5` red badge, `Rack full`, `Sell or battle a weapon first · FULL`, `RACK FULL (5/5)`, and a red box `Arsenal full. Fuse or battle to free a slot.` with 2 more buttons). In [21-forge-fuse-mode-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/21-forge-fuse-mode-390x844.png), top-right still reads `8 / 111` (items, not weapons), `SHOP CRAVING` still shows, and the bottom of the Anvil touches/clips the nav bar (`y=779` vs nav `y=784`). |
| **P1** | **N7** | **Shop Supplies (T1 & Locked Gate)** | **Owned items flood the top of T1 Shop, and Gate Banner misuses green color semantics.** Opening Shop → T1 ([22-shop-supplies-t1-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/22-shop-supplies-t1-390x844.png)) fills the entire first screen with 6 disabled `OWNED` cards; buyable items are buried below the fold. On locked tiers ([23-shop-supplies-locked-gate-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/23-shop-supplies-locked-gate-390x844.png)), `T3*` uses an unexplained asterisk, and `Capt. Crunchbeard` is styled bright green (`req-ok`) even when NOT defeated. |
| **P1** | **N8** | **Active Battle (QTE & Post-Fight Chrome)** | **Unreadable QTE jargon under a ticking timer + lingering `EXIT -★11` button.** In [15-live-battle-qte-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/15-live-battle-qte-390x844.png), `2 LEFT · 2 STK` forces mental decoding while a countdown bar drains. After the battle ends ([18-boss-victory-multi-unlock-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/18-boss-victory-multi-unlock-390x844.png), [19-battle-defeat-shatter-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/19-battle-defeat-shatter-390x844.png)), `EXIT -★11` remains visible in the top-right header, the rival reaction portrait is shown **twice** (canvas + result box), and the stale combat log line remains above the victory card. |
| **P1** | **N9** | **Global Typography Floor** | **66 CSS declarations at `11px` + 55 at `12px`.** On mobile, `11px` labels/badges/descriptions strain readability in motion and violate mobile legibility standards (target `≥12px` for micro-badges, `≥13–14px` for body/captions, `≥16px` for key numbers/titles). |
| **P2** | **N10** | **Forge Cold-Start Onboarding** | **Dead-end tabs and unearned concepts shown on Craft #1.** In [02-forge-fresh-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/02-forge-fresh-390x844.png), a brand-new player sees `FUSE WEAPONS` (empty), `T2/T3/T4/T5` filters (all empty), `SHOP CRAVING: FIZZY SODA (+25%)` (before selling once), and `FREE` printed **4 times** when 2 items are slotted ([03-forge-slotted-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/03-forge-slotted-390x844.png)). |
| **P2** | **N11** | **Dex & Records** | **280px of stacked filter chrome + mislabeled `TOTAL SALES` + displaced Hall of Fame.** [25-dex-stars-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/25-dex-stars-390x844.png) stacks 4 control rows (`RECIPES/RECORDS` + `STAR RECIPES 3/90` + `STARS/EGGS/BLUNDERS` + `ALL/T1..T5` + `Search`) with inconsistent active colors (gold, then cyan, then gold). [26-dex-records-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/26-dex-records-390x844.png) displays `0 SOLD` next to `42 TOTAL SALES` (it actually reads `state.totalEarned`, which includes battle coins!) while leaving 55% of the screen blank — the exact space where **Hall of Fame** belongs instead of cluttering the bottom of Battle. |
| **P2** | **N12** | **Settings, Reset Modal & Shop Gear** | **Platform convention & alignment polish:** `← BACK` is on the top-right instead of top-left ([27-settings-info-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/27-settings-info-390x844.png)); Reset Confirmation modal has **two cancel buttons** (`CANCEL` top-right AND `KEEP SAVE` bottom-left, [28-reset-confirm-modal-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/28-reset-confirm-modal-390x844.png)); Shop Gear uses arbitrary gold/cyan buttons and wraps `Straw Scarecrow`'s `WOOD` pill onto line 2 while `Tin Can Knight`'s `METAL` sits on line 1 ([24-shop-gear-dummies-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/24-shop-gear-dummies-390x844.png)); `#dexSearch` (`41px` H) and volume sliders (`32px` H) are the only interactive targets below `44px`. |
| **P2** | **N13** | **Battle Empty State & Mutation Modal Copy** | **Double empty state + AI/dev copy:** Empty Battle ([09-battle-empty-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/09-battle-empty-390x844.png)) stacks two separate "empty" boxes (`Arsenal empty. Forge a weapon first.` AND `No weapon selected. [GO FORGE]`) plus a bright gold `FUSE` button when 0 weapons exist. Mutation Modal ([04-mutation-modal-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/04-mutation-modal-390x844.png)) uses wordy AI copy (`"Pure unfettered weapon fusion without extra per-forge fees."`, `U4`) and dev jargon (`+45% Player ATB!`), while Customer cards ([08-sell-counter-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/08-sell-counter-390x844.png)) leak raw tuning formulas (`"+45% at high silly, HUGE bonus for honk/poof/slip/glitter!"`, `U5`). |

---

## 3. What Already Works Well (Keep As-Is)

Do **not** over-simplify or redesign these strong foundations:

- **Touch Target Discipline:** 100% of buttons across all 38 screenshots hit `≥44×44px` (with primary CTAs at `52–58px`), zero accidental mis-tap clusters, and zero horizontal overflow on both `390×844` and `375×667`.
- **Safe Areas, Accessibility & Technical Hygiene:** `env(safe-area-inset-top/bottom)`, `@media (prefers-reduced-motion: reduce)`, in-game *Reduce Shake & Flash*, `:focus-visible` keyboard focus rings, clean z-index layering (`15–82`), and zero runtime errors are already in place.
- **HD Cartoon Art & Character Charm:** The weapon illustrations, base item icons, customer portraits, and battle KO reaction portraits (crying Principal Strict, gloating Ninja Kev) give the game unmistakable personality. [07-art-zoom-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/07-art-zoom-390x844.png) and [05-forge-anvil-anim-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/05-forge-anvil-anim-390x844.png) are crisp, joyful, and uncluttered.
- **Customer Sell Counter Hierarchy:** [08-sell-counter-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/08-sell-counter-390x844.png) and [33-375x667-sell-counter.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/33-375x667-sell-counter.png) already nail mobile action hierarchy — one dominant green `SELL · ★26` primary CTA (`52px`) in the lower thumb zone, with ghost secondary actions (`NEXT BUYER`, `BACK`) cleanly subordinated beneath, fitting above the fold on both viewports.
- **Universal Weapon Inspector:** [13-weapon-inspect-modal-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/13-weapon-inspect-modal-390x844.png) is a genuinely good progressive-disclosure sheet — compact, scannable, pauses active battle cleanly, and fits without scrolling.
- **Active Battle Layout & Tactile Minigames:** [14-live-battle-strike-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/14-live-battle-strike-390x844.png), [16-live-battle-parry-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/16-live-battle-parry-390x844.png), and [36-375x667-live-battle.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/36-375x667-live-battle.png) keep the crit bar, `STRIKE` button, and 9-dot Parry grid cleanly in the thumb zone above the fold even on `375×667`.

---

## 4. Screen-by-Screen Heuristic Audit & Benchmarks

### 4.1 Global Shell (Top HUD & Bottom Nav)
**Screenshots:** [02-forge-fresh-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/02-forge-fresh-390x844.png) · [27-settings-info-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/27-settings-info-390x844.png)

- **What good looks like (*Clash Royale*, *Brawl Stars*, *Shop Titans*):** A slim (`52–56px`) top resource bar showing **player identity/rank** on the left, **currencies** in the center/right, and a **single Settings gear icon (`⚙`)** on the far right. Audio toggles live inside Settings, freeing horizontal breathing room and eliminating permanent visual chrome.
- **Cold-eyes audit:**
  - *Cognitive load / visual noise:* Top bar packs `SILLY WEAPON FORGE` + `RANK 1: JUNK TINKERER` + `★ 25` + `BGM` + `SFX` + `?` across `390px`. The game title doesn't need to sit in the permanent HUD once you're past the title screen.
  - *Mental model (Nielsen #2 & #4):* `?` implies a help popup, not the Settings/Save Slots/Reset screen.
  - *Bottom nav (`FORGE | BATTLE [3/5] | SHOP | DEX`):* Clean 4-tab layout with clear thumb reach (`58px` height). However, putting the weapon-count badge (`3/5`) on `BATTLE` reinforced the confusing Rack/Battle merge — players see `3/5` and wonder if they have 3/5 battles left or 3/5 weapons.
- **Before → After:**
  - **Replace** `BGM`, `SFX`, `?` (3 buttons, `144px` wide) with **1 Settings gear button (`⚙`)** (and optionally a tiny mute toggle inside Settings only).
  - **Replace** the permanent `SILLY WEAPON FORGE` title in the HUD with the player's **Rank badge + Rank name** (e.g. `Rank 2 · Tape Apprentice`) so the header actually shows live progression status cleanly.
  - **Standardize terminology globally:** Pick **`Arsenal`** everywhere and eliminate **`Rack`** (`Weapon Rack`, `Rack full`, `Pick 2 Rack weapons`).

---

### 4.2 Main Menu / Save Select
**Screenshots:** [01-main-menu-empty-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/01-main-menu-empty-390x844.png) · [29-main-menu-populated-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/29-main-menu-populated-390x844.png) · [30-375x667-main-menu.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/30-375x667-main-menu.png)

- **What good looks like (*Balatro* mobile, *Super Auto Pets*, *Vampire Survivors*):** Hero emblem + title, **one unmistakable primary CTA (`PLAY` or `CONTINUE`)**, and secondary utilities (`Save Slots`, `Settings`) tucked quietly beneath as low-emphasis links or icons. Save-slot management only opens when tapped.
- **Cold-eyes audit:**
  - *Competing CTAs (Hick's Law):* Fresh launch shows **4 `NEW GAME` buttons** (1 gold + 3 cyan). Returning launch shows **2 giant gold `RESUME` buttons** right above 2 cyan `NEW GAME` buttons. A new player immediately wonders: *"Is Slot 1 different from the yellow NEW GAME button?"*
  - *Visual noise:* `BGM: ON`, `SFX: ON`, `SHAKE: ON` sit prominently between the hero button and the save slots before the player has even played a single second.
- **Before → After:**
  - **Empty state (no saves):** Show Emblem + Title + **1 primary `PLAY` button** + small bottom icon/text row (`Settings`). Auto-create Slot 1 on tap.
  - **Populated state:** Show Emblem + Title + **1 primary `CONTINUE` button** (showing active slot summary: `Rank 2 · Tier 2 · ★267`) + **2 subtle ghost buttons** (`Save Slots (1/3)` and `Settings`). Move the 3-slot card picker into a clean `Save Slots` modal.

---

### 4.3 Forge Screen (Items Mode, Rack Full, Fuse Mode, Mutation Modal)
**Screenshots:** [02-forge-fresh-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/02-forge-fresh-390x844.png) · [03-forge-slotted-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/03-forge-slotted-390x844.png) · [04-mutation-modal-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/04-mutation-modal-390x844.png) · [20-forge-rack-full-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/20-forge-rack-full-390x844.png) · [21-forge-fuse-mode-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/21-forge-fuse-mode-390x844.png) · [31-375x667-forge.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/31-375x667-forge.png)

- **What good looks like (*Little Alchemy 2*, *Shop Titans*, *Potion Craft*):** Maximum space for the scrollable ingredient tray, with a **compact sticky workbench dock (`~170–190px`, not `251px`)** anchored cleanly above the bottom nav bar. Only unlocked tiers/modes appear; cost is shown directly on the Forge button (`FORGE · FREE` or `FORGE · ★15`), not repeated in 4 places.
- **Cold-eyes audit:**
  - *P0 Fold Bug (`375×667`):* In [31-375x667-forge.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/31-375x667-forge.png), `#forgeBtn` (`y=604..656`) is **buried behind `.nav` (`y=607..667`)**. In Fuse mode even on `390×844` ([21-forge-fuse-mode-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/21-forge-fuse-mode-390x844.png)), the Anvil bottom collides with the nav bar.
  - *Redundant data noise (`U14` saying it twice/4×):* In [03-forge-slotted-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/03-forge-slotted-390x844.png), `FREE` appears **4 times** inside the Anvil (`FREE` on Slot 1, `FREE` on Slot 2, `Tier 1 combos are free`, `FREE` right edge). Removing the dedicated `#costBar` row saves `40px` vertically and instantly fixes the `375×667` overlap!
  - *Progressive disclosure failure:* On Craft #1 ([02-forge-fresh-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/02-forge-fresh-390x844.png)), `FUSE WEAPONS` (requires 2 rack weapons), `T2..T5` filter pills (all empty), and `SHOP CRAVING: FIZZY SODA (+25%)` add clutter before the player has even made their first weapon.
  - *Rack Full state ([20-forge-rack-full-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/20-forge-rack-full-390x844.png)):* Displays **5 stacked "Full" warnings** + disabled `RACK FULL (5/5)` + live `RANDOM` + a red alert box with 2 more buttons. Instead, replace the Anvil action row cleanly when full with one concise line (`Arsenal full (5/5)`) and the two direct escape actions (`FUSE WEAPONS` primary + `OPEN ARSENAL` secondary) — and hide/disable `RANDOM`.
  - *Fuse mode ([21-forge-fuse-mode-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/21-forge-fuse-mode-390x844.png)):* Header counter still shows `8 / 111` (base items) instead of `5 / 5 weapons`; `SHOP CRAVING` is irrelevant to fusing and still eats vertical space.
  - *Mutation Modal ([04-mutation-modal-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/04-mutation-modal-390x844.png)):* Cut AI prose `"Pure unfettered weapon fusion without extra per-forge fees."` (`U4`) → `"No element · Free"`. Replace dev jargon `"+45% Player ATB!"` → `"+45% faster next turn"` (or `"+45% attack meter"`). Collapse the 7 locked future mutations into a compact `"Locked (7)"` expandable section or show only the *next* unlockable boss mutation so unlocked options aren't drowned by locked rows.
- **Before → After:**
  - **Delete `#costBar`** (`Tier 1 combos are free | FREE`) and individual `FREE` tags inside T1 slots (show `★5` fee tag *only* when fee > 0). Put total fee right on the button: **`FORGE (FREE)`** or **`FORGE · ★15`**. Saves `~42px` immediately.
  - **Hide `T2..T5` pills** until those tiers are unlocked (hide the entire tier filter row when only T1 is unlocked — saves another `52px` on FTUE!).
  - **Hide `FUSE WEAPONS` tab** until player has ≥2 weapons (or badge it subtly once unlocked). Fix header counter in Fuse mode to show `3 / 5 weapons`.
  - **Hide `SHOP CRAVING`** on Craft #1 (show once the player has sold 1 weapon or unlocked a mutation) and hide it in Fuse mode. Make it a tappable pill that opens the Mutation picker directly (recognition over recall!).
  - **Make `.bench-dock` cleanly sticky above `.nav`** with flex-scrolled `#itemGrid` above it so `#forgeBtn` is **always 100% visible above `.nav`** on both `375×667` and `390×844`.

---

### 4.4 Weapon Reveal & Dummy Test Modal
**Screenshots:** [06-weapon-reveal-star-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/06-weapon-reveal-star-390x844.png) · [32-375x667-weapon-reveal.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/32-375x667-weapon-reveal.png) · [07-art-zoom-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/07-art-zoom-390x844.png)

- **What good looks like (*Brawl Stars* brawler unlock, *Hearthstone* card reveal, *Shop Titans* craft result):** A celebratory **Reveal First** moment with clean visual breathing room: Hero artwork + Name + Rarity/Type + 1-line punchy flavor + headline Power stat, then **one clear decision strip** at the bottom. Optional sandbox actions (whacking a dummy, resetting/swapping dummy) should feel *playful and secondary*, never equal in visual weight to the core loop choices (`Sell`, `Battle`, `Keep`).
- **Cold-eyes audit:**
  - *CTA collision (6 buttons, 4 bright colors):* Row 1 = bright cyan `WHACK` + ghost `RESET` + ghost `SWAP`. Row 2 = bright gold `SELL` + bright red `BATTLE` + ghost `KEEP`. On cold eyes, the loudest button on screen is **`WHACK`** (cyan, widest) — pulling players into tapping the dummy instead of progressing the loop (`SELL` / `BATTLE` / `KEEP`).
  - *Triple repetition & badge clutter (`U6`, `U14`, `U23`):*
    - "New Star" is announced **3 times** (`★ NEW STAR` pill + `★ NEW STAR WEAPON! #1 / 90 · +12% PWR` gold banner + `★ Ink-Slugger Bat`).
    - Dummy name + element is printed **twice** (`STRAW SCARECROW: WOOD` painted inside the canvas AND `Straw Scarecrow · WOOD (100 HP)` directly below it, plus `Tap dummy to whack` botsplaining `U4` right above a giant `WHACK` button!).
    - 4 equal stat cards (`POWER 73 | SPEED MED | CRIT AIM WIDE | SILLY 78` — `U23`) give `CRIT AIM: WIDE` the exact same prominence as `POWER 73` and `SILLY 78` (which are the 2 numbers players actually use to decide Battle vs Sell!).
  - *Font strain:* 15 distinct `11px` text classes crammed into one modal ([audit-metrics.json](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/audit-metrics.json#L803-L880)).
- **Before → After:**
  - **Collapse redundant star chrome:** Keep **one** clean celebration header (`★ NEW STAR WEAPON · 1/90`) and drop the duplicate `★ NEW STAR` pill and `(FREE)` suffix on the recipe line.
  - **Elevate the 2 decision stats, tuck the rest:** Show **`PWR 73`** + **`SILLY 78`** + **Type pill (`WOOD`)** cleanly under the name (tapping the weapon card opens the existing clean Inspector for full Speed / Crit Aim / Traits / Matchup details — *Progressive Information Disclosure*!).
  - **De-clutter the Dummy zone:** Keep the fun interactive canvas (tapping the dummy itself whacks it — no giant cyan `WHACK` button needed!). Replace the entire `WHACK | RESET | SWAP` button row and duplicate bottom caption bar with **two tiny subtle icon buttons** overlaid neatly in the canvas corner (`↻` Reset, `⇄` Swap Dummy — only show Swap when >1 dummy is owned!).
  - **Clean single decision row at bottom (3 buttons, clear hierarchy):**
    - **`SELL`** (primary green/gold — or highlight whichever fits the player's current goal)
    - **`BATTLE`** (secondary solid red — goes directly to the Rival/Pre-Battle flow with this weapon equipped!)
    - **`KEEP`** (tertiary ghost)

---

### 4.5 Customer Sell Counter
**Screenshots:** [08-sell-counter-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/08-sell-counter-390x844.png) · [33-375x667-sell-counter.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/33-375x667-sell-counter.png)

- **What good looks like (*Shop Titans*, *Potionomics*):** Character portrait + short personality tag (`"Loves silly prank weapons"`) + punchy quote + big clear offer badge + one giant `SELL` CTA and subtle `Next Buyer` / `Back`.
- **Cold-eyes audit:**
  - *Already strong layout & CTA hierarchy!* Fits cleanly on `375×667` with zero scroll.
  - *Copy/data noise (`U5` leaked design notes):* Customer traits expose raw balance math: `"Obsessed with SILLY gear (+45% at high silly, HUGE bonus for honk/poof/slip/glitter!)."` That reads like developer patch notes, not a charming game character.
  - *Redundant profit math when free:* `"Craft fee: 0 | Net: +26 coins"` repeats `★ 26` right beside it (`U14`). Only show `Craft fee / Net` when `craftCost > 0`!
- **Before → After:**
  - **Rewrite customer trait lines** in [src/customers.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/customers.js) to crisp 4–6 word flavor cues (e.g., `"Loves silly & prank weapons"`, `"Pays extra for Star Weapons"`).
  - **Hide `Craft fee: 0 | Net: +26`** when `craftCost === 0`; show net profit only when a fee was paid (`Fee ★10 · Net +★35`).
  - **Slightly enlarge** offer label & buyer counter from `11px` → `12–13px`.

---

### 4.6 Unified Battle & Arsenal Screen + Pre-Battle Wager Flow *(Highest Priority Redesign)*
**Screenshots:** [09-battle-empty-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/09-battle-empty-390x844.png) · [10-battle-top-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/10-battle-top-390x844.png) · [11-battle-scrolled-rivals-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/11-battle-scrolled-rivals-390x844.png) · [12-battle-scrolled-boss-hof-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/12-battle-scrolled-boss-hof-390x844.png) · [34-375x667-battle-top.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/34-375x667-battle-top.png) · [35-375x667-battle-rivals.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/35-375x667-battle-rivals.png)

- **What good looks like (*Clash Royale* Battle vs Deck, *Pokémon GO* Battle League, *Slay the Spire*):**
  - Tapping **BATTLE** shows **who you can fight right now** above the fold — immediately, zero scrolling.
  - Your currently equipped fighter is a **compact 1-row bar** at the top (`[Art] Ink-Slugger Bat · WOOD · 73 PWR  [Switch]`), NOT a 550px inventory manager.
  - Each opponent card is clean and scannable: Rival portrait + full unbroken name + weapon art + element + one clear **`BATTLE`** button.
  - Tapping **`BATTLE`** opens a dedicated **Pre-Battle Prep & Wager Screen/Modal** where you confirm your weapon, attach a Shield if desired, pick your **Wager** (`Safe / Standard / Bold / Max` with exact coin stake & win payout), see the matchup edge (`Super Effective 1.5x` or `Underdog`), and tap **`START BATTLE`**.
  - Inventory management (inspecting all weapons, selling, whacking dummy, fusing, equipping shields) lives cleanly in a sibling **`ARSENAL`** sub-tab (or dedicated `ARSENAL` tab).
- **Cold-eyes audit:**
  - *Fold catastrophe (Nielsen #1 & #6):* On `390×844` ([10-battle-top-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/10-battle-top-390x844.png)), 100% of the viewport is Arsenal management (`Shield/Parry/Counter`, `FUSE`, `GEAR`, `YOUR WEAPON`, `Spotlight`, `INSPECT`, `SELL`, `DUMMY`, `SHIELD`). Zero rivals visible! On `375×667` ([34-375x667-battle-top.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/34-375x667-battle-top.png)), even the Spotlight buttons are clipped and `OPPONENTS` starts `103px` below the bottom of the screen!
  - *Wager confusion (Nielsen #2 Match with Real World):* `SAFE | STD | BOLD | MAX` sits unlabeled above the rival list; players don't know it controls betting, `"STD"` is an awkward abbreviation, and changing it rewrites buttons to `STAKE ★4` instead of `BATTLE`.
  - *Rival card overload (15 badges in view on [11-battle-scrolled-rivals-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/11-battle-scrolled-rivals-390x844.png)):* Every card packs 2 images + rival name + status chip (`LOCKED`/`✓`) + tier tag (`T2 GATE BOSS`) + weapon name + rarity badge + element badge + speed pill (`MED`) + odds/multiplier line (`OVERKILL · 0.25x wager`) + stake/win line + warning line + button. That squeezes rival names down to `41–71px` (`Ninj...`, `Princi...`, `Collector ...`).
  - *Empty state duplication ([09-battle-empty-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/09-battle-empty-390x844.png)):* Two stacked empty boxes + bright gold `FUSE` button with 0 weapons.
  - *Displaced Hall of Fame ([12-battle-scrolled-boss-hof-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/12-battle-scrolled-boss-hof-390x844.png)):* Hall of Fame is historical stats/trophies — it belongs in **DEX → RECORDS**, not appended to the bottom of the Battle scroll.
- **Before → After:**
  1. **Split `#screen-battle` into 2 top sub-tabs: `ARENA` (default!) \| `ARSENAL (3/5)`.** *(Or promote Arsenal to a 5th bottom nav tab — see Open Decisions in Section 6.)*
  2. **Inside `ARENA` (above the fold on both `390×844` and `375×667`):**
     - Slim **Equipped Fighter bar** (`~56px`): `[Weapon Thumb] Ink-Slugger Bat · WOOD · 73 PWR` + `[Switch]` button (opens quick fighter picker sheet). If Arsenal is empty, show **one** clean empty-state banner (`Forge a weapon to enter the Arena` + `[GO TO FORGE]`).
     - Compact **Tier Ladder strip** (`1 ROOKIE ✓ → 2 CONT → 3 VET → 4 BOSS`) — move `NEW RIVALS (★20)` to a subtle link at the bottom of the rival list (not competing with the section header!).
     - **Remove `#battleWagerBar` from this screen completely.**
     - **Simplified Rival Cards** (~130px tall instead of 197px, so **2–3 rivals fit above the fold**):
       - Put Rival Portrait + **Full Unbroken Name** on row 1, Tier label softly underneath (drop redundant `LOCKED` pill when the button already says `LOCKED`!).
       - Show Weapon Thumb + Weapon Name + **Element pill only** (move Rarity & Speed into Tap-to-Inspect — progressive disclosure!).
       - Bottom row: concise reward hint (`Win ★15+` or lock requirement `Forge 3 weapons (1/3)`) + clear red **`BATTLE`** button (or dimmed `LOCKED`).
  3. **Add a dedicated Pre-Battle Setup & Wager Modal** when tapping **`BATTLE`** on any rival:
     - **Matchup Header:** Your Weapon (tappable to switch!) `VS` Rival Weapon + Matchup badge (`1.5x SUPER EFFECTIVE` / `EVEN` / `UNDERDOG`).
     - **Set Your Wager:** Clean 4-option selector (`FREE/LOW`, `STANDARD`, `BOLD`, `MAX` — no `"STD"`!) showing exact coin stake and total win payout live (`Stake ★10 → Win +★28`).
     - **Optional Prep:** 1-tap `Attach Shield (1 owned)` toggle right here where it actually matters (prevents shatter on loss) + compact `Parry: 2 · Counter: 1` readiness count.
     - **Primary CTA:** One big dominant **`FIGHT!`** (or **`FIGHT · ★10 WAGER`**) button in the bottom thumb zone + ghost `BACK`.
  4. **Move `HALL OF FAME`** from the bottom of Battle into **`DEX → RECORDS`**.

---

### 4.7 Active Battle & QTE Minigames
**Screenshots:** [14-live-battle-strike-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/14-live-battle-strike-390x844.png) · [15-live-battle-qte-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/15-live-battle-qte-390x844.png) · [16-live-battle-parry-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/16-live-battle-parry-390x844.png) · [36-375x667-live-battle.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/36-375x667-live-battle.png)

- **What good looks like (*Paper Mario*, *Marvel Snap*, *Pokémon*):** Clean top health bars, full uninterrupted combat stage, minimal words during timed reactions (icons + short verbs, never sentences), and zero stale chrome.
- **Cold-eyes audit:**
  - *Strong core layout:* Canvas + Crit bar + `STRIKE` button fit above the fold on both `390×844` and `375×667`.
  - *Speech bubble cut mid-word:* `"Detention! Defeat my Slime-soaked baton to earn Tie.."` ([battle.js:2538](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js#L2538)).
  - *Truncated weapon names in HP HUD:* `Fizzy DI...` (`54px`) and `Slimy In...` (`54px`) because the name shares a narrow horizontal line with the `METAL`/`WOOD` badge.
  - *Timed QTE cognitive overload ([15-live-battle-qte-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/15-live-battle-qte-390x844.png)):* While the defense timer bar is draining, the player is asked to read 5 lines of text: `"BRACE (free), PARRY (pattern), or COUNTER (rhythm)"`, `"BOSS BURST: SLIME GOOP"`, `"FREE · UP TO -20%"`, `"2 LEFT · 2 STK"`, `"2 LEFT · 1 STK"`. `"2 LEFT · 2 STK"` is particularly cryptic.
  - *Redundant `GOLD CRIT · GREEN HIT` + `Your turn — tap STRIKE or Mutation` (`U4` botsplaining):* After 1 battle, two permanent helper text rows above the crit bar add clutter.
- **Before → After:**
  - **Fix speech bubble wrapping** in [src/battle.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js#L2531-L2540) (allow 3 short lines or widen bubble / shorten boss taunt copy to ≤48 chars).
  - **Simplify QTE Defense Deck:**
    - Cut the long instruction line (`BRACE (free), PARRY (pattern), or COUNTER (rhythm)`). Keep only the incoming threat callout (`INCOMING: SLIME GOOP!`).
    - Simplify button sub-labels to **one clear cue**: `BRACE` (`Free · -20%`), `PARRY` (`2 left` — show the effective usable count `min(usesLeft, stock)` instead of `2 LEFT · 2 STK`!), `COUNTER` (`1 left`).
  - **Shorten helper chrome during Strike:** Combine into 1 crisp prompt line (`Tap STRIKE in the gold zone!` on battle #1, then just `YOUR TURN` / `INCOMING!`).
  - **Give HP HUD weapon names room:** Put the `METAL`/`WOOD` badge as a small tag on/under the weapon portrait icon so weapon names get the full width of `.b-side-bars` (~110px instead of 54px).
  - **Hide `EXIT -★11`** immediately when the battle enters `DONE` state, and require a quick confirm tap if forfeiting a wagered fight (Nielsen #5 Error Prevention!).

---

### 4.8 Boss Victory, Defeat & Stepped Multi-Unlock Flow
**Screenshots:** [18-boss-victory-multi-unlock-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/18-boss-victory-multi-unlock-390x844.png) · [19-battle-defeat-shatter-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/19-battle-defeat-shatter-390x844.png) · [37-375x667-boss-victory.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/37-375x667-boss-victory.png)

- **What good looks like (*Brawl Stars* Trophy Road / Starr Drop, *Clash Royale* Arena Unlock, *Hades*):**
  - When the battle ends, **transition cleanly out of the live HUD** (hide HP/ATB bars, `EXIT` button, stale combat log, and duplicate canvas portrait) into a **dedicated celebration card stack**.
  - **One beat per card** with hero visual + title + short 1-sentence explanation + progress dots (`1 of 4`) + **one dominant `NEXT` button** (and `DONE` on the final beat).
  - Never fire competing toasts on top of an active celebration modal!
- **Cold-eyes audit:**
  - In [18-boss-victory-multi-unlock-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/18-boss-victory-multi-unlock-390x844.png), defeating a Tier Gate Boss is the **biggest emotional peak in the game**, yet:
    - Tier 2's toast is silently overwritten in 0ms by Slime Goop's toast.
    - Slime Goop's toast physically covers the boss title on `375×667` ([37-375x667-boss-victory.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/37-375x667-boss-victory.png)).
    - Principal Strict's crying portrait appears **twice** (canvas + result box).
    - **Four distinct unlocks** are compressed into one 2-line uppercase string (`TIER 2 UNLOCKED · MUTATION: SLIME GOOP · +2 PARRY · +1 COUNTER`) with **no images** and **no explanation** of what Slime Goop does or what's waiting in Tier 2 Shop!
    - Two equal bright buttons (`ARENA` cyan, `SELL WEAPON` gold) fight for attention at the bottom.
- **Before → After (Stepped Post-Battle & Unlock Queue):**
  - **Card 1 — Battle Outcome:** Large Rival reaction portrait (once!) + `"Fine! Recess is extended by five minutes!"` + **`VICTORY!`** + crisp payout (`+★17 profit · ★28 returned`) + weapon streak (`3 Wins · +45% resale`). Primary button: **`CLAIM REWARDS`** (if unlocks queued) or **`CONTINUE`** (with subtle secondary `Sell Weapon` text/ghost button).
  - **Card 2 — Tier Unlocked *(if boss unlocked a tier)*:** Hero art preview of **3 signature Tier 2 items** + **`TIER 2 UNLOCKED: SCHOOLYARD & KITCHEN`** + 1-line note (`24 new items now available in Shop`) + progress indicator (`2 / 4`) + **`NEXT`**.
  - **Card 3 — Mutation Unlocked *(if unlocked)*:** Large styled **Slime Goop emblem/art** + **`NEW MUTATION: SLIME GOOP`** + 1-line ability (`Slows rivals & boosts weapon value`) + **`NEXT`**.
  - **Card 4 — Bonus Gear *(if supply drop)*:** Visual badges for **`+2 Parry Kits`** and **`+1 Counter Kit`** + **`DONE`** (or **`VISIT TIER 2 SHOP`** primary + **`BACK TO ARENA`** secondary!).
  - **Fix `showToast()`:** Queue toasts sequentially (never overwrite) and **suppress/defer toasts while a stepped reveal modal is showing those exact unlocks**.

---

### 4.9 Supply Shop (Supplies, Locked Gate Banner, Gear & Dummies)
**Screenshots:** [22-shop-supplies-t1-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/22-shop-supplies-t1-390x844.png) · [23-shop-supplies-locked-gate-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/23-shop-supplies-locked-gate-390x844.png) · [24-shop-gear-dummies-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/24-shop-gear-dummies-390x844.png) · [38-375x667-shop-locked-gate.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/38-375x667-shop-locked-gate.png) · [39-375x667-shop-gear.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/39-375x667-shop-gear.png)

- **What good looks like (*Clash Royale* Shop, *Brotato*, *Shop Titans*):** Buyable items appear **first** right under the tabs; owned items fold to the bottom (or toggle via "Show owned"). Locked tiers show a crisp lock icon (`🔒 T3`), a compact 2-step unlock checklist, and clear semantic colors (green **only** for completed requirements). All `BUY` buttons share one consistent purchase color.
- **Cold-eyes audit:**
  - *Dead screen on open ([22-shop-supplies-t1-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/22-shop-supplies-t1-390x844.png)):* All 6 visible cards are disabled `OWNED` items! Furthermore, opening Shop after unlocking T2 still defaulted to T1 until manually tapped.
  - *Cryptic lock indicator:* `T3*`, `T4*`, `T5*` — an asterisk does not signify "locked."
  - *Gate banner wall of text ([23-shop-supplies-locked-gate-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/23-shop-supplies-locked-gate-390x844.png), [38-375x667-shop-locked-gate.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/38-375x667-shop-locked-gate.png)):* `254px` tall with 5 key-value rows (`Boss`, `Arena Ladder`, `Discoveries`, `Bonus Unlock`, `Stakes`), and **`Capt. Crunchbeard` is green (`req-ok`) even when undefeated**.
  - *Gear & Dummies color/alignment noise ([24-shop-gear-dummies-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/24-shop-gear-dummies-390x844.png)):* `BUY` buttons alternate arbitrarily between gold and cyan; `Straw Scarecrow`'s `WOOD` pill wraps to line 2 while `Tin Can Knight`'s `METAL` sits on line 1 (`U25` misaligned cards).
- **Before → After:**
  - **Sort Shop Supplies: Unowned (affordable first, then unaffordable) → Owned at the bottom** (and default `shopTierTab` to the highest unlocked tier that still has unowned items!).
  - **Replace `T3*` with `🔒 T3`** (standard lock glyph).
  - **Trim Tier Banner to 2 compact lines** on unlocked tiers (`Tier 1: Junk Drawer · 8/24` + `Free to craft`), and on locked Gateways condense to **Boss portrait/name + 2 checklist pills** (`Ladder 0/3`, `Recipes 3/8`) + `Reward: Tier 3 + Inferno` + **`GO TO ARENA`** CTA. Only apply green (`req-ok`) when a requirement is actually met!
  - **Unify Shop `BUY` button color** (gold when affordable, muted ghost when unaffordable; cyan reserved for `EQUIP`). Fix `.dummy-shop-head` flex layout so all Dummy cards align identically (`U25`).

---

### 4.10 Weapon Dex, Records & Settings
**Screenshots:** [25-dex-stars-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/25-dex-stars-390x844.png) · [26-dex-records-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/26-dex-records-390x844.png) · [27-settings-info-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/27-settings-info-390x844.png) · [28-reset-confirm-modal-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/28-reset-confirm-modal-390x844.png)

- **What good looks like (*Hades* Codex, *Pokémon* Pokédex, iOS/Android Settings):**
  - Collection screens dedicate ≥75% of the viewport to the scrollable catalog, collapsing secondary filters (tier/search) into a compact 1-line filter bar or search toggle.
  - Records/Profile screens house all lifetime stats, Mastery Badges, and the Hall of Fame together.
  - Settings opens as a focused modal/sheet with `← Back` on the **top-left**, clean toggles, and a single `Cancel` + `Confirm` destructive modal.
- **Cold-eyes audit:**
  - *Dex filter stack ([25-dex-stars-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/25-dex-stars-390x844.png)):* 4 stacked header/filter rows (`280px` tall!) before item #1; `3 / 90` shown twice; active tab color flips yellow → cyan → yellow; `#dexSearch` is `41px` tall (`<44px`).
  - *Records mismatch ([26-dex-records-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/26-dex-records-390x844.png)):* `0 SOLD` beside `42 TOTAL SALES` (actually `state.totalEarned`!) + 55% blank space below Mastery Badges.
  - *Settings & Reset ([27-settings-info-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/27-settings-info-390x844.png), [28-reset-confirm-modal-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/28-reset-confirm-modal-390x844.png)):* `← BACK` is on top-right; volume sliders are `32px` touch height; Reset modal has **two** cancel buttons (`CANCEL` + `KEEP SAVE`) and says `Weapon Rack`.
- **Before → After:**
  - **Dex:** Remove the redundant `STAR RECIPES · 3/90 found` title row (the `STARS 3/90` tab already shows it!). Unify active tab accent color. Put Tier filter as a compact dropdown or inline pill chip next to Search (bumps `#dexSearch` to `44px` height), reclaiming `~90px` of list space.
  - **Records:** Rename `TOTAL SALES` → **`TOTAL EARNED`** (matching `state.totalEarned`), and **move Hall of Fame + Battle Record here** to fill the empty bottom half cleanly.
  - **Settings:** Move `← BACK` to top-left (or make Settings a clean modal sheet with top-right `✕`). Increase slider hit container height to `44px`. Remove the top-right `CANCEL` button on `#resetModal` so there is only `KEEP SAVE` (left) and `RESET ALL` (right), and update `"Weapon Rack"` → `"Arsenal"`.

---

## 5. Prioritized Action Plan (P0 / P1 / P2)

### Phase P0 — Structural Flow & Fold Fixes *(Biggest UX Win)*
1. **Separate Arena vs Arsenal inside Battle + Add Pre-Battle Wager Sheet** *(Fixes K1, K2)*
   - Add `ARENA` (default) \| `ARSENAL (N/5)` segmented sub-tabs at the top of `#screen-battle` (or see Decision #1 in Section 6).
   - Put a slim `56px` Equipped Fighter bar + compact Ladder + simplified Rival cards (each with a **`BATTLE`** CTA) immediately above the fold on both `390×844` and `375×667`.
   - Remove `#battleWagerBar` from the rival list; create `#preBattleModal` with Fighter switcher, Matchup edge, Wager selector (`Free/Low`, `Standard`, `Bold`, `Max` showing exact `Stake ★X → Win +★Y`), Shield toggle, and dominant **`FIGHT!`** CTA.
   - Update Weapon Reveal's **`BATTLE`** button to jump straight to `ARENA` with that weapon equipped and opponents visible above the fold.
2. **Build Stepped Multi-Unlock Reward Modal + Fix Toast Queue** *(Fixes K3, N2)*
   - Create a reusable `#rewardRevealModal` supporting a sequential queue of cards (`Victory & Payout` → `Tier Unlocked` with 3 item previews → `Mutation Unlocked` with emblem + effect → `Bonus Gear`), showing **1 beat at a time** with `1/N` dots and **`NEXT`** / **`DONE`**.
   - Suppress/defer competing unlock toasts while the stepped modal is active, and turn `showToast()` into a FIFO queue so simultaneous messages never overwrite each other.
   - Hide the live battle HUD (`EXIT`, HP/ATB bars, stale log, canvas) when presenting post-battle outcome/rewards.
3. **Fix `375×667` Forge Anvil Overlap & De-Clutter the Workbench** *(Fixes N1, K4)*
   - Delete the redundant `#costBar` row and per-slot `FREE` chips; display cost right on `#forgeBtn` (`FORGE · FREE` / `FORGE · ★15`).
   - Hide empty/unearned controls on FTUE (`T2..T5` filter pills until unlocked, `FUSE WEAPONS` until ≥2 weapons, `SHOP CRAVING` until first sale/mutation).
   - Ensure `.bench-dock` stays pinned cleanly above `.nav` with `#itemGrid` scrolling inside the remaining space on both `375×667` and `390×844`.

### Phase P1 — Hierarchy, Readability & Noise Reduction *(Makes Every Screen Feel Native)*
4. **Simplify Weapon Reveal Modal** *(Fixes K4)*
   - Replace 6 buttons (4 bright colors) with **1 clean 3-button decision row** (`SELL`, `BATTLE`, `KEEP`) and move Dummy `Reset`/`Swap` into subtle corner icon buttons on the interactive canvas (remove `WHACK` button & duplicate caption bar).
   - Consolidate 3× "New Star" callouts into 1 banner; feature `PWR` + `SILLY` + `Type` cleanly (tap card to open full Inspector for Speed/Crit Aim/Matchup).
5. **Streamline Global Top HUD & Main Menu** *(Fixes N3, N4)*
   - Replace `BGM`, `SFX`, `?` in `.hud` with **1 `⚙` Settings icon**; replace permanent title text with `Rank` status.
   - Simplify Main Menu to **1 primary CTA (`PLAY` / `CONTINUE`)** + subtle `Save Slots` modal button (eliminating 4× `NEW GAME` / 2× `RESUME`).
6. **Clean Up Active Battle Readability & Rival Card Clipping** *(Fixes N5, N8)*
   - Fix rival name truncation (`Ninj...`, `Princi...`) by simplifying rival card badges and moving `LOCKED` off the name row.
   - Fix battle HUD weapon name clipping (`Fizzy DI...`) by moving element badge under/on the portrait icon.
   - Fix canvas speech bubble truncation (`...to earn Tie..`) in [src/battle.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js#L2538).
   - Simplify QTE Defense buttons (`2 LEFT · 2 STK` → `2 left`; remove helper sentence above timer) and add confirm step before forfeiting a wagered battle.
7. **Fix Shop Sorting, Locked Icons & Gate Banner Semantics** *(Fixes N7)*
   - Sort Shop Supplies unowned-first, owned-last; default to latest unlocked tier with buyable items.
   - Replace `T3*` with `🔒 T3`; fix `Capt. Crunchbeard` green (`req-ok`) bug; condense Gate Banner to 2 checklist rows; unify `BUY` button color.
8. **Consolidate Rack Full State & Standardize Terminology (`Arsenal`)** *(Fixes N6)*
   - Replace 5 redundant "Rack full" warnings with 1 clean swap of the Anvil footer (`Arsenal full (5/5)` + `FUSE` + `ARSENAL`).
   - Fix Fuse mode header count (`5 / 5 weapons` instead of `8 / 111`) and hide `SHOP CRAVING` in Fuse mode.
   - Replace every user-facing `"Rack"` / `"Weapon Rack"` string with `"Arsenal"`.
9. **Raise Mobile Typography Floor** *(Fixes N9)*
   - Audit the 66 `11px` CSS rules in [src/styles.css](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/styles.css): lift readable labels, descriptions, and quotes to `13–14px` and micro-badges to `≥12px` once text clutter is trimmed.

### Phase P2 — Polish, Copy Cleanup & Edge States *(Finishing Pass)*
10. **Declutter Dex, Fix `TOTAL SALES`, & Relocate Hall of Fame** *(Fixes N11)*
    - Trim Dex filter header from 4 rows (`280px`) to 2 compact rows (`~120px`), unify active tab color, bump `#dexSearch` height from `41px` → `44px`.
    - Rename `TOTAL SALES` → `TOTAL EARNED` and move **Hall of Fame** from Battle into **DEX → RECORDS**.
11. **Clean Up Copy Leaks & Empty/Modal Edge States** *(Fixes N10, N12, N13)*
    - Rewrite Customer trait strings (drop raw `+45%` / `honk/poof/slip/glitter` formula text) and hide `Craft fee: 0 | Net` when fee is 0.
    - Rewrite Mutation modal copy (`"Pure unfettered..."`, `+45% Player ATB!`) and collapse locked mutations.
    - Unify Battle empty state into 1 clean card; fix Settings `← BACK` position (top-left), volume slider touch height (`44px`), Reset modal duplicate cancel button, and Shop Dummy header alignment (`U25`).

### Verification Exit Criteria (Post-Implementation Replay)
Re-run the mobile capture suite on both `390×844` and `375×667` and verify:
- `#rivalBoard` and first `BATTLE` CTA sit **above the fold** (`bottom <= vh - navH`) on both `390×844` and `375×667`.
- `#forgeBtn` sits **100% above `.nav`** on `375×667` with ≥8px clearance.
- Gate Boss victory steps through **1 unlock card per tap** (`Next` → `Next` → `Done`) with images and **zero overlapping toasts**.
- Zero clipped rival names or speech bubbles (`clipped.length === 0`).
- Zero interactive targets `< 44px` and `font-size: 11px` rules reduced from `66` to `0`.

---

## 6. Open Design Decisions for You to Confirm Before Code Edits

1. **Arena vs Arsenal navigation:** Do you prefer **2 sub-tabs inside the `BATTLE` tab** (`ARENA` default \| `ARSENAL 3/5`, keeping the clean 4-tab bottom bar), OR promoting **`ARSENAL`** back to a **5th bottom nav tab** (`FORGE | ARSENAL | BATTLE | SHOP | DEX`)?
   - *Recommendation:* **2 sub-tabs inside `BATTLE`** (with `ARENA` as default + compact equipped-weapon bar at top) keeps bottom nav uncluttered at 4 tabs while immediately fixing the fold problem.
2. **Dummy Test on Weapon Reveal:** Do you want to **keep the interactive Dummy canvas visible** on the Weapon Reveal modal (just stripped of its `WHACK/RESET/SWAP` button row and duplicate caption so you tap the dummy directly), OR make the Reveal modal pure **Artwork + Stats + Sell/Battle/Keep** with a small **`Test Dummy`** icon button that opens the dummy on demand?
   - *Recommendation:* Keep the live dummy canvas inline on Reveal — whacking a newly forged silly weapon immediately is a signature fun moment — just remove the competing cyan `WHACK` button row and extra text chrome around it.
3. **Stepped Reward Modal scope:** Should the stepped 1-at-a-time reveal modal trigger **only on multi-unlock milestones** (Gate Boss wins, Roaming Boss wins, Rank Ups + Unlocks), or also for **first-time Star Recipe / Easter Egg discoveries** (showing the big Star Reveal card first, then tapping `Next` to reach Dummy/Sell/Battle)?
   - *Recommendation:* Start with **Boss Victory / Tier / Mutation / Gear multi-unlocks** (your exact pain point), and keep Star Weapon discovery in the streamlined single-modal Reveal so repeated forging stays fast.
4. **Main Menu Save Slots:** Are you happy moving the 3 save-slot cards behind a **`Save Slots`** button on the Main Menu (so fresh launch has 1 `PLAY` button and returning launch has 1 `CONTINUE` button), rather than displaying all 3 slots upfront?
   - *Recommendation:* Yes — 95% of mobile sessions just want to tap `CONTINUE` immediately.

---

## Appendix — Complete Screenshot Index

| # | Screen / State | `390×844` | `375×667` (Fold Check) |
|---|---|---|---|
| 1 | Main Menu (Cold Start Empty) | [01-main-menu-empty-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/01-main-menu-empty-390x844.png) | [30-375x667-main-menu.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/30-375x667-main-menu.png) |
| 2 | Main Menu (Populated Save) | [29-main-menu-populated-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/29-main-menu-populated-390x844.png) | — |
| 3 | Forge (Fresh FTUE) | [02-forge-fresh-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/02-forge-fresh-390x844.png) | [31-375x667-forge.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/31-375x667-forge.png) |
| 4 | Forge (2 Items Slotted) | [03-forge-slotted-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/03-forge-slotted-390x844.png) | — |
| 5 | Mutation Picker Modal | [04-mutation-modal-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/04-mutation-modal-390x844.png) | — |
| 6 | Forging Anvil Overlay | [05-forge-anvil-anim-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/05-forge-anvil-anim-390x844.png) | — |
| 7 | Weapon Reveal + Dummy Test | [06-weapon-reveal-star-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/06-weapon-reveal-star-390x844.png) | [32-375x667-weapon-reveal.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/32-375x667-weapon-reveal.png) |
| 8 | Weapon Art Lightbox Zoom | [07-art-zoom-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/07-art-zoom-390x844.png) | — |
| 9 | Customer Sell Counter | [08-sell-counter-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/08-sell-counter-390x844.png) | [33-375x667-sell-counter.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/33-375x667-sell-counter.png) |
| 10 | Battle / Arsenal (Empty) | [09-battle-empty-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/09-battle-empty-390x844.png) | — |
| 11 | Battle / Arsenal (Scroll Top) | [10-battle-top-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/10-battle-top-390x844.png) | [34-375x667-battle-top.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/34-375x667-battle-top.png) |
| 12 | Battle (Scrolled to Rivals) | [11-battle-scrolled-rivals-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/11-battle-scrolled-rivals-390x844.png) | [35-375x667-battle-rivals.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/35-375x667-battle-rivals.png) |
| 13 | Battle (Gate Boss & Hall of Fame) | [12-battle-scrolled-boss-hof-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/12-battle-scrolled-boss-hof-390x844.png) | — |
| 14 | Universal Weapon Inspector | [13-weapon-inspect-modal-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/13-weapon-inspect-modal-390x844.png) | — |
| 15 | Active Battle (Strike Phase) | [14-live-battle-strike-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/14-live-battle-strike-390x844.png) | [36-375x667-live-battle.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/36-375x667-live-battle.png) |
| 16 | Active Battle (QTE Defense Deck) | [15-live-battle-qte-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/15-live-battle-qte-390x844.png) | — |
| 17 | Active Battle (Parry Pattern) | [16-live-battle-parry-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/16-live-battle-parry-390x844.png) | — |
| 18 | Gate Boss Victory (Multi-Unlock) | [18-boss-victory-multi-unlock-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/18-boss-victory-multi-unlock-390x844.png) | [37-375x667-boss-victory.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/37-375x667-boss-victory.png) |
| 19 | Battle Defeat (Weapon Shattered) | [19-battle-defeat-shatter-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/19-battle-defeat-shatter-390x844.png) | — |
| 20 | Forge (Arsenal Full 5/5) | [20-forge-rack-full-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/20-forge-rack-full-390x844.png) | — |
| 21 | Forge (Fuse Weapons Mode) | [21-forge-fuse-mode-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/21-forge-fuse-mode-390x844.png) | — |
| 22 | Shop Supplies (Tier 1 Unlocked) | [22-shop-supplies-t1-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/22-shop-supplies-t1-390x844.png) | — |
| 23 | Shop Supplies (Locked Gate Banner) | [23-shop-supplies-locked-gate-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/23-shop-supplies-locked-gate-390x844.png) | [38-375x667-shop-locked-gate.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/38-375x667-shop-locked-gate.png) |
| 24 | Shop Gear & Dummies | [24-shop-gear-dummies-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/24-shop-gear-dummies-390x844.png) | [39-375x667-shop-gear.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/39-375x667-shop-gear.png) |
| 25 | Dex (Recipes — Stars) | [25-dex-stars-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/25-dex-stars-390x844.png) | — |
| 26 | Dex (Records & Mastery) | [26-dex-records-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/26-dex-records-390x844.png) | — |
| 27 | Settings & Info | [27-settings-info-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/27-settings-info-390x844.png) | — |
| 28 | Reset Save Confirmation Modal | [28-reset-confirm-modal-390x844.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/ui-audit-run/28-reset-confirm-modal-390x844.png) | — |
