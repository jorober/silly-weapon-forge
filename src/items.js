/* ============================================================================
   SILLY WEAPON FORGE v6 - 21 TIERS (T0 FREE + T1-T20 SUPPLIES) & 111 ITEMS
   Exact Plan 3 §4 split: 6 T0 + 100 Supplies (20x5) + 5 Workshop Tools = 111
   ============================================================================ */

const TIERS = [
  { tier: 0, name: "Junk Drawer Basics", craftFee: 0, licenseCost: 0, color: "#6ee787", desc: "Free everyday basics covering all 6 elements." },
  { tier: 1, name: "Classroom & Couch Chaos", craftFee: 5, licenseCost: 0, color: "#5ce1e6", desc: "Hallway pranks and sofa cushion armor." },
  { tier: 2, name: "Recess & Prank Locker", craftFee: 6, licenseCost: 0, color: "#4dd0e1", desc: "Elastic trick gear straight out of locker 12." },
  { tier: 3, name: "Garage Band & Gag Bag", craftFee: 8, licenseCost: 0, color: "#64b5f6", desc: "Noisy gag props and rusty starter tools." },
  { tier: 4, name: "Breakfast Brawl", craftFee: 10, licenseCost: 0, color: "#81c784", desc: "Crispy morning utensils built to bonk." },
  { tier: 5, name: "Poolside Patio", craftFee: 12, licenseCost: 0, color: "#4fc3f7", desc: "Splashy backyard gear soaked and ready." },
  { tier: 6, name: "Chef's Panic Kitchen", craftFee: 15, licenseCost: 0, color: "#ffb74d", desc: "Cast-iron cookware and sticky sweet traps." },
  { tier: 7, name: "Suburban Street Turf", craftFee: 18, licenseCost: 0, color: "#ff8a65", desc: "Heavy cul-de-sac lids, cones, and mops." },
  { tier: 8, name: "Plumber & DIY Workshop", craftFee: 22, licenseCost: 0, color: "#a1887f", desc: "Torqued tools, plungers, and bouncy rigs." },
  { tier: 9, name: "Backyard Turbo Shed", craftFee: 28, licenseCost: 0, color: "#ffd54f", desc: "Wind blowers, coils, and magnetic pulls." },
  { tier: 10, name: "Spicy Block Party", craftFee: 34, licenseCost: 0, color: "#ff7043", desc: "Hot sauce, rockets, and disco fireworks." },
  { tier: 11, name: "Retro Arcade Alley", craftFee: 42, licenseCost: 0, color: "#f06292", desc: "High-score chrome bumpers and heavy spheres." },
  { tier: 12, name: "Street Tech & Stealth", craftFee: 54, licenseCost: 0, color: "#7986cb", desc: "Returning blades, beams, and icy bribes." },
  { tier: 13, name: "Slime & Science Fair", craftFee: 66, licenseCost: 0, color: "#aed581", desc: "Bubbling vats, stink bombs, and freeze rays." },
  { tier: 14, name: "Voltage & Hover Lab", craftFee: 82, licenseCost: 0, color: "#ba68c8", desc: "Coils, drones, and high-voltage Fusion gear." },
  { tier: 15, name: "Nitro Overdrive Hangar", craftFee: 100, licenseCost: 0, color: "#ff9f43", desc: "Jet thrusters, robo-arms, and nitro fuel." },
  { tier: 16, name: "Jurassic & Deep-Freeze", craftFee: 125, licenseCost: 0, color: "#4dd0e1", desc: "Prehistoric fangs and shrink-ray science." },
  { tier: 17, name: "Abyssal Ocean & Arcane", craftFee: 155, licenseCost: 0, color: "#7e57c2", desc: "Deep-sea tentacles and glowing magic rods." },
  { tier: 18, name: "Royal & Dragon Treasury", craftFee: 195, licenseCost: 0, color: "#ffca3a", desc: "Gilded bath toys and dragon-hot peppers." },
  { tier: 19, name: "Storm & Mythic Forge", craftFee: 240, licenseCost: 0, color: "#ce93d8", desc: "Thunder hammers, portals, and warm meteors." },
  { tier: 20, name: "Omega Chaos Vault", craftFee: 300, licenseCost: 0, color: "#ff79c6", desc: "Galaxy-bending relics that void every warranty." }
];

const ITEMS = [
  // ---- TIER 0: FREE STARTERS (6 - 1 PER ELEMENT) ----
  {
    id: "bat", name: "Baseball Bat", tier: 0, cost: 0, starter: true,
    power: 34, defense: 56, silly: 18, adj: "Slugger", noun: "Bat", effect: "whack", motion: "swing",
    tag: "WOOD", flavor: "Solid oak, zero homework excuses.",
    chassis: "bat", motif: "rock", palette: ["b","t","n"], texture: "wood",
    physicsType: "WOOD", traits: [], precision: 58, speed: 52
  },
  {
    id: "rocks", name: "Pocket Rocks", tier: 0, cost: 0, starter: true,
    power: 38, defense: 72, silly: 24, adj: "Gravel", noun: "Rocks", effect: "whack", motion: "shoot",
    tag: "HEAVY", flavor: "Collected strictly because they looked cool.",
    chassis: "bomb", motif: "rock", palette: ["g","s","d"], texture: "dots",
    physicsType: "METAL", traits: [], precision: 44, speed: 48
  },
  {
    id: "sponge", name: "Soggy Sponge", tier: 0, cost: 0, starter: true,
    power: 13, defense: 48, silly: 68, adj: "Squishy", noun: "Sponge", effect: "water", motion: "swing",
    tag: "WET", flavor: "Half yellow foam, half mystery dishwater.",
    chassis: "glove", motif: "pillow", palette: ["y","l","O"], texture: "dots",
    physicsType: "WATER", traits: [], precision: 48, speed: 54
  },
  {
    id: "torch", name: "Pocket Torch", tier: 0, cost: 0, starter: true,
    power: 26, defense: 36, silly: 44, adj: "Beamy", noun: "Torch", effect: "laser", motion: "beam",
    tag: "LIGHT", flavor: "Blindly bright for hallway shadow puppets and secret blades.",
    chassis: "staff", motif: "flame", palette: ["y","Y","d"], texture: "chrome",
    physicsType: "FIRE", traits: [], precision: 64, speed: 68
  },
  {
    id: "battery", name: "Chunky 9V Battery", tier: 0, cost: 0, starter: true,
    power: 24, defense: 44, silly: 48, adj: "Charged", noun: "Battery", effect: "zap", motion: "shoot",
    tag: "VOLT", flavor: "Do not lick the top terminals during science class.",
    chassis: "bomb", motif: "lightning", palette: ["y","D","o"], texture: "striped",
    physicsType: "ELECTRIC", traits: [], precision: 58, speed: 64
  },
  {
    id: "pen", name: "Clicky Pen", tier: 0, cost: 0, starter: true,
    power: 16, defense: 24, silly: 42, adj: "Inky", noun: "Nib", effect: "ink", motion: "shoot",
    tag: "INK", flavor: "Guaranteed to leak right before picture day.",
    chassis: "staff", motif: "nib", palette: ["u","U","s"], texture: "striped",
    physicsType: "NEUTRAL", traits: ["STICKY"], precision: 76, speed: 78
  },
  // ---- WORKSHOP TOOLS (SHOP > GEAR) ----
  {
    id: "ruler", name: "Slap Ruler", tier: 1, cost: 28, isWorkshopTool: true, isPrecisionTool: true,
    power: 14, defense: 22, silly: 48, adj: "Metric", noun: "Ruler", effect: "twang", motion: "swing",
    tag: "SNAP", flavor: "Twelve inches of pure classroom desk-drumming power.",
    chassis: "blade", motif: "nib", palette: ["t","y","G"], texture: "wood",
    physicsType: "WOOD", traits: [], precision: 88, speed: 66
  },
  {
    id: "calipers", name: "Laser Calipers", tier: 12, cost: 250, isWorkshopTool: true, isPrecisionTool: true,
    power: 44, defense: 26, silly: 56, adj: "Micron", noun: "Caliper", effect: "laser", motion: "beam",
    tag: "PREC", flavor: "Measures monster noses down to the nearest millimeter.",
    chassis: "blade", motif: "nib", palette: ["s","z","d"], texture: "chrome",
    physicsType: "METAL", traits: [], precision: 96, speed: 64
  },
  {
    id: "guitaramp", name: "Mini Guitar Amp", tier: 3, cost: 45, isWorkshopTool: true, isBooster: true, isConsumableBooster: true,
    boostTier: 1, boostPrefix: "Amped",
    boostSpec: {"effPct": 0.25, "speedDelta": 8, "defDelta": 0, "precDelta": 0, "superMultBonus": 0.1},
    power: 24, defense: 34, silly: 66, adj: "Amped", noun: "Amp", effect: "sonic", motion: "beam",
    tag: "BOOST", flavor: "Cranks any contraption straight up to eleven!",
    chassis: "blaster", motif: "lightning", palette: ["D","y","r"], texture: "chrome",
    physicsType: "ELECTRIC", traits: ["LOUD"], precision: 54, speed: 62
  },
  {
    id: "carturbo", name: "Car Turbocharger", tier: 9, cost: 160, isWorkshopTool: true, isBooster: true, isConsumableBooster: true,
    boostTier: 2, boostPrefix: "Turbo",
    boostSpec: {"effPct": 0.45, "speedDelta": 18, "defDelta": -6, "precDelta": -5, "superMultBonus": 0.15},
    power: 52, defense: 28, silly: 68, adj: "Turbo", noun: "Spool", effect: "boom", motion: "shoot",
    tag: "BOOST", flavor: "Whistles like a jet and turns broomsticks into drag racers.",
    chassis: "launcher", motif: "rocket", palette: ["s","r","o"], texture: "chrome",
    physicsType: "METAL", traits: ["LOUD"], precision: 44, speed: 82
  },
  {
    id: "nitrokit", name: "Nitro Injection Kit", tier: 15, cost: 550, isWorkshopTool: true, isBooster: true, isConsumableBooster: true,
    boostTier: 3, boostPrefix: "Nitro",
    boostSpec: {"effPct": 0.65, "speedDelta": 26, "defDelta": -12, "precDelta": -10, "superMultBonus": 0.2},
    power: 72, defense: 18, silly: 70, adj: "Nitro", noun: "Injector", effect: "boom", motion: "shoot",
    tag: "BOOST", flavor: "Pure overdrive in a blue bottle. Aim away from eyebrows.",
    chassis: "launcher", motif: "flame", palette: ["u","E","o"], texture: "scorch",
    physicsType: "FIRE", traits: ["LOUD"], precision: 34, speed: 92
  },
  // ---- TIER 1: CLASSROOM & COUCH CHAOS (5) ----
  {
    id: "cushion", name: "Couch Cushion", tier: 1, cost: 19,
    power: 5, defense: 78, silly: 76, adj: "Fluffy", noun: "Pillow", effect: "poof", motion: "swing",
    tag: "SOFT", flavor: "Lost three remote controls and a pretzel inside.",
    chassis: "shield", motif: "pillow", palette: ["r","R","m"], texture: "plush",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 50, speed: 44
  },
  {
    id: "ducttape", name: "Duct Tape", tier: 1, cost: 20,
    power: 24, defense: 62, silly: 62, adj: "Taped", noun: "Roll", effect: "sticky", motion: "swing",
    tag: "TAPE", flavor: "Fixes leaky pipes, wobbly chairs, and bad ideas.",
    chassis: "shield", motif: "magnet", palette: ["s","g","d"], texture: "chrome",
    physicsType: "NEUTRAL", traits: ["STICKY"], precision: 52, speed: 46
  },
  {
    id: "banana", name: "Slippery Banana", tier: 1, cost: 22,
    power: 14, defense: 22, silly: 84, adj: "Banana", noun: "Peel", effect: "slip", motion: "drop",
    tag: "SLIP", flavor: "Scientifically calibrated for dramatic cartoons.",
    chassis: "blade", motif: "banana", palette: ["y","Y","G"], texture: "plain",
    physicsType: "NEUTRAL", traits: ["SLIPPY"], precision: 36, speed: 72
  },
  {
    id: "paperplane", name: "Paper Airplane", tier: 1, cost: 24,
    power: 9, defense: 12, silly: 72, adj: "Folded", noun: "Dart", effect: "twang", motion: "shoot",
    tag: "ZOOM", flavor: "Flies like a stealth jet until it hits one breeze.",
    chassis: "blade", motif: "rocket", palette: ["w","W","e"], texture: "plain",
    physicsType: "WOOD", traits: [], precision: 78, speed: 92
  },
  {
    id: "plasticfork", name: "Plastic Fork", tier: 1, cost: 26,
    power: 15, defense: 20, silly: 55, adj: "Sporky", noun: "Fork", effect: "whack", motion: "swing",
    tag: "POKE", flavor: "Three tines bent instantly by a potato wedge.",
    chassis: "blade", motif: "nib", palette: ["w","s","g"], texture: "plain",
    physicsType: "WOOD", traits: [], precision: 72, speed: 74
  },
  // ---- TIER 2: RECESS & PRANK LOCKER (5) ----
  {
    id: "nunchucks", name: "Nunchucks", tier: 2, cost: 24,
    power: 32, defense: 48, silly: 58, adj: "Spinny", noun: "Chucks", effect: "whack", motion: "spin",
    tag: "SPIN", flavor: "Hits villains 20% of the time and your own elbow 80%.",
    chassis: "chucks", motif: "rock", palette: ["n","b","s"], texture: "wood",
    physicsType: "WOOD", traits: [], precision: 42, speed: 82
  },
  {
    id: "hairbobble", name: "Hair Bobble", tier: 2, cost: 26,
    power: 11, defense: 28, silly: 66, adj: "Stretchy", noun: "Band", effect: "twang", motion: "shoot",
    tag: "SNAP", flavor: "Pulled at max tension, it basically bends spacetime.",
    chassis: "sling", motif: "pillow", palette: ["p","P","z"], texture: "dots",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 62, speed: 84
  },
  {
    id: "rubberband", name: "Giant Rubber Band", tier: 2, cost: 28,
    power: 19, defense: 26, silly: 60, adj: "Bouncy", noun: "Sling", effect: "twang", motion: "shoot",
    tag: "SNAP", flavor: "The ultimate hallway sniper warning shot.",
    chassis: "sling", motif: "lightning", palette: ["o","O","y"], texture: "striped",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 66, speed: 86
  },
  {
    id: "yoyo", name: "Tangled Yo-Yo", tier: 2, cost: 30,
    power: 26, defense: 38, silly: 58, adj: "Looping", noun: "Yo-Yo", effect: "whack", motion: "spin",
    tag: "SPIN", flavor: "Walk the dog, rock the baby, knot the string.",
    chassis: "chucks", motif: "disco", palette: ["r","y","D"], texture: "dots",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 54, speed: 80
  },
  {
    id: "whoopee", name: "Whoopee Cushion", tier: 2, cost: 32,
    power: 3, defense: 30, silly: 95, adj: "Tooty", noun: "Pooter", effect: "honk", motion: "drop",
    tag: "TOOT", flavor: "Zero bruises, 100 percent comedic reputation damage.",
    chassis: "bomb", motif: "pillow", palette: ["p","r","R"], texture: "plush",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 28, speed: 42
  },
  // ---- TIER 3: GARAGE BAND & GAG BAG (5) ----
  {
    id: "stinkysock", name: "Stinky Gym Sock", tier: 3, cost: 28,
    power: 12, defense: 28, silly: 92, adj: "Toasty", noun: "Sock", effect: "poof", motion: "spin",
    tag: "STINK", flavor: "Marinated in a locker since October 2019.",
    chassis: "chucks", motif: "slime", palette: ["W","g","l"], texture: "striped",
    physicsType: "NEUTRAL", traits: ["STINKY"], precision: 24, speed: 62
  },
  {
    id: "marbles", name: "Bag of Marbles", tier: 3, cost: 32,
    power: 28, defense: 42, silly: 70, adj: "Clacky", noun: "Marbles", effect: "slip", motion: "shoot",
    tag: "TRIP", flavor: "Turns any serious chase scene into slapstick ballet.",
    chassis: "bomb", motif: "disco", palette: ["e","u","p"], texture: "glitter",
    physicsType: "NEUTRAL", traits: ["SLIPPY"], precision: 38, speed: 76
  },
  {
    id: "waterballoon", name: "Water Balloon", tier: 3, cost: 34,
    power: 26, defense: 14, silly: 74, adj: "Splashy", noun: "Balloon", effect: "water", motion: "shoot",
    tag: "SPLASH", flavor: "Always pops inside your shirt while tying the knot.",
    chassis: "bomb", motif: "ice", palette: ["u","E","w"], texture: "plain",
    physicsType: "WATER", traits: ["SLIPPY"], precision: 48, speed: 70
  },
  {
    id: "screwdriver", name: "Sonic-Tip Screwdriver", tier: 3, cost: 36,
    power: 20, defense: 52, silly: 50, adj: "Twisty", noun: "Driver", effect: "zap", motion: "swing",
    tag: "TOOL", flavor: "Opens jars, tightens bikes, and hums suspiciously.",
    chassis: "blade", motif: "nib", palette: ["e","s","u"], texture: "chrome",
    physicsType: "METAL", traits: [], precision: 82, speed: 74
  },
  {
    id: "kazoo", name: "Brass Kazoo", tier: 3, cost: 40,
    power: 6, defense: 34, silly: 94, adj: "Buzzy", noun: "Kazoo", effect: "sonic", motion: "beam",
    tag: "BUZZ", flavor: "Turns a terrifying battle cry into a bee impression.",
    chassis: "blaster", motif: "flame", palette: ["y","Y","G"], texture: "chrome",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 42, speed: 68
  },
  // ---- TIER 4: BREAKFAST BRAWL (5) ----
  {
    id: "bubblewrap", name: "Bubble Wrap Sheet", tier: 4, cost: 36,
    power: 10, defense: 54, silly: 82, adj: "Poppy", noun: "Wrap", effect: "poof", motion: "swing",
    tag: "POP", flavor: "Impossible to hold for five seconds without popping.",
    chassis: "shield", motif: "pillow", palette: ["E","w","s"], texture: "dots",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 46, speed: 58
  },
  {
    id: "chicken", name: "Rubber Chicken", tier: 4, cost: 38,
    power: 14, defense: 32, silly: 94, adj: "Squawky", noun: "Chicken", effect: "honk", motion: "swing",
    tag: "SQUAWK", flavor: "A proud warrior bird with tragic lung capacity.",
    chassis: "bat", motif: "chicken", palette: ["y","r","O"], texture: "plush",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 46, speed: 62
  },
  {
    id: "bikehorn", name: "Clown Bike Horn", tier: 4, cost: 42,
    power: 12, defense: 30, silly: 92, adj: "Honking", noun: "Horn", effect: "honk", motion: "beam",
    tag: "HONK", flavor: "Squeeze once to assert total circus dominance.",
    chassis: "blaster", motif: "chicken", palette: ["r","y","s"], texture: "plain",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 48, speed: 66
  },
  {
    id: "woodenspoon", name: "Wooden Spoon", tier: 4, cost: 46,
    power: 29, defense: 50, silly: 50, adj: "Basting", noun: "Spoon", effect: "whack", motion: "swing",
    tag: "BONK", flavor: "Smells faintly of chili and strict bedtime warnings.",
    chassis: "bat", motif: "crown", palette: ["t","T","b"], texture: "wood",
    physicsType: "WOOD", traits: [], precision: 56, speed: 56
  },
  {
    id: "toaster", name: "Pop-Up Toaster", tier: 4, cost: 50,
    power: 38, defense: 64, silly: 64, adj: "Crispy", noun: "Toaster", effect: "boom", motion: "shoot",
    tag: "TOAST", flavor: "Set to dark mode for maximum breakfast artillery.",
    chassis: "launcher", motif: "toast", palette: ["s","g","o"], texture: "chrome",
    physicsType: "FIRE", traits: [], precision: 52, speed: 44
  },
  // ---- TIER 5: POOLSIDE PATIO (5) ----
  {
    id: "whisk", name: "Turbo Whisk", tier: 5, cost: 44,
    power: 24, defense: 42, silly: 62, adj: "Whippy", noun: "Whisk", effect: "twang", motion: "spin",
    tag: "WHIP", flavor: "Turns pancake batter into a kitchen ceiling mural.",
    chassis: "staff", motif: "disco", palette: ["s","g","d"], texture: "chrome",
    physicsType: "METAL", traits: [], precision: 60, speed: 74
  },
  {
    id: "duster", name: "Feather Duster", tier: 5, cost: 48,
    power: 8, defense: 26, silly: 82, adj: "Tickly", noun: "Duster", effect: "poof", motion: "swing",
    tag: "TICKLE", flavor: "Defeats dust bunnies and causes uncontrollable giggles.",
    chassis: "staff", motif: "pillow", palette: ["p","P","b"], texture: "plush",
    physicsType: "WOOD", traits: [], precision: 64, speed: 70
  },
  {
    id: "glue", name: "Super Glue", tier: 5, cost: 52,
    power: 22, defense: 38, silly: 66, adj: "Sticky", noun: "Glue", effect: "sticky", motion: "shoot",
    tag: "GLUE", flavor: "Somehow always bonds your thumb to the lid first.",
    chassis: "blaster", motif: "slime", palette: ["w","u","r"], texture: "plain",
    physicsType: "NEUTRAL", traits: ["STICKY"], precision: 54, speed: 42
  },
  {
    id: "poolnoodle", name: "Pool Noodle", tier: 5, cost: 56,
    power: 10, defense: 46, silly: 86, adj: "Floppy", noun: "Noodle", effect: "water", motion: "swing",
    tag: "BOOP", flavor: "The honorable dueling sword of summer camp legends.",
    chassis: "blade", motif: "tentacle", palette: ["e","E","u"], texture: "plush",
    physicsType: "WATER", traits: ["BOUNCY"], precision: 52, speed: 72
  },
  {
    id: "gardenhose", name: "Garden Hose", tier: 5, cost: 62,
    power: 30, defense: 52, silly: 58, adj: "Sprayer", noun: "Hose", effect: "water", motion: "beam",
    tag: "SOAK", flavor: "Whips like a wild python the second Dad turns it on.",
    chassis: "launcher", motif: "tentacle", palette: ["l","f","e"], texture: "striped",
    physicsType: "WATER", traits: [], precision: 42, speed: 58
  },
  // ---- TIER 6: CHEF'S PANIC KITCHEN (5) ----
  {
    id: "hammock", name: "Beach Hammock", tier: 6, cost: 54,
    power: 22, defense: 58, silly: 84, adj: "Breezy", noun: "Hammock", effect: "poof", motion: "swing",
    tag: "CHILL", flavor: "Woven for maximum napping and accidental slingshots.",
    chassis: "shield", motif: "pillow", palette: ["e","y","p"], texture: "striped",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 46, speed: 48
  },
  {
    id: "frisbee", name: "Pro Frisbee", tier: 6, cost: 60,
    power: 35, defense: 44, silly: 48, adj: "Gliding", noun: "Disc", effect: "twang", motion: "spin",
    tag: "SPIN", flavor: "Curved straight into the neighbor's rose bushes.",
    chassis: "shield", motif: "disco", palette: ["e","u","w"], texture: "plain",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 75, speed: 82
  },
  {
    id: "bubblegum", name: "Bubblegum Blob", tier: 6, cost: 64,
    power: 16, defense: 36, silly: 84, adj: "Chewy", noun: "Gum", effect: "sticky", motion: "shoot",
    tag: "BLOB", flavor: "One sneeze away from claiming your eyebrows forever.",
    chassis: "bomb", motif: "slime", palette: ["p","P","z"], texture: "slime",
    physicsType: "NEUTRAL", traits: ["STICKY"], precision: 40, speed: 46
  },
  {
    id: "pan", name: "Frying Pan", tier: 6, cost: 70,
    power: 48, defense: 86, silly: 42, adj: "Clangy", noun: "Pan", effect: "whack", motion: "swing",
    tag: "CLANG", flavor: "Makes the single greatest musical note in comedy.",
    chassis: "shield", motif: "rock", palette: ["d","D","g"], texture: "chrome",
    physicsType: "METAL", traits: [], precision: 54, speed: 36
  },
  {
    id: "rollingpin", name: "Rolling Pin", tier: 6, cost: 76,
    power: 44, defense: 56, silly: 40, adj: "Doughy", noun: "Roller", effect: "whack", motion: "swing",
    tag: "BONK", flavor: "Flattens pie crusts and nosy goblins equally well.",
    chassis: "bat", motif: "toast", palette: ["t","T","b"], texture: "wood",
    physicsType: "WOOD", traits: [], precision: 56, speed: 40
  },
  // ---- TIER 7: SUBURBAN STREET TURF (5) ----
  {
    id: "cheesegrater", name: "Cheese Grater", tier: 7, cost: 68,
    power: 46, defense: 60, silly: 52, adj: "Shreddy", noun: "Grater", effect: "whack", motion: "swing",
    tag: "SHRED", flavor: "Turns cheddar blocks and knuckle skin into confetti.",
    chassis: "glove", motif: "rock", palette: ["s","g","d"], texture: "dots",
    physicsType: "METAL", traits: [], precision: 62, speed: 56
  },
  {
    id: "spaghettipot", name: "Spaghetti Pot", tier: 7, cost: 74,
    power: 40, defense: 84, silly: 60, adj: "Noodly", noun: "Pot", effect: "water", motion: "drop",
    tag: "CLANG", flavor: "Doubles as a medieval helmet with sauce aroma.",
    chassis: "shield", motif: "toast", palette: ["s","r","d"], texture: "chrome",
    physicsType: "METAL", traits: [], precision: 46, speed: 34
  },
  {
    id: "mop", name: "Soggy Mop", tier: 7, cost: 80,
    power: 28, defense: 40, silly: 64, adj: "Damp", noun: "Mop", effect: "slip", motion: "swing",
    tag: "SLIP", flavor: "Gives your enemies fresh curls and wet socks.",
    chassis: "staff", motif: "tentacle", palette: ["W","s","b"], texture: "plush",
    physicsType: "WATER", traits: ["SLIPPY"], precision: 44, speed: 48
  },
  {
    id: "trashlid", name: "Trash Can Lid", tier: 7, cost: 86,
    power: 52, defense: 92, silly: 56, adj: "Dented", noun: "Lid", effect: "whack", motion: "swing",
    tag: "CLANG", flavor: "Discount superhero shield with authentic raccoon dents.",
    chassis: "shield", motif: "magnet", palette: ["g","s","d"], texture: "chrome",
    physicsType: "METAL", traits: [], precision: 50, speed: 32
  },
  {
    id: "trafficcone", name: "Traffic Cone", tier: 7, cost: 94,
    power: 32, defense: 68, silly: 76, adj: "Hazard", noun: "Cone", effect: "honk", motion: "drop",
    tag: "CONE", flavor: "Legally forces monsters to merge into the left lane.",
    chassis: "shield", motif: "rocket", palette: ["o","O","w"], texture: "striped",
    physicsType: "WOOD", traits: [], precision: 46, speed: 38
  },
  // ---- TIER 8: PLUMBER & DIY WORKSHOP (5) ----
  {
    id: "pogostick", name: "Pogo Stick", tier: 8, cost: 84,
    power: 39, defense: 52, silly: 72, adj: "Springy", noun: "Pogo", effect: "twang", motion: "drop",
    tag: "BOING", flavor: "Turns walking to the fridge into an extreme sport.",
    chassis: "staff", motif: "rocket", palette: ["o","s","k"], texture: "striped",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 38, speed: 62
  },
  {
    id: "dogbone", name: "Squeaky Dog Bone", tier: 8, cost: 92,
    power: 34, defense: 58, silly: 80, adj: "Chewed", noun: "Bone", effect: "honk", motion: "shoot",
    tag: "FETCH", flavor: "Distracts every wolf, hound, and distracted guard.",
    chassis: "bat", motif: "chicken", palette: ["w","W","t"], texture: "dots",
    physicsType: "NEUTRAL", traits: ["STINKY"], precision: 44, speed: 58
  },
  {
    id: "hedgehog", name: "Spiky Plush Hedgehog", tier: 8, cost: 100,
    power: 34, defense: 44, silly: 88, adj: "Zoomy", noun: "Hedgie", effect: "twang", motion: "spin",
    tag: "FAST", flavor: "Collects shiny loose change every time you roll it.",
    chassis: "bomb", motif: "lightning", palette: ["u","e","r"], texture: "plush",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 52, speed: 86
  },
  {
    id: "hammer", name: "Claw Hammer", tier: 8, cost: 105,
    power: 54, defense: 68, silly: 36, adj: "Pounding", noun: "Hammer", effect: "whack", motion: "swing",
    tag: "BONK", flavor: "Builds birdhouses and settles wobbly table arguments.",
    chassis: "bat", motif: "rock", palette: ["s","b","d"], texture: "wood",
    physicsType: "METAL", traits: [], precision: 56, speed: 44
  },
  {
    id: "plunger", name: "Rubber Plunger", tier: 8, cost: 115,
    power: 38, defense: 46, silly: 86, adj: "Suction", noun: "Plunger", effect: "sticky", motion: "swing",
    tag: "PLOP", flavor: "Pulls clogs, ghosts, and bad hair days straight out.",
    chassis: "staff", motif: "plunger", palette: ["r","m","b"], texture: "plain",
    physicsType: "NEUTRAL", traits: ["STICKY"], precision: 52, speed: 46
  },
  // ---- TIER 9: BACKYARD TURBO SHED (5) ----
  {
    id: "paintroller", name: "Paint Roller", tier: 9, cost: 105,
    power: 28, defense: 40, silly: 72, adj: "Splatter", noun: "Roller", effect: "slime", motion: "swing",
    tag: "PAINT", flavor: "Covers walls, ceilings, and the family cat in neon pink.",
    chassis: "bat", motif: "slime", palette: ["p","z","t"], texture: "slime",
    physicsType: "NEUTRAL", traits: ["STICKY"], precision: 48, speed: 50
  },
  {
    id: "springcoil", name: "Garage Spring", tier: 9, cost: 115,
    power: 42, defense: 62, silly: 66, adj: "Boingy", noun: "Spring", effect: "twang", motion: "shoot",
    tag: "BOING", flavor: "Launches anything forward, including the launcher.",
    chassis: "chucks", motif: "lightning", palette: ["s","g","d"], texture: "chrome",
    physicsType: "METAL", traits: ["BOUNCY"], precision: 46, speed: 76
  },
  {
    id: "waffleiron", name: "Waffle Iron", tier: 9, cost: 125,
    power: 56, defense: 74, silly: 54, adj: "Griddled", noun: "Waffle", effect: "boom", motion: "swing",
    tag: "SIZZLE", flavor: "Stamps an appetizing square pattern right onto armor.",
    chassis: "glove", motif: "toast", palette: ["d","y","O"], texture: "dots",
    physicsType: "FIRE", traits: [], precision: 58, speed: 40
  },
  {
    id: "leafblower", name: "Leaf Blower", tier: 9, cost: 135,
    power: 50, defense: 52, silly: 68, adj: "Gusty", noun: "Blower", effect: "sonic", motion: "beam",
    tag: "BLAST", flavor: "Wakes up every squirrel within three zip codes.",
    chassis: "launcher", motif: "rocket", palette: ["o","d","y"], texture: "striped",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 30, speed: 52
  },
  {
    id: "magnet", name: "Horseshoe Magnet", tier: 9, cost: 145,
    power: 46, defense: 70, silly: 52, adj: "Yanking", noun: "Magnet", effect: "zap", motion: "beam",
    tag: "PULL", flavor: "Collects coins, spoons, and your friend's braces.",
    chassis: "sling", motif: "magnet", palette: ["r","s","u"], texture: "chrome",
    physicsType: "ELECTRIC", traits: [], precision: 68, speed: 54
  },
  // ---- TIER 10: SPICY BLOCK PARTY (5) ----
  {
    id: "vacuum", name: "Shop Vacuum", tier: 10, cost: 130,
    power: 52, defense: 60, silly: 62, adj: "Sucky", noun: "Vacuum", effect: "void", motion: "beam",
    tag: "SUCC", flavor: "Eats socks, screws, and low-flying fairy dragons.",
    chassis: "launcher", motif: "plunger", palette: ["u","s","d"], texture: "chrome",
    physicsType: "ELECTRIC", traits: [], precision: 50, speed: 44
  },
  {
    id: "skateboard", name: "Kickflip Board", tier: 10, cost: 140,
    power: 44, defense: 56, silly: 60, adj: "Radical", noun: "Board", effect: "slip", motion: "spin",
    tag: "SHRED", flavor: "Certified awesome for ollies and dramatic wipeouts.",
    chassis: "shield", motif: "flame", palette: ["z","y","D"], texture: "striped",
    physicsType: "WOOD", traits: ["SLIPPY"], precision: 50, speed: 78
  },
  {
    id: "hotsauce", name: "Volcano Hot Sauce", tier: 10, cost: 150,
    power: 58, defense: 24, silly: 62, adj: "Spicy", noun: "Sauce", effect: "boom", motion: "beam",
    tag: "SPICY", flavor: "Rated six skulls and one crying cartoon chili pepper.",
    chassis: "blaster", motif: "flame", palette: ["r","o","y"], texture: "scorch",
    physicsType: "FIRE", traits: [], precision: 48, speed: 66
  },
  {
    id: "firework", name: "Bottle Rocket", tier: 10, cost: 165,
    power: 66, defense: 16, silly: 64, adj: "Booming", noun: "Rocket", effect: "boom", motion: "shoot",
    tag: "BOOM", flavor: "Reads 'point away from face' in very tiny letters.",
    chassis: "launcher", motif: "rocket", palette: ["r","y","w"], texture: "striped",
    physicsType: "FIRE", traits: ["LOUD"], precision: 34, speed: 84
  },
  {
    id: "discoball", name: "Disco Ball", tier: 10, cost: 180,
    power: 34, defense: 58, silly: 88, adj: "Groovy", noun: "Disco", effect: "glitter", motion: "spin",
    tag: "PARTY", flavor: "Legally obligates all nearby skeletons to moonwalk.",
    chassis: "bomb", motif: "disco", palette: ["w","p","e"], texture: "glitter",
    physicsType: "NEUTRAL", traits: ["ROYAL"], precision: 54, speed: 58
  },
  // ---- TIER 11: RETRO ARCADE ALLEY (5) ----
  {
    id: "megaphone", name: "Loud Megaphone", tier: 11, cost: 160,
    power: 32, defense: 42, silly: 84, adj: "Shouty", noun: "Phone", effect: "sonic", motion: "beam",
    tag: "LOUD", flavor: "Turns a gentle whisper into a stadium air raid.",
    chassis: "blaster", motif: "flame", palette: ["w","r","d"], texture: "plain",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 44, speed: 56
  },
  {
    id: "airhorn", name: "Stadium Airhorn", tier: 11, cost: 175,
    power: 22, defense: 36, silly: 95, adj: "Blaring", noun: "Airhorn", effect: "honk", motion: "beam",
    tag: "BWAMP", flavor: "Three blasts legally require someone to scream 'WOOO'.",
    chassis: "blaster", motif: "lightning", palette: ["r","s","y"], texture: "chrome",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 36, speed: 72
  },
  {
    id: "bowlingball", name: "Bowling Ball", tier: 11, cost: 190,
    power: 65, defense: 82, silly: 42, adj: "Heavy", noun: "Ball", effect: "whack", motion: "drop",
    tag: "CRUSH", flavor: "Sixteen pounds of gutter-ball destiny.",
    chassis: "bomb", motif: "rock", palette: ["u","i","D"], texture: "dots",
    physicsType: "METAL", traits: [], precision: 34, speed: 22
  },
  {
    id: "boxingglove", name: "Boxing Glove", tier: 11, cost: 205,
    power: 62, defense: 68, silly: 58, adj: "Punchy", noun: "Glove", effect: "whack", motion: "shoot",
    tag: "POW", flavor: "Oversized red leather with a spring hidden in the cuff.",
    chassis: "glove", motif: "flame", palette: ["r","m","w"], texture: "plush",
    physicsType: "METAL", traits: [], precision: 58, speed: 60
  },
  {
    id: "pinballbumper", name: "Pinball Bumper", tier: 11, cost: 225,
    power: 48, defense: 78, silly: 76, adj: "Pingy", noun: "Bumper", effect: "twang", motion: "spin",
    tag: "DING", flavor: "Ricochets intruders while flashing 50,000 bonus points.",
    chassis: "shield", motif: "disco", palette: ["o","y","z"], texture: "glitter",
    physicsType: "METAL", traits: ["BOUNCY"], precision: 52, speed: 74
  },
  // ---- TIER 12: STREET TECH & STEALTH (5) ----
  {
    id: "slushie", name: "Brainfreeze Slushie", tier: 12, cost: 200,
    power: 36, defense: 26, silly: 82, adj: "Icy", noun: "Slushie", effect: "freeze", motion: "shoot",
    tag: "CHILL", flavor: "One big sip instantly reboots your forehead.",
    chassis: "bomb", motif: "ice", palette: ["e","z","w"], texture: "glitter",
    physicsType: "WATER", traits: ["SLIPPY"], precision: 44, speed: 58
  },
  {
    id: "boomerang", name: "Pro Boomerang", tier: 12, cost: 215,
    power: 49, defense: 48, silly: 56, adj: "Curvy", noun: "Rang", effect: "twang", motion: "spin",
    tag: "RETURN", flavor: "Always comes back right when you stop looking.",
    chassis: "blade", motif: "banana", palette: ["o","b","y"], texture: "wood",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 80, speed: 82
  },
  {
    id: "clawgrabber", name: "Arcade Claw", tier: 12, cost: 235,
    power: 40, defense: 60, silly: 78, adj: "Snatchy", noun: "Claw", effect: "sticky", motion: "shoot",
    tag: "GRAB", flavor: "Only drops the prize during the last three inches.",
    chassis: "glove", motif: "magnet", palette: ["s","r","e"], texture: "chrome",
    physicsType: "METAL", traits: [], precision: 62, speed: 48
  },
  {
    id: "trafficlight", name: "Traffic Light", tier: 12, cost: 255,
    power: 54, defense: 76, silly: 68, adj: "Blinking", noun: "Signal", effect: "laser", motion: "drop",
    tag: "STOP", flavor: "Red means halt, yellow means duck, green means bonk.",
    chassis: "staff", motif: "disco", palette: ["r","y","l"], texture: "dots",
    physicsType: "ELECTRIC", traits: [], precision: 56, speed: 38
  },
  {
    id: "laserpointer", name: "Turbo Laser", tier: 12, cost: 275,
    power: 60, defense: 22, silly: 72, adj: "Beamy", noun: "Laser", effect: "laser", motion: "beam",
    tag: "PEW", flavor: "Can toast a marshmallow or summon 40 neighborhood cats.",
    chassis: "blaster", motif: "nib", palette: ["r","z","d"], texture: "chrome",
    physicsType: "ELECTRIC", traits: [], precision: 94, speed: 86
  },
  // ---- TIER 13: SLIME & SCIENCE FAIR (5) ----
  {
    id: "springboot", name: "Turbo Spring Boot", tier: 13, cost: 245,
    power: 54, defense: 66, silly: 84, adj: "Vaulting", noun: "Boot", effect: "twang", motion: "drop",
    tag: "BOING", flavor: "Clears tall buildings and low ceiling fans alike.",
    chassis: "bat", motif: "rocket", palette: ["o","y","d"], texture: "striped",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 46, speed: 76
  },
  {
    id: "slimevat", name: "Slime Vat", tier: 13, cost: 265,
    power: 48, defense: 62, silly: 88, adj: "Goopy", noun: "Slime", effect: "slime", motion: "shoot",
    tag: "GOO", flavor: "Bubbles suspiciously and laughs back when poked.",
    chassis: "launcher", motif: "slime", palette: ["L","l","f"], texture: "slime",
    physicsType: "NEUTRAL", traits: ["STICKY"], precision: 36, speed: 38
  },
  {
    id: "acidflask", name: "Fizzy Acid Flask", tier: 13, cost: 290,
    power: 72, defense: 28, silly: 58, adj: "Bubbly", noun: "Flask", effect: "slime", motion: "shoot",
    tag: "FIZZ", flavor: "Technically lime soda mixed with questionable ambition.",
    chassis: "bomb", motif: "slime", palette: ["L","l","w"], texture: "slime",
    physicsType: "NEUTRAL", traits: ["STINKY"], precision: 46, speed: 54
  },
  {
    id: "stinkbomb", name: "Lab Stink Bomb", tier: 13, cost: 315,
    power: 38, defense: 30, silly: 95, adj: "Rancid", noun: "Fume", effect: "poof", motion: "drop",
    tag: "STINK", flavor: "Evacuates castles faster than a grumpy dragon.",
    chassis: "bomb", motif: "slime", palette: ["l","f","y"], texture: "slime",
    physicsType: "NEUTRAL", traits: ["STINKY"], precision: 32, speed: 60
  },
  {
    id: "freezegun", name: "Cryo Freeze Gun", tier: 13, cost: 345,
    power: 66, defense: 52, silly: 60, adj: "Frosty", noun: "Blaster", effect: "freeze", motion: "beam",
    tag: "ICE", flavor: "Instantly builds a statue that looks very surprised.",
    chassis: "blaster", motif: "ice", palette: ["E","e","u"], texture: "glitter",
    physicsType: "WATER", traits: ["SLIPPY"], precision: 72, speed: 64
  },
  // ---- TIER 14: VOLTAGE & HOVER LAB (5) ----
  {
    id: "xraygoggles", name: "X-Ray Goggles", tier: 14, cost: 305,
    power: 44, defense: 44, silly: 82, adj: "Peeky", noun: "Goggles", effect: "laser", motion: "beam",
    tag: "SCAN", flavor: "Reveals spooky skeletons and hidden lunchbox cookies.",
    chassis: "shield", motif: "disco", palette: ["e","y","D"], texture: "dots",
    physicsType: "ELECTRIC", traits: [], precision: 86, speed: 68
  },
  {
    id: "teslacoil", name: "Tesla Coil", tier: 14, cost: 330,
    power: 76, defense: 64, silly: 52, adj: "Zappy", noun: "Coil", effect: "zap", motion: "beam",
    tag: "ZAP", flavor: "Gives every villain instant Einstein hair.",
    chassis: "staff", motif: "lightning", palette: ["e","E","u"], texture: "chrome",
    physicsType: "ELECTRIC", traits: [], precision: 66, speed: 62
  },
  {
    id: "hoverboard", name: "Mag-Hoverboard", tier: 14, cost: 360,
    power: 56, defense: 56, silly: 76, adj: "Floating", noun: "Hover", effect: "zap", motion: "spin",
    tag: "GLIDE", flavor: "Works great over carpet, terrible over swimming pools.",
    chassis: "shield", motif: "lightning", palette: ["p","e","v"], texture: "glitter",
    physicsType: "ELECTRIC", traits: ["SLIPPY"], precision: 58, speed: 86
  },
  {
    id: "drone", name: "Spy Quad-Drone", tier: 14, cost: 390,
    power: 64, defense: 32, silly: 62, adj: "Buzzing", noun: "Drone", effect: "laser", motion: "shoot",
    tag: "BUZZ", flavor: "Delivers snacks from orbit straight into your hair.",
    chassis: "launcher", motif: "rocket", palette: ["s","u","r"], texture: "chrome",
    physicsType: "ELECTRIC", traits: [], precision: 78, speed: 84
  },
  {
    id: "confetticannon", name: "Confetti Cannon", tier: 14, cost: 425,
    power: 46, defense: 48, silly: 92, adj: "Festive", noun: "Cannon", effect: "glitter", motion: "shoot",
    tag: "PARTY", flavor: "You will still be finding sparkles in 2042.",
    chassis: "launcher", motif: "disco", palette: ["p","y","e"], texture: "glitter",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 38, speed: 70
  },
  // ---- TIER 15: NITRO OVERDRIVE HANGAR (5) ----
  {
    id: "gravityboots", name: "Gravity Boots", tier: 15, cost: 380,
    power: 62, defense: 88, silly: 68, adj: "Stompy", noun: "Boots", effect: "void", motion: "drop",
    tag: "STOMP", flavor: "Makes jumping feel like dropping an anvil on a trampoline.",
    chassis: "glove", motif: "rock", palette: ["v","d","e"], texture: "chrome",
    physicsType: "METAL", traits: ["COSMIC"], precision: 44, speed: 30
  },
  {
    id: "jetpack", name: "Spare Jetpack", tier: 15, cost: 410,
    power: 78, defense: 40, silly: 66, adj: "Rocket", noun: "Pack", effect: "boom", motion: "shoot",
    tag: "ZOOM", flavor: "Zero brakes, double flame, great for skipping traffic.",
    chassis: "launcher", motif: "rocket", palette: ["r","o","s"], texture: "scorch",
    physicsType: "FIRE", traits: ["LOUD"], precision: 34, speed: 88
  },
  {
    id: "robotarm", name: "Hydraulic Robo-Arm", tier: 15, cost: 445,
    power: 82, defense: 80, silly: 50, adj: "Mecha", noun: "Arm", effect: "whack", motion: "swing",
    tag: "SMASH", flavor: "Built for gentle hugs, accidentally bends refrigerators.",
    chassis: "glove", motif: "magnet", palette: ["s","g","o"], texture: "chrome",
    physicsType: "METAL", traits: [], precision: 64, speed: 42
  },
  {
    id: "nitrocan", name: "Nitro Turbo Can", tier: 15, cost: 485,
    power: 82, defense: 20, silly: 60, adj: "Nitro", noun: "Can", effect: "boom", motion: "shoot",
    tag: "NITRO", flavor: "Guaranteed to make shopping carts break the sound barrier.",
    chassis: "bomb", motif: "flame", palette: ["u","o","r"], texture: "scorch",
    physicsType: "FIRE", traits: ["LOUD"], precision: 34, speed: 90
  },
  {
    id: "cloningjar", name: "Cloning Pickle Jar", tier: 15, cost: 530,
    power: 58, defense: 50, silly: 90, adj: "Double", noun: "Clone", effect: "slime", motion: "drop",
    tag: "CLONE", flavor: "Put one sandwich in, pull two confused geese out.",
    chassis: "bomb", motif: "slime", palette: ["l","e","w"], texture: "dots",
    physicsType: "NEUTRAL", traits: ["STICKY"], precision: 42, speed: 48
  },
  // ---- TIER 16: JURASSIC & DEEP-FREEZE (5) ----
  {
    id: "sabretooth", name: "Fossil Sabre-Tooth", tier: 16, cost: 470,
    power: 74, defense: 58, silly: 58, adj: "Sabre", noun: "Fang", effect: "whack", motion: "swing",
    tag: "FANG", flavor: "Sharp enough to slice ice-age glaciers and stubborn bagels.",
    chassis: "blade", motif: "crown", palette: ["w","W","t"], texture: "plain",
    physicsType: "METAL", traits: ["ROYAL"], precision: 70, speed: 62
  },
  {
    id: "trextooth", name: "T-Rex Tooth", tier: 16, cost: 510,
    power: 94, defense: 66, silly: 62, adj: "Dino", noun: "Fang", effect: "whack", motion: "swing",
    tag: "CHOMP", flavor: "The tooth fairy had to rent a forklift for this one.",
    chassis: "blade", motif: "flame", palette: ["W","t","o"], texture: "plain",
    physicsType: "METAL", traits: [], precision: 56, speed: 54
  },
  {
    id: "yetisnowball", name: "Yeti Snowball", tier: 16, cost: 550,
    power: 82, defense: 54, silly: 78, adj: "Glacial", noun: "Snowball", effect: "freeze", motion: "shoot",
    tag: "FREEZE", flavor: "Packed by a ten-foot snowman holding a grudge.",
    chassis: "bomb", motif: "ice", palette: ["w","E","u"], texture: "plush",
    physicsType: "WATER", traits: ["SLIPPY"], precision: 48, speed: 52
  },
  {
    id: "shrinkray", name: "Shrink Ray", tier: 16, cost: 600,
    power: 68, defense: 42, silly: 74, adj: "Tiny", noun: "Ray", effect: "laser", motion: "beam",
    tag: "MINI", flavor: "Turns terrifying dragons into pocket-sized lizards.",
    chassis: "blaster", motif: "rocket", palette: ["e","p","s"], texture: "chrome",
    physicsType: "ELECTRIC", traits: ["COSMIC"], precision: 84, speed: 72
  },
  {
    id: "giantmagnet", name: "Mega Electromagnet", tier: 16, cost: 650,
    power: 80, defense: 80, silly: 56, adj: "Crushing", noun: "Megamag", effect: "zap", motion: "beam",
    tag: "YANK", flavor: "Once flipped on, every bicycle in town visits you.",
    chassis: "sling", motif: "magnet", palette: ["r","u","s"], texture: "chrome",
    physicsType: "ELECTRIC", traits: [], precision: 58, speed: 36
  },
  // ---- TIER 17: ABYSSAL OCEAN & ARCANE (5) ----
  {
    id: "ninjastarfish", name: "Ninja Starfish", tier: 17, cost: 580,
    power: 84, defense: 44, silly: 80, adj: "Stealth", noun: "Star", effect: "water", motion: "spin",
    tag: "SWISH", flavor: "Trained at the bottom of the ocean to slap silently.",
    chassis: "blade", motif: "tentacle", palette: ["z","o","v"], texture: "dots",
    physicsType: "WATER", traits: [], precision: 84, speed: 92
  },
  {
    id: "krakententacle", name: "Kraken Tentacle", tier: 17, cost: 630,
    power: 90, defense: 64, silly: 76, adj: "Slappy", noun: "Kraken", effect: "water", motion: "swing",
    tag: "SLAP", flavor: "Eight times the high-fives, zero dry shirts left.",
    chassis: "chucks", motif: "tentacle", palette: ["v","p","e"], texture: "slime",
    physicsType: "WATER", traits: [], precision: 44, speed: 62
  },
  {
    id: "wizardstaff", name: "Wizard Staff", tier: 17, cost: 690,
    power: 88, defense: 48, silly: 70, adj: "Arcane", noun: "Staff", effect: "laser", motion: "beam",
    tag: "MAGIC", flavor: "Casts lightning bolts, fireworks, and accidental frogs.",
    chassis: "staff", motif: "crown", palette: ["v","Y","p"], texture: "cosmic",
    physicsType: "WOOD", traits: ["COSMIC"], precision: 72, speed: 58
  },
  {
    id: "lavalamp", name: "Cosmic Lava Lamp", tier: 17, cost: 740,
    power: 74, defense: 52, silly: 85, adj: "Groovy", noun: "Lava", effect: "slime", motion: "drop",
    tag: "GLOW", flavor: "Hypnotizes foes with blobs of molten 1970s energy.",
    chassis: "launcher", motif: "flame", palette: ["p","o","v"], texture: "slime",
    physicsType: "FIRE", traits: ["COSMIC"], precision: 46, speed: 38
  },
  {
    id: "plasmaglobe", name: "Plasma Globe", tier: 17, cost: 810,
    power: 74, defense: 46, silly: 64, adj: "Arcing", noun: "Plasma", effect: "zap", motion: "spin",
    tag: "ARC", flavor: "Every middle school genius touches it with both palms.",
    chassis: "staff", motif: "lightning", palette: ["v","p","e"], texture: "cosmic",
    physicsType: "ELECTRIC", traits: ["COSMIC"], precision: 56, speed: 62
  },
  // ---- TIER 18: ROYAL & DRAGON TREASURY (5) ----
  {
    id: "goldenduck", name: "Golden Rubber Duck", tier: 18, cost: 720,
    power: 55, defense: 60, silly: 95, adj: "Royal", noun: "Duck", effect: "honk", motion: "swing",
    tag: "QUACK", flavor: "Forged from pure treasure and absolute bath-time chaos.",
    chassis: "bat", motif: "chicken", palette: ["y","Y","G"], texture: "glitter",
    physicsType: "NEUTRAL", traits: ["ROYAL"], precision: 54, speed: 62
  },
  {
    id: "spooncrown", name: "Crown of Spoons", tier: 18, cost: 780,
    power: 68, defense: 74, silly: 92, adj: "Royal", noun: "Crown", effect: "glitter", motion: "spin",
    tag: "ROYAL", flavor: "All hail the undisputed monarch of cereal bowls.",
    chassis: "shield", motif: "crown", palette: ["y","Y","s"], texture: "glitter",
    physicsType: "NEUTRAL", traits: ["ROYAL"], precision: 60, speed: 56
  },
  {
    id: "rainbowcrystal", name: "Rainbow Crystal", tier: 18, cost: 850,
    power: 76, defense: 56, silly: 86, adj: "Prism", noun: "Crystal", effect: "glitter", motion: "beam",
    tag: "PRISM", flavor: "Refracts sunlight into glitter bombs and good vibes.",
    chassis: "staff", motif: "disco", palette: ["p","e","y"], texture: "glitter",
    physicsType: "NEUTRAL", traits: ["COSMIC"], precision: 74, speed: 70
  },
  {
    id: "dragonchili", name: "Dragon Chili", tier: 18, cost: 920,
    power: 92, defense: 26, silly: 76, adj: "Dragon", noun: "Chili", effect: "boom", motion: "beam",
    tag: "FIRE", flavor: "Grown in magma; causes hiccups that roast marshmallows.",
    chassis: "blaster", motif: "flame", palette: ["r","o","Y"], texture: "scorch",
    physicsType: "FIRE", traits: ["STINKY"], precision: 50, speed: 62
  },
  {
    id: "phoenixfeather", name: "Phoenix Feather", tier: 18, cost: 1010,
    power: 86, defense: 10, silly: 72, adj: "Blazing", noun: "Plume", effect: "boom", motion: "swing",
    tag: "FLAME", flavor: "Refuses to stay swept up; pops back out glowing.",
    chassis: "blade", motif: "flame", palette: ["o","y","r"], texture: "glitter",
    physicsType: "FIRE", traits: ["ROYAL"], precision: 76, speed: 86
  },
  // ---- TIER 19: STORM & MYTHIC FORGE (5) ----
  {
    id: "lightninghammer", name: "Lightning Hammer", tier: 19, cost: 900,
    power: 97, defense: 78, silly: 55, adj: "Thunder", noun: "Hammer", effect: "zap", motion: "swing",
    tag: "THUNDER", flavor: "Only liftable by heroes with spotless bedroom floors.",
    chassis: "bat", motif: "lightning", palette: ["e","y","s"], texture: "chrome",
    physicsType: "METAL", traits: ["LOUD"], precision: 60, speed: 46
  },
  {
    id: "hauntedguitar", name: "Haunted Guitar", tier: 19, cost: 970,
    power: 85, defense: 46, silly: 84, adj: "Shreddy", noun: "Guitar", effect: "sonic", motion: "beam",
    tag: "ROCK", flavor: "Plays spooky power chords even when unplugged.",
    chassis: "bat", motif: "lightning", palette: ["v","z","s"], texture: "cosmic",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 54, speed: 68
  },
  {
    id: "unicornhorn", name: "Unicorn Horn", tier: 19, cost: 1060,
    power: 78, defense: 50, silly: 90, adj: "Sparkly", noun: "Horn", effect: "glitter", motion: "beam",
    tag: "SHINE", flavor: "Fires dazzling rainbows powered by pure confidence.",
    chassis: "staff", motif: "crown", palette: ["w","p","E"], texture: "glitter",
    physicsType: "NEUTRAL", traits: ["ROYAL"], precision: 78, speed: 74
  },
  {
    id: "portalring", name: "Portal Ring", tier: 19, cost: 1140,
    power: 70, defense: 62, silly: 80, adj: "Warpy", noun: "Portal", effect: "void", motion: "spin",
    tag: "WARP", flavor: "Shortcut to the kitchen, or possibly the moon.",
    chassis: "shield", motif: "disco", palette: ["e","o","v"], texture: "cosmic",
    physicsType: "ELECTRIC", traits: ["COSMIC"], precision: 62, speed: 74
  },
  {
    id: "meteorchunk", name: "Meteor Chunk", tier: 19, cost: 1250,
    power: 96, defense: 86, silly: 58, adj: "Cosmic", noun: "Meteor", effect: "boom", motion: "drop",
    tag: "CRUSH", flavor: "Still warm from ruining the dinosaurs' weekend.",
    chassis: "bomb", motif: "rock", palette: ["o","m","d"], texture: "scorch",
    physicsType: "METAL", traits: ["COSMIC"], precision: 36, speed: 24
  },
  // ---- TIER 20: OMEGA CHAOS VAULT (5) ----
  {
    id: "blackholejar", name: "Black Hole Jar", tier: 20, cost: 1110,
    power: 98, defense: 72, silly: 68, adj: "Abyssal", noun: "Void", effect: "void", motion: "drop",
    tag: "VOID", flavor: "Keep lid tightly sealed or the living room shrinks.",
    chassis: "bomb", motif: "disco", palette: ["k","v","p"], texture: "cosmic",
    physicsType: "NEUTRAL", traits: ["COSMIC"], precision: 48, speed: 36
  },
  {
    id: "alienraygun", name: "Alien Raygun", tier: 20, cost: 1210,
    power: 91, defense: 46, silly: 74, adj: "Martian", noun: "Raygun", effect: "laser", motion: "beam",
    tag: "ZAP", flavor: "Translated instructions say: 'Pew pew responsibly.'",
    chassis: "blaster", motif: "rocket", palette: ["L","a","p"], texture: "cosmic",
    physicsType: "ELECTRIC", traits: ["COSMIC"], precision: 82, speed: 78
  },
  {
    id: "timestopwatch", name: "Time Stopwatch", tier: 20, cost: 1310,
    power: 80, defense: 68, silly: 82, adj: "Frozen", noun: "Chrono", effect: "void", motion: "spin",
    tag: "PAUSE", flavor: "Pauses monsters, villains, and Monday morning alarms.",
    chassis: "shield", motif: "crown", palette: ["Y","e","G"], texture: "cosmic",
    physicsType: "NEUTRAL", traits: ["COSMIC"], precision: 88, speed: 78
  },
  {
    id: "pixelsword", name: "Pixel Blade", tier: 20, cost: 1420,
    power: 95, defense: 16, silly: 74, adj: "8-Bit", noun: "Blade", effect: "laser", motion: "swing",
    tag: "CRIT", flavor: "Sharp edges rendered at glorious retro resolution.",
    chassis: "blade", motif: "lightning", palette: ["e","w","u"], texture: "dots",
    physicsType: "ELECTRIC", traits: [], precision: 95, speed: 84
  },
  {
    id: "kazoozilla", name: "Kazoozilla", tier: 20, cost: 1550,
    power: 64, defense: 66, silly: 95, adj: "Mega", noun: "Kazoozilla", effect: "sonic", motion: "beam",
    tag: "BWOOO", flavor: "The prophesied brass horn that awakens the snack table.",
    chassis: "launcher", motif: "crown", palette: ["y","z","o"], texture: "glitter",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 40, speed: 42
  }
];

const ITEMS_BY_ID = {};
for (let i = 0; i < ITEMS.length; i++) {
  ITEMS_BY_ID[ITEMS[i].id] = ITEMS[i];
}

function getItem(id) {
  return ITEMS_BY_ID[id] || null;
}
