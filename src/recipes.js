/* ============================================================================
   SILLY WEAPON FORGE v3 - 90 STAR RECIPES & CRAFTING ENGINE
   ============================================================================ */

const STAR_RECIPES = {
  // ---- FLAGSHIP TIER 1 STAR RECIPES (15) ----
  "bat+pen": {
    name: "Ink-Slugger Bat", eff: 74, silly: 78, effect: "ink", motion: "swing", value: 44,
    popup: "SPLAT-THWACK!",
    desc: "Whacks a monster and shoots a giant jet of blue clicky-pen ink right onto its nose!"
  },
  "cushion+nunchucks": {
    name: "Pillow-Chucks", eff: 8, silly: 98, effect: "poof", motion: "swing", value: 16,
    popup: "POOF... zzz",
    desc: "So ridiculously soft and fluffy it accidentally tucks bad guys in for a nap."
  },
  "hairbobble+rocks": {
    name: "Pebble Popper Slingshot", eff: 56, silly: 52, effect: "twang", motion: "shoot", value: 32,
    popup: "TWANG-PING!",
    desc: "A trusty medium-power pocket slingshot that pings tin cans and goblin helmets alike."
  },
  "bat+ducttape": {
    name: "Silver-Armored Slugger", eff: 66, silly: 48, effect: "whack", motion: "swing", value: 38,
    popup: "THUNK-STICK!",
    desc: "Wrapped in 47 layers of duct tape until it weighs as much as a small tractor."
  },
  "banana+bat": {
    name: "Potassium Grand-Slam", eff: 52, silly: 86, effect: "slip", motion: "swing", value: 35,
    popup: "WHOOPS-BONK!",
    desc: "Swings like a slugger, peels like a trap, and sends foes sliding across home plate."
  },
  "cushion+rocks": {
    name: "Suspiciously Heavy Pillow", eff: 62, silly: 82, effect: "whack", motion: "drop", value: 36,
    popup: "FLUFF-CRUNCH!",
    desc: "Looks innocent enough for a sleepover until someone takes it straight to the shins."
  },
  "banana+nunchucks": {
    name: "Peel-Flail Supreme", eff: 34, silly: 92, effect: "slip", motion: "spin", value: 28,
    popup: "SLIP-WHIRL!",
    desc: "Dual spinning bananas that make martial arts masters do the cartoon splits."
  },
  "hairbobble+pen": {
    name: "Desk-Sniper Ink Dart", eff: 46, silly: 72, effect: "ink", motion: "shoot", value: 30,
    popup: "ZING-BLOT!",
    desc: "A rubber-powered fountain dart banned in seven consecutive fourth-grade classrooms."
  },
  "ducttape+rocks": {
    name: "DIY Meteor Mace", eff: 68, silly: 58, effect: "whack", motion: "swing", value: 42,
    popup: "CRONCH!",
    desc: "Sixteen backyard pebbles taped to a handle by sheer stubborn optimism."
  },
  "cushion+ducttape": {
    name: "Mega Sofa Armor", eff: 22, silly: 88, effect: "poof", motion: "swing", value: 24,
    popup: "BOOF!",
    desc: "Turns any brave warrior into a walking beanbag chair with bounce-back perks."
  },
  "kazoo+whoopee": {
    name: "Symphony of Toots", eff: 14, silly: 99, effect: "honk", motion: "beam", value: 26,
    popup: "BZZZZT-PFFBT!",
    desc: "Plays an unforgettable duet that makes knights drop their shields to laugh."
  },
  "plasticfork+rubberband": {
    name: "Cafeteria Crossbow", eff: 48, silly: 74, effect: "twang", motion: "shoot", value: 31,
    popup: "SNAP-POKE!",
    desc: "Fires bent plastic tines accurately enough to defend your tater tots."
  },
  "marbles+yoyo": {
    name: "Orbiting Trip-String", eff: 58, silly: 76, effect: "slip", motion: "spin", value: 39,
    popup: "CLACK-WHOA!",
    desc: "Flings a sparkling cyclone of glass marbles right under charging ogre boots."
  },
  "paperplane+pen": {
    name: "Calligraphy Stealth Jet", eff: 42, silly: 70, effect: "ink", motion: "shoot", value: 29,
    popup: "NYOOM-SPLAT!",
    desc: "Aerodynamic doodle bomber that signs its initials on every target forehead."
  },
  "bubblewrap+sponge": {
    name: "Pop-N-Slosh Gauntlet", eff: 24, silly: 90, effect: "water", motion: "swing", value: 25,
    popup: "POP-SQUISH!",
    desc: "Every slap produces a chorus of tiny bubble pops and mildly soggy sleeves."
  },

  // ---- FLAGSHIP TIER 2 STAR RECIPES (12) ----
  "bat+chicken": {
    name: "Squawk-Slugger 3000", eff: 44, silly: 96, effect: "honk", motion: "swing", value: 78,
    popup: "SQUAWK-BONK!",
    desc: "Delivers a crisp wooden thwack followed by a tragic, echoing rubber chicken wail."
  },
  "duster+nunchucks": {
    name: "Kung-Fu Tickle Chucks", eff: 26, silly: 94, effect: "poof", motion: "spin", value: 64,
    popup: "TICKLE-SWISH!",
    desc: "Dusts shelves, tickles ribs, and reduces fierce skeletons to helpless giggles."
  },
  "pan+toaster": {
    name: "Breakfast Battle Cannon", eff: 78, silly: 72, effect: "boom", motion: "shoot", value: 112,
    popup: "DING-CLANG!",
    desc: "Launches piping-hot iron-seared toast straight at monsters skipping the most important meal."
  },
  "banana+glue": {
    name: "Paradox Trap Launcher", eff: 48, silly: 90, effect: "sticky", motion: "drop", value: 74,
    popup: "SLIP-GLOP!",
    desc: "Simultaneously slippery AND glued to the floor, confusing physics teachers everywhere."
  },
  "bubblegum+rocks": {
    name: "Gumball Meteor Sling", eff: 66, silly: 76, effect: "sticky", motion: "shoot", value: 86,
    popup: "POP-CRACK!",
    desc: "Chewy pink boulders that bonk targets and then stick their shoes to the pavement."
  },
  "spaghettipot+woodenspoon": {
    name: "Chef's War Drum", eff: 68, silly: 74, effect: "whack", motion: "swing", value: 92,
    popup: "BONG-PASTA!",
    desc: "Bangs out a thunderous meatball cadence that rattles every window in the kitchen."
  },
  "gardenhose+trafficcone": {
    name: "Hydro-Merge Megaphone", eff: 60, silly: 84, effect: "water", motion: "beam", value: 88,
    popup: "SPLASH-HONK!",
    desc: "Directs rushing backyard rapids into a bright orange safety-approved tidal wave."
  },
  "cheesegrater+frisbee": {
    name: "Cheddar-Shredder Disc", eff: 74, silly: 68, effect: "twang", motion: "spin", value: 104,
    popup: "ZING-SHRED!",
    desc: "Slices wind currents, monsters, and emergency nacho blocks in one glossy throw."
  },
  "rollingpin+trashlid": {
    name: "Backyard Knight Kit", eff: 76, silly: 70, effect: "whack", motion: "swing", value: 108,
    popup: "CLANG-THWOMP!",
    desc: "Authentic suburban jousting gear forged from raccoon armor and pie-crust ambition."
  },
  "bowlingball+pogostick": {
    name: "Crater-Bounce Jackhammer", eff: 82, silly: 78, effect: "whack", motion: "drop", value: 132,
    popup: "BOING-KABOOM!",
    desc: "Turns gentle hopping into a seismic arcade earthquake that knocks ten pins flat."
  },
  "boomerang+dogbone": {
    name: "Forever-Fetch Rang", eff: 62, silly: 88, effect: "honk", motion: "spin", value: 124,
    popup: "SQUEAK-SWOOSH!",
    desc: "Always sails straight back - usually followed by three excited neighborhood golden retrievers."
  },
  "mop+vacuum": {
    name: "Turbo Clean-Up Tornado", eff: 70, silly: 74, effect: "void", motion: "beam", value: 118,
    popup: "VROOM-SLURP!",
    desc: "Sweeps, slurps, and banishes muddy footprints into the roaring bag of doom."
  },

  // ---- FLAGSHIP TIER 3 STAR RECIPES (18) ----
  "hotsauce+pen": {
    name: "Lava-Ink Scribbler", eff: 78, silly: 74, effect: "boom", motion: "beam", value: 185,
    popup: "SIZZLE-BLOT!",
    desc: "Writes blazing red grades so spicy the test paper smokes right off the desk."
  },
  "hairbobble+plunger": {
    name: "Snap-Suction Harpoon", eff: 64, silly: 88, effect: "sticky", motion: "shoot", value: 158,
    popup: "TWANG-PLOP!",
    desc: "Fires a stretchy rubber plunger that latches onto hats, noses, and runaway dragons."
  },
  "bat+plunger": {
    name: "Throne-Breaker Slugger", eff: 72, silly: 84, effect: "sticky", motion: "swing", value: 168,
    popup: "SCHLOP-BONK!",
    desc: "Combines home-run power with unstoppable bathroom suction energy."
  },
  "glue+plunger": {
    name: "Eternal Hat Remover", eff: 60, silly: 92, effect: "sticky", motion: "swing", value: 162,
    popup: "SQUELCH-GLUE!",
    desc: "Once this lands on a villain's forehead, they legally own a new unicorn horn forever."
  },
  "magnet+pan": {
    name: "Iron-Yank Skillet", eff: 76, silly: 66, effect: "zap", motion: "beam", value: 182,
    popup: "YANK-CLANG!",
    desc: "Pulls armored goblins across the room directly into a forehead-shaped frying pan."
  },
  "chicken+leafblower": {
    name: "Hurricane Chicken Cannon", eff: 66, silly: 98, effect: "sonic", motion: "beam", value: 215,
    popup: "BWAAAA-SQUAWK!",
    desc: "Fires 140 mph poultry screams powerful enough to blow clouds into funny shapes."
  },
  "hotsauce+leafblower": {
    name: "Dragon Breath Blower", eff: 84, silly: 76, effect: "boom", motion: "beam", value: 245,
    popup: "WHOOSH-SPICY!",
    desc: "Mists the whole battlefield with volcanic hot sauce before turning on the high gear."
  },
  "firework+toaster": {
    name: "Pop-Tart ICBM Launcher", eff: 86, silly: 80, effect: "boom", motion: "shoot", value: 258,
    popup: "DING-KABOOM!",
    desc: "Two slices of wheat rocket skyward and detonate into glorious cinnamon sparks."
  },
  "discoball+firework": {
    name: "Supernova Party Bomb", eff: 80, silly: 94, effect: "glitter", motion: "drop", value: 268,
    popup: "SPARKLE-BOOM!",
    desc: "Illuminates three entire zip codes in mirror-ball lasers and celebratory thunder."
  },
  "discoball+leafblower": {
    name: "Glitter Cyclone 9000", eff: 62, silly: 96, effect: "glitter", motion: "spin", value: 210,
    popup: "WHOOSH-BLING!",
    desc: "Turns any hallway into a roaring gale-force disco dance floor in two seconds flat."
  },
  "chicken+firework": {
    name: "Apollo Cluck Rocket", eff: 78, silly: 96, effect: "boom", motion: "shoot", value: 238,
    popup: "CLUCK-BOOM!",
    desc: "One small squawk for poultry, one giant sparkly boom for the neighborhood."
  },
  "hotsauce+nunchucks": {
    name: "Inferno Spice-Chucks", eff: 82, silly: 78, effect: "boom", motion: "spin", value: 222,
    popup: "WHIP-SIZZLE!",
    desc: "Spins twin flaming chili bottles fast enough to fry stir-fry in midair."
  },
  "megaphone+whoopee": {
    name: "Stadium Toot-Blaster", eff: 38, silly: 100, effect: "honk", motion: "beam", value: 152,
    popup: "BWWOOO-PFFBT!",
    desc: "Amplifies a tiny cushion squeak into a historic seismic brass trumpet blast."
  },
  "leafblower+stinkysock": {
    name: "Locker-Room Gust Gun", eff: 52, silly: 98, effect: "poof", motion: "beam", value: 174,
    popup: "WHIFF-WHEEZE!",
    desc: "Projects concentrated gym-bag fragrance downwind until every monster begs for mercy."
  },
  "boxingglove+springcoil": {
    name: "Acme Haymaker Extender", eff: 84, silly: 76, effect: "whack", motion: "shoot", value: 248,
    popup: "BOING-POW!",
    desc: "Classic cartoon boxing punch mounted on twelve feet of wildly enthusiastic steel coil."
  },
  "airhorn+kazoo": {
    name: "Maximum Annoyance Horn", eff: 32, silly: 100, effect: "sonic", motion: "beam", value: 148,
    popup: "BWAMP-BZZZZ!",
    desc: "Scientifically tuned to wake sleeping bears and ruin every serious villain monologue."
  },
  "toaster+waffleiron": {
    name: "Belgian Siege Press", eff: 80, silly: 70, effect: "boom", motion: "swing", value: 232,
    popup: "CLAMP-SIZZLE!",
    desc: "Crispy grid-patterned justice that leaves villains smelling strongly of maple syrup."
  },
  "clawgrabber+plunger": {
    name: "Rigged Prize Snatcher", eff: 68, silly: 86, effect: "sticky", motion: "shoot", value: 218,
    popup: "YOINK-PLOP!",
    desc: "Combines arcade claw tension with industrial suction so prizes can never slip free."
  },

  // ---- FLAGSHIP TIER 4 STAR RECIPES (10) ----
  "freezegun+slushie": {
    name: "Absolute Brainfreeze Ray", eff: 86, silly: 84, effect: "freeze", motion: "beam", value: 495,
    popup: "CRYO-GULP!",
    desc: "Turns fierce fire dragons into berry-flavored snow cones in half a heartbeat."
  },
  "jetpack+skateboard": {
    name: "Orbital Kickflip Board", eff: 88, silly: 86, effect: "boom", motion: "spin", value: 540,
    popup: "SHRED-WHOOSH!",
    desc: "Pulls off supersonic 720-degree flips right across the lower stratosphere."
  },
  "poolnoodle+teslacoil": {
    name: "Thunder-Boop Sabre", eff: 82, silly: 90, effect: "zap", motion: "swing", value: 445,
    popup: "ZZZAP-BOOP!",
    desc: "Looks like a harmless summer toy until it crackles with fifty thousand volts."
  },
  "paintroller+slimevat": {
    name: "Neon Goop-Roller", eff: 72, silly: 94, effect: "slime", motion: "swing", value: 415,
    popup: "SLORCH-PAINT!",
    desc: "Redecorates entire dungeons in glowing lime slime in under thirty seconds."
  },
  "boxingglove+robotarm": {
    name: "Mecha-Knockout Fist", eff: 92, silly: 68, effect: "whack", motion: "swing", value: 585,
    popup: "HYDRA-POW!",
    desc: "Hydraulic steel knuckles wrapped in classic crimson boxing leather for polite chaos."
  },
  "acidflask+waterballoon": {
    name: "Super-Fizz Splatter Bomb", eff: 80, silly: 86, effect: "slime", motion: "shoot", value: 460,
    popup: "FIZZ-SPLASH!",
    desc: "Bounces once, bubbles ominously, and coats everything in tart sour-lime foam."
  },
  "drone+stinkbomb": {
    name: "Stealth Poot-Chopper", eff: 74, silly: 96, effect: "poof", motion: "drop", value: 478,
    popup: "BUZZ-PFFFT!",
    desc: "GPS-guided laboratory air support specializing in unforgettable hallway surprises."
  },
  "plasmaglobe+wizardstaff": {
    name: "Arch-Nerd Arc Staff", eff: 95, silly: 78, effect: "zap", motion: "beam", value: 640,
    popup: "KRAKOOM-ZAP!",
    desc: "Channels science-fair plasma directly into mythic wizard fireworks."
  },
  "plunger+portalring": {
    name: "Dimensional Drain Opener", eff: 84, silly: 92, effect: "void", motion: "spin", value: 560,
    popup: "WARP-PLOP!",
    desc: "Pulls clogs, lost socks, and confused space pirates straight through a glowing wormhole."
  },
  "chicken+cloningjar": {
    name: "Infinite Poultry Parade", eff: 70, silly: 100, effect: "honk", motion: "drop", value: 510,
    popup: "CLUCK x99!",
    desc: "Squeezing one rubber chicken immediately spawns twelve more screaming backups."
  },

  // ---- FLAGSHIP TIER 5 STAR RECIPES (9) ----
  "blackholejar+goldenduck": {
    name: "Quack-Void Singularity", eff: 98, silly: 96, effect: "void", motion: "drop", value: 1380,
    popup: "QUACK-BWOOOOM!",
    desc: "A tiny royal duck so shiny it bends gravity and pulls bath toys across galaxies."
  },
  "kazoozilla+wizardstaff": {
    name: "Elder Kazoo of Doom", eff: 90, silly: 100, effect: "sonic", motion: "beam", value: 1450,
    popup: "BWOOO-SHAZAM!",
    desc: "Summons meteors, rainbows, and a celestial brass bee section all at once."
  },
  "bat+meteorchunk": {
    name: "Extinction Home-Runner", eff: 96, silly: 74, effect: "boom", motion: "swing", value: 1120,
    popup: "METEOR-CRACK!",
    desc: "One bunt sends shockwaves so huge the T-Rexes still talk about it."
  },
  "nunchucks+trextooth": {
    name: "Jurassic Chomp-Chucks", eff: 94, silly: 82, effect: "whack", motion: "spin", value: 1040,
    popup: "CHOMP-WHIRL!",
    desc: "Twin ancient fossil fangs chained together for prehistoric elbow bruises."
  },
  "spooncrown+woodenspoon": {
    name: "Monarch's Grand Baster", eff: 86, silly: 94, effect: "glitter", motion: "swing", value: 980,
    popup: "ROYAL-BONK!",
    desc: "Grants absolute authority over chili pots, soup ladles, and naughty dragons."
  },
  "alienraygun+slimevat": {
    name: "Martian Goo-Blaster", eff: 93, silly: 90, effect: "slime", motion: "beam", value: 1260,
    popup: "ZORP-SPLAT!",
    desc: "Fires glowing extraterrestrial jelly that hums funky sci-fi synths as it drips."
  },
  "discoball+rainbowcrystal": {
    name: "Prism Boogie Relic", eff: 88, silly: 98, effect: "glitter", motion: "spin", value: 1180,
    popup: "DISCO-SHIMMER!",
    desc: "Turns every battle into a shimmering concert finale with zero grumpy monsters left."
  },
  "lightninghammer+pan": {
    name: "Thor's Breakfast Clang", eff: 99, silly: 76, effect: "zap", motion: "swing", value: 1320,
    popup: "THUNDER-CLANG!",
    desc: "Strikes villains with godly storm bolts and fries a perfect sunny-side egg simultaneously."
  },
  "airhorn+kazoozilla": {
    name: "Apocalypse Brass Mega-Horn", eff: 84, silly: 100, effect: "sonic", motion: "beam", value: 1480,
    popup: "BWAMP-ZILLAAA!",
    desc: "The loudest object ever legally forged; rings out across three neighboring solar systems."
  },

  // ---- 26 BONUS STAR RECIPES ACROSS TIERS 1-5 (TOTAL = 90) ----
  "hauntedguitar+megaphone": {
    name: "Spooky Amp-Shredder", eff: 91, silly: 88, effect: "sonic", motion: "beam", value: 1160,
    popup: "SHRED-BOO!",
    desc: "Cranks ghostly power chords up to eleven until suits of armor start headbanging."
  },
  "krakententacle+plunger": {
    name: "Eight-Arm Drain Boss", eff: 92, silly: 92, effect: "water", motion: "swing", value: 1140,
    popup: "SLAP-PLOP!",
    desc: "Unclogs pirate ships, castles, and grumpy sea monsters with eight mighty suction cups."
  },
  "pixelsword+ruler": {
    name: "8-Bit Geometry Blade", eff: 89, silly: 82, effect: "laser", motion: "swing", value: 1020,
    popup: "CRIT-12-INCH!",
    desc: "Measures the exact pixel width of a villain's defeat before slicing neatly along the line."
  },
  "poolnoodle+unicornhorn": {
    name: "Sparkle-Boop Lance", eff: 82, silly: 98, effect: "glitter", motion: "swing", value: 960,
    popup: "SHINE-BOOP!",
    desc: "Soft foam outside, radiant rainbow magic inside - the noblest pool-party jousting weapon."
  },
  "dragonchili+spaghettipot": {
    name: "Volcano Pasta Cauldron", eff: 94, silly: 86, effect: "boom", motion: "drop", value: 1080,
    popup: "BOIL-BOOM!",
    desc: "Bubbles with spicy dragon marinara that warms toes and scorches eyebrows from twenty feet."
  },
  "boomerang+ninjastarfish": {
    name: "Reef-Return Shuriken", eff: 90, silly: 86, effect: "water", motion: "spin", value: 990,
    popup: "SWISH-SPLASH!",
    desc: "Dances through ocean spray, bonks five pirates, and zips neatly back into your mitt."
  },
  "hairbobble+yetisnowball": {
    name: "Frost-Slingshot Blizzard", eff: 85, silly: 84, effect: "freeze", motion: "shoot", value: 890,
    popup: "TWANG-BRRR!",
    desc: "Stretches a humble hair tie to fling giant yeti-packed snow boulders across six blocks."
  },
  "duster+phoenixfeather": {
    name: "Ember-Tickle Wand", eff: 88, silly: 90, effect: "boom", motion: "swing", value: 940,
    popup: "FLAME-TICKLE!",
    desc: "Sweeps away dust bunnies while accidentally lighting birthday candles in the next room."
  },
  "timestopwatch+whoopee": {
    name: "Chrono-Toot Paused", eff: 78, silly: 100, effect: "void", motion: "drop", value: 1120,
    popup: "TICK-PFFBT!",
    desc: "Freezes time itself so everyone must pause and reflect on that magnificent whoopee cushion."
  },
  "hotsauce+lavalamp": {
    name: "Groovy Magma Injector", eff: 91, silly: 89, effect: "boom", motion: "beam", value: 1090,
    popup: "BLOOP-SIZZLE!",
    desc: "Slow-moving psychedelic chili blobs that suddenly burst into fiery retro dance lights."
  },
  "bubblegum+leafblower": {
    name: "Pink-Bubble Hurricane", eff: 58, silly: 96, effect: "sticky", motion: "beam", value: 224,
    popup: "WHOOSH-POP!",
    desc: "Spins up a sugary cyclone that turns monster hairstyles into giant sticky sculptures."
  },
  "banana+leafblower": {
    name: "Banana-Peel Gale", eff: 54, silly: 94, effect: "slip", motion: "beam", value: 196,
    popup: "GUST-WHOOPS!",
    desc: "Blasts thirty cartoon peels down the hall so nobody remains standing for long."
  },
  "firework+pan": {
    name: "Skillet Mortar Launcher", eff: 84, silly: 72, effect: "boom", motion: "shoot", value: 235,
    popup: "CLANG-KAFOOM!",
    desc: "Uses cast iron as a sparkling bottle-rocket ramp for thunderous backyard block parties."
  },
  "magnet+rocks": {
    name: "Rail-Pebble Zapper", eff: 72, silly: 62, effect: "zap", motion: "shoot", value: 176,
    popup: "ZAP-PING!",
    desc: "Spins shiny river stones inside magnetic coils until they launch like tiny comets."
  },
  "bubblegum+hotsauce": {
    name: "Dragon-Bubble Popper", eff: 64, silly: 88, effect: "boom", motion: "shoot", value: 188,
    popup: "POP-WHOOSH!",
    desc: "Tastes sweet for two seconds, then explodes into dramatic fiery cartoon hiccups."
  },
  "nunchucks+teslacoil": {
    name: "Volt-Spin Thunder Chucks", eff: 90, silly: 72, effect: "zap", motion: "spin", value: 470,
    popup: "ZZZ-WHIRL!",
    desc: "Lights up dark dungeons like a neon pinwheel while giving elbows a mild tingling buzz."
  },
  "bowlingball+shrinkray": {
    name: "Pocket-Planet Dropper", eff: 88, silly: 84, effect: "laser", motion: "drop", value: 485,
    popup: "PEW-THWOMP!",
    desc: "Shrinks a sixteen-pound ball into a marble, launches it, then pops it back midair!"
  },
  "discoball+laserpointer": {
    name: "Cat-Army Rave Emitter", eff: 76, silly: 96, effect: "laser", motion: "spin", value: 430,
    popup: "PEW-DISCO!",
    desc: "Projects ten thousand dancing red dots across every wall, summoning an unstoppable tabby parade."
  },
  "hoverboard+leafblower": {
    name: "Suburban Hover-Jet", eff: 80, silly: 86, effect: "sonic", motion: "spin", value: 452,
    popup: "WHOOSH-GLIDE!",
    desc: "Adds backyard hurricane steering to floating sci-fi tech for maximum driveway drifting."
  },
  "gravityboots+pogostick": {
    name: "Orbital Stomp-Pogo", eff: 84, silly: 88, effect: "void", motion: "drop", value: 440,
    popup: "BOING-CRATER!",
    desc: "Bounces three stories skyward before slamming back down with planet-rattling authority."
  },
  "pen+xraygoggles": {
    name: "Skeleton Doodle Blaster", eff: 66, silly: 88, effect: "laser", motion: "beam", value: 375,
    popup: "SCAN-SCRIBBLE!",
    desc: "Reveals every bone in a goblin's body so you can draw funny mustaches right on them."
  },
  "banana+springboot": {
    name: "Slip-Kick Rocket Boot", eff: 74, silly: 92, effect: "twang", motion: "drop", value: 398,
    popup: "BOING-WHOOPS!",
    desc: "Sends targets vaulting backward over fences while their feet chase banana peels."
  },
  "confetticannon+whoopee": {
    name: "Surprise Party Artillery", eff: 52, silly: 100, effect: "glitter", motion: "shoot", value: 382,
    popup: "PFFBT-HOORAY!",
    desc: "Fires a jubilant rainbow cloud accompanied by the single proudest toot in science."
  },
  "giantmagnet+trashlid": {
    name: "Scrap-Shield Vortex", eff: 91, silly: 76, effect: "zap", motion: "swing", value: 530,
    popup: "YANK-BONG!",
    desc: "Pulls every knight's sword, belt buckle, and soup spoon straight onto your shiny garbage lid."
  },
  "nitrocan+skateboard": {
    name: "Nitro-Ollie Comet", eff: 94, silly: 80, effect: "boom", motion: "shoot", value: 605,
    popup: "NITRO-SHRED!",
    desc: "Ignites four blue flame jets under a kickflip board - helmet very strongly recommended."
  },
  "bowlingball+pinballbumper": {
    name: "Arcade Ricochet Meteor", eff: 82, silly: 84, effect: "twang", motion: "spin", value: 274,
    popup: "DING-STRIKE!",
    desc: "Bounces sixteen pounds of thunder off every wall while yelling high-score multipliers."
  }
};

function getTierInfo(tierNum) {
  for (let i = 0; i < TIERS.length; i++) {
    if (TIERS[i].tier === tierNum) return TIERS[i];
  }
  return TIERS[0];
}

function getWeaponCraftCost(idA, idB, mutationId) {
  const itemA = getItem(idA);
  const itemB = getItem(idB);
  const tierA = itemA ? getTierInfo(itemA.tier) : TIERS[0];
  const tierB = itemB ? getTierInfo(itemB.tier) : TIERS[0];
  const mut = getMutation(mutationId);
  const feeA = tierA.craftFee;
  const feeB = tierB.craftFee;
  const mutFee = mut ? mut.craftCost : 0;
  return {
    feeA: feeA,
    feeB: feeB,
    mutFee: mutFee,
    total: feeA + feeB + mutFee
  };
}

const AUTO_PREFIXES = [
  "Turbo", "Mega", "Ultra", "Bouncy", "Wobbly", "Chaotic",
  "Soggy", "Bonkers", "Zippy", "Deluxe", "Captain", "Mighty"
];

const AUTO_FLAVORS = [
  "Held together with duct tape, hope, and suspicious clicking sounds.",
  "Tested on a cardboard box and promoted directly to hero gear.",
  "Guaranteed to confuse monsters, neighbors, and at least one librarian.",
  "Emits a faint kazoo hum whenever swung dramatically.",
  "Comes with a handwritten sticky note reading: 'Definitely safe-ish!'"
];

const AUTO_POPUPS = {
  ink: "SPLAT!",
  poof: "POOF!",
  twang: "TWANG!",
  honk: "HONK!",
  boom: "KABOOM!",
  zap: "ZZZAP!",
  slip: "WHOOPS!",
  glitter: "SPARKLE!",
  sticky: "SCHLOP!",
  freeze: "BRRRR!",
  slime: "SPLAT-GOO!",
  laser: "PEW-PEW!",
  sonic: "BWAMP!",
  void: "BWOOOM!",
  water: "SPLASH!",
  whack: "BONK!"
};

function computeDamage(eff, maxTier, isStar, mut, rawEff) {
  if (rawEff <= 12 && !mut) return 0;
  const baseByTier = [0, 8, 24, 40, 58, 80][maxTier] || 8;
  const effScale = [0, 0.24, 0.38, 0.46, 0.58, 0.74][maxTier] || 0.24;
  let dmg = Math.round(baseByTier + eff * effScale);
  if (mut) {
    dmg = Math.round(dmg * (1.12 + mut.tier * 0.08) + mut.effBonus * 0.45);
  }
  if (isStar) {
    dmg = Math.round(dmg * 1.12);
  }
  return dmg;
}

function craftWeapon(idA, idB, mutationId) {
  const itemA = getItem(idA);
  const itemB = getItem(idB);
  if (!itemA || !itemB) return null;

  const key = pairKey(idA, idB);
  const seed = hashString(key + (mutationId ? "@" + mutationId : ""));
  const mut = getMutation(mutationId);
  const costInfo = getWeaponCraftCost(idA, idB, mutationId);
  const maxTier = Math.max(itemA.tier, itemB.tier);
  const baseCraftCost = costInfo.feeA + costInfo.feeB;
  const star = STAR_RECIPES[key] || null;

  let name;
  let eff;
  let silly;
  let effect;
  let motion;
  let baseValue;
  let desc;
  let popup;
  let isStar = false;

  if (star) {
    isStar = true;
    name = star.name;
    eff = star.eff;
    silly = star.silly;
    effect = star.effect;
    motion = star.motion;
    baseValue = Math.max(14, Math.round(star.value * 0.60));
    desc = star.desc;
    popup = star.popup;
  } else {
    // Deterministic hilarious Auto-Mixer for non-Star pairs
    const pickAdj = (seed % 2 === 0) ? itemA : itemB;
    const pickNoun = (seed % 2 === 0) ? itemB : itemA;
    const usePrefix = (seed % 5 === 0) && (maxTier >= 2 || itemA.id === itemB.id);

    if (itemA.id === itemB.id) {
      name = "Double " + itemA.name;
    } else if (usePrefix) {
      const pfx = AUTO_PREFIXES[seed % AUTO_PREFIXES.length];
      name = pfx + " " + pickAdj.adj + "-" + pickNoun.noun;
    } else {
      name = pickAdj.adj + " " + pickNoun.noun;
    }

    const avgPow = (itemA.power + itemB.power) / 2;
    const maxPow = Math.max(itemA.power, itemB.power);
    const jitter = ((seed % 15) - 7);
    const rawMixEff = Math.round(avgPow * 0.55 + maxPow * 0.45 + jitter);
    eff = Math.max(4, Math.min(96, rawMixEff));

    const avgSilly = (itemA.silly + itemB.silly) / 2;
    const sillyBoost = (itemA.id === itemB.id) ? 10 : ((seed % 13) - 3);
    silly = Math.max(12, Math.min(98, Math.round(avgSilly + sillyBoost)));

    const effSource = (itemA.power >= itemB.power) ? itemA : itemB;
    effect = effSource.effect;
    motion = ((seed % 3 === 0) ? itemB : itemA).motion;
    popup = AUTO_POPUPS[effect] || "BONK!";

    if (baseCraftCost === 0) {
      baseValue = Math.round(3 + eff * 0.05 + silly * 0.04);
    } else {
      const quality = Math.min(1, Math.max(0, (eff * 0.65 + silly * 0.35) / 100));
      // Smooth floor so fresh paid combos stay modestly positive while Star Recipes & cravings excel
      const mult = 0.90 + quality * 0.65;
      baseValue = Math.round(baseCraftCost * mult);
    }

    const flavorEnd = AUTO_FLAVORS[seed % AUTO_FLAVORS.length];
    if (itemA.id === itemB.id) {
      desc = "Two " + itemA.name + "s strapped together for twice the questionable brilliance. " + flavorEnd;
    } else {
      desc = "Blends " + itemA.name + " with " + itemB.name + ". " + flavorEnd;
    }
  }

  const rawEff = eff;
  const baseEffect = effect;
  if (mut) {
    name = mut.prefix + " " + name;
    eff = Math.max(1, Math.min(100, eff + mut.effBonus));
    silly = Math.max(1, Math.min(100, silly + mut.sillyBonus));
    baseValue = Math.round(baseValue * mut.valMult);
    if (mut.effect) {
      effect = mut.effect;
    }
    popup = mut.popup + " " + popup;
    desc = desc + " Infused with " + mut.name + "!";
  } else {
    eff = Math.max(1, Math.min(100, eff));
    silly = Math.max(1, Math.min(100, silly));
  }

  const damage = computeDamage(eff, maxTier, isStar, mut, rawEff);

  return {
    key: key,
    items: [idA, idB],
    itemNames: [itemA.name, itemB.name],
    maxTier: maxTier,
    isStar: isStar,
    name: name,
    eff: eff,
    silly: silly,
    effect: effect,
    baseEffect: baseEffect,
    motion: motion,
    baseValue: baseValue,
    desc: desc,
    popup: popup,
    seed: seed,
    mutation: mut,
    craftCost: costInfo.total,
    damage: damage
  };
}

const WEAPON_RARITIES = {
  common:    { id: "common",    label: "COMMON",    cls: "rarity-common",    frameCls: "frame-rarity-common",    color: "#9aa5b4" },
  uncommon:  { id: "uncommon",  label: "UNCOMMON",  cls: "rarity-uncommon",  frameCls: "frame-rarity-uncommon",  color: "#4ce08a" },
  rare:      { id: "rare",      label: "RARE",      cls: "rarity-rare",      frameCls: "frame-rarity-rare",      color: "#4da6ff" },
  epic:      { id: "epic",      label: "EPIC",      cls: "rarity-epic",      frameCls: "frame-rarity-epic",      color: "#b366ff" },
  legendary: { id: "legendary", label: "LEGENDARY", cls: "rarity-legendary", frameCls: "frame-rarity-legendary", color: "#ff9f43" },
  mythic:    { id: "mythic",    label: "MYTHIC",    cls: "rarity-mythic",    frameCls: "frame-rarity-mythic",    color: "#ffca3a" }
};

function getWeaponRarity(weapon) {
  if (!weapon) return WEAPON_RARITIES.common;
  const mt = Math.max(1, Math.min(5, weapon.maxTier || 1));
  const tierScore = [0, 10, 28, 48, 70, 92][mt] || 10;
  const statScore = Math.round((weapon.eff || 0) * 0.40 + (weapon.silly || 0) * 0.12);
  const bonus = (weapon.isStar ? 10 : 0) + (weapon.mutation ? (8 + weapon.mutation.tier * 4) : 0);
  const score = tierScore + statScore + bonus;

  if (score >= 136 || (mt === 5 && weapon.isStar && (weapon.eff || 0) >= 82)) return WEAPON_RARITIES.mythic;
  if (score >= 105) return WEAPON_RARITIES.legendary;
  if (score >= 78)  return WEAPON_RARITIES.epic;
  if (score >= 52)  return WEAPON_RARITIES.rare;
  if (score >= 34)  return WEAPON_RARITIES.uncommon;
  return WEAPON_RARITIES.common;
}

function getTierBadge(eff, weapon) {
  if (weapon) return getWeaponRarity(weapon);
  return getWeaponRarity({ eff: eff, silly: 50, maxTier: 1, isStar: false, mutation: null });
}
