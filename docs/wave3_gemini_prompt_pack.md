# Wave 3 Gemini Prompt Pack — HD Combat UI, Per-Tier Arena Backgrounds & Music

Ready-to-copy prompts and drop-in specs for **Wave 3** (`Workstreams 5, 6, 7`), aligned with [art_bible.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/art_bible.md), [background_video_prompts.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/background_video_prompts.md), and [audio_and_feel_bible.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/audio_and_feel_bible.md).

## Quick-Start Cheat Sheet

| Part | What You Generate | Reference(s) You Attach | Where You Drop Everything | What Happens Next (Tell Me) |
| :--- | :--- | :--- | :--- | :--- |
| **1. HD Combat UI** | `ui_brace_frame.png`, `ui_parry_frame.png`, `ui_counter_frame.png` | [crit_gauge_trim.webp](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/ui/crit_gauge_trim.webp) + [gear_slot.webp](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/ui/gear_slot.webp) | [drop_here/](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/drop_here/) | Tell me **"Assets are dropped"** *(I'll sort, ingest, verify, & build)* |
| **2. Arena Backgrounds** | `bg_tier_01.png` – `bg_tier_20.png` | Matching biome image from [assets/webp/bg/](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/bg/) | [drop_here/](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/drop_here/) | Tell me **"Assets are dropped"** *(I'll sort & run `export_backgrounds.mjs --tiers`)* |
| **3. Music** | `forge_04`, `forge_05`, `arena_02`, `boss_01`, `victory_02` (`.mp3`/`.wav`) | *(None — text prompt only)* | [drop_here/](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/drop_here/) | Tell me **"Assets are dropped"** *(I'll master to `-16 LUFS` & run `build.ps1`)* |
| **4. Legacy HD Upgrades** | `hairbobble+rocks.png`, `cushion+rocks.png` *(+ optional `avatar_*.png`)* | [banana+nunchucks__...jpg](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/hd_weapons_sheets/banana+nunchucks__bat+ducttape__bubblewrap+sponge__cushion+ducttape.jpg) *(weapons)* / [knight__...jpg](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/hd_customers_sheets/knight__knight_defeat__grandma__principal.jpg) *(avatars)* | [drop_here/](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/drop_here/) | Tell me **"Assets are dropped"** *(I'll sort, defringe, export WebP, & build)* |

### Simple 2-Step Workflow for You
1. **Generate:** Open Gemini, attach the reference image(s) listed for that section, and paste the prompt.
2. **Drop Everything in One Folder:** Save every downloaded file with its exact filename into **`drop_here`** (`C:\Users\Josh\.gemini\antigravity\scratch\silly-weapon-forge\drop_here`). Then just tell me it's ready—I'll sort every file into the right folder, run all ingest/mastering/QA scripts, and rebuild!

### Copy-Paste Windows Folder Paths (Explorer / Browser File Picker)

**Single Drop-In Folder (save ALL generated files here):**
- `C:\Users\Josh\.gemini\antigravity\scratch\silly-weapon-forge\drop_here`

**Reference Image Folders (paste folder path, then pick the file):**
- **UI Refs (Part 1):** `C:\Users\Josh\.gemini\antigravity\scratch\silly-weapon-forge\assets\webp\ui` → pick `crit_gauge_trim.webp` and `gear_slot.webp`
- **Biome Refs (Part 2, Tiers 1–20):** `C:\Users\Josh\.gemini\antigravity\scratch\silly-weapon-forge\assets\webp\bg` → pick:
  - **T1–4:** `bg_biome_1_scrapyard.webp`
  - **T5–8:** `bg_biome_2_poolside.webp`
  - **T9–12:** `bg_biome_3_arcade.webp`
  - **T13–16:** `bg_biome_4_reactor.webp`
  - **T17–20:** `bg_biome_5_vault.webp`
- **HD Weapon Ref (Part 4):** `C:\Users\Josh\.gemini\antigravity\scratch\silly-weapon-forge\assets\hd_weapons_sheets` → pick `banana+nunchucks__bat+ducttape__bubblewrap+sponge__cushion+ducttape.jpg`
- **HD Character Ref (Part 4 optional):** `C:\Users\Josh\.gemini\antigravity\scratch\silly-weapon-forge\assets\hd_customers_sheets` → pick `knight__knight_defeat__grandma__principal.jpg`

---

## Part 1 — Workstream 7: HD Combat UI Frames (`Brace`, `Parry`, `Counter`)

### Style Anchor & Drop-In Rules
1. **Attach Both References** (folder: `C:\Users\Josh\.gemini\antigravity\scratch\silly-weapon-forge\assets\webp\ui`):
   - [crit_gauge_trim.webp](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/ui/crit_gauge_trim.webp)
   - [gear_slot.webp](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/ui/gear_slot.webp) *(for brass/metal shading & line weight)*
2. **Drop Raw Outputs Into:** [assets/hd_ui_cutout/](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/hd_ui_cutout/) (`C:\Users\Josh\.gemini\antigravity\scratch\silly-weapon-forge\assets\hd_ui_cutout`) using the exact filenames below (`ui_brace_frame.png`, `ui_parry_frame.png`, `ui_counter_frame.png`).
3. **Agent Ingest & QA (I'll run this once you drop them):**
   ```powershell
   node tools/export_webp.mjs
   node tools/verify_transparency.mjs
   ```
   *(Exports to [assets/webp/ui/](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/ui/) as `ui_brace_frame.webp`, `ui_parry_frame.webp`, `ui_counter_frame.webp`.)*

### 1. Brace Dial Housing — `ui_brace_frame.png` (`1:1` Square · Target `440×440`)
Save to: `assets/hd_ui_cutout/ui_brace_frame.png`

```text
Generate ONE single 1:1 square 2D game UI bezel/frame asset in Saturday-Morning HD Cartoon style matching the attached crit_gauge_trim reference (forged gunmetal-iron metal with chunky brass corner rivets, bold dark plum-black #120D1D tapered ink outlines, crisp two-tone cel-shading, glossy comic specular highlights, NO pixel art).

SUBJECT [ui_brace_frame — Circular Shield Brace Dial Bezel]:
- A thick circular forged-iron buckler ring bezel centered in the 1:1 frame, styled like a comical heavy-duty workshop shield rim.
- Four chunky brass bolt rivets with tiny stylized shield-crest lugs at the 12, 3, 6, and 9 o'clock compass points, plus subtle forged metal bevel highlights around the outer rim.
- CRITICAL TRANSPARENCY / OPEN CENTER: Both the outer corners outside the circular ring AND the large circular interior hole (at least 72% of the diameter) must be 100% uniform, flat, solid warm off-white (#F6F3EC) so the live animated dial needle and timing arc render cleanly inside!
- STRICTLY FORBIDDEN: NO needle, NO gauge arc, NO inner fill, NO glow gradients bleeding onto #F6F3EC, NO drop shadow, NO text, NO letters, NO numbers, NO watermarks.
```

### 2. Parry Trace Frame — `ui_parry_frame.png` (`1:1` Square · Target `440×440`)
Save to: `assets/hd_ui_cutout/ui_parry_frame.png`

```text
Generate ONE single 1:1 square 2D game UI bezel/frame asset in Saturday-Morning HD Cartoon style matching the attached crit_gauge_trim reference (forged gunmetal-iron metal with chunky brass rivets, bold dark plum-black #120D1D tapered ink outlines, crisp two-tone cel-shading, glossy comic specular highlights, NO pixel art).

SUBJECT [ui_parry_frame — Square Forged-Iron Parry Lockplate Bezel]:
- A sturdy rounded-square forged-iron workshop frame hugging the outer 12% perimeter of the 1:1 canvas.
- Chunky brass rivets in all four corners, miniature crossed-blade iron emblem brackets accenting the left and right midpoints, and subtle beveled anvil-steel edges.
- CRITICAL TRANSPARENCY / OPEN CENTER: The entire large inner square window (at least 76% of width and height) AND the outer rounded corners must be 100% uniform, flat, solid warm off-white (#F6F3EC) so the live 3x3 glowing parry nodes and swipe lines render cleanly inside!
- STRICTLY FORBIDDEN: NO grid lines, NO dots/nodes inside the window, NO inner backdrop fill, NO glow bleeding onto #F6F3EC, NO drop shadow, NO text, NO letters, NO numbers, NO watermarks.
```

### 3. Counter Rhythm Frame — `ui_counter_frame.png` (`4:3` Landscape · Target `520×392`)
Save to: `assets/hd_ui_cutout/ui_counter_frame.png`

```text
Generate ONE single 4:3 landscape 2D game UI bezel/frame asset in Saturday-Morning HD Cartoon style matching the attached crit_gauge_trim reference (forged gunmetal-iron metal with chunky brass rivets, bold dark plum-black #120D1D tapered ink outlines, crisp two-tone cel-shading, glossy comic specular highlights, NO pixel art).

SUBJECT [ui_counter_frame — Forged-Iron Counter Rhythm Board Bezel]:
- A sturdy rounded-rectangle forged-iron arcade frame hugging the outer ~10% perimeter of the 4:3 canvas.
- Chunky brass rivets in all four corners, miniature orange-gold lightning-chevron metal brackets bolted onto the top-left and top-right shoulders, and a sleek thin recessed metallic rail trim near the top edge (framing a rhythm bar).
- CRITICAL TRANSPARENCY / OPEN CENTER: The entire large open inner rectangle (at least 78% of width and height) AND the outer rounded corners must be 100% uniform, flat, solid warm off-white (#F6F3EC) so the live pulsing counter rings and top rhythm bar render cleanly inside!
- STRICTLY FORBIDDEN: NO circles/targets inside the window, NO inner backdrop fill, NO glow bleeding onto #F6F3EC, NO drop shadow, NO text, NO letters, NO numbers, NO watermarks.
```

---

## Part 2 — Workstream 6: Per-Tier Battle Arena Backgrounds (`bg_tier_01` – `bg_tier_20`)

### Global Framing & Drop-In Rules (All 20 Tiers)
1. **Attach Matching Biome Reference** (folder: `C:\Users\Josh\.gemini\antigravity\scratch\silly-weapon-forge\assets\webp\bg`):
   - **Tiers 1–4 (`B1 · Scrapyard`):** [bg_biome_1_scrapyard.webp](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/bg/bg_biome_1_scrapyard.webp)
   - **Tiers 5–8 (`B2 · Poolside`):** [bg_biome_2_poolside.webp](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/bg/bg_biome_2_poolside.webp)
   - **Tiers 9–12 (`B3 · Neon Arcade`):** [bg_biome_3_arcade.webp](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/bg/bg_biome_3_arcade.webp)
   - **Tiers 13–16 (`B4 · Reactor`):** [bg_biome_4_reactor.webp](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/bg/bg_biome_4_reactor.webp)
   - **Tiers 17–20 (`B5 · Cosmic Vault`):** [bg_biome_5_vault.webp](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/bg/bg_biome_5_vault.webp)
2. **Drop Raw Outputs Into:** [assets/hd_stages_raw/](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/hd_stages_raw/) (`C:\Users\Josh\.gemini\antigravity\scratch\silly-weapon-forge\assets\hd_stages_raw`) as `bg_tier_01.png` … `bg_tier_20.png` (or `.jpg`).
3. **Agent Ingest & Build (I'll run this once you drop them):**
   ```powershell
   node tools/export_backgrounds.mjs --tiers
   .\build.ps1
   ```
   *(Exports `16:9` horizontal to `720×440` `.webp` inside [assets/webp/bg/](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/bg/).)*
- **Horizon & Readability Lock (MANDATORY):**
  - Combat floor horizon line sits cleanly at **`y = 70%`** (bottom 30% is an unobstructed flat fighting pad).
  - Center combat band (`y = 25%–70%`) stays slightly softer in value contrast (`30–60%` value range) so bright saturated foreground weapons, avatars, and damage numbers stay razor-readable.
  - **Zero characters, zero weapons, zero UI, zero text, zero foreground obstructions.**

### Ready-to-Copy Prompts for All 20 Tiers (Pre-Merged — Just Copy & Paste)

> **Tip:** `bg_biome_1_scrapyard` .. `bg_biome_5_vault` already exist as biome fallbacks. Once WS 6 plumbing is in, the game will automatically fall back to the nearest lower available tier/biome — so you can drop in tiers in any order!

---

#### Biome 1 · Scrapyard (`T1–T4`) — Attach `bg_biome_1_scrapyard.webp`

##### `bg_tier_01.png` — T1 · Principal Strict (`WOOD`)
Save to: `drop_here/bg_tier_01.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Sunlit schoolyard blacktop & patchy grass courtyard behind a chain-link fence, yellow hopscotch chalk lines on the combat pad, stacked cardboard detention boxes, wooden benches, puffy afternoon clouds.
```

##### `bg_tier_02.png` — T2 · Coach Whistle (`WATER`)
Save to: `drop_here/bg_tier_02.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Outdoor suburban PE turf & scuffed rubber track pad, red dodgeball rack and orange cones pushed cleanly to the back fence, silver bleachers, sprinkler mist sparkling in golden sunlight.
```

##### `bg_tier_03.png` — T3 · Bobo the Clown (`NEUTRAL`)
Save to: `drop_here/bg_tier_03.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Backyard carnival driveway pad, striped red-and-cream pop-up circus tent backdrop, colorful triangular pennant flags, stacked balloon crates and hay bales tucked behind the wooden fence.
```

##### `bg_tier_04.png` — T4 · Chef Sizzle (`FIRE`)
Save to: `drop_here/bg_tier_04.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Backyard barbecue patio deck with warm stone tiles, glowing brick pizza oven and smoking charcoal grill set back behind a low counter, string lights overhead, warm sunset sky.
```

---

#### Biome 2 · Poolside (`T5–T8`) — Attach `bg_biome_2_poolside.webp`

##### `bg_tier_05.png` — T5 · Splashy Stan (`WATER`)
Save to: `drop_here/bg_tier_05.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Bright checkerboard poolside patio tiles meeting a sparkling turquoise swimming pool behind the combat pad, striped beach umbrellas, diving board silhouette, sunny summer sky.
```

##### `bg_tier_06.png` — T6 · Grandma Betty (`WOOD`)
Save to: `drop_here/bg_tier_06.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Cozy oversized country kitchen hardwood floor pad, warm tiled backsplash with hanging copper pots and cooling pie shelves far in the back, sunny gingham-curtained window.
```

##### `bg_tier_07.png` — T7 · Sir Clank (`METAL`)
Save to: `drop_here/bg_tier_07.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Suburban cul-de-sac driveway dressed up like a cardboard medieval jousting courtyard, corrugated castle battlements taped to a garage door, trash-can heraldic shields, crisp afternoon sky.
```

##### `bg_tier_08.png` — T8 · Hank the Wrench (`FIRE`)
Save to: `drop_here/bg_tier_08.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Warm sunlit DIY backyard workshop apron with oil-stained concrete pad, open roll-up garage door revealing glowing welding sparks, wooden tool pegboard and stacked tires in the back.
```

---

#### Biome 3 · Neon Arcade (`T9–T12`) — Attach `bg_biome_3_arcade.webp`

##### `bg_tier_09.png` — T9 · Skater Zeke (`ELECTRIC`)
Save to: `drop_here/bg_tier_09.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Scuffed concrete backyard skate-park half-pipe deck at dusk, colorful sticker-bombed wooden ramps curving cleanly behind the horizon, glowing teal-and-magenta string lights overhead.
```

##### `bg_tier_10.png` — T10 · DJ Sparkles (`FIRE`)
Save to: `drop_here/bg_tier_10.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Polished dark-wood roller-rink dance floor pad, giant sparkling disco ball hanging high in the rafters, warm magenta/gold equalizer light panels glowing softly along the back wall.
```

##### `bg_tier_11.png` — T11 · Arcade Ace Penny (`METAL`)
Save to: `drop_here/bg_tier_11.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Retro patterned arcade carpet floor pad, rows of softly glowing teal-and-purple vintage arcade cabinets and pinball machines recessed along the back wall, neon ceiling tubes.
```

##### `bg_tier_12.png` — T12 · Ninja Kev (`WOOD`)
Save to: `drop_here/bg_tier_12.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Polished tatami-mat attic dojo floor pad, paper shoji sliding screens glowing with soft lantern light, hanging wooden training rack and starry skylight window far in the back.
```

---

#### Biome 4 · Reactor (`T13–T16`) — Attach `bg_biome_4_reactor.webp`

##### `bg_tier_13.png` — T13 · Professor Goop (`WATER`)
Save to: `drop_here/bg_tier_13.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Checkered school-cafeteria-turned-alchemy-lab tile floor pad, bubbling oversized lime-green glass soup vats and brass pipes softly recessed behind, steam vents and teal bounce light.
```

##### `bg_tier_14.png` — T14 · Dr. Fizz (`ELECTRIC`)
Save to: `drop_here/bg_tier_14.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Riveted steel-grate mad-scientist laboratory walkway, twin copper Tesla coils crackling soft cyan arcs in the background, chalkboard equations (abstract squiggles, NO text) and glowing flasks.
```

##### `bg_tier_15.png` — T15 · Rocket Ronnie (`FIRE`)
Save to: `drop_here/bg_tier_15.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Scorched concrete backyard stunt launchpad, red-and-white checkered blast barriers behind the horizon, towering DIY soda-rocket gantry silhouette, dramatic orange-dusk clouds.
```

##### `bg_tier_16.png` — T16 · Collector Carl (`METAL`)
Save to: `drop_here/bg_tier_16.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Gleaming marble museum-vault showroom floor pad, glass display cases holding silly golden relics softly lit behind velvet ropes, brass spotlights and rich teal-navy walls.
```

---

#### Biome 5 · Cosmic Vault (`T17–T20`) — Attach `bg_biome_5_vault.webp`

##### `bg_tier_17.png` — T17 · Capt. Crunchbeard (`WATER`)
Save to: `drop_here/bg_tier_17.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Weathered wooden pirate galleon deck pad sailing across a glowing starry twilight sea, coiled rigging and billowing mainsail framed far behind, warm swaying deck lanterns.
```

##### `bg_tier_18.png` — T18 · Queen Butterscotch (`FIRE`)
Save to: `drop_here/bg_tier_18.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Polished caramel-and-gold banquet hall floor pad, towering golden candy-pillar arches and velvet drapes in the background, warm chandelier glow and gleaming royal trophy alcoves.
```

##### `bg_tier_19.png` — T19 · Archmage Wobble (`METAL`)
Save to: `drop_here/bg_tier_19.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Stone astronomical wizard-tower terrace pad, floating brass astrolabe rings and stacked spellbook shelves recessed behind an arched parapet, swirling indigo starry sky.
```

##### `bg_tier_20.png` — T20 · Zorp from Mars (`ELECTRIC`)
Save to: `drop_here/bg_tier_20.png`
```text
Create a 16:9 2D hand-painted Saturday-Morning HD Cartoon battle arena background matching the attached biome reference style (crisp bold #120D1D cartoon ink linework on architectural edges, warm cel-shaded storytelling illustration, NO pixel art, NO 3D realism, NO characters, NO text).

COMPOSITION LOCK (STRICT):
- Flat, open, unobstructed combat floor occupying the bottom 30% of the frame (horizon line at y = 70% from top).
- Keep the middle combat band (y = 25% to 70%) slightly softer in contrast and saturation so bright foreground cartoon fighters and VFX pop cleanly.
- Zero foreground props blocking the combat lane.

STAGE BRIEF:
Polished obsidian-and-gold cosmic UFO arena platform, sweeping starry magenta-and-cyan nebula dome, hovering ringed planets and glowing tractor-beam pillars in the far distance.
```

---

## Part 3 — Workstream 5: Music Prompt Pack & Drop-In Spec

### Sonic DNA (Locked From Original Soundtrack Prompts)
- **Era & Touchstones:** **1998 Japanese PlayStation / Sega Saturn menu & arcade music**, *SimCity 4* & *Gran Turismo* lounge grooves.
- **Core Palette:** Warm muted/rounded electric bassline (with subtle slap accents), dusty Fender Rhodes electric piano chords, crisp jazzy snare rimshots or soft acoustic brush snare, gentle vibraphone shimmer accents, warm analog vinyl texture, and punchy retro funk brass (for battle/stingers).
- **Strict Negatives (Always Include):** `purely instrumental, no vocals, no rock guitars` (plus `no heavy metal drums` on battle/boss, and `seamless steady groove with no dramatic drops` on ambient). *(Updated v6.2: tasteful Rhodes, vibraphone, sax, muted brass, or jazz organ solos are now welcome since full 2.5–3 min tracks play continuously in the background.)*

### Original Reference Prompts (Saved for Continuity)
- **`forge_02` (Original — `162.60s` live):**
  > `1998 Japanese PlayStation menu music, warm bass-led acid jazz groove, 92 BPM, groovy muted electric bassline with subtle slap accents, mellow dusty Rhodes electric piano chords, crisp jazzy snare rimshots and light hi-hats, playful and cozy late-90s workshop vibe, warm analog vinyl texture, seamless steady groove with no big build-ups, purely instrumental, no vocals, no rock guitars, no organ solos`
- **`forge_03` (Original — `177.20s` live):**
  > `Late-1990s SimCity 4 and Gran Turismo lounge music, 90 BPM, laid-back trip-hop drum beat with soft acoustic brush snare, warm Fender Rhodes chords, gentle vibraphone shimmer accents, deep mellow rounded bassline, cozy sunlit inventive workshop mood, steady hypnotic loopable rhythm without dramatic drops, purely instrumental, no vocals, no guitars, no sax solos`
- **`stinger_fusion` (Original — `5.05s` live):**
  > `Short triumphant 1998 Sega Saturn and PlayStation arcade item-unlock fanfare, bright jazzy electric piano and punchy retro funk brass chord cascade resolving on a sparkling warm major-9th chime, upbeat and satisfying, purely instrumental, no vocals`

---

### Ready-to-Paste Prompts for New / Extended Tracks

#### 1. `forge_01` (Extended ~2.5–3 min Replacement) or `forge_04` (New Ambient Track)
Target: `assets/audio/forge_04` *(or overwrite `assets/audio/forge_01`)*
```text
1998 Japanese PlayStation workshop menu music, Gran Turismo 2 lounge and Shibuya-kei acid jazz groove, 94 BPM, bouncy warm upright-and-electric bassline, dusty Rhodes electric piano 9th chords, playful marimba and vibraphone plucks, crisp light brushed snare and subtle shaker groove, cozy inventive craft-shop afternoon vibe, warm analog tape texture, seamless steady 3-minute loopable groove with no big build-ups or dramatic drops, purely instrumental, no vocals, no rock guitars, no organ solos, no sax solos
```

#### 2. `forge_05` (New Late-Night Tinkerer Ambient Track)
Target: `assets/audio/forge_05`
```text
Late-1990s SimCity 4 and PlayStation RPG town-shop lounge music, 88 BPM, mellow downtempo trip-hop drum groove with crisp snare rimshots and soft hi-hats, warm Fender Rhodes chord progression, subtle muted clavinet rhythms, deep rounded electric bassline, twinkling glockenspiel accents, cozy midnight gadget-workshop atmosphere, warm vinyl dust texture, steady hypnotic groove with no sudden drops or swells, purely instrumental, no vocals, no guitars, no sax solos, no organ solos
```

#### 3. `arena_02` (New Upbeat Battle Track — Sega Saturn / PS1 Arcade Jazz-Funk)
Target: `assets/audio/arena_02`
```text
1998 Sega Saturn and Japanese PlayStation arcade fighting-game battle music, high-energy Shibuya-kei jazz-funk fusion, 126 BPM, punchy slap electric bassline, bright percussive Rhodes and Wurlitzer electric piano stabs, tight crisp breakbeat funk drums with snappy snare, playful retro funk brass horn hits, goofy upbeat slapstick showdown energy, warm late-90s arcade synth sparkle, continuous driving loopable rhythm with no long quiet intros, purely instrumental, no vocals, no heavy rock guitars, no metal drums
```

#### 4. `boss_01` (Optional Tier Gate Boss Battle Track — High-Stakes Retro Funk-Fusion)
Target: `assets/audio/boss_01`
```text
1998 Japanese PlayStation and Sega Saturn arcade boss-battle theme, urgent playful jazz-funk fusion, 132 BPM, driving slap-bass riff with syncopated funk breaks, dramatic punchy retro brass section hits, bright staccato Rhodes electric piano chords, crisp energetic snare fills and cowbell accents, mischievous Saturday-morning cartoon showdown intensity, tight loopable arcade groove without long ambient intros, purely instrumental, no vocals, no heavy metal guitars
```

#### 5. `victory_02` (Optional New Victory Results-Screen Groove)
Target: `assets/audio/victory_02`
```text
1998 PlayStation and Gran Turismo arcade results-screen celebration music, cheerful upbeat acid jazz-funk groove, 108 BPM, sunny Rhodes electric piano major-9th chords, bouncy joyful electric bassline, crisp jazzy drum kit with bright ride cymbal, sparkling vibraphone flourishes and playful short retro brass accents, warm triumphant cozy vibe, smooth loopable groove, purely instrumental, no vocals, no rock guitars, no sax solos
```

---

### Target Drop-In Filenames & Mastering Commands
1. Save raw `.mp3`/`.wav` files from Gemini anywhere local (e.g., `raw_music/`).
2. Tell me where you saved them—I'll run the mastering command below to output `-16 LUFS` 48 kHz stereo `.webm` + `.m4a` into [assets/audio/](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/audio/), then run `.\build.ps1` (which automatically detects all present audio slots and hashes [assets/audio/](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/audio/) into [sw.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/sw.js) `ASSET_CACHE`).

| Slot | Auto-Detected Track IDs in [src/music.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/music.js) | Recommended Mastering Command |
| :--- | :--- | :--- |
| **Ambient** | `forge_01`..`forge_06`, `shop_01`..`shop_02` | `node tools/master_audio.mjs --in <raw.mp3> --out-base assets/audio/forge_04 --full --lufs -16` |
| **Battle** | `arena_01`..`arena_03` | `node tools/master_audio.mjs --in <raw.mp3> --out-base assets/audio/arena_02 --full --lufs -16` |
| **Boss Battle** *(falls back to `battle` if absent)* | `boss_01`..`boss_02` | `node tools/master_audio.mjs --in <raw.mp3> --out-base assets/audio/boss_01 --full --lufs -16` |
| **Victory** | `victory_01`..`victory_02` | `node tools/master_audio.mjs --in <raw.mp3> --out-base assets/audio/victory_02 --full --lufs -16` |

---

## Part 4 — Legacy Pixel-Art & Flat-Icon HD Upgrades (From Art Audit)

An audit of `assets/` found **2 remaining live pixel-art weapons** from the retired Dec 20 sheet (`hairbobble+rocks.webp`, `cushion+rocks.webp`) and **4 simpler flat vector UI avatar icons** (`avatar_player`, `avatar_player_defeat`, `avatar_swimmer`, `avatar_swimmer_defeat`). Drop all generated replacements into `drop_here/` with the exact filenames below.

### A. Replace the 2 Pixel-Art Weapons (`1:1` Square · Target `160×160`)
- **Attach Reference:** `C:\Users\Josh\.gemini\antigravity\scratch\silly-weapon-forge\assets\hd_weapons_sheets` → pick `banana+nunchucks__bat+ducttape__bubblewrap+sponge__cushion+ducttape.jpg`

#### 1. `hairbobble+rocks.png` — Scrunchie Slingshot
Save to: `drop_here/hairbobble+rocks.png`
```text
Generate ONE single 1:1 square 2D game weapon sprite in Saturday-Morning HD Cartoon style matching the attached HD weapon reference (bold dark plum-black #120D1D tapered ink outlines, vibrant cel-shading, glossy comic specular highlights, NO pixel art, NO pixelation, NO dithering).

SUBJECT [hairbobble+rocks — Scrunchie Slingshot]:
- A forked wooden Y-branch slingshot wrapped with strips of silver duct tape at the grip and decorated with a tiny gold star hairclip.
- Stretched between the forks is a fluffy pink fabric scrunchie acting as the elastic band, launching a grumpy cartoon pebble rock with furrowed angry eyebrows and tiny motion lines.
- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) background across the entire canvas.
- STRICTLY FORBIDDEN: NO ground shadow, NO text, NO numbers, NO boxes, NO borders, NO watermarks, NO pixel grid.
```

#### 2. `cushion+rocks.png` — Brick-Stuffed Pillow
Save to: `drop_here/cushion+rocks.png`
```text
Generate ONE single 1:1 square 2D game weapon sprite in Saturday-Morning HD Cartoon style matching the attached HD weapon reference (bold dark plum-black #120D1D tapered ink outlines, vibrant cel-shading, glossy comic specular highlights, NO pixel art, NO pixelation, NO dithering).

SUBJECT [cushion+rocks — Brick-Stuffed Pillow]:
- A plump pastel sky-blue ruffled bedroom pillow printed with cute fluffy white clouds and tiny yellow stars.
- The bottom seam is ripped open and hastily patched with strips of silver duct tape, revealing heavy jagged gray boulders/rocks crammed inside, with two tiny white feathers floating above and comic impact lines below.
- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) background across the entire canvas.
- STRICTLY FORBIDDEN: NO ground shadow, NO text, NO numbers, NO boxes, NO borders, NO watermarks, NO pixel grid.
```

### B. Optional HD Upgrade for 4 Flat-Vector UI Avatar Icons (`1:1` Square · Target `320×320`)
- **Attach Reference:** `C:\Users\Josh\.gemini\antigravity\scratch\silly-weapon-forge\assets\hd_customers_sheets` → pick `knight__knight_defeat__grandma__principal.jpg`
- **Drop Into:** `drop_here/` as:
  - `avatar_player.png` *(cheerful tinkerer kid with spiky brown hair, cyan workshop goggles on forehead, teal overalls)*
  - `avatar_player_defeat.png` *(same tinkerer kid looking dizzy/comically defeated with crooked goggles & band-aid)*
  - `avatar_swimmer.png` *(confident sporty kid with spiky blonde hair, cyan swim goggles, teal tank top, gold whistle/medal)*
  - `avatar_swimmer_defeat.png` *(same swimmer kid comically soaked/dizzy with crooked swim goggles & band-aid)*

```text
Generate ONE single 1:1 square 2D chibi character bust portrait in Saturday-Morning HD Cartoon style matching the attached character reference sheet (bold #120D1D tapered ink outlines, crisp two-tone cel-shading, expressive cartoon eyes, NO pixel art, 100% flat solid #F6F3EC off-white background, NO ground shadow, NO frame, NO text):

SUBJECT: [INSERT ONE OF THE 4 DESCRIPTIONS ABOVE]
```

