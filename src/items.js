/* ============================================================================
   SILLY WEAPON FORGE v4 - TIERS & 100 ITEMS CATALOG
   ============================================================================ */

const TIERS = [
  { tier: 1, name: "Junk Drawer", craftFee: 0, licenseCost: 0, reqStars: 0, reqEarned: 0, color: "#6ee787", desc: "Free everyday household silliness!" },
  { tier: 2, name: "Backyard & Kitchen", craftFee: 12, licenseCost: 240, reqStars: 6, reqEarned: 450, color: "#5ce1e6", desc: "Classic backyard menaces and kitchen chaos." },
  { tier: 3, name: "Garage & Arcade", craftFee: 34, licenseCost: 750, reqStars: 14, reqEarned: 1500, color: "#ffd447", desc: "Power tools, party gear, and maximum noise!" },
  { tier: 4, name: "Mad Scientist Lab", craftFee: 78, licenseCost: 1850, reqStars: 24, reqEarned: 4200, color: "#ff9f43", desc: "Highly questionable science experiments." },
  { tier: 5, name: "Legendary Chaos Vault", craftFee: 175, licenseCost: 4400, reqStars: 36, reqEarned: 10500, color: "#ff79c6", desc: "Mythic relics that definitely void the warranty." }
];

const ITEMS = [
  // ---- TIER 1: JUNK DRAWER (8 starters + 12 unlocks = 20) ----
  {
    id: "bat", name: "Baseball Bat", tier: 1, cost: 0, starter: true,
    power: 34, silly: 18, adj: "Slugger", noun: "Bat", effect: "whack", motion: "swing",
    tag: "WOOD", flavor: "Solid oak, zero homework excuses.",
    chassis: "bat", motif: "rock", palette: ["b", "t", "n"], texture: "wood",
    physicsType: "WOOD", traits: [], precision: 58, speed: 52
  },
  {
    id: "pen", name: "Clicky Pen", tier: 1, cost: 0, starter: true,
    power: 16, silly: 42, adj: "Inky", noun: "Nib", effect: "ink", motion: "shoot",
    tag: "INK", flavor: "Guaranteed to leak right before picture day.",
    chassis: "staff", motif: "nib", palette: ["u", "U", "s"], texture: "striped",
    physicsType: "NEUTRAL", traits: ["STICKY"], precision: 76, speed: 78
  },
  {
    id: "cushion", name: "Couch Cushion", tier: 1, cost: 0, starter: true,
    power: 5, silly: 76, adj: "Fluffy", noun: "Pillow", effect: "poof", motion: "swing",
    tag: "SOFT", flavor: "Lost three remote controls and a pretzel inside.",
    chassis: "shield", motif: "pillow", palette: ["r", "R", "m"], texture: "plush",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 50, speed: 44
  },
  {
    id: "nunchucks", name: "Nunchucks", tier: 1, cost: 0, starter: true,
    power: 32, silly: 58, adj: "Spinny", noun: "Chucks", effect: "whack", motion: "spin",
    tag: "SPIN", flavor: "Hits villains 20% of the time and your own elbow 80%.",
    chassis: "chucks", motif: "rock", palette: ["n", "b", "s"], texture: "wood",
    physicsType: "WOOD", traits: [], precision: 42, speed: 82
  },
  {
    id: "hairbobble", name: "Hair Bobble", tier: 1, cost: 0, starter: true,
    power: 11, silly: 66, adj: "Stretchy", noun: "Band", effect: "twang", motion: "shoot",
    tag: "SNAP", flavor: "Pulled at max tension, it basically bends spacetime.",
    chassis: "sling", motif: "pillow", palette: ["p", "P", "z"], texture: "dots",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 62, speed: 84
  },
  {
    id: "rocks", name: "Pocket Rocks", tier: 1, cost: 0, starter: true,
    power: 38, silly: 24, adj: "Gravel", noun: "Rocks", effect: "whack", motion: "shoot",
    tag: "HEAVY", flavor: "Collected strictly because they looked cool.",
    chassis: "bomb", motif: "rock", palette: ["g", "s", "d"], texture: "dots",
    physicsType: "METAL", traits: [], precision: 44, speed: 48
  },
  {
    id: "ducttape", name: "Duct Tape", tier: 1, cost: 0, starter: true,
    power: 24, silly: 62, adj: "Taped", noun: "Roll", effect: "sticky", motion: "swing",
    tag: "TAPE", flavor: "Fixes leaky pipes, wobbly chairs, and bad ideas.",
    chassis: "shield", motif: "magnet", palette: ["s", "g", "d"], texture: "chrome",
    physicsType: "NEUTRAL", traits: ["STICKY"], precision: 52, speed: 46
  },
  {
    id: "banana", name: "Slippery Banana", tier: 1, cost: 0, starter: true,
    power: 14, silly: 84, adj: "Banana", noun: "Peel", effect: "slip", motion: "drop",
    tag: "SLIP", flavor: "Scientifically calibrated for dramatic cartoons.",
    chassis: "blade", motif: "banana", palette: ["y", "Y", "G"], texture: "plain",
    physicsType: "NEUTRAL", traits: ["SLIPPY"], precision: 36, speed: 72
  },
  {
    id: "rubberband", name: "Giant Rubber Band", tier: 1, cost: 12,
    power: 19, silly: 60, adj: "Bouncy", noun: "Sling", effect: "twang", motion: "shoot",
    tag: "SNAP", flavor: "The ultimate hallway sniper warning shot.",
    chassis: "sling", motif: "lightning", palette: ["o", "O", "y"], texture: "striped",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 66, speed: 86
  },
  {
    id: "woodenspoon", name: "Wooden Spoon", tier: 1, cost: 14,
    power: 29, silly: 50, adj: "Basting", noun: "Spoon", effect: "whack", motion: "swing",
    tag: "BONK", flavor: "Smells faintly of chili and strict bedtime warnings.",
    chassis: "bat", motif: "crown", palette: ["t", "T", "b"], texture: "wood",
    physicsType: "WOOD", traits: [], precision: 56, speed: 56
  },
  {
    id: "stinkysock", name: "Stinky Gym Sock", tier: 1, cost: 15,
    power: 12, silly: 92, adj: "Toasty", noun: "Sock", effect: "poof", motion: "spin",
    tag: "STINK", flavor: "Marinated in a locker since October 2019.",
    chassis: "chucks", motif: "slime", palette: ["W", "g", "l"], texture: "striped",
    physicsType: "NEUTRAL", traits: ["STINKY"], precision: 24, speed: 62
  },
  {
    id: "paperplane", name: "Paper Airplane", tier: 1, cost: 16,
    power: 9, silly: 72, adj: "Folded", noun: "Dart", effect: "twang", motion: "shoot",
    tag: "ZOOM", flavor: "Flies like a stealth jet until it hits one breeze.",
    chassis: "blade", motif: "rocket", palette: ["w", "W", "e"], texture: "plain",
    physicsType: "WOOD", traits: [], precision: 78, speed: 92
  },
  {
    id: "plasticfork", name: "Plastic Fork", tier: 1, cost: 18,
    power: 15, silly: 55, adj: "Sporky", noun: "Fork", effect: "whack", motion: "swing",
    tag: "POKE", flavor: "Three tines bent instantly by a potato wedge.",
    chassis: "blade", motif: "nib", palette: ["w", "s", "g"], texture: "plain",
    physicsType: "WOOD", traits: [], precision: 72, speed: 74
  },
  {
    id: "yoyo", name: "Tangled Yo-Yo", tier: 1, cost: 20,
    power: 26, silly: 58, adj: "Looping", noun: "Yo-Yo", effect: "whack", motion: "spin",
    tag: "SPIN", flavor: "Walk the dog, rock the baby, knot the string.",
    chassis: "chucks", motif: "disco", palette: ["r", "y", "D"], texture: "dots",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 54, speed: 80
  },
  {
    id: "bubblewrap", name: "Bubble Wrap Sheet", tier: 1, cost: 22,
    power: 10, silly: 82, adj: "Poppy", noun: "Wrap", effect: "poof", motion: "swing",
    tag: "POP", flavor: "Impossible to hold for five seconds without popping.",
    chassis: "shield", motif: "pillow", palette: ["E", "w", "s"], texture: "dots",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 46, speed: 58
  },
  {
    id: "whoopee", name: "Whoopee Cushion", tier: 1, cost: 24,
    power: 3, silly: 95, adj: "Tooty", noun: "Pooter", effect: "honk", motion: "drop",
    tag: "TOOT", flavor: "Zero bruises, 100 percent comedic reputation damage.",
    chassis: "bomb", motif: "pillow", palette: ["p", "r", "R"], texture: "plush",
    physicsType: "NEUTRAL", traits: ["STINKY","LOUD"], precision: 28, speed: 42
  },
  {
    id: "sponge", name: "Soggy Sponge", tier: 1, cost: 25,
    power: 13, silly: 68, adj: "Squishy", noun: "Sponge", effect: "water", motion: "swing",
    tag: "WET", flavor: "Half yellow foam, half mystery dishwater.",
    chassis: "glove", motif: "pillow", palette: ["y", "l", "O"], texture: "dots",
    physicsType: "WATER", traits: [], precision: 48, speed: 54
  },
  {
    id: "ruler", name: "Slap Ruler", tier: 1, cost: 26,
    power: 22, silly: 48, adj: "Metric", noun: "Ruler", effect: "twang", motion: "swing",
    tag: "SNAP", flavor: "Twelve inches of pure classroom desk-drumming power.",
    chassis: "blade", motif: "nib", palette: ["t", "y", "G"], texture: "wood",
    physicsType: "WOOD", traits: [], precision: 88, speed: 66
  },
  {
    id: "marbles", name: "Bag of Marbles", tier: 1, cost: 27,
    power: 28, silly: 70, adj: "Clacky", noun: "Marbles", effect: "slip", motion: "shoot",
    tag: "TRIP", flavor: "Turns any serious chase scene into slapstick ballet.",
    chassis: "bomb", motif: "disco", palette: ["e", "u", "p"], texture: "glitter",
    physicsType: "NEUTRAL", traits: ["SLIPPY"], precision: 38, speed: 76
  },
  {
    id: "kazoo", name: "Brass Kazoo", tier: 1, cost: 28,
    power: 6, silly: 94, adj: "Buzzy", noun: "Kazoo", effect: "sonic", motion: "beam",
    tag: "BUZZ", flavor: "Turns a terrifying battle cry into a bee impression.",
    chassis: "blaster", motif: "flame", palette: ["y", "Y", "G"], texture: "chrome",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 42, speed: 68
  },

  // ---- TIER 2: BACKYARD & KITCHEN (20 unlocks) ----
  {
    id: "chicken", name: "Rubber Chicken", tier: 2, cost: 36,
    power: 14, silly: 94, adj: "Squawky", noun: "Chicken", effect: "honk", motion: "swing",
    tag: "SQUAWK", flavor: "A proud warrior bird with tragic lung capacity.",
    chassis: "bat", motif: "chicken", palette: ["y", "r", "O"], texture: "plush",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 46, speed: 62
  },
  {
    id: "toaster", name: "Pop-Up Toaster", tier: 2, cost: 40,
    power: 38, silly: 64, adj: "Crispy", noun: "Toaster", effect: "boom", motion: "shoot",
    tag: "TOAST", flavor: "Set to dark mode for maximum breakfast artillery.",
    chassis: "launcher", motif: "toast", palette: ["s", "g", "o"], texture: "chrome",
    physicsType: "FIRE", traits: [], precision: 52, speed: 44
  },
  {
    id: "glue", name: "Super Glue", tier: 2, cost: 38,
    power: 22, silly: 66, adj: "Sticky", noun: "Glue", effect: "sticky", motion: "shoot",
    tag: "GLUE", flavor: "Somehow always bonds your thumb to the lid first.",
    chassis: "blaster", motif: "slime", palette: ["w", "u", "r"], texture: "plain",
    physicsType: "NEUTRAL", traits: ["STICKY"], precision: 54, speed: 42
  },
  {
    id: "duster", name: "Feather Duster", tier: 2, cost: 36,
    power: 8, silly: 82, adj: "Tickly", noun: "Duster", effect: "poof", motion: "swing",
    tag: "TICKLE", flavor: "Defeats dust bunnies and causes uncontrollable giggles.",
    chassis: "staff", motif: "pillow", palette: ["p", "P", "b"], texture: "plush",
    physicsType: "WOOD", traits: [], precision: 64, speed: 70
  },
  {
    id: "pan", name: "Frying Pan", tier: 2, cost: 48,
    power: 48, silly: 42, adj: "Clangy", noun: "Pan", effect: "whack", motion: "swing",
    tag: "CLANG", flavor: "Makes the single greatest musical note in comedy.",
    chassis: "shield", motif: "rock", palette: ["d", "D", "g"], texture: "chrome",
    physicsType: "METAL", traits: [], precision: 54, speed: 36
  },
  {
    id: "bubblegum", name: "Bubblegum Blob", tier: 2, cost: 42,
    power: 16, silly: 84, adj: "Chewy", noun: "Gum", effect: "sticky", motion: "shoot",
    tag: "BLOB", flavor: "One sneeze away from claiming your eyebrows forever.",
    chassis: "bomb", motif: "slime", palette: ["p", "P", "z"], texture: "slime",
    physicsType: "NEUTRAL", traits: ["STICKY"], precision: 40, speed: 46
  },
  {
    id: "gardenhose", name: "Garden Hose", tier: 2, cost: 46,
    power: 30, silly: 58, adj: "Sprayer", noun: "Hose", effect: "water", motion: "beam",
    tag: "SOAK", flavor: "Whips like a wild python the second Dad turns it on.",
    chassis: "launcher", motif: "tentacle", palette: ["l", "f", "e"], texture: "striped",
    physicsType: "WATER", traits: [], precision: 42, speed: 58
  },
  {
    id: "rollingpin", name: "Rolling Pin", tier: 2, cost: 50,
    power: 44, silly: 40, adj: "Doughy", noun: "Roller", effect: "whack", motion: "swing",
    tag: "BONK", flavor: "Flattens pie crusts and nosy goblins equally well.",
    chassis: "bat", motif: "toast", palette: ["t", "T", "b"], texture: "wood",
    physicsType: "WOOD", traits: [], precision: 56, speed: 40
  },
  {
    id: "whisk", name: "Turbo Whisk", tier: 2, cost: 44,
    power: 24, silly: 62, adj: "Whippy", noun: "Whisk", effect: "twang", motion: "spin",
    tag: "WHIP", flavor: "Turns pancake batter into a kitchen ceiling mural.",
    chassis: "staff", motif: "disco", palette: ["s", "g", "d"], texture: "chrome",
    physicsType: "METAL", traits: [], precision: 60, speed: 74
  },
  {
    id: "trafficcone", name: "Traffic Cone", tier: 2, cost: 52,
    power: 32, silly: 76, adj: "Hazard", noun: "Cone", effect: "honk", motion: "drop",
    tag: "CONE", flavor: "Legally forces monsters to merge into the left lane.",
    chassis: "shield", motif: "rocket", palette: ["o", "O", "w"], texture: "striped",
    physicsType: "WOOD", traits: [], precision: 46, speed: 38
  },
  {
    id: "frisbee", name: "Pro Frisbee", tier: 2, cost: 56,
    power: 35, silly: 48, adj: "Gliding", noun: "Disc", effect: "twang", motion: "spin",
    tag: "SPIN", flavor: "Curved straight into the neighbor's rose bushes.",
    chassis: "shield", motif: "disco", palette: ["e", "u", "w"], texture: "plain",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 75, speed: 82
  },
  {
    id: "poolnoodle", name: "Pool Noodle", tier: 2, cost: 40,
    power: 10, silly: 86, adj: "Floppy", noun: "Noodle", effect: "water", motion: "swing",
    tag: "BOOP", flavor: "The honorable dueling sword of summer camp legends.",
    chassis: "blade", motif: "tentacle", palette: ["e", "E", "u"], texture: "plush",
    physicsType: "WATER", traits: ["BOUNCY"], precision: 52, speed: 72
  },
  {
    id: "waterballoon", name: "Water Balloon", tier: 2, cost: 46,
    power: 26, silly: 74, adj: "Splashy", noun: "Balloon", effect: "water", motion: "shoot",
    tag: "SPLASH", flavor: "Always pops inside your shirt while tying the knot.",
    chassis: "bomb", motif: "ice", palette: ["u", "E", "w"], texture: "plain",
    physicsType: "WATER", traits: ["SLIPPY"], precision: 48, speed: 70
  },
  {
    id: "mop", name: "Soggy Mop", tier: 2, cost: 50,
    power: 28, silly: 64, adj: "Damp", noun: "Mop", effect: "slip", motion: "swing",
    tag: "SLIP", flavor: "Gives your enemies fresh curls and wet socks.",
    chassis: "staff", motif: "tentacle", palette: ["W", "s", "b"], texture: "plush",
    physicsType: "WATER", traits: ["SLIPPY"], precision: 44, speed: 48
  },
  {
    id: "cheesegrater", name: "Cheese Grater", tier: 2, cost: 58,
    power: 46, silly: 52, adj: "Shreddy", noun: "Grater", effect: "whack", motion: "swing",
    tag: "SHRED", flavor: "Turns cheddar blocks and knuckle skin into confetti.",
    chassis: "glove", motif: "rock", palette: ["s", "g", "d"], texture: "dots",
    physicsType: "METAL", traits: [], precision: 62, speed: 56
  },
  {
    id: "spaghettipot", name: "Spaghetti Pot", tier: 2, cost: 60,
    power: 40, silly: 60, adj: "Noodly", noun: "Pot", effect: "water", motion: "drop",
    tag: "CLANG", flavor: "Doubles as a medieval helmet with sauce aroma.",
    chassis: "shield", motif: "toast", palette: ["s", "r", "d"], texture: "chrome",
    physicsType: "METAL", traits: [], precision: 46, speed: 34
  },
  {
    id: "bikehorn", name: "Clown Bike Horn", tier: 2, cost: 54,
    power: 12, silly: 92, adj: "Honking", noun: "Horn", effect: "honk", motion: "beam",
    tag: "HONK", flavor: "Squeeze once to assert total circus dominance.",
    chassis: "blaster", motif: "chicken", palette: ["r", "y", "s"], texture: "plain",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 48, speed: 66
  },
  {
    id: "pogostick", name: "Pogo Stick", tier: 2, cost: 68,
    power: 39, silly: 72, adj: "Springy", noun: "Pogo", effect: "twang", motion: "drop",
    tag: "BOING", flavor: "Turns walking to the fridge into an extreme sport.",
    chassis: "staff", motif: "rocket", palette: ["o", "s", "k"], texture: "striped",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 38, speed: 62
  },
  {
    id: "trashlid", name: "Trash Can Lid", tier: 2, cost: 70,
    power: 52, silly: 56, adj: "Dented", noun: "Lid", effect: "whack", motion: "swing",
    tag: "CLANG", flavor: "Discount superhero shield with authentic raccoon dents.",
    chassis: "shield", motif: "magnet", palette: ["g", "s", "d"], texture: "chrome",
    physicsType: "METAL", traits: [], precision: 50, speed: 32
  },
  {
    id: "dogbone", name: "Squeaky Dog Bone", tier: 2, cost: 78,
    power: 34, silly: 80, adj: "Chewed", noun: "Bone", effect: "honk", motion: "shoot",
    tag: "FETCH", flavor: "Distracts every wolf, hound, and distracted guard.",
    chassis: "bat", motif: "chicken", palette: ["w", "W", "t"], texture: "dots",
    physicsType: "NEUTRAL", traits: ["STINKY"], precision: 44, speed: 58
  },

  // ---- TIER 3: GARAGE & ARCADE (20 unlocks) ----
  {
    id: "plunger", name: "Rubber Plunger", tier: 3, cost: 90,
    power: 38, silly: 86, adj: "Suction", noun: "Plunger", effect: "sticky", motion: "swing",
    tag: "PLOP", flavor: "Pulls clogs, ghosts, and bad hair days straight out.",
    chassis: "staff", motif: "plunger", palette: ["r", "m", "b"], texture: "plain",
    physicsType: "NEUTRAL", traits: ["STICKY"], precision: 52, speed: 46
  },
  {
    id: "hotsauce", name: "Volcano Hot Sauce", tier: 3, cost: 98,
    power: 58, silly: 62, adj: "Spicy", noun: "Sauce", effect: "boom", motion: "beam",
    tag: "SPICY", flavor: "Rated six skulls and one crying cartoon chili pepper.",
    chassis: "blaster", motif: "flame", palette: ["r", "o", "y"], texture: "scorch",
    physicsType: "FIRE", traits: [], precision: 48, speed: 66
  },
  {
    id: "magnet", name: "Horseshoe Magnet", tier: 3, cost: 102,
    power: 46, silly: 52, adj: "Yanking", noun: "Magnet", effect: "zap", motion: "beam",
    tag: "PULL", flavor: "Collects coins, spoons, and your friend's braces.",
    chassis: "sling", motif: "magnet", palette: ["r", "s", "u"], texture: "chrome",
    physicsType: "ELECTRIC", traits: [], precision: 68, speed: 54
  },
  {
    id: "leafblower", name: "Leaf Blower", tier: 3, cost: 110,
    power: 50, silly: 68, adj: "Gusty", noun: "Blower", effect: "sonic", motion: "beam",
    tag: "BLAST", flavor: "Wakes up every squirrel within three zip codes.",
    chassis: "launcher", motif: "rocket", palette: ["o", "d", "y"], texture: "striped",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 30, speed: 52
  },
  {
    id: "discoball", name: "Disco Ball", tier: 3, cost: 118,
    power: 34, silly: 88, adj: "Groovy", noun: "Disco", effect: "glitter", motion: "spin",
    tag: "PARTY", flavor: "Legally obligates all nearby skeletons to moonwalk.",
    chassis: "bomb", motif: "disco", palette: ["w", "p", "e"], texture: "glitter",
    physicsType: "NEUTRAL", traits: ["ROYAL"], precision: 54, speed: 58
  },
  {
    id: "firework", name: "Bottle Rocket", tier: 3, cost: 126,
    power: 66, silly: 64, adj: "Booming", noun: "Rocket", effect: "boom", motion: "shoot",
    tag: "BOOM", flavor: "Reads 'point away from face' in very tiny letters.",
    chassis: "launcher", motif: "rocket", palette: ["r", "y", "w"], texture: "striped",
    physicsType: "FIRE", traits: ["LOUD"], precision: 34, speed: 84
  },
  {
    id: "bowlingball", name: "Bowling Ball", tier: 3, cost: 134,
    power: 65, silly: 42, adj: "Heavy", noun: "Ball", effect: "whack", motion: "drop",
    tag: "CRUSH", flavor: "Sixteen pounds of gutter-ball destiny.",
    chassis: "bomb", motif: "rock", palette: ["u", "i", "D"], texture: "dots",
    physicsType: "METAL", traits: [], precision: 34, speed: 22
  },
  {
    id: "paintroller", name: "Paint Roller", tier: 3, cost: 94,
    power: 28, silly: 72, adj: "Splatter", noun: "Roller", effect: "slime", motion: "swing",
    tag: "PAINT", flavor: "Covers walls, ceilings, and the family cat in neon pink.",
    chassis: "bat", motif: "slime", palette: ["p", "z", "t"], texture: "slime",
    physicsType: "NEUTRAL", traits: ["STICKY"], precision: 48, speed: 50
  },
  {
    id: "skateboard", name: "Kickflip Board", tier: 3, cost: 114,
    power: 44, silly: 60, adj: "Radical", noun: "Board", effect: "slip", motion: "spin",
    tag: "SHRED", flavor: "Certified awesome for ollies and dramatic wipeouts.",
    chassis: "shield", motif: "flame", palette: ["z", "y", "D"], texture: "striped",
    physicsType: "WOOD", traits: ["SLIPPY"], precision: 50, speed: 78
  },
  {
    id: "springcoil", name: "Garage Spring", tier: 3, cost: 106,
    power: 42, silly: 66, adj: "Boingy", noun: "Spring", effect: "twang", motion: "shoot",
    tag: "BOING", flavor: "Launches anything forward, including the launcher.",
    chassis: "chucks", motif: "lightning", palette: ["s", "g", "d"], texture: "chrome",
    physicsType: "METAL", traits: ["BOUNCY"], precision: 46, speed: 76
  },
  {
    id: "megaphone", name: "Loud Megaphone", tier: 3, cost: 122,
    power: 32, silly: 84, adj: "Shouty", noun: "Phone", effect: "sonic", motion: "beam",
    tag: "LOUD", flavor: "Turns a gentle whisper into a stadium air raid.",
    chassis: "blaster", motif: "flame", palette: ["w", "r", "d"], texture: "plain",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 44, speed: 56
  },
  {
    id: "boxingglove", name: "Boxing Glove", tier: 3, cost: 142,
    power: 62, silly: 58, adj: "Punchy", noun: "Glove", effect: "whack", motion: "shoot",
    tag: "POW", flavor: "Oversized red leather with a spring hidden in the cuff.",
    chassis: "glove", motif: "flame", palette: ["r", "m", "w"], texture: "plush",
    physicsType: "METAL", traits: [], precision: 58, speed: 60
  },
  {
    id: "trafficlight", name: "Traffic Light", tier: 3, cost: 158,
    power: 54, silly: 68, adj: "Blinking", noun: "Signal", effect: "laser", motion: "drop",
    tag: "STOP", flavor: "Red means halt, yellow means duck, green means bonk.",
    chassis: "staff", motif: "disco", palette: ["r", "y", "l"], texture: "dots",
    physicsType: "ELECTRIC", traits: [], precision: 56, speed: 38
  },
  {
    id: "pinballbumper", name: "Pinball Bumper", tier: 3, cost: 152,
    power: 48, silly: 76, adj: "Pingy", noun: "Bumper", effect: "twang", motion: "spin",
    tag: "DING", flavor: "Ricochets intruders while flashing 50,000 bonus points.",
    chassis: "shield", motif: "disco", palette: ["o", "y", "z"], texture: "glitter",
    physicsType: "METAL", traits: ["BOUNCY"], precision: 52, speed: 74
  },
  {
    id: "waffleiron", name: "Waffle Iron", tier: 3, cost: 144,
    power: 56, silly: 54, adj: "Griddled", noun: "Waffle", effect: "boom", motion: "swing",
    tag: "SIZZLE", flavor: "Stamps an appetizing square pattern right onto armor.",
    chassis: "glove", motif: "toast", palette: ["d", "y", "O"], texture: "dots",
    physicsType: "FIRE", traits: [], precision: 58, speed: 40
  },
  {
    id: "vacuum", name: "Shop Vacuum", tier: 3, cost: 166,
    power: 52, silly: 62, adj: "Sucky", noun: "Vacuum", effect: "void", motion: "beam",
    tag: "SUCC", flavor: "Eats socks, screws, and low-flying fairy dragons.",
    chassis: "launcher", motif: "plunger", palette: ["u", "s", "d"], texture: "chrome",
    physicsType: "ELECTRIC", traits: [], precision: 50, speed: 44
  },
  {
    id: "airhorn", name: "Stadium Airhorn", tier: 3, cost: 138,
    power: 22, silly: 95, adj: "Blaring", noun: "Airhorn", effect: "honk", motion: "beam",
    tag: "BWAMP", flavor: "Three blasts legally require someone to scream 'WOOO'.",
    chassis: "blaster", motif: "lightning", palette: ["r", "s", "y"], texture: "chrome",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 36, speed: 72
  },
  {
    id: "boomerang", name: "Pro Boomerang", tier: 3, cost: 154,
    power: 49, silly: 56, adj: "Curvy", noun: "Rang", effect: "twang", motion: "spin",
    tag: "RETURN", flavor: "Always comes back right when you stop looking.",
    chassis: "blade", motif: "banana", palette: ["o", "b", "y"], texture: "wood",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 80, speed: 82
  },
  {
    id: "clawgrabber", name: "Arcade Claw", tier: 3, cost: 172,
    power: 40, silly: 78, adj: "Snatchy", noun: "Claw", effect: "sticky", motion: "shoot",
    tag: "GRAB", flavor: "Only drops the prize during the last three inches.",
    chassis: "glove", motif: "magnet", palette: ["s", "r", "e"], texture: "chrome",
    physicsType: "METAL", traits: [], precision: 62, speed: 48
  },
  {
    id: "slushie", name: "Brainfreeze Slushie", tier: 3, cost: 186,
    power: 36, silly: 82, adj: "Icy", noun: "Slushie", effect: "freeze", motion: "shoot",
    tag: "CHILL", flavor: "One big sip instantly reboots your forehead.",
    chassis: "bomb", motif: "ice", palette: ["e", "z", "w"], texture: "glitter",
    physicsType: "WATER", traits: ["SLIPPY"], precision: 44, speed: 58
  },

  // ---- TIER 4: MAD SCIENTIST LAB (20 unlocks) ----
  {
    id: "teslacoil", name: "Tesla Coil", tier: 4, cost: 216,
    power: 76, silly: 52, adj: "Zappy", noun: "Coil", effect: "zap", motion: "beam",
    tag: "ZAP", flavor: "Gives every villain instant Einstein hair.",
    chassis: "staff", motif: "lightning", palette: ["e", "E", "u"], texture: "chrome",
    physicsType: "ELECTRIC", traits: [], precision: 66, speed: 62
  },
  {
    id: "slimevat", name: "Slime Vat", tier: 4, cost: 230,
    power: 48, silly: 88, adj: "Goopy", noun: "Slime", effect: "slime", motion: "shoot",
    tag: "GOO", flavor: "Bubbles suspiciously and laughs back when poked.",
    chassis: "launcher", motif: "slime", palette: ["L", "l", "f"], texture: "slime",
    physicsType: "NEUTRAL", traits: ["STICKY","STINKY"], precision: 36, speed: 38
  },
  {
    id: "shrinkray", name: "Shrink Ray", tier: 4, cost: 258,
    power: 68, silly: 74, adj: "Tiny", noun: "Ray", effect: "laser", motion: "beam",
    tag: "MINI", flavor: "Turns terrifying dragons into pocket-sized lizards.",
    chassis: "blaster", motif: "rocket", palette: ["e", "p", "s"], texture: "chrome",
    physicsType: "ELECTRIC", traits: ["COSMIC"], precision: 84, speed: 72
  },
  {
    id: "jetpack", name: "Spare Jetpack", tier: 4, cost: 288,
    power: 78, silly: 66, adj: "Rocket", noun: "Pack", effect: "boom", motion: "shoot",
    tag: "ZOOM", flavor: "Zero brakes, double flame, great for skipping traffic.",
    chassis: "launcher", motif: "rocket", palette: ["r", "o", "s"], texture: "scorch",
    physicsType: "FIRE", traits: ["LOUD"], precision: 34, speed: 88
  },
  {
    id: "laserpointer", name: "Turbo Laser", tier: 4, cost: 226,
    power: 60, silly: 72, adj: "Beamy", noun: "Laser", effect: "laser", motion: "beam",
    tag: "PEW", flavor: "Can toast a marshmallow or summon 40 neighborhood cats.",
    chassis: "blaster", motif: "nib", palette: ["r", "z", "d"], texture: "chrome",
    physicsType: "ELECTRIC", traits: [], precision: 94, speed: 86
  },
  {
    id: "robotarm", name: "Hydraulic Robo-Arm", tier: 4, cost: 306,
    power: 82, silly: 50, adj: "Mecha", noun: "Arm", effect: "whack", motion: "swing",
    tag: "SMASH", flavor: "Built for gentle hugs, accidentally bends refrigerators.",
    chassis: "glove", motif: "magnet", palette: ["s", "g", "o"], texture: "chrome",
    physicsType: "METAL", traits: [], precision: 64, speed: 42
  },
  {
    id: "freezegun", name: "Cryo Freeze Gun", tier: 4, cost: 276,
    power: 66, silly: 60, adj: "Frosty", noun: "Blaster", effect: "freeze", motion: "beam",
    tag: "ICE", flavor: "Instantly builds a statue that looks very surprised.",
    chassis: "blaster", motif: "ice", palette: ["E", "e", "u"], texture: "glitter",
    physicsType: "WATER", traits: ["SLIPPY"], precision: 72, speed: 64
  },
  {
    id: "hoverboard", name: "Mag-Hoverboard", tier: 4, cost: 298,
    power: 56, silly: 76, adj: "Floating", noun: "Hover", effect: "zap", motion: "spin",
    tag: "GLIDE", flavor: "Works great over carpet, terrible over swimming pools.",
    chassis: "shield", motif: "lightning", palette: ["p", "e", "v"], texture: "glitter",
    physicsType: "ELECTRIC", traits: ["SLIPPY"], precision: 58, speed: 86
  },
  {
    id: "gravityboots", name: "Gravity Boots", tier: 4, cost: 266,
    power: 62, silly: 68, adj: "Stompy", noun: "Boots", effect: "void", motion: "drop",
    tag: "STOMP", flavor: "Makes jumping feel like dropping an anvil on a trampoline.",
    chassis: "glove", motif: "rock", palette: ["v", "d", "e"], texture: "chrome",
    physicsType: "METAL", traits: ["COSMIC"], precision: 44, speed: 30
  },
  {
    id: "acidflask", name: "Fizzy Acid Flask", tier: 4, cost: 246,
    power: 72, silly: 58, adj: "Bubbly", noun: "Flask", effect: "slime", motion: "shoot",
    tag: "FIZZ", flavor: "Technically lime soda mixed with questionable ambition.",
    chassis: "bomb", motif: "slime", palette: ["L", "l", "w"], texture: "slime",
    physicsType: "NEUTRAL", traits: ["STICKY","STINKY"], precision: 46, speed: 54
  },
  {
    id: "xraygoggles", name: "X-Ray Goggles", tier: 4, cost: 238,
    power: 44, silly: 82, adj: "Peeky", noun: "Goggles", effect: "laser", motion: "beam",
    tag: "SCAN", flavor: "Reveals spooky skeletons and hidden lunchbox cookies.",
    chassis: "shield", motif: "disco", palette: ["e", "y", "D"], texture: "dots",
    physicsType: "ELECTRIC", traits: [], precision: 86, speed: 68
  },
  {
    id: "drone", name: "Spy Quad-Drone", tier: 4, cost: 316,
    power: 64, silly: 62, adj: "Buzzing", noun: "Drone", effect: "laser", motion: "shoot",
    tag: "BUZZ", flavor: "Delivers snacks from orbit straight into your hair.",
    chassis: "launcher", motif: "rocket", palette: ["s", "u", "r"], texture: "chrome",
    physicsType: "ELECTRIC", traits: [], precision: 78, speed: 84
  },
  {
    id: "plasmaglobe", name: "Plasma Globe", tier: 4, cost: 332,
    power: 74, silly: 64, adj: "Arcing", noun: "Plasma", effect: "zap", motion: "spin",
    tag: "ARC", flavor: "Every middle school genius touches it with both palms.",
    chassis: "staff", motif: "lightning", palette: ["v", "p", "e"], texture: "cosmic",
    physicsType: "ELECTRIC", traits: ["COSMIC"], precision: 56, speed: 62
  },
  {
    id: "portalring", name: "Portal Ring", tier: 4, cost: 354,
    power: 70, silly: 80, adj: "Warpy", noun: "Portal", effect: "void", motion: "spin",
    tag: "WARP", flavor: "Shortcut to the kitchen, or possibly the moon.",
    chassis: "shield", motif: "disco", palette: ["e", "o", "v"], texture: "cosmic",
    physicsType: "ELECTRIC", traits: ["COSMIC"], precision: 62, speed: 74
  },
  {
    id: "springboot", name: "Turbo Spring Boot", tier: 4, cost: 252,
    power: 54, silly: 84, adj: "Vaulting", noun: "Boot", effect: "twang", motion: "drop",
    tag: "BOING", flavor: "Clears tall buildings and low ceiling fans alike.",
    chassis: "bat", motif: "rocket", palette: ["o", "y", "d"], texture: "striped",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 46, speed: 76
  },
  {
    id: "stinkbomb", name: "Lab Stink Bomb", tier: 4, cost: 234,
    power: 38, silly: 95, adj: "Rancid", noun: "Fume", effect: "poof", motion: "drop",
    tag: "STINK", flavor: "Evacuates castles faster than a grumpy dragon.",
    chassis: "bomb", motif: "slime", palette: ["l", "f", "y"], texture: "slime",
    physicsType: "NEUTRAL", traits: ["STINKY"], precision: 32, speed: 60
  },
  {
    id: "confetticannon", name: "Confetti Cannon", tier: 4, cost: 294,
    power: 46, silly: 92, adj: "Festive", noun: "Cannon", effect: "glitter", motion: "shoot",
    tag: "PARTY", flavor: "You will still be finding sparkles in 2042.",
    chassis: "launcher", motif: "disco", palette: ["p", "y", "e"], texture: "glitter",
    physicsType: "NEUTRAL", traits: ["ROYAL","LOUD"], precision: 38, speed: 70
  },
  {
    id: "giantmagnet", name: "Mega Electromagnet", tier: 4, cost: 372,
    power: 80, silly: 56, adj: "Crushing", noun: "Megamag", effect: "zap", motion: "beam",
    tag: "YANK", flavor: "Once flipped on, every bicycle in town visits you.",
    chassis: "sling", motif: "magnet", palette: ["r", "u", "s"], texture: "chrome",
    physicsType: "ELECTRIC", traits: [], precision: 58, speed: 36
  },
  {
    id: "cloningjar", name: "Cloning Pickle Jar", tier: 4, cost: 390,
    power: 58, silly: 90, adj: "Double", noun: "Clone", effect: "slime", motion: "drop",
    tag: "CLONE", flavor: "Put one sandwich in, pull two confused geese out.",
    chassis: "bomb", motif: "slime", palette: ["l", "e", "w"], texture: "dots",
    physicsType: "NEUTRAL", traits: ["STICKY"], precision: 42, speed: 48
  },
  {
    id: "nitrocan", name: "Nitro Turbo Can", tier: 4, cost: 408,
    power: 82, silly: 60, adj: "Nitro", noun: "Can", effect: "boom", motion: "shoot",
    tag: "NITRO", flavor: "Guaranteed to make shopping carts break the sound barrier.",
    chassis: "bomb", motif: "flame", palette: ["u", "o", "r"], texture: "scorch",
    physicsType: "FIRE", traits: ["LOUD"], precision: 34, speed: 90
  },

  // ---- TIER 5: LEGENDARY CHAOS VAULT (20 unlocks) ----
  {
    id: "dragonchili", name: "Dragon Chili", tier: 5, cost: 456,
    power: 92, silly: 76, adj: "Dragon", noun: "Chili", effect: "boom", motion: "beam",
    tag: "FIRE", flavor: "Grown in magma; causes hiccups that roast marshmallows.",
    chassis: "blaster", motif: "flame", palette: ["r", "o", "Y"], texture: "scorch",
    physicsType: "FIRE", traits: ["STINKY"], precision: 50, speed: 62
  },
  {
    id: "wizardstaff", name: "Wizard Staff", tier: 5, cost: 504,
    power: 88, silly: 70, adj: "Arcane", noun: "Staff", effect: "laser", motion: "beam",
    tag: "MAGIC", flavor: "Casts lightning bolts, fireworks, and accidental frogs.",
    chassis: "staff", motif: "crown", palette: ["v", "Y", "p"], texture: "cosmic",
    physicsType: "WOOD", traits: ["COSMIC"], precision: 72, speed: 58
  },
  {
    id: "blackholejar", name: "Black Hole Jar", tier: 5, cost: 624,
    power: 98, silly: 68, adj: "Abyssal", noun: "Void", effect: "void", motion: "drop",
    tag: "VOID", flavor: "Keep lid tightly sealed or the living room shrinks.",
    chassis: "bomb", motif: "disco", palette: ["k", "v", "p"], texture: "cosmic",
    physicsType: "NEUTRAL", traits: ["COSMIC"], precision: 48, speed: 36
  },
  {
    id: "goldenduck", name: "Golden Rubber Duck", tier: 5, cost: 552,
    power: 55, silly: 95, adj: "Royal", noun: "Duck", effect: "honk", motion: "swing",
    tag: "QUACK", flavor: "Forged from pure treasure and absolute bath-time chaos.",
    chassis: "bat", motif: "chicken", palette: ["y", "Y", "G"], texture: "glitter",
    physicsType: "NEUTRAL", traits: ["ROYAL"], precision: 54, speed: 62
  },
  {
    id: "meteorchunk", name: "Meteor Chunk", tier: 5, cost: 594,
    power: 96, silly: 58, adj: "Cosmic", noun: "Meteor", effect: "boom", motion: "drop",
    tag: "CRUSH", flavor: "Still warm from ruining the dinosaurs' weekend.",
    chassis: "bomb", motif: "rock", palette: ["o", "m", "d"], texture: "scorch",
    physicsType: "METAL", traits: ["COSMIC"], precision: 36, speed: 24
  },
  {
    id: "trextooth", name: "T-Rex Tooth", tier: 5, cost: 528,
    power: 94, silly: 62, adj: "Dino", noun: "Fang", effect: "whack", motion: "swing",
    tag: "CHOMP", flavor: "The tooth fairy had to rent a forklift for this one.",
    chassis: "blade", motif: "flame", palette: ["W", "t", "o"], texture: "plain",
    physicsType: "METAL", traits: [], precision: 56, speed: 54
  },
  {
    id: "spooncrown", name: "Crown of Spoons", tier: 5, cost: 570,
    power: 68, silly: 92, adj: "Royal", noun: "Crown", effect: "glitter", motion: "spin",
    tag: "ROYAL", flavor: "All hail the undisputed monarch of cereal bowls.",
    chassis: "shield", motif: "crown", palette: ["y", "Y", "s"], texture: "glitter",
    physicsType: "NEUTRAL", traits: ["ROYAL"], precision: 60, speed: 56
  },
  {
    id: "alienraygun", name: "Alien Raygun", tier: 5, cost: 612,
    power: 91, silly: 74, adj: "Martian", noun: "Raygun", effect: "laser", motion: "beam",
    tag: "ZAP", flavor: "Translated instructions say: 'Pew pew responsibly.'",
    chassis: "blaster", motif: "rocket", palette: ["L", "a", "p"], texture: "cosmic",
    physicsType: "ELECTRIC", traits: ["COSMIC"], precision: 82, speed: 78
  },
  {
    id: "rainbowcrystal", name: "Rainbow Crystal", tier: 5, cost: 582,
    power: 76, silly: 86, adj: "Prism", noun: "Crystal", effect: "glitter", motion: "beam",
    tag: "PRISM", flavor: "Refracts sunlight into glitter bombs and good vibes.",
    chassis: "staff", motif: "disco", palette: ["p", "e", "y"], texture: "glitter",
    physicsType: "NEUTRAL", traits: ["ROYAL","COSMIC"], precision: 74, speed: 70
  },
  {
    id: "lightninghammer", name: "Lightning Hammer", tier: 5, cost: 672,
    power: 97, silly: 55, adj: "Thunder", noun: "Hammer", effect: "zap", motion: "swing",
    tag: "THUNDER", flavor: "Only liftable by heroes with spotless bedroom floors.",
    chassis: "bat", motif: "lightning", palette: ["e", "y", "s"], texture: "chrome",
    physicsType: "METAL", traits: ["LOUD"], precision: 60, speed: 46
  },
  {
    id: "ninjastarfish", name: "Ninja Starfish", tier: 5, cost: 540,
    power: 84, silly: 80, adj: "Stealth", noun: "Star", effect: "water", motion: "spin",
    tag: "SWISH", flavor: "Trained at the bottom of the ocean to slap silently.",
    chassis: "blade", motif: "tentacle", palette: ["z", "o", "v"], texture: "dots",
    physicsType: "WATER", traits: [], precision: 84, speed: 92
  },
  {
    id: "yetisnowball", name: "Yeti Snowball", tier: 5, cost: 564,
    power: 82, silly: 78, adj: "Glacial", noun: "Snowball", effect: "freeze", motion: "shoot",
    tag: "FREEZE", flavor: "Packed by a ten-foot snowman holding a grudge.",
    chassis: "bomb", motif: "ice", palette: ["w", "E", "u"], texture: "plush",
    physicsType: "WATER", traits: ["SLIPPY"], precision: 48, speed: 52
  },
  {
    id: "phoenixfeather", name: "Phoenix Feather", tier: 5, cost: 648,
    power: 86, silly: 72, adj: "Blazing", noun: "Plume", effect: "boom", motion: "swing",
    tag: "FLAME", flavor: "Refuses to stay swept up; pops back out glowing.",
    chassis: "blade", motif: "flame", palette: ["o", "y", "r"], texture: "glitter",
    physicsType: "FIRE", traits: ["ROYAL"], precision: 76, speed: 86
  },
  {
    id: "hauntedguitar", name: "Haunted Guitar", tier: 5, cost: 708,
    power: 85, silly: 84, adj: "Shreddy", noun: "Guitar", effect: "sonic", motion: "beam",
    tag: "ROCK", flavor: "Plays spooky power chords even when unplugged.",
    chassis: "bat", motif: "lightning", palette: ["v", "z", "s"], texture: "cosmic",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 54, speed: 68
  },
  {
    id: "krakententacle", name: "Kraken Tentacle", tier: 5, cost: 732,
    power: 90, silly: 76, adj: "Slappy", noun: "Kraken", effect: "water", motion: "swing",
    tag: "SLAP", flavor: "Eight times the high-fives, zero dry shirts left.",
    chassis: "chucks", motif: "tentacle", palette: ["v", "p", "e"], texture: "slime",
    physicsType: "WATER", traits: [], precision: 44, speed: 62
  },
  {
    id: "timestopwatch", name: "Time Stopwatch", tier: 5, cost: 792,
    power: 80, silly: 82, adj: "Frozen", noun: "Chrono", effect: "void", motion: "spin",
    tag: "PAUSE", flavor: "Pauses monsters, villains, and Monday morning alarms.",
    chassis: "shield", motif: "crown", palette: ["Y", "e", "G"], texture: "cosmic",
    physicsType: "NEUTRAL", traits: ["COSMIC"], precision: 88, speed: 78
  },
  {
    id: "unicornhorn", name: "Unicorn Horn", tier: 5, cost: 750,
    power: 78, silly: 90, adj: "Sparkly", noun: "Horn", effect: "glitter", motion: "beam",
    tag: "SHINE", flavor: "Fires dazzling rainbows powered by pure confidence.",
    chassis: "staff", motif: "crown", palette: ["w", "p", "E"], texture: "glitter",
    physicsType: "NEUTRAL", traits: ["ROYAL"], precision: 78, speed: 74
  },
  {
    id: "lavalamp", name: "Cosmic Lava Lamp", tier: 5, cost: 696,
    power: 74, silly: 85, adj: "Groovy", noun: "Lava", effect: "slime", motion: "drop",
    tag: "GLOW", flavor: "Hypnotizes foes with blobs of molten 1970s energy.",
    chassis: "launcher", motif: "flame", palette: ["p", "o", "v"], texture: "slime",
    physicsType: "FIRE", traits: ["COSMIC"], precision: 46, speed: 38
  },
  {
    id: "pixelsword", name: "Pixel Blade", tier: 5, cost: 828,
    power: 95, silly: 74, adj: "8-Bit", noun: "Blade", effect: "laser", motion: "swing",
    tag: "CRIT", flavor: "Sharp edges rendered at glorious retro resolution.",
    chassis: "blade", motif: "lightning", palette: ["e", "w", "u"], texture: "dots",
    physicsType: "ELECTRIC", traits: [], precision: 95, speed: 84
  },
  {
    id: "kazoozilla", name: "Kazoozilla", tier: 5, cost: 900,
    power: 64, silly: 95, adj: "Mega", noun: "Kazoozilla", effect: "sonic", motion: "beam",
    tag: "BWOOO", flavor: "The prophesied brass horn that awakens the snack table.",
    chassis: "launcher", motif: "crown", palette: ["y", "z", "o"], texture: "glitter",
    physicsType: "NEUTRAL", traits: ["LOUD"], precision: 40, speed: 42
  },

  // ---- PHASE 5C EXPANSION ITEMS (+11 -> 111 TOTAL) ----
  // Tier 1 (+4 -> 24)
  {
    id: "guitaramp", name: "Mini Guitar Amp", tier: 1, cost: 28,
    isBooster: true, boostTier: 1, boostPrefix: "Amped",
    boostSpec: { effPct: 0.25, speedDelta: 8, precDelta: 0, superMultBonus: 0.10 },
    power: 24, silly: 66, adj: "Amped", noun: "Amp", effect: "sonic", motion: "beam",
    tag: "BOOST", flavor: "Cranks any contraption straight up to eleven!",
    chassis: "blaster", motif: "lightning", palette: ["D", "y", "r"], texture: "chrome",
    physicsType: "ELECTRIC", traits: ["LOUD"], precision: 54, speed: 62
  },
  {
    id: "torch", name: "Pocket Torch", tier: 1, cost: 22,
    power: 26, silly: 44, adj: "Beamy", noun: "Torch", effect: "laser", motion: "beam",
    tag: "LIGHT", flavor: "Blindly bright for hallway shadow puppets and secret blades.",
    chassis: "staff", motif: "flame", palette: ["y", "Y", "d"], texture: "chrome",
    physicsType: "FIRE", traits: [], precision: 64, speed: 68
  },
  {
    id: "screwdriver", name: "Sonic-Tip Screwdriver", tier: 1, cost: 24,
    power: 20, silly: 50, adj: "Twisty", noun: "Driver", effect: "zap", motion: "swing",
    tag: "TOOL", flavor: "Opens jars, tightens bikes, and hums suspiciously.",
    chassis: "blade", motif: "nib", palette: ["e", "s", "u"], texture: "chrome",
    physicsType: "METAL", traits: [], precision: 82, speed: 74
  },
  {
    id: "battery", name: "Chunky 9V Battery", tier: 1, cost: 26,
    power: 24, silly: 48, adj: "Charged", noun: "Battery", effect: "zap", motion: "shoot",
    tag: "VOLT", flavor: "Do not lick the top terminals during science class.",
    chassis: "bomb", motif: "lightning", palette: ["y", "D", "o"], texture: "striped",
    physicsType: "ELECTRIC", traits: [], precision: 58, speed: 64
  },

  // Tier 2 (+4 -> 24)
  {
    id: "carturbo", name: "Car Turbocharger", tier: 2, cost: 82,
    isBooster: true, boostTier: 2, boostPrefix: "Turbo",
    boostSpec: { effPct: 0.45, speedDelta: 18, precDelta: -5, superMultBonus: 0.15 },
    power: 52, silly: 68, adj: "Turbo", noun: "Spool", effect: "boom", motion: "shoot",
    tag: "BOOST", flavor: "Whistles like a jet and turns broomsticks into drag racers.",
    chassis: "launcher", motif: "rocket", palette: ["s", "r", "o"], texture: "chrome",
    physicsType: "METAL", traits: ["LOUD"], precision: 44, speed: 82
  },
  {
    id: "hammer", name: "Claw Hammer", tier: 2, cost: 52,
    power: 54, silly: 36, adj: "Pounding", noun: "Hammer", effect: "whack", motion: "swing",
    tag: "BONK", flavor: "Builds birdhouses and settles wobbly table arguments.",
    chassis: "bat", motif: "rock", palette: ["s", "b", "d"], texture: "wood",
    physicsType: "METAL", traits: [], precision: 56, speed: 44
  },
  {
    id: "hammock", name: "Beach Hammock", tier: 2, cost: 58,
    power: 22, silly: 84, adj: "Breezy", noun: "Hammock", effect: "poof", motion: "swing",
    tag: "CHILL", flavor: "Woven for maximum napping and accidental slingshots.",
    chassis: "shield", motif: "pillow", palette: ["e", "y", "p"], texture: "striped",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 46, speed: 48
  },
  {
    id: "hedgehog", name: "Spiky Plush Hedgehog", tier: 2, cost: 62,
    power: 34, silly: 88, adj: "Zoomy", noun: "Hedgie", effect: "twang", motion: "spin",
    tag: "FAST", flavor: "Collects shiny loose change every time you roll it.",
    chassis: "bomb", motif: "lightning", palette: ["u", "e", "r"], texture: "plush",
    physicsType: "WOOD", traits: ["BOUNCY"], precision: 52, speed: 86
  },

  // Tier 3 (+3 -> 23)
  {
    id: "nitrokit", name: "Nitro Injection Kit", tier: 3, cost: 192,
    isBooster: true, boostTier: 3, boostPrefix: "Nitro",
    boostSpec: { effPct: 0.65, speedDelta: 26, precDelta: -10, superMultBonus: 0.20 },
    power: 72, silly: 70, adj: "Nitro", noun: "Injector", effect: "boom", motion: "shoot",
    tag: "BOOST", flavor: "Pure overdrive in a blue bottle. Aim away from eyebrows.",
    chassis: "launcher", motif: "flame", palette: ["u", "E", "o"], texture: "scorch",
    physicsType: "FIRE", traits: ["LOUD"], precision: 34, speed: 92
  },
  {
    id: "calipers", name: "Laser Calipers", tier: 3, cost: 158,
    power: 44, silly: 56, adj: "Micron", noun: "Caliper", effect: "laser", motion: "beam",
    tag: "PREC", flavor: "Measures monster noses down to the nearest millimeter.",
    chassis: "blade", motif: "nib", palette: ["s", "z", "d"], texture: "chrome",
    physicsType: "METAL", traits: [], precision: 96, speed: 64
  },
  {
    id: "sabretooth", name: "Fossil Sabre-Tooth", tier: 3, cost: 174,
    power: 74, silly: 58, adj: "Sabre", noun: "Fang", effect: "whack", motion: "swing",
    tag: "FANG", flavor: "Sharp enough to slice ice-age glaciers and stubborn bagels.",
    chassis: "blade", motif: "crown", palette: ["w", "W", "t"], texture: "plain",
    physicsType: "METAL", traits: ["ROYAL"], precision: 70, speed: 62
  }
];

const ITEMS_BY_ID = {};
for (let i = 0; i < ITEMS.length; i++) {
  ITEMS_BY_ID[ITEMS[i].id] = ITEMS[i];
}

function getItem(id) {
  return ITEMS_BY_ID[id] || null;
}
