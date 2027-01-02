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

// ---- ANTI-SYNERGY BLUNDER RECIPES (12) ----
const ANTI_RECIPES = {
  "glue+pan": {
    name: "Non-Stick Glue", eff: 6, silly: 97, effect: "sticky", motion: "swing", value: 24,
    popup: "SLIP-PLOP!",
    desc: "You glued a non-stick skillet to glue. Literally nothing sticks to anything anymore."
  },
  "sponge+toaster": {
    name: "Soggy Burnt Toast", eff: 7, silly: 96, effect: "water", motion: "shoot", value: 20,
    popup: "SQUELCH-FIZZ!",
    desc: "Smells like a rainy camping trip and immediately trips the kitchen breaker."
  },
  "firework+waterballoon": {
    name: "Damp Dud Rocket", eff: 5, silly: 98, effect: "water", motion: "shoot", value: 30,
    popup: "PFFFFT-DRIP!",
    desc: "A tiny sad sizzle followed by lukewarm confetti drifting onto your socks."
  },
  "bowlingball+paperplane": {
    name: "Grounded Paper Brick", eff: 8, silly: 95, effect: "whack", motion: "drop", value: 26,
    popup: "THUD!",
    desc: "Perfect aerodynamics ruined by sixteen pounds of immediate gravity."
  },
  "freezegun+hotsauce": {
    name: "Lukewarm Soup Blaster", eff: 9, silly: 96, effect: "water", motion: "beam", value: 42,
    popup: "BLORP-MEH!",
    desc: "Cancels fire and ice straight into mildly spicy room-temperature tomato juice."
  },
  "cushion+megaphone": {
    name: "Muffled Whisper Tube", eff: 6, silly: 94, effect: "poof", motion: "beam", value: 22,
    popup: "mmpf...",
    desc: "Turns heroic battle cries into a polite pillowy cough nobody hears."
  },
  "banana+ducttape": {
    name: "Unpeelable Banana", eff: 8, silly: 93, effect: "sticky", motion: "swing", value: 16,
    popup: "STUCK!",
    desc: "Zero slip potential, maximum snack frustration for monkeys and ninjas alike."
  },
  "sponge+vacuum": {
    name: "Clogged Suds Machine", eff: 7, silly: 95, effect: "water", motion: "beam", value: 28,
    popup: "GLURK-COUGH!",
    desc: "Sucks in soapy foam and coughs out a polite bubble cloud before taking a nap."
  },
  "magnet+woodenspoon": {
    name: "Zero-Pull Stirrer", eff: 6, silly: 92, effect: "whack", motion: "swing", value: 24,
    popup: "CLACK...?",
    desc: "Scientifically verified to attract zero spoons, zero swords, and zero respect."
  },
  "acidflask+sponge": {
    name: "Disintegrated Nothing", eff: 5, silly: 99, effect: "poof", motion: "drop", value: 38,
    popup: "HISSSS-GONE!",
    desc: "The sponge dissolved the bottle while the fizz dissolved the sponge. Pure comedy."
  },
  "paperplane+vacuum": {
    name: "Instantly Shredded Jet", eff: 6, silly: 94, effect: "poof", motion: "shoot", value: 22,
    popup: "ZRRIP!",
    desc: "Achieves supersonic speed strictly toward the inside of the dust bag."
  },
  "boomerang+glue": {
    name: "Never-Leaves-Hand Rang", eff: 11, silly: 97, effect: "sticky", motion: "swing", value: 28,
    popup: "THWACK-SELF!",
    desc: "Technically a 100% return rate because it never actually lets go of your palm."
  }
};

// ---- SECRET POP-CULTURE EASTER EGG RECIPES (10) ----
const EASTER_EGG_RECIPES = {
  "sabretooth+torch": {
    name: "Light Sabre", battleType: "FIRE", eff: 91, silly: 92, effect: "laser", motion: "swing", value: 280,
    popup: "VWOOM-ZAP!",
    desc: "An ancient fang glowing with flashlight power. Makes authentic mouth-noise hums!"
  },
  "hedgehog+screwdriver": {
    name: "Sonic Screwdriver", battleType: "ELECTRIC", eff: 78, silly: 96, effect: "sonic", motion: "beam", value: 165,
    popup: "BZEEEE-FIX!",
    desc: "Unlocks doors, confuses robots, and leaves tiny blue speed trails behind."
  },
  "battery+hammer": {
    name: "Auto Hammer", battleType: "ELECTRIC", eff: 76, silly: 84, effect: "zap", motion: "swing", value: 135,
    popup: "BZZT-BONK!",
    desc: "Why swing with tired elbows when 9 volts of pure stubbornness can do it?"
  },
  "banana+hammock": {
    name: "The Swimmer's Speedo", battleType: "WATER", eff: 52, silly: 100, effect: "water", motion: "spin", value: 140,
    popup: "SPLASH-FLEX!",
    desc: "Peak poolside aerodynamics. Every lifeguard in the county just saluted."
  },
  "calipers+ruler": {
    name: "Precision Architect's Square", battleType: "METAL", eff: 82, silly: 74, precision: 100, effect: "laser", motion: "swing", value: 230,
    popup: "90-DEGREE CRIT!",
    desc: "Mathematically incapable of missing the bullseye. Even shadows line up straight."
  },
  "hammer+lightninghammer": {
    name: "Double-Worthy Mjolnir", battleType: "ELECTRIC", eff: 99, silly: 88, effect: "zap", motion: "drop", value: 1380,
    popup: "BOOM-CLANG!",
    desc: "Only a legendary goofsmith can lift two hammers bolted together with pride."
  },
  "battery+torch": {
    name: "Mega Searchlight", battleType: "ELECTRIC", eff: 68, silly: 72, effect: "laser", motion: "beam", value: 78,
    popup: "BLIND-FLASH!",
    desc: "Briefly reveals lost socks under beds and startles orbiting satellites."
  },
  "hedgehog+skateboard": {
    name: "Blue Blur Cruiser", battleType: "ELECTRIC", eff: 86, silly: 94, effect: "sonic", motion: "spin", value: 390,
    popup: "NYOOM-RING!",
    desc: "Spin-dashes down driveways fast enough to knock loose gold stars everywhere."
  },
  "hammock+nunchucks": {
    name: "Lazy Ninja Sling", battleType: "WOOD", eff: 64, silly: 95, effect: "twang", motion: "spin", value: 118,
    popup: "NAP-WHIRL!",
    desc: "Defends the backyard patio without ever getting up from an afternoon snooze."
  },
  "screwdriver+toaster": {
    name: "Voided-Warranty Zapper", battleType: "ELECTRIC", eff: 74, silly: 90, effect: "zap", motion: "shoot", value: 122,
    popup: "POP-ZAP!",
    desc: "Every manual begged you not to do this. Launches super-charged sourdough bolts!"
  }
};

const MAX_FUSION_GEN = 2;

function getTierInfo(tierNum) {
  const target = (typeof tierNum === "number" && !isNaN(tierNum)) ? Math.floor(tierNum) : 0;
  for (let i = 0; i < TIERS.length; i++) {
    if (TIERS[i].tier === target) return TIERS[i];
  }
  return TIERS[0];
}

function getWeaponCraftCost(idA, idB, mutationId) {
  const itemA = getItem(idA);
  const itemB = getItem(idB);
  const isBoostA = !!(itemA && itemA.isBooster);
  const isBoostB = !!(itemB && itemB.isBooster);
  const tierA = itemA ? getTierInfo(itemA.tier) : TIERS[0];
  const tierB = itemB ? getTierInfo(itemB.tier) : TIERS[0];
  const mut = getMutation(mutationId);
  const feeA = isBoostA ? 0 : tierA.craftFee;
  const feeB = isBoostB ? 0 : tierB.craftFee;
  const mutFee = mut ? mut.craftCost : 0;
  // Mixed-tier forging has zero surcharge so players freely pair high-tier and silly low-tier items
  const crossGap = 0;
  const boosterSunkCost = (isBoostA ? (itemA.cost || 0) : 0) + (isBoostB ? (itemB.cost || 0) : 0);
  const anvilTotal = feeA + feeB + crossGap + mutFee;
  return {
    feeA: feeA,
    feeB: feeB,
    crossGap: crossGap,
    mutFee: mutFee,
    anvilTotal: anvilTotal,
    boosterSunkCost: boosterSunkCost,
    paidCraftCost: anvilTotal + boosterSunkCost,
    total: anvilTotal
  };
}

const AUTO_PREFIXES = [
  "Turbo", "Mega", "Ultra", "Bouncy", "Wobbly", "Chaotic",
  "Soggy", "Bonkers", "Zippy", "Deluxe", "Captain", "Mighty"
];

const AUTO_EFFECT_OPENERS = {
  ink: ["Adds a leaky ink hazard to", "Drips blue ink straight off", "Marks up every target using", "Turns clean swings messy with"],
  poof: ["Pads the impact of", "Muffles every heavy swing from", "Adds a soft cloud of dust to", "Cushions the blow of"],
  twang: ["Puts a springy recoil on", "Snaps back fast courtesy of", "Launches wild shots off", "Adds a bouncy rebound to"],
  honk: ["Adds an uninvited honk to", "Announces every swing of", "Turns quiet hits loud with", "Ruins stealth mode via"],
  boom: ["Adds a smoky pop to", "Gives extra scorch to", "Packs a loud blast into", "Turns mild contact into bangs with"],
  zap: ["Runs mild voltage through", "Adds a nasty static jolt to", "Sparks on contact thanks to", "Gives a rude buzz to"],
  slip: ["Makes footing unreliable around", "Turns every lunge slippery with", "Drops a quick trip hazard via", "Adds a cartoon slide to"],
  glitter: ["Leaves stubborn sparkle dust on", "Scatters shiny flakes from", "Coats the target in shimmer using", "Makes clean-up miserable with"],
  sticky: ["Leaves everything tacky around", "Snags sleeves and handles via", "Makes cleanup annoying using", "Sticks straight to the target with"],
  freeze: ["Adds a sharp chill to", "Drops the temperature around", "Frosts over the impact zone of", "Gives a stiff cold snap to"],
  slime: ["Coats the impact zone using", "Leaves a gooey smear off", "Splatters thick wobble-goo from", "Turns contact slippery and sticky with"],
  laser: ["Lines up a bright beam with", "Adds crisp glowing aim to", "Marks targets cleanly from", "Focuses a tight flash through"],
  sonic: ["Adds obnoxious volume to", "Echoes way too far using", "Turns plain hits deafening via", "Broadcasts every thwack of"],
  void: ["Tugs loose odds and ends into", "Pulls the target slightly off-balance with", "Gives a heavy sinking drag to", "Adds weird inward pull to"],
  water: ["Soaks the target right off", "Turns every swing damp with", "Splashes a cold rinse from", "Guarantees wet socks via"],
  whack: ["Adds solid extra heft to", "Packs a plain honest bonk into", "Gives heavier swing force to", "Turns awkward reach into thuds with"]
};

const AUTO_MOTION_VERBS = {
  swing: "awkward to swing, harder to ignore",
  shoot: "hard to aim, easy to regret",
  spin: "spins fast until it hits your own elbow",
  beam: "works best when pointed away from yourself",
  drop: "mostly relies on gravity doing the heavy lifting"
};

const AUTO_ENDINGS = [
  "with questionable grip balance.",
  "and zero regard for warranty terms.",
  "which nobody asked for, yet here it is.",
  "and makes cleanup twice as slow.",
  "for surprisingly decent knockback.",
  "though aiming takes real optimism.",
  "with twice the noise it really needs.",
  "while still feeling strangely top-heavy.",
  "and a strong chance of bruising your thumb.",
  "without solving the original design flaw.",
  "which works way better than it looks.",
  "even if the instructions would just say no.",
  "for maximum awkwardness per swing.",
  "and leaves everyone slightly confused.",
  "mostly because someone had spare tape.",
  "until the handle finally gives out.",
  "and turns a simple tool into a hazard.",
  "with way more recoil than necessary."
];

const BOOSTER_TEMPLATES = [
  function(b, h) { return "A " + h.name + " hooked straight to a " + b.name + ". Loud, fast, and definitely not subtle."; },
  function(b, h) { return "Bolts a " + b.name + " onto a " + h.name + ". Great power, terrible indoor manners."; },
  function(b, h) { return "Gives a plain " + h.name + " way too much power via a " + b.name + "."; },
  function(b, h) { return "Same " + h.name + ", now driven by a " + b.name + ". Earplugs strongly recommended."; },
  function(b, h) { return "Straps a " + b.name + " behind a " + h.name + " so every use hits twice as hard."; },
  function(b, h) { return "Turns a sensible " + h.name + " into a noisy problem using a " + b.name + "."; },
  function(b, h) { return "Feeds a " + h.name + " extra kick from a " + b.name + " until the bolts start rattling."; },
  function(b, h) { return "Technically still a " + h.name + ", just pushed way past spec by a " + b.name + "."; }
];

function buildBoosterDesc(booster, host, spec, seed) {
  const fn = BOOSTER_TEMPLATES[Math.abs(seed) % BOOSTER_TEMPLATES.length];
  return fn(booster, host, spec);
}

function buildAutoDesc(itemA, itemB, effect, motion, seed) {
  if (itemA.id === itemB.id) {
    return "Two " + itemA.name + "s taped together for double the weight and half the practicality.";
  }
  const openers = AUTO_EFFECT_OPENERS[effect] || AUTO_EFFECT_OPENERS.whack;
  const opener = openers[Math.abs(seed) % openers.length];
  const mVerb = AUTO_MOTION_VERBS[motion] || "clumsy to hold, surprisingly effective";
  const end = AUTO_ENDINGS[Math.abs(Math.floor(seed / 7)) % AUTO_ENDINGS.length];
  const first = (seed % 2 === 0) ? itemA.name : itemB.name;
  const second = (seed % 2 === 0) ? itemB.name : itemA.name;
  const paired = "A " + first + " taped to a " + second + ". " + mVerb.charAt(0).toUpperCase() + mVerb.slice(1) + ".";
  if (seed % 2 === 0 && paired.length <= 108) return paired;
  const line = opener + " the " + second + " " + end;
  if (line.length <= 108) return line;
  return "A " + first + " strapped to a " + second + ". " + mVerb.charAt(0).toUpperCase() + mVerb.slice(1) + ".";
}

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

function computeDamage(eff, maxTier, isStar, mut, rawEff, isAntiSynergy) {
  if (isAntiSynergy) {
    const tAnti = Math.max(0, Math.min(20, maxTier || 0));
    return Math.max(6, Math.round(210 * Math.pow(1.16, tAnti) * 0.065) + (mut ? 6 : 0));
  }
  if (rawEff <= 12 && !mut) return 0;
  const t = Math.max(0, Math.min(20, maxTier || 0));
  const hpRef = 210 * Math.pow(1.16, t);
  let dmg = Math.round(hpRef * 0.14 * (0.60 + (eff || 20) / 100));
  if (mut) {
    dmg = Math.round(dmg * 1.15 + (mut.effBonus || 0));
  }
  if (isStar) {
    dmg = Math.round(dmg * 1.10);
  }
  return Math.max(6, dmg);
}

function craftWeapon(idA, idB, mutationId, opts) {
  const itemA = getItem(idA);
  const itemB = getItem(idB);
  if (!itemA || !itemB) return null;

  const key = pairKey(idA, idB);
  const seed = hashString(key + (mutationId ? "@" + mutationId : ""));
  const mut = getMutation(mutationId);
  const costInfo = getWeaponCraftCost(idA, idB, mutationId);
  const maxTier = Math.max(0, Math.min(20, Math.max(itemA.tier || 0, itemB.tier || 0)));
  const baseCraftCost = costInfo.feeA + costInfo.feeB + (costInfo.crossGap || 0);
  const star = STAR_RECIPES[key] || null;
  const egg = !star ? (EASTER_EGG_RECIPES[key] || null) : null;
  const anti = (!star && !egg) ? (ANTI_RECIPES[key] || null) : null;
  const doubleBooster = !star && !egg && !anti && !!(itemA.isBooster && itemB.isBooster);
  const singleBooster = !star && !egg && !anti && !doubleBooster && (!!itemA.isBooster !== !!itemB.isBooster);

  let name;
  let eff;
  let silly;
  let effect;
  let motion;
  let baseValue;
  let desc;
  let popup;
  let isStar = false;
  let isEasterEgg = false;
  let isAntiSynergy = false;
  let isBoosted = false;
  let boostTier = 0;
  let boostSuperBonus = 0;
  let boosterId = null;
  let hostId = null;
  let overrideType = null;
  let precisionOverride = null;
  let speedOverride = null;
  let defenseOverride = null;

  if (star) {
    isStar = true;
    name = star.name;
    eff = star.eff;
    silly = star.silly;
    effect = star.effect;
    motion = star.motion;
    baseValue = Math.max(12, Math.round(star.value * 0.46));
    desc = star.desc;
    popup = star.popup;
    overrideType = star.battleType || null;
  } else if (egg) {
    isEasterEgg = true;
    name = egg.name;
    eff = egg.eff;
    silly = egg.silly;
    effect = egg.effect;
    motion = egg.motion;
    baseValue = Math.max(15, Math.round(egg.value * 0.50));
    desc = egg.desc;
    popup = egg.popup;
    overrideType = egg.battleType || null;
    if (typeof egg.precision === "number") precisionOverride = egg.precision;
  } else if (anti || doubleBooster) {
    isAntiSynergy = true;
    if (doubleBooster) {
      name = "Overheated Feedback Loop";
      eff = 7;
      silly = 99;
      effect = "boom";
      motion = "drop";
      baseValue = Math.max(12, Math.round(baseCraftCost * 0.55) + 8);
      popup = "BZZT-OVERHEAT!";
      desc = "Two boosters plugged into each other until the fuses exploded in stereo.";
    } else {
      name = anti.name;
      eff = anti.eff;
      silly = anti.silly;
      effect = anti.effect;
      motion = anti.motion;
      baseValue = Math.max(12, Math.round(anti.value * 0.58));
      popup = anti.popup;
      desc = anti.desc;
    }
  } else if (singleBooster) {
    const booster = itemA.isBooster ? itemA : itemB;
    const host = itemA.isBooster ? itemB : itemA;
    const spec = booster.boostSpec || { effPct: 0.25, speedDelta: 8, precDelta: 0, superMultBonus: 0.10 };
    isBoosted = true;
    boostTier = booster.boostTier || 1;
    boostSuperBonus = spec.superMultBonus || 0.15;
    boosterId = booster.id;
    hostId = host.id;
    name = (booster.boostPrefix || booster.adj) + " " + host.name;
    eff = Math.max(12, Math.min(99, Math.round(host.power * (1 + spec.effPct) + boostTier * 8)));
    silly = Math.max(18, Math.min(98, Math.round((host.silly + booster.silly) * 0.55 + 6)));
    effect = host.effect;
    motion = host.motion;
    overrideType = host.physicsType || "NEUTRAL";
    precisionOverride = Math.max(15, Math.min(100, (host.precision || 50) + (spec.precDelta || 0)));
    speedOverride = Math.max(15, Math.min(100, (host.speed || 50) + (spec.speedDelta || 0)));
    defenseOverride = Math.max(10, Math.min(100, Math.round((host.defense || 50) + (spec.defDelta || 0))));
    popup = (booster.boostPrefix || "TURBO").toUpperCase() + "! " + (AUTO_POPUPS[effect] || "BONK!");
    baseValue = costInfo.paidCraftCost === 0
      ? 0
      : Math.max(1, Math.floor(costInfo.paidCraftCost * 0.50));
    const bespokeBoostDesc = (typeof COMBO_DESCS !== "undefined" && COMBO_DESCS[key]) ? COMBO_DESCS[key] : null;
    desc = bespokeBoostDesc || buildBoosterDesc(booster, host, spec, seed);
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

    const expressiveFx = { slip: 1, stink: 1, sticky: 1, honk: 1, sonic: 1, glitter: 1, ink: 1, freeze: 1, slime: 1, laser: 1, void: 1, water: 1, zap: 1, boom: 1 };
    const aExpr = !!expressiveFx[itemA.effect];
    const bExpr = !!expressiveFx[itemB.effect];
    let effSource;
    if (aExpr && !bExpr) effSource = itemA;
    else if (bExpr && !aExpr) effSource = itemB;
    else effSource = (itemA.power >= itemB.power) ? itemA : itemB;
    effect = effSource.effect;
    motion = ((seed % 3 === 0) ? itemB : itemA).motion;
    popup = AUTO_POPUPS[effect] || "BONK!";

    if (baseCraftCost === 0) {
      baseValue = Math.round(2 + eff * 0.045 + silly * 0.035);
    } else {
      const quality = Math.min(1, Math.max(0, (eff * 0.65 + silly * 0.35) / 100));
      // Smooth floor so fresh paid combos stay modestly positive while Star Recipes & cravings excel
      const mult = 0.86 + quality * 0.54;
      baseValue = Math.round((costInfo.feeA + costInfo.feeB + (costInfo.crossGap || 0)) * mult);
    }

    const bespokeAutoDesc = (typeof COMBO_DESCS !== "undefined" && COMBO_DESCS[key]) ? COMBO_DESCS[key] : null;
    desc = bespokeAutoDesc || buildAutoDesc(itemA, itemB, effect, motion, seed);
  }

  const rawEff = eff;
  const baseEffect = effect;
  const unmutatedBaseValue = baseValue;
  const maxCharges = mut ? (mut.maxCharges || 1) : 0;
  const charges = (mut && opts && typeof opts.mutationCharges === "number")
    ? Math.max(0, Math.min(maxCharges, opts.mutationCharges))
    : maxCharges;
  const mutationDepleted = !!(mut && charges <= 0);
  if (mut) {
    name = mut.prefix + " " + name;
    if (mutationDepleted) {
      eff = Math.max(1, Math.min(100, eff));
      silly = Math.max(1, Math.min(100, silly));
      baseValue = unmutatedBaseValue;
      desc = desc + " (" + mut.name + " charges burned out!)";
    } else {
      eff = Math.max(1, Math.min(100, eff + mut.effBonus));
      silly = Math.max(1, Math.min(100, silly + mut.sillyBonus));
      // Cap mutation value gain relative to mutation cost so cheap muts cannot print coins on T5
      const rawGain = Math.round(baseValue * (mut.valMult - 1));
      const capGain = Math.round(mut.craftCost * 1.65 + 10);
      baseValue = baseValue + Math.min(rawGain, capGain);
      if (mut.effect) {
        effect = mut.effect;
      }
      popup = mut.popup + " " + popup;
      desc = desc + " Infused with " + mut.name + "!";
    }
  } else {
    eff = Math.max(1, Math.min(100, eff));
    silly = Math.max(1, Math.min(100, silly));
  }

  const damage = computeDamage(eff, maxTier, isStar || isEasterEgg, (mut && !mutationDepleted) ? mut : null, rawEff, isAntiSynergy);
  const battleType = (typeof TypeSystem !== "undefined")
    ? TypeSystem.deriveWeaponType(itemA, itemB, overrideType)
    : "NEUTRAL";
  let traits = (typeof TypeSystem !== "undefined")
    ? TypeSystem.deriveWeaponTraits(itemA, itemB)
    : [];
  let bonusTrait = null;
  if (typeof TypeSystem !== "undefined" && TypeSystem.PHYSICAL_TRAITS) {
    const validTraitIds = Object.keys(TypeSystem.PHYSICAL_TRAITS);
    if (opts && typeof opts.bonusTrait === "string" && TypeSystem.PHYSICAL_TRAITS[opts.bonusTrait]) {
      bonusTrait = opts.bonusTrait;
      traits = [bonusTrait];
    } else if (opts && opts.rollBonusTrait && !isAntiSynergy && validTraitIds.length > 0) {
      const bonusChance = (isStar || isEasterEgg) ? 0.45 : 0.30;
      if (Math.random() < bonusChance) {
        // Weight standard 5 workshop traits slightly higher; COSMIC & ROYAL feel extra exciting!
        const weightedPool = ["BOUNCY", "STICKY", "SLIPPY", "LOUD", "STINKY", "BOUNCY", "STICKY", "SLIPPY", "LOUD", "STINKY", "COSMIC", "ROYAL"];
        const pickId = weightedPool[Math.floor(Math.random() * weightedPool.length)] || validTraitIds[0];
        if (TypeSystem.PHYSICAL_TRAITS[pickId]) {
          bonusTrait = pickId;
          traits = [bonusTrait];
        }
      }
    }
  }
  const pA = typeof itemA.precision === "number" ? itemA.precision : 50;
  const pB = typeof itemB.precision === "number" ? itemB.precision : 50;
  const precision = precisionOverride != null
    ? precisionOverride
    : Math.max(15, Math.min(100, Math.round(Math.max(pA, pB) * 0.65 + Math.min(pA, pB) * 0.35 + ((isStar || isEasterEgg) ? 5 : 0))));
  const sA = typeof itemA.speed === "number" ? itemA.speed : 50;
  const sB = typeof itemB.speed === "number" ? itemB.speed : 50;
  const speed = speedOverride != null
    ? speedOverride
    : Math.max(15, Math.min(100, Math.round((sA + sB) / 2 + ((isStar || isEasterEgg) ? 3 : 0))));
  const dA = typeof itemA.defense === "number" ? itemA.defense : 50;
  const dB = typeof itemB.defense === "number" ? itemB.defense : 50;
  const defense = defenseOverride != null
    ? defenseOverride
    : (isAntiSynergy
        ? Math.max(10, Math.min(100, Math.round(0.45 * (dA + dB) - 8)))
        : Math.max(10, Math.min(100, Math.round(0.60 * Math.max(dA, dB) + 0.40 * Math.min(dA, dB) + ((isStar || isEasterEgg) ? 4 : 0)))));
  const resolvedPaidCost = (opts && typeof opts.paidCraftCost === "number" && opts.paidCraftCost >= 0)
    ? Math.floor(opts.paidCraftCost)
    : costInfo.paidCraftCost;
  const isSellable = resolvedPaidCost > 0;
  baseValue = isSellable ? Math.max(1, Math.floor(resolvedPaidCost * 0.50)) : 0;

  return {
    kind: "base",
    fusionDepth: 0,
    parents: null,
    secondaryType: null,
    veteranRank: 0,
    key: key,
    items: [idA, idB],
    itemNames: [itemA.name, itemB.name],
    maxTier: maxTier,
    isStar: isStar,
    isEasterEgg: isEasterEgg,
    isAntiSynergy: isAntiSynergy,
    isBoosted: isBoosted,
    boostTier: boostTier,
    boostSuperBonus: boostSuperBonus,
    boosterId: boosterId,
    hostId: hostId,
    name: name,
    eff: eff,
    defense: defense,
    silly: silly,
    effect: effect,
    baseEffect: baseEffect,
    battleType: battleType,
    traits: traits,
    bonusTrait: bonusTrait,
    precision: precision,
    speed: speed,
    motion: motion,
    baseValue: baseValue,
    unmutatedBaseValue: unmutatedBaseValue,
    desc: desc,
    popup: popup,
    seed: seed,
    mutation: mut,
    mutationCharges: charges,
    mutationMaxCharges: maxCharges,
    mutationDepleted: mutationDepleted,
    craftCost: costInfo.total,
    boosterSunkCost: costInfo.boosterSunkCost,
    paidCraftCost: resolvedPaidCost,
    isSellable: isSellable,
    damage: damage
  };
}

function getWeaponFusionCost(wA, wB, mutationId) {
  const mtA = (wA && typeof wA.maxTier === "number") ? wA.maxTier : 1;
  const mtB = (wB && typeof wB.maxTier === "number") ? wB.maxTier : 1;
  const maxTier = Math.max(0, Math.min(20, Math.max(mtA, mtB)));
  const mut = getMutation(mutationId);
  const tierBaseFee = maxTier <= 0 ? 10 : Math.round(12 * Math.pow(1.24, maxTier - 1));
  const pCostA = (wA && typeof wA.paidCraftCost === "number") ? wA.paidCraftCost : ((wA && wA.craftCost) || 0);
  const pCostB = (wB && typeof wB.paidCraftCost === "number") ? wB.paidCraftCost : ((wB && wB.craftCost) || 0);
  const baseFee = tierBaseFee + Math.round((pCostA + pCostB) * 0.18);
  const mutFee = mut ? mut.craftCost : 0;
  return { baseFee: baseFee, mutFee: mutFee, total: baseFee + mutFee };
}

function stripMutPrefix(name, mut) {
  let s = String(name || "Weapon").trim();
  if (mut && mut.prefix && s.indexOf(mut.prefix + " ") === 0) {
    s = s.slice(mut.prefix.length + 1).trim();
  }
  return s;
}

function createSecretWeapon(secretId, opts) {
  const o = opts || {};
  if (secretId === "binbag_cdcase") {
    const t = Math.max(1, Math.min(20, typeof o.maxTier === "number" ? Math.floor(o.maxTier) : 10));
    const dmg = computeDamage(94, t, true, null, 94, false);
    return {
      kind: "secret",
      secretId: "binbag_cdcase",
      fusionDepth: 0,
      parents: null,
      secondaryType: null,
      veteranRank: 0,
      isVeteran: false,
      veteranTrait: null,
      isVeteranFusion: false,
      key: "secret_binbag_cdcase",
      items: [],
      itemNames: ["Bin Bag", "CD Case"],
      maxTier: t,
      isStar: false,
      isEasterEgg: true,
      isSecretOneShot: true,
      isAntiSynergy: false,
      isBoosted: false,
      boostTier: 0,
      boostSuperBonus: 0,
      boosterId: null,
      hostId: null,
      name: "Bin Bag & CD Case",
      eff: 94,
      defense: 78,
      silly: 100,
      effect: "boom",
      baseEffect: "boom",
      battleType: "NEUTRAL",
      traits: ["BOUNCY"],
      bonusTrait: null,
      precision: 84,
      speed: 68,
      motion: "swing",
      baseValue: 0,
      unmutatedBaseValue: 0,
      desc: "A bin liner stuffed with cracked jewel cases. Hits terrifyingly hard once, then splits everywhere.",
      popup: "SHARD-SPLOSION!",
      seed: hashString("secret_binbag_cdcase"),
      mutation: null,
      mutationCharges: 0,
      mutationMaxCharges: 0,
      mutationDepleted: false,
      craftCost: 0,
      boosterSunkCost: 0,
      paidCraftCost: 0,
      isSellable: false,
      damage: dmg
    };
  }
  return null;
}

function serializeWeaponSpec(w) {
  if (!w) return null;
  if (w.kind === "secret" || w.isSecretOneShot) {
    return {
      kind: "secret",
      secretId: w.secretId || "binbag_cdcase",
      maxTier: typeof w.maxTier === "number" ? w.maxTier : 10
    };
  }
  if (w.kind === "fused" && Array.isArray(w.parents) && w.parents.length === 2) {
    return {
      kind: "fused",
      fusionDepth: w.fusionDepth || 1,
      parents: w.parents.slice(0, 2),
      mutationId: w.mutation ? w.mutation.id : null,
      mutationCharges: w.mutation ? (w.mutationCharges != null ? w.mutationCharges : 0) : 0,
      veteranRank: 0,
      isVeteran: !!w.isVeteran,
      veteranTrait: w.veteranTrait || null,
      isVeteranFusion: !!w.isVeteranFusion,
      paidCraftCost: typeof w.paidCraftCost === "number" ? w.paidCraftCost : undefined
    };
  }
  return {
    kind: "base",
    items: Array.isArray(w.items) ? w.items.slice(0, 2) : [],
    mutationId: w.mutation ? w.mutation.id : null,
    mutationCharges: w.mutation ? (w.mutationCharges != null ? w.mutationCharges : 0) : 0,
    bonusTrait: w.bonusTrait || null,
    isVeteran: !!w.isVeteran,
    veteranTrait: w.veteranTrait || null,
    paidCraftCost: typeof w.paidCraftCost === "number" ? w.paidCraftCost : undefined
  };
}

function hydrateWeaponSpec(spec) {
  if (!spec || typeof spec !== "object") return null;
  if (spec.kind === "secret") {
    return createSecretWeapon(spec.secretId || "binbag_cdcase", { maxTier: spec.maxTier });
  }
  if (spec.kind === "fused" && Array.isArray(spec.parents) && spec.parents.length === 2) {
    const pA = hydrateWeaponSpec(spec.parents[0]);
    const pB = hydrateWeaponSpec(spec.parents[1]);
    if (!pA || !pB) return null;
    const fw = fuseWeapons(pA, pB, spec.mutationId || null, {
      mutationCharges: spec.mutationCharges,
      isVeteranFusionOverride: spec.isVeteranFusion ? true : undefined,
      paidCraftCost: typeof spec.paidCraftCost === "number" ? spec.paidCraftCost : undefined
    });
    if (fw) {
      fw.isVeteran = !!spec.isVeteran;
      fw.veteranTrait = spec.veteranTrait || null;
      if (fw.veteranTrait && fw.traits.indexOf(fw.veteranTrait) === -1 && fw.traits.length < 4) {
        fw.traits.push(fw.veteranTrait);
      }
    }
    return fw;
  }
  if (Array.isArray(spec.items) && spec.items.length >= 2) {
    const bw = craftWeapon(spec.items[0], spec.items[1], spec.mutationId || null, {
      mutationCharges: spec.mutationCharges,
      bonusTrait: spec.bonusTrait || null,
      paidCraftCost: typeof spec.paidCraftCost === "number" ? spec.paidCraftCost : undefined
    });
    if (bw) {
      bw.isVeteran = !!spec.isVeteran;
      bw.veteranTrait = spec.veteranTrait || null;
      if (bw.veteranTrait && bw.traits.indexOf(bw.veteranTrait) === -1) {
        bw.traits = bw.traits.concat([bw.veteranTrait]);
      }
    }
    return bw;
  }
  return null;
}

function fuseWeapons(wA, wB, mutationId, opts) {
  if (!wA || !wB) return null;
  if (wA.isSecretOneShot || wB.isSecretOneShot) return null;
  const gen = Math.max(wA.fusionDepth || 0, wB.fusionDepth || 0) + 1;
  if (gen > MAX_FUSION_GEN) return null;

  const mut = getMutation(mutationId);
  const costInfo = getWeaponFusionCost(wA, wB, mutationId);
  const maxTier = Math.max(0, Math.min(20, Math.max(wA.maxTier || 0, wB.maxTier || 0)));

  const cleanA = stripMutPrefix(wA.name, wA.mutation);
  const cleanB = stripMutPrefix(wB.name, wB.mutation);
  const tokA = cleanA.split(/\s+/).filter(Boolean);
  const tokB = cleanB.split(/\s+/).filter(Boolean);
  const lead = tokA[0] || "Hybrid";
  const tailRaw = tokB.slice(Math.max(0, tokB.length - 1));
  const mergedWords = [lead];
  tailRaw.forEach(t => {
    if (mergedWords.indexOf(t) === -1) mergedWords.push(t);
  });
  if (mergedWords.length === 1 && tokA.length > 1) mergedWords.push(tokA[tokA.length - 1]);
  let baseName = gen >= 2
    ? ("Apex " + mergedWords.join(" ") + " Chimera")
    : (mergedWords.join(" ") + " Hybrid");

  let eff = Math.min(100, Math.round(Math.max(wA.eff || 20, wB.eff || 20) * 0.65 + Math.min(wA.eff || 20, wB.eff || 20) * 0.35 + (gen >= 2 ? 10 : 6)));
  let silly = Math.min(100, Math.round(Math.max(wA.silly || 20, wB.silly || 20) * 0.65 + Math.min(wA.silly || 20, wB.silly || 20) * 0.35 + 4));
  const pA = typeof wA.precision === "number" ? wA.precision : 50;
  const pB = typeof wB.precision === "number" ? wB.precision : 50;
  const precision = Math.max(15, Math.min(100, Math.round(Math.max(pA, pB) * 0.65 + Math.min(pA, pB) * 0.35 + 3)));
  const sA = typeof wA.speed === "number" ? wA.speed : 50;
  const sB = typeof wB.speed === "number" ? wB.speed : 50;
  const speed = Math.max(15, Math.min(100, Math.round((sA + sB) / 2 + 2)));
  const dA = typeof wA.defense === "number" ? wA.defense : 50;
  const dB = typeof wB.defense === "number" ? wB.defense : 50;
  const defense = Math.max(10, Math.min(100, Math.round(0.62 * Math.max(dA, dB) + 0.38 * Math.min(dA, dB) + (gen >= 2 ? 6 : 4))));

  // Unified 10-Win Veteran Fusion replaces legacy veteranRank
  const veteranRank = 0;
  const isVetA = !!(wA.isVeteran || (wA.wins || 0) >= 10);
  const isVetB = !!(wB.isVeteran || (wB.wins || 0) >= 10);
  const isVeteranFusion = (opts && typeof opts.isVeteranFusionOverride === "boolean")
    ? opts.isVeteranFusionOverride
    : (isVetA && isVetB);

  const primaryType = (wA.battleType && wA.battleType !== "NEUTRAL") ? wA.battleType : (wB.battleType || "NEUTRAL");
  let secondaryType = null;
  if (wB.battleType && wB.battleType !== "NEUTRAL" && wB.battleType !== primaryType) secondaryType = wB.battleType;
  else if (wA.secondaryType && wA.secondaryType !== primaryType) secondaryType = wA.secondaryType;
  else if (wB.secondaryType && wB.secondaryType !== primaryType) secondaryType = wB.secondaryType;

  // Veteran Fusion merges up to 4 deduplicated traits across both parents; regular fusion keeps Slot 1 priority (up to 1)
  const traits = [];
  if (isVeteranFusion) {
    const collectTraits = (w) => {
      if (Array.isArray(w.traits)) {
        w.traits.forEach(tid => {
          if (tid && traits.indexOf(tid) === -1 && traits.length < 4) traits.push(tid);
        });
      }
      if (w.veteranTrait && traits.indexOf(w.veteranTrait) === -1 && traits.length < 4) {
        traits.push(w.veteranTrait);
      }
    };
    collectTraits(wA);
    collectTraits(wB);
  } else {
    const firstTrait = (Array.isArray(wA.traits) && wA.traits[0])
      ? wA.traits[0]
      : ((Array.isArray(wB.traits) && wB.traits[0]) ? wB.traits[0] : null);
    if (firstTrait) traits.push(firstTrait);
  }

  const flatItems = [];
  [(wA.items || []), (wB.items || [])].forEach(arr => {
    arr.forEach(id => {
      if (id && flatItems.indexOf(id) === -1 && flatItems.length < 4) flatItems.push(id);
    });
  });

  const baseEffect = (wA.eff || 0) >= (wB.eff || 0) ? (wA.baseEffect || wA.effect || "whack") : (wB.baseEffect || wB.effect || "whack");
  let effect = baseEffect;
  const motion = wA.motion || wB.motion || "swing";
  const valA = wA.unmutatedBaseValue || wA.baseValue || 20;
  const valB = wB.unmutatedBaseValue || wB.baseValue || 20;
  const unmutatedBaseValue = Math.max(16, Math.round(0.72 * (valA + valB)));
  let baseValue = unmutatedBaseValue;
  let popup = (gen >= 2 ? "CHIMERA! " : "HYBRID! ") + (AUTO_POPUPS[effect] || "BONK!");
  let desc = (isVeteranFusion ? "Veteran Fusion " : "") + (gen >= 2 ? "Gen II Apex Chimera" : "Gen I Hybrid") + " fusing " + cleanA + " + " + cleanB +
    (secondaryType ? (" with dual " + primaryType + "/" + secondaryType + " offense!") : "!") +
    (isVeteranFusion ? " 1.85x Super hits & Veteran armor active." : "");

  const maxCharges = mut ? (mut.maxCharges || 1) : 0;
  const charges = (mut && opts && typeof opts.mutationCharges === "number")
    ? Math.max(0, Math.min(maxCharges, opts.mutationCharges))
    : maxCharges;
  const mutationDepleted = !!(mut && charges <= 0);
  if (mut) {
    baseName = mut.prefix + " " + baseName;
    if (mutationDepleted) {
      desc += " (" + mut.name + " charges burned out!)";
    } else {
      eff = Math.max(1, Math.min(100, eff + mut.effBonus));
      silly = Math.max(1, Math.min(100, silly + mut.sillyBonus));
      const rawGain = Math.round(baseValue * (mut.valMult - 1));
      const capGain = Math.round(mut.craftCost * 1.65 + 10);
      baseValue = baseValue + Math.min(rawGain, capGain);
      if (mut.effect) effect = mut.effect;
      popup = mut.popup + " " + popup;
    }
  }

  const key = "f" + gen + ":" + [wA.key || "a", wB.key || "b"].sort().join("|");
  const isStarAny = !!(wA.isStar || wB.isStar);
  const damage = Math.round(computeDamage(eff, maxTier, isStarAny, (mut && !mutationDepleted) ? mut : null, eff, false) * (gen >= 2 ? 1.18 : 1.08));

  const pCostA = typeof wA.paidCraftCost === "number" ? wA.paidCraftCost : (wA.craftCost || 0);
  const pCostB = typeof wB.paidCraftCost === "number" ? wB.paidCraftCost : (wB.craftCost || 0);
  const resolvedPaidCost = (opts && typeof opts.paidCraftCost === "number" && opts.paidCraftCost >= 0)
    ? Math.floor(opts.paidCraftCost)
    : (pCostA + pCostB + costInfo.total);
  const isSellable = resolvedPaidCost > 0;
  baseValue = isSellable ? Math.max(1, Math.floor(resolvedPaidCost * 0.50)) : 0;

  return {
    kind: "fused",
    fusionDepth: gen,
    parents: [serializeWeaponSpec(wA), serializeWeaponSpec(wB)],
    key: key,
    items: flatItems,
    itemNames: [cleanA, cleanB],
    maxTier: maxTier,
    isStar: isStarAny,
    isEasterEgg: !!(wA.isEasterEgg || wB.isEasterEgg),
    isAntiSynergy: false,
    isBoosted: !!(wA.isBoosted || wB.isBoosted),
    boostTier: Math.max(wA.boostTier || 0, wB.boostTier || 0),
    boostSuperBonus: Math.max(wA.boostSuperBonus || 0, wB.boostSuperBonus || 0),
    name: baseName,
    eff: eff,
    defense: defense,
    silly: silly,
    effect: effect,
    baseEffect: baseEffect,
    battleType: primaryType,
    secondaryType: secondaryType,
    traits: traits,
    precision: precision,
    speed: speed,
    veteranRank: veteranRank,
    isVeteran: false,
    veteranTrait: null,
    isVeteranFusion: isVeteranFusion,
    motion: motion,
    baseValue: baseValue,
    unmutatedBaseValue: unmutatedBaseValue,
    desc: desc,
    popup: popup,
    seed: hashString(key),
    mutation: mut,
    mutationCharges: charges,
    mutationMaxCharges: maxCharges,
    mutationDepleted: mutationDepleted,
    craftCost: costInfo.total,
    paidCraftCost: resolvedPaidCost,
    isSellable: isSellable,
    damage: damage
  };
}

const WEAPON_RARITIES = {
  common:    { id: "common",    label: "COMMON",    cls: "rarity-common",    frameCls: "frame-rarity-common",    color: "#dce3f2" },
  uncommon:  { id: "uncommon",  label: "UNCOMMON",  cls: "rarity-uncommon",  frameCls: "frame-rarity-uncommon",  color: "#4ce08a" },
  rare:      { id: "rare",      label: "RARE",      cls: "rarity-rare",      frameCls: "frame-rarity-rare",      color: "#4da6ff" },
  epic:      { id: "epic",      label: "EPIC",      cls: "rarity-epic",      frameCls: "frame-rarity-epic",      color: "#b366ff" },
  legendary: { id: "legendary", label: "LEGENDARY", cls: "rarity-legendary", frameCls: "frame-rarity-legendary", color: "#ff9f43" },
  mythic:    { id: "mythic",    label: "MYTHIC",    cls: "rarity-mythic",    frameCls: "frame-rarity-mythic",    color: "#ffca3a" }
};

function getWeaponRarity(weapon) {
  if (!weapon) return WEAPON_RARITIES.common;
  const mt = Math.max(0, Math.min(20, typeof weapon.maxTier === "number" ? weapon.maxTier : 1));
  const tierScore = Math.round((mt / 20) * 92);
  const statScore = Math.round((weapon.eff || 0) * 0.36 + (weapon.defense || 45) * 0.10);
  const mutBonus = weapon.mutation ? (8 + Math.round((weapon.mutation.tier || 0) * 0.8)) : 0;
  const fusionBonus = weapon.fusionDepth >= 2 ? 12 : (weapon.fusionDepth === 1 ? 6 : 0);
  const bonus = (weapon.isStar ? 10 : 0) + (weapon.isEasterEgg ? 12 : 0) + mutBonus + fusionBonus;
  const score = tierScore + statScore + bonus;

  if (score >= 134 || (mt >= 18 && weapon.isStar && (weapon.eff || 0) >= 82)) return WEAPON_RARITIES.mythic;
  if (score >= 104) return WEAPON_RARITIES.legendary;
  if (score >= 76)  return WEAPON_RARITIES.epic;
  if (score >= 52)  return WEAPON_RARITIES.rare;
  if (score >= 30)  return WEAPON_RARITIES.uncommon;
  return WEAPON_RARITIES.common;
}

function getTierBadge(eff, weapon) {
  if (weapon) return getWeaponRarity(weapon);
  return getWeaponRarity({ eff: eff, silly: 50, maxTier: 1, isStar: false, mutation: null });
}
