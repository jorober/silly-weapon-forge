# Silly Weapon Forge — Weapon Art Bible (Phase 2 Legacy Appendix)

> [!WARNING]
> **Superseded for Style & Pipeline:** The canonical art bible for Silly Weapon Forge v6 is now **[docs/art_bible.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/art_bible.md)**.
> **Section 1 below (the 64-bit pixel-art prompt template) is RETIRED & FORBIDDEN** — do not use it for any generation call. Use this file **only** as the legacy §3–§4 sight-gag appendix for the original 90 Star Recipes.

**Locked Visual Style:** **Saturday-Morning HD Cartoon (Bold Ink & Cel-Shaded)** — matching Sheet 1 (`Ink-Slugger Bat`, `Pebble Popper Slingshot`, `Potassium Grand-Slam`, `Suspiciously Heavy Pillow`) and Style 1 (*Cuphead* / *Brawl Stars* 2D comedy icon craft: crisp tapered dark ink outlines, vibrant two-tone cel-shading, glossy specular pops, and exaggerated slapstick sight gags).

---

## 1. Master Style Prompt Template (Reuse Verbatim)

```text
ART STYLE — Lush 64-Bit Neo-Arcade HD Pixel Art (with Saturday-Morning Cartoon Slapstick):
Authentic, super-expressive high-craft 32/64-bit arcade pixel art game sprite (Metal Slug / WarioWare / Shovel Knight treasure-icon craft — detailed ~96x96 to 128x128 pixel art scaled cleanly with crisp hard-edged square pixels). Strict visible pixel grid, bold 1-pixel dark plum-black (#120D1D) outer outline around all silhouettes, vibrant Saturday-morning cartoon color ramps with purposeful pixel dithering, exaggerated hilarious proportions and unmistakable slapstick sight-gag details. Strictly NO smooth painterly gradients, NO smooth vector curves, NO anti-aliased blur — pure crisp chunky square pixel art.

TECHNICAL SPEC (STRICT):
- Aspect ratio: 1:1 square, ONE standalone weapon per image (NOT a grid, split panel, or collage).
- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) background.
- IMPORTANT — NO SHADOWS: Strictly NO ground shadow, NO cast shadow, NO dark oval shadow underneath, NO vignette, NO scenery, NO borders, NO frames, NO text, NO letters, NO numbers, NO watermarks.
- Framing: Floating hero game-item centered cleanly with ~12–15% uniform #F6F3EC margin on all sides (no cropped tips, feathers, or sparks), NO hands or characters holding it.
```

---

## 1b. 2×2 Sprite-Sheet Master Prompt Template (4× Quota Efficiency)

Generate **4 weapons per `1024×1024` call** (`512×512` per quadrant → crisp `128×128` PNG cutout). Drop the saved image into `assets/hd_weapons_sheets/<TL>__<TR>__<BL>__<BR>.jpg` (single-weapon files placed in `assets/hd_weapons_raw/<pairKey>.jpg` always override an individual cell without regenerating the whole sheet).

```text
CRITICAL QUOTA RULE: Call `generate_image` EXACTLY ONCE to produce ONE single 1:1 square image containing a clean 2x2 layout of 4 standalone weapons. NEVER self-retry, NEVER generate a v2, NEVER generate separate individual images. If `generate_image` returns HTTP 429 or HTTP 503, STOP IMMEDIATELY and report the exact error.

ART STYLE — Saturday-Morning HD Cartoon (Bold Ink & Cel-Shaded):
High-craft modern 2D animated-comedy game item sprites (Cuphead / Brawl Stars 2D icon art / modern Cartoon Network energy — crisp smooth high-definition cartoon illustration, NOT pixel art!). Bold, confident dark plum-black (#120D1D) ink outlines with dynamic tapered line weight, vibrant saturated colors, crisp two-tone cel-shading, glossy white comic specular highlights, lively exaggerated cartoon proportions and unmistakable slapstick sight-gag humor. Strictly NO pixel grid, NO pixelation, NO dithering, NO muddy painterly blur — pure crisp HD Saturday-morning cartoon art.

LAYOUT & TECHNICAL SPEC (STRICT):
- Aspect ratio: 1:1 square containing EXACTLY FOUR (4) completely separate floating weapons arranged cleanly in a 2x2 grid: TOP-LEFT, TOP-RIGHT, BOTTOM-LEFT, BOTTOM-RIGHT.
- Generous wide empty #F6F3EC margin around the outer border AND wide empty #F6F3EC gutters separating the 4 quadrants so NO parts, sparks, feathers, or tips touch or overlap another quadrant!
- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) background across the entire canvas.
- STRICTLY FORBIDDEN: NO grid lines, NO dividing lines, NO crosshairs, NO boxes, NO borders, NO frames, NO ground/cast/oval shadows underneath any weapon, NO scenery, NO hands/characters, NO text, NO labels, NO numbers, NO letters, NO watermarks.
```

---

## 2. Comedy Design Rules

Why the original 24×24 fused sprites felt generic — and how every HD weapon lands an instant laugh:

1. **Fuse the Physical Absurdity of Both Items:** Don't stick an icon on top of a bat. Build the actual hilarious DIY contraption — crooked criss-crossed silver duct tape, bolts, sagging fabric, oversized valves, and clashing materials (plush velvet + iron chains, chrome toaster + cast iron).
2. **Bake Micro-Storytelling Props Directly Onto the Weapon:** The joke lives in the tiny details players discover when they tap to zoom (a lost TV remote and pretzel bursting out of *Pillow-Chucks*, a sizzling egg riding mid-swing on *Thor's Breakfast Clang*, rainbow sprinkles on *Pop-Tart ICBM* missiles).
3. **Expressive Faces & Motion Cues:** Wherever a creature or character-item appears (rubber chicken, grumpy rock, golden duck), push Saturday-morning panic/attitude: bulging cross-eyed googly eyes, swept-back combs, pixel sweat drops, motion arcs, and sonic rings.
4. **Zero Readable Text:** Image generators garble tiny words and letters. Communicate everything purely through visual icons (sleepy crescent-moon & star cloth tag, arrow dial, red click plunger, sparkle glints).
5. **Diagonal Hero Framing (Clean Silhouette):** Point melee/launcher weapons upper-right at a classic arcade diagonal so silhouettes stay punchy both at `55–68px` thumbnails and `224px` zoomed showcase cards.

---

## 3. Wave 1 — 12 Flagship Star Recipes (Tiers 1–5)

| Tier | Pair Key | Recipe Name | Core Sight Gag | Status |
| :-: | :--- | :--- | :--- | :--- |
| T1 | `cushion+nunchucks` | **Pillow-Chucks** | Two overstuffed crimson velvet sofa cushions linked by a chunky iron nunchuck chain; burst seam spilling fluff, feathers, a lost TV remote, and a pretzel; duct-tape patch & moon/star tag. | **LIVE in game** |
| T3 | `chicken+leafblower` | **Hurricane Chicken Cannon** | Orange-and-charcoal leaf blower with a terrified cross-eyed rubber chicken criss-cross duct-taped into the nozzle, shrieking swirling pixel wind curls, sonic rings, and loose feathers. | **LIVE in game** |
| T1 | `bat+pen` | **Ink-Slugger Bat** | Oak bat fused into a giant leaky clicky ballpoint pen: oversized royal-blue click plunger pommel, taped silver pocket clip, translucent sloshing blue ink barrel, gleaming nib exploding ink blobs. | **LIVE in game** (Sheet 1) |
| T1 | `hairbobble+rocks` | **Pebble Popper Slingshot** | Forked tree-branch slingshot rigged with a ridiculously puffy hot-pink/lavender scrunchie, tiny yellow star hair clip, spare pebbles taped to the grip, and a grumpy giant rock pulled taut in the pouch. | **LIVE in game** (Sheet 1) |
| T1 | `banana+bat` | **Potassium Grand-Slam** | Baseball bat whose hitting barrel is a colossal ripe banana taped onto a wooden handle; three flared peels form a medieval sword crossguard around a sparkling creamy peeled tip. | **LIVE in game** (Sheet 1) |
| T1 | `cushion+rocks` | **Suspiciously Heavy Pillow** | Innocent pastel cloud-and-star sleepover pillow sagging dramatically downward under three jagged grey boulders poking through a duct-taped ripping bottom seam, with two drifting white feathers. | **LIVE in game** (Sheet 1) |
| T2 | `bat+chicken` | **Squawk-Slugger 3000** | Oak bat with a panicked screaming rubber chicken brutally duct-taped lengthwise down the sweet spot, orange feet dangling and shrieking head jutting past the tip with sonic squawk rings. | **LIVE in game** (Sheet 4) |
| T2 | `pan+toaster` | **Breakfast Battle Cannon** | Retro chrome two-slot toaster bolted/taped onto a cast-iron skillet shield-cannon; glowing coils fire two butter-melting slices of toast while a tiny sunny-side egg sizzles on the pan rim. | **LIVE in game** (Sheet 4) |
| T3 | `firework+toaster` | **Pop-Tart ICBM Launcher** | Chrome toaster missile pod with red-and-white bottle-rocket fireworks taped to its flanks, firing two glossy pink-frosted sprinkled breakfast tarts equipped with rocket cones and blazing exhaust. | **LIVE in game** (Sheet 6) |
| T3 | `boxingglove+springcoil` | **Acme Haymaker Extender** | Oversized glossy crimson boxing glove with flying white laces punching outward on a wildly stretched silver accordion steel spring mounted to a taped pistol grip with red trigger and burst sparks. | **LIVE in game** (Sheet 7) |
| T4 | `freezegun+slushie` | **Absolute Brainfreeze Ray** | Retro freeze blaster topped with an upside-down clear convenience-store slushie cup of blue/pink crushed ice, red-white bendy straw looping into the barrel, dangling icicles, and snow-cone shard blast. | **LIVE in game** (HD Sheet 13) |
| T5 | `lightninghammer+pan` | **Thor's Breakfast Clang** | Mythic Norse storm hammer whose head is a cast-iron frying pan crackling with cyan/gold lightning bolts while a bright sunny-side-up egg and two wavy crispy bacon strips cheerfully sizzle inside. | Queued (Batch E) |

---

## 4. Complete 78 Remaining Star Recipes — Waves 2–6 Sight-Gag Blueprint (All 90 Covered!)

Every remaining Star Recipe from `src/recipes.js` mapped to a concrete, laugh-out-loud physical sight gag so batches can be generated straight after quota resets.

### Wave 2 — Remaining Tier 1: Junk Drawer (10 recipes)

| Pair Key | Recipe Name | Visual Sight Gag |
| :--- | :--- | :--- |
| `banana+nunchucks` | **Peel-Flail Supreme** | Twin glossy yellow bananas chained together mid-whirl with half-peeled jackets flailing like cartoon helicopter wings and dizzy motion arcs. *(LIVE in game — HD Sheet 2)* |
| `bat+ducttape` | **Silver-Armored Slugger** | Wooden bat comically cocooned in 47 lumpy silver duct-tape wraps into a giant shiny metallic sausage, with one tiny wooden knob peeking out and one loose flapping tape corner. *(LIVE in game — HD Sheet 2)* |
| `bubblewrap+sponge` | **Pop-N-Slosh Gauntlet** | Oversized blocky yellow kitchen sponge worn like a boxing glove wrapped tight in clear bubble-wrap armor with tiny popped-bubble burst stars and soapy water droplets. *(LIVE in game — HD Sheet 2)* |
| `cushion+ducttape` | **Mega Sofa Armor** | Chunky plaid couch cushion strapped clumsily like a knight's riot shield using criss-crossed duct tape, a spilled bag of pretzels caught under one strap, and shiny tape patches. *(LIVE in game — HD Sheet 2)* |
| `ducttape+rocks` | **DIY Meteor Mace** | Stubby wooden stick crowned with a lumpy spiky bouquet of 10 different backyard pebbles haphazardly mummified in shiny silver duct tape, one tiny shiny pebble rattling loose. *(LIVE in game — HD Sheet 3)* |
| `hairbobble+pen` | **Desk-Sniper Ink Dart** | Sleek clicky pen transformed into a dart launcher by a puffy pastel scrunchie stretched around its pocket clip, spitting a flying winged ink blot. *(LIVE in game — HD Sheet 3)* |
| `kazoo+whoopee` | **Symphony of Toots** | Shiny brass kazoo duct-taped directly into the nozzle of a puffed-out crimson whoopee cushion farting wobbly musical note-fumes and startled cartoon sparks. *(LIVE in game — HD Sheet 3)* |
| `marbles+yoyo` | **Orbiting Trip-String** | Glossy red toy yo-yo spinning wildly with a looping tangled string flinging a sparkling comet halo of swirling glass cat-eye marbles. *(LIVE in game — HD Sheet 3)* |
| `paperplane+pen` | **Calligraphy Stealth Jet** | Crisp folded white notebook paper airplane carrying a giant blue fountain pen belly-strapped as a missile, leaving looping cyan ink contrails behind its tail. *(LIVE in game — HD Sheet 4)* |
| `plasticfork+rubberband` | **Cafeteria Crossbow** | Bent translucent white plastic lunch fork mounted as a bow using a taut orange rubber band launching a gleaming single spare tine spear tipped with a golden tater-tot puff. *(LIVE in game — HD Sheet 4)* |

### Wave 3 — Remaining Tier 2: Backyard & Kitchen (7 recipes — ALL LIVE!)

| Pair Key | Recipe Name | Visual Sight Gag |
| :--- | :--- | :--- |
| `banana+glue` | **Paradox Trap Launcher** | White squeeze-bottle glue gun awkwardly duct-taped onto a curled bright banana peel oozing sticky stringy glue webs *and* glossy slip-sparkles simultaneously. *(LIVE in game — HD Sheet 5)* |
| `bubblegum+rocks` | **Gumball Meteor Sling** | Heavy grey slingshot boulders heavily coated in chewed stretched hot-pink bubblegum strands with a shiny half-inflated bubble popping off one rock's cheek. *(LIVE in game — HD Sheet 5)* |
| `cheesegrater+frisbee` | **Cheddar-Shredder Disc** | Bright cyan plastic frisbee bolted underneath a jagged shiny steel box-grater dome spinning violently and flinging golden cheddar-shred confetti stars. *(LIVE in game — HD Sheet 5)* |
| `duster+nunchucks` | **Kung-Fu Tickle Chucks** | Twin puffy rainbow pastel feather dusters linked by a fierce heavy steel nunchuck chain, shedding cheerful swirling pink tickle plumes. *(LIVE in game — HD Sheet 5)* |
| `gardenhose+trafficcone` | **Hydro-Merge Megaphone** | Bright orange-and-white striped highway traffic cone rigged onto a coiled green garden hose shooting a dramatic pressurized cyan tidal-wave spray out the narrow tip. *(LIVE in game — HD Sheet 6)* |
| `rollingpin+trashlid` | **Backyard Knight Kit** | Dented silver corrugated garbage-can lid shield paired diagonally with a flour-dusted wooden rolling-pin broadsword, complete with a tiny raccoon paw-print dent. *(LIVE in game — HD Sheet 6)* |
| `spaghettipot+woodenspoon` | **Chef's War Drum** | Gleaming silver pasta pot overflowing with bouncy yellow spaghetti strands and red marinara splashes, struck dramatically by a chunky wooden basting spoon mallet. *(LIVE in game — HD Sheet 6)* |

### Wave 4 — Remaining Tier 3: Garage & Arcade (24 recipes — ALL LIVE! 27/27 T3 Complete!)

| Pair Key | Recipe Name | Visual Sight Gag |
| :--- | :--- | :--- |
| `airhorn+kazoo` | **Maximum Annoyance Horn** | Red compressed-air stadium horn canister with three crooked brass kazoos jammed into its bell mouth exploding jagged yellow-orange noise bolts. *(LIVE in game — HD Sheet 7)* |
| `banana+leafblower` | **Banana-Peel Gale** | Bright orange leaf blower violently spitting a dizzy spinning vortex of four curved yellow banana peels trailing cartoon slip-lines. *(LIVE in game — HD Sheet 8)* |
| `bat+plunger` | **Throne-Breaker Slugger** | Wooden baseball bat with a glossy crimson rubber toilet plunger jammed squarely onto the hitting barrel like an absurd squeaky mace, sparkling with soap bubbles. *(LIVE in game — HD Sheet 7)* |
| `boomerang+dogbone` | **Forever-Fetch Rang** | Curved wooden boomerang fused out of two chunky white cartoon dog bones tied with a bright red collar band, squeaky toy motion arcs trailing behind. *(LIVE in game — HD Sheet 8)* |
| `bowlingball+pinballbumper` | **Arcade Ricochet Meteor** | Glossy black three-hole bowling ball strapped into a neon chrome flashing pinball ring bumper bouncing crackling yellow star-sparks. *(LIVE in game — HD Sheet 8)* |
| `bowlingball+pogostick` | **Crater-Bounce Jackhammer** | Striped orange metal pogo stick whose bounce tip is welded into a heavy cobalt bowling ball compressing a wild coil spring above impact shock-rings. *(LIVE in game — HD Sheet 8)* |
| `bubblegum+hotsauce` | **Dragon-Bubble Popper** | Fiery red chili hot-sauce bottle blowing a colossal glossy pink bubblegum balloon radiating sizzling orange embers and hiccup puff rings. *(LIVE in game — HD Sheet 9)* |
| `bubblegum+leafblower` | **Pink-Bubble Hurricane** | Motorized leaf blower frantically inflating an enormous shiny pink bubblegum sphere out the nozzle, tiny bubblegum droplets clinging to the tape. *(LIVE in game — HD Sheet 9)* |
| `chicken+firework` | **Apollo Cluck Rocket** | Screaming cross-eyed rubber chicken duct-taped piggyback onto a giant red-and-white striped bottle-rocket firework roaring sparks out the bottom fuse. *(LIVE in game — HD Sheet 7)* |
| `clawgrabber+plunger` | **Rigged Prize Snatcher** | Chrome arcade mechanical claw arm whose three prongs tightly hug a giant crimson rubber toilet plunger dripping soapy suction gleam. *(LIVE in game — HD Sheet 9)* |
| `discoball+firework` | **Supernova Party Bomb** | Sparkling mirrored disco ball strapped around its equator with striped carnival firework rockets bursting rainbow laser stars out the top fuse. *(LIVE in game — HD Sheet 9)* |
| `discoball+leafblower` | **Glitter Cyclone 9000** | Leaf blower muzzle cradling a spinning mirrored disco ball blasting a swirling tornado of magenta, gold, and cyan pixel glitter sparks. *(LIVE in game — HD Sheet 10)* |
| `firework+pan` | **Skillet Mortar Launcher** | Heavy black cast-iron frying pan tilted like a battlefield mortar ramp launching a screaming striped red firework rocket off its sizzling buttered center. *(LIVE in game — HD Sheet 10)* |
| `glue+plunger` | **Eternal Hat Remover** | Dripping white super-glue bottle awkwardly duct-taped lengthwise along a wooden plunger handle with sticky white glue webs clinging to the red rubber cup. *(LIVE in game — HD Sheet 10)* |
| `hairbobble+plunger` | **Snap-Suction Harpoon** | Wooden slingshot rigged with puffy purple-pink hair scrunchies pulling back a shiny red bathroom plunger like a ridiculous soap-bubbling arrow. *(LIVE in game — HD Sheet 10)* |
| `hotsauce+leafblower` | **Dragon Breath Blower** | Orange leaf blower with an upside-down blazing red chili hot-sauce bottle taped as a side feed tank misting roaring fiery-orange flame clouds. *(LIVE in game — HD Sheet 11)* |
| `hotsauce+nunchucks` | **Inferno Spice-Chucks** | Twin glowing red glass chili hot-sauce bottles chained together by blackened steel links flinging blazing orange pepper flames mid-spin. *(LIVE in game — HD Sheet 11)* |
| `hotsauce+pen` | **Lava-Ink Scribbler** | Oversized red ballpoint clicky pen fused with a bubbling glass chili dropper tank dripping glowing molten orange-red spicy ink droplets. *(LIVE in game — HD Sheet 11)* |
| `leafblower+stinkysock` | **Locker-Room Gust Gun** | Leaf blower nozzle plugged with a striped crusty green-and-white gym sock puffing comical curling lime-green stink fumes and dizzy wavy lines. *(LIVE in game — HD Sheet 11)* |
| `magnet+pan` | **Iron-Yank Skillet** | Cast-iron frying pan bolted onto a giant red-and-silver horseshoe magnet crackling with blue magnetic zig-zags pulling tiny stray steel forks midair. *(LIVE in game — HD Sheet 12)* |
| `magnet+rocks` | **Rail-Pebble Zapper** | Chunky industrial horseshoe magnet coiled in copper wire levitating three glowing smooth river pebbles cracking with electric cyan sparks. *(LIVE in game — HD Sheet 12)* |
| `megaphone+whoopee` | **Stadium Toot-Blaster** | White-and-red cheering megaphone crammed with a bulging crimson whoopee cushion blasting giant wavy shockwave arcs and confetti puffs. *(LIVE in game — HD Sheet 12)* |
| `mop+vacuum` | **Turbo Clean-Up Tornado** | Vintage teal upright vacuum hose duct-taped to a wild floppy yarn mop head spinning like a roaring dusty vortex sucking stray lint sparkles. *(LIVE in game — HD Sheet 12)* |
| `toaster+waffleiron` | **Belgian Siege Press** | Heavy hinged chrome waffle iron clamped onto a popping toaster firing glowing golden grid-patterned waffles drizzled with flying maple-syrup drops. *(LIVE in game — HD Sheet 13)* |

### Wave 5 — Remaining Tier 4: Mad Scientist Lab (18 recipes)

| Pair Key | Recipe Name | Visual Sight Gag |
| :--- | :--- | :--- |
| `acidflask+waterballoon` | **Super-Fizz Splatter Bomb** | Bubbling round glass science beaker jammed inside a bulging translucent lime water balloon stretched tight at the knot with fizzy foam bubbles popping off. |
| `banana+springboot` | **Slip-Kick Rocket Boot** | Chunky yellow rubber work boot welded atop a massive glowing silver coil spring kicking straight off a flying curled banana peel. |
| `bowlingball+shrinkray` | **Pocket-Planet Dropper** | Retro brass sci-fi shrink-ray gun emitting tiny concentric cyan rings shrinking a spinning glossy bowling ball from boulder-size down to a glowing marble. |
| `boxingglove+robotarm` | **Mecha-Knockout Fist** | Articulated steel hydraulic robot arm clamped tightly into a chunky crimson leather boxing glove steaming hot vents from its wrist pistons. |
| `chicken+cloningjar` | **Infinite Poultry Parade** | Glowing cyan mad-scientist specimen jar popping its cork as five stacked tiny panicked screaming yellow rubber chickens tumble out in a chain. *(LIVE in game — HD Sheet 13)* |
| `confetticannon+whoopee` | **Surprise Party Artillery** | Oversized striped gold party-popper tube mounted on a puffed pink whoopee cushion exploding rainbow confetti triangles and cheerful puff clouds. |
| `discoball+laserpointer` | **Cat-Army Rave Emitter** | Tiny black pocket laser flashlight topped with a spinning mini mirrored disco ball projecting sharp red laser dot beams surrounded by tiny playful sparkles. *(LIVE in game — HD Sheet 13)* |
| `drone+stinkbomb` | **Stealth Poot-Chopper** | Chunky quad-rotor black toy spy drone dangling a fizzing green glass stink-bomb flask beneath its landing skids trailing wavy lime fume curls. |
| `giantmagnet+trashlid` | **Scrap-Shield Vortex** | Dented silver garbage-can lid backed by a colossal red horseshoe magnet violently dragging two spoons, a bent nail, and a tiny fork flat against the lid. |
| `gravityboots+pogostick` | **Orbital Stomp-Pogo** | Glowing purple sci-fi antigrav moon boots bolted sideways onto the footrests of a heavy spring pogo stick hovering over swirling cosmic ripple rings. |
| `hoverboard+leafblower` | **Suburban Hover-Jet** | Sleek neon pink-and-cyan floating hoverboard with two orange backyard leaf blowers duct-taped to its tail blasting roaring cartoon turbo gusts. |
| `jetpack+skateboard` | **Orbital Kickflip Board** | Classic sticker-covered wooden skateboard strapping twin chrome rocket jetpack thrusters beneath the trucks roaring blue-gold exhaust mid-kickflip. |
| `nitrocan+skateboard` | **Nitro-Ollie Comet** | Glossy checkered skateboard with four bubbling electric-blue nitro canisters taped along its underside shooting furious comet flame plumes. |
| `nunchucks+teslacoil` | **Volt-Spin Thunder Chucks** | Twin brass spiral Tesla coils wired into nunchuck handles linked by an electric blue lightning-arc chain instead of steel links. |
| `paintroller+slimevat` | **Neon Goop-Roller** | Chunky metal paint roller dripping absurd glowing lime-green slime strands dipped sideways into a tipping purple chemical slime drum. |
| `pen+xraygoggles` | **Skeleton Doodle Blaster** | Retro chunky green-lensed X-ray goggles strapped onto a giant leaky clicky pen beam-projecting glowing translucent cyan cartoon bone-doodles. |
| `plunger+portalring` | **Dimensional Drain Opener** | Shiny crimson plunger half-suctioned inside a glowing spiraling blue-and-orange sci-fi portal ring pulling one lost striped sock partway through. |
| `poolnoodle+teslacoil` | **Thunder-Boop Sabre** | Wobbly bright-cyan foam pool noodle impaled onto a humming brass Tesla-coil hilt crackling dramatically with purple-and-gold electric bolts. |

### Wave 6 — Remaining Tier 5: Legendary Chaos Vault (19 recipes)

| Pair Key | Recipe Name | Visual Sight Gag |
| :--- | :--- | :--- |
| `airhorn+kazoozilla` | **Apocalypse Brass Mega-Horn** | Colossal golden-spiked dragon-scale mega-kazoo rigged inside a giant red double-barrel stadium air horn blasting rainbow cosmic shock-rings. |
| `alienraygun+slimevat` | **Martian Goo-Blaster** | Sleek chrome retro flying-saucer raygun fed by a bubbling glass vat of glowing neon-green alien jelly firing wiggly ringed slime orbs. |
| `bat+meteorchunk` | **Extinction Home-Runner** | Flaming oak baseball bat wrapped in thick silver tape around a glowing craggy violet-and-lava space meteor shedding blazing shooting-star embers. |
| `blackholejar+goldenduck` | **Quack-Void Singularity** | Smug shiny golden rubber duck wearing a tiny crown serenely floating inside a swirling dark-purple galaxy jar bending glowing soap bubbles into orbit. |
| `boomerang+ninjastarfish` | **Reef-Return Shuriken** | Carved coral-wood boomerang studded with a fierce bright-magenta ninja starfish wearing a tiny fluttering headband spraying ocean foam arcs. |
| `discoball+rainbowcrystal` | **Prism Boogie Relic** | Ancient floating diamond-cut rainbow crystal fused seamlessly inside a gleaming mirrored disco ball throwing bright prismatic light-rays. |
| `dragonchili+spaghettipot` | **Volcano Pasta Cauldron** | Cast-iron spaghetti pot cracked open with glowing lava fissures overflowing molten spicy spaghetti noodles and floating fiery chili peppers. |
| `duster+phoenixfeather` | **Ember-Tickle Wand** | Ornate wooden handle topped with a blazing golden-crimson phoenix-feather duster puffing cozy fiery ash sparkles and tiny drifting glowing embers. |
| `hairbobble+yetisnowball` | **Frost-Slingshot Blizzard** | Oversized shaggy blue-white furry scrunchie stretched across frosted antler forks launching a gigantic swirling yeti snowball with sparkling icicles. |
| `hauntedguitar+megaphone` | **Spooky Amp-Shredder** | Jagged glowing spectral-green electric guitar neck duct-taped straight into a vintage red megaphone screaming cute shocked purple ghost-notes. |
| `hotsauce+lavalamp` | **Groovy Magma Injector** | Retro glass lava lamp filled with glowing red chili-sauce blobs strapped upside-down onto a brass spice nozzle sputtering psychedelic flame bubbles. |
| `kazoozilla+wizardstaff` | **Elder Kazoo of Doom** | Gnarled starry cosmic oak wizard staff crowned by a radiant golden mega-kazoo summoning tiny pixelated lightning bolts and rainbow bee sparks. |
| `krakententacle+plunger` | **Eight-Arm Drain Boss** | Thick curled coral-magenta kraken tentacle gripping a giant crimson wooden bathroom plunger with glistening suction cups and flying ocean splash drops. |
| `nunchucks+trextooth` | **Jurassic Chomp-Chucks** | Twin enormous fossilized ivory T-Rex fangs capped in heavy bronze ferrules linked by a spiked iron chain biting comic crunch sparkles. |
| `pixelsword+ruler` | **8-Bit Geometry Blade** | Gleaming cyan retro blocky pixel-art greatsword notched strictly along one blade edge like a yellow classroom ruler casting sharp grid-sparkles. |
| `plasmaglobe+wizardstaff` | **Arch-Nerd Arc Staff** | Curved mystic mahogany wizard staff cradling a glowing purple-glass science-fair plasma globe pulsing erratic electric pink-cyan finger-bolts. |
| `poolnoodle+unicornhorn` | **Sparkle-Boop Lance** | Floppy bubblegum-pink foam pool noodle spiraled cleanly around a shimmering golden unicorn horn lance shedding rainbow star confetti. |
| `spooncrown+woodenspoon` | **Monarch's Grand Baster** | Majestic velvet-lined golden kitchen spoon crown welded ceremonially atop a heroic wooden soup-basting scepter trailing royal sparkle glints. |
| `timestopwatch+whoopee` | **Chrono-Toot Paused** | Ornate cracked golden pocket watch ringed by frozen floating brass clock gears surrounding a glittering midair pink whoopee cushion puff cloud. |

---

## 5. Asset Pipeline & Commands

All scripts run cleanly on Windows PowerShell 5.1 with zero external runtime dependencies (100% offline bundle):

1. Save raw Nano Banana 3 outputs (1:1 JPG/PNG on flat `#F6F3EC` backdrop) into:
   `assets/hd_weapons_raw/<pairKey>.jpg` (alphabetically sorted pair key matching `STAR_RECIPES`, e.g. `bat+pen.jpg`).
2. Run the cutout + packer + dark-UI QA sheet generator:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\tools\pack_hd_weapons.ps1
   ```
   Outputs:
   - `assets/hd_weapons_cutout/<pairKey>.png` (`128×128` transparent ARGB PNGs)
   - `src/hd_weapons.js` (base64 data URI bundle loaded right after `sprites_weapons.js`)
   - Dark-UI QA contact sheet for halo/shadow visual inspection.
3. Rebuild & verify single-file offline bundle `index.html`:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\build.ps1
   powershell -ExecutionPolicy Bypass -File .\verify.ps1
   ```
