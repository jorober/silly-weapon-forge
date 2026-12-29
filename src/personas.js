/* ============================================================================
   SILLY WEAPON FORGE v4 - ROAD RASH PERSONAS & HYBRID AVATAR RENDERER
   Pure Canvas 2D procedural portraits (player, swimmer) + comic expression
   overlays anchored onto all 12 battle avatars (zero external image calls).
   ============================================================================ */

const RivalPersonas = (() => {
  const PERSONAS = {
    knight: {
      id: "knight",
      name: "Sir Clank",
      title: "TIN KNIGHT",
      signatureCombos: [["rollingpin", "trashlid"], ["lightninghammer", "pan"]],
      preTaunts: [
        "En garde! Hope thy duct tape holds!",
        "Prepare to taste backyard chivalry!",
        "My visor barely squeaks when I win!"
      ],
      hurtLines: [
        "Tis but a tiny dent!",
        "My tin knees just clanged!",
        "Foul wizardry! Stop bonking!"
      ],
      bigHitLines: [
        "FOR THE DRIVEWAY!",
        "Feel authentic suburban steel!"
      ],
      winLines: [
        "Victory! Polish my garbage lid, squire!",
        "Thou fought bravely, mostly with foam."
      ],
      loseLines: [
        "My helmet spun backwards! Rematch!",
        "I yield... mostly because my knees locked."
      ],
      dexBio: "A self-appointed cul-de-sac knight armored in aluminum foil and a trash can lid. His wooden rolling pin hits hard once his knees unlock."
    },
    clown: {
      id: "clown",
      name: "Bobo the Clown",
      title: "CIRCUS MENACE",
      signatureCombos: [["kazoo", "whoopee"], ["chicken", "cloningjar"]],
      preTaunts: [
        "HONK! Ready to get pie-faced?",
        "Step right up for pure slapstick!",
        "My giant shoes smell victory!"
      ],
      hurtLines: [
        "HEY! Watch the squeaky nose!",
        "Oof! Right in the seltzer!",
        "Ok that was mildly funny..."
      ],
      bigHitLines: [
        "HONK-BONK SPECIAL!",
        "That goes in the circus blooper reel!"
      ],
      winLines: [
        "Ta-da! The crowd goes wild! HONK!",
        "I win! Here's a balloon bruise!"
      ],
      loseLines: [
        "WAAAAH! My wig flew into orbit!",
        "No fair, I tripped on my own rubber chicken!"
      ],
      dexBio: "Banned from three birthday parties for weaponizing a brass kazoo and whoopee cushion. Still slips on his own size-22 shoes mid-swing."
    },
    ninja: {
      id: "ninja",
      name: "Ninja Kev",
      title: "HALLWAY SHADOW",
      signatureCombos: [["hammock", "nunchucks"], ["boomerang", "ninjastarfish"]],
      preTaunts: [
        "You won't even hear me swing.",
        "Stealth check: 100. Mercy check: 0.",
        "My sensei banned half my backpack."
      ],
      hurtLines: [
        "Bro! Not the headband!",
        "Smoke bomb! Wait... I'm out.",
        "Clean hit. Respect... kinda."
      ],
      bigHitLines: [
        "Silent snack-time strike!",
        "From behind the potted fern!"
      ],
      winLines: [
        "Too slow! Catch me at the cafeteria.",
        "Vanishing into victory... *coughs*"
      ],
      loseLines: [
        "I tripped on my shoelace in stealth mode!",
        "Whoa, tell nobody in third period."
      ],
      dexBio: "Hallway stealth prodigy who packs backyard nunchucks and a folded beach hammock. Almost invisible until his sneakers squeak on linoleum."
    },
    grandma: {
      id: "grandma",
      name: "Grandma Betty",
      title: "KITCHEN CHAMP",
      signatureCombos: [["spaghettipot", "woodenspoon"], ["pan", "toaster"]],
      preTaunts: [
        "Stand tall, dearie — Grandma plays tough!",
        "Hope you ate a sturdy breakfast!",
        "Time for a proper kitchen smackdown!"
      ],
      hurtLines: [
        "Oh my stars! Watch the glasses!",
        "Easy now, I just baked cookies!",
        "My apron is getting wrinkled!"
      ],
      bigHitLines: [
        "Order up! Fresh knuckles!",
        "Still got my fastball from 1962!"
      ],
      winLines: [
        "Goodness! Have a butterscotch, champ.",
        "Don't feel bad, even raccoons lose to this pot."
      ],
      loseLines: [
        "Mercy! You knocked the jam out of me!",
        "Well butter my biscuits, you earned that!"
      ],
      dexBio: "Retired bake-sale champion swinging a cast-iron spaghetti pot and wooden spoon. Never loses a duel without offering butterscotch afterward."
    },
    alien: {
      id: "alien",
      name: "Zorp from Mars",
      title: "SPACE GOOF",
      signatureCombos: [["alienraygun", "slimevat"], ["blackholejar", "goldenduck"]],
      preTaunts: [
        "PREPARE TO BE BONKED, EARTHLING!",
        "My scanner reads 12% sparkle!",
        "Yield your snacks and rubber ducks!"
      ],
      hurtLines: [
        "ZORP! My antenna bent!",
        "Goo leak! Initiate panic beep!",
        "Unfair primitive tree-physics!"
      ],
      bigHitLines: [
        "GLEEB GLORP BLAST!",
        "Mars sends its weirdest regards!"
      ],
      winLines: [
        "Earth conquered! Wait, is it Tuesday?",
        "Your primitive contraption amuses Zorp!"
      ],
      loseLines: [
        "BEE-BOOP! Calling Mom's saucer!",
        "No fair! Earth gravity hits too hard!"
      ],
      dexBio: "Intergalactic tourist obsessed with Earth's golden rubber ducks and slime vats. His raygun is scary until local gravity bends his knees."
    },
    collector: {
      id: "collector",
      name: "Collector Carl",
      title: "APPRAISAL BOSS",
      signatureCombos: [["sabretooth", "torch"], ["discoball", "rainbowcrystal"]],
      preTaunts: [
        "Mint condition only in this ring!",
        "Let's see if your gear holds value!",
        "Winner takes the velvet trophy case!"
      ],
      hurtLines: [
        "Careful! You scuffed the finish!",
        "That just dropped my resale value!",
        "My monocle cracked into two!"
      ],
      bigHitLines: [
        "Museum-grade wallop!",
        "Priceless impact!"
      ],
      winLines: [
        "Appraised at: TOTALLY WRECKED!",
        "Sold to the highest winner — me!"
      ],
      loseLines: [
        "NOOO! My bubble-wrap couldn't save me!",
        "Take it... just handle the box gently!"
      ],
      dexBio: "Obsessive yard-sale appraiser guarding a fossil sabre-tooth and pocket torch. Flinches harder at scuffed paint than an actual hit."
    },
    scientist: {
      id: "scientist",
      name: "Dr. Fizz",
      title: "LAB MANIAC",
      signatureCombos: [["hedgehog", "screwdriver"], ["freezegun", "slushie"]],
      preTaunts: [
        "Stand still! Hypothesis testing time!",
        "Safety goggles optional. Chaos mandatory!",
        "Wait till you see what this dial does!"
      ],
      hurtLines: [
        "Fascinating! Pain level rising!",
        "My beaker just boiled over!",
        "WHOA — recalibrating eyebrows!"
      ],
      bigHitLines: [
        "EUREKA! Take that data point!",
        "Peer-reviewed kaboom!"
      ],
      winLines: [
        "Result confirmed: I am unstoppable!",
        "Writing a very smug paper about this!"
      ],
      loseLines: [
        "Error 404! Lab coat on fire!",
        "Back to the chalkboard... and ice pack."
      ],
      dexBio: "Basement tinkerer who wired a sonic screwdriver to a spiky plush hedgehog. Considers eyebrows an acceptable cost for good lab data."
    },
    dj: {
      id: "dj",
      name: "DJ Sparkles",
      title: "BASS DROPPER",
      signatureCombos: [["discoball", "firework"], ["hauntedguitar", "megaphone"]],
      preTaunts: [
        "Let's drop the beat AND your HP!",
        "Turn it up to 11, rookie!",
        "This fight's on my highlight reel!"
      ],
      hurtLines: [
        "Yo! You scratched my vinyl!",
        "Ow! Right on the downbeat!",
        "Check the EQ, that hit loud!"
      ],
      bigHitLines: [
        "BWAMP! Feel that subwoofer!",
        "Encore! Encore! BONK!"
      ],
      winLines: [
        "Chart-topping victory! Peace out!",
        "Mic drop, confetti pop, I win!"
      ],
      loseLines: [
        "Ayo! Somebody hit pause on that beat!",
        "Static feedback! You stole my spotlight!"
      ],
      dexBio: "Block-party disc jockey spinning a disco ball strapped to bottle rockets. Refuses to lower the bass even when his own speakers catch fire."
    },
    pirate: {
      id: "pirate",
      name: "Capt. Crunchbeard",
      title: "GALLEY CORSAIR",
      signatureCombos: [["krakententacle", "plunger"], ["firework", "pan"]],
      preTaunts: [
        "YARR! Fork over those shiny coins!",
        "Walk the cardboard plank, landlubber!",
        "Me parrot says ye look soggy!"
      ],
      hurtLines: [
        "Blimey! Right in me peg-shin!",
        "Me beard caught a spark! Yarr!",
        "Batten down the kitchen hatches!"
      ],
      bigHitLines: [
        "BROADSIDE BONK, MATEY!",
        "Plundered straight from the seven sinks!"
      ],
      winLines: [
        "YARR! Double doubloons fer me chest!",
        "Better luck next tide, tiny smith!"
      ],
      loseLines: [
        "Shiver me spatulas! Me hat blew off!",
        "Argh! Ye sunk me pride, fair and square!"
      ],
      dexBio: "Suburban driveway buccaneer armed with a rubber plunger and a wet tentacle. Sails a cardboard dinghy and yells at dry garden hoses."
    },
    principal: {
      id: "principal",
      name: "Principal Strict",
      title: "HALL MONITOR",
      signatureCombos: [["bat", "pen"], ["megaphone", "whoopee"]],
      preTaunts: [
        "Hand over that contraption — detention!",
        "No running, MAXIMUM SMACKDOWN!",
        "Your permanent record starts today!"
      ],
      hurtLines: [
        "That's a week of lunch detention!",
        "Hey! Mind the clipboard!",
        "Who approved this projectile?!"
      ],
      bigHitLines: [
        "CONFISCATED!",
        "Straight to my office drawer!"
      ],
      winLines: [
        "Case closed! Bell doesn't dismiss you!",
        "I'll need a parent signature for that loss."
      ],
      loseLines: [
        "Impossible! Calling the school board!",
        "Fine! Recess is extended by five minutes!"
      ],
      dexBio: "Relentless hall monitor confiscating backyard bat-and-pen contraptions on sight. Has never smiled once outside a fire drill."
    },
    swimmer: {
      id: "swimmer",
      name: "Splashy Stan",
      title: "POOL CHAMP",
      signatureCombos: [["banana", "hammock"], ["poolnoodle", "teslacoil"]],
      preTaunts: [
        "Lane 4 belongs to Splashy Stan!",
        "Peak poolside aerodynamics, baby!",
        "Watch out — I just oiled my goggles!"
      ],
      hurtLines: [
        "Hey! Water in my ear!",
        "Ow! Belly-flop level impact!",
        "Lifeguard!! Whistle please!"
      ],
      bigHitLines: [
        "CANNONBALL CRUSH!",
        "Tidal wave flex!"
      ],
      winLines: [
        "Gold medal! Keep practicing doggy-paddle!",
        "No splashing? Too late, I splashed you!"
      ],
      loseLines: [
        "Ugh! Chlorine got in my pride!",
        "Cramp! Total calf cramp! Rematch after snacks!"
      ],
      dexBio: "Spent twelve summers confiscating foam noodles from the deep end. Still refuses to dry off or take off his oiled goggles before a match."
    },
    coach: {
      id: "coach",
      name: "Coach Whistle",
      title: "GYM TYRANT",
      tier: 2,
      element: "WATER",
      signatureCombos: [["waterballoon", "yoyo"]],
      preTaunts: [
        "Drop and give me 20 dodges, rookie!",
        "No walking in my gym! Start swinging!",
        "Laps around the bleachers till you drop!"
      ],
      hurtLines: [
        "Walk it off! Pain is just sweat!",
        "Ow! Hey, watch the clipboard!",
        "My whistle lanyard just snapped!"
      ],
      bigHitLines: [
        "HUSTLE! FEEL THAT YO-YO SPLASH!",
        "FULL-COURT WATER BALLOON!"
      ],
      winLines: [
        "Hit the showers, kid! You're cut from varsity!",
        "Zero hustle! Come back after 500 jumping jacks!"
      ],
      loseLines: [
        "Okay, fine... extra water break for everybody.",
        "Cramp! My calf cramped! That one didn't count!"
      ],
      dexBio: "Loudmouthed gym coach spinning a tangled yo-yo loaded with water balloons. Blows his whistle so hard he forgets to duck."
    },
    chef: {
      id: "chef",
      name: "Chef Sizzle",
      title: "PANIC CHEF",
      tier: 4,
      element: "FIRE",
      signatureCombos: [["toaster", "woodenspoon"]],
      preTaunts: [
        "ORDER UP! Extra crispy knuckles comin' hot!",
        "Get outta my kitchen before dinner rush!",
        "My toast pops at 450 degrees, pal!"
      ],
      hurtLines: [
        "HEY! You singed my good toque!",
        "Ow! Hot crumbs in my apron!",
        "Stop bumping the prep counter!"
      ],
      bigHitLines: [
        "BAM! PAN-SEARED TO PERFECTION!",
        "TOASTER POP-UP UPPERCUT!"
      ],
      winLines: [
        "Check please! You just got burned and plated!",
        "Table four wants their dignity well-done!"
      ],
      loseLines: [
        "Eight-six the chef! My mustache is smoking!",
        "Ugh... burned the toast AND lost the rush."
      ],
      dexBio: "Frazzled diner line cook dual-wielding a pop-up toaster and wooden spoon. Treats every backyard duel like a slammed Friday dinner rush."
    },
    hank: {
      id: "hank",
      name: "Hank the Wrench",
      title: "TORQUE FOREMAN",
      tier: 8,
      element: "FIRE",
      signatureCombos: [["waffleiron", "plunger"]],
      preTaunts: [
        "Needs more torque -- and probably more fire!",
        "Built this plunger-iron in ten minutes flat.",
        "Let's tighten them loose bolts in your gear!"
      ],
      hurtLines: [
        "Whoa! Knocked my hard hat sideways!",
        "That ain't up to garage code!",
        "Ow! Right on my good welding thumb!"
      ],
      bigHitLines: [
        "WAFFLE-PRESSED AND PLUNGED!",
        "CRANKED TO 90 FOOT-POUNDS!"
      ],
      winLines: [
        "Job's done! Left you waffled and unclogged.",
        "Grab a manual and come back with real bolts!"
      ],
      loseLines: [
        "Welp, stripped a thread on that last swing.",
        "Alright, alright -- you win the workshop key."
      ],
      dexBio: "Overconfident garage foreman who bolted a scorching waffle iron onto a rubber plunger. Solves every plumbing leak with extra heat."
    },
    zeke: {
      id: "zeke",
      name: "Skater Zeke",
      title: "DRIVEWAY DAREDEVIL",
      tier: 9,
      element: "ELECTRIC",
      signatureCombos: [["vacuum", "skateboard"]],
      preTaunts: [
        "Watch this kickflip straight into your HP bar!",
        "Powered my board with a shop vac, dude!",
        "Zero helmets, max volts, total gnar!"
      ],
      hurtLines: [
        "Bailed! My shades flew off!",
        "Whoa! Hit a gravel pebble!",
        "Dude, you tangled my extension cord!"
      ],
      bigHitLines: [
        "360 VACUUM TURBO SHRED!",
        "OLLIE OVER YOUR GUARD!"
      ],
      winLines: [
        "Stuck the landing! Tell the driveway I rule!",
        "Total wipeout, bro! Try training wheels!"
      ],
      loseLines: [
        "Oof... ate pure asphalt on that landing.",
        "My shop vac sucked up my own shoelace, man!"
      ],
      dexBio: "90s driveway daredevil riding a skateboard jury-rigged to a roaring shop vacuum. Never learned how to brake without hitting a hedge."
    },
    penny: {
      id: "penny",
      name: "Arcade Ace Penny",
      title: "TOKEN QUEEN",
      tier: 11,
      element: "METAL",
      signatureCombos: [["bowlingball", "pinballbumper"]],
      preTaunts: [
        "Insert coin to keep losing, chump!",
        "My high score has stood since 1989!",
        "Ready for a multi-ball beatdown?"
      ],
      hurtLines: [
        "HEY! That tilted my machine!",
        "Oof! Popped my bubblegum!",
        "Ow! Watch the chrome bomber!"
      ],
      bigHitLines: [
        "JACKPOT BUMPER RICOCHET!",
        "STRIKE! ALL TEN PINS DOWN!"
      ],
      winLines: [
        "GAME OVER! Enter three letters for second place!",
        "Out of tokens already? Too slow on the flippers!"
      ],
      loseLines: [
        "TILT! Who unplugged my cabinet?!",
        "Fine, you took the crown -- now beat my score!"
      ],
      dexBio: "Unbeaten arcade champion welding a bowling ball straight onto a live pinball bumper. Hates cheaters and anyone who bumps the glass."
    },
    goop: {
      id: "goop",
      name: "Professor Goop",
      title: "LUNCH ALCHEMIST",
      tier: 13,
      element: "WATER",
      signatureCombos: [["freezegun", "slimevat"]],
      preTaunts: [
        "Mystery meat was only Phase One!",
        "Today's lunch special: sub-zero slime!",
        "Hold still, this only stains permanently!"
      ],
      hurtLines: [
        "Ack! Slime sloshed in my goggles!",
        "My pudding formula is destabilizing!",
        "Careful! That vat was bubbling nicely!"
      ],
      bigHitLines: [
        "CRYO-JELLO FREEZE BLAST!",
        "DOUBLE PORTION OF GOO!"
      ],
      winLines: [
        "Grade A+! You're officially encased in gelatin!",
        "Science fair ribbon is mine, soggy lab rat!"
      ],
      loseLines: [
        "Nooo! My dish gloves are glued together!",
        "Back to the cafeteria sink... again."
      ],
      dexBio: "Giddy cafeteria chemist pairing a cryo freeze gun with a bubbling vat of green slime. Proudly serves every failed recipe to challengers."
    },
    ronnie: {
      id: "ronnie",
      name: "Rocket Ronnie",
      title: "STUNT MANIAC",
      tier: 15,
      element: "FIRE",
      signatureCombos: [["jetpack", "nitrocan"]],
      preTaunts: [
        "Brakes are just extra weight, baby!",
        "Signed zero safety waivers for today!",
        "Strapped nitro to my spare jetpack -- WOO!"
      ],
      hurtLines: [
        "Whoa! Singed my lucky scarf!",
        "Ow! Cracked my racing visor!",
        "Hey, that knocked a thruster loose!"
      ],
      bigHitLines: [
        "NITRO AFTERBURNER SLAM!",
        "FULL THROTTLE, NO PARACHUTE!"
      ],
      winLines: [
        "Checkered flag! Ate my exhaust fumes, pal!",
        "Stunt cleared! Somebody call the trophy truck!"
      ],
      loseLines: [
        "Eject! Wait -- I forgot to install an eject!",
        "Okay, maybe one small brake pad next time..."
      ],
      dexBio: "Reckless stunt driver who duct-taped a nitro bottle directly onto a spare jetpack. Thinks parachutes are an unnecessary luxury."
    },
    butterscotch: {
      id: "butterscotch",
      name: "Queen Butterscotch",
      title: "SNACK MONARCH",
      tier: 18,
      element: "FIRE",
      signatureCombos: [["dragonchili", "spooncrown"]],
      preTaunts: [
        "Off with their lunchbox!",
        "Bow before the Crown of Spoons, peasant!",
        "My dragon chili burns hotter than your forge!"
      ],
      hurtLines: [
        "Guards! They smudged my caramel crown!",
        "How dare you bonk royalty?!",
        "Ow! My royal cape is ruffled!"
      ],
      bigHitLines: [
        "ROYAL DRAGON CHILI DECREE!",
        "KNEEL TO THE SPOON SCEPTER!"
      ],
      winLines: [
        "Banished to the kids' table! Bring me pudding!",
        "A flawless victory -- now peel my grapes!"
      ],
      loseLines: [
        "Treason! My crown fell over my left eye!",
        "Take the title... I'm still keeping the dessert!"
      ],
      dexBio: "Pompous snack monarch brandishing a dragon chili pepper and a crown of spoons. Rules the dessert shelf with a sticky, spicy fist."
    },
    wobble: {
      id: "wobble",
      name: "Archmage Wobble",
      title: "STORM WIZARD",
      tier: 19,
      element: "METAL",
      signatureCombos: [["lightninghammer", "meteorchunk"]],
      preTaunts: [
        "I cast -- oops -- BIG BONK!",
        "Forgot my spellbook, brought a meteor instead!",
        "Stand back! This hammer sparks at random!"
      ],
      hurtLines: [
        "My pointy hat slipped over my eyes!",
        "Ow! Static zapped my beard straight!",
        "Wait -- that wasn't the shield spell!"
      ],
      bigHitLines: [
        "THUNDER METEOR SMASH!",
        "IMPROVISED ARCANE WALLOP!"
      ],
      winLines: [
        "Totally meant to do that! Pure wizard mastery!",
        "Boom! Another textbook spell -- mostly!"
      ],
      loseLines: [
        "Whoops, read that scroll upside down again...",
        "My glasses flew off! Somebody grab my meteor!"
      ],
      dexBio: "Absent-minded storm wizard swinging a lightning hammer welded to a warm meteor chunk. Improvises half his spells and trips on his own robe."
    }
  };

  const ALL_IDS = Object.keys(PERSONAS);

  function getPersona(id) {
    return (id && PERSONAS[id]) ? PERSONAS[id] : PERSONAS.knight;
  }

  function pickLine(id, bucket, fallback) {
    const p = PERSONAS[id];
    const list = p && Array.isArray(p[bucket]) ? p[bucket] : null;
    if (!list || !list.length) return fallback || "Bring it on!";
    return list[Math.floor(Math.random() * list.length)];
  }

  function pickSignaturePair(id, maxTier) {
    const p = PERSONAS[id];
    if (!p || !Array.isArray(p.signatureCombos) || !p.signatureCombos.length) return null;
    const cap = Math.max(1, maxTier || 5);
    const fits = [];
    for (let i = 0; i < p.signatureCombos.length; i++) {
      const pair = p.signatureCombos[i];
      if (typeof getItem === "function") {
        const a = getItem(pair[0]);
        const b = getItem(pair[1]);
        if (a && b && Math.max(a.tier, b.tier) <= cap + 1) {
          fits.push(pair);
        }
      } else {
        fits.push(pair);
      }
    }
    if (fits.length) return fits[0];
    return p.signatureCombos[0];
  }

  return {
    ALL_IDS: ALL_IDS,
    PERSONAS: PERSONAS,
    getPersona: getPersona,
    pickLine: pickLine,
    pickSignaturePair: pickSignaturePair
  };
})();

const AvatarRenderer = (() => {
  const INK = "#120d1d";
  const PORTRAIT_ANCHORS = {
    player:       { eyeY: 0.50, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.62, crownY: 0.14, isHelmeted: false, sweatColor: "#5ce1e6" },
    swimmer:      { eyeY: 0.47, eyeLx: 0.37, eyeRx: 0.63, cheekX: 0.71, cheekY: 0.61, crownY: 0.14, isHelmeted: false, sweatColor: "#5ce1e6" },
    knight:       { eyeY: 0.46, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.68, cheekY: 0.58, crownY: 0.14, isHelmeted: true,  sweatColor: "#5ce1e6" },
    clown:        { eyeY: 0.46, eyeLx: 0.37, eyeRx: 0.63, cheekX: 0.72, cheekY: 0.58, crownY: 0.14, isHelmeted: false, sweatColor: "#5ce1e6" },
    ninja:        { eyeY: 0.48, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.69, cheekY: 0.60, crownY: 0.15, isHelmeted: false, sweatColor: "#5ce1e6" },
    grandma:      { eyeY: 0.48, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.60, crownY: 0.15, isHelmeted: false, sweatColor: "#5ce1e6" },
    alien:        { eyeY: 0.46, eyeLx: 0.36, eyeRx: 0.64, cheekX: 0.70, cheekY: 0.60, crownY: 0.14, isHelmeted: false, sweatColor: "#6ee787" },
    collector:    { eyeY: 0.50, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.62, crownY: 0.13, isHelmeted: false, sweatColor: "#5ce1e6" },
    scientist:    { eyeY: 0.47, eyeLx: 0.37, eyeRx: 0.63, cheekX: 0.71, cheekY: 0.60, crownY: 0.13, isHelmeted: false, sweatColor: "#b4ff6b" },
    dj:           { eyeY: 0.47, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.60, crownY: 0.14, isHelmeted: false, sweatColor: "#ff79c6" },
    pirate:       { eyeY: 0.49, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.62, crownY: 0.13, isHelmeted: false, sweatColor: "#5ce1e6" },
    principal:    { eyeY: 0.46, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.59, crownY: 0.14, isHelmeted: false, sweatColor: "#5ce1e6" },
    coach:        { eyeY: 0.49, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.61, crownY: 0.14, isHelmeted: false, sweatColor: "#5ce1e6" },
    chef:         { eyeY: 0.51, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.63, crownY: 0.11, isHelmeted: false, sweatColor: "#ff9f43" },
    hank:         { eyeY: 0.50, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.62, crownY: 0.14, isHelmeted: true,  sweatColor: "#ffd447" },
    zeke:         { eyeY: 0.50, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.62, crownY: 0.14, isHelmeted: false, sweatColor: "#4fd1e8" },
    penny:        { eyeY: 0.50, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.71, cheekY: 0.62, crownY: 0.14, isHelmeted: false, sweatColor: "#ff79c6" },
    goop:         { eyeY: 0.49, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.62, crownY: 0.14, isHelmeted: false, sweatColor: "#b4ff6b" },
    ronnie:       { eyeY: 0.48, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.60, crownY: 0.13, isHelmeted: true,  sweatColor: "#ff6b4a" },
    butterscotch: { eyeY: 0.50, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.62, crownY: 0.12, isHelmeted: false, sweatColor: "#ffd447" },
    wobble:       { eyeY: 0.51, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.62, crownY: 0.11, isHelmeted: false, sweatColor: "#b388ff" }
  };

  const procPortraitCache = {};
  const procPortraitURLCache = {};
  const hdImgCache = {};

  function createCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function isImageURL(url) {
    return typeof url === "string" && (
      url.indexOf("data:") === 0 ||
      url.indexOf("./assets/") === 0 ||
      url.indexOf("assets/") === 0 ||
      url.indexOf("/") === 0 ||
      /\.(webp|png|jpe?g)(\?|$)/i.test(url)
    );
  }

  function getUIHumanoidAvatarURL(id, mood) {
    if (typeof SpriteEngine === "undefined" || !SpriteEngine.hasUIArt) return "";
    const isDef = (mood === "ko_cry" || mood === "defeat");
    const defKey = "avatar_" + id + "_defeat";
    const mainKey = "avatar_" + id;
    if (isDef && SpriteEngine.hasUIArt(defKey)) return SpriteEngine.getUIArtURL(defKey);
    if (SpriteEngine.hasUIArt(mainKey)) return SpriteEngine.getUIArtURL(mainKey);
    return "";
  }

  function hasHDPortraitKey(id, mood) {
    if (typeof SpriteEngine === "undefined") return false;
    if (mood === "ko_cry" || mood === "defeat") {
      return !!(
        (SpriteEngine.hasHDCustomer && SpriteEngine.hasHDCustomer(id + "_defeat")) ||
        (SpriteEngine.hasUIArt && SpriteEngine.hasUIArt("avatar_" + id + "_defeat"))
      );
    }
    if (getUIHumanoidAvatarURL(id, mood)) return true;
    return !!(SpriteEngine.hasHDCustomer && SpriteEngine.hasHDCustomer(id));
  }

  function buildPlayerPortrait(opts) {
    const transparentBg = !!(opts && opts.transparentBg);
    const c = createCanvas(256, 256);
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, 256, 256);
    ctx.scale(2, 2);
    if (!transparentBg) {
      // Warm smithy studio radial glow
      const bg = ctx.createRadialGradient(64, 56, 10, 64, 64, 78);
      bg.addColorStop(0, "#464f78");
      bg.addColorStop(0.65, "#232840");
      bg.addColorStop(1, "#141624");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 128, 128);

      // Subtle rim vignette
      ctx.strokeStyle = "rgba(255, 202, 58, 0.22)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(64, 64, 54, 0, Math.PI * 2); ctx.stroke();
    }

    // Shoulders & cyan blacksmith apron with cel shading
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.roundRect(18, 88, 92, 46, 22); ctx.fill();
    ctx.fillStyle = "#485175";
    ctx.beginPath(); ctx.roundRect(22, 92, 84, 42, 18); ctx.fill();
    ctx.fillStyle = "#333b59";
    ctx.beginPath(); ctx.roundRect(22, 110, 84, 24, 10); ctx.fill();
    ctx.fillStyle = "#3ec6cc";
    ctx.fillRect(42, 92, 44, 38);
    ctx.fillStyle = "#76eef4";
    ctx.fillRect(44, 93, 14, 36);
    ctx.fillStyle = INK;
    ctx.fillRect(40, 92, 3.5, 38);
    ctx.fillRect(84.5, 92, 3.5, 38);
    // Leather straps + brass rivets
    ctx.fillStyle = "#ff9f43";
    ctx.fillRect(44, 92, 8, 22);
    ctx.fillRect(76, 92, 8, 22);
    ctx.fillStyle = "#ffd447";
    ctx.beginPath(); ctx.arc(48, 106, 3.5, 0, Math.PI * 2); ctx.arc(80, 106, 3.5, 0, Math.PI * 2); ctx.fill();

    // Spiky chestnut hair with layered highlight
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(20, 66); ctx.quadraticCurveTo(10, 44, 14, 38); ctx.lineTo(31, 35); ctx.lineTo(29, 16);
    ctx.lineTo(52, 24); ctx.lineTo(66, 9); ctx.lineTo(81, 24); ctx.lineTo(102, 16);
    ctx.lineTo(97, 36); ctx.lineTo(115, 42); ctx.lineTo(106, 68); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#8a5230";
    ctx.beginPath();
    ctx.moveTo(24, 62); ctx.lineTo(19, 43); ctx.lineTo(35, 39); ctx.lineTo(34, 21);
    ctx.lineTo(54, 29); ctx.lineTo(66, 15); ctx.lineTo(79, 29); ctx.lineTo(95, 22);
    ctx.lineTo(93, 40); ctx.lineTo(109, 45); ctx.lineTo(101, 64); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#b57445";
    ctx.beginPath();
    ctx.moveTo(39, 32); ctx.quadraticCurveTo(64, 18, 86, 30); ctx.quadraticCurveTo(64, 27, 42, 36); ctx.closePath(); ctx.fill();

    // Ears
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(30, 64, 9, 0, Math.PI * 2); ctx.arc(98, 64, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f2c191";
    ctx.beginPath(); ctx.arc(30, 64, 6, 0, Math.PI * 2); ctx.arc(98, 64, 6, 0, Math.PI * 2); ctx.fill();

    // Face with smooth cel shadow
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.roundRect(29, 36, 70, 60, 28); ctx.fill();
    ctx.fillStyle = "#ffe2bd";
    ctx.beginPath(); ctx.roundRect(33, 40, 62, 52, 24); ctx.fill();
    ctx.fillStyle = "#f3c396";
    ctx.beginPath(); ctx.roundRect(33, 74, 62, 18, 12); ctx.fill();

    // Expressive eyes & grin
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(49, 64, 5.5, 6.2, 0, 0, Math.PI * 2); ctx.ellipse(79, 64, 5.5, 6.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(47.2, 61.5, 2.2, 0, Math.PI * 2); ctx.arc(77.2, 61.5, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(51, 66.5, 1.1, 0, Math.PI * 2); ctx.arc(81, 66.5, 1.1, 0, Math.PI * 2); ctx.fill();
    // Rosy cheeks
    ctx.fillStyle = "rgba(255, 121, 160, 0.50)";
    ctx.beginPath(); ctx.ellipse(41, 74, 6.5, 3.6, 0, 0, Math.PI * 2); ctx.ellipse(87, 74, 6.5, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    // Confident smile
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.6;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(64, 71, 11.5, 0.14 * Math.PI, 0.86 * Math.PI); ctx.stroke();

    // Brass Forge Goggles on forehead
    ctx.fillStyle = INK;
    ctx.fillRect(27, 34, 74, 12);
    ctx.beginPath(); ctx.arc(48, 38, 14, 0, Math.PI * 2); ctx.arc(80, 38, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff9f43";
    ctx.beginPath(); ctx.arc(48, 38, 10.8, 0, Math.PI * 2); ctx.arc(80, 38, 10.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#4fd1e8";
    ctx.beginPath(); ctx.arc(48, 38, 7.2, 0, Math.PI * 2); ctx.arc(80, 38, 7.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#d9fbff";
    ctx.beginPath(); ctx.ellipse(45.5, 35, 3.2, 1.8, -0.45, 0, Math.PI * 2); ctx.ellipse(77.5, 35, 3.2, 1.8, -0.45, 0, Math.PI * 2); ctx.fill();
    return c;
  }

  function buildSwimmerPortrait(opts) {
    const transparentBg = !!(opts && opts.transparentBg);
    const c = createCanvas(256, 256);
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, 256, 256);
    ctx.scale(2, 2);
    if (!transparentBg) {
      // Tropical pool radial backdrop
      const bg = ctx.createRadialGradient(64, 56, 10, 64, 64, 78);
      bg.addColorStop(0, "#2486a8");
      bg.addColorStop(0.7, "#11435e");
      bg.addColorStop(1, "#0b2030");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 128, 128);
      // Water shimmer waves
      ctx.strokeStyle = "rgba(168, 249, 255, 0.28)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(6, 106); ctx.quadraticCurveTo(34, 96, 64, 106); ctx.quadraticCurveTo(96, 116, 122, 104); ctx.stroke();
    }

    // Tanned shoulders + whistle lanyard
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.roundRect(18, 86, 92, 46, 22); ctx.fill();
    ctx.fillStyle = "#e8ab78";
    ctx.beginPath(); ctx.roundRect(22, 90, 84, 42, 18); ctx.fill();
    ctx.fillStyle = "#d4915d";
    ctx.beginPath(); ctx.roundRect(22, 112, 84, 20, 10); ctx.fill();
    ctx.fillStyle = "#ffd447";
    ctx.fillRect(58, 92, 12, 34);
    ctx.fillStyle = INK;
    ctx.fillRect(58, 92, 2.5, 34);
    ctx.fillRect(67.5, 92, 2.5, 34);

    // Head base
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.roundRect(29, 25, 70, 70, 29); ctx.fill();
    ctx.fillStyle = "#f4be8c";
    ctx.beginPath(); ctx.roundRect(33, 38, 62, 53, 23); ctx.fill();

    // Cyan Swim Cap + highlight
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(64, 44, 34.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath(); ctx.arc(64, 46, 30.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#ffca3a";
    ctx.fillRect(59, 17, 10, 27);
    ctx.fillStyle = "#ccf8ff";
    ctx.beginPath(); ctx.ellipse(48, 29, 10, 4.5, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillRect(29, 42, 70, 4);

    // Gold-rimmed Swim Goggles
    ctx.fillStyle = INK;
    ctx.fillRect(27, 51, 74, 10);
    ctx.beginPath(); ctx.roundRect(34, 47, 27, 21, 9); ctx.roundRect(67, 47, 27, 21, 9); ctx.fill();
    ctx.fillStyle = "#ffca3a";
    ctx.beginPath(); ctx.roundRect(37.5, 50.5, 20, 14, 6); ctx.roundRect(70.5, 50.5, 20, 14, 6); ctx.fill();
    ctx.fillStyle = "#0ea5e9";
    ctx.beginPath(); ctx.roundRect(40.5, 53, 14, 9, 4); ctx.roundRect(73.5, 53, 14, 9, 4); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(45, 56, 3.2, 1.5, -0.3, 0, Math.PI * 2); ctx.ellipse(78, 56, 3.2, 1.5, -0.3, 0, Math.PI * 2); ctx.fill();

    // Confident cheesy grin + sparkle
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.roundRect(46, 72, 36, 13, 6); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.roundRect(49, 74.5, 30, 8, 4); ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillRect(49, 78.5, 30, 1.5);
    ctx.fillStyle = "#fff3a1";
    ctx.beginPath(); ctx.moveTo(87, 67); ctx.lineTo(89, 73); ctx.lineTo(95, 75); ctx.lineTo(89, 77); ctx.lineTo(87, 83); ctx.lineTo(85, 77); ctx.lineTo(79, 75); ctx.lineTo(85, 73); ctx.closePath(); ctx.fill();
    return c;
  }

  const PROCEDURAL_PERSONA_STYLES = {
    coach:        { bg0: "#1f5a87", bg1: "#112b42", shirt: "#e63946", trim: "#ffd447", skin: "#f0b98d", shade: "#d99b6c", hat: "cap",    hatCol: "#c92a2a", acc: "whistle" },
    chef:         { bg0: "#6e311d", bg1: "#2e140c", shirt: "#f8f9fa", trim: "#ff6b4a", skin: "#f5cba7", shade: "#dfa87c", hat: "toque",  hatCol: "#ffffff", acc: "stache" },
    hank:         { bg0: "#593b1a", bg1: "#26190c", shirt: "#3b5998", trim: "#ff9f43", skin: "#e6a87c", shade: "#cb8b5f", hat: "hard",   hatCol: "#ffd447", acc: "goggles" },
    zeke:         { bg0: "#1f3e6e", bg1: "#121b38", shirt: "#22b8cf", trim: "#ffd447", skin: "#e5b08a", shade: "#c9926b", hat: "bcap",   hatCol: "#b388ff", acc: "shades" },
    penny:        { bg0: "#521c5e", bg1: "#210c2b", shirt: "#ff6eb4", trim: "#4fd1e8", skin: "#f5d0b5", shade: "#dfa984", hat: "visor",  hatCol: "#4fd1e8", acc: "gum" },
    goop:         { bg0: "#244f2c", bg1: "#102415", shirt: "#e9ecef", trim: "#b4ff6b", skin: "#cfe8b8", shade: "#a8c98a", hat: "hair",   hatCol: "#5a3e7a", acc: "labgog" },
    ronnie:       { bg0: "#69211d", bg1: "#2b0d0d", shirt: "#212529", trim: "#ff6b4a", skin: "#f2c191", shade: "#d9a270", hat: "helm",   hatCol: "#ff5964", acc: "scarf" },
    butterscotch: { bg0: "#5c3312", bg1: "#291408", shirt: "#9c36b5", trim: "#ffd447", skin: "#f7d3ba", shade: "#e0ad8c", hat: "crown",  hatCol: "#ffca3a", acc: "collar" },
    wobble:       { bg0: "#2e205e", bg1: "#140e29", shirt: "#4c3f91", trim: "#ffca3a", skin: "#edd0b8", shade: "#d4ad91", hat: "wizard", hatCol: "#3b5bdb", acc: "beard" }
  };

  function buildProceduralPersonaPortrait(id, opts) {
    const st = PROCEDURAL_PERSONA_STYLES[id] || PROCEDURAL_PERSONA_STYLES.coach;
    const transparentBg = !!(opts && opts.transparentBg);
    const c = createCanvas(256, 256);
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, 256, 256);
    ctx.scale(2, 2);

    if (!transparentBg) {
      const bg = ctx.createRadialGradient(64, 56, 10, 64, 64, 78);
      bg.addColorStop(0, st.bg0);
      bg.addColorStop(1, st.bg1);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 128, 128);
    }

    // Shoulders
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.roundRect(18, 86, 92, 46, 22); ctx.fill();
    ctx.fillStyle = st.shirt;
    ctx.beginPath(); ctx.roundRect(22, 90, 84, 42, 18); ctx.fill();
    ctx.fillStyle = st.trim;
    ctx.fillRect(54, 90, 20, 38);
    ctx.fillStyle = INK;
    ctx.fillRect(52, 90, 2.5, 38);
    ctx.fillRect(73.5, 90, 2.5, 38);

    // Collar / scarf / whistle accents
    if (st.acc === "scarf") {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.roundRect(34, 83, 60, 16, 8); ctx.fill();
      ctx.fillStyle = "#ffca3a";
      ctx.beginPath(); ctx.roundRect(37, 86, 54, 10, 5); ctx.fill();
    } else if (st.acc === "collar") {
      ctx.fillStyle = "#fff8dc";
      ctx.beginPath(); ctx.roundRect(32, 84, 64, 15, 7); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    } else if (st.acc === "whistle") {
      ctx.fillStyle = "#ffd447";
      ctx.fillRect(60, 92, 8, 14);
      ctx.fillStyle = "#ced4da";
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(64, 110, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // Head base
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.roundRect(29, 36, 70, 58, 28); ctx.fill();
    ctx.fillStyle = st.skin;
    ctx.beginPath(); ctx.roundRect(33, 40, 62, 50, 24); ctx.fill();
    ctx.fillStyle = st.shade;
    ctx.beginPath(); ctx.roundRect(33, 72, 62, 18, 12); ctx.fill();

    // Eyes
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(49, 64, 5.2, 6, 0, 0, Math.PI * 2); ctx.ellipse(79, 64, 5.2, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(47.2, 61.8, 2, 0, Math.PI * 2); ctx.arc(77.2, 61.8, 2, 0, Math.PI * 2); ctx.fill();

    // Mouth / beard / stache / gum
    ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(64, 71, 10.5, 0.16 * Math.PI, 0.84 * Math.PI); ctx.stroke();
    if (st.acc === "stache") {
      ctx.fillStyle = "#3b2620";
      ctx.beginPath(); ctx.ellipse(55, 74, 11, 4.8, -0.15, 0, Math.PI * 2); ctx.ellipse(73, 74, 11, 4.8, 0.15, 0, Math.PI * 2); ctx.fill();
    } else if (st.acc === "beard") {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.moveTo(35, 73); ctx.quadraticCurveTo(64, 116, 93, 73); ctx.quadraticCurveTo(64, 83, 35, 73); ctx.fill();
      ctx.fillStyle = "#f1f3f5";
      ctx.beginPath(); ctx.moveTo(39, 75); ctx.quadraticCurveTo(64, 109, 89, 75); ctx.quadraticCurveTo(64, 83, 39, 75); ctx.fill();
    } else if (st.acc === "gum") {
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(74, 76, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff79c6"; ctx.beginPath(); ctx.arc(74, 76, 7.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffd6eb"; ctx.beginPath(); ctx.arc(71.5, 73.5, 2.5, 0, Math.PI * 2); ctx.fill();
    }

    // Eyewear
    if (st.acc === "shades") {
      ctx.fillStyle = INK;
      ctx.fillRect(34, 55, 60, 14);
      ctx.fillStyle = "#ffd447";
      ctx.fillRect(38, 58, 21, 8); ctx.fillRect(69, 58, 21, 8);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(41, 59, 5, 3); ctx.fillRect(72, 59, 5, 3);
    } else if (st.acc === "labgog" || st.acc === "goggles") {
      ctx.fillStyle = INK;
      ctx.fillRect(28, 54, 72, 10);
      ctx.beginPath(); ctx.arc(49, 60, 12, 0, Math.PI * 2); ctx.arc(79, 60, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = st.acc === "labgog" ? "#b4ff6b" : "#4fd1e8";
      ctx.beginPath(); ctx.arc(49, 60, 8.5, 0, Math.PI * 2); ctx.arc(79, 60, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(46.5, 57, 2.8, 0, Math.PI * 2); ctx.arc(76.5, 57, 2.8, 0, Math.PI * 2); ctx.fill();
    }

    // Headwear silhouettes
    if (st.hat === "cap" || st.hat === "bcap") {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(64, 44, 34, Math.PI, 0); ctx.fill();
      ctx.fillStyle = st.hatCol;
      ctx.beginPath(); ctx.arc(64, 45, 30, Math.PI, 0); ctx.fill();
      ctx.fillStyle = INK;
      ctx.fillRect(st.hat === "bcap" ? 18 : 30, 41, 82, 8);
      ctx.fillStyle = st.hatCol;
      ctx.fillRect(st.hat === "bcap" ? 21 : 33, 42.5, 76, 4.5);
    } else if (st.hat === "toque") {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(46, 26, 16, 0, Math.PI * 2); ctx.arc(64, 19, 18, 0, Math.PI * 2); ctx.arc(82, 26, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(31, 28, 66, 20);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(46, 26, 12.5, 0, Math.PI * 2); ctx.arc(64, 19, 14.5, 0, Math.PI * 2); ctx.arc(82, 26, 12.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(34, 30, 60, 14);
    } else if (st.hat === "hard") {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(64, 45, 36, Math.PI, 0); ctx.fill();
      ctx.fillRect(22, 41, 84, 8);
      ctx.fillStyle = st.hatCol;
      ctx.beginPath(); ctx.arc(64, 46, 32, Math.PI, 0); ctx.fill();
      ctx.fillRect(25, 42.5, 78, 5);
    } else if (st.hat === "visor") {
      ctx.fillStyle = INK; ctx.fillRect(26, 36, 76, 14);
      ctx.fillStyle = st.hatCol; ctx.fillRect(29, 39, 70, 8);
    } else if (st.hat === "helm") {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(64, 52, 39, Math.PI * 0.9, Math.PI * 0.1, false); ctx.fill();
      ctx.fillStyle = st.hatCol;
      ctx.beginPath(); ctx.arc(64, 52, 35, Math.PI * 0.92, Math.PI * 0.08, false); ctx.fill();
      ctx.fillStyle = "#ffca3a"; ctx.fillRect(58, 16, 12, 28);
    } else if (st.hat === "crown") {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.moveTo(32, 46); ctx.lineTo(36, 16); ctx.lineTo(52, 30); ctx.lineTo(64, 11); ctx.lineTo(76, 30); ctx.lineTo(92, 16); ctx.lineTo(96, 46); ctx.closePath(); ctx.fill();
      ctx.fillStyle = st.hatCol;
      ctx.beginPath(); ctx.moveTo(36, 43); ctx.lineTo(39, 22); ctx.lineTo(52, 34); ctx.lineTo(64, 17); ctx.lineTo(76, 34); ctx.lineTo(89, 22); ctx.lineTo(92, 43); ctx.closePath(); ctx.fill();
    } else if (st.hat === "wizard") {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.moveTo(20, 46); ctx.lineTo(108, 46); ctx.lineTo(74, 4); ctx.lineTo(38, 40); ctx.closePath(); ctx.fill();
      ctx.fillStyle = st.hatCol;
      ctx.beginPath(); ctx.moveTo(26, 44); ctx.lineTo(102, 44); ctx.lineTo(72, 10); ctx.lineTo(42, 40); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffca3a";
      ctx.beginPath(); ctx.arc(64, 28, 5, 0, Math.PI * 2); ctx.fill();
    } else if (st.hat === "hair") {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(46, 34, 16, 0, Math.PI * 2); ctx.arc(64, 28, 18, 0, Math.PI * 2); ctx.arc(82, 34, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = st.hatCol;
      ctx.beginPath(); ctx.arc(46, 34, 12.5, 0, Math.PI * 2); ctx.arc(64, 28, 14.5, 0, Math.PI * 2); ctx.arc(82, 34, 12.5, 0, Math.PI * 2); ctx.fill();
    }
    return c;
  }

  function hasProceduralPortrait(id) {
    return id === "player" || id === "swimmer" || Object.prototype.hasOwnProperty.call(PROCEDURAL_PERSONA_STYLES, id);
  }

  function getProceduralPortraitCanvas(id, opts) {
    const transparentBg = !!(opts && opts.transparentBg);
    const ck = id + (transparentBg ? "@t" : "");
    if (procPortraitCache[ck]) return procPortraitCache[ck];
    let canvas;
    if (id === "swimmer") canvas = buildSwimmerPortrait(opts);
    else if (id === "player") canvas = buildPlayerPortrait(opts);
    else canvas = buildProceduralPersonaPortrait(id, opts);
    procPortraitCache[ck] = canvas;
    return canvas;
  }

  function hasHDCustomerPortraitKey(id, mood) {
    if (typeof SpriteEngine === "undefined" || !SpriteEngine.hasHDCustomer) return false;
    if (mood === "ko_cry" || mood === "defeat") {
      return !!(SpriteEngine.hasHDCustomer(id + "_defeat") || SpriteEngine.hasHDCustomer(id));
    }
    return !!SpriteEngine.hasHDCustomer(id);
  }

  function getPortraitURL(id, mood, opts) {
    const uiAv = getUIHumanoidAvatarURL(id, mood);
    if (uiAv) return uiAv;
    if (hasHDCustomerPortraitKey(id, mood) && SpriteEngine.getCustomerURL) {
      return (mood === "ko_cry" || mood === "defeat")
        ? (SpriteEngine.getCustomerDefeatURL ? SpriteEngine.getCustomerDefeatURL(id) : SpriteEngine.getCustomerURL(id))
        : SpriteEngine.getCustomerURL(id);
    }
    if (hasProceduralPortrait(id)) {
      const transparentBg = !!(opts && opts.transparentBg);
      const ck = id + "_" + (mood || "smug") + (transparentBg ? "@t" : "");
      if (procPortraitURLCache[ck]) return procPortraitURLCache[ck];
      const url = getProceduralPortraitCanvas(id, opts).toDataURL("image/png");
      procPortraitURLCache[ck] = url;
      return url;
    }
    if (typeof SpriteEngine !== "undefined" && SpriteEngine.getCustomerURL) {
      return SpriteEngine.getCustomerURL(id, 4, mood);
    }
    return "";
  }

  function getPortraitSource(id, mood, opts) {
    const uiAv = getUIHumanoidAvatarURL(id, mood);
    if (uiAv && isImageURL(uiAv)) {
      const ck = "ui_" + id + "@" + ((mood === "ko_cry" || mood === "defeat") ? "defeat" : "main");
      let img = hdImgCache[ck];
      if (!img && typeof Image !== "undefined") {
        img = new Image();
        img.src = uiAv;
        hdImgCache[ck] = img;
      }
      if (img && img.complete && img.naturalWidth > 0) return img;
      if (hasProceduralPortrait(id)) {
        return getProceduralPortraitCanvas(id, opts);
      }
      return null;
    }
    if (hasHDCustomerPortraitKey(id, mood)) {
      const url = (mood === "ko_cry" || mood === "defeat")
        ? (SpriteEngine.getCustomerDefeatURL ? SpriteEngine.getCustomerDefeatURL(id) : SpriteEngine.getCustomerURL(id))
        : SpriteEngine.getCustomerURL(id);
      if (url && isImageURL(url)) {
        const ck = id + "@" + ((mood === "ko_cry" || mood === "defeat") ? "defeat" : "main");
        let img = hdImgCache[ck];
        if (!img && typeof Image !== "undefined") {
          img = new Image();
          img.src = url;
          hdImgCache[ck] = img;
        }
        if (img && img.complete && img.naturalWidth > 0) return img;
      }
    }
    if (hasProceduralPortrait(id)) {
      return getProceduralPortraitCanvas(id, opts);
    }
    return (typeof SpriteEngine !== "undefined" && SpriteEngine.getCustomerCanvas && typeof CUSTOMER_SPRITES !== "undefined" && CUSTOMER_SPRITES[id])
      ? SpriteEngine.getCustomerCanvas(id, 4)
      : null;
  }

  function drawBattleAvatar(ctx, id, x, y, size, opts) {
    if (!ctx) return;
    const o = opts || {};
    const transparentBg = !!o.transparentBg;
    const t = o.tick || 0;
    const reduced = !!o.reducedMotion;
    const hpPct = typeof o.hpPct === "number" ? o.hpPct : 1;
    let mood = "smug";
    if (o.outcome === "win_gloat") mood = "win_gloat";
    else if (o.outcome === "ko_cry") mood = "ko_cry";
    else if (hpPct <= 0.40) mood = "battered";
    else if (hpPct <= 0.70) mood = "scuffed";

    const anchor = PORTRAIT_ANCHORS[id] || PORTRAIT_ANCHORS.knight;
    const s = Math.round(size);
    const r = Math.max(4, Math.round(s * 0.14));

    ctx.save();
    const cx = Math.round(x + s / 2);
    const cy = Math.round(y + s / 2);
    let bobY = 0;
    let rot = 0;
    let jx = 0;
    if (!reduced) {
      if (mood === "smug") bobY = Math.sin(t * 0.08 + (o.isRightSide ? 1.4 : 0)) * 1.4;
      else if (mood === "battered") jx = Math.sin(t * 0.75) * 1.2;
      else if (mood === "ko_cry") rot = o.isRightSide ? 0.14 : -0.14;
      else if (mood === "win_gloat") bobY = -Math.abs(Math.sin(t * 0.14)) * 2.2;
    }
    ctx.translate(cx + jx, cy + bobY);
    if (rot) ctx.rotate(rot);

    if (!transparentBg) {
      // Thick comic card clip
      ctx.beginPath();
      ctx.roundRect(-s / 2, -s / 2, s, s, r);
      ctx.fillStyle = mood === "ko_cry" ? "#1e1a36" : (mood === "win_gloat" ? "#4f3206" : "#1c1f2e");
      ctx.fill();

      ctx.save();
      ctx.clip();
    }

    // Sunburst wedges behind winner!
    if (!transparentBg && mood === "win_gloat") {
      ctx.save();
      const spin = reduced ? 0 : t * 0.03;
      ctx.rotate(spin);
      ctx.fillStyle = "#ffd447";
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, s * 0.9, i * Math.PI / 4, i * Math.PI / 4 + Math.PI / 8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Portrait bitmap (always smooth HD!)
    const src = getPortraitSource(id, mood, o);
    if (src) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(src, -s / 2, -s / 2, s, s);
    }

    // Hit flash overlay
    if (!transparentBg && o.hitFlash > 0) {
      ctx.fillStyle = reduced ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.68)";
      ctx.fillRect(-s / 2, -s / 2, s, s);
    }

    // Expression Overlays!
    const px = (nx) => -s / 2 + nx * s;
    const py = (ny) => -s / 2 + ny * s;

    if (mood === "scuffed" || mood === "battered") {
      // Diagonal Band-Aid on cheek
      ctx.save();
      ctx.translate(px(anchor.cheekX), py(anchor.cheekY));
      ctx.rotate(-0.45);
      const bw = s * 0.24;
      const bh = s * 0.10;
      ctx.fillStyle = INK;
      ctx.fillRect(-bw / 2 - 1, -bh / 2 - 1, bw + 2, bh + 2);
      ctx.fillStyle = "#f7d49c";
      ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-bh * 0.35, -bh * 0.35, bh * 0.7, bh * 0.7);
      ctx.restore();

      // Sliding sweat drop
      const slide = reduced ? 0.5 : ((t * 0.04) % 1);
      ctx.fillStyle = anchor.sweatColor || "#5ce1e6";
      ctx.beginPath();
      const sx = px(o.isRightSide ? 0.22 : 0.78);
      const sy = py(0.24 + slide * 0.20);
      const sr = Math.max(2, s * 0.055);
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.moveTo(sx - sr, sy);
      ctx.lineTo(sx, sy - sr * 1.9);
      ctx.lineTo(sx + sr, sy);
      ctx.fill();
    }

    if (mood === "battered") {
      if (anchor.isHelmeted) {
        // Metallic dent & yellow sparks for Sir Clank!
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1.5, s * 0.035);
        ctx.beginPath();
        ctx.moveTo(px(0.32), py(0.28)); ctx.lineTo(px(0.42), py(0.35)); ctx.lineTo(px(0.35), py(0.42));
        ctx.stroke();
        ctx.fillStyle = "#ffd447";
        ctx.fillRect(px(0.40), py(0.26), s * 0.06, s * 0.06);
      } else {
        // Purple comic shiner around left eye
        ctx.strokeStyle = "rgba(130, 50, 175, 0.85)";
        ctx.lineWidth = Math.max(2, s * 0.06);
        ctx.beginPath();
        ctx.arc(px(anchor.eyeLx), py(anchor.eyeY), s * 0.11, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Pulsing cartoon forehead bump + steam puff
      const bumpR = s * (0.08 + (reduced ? 0 : Math.sin(t * 0.22) * 0.015));
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(px(0.55), py(anchor.crownY + 0.06), bumpR + 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff5c6c";
      ctx.beginPath(); ctx.arc(px(0.55), py(anchor.crownY + 0.06), bumpR, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(px(0.53), py(anchor.crownY + 0.04), bumpR * 0.35, 0, Math.PI * 2); ctx.fill();
    }

    if (mood === "ko_cry") {
      const hasDefeatHd = typeof SpriteEngine !== "undefined" && (
        (SpriteEngine.hasHDCustomer && SpriteEngine.hasHDCustomer(id + "_defeat")) ||
        (SpriteEngine.hasUIArt && SpriteEngine.hasUIArt("avatar_" + id + "_defeat"))
      );
      // Desaturated gloom tint
      if (!transparentBg) {
        ctx.fillStyle = hasDefeatHd ? "rgba(38, 46, 92, 0.14)" : "rgba(38, 46, 92, 0.36)";
        ctx.fillRect(-s / 2, -s / 2, s, s);
      }
      // Skip opaque rectangular tear bars when bespoke HD _defeat artwork already draws crying eyes
      if (!hasDefeatHd) {
        const tearShift = reduced ? 0 : (t * 0.18) % 1;
        const tearW = Math.max(3, s * 0.09);
        [anchor.eyeLx, anchor.eyeRx].forEach(ex => {
          ctx.fillStyle = "#38bdf8";
          ctx.fillRect(px(ex) - tearW / 2, py(anchor.eyeY + 0.02), tearW, s * 0.48);
          ctx.fillStyle = "#e0f7ff";
          for (let i = 0; i < 3; i++) {
            const ty = py(anchor.eyeY + 0.04 + ((tearShift + i * 0.33) % 1) * 0.42);
            ctx.fillRect(px(ex) - tearW * 0.25, ty, tearW * 0.5, s * 0.08);
          }
        });
      }
      // 3 Orbiting golden dizzy stars above crown
      for (let i = 0; i < 3; i++) {
        const ang = (reduced ? 0 : t * 0.09) + i * (Math.PI * 2 / 3);
        const stx = Math.cos(ang) * s * 0.28;
        const sty = py(anchor.crownY) + Math.sin(ang) * s * 0.05;
        ctx.fillStyle = "#ffd447";
        ctx.fillRect(stx - s * 0.04, sty - 1.5, s * 0.08, 3);
        ctx.fillRect(stx - 1.5, sty - s * 0.04, 3, s * 0.08);
      }
    }

    if (mood === "win_gloat") {
      // Crisp pixel "deal-with-it" sunglasses over eyes!
      const gy = py(anchor.eyeY - 0.06);
      const gh = Math.max(5, s * 0.14);
      const gw = s * 0.27;
      ctx.fillStyle = "#0b0912";
      // Bridge + temple bars
      ctx.fillRect(px(0.18), gy, s * 0.64, Math.max(2, gh * 0.32));
      // Left & right lenses
      ctx.fillRect(px(anchor.eyeLx) - gw / 2, gy, gw, gh);
      ctx.fillRect(px(anchor.eyeRx) - gw / 2, gy, gw, gh);
      // White diagonal shine pixels
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(px(anchor.eyeLx) - gw * 0.32, gy + gh * 0.18, s * 0.06, Math.max(2, gh * 0.25));
      ctx.fillRect(px(anchor.eyeRx) - gw * 0.32, gy + gh * 0.18, s * 0.06, Math.max(2, gh * 0.25));
    }

    if (!transparentBg) {
      ctx.restore(); // end clip

      // Outer frame border
      ctx.strokeStyle = mood === "battered" && !reduced && (Math.floor(t / 8) % 2 === 0)
        ? "#ff5c6c"
        : (mood === "win_gloat" ? "#ffd447" : (mood === "ko_cry" ? "#5ce1e6" : INK));
      ctx.lineWidth = Math.max(2, s * 0.065);
      ctx.beginPath();
      ctx.roundRect(-s / 2, -s / 2, s, s, r);
      ctx.stroke();
    }
    ctx.restore();
  }

  function preloadPortrait(id) {
    if (!id || typeof SpriteEngine === "undefined") return;
    ["main", "defeat"].forEach(m => {
      const uiAv = getUIHumanoidAvatarURL(id, m);
      if (uiAv && isImageURL(uiAv)) {
        const ck = "ui_" + id + "@" + m;
        if (!hdImgCache[ck] && typeof Image !== "undefined") {
          const img = new Image();
          img.src = uiAv;
          hdImgCache[ck] = img;
        }
        return;
      }
      if (!hasHDPortraitKey(id, m)) return;
      const url = m === "defeat"
        ? (SpriteEngine.getCustomerDefeatURL ? SpriteEngine.getCustomerDefeatURL(id) : SpriteEngine.getCustomerURL(id))
        : SpriteEngine.getCustomerURL(id);
      const ck = id + "@" + m;
      if (url && !hdImgCache[ck] && typeof Image !== "undefined" && isImageURL(url)) {
        const img = new Image();
        img.src = url;
        hdImgCache[ck] = img;
      }
    });
  }

  function renderReactionPortraitURL(id, mood, opts) {
    const o = opts || {};
    const size = (typeof o.size === "number" && o.size > 0) ? Math.round(o.size) : 320;
    const transparentBg = o.transparentBg !== false;
    const pad = transparentBg ? Math.round(size * 0.03) : Math.round(size * (8 / 256));
    const drawSize = size - pad * 2;
    const c = createCanvas(size, size);
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, size, size);
    drawBattleAvatar(ctx, id, pad, pad, drawSize, {
      hpPct: mood === "ko_cry" ? 0 : 1,
      outcome: mood === "ko_cry" ? "ko_cry" : "win_gloat",
      tick: typeof o.tick === "number" ? o.tick : 24,
      isRightSide: o.isRightSide !== undefined ? !!o.isRightSide : true,
      reducedMotion: !!o.reducedMotion,
      transparentBg: transparentBg
    });
    return c.toDataURL("image/png");
  }

  function setReactionPortrait(imgEl, id, mood) {
    if (!imgEl || !id) return;
    imgEl.className = "b-res-portrait hd-portrait";
    const isDef = mood === "ko_cry" || mood === "defeat";
    const uiAv = getUIHumanoidAvatarURL(id, mood);
    if (uiAv && isImageURL(uiAv)) {
      const uck = "ui_" + id + "@" + (isDef ? "defeat" : "main");
      const ucached = hdImgCache[uck];
      if (ucached && ucached.complete && ucached.naturalWidth > 0) {
        imgEl.src = renderReactionPortraitURL(id, mood);
      } else {
        imgEl.src = uiAv;
        if (typeof Image !== "undefined") {
          const loader = ucached || new Image();
          if (!ucached) {
            loader.src = uiAv;
            hdImgCache[uck] = loader;
          }
          loader.addEventListener("load", function () {
            if (imgEl.dataset && imgEl.dataset.pid === id) {
              imgEl.src = renderReactionPortraitURL(id, mood);
            }
          }, { once: true });
          if (imgEl.dataset) imgEl.dataset.pid = id;
        }
      }
      return;
    }
    const ck = id + "@" + (isDef ? "defeat" : "main");
    if (hasHDPortraitKey(id, mood)) {
      const rawUrl = getPortraitURL(id, mood);
      const cached = hdImgCache[ck];
      if (cached && cached.complete && cached.naturalWidth > 0) {
        imgEl.src = renderReactionPortraitURL(id, mood);
      } else {
        imgEl.src = rawUrl;
        if (typeof Image !== "undefined") {
          const loader = cached || new Image();
          if (!cached) {
            loader.src = rawUrl;
            hdImgCache[ck] = loader;
          }
          loader.addEventListener("load", function () {
            if (imgEl.dataset && imgEl.dataset.pid === id) {
              imgEl.src = renderReactionPortraitURL(id, mood);
            }
          }, { once: true });
          if (imgEl.dataset) imgEl.dataset.pid = id;
        }
      }
      return;
    }
    imgEl.src = renderReactionPortraitURL(id, mood);
  }

  return {
    PORTRAIT_ANCHORS: PORTRAIT_ANCHORS,
    getPortraitURL: getPortraitURL,
    preloadPortrait: preloadPortrait,
    buildPlayerPortrait: buildPlayerPortrait,
    drawBattleAvatar: drawBattleAvatar,
    renderReactionPortraitURL: renderReactionPortraitURL,
    setReactionPortrait: setReactionPortrait
  };
})();
