/* ============================================================================
   SILLY WEAPON FORGE v3 - 10 QUIRKY CUSTOMERS & CRAVINGS
   ============================================================================ */

const CUSTOMERS = [
  {
    id: "knight",
    name: "Sir Clank",
    trait: "Loves high-power bruisers. Dislikes fluffy duds.",
    prefs: [{ kind: "like", label: "PWR" }, { kind: "dislike", label: "SOFT" }],
    calcMult: function (w) {
      let m = 0.85 + (w.eff / 100) * 0.50;
      if (w.effect === "whack" || w.effect === "boom" || w.effect === "zap") m += 0.22;
      if (w.key === "rollingpin+trashlid" || w.key === "lightninghammer+pan") m += 0.20;
      if (w.eff <= 12) m -= 0.25;
      return Math.max(0.60, Math.min(1.80, +m.toFixed(2)));
    },
    quote: function (w) {
      if (w.key === "cushion+nunchucks") return "Halt! Mine squire cannot slay a dragon with nap-time equipment!";
      if (w.key === "rollingpin+trashlid") return "BY THE CROWN! Authentic neighborhood knight gear! I shall take two!";
      if (w.key === "lightninghammer+pan") return "THUNDER AND BREAKFAST! A weapon worthy of the Round Kitchen Table!";
      if (w.key === "bat+pen") return "An inky mace? Perfect for bonking goblins AND signing royal decrees!";
      if (w.eff >= 80) return "GLORIOUS STEEL! Even my noisy tin knees tremble with pure respect!";
      if (w.eff <= 15) return "Sir, this couldn't dent a stale crouton. Still, shiny effort.";
      if (w.mutation && w.mutation.id === "inferno") return "Flaming! Mind my mustache beneath this visor, blacksmith!";
      return "Solid heft! Now to find a dragon that fits down my driveway.";
    }
  },
  {
    id: "clown",
    name: "Bobo the Clown",
    trait: "Loves silly prank gear, honks, slips & blunders.",
    prefs: [{ kind: "like", label: "PRANK" }, { kind: "like", label: "HONK" }, { kind: "like", label: "BLUNDER" }],
    calcMult: function (w) {
      let m = 0.78 + (w.silly / 100) * 0.62;
      if (w.effect === "honk" || w.effect === "poof" || w.effect === "slip" || w.effect === "glitter") m += 0.25;
      if (w.isAntiSynergy) m += 0.40;
      if (w.key === "cushion+nunchucks" || w.key === "kazoo+whoopee" || w.key === "chicken+cloningjar") m += 0.20;
      return Math.max(0.65, Math.min(1.85, +m.toFixed(2)));
    },
    quote: function (w) {
      if (w.isAntiSynergy) return "A total disaster?! That's my FAVORITE genre of invention! HONK!";
      if (w.key === "cushion+nunchucks") return "HONK HONK! Zero bruises, infinite snoozes! Put it on my circus tab!";
      if (w.key === "kazoo+whoopee") return "A symphony of pure dignity! The ringmaster is going to weep!";
      if (w.key === "chicken+cloningjar") return "INFINITE POULTRY?! My tiny car just got way too loud! Sold!";
      if (w.key === "airhorn+kazoozilla") return "BWAMP-HONK! That just popped twelve balloons in the next county!";
      if (w.silly >= 90) return "Pure comedic perfection! My oversized shoes are dancing by themselves!";
      if (w.silly <= 40) return "Hmm, needs way more squeak and maybe a flying pie. Still cute!";
      return "Does it come with seltzer water? No? HONK! I'll still buy it!";
    }
  },
  {
    id: "ninja",
    name: "Ninja Kev",
    trait: "Prefers stealthy spin & ranged weapons. Hates loud honks.",
    prefs: [{ kind: "like", label: "STEALTH" }, { kind: "dislike", label: "LOUD" }],
    calcMult: function (w) {
      let m = 0.90 + (w.eff / 100) * 0.30;
      if (w.motion === "spin" || w.motion === "shoot") m += 0.22;
      if (w.effect === "ink" || w.effect === "twang" || w.effect === "void" || w.effect === "laser") m += 0.18;
      if (w.effect === "honk" || w.effect === "sonic") m -= 0.28;
      if (w.key === "boomerang+ninjastarfish" || w.key === "hairbobble+rocks") m += 0.22;
      return Math.max(0.62, Math.min(1.78, +m.toFixed(2)));
    },
    quote: function (w) {
      if (w.key === "airhorn+kazoo" || w.key === "airhorn+kazoozilla") return "Bro... I am literally hiding behind a bush. This ruins my whole vibe.";
      if (w.key === "boomerang+ninjastarfish") return "Silent ocean stealth! Wait, why does it smell like shrimp?";
      if (w.key === "hairbobble+rocks") return "Pocket slingshot. Subtle. Respectable. Very hallway-dojo.";
      if (w.key === "bat+pen") return "Smoke bomb? Nah, permanent ink bomb. My sensei will be amazed.";
      if (w.effect === "honk" || w.effect === "sonic") return "Too loud! Every guard in the cafeteria heard me unwrap my snack.";
      if (w.motion === "spin") return "Clean spin tech. Let me practice without breaking Mom's lamp.";
      return "Swift, quiet, slightly weird. Exactly the Ninja Kev brand.";
    }
  },
  {
    id: "grandma",
    name: "Grandma Betty",
    trait: "Loves cozy kitchen & household crafts.",
    prefs: [{ kind: "like", label: "KITCHEN" }, { kind: "like", label: "COZY" }],
    calcMult: function (w) {
      let m = 0.92;
      const kitchenIds = [
        "woodenspoon", "pan", "toaster", "rollingpin", "spaghettipot",
        "whisk", "cheesegrater", "waffleiron", "duster", "mop",
        "sponge", "cushion", "spooncrown", "dragonchili"
      ];
      const isKitchen = Array.isArray(w.items) && w.items.some(id => kitchenIds.indexOf(id) >= 0);
      const isCozyFx = w.effect === "poof" || w.effect === "water" || w.effect === "sticky";
      if (isKitchen) m += 0.28;
      if (isCozyFx) m += 0.16;
      if (w.isStar && (isKitchen || isCozyFx)) m += 0.12;
      if (w.key === "spaghettipot+woodenspoon" || w.key === "pan+toaster" || w.key === "spooncrown+woodenspoon") m += 0.24;
      if (w.silly >= 70) m += 0.10;
      return Math.max(0.75, Math.min(1.82, +m.toFixed(2)));
    },
    quote: function (w) {
      if (w.key === "spaghettipot+woodenspoon") return "Oh, how darling! Just like when Grandpa fought off that raccoon!";
      if (w.key === "spooncrown+woodenspoon") return "Well butter my biscuits, I am the Queen of Sunday Chili now!";
      if (w.key === "pan+toaster") return "Crispy AND forceful! My bridge club won't stand a chance!";
      if (w.key === "duster+nunchucks") return "Finally, a martial art that gets behind the refrigerator!";
      if (w.mutation && w.mutation.id === "slime") return "Eek! Put a coaster under that green jelly, dearie!";
      if (w.eff >= 80) return "Goodness gracious, that'll stir a big batch of meatloaf in a jiffy!";
      return "How inventive, sweetie! Here's extra coins and a butterscotch.";
    }
  },
  {
    id: "alien",
    name: "Zorp from Mars",
    trait: "Loves lasers, slime & high-tier tech. Baffled by plain wood.",
    prefs: [{ kind: "like", label: "TECH" }, { kind: "like", label: "LASER" }, { kind: "dislike", label: "WOOD" }],
    calcMult: function (w) {
      let m = 0.85 + (w.maxTier * 0.08);
      if (w.effect === "laser" || w.effect === "void" || w.effect === "slime" || w.effect === "zap") m += 0.28;
      if (w.mutation && (w.mutation.id === "cosmic" || w.mutation.id === "void" || w.mutation.id === "volt")) m += 0.22;
      if (w.maxTier === 1) m -= 0.15;
      if (w.key === "alienraygun+slimevat" || w.key === "blackholejar+goldenduck") m += 0.25;
      return Math.max(0.70, Math.min(1.85, +m.toFixed(2)));
    },
    quote: function (w) {
      if (w.key === "alienraygun+slimevat") return "GLEEB GLORP! My uncle invented that before losing it behind your couch!";
      if (w.key === "blackholejar+goldenduck") return "A bath toy containing infinity?! Earthlings are delightfully unhinged!";
      if (w.key === "plunger+portalring") return "Ah yes, classic intergalactic plumbing hardware. Take my space gold!";
      if (w.maxTier === 1) return "Primitive tree-matter! Fascinating! Does it beam Wi-Fi yet?";
      if (w.mutation && w.mutation.id === "cosmic") return "OOH! Fresh supernova flavor! Smells like purple Tuesdays!";
      return "Beep-boop! Approved by the Galactic Committee for Silly Gadgets!";
    }
  },
  {
    id: "collector",
    name: "Collector Carl",
    trait: "Pays top coin for Iconic Weapons, Secrets & Mutations.",
    prefs: [{ kind: "like", label: "ICONIC" }, { kind: "like", label: "SECRETS" }, { kind: "like", label: "MUTATED" }],
    calcMult: function (w) {
      let m = 0.82;
      if (w.isStar) m += 0.45;
      if (w.isEasterEgg) m += 0.50;
      if (w.isAntiSynergy) m += 0.35;
      if (w.mutation) m += 0.24;
      if (w.maxTier >= 4) m += 0.14;
      return Math.max(0.72, Math.min(1.90, +m.toFixed(2)));
    },
    quote: function (w) {
      if (w.isEasterEgg) return "WAIT A SECOND! A genuine secret pop-culture icon! Take my vault key!";
      if (w.isAntiSynergy) return "A documented scientific blunder?! Incredibly rare! Mint failure!";
      if (w.isStar && w.mutation) return "MINT CONDITION! Mutated Iconic Weapon?! Don't breathe on it, box it up!";
      if (w.isStar) return "Aha! A genuine catalogued Iconic Weapon! Straight into the velvet display!";
      if (w.key === "discoball+rainbowcrystal") return "Museum-grade sparkle! I'll put this right beside my signed potato chip!";
      if (w.mutation) return "Rare elemental sheen! My appraiser hat just popped off my head!";
      return "Hmm, unsigned non-Iconic blend... still, I'm a completionist. Sold!";
    }
  },
  {
    id: "scientist",
    name: "Dr. Fizz",
    trait: "Loves Mutations, mad science & high-tier gear.",
    prefs: [{ kind: "like", label: "MUTATED" }, { kind: "like", label: "SCIENCE" }],
    calcMult: function (w) {
      let m = 0.88;
      if (w.mutation) m += 0.32;
      if (w.effect === "slime" || w.effect === "freeze" || w.effect === "zap" || w.effect === "laser" || w.effect === "water") m += 0.18;
      if (w.maxTier >= 4) m += 0.18;
      if (w.key === "freezegun+slushie" || w.key === "acidflask+waterballoon" || w.key === "plasmaglobe+wizardstaff") m += 0.22;
      return Math.max(0.72, Math.min(1.85, +m.toFixed(2)));
    },
    quote: function (w) {
      if (w.key === "freezegun+slushie") return "EUREKA! Cryogenic cherry flavor! Science has peaked today!";
      if (w.key === "acidflask+waterballoon") return "Do NOT shake near the hamster cage! Wait... okay, shake it once.";
      if (w.key === "plasmaglobe+wizardstaff") return "Magic AND static hair?! Peer review is going to lose its mind!";
      if (w.mutation && w.mutation.id === "fizzy") return "Triple-carbonated perfection! Stand back, I left my goggles at home!";
      if (w.mutation) return "Glorious elemental chemistry! Wait, is it supposed to hum in C-sharp?";
      return "Needs more bubbling beakers, yet my clipboard says: BUY IT!";
    }
  },
  {
    id: "dj",
    name: "DJ Sparkles",
    trait: "Loves loud party gear, glitter & Disco mutations.",
    prefs: [{ kind: "like", label: "LOUD" }, { kind: "like", label: "DISCO" }],
    calcMult: function (w) {
      let m = 0.86;
      if (w.effect === "sonic" || w.effect === "glitter" || w.effect === "honk") m += 0.34;
      if (w.mutation && w.mutation.id === "disco") m += 0.30;
      if (w.key === "discoball+firework" || w.key === "discoball+leafblower" || w.key === "hauntedguitar+megaphone") m += 0.22;
      if (w.silly >= 80) m += 0.12;
      return Math.max(0.70, Math.min(1.85, +m.toFixed(2)));
    },
    quote: function (w) {
      if (w.key === "discoball+firework") return "YO! That drop is going to melt the gym bleachers! Turn it UP!";
      if (w.key === "discoball+leafblower") return "Glitter hurricane on the dance floor! Best wedding ever!";
      if (w.key === "hauntedguitar+megaphone") return "Spooky synth solo? Instant number-one hit in the pumpkin patch!";
      if (w.key === "airhorn+kazoozilla") return "BWAMP-BWAMP-BWAMP! I found my brand-new bass drop!";
      if (w.mutation && w.mutation.id === "disco") return "PRISMATIC VIBES! The disco ball approves of this absolute banger!";
      return "Solid beat potential! Needs a little more confetti, still fire!";
    }
  },
  {
    id: "pirate",
    name: "Capt. Crunchbeard",
    trait: "Loves booming, splashy & golden plunder.",
    prefs: [{ kind: "like", label: "BOOM" }, { kind: "like", label: "WATER" }, { kind: "like", label: "GOLD" }],
    calcMult: function (w) {
      let m = 0.88 + (w.eff / 100) * 0.25;
      if (w.effect === "boom" || w.effect === "water" || w.effect === "whack") m += 0.22;
      if (w.key === "krakententacle+plunger" || w.key === "blackholejar+goldenduck" || w.key === "firework+pan") m += 0.25;
      if (Array.isArray(w.items) && (w.items.indexOf("goldenduck") >= 0 || w.items.indexOf("spooncrown") >= 0)) m += 0.20;
      return Math.max(0.70, Math.min(1.82, +m.toFixed(2)));
    },
    quote: function (w) {
      if (w.key === "krakententacle+plunger") return "YARR! Eight tentacles AND it clears the galley sink! Plunder-worthy!";
      if (w.key === "blackholejar+goldenduck") return "SHIVER ME RUBBIES! A shiny golden duck of cosmic doom!";
      if (w.key === "firework+pan") return "A skillet cannon?! Me parrot just saluted with his wing!";
      if (w.effect === "water") return "Arr! Good for splashin' landlubbers and scrubbin' the poop deck!";
      if (w.effect === "boom") return "BOOM! Now THAT sounds like proper broadside breakfast artillery!";
      return "Not enough barnacles, matey, yet I'll toss ya fine doubloons for it!";
    }
  },
  {
    id: "principal",
    name: "Principal Strict",
    trait: "Pays extra to confiscate school & prank contraband.",
    prefs: [{ kind: "like", label: "PRANK" }, { kind: "like", label: "SCHOOL" }],
    calcMult: function (w) {
      let m = 0.86;
      const prankIds = [
        "pen", "ruler", "paperplane", "plasticfork", "rubberband",
        "whoopee", "stinkysock", "bubblegum", "glue", "airhorn",
        "megaphone", "kazoo", "slushie", "laserpointer"
      ];
      let prankHits = 0;
      if (Array.isArray(w.items)) {
        w.items.forEach(id => {
          if (prankIds.indexOf(id) >= 0) prankHits++;
        });
      }
      if (prankHits === 1) m += 0.24;
      if (prankHits >= 2) m += 0.42;
      if (w.isAntiSynergy) m += 0.30;
      if (w.key === "hairbobble+pen" || w.key === "megaphone+whoopee" || w.key === "hotsauce+pen") m += 0.22;
      if (w.key === "bat+pen" || w.key === "confetticannon+whoopee") m += 0.18;
      return Math.max(0.68, Math.min(1.85, +m.toFixed(2)));
    },
    quote: function (w) {
      if (w.isAntiSynergy) return "Who approved this science fair catastrophe?! Confiscating for study!";
      if (w.key === "megaphone+whoopee") return "CONFISCATED! That echoed through the whole third-grade assembly!";
      if (w.key === "hairbobble+pen") return "Hand it over! Wait... nice spiral tail fins. Still! Detention!";
      if (w.key === "hotsauce+pen") return "Are you grading math quizzes with LAVA?! Straight to my desk drawer!";
      if (w.key === "leafblower+stinkysock") return "WHO cleared out the entire gymnasium?! Buying this before it spreads!";
      if (w.key === "paperplane+pen") return "That glider wrote 'HI' on the flagpole! Impressive. Confiscated!";
      if (w.key === "bat+pen") return "No swinging fountain pens inside the hallway! I am buying this for safety.";
      if (w.eff >= 80) return "Is that approved for show-and-tell?! ...No. Leave it in my office.";
      return "Highly suspicious hallway contraband. Here is your exact confiscation fee.";
    }
  }
];

function rollCustomerCraving(unlockedMutationsOrTiers) {
  // ~55% chance a customer craves a specific unlocked mutation (+35% bonus!)
  if (Math.random() > 0.55) return null;

  // Prefer explicit array of unlocked mutation IDs (REQ-BATTLE-05)
  if (Array.isArray(unlockedMutationsOrTiers)) {
    if (unlockedMutationsOrTiers.length === 0) return null;
    if (typeof unlockedMutationsOrTiers[0] === "string") {
      const eligibleIds = [];
      for (let i = 0; i < MUTATIONS.length; i++) {
        if (unlockedMutationsOrTiers.indexOf(MUTATIONS[i].id) !== -1) {
          eligibleIds.push(MUTATIONS[i]);
        }
      }
      if (eligibleIds.length === 0) return null;
      return eligibleIds[Math.floor(Math.random() * eligibleIds.length)];
    }
  }

  let maxTier = 1;
  if (typeof unlockedMutationsOrTiers === "number") {
    maxTier = unlockedMutationsOrTiers;
  } else if (Array.isArray(unlockedMutationsOrTiers) && unlockedMutationsOrTiers.length > 0) {
    for (let i = 0; i < unlockedMutationsOrTiers.length; i++) {
      if (unlockedMutationsOrTiers[i] > maxTier) maxTier = unlockedMutationsOrTiers[i];
    }
  } else if (unlockedMutationsOrTiers && typeof unlockedMutationsOrTiers.forEach === "function") {
    unlockedMutationsOrTiers.forEach(function (t) {
      if (t > maxTier) maxTier = t;
    });
  }

  const eligible = [];
  for (let i = 0; i < MUTATIONS.length; i++) {
    if (MUTATIONS[i].tier <= maxTier) {
      eligible.push(MUTATIONS[i]);
    }
  }
  if (eligible.length === 0) return null;
  const pick = eligible[Math.floor(Math.random() * eligible.length)];
  return pick;
}
