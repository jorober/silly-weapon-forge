/* ============================================================================
   SILLY WEAPON FORGE v3 - 8 ELEMENTAL MUTATIONS
   ============================================================================ */

const MUTATIONS = [
  {
    id: "fizzy",
    name: "Fizzy Soda",
    tier: 1,
    craftCost: 8,
    effBonus: 10,
    sillyBonus: 20,
    valMult: 1.45,
    prefix: "Fizzy",
    color: "#5ce1e6",
    icon: "FIZ",
    effect: "water",
    popup: "FIZZ-POP!",
    desc: "Shaken violently with three extra mints for maximum burpy foam."
  },
  {
    id: "slime",
    name: "Slime Goop",
    tier: 2,
    craftCost: 22,
    effBonus: 15,
    sillyBonus: 25,
    valMult: 1.50,
    prefix: "Slimy",
    color: "#b4ff6b",
    icon: "SLM",
    effect: "slime",
    popup: "SPLAT-GOO!",
    desc: "Triple-dipped in neon cafeteria jelly that squelches on contact."
  },
  {
    id: "frost",
    name: "Frostbite",
    tier: 2,
    craftCost: 32,
    effBonus: 22,
    sillyBonus: 10,
    valMult: 1.65,
    prefix: "Frozen",
    color: "#a8f9ff",
    icon: "ICE",
    effect: "freeze",
    popup: "BRAIN-FREEZE!",
    desc: "Cooled to sub-zero popsicle temps for instant snowy knockouts."
  },
  {
    id: "inferno",
    name: "Inferno",
    tier: 3,
    craftCost: 75,
    effBonus: 30,
    sillyBonus: 15,
    valMult: 1.75,
    prefix: "Blazing",
    color: "#ff5c6c",
    icon: "FIR",
    effect: "boom",
    popup: "WHOOSH-BOOM!",
    desc: "Toasted over dragon embers until eyebrows start sweating."
  },
  {
    id: "volt",
    name: "Volt-Zap",
    tier: 3,
    craftCost: 100,
    effBonus: 35,
    sillyBonus: 15,
    valMult: 1.85,
    prefix: "Shocking",
    color: "#ffd447",
    icon: "ZAP",
    effect: "zap",
    popup: "ZZZAP-POW!",
    desc: "Supercharged with 900 carpet-sock static volts of pure zap."
  },
  {
    id: "void",
    name: "Shadow Void",
    tier: 4,
    craftCost: 220,
    effBonus: 42,
    sillyBonus: 20,
    valMult: 2.00,
    prefix: "Cursed",
    color: "#9b5de5",
    icon: "VOD",
    effect: "void",
    popup: "BWOOOM-VOID!",
    desc: "Hummed over by spooky dust bunnies from the pocket dimension."
  },
  {
    id: "disco",
    name: "Rainbow Disco",
    tier: 4,
    craftCost: 280,
    effBonus: 25,
    sillyBonus: 50,
    valMult: 2.15,
    prefix: "Prismatic",
    color: "#ff79c6",
    icon: "DSC",
    effect: "glitter",
    popup: "BOOGIE-BLING!",
    desc: "Infused with dazzling glitter mirrors and unstoppable funk."
  },
  {
    id: "cosmic",
    name: "Cosmic Nova",
    tier: 5,
    craftCost: 550,
    effBonus: 55,
    sillyBonus: 40,
    valMult: 2.35,
    prefix: "Cosmic",
    color: "#fff3a1",
    icon: "NOV",
    effect: "laser",
    popup: "SUPERNOVA!",
    desc: "Forged in the heart of a falling star (warranty definitely void)."
  }
];

function getMutation(id) {
  if (!id) return null;
  for (let i = 0; i < MUTATIONS.length; i++) {
    if (MUTATIONS[i].id === id) return MUTATIONS[i];
  }
  return null;
}
