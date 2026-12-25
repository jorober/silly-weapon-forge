# Gemini Web HD Weapon Batch Pack — 52 Weapons (`batch_005` + `batch_007`–`batch_010`)

All **5 sheets (52 weapons)** are already pre-registered in [sheets_manifest.json](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/hd_weapons_sheets/sheets_manifest.json) — including all **11 brand-new items** so `111 / 111` items will have bespoke HD weapon art once imported!

## How to Use in Gemini Web

1. **Attach 1 style-only reference image** at the start of the Gemini web chat (e.g., [batch_001.jpg](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/hd_weapons_sheets/batch_001.jpg) or [drive_03_rev1_a.jpg](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/hd_weapons_sheets/drive_03_rev1_a.jpg)) and tell Gemini to match **ONLY** its bold `#120D1D` ink outlines, vibrant cel-shading, and flat `#F6F3EC` backdrop (do not copy any weapons).
2. **Paste one fenced prompt block per turn** below (`batch_005.jpg`, `batch_007.jpg`, `batch_008.jpg`, `batch_009.jpg`, plus the `4×4` high-res test sheet `batch_010.jpg`).
3. **Save each generated image** with its exact short filename directly into `assets/hd_weapons_sheets/` (or upload to your Google Drive folder with those short names):
   - `batch_005.jpg` (`3×3` — 9 Tier 1 pairs)
   - `batch_007.jpg` (`3×3` — 9 pairs covering all 11 brand-new items!)
   - `batch_008.jpg` (`3×3` — 9 new Tier 1 combos)
   - `batch_009.jpg` (`3×3` — 9 new Tier 1 combos)
   - `batch_010.jpg` (`4×4` test sheet — 16 Tier 1 combos in 1 call!)
4. **Pack, WebP-export, build, and verify** locally (incremental — only newly dropped sheets get sliced and encoded):
   ```powershell
   powershell -ExecutionPolicy Bypass -File tools/pack_hd_weapons.ps1
   node tools/export_webp.mjs
   powershell -ExecutionPolicy Bypass -File build.ps1
   powershell -ExecutionPolicy Bypass -File verify.ps1
   ```

---

## Sheet 1: `batch_005.jpg` (`3×3` — 9 Tier 1 pairs, already registered)

Save to: `assets/hd_weapons_sheets/batch_005.jpg`

```text
Generate ONE single 1:1 square high-resolution image (2048x2048 if supported) containing EXACTLY NINE (9) completely separate floating weapon sprites arranged cleanly in a 3x3 grid: Row 1 Left/Center/Right, Row 2 Left/Center/Right, Row 3 Left/Center/Right.

STYLE REFERENCE RULE: Match ONLY the visual style of the attached reference image (bold dark plum-black #120D1D ink outlines with dynamic tapered line weight, vibrant saturated two-tone cel-shading, glossy white comic specular highlights, uniform flat solid warm off-white #F6F3EC backdrop, and clean wide empty gutters). Do NOT copy any weapons from the reference image!

ART STYLE — Saturday-Morning HD Cartoon (Bold Ink & Cel-Shaded):
High-craft modern 2D animated-comedy game item sprites (Cuphead / Brawl Stars 2D icon art / modern Cartoon Network energy — crisp smooth high-definition cartoon illustration, NOT pixel art). Bold dark plum-black (#120D1D) outlines, vibrant two-tone cel-shading, glossy white comic specular highlights, lively exaggerated slapstick sight-gag humor. Strictly NO pixel grid, NO pixelation, NO dithering, NO muddy painterly blur.

LAYOUT & TECHNICAL SPEC (STRICT):
- Aspect ratio: 1:1 square, 3x3 layout with EXACTLY 9 standalone floating weapons.
- Diagonal hero framing (pointing upper-right) so every silhouette reads punchy even at thumbnail size.
- Generous wide empty #F6F3EC margin around the outer border AND wide empty #F6F3EC gutters separating every row and column so NO parts, sparks, stink clouds, marbles, drips, or tips touch or overlap another cell!
- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) background across the entire canvas.
- STRICTLY FORBIDDEN: NO grid lines, NO dividing lines, NO crosshairs, NO boxes, NO borders, NO frames, NO ground/cast/oval shadows underneath any weapon, NO scenery, NO hands/characters holding weapons, NO text, NO labels, NO numbers, NO letters, NO watermarks.

EXACT 9 WEAPON CELLS (left-to-right, top-to-bottom):
- Row 1 Left [paperplane+ruler]: Bright yellow wooden classroom ruler (simple tick marks, NO numbers!) rigged as an aircraft-carrier launch rail with a crisp folded white paper stealth jet perched on top ready for takeoff, trailing golden launch sparks and motion lines.
- Row 1 Center [ducttape+marbles]: Heavy gleaming silver duct-tape roll bristling like a spiked disco-morningstar covered all over its sticky outer surface in glittering colorful glass cat-eye marbles, with one loose fluttering sticky tape tail flinging stray marbles.
- Row 1 Right [bubblewrap+woodenspoon]: Chili-stained wooden cooking spoon whose bowl is clumsily mummified in puffy translucent bubble-wrap padding secured with crooked silver tape, popping bright cartoon burst-stars and droplets of red chili.
- Row 2 Left [paperplane+plasticfork]: Crisp folded white paper airplane outfitted with a bent translucent white plastic cafeteria fork taped under its nose like an oversized bayonet-jousting spear, zooming with crisp comic speed lines.
- Row 2 Center [ducttape+yoyo]: Oversized glossy red yo-yo whose string has been replaced by a ridiculously wide silver strip of unspooling duct tape attached to a heavy silver tape roll, spinning wildly with sticky silver streamers and motion arcs.
- Row 2 Right [marbles+ruler]: Yellow wooden classroom ruler (simple tick marks, NO numbers!) bent back like a springboard catapult with silver tape, launching a sparkling rainbow arc of colorful glass cat-eye marbles off its snapping tip.
- Row 3 Left [bubblewrap+stinkysock]: Crusty green-striped gym sock hastily quarantined inside a sealed crinkly bubble-wrap containment pouch wrapped with silver tape, bulging comically as wavy green stink fumes escape from a popped bubble with a startled cartoon fly.
- Row 3 Center [paperplane+woodenspoon]: Chunky chili-stained wooden kitchen spoon with crisp folded white paper-airplane wings taped clumsily to both sides like a flying wooden glider-club, trailing comic wind curls and chili splatters.
- Row 3 Right [rubberband+yoyo]: Glossy red toy yo-yo rigged onto a massive stretched orange-tan giant rubber band like an overcharged bungee-slingshot mace, vibrating wildly with snappy cartoon twang lines and recoil sparks.
```

---

## Sheet 2: `batch_007.jpg` (`3×3` — covers ALL 11 brand-new items!)

Save to: `assets/hd_weapons_sheets/batch_007.jpg`

```text
Generate ONE single 1:1 square high-resolution image (2048x2048 if supported) containing EXACTLY NINE (9) completely separate floating weapon sprites arranged cleanly in a 3x3 grid: Row 1 Left/Center/Right, Row 2 Left/Center/Right, Row 3 Left/Center/Right.

STYLE REFERENCE RULE: Match ONLY the visual style of the attached reference image (bold dark plum-black #120D1D ink outlines with dynamic tapered line weight, vibrant saturated two-tone cel-shading, glossy white comic specular highlights, uniform flat solid warm off-white #F6F3EC backdrop, and clean wide empty gutters). Do NOT copy any weapons from the reference image!

ART STYLE — Saturday-Morning HD Cartoon (Bold Ink & Cel-Shaded):
High-craft modern 2D animated-comedy game item sprites (Cuphead / Brawl Stars 2D icon art / modern Cartoon Network energy — crisp smooth high-definition cartoon illustration, NOT pixel art). Bold dark plum-black (#120D1D) outlines, vibrant two-tone cel-shading, glossy white comic specular highlights, lively exaggerated slapstick sight-gag humor. Strictly NO pixel grid, NO pixelation, NO dithering, NO muddy painterly blur.

LAYOUT & TECHNICAL SPEC (STRICT):
- Aspect ratio: 1:1 square, 3x3 layout with EXACTLY 9 standalone floating weapons.
- Diagonal hero framing (pointing upper-right) so every silhouette reads punchy even at thumbnail size.
- Generous wide empty #F6F3EC margin around the outer border AND wide empty #F6F3EC gutters separating every row and column so NO parts, sparks, flames, beams, stink clouds, or tips touch or overlap another cell!
- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) background across the entire canvas.
- STRICTLY FORBIDDEN: NO grid lines, NO dividing lines, NO crosshairs, NO boxes, NO borders, NO frames, NO ground/cast/oval shadows underneath any weapon, NO scenery, NO hands/characters holding weapons, NO text, NO labels, NO numbers, NO letters, NO watermarks.

EXACT 9 WEAPON CELLS (left-to-right, top-to-bottom):
- Row 1 Left [hammock+hedgehog]: Colorful striped woven beach hammock stretched tight like a giant pirate slingshot pouch, launching a spiky electric-blue-and-tan plush cartoon hedgehog curled into a spinning ball showering shiny gold coins and speed streaks.
- Row 1 Center [carturbo+guitaramp]: Glossy chrome snail-shell car turbocharger bolted onto a mini black-and-gold guitar amplifier box (speaker mesh and glowing dials, NO text/numbers!), blasting visible neon sonic shockwave rings and fiery blue turbo flames out the exhaust.
- Row 1 Right [battery+screwdriver]: Glowing sonic-tip screwdriver with its handle duct-taped to a chunky black-and-gold rectangular snap-top battery (yellow lightning-bolt icon, NO text/numbers!), crackling with bright cyan electric arcs jumping off the humming metal tip.
- Row 2 Left [hammer+torch]: Heavy steel-and-wood claw hammer with a bright metal pocket flashlight duct-taped along the shaft, shining a blinding golden laser-bright spotlight cone past the steel claw with dazzling lens-flare sparkles.
- Row 2 Center [nitrokit+sabretooth]: Colossal curved ivory fossil sabre-tooth fang strapped with crooked metal clamps to a glossy cobalt-blue pressurized nitro bottle with a red pressure gauge and valve (NO text!), spewing blazing blue-orange rocket jet flames behind the fang like a turbo dagger.
- Row 2 Right [calipers+stinkbomb]: Sleek silver metal calipers (simple tick marks, NO numbers!) clamping a bubbling toxic lime-green glass lab stink-bomb flask right in its measuring jaws while a crisp red targeting laser beam shoots forward through wavy green stink clouds.
- Row 3 Left [guitaramp+screwdriver]: Glowing sonic-tip screwdriver plugged by a coiled guitar cable straight into a mini black-and-gold guitar amplifier box (NO text/numbers!), vibrating wildly with electric-blue musical lightning bolts and shattered screw-sparks.
- Row 3 Center [battery+torch]: Chunky black-and-gold rectangular snap-top battery (yellow lightning-bolt icon, NO text/numbers!) overcharging a pocket flashlight taped directly to its twin terminals, blasting a ridiculous blinding supernova beam and sizzling electrical sparks.
- Row 3 Right [battery+guitaramp]: Mini black-and-gold guitar amplifier box (NO text/numbers!) overclocked by two crooked red-and-black alligator-clip wires hooked to a chunky black-and-gold snap-top battery taped on top, trembling violently with jagged cyan lightning and comic sound-boom arcs.
```

---

## Sheet 3: `batch_008.jpg` (`3×3` — 9 new Tier 1 combos)

Save to: `assets/hd_weapons_sheets/batch_008.jpg`

```text
Generate ONE single 1:1 square high-resolution image (2048x2048 if supported) containing EXACTLY NINE (9) completely separate floating weapon sprites arranged cleanly in a 3x3 grid: Row 1 Left/Center/Right, Row 2 Left/Center/Right, Row 3 Left/Center/Right.

STYLE REFERENCE RULE: Match ONLY the visual style of the attached reference image (bold dark plum-black #120D1D ink outlines with dynamic tapered line weight, vibrant saturated two-tone cel-shading, glossy white comic specular highlights, uniform flat solid warm off-white #F6F3EC backdrop, and clean wide empty gutters). Do NOT copy any weapons from the reference image!

ART STYLE — Saturday-Morning HD Cartoon (Bold Ink & Cel-Shaded):
High-craft modern 2D animated-comedy game item sprites (Cuphead / Brawl Stars 2D icon art / modern Cartoon Network energy — crisp smooth high-definition cartoon illustration, NOT pixel art). Bold dark plum-black (#120D1D) outlines, vibrant two-tone cel-shading, glossy white comic specular highlights, lively exaggerated slapstick sight-gag humor. Strictly NO pixel grid, NO pixelation, NO dithering, NO muddy painterly blur.

LAYOUT & TECHNICAL SPEC (STRICT):
- Aspect ratio: 1:1 square, 3x3 layout with EXACTLY 9 standalone floating weapons.
- Diagonal hero framing (pointing upper-right) so every silhouette reads punchy even at thumbnail size.
- Generous wide empty #F6F3EC margin around the outer border AND wide empty #F6F3EC gutters separating every row and column so NO parts, sparks, beams, musical notes, stink clouds, or tips touch or overlap another cell!
- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) background across the entire canvas.
- STRICTLY FORBIDDEN: NO grid lines, NO dividing lines, NO crosshairs, NO boxes, NO borders, NO frames, NO ground/cast/oval shadows underneath any weapon, NO scenery, NO hands/characters holding weapons, NO text, NO labels, NO numbers, NO letters, NO watermarks.

EXACT 9 WEAPON CELLS (left-to-right, top-to-bottom):
- Row 1 Left [screwdriver+torch]: Sleek pocket flashlight duct-taped nose-to-tail with a glowing cyan sonic-tip screwdriver like a double-ended sci-fi utility saber, shining a bright golden beam on one end and humming electric sonic rings on the other.
- Row 1 Center [guitaramp+torch]: Mini black-and-gold guitar amplifier box (NO text/numbers!) outfitted with a bright pocket flashlight taped onto its top like a concert stage cannon, firing a dazzling spotlight beam packed with bouncing golden musical notes.
- Row 1 Right [paperplane+screwdriver]: Crisp folded white notebook-paper stealth jet with a glowing sonic-tip screwdriver belly-strapped like a futuristic nose-mounted thruster cannon, leaving humming cyan sonic rings and crisp speed lines.
- Row 2 Left [battery+marbles]: Chunky black-and-gold rectangular snap-top battery (yellow lightning-bolt icon, NO text/numbers!) rigged with crooked copper wire coils magnetizing and zapping a swirling orbiting halo of glowing colorful glass cat-eye marbles.
- Row 2 Center [guitaramp+yoyo]: Glossy red arcade yo-yo plugged via a looping coiled guitar cord into a mini black-and-gold guitar amplifier box (NO text/numbers!), screeching comic feedback zigzags and musical sparks as the yo-yo spins furiously.
- Row 2 Right [plasticfork+screwdriver]: Glowing sonic-tip screwdriver with a bent translucent white plastic cafeteria fork clumsily duct-taped to its shaft like a vibrating high-tech kitchen taser-spear crackling with cyan sonic ripples.
- Row 3 Left [battery+woodenspoon]: Chili-stained wooden cooking spoon wired up like a mad-science stun-paddle with a chunky black-and-gold snap-top battery (lightning icon, NO text!) taped to the handle and blue electric sparks crackling across the sizzling chili-tipped bowl.
- Row 3 Center [ruler+torch]: Yellow wooden classroom ruler (simple tick marks, NO numbers!) turned into a glowing makeshift lightsaber by duct-taping a bright pocket flashlight at the hilt so a dazzling golden light-blade shoots up along the ruler's edge.
- Row 3 Right [guitaramp+stinkysock]: Mini black-and-gold guitar amplifier box (NO text/numbers!) with a crusty green-striped smelly gym sock draped across its vibrating speaker grille, blasting massive wavy toxic lime-green soundwave stink clouds and terrified dizzy flies.
```

---

## Sheet 4: `batch_009.jpg` (`3×3` — 9 new Tier 1 combos)

Save to: `assets/hd_weapons_sheets/batch_009.jpg`

```text
Generate ONE single 1:1 square high-resolution image (2048x2048 if supported) containing EXACTLY NINE (9) completely separate floating weapon sprites arranged cleanly in a 3x3 grid: Row 1 Left/Center/Right, Row 2 Left/Center/Right, Row 3 Left/Center/Right.

STYLE REFERENCE RULE: Match ONLY the visual style of the attached reference image (bold dark plum-black #120D1D ink outlines with dynamic tapered line weight, vibrant saturated two-tone cel-shading, glossy white comic specular highlights, uniform flat solid warm off-white #F6F3EC backdrop, and clean wide empty gutters). Do NOT copy any weapons from the reference image!

ART STYLE — Saturday-Morning HD Cartoon (Bold Ink & Cel-Shaded):
High-craft modern 2D animated-comedy game item sprites (Cuphead / Brawl Stars 2D icon art / modern Cartoon Network energy — crisp smooth high-definition cartoon illustration, NOT pixel art). Bold dark plum-black (#120D1D) outlines, vibrant two-tone cel-shading, glossy white comic specular highlights, lively exaggerated slapstick sight-gag humor. Strictly NO pixel grid, NO pixelation, NO dithering, NO muddy painterly blur.

LAYOUT & TECHNICAL SPEC (STRICT):
- Aspect ratio: 1:1 square, 3x3 layout with EXACTLY 9 standalone floating weapons.
- Diagonal hero framing (pointing upper-right) so every silhouette reads punchy even at thumbnail size.
- Generous wide empty #F6F3EC margin around the outer border AND wide empty #F6F3EC gutters separating every row and column so NO parts, sparks, beams, bubbles, foam, drips, or tips touch or overlap another cell!
- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) background across the entire canvas.
- STRICTLY FORBIDDEN: NO grid lines, NO dividing lines, NO crosshairs, NO boxes, NO borders, NO frames, NO ground/cast/oval shadows underneath any weapon, NO scenery, NO hands/characters holding weapons, NO text, NO labels, NO numbers, NO letters, NO watermarks.

EXACT 9 WEAPON CELLS (left-to-right, top-to-bottom):
- Row 1 Left [bubblewrap+screwdriver]: Glowing sonic-tip screwdriver wrapped around the grip in puffy translucent blue-tinted bubble wrap, firing humming cyan ultrasonic waves that violently pop floating bubbles into bright comic burst-stars.
- Row 1 Center [battery+paperplane]: Crisp folded white paper airplane carrying a chunky black-and-gold snap-top battery (lightning icon, NO text!) duct-taped onto its fuselage with crooked paperclip wings, sparking bright cyan electric contrails as it zooms.
- Row 1 Right [marbles+torch]: Bright metal pocket flashlight shining a dazzling golden spotlight beam through a cluster of glittering colorful glass cat-eye marbles taped across the lens like a disco prism-ray scatter cannon.
- Row 2 Left [guitaramp+sponge]: Mini black-and-gold guitar amplifier box (NO text/numbers!) vibrating wildly with a giant soggy yellow kitchen sponge strapped over the speaker grille, spraying bubbly cyan dishwater soundwaves and soapy foam drops.
- Row 2 Center [ducttape+screwdriver]: Glowing sonic-tip screwdriver hilariously reinforced with a giant silver duct-tape roll jammed onto the shaft as a heavy sci-fi handguard-hilt and flapping tape streamers crackling with cyan sonic energy.
- Row 2 Right [battery+rubberband]: Chunky black-and-gold snap-top battery (lightning icon, NO text!) rigged with a giant stretched orange-tan rubber band looped across its twin metal terminals like a pocket electric slingshot snapping sizzling blue sparks.
- Row 3 Left [torch+yoyo]: Glossy red toy yo-yo with a bright miniature pocket flashlight taped right into its center hub, spinning wildly on a tangled string and throwing a swirling golden pinwheel beam of light streaks.
- Row 3 Center [guitaramp+plasticfork]: Mini black-and-gold guitar amplifier box (NO text/numbers!) with three bent white translucent plastic cafeteria forks duct-taped across the speaker front like vibrating metal-rock tuning prongs shooting comic sound sparks.
- Row 3 Right [screwdriver+woodenspoon]: Battle-scarred chili-stained wooden cooking spoon duct-taped back-to-back with a glowing cyan sonic-tip screwdriver like an absurd culinary power-wand vibrating with blue sonic rings and flying red chili drops.
```

---

## Sheet 5: `batch_010.jpg` (`4×4` TEST SHEET — 16 Tier 1 combos in 1 generation!)

Save to: `assets/hd_weapons_sheets/batch_010.jpg`

```text
Generate ONE single 1:1 square high-resolution image (2048x2048 — IMPORTANT for 4x4 clarity!) containing EXACTLY SIXTEEN (16) completely separate floating weapon sprites arranged cleanly in a 4x4 grid: Row 1 (R1C1-R1C4), Row 2 (R2C1-R2C4), Row 3 (R3C1-R3C4), Row 4 (R4C1-R4C4), left-to-right, top-to-bottom.

STYLE REFERENCE RULE: Match ONLY the visual style of the attached reference image (bold dark plum-black #120D1D ink outlines with dynamic tapered line weight, vibrant saturated two-tone cel-shading, glossy white comic specular highlights, uniform flat solid warm off-white #F6F3EC backdrop, and clean wide empty gutters). Do NOT copy any weapons from the reference image!

ART STYLE — Saturday-Morning HD Cartoon (Bold Ink & Cel-Shaded):
High-craft modern 2D animated-comedy game item sprites (Cuphead / Brawl Stars 2D icon art / modern Cartoon Network energy — crisp smooth high-definition cartoon illustration, NOT pixel art). Bold dark plum-black (#120D1D) outlines, vibrant two-tone cel-shading, glossy white comic specular highlights, lively exaggerated slapstick sight-gag humor. Strictly NO pixel grid, NO pixelation, NO dithering, NO muddy painterly blur.

LAYOUT & TECHNICAL SPEC (STRICT):
- Aspect ratio: 1:1 square, 4x4 layout (4 rows x 4 columns) with EXACTLY 16 standalone floating weapons.
- Diagonal hero framing (pointing upper-right) so every silhouette reads punchy even at thumbnail size.
- EXTRA-GENEROUS wide empty #F6F3EC margin around the outer border AND wide empty #F6F3EC gutters separating ALL 4 rows and ALL 4 columns so ZERO weapons, sparks, beams, bubbles, stink clouds, string loops, or tips touch or overlap another cell!
- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) background across the entire canvas.
- STRICTLY FORBIDDEN: NO grid lines, NO dividing lines, NO crosshairs, NO boxes, NO borders, NO frames, NO ground/cast/oval shadows underneath any weapon, NO scenery, NO hands/characters holding weapons, NO text, NO labels, NO numbers, NO letters, NO watermarks.

EXACT 16 WEAPON CELLS (left-to-right, top-to-bottom):
- R1C1 [battery+ruler]: Yellow classroom ruler (tick marks only, NO numbers!) turned into an electrified stun-baton with a chunky black-and-gold snap-top battery (lightning icon, NO text!) taped to the handle and bright cyan sparks zipping down its edge.
- R1C2 [torch+whoopee]: Puffed-out crimson whoopee cushion duct-taped onto a bright pocket flashlight, blasting a hilarious glowing golden spotlight beam straight through a billowing pink comic toot-cloud.
- R1C3 [guitaramp+kazoo]: Gleaming brass kazoo hooked by a curled cord to a mini black-and-gold guitar amplifier box (NO text/numbers!), exploding with oversized golden rock-and-roll musical notes and jagged speaker blast-rings.
- R1C4 [screwdriver+stinkysock]: Glowing cyan sonic-tip screwdriver jammed hilt-deep into a crusty green-striped smelly gym sock, vibrating toxic wavy lime-green stink rings and startled cartoon flies off the tip.
- R2C1 [battery+bubblewrap]: Chunky black-and-gold snap-top battery (lightning icon, NO text!) wrapped in clear blue-tinted bubble wrap sparking with cyan static electricity that violently pops bubbles into bright comic stars.
- R2C2 [cushion+torch]: Plump crimson velvet couch cushion with a bright metal pocket flashlight duct-taped to its corner like a cozy pillow-fort spotlight shield, casting a dazzling golden light cone with drifting white feathers.
- R2C3 [guitaramp+paperplane]: Crisp folded white paper airplane carrying a miniature black-and-gold guitar amplifier pod (NO text/numbers!) strapped beneath its wings, blasting loud comic sound-ring sonic booms behind its tail.
- R2C4 [marbles+screwdriver]: Glowing cyan sonic-tip screwdriver levitating and spinning a glittering comet ring of colorful glass cat-eye marbles around its humming magnetic shaft with bright energy sparks.
- R3C1 [battery+sponge]: Soggy blocky yellow kitchen sponge clamped onto the twin terminals of a chunky black-and-gold snap-top battery (lightning icon, NO text!), fizzing with bubbly soapy dishwater and crackling blue electric sparks.
- R3C2 [hairbobble+torch]: Bright metal pocket flashlight cinched tightly with a ridiculously puffy hot-pink-and-lavender velvet scrunchie and tiny yellow star clip, firing a dazzling hot-pink-tinted sparkle spotlight beam.
- R3C3 [ducttape+guitaramp]: Mini black-and-gold guitar amplifier box (NO text/numbers!) comically strapped onto a chunky silver duct-tape roll turret with crooked criss-crossed silver tape strips, booming jagged neon sonic shockwaves.
- R3C4 [rubberband+screwdriver]: Glowing cyan sonic-tip screwdriver rigged with a taut orange-tan giant rubber band stretched from its glowing tip to its handle like a humming sci-fi elastic crossbow with twang sparks.
- R4C1 [battery+nunchucks]: Two chunky black-and-gold snap-top batteries (lightning icons, NO text!) linked by a sparking steel nunchuck chain, swinging wildly with jagged cyan lightning arcs jumping between their terminals.
- R4C2 [plasticfork+torch]: Bright metal pocket flashlight with a bent white translucent plastic cafeteria fork duct-taped right over the glowing lens, casting a hilarious dramatic giant golden glowing three-pronged fork beam.
- R4C3 [guitaramp+woodenspoon]: Chili-stained wooden kitchen spoon duct-taped onto a mini black-and-gold guitar amplifier box (NO text/numbers!) like an absurd rock-star drumstick-axe blasting musical shockwaves and red chili splatters.
- R4C4 [screwdriver+yoyo]: Glossy red arcade yo-yo spinning furiously around the glowing cyan tip of a sonic screwdriver like a whirling futuristic energy-gyroscope flinging tangled string loops and blue sparks.
```
