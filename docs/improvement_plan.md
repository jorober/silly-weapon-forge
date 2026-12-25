# Silly Weapon Forge — Improvement Plan

Based on the combined **code/economy audit** and the **live Playwright mobile playthrough** (`390×844` touch, `844×390` landscape, `1280×720` desktop). Every item maps directly to verified findings and ends with a measurable Playwright check.

> [!IMPORTANT]
> Run `.\build.ps1` and `.\verify.ps1` after each phase, and replay `playtest_full.mjs` in a fresh output folder to verify fixes visually and numerically before moving on.

---

## Phase 1 — Correctness, Exploits & Build Sync *(High Impact, Low Risk)*

Fixes broken behavior that affects every player immediately.

1. **Rebuild stale bundle**
   - Run `.\build.ps1` so [index.html](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/index.html) (`4.10 MB`, built `15:04`) picks up the newer [hd_items.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/hd_items.js) (`18:20`, total `src/*.js` = `5.44 MB`).
   - Run `.\verify.ps1` to confirm baseline integrity.

2. **Fix the infinite free buyer & craving reroll exploit**
   - **Problem:** [game.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L1323-L1325) re-rolls `buyerQueue` and `currentCraving` every time `openWeaponModal()` runs. Live test confirmed `BACK → KEEP → SELL` freely cycles buyers (`Grandma Betty ★3 → Bobo ★4 → Sir Clank ★4`).
   - **Fix:** Store `buyerIds`, `buyerIndex`, and `cravingId` on each weapon's Rack entry when it is forged (`openWeaponModal(..., { isNew: true })`), and restore them when reopened from the Rack. Add a clean small paid **"CALL NEW BUYERS"** option only if you want intentional rerolling (e.g., `★10` scaled by tier), or refresh automatically only after winning a battle with that weapon.

3. **Make Battle timing delta-time (`dt`) driven**
   - **Problem:** [battle.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js#L739-L750) moves the crit marker by `0.0145 * barSpeed` per `requestAnimationFrame` tick (not elapsed time). On 120Hz phones, the crit bar, animations, shake decay, and hit-stop run **2× faster** than on 60Hz.
   - **Fix:** Track `lastTs` in `loop(now)`, compute `const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000))`, and scale marker movement (`0.87 * barSpeed * dt` ≈ same speed as 60fps), animation timers, particle physics, shake decay, and hit-stop durations in seconds. Apply the same `dt` check to active frames in [arena.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/arena.js#L2476-L2491) if noticeably fast on 120Hz.

4. **Protect Arena Boss wagers & add modal exit safety**
   - **Problem:** [game.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L1173) deducts the boss wager and calls `saveState()` before `startBattle()`. Reloading mid-fight silently eats the wager, and `#battleModal` ([template.html](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/template.html#L358-L410)) has no exit/forfeit control.
   - **Fix:** Either (a) track `state.pendingWager` and refund it on boot if no battle is active, or (b) deduct the wager only on loss/completion (while still requiring `state.coins >= wager` to enter). Add a small **`FORFEIT`** / back confirmation button on `#battleModal` during `READY_STRIKE` that clearly states the stake outcome.

5. **Fix the 6 misleading customer traits (copy ↔ code sync)**
   In [customers.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/customers.js):
   - **Sir Clank** (`L9`): align trait text to match `+0.35` max power / `+0.22` whack/boom/zap (or raise effect bonus to `0.35` if intended).
   - **Collector Carl** (`L120`): either check `!state.soldRecipes[w.key]` so "newly discovered" is true, or change copy to `"any STAR RECIPE"`.
   - **Dr. Fizz** (`L139`): change `w.maxTier === 4` (`L144`) → `w.maxTier >= 4` so Tier 5 weapons actually get the bonus promised by `"T4+"`.
   - **Principal Strict** (`L201`): update copy to match the real bonus (`+24%` for 1 prank item, `+42%` for 2) and mention the full prank/school category instead of a partial 7-item list.
   - **Zorp from Mars** (`L100`): add a small penalty (`-0.15`) for `maxTier === 1` plain wood/household items, or drop `"Confused by plain wooden sticks."` from the trait.
   - **Grandma Betty** (`L73`): add a small bonus (`+0.12`) when `w.isStar` and she already likes the item, or change copy to `"loves classic kitchen combos!"`.

**Phase 1 Exit Check**
- Re-opening `SELL` on a kept Rack weapon shows the **same** buyer, price, and craving.
- Simulated 120Hz rAF cadence in Playwright completes a full crit bar sweep in the **same wall-clock time** (±5%) as 60Hz.
- Reloading mid-boss fight does not silently burn coins.

---

## Phase 2 — Economy, Mutations & Discovery Rebalance *(Core Fun)*

Fixes the early mutation trap, repeat-craft punishment, and Battle tier cliff.

1. **Rebalance mutation costs & multipliers** ([mutations.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/mutations.js))
   - **Problem:** Live test proved `Fizzy Soda` (`★25`, `1.25x`) **lost -14 coins** on the best T1 Star Recipe (`bat+pen`). On avg T1–T2 Stars, all 3 early mutations are net-negative without a craving; meanwhile `Cosmic Nova` (`★380`, `3.10x`) prints **`+1,021` to `+1,745` extra coins** per T5 Star.
   - **Proposed tuning table** *(validate with float sim before locking)*:

     | Mutation | Tier | Old Cost / Mult | Proposed Cost / Mult | Target Role |
     |---|---|---:|---:|---|
     | Fizzy Soda | T1 | 25 / 1.25x | **8 / 1.45x** *(or +8 flat)* | Safe, fun T1 experiment |
     | Slime Goop | T2 | 45 / 1.40x | **22 / 1.50x** | Slight profit on T2 Stars |
     | Frostbite | T2 | 65 / 1.55x | **32 / 1.65x** | Strong T2 upgrade |
     | Inferno | T3 | 95 / 1.75x | **75 / 1.75x** | Solid T3 risk/reward |
     | Volt-Zap | T3 | 125 / 1.95x | **100 / 1.85x** | Solid T3 upgrade |
     | Shadow Void | T4 | 180 / 2.25x | **220 / 2.00x** | Meaningful T4 investment |
     | Rainbow Disco | T4 | 240 / 2.50x | **280 / 2.15x** | High-value T4 vanity/profit |
     | Cosmic Nova | T5 | 380 / 3.10x | **550 / 2.35x** | Exciting T5 apex without breaking sinks |

2. **Make Cravings actionable on the Forge screen**
   - Show a compact **"SHOP CRAVING: [Element] (+35%)"** chip inside the Forge workbench header (or next to the `MUTATE` slot) rolled ahead of time and refreshing after each sale — turning mutations from a blind gamble into a deliberate crafting decision.

3. **Fix Market Saturation keying & soften the curve** ([game.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L896-L902))
   - Key saturation on `weapon.key + (mutationId ? "@" + mutationId : "")` so mutating a previously sold recipe counts as a **fresh craft**, not a flooded repeat.
   - Soften multipliers from `0.55 / 0.25 / 0.12` → **`0.75 / 0.50 / 0.30`** (or keep a `>= 0.25` floor for T1–T2) so experimentation never feels brutal (`★3` for a Star Recipe!).
   - In `showBuyer()` ([game.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L1438-L1445)), display saturation as a **separate small tag** rather than overwriting `"CRAVING JACKPOT!!"` / `"MEGA DEAL!!"`.

4. **Smooth the generic combo & progression curves**
   - Slightly lift T2–T5 non-Star generic profit floor ([recipes.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/recipes.js#L604-L609): e.g., `0.90 + quality * 0.65`) so a naive player mixing fresh paid combos doesn't bleed coins.
   - Revisit **Duct-Tape Shield** pricing (`180` in [battle.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js#L10)): consider scaling shield cost by `maxUnlockedTier` (e.g., `45` at T1, `95` at T2, `180` at T3+) so it isn't a T2-delaying trap for beginners.
   - Fix **Battle rival scaling cliff** ([battle.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js#L287-L291)): blend rival `baseTierPow` between `maxUnlockedTier` and the player's **selected fighter tier** (or offer a Tier tab / keep Rookie at T1-friendly power until player has a T2 fighter on the Rack) so unlocking T2 doesn't instantly invalidate your existing Rack weapons.
   - Consider counting **net positive profit** (or keeping gross with clearer label `"Total Sales"`) for `totalEarned` milestone clarity.

5. **Improve Star Recipe discoverability & give the Dummy light purpose**
   - In [game.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L848) (`renderDex`), when both items are owned (or after `N` crafts), reveal a **playful clue** for `itemB` (e.g., its tag like `INK`, `SLIP`, `SOFT`, or its tier + first letter) instead of bare `???`.
   - Give the **Target Dummy** a tiny non-abusable hook: first time a weapon achieves `ONE-SHOT OVERKILL!!` (100+ DMG) or `COMFY!` (`0 DMG`), grant a small cosmetic **stamp** (`OVERKILL`, `COZY`) or `+5%` novelty tip on its sale card.

**Phase 2 Exit Check**
- Re-run the PowerShell economy script: `Fizzy Soda` on `bat+pen` is net-positive (no craving needed), `Cosmic Nova` stays exciting without trivializing all Rack Slots, and T2–T5 generics remain modestly positive on fresh crafts.
- Live Playwright Cycle 10 (`bat+pen + Fizzy Soda`) is net-positive (instead of `-14`).

---

## Phase 3 — Mobile UI, Layout & Accessibility *(Visible Quality Leap)*

Directly resolves every defect captured in our live screenshots and `styles.css` audit.

1. **Fix Toast positioning & auto-dismiss on modals**
   - **Problem:** `.toast` (`top: 60px`, `z-index: 80`) overlapped headers and badges in 5+ screenshots and persisted into the live battle modal.
   - **Fix:** Move `.toast` to `top: calc(10px + env(safe-area-inset-top, 0px))` (or a compact floating pill above the bottom nav at `bottom: calc(70px + env(safe-area-inset-bottom, 0px))` when no modal is open, hiding/shifting when `.modal-backdrop.open` is active), reduce display time slightly to `1800ms`, and cancel/clear lingering toasts when opening a modal.

2. **Fix Landscape phone (`844×390`) layout**
   - **Problem:** [17-landscape-forge.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/playtest-run/17-landscape-forge.png) left only **46px** free vertical space and pushed the Forge Anvil off-screen.
   - **Fix:** Add `@media (orientation: landscape) and (max-height: 500px)` in [styles.css](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/styles.css):
     - Expand `.app` to `max-width: 960px` (removes huge empty sidebars).
     - Switch `#screen-forge.active` to a **2-column CSS Grid**: scrollable item grid on the left, compact pinned Forge Anvil on the right (`height` fits cleanly inside `390px`!).
     - Shrink `.hud` (`~48px`) and `.nav` (`~48px`) slightly in landscape.

3. **Top safe-area inset & steady CTA animation**
   - Add `padding-top: calc(8px + env(safe-area-inset-top, 0px))` to `.hud` ([styles.css](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/styles.css#L71-L82)) so notched iPhones / Dynamic Island PWA mode never clip the header.
   - Replace `transform: translateY(-1px)` in `@keyframes ctaReady` ([styles.css](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/styles.css#L408-L411)) with a **non-moving glow/brightness pulse** so `#forgeBtn` never jitters under thumbs (and passes Playwright stability checks cleanly!).

4. **Readability floor (`≥11–14px`) & touch target floor (`≥44px`)**
   - Raise the **17 `8–9px` rules** in [styles.css](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/styles.css) up to readable mobile minimums:
     - Badges/pills/micro labels (`.btype-pill`, `.nav-badge`, `.item-tier-dot`, `.record-lbl`, `.stat-head`, `.badge rarity-*`): **`10–11px` bold** minimum.
     - Body/secondary copy (`.b-name`, `.b-hp-txt`, `.mut-stats`, `.mut-desc`, `.upgrade-desc`, `.supply-flavor`): **`12–13px`** minimum (`14px+` for main action labels and readable paragraphs).
   - Bump `.tier-pill`, `.btn-sm` (`TEST DUMMY`, `ADD SHIELD`, `SLOTS / SHIELDS`, `NEW RIVALS (★20)`), and `#rackToShopBtn` to **`min-height: 44px`**.
   - Expand `.slot-clear` hit area using `padding: 6px; min-width: 28px; min-height: 28px;` (or a clean corner pill) so unslotting doesn't require pixel-accurate tapping.

5. **Focus, touch ergonomics & reduced-motion JS wiring**
   - Add `touch-action: manipulation` on buttons, slots, cards, and nav items in [styles.css](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/styles.css).
   - Add clear `:focus-visible` outline (`2px solid var(--cyan); outline-offset: 2px;`) for buttons, slots, cards, and `.search-input`.
   - Add `Escape` key handler to close top-most dismissable modal (`artZoomModal`, `mutModal`).
   - Respect `window.matchMedia('(prefers-reduced-motion: reduce)').matches` (plus an in-game toggle!) in `arena.js`, `battle.js`, and `weaponModalBox.shake` to tone down shake & flashes.

6. **Settings/Info screen & destructive-action safety**
   - Upgrade `#screen-info` ([template.html](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/template.html#L192-L202)) with a **Back button**, **SFX toggle**, **Haptics toggle**, and **Reduce Shake/Flash toggle**.
   - Move `RESET SAVE DATA` into a visually separated "Danger Zone" footer and replace native `confirm()` ([game.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L1732)) with a styled in-game confirmation modal.

**Phase 3 Exit Check**
- Playwright `measureViewport` reports: `0` small buttons (`<44px`), `0` text under `10px`, `landscape-844x390` keeps **both** the item grid and the Forge Anvil visible and tappable with no horizontal overflow.
- Fresh screenshots show zero toast collisions across Forge/Dummy/Mutation/Rack/Shop/Battle.

---

## Phase 4 — Copy Polish, Visual Cohesion & Performance *(Finish Line)*

Turns a great game into a shippable mobile gem.

1. **Declutter the Sell Counter** ([game.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L1453-L1472))
   - Currently prints the price **4 times** (`★ 31`, `SELL FOR 31 COINS!`, `PASS (FORFEITS ★31) · 2 LEFT`, `Passing forfeits ★31 — you can't go back!`).
   - Simplify to: big `★ 31` in the offer box, **`ACCEPT OFFER`** (or **`SELL · ★31`**) primary button, **`NEXT BUYER (2 LEFT)`** secondary button, and drop the redundant footnote.

2. **Clean up minor code/version drift**
   - Align version label (`v2` vs `v3`) across `template.html`, `README.md`, and `battle.js` (e.g., `v3`).
   - Remove unused CSS `.arena-btn-row-v3` ([styles.css](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/styles.css#L1462)).

3. **Polish mixed-art cohesion & checkerboard thumbnails**
   - On Rack/Shop/Battle/Dex/Sell weapon cards, replace or soften the baked dark checkerboard behind HD weapon thumbnails so they sit on the same clean dark-slate gradient pedestal used in the Forge hero modal ([02-first-weapon-dummy.png](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/playtest-run/02-first-weapon-dummy.png)).
   - Optional larger art pass: smooth HD customer portraits (matching the HD weapons/items) if you want one unified visual style instead of pixel portraits + HD weapons.

4. **Optional bundle-size optimization (for online/GitHub Pages)**
   - The `5.44 MB` single-file `index.html` is great for zero-dependency offline sharing (`file://`), so **keep `build.ps1` producing a single-file build** for phone file-sharing.
   - If you deploy to GitHub Pages (`dist/`), consider a secondary `dist/` mode that serves WebP images externally + lazy-loads T3–T5 HD weapon art to cut first-load download dramatically on mobile cellular.

5. **Endgame longevity (optional Phase 4+)**
   - Add a **"Daily Challenge"** (seed from date: e.g., forge a weapon matching today's customer + type + silly target for a bonus prize) or **Weapon Mastery Badges** (collect all 8 mutations / win a 5-streak / beat an Arena Boss) to give players a reason to keep coming back after Rank 8.

---

## Suggested Execution Order

1. **Quick Win Batch (~15–30 min):** Phase 1 items 1, 2, 3, 5 + Toast fix + `#forgeBtn` steady pulse + Sell screen dedup.
2. **Balance Batch (~20 min):** Phase 2 items 1–4 + economy math check + Dex hints.
3. **Mobile Polish Batch (~30–45 min):** Landscape 2-column grid, top safe-area inset, font/touch-target floors, `:focus-visible` / `touch-action` / Settings toggles / Reset modal.
4. **Re-verify:** Run `.\build.ps1` → `.\verify.ps1` → `playtest_full.mjs` and inspect updated screenshots side-by-side against the baseline run in [playtest-run](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/playtest-run/).

---

## Phase 5 — Feature Expansion Backlog *(Playtest Feedback & Owner Specs)*

Tracked in full in [requirements.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/requirements.md):
- **Combos & Types (`REQ-COMBO-01`–`07`):** Quirky non-elemental types (`Cosmic`, `Quantum`, `Famous`, `Poor`, `Media`, `Stinky`, `Slippy`), intuitive trait inheritance, bad/anti-synergy combos, tiered Boosters (`Guitar Amp` → `Car Turbo` → `Nitro Injection Kit`), pop-culture Easter-egg recipes, forged-weapon fusion (*Jade Cocoon* / *Frog Log* style), and `Precision` stat for crit-bar width (`Ruler` / `Calipers`).
- **Battle & Progression (`REQ-BATTLE-01`–`05`):** Ambiguous win odds, Shenmue-style QTE Dodge/Parry, expendable active mutation attacks, Speed vs. Heavy-Hit DPS pacing, and Boss tier gateways + mutation unlocks.
- **Characters, UI & Discovery (`REQ-CHAR-01`–`03`, `REQ-ONBOARD-01`):** *Road Rash*-style rival banter/reactions, persona-themed combos, exaggerated *Micro Machines* / *Puzzle Fighter* battle animations & avatar statuses, and organic low-handholding discovery.
- **App Shell & Updates (`REQ-MENU-01`, `REQ-PWA-01`):** Main Menu with multi-slot saves and forced GitHub `main` client updates that preserve saves (unless breaking). *(Note: `REQ-AUDIO-01` soundtrack is In Progress in a separate stream and excluded from this planning scope.)*
