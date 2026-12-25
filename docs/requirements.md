# Silly Weapon Forge — Playtest & Feature Requirements

Structured requirements distilled from playtester feedback and owner feature specs.

---

## 1. Combo System, Types & Weapon Qualities

- **REQ-COMBO-01 — Quirky Non-Elemental Type System & Matchup Matrix**
  Expand beyond (or replace) generic elemental types with intuitive, comedic types and a rock-paper-scissors effectiveness chart.
  - Examples from feedback: `Cosmic` / `Quantum` (scale/size-shifting combos), `Famous` (strong vs `Poor`, weak vs `Media`), `Stinky`, `Slippy`, `Poor`, `Media`, `Precision`.
- **REQ-COMBO-02 — Intuitive Trait Inheritance**
  Base items must naturally pass their obvious physical/comedic properties onto the forged weapon (e.g., `Banana` → `Slippy`).
- **REQ-COMBO-03 — Bad / Anti-Synergy Combos**
  Support comical "bad" combinations that backfire and reduce weapon effectiveness (e.g., `Frying Pan + PVA Glue` → *Non-Stick Glue*).
- **REQ-COMBO-04 — Tiered Booster Items**
  Add dedicated "Booster" ingredients that amplify an existing property/type of the paired item rather than replacing it (e.g., T1 `Guitar Amp`, T2 `Car Turbo`, T3 `Nitro Injection Kit` — making cold colder, big bigger, fast faster).
- **REQ-COMBO-05 — Famous / Pop-Culture Easter-Egg Combos**
  Include recognizable iconic combinations (e.g., `Torch + Sabre-Tooth Tiger Tooth` → *Light Sabre*, `Hedgehog + Screwdriver` → *Sonic Screwdriver*, `Battery + Hammer` → *Auto Hammer*).
- **REQ-COMBO-06 — Weapon-to-Weapon Fusion**
  Allow players to combine two already-forged weapons from the Rack into a new hybrid/upgraded weapon (inspired by *Jade Cocoon* and *Rogue Galaxy*'s Frog Log).
- **REQ-COMBO-07 — Precision Stat for Crit Bar Width**
  Make crit-bar width a **Precision** weapon quality influenced by ingredients (e.g., `Ruler` widens the crit zone; higher-tier `Calipers` widen it further), complementing or replacing flat per-use bar shrinkage.

---

## 2. Battle System & Progression

- **REQ-BATTLE-01 — Ambiguous Win Odds**
  Remove or obscure the exact numerical win percentage (where >67% currently lets players ignore crits) so outcomes feel uncertain and crits/active play always matter.
- **REQ-BATTLE-02 — Active QTE Dodge / Parry**
  Add timed QTE prompts (Shenmue-style) during enemy attacks allowing the player to **Dodge** or **Parry** incoming hits.
- **REQ-BATTLE-03 — Mutations as Expendable Combat Abilities**
  Convert weapon mutations into active, expendable battle resources (a button to trigger an extra/special strike) rather than purely passive value/stat multipliers.
- **REQ-BATTLE-04 — Speed vs. Heavy-Hit DPS Model**
  Give weapons a **Speed** quality so light/fast weapons attack more frequently while bulky weapons hit harder less often, balancing combat around DPS.
- **REQ-BATTLE-05 — Bosses as Tier Gateways & Mutation Unlocks**
  Use Boss battles to gate access to higher item tiers, and unlock new mutations for the player after a boss uses them in combat.

---

## 3. Characters, Visuals & Organic Discovery

- **REQ-CHAR-01 — Road Rash-Style Rival Personas**
  Opponents should mock/trash-talk before battle, show beaten-up states as they take damage, and deliver distinct post-match victory/defeat lines.
- **REQ-CHAR-02 — Persona-Themed Signature Combos**
  Give rivals custom weapon combos reflecting their identity (e.g., a Swimmer combining `Banana + Hammock` → *Speedo*).
- **REQ-CHAR-03 — Exaggerated Battle Animations & Avatar Statuses**
  Render opponent-specific enemies and animations on the battle screen with exaggerated combat callouts (`CRITICAL ATTACK!`) and expressive winning/crying avatar states (inspired by *Micro Machines* and *Super Puzzle Fighter*).
- **REQ-ONBOARD-01 — Organic, Low-Handholding Learning**
  Hold back explicit upfront tutorials; let players discover mechanics, type matchups, and combo rules organically through experimentation, NPCs, and bosses.

---

## 4. Application Shell, Audio & Live Updates

- **REQ-MENU-01 — Main Menu & Multi-Slot Saves**
  Add a Main Menu screen with Start/Continue and multiple Save Slots (create, load, overwrite, delete).
- **REQ-PWA-01 — Forced Version Updates Without Save Loss**
  Support pushing updates to GitHub `main` and forcing clients (PWA / Service Worker / cache-busting) onto the latest build automatically while preserving existing save slots (unless a release explicitly marks a breaking schema change).
- **REQ-AUDIO-01 — Chillhop / Light-Jazz Soundtrack** *(Status: In Progress — tracked in a separate parallel stream; excluded from Phase 5 planning scope)*
  Add a relaxing, non-repetitive chillhop / subdued-jazz soundtrack (inspired by *Cities: Skylines* and *SimCity 4*, slightly less jazzy) with mute/volume controls.
