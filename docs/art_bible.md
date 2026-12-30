# Silly Weapon Forge — Canonical Art Bible (v6)

> **Status:** Single source of truth for **all** Silly Weapon Forge v6 art, style locks, sight-gag briefs, pixel anchor grids, stage horizons, transparency QA gates, and generation pipelines.
>
> **Companion Appendices:**
> - Legacy 90-Star-Recipe Sight-Gag Catalog: [weapon_art_bible.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/weapon_art_bible.md) *(§3–§4 only; §1 pixel-art template is RETIRED)*
> - Initial 100 Base Item Sheet Ledger: [base_item_art_plan.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/base_item_art_plan.md)
> - Voice & Copy Rules: [writing_and_comedy_bible.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/writing_and_comedy_bible.md)
> - Source Plan: [plan_5_art_opponents_avatars.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/v6_plans/plan_5_art_opponents_avatars.md)

---

## 1. House Style Lock (MANDATORY — Pixel Art Retired)

> [!CAUTION]
> **RETIRED & FORBIDDEN:** The legacy pixel-art prompt template in `docs/weapon_art_bible.md` §1 (*"Lush 64-Bit Neo-Arcade HD Pixel Art"*) is **permanently retired**. Never reference it in batch scripts, subagent prompts, or web prompt packs. Generating pixel grids, dithering, or chunky square pixels violates the v6 House Style Lock.

### Locked Visual Style: **Saturday-Morning HD Cartoon (Bold Ink & Cel-Shaded)**
- **Aesthetic Craft:** Modern 2D animated-comedy game illustration (*Cuphead* / *Brawl Stars* 2D icon craft / modern Cartoon Network slapstick energy) — crisp, high-definition smooth vector-inked cartoon art, **NOT** pixel art.
- **Linework:** Bold, confident dark plum-black (`#120D1D`) outer ink outlines with dynamic tapered line weight and slightly thinner interior construction lines.
- **Color & Shading:** Vibrant saturated colors, crisp **two-tone cel-shading** (one key shadow plane + one lit base plane), glossy white comic specular pops on metal/glass/plastic/eyes.
- **Backdrop (All Cutout Sprites):** 100% uniform, flat, solid warm off-white (`#F6F3EC`) background across the entire canvas for clean alpha keying and defringing.
- **Strictly Forbidden on All Cutouts:** Pixel grid, pixelation, dithering, muddy painterly blur, ground/cast/oval shadows underneath, vignettes, scenery, dividing lines, crosshairs, boxes, borders, frames, readable text, letters, numbers, signatures, or watermarks.

### Verified On-Disk Style Anchors
Upload these two reference sheets once per batch session (e.g., Gemini Files API `48h` TTL) so every generation call stays visually locked to the house style:

| Domain | Verified Anchor File | Covers |
|---|---|---|
| **Props / Weapons / Items / UI / Dummies** | `assets/hd_weapons_sheets/banana+nunchucks__bat+ducttape__bubblewrap+sponge__cushion+ducttape.jpg` | Weapons, recipes, base items, UI/mutation/gear icons, target dummies |
| **Chibi Characters / Personas / Cut-Ins / Avatars** | `assets/hd_customers_sheets/knight__knight_defeat__grandma__principal.jpg` | Chibi personas, defeat states, battle cut-ins, player avatar layers & wardrobe |

### Master `2×2` Sheet Prompt Template (`2K` `2048×2048` — Portraits, Cut-Ins, Dummies, Base Avatar)
```text
ART STYLE — Saturday-Morning HD Cartoon (Bold Ink & Cel-Shaded):
High-craft modern 2D animated-comedy game sprites (Cuphead / Brawl Stars 2D icon art / modern Cartoon Network energy — crisp smooth HD cartoon illustration, NOT pixel art). Bold, confident dark plum-black (#120D1D) ink outlines with dynamic tapered line weight, vibrant saturated colors, crisp two-tone cel-shading, glossy white comic specular highlights, lively exaggerated cartoon proportions, and unmistakable slapstick sight-gag humor. Strictly NO pixel grid, NO pixelation, NO dithering, NO muddy painterly blur.

LAYOUT & TECHNICAL SPEC (STRICT):
- Aspect ratio: 1:1 square (2048x2048) containing EXACTLY FOUR (4) completely separate floating sprites arranged cleanly in a 2x2 grid: TOP-LEFT, TOP-RIGHT, BOTTOM-LEFT, BOTTOM-RIGHT.
- Generous wide empty #F6F3EC margin around the outer border AND wide empty #F6F3EC gutters separating all 4 quadrants so NO parts, sparks, feathers, tears, hats, or weapon tips touch or cross into another quadrant.
- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) background across the entire canvas.
- STRICTLY FORBIDDEN: NO grid lines, NO dividing lines, NO crosshairs, NO boxes, NO borders, NO frames, NO ground/cast/oval shadows, NO scenery, NO speedlines (for cut-ins), NO readable text, NO letters, NO numbers, NO watermarks.
```

### Master `3×3` Sheet Prompt Template (`2K` `2048×2048` — Recipes, Items, UI Icons, Accessories)
```text
ART STYLE — Saturday-Morning HD Cartoon (Bold Ink & Cel-Shaded):
High-craft modern 2D animated-comedy game item sprites matching the attached style anchor — crisp smooth HD cartoon illustration, NOT pixel art. Bold dark plum-black (#120D1D) tapered ink outlines, vibrant saturated colors, crisp two-tone cel-shading, glossy white comic specular pops, exaggerated slapstick proportions. Strictly NO pixel grid, NO pixelation, NO dithering, NO muddy blur.

LAYOUT & TECHNICAL SPEC (STRICT):
- Aspect ratio: 1:1 square (2048x2048) containing EXACTLY NINE (9) completely separate floating items arranged cleanly in a 3x3 grid:
  ROW 1 (L, C, R) | ROW 2 (L, C, R) | ROW 3 (L, C, R).
- Generous wide empty #F6F3EC outer margin AND wide clean #F6F3EC gutters between every cell so NO parts, sparks, beams, or feathers touch another cell.
- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) background.
- STRICTLY FORBIDDEN: NO grid lines, NO boxes, NO frames, NO shadows underneath, NO scenery, NO hands/characters holding props, NO text, NO letters, NO numbers, NO watermarks.
```

### Transparency & Defringing QA Gate (`tools/verify_transparency.mjs`)
Every packed cutout sprite (weapons, items, UI icons, dummies, personas, cut-ins, avatar layers) must pass:
- **Corner Alpha:** All 4 corner pixels have alpha `<= 10`.
- **Transparent Area:** `>= 10%` of canvas pixels are fully transparent.
- **Cream Fringe Halo:** `< 8%` residual `#F6F3EC` fringe pixels (defringed via color decontamination in C# packers).
- **Enclosed Pockets:** Zero trapped `#F6F3EC` interior holes `> 20px` (closed-pocket sweep threshold lowered to `ct >= 25px` for `logo.webp` and enabled in `pack_hd_customers.ps1`).
- **Zero Opaque Snapshots:** `getWeaponSnapshotURL()` in `src/fusion_renderer.js` uses `clearRect` (zero opaque `fillRect`), allowing only a soft radial rarity glow that fades cleanly to `rgba(0,0,0,0)` before canvas edges.
- **UI Presentation:** Transparent thumbnail wells use `drop-shadow(0 4px 6px rgba(0,0,0,0.52))` over frosted glass panels — never opaque hex background boxes. Dead asset `assets/hd_ui_cutout/scene_menu_workshop.png` is marked for removal (`-35 KB`).

---

## 2. Weapons, Base Items, UI Icons & HD Critical Strike Gauge

### The 5 Comedy Design Rules
1. **Fuse the Physical Absurdity of Both Items:** Build an actual slapstick DIY contraption (crooked silver duct tape, bolts, sagging fabric, clashing materials) — never just paste one sticker on top of another.
2. **Bake Micro-Storytelling Props Directly Onto the Weapon:** Put visual punchlines players discover on tap-to-zoom (cracked lenses, stray feathers, sizzling butter, crooked warning tags with icons only).
3. **Expressive Faces & Motion Cues:** Any creature or character-item (rubber chicken, hedgehog, duck, tooth) pushes cartoon attitude — cross-eyed panic, sweat drops, grit teeth, sonic rings.
4. **Zero Readable Text:** Communicate strictly with silhouettes, icons, colors, and physical state (no letters, words, or numbers).
5. **Diagonal Hero Framing & Handle Anchor:** Point melee/launcher weapons **upper-right** at a classic arcade diagonal so silhouettes read cleanly at `55–68px` thumbnails and `224px` zoom cards. Keep the primary grip near normalized anchor **`(0.24, 0.78)`** so the Player Avatar Held-Weapon Rig mates cleanly in one universal pass (per-chassis overrides allowed for shields, chucks, and blasters).

### 2.1 Sight-Gag Briefs — 19 Missing HD Recipes (`160×160` WebP · `3 × 3×3` Sheets)
*Note: `glue+pan`, `sponge+toaster`, and `banana+ducttape` already ship as HD cutouts in `assets/webp/weapons/`. All 10 Easter Eggs and the remaining 9 Blunders below are queued for Wave 4A.*

#### 10 Secret Easter Egg Recipes
| Pair Key | Recipe Name | Core Sight Gag Brief |
| :--- | :--- | :--- |
| `sabretooth+torch` | **Light Sabre** | Heavy silver pocket flashlight hilt duct-taped around a curved ivory sabre-tooth fang glowing bright plasma-cyan along its razor edge, radiating bright electric halo arcs and comic humming rings. |
| `hedgehog+screwdriver` | **Sonic Screwdriver** | Chrome flathead screwdriver outfitted with a tiny wide-eyed spiky blue plush hedgehog clenched at the handle base, glowing electric blue tip emitting concentric sonic wave rings and tiny golden speed sparkles. |
| `battery+hammer` | **Auto Hammer** | Wooden claw hammer with a chunky yellow-and-black 9V battery aggressively criss-cross duct-taped onto the steel neck, crackling blue zig-zag wires and twitching vibration lines around the striking face. |
| `banana+hammock` | **The Swimmer's Speedo** | Ridiculously bright striped teal-and-yellow miniature beach hammock rigged with a curved glossy yellow banana tucked across the center band like heroic poolside armor, trailing sparkling water droplets. |
| `calipers+ruler` | **Precision Architect's Square** | Sleek steel laser calipers bolted at a razor-exact 90-degree angle onto a notched yellow wooden classroom ruler, projecting a crisp glowing cyan geometric crosshair spark from the corner tip. |
| `hammer+lightninghammer` | **Double-Worthy Mjolnir** | A regular humble wood-handled claw hammer comically double-bolted and taped straight onto a mythic glowing iron Norse storm hammer, crackling gold-and-cyan thunder bolts in twin opposing directions. |
| `battery+torch` | **Mega Searchlight** | Oversized chrome pocket flashlight strapped to a triple-stacked bundle of chunky 9V batteries with copper jumper clips, blasting a dazzling golden cone of searchlight beams and startled sparkle flares. |
| `hedgehog+skateboard` | **Blue Blur Cruiser** | Sticker-splattered wooden skateboard whose grip deck cradles a curled hyper-spinning cobalt spiky plush hedgehog mid-dash, throwing electric cyan friction arcs and trailing glittering golden ring sparkles. |
| `hammock+nunchucks` | **Lazy Ninja Sling** | Twin wooden nunchuck handles linked not by a chain, but by a floppy pastel striped beach hammock mid-twirl, carrying a tiny crumpled nap pillow and swooshing cartoon spin arcs. |
| `screwdriver+toaster` | **Voided-Warranty Zapper** | Retro chrome two-slot toaster with a rubber-handled screwdriver jammed recklessly into the left slot, launching blazing crispy golden toast slices crackling with violet-cyan static lightning arcs. |

#### 9 Missing Anti-Synergy Blunder Recipes
| Pair Key | Recipe Name | Core Sight Gag Brief |
| :--- | :--- | :--- |
| `firework+waterballoon` | **Damp Dud Rocket** | Red-and-white bottle rocket drooping limply with a sagging blue water balloon tied right onto its nose cone, spitting a tiny pathetic grey smoke puff and dripping lukewarm water droplets downward. |
| `bowlingball+paperplane` | **Grounded Paper Brick** | Crisp folded white notebook paper airplane catastrophically flattened and crushed downward beneath a glossy black 16-pound three-hole bowling ball taped to its belly, bent crinkled wings pointing helplessly down. |
| `freezegun+hotsauce` | **Lukewarm Soup Blaster** | Retro blue freeze blaster awkwardly cross-fed by a blazing red chili hot-sauce bottle meeting at a cloudy plastic nozzle that dribbles a sad beige puddle of lukewarm tomato soup and two confused tiny bubbles. |
| `cushion+megaphone` | **Muffled Whisper Tube** | White-and-red stadium megaphone stuffed so completely full of a plump pastel sofa cushion that only two limp feathers and a tiny shy cloud puff escape the bell mouth. |
| `sponge+vacuum` | **Clogged Suds Machine** | Vintage teal upright vacuum nozzle hopelessly jammed with a bloated yellow kitchen sponge overflowing thick soapy white foam bubbles and wheezing crooked exhaust puffs. |
| `magnet+woodenspoon` | **Zero-Pull Stirrer** | Chunky red industrial horseshoe magnet taped heroically to a plain flour-dusted wooden basting spoon, dangling confused tiny question-shaped dust motes as nothing magnetic responds at all. |
| `acidflask+sponge` | **Disintegrated Nothing** | Half-melted green glass science flask fizzing wildly atop a shriveled Swiss-cheese yellow sponge actively dissolving into rising cartoon vapor wisps and bubbly lime puddles. |
| `paperplane+vacuum` | **Instantly Shredded Jet** | Tiny white folded paper airplane sucked nose-first halfway into a roaring teal vacuum intake nozzle, confetti-like torn paper strips and frantic ink motion lines bursting backward. |
| `boomerang+glue` | **Never-Leaves-Hand Rang** | Curved wooden boomerang drenched in thick glossy dripping white super-glue strands forming a comical stubborn elastic web right across its grip center with tiny stuck motion lines. |

### 2.2 11 Base Items Upgraded from Flat Vector SVG to Painted HD (`112×112` WebP)
Replace the flat SVGs in `tools/render_hd_art.mjs` with painted Saturday-Morning HD Cartoon cutouts matching `assets/webp/items/`:

| Item ID | Name | Visual Brief |
| :--- | :--- | :--- |
| `guitaramp` | Mini Guitar Amp | Chunky black-and-brass practice combo amp with woven speaker grille, big red cranked dial knob, crackling electric cyan lightning sparks, and glossy chrome corners. |
| `torch` | Pocket Torch | Heavy brushed-steel flashlight with oversized yellow reflector lens, chunky knurled grip, rubber lanyard ring, and a bright warm golden beam flare. |
| `screwdriver` | Sonic-Tip Screwdriver | Teal-and-silver rubber-grip tool screwdriver with a gleaming precision flathead shaft humming with crisp electric cyan sonic tip sparks. |
| `battery` | Chunky 9V Battery | Boxy gold-and-charcoal 9V battery block with exaggerated twin chrome top snap terminals arcing tiny mischievous yellow electric zaps. |
| `carturbo` | Car Turbocharger | Glossy polished chrome snail-shell turbocharger impeller with a fiery orange turbine rim, red anodized intake ring, and dramatic speed puff arcs. |
| `hammer` | Claw Hammer | Solid oak-handled carpenter claw hammer with heavy forged steel head, curved pull claw, shiny beveled impact face, and subtle wood-grain lines. |
| `hammock` | Beach Hammock | Curled striped teal-yellow-coral canvas patio hammock tied with braided rope loops on both wooden spreader bars, bouncy soft fabric folds. |
| `hedgehog` | Spiky Plush Hedgehog | Adorable round cobalt-blue stitched plush hedgehog toy with wild swept-back felt quills, big glossy cartoon eyes, red felt sneakers, and button nose. |
| `nitrokit` | Nitro Injection Kit | Pressurized electric-blue anodized racing bottle with brass valve wheel, braided pressure hose, flame-shaped orange accent band, and frosty vapor wisps. |
| `calipers` | Laser Calipers | Precision brushed-steel machinist slide calipers with sharp measurement jaws, chunky brass locking screw, and a glowing bright-red laser dot on the tip. |
| `sabretooth` | Fossil Sabre-Tooth | Dramatic curved ivory prehistoric sabre-tooth fang capped with subtle golden fossil gleam, tiny hairline age cracks, and gleaming sharp tip specular. |

### 2.3 13 Painted UI Icons (`128–160px` WebP) + HD Critical Strike Gauge
- **8 Mutation Vials (`mut_*.webp`):** Distinctive glass containers with `#120D1D` ink and bright internal glow:
  - `mut_fizzy` (tilted cyan soda can exploding white mint foam plume), `mut_slime` (bubbling round flask overflowing thick neon-lime cafeteria goop), `mut_frost` (faceted glacial blue ice vial crusted with icicles & snow crystals), `mut_inferno` (black iron flask wrapped in roaring orange-red dragon flames), `mut_volt` (glass bulb bottle crackling bright yellow lightning coils), `mut_void` (swirling deep-violet vortex bottle pulling tiny stars inward), `mut_disco` (faceted mirrored disco-potion orb flashing magenta/gold/cyan gleams), `mut_cosmic` (miniature ringed galaxy trapped inside a glowing star-gold decanter).
- **5 Battle Gear Icons (`gear_*.webp`):**
  - `gear_shield` (criss-crossed silver duct-tape armor shield emblem), `gear_parry` (gleaming crossed steel parry spark burst), `gear_counter` (dynamic orange-gold counter-slash lightning bolt chevron), `gear_brace` *(NEW)* (chunky riveted iron buckler braced behind cyan impact waves), `gear_slot` (golden wall-mounted Arsenal weapon rack hook with sparkle glint).
- **HD Critical Strike Gauge (1 Channel-1 Trim Prop + Live Canvas):**
  - **Painted Housing Trim (`720×96` WebP):** Forged gunmetal-iron rail with chunky brass corner rivets, miniature painted cartoon anvil end-caps, recessed dark channel, and a glowing molten-gold sweet-spot crystal centered between **top and bottom diamond notches** (colorblind-safe shape cue). Zero baked-in text.
  - **Live Layer (`<canvas id="critGaugeCanvas">`, `360×52` HiDPI):** Drives the sweeping hammered-diamond striker, pendulum drift indicator, and gold/green spark bursts at 60fps.

---

## 3. 6 HD Target Dummies (`256×256` Pristine + Battered + Wreckage)

Each dummy ships as **2 transparent cutout states** (`<id>.webp` pristine + `<id>_battered.webp` at `<= 50%` HP) across **3 × `2×2` sheets**, plus **1 shared shattered wreckage prop** (`dummy_wreckage.webp`, Channel 1).

| Dummy ID | Element | Pristine Brief | Battered (`<= 50%` HP) Brief |
| :--- | :--- | :--- | :--- |
| `straw` | `WOOD` | Cheerful stitched burlap scarecrow on wooden stake with floppy straw hat, X-button eyes, plaid neck scarf, and bright straw tufts. | Crooked slipping hat, burst seam spewing loose straw, one popped button eye, comic white band-aid patch, dizzy expression. |
| `tincan` | `METAL` | Stacked glossy corrugated silver soup-can knight with bucket helm, bent spoon crest, painted bullseye chest, and rivet joints. | Deep jagged dents, sprung lid tilted sideways, loose flying rivets, crooked painted shield, wobbly steam puff. |
| `splash` | `WATER` | Stout wooden-hooped oak water barrel painted with bright cyan wave stripes, cork bung nose, and glossy splashing rim dome. | Cracked bulging staves strapped with leaking duct tape, shooting twin cyan water jets, popped cork flying out top. |
| `bbq` | `FIRE` | Round glossy red kettle charcoal grill on stubby tripod legs with glowing orange ember vents, happy smiling grate lid, and tiny chimney. | Tilted clanking lid, bright orange soot scorch marks, bouncing glowing coals, curling thick grey cartoon smoke plume. |
| `toasterbot` | `ELECTRIC` | Retro chrome two-slot toaster robot with stubby coil arms, glowing cyan pixel visor eyes, brass antenna, and crisp crumb tray feet. | Scorched bent casing, sprung glowing coils sparking blue lightning arcs, burnt black toast slices popped askew, spiral eyes. |
| `goldtrophy` | `NEUTRAL` | Gleaming solid-gold championship loving-cup trophy with winged handles, jewel-studded marble base, and exaggerated blinding sparkle flares. | Comically bent crooked handle, chipped gleaming rim, cracked base shedding loose gold dust and stars, wincing shine glint. |
| `dummy_wreckage` | *(Shared Prop)* | Scattered cartoon pile of snapped wood planks, curled bent springs, loose brass rivets, straw tufts, duct-tape curls, and tiny floating puff cloud. | *(Single KO pile sprite layered beneath burst particles)* |

---

## 4. Chibi Personas (`320×320`, 20 Unique Tier Gate Bosses)

### Proportions & Expression Grammar
- **Proportions:** Match `assets/hd_customers_sheets/knight__knight_defeat__grandma__principal.jpg` — ~**1:1 chibi head-to-body ratio**, bold readable silhouette, oversized expressive eyebrows and hands, crisp `#120D1D` ink, zero background box.
- **Normal Portrait (`<id>.webp`):** Confident cocky grin, brow tilt, or dramatic trademark pose leaning slightly toward center.
- **Defeat Portrait (`<id>_defeat.webp`):** Classic Saturday-morning slapstick defeat — crooked/flying hat or glasses, plump white band-aid on cheek or forehead, dizzy spiral or tightly pinched `> <` wincing eyes, comic waterfall tears or fluttering stars, open-mouthed shock.
- **Victory Framing (LOCKED):** `#bResultPortrait` floats at **`clamp(148px, 42vw, 188px)`** as a **pure transparent cutout** (`drop-shadow`, zero box or medallion ring) directly over the spinning golden `.b-res-sunburst`.

### Existing 10 Personas (Zero-Cost `320×320` Re-Pack from `1024×1024` Source Sheets)
`principal` (T1 WOOD), `clown` (T3 NEUTRAL), `grandma` (T6 WOOD), `knight` (T7 METAL), `dj` (T10 FIRE), `ninja` (T12 WOOD), `scientist` (T14 ELECTRIC), `collector` (T16 METAL), `pirate` (T17 WATER), `alien` (T20 ELECTRIC).

### 10 Painted Character Sheets (`5 × 2×2` @ `2K` — `swimmer` Upgrade + 9 New Tier Gate Bosses)

| ID | Name | Tier & Element | Normal Brief | Defeat (`_defeat`) Brief |
| :--- | :--- | :--- | :--- | :--- |
| `swimmer` | **Splashy Stan** | T5 · `WATER` | Tanned heroic chibi pool champ wearing neon cyan swim goggles perched on brow, bright yellow/teal swim cap, red whistle necklace, flexing bubbly biceps. | Goggles snapped crooked over one eye, blue waterfall tears mixing with water splashes, band-aid on nose, floppy dripping cap. |
| `coach` | **Coach Whistle** | T2 · `WATER` | Burly red-faced chibi PE teacher in sky-blue track whistle jacket, white sweatband, clipboard tucked under arm, puffing cheeks around a silver whistle. | Whistle launched mid-air on twisted lanyard, sweatband slipped over eyebrow, crumpled clipboard, stunned spiral eyes and puffing cheeks. |
| `chef` | **Chef Sizzle** | T4 · `FIRE` | Frantic mustachioed chibi line cook in puffy white toque, sauce-splattered apron, wild grin, fiery orange heat glow reflecting on raised brow. | Tall toque singed black and bent sideways, curly mustache drooping with soot smudge, dripping cheek tears, band-aid on nose. |
| `hank` | **Hank the Wrench** | T8 · `FIRE` | Stocky cheerful chibi DIY foreman in grease-stained denim overalls, orange hard hat with pushed-up welding goggles, thick bushy eyebrows, fierce smirk. | Hard hat spun backward emitting cartoon steam puffs, goggles fogged crooked, soot smear on cheek, biting lip with wincing eyes. |
| `zeke` | **Skater Zeke** | T9 · `ELECTRIC` | Cocky 90s chibi driveway daredevil with backward lightning-bolt cap, oversized teal sunglasses, spiked hair, scuffed yellow knee-pad shoulder strap. | Cap flying sideways, cracked sunglasses sliding off tip of nose, tangled hair sticking straight up with static zaps, wide shocked grin-wince. |
| `penny` | **Arcade Ace Penny** | T11 · `METAL` | Sharp-eyed 80s chibi token queen with neon visor headphones, chrome star-studded bomber jacket, big curly ponytail, confident bubble-pop smirk. | Visor cracked sideways, popped pink bubblegum stuck to her nose tip, crooked neon headphones, dramatic anime-comedy shock tears. |
| `goop` | **Professor Goop** | T13 · `WATER` | Bubbly chaotic chibi cafeteria alchemist in lime-stained lab coat, oversized thick round goggles, rubber dishwashing gloves, wild green-tipped hair. | Thick goggles filled halfway with sloshing neon slime, rubber glove drooping over forehead, slimy wig drooping, dizzy squiggle pupils. |
| `ronnie` | **Rocket Ronnie** | T15 · `FIRE` | Thrill-seeking chibi stunt daredevil in red-and-white striped racing helmet, checkered scarf fluttering wildly, soot-tinted aviator goggles, fearless grin. | Helmet cracked with spinning stars, racing scarf knotted around chin, singed eyebrows peeking past crooked goggles, dizzy tongue-out wince. |
| `butterscotch` | **Queen Butterscotch** | T18 · `FIRE` | Pompous tiny chibi snack monarch in golden ruffled cape, glittering oversized caramel-gem crown, smug curled pinky pose, ruby brooch. | Heavy crown tumbled sideways over one squinting eye, ruffled cape tangled around shoulders, dramatic royal sobbing tears, tiny cheek band-aid. |
| `wobble` | **Archmage Wobble** | T19 · `METAL` | Clumsy bearded chibi storm wizard with ridiculously tall drooping starry hat, oversized iron-rimmed glasses, bushy white eyebrows, surprised proud grin. | Giant starry hat collapsed completely across eyebrows, glasses twisted sideways, white beard fizzed upright like static wool, wide comical panic eyes. |

---

## 5. Battle Cut-Ins (`320×256` Transparent Action Poses)

Dramatic *Persona / Puzzle Fighter*-style diagonal overlays rendered live on `#battleCanvas` with **zero GIF/video bloat**.

### Pose Spec
- **`<id>_atk.webp` (`320×256`):** Dynamic forward-leaning **strike pose** — fierce clenched brow, weapon arm/shoulder swinging aggressively across frame, oversized foreground foreshortening toward the rival side (left→right for player, right→left for bosses/rivals).
- **`<id>_hit.webp` (`320×256`):** Exaggerated **slapstick recoil pose** — cheeks squished/flung backward, eyes slammed shut or popped spirals, flailing shoulders, dramatic mid-air lean.
- **STRICTLY NO Baked-In FX:** Do **NOT** draw speedlines, parallelogram banners, starbursts, text, or backgrounds into the sprite. Canvas 2D animates those behind the transparent cutout at 60fps:
  - Diagonal parallelogram banner ease-out-back (`0–110ms`)
  - Parallax comic speedlines
  - Damped squash-stretch + secondary slide impulse
  - `45ms` bright rim-flash pop
  - Floating comic sweat drops / sparks

### Locked Trigger Events & Rollout
1. **Active Mutation Blasts** (`650ms`, Player Custom Avatar + Held Weapon)
2. **Boss Special Attacks** (`620ms`, Boss `_atk` pose)
3. **Crits from Non-Boss Opponents** (`580ms`, Rival `_atk` + Victim `_hit` recoil)
4. **KO Finishers** (`820ms`, dual split-screen climax: Winner triumph vs Loser knock-back)
*(Standard player attacks and routine crits stay crisp on canvas without cut-in interruption.)*
- **Rollout:** 16 flagship personas × 2 poses = 32 cutouts (`8 × 2×2` sheets, `~480 KB`, lazy-loaded per battle `~30 KB`); remaining 4 personas use auto-rigged `320×320` lean/recoil fallback on Day 1. Controlled via Settings: **`Battle Cut-Ins: FULL | COMPACT | OFF`**.

---

## 6. Modular Player Avatar & Wardrobe Registration Grid (`320×320`)

### Canonical Pixel Anchor Grid (All Layers Must Register Exactly!)
```text
Canvas: 320 × 320 px (transparent RGBA)
┌─────────────────────────────────┐
│             y = 66  (Hat Crown) │
│        ●  (160, 128) Head Ctr   │
│        ─ ─  y = 144  (Eye Line) │
│        ─    y = 204  (Neck)     │
│                      ◎ (252,218)│ <- Right-Hand Weapon Grip
│                        mating w/│    weapon handle (0.24, 0.78)
└─────────────────────────────────┘
```
| Anchor | Coordinate | Rule |
| :--- | :--- | :--- |
| **Head Center** | `(160, 128)` | Center of cranium sphere across all hair, hats, and moods |
| **Hat Crown** | `y = 66` | Baseline resting brim/seat for hats/helmets; tall plumes rise into `y = 12..66` |
| **Eye Line** | `y = 144` | Horizontal center axis for faces, glasses, visors, goggles |
| **Neck Join** | `y = 204` | Overlap seam between Head Skin (`L3`) and Outfit/Armor collar (`L2b`) |
| **Weapon Grip** | `(252, 218)` | Center of right fist; binds to weapon normalized handle `(0.24, 0.78)` with chassis overrides for shields/chucks/blasters across `idle`, `attack`, `hit` |

### 10-Layer Compositing Order (`AvatarComposer` LRU Offscreen Cache `< 0.1ms` Blit)
1. `L0` **Aura / Back FX** (behind entire character)
2. `L1` **Back Cape / Back Hair** (behind shoulders)
3. `L2a` **Body Skin** (neck + arms + right fist base)
4. `L2b` **Outfit / Armor** (skin-independent torso/sleeves overlapping `y = 204` neck seam)
5. `L3` **Head Skin** (rounded chibi face base tinted by skin tone)
6. `L4` **Face** (4 styles × 3 combat moods: `idle`, `attack`, `hit`)
7. `L5` **Front Hair** (neutral-light grayscale/desaturated cel shading for clean HSL tinting across 8 hair colors)
8. `L6` **Eyewear** (anchored strictly on `y = 144`)
9. `L7` **Hat / Helmet** (anchored strictly on `y = 66` crown line)
10. `L8a` **Dynamically Held Equipped Weapon** (anchored at `(252, 218)` rotating across poses)
11. `L8b` **Front Hand Fingers Overlay** (clips cleanly over weapon grip shaft)

### Free Day-1 Base Creator
- **6 Skin Tones**, **6 Hairstyles × 8 Hair Colors** (48 combos), **4 Face Styles** (`idle`/`attack`/`hit`), **2 Starter Outfits** (*Forge Apron*, *Cozy Hoodie*), **1 Starter Eyewear** (*Brass Goggles*).

### 24 Wardrobe Cosmetics (`18` Coin-Bought Shop + `6` Trophy Drops LOCKED)
Zero pay-to-win stats — pure visual flex (`~★24,000` Shop coin sink, `7 × 2K` sheets total including base rig).

#### 18 Coin-Bought Shop Cosmetics (`SHOP > WARDROBE`)
| Slot | Tier | Cosmetic Name | Visual Taste Brief |
| :--- | :-: | :--- | :--- |
| Hat | T3 | **Backyard Bucket Helm** | Dented galvanized tin pail flipped upside down with cut-out eye notch, red duct-tape strap, and crooked feather taped to rim. |
| Hat | T8 | **Pirate Tricorne** | Oversized charcoal-felt three-cornered captain hat with chunky gold trim and comical bent yellow feather. |
| Hat | T12 | **Knight Plume Helm** | Chunky silver toy-knight visor helmet with flip-up grille, brass rivets, and puffy crimson horsehair crest. |
| Hat | T16 | **Wizard Starry Hat** | Tall slightly bent midnight-indigo velvet cone hat sparkling with bright painted gold moons and stars. |
| Eyewear | T1 | **Googly Prank Glasses** | Thick black-rimmed novelty glasses housing absurd mismatched oversized wobbly white googly eyes. |
| Eyewear | T4 | **Pixel Shades** | Glossy black angled retro arcade sunglasses with bold white diagonal block glare strips. |
| Eyewear | T7 | **Pool Champ Goggles** | Bulky translucent cyan swim goggles with thick neon-yellow strap and tiny water sheen dots. |
| Eyewear | T11 | **Appraiser's Monocle** | Oversized gleaming brass jeweler's monocle with crisp curved chain loop and sparkling glass glare. |
| Eyewear | T15 | **X-Ray Cyber Visor** | Sleek sweeping neon-green wraparound sci-fi visor with glowing diagnostic crosshair dot and silver ear pods. |
| Outfit | T2 | **Duct-Tape Jacket** | Lumpy quilted silver duct-tape biker vest over dark tee, complete with diagonal tape strips and brass zipper pull. |
| Outfit | T5 | **Grandma's Battle Sweater** | Cozy oversized burgundy-and-cream knitted crewneck with goofy patterned hearts/stars and sturdy rolled cuffs. |
| Outfit | T9 | **Pirate Galley Coat** | Flared deep-navy captain coat with chunky brass buttons, striped sash belt, and puffed white shirt collar. |
| Outfit | T12 | **Ninja Stealth Gi** | Crisp slate-black sleeveless dojo wrap tied tightly with crimson waist sash and padded forearm wraps. |
| Outfit | T16 | **Hazmat Lab Coat** | Bright safety-yellow buttoned scientist coat with oversized chest pockets, clipped wrench icon, and purple rubber cuffs. |
| Aura/Cape | T3 | **Towel Cape** | Striped sky-blue-and-white terrycloth beach towel tied proudly at neck with oversized wooden clothespin. |
| Aura/Cape | T7 | **Bubble Stream Aura** | Rising swirling arc of glossy iridescent cyan-and-pink soap bubbles framing shoulders cleanly. |
| Aura/Cape | T11 | **Disco Sparkle Halo** | Floating angled ring of shimmering magenta, cyan, and gold four-point mirror-ball glints behind head. |
| Aura/Cape | T17 | **Void Nebula Mantle** | Billowing deep-violet starfield cloak edged with glowing cosmic teal energy wisps and tiny painted stars. |

#### 6 Exclusive Prestige Trophy-Drop Cosmetics (Boss / Opponent Dex Milestones)
| # | Cosmetic Name | Slot | Unlock Milestone | Visual Taste Brief |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Cardboard Crown** | Hat | Defeat T1 Gate Boss (*Principal Strict*) | Corrugated brown cardboard crown held with crooked silver duct tape and shiny red foil sticker gems. |
| 2 | **Chef's Flame Toque** | Hat | Defeat T4 Gate Boss (*Chef Sizzle*) | Tall crisp white pleated chef toque crowned with vibrant glowing orange-gold cartoon flame tips. |
| 3 | **Arcade Neon Headphones** | Hat | Defeat T10 Gate Boss (*DJ Sparkles*) or KO 10 Opponents in Dex | Chunky glossy magenta-and-cyan padded DJ headphones flashing bright electric star ear-cup decals. |
| 4 | **Tesla Coil Crown** | Hat | Defeat T14 Gate Boss (*Dr. Fizz*) | Brushed copper-and-brass science-fair headband mounting twin mini coils crackling bright cyan arcs. |
| 5 | **Golden Duck Monarch Set** *(Golden Duck Monarch Crown + Golden Forge Armor)* | Hat + Outfit | Defeat T18 Gate Boss (*Queen Butterscotch*) / Complete 18 Opponent Dex Entries | Royal gleaming gold crown topped with a smug miniature rubber duck + polished gilded blacksmith armor apron with ruby buckle. |
| 6 | **Supernova Wings** | Aura | Defeat T20 Grand Champion (*Zorp from Mars*) | Dramatic radiant celestial star-gold and cosmic-magenta comic angel/rocket wings fanning cleanly behind shoulders. |

---

## 7. 8 Stage Horizons (`16:9` Backgrounds)

### Framing & Readability Rules
- **Mid-Frame Contrast Control:** Keep center combat band slightly desaturated and softer in value contrast (`30–60%` value range) so bright saturated foreground weapons, avatars, and bold damage popups stay razor-readable without visual clutter.
- **Zero Foreground Obstructions:** No silhouettes, railings, or tall props blocking combat lanes along the horizon line.

### 5 Biome Battle Arena Backgrounds (`720×440` WebP · Horizon `y = 70%`)
Boss fights apply a live Canvas lighting tint overlay on top of the active Biome background.

| Biome | Tiers | Horizon & Stage Brief |
| :--- | :-: | :--- |
| **B1 · Backyard Scrapyard** | `T1–T4` | Sun-warmed wooden privacy fence, patchy cartoon lawn dirt combat pad (`y = 70%`), stacked cardboard boxes, scattered stray tires, golden afternoon sky with puffy clouds. |
| **B2 · Kitchen & Poolside** | `T5–T8` | Bright checkerboard patio tiles meeting sparkling turquoise pool edge (`y = 70%`), striped umbrella canopies, distant outdoor grill & sunny kitchen pass-through window. |
| **B3 · Neon Arcade & Garage** | `T9–T12` | Scuffed concrete garage-arcade floor (`y = 70%`), warm teal/magenta glowing vintage cabinets softly recessed in back wall, hanging tool pegboard silhouettes, string lights. |
| **B4 · Mad Scientist Reactor** | `T13–T16` | Steel grate laboratory walkway (`y = 70%`), glowing bubbling glass containment tubes softly out of focus behind, brass piping, teal-and-lime ambient bounce lighting. |
| **B5 · Cosmic Chaos Vault** | `T17–T20` | Polished dark obsidian-and-gold vault platform (`y = 70%`), sweeping starry nebula dome, floating distant planet rings, suspended golden trophy pedestals, radiant cyan rim light. |

### 3 Dummy Workshop Backgrounds (`560×312` WebP · Horizon `y = 78%`)
| Workshop Stage | Dummies Hosted | Horizon & Stage Brief |
| :--- | :--- | :--- |
| **Timber Pegboard** | `straw`, `tincan` | Cozy warm workbench plank floor (`y = 78%`), hanging wooden pegboard back wall with soft tool silhouettes, warm skylight beam, coiled hose accent. |
| **Backyard Patio** | `splash`, `bbq` | Sunlit terracotta paver deck (`y = 78%`), wooden fence backdrop, climbing green ivy, fluttering bunting line overhead, bright breezy sky. |
| **Armored Vault Bay** | `toasterbot`, `goldtrophy` | Riveted gunmetal testing deck (`y = 78%`), yellow-black safety stripes kept flush on floor, overhead spotlight cones, padded blast-wall panels. |

---

## 8. Production Channel Routing & Hard Cost Guardrails

| Channel | Assets Routed | Tool / Model | Target Budget |
| :--- | :--- | :--- | :--- |
| **Channel 0 (Zero-Gen Local)** | Defringe re-packs, `320×320` re-pack of 10 existing personas, `forge_anim.webp` diet (`1,101 KB → ~550 KB`), Canvas Crit Gauge | Local PowerShell / Node (`pack_hd_*.ps1`, `export_webp.mjs`) | **`$0.00`** |
| **Channel 1 (Low-Vol Interactive)** | 5 Battle Biome BGs + 3 Dummy Workshop BGs + 1 HD Crit Gauge trim + 1 Dummy Wreckage + 1-off cell rerolls | Antigravity `image-generator` (Nano Banana) — Gemini Web prompt-pack fallback if throttled | **`$0.00`** API credits (`10` scenes) |
| **Channel 2 (High-Vol API Batch)** | `29` packed `2K` sheets: 19 Recipes (`3×3`×3), 11 Items + 13 UI Icons (`3×3`×3), 12 Dummy States (`2×2`×3), 20 Persona Portraits (`2×2`×5), 32 Cut-Ins (`2×2`×8), Avatar Base + 24 Cosmetics (`7` sheets) | Gemini API `gemini-nano-banana-2.1` **Batch API (`50%` off)** | **`~$0.79` base** (`$1.80` hard `--max-usd` cap) |

### 5 Mandatory Pipeline Guardrails
1. **1-Sheet Pilot Calibration:** Always dry-run (`--dry-run`) and generate **1 pilot sheet** (`~$0.05` sync), slice, and visually inspect the QA contact sheet before submitting any multi-sheet batch.
2. **Idempotent Skip:** Batch runner checks `assets/hd_*_sheets/` on disk and skips completed sheets so re-runs never double-bill.
3. **Hard Spend Cap:** Abort immediately if estimated spend exceeds `--max-usd`.
4. **Single-Cell Surgical Patching:** If 1 sprite on a 4- or 9-cell sheet defects, regenerate **ONLY that 1 cell** into `assets/hd_*_cutout/<id>.png` — never regenerate the whole sheet.
5. **Bundle Budget Discipline:** Re-encode `forge_anim.webp` to keep mobile first-paint load **`< 850 KB`** and offline single-file `index.html` **`~10.1–10.2 MB`** (well below the `15 MB` cap).
