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
      ]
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
      ]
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
      ]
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
      ]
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
      ]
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
      ]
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
      ]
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
      ]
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
      ]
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
      ]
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
      ]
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
    player:    { eyeY: 0.50, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.62, crownY: 0.14, isHelmeted: false, sweatColor: "#5ce1e6" },
    swimmer:   { eyeY: 0.47, eyeLx: 0.37, eyeRx: 0.63, cheekX: 0.71, cheekY: 0.61, crownY: 0.14, isHelmeted: false, sweatColor: "#5ce1e6" },
    knight:    { eyeY: 0.46, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.68, cheekY: 0.58, crownY: 0.14, isHelmeted: true,  sweatColor: "#5ce1e6" },
    clown:     { eyeY: 0.46, eyeLx: 0.37, eyeRx: 0.63, cheekX: 0.72, cheekY: 0.58, crownY: 0.14, isHelmeted: false, sweatColor: "#5ce1e6" },
    ninja:     { eyeY: 0.48, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.69, cheekY: 0.60, crownY: 0.15, isHelmeted: false, sweatColor: "#5ce1e6" },
    grandma:   { eyeY: 0.48, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.60, crownY: 0.15, isHelmeted: false, sweatColor: "#5ce1e6" },
    alien:     { eyeY: 0.46, eyeLx: 0.36, eyeRx: 0.64, cheekX: 0.70, cheekY: 0.60, crownY: 0.14, isHelmeted: false, sweatColor: "#6ee787" },
    collector: { eyeY: 0.50, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.62, crownY: 0.13, isHelmeted: false, sweatColor: "#5ce1e6" },
    scientist: { eyeY: 0.47, eyeLx: 0.37, eyeRx: 0.63, cheekX: 0.71, cheekY: 0.60, crownY: 0.13, isHelmeted: false, sweatColor: "#b4ff6b" },
    dj:        { eyeY: 0.47, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.60, crownY: 0.14, isHelmeted: false, sweatColor: "#ff79c6" },
    pirate:    { eyeY: 0.49, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.62, crownY: 0.13, isHelmeted: false, sweatColor: "#5ce1e6" },
    principal: { eyeY: 0.46, eyeLx: 0.38, eyeRx: 0.62, cheekX: 0.70, cheekY: 0.59, crownY: 0.14, isHelmeted: false, sweatColor: "#5ce1e6" }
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

  function buildPlayerPortrait() {
    const c = createCanvas(128, 128);
    const ctx = c.getContext("2d");
    // Background radial glow
    const bg = ctx.createRadialGradient(64, 58, 12, 64, 64, 74);
    bg.addColorStop(0, "#3a4063");
    bg.addColorStop(1, "#181a28");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 128, 128);

    // Shoulders & cyan blacksmith apron
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.roundRect(22, 88, 84, 44, 22); ctx.fill();
    ctx.fillStyle = "#485175";
    ctx.beginPath(); ctx.roundRect(26, 92, 76, 40, 18); ctx.fill();
    ctx.fillStyle = "#5ce1e6";
    ctx.fillRect(42, 92, 44, 38);
    ctx.fillStyle = "#120d1d";
    ctx.fillRect(42, 92, 4, 38);
    ctx.fillRect(82, 92, 4, 38);
    // Straps + brass rivet
    ctx.fillStyle = "#ff9f43";
    ctx.fillRect(44, 92, 8, 20);
    ctx.fillRect(76, 92, 8, 20);
    ctx.fillStyle = "#ffd447";
    ctx.beginPath(); ctx.arc(48, 106, 3.5, 0, Math.PI * 2); ctx.arc(80, 106, 3.5, 0, Math.PI * 2); ctx.fill();

    // Spiky brown hair back
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(22, 66); ctx.lineTo(14, 42); ctx.lineTo(32, 38); ctx.lineTo(30, 18);
    ctx.lineTo(52, 26); ctx.lineTo(66, 12); ctx.lineTo(80, 26); ctx.lineTo(100, 18);
    ctx.lineTo(96, 38); ctx.lineTo(114, 44); ctx.lineTo(104, 68); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#8a5230";
    ctx.beginPath();
    ctx.moveTo(26, 62); ctx.lineTo(21, 45); ctx.lineTo(36, 42); ctx.lineTo(35, 24);
    ctx.lineTo(54, 31); ctx.lineTo(66, 18); ctx.lineTo(78, 31); ctx.lineTo(94, 24);
    ctx.lineTo(92, 42); ctx.lineTo(107, 47); ctx.lineTo(99, 64); ctx.closePath(); ctx.fill();

    // Face
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.roundRect(30, 38, 68, 58, 26); ctx.fill();
    ctx.fillStyle = "#ffdfb8";
    ctx.beginPath(); ctx.roundRect(34, 42, 60, 50, 22); ctx.fill();
    ctx.fillStyle = "#f2c191";
    ctx.beginPath(); ctx.roundRect(34, 76, 60, 16, 12); ctx.fill();

    // Eyes & grin
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(49, 64, 5.5, 0, Math.PI * 2); ctx.arc(79, 64, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(47.5, 62, 2.1, 0, Math.PI * 2); ctx.arc(77.5, 62, 2.1, 0, Math.PI * 2); ctx.fill();
    // Rosy cheeks
    ctx.fillStyle = "rgba(255, 121, 160, 0.55)";
    ctx.beginPath(); ctx.ellipse(42, 74, 6, 3.5, 0, 0, Math.PI * 2); ctx.ellipse(86, 74, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    // Cheerful smile
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(64, 72, 11, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();

    // Forehead Brass Goggles
    ctx.fillStyle = INK;
    ctx.fillRect(28, 34, 72, 12);
    ctx.beginPath(); ctx.arc(48, 38, 13, 0, Math.PI * 2); ctx.arc(80, 38, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff9f43";
    ctx.beginPath(); ctx.arc(48, 38, 10, 0, Math.PI * 2); ctx.arc(80, 38, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#5ce1e6";
    ctx.beginPath(); ctx.arc(48, 38, 6.5, 0, Math.PI * 2); ctx.arc(80, 38, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(45.5, 35.5, 2.2, 0, Math.PI * 2); ctx.arc(77.5, 35.5, 2.2, 0, Math.PI * 2); ctx.fill();
    return c;
  }

  function buildSwimmerPortrait() {
    const c = createCanvas(128, 128);
    const ctx = c.getContext("2d");
    // Tropical pool radial backdrop
    const bg = ctx.createRadialGradient(64, 58, 10, 64, 64, 74);
    bg.addColorStop(0, "#1d6f8a");
    bg.addColorStop(1, "#0d2536");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 128, 128);
    // Water shimmer lines
    ctx.strokeStyle = "rgba(168, 249, 255, 0.25)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, 108); ctx.quadraticCurveTo(32, 98, 64, 108); ctx.quadraticCurveTo(96, 118, 120, 106); ctx.stroke();

    // Tanned athletic shoulders + bright yellow life-vest strap
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.roundRect(18, 86, 92, 46, 22); ctx.fill();
    ctx.fillStyle = "#e5a875";
    ctx.beginPath(); ctx.roundRect(22, 90, 84, 42, 18); ctx.fill();
    // Tropical sash/whistle cord
    ctx.fillStyle = "#ffd447";
    ctx.fillRect(58, 92, 12, 34);
    ctx.fillStyle = INK;
    ctx.fillRect(58, 92, 2, 34);
    ctx.fillRect(68, 92, 2, 34);

    // Head base
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.roundRect(30, 26, 68, 68, 28); ctx.fill();
    ctx.fillStyle = "#f2ba88";
    ctx.beginPath(); ctx.roundRect(34, 38, 60, 52, 22); ctx.fill();

    // Sleek Cyan Swim Cap!
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(64, 44, 34, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath(); ctx.arc(64, 46, 30, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#a8f9ff";
    ctx.beginPath(); ctx.ellipse(54, 28, 11, 5, -0.3, 0, Math.PI * 2); ctx.fill();
    // Yellow racing stripe on swim cap
    ctx.fillStyle = "#ffd447";
    ctx.fillRect(59, 17, 10, 27);
    ctx.fillStyle = INK;
    ctx.fillRect(30, 42, 68, 4);

    // Gold-rimmed Swim Goggles over eyes!
    ctx.fillStyle = INK;
    ctx.fillRect(28, 52, 72, 10);
    ctx.beginPath(); ctx.roundRect(35, 48, 26, 20, 8); ctx.roundRect(67, 48, 26, 20, 8); ctx.fill();
    ctx.fillStyle = "#ffd447";
    ctx.beginPath(); ctx.roundRect(38, 51, 20, 14, 6); ctx.roundRect(70, 51, 20, 14, 6); ctx.fill();
    ctx.fillStyle = "#0ea5e9";
    ctx.beginPath(); ctx.roundRect(41, 53.5, 14, 9, 4); ctx.roundRect(73, 53.5, 14, 9, 4); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(43, 55, 5, 2.5);
    ctx.fillRect(75, 55, 5, 2.5);

    // Confident cheesy grin + gleaming tooth sparkle!
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.roundRect(46, 72, 36, 13, 6); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.roundRect(49, 74, 30, 8, 4); ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillRect(49, 78, 30, 1.5);
    // Gleaming star sparkle by grin
    ctx.fillStyle = "#fff3a1";
    ctx.fillRect(86, 70, 2, 10);
    ctx.fillRect(82, 74, 10, 2);
    return c;
  }

  function getProceduralPortraitCanvas(id) {
    if (procPortraitCache[id]) return procPortraitCache[id];
    const canvas = id === "swimmer" ? buildSwimmerPortrait() : buildPlayerPortrait();
    procPortraitCache[id] = canvas;
    return canvas;
  }

  function getPortraitURL(id, mood) {
    if (id === "player" || id === "swimmer") {
      const ck = id + "_" + (mood || "smug");
      if (procPortraitURLCache[ck]) return procPortraitURLCache[ck];
      const url = getProceduralPortraitCanvas(id).toDataURL("image/png");
      procPortraitURLCache[ck] = url;
      return url;
    }
    if (typeof SpriteEngine !== "undefined" && SpriteEngine.getCustomerURL) {
      return SpriteEngine.getCustomerURL(id, 4, mood);
    }
    return "";
  }

  function getPortraitSource(id, mood) {
    if (id === "player" || id === "swimmer") {
      return getProceduralPortraitCanvas(id);
    }
    if (typeof SpriteEngine === "undefined") return null;
    const url = (mood === "ko_cry" || mood === "defeat")
      ? (SpriteEngine.getCustomerDefeatURL ? SpriteEngine.getCustomerDefeatURL(id) : SpriteEngine.getCustomerURL(id))
      : SpriteEngine.getCustomerURL(id);
    if (!url) return null;
    if (url.indexOf("data:") === 0 || url.indexOf("assets/") === 0) {
      const ck = id + "@" + (mood === "ko_cry" ? "defeat" : "main");
      let img = hdImgCache[ck];
      if (!img && typeof Image !== "undefined") {
        img = new Image();
        img.src = url;
        hdImgCache[ck] = img;
      }
      if (img && img.complete && img.naturalWidth > 0) return img;
    }
    return SpriteEngine.getCustomerCanvas ? SpriteEngine.getCustomerCanvas(id, 4) : null;
  }

  function drawBattleAvatar(ctx, id, x, y, size, opts) {
    if (!ctx) return;
    const o = opts || {};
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

    // Thick comic card clip
    ctx.beginPath();
    ctx.roundRect(-s / 2, -s / 2, s, s, r);
    ctx.fillStyle = mood === "ko_cry" ? "#1e1a36" : (mood === "win_gloat" ? "#4f3206" : "#1c1f2e");
    ctx.fill();

    ctx.save();
    ctx.clip();

    // Sunburst wedges behind winner!
    if (mood === "win_gloat") {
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

    // Portrait bitmap
    const src = getPortraitSource(id, mood);
    if (src) {
      ctx.imageSmoothingEnabled = (id === "player" || id === "swimmer") || !(src instanceof HTMLCanvasElement);
      ctx.drawImage(src, -s / 2, -s / 2, s, s);
    }

    // Hit flash overlay
    if (o.hitFlash > 0) {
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
      // Desaturated gloom tint
      ctx.fillStyle = "rgba(38, 46, 92, 0.36)";
      ctx.fillRect(-s / 2, -s / 2, s, s);
      // Anime waterfall tears from both eyes!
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

    ctx.restore(); // end clip

    // Outer frame border
    ctx.strokeStyle = mood === "battered" && !reduced && (Math.floor(t / 8) % 2 === 0)
      ? "#ff5c6c"
      : (mood === "win_gloat" ? "#ffd447" : (mood === "ko_cry" ? "#5ce1e6" : INK));
    ctx.lineWidth = Math.max(2, s * 0.065);
    ctx.beginPath();
    ctx.roundRect(-s / 2, -s / 2, s, s, r);
    ctx.stroke();
    ctx.restore();
  }

  function preloadPortrait(id) {
    if (!id || id === "player" || id === "swimmer" || typeof SpriteEngine === "undefined") return;
    ["main", "defeat"].forEach(m => {
      const url = m === "defeat"
        ? (SpriteEngine.getCustomerDefeatURL ? SpriteEngine.getCustomerDefeatURL(id) : SpriteEngine.getCustomerURL(id))
        : SpriteEngine.getCustomerURL(id);
      const ck = id + "@" + m;
      if (url && !hdImgCache[ck] && typeof Image !== "undefined" && (url.indexOf("data:") === 0 || url.indexOf("assets/") === 0)) {
        const img = new Image();
        img.src = url;
        hdImgCache[ck] = img;
      }
    });
  }

  function renderReactionPortraitURL(id, mood) {
    const c = createCanvas(128, 128);
    const ctx = c.getContext("2d");
    drawBattleAvatar(ctx, id, 4, 4, 120, {
      hpPct: mood === "ko_cry" ? 0 : 1,
      outcome: mood === "ko_cry" ? "ko_cry" : "win_gloat",
      tick: 24,
      isRightSide: true,
      reducedMotion: false
    });
    return c.toDataURL("image/png");
  }

  return {
    PORTRAIT_ANCHORS: PORTRAIT_ANCHORS,
    getPortraitURL: getPortraitURL,
    preloadPortrait: preloadPortrait,
    drawBattleAvatar: drawBattleAvatar,
    renderReactionPortraitURL: renderReactionPortraitURL
  };
})();
