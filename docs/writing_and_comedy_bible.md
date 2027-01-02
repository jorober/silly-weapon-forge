# Silly Weapon Forge — Writing & Comedy Bible (v6)

> **Status:** Single source of truth for **all** player-facing copy, weapon descriptions, persona banter packs, Opponent Dex bios, wardrobe names & tags, trait micro-tooltips, and Zero-Slop UI text.
>
> **Promoted From:** `Authoring Style Rules (Grounded Comedy Standard)` in [COMBO_DESCS_BATCH_PLAN.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/COMBO_DESCS_BATCH_PLAN.md)
> **Enforced Automatically By:** `tools/next_desc_batch.mjs --validate`

---

## 1. The Grounded Comedy Standard

Every joke in Silly Weapon Forge comes from **real-world physics and recognizable objects** colliding awkwardly — never random "spork humor."

### Core Principles
1. **Funny and silly, never random:** Every line must make immediate physical sense based on what the objects actually are if someone taped, bolted, stuffed, or swung them together. Never mash unrelated item flavor text or drop non-sequiturs.
2. **Plain ASCII only (`0x20`–`0x7E`):** Strictly NO smart quotes (`“ ” ‘ ’`), NO em-dashes (`—`), NO en-dashes (`–`), NO ellipses glyphs (`…`), and NO emoji inside data strings validated by `tools/next_desc_batch.mjs`. Use straight quotes, `--` or `-`, and `...`. *(UI chrome icons/pills use separate SVG/badge layers defined in `docs/ui_and_ux_bible.md`.)*
3. **Zero formulaic openings:** Never open weapon descriptions with `"Blends..."`, `"Combines..."`, `"Fuses..."`, `"A mix of..."`, or `"Overclocked ... supercharged by"`.
4. **Deadpan practicality beats loud exaggeration:** Treating a ridiculous backyard contraption like serious hardware is funnier than shouting adjectives.

### Good vs. Bad Examples
- *Bad (random flavor-mashing):* `"Upgrades grandma's chili stirrer to jet speed, painting the doghouse orange."`
- *Good (grounded wit):* `"Half spoon, half whisk, and completely unable to decide whether it is fighting or baking."`
- *Bad (nonsense):* `"Dumps targets tail-first into plush sofa foam, politely coughing up two lost pennies."`
- *Good (physical cause-and-effect):* `"Makes you slip right off your feet, then politely catches you on a couch cushion."`
- *Good (deadpan practicality):* `"A flashlight taped to a toaster so you can see exactly how badly you burned the bread."`

### Banned Patterns & Crutch Lexicon (Synced 1:1 with `tools/next_desc_batch.mjs`)
Reject any weapon description matching these patterns or crutches:

- **Formulaic Openers & Legacy Text:** `^Blends\b`, `^Combines\b`, `^Fuses\b`, `^A mix of\b`, `^Overclocked .* supercharged by`, `duct tape, hope`, `Definitely safe-ish`
- **Banned Random-Crutch Words:** `spacetime`, `bedtime`, `curfew`, `shadow puppet` / `shadow-puppet`, `pretzel`, `2019`, `2042`, `zip code` / `zip-code`, `into orbit` / `low orbit`, `raccoon`, `potato wedge`, `neighbor's roses`, `doghouse`, `mystery dishwater`, `picture day`, `Einstein`, `librarian`, `mailbox`, `ballet`
- **Conditional Ban:** `chili` is banned unless one of the two ingredients is `dragonchili`

---

## 2. Weapon Descriptions (`src/combo_descs.js` — 6,105 Total Combos)

- **Coverage Goal:** Preserve all `3,495` already-authored bespoke entries (`112` in `src/recipes.js` + `3,383` in `src/combo_descs.js`); finish remaining **`2,610`** combinations (`Batches 9–13`) in parallel without modifying existing entries.
- **Length:** Sweet spot **`52–100` chars**; hard validator bounds **`40–115` chars**; trimmed single line; zero duplicates across the entire catalog.
- **Sentence-Structure Variety:** At least **`45%`** of entries in any batch should **NOT** open with a present-tense 3rd-person verb (`Swings...`, `Tapes...`, `Sends...`). Rotate across:
  - Noun phrases (`"A..."`, `"Half A, half B..."`)
  - Two-beat setup / punchlines (`"X. Y."`)
  - Contrast frames (`"Great for X, terrible for Y."`)
  - Deadpan verdicts (`"Technically..."`, `"Looks like..."`, `"You..."`)
- **Booster Combos:** Describe a grounded mechanical exaggeration of that exact Booster (`Mini Guitar Amp`, `Car Turbocharger`, `Nitro Injection Kit`) powering up that specific host item (louder, hotter, faster, harder to steer).
- **20-Tier Era Compatibility:** `tools/next_desc_batch.mjs` auto-detects 5-tier (`T1–T5`) and upcoming 20-tier Biome Era (`E0–E5`) catalogs without changing any key (`a+b` alphabetical canonical order).

---

## 3. Persona Banter Packs (11 Existing + 9 New 20-Tier Personas)

### Speech-Bubble Length Caps (Prevents Mid-Word Truncation!)
| Bucket | Max Chars | Purpose |
| :--- | :---: | :--- |
| `preTaunts` (3 lines) | **`<= 48`** | Opening arena taunt & speech bubble |
| `hurtLines` (3 lines) | **`<= 42`** | Short bark when hit |
| `bigHitLines` (2 lines) | **`<= 38`** | Shout on crit or Boss Special |
| `winLines` (2 lines) | **`<= 52`** | Post-match rival victory gloat |
| `loseLines` (2 lines) | **`<= 54`** | Post-match defeat reaction on Victory screen |

*Rules:* Plain ASCII, zero random crutches, voice must reflect the character's everyday job/hobby and signature weapon combo. Keep existing 11 personas intact except when tightening any legacy line that overflows speech bubbles (`principal` taunt fix in Wave 3).

### Voice Guides & Anchor Lines for the 9 New Tier Gate Bosses
| ID | Name | Tier · Element | Signature Combo | Voice Archetype | Anchor Line |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `coach` | **Coach Whistle** | T2 · `WATER` | `waterballoon+yoyo` | Loud gym-class tyrant obsessed with reps & hustle | `"Drop and give me 20 dodges, rookie!"` |
| `chef` | **Chef Sizzle** | T4 · `FIRE` | `toaster+woodenspoon` | Panic-mode line cook treating duels like dinner rush | `"ORDER UP! Extra crispy knuckles comin' hot!"` |
| `hank` | **Hank the Wrench** | T8 · `FIRE` | `waffleiron+plunger` | Overconfident DIY dad/foreman solving everything with torque | `"Needs more torque -- and probably more fire!"` |
| `zeke` | **Skater Zeke** | T9 · `ELECTRIC` | `vacuum+skateboard` | 90s driveway daredevil calling combat moves like skate tricks | `"Watch this kickflip straight into your HP bar!"` |
| `penny` | **Arcade Ace Penny** | T11 · `METAL` | `bowlingball+pinballbumper` | Competitive 80s token queen trash-talking like a pinball champ | `"Insert coin to keep losing, chump!"` |
| `goop` | **Professor Goop** | T13 · `WATER` | `freezegun+slimevat` | Giddy cafeteria alchemist proud of failed lunch experiments | `"Mystery meat was only Phase One!"` |
| `ronnie` | **Rocket Ronnie** | T15 · `FIRE` | `jetpack+nitrocan` | Reckless stunt daredevil allergic to brakes and safety waivers | `"Brakes are just extra weight, baby!"` |
| `butterscotch` | **Queen Butterscotch** | T18 · `FIRE` | `dragonchili+spooncrown` | Spoiled miniature snack monarch issuing kitchen decrees | `"Off with their lunchbox!"` |
| `wobble` | **Archmage Wobble** | T19 · `METAL` | `lightninghammer+meteorchunk` | Clumsy storm wizard improvising half his spells | `"I cast -- oops -- BIG BONK!"` |

---

## 4. Opponent Dex Bios (`DEX > OPPONENTS`)

- **Length:** `80–140` characters, plain ASCII, 1–2 punchy sentences.
- **Structure:** Who they are + why they fight with their signature household weapon + grounded comedic flaw (no lore dumps, no stat percentages).
- **Example:** *"Spent twelve summers confiscating foam noodles from the deep end. Still refuses to dry off before a match."*

---

## 5. Wardrobe Cosmetic Names & Flavor Tags (`SHOP > WARDROBE`)

- **Name Length:** 2–4 words, concrete noun + silly modifier (e.g., `Backyard Bucket Helm`, `Duct-Tape Jacket`, `Cardboard Crown`).
- **Tag Length:** `<= 65` characters, plain ASCII.
- **Voice Split:**
  - **18 Coin-Bought Shop Cosmetics:** Cheeky thrift-store / backyard-DIY pride (*"Dented tin bucket upgraded with one piece of red tape."*).
  - **6 Boss / Dex Trophy Drops:** Earned badge-of-honor tone referencing the rival (*"Won straight off Principal Strict's desk. Still slightly bent."*).
- **Zero Stat Misleading:** Never imply cosmetics add PWR, DEF, HP, or crit bonuses.

---

## 6. Trait Micro-Tooltips (7 Physical Traits · `0–1` Cap)

Every weapon shows **at most 1** tappable Physical Trait chip (Slot 1 wins ties during crafting/fusion). Tapping any chip opens a 1-line auto-dismissing micro-popover using these exact canonical strings:

| Trait | 2-Word UI Chip | Canonical 1-Line Popover Text (Plain ASCII) |
| :--- | :--- | :--- |
| **`BOUNCY`** | `2ND BOING` | `Gold Crits & every 3rd hit bounce for +35% bonus dmg.` |
| **`STICKY`** | `GOO SLOW` | `Hits apply Goo (max 3x, 6s): -7% rival speed per stack.` |
| **`SLIPPY`** | `TRIP SLIDE` | `Every 2nd rival attack trips: -30% dmg & -15% recovery.` |
| **`LOUD`** | `HORN BLAST` | `Start of fight: +22% your bar, -18% theirs, +25% 1st hit.` |
| **`STINKY`** | `STINK DOT` | `Applies Stink (max 2x, 9s): 2.5% max HP dmg every 4.5s.` |
| **`COSMIC`** | `WARP PIERCE` | `Ignores 0.75x weakness, +10% Void dmg, +12% Crit width.` |
| **`ROYAL`** | `GOLD BOUNTY` | `Start w/ 10% shield HP. Gold Crits drop +8% bonus coins.` |

*(UI layer prepends matching emoji/SVG icon only on rendered pills — never inside plain-ASCII validator files.)*

---

## 7. Zero-Slop UI Copy & Locked Terminology

### Canonical Player-Facing Terms
| Use This | Never Use | Reason |
| :--- | :--- | :--- |
| **`Arsenal`** | `Rack`, `Weapon Rack` | Single unified inventory term everywhere |
| **`Turn Bar` / `Race Track`** | `ATB` | Self-explanatory visual metaphor |
| **`Standard`** | `STD` | Eliminates awkward abbreviation |
| **`TOTAL EARNED`** | `TOTAL SALES` | Matches actual metric (includes battle coins) |
| **`SCRAP (FREE)`** | `SELL (★0)` | Clearly communicates unsellable T0 slot clearing |
| **`Spent ★X · Recoup 48% (Max 50%)`** | `Net -★X` (red) | Positive salvage framing for <=50% resale cap |
| **`WATCH` / `TRACE!` · `LISTEN` / `TAP!` · `BRACE`** | Multi-word QTE instructions | Readable under ticking minigame timers |
| **`♪ TAP FOR MUSIC`** | `SOUND: ON` (when blocked) | Prevents accidental mute on first tap |

### Copy Cuts (Zero Botsplaining, Zero Dev Math & Plain-English Rule)
- **Plain-English Rule (No RPG/Dev Jargon):** Explain every mechanic in short, friendly everyday English a casual player understands on the first read. Never use dev/RPG shorthand like `"glass-cannon"`, `"mutual 1.5x"`, `"base 5 ring"`, `"eldritch"`, `"proc"`, `"DPS"`, `"meta"`, or unexplained keywords (`"2x Ward"` -> `"soften their big hits"`).
- **Progressive Disclosure:** Do not spoil locked late-game elements, tiers, or mechanics in the Guide or filters before the player unlocks them; introduce them on the Boss Victory unlock screen first.
- Cut tutorial sentences where visual affordances do the work (`"Pick 2 items"`, `"Tap to inspect"`, `"Tap STRIKE in the gold zone!"`, `"GOLD CRIT · GREEN HIT"`).
- Cut AI filler prose (`"Pure unfettered weapon fusion..."` -> `"No element · Free"`).
- Cut leaked balancing formulas in customer cards (`"+45% at high silly, HUGE bonus for honk/poof..."` -> concise preference chips like `♥ PWR`, `✕ SOFT`).
- Keep `SILLY` retired from all player-facing UI labels and tooltips.
