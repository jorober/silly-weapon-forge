# Silly Weapon Forge — Playtest & Feature Requirements

Structured requirements distilled from playtester feedback and owner feature specs.

> **Status Summary:** Phase 5 (Milestones 5A–5D) is **implemented & verified** in v4 (`REQ-COMBO-01..07`, `REQ-BATTLE-01..06`, `REQ-DUMMY-01`, `REQ-CHAR-01..03`, `REQ-ONBOARD-01`, `REQ-MENU-01`, `REQ-PWA-01`). `REQ-AUDIO-01` is integrated via the parallel music stream (`src/music.js` + `assets/audio/`).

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
- **REQ-AUDIO-01 — Chillhop / Light-Jazz Soundtrack** *(Status: Parallel Stream — integrated in `src/music.js` + `assets/audio/`)*
  Add a relaxing, non-repetitive chillhop / subdued-jazz soundtrack (inspired by *Cities: Skylines* and *SimCity 4*, slightly less jazzy) with mute/volume controls.
