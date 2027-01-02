/* ============================================================================
   SILLY WEAPON FORGE v4 - ACTIVE WAIT-ATB BATTLE, QTE PARRY, FINITE MUTATIONS,
   PROCEDURAL REGULAR RIVALS & TIER GATE BOSSES
   ============================================================================ */

const BattleSystem = (() => {
  const BASE_RACK_SLOTS = 1;
  const MAX_RACK_SLOTS = 10;
  const RACK_SLOT_COSTS = [250, 750, 2000, 5000, 14000, 30000, 62500, 110000, 185000];
  const FUSION_LICENSE_TIER = 14;
  const FUSION_LICENSE_COST = 8500;
  const SHIELD_COST = 150;
  const MAX_SHIELDS = 3;
  const MAX_BRACE_STOCK = 3;
  const MAX_PARRY_STOCK = 3;
  const MAX_COUNTER_STOCK = 2;
  const REROLL_COST = 20;

  // Unified 1.24x/Tier Economy Tables (T0..T20, matching Plan 3 §2 exactly at T1, T5, T10, T15, T20)
  const BRACE_COSTS   = [8, 8, 10, 12, 14, 17, 21, 27, 33, 41, 50, 62, 77, 96, 118, 145, 181, 224, 278, 345, 430];
  const PARRY_COSTS   = [12, 12, 15, 18, 22, 26, 33, 41, 51, 64, 80, 99, 123, 152, 189, 235, 291, 361, 448, 555, 690];
  const COUNTER_COSTS = [18, 18, 22, 27, 33, 40, 50, 62, 77, 96, 120, 148, 184, 228, 283, 355, 436, 540, 670, 830, 1030];
  const SHIELD_COSTS  = [22, 22, 27, 34, 41, 50, 62, 77, 96, 120, 150, 186, 230, 286, 354, 440, 545, 675, 838, 1040, 1290];

  const ROOKIE_PRIZES    = [16, 20, 25, 31, 38, 48, 59, 73, 91, 113, 140, 174, 216, 268, 334, 417, 516, 639, 792, 982, 1216];
  const CONTENDER_PRIZES = [28, 36, 44, 55, 68, 84, 104, 129, 160, 199, 247, 306, 380, 471, 588, 736, 911, 1129, 1399, 1733, 2146];
  const GATE_BOSS_PRIZES = [36, 44, 55, 68, 84, 104, 129, 160, 199, 246, 305, 378, 469, 582, 725, 907, 1123, 1391, 1724, 2136, 2646];
  const BASE_PRIZES_BY_TIER = CONTENDER_PRIZES;

  // Stage-count curve across Tiers 0..20 (T0=3 Starter Tutorial, T1=3, T2=5, T3=9, T4=10, T5-8=11, T9-20=12)
  const STAGE_COUNTS_BY_TIER = [3, 3, 5, 9, 10, 11, 11, 11, 11, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12];

  function clampNum(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function getStageCountForTier(tier) {
    const raw = (typeof tier === "number" && !isNaN(tier)) ? Math.floor(tier) : 0;
    const t = clampNum(raw, 0, 20);
    return STAGE_COUNTS_BY_TIER[t] || 3;
  }

  function getTierStagePrizes(tier, stageCountArg) {
    const raw = (typeof tier === "number" && !isNaN(tier)) ? Math.floor(tier) : 0;
    const t = clampNum(raw, 0, 20);
    const sc = Math.max(3, Math.floor(stageCountArg || getStageCountForTier(t)));
    const r0 = ROOKIE_PRIZES[t] || 20;
    const c0 = CONTENDER_PRIZES[t] || 36;
    const b0 = GATE_BOSS_PRIZES[t] || 44;
    if (sc === 3) return [r0, c0, b0];

    const base3Sum = r0 + c0 + b0;
    const targetSum = Math.round(base3Sum * (1 + 0.075 * (sc - 3)));
    const weights = [];
    let wSum = 0;
    for (let i = 0; i < sc; i++) {
      let w;
      if (i === 0) {
        w = 0.56;
      } else if (i === sc - 1) {
        w = 1.55;
      } else {
        const u = sc <= 3 ? 0.5 : (i - 1) / Math.max(1, sc - 3);
        w = 0.78 + u * 0.44;
      }
      weights.push(w);
      wSum += w;
    }
    const prizes = weights.map(w => Math.max(8, Math.round(targetSum * (w / wSum))));
    for (let i = 1; i < sc; i++) {
      if (prizes[i] < prizes[i - 1]) prizes[i] = prizes[i - 1];
    }
    const curSum = prizes.reduce((a, b) => a + b, 0);
    const diff = targetSum - curSum;
    if (diff !== 0) {
      prizes[sc - 1] = Math.max(prizes[sc - 2], prizes[sc - 1] + diff);
    }
    return prizes;
  }

  function getStageBasePrize(tier, stageIdx, stageCountArg) {
    const prizes = getTierStagePrizes(tier, stageCountArg);
    const idx = clampNum(Math.floor(typeof stageIdx === "number" ? stageIdx : 0), 0, prizes.length - 1);
    return prizes[idx];
  }

  function getStageArchetype(stageIdx, stageCountArg) {
    const sc = Math.max(3, Math.floor(stageCountArg || 3));
    const idx = clampNum(Math.floor(typeof stageIdx === "number" ? stageIdx : 0), 0, sc - 1);
    if (idx === 0) return RIVAL_TIERS[0];
    if (idx >= sc - 1) return RIVAL_TIERS[2];
    if (sc === 3) return RIVAL_TIERS[1];
    const midCount = sc - 2;
    const u = midCount <= 1 ? 0.5 : (idx - 1) / (midCount - 1);
    const label = u < 0.34 ? "CHALLENGER" : (u < 0.72 ? "CONTENDER" : "ELITE");
    return {
      id: "contender",
      label: label,
      cls: "tier-contender",
      powerMult: +(0.88 + u * 0.16).toFixed(3),
      hpMult: +(0.90 + u * 0.22).toFixed(3),
      atkMult: +(0.94 + u * 0.24).toFixed(3),
      prizeMult: 1.00,
      tierOffset: 0
    };
  }

  function tierHpRef(tier) {
    const t = clampNum(Math.floor(typeof tier === "number" ? tier : 1), 0, 20);
    if (t <= 0) return 192;
    return Math.round(232 * Math.pow(1.42, t - 1));
  }

  function defHpMult(def) {
    const d = clampNum(typeof def === "number" ? def : 50, 10, 100);
    return 0.70 + (d / 100) * 0.70;
  }

  function ratioFactor(num, den) {
    const r = Math.max(0.05, num / Math.max(1, den));
    return clampNum(Math.pow(r, 0.85), 0.45, 2.25);
  }

  function getBraceCost(maxUnlockedTier) {
    const t = clampNum(Math.floor(typeof maxUnlockedTier === "number" ? maxUnlockedTier : 0), 0, 20);
    return BRACE_COSTS[t] || 8;
  }

  function getParryCost(maxUnlockedTier) {
    const t = clampNum(Math.floor(typeof maxUnlockedTier === "number" ? maxUnlockedTier : 0), 0, 20);
    return PARRY_COSTS[t] || 12;
  }

  function getCounterCost(maxUnlockedTier) {
    const t = clampNum(Math.floor(typeof maxUnlockedTier === "number" ? maxUnlockedTier : 0), 0, 20);
    return COUNTER_COSTS[t] || 18;
  }

  function getShieldCost(maxUnlockedTier) {
    const t = clampNum(Math.floor(typeof maxUnlockedTier === "number" ? maxUnlockedTier : 0), 0, 20);
    return SHIELD_COSTS[t] || 22;
  }

  function getRerollCost(tier) {
    const t = clampNum(Math.floor(typeof tier === "number" ? tier : 0), 0, 20);
    return Math.max(12, Math.round((ROOKIE_PRIZES[t] || 16) * 0.75));
  }

  const TYPE_RING_ORDER = (typeof TypeSystem !== "undefined") ? TypeSystem.TYPE_ORDER : ["WATER", "FIRE", "ELECTRIC", "METAL", "WOOD", "NEUTRAL"];
  let matchupObserver = null;

  function setMatchupObserver(fn) {
    matchupObserver = typeof fn === "function" ? fn : null;
  }

  function observeMatchup(atkType, defType, res) {
    if (matchupObserver && res) {
      try { matchupObserver(atkType, defType, res); } catch (_) {}
    }
  }

  // Brisk 3-Rung Ladder per Tier (Rookie -> Contender -> Gate Boss = 60 rungs across 20 tiers)
  const RIVAL_TIERS = [
    { id: "rookie",    label: "ROOKIE",    cls: "tier-rookie",    powerMult: 0.80, atkMult: 0.84, prizeMult: 0.56, tierOffset: 0, hpMult: 0.82 },
    { id: "contender", label: "CONTENDER", cls: "tier-contender", powerMult: 1.00, atkMult: 1.12, prizeMult: 1.00, tierOffset: 0, hpMult: 1.00 },
    { id: "boss",      label: "GATE BOSS", cls: "tier-gate",      powerMult: 1.12, atkMult: 1.30, prizeMult: 1.24, tierOffset: 0, hpMult: 1.58 }
  ];

  // Tier 0 Tutorial Boss + 20 Unique Tier Gate Bosses (Tier N gear always matches Tier N Arena!)
  const TIER_GATE_BOSSES = [
    { id: "gate_t0",  tier: 0,  unlocksTier: 1,  unlocksMutation: null,      element: "WATER",    customerId: "hank",         name: "Handy Hank",         signaturePair: ["sponge", "pen"],                powerMult: 0.96, hpMult: 1.40, atkMult: 1.18, basePrize: GATE_BOSS_PRIZES[0],  taunt: "Warm-up round! Beat my starter gear to unlock Tier 1!" },
    { id: "gate_t1",  tier: 1,  unlocksTier: 2,  unlocksMutation: null,      element: "WOOD",     customerId: "principal",    name: "Principal Strict",   signaturePair: ["bat", "pen"],                   powerMult: 1.04, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[1],  taunt: "Detention! Show me you can handle Tier 1!" },
    { id: "gate_t2",  tier: 2,  unlocksTier: 3,  unlocksMutation: null,      element: "WATER",    customerId: "coach",        name: "Coach Whistle",      signaturePair: ["waterballoon", "yoyo"],         powerMult: 1.05, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[2],  taunt: "Drop and give me 20 dodges, rookie!" },
    { id: "gate_t3",  tier: 3,  unlocksTier: 4,  unlocksMutation: "slime",   element: "NEUTRAL",  customerId: "clown",        name: "Bobo the Clown",     signaturePair: ["kazoo", "whoopee"],             powerMult: 1.06, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[3],  taunt: "HONK! Slip past my Slime Goop for Tier 4!" },
    { id: "gate_t4",  tier: 4,  unlocksTier: 5,  unlocksMutation: null,      element: "FIRE",     customerId: "chef",         name: "Chef Sizzle",        signaturePair: ["toaster", "woodenspoon"],       powerMult: 1.06, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[4],  taunt: "ORDER UP! Extra crispy knuckles comin' hot!" },
    { id: "gate_t5",  tier: 5,  unlocksTier: 6,  unlocksMutation: "frost",   element: "WATER",    customerId: "swimmer",      name: "Splashy Stan",       signaturePair: ["banana", "hammock"],            powerMult: 1.07, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[5],  taunt: "Lane 4 is frozen solid! Beat me for Frostbite!" },
    { id: "gate_t6",  tier: 6,  unlocksTier: 7,  unlocksMutation: null,      element: "WOOD",     customerId: "grandma",      name: "Grandma Betty",      signaturePair: ["woodenspoon", "spaghettipot"],  powerMult: 1.07, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[6],  taunt: "Stand tall, dearie -- Grandma swings cast iron!" },
    { id: "gate_t7",  tier: 7,  unlocksTier: 8,  unlocksMutation: null,      element: "METAL",    customerId: "knight",       name: "Sir Clank",          signaturePair: ["trashlid", "rollingpin"],       powerMult: 1.08, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[7],  taunt: "En garde! Hope thy duct tape holds!" },
    { id: "gate_t8",  tier: 8,  unlocksTier: 9,  unlocksMutation: "inferno", element: "FIRE",     customerId: "hank",         name: "Hank the Wrench",    signaturePair: ["waffleiron", "plunger"],        powerMult: 1.08, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[8],  taunt: "Needs more torque -- and probably more fire!" },
    { id: "gate_t9",  tier: 9,  unlocksTier: 10, unlocksMutation: null,      element: "ELECTRIC", customerId: "zeke",         name: "Skater Zeke",        signaturePair: ["vacuum", "skateboard"],         powerMult: 1.09, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[9],  taunt: "Watch this kickflip straight into your HP bar!" },
    { id: "gate_t10", tier: 10, unlocksTier: 11, unlocksMutation: "disco",   element: "ASTRAL",   customerId: "dj",           name: "DJ Sparkles",        signaturePair: ["discoball", "firework"],        powerMult: 1.09, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[10], taunt: "Let's drop the beat AND your HP!" },
    { id: "gate_t11", tier: 11, unlocksTier: 12, unlocksMutation: null,      element: "METAL",    customerId: "penny",        name: "Arcade Ace Penny",   signaturePair: ["bowlingball", "pinballbumper"], powerMult: 1.10, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[11], taunt: "Insert coin to keep losing, chump!" },
    { id: "gate_t12", tier: 12, unlocksTier: 13, unlocksMutation: null,      element: "WOOD",     customerId: "ninja",        name: "Ninja Kev",          signaturePair: ["boomerang", "ninjastarfish"],   powerMult: 1.10, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[12], taunt: "You won't even hear my hallway spin swing!" },
    { id: "gate_t13", tier: 13, unlocksTier: 14, unlocksMutation: null,      element: "WATER",    customerId: "goop",         name: "Professor Goop",     signaturePair: ["freezegun", "slimevat"],        powerMult: 1.11, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[13], taunt: "Mystery meat was only Phase One!" },
    { id: "gate_t14", tier: 14, unlocksTier: 15, unlocksMutation: "volt",    element: "ELECTRIC", customerId: "scientist",    name: "Dr. Fizz",           signaturePair: ["hedgehog", "screwdriver"],      powerMult: 1.11, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[14], taunt: "Stand still! Testing my Volt-Zap theory!" },
    { id: "gate_t15", tier: 15, unlocksTier: 16, unlocksMutation: null,      element: "FIRE",     customerId: "ronnie",       name: "Rocket Ronnie",      signaturePair: ["jetpack", "nitrocan"],          powerMult: 1.12, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[15], taunt: "Brakes are just extra weight, baby!" },
    { id: "gate_t16", tier: 16, unlocksTier: 17, unlocksMutation: "void",    element: "CHAOS",    customerId: "collector",    name: "Collector Carl",     signaturePair: ["cloningjar", "sabretooth"],     powerMult: 1.12, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[16], taunt: "Mint condition Shadow Void! Guard up!" },
    { id: "gate_t17", tier: 17, unlocksTier: 18, unlocksMutation: null,      element: "WATER",    customerId: "pirate",       name: "Capt. Crunchbeard",  signaturePair: ["krakententacle", "plunger"],    powerMult: 1.12, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[17], taunt: "YARR! Eight tentacles and zero dry shirts!" },
    { id: "gate_t18", tier: 18, unlocksTier: 19, unlocksMutation: null,      element: "FIRE",     customerId: "butterscotch", name: "Queen Butterscotch", signaturePair: ["dragonchili", "spooncrown"],    powerMult: 1.13, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[18], taunt: "Off with their lunchbox!" },
    { id: "gate_t19", tier: 19, unlocksTier: 20, unlocksMutation: "cosmic",  element: "ASTRAL",   customerId: "wobble",       name: "Archmage Wobble",    signaturePair: ["portalring", "meteorchunk"],    powerMult: 1.14, hpMult: 1.58, atkMult: 1.30, basePrize: GATE_BOSS_PRIZES[19], taunt: "I cast -- oops -- BIG BONK!" },
    { id: "gate_t20", tier: 20, unlocksTier: 0,  unlocksMutation: null,      element: "CHAOS",    customerId: "alien",        name: "Zorp from Mars",     signaturePair: ["blackholejar", "alienraygun"],  wieldMutation: "cosmic", isFinalBoss: true, powerMult: 1.16, hpMult: 1.62, atkMult: 1.32, basePrize: GATE_BOSS_PRIZES[20], taunt: "GRAND FINALE, EARTHLING! SURVIVE ZORP!" }
  ];

  // Kept empty-compatible for legacy references (all mutations unlock via TIER_GATE_BOSSES!)
  const ROAMING_MUTATION_BOSSES = [];

  function getLadderStageReq(tierCap, stage) {
    // Plan 3 §5: zero craft-count or star-count walls! Strictly sequential 0 -> 1 -> 2.
    return { reqCrafted: 0, reqStars: 0 };
  }

  function evaluateRivalLock(rv, prog) {
    const p = prog || {};
    const ladderCleared = typeof p.ladderCleared === "number" ? p.ladderCleared : 0;
    const craftedCount = typeof p.craftedCount === "number" ? p.craftedCount : 0;
    const discoveries = typeof p.discoveries === "number" ? p.discoveries : 0;
    const paidOwnedCount = typeof p.paidOwnedCount === "number" ? p.paidOwnedCount : 0;
    const stage = (rv && typeof rv.ladderStage === "number") ? rv.ladderStage : 0;
    const reqCrafted = (rv && rv.reqCrafted) || 0;
    const reqStars = (rv && rv.reqStars) || 0;

    const prevCleared = stage <= ladderCleared;
    const meetsCraft = !reqCrafted || craftedCount >= reqCrafted;
    const meetsStars = !reqStars || discoveries >= reqStars || paidOwnedCount >= reqStars * 2;
    const unlocked = prevCleared && meetsCraft && meetsStars;
    const isCleared = stage < ladderCleared;
    const isCurrent = stage === ladderCleared;

    const reasons = [];
    if (!prevCleared) reasons.push("Beat " + ((rv && rv.reqPrevLabel) || "previous rival") + " first");
    if (!meetsCraft) reasons.push("Forge " + reqCrafted + " weapons (" + craftedCount + "/" + reqCrafted + ")");
    if (!meetsStars) reasons.push(reqStars + " discoveries (" + discoveries + "/" + reqStars + ")");

    let shortBtn = "FIGHT";
    if (!prevCleared) shortBtn = "LOCKED";
    else if (!meetsCraft) shortBtn = "FORGE " + craftedCount + "/" + reqCrafted;
    else if (!meetsStars) shortBtn = "FIND " + discoveries + "/" + reqStars;

    return {
      stage: stage,
      prevCleared: prevCleared,
      meetsCraft: meetsCraft,
      meetsStars: meetsStars,
      unlocked: unlocked,
      isCleared: isCleared,
      isCurrent: isCurrent,
      reasons: reasons,
      shortBtn: shortBtn
    };
  }

  const RIVAL_TAUNTS = {
    knight: ["En garde! Hope thy duct tape holds!", "Prepare to taste backyard chivalry!"],
    clown: ["HONK! Ready to get embarrassed in front of the crowd?", "Don't slip! Actually, DO slip — it's hilarious!"],
    ninja: ["You won't even see my silly swing coming.", "Stealth check: 100. Mercy check: 0."],
    grandma: ["Stand tall, dearie — Grandma plays for keeps!", "Time for a proper kitchen smackdown!"],
    alien: ["PREPARE TO BE BONKED, EARTHLING!", "My scanner says your weapon lacks sparkle!"],
    collector: ["Oooh, nice piece! Mind if I wreck it for my trophy shelf?", "Winner takes the glory — and the appraisal!"],
    scientist: ["For science! Stand still while I test this hypothesis!", "Safety goggles optional. Winning mandatory!"],
    dj: ["Let's drop the beat AND your HP bar!", "This battle is going straight on my highlight reel!"],
    pirate: ["YARR! Hand over those shiny arena coins, matey!", "Prepare to walk the cardboard plank!"],
    principal: ["Bring that contraption here — it's detention time!", "No running, no shouting, MAXIMUM SMACKDOWN!"]
  };

  function getWeaponBattleType(weapon) {
    if (!weapon) return "NEUTRAL";
    if (weapon.battleType && typeof TypeSystem !== "undefined" && TypeSystem.TYPES[weapon.battleType]) {
      return weapon.battleType;
    }
    if (typeof TypeSystem !== "undefined" && Array.isArray(weapon.items) && weapon.items.length >= 2) {
      const a = typeof getItem === "function" ? getItem(weapon.items[0]) : null;
      const b = typeof getItem === "function" ? getItem(weapon.items[1]) : null;
      if (a && b) return TypeSystem.deriveWeaponType(a, b, null);
    }
    return "NEUTRAL";
  }

  function getTypeInfo(typeId) {
    if (typeof TypeSystem !== "undefined") return TypeSystem.getTypeInfo(typeId);
    return { id: "NEUTRAL", label: "NEUTRAL", color: "#cfa072", ink: "#1f1307", dark: "#2e2012", icon: "★" };
  }

  function getTypeMatchup(atkType, defType) {
    if (typeof TypeSystem !== "undefined") return TypeSystem.getTypeMatchup(atkType, defType);
    return { mult: 1.0, tag: "NEUTRAL", cls: "neutral", verb: "" };
  }

  function getSpeedBand(speed) {
    const s = typeof speed === "number" ? speed : 55;
    if (s >= 70) return { id: "FAST", label: "FAST", pips: "⚡⚡⚡", cls: "spd-fast" };
    if (s >= 40) return { id: "MED", label: "MED", pips: "⚡⚡", cls: "spd-med" };
    return { id: "HEAVY", label: "HEAVY", pips: "⚡", cls: "spd-heavy" };
  }

  function getCooldownSec(speed) {
    const s = clampNum(typeof speed === "number" ? speed : 55, 15, 100);
    return Math.max(1.30, +(2.95 - ((s - 15) / 85) * 1.65).toFixed(2));
  }

  function getPerHitScalar(speed) {
    return clampNum(Math.pow(getCooldownSec(speed) / 2.10, 0.84), 0.68, 1.38);
  }

  function getWeaponMaxHp(weapon) {
    if (!weapon) return tierHpRef(0);
    const mt = clampNum(typeof weapon.maxTier === "number" ? weapon.maxTier : 0, 0, 20);
    const ref = tierHpRef(mt);
    const def = clampNum(typeof weapon.defense === "number" ? weapon.defense : 50, 10, 100);
    const mutBonus = (weapon.mutation && !weapon.mutationDepleted) ? Math.round(ref * 0.08) : 0;
    return Math.round(ref * defHpMult(def)) + mutBonus;
  }

  function getWeaponCombatPower(weapon) {
    if (!weapon) return 28;
    const mt = clampNum(typeof weapon.maxTier === "number" ? weapon.maxTier : 0, 0, 20);
    const tierRef = Math.round(tierHpRef(mt) * 0.36);
    if (weapon.isAntiSynergy) {
      return Math.max(14, Math.round(tierRef * 0.45) + (weapon.mutation && !weapon.mutationDepleted ? Math.round(tierRef * 0.12) : 0));
    }
    const bt = getWeaponBattleType(weapon);
    const eff = clampNum(typeof weapon.eff === "number" ? weapon.eff : 20, 1, 100);
    const silly = clampNum(typeof weapon.silly === "number" ? weapon.silly : 20, 1, 100);
    // Fold prank strength directly into PWR for NEUTRAL weapons so retiring SILLY never nerfs them
    const coreStat = (bt === "NEUTRAL")
      ? Math.max(eff, Math.round(eff * 0.65 + silly * 0.35))
      : eff;
    let rating = Math.round(tierRef * (0.72 + (coreStat / 100) * 0.56));
    if (weapon.isStar) rating = Math.round(rating * 1.10);
    if (weapon.isEasterEgg) rating = Math.round(rating * 1.12);
    if (weapon.fusionDepth === 1) rating = Math.round(rating * 1.08);
    else if (weapon.fusionDepth >= 2) rating = Math.round(rating * 1.16);
    if (weapon.mutation && !weapon.mutationDepleted) rating = Math.round(rating * 1.06);
    if (Array.isArray(weapon.traits) && weapon.traits.indexOf("COSMIC") !== -1) rating = Math.round(rating * 1.05);
    return Math.max(24, rating);
  }

  function computeCritWindow(weapon, wins, goldBoostMult, tierArg, isBossArg) {
    const p = clampNum((weapon && typeof weapon.precision === "number") ? weapon.precision : 48, 15, 100);
    const w = Math.max(0, Math.floor(wins || 0));
    const t = clampNum(Math.floor(typeof tierArg === "number" ? tierArg : ((weapon && weapon.maxTier) || 0)), 0, 20);
    const isBoss = !!isBossArg;
    const hasCosmic = !!(weapon && Array.isArray(weapon.traits) && weapon.traits.indexOf("COSMIC") !== -1);

    const baseGold = 0.030 + (p / 100) * 0.068;
    const baseGreen = 0.085 + (p / 100) * 0.180;
    const tSpeed = Math.max(1, t);
    const tierShrink = 1 - (tSpeed / 20) * 0.34;
    const streakShrink = Math.max(0.72, 1 - w * 0.06);
    const bossShrink = isBoss ? 0.88 : 1.0;
    const cosmicBoost = hasCosmic ? 1.12 : 1.0;
    const gBoost = typeof goldBoostMult === "number" ? goldBoostMult : 1.0;
    const barSpeed = Math.min(1.88, +(1.08 + (tSpeed / 20) * 0.44 + w * 0.08 + (isBoss ? 0.10 : 0)).toFixed(2));

    // Enforce >= 16.5ms 60Hz timing floor on Gold zone even at T20 Boss
    const minGold = 0.0165 * barSpeed;
    const rawGold = baseGold * tierShrink * streakShrink * bossShrink * cosmicBoost * gBoost;
    const goldWidth = Math.min(0.28, Math.max(minGold, rawGold));
    const greenWidth = Math.max(goldWidth + 0.035, Math.max(0.065, baseGreen * tierShrink * streakShrink * bossShrink * cosmicBoost));
    return {
      greenWidth: +greenWidth.toFixed(3),
      goldWidth: +goldWidth.toFixed(3),
      barSpeed: barSpeed,
      precision: p,
      tier: t,
      isBoss: isBoss,
      hasPendulum: t >= 4,
      hasDrift: (t >= 10 && isBoss) || w >= 3
    };
  }

  function getStreakChallenge(wins) {
    const w = Math.max(0, Math.floor(wins || 0));
    if (w === 0) return { wins: 0, rivalBoost: 1.00, greenWidth: 0.30, goldWidth: 0.11, barSpeed: 1.00, resaleMult: 1.00, prizeMult: 1.00, label: "" };
    if (w === 1) return { wins: 1, rivalBoost: 1.05, greenWidth: 0.27, goldWidth: 0.095, barSpeed: 1.06, resaleMult: 1.12, prizeMult: 1.08, label: "1 WIN" };
    if (w === 2) return { wins: 2, rivalBoost: 1.10, greenWidth: 0.24, goldWidth: 0.084, barSpeed: 1.12, resaleMult: 1.24, prizeMult: 1.16, label: "2 WINS" };
    if (w === 3) return { wins: 3, rivalBoost: 1.15, greenWidth: 0.22, goldWidth: 0.075, barSpeed: 1.18, resaleMult: 1.36, prizeMult: 1.25, label: "3-WIN CHAMP" };
    if (w === 4) return { wins: 4, rivalBoost: 1.20, greenWidth: 0.20, goldWidth: 0.068, barSpeed: 1.24, resaleMult: 1.48, prizeMult: 1.34, label: "4-WIN CHAMP" };
    if (w === 5) return { wins: 5, rivalBoost: 1.24, greenWidth: 0.18, goldWidth: 0.062, barSpeed: 1.28, resaleMult: 1.60, prizeMult: 1.42, label: "5-WIN LEGEND" };
    const extra = Math.min(5, w - 5);
    return {
      wins: w,
      rivalBoost: +(Math.min(1.32, 1.24 + extra * 0.02)).toFixed(2),
      greenWidth: Math.max(0.15, +(0.18 - extra * 0.006).toFixed(3)),
      goldWidth: Math.max(0.055, +(0.062 - extra * 0.002).toFixed(3)),
      barSpeed: Math.min(1.38, +(1.28 + extra * 0.02).toFixed(2)),
      resaleMult: Math.min(2.25, +(1.60 + extra * 0.12).toFixed(2)),
      prizeMult: Math.min(2.15, +(1.42 + extra * 0.12).toFixed(2)),
      label: w >= 10 ? ("★ VETERAN (" + w + "W)") : (w + "-WIN CONTENDER")
    };
  }

  function getScoutVibe(ratio, seedStr) {
    const h = typeof hashString === "function" ? hashString(String(seedStr || "vibe")) : 50;
    const jitter = 0.94 + ((h % 13) / 100); // 0.94..1.06
    const r = ratio * jitter;
    if (r >= 1.28) return { label: "CAKEWALK?", cls: "good", upsetLabel: "" };
    if (r >= 1.06) return { label: "LOOKS GOOD", cls: "good", upsetLabel: "" };
    if (r >= 0.88) return { label: "TOSS-UP!", cls: "even", upsetLabel: "" };
    if (r >= 0.70) return { label: "SPICY RISK", cls: "warn", upsetLabel: "SPICY UPSET!" };
    return { label: "DANGER ZONE!", cls: "bad", upsetLabel: "DANGER ZONE UPSET!" };
  }

  function applyCrossTierElementCap(pMatchRaw, rMatchRaw, playerWeapon, encTier) {
    const eTier = clampNum(Math.floor(typeof encTier === "number" ? encTier : 1), 0, 20);
    const wTier = (playerWeapon && typeof playerWeapon.maxTier === "number")
      ? clampNum(Math.floor(playerWeapon.maxTier), 0, 20)
      : 0;
    // T0 free starters punching up into T1 get a gentler tutorial step-up so T0 + elemental strength is EVEN/passable
    // (not OVERKILL), while crafting with a T1 component unlocks full same-tier elemental OVERKILL.
    const isT0ToT1 = (eTier === 1 && wTier === 0);
    const tierGap = eTier <= 0 ? 0 : Math.max(0, eTier - wTier);
    if (tierGap <= 0) {
      return { pMatch: pMatchRaw, rMatch: rMatchRaw, tierGap: 0, crossTierCapped: false, softTutorialGap: false };
    }
    const dampAdv = isT0ToT1 ? 0.28 : (tierGap === 1 ? 0.30 : 0.16);
    const dampRes = isT0ToT1 ? 0.34 : (tierGap === 1 ? 0.36 : 0.20);
    let pMatch = pMatchRaw;
    let rMatch = rMatchRaw;
    let capped = false;
    if (pMatchRaw && typeof pMatchRaw.mult === "number" && pMatchRaw.mult > 1.0) {
      const newMult = +(1.0 + (pMatchRaw.mult - 1.0) * dampAdv).toFixed(2);
      pMatch = Object.assign({}, pMatchRaw, {
        mult: newMult,
        rawMult: pMatchRaw.mult,
        crossTierCapped: true,
        tierGap: tierGap
      });
      capped = true;
    }
    if (rMatchRaw && typeof rMatchRaw.mult === "number" && rMatchRaw.mult < 1.0) {
      const newRMult = +(1.0 - (1.0 - rMatchRaw.mult) * dampRes).toFixed(2);
      rMatch = Object.assign({}, rMatchRaw, {
        mult: newRMult,
        rawMult: rMatchRaw.mult,
        crossTierCapped: true,
        tierGap: tierGap
      });
    }
    return { pMatch: pMatch, rMatch: rMatch, tierGap: tierGap, crossTierCapped: capped, softTutorialGap: isT0ToT1 };
  }

  function estimateMatchup(playerWeapon, rival) {
    const pType = getWeaponBattleType(playerWeapon);
    const rType = rival.battleType || getWeaponBattleType(rival.weapon);
    const pMatchRaw = (typeof TypeSystem !== "undefined" && TypeSystem.getWeaponAttackMatchup)
      ? TypeSystem.getWeaponAttackMatchup(playerWeapon, rType)
      : getTypeMatchup(pType, rType);
    const rMatchRaw = (typeof TypeSystem !== "undefined" && TypeSystem.getWeaponAttackMatchup)
      ? TypeSystem.getWeaponAttackMatchup(rival.weapon, pType, playerWeapon)
      : getTypeMatchup(rType, pType);
    const encTier = clampNum((rival && (rival.ladderTier || rival.tierCap)) || 1, 0, 20);
    const capped = applyCrossTierElementCap(pMatchRaw, rMatchRaw, playerWeapon, encTier);
    const pMatch = capped.pMatch;
    const rMatch = capped.rMatch;
    const streak = getStreakChallenge(playerWeapon && playerWeapon.wins ? playerWeapon.wins : 0);
    const isBossEnc = !!(rival && (rival.isGateBoss || rival.tierId === "boss"));
    const critWindow = computeCritWindow(playerWeapon, playerWeapon && playerWeapon.wins ? playerWeapon.wins : 0, 1.0, encTier, isBossEnc);

    const pRaw = getWeaponCombatPower(playerWeapon);
    const rRaw = Math.max(24, Math.round((rival.power || 36) * (isBossEnc ? 1.0 : Math.min(1.35, 1 + (playerWeapon && playerWeapon.wins ? playerWeapon.wins : 0) * 0.06))));
    const underTierMult = capped.softTutorialGap ? 0.84 : (capped.tierGap > 0 ? Math.pow(0.84, capped.tierGap) : 1.0);
    const pEff = pRaw * underTierMult * pMatch.mult;
    const rEff = rRaw * rMatch.mult;
    const ratio = pEff / Math.max(1, rEff);
    const pTier = (playerWeapon && typeof playerWeapon.maxTier === "number") ? clampNum(Math.floor(playerWeapon.maxTier), 0, 20) : 0;
    const hpGapExp = capped.softTutorialGap ? 0.52 : 0.55;
    const hpGapMult = capped.tierGap > 0 ? Math.pow(tierHpRef(pTier) / Math.max(1, tierHpRef(encTier)), hpGapExp) : 1.0;
    const oddsRatio = ratio * hpGapMult;
    const winChance = Math.max(6, Math.min(94, Math.round(100 / (1 + Math.exp(-3.4 * (oddsRatio - 1.0))))));
    const isUnderdog = oddsRatio < 0.88;
    const vibe = getScoutVibe(oddsRatio, (playerWeapon ? playerWeapon.key : "x") + "|" + rival.id);
    const baseReward = Math.round(rival.basePrize * (isBossEnc ? 1.0 : Math.min(1.5, streak.prizeMult)));
    const underdogBonus = isUnderdog ? Math.round(baseReward * 0.35) : 0;

    return {
      pType: pType,
      rType: rType,
      pMatch: pMatch,
      rMatch: rMatch,
      tierGap: capped.tierGap,
      crossTierCapped: capped.crossTierCapped,
      streak: streak,
      critWindow: critWindow,
      pRaw: pRaw,
      rRaw: rRaw,
      pEff: pEff,
      rEff: rEff,
      ratio: oddsRatio,
      dmgRatio: ratio,
      winChance: winChance,
      vibe: vibe,
      isUnderdog: isUnderdog,
      baseReward: baseReward,
      underdogBonus: underdogBonus,
      totalReward: baseReward + underdogBonus
    };
  }

  function getMinAboveRookieWager(tierCap) {
    const tc = clampNum(Math.floor(tierCap || 1), 1, 20);
    const sc = getStageCountForTier(tc);
    const stage1Ref = getStageBasePrize(tc, Math.min(1, sc - 1), sc);
    return Math.max(5, Math.round(stage1Ref * 0.25));
  }

  function computeWagerSpec(playerWeapon, rival, playerCoins, wagerMode, opts) {
    const o = opts || {};
    const tierCap = clampNum(Math.floor((rival && (rival.ladderTier || rival.tierCap)) || 1), 1, 20);
    const tierRef = (rival && typeof rival.basePrize === "number" && rival.basePrize > 0)
      ? rival.basePrize
      : (CONTENDER_PRIZES[tierCap] || 36);
    const wagerAnchorRef = CONTENDER_PRIZES[tierCap] || 36;
    const coins = Math.max(0, Math.floor(playerCoins || 0));
    const pType = playerWeapon ? getWeaponBattleType(playerWeapon) : "NEUTRAL";
    const rType = (rival && (rival.battleType || getWeaponBattleType(rival.weapon))) || "NEUTRAL";
    const pMatchRaw = (playerWeapon && typeof TypeSystem !== "undefined" && TypeSystem.getWeaponAttackMatchup)
      ? TypeSystem.getWeaponAttackMatchup(playerWeapon, rType)
      : getTypeMatchup(pType, rType);
    const rMatchRaw = (rival && rival.weapon && typeof TypeSystem !== "undefined" && TypeSystem.getWeaponAttackMatchup)
      ? TypeSystem.getWeaponAttackMatchup(rival.weapon, pType, playerWeapon)
      : getTypeMatchup(rType, pType);
    const capped = applyCrossTierElementCap(pMatchRaw, rMatchRaw, playerWeapon, tierCap);
    const pMatch = capped.pMatch;
    const rMatch = capped.rMatch;
    const streak = getStreakChallenge(playerWeapon && playerWeapon.wins ? playerWeapon.wins : 0);
    const pRaw = playerWeapon ? getWeaponCombatPower(playerWeapon) : 30;
    const isGate = !!(rival && rival.isGateBoss);
    const isRookie = !!(rival && rival.tierId === "rookie");
    const unscaledRivalPower = Math.max(24, Math.round(((rival && rival.power) || 36) * (isGate ? 1.0 : Math.min(1.35, 1 + (playerWeapon && playerWeapon.wins ? playerWeapon.wins : 0) * 0.06))));
    const underTierMult = capped.softTutorialGap ? 0.84 : (capped.tierGap > 0 ? Math.pow(0.84, capped.tierGap) : 1.0);
    const pEff = pRaw * underTierMult * pMatch.mult;
    const rEff = unscaledRivalPower * rMatch.mult;
    const pTier = (playerWeapon && typeof playerWeapon.maxTier === "number") ? clampNum(Math.floor(playerWeapon.maxTier), 0, 20) : 0;
    const hpGapExp = capped.softTutorialGap ? 0.52 : 0.55;
    const hpGapMult = capped.tierGap > 0 ? Math.pow(tierHpRef(pTier) / Math.max(1, tierHpRef(tierCap)), hpGapExp) : 1.0;
    const ratio = (pEff / Math.max(1, rEff)) * hpGapMult;
    const isAnti = !!(playerWeapon && playerWeapon.isAntiSynergy);

    let band = "even";
    let bandLabel = "EVEN";
    let prizeScale = 1.00;
    let wagerMult = 1.00;
    let maxWagerMult = 1.25;
    if (ratio >= 1.35) {
      band = "overkill"; bandLabel = "OVERKILL"; prizeScale = 0.35; wagerMult = 0.25; maxWagerMult = 0.50;
    } else if (ratio >= 1.10) {
      band = "favored"; bandLabel = "FAVORED"; prizeScale = 0.70; wagerMult = 0.55; maxWagerMult = 0.85;
    } else if (ratio >= 0.90) {
      band = "even"; bandLabel = "EVEN"; prizeScale = 1.00; wagerMult = 1.00; maxWagerMult = 1.25;
    } else if (ratio >= 0.72) {
      band = "underdog"; bandLabel = "UNDERDOG"; prizeScale = 1.35; wagerMult = 1.75; maxWagerMult = 1.80;
    } else {
      band = "longshot"; bandLabel = "LONGSHOT"; prizeScale = 1.65; wagerMult = isAnti ? 1.50 : 2.50; maxWagerMult = 2.20;
    }

    const freeLow = isRookie;
    const rawMin = getMinAboveRookieWager(tierCap);
    let maxWager = Math.max(10, Math.round(wagerAnchorRef * maxWagerMult));
    if (isGate) maxWager = Math.max(maxWager, Math.round(wagerAnchorRef * 1.35));
    const minWager = freeLow ? 0 : Math.min(maxWager, rawMin);
    maxWager = Math.max(minWager, maxWager);

    const modeKey = (wagerMode === "mid" || wagerMode === "high" || wagerMode === "max") ? wagerMode : "low";
    let amounts = freeLow
      ? {
          low: 0,
          mid: Math.max(5, Math.round(maxWager * 0.35)),
          high: Math.max(10, Math.round(maxWager * 0.70)),
          max: maxWager
        }
      : {
          low: minWager,
          mid: Math.round(minWager + (maxWager - minWager) * 0.35),
          high: Math.round(minWager + (maxWager - minWager) * 0.70),
          max: maxWager
        };
    let wagerAmount = amounts[modeKey];

    const rStreak = Math.max(0, Math.floor(o.rookieFarmStreak || 0));
    const rFresh = !!o.rookieFresh;
    const rawScaledBase = Math.max(4, Math.round(tierRef * (isGate ? 1.0 : Math.min(1.5, streak.prizeMult)) * (isRookie ? Math.max(0.65, prizeScale) : prizeScale)));
    const wagerProfitCap = Math.round(wagerAnchorRef * 5.0);
    const rawWagerProfit = wagerAmount > 0 ? Math.min(wagerProfitCap, Math.round(wagerAmount * wagerMult)) : 0;

    let scaledBaseReward = rawScaledBase;
    let wagerProfit = rawWagerProfit;
    let rookieDecayed = false;
    let rookiePureGrind = false;
    let rookieDecayPct = 0;
    const rookieFreshActive = isRookie && rFresh;

    // Rookie comeback always keeps at least 50% of stage-0 basePrize (>=★8) so broke players can never softlock
    if (isRookie && !rFresh && rStreak >= 5) {
      const floorPrize = Math.max(8, Math.round(tierRef * 0.50));
      scaledBaseReward = floorPrize;
      wagerProfit = 0;
      amounts = { low: 0, mid: 0, high: 0, max: 0 };
      wagerAmount = 0;
      rookieDecayed = true;
      rookiePureGrind = true;
      rookieDecayPct = 50;
    } else if (isRookie && !rFresh && rStreak >= 2) {
      const decayMult = [1.0, 1.0, 0.80, 0.65, 0.55][rStreak] || 0.55;
      scaledBaseReward = Math.max(6, Math.round(rawScaledBase * decayMult));
      wagerProfit = wagerAmount > 0 ? Math.max(1, Math.round(rawWagerProfit * decayMult)) : 0;
      rookieDecayed = true;
      rookiePureGrind = false;
      rookieDecayPct = Math.round((1 - decayMult) * 100);
    }

    const isExhibition = !!(playerWeapon && ((playerWeapon.maxTier || 0) - tierCap) >= 3);

    return {
      ratio: ratio,
      band: band,
      bandLabel: bandLabel,
      tierRef: tierRef,
      prizeScale: prizeScale,
      wagerMult: wagerMult,
      minWager: minWager,
      maxWager: maxWager,
      mode: modeKey,
      amounts: amounts,
      wagerAmount: wagerAmount,
      scaledBaseReward: scaledBaseReward,
      wagerProfit: wagerProfit,
      totalWinGain: scaledBaseReward + wagerProfit,
      affordable: coins >= wagerAmount,
      isGateBoss: isGate,
      isRookie: isRookie,
      isExhibition: isExhibition,
      rookieDecayed: rookieDecayed,
      rookiePureGrind: rookiePureGrind,
      rookieDecayPct: rookieDecayPct,
      rookieFreshActive: rookieFreshActive
    };
  }

  function pickRivalWeapon(targetTier, preferredType, usedKeys, opts) {
    const o = opts || {};
    if (o.signaturePair && o.signaturePair.length >= 2) {
      const w = craftWeapon(o.signaturePair[0], o.signaturePair[1], o.mutationId || null);
      if (w) {
        usedKeys[w.key] = true;
        return w;
      }
    }

    // Regular rivals wield non-Star procedural contraptions from T0..targetTier (excl. workshop tools)
    // Strictly enforce preferredType via Slot-1 physicsType so anti-streak & entry guards never drift!
    if (o.proceduralOnly) {
      const capT = Math.max(0, typeof targetTier === "number" ? targetTier : 0);
      const allTierPool = ITEMS.filter(it => !it.isWorkshopTool && it.tier <= capT);
      const pool = allTierPool.length >= 4 ? allTierPool : ITEMS.filter(it => !it.isWorkshopTool);
      const slot1Pool = preferredType
        ? pool.filter(it => it.physicsType === preferredType)
        : pool;
      const effectiveSlot1 = slot1Pool.length > 0 ? slot1Pool : pool;
      const tierExactPool = pool.filter(it => it.tier === capT);
      const tierExactSlot1 = effectiveSlot1.filter(it => it.tier === capT);
      const nearTierSlot1 = effectiveSlot1.filter(it => it.tier >= Math.max(0, capT - 2));
      const topSlot1 = tierExactSlot1.length > 0
        ? tierExactSlot1
        : (nearTierSlot1.length > 0 ? nearTierSlot1 : effectiveSlot1);
      const recentPool = pool.filter(it => it.tier >= Math.max(0, capT - 1));
      const slot2Pref = recentPool.length >= 2 ? recentPool : pool;

      let matchedReuseFallback = null;
      for (let attempt = 0; attempt < 90; attempt++) {
        const a = (topSlot1.length && Math.random() < 0.85)
          ? topSlot1[Math.floor(Math.random() * topSlot1.length)]
          : effectiveSlot1[Math.floor(Math.random() * effectiveSlot1.length)];
        // Ensure at least one component is from targetTier so Tier N rivals always wield genuine Tier N gear
        const bSrc = (a && a.tier < capT && tierExactPool.length > 0)
          ? tierExactPool
          : ((Math.random() < 0.80) ? slot2Pref : pool);
        const b = bSrc[Math.floor(Math.random() * bSrc.length)];
        if (!a || !b || a.id === b.id) continue;
        const k = pairKey(a.id, b.id);
        if (STAR_RECIPES[k]) continue;
        if (typeof ANTI_RECIPES !== "undefined" && ANTI_RECIPES[k]) continue;
        if (typeof EASTER_EGG_RECIPES !== "undefined" && EASTER_EGG_RECIPES[k]) continue;
        const w = craftWeapon(a.id, b.id, null);
        if (!w) continue;
        if (!preferredType || getWeaponBattleType(w) === preferredType) {
          if (!matchedReuseFallback) matchedReuseFallback = w;
          if (!usedKeys[k]) {
            usedKeys[k] = true;
            return w;
          }
        }
      }
      // Deterministic exhaustive scan guaranteeing exact preferredType match (preferring genuine targetTier combinations)
      const orderedSlot1 = topSlot1.concat(effectiveSlot1.filter(it => topSlot1.indexOf(it) === -1));
      const orderedPool = tierExactPool.concat(pool.filter(it => tierExactPool.indexOf(it) === -1));
      for (let i = 0; i < orderedSlot1.length; i++) {
        const a = orderedSlot1[i];
        for (let j = 0; j < orderedPool.length; j++) {
          const b = orderedPool[j];
          if (!a || !b || a.id === b.id) continue;
          const k = pairKey(a.id, b.id);
          if (STAR_RECIPES[k]) continue;
          if (typeof ANTI_RECIPES !== "undefined" && ANTI_RECIPES[k]) continue;
          if (typeof EASTER_EGG_RECIPES !== "undefined" && EASTER_EGG_RECIPES[k]) continue;
          const w = craftWeapon(a.id, b.id, null);
          if (!w) continue;
          if (!preferredType || getWeaponBattleType(w) === preferredType) {
            if (!matchedReuseFallback) matchedReuseFallback = w;
            if (!usedKeys[k]) {
              usedKeys[k] = true;
              return w;
            }
          }
        }
      }
      if (matchedReuseFallback) {
        usedKeys[matchedReuseFallback.key] = true;
        return matchedReuseFallback;
      }
    }

    // Bosses & special signature encounters use Star Recipes near targetTier
    const starKeys = Object.keys(STAR_RECIPES);
    const candidates = [];
    for (let i = 0; i < starKeys.length; i++) {
      const k = starKeys[i];
      if (usedKeys[k]) continue;
      const parts = k.split("+");
      const a = getItem(parts[0]);
      const b = getItem(parts[1]);
      if (!a || !b) continue;
      const mt = Math.max(a.tier, b.tier);
      const dist = Math.abs(mt - targetTier);
      if (dist <= 1) {
        const w = craftWeapon(parts[0], parts[1], null);
        if (!w) continue;
        const bt = getWeaponBattleType(w);
        const hasHD = (typeof FusionRenderer !== "undefined" && FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(k));
        const weight = (dist === 0 ? 4 : 1) + (hasHD ? 5 : 0) + (bt === preferredType ? 6 : 0);
        candidates.push({ weapon: w, bt: bt, weight: weight });
      }
    }
    if (candidates.length === 0) {
      const fallbackPool = ITEMS.filter(it => it.tier <= Math.max(1, targetTier));
      const a = fallbackPool[Math.floor(Math.random() * fallbackPool.length)] || ITEMS[0];
      const b = fallbackPool[Math.floor(Math.random() * fallbackPool.length)] || ITEMS[1];
      return craftWeapon(a.id, b.id, null);
    }
    candidates.sort((x, y) => y.weight - x.weight);
    const topSlice = candidates.slice(0, Math.min(6, candidates.length));
    const pick = topSlice[Math.floor(Math.random() * topSlice.length)];
    usedKeys[pick.weapon.key] = true;
    return pick.weapon;
  }

  function buildSpecialBoss(spec, tierCap, isGateBoss, usedKeys, opts) {
    const o = opts || {};
    const rawTier = (typeof spec.tier === "number") ? spec.tier : (typeof tierCap === "number" ? tierCap : 0);
    const tCap = clampNum(Math.floor(rawTier), 0, 20);
    const w = pickRivalWeapon(tCap, spec.element || "NEUTRAL", usedKeys, {
      signaturePair: spec.signaturePair,
      mutationId: spec.unlocksMutation || spec.wieldMutation || null
    });
    const bt = spec.element || getWeaponBattleType(w);
    if (w && spec.element) w.battleType = spec.element;
    const wDef = (w && typeof w.defense === "number") ? w.defense : 60;
    const tierPowRef = Math.round(tierHpRef(tCap) * 0.36);
    const wPow = getWeaponCombatPower(w);
    const power = Math.max(28, Math.round((tierPowRef * 0.72 + wPow * 0.28) * (spec.powerMult || 1.08)));
    const hpMult = spec.hpMult || 1.58;
    const maxHp = Math.round(tierHpRef(tCap) * defHpMult(wDef) * hpMult);
    const bossCleared = !!o.bossDefeated;
    const sc = getStageCountForTier(tCap);
    const bossStageIdx = typeof o.stageIdx === "number" ? o.stageIdx : (sc - 1);
    const bossPrize = getStageBasePrize(tCap, bossStageIdx, sc);
    return {
      id: spec.id,
      tierId: "boss",
      tierLabel: spec.isFinalBoss ? "GRAND CHAMP" : ("T" + tCap + " GATE BOSS"),
      tierCls: "tier-gate",
      isGateBoss: !!isGateBoss,
      isFinalBoss: !!spec.isFinalBoss,
      isRoamingBoss: false,
      unlocksTier: isGateBoss ? (spec.unlocksTier || 0) : 0,
      unlocksMutation: spec.unlocksMutation || null,
      wieldMutation: spec.wieldMutation || spec.unlocksMutation || null,
      reqStars: 0,
      noShatter: false,
      bossAlreadyDefeated: bossCleared,
      customerId: spec.customerId,
      name: spec.name,
      taunt: spec.taunt,
      weapon: w,
      battleType: bt,
      power: power,
      tierCap: tCap,
      ladderTier: tCap,
      ladderStage: bossStageIdx,
      rtPowerMult: spec.powerMult || 1.08,
      atkMult: spec.atkMult || 1.30,
      rawWeaponPower: wPow,
      maxHp: maxHp,
      basePrize: bossPrize,
      wager: 0
    };
  }

  function getPersonaTaunt(custId, fallbackArr) {
    if (typeof RivalPersonas !== "undefined" && RivalPersonas.pickLine) {
      return RivalPersonas.pickLine(custId, "preTaunts", fallbackArr ? fallbackArr[0] : "Bring it on!");
    }
    const list = fallbackArr || RIVAL_TAUNTS[custId] || ["Bring it on!"];
    return list[Math.floor(Math.random() * list.length)];
  }

  function createThemedRival(personaId, tierCap) {
    const tc = clampNum(Math.floor(tierCap || 2), 1, 20);
    const p = (typeof RivalPersonas !== "undefined" && RivalPersonas.getPersona)
      ? RivalPersonas.getPersona(personaId || "swimmer")
      : { id: "swimmer", name: "Splashy Stan", title: "POOL CHAMP", signatureCombos: [["banana", "hammock"]] };
    const pair = (typeof RivalPersonas !== "undefined" && RivalPersonas.pickSignaturePair)
      ? RivalPersonas.pickSignaturePair(p.id, tc)
      : ["banana", "hammock"];
    const w = craftWeapon(pair[0], pair[1], null) || craftWeapon("bat", "banana", null);
    const bt = getWeaponBattleType(w);
    const tierPowRef = Math.round(tierHpRef(tc) * 0.36);
    const wPow = getWeaponCombatPower(w);
    const rt = RIVAL_TIERS[1];
    const power = Math.max(28, Math.round((tierPowRef * 0.72 + wPow * 0.28) * 1.02));
    const maxHp = Math.round(tierHpRef(tc) * defHpMult(w ? w.defense : 50) * rt.hpMult);
    const basePrize = CONTENDER_PRIZES[tc] || 36;
    return {
      id: "rv_themed_" + p.id + "_" + tc + "_" + Date.now(),
      tierId: rt.id,
      tierLabel: p.title || "CONTENDER",
      tierCls: rt.cls,
      isThemedRival: true,
      customerId: p.id,
      name: p.name,
      personaTitle: p.title || "",
      taunt: getPersonaTaunt(p.id),
      weapon: w,
      battleType: bt,
      power: power,
      tierCap: tc,
      ladderTier: tc,
      ladderStage: 1,
      rtPowerMult: 1.02,
      atkMult: rt.atkMult,
      rawWeaponPower: wPow,
      maxHp: maxHp,
      basePrize: basePrize,
      wager: 0
    };
  }

  function makeStandardRivalForTier(tierCap, rt, slotIdx, custPool, preferredType, usedKeys, stageCountArg) {
    const sc = Math.max(3, Math.floor(stageCountArg || getStageCountForTier(tierCap)));
    const cust = custPool[slotIdx % custPool.length];
    const targetType = preferredType || TYPE_RING_ORDER[slotIdx % TYPE_RING_ORDER.length];
    const w = pickRivalWeapon(tierCap, targetType, usedKeys, { proceduralOnly: true });
    const bt = getWeaponBattleType(w);
    const tierPowRef = Math.round(tierHpRef(tierCap) * 0.36);
    const wPow = getWeaponCombatPower(w);
    const power = Math.max(24, Math.round((tierPowRef * 0.72 + wPow * 0.28) * rt.powerMult));
    const wDef = (w && typeof w.defense === "number") ? w.defense : 50;
    const maxHp = Math.round(tierHpRef(tierCap) * defHpMult(wDef) * (rt.hpMult || 1));
    const basePrize = getStageBasePrize(tierCap, slotIdx, sc);
    const taunts = RIVAL_TAUNTS[cust.id] || ["Bring it on!"];
    return {
      id: "rv_t" + tierCap + "_s" + slotIdx + "_" + Date.now() + "_" + Math.floor(Math.random() * 999),
      tierId: rt.id,
      tierLabel: rt.label,
      tierCls: rt.cls,
      customerId: cust.id,
      name: cust.name,
      taunt: getPersonaTaunt(cust.id, taunts),
      weapon: w,
      battleType: bt,
      power: power,
      tierCap: tierCap,
      ladderTier: tierCap,
      ladderStage: slotIdx,
      rtPowerMult: rt.powerMult,
      atkMult: rt.atkMult,
      rawWeaponPower: wPow,
      maxHp: maxHp,
      basePrize: basePrize,
      wager: 0
    };
  }

  function stampLadderMeta(rivals, tierCap) {
    for (let i = 0; i < rivals.length; i++) {
      const rv = rivals[i];
      if (!rv) continue;
      rv.ladderTier = tierCap;
      rv.ladderStage = i;
      rv.reqPrevLabel = i === 0 ? "" : (rivals[i - 1] ? rivals[i - 1].tierLabel : "PREVIOUS");
      rv.reqCrafted = 0;
      rv.reqStars = 0;
    }
    return rivals;
  }

  function getPersonaPoolForTier(tierCap, excludeId) {
    const all = (typeof RivalPersonas !== "undefined" && RivalPersonas.PERSONAS)
      ? Object.keys(RivalPersonas.PERSONAS).map(k => RivalPersonas.PERSONAS[k])
      : CUSTOMERS;
    const filtered = all.filter(p => p.id !== excludeId && (!p.tier || p.tier <= Math.max(4, tierCap)));
    const pool = filtered.length >= 3 ? filtered : CUSTOMERS.filter(c => c.id !== excludeId);
    return pool.slice().sort(() => Math.random() - 0.5);
  }

  function getAllowedPoolForTier(tierCap) {
    let pool = tierCap === 1 ? TYPE_RING_ORDER.filter(e => e !== "NEUTRAL") : TYPE_RING_ORDER.slice();
    if (tierCap < 10) pool = pool.filter(e => e !== "ASTRAL" && e !== "CHAOS");
    else if (tierCap < 15) pool = pool.filter(e => e !== "CHAOS");
    return pool;
  }

  function getEntryAllowedElements(loadoutCtx, tierCap) {
    const baseRing = getAllowedPoolForTier(tierCap);
    if (!loadoutCtx) return baseRing.slice();
    const rawWeapons = Array.isArray(loadoutCtx)
      ? loadoutCtx
      : (Array.isArray(loadoutCtx.weapons) ? loadoutCtx.weapons.slice() : []);
    if (loadoutCtx && loadoutCtx.equippedWeapon && rawWeapons.indexOf(loadoutCtx.equippedWeapon) === -1) {
      rawWeapons.push(loadoutCtx.equippedWeapon);
    }
    const explicitEls = (loadoutCtx && Array.isArray(loadoutCtx.elements)) ? loadoutCtx.elements : [];
    const playerWeapons = rawWeapons.filter(Boolean);
    const coveredCycleEls = new Set();

    for (let i = 0; i < playerWeapons.length; i++) {
      const pw = playerWeapons[i];
      const bt = getWeaponBattleType(pw);
      if (bt && bt !== "NEUTRAL") coveredCycleEls.add(bt);
      if (pw.secondaryType && pw.secondaryType !== "NEUTRAL") coveredCycleEls.add(pw.secondaryType);
    }
    for (let j = 0; j < explicitEls.length; j++) {
      const el = explicitEls[j];
      if (el && el !== "NEUTRAL" && TYPE_RING_ORDER.indexOf(el) !== -1) coveredCycleEls.add(el);
    }

    if (playerWeapons.length === 0 && coveredCycleEls.size === 0) {
      return baseRing.slice();
    }

    const rackCap = (loadoutCtx && typeof loadoutCtx.rackCapacity === "number")
      ? loadoutCtx.rackCapacity
      : BASE_RACK_SLOTS;
    const maxSlots = (loadoutCtx && typeof loadoutCtx.maxRackSlots === "number")
      ? loadoutCtx.maxRackSlots
      : MAX_RACK_SLOTS;

    // Exception: if all weapon slots are unlocked and cover every element, allow a normal roll
    if (rackCap >= maxSlots && coveredCycleEls.size >= 5) {
      return baseRing.slice();
    }

    const allowed = baseRing.filter(enemyEl => {
      for (let i = 0; i < playerWeapons.length; i++) {
        const pw = playerWeapons[i];
        const m = (typeof TypeSystem !== "undefined" && TypeSystem.getWeaponAttackMatchup)
          ? TypeSystem.getWeaponAttackMatchup(pw, enemyEl)
          : getTypeMatchup(getWeaponBattleType(pw), enemyEl);
        if (m && m.mult > 1.0) return false;
      }
      const cycleArr = Array.from(coveredCycleEls);
      for (let j = 0; j < cycleArr.length; j++) {
        const m2 = getTypeMatchup(cycleArr[j], enemyEl);
        if (m2 && m2.mult > 1.0) return false;
      }
      return true;
    });

    if (allowed.length > 0) return allowed;
    return tierCap === 1 ? baseRing.slice() : ["NEUTRAL"];
  }

  function shuffleElementsBag(tierCap) {
    return getAllowedPoolForTier(tierCap).sort(() => Math.random() - 0.5);
  }

  function rollTierStageElements(stageCount, bossElement, loadoutCtx, tierCap) {
    const sc = Math.max(3, Math.floor(stageCount || 3));
    const baseRing = getAllowedPoolForTier(tierCap);
    const fallbackEl = tierCap === 1 ? baseRing[0] : "NEUTRAL";
    const els = new Array(sc);
    const bossEl = (tierCap === 1 && bossElement === "NEUTRAL") ? fallbackEl : (bossElement || fallbackEl);
    els[sc - 1] = bossEl;

    const entryPool = getEntryAllowedElements(loadoutCtx, tierCap);
    els[0] = entryPool[Math.floor(Math.random() * entryPool.length)] || fallbackEl;

    let bag = shuffleElementsBag(tierCap);
    for (let i = 1; i < sc - 1; i++) {
      const prevEl = els[i - 1];
      const prev2El = i >= 2 ? els[i - 2] : null;
      const mustAvoidBoss = (i === sc - 2) ? bossEl : null;

      let idx = bag.findIndex(e => e !== prevEl && e !== mustAvoidBoss && e !== prev2El);
      if (idx === -1) {
        idx = bag.findIndex(e => e !== prevEl && e !== mustAvoidBoss);
      }
      if (idx === -1) {
        bag = shuffleElementsBag(tierCap);
        idx = bag.findIndex(e => e !== prevEl && e !== mustAvoidBoss && e !== prev2El);
        if (idx === -1) idx = bag.findIndex(e => e !== prevEl && e !== mustAvoidBoss);
      }
      const picked = idx !== -1 ? bag.splice(idx, 1)[0] : baseRing.find(e => e !== prevEl && e !== mustAvoidBoss);
      els[i] = picked || fallbackEl;
    }
    return els;
  }

  function generateSingleRungRival(tierNum, stage, existingRivals, loadoutCtx) {
    const rawTier = (typeof tierNum === "number" && !isNaN(tierNum)) ? Math.floor(tierNum) : 0;
    const tierCap = clampNum(rawTier, 0, 20);
    const sc = Array.isArray(existingRivals) && existingRivals.length >= 3
      ? existingRivals.length
      : getStageCountForTier(tierCap);
    const gateSpec = TIER_GATE_BOSSES.find(b => b.tier === tierCap) || TIER_GATE_BOSSES[0];
    if (stage >= sc - 1) {
      return buildSpecialBoss(gateSpec, tierCap, true, {}, { stageIdx: sc - 1 });
    }
    const usedKeys = {};
    if (Array.isArray(existingRivals)) {
      existingRivals.forEach((r, idx) => {
        if (idx !== stage && r && r.weapon && r.weapon.key) usedKeys[r.weapon.key] = true;
      });
    }
    const prevEl = (stage > 0 && Array.isArray(existingRivals) && existingRivals[stage - 1])
      ? existingRivals[stage - 1].battleType
      : null;
    const nextEl = (Array.isArray(existingRivals) && existingRivals[stage + 1])
      ? existingRivals[stage + 1].battleType
      : (stage === sc - 2 ? gateSpec.element : null);

    const ringPool = getAllowedPoolForTier(tierCap);
    const basePool = stage === 0 ? getEntryAllowedElements(loadoutCtx, tierCap) : ringPool.slice();
    let validEls = basePool.filter(e => e !== prevEl && e !== nextEl);
    if (validEls.length === 0) {
      validEls = ringPool.filter(e => e !== prevEl && e !== nextEl);
    }
    const fallbackEl = tierCap === 1 ? ringPool[0] : "NEUTRAL";
    const chosenEl = validEls[Math.floor(Math.random() * validEls.length)] || fallbackEl;

    const custPool = getPersonaPoolForTier(tierCap, gateSpec.customerId);
    const rt = getStageArchetype(stage, sc);
    const rv = makeStandardRivalForTier(tierCap, rt, stage, custPool, chosenEl, usedKeys, sc);
    rv.reqPrevLabel = stage === 0 ? "" : (existingRivals && existingRivals[stage - 1] ? existingRivals[stage - 1].tierLabel : "PREVIOUS");
    if (stage === 0) {
      const hasLoadout = !!(loadoutCtx && ((Array.isArray(loadoutCtx.weapons) && loadoutCtx.weapons.length > 0) || loadoutCtx.equippedWeapon || (Array.isArray(loadoutCtx.elements) && loadoutCtx.elements.length > 0)));
      rv._entryGuardedWithLoadout = hasLoadout;
    }
    return rv;
  }

  function generateRivals(arenaTier, unlockedTiersArr, unlockedMutsArr, tierProg, loadoutCtx) {
    void unlockedTiersArr;
    void unlockedMutsArr;
    const rawTier = (typeof arenaTier === "number" && !isNaN(arenaTier)) ? Math.floor(arenaTier) : 0;
    const tierCap = clampNum(rawTier, 0, 20);
    const sc = getStageCountForTier(tierCap);
    const gateSpec = TIER_GATE_BOSSES.find(b => b.tier === tierCap) || TIER_GATE_BOSSES[0];
    const custPool = getPersonaPoolForTier(tierCap, gateSpec.customerId);
    const stageElements = rollTierStageElements(sc, gateSpec.element, loadoutCtx, tierCap);
    const usedKeys = {};
    const rivals = [];
    const hasLoadout = !!(loadoutCtx && ((Array.isArray(loadoutCtx) && loadoutCtx.length > 0) || (Array.isArray(loadoutCtx.weapons) && loadoutCtx.weapons.length > 0) || loadoutCtx.equippedWeapon || (Array.isArray(loadoutCtx.elements) && loadoutCtx.elements.length > 0)));

    for (let i = 0; i < sc - 1; i++) {
      const rt = getStageArchetype(i, sc);
      const rv = makeStandardRivalForTier(tierCap, rt, i, custPool, stageElements[i], usedKeys, sc);
      if (i === 0) rv._entryGuardedWithLoadout = hasLoadout;
      rivals.push(rv);
    }

    // Final Stage (sc - 1): Tier Gate Boss
    rivals.push(buildSpecialBoss(gateSpec, tierCap, true, usedKeys, {
      bossDefeated: !!(tierProg && tierProg.bossDefeated),
      stageIdx: sc - 1
    }));

    return stampLadderMeta(rivals, tierCap);
  }

  /* ==========================================================================
     INTERACTIVE WAIT-ATB CLASH ARENA (QTE Dodge/Parry + Permanent Mut Burn)
     ========================================================================== */
  const CW = 400;
  let CH = 380;
  const ARENA_PX = 98;
  const ARENA_RX = CW - 98;
  let ARENA_WPN_SZ = 160;
  let ARENA_WPN_Y = 216;
  let ARENA_CHAR_SZ = 148;
  let ARENA_CHAR_Y = 390;
  let ARENA_IS_TALL = false;
  let ARENA_FLOOR_Y = 264;
  let ARENA_SHADOW_Y = 294;
  let ARENA_STATUS_Y = 342;
  let ARENA_TOP_HUD_BOTTOM_Y = 18;
  let ARENA_PORTRAIT_SZ = 78;

  let domCache = {};
  let canvasMetrics = (typeof WeakMap !== "undefined") ? new WeakMap() : null;
  let arenaStageDirty = true;
  let resizeObserver = null;
  let resizeHandler = null;
  let visHandler = null;

  function getCachedEl(id) {
    if (typeof document === "undefined") return null;
    const cached = domCache[id];
    if (cached && cached.isConnected !== false) return cached;
    const el = document.getElementById(id);
    if (el) domCache[id] = el;
    return el;
  }

  function getCachedCtx(canvasId, ctxKey) {
    const canvas = getCachedEl(canvasId);
    if (!canvas) return null;
    if (!domCache[ctxKey] || domCache[ctxKey].canvas !== canvas) {
      domCache[ctxKey] = canvas.getContext("2d");
    }
    return domCache[ctxKey];
  }

  function markCanvasLayoutDirty() {
    arenaStageDirty = true;
    canvasMetrics = (typeof WeakMap !== "undefined") ? new WeakMap() : null;
  }

  function bindCombatDOM() {
    domCache = {};
    [
      "battleCanvas", "turnRaceCanvas", "critGaugeCanvas", "minigameCanvas",
      "bPlayerHpBar", "bRivalHpBar", "bPlayerHpTrail", "bRivalHpTrail",
      "bPlayerHpTxt", "bRivalHpTxt", "bPlayerPortrait", "bRivalPortrait",
      "qteBarFill", "minigameTimerFill", "minigameTitle",
      "battleModalBox", "battleLiveChrome", "battleHpRow", "critBarSection", "qteDeck",
      "minigameDeck", "battleResultBox", "unlockStepBox"
    ].forEach(getCachedEl);
    getCachedCtx("battleCanvas", "__battleCtx");
    getCachedCtx("turnRaceCanvas", "__turnRaceCtx");
    getCachedCtx("critGaugeCanvas", "__critGaugeCtx");
    getCachedCtx("minigameCanvas", "__minigameCtx");
    markCanvasLayoutDirty();
  }

  function syncArenaStageSize(canvas) {
    if (!canvas || typeof window === "undefined") return;
    if (!arenaStageDirty) return;
    const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
    const hasRealRect = !!(rect && rect.width > 40 && rect.height > 40);
    const rw = hasRealRect ? rect.width : CW;
    const rh = hasRealRect ? rect.height : 640;
    CH = Math.max(185, Math.min(780, Math.round(CW * (rh / rw))));
    ARENA_IS_TALL = CH >= 450;
    if (ARENA_IS_TALL) {
      const tt = Math.max(0, Math.min(1, (CH - 460) / 280));
      ARENA_PORTRAIT_SZ = 78;
      // Option B Hero Weapon Focus: oversized floating weapon showcase + smaller grounded avatars whose feet slightly dip (~10-12px) into the translucent bottom cockpit top lip
      ARENA_WPN_SZ = Math.round(152 + tt * 30);
      ARENA_CHAR_SZ = Math.round(100 + tt * 18);
      ARENA_SHADOW_Y = Math.round(CH - (175 + tt * 8));
      ARENA_CHAR_Y = Math.round(ARENA_SHADOW_Y - ARENA_CHAR_SZ * 0.36);
      ARENA_FLOOR_Y = Math.round(ARENA_CHAR_Y + ARENA_CHAR_SZ * 0.24);
      ARENA_STATUS_Y = Math.round(ARENA_SHADOW_Y - 19);
      if (hasRealRect) {
        const hpRowEl = getCachedEl("battleHpRow") || getCachedEl("battleLiveChrome");
        const hpRect = (hpRowEl && hpRowEl.getBoundingClientRect) ? hpRowEl.getBoundingClientRect() : null;
        if (hpRect && hpRect.bottom > rect.top && hpRect.height < rh * 0.45) {
          ARENA_TOP_HUD_BOTTOM_Y = Math.round(((hpRect.bottom - rect.top) / rh) * CH);
        } else {
          ARENA_TOP_HUD_BOTTOM_Y = Math.round(CH * 0.10);
        }
      } else {
        ARENA_TOP_HUD_BOTTOM_Y = Math.round(CH * 0.10);
      }
      const stageTopY = ARENA_TOP_HUD_BOTTOM_Y + 46;
      const headTopY = ARENA_SHADOW_Y - ARENA_CHAR_SZ * 1.16;
      ARENA_WPN_Y = Math.round(Math.max(CH * 0.33, stageTopY + (headTopY - stageTopY) * 0.48));
    } else {
      const t = Math.max(0, Math.min(1, (CH - 200) / 190));
      ARENA_PORTRAIT_SZ = CH < 240 ? 58 : 78;
      ARENA_WPN_SZ = Math.round(112 + t * 52);
      ARENA_WPN_Y = Math.round(Math.max(114, CH * 0.56));
      ARENA_CHAR_SZ = ARENA_PORTRAIT_SZ;
      ARENA_CHAR_Y = Math.round(8 + ARENA_PORTRAIT_SZ / 2);
      ARENA_FLOOR_Y = Math.round(ARENA_WPN_Y + ARENA_WPN_SZ * 0.30);
      ARENA_SHADOW_Y = Math.min(CH - 18, Math.round(ARENA_WPN_Y + ARENA_WPN_SZ * 0.46));
      ARENA_STATUS_Y = Math.min(CH - 10, ARENA_SHADOW_Y + 26);
      ARENA_TOP_HUD_BOTTOM_Y = 10;
    }
    if (hasRealRect) arenaStageDirty = false;
  }
  const PARRY_W = 280;
  const PARRY_H = 280;
  const COUNTER_W = 320;
  const COUNTER_H = 230;
  // Dormant rhythm-timing mode preserved for future/optional variants; default false = match button order before timer expires
  let COUNTER_RHYTHM_MODE = false;
  function setCounterRhythmMode(enabled) { COUNTER_RHYTHM_MODE = !!enabled; }
  function isCounterRhythmMode() { return COUNTER_RHYTHM_MODE; }
  const BRACE_W = 280;
  const BRACE_H = 280;
  const BRACE_MAX_HITS = 5;
  const BRACE_PCT_PER_HIT = 8;
  const BRACE_ARC_DEGS = [42, 35, 29, 24, 20];
  const BRACE_SPEEDS = [3.05, 3.45, 3.90, 4.35, 4.85];
  const COUNTER_FREQS = [330, 392, 440, 523.25, 587.33, 659.25];
  const RACE_W = 360;
  const RACE_H = 36;
  let active = false;
  let paused = false;
  let rafId = null;
  let keyHandler = null;
  let minigameBindings = null;
  let session = null;

  function getParryNodePos(idx) {
    const r = Math.floor(idx / 3);
    const c = idx % 3;
    return { x: 68 + c * 72, y: 68 + r * 72, id: idx };
  }

  function areKingNeighbors(a, b) {
    if (a === b || a < 0 || b < 0 || a > 8 || b > 8) return false;
    const ra = Math.floor(a / 3), ca = a % 3;
    const rb = Math.floor(b / 3), cb = b % 3;
    return Math.abs(ra - rb) <= 1 && Math.abs(ca - cb) <= 1;
  }

  function getEncTier() {
    if (!session || !session.rival) return 1;
    return clampNum(Math.floor(session.rival.ladderTier || session.rival.tierCap || 1), 1, 20);
  }

  function isBossEncounter() {
    if (!session || !session.rival) return false;
    const rv = session.rival;
    return !!(rv.isGateBoss || rv.isRoamingBoss || rv.tierId === "boss");
  }

  function hasWeaponTrait(w, traitId) {
    return !!(w && Array.isArray(w.traits) && w.traits.indexOf(traitId) !== -1);
  }

  function getRivalTraitPotency() {
    if (!session || !session.rival) return 0;
    return session.rival.tierId === "rookie" ? 0 : 0.5;
  }

  function getBraceDefBonusMaxPct() {
    const def = (session && session.playerWeapon && typeof session.playerWeapon.defense === "number")
      ? clampNum(session.playerWeapon.defense, 10, 100)
      : 50;
    return ((def - 10) / 90) * 8;
  }

  function getBraceDefArcBonusDeg() {
    const def = (session && session.playerWeapon && typeof session.playerWeapon.defense === "number")
      ? clampNum(session.playerWeapon.defense, 10, 100)
      : 50;
    return ((def - 10) / 90) * 4;
  }

  function generateParryPattern(len, tier) {
    const targetLen = Math.max(3, Math.min(7, len || 4));
    const t = clampNum(Math.floor(typeof tier === "number" ? tier : getEncTier()), 0, 20);
    const neededJumps = t >= 15 ? 2 : (t >= 5 ? 1 : 0);
    for (let attempt = 0; attempt < 60; attempt++) {
      const path = [Math.floor(Math.random() * 9)];
      const used = {};
      used[path[0]] = true;
      let jumps = 0;
      while (path.length < targetLen) {
        const cur = path[path.length - 1];
        const adj = [];
        const far = [];
        for (let n = 0; n < 9; n++) {
          if (used[n]) continue;
          if (areKingNeighbors(cur, n)) adj.push(n);
          else far.push(n);
        }
        const remainingSteps = targetLen - path.length;
        const mustJump = jumps < neededJumps && far.length > 0 && (remainingSteps <= (neededJumps - jumps) || Math.random() < 0.45);
        const pool = mustJump ? far : (adj.length ? adj : far);
        if (!pool.length) break;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        if (!areKingNeighbors(cur, pick)) jumps++;
        path.push(pick);
        used[pick] = true;
      }
      if (path.length === targetLen && jumps >= Math.min(neededJumps, targetLen - 1)) return path;
    }
    return (neededJumps >= 2 ? [0, 8, 2, 6, 4, 1, 7] : (neededJumps === 1 ? [0, 8, 5, 4, 1, 2, 3] : [0, 1, 4, 5, 8, 7, 6])).slice(0, targetLen);
  }

  function generateCounterSequence(len) {
    const targetLen = Math.max(3, Math.min(6, len || 3));
    const pads = [];
    let guard = 0;
    while (pads.length < targetLen && guard < 400) {
      guard++;
      const x = 58 + Math.random() * (COUNTER_W - 116);
      const y = 88 + Math.random() * (COUNTER_H - 134);
      let ok = true;
      for (let i = 0; i < pads.length; i++) {
        const dx = pads[i].x - x;
        const dy = pads[i].y - y;
        if (Math.hypot(dx, dy) < 62) { ok = false; break; }
      }
      if (ok) pads.push({ id: pads.length, x: Math.round(x), y: Math.round(y), freq: COUNTER_FREQS[pads.length % COUNTER_FREQS.length] });
    }
    // Fallback 3x2 grid inside ui_counter_frame inner safe window, shuffled with Fisher-Yates
    if (pads.length < targetLen) {
      pads.length = 0;
      const fallbackPts = [[80, 102], [160, 102], [240, 102], [80, 174], [160, 174], [240, 174]];
      for (let i = fallbackPts.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = fallbackPts[i];
        fallbackPts[i] = fallbackPts[j];
        fallbackPts[j] = tmp;
      }
      for (let i = 0; i < targetLen; i++) {
        pads.push({ id: i, x: fallbackPts[i][0], y: fallbackPts[i][1], freq: COUNTER_FREQS[i % COUNTER_FREQS.length] });
      }
    }
    const intervals = [0.38, 0.46, 0.54, 0.64];
    const cueTimes = [];
    let t = 0.28;
    for (let i = 0; i < targetLen; i++) {
      cueTimes.push(+t.toFixed(3));
      if (i < targetLen - 1) {
        t += intervals[Math.floor(Math.random() * intervals.length)];
      }
    }
    return {
      pads: pads,
      cueTimes: cueTimes,
      watchDur: +(t + 0.36).toFixed(3),
      replayDur: +(t - 0.28 + 0.55).toFixed(3)
    };
  }

  function distPointToSeg(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
    const u = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + u * dx), py - (y1 + u * dy));
  }

  function getParryPatternLength() {
    if (!session) return 4;
    const rv = session.rival;
    const isBoss = isBossEncounter();
    const enraged = isBoss && (session.rivalHp / Math.max(1, session.rivalMaxHp) <= 0.50);
    const highStreak = (session.playerWeapon && (session.playerWeapon.wins || 0) >= 3);
    if (enraged || (isBoss && highStreak)) return 7;
    if (isBoss || rv.tierId === "highroller" || rv.isThemedRival) return 6;
    if (rv.tierId === "contender") return 5;
    return 4;
  }

  function getCounterPatternLength() {
    if (!session) return 3;
    const rv = session.rival;
    const isBoss = isBossEncounter();
    const enraged = isBoss && (session.rivalHp / Math.max(1, session.rivalMaxHp) <= 0.50);
    const highStreak = (session.playerWeapon && (session.playerWeapon.wins || 0) >= 3);
    if (enraged || (isBoss && highStreak)) return 6;
    if (isBoss || rv.tierId === "highroller" || rv.isThemedRival) return 5;
    if (rv.tierId === "contender") return 4;
    return 3;
  }

  function getCurrentStock(kind) {
    if (!session) return 0;
    if (typeof session.getStock === "function") {
      try {
        const s = session.getStock();
        if (kind === "brace") return s.brace || 0;
        return kind === "parry" ? (s.parry || 0) : (s.counter || 0);
      } catch (_) {}
    }
    if (kind === "brace") return session.localBraceStock || 0;
    return kind === "parry" ? (session.localParryStock || 0) : (session.localCounterStock || 0);
  }

  function setPaused(flag) {
    paused = !!flag;
    if (paused) {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      if (session && active) drawArenaFrame();
    } else if (session && active) {
      session.lastTs = 0;
      const isHidden = typeof document !== "undefined" && document.hidden;
      if (!isHidden && !rafId) {
        rafId = requestAnimationFrame(loop);
      }
    }
  }

  function debugGetMinigameState() {
    if (!session) return null;
    const mg = session.minigame;
    if (!mg) {
      const cw = session.activeCritWindow || null;
      return {
        phase: session.phase,
        paused: paused,
        playerHp: session.playerHp,
        playerMaxHp: session.playerMaxHp,
        rivalHp: session.rivalHp,
        rivalMaxHp: session.rivalMaxHp,
        critStreak: session.critStreak || 0,
        hyperKoActive: !!session.hyperKoActive,
        markerPos: session.markerPos,
        zoneCenter: session.zoneCenter,
        goldWidth: cw ? cw.goldWidth : 0.07,
        greenWidth: cw ? cw.greenWidth : 0.25,
        playerMutCharges: session.playerMutCharges || 0,
        braceUsesLeft: session.braceUsesLeft,
        parryUsesLeft: session.parryUsesLeft,
        counterUsesLeft: session.counterUsesLeft
      };
    }
    if (mg.kind === "brace") {
      return {
        phase: session.phase,
        paused: paused,
        kind: mg.kind,
        phaseTime: session.phaseTime,
        phaseGuardSec: session.phaseGuardSec || 0,
        hits: mg.hits || 0,
        maxHits: mg.maxHits || BRACE_MAX_HITS,
        travel: mg.travel || 0,
        targetDist: mg.targetDist || 0,
        halfArc: mg.halfArc || 0,
        dir: mg.dir || 1,
        ending: !!mg.ending,
        logicalW: BRACE_W,
        logicalH: BRACE_H
      };
    }
    return {
      phase: session.phase,
      paused: paused,
      kind: mg.kind,
      phaseTime: session.phaseTime,
      target: mg.target ? mg.target.slice() : null,
      playerPath: mg.playerPath ? mg.playerPath.slice() : null,
      nodes: mg.kind === "parry" ? [0, 1, 2, 3, 4, 5, 6, 7, 8].map(getParryNodePos) : null,
      pads: mg.pads ? mg.pads.map(p => ({ id: p.id, x: p.x, y: p.y })) : null,
      cueTimes: mg.cueTimes ? mg.cueTimes.slice() : null,
      leadInDur: mg.leadInDur || 0,
      tapIndex: mg.tapIndex || 0,
      inputDur: mg.inputDur || 0,
      watchDur: mg.watchDur || 0,
      logicalW: mg.kind === "counter" ? COUNTER_W : PARRY_W,
      logicalH: mg.kind === "counter" ? COUNTER_H : PARRY_H
    };
  }

  function syncHiDPICanvas(canvas, ctx, logicalW, logicalH) {
    if (!canvas || !ctx) return 1;
    if (canvasMetrics) {
      const m = canvasMetrics.get(canvas);
      if (m && m.logicalW === logicalW && m.logicalH === logicalH && m.bw > 0) {
        if (canvas.width !== m.bw || canvas.height !== m.bh) {
          canvas.width = m.bw;
          canvas.height = m.bh;
        }
        ctx.setTransform(m.bw / logicalW, 0, 0, m.bh / logicalH, 0, 0);
        return m.scale;
      }
    }
    const dpr = Math.min(3, Math.max(1, (typeof window !== "undefined" && window.devicePixelRatio) ? window.devicePixelRatio : 1));
    const rawCssW = canvas.clientWidth || 0;
    const cssW = rawCssW > 0 ? rawCssW : logicalW;
    const scale = Math.min(2.25, Math.max(dpr, (cssW * dpr) / logicalW));
    const bw = Math.round(logicalW * scale);
    const bh = Math.round(logicalH * scale);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    ctx.setTransform(bw / logicalW, 0, 0, bh / logicalH, 0, 0);
    if (canvasMetrics && rawCssW > 0) {
      canvasMetrics.set(canvas, { logicalW, logicalH, bw, bh, scale });
    }
    return scale;
  }

  function setCritZones(center, greenWidth, goldWidth) {
    if (session) {
      session.critZone = {
        center: center,
        greenWidth: greenWidth,
        goldWidth: goldWidth
      };
    }
    drawCritGauge();
  }

  function spawnCritGaugeSpark(pos01, grade, color) {
    if (!session) return;
    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    if (reduced) {
      session.critSpark = null;
      return;
    }
    const hasCritTrim = !!((typeof SpriteEngine !== "undefined" && SpriteEngine.getUIArtImage) ? SpriteEngine.getUIArtImage("crit_gauge_trim") : null);
    const padX = hasCritTrim ? 66 : 18;
    const trackW = 360 - padX * 2;
    const sx = padX + Math.max(0, Math.min(1, pos01)) * trackW;
    const sy = hasCritTrim ? 25.5 : 26;
    const count = grade === "CRIT" ? 18 : 10;
    const parts = [];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = (grade === "CRIT" ? 145 : 95) * (0.45 + Math.random() * 0.8);
      parts.push({
        x: sx,
        y: sy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        size: grade === "CRIT" ? (2.2 + Math.random() * 2.4) : (1.8 + Math.random() * 1.8),
        color: i % 3 === 0 ? "#ffffff" : color
      });
    }
    session.critSpark = {
      x: sx,
      y: sy,
      color: color,
      grade: grade,
      t: 0,
      dur: grade === "CRIT" ? 0.36 : 0.24,
      particles: parts
    };
  }

  function drawCritGauge() {
    if (typeof document === "undefined") return;
    const canvas = getCachedEl("critGaugeCanvas");
    if (!canvas) return;
    const ctx = getCachedCtx("critGaugeCanvas", "__critGaugeCtx");
    if (!ctx) return;

    const W = 360;
    const H = 52;
    syncHiDPICanvas(canvas, ctx, W, H);
    ctx.clearRect(0, 0, W, H);

    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    const cz = (session && session.critZone)
      ? session.critZone
      : { center: 0.5, greenWidth: 0.34, goldWidth: 0.1 };

    // 1. Forged gunmetal-iron housing with beveled metallic frame (uses Wave 4A HD trim when loaded)
    const critTrimImg = (typeof SpriteEngine !== "undefined" && SpriteEngine.getUIArtImage)
      ? SpriteEngine.getUIArtImage("crit_gauge_trim")
      : null;
    if (critTrimImg) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(critTrimImg, 0, 1, W, H - 2);
      ctx.restore();
    } else {
    const frameGrad = ctx.createLinearGradient(0, 3, 0, H - 3);
    frameGrad.addColorStop(0, "#4c546b");
    frameGrad.addColorStop(0.24, "#313649");
    frameGrad.addColorStop(0.76, "#212534");
    frameGrad.addColorStop(1, "#141621");
    ctx.fillStyle = frameGrad;
    ctx.beginPath();
    ctx.roundRect(1.5, 4, W - 3, H - 8, 10);
    ctx.fill();

    // Top inner metallic bevel highlight
    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(3, 5.5, W - 6, H - 11, 8.5);
    ctx.stroke();

    // Bold dark plum-black ink outer border
    ctx.strokeStyle = "#120d1d";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(1.5, 4, W - 3, H - 8, 10);
    ctx.stroke();

    // Corner brass/iron rivets
    const rivets = [
      [9.5, 11.5], [W - 9.5, 11.5],
      [9.5, H - 11.5], [W - 9.5, H - 11.5]
    ];
    for (let i = 0; i < rivets.length; i++) {
      const rx = rivets[i][0];
      const ry = rivets[i][1];
      ctx.fillStyle = "#120d1d";
      ctx.beginPath();
      ctx.arc(rx, ry, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c9a456";
      ctx.beginPath();
      ctx.arc(rx, ry, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff2c6";
      ctx.beginPath();
      ctx.arc(rx - 0.5, ry - 0.5, 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    }

    // 2. Recessed dark track channel (aligned directly to crit_gauge_trim inner window x=132..588, y=36..58 @ 720x96 -> 66..294, 19..32 @ 360x52)
    const padX = critTrimImg ? 66 : 18;
    const trackX = padX;
    const trackY = critTrimImg ? 19 : 14;
    const trackW = W - padX * 2;
    const trackH = critTrimImg ? 13 : 24;
    const trackRad = critTrimImg ? 4 : 6;

    const chanGrad = ctx.createLinearGradient(0, trackY, 0, trackY + trackH);
    chanGrad.addColorStop(0, "#0b0812");
    chanGrad.addColorStop(0.55, "#171224");
    chanGrad.addColorStop(1, "#1e1930");
    ctx.fillStyle = chanGrad;
    ctx.beginPath();
    ctx.roundRect(trackX, trackY, trackW, trackH, trackRad);
    ctx.fill();

    // Tick notches (0%, 25%, 50%, 75%, 100%)
    ctx.strokeStyle = "rgba(180, 192, 224, 0.25)";
    ctx.lineWidth = 1;
    for (let t = 0; t <= 4; t++) {
      const tx = trackX + (trackW * t) / 4;
      ctx.beginPath();
      ctx.moveTo(tx, trackY + 2);
      ctx.lineTo(tx, trackY + 5);
      ctx.moveTo(tx, trackY + trackH - 5);
      ctx.lineTo(tx, trackY + trackH - 2);
      ctx.stroke();
    }

    // 3. Emerald HIT zone & Molten-gold CRIT sweet-spot clipped to channel
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(trackX, trackY, trackW, trackH, trackRad);
    ctx.clip();

    const gStart = Math.max(0, cz.center - cz.greenWidth / 2);
    const gEnd = Math.min(1, cz.center + cz.greenWidth / 2);
    if (gEnd > gStart) {
      const gx = trackX + gStart * trackW;
      const gw = (gEnd - gStart) * trackW;
      const gGrad = ctx.createLinearGradient(0, trackY, 0, trackY + trackH);
      gGrad.addColorStop(0, "#83f5a2");
      gGrad.addColorStop(0.45, "#3cd070");
      gGrad.addColorStop(1, "#1b8944");
      ctx.fillStyle = gGrad;
      ctx.fillRect(gx, trackY, gw, trackH);

      // Subtle glossy upper sheen
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      ctx.fillRect(gx, trackY + 1.5, gw, 5);

      ctx.strokeStyle = "rgba(18, 13, 29, 0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gx, trackY); ctx.lineTo(gx, trackY + trackH);
      ctx.moveTo(gx + gw, trackY); ctx.lineTo(gx + gw, trackY + trackH);
      ctx.stroke();
    }

    const cStart = Math.max(0, cz.center - cz.goldWidth / 2);
    const cEnd = Math.min(1, cz.center + cz.goldWidth / 2);
    if (cEnd > cStart) {
      const cx0 = trackX + cStart * trackW;
      const cw0 = (cEnd - cStart) * trackW;

      // Subtle molten outer glow
      ctx.fillStyle = "rgba(255, 212, 71, 0.34)";
      ctx.fillRect(cx0 - 3, trackY, cw0 + 6, trackH);

      const goldGrad = ctx.createLinearGradient(0, trackY, 0, trackY + trackH);
      goldGrad.addColorStop(0, "#fff8b8");
      goldGrad.addColorStop(0.38, "#ffd447");
      goldGrad.addColorStop(0.85, "#f09918");
      goldGrad.addColorStop(1, "#c86c08");
      ctx.fillStyle = goldGrad;
      ctx.fillRect(cx0, trackY, cw0, trackH);

      ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
      ctx.fillRect(cx0, trackY + 1.5, cw0, 5.5);

      ctx.strokeStyle = "rgba(120, 62, 4, 0.72)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx0, trackY); ctx.lineTo(cx0, trackY + trackH);
      ctx.moveTo(cx0 + cw0, trackY); ctx.lineTo(cx0 + cw0, trackY + trackH);
      ctx.stroke();
    }
    ctx.restore();

    // Recessed channel border
    ctx.strokeStyle = "#08060e";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(trackX, trackY, trackW, trackH, trackRad);
    ctx.stroke();

    // Top & bottom colorblind-safe diamond notches over the sweet-spot center
    const sweetX = trackX + Math.max(0, Math.min(1, cz.center)) * trackW;
    const drawNotchDiamond = function (dx, dy) {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.beginPath();
      ctx.moveTo(0, -4.5);
      ctx.lineTo(4.5, 0);
      ctx.lineTo(0, 4.5);
      ctx.lineTo(-4.5, 0);
      ctx.closePath();
      ctx.fillStyle = "#ffd447";
      ctx.fill();
      ctx.strokeStyle = "#120d1d";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    };
    drawNotchDiamond(sweetX, trackY - 1);
    drawNotchDiamond(sweetX, trackY + trackH + 1);

    // 4. Sweeping hammered-diamond striker needle
    const showNeedle = !!(session && (session.phase === "READY_STRIKE" || session.phase === "PLAYER_ANIM"));
    if (showNeedle) {
      const pos = Math.max(0, Math.min(1, session.markerPos));
      const nx = trackX + pos * trackW;
      const cy = trackY + trackH / 2;

      if (!reduced && session.phase === "READY_STRIKE") {
        const dir = session.markerDir >= 0 ? 1 : -1;
        const tailX = nx - dir * 18;
        const trailGrad = ctx.createLinearGradient(tailX, cy, nx, cy);
        trailGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
        trailGrad.addColorStop(1, "rgba(255, 245, 200, 0.42)");
        ctx.fillStyle = trailGrad;
        const minX = Math.min(tailX, nx);
        const maxX = Math.max(tailX, nx);
        ctx.fillRect(Math.max(trackX, minX), trackY + 3, Math.max(0, Math.min(trackX + trackW, maxX) - Math.max(trackX, minX)), trackH - 6);
      }

      ctx.save();
      ctx.translate(nx, cy);
      const strikerImg = getCombatUIArtImage("striker");
      if (strikerImg) {
        const drawH = critTrimImg ? 28 : 34;
        const drawW = critTrimImg ? 12 : 14;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(strikerImg, -drawW / 2, -drawH / 2, drawW, drawH);
      } else {
        // Fallback Canvas 2D hammered-diamond striker needle
        const nHalfH = critTrimImg ? 15 : 21;
        const nHalfW = critTrimImg ? 5.5 : 6.5;
        ctx.beginPath();
        ctx.moveTo(0, -nHalfH);
        ctx.lineTo(nHalfW, 0);
        ctx.lineTo(0, nHalfH);
        ctx.lineTo(-nHalfW, 0);
        ctx.closePath();
        const needleGrad = ctx.createLinearGradient(-nHalfW, -nHalfH, nHalfW, nHalfH);
        needleGrad.addColorStop(0, "#ffffff");
        needleGrad.addColorStop(0.5, "#eef4ff");
        needleGrad.addColorStop(1, "#9fb0d4");
        ctx.fillStyle = needleGrad;
        ctx.fill();
        ctx.strokeStyle = "#120d1d";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Inner hammered metallic ridge
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(0, -(nHalfH - 5));
        ctx.lineTo(0, (nHalfH - 5));
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Impact spark burst particles
    if (!reduced && session && session.critSpark && session.critSpark.t < session.critSpark.dur) {
      const sp = session.critSpark;
      const p01 = Math.max(0, Math.min(1, sp.t / sp.dur));
      const alpha = 1 - p01;
      ctx.save();
      ctx.globalAlpha = alpha * 0.75;
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = 2.2 * (1 - p01 * 0.5);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 5 + p01 * (sp.grade === "CRIT" ? 22 : 14), 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = alpha;
      for (let i = 0; i < sp.particles.length; i++) {
        const pt = sp.particles[i];
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (1 - p01 * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Reusable per-weapon silhouette cache for crisp hit-flashes without redrawing weapons twice per frame
  const _silCache = {};
  function getWeaponSilhouette(weaponObj) {
    const hdNow = !!(typeof FusionRenderer !== "undefined" && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(weaponObj));
    const key = (weaponObj && (weaponObj.key || weaponObj.uid || weaponObj.name) || "w") + (hdNow ? "_hd" : "_px");
    if (_silCache[key]) return _silCache[key];
    if (typeof document === "undefined") return null;
    const dim = 160;
    const c = document.createElement("canvas");
    c.width = dim;
    c.height = dim;
    const sctx = c.getContext("2d");
    if (!sctx) return null;
    FusionRenderer.drawAnimatedWeapon(sctx, weaponObj, 0, 0, dim, 0);
    sctx.globalCompositeOperation = "source-atop";
    sctx.fillStyle = "#ffffff";
    sctx.fillRect(0, 0, dim, dim);
    sctx.globalCompositeOperation = "source-over";
    _silCache[key] = c;
    return c;
  }
  function drawWeaponWithSilhouetteFlash(ctx, weaponObj, size, tickVal, flashFrames, reduced, fastMotion) {
    if (typeof FusionRenderer === "undefined") return;
    const half = Math.round(size / 2);
    FusionRenderer.drawAnimatedWeapon(ctx, weaponObj, -half, -half, size, tickVal, fastMotion ? { fastMotion: true } : null);
    if (flashFrames > 0) {
      if (reduced) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
        ctx.beginPath(); ctx.arc(0, 0, half * 0.85, 0, Math.PI * 2); ctx.fill();
        return;
      }
      const sil = getWeaponSilhouette(weaponObj);
      if (sil) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.88, 0.35 + flashFrames * 0.16);
        ctx.drawImage(sil, -half, -half, size, size);
        ctx.restore();
      }
    }
  }

  function spawnParticles(cx, cy, color, count, speed) {
    if (!session) return;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (speed || 2.8) * (0.45 + Math.random() * 0.95);
      session.particles.push({
        x: cx, y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.1,
        size: 2.5 + Math.random() * 3.8,
        color: color,
        kind: (i % 3 === 0) ? "streak" : ((i % 3 === 1) ? "orb" : "star"),
        life: 24 + Math.floor(Math.random() * 18),
        maxLife: 42
      });
    }
  }

  function spawnImpactRing(cx, cy, color, maxR, thick) {
    if (!session || !session.rings) return;
    // Retire legacy 2D stroke circle when HD VFX sprites are active (prevents frozen 2D rings during QTE pauses)
    if (typeof SpriteEngine !== "undefined" && SpriteEngine.hasVfxArt && SpriteEngine.hasVfxArt("vfx_hit_star")) {
      return;
    }
    session.rings.push({
      x: cx, y: cy, r: 8,
      maxR: maxR || 54,
      color: color || "#ffca3a",
      thick: thick || 4,
      life: 14,
      maxLife: 14
    });
  }

  const ELEMENT_HIT_VFX = {
    FIRE:     ["vfx_hit_fire_burst", "vfx_hit_fire_flare", "vfx_hit_fire_ring", "vfx_hit_fire_cross"],
    WATER:    ["vfx_hit_water_splash", "vfx_hit_water_wave", "vfx_hit_water_bubbles", "vfx_hit_water_geyser"],
    ELECTRIC: ["vfx_hit_electric_zap", "vfx_hit_electric_arc", "vfx_lightning_bolt", "vfx_spark_burst"],
    METAL:    ["vfx_hit_metal_clang", "vfx_hit_metal_shrapnel", "vfx_hit_metal_cross", "vfx_hit_metal_shock"],
    WOOD:     ["vfx_hit_wood_bonk", "vfx_hit_wood_gust", "vfx_hit_wood_splinter", "vfx_hit_wood_thwack"],
    NEUTRAL:  ["vfx_hit_star", "vfx_hit_neutral_pow", "vfx_hit_neutral_stars", "vfx_hit_neutral_wham"],
    ASTRAL:   ["vfx_hit_astral_nova", "vfx_hit_astral_crescent", "vfx_hit_astral_prism", "vfx_hit_astral_comet"],
    CHAOS:    ["vfx_hit_chaos_splat", "vfx_hit_chaos_rift", "vfx_hit_chaos_swirl", "vfx_hit_chaos_zigzag"]
  };

  const ELEMENT_SLASH_VFX = {
    FIRE: "vfx_slash_fire",
    WATER: "vfx_slash_water",
    ELECTRIC: "vfx_slash_electric",
    ASTRAL: "vfx_slash_astral",
    CHAOS: "vfx_slash_chaos"
  };

  const ELEMENT_BEAM_VFX = {
    FIRE: "vfx_beam_fire",
    ASTRAL: "vfx_beam_astral",
    CHAOS: "vfx_beam_chaos"
  };

  const ELEMENT_CRIT_VFX = {
    ASTRAL: "vfx_crit_astral",
    CHAOS: "vfx_crit_chaos"
  };

  const VFX_KINETIC_PRESETS = {
    vfx_hit_fire_flare:    { scaleMult: 1.08, dy: -10, spin: 0,    rotJitter: 0.06, vy: -14 },
    vfx_hit_fire_ring:     { scaleMult: 1.12, dy: 0,   spin: 1.15, rotJitter: 0.35 },
    vfx_hit_fire_cross:    { scaleMult: 1.12, dy: 0,   spin: 0.25, rotJitter: 0.14 },
    vfx_hit_water_splash:  { scaleMult: 1.08, dy: -4,  spin: 0,    rotJitter: 0.12 },
    vfx_hit_water_wave:    { scaleMult: 1.12, dy: 2,   spin: 0,    rotJitter: 0.05 },
    vfx_hit_water_bubbles: { scaleMult: 1.06, dy: -6,  spin: 0.45, rotJitter: 0.20, vy: -18 },
    vfx_hit_water_geyser:  { scaleMult: 1.14, dy: -8,  spin: 0,    rotJitter: 0.04, vy: -12 },
    vfx_lightning_bolt:    { scaleMult: 1.16, dy: -14, spin: 0,    rotJitter: 0.04 },
    vfx_hit_electric_arc:  { scaleMult: 1.10, dy: 0,   spin: 1.50, rotJitter: 0.40 },
    vfx_spark_burst:       { scaleMult: 1.06, dy: 0,   spin: 0.70, rotJitter: 0.30 },
    vfx_hit_metal_cross:   { scaleMult: 1.14, dy: -2,  spin: 0.22, rotJitter: 0.10 },
    vfx_hit_metal_shock:   { scaleMult: 1.12, dy: 0,   spin: 0.65, rotJitter: 0.20 },
    vfx_hit_wood_gust:     { scaleMult: 1.10, dy: -2,  spin: 1.35, rotJitter: 0.15 },
    vfx_hit_wood_thwack:   { scaleMult: 1.06, dy: 0,   spin: 0,    rotJitter: 0.10 },
    vfx_hit_neutral_pow:   { scaleMult: 1.08, dy: -2,  spin: 0,    rotJitter: 0.08 },
    vfx_hit_neutral_stars: { scaleMult: 1.08, dy: -4,  spin: 0.90, rotJitter: 0.25 },
    vfx_hit_neutral_wham:  { scaleMult: 1.10, dy: -2,  spin: 0.35, rotJitter: 0.20 },
    vfx_hit_astral_nova:   { scaleMult: 1.14, dy: 0,   spin: 0.85, rotJitter: 0.25 },
    vfx_hit_astral_prism:  { scaleMult: 1.10, dy: -2,  spin: 0.50, rotJitter: 0.20 },
    vfx_hit_astral_comet:  { scaleMult: 1.12, dy: -4,  spin: 0,    rotJitter: 0.10 },
    vfx_hit_chaos_rift:    { scaleMult: 1.12, dy: 0,   spin: 0,    rotJitter: 0.18 },
    vfx_hit_chaos_swirl:   { scaleMult: 1.12, dy: 0,   spin: -1.6, rotJitter: 0.35 }
  };

  function hasVfxKey(key) {
    return !!(key && typeof HD_VFX_ART !== "undefined" && HD_VFX_ART && HD_VFX_ART[key]);
  }

  function getSlashVfxKey(element) {
    const el = String(element || "NEUTRAL").toUpperCase();
    const k = ELEMENT_SLASH_VFX[el];
    return (k && hasVfxKey(k)) ? k : "vfx_slash_arc";
  }

  function getBeamVfxKey(element) {
    const el = String(element || "NEUTRAL").toUpperCase();
    const k = ELEMENT_BEAM_VFX[el];
    return (k && hasVfxKey(k)) ? k : "vfx_beam_stream";
  }

  function getCritVfxKey(element) {
    const el = String(element || "NEUTRAL").toUpperCase();
    const k = ELEMENT_CRIT_VFX[el];
    return (k && hasVfxKey(k)) ? k : "vfx_crit_burst";
  }

  function getDropVfxKey(weapon, element) {
    const el = String(element || (weapon && weapon.battleType) || "NEUTRAL").toUpperCase();
    const eff = String((weapon && weapon.effect) || "").toLowerCase();
    const nm = String((weapon && weapon.name) || "").toLowerCase();
    const items = (weapon && Array.isArray(weapon.items)) ? weapon.items.join("+").toLowerCase() : "";
    const sig = items + "|" + nm + "|" + eff;

    if (el === "ELECTRIC" || eff === "zap" || /mjolnir|tesla|battery|volt|lightning/.test(sig)) {
      if (hasVfxKey("vfx_lightning_bolt")) return "vfx_lightning_bolt";
    }
    if (el === "ASTRAL" || el === "CHAOS" || eff === "void" || eff === "laser" || /meteor|planet|orbital|blackhole|portal|cosmic|void|chrono/.test(sig)) {
      if (hasVfxKey("vfx_drop_meteor")) return "vfx_drop_meteor";
    }
    if (el === "FIRE" || eff === "boom" || /bomb|firework|nitro|chili|lava|volcano|toaster|bbq|explod|supernova/.test(sig)) {
      if (hasVfxKey("vfx_drop_bomb")) return "vfx_drop_bomb";
    }
    if (el === "WATER" || eff === "honk" || eff === "slip" || /duck|quack|poultry|chicken|banana|whoopee|plunger|waterballoon|sponge|pool|pot|slime|clone/.test(sig)) {
      if (hasVfxKey("vfx_drop_rubberduck")) return "vfx_drop_rubberduck";
    }
    if (el === "WOOD" || el === "NEUTRAL" || /piano|pillow|cone|pogo|boot|paper|brick|paradox/.test(sig)) {
      const h = typeof hashString === "function" ? hashString(sig) : 0;
      if ((h % 2 === 0) && hasVfxKey("vfx_drop_piano")) return "vfx_drop_piano";
    }
    if (hasVfxKey("vfx_drop_piano") && el === "METAL") {
      const h = typeof hashString === "function" ? hashString(sig) : 1;
      if (h % 3 === 0) return "vfx_drop_piano";
    }
    return "vfx_drop_anvil";
  }

  function pickElementHitVfx(element, weapon, slotTag) {
    const el = String(element || "NEUTRAL").toUpperCase();
    const rawPool = ELEMENT_HIT_VFX[el] || ELEMENT_HIT_VFX.NEUTRAL;
    const pool = rawPool.filter(hasVfxKey);
    if (!pool.length) return "vfx_hit_star";
    if (!session) return pool[0];

    if (!session._vfxMoveDeck) session._vfxMoveDeck = {};
    const deckKey = (slotTag || "p") + ":" + el;
    let deck = session._vfxMoveDeck[deckKey];
    if (!deck || !Array.isArray(deck.order) || deck.idx >= deck.order.length) {
      const prevLast = deck ? deck.lastKey : null;
      const fresh = pool.slice();
      for (let i = fresh.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = fresh[i]; fresh[i] = fresh[j]; fresh[j] = tmp;
      }
      if (prevLast && fresh.length > 1 && fresh[0] === prevLast) {
        const tmp = fresh[0]; fresh[0] = fresh[1]; fresh[1] = tmp;
      }
      deck = { order: fresh, idx: 0, lastKey: prevLast };
      session._vfxMoveDeck[deckKey] = deck;
    }

    const pick = deck.order[deck.idx++];
    deck.lastKey = pick;
    return pick;
  }

  function spawnElementImpactVfx(element, weapon, x, y, opts) {
    if (!session) return null;
    const o = opts || {};
    const el = String(element || "NEUTRAL").toUpperCase();
    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    const flipX = !!o.flipX;

    if (o.isCrit) {
      const critKey = getCritVfxKey(el);
      spawnVfxAnim(critKey, x, y, {
        scale: o.scale != null ? o.scale : 1.30,
        dur: o.dur || 0.46,
        flipX: flipX,
        spin: reduced ? 0 : (el === "ASTRAL" ? 0.45 : (el === "CHAOS" ? -0.55 : 0.25))
      });
      // Layer an elemental accent burst so non-Apex crits also scream their element!
      let accentKey = null;
      if (el === "ELECTRIC" && hasVfxKey("vfx_lightning_bolt")) accentKey = "vfx_lightning_bolt";
      else if (el === "FIRE" && hasVfxKey("vfx_hit_fire_cross")) accentKey = "vfx_hit_fire_cross";
      else if (el !== "ASTRAL" && el !== "CHAOS" && el !== "NEUTRAL") accentKey = pickElementHitVfx(el, weapon, (o.slot || "p") + "_crit");
      if (accentKey) {
        const kp = VFX_KINETIC_PRESETS[accentKey] || {};
        spawnVfxAnim(accentKey, x + (flipX ? -8 : 8), y + (kp.dy || 0) - 4, {
          scale: (o.scale || 1.25) * 0.78 * (kp.scaleMult || 1),
          dur: 0.40,
          flipX: flipX,
          delay: 0.04,
          spin: reduced ? 0 : (kp.spin || 0),
          vy: kp.vy || 0
        });
      }
      return critKey;
    }

    const hitKey = o.forcedKey && hasVfxKey(o.forcedKey)
      ? o.forcedKey
      : pickElementHitVfx(el, weapon, o.slot || "p");
    const kp = VFX_KINETIC_PRESETS[hitKey] || {};
    const baseScale = (o.scale != null ? o.scale : 1.10) * (kp.scaleMult || 1);
    const rotJit = kp.rotJitter != null ? kp.rotJitter : 0.16;
    const rot = reduced ? 0 : ((Math.random() - 0.5) * 2 * rotJit);
    spawnVfxAnim(hitKey, x, y + (kp.dy || 0), {
      scale: baseScale,
      dur: o.dur || 0.38,
      flipX: flipX,
      rot: rot,
      spin: reduced ? 0 : (kp.spin || 0),
      vy: kp.vy || 0
    });

    // Weapon motion & flavor secondary accents (bomb fire-ring burst, drop landing dust, poof cloud)
    if (weapon) {
      const wMotion = weapon.motion || "swing";
      const wEff = String(weapon.effect || "").toLowerCase();
      if (wMotion === "drop") {
        const dropKey = getDropVfxKey(weapon, el);
        if (dropKey === "vfx_drop_bomb" && hitKey !== "vfx_hit_fire_ring" && hasVfxKey("vfx_hit_fire_ring")) {
          spawnVfxAnim("vfx_hit_fire_ring", x, y, { scale: 1.04, dur: 0.42, delay: 0.03, alpha: 0.94, spin: 0.9 });
        }
        if (hasVfxKey("vfx_smoke_puff")) {
          spawnVfxAnim("vfx_smoke_puff", x + (flipX ? 14 : -14), y + 26, {
            scale: 0.78, dur: 0.44, vy: -22, alpha: 0.82, flipX: flipX
          });
        }
      } else if (wEff === "poof" && hasVfxKey("vfx_smoke_puff")) {
        spawnVfxAnim("vfx_smoke_puff", x, y - 6, {
          scale: 0.88, dur: 0.42, vy: -24, alpha: 0.86
        });
      }
    }
    return hitKey;
  }

  function spawnVfxAnim(key, x, y, opts) {
    if (!session || !key) return;
    if (!Array.isArray(session.vfxAnims)) session.vfxAnims = [];
    const o = opts || {};
    let resolvedKey = key;
    let cols = o.cols || 1;
    let rows = o.rows || 1;
    let frames = o.frames || (cols * rows);
    let isSheet = cols * rows > 1;
    if (o.animKey && typeof HD_VFX_ART !== "undefined" && HD_VFX_ART) {
      const variants = [];
      if (HD_VFX_ART[o.animKey]) variants.push(o.animKey);
      for (let vi = 2; vi <= 6; vi++) {
        const vk = o.animKey + "_" + vi;
        if (HD_VFX_ART[vk]) variants.push(vk);
      }
      if (variants.length > 0) {
        let pick = variants[0];
        if (variants.length > 1) {
          const lastUsed = session._lastVfxVariant && session._lastVfxVariant[o.animKey];
          const pool = lastUsed ? variants.filter((v) => v !== lastUsed) : variants;
          pick = pool[Math.floor(Math.random() * pool.length)] || variants[0];
          if (!session._lastVfxVariant) session._lastVfxVariant = {};
          session._lastVfxVariant[o.animKey] = pick;
        }
        resolvedKey = pick;
        cols = o.animCols || 3;
        rows = o.animRows || 2;
        frames = o.animFrames || 6;
        isSheet = true;
      }
    }
    session.vfxAnims.push({
      key: resolvedKey,
      x: x,
      y: y,
      vx: o.vx || 0,
      vy: o.vy || 0,
      scale: o.scale != null ? o.scale : 1,
      dur: Math.max(0.12, o.dur || 0.40),
      t: -(Math.max(0, o.delay || 0)),
      rot: o.rot || 0,
      spin: isSheet ? 0 : (o.spin || 0),
      flipX: !!o.flipX,
      flipY: !!o.flipY,
      alpha: o.alpha != null ? o.alpha : 1,
      cols: cols,
      rows: rows,
      frames: frames
    });
    if (session.vfxAnims.length > 20) session.vfxAnims.shift();
  }

  function getSafePopupCeilingY() {
    if (!ARENA_IS_TALL) return 20;
    const bubbleClear = (session && session.bubble && session.bubble.text) ? 60 : 22;
    return ARENA_TOP_HUD_BOTTOM_Y + bubbleClear;
  }

  function addPopup(x, y, text, color, scale) {
    if (!session) return;
    const minY = getSafePopupCeilingY();
    const clampedX = Math.max(68, Math.min(CW - 68, x + (Math.random() - 0.5) * 14));
    let spawnY = Math.max(minY, y);
    for (let tries = 0; tries < 4; tries++) {
      let clash = false;
      for (let i = 0; i < session.popups.length; i++) {
        const p = session.popups[i];
        if (p.life > 28 && Math.abs(p.x - clampedX) < 88 && Math.abs(p.y - spawnY) < 22) {
          clash = true;
          break;
        }
      }
      if (!clash) break;
      spawnY += 22;
    }
    session.popups.push({
      x: clampedX,
      y: spawnY,
      vx: (Math.random() - 0.5) * 0.34,
      vy: -0.72,
      text: text,
      color: color || "#ffd447",
      scale: scale || 1,
      life: 90,
      maxLife: 90
    });
  }

  const _biomeBgCache = {};
  const BIOME_BG_KEYS = {
    1: "bg_biome_1_scrapyard",
    2: "bg_biome_2_poolside",
    3: "bg_biome_3_arcade",
    4: "bg_biome_4_reactor",
    5: "bg_biome_5_vault"
  };
  const COMBAT_UI_ART_KEYS = {
    strike: "crit_gauge_trim",
    striker: "crit_striker_diamond",
    brace: "ui_brace_frame",
    braceGem: "brace_pip_gem",
    parry: "ui_parry_frame",
    parryIdle: "parry_node_idle",
    parryCue: "parry_node_cue",
    parryActive: "parry_node_active",
    counter: "ui_counter_frame",
    counterIdle: "counter_btn_idle",
    counterCue: "counter_btn_cue",
    counterPressed: "counter_btn_pressed",
    counterDone: "counter_btn_done",
    counterWrong: "counter_btn_wrong",
    raceFrame: "ui_race_track_frame"
  };

  function preloadCombatUIArt() {
    if (typeof SpriteEngine === "undefined" || !SpriteEngine.getUIArtImage) return;
    if (typeof HD_UI_ART === "undefined" || !HD_UI_ART) return;
    Object.keys(COMBAT_UI_ART_KEYS).forEach((k) => {
      const artKey = COMBAT_UI_ART_KEYS[k];
      if (HD_UI_ART[artKey]) {
        SpriteEngine.getUIArtImage(artKey);
      }
    });
  }

  function getCombatUIArtImage(kind) {
    const artKey = COMBAT_UI_ART_KEYS[kind];
    if (!artKey || typeof SpriteEngine === "undefined" || !SpriteEngine.getUIArtImage) return null;
    if (typeof HD_UI_ART === "undefined" || !HD_UI_ART || !HD_UI_ART[artKey]) return null;
    return SpriteEngine.getUIArtImage(artKey);
  }

  function formatTierBgKey(t) {
    const n = Math.max(1, Math.min(20, Math.round(t || 1)));
    return "bg_tier_" + (n < 10 ? "0" + n : "" + n);
  }

  function resolveTierBgKey(tierNum, bgMap) {
    const map = bgMap || (typeof HD_BG_ART !== "undefined" ? HD_BG_ART : null);
    if (!map) return null;
    const t = Math.max(1, Math.min(20, Math.round(tierNum || 1)));
    const exact = formatTierBgKey(t);
    if (map[exact]) return exact;

    const biomeIdx = Math.max(1, Math.min(5, Math.ceil(t / 4)));
    const biomeStart = (biomeIdx - 1) * 4 + 1;
    // Walk down within the current 4-tier biome for a nearest-lower per-tier bg
    for (let k = t - 1; k >= biomeStart; k--) {
      const cand = formatTierBgKey(k);
      if (map[cand]) return cand;
    }
    // Fall back to the curated biome background if present
    const biomeKey = BIOME_BG_KEYS[biomeIdx];
    if (biomeKey && map[biomeKey]) return biomeKey;

    // Walk down remaining lower tiers and biomes cleanly
    for (let k = biomeStart - 1; k >= 1; k--) {
      const cand = formatTierBgKey(k);
      if (map[cand]) return cand;
    }
    for (let b = biomeIdx - 1; b >= 1; b--) {
      const bk = BIOME_BG_KEYS[b];
      if (bk && map[bk]) return bk;
    }
    return map[BIOME_BG_KEYS[1]] ? BIOME_BG_KEYS[1] : null;
  }

  function getTierBgImg(tierNum) {
    if (typeof HD_BG_ART === "undefined" || !HD_BG_ART || typeof Image === "undefined") return null;
    const key = resolveTierBgKey(tierNum, HD_BG_ART);
    if (!key || !HD_BG_ART[key]) return null;
    let img = _biomeBgCache[key];
    if (!img) {
      img = new Image();
      img.src = HD_BG_ART[key];
      _biomeBgCache[key] = img;
    }
    return (img && img.complete && img.naturalWidth > 0) ? img : null;
  }

  function getBiomeBgImg(arenaTier) {
    return getTierBgImg(Math.max(1, Math.min(5, arenaTier || 1)) * 4 - 3);
  }

  const _cutinImgCache = {};
  function getCutinImg(key) {
    if (typeof HD_CUTIN_ART === "undefined" || !HD_CUTIN_ART || !key || typeof Image === "undefined") return null;
    if (!HD_CUTIN_ART[key]) return null;
    let img = _cutinImgCache[key];
    if (!img) {
      img = new Image();
      img.src = HD_CUTIN_ART[key];
      _cutinImgCache[key] = img;
    }
    return (img && img.complete && img.naturalWidth > 0) ? img : null;
  }

  // Full-body Veo 4x2 (8-frame) stage character sprite strips (veo_<charId>_<idle|attack|hit>)
  const _veoCharCache = {};
  function getVeoCharStripImg(key) {
    if (typeof HD_AVATAR_ART === "undefined" || !HD_AVATAR_ART || !key || typeof Image === "undefined") return null;
    if (!HD_AVATAR_ART[key]) return null;
    let img = _veoCharCache[key];
    if (!img) {
      img = new Image();
      img.src = HD_AVATAR_ART[key];
      _veoCharCache[key] = img;
    }
    return (img && img.complete && img.naturalWidth > 0) ? img : null;
  }

  function preloadVeoStageChar(prefix) {
    if (!prefix || typeof HD_AVATAR_ART === "undefined" || !HD_AVATAR_ART) return;
    ["idle", "winning", "duress", "attack", "hit"].forEach((m) => {
      const k = "veo_" + prefix + "_" + m;
      if (HD_AVATAR_ART[k]) getVeoCharStripImg(k);
    });
  }

  function drawVeoStageChar(ctx, prefix, mood, frameIdx, centerX, feetY, drawSz, opts) {
    if (!ctx || !prefix) return false;
    const img = getVeoCharStripImg("veo_" + prefix + "_" + mood) || getVeoCharStripImg("veo_" + prefix + "_idle");
    if (!img) return false;
    const o = opts || {};
    const reduced = !!o.reducedMotion;
    const critStreak = typeof o.critStreak === "number" ? o.critStreak : 0;
    const t = o.tick || 0;
    const cols = 4;
    const rows = 2;
    const f = Math.max(0, Math.min(cols * rows - 1, Math.floor(frameIdx || 0)));
    const sw = img.naturalWidth / cols;
    const sh = img.naturalHeight / rows;
    const sx = (f % cols) * sw;
    const sy = Math.floor(f / cols) * sh;
    // Packed 256x256 cell anchors: feet at y=246/256, body center at x=116/256 (leaves forward punch clearance)
    const anchorX = drawSz * (116 / 256);
    const anchorY = drawSz * (246 / 256);
    const torsoY = feetY - drawSz * 0.44;

    ctx.save();
    if (o.hitFlash > 0 && Math.floor(o.hitFlash) % 2 === 0) ctx.globalAlpha = 0.68;

    // Super Saiyan On-Fire Aura behind full-body fighter!
    if (critStreak >= 1 && !reduced && o.outcome !== "ko_cry") {
      ctx.save();
      ctx.translate(centerX, torsoY);
      const pulse = 0.90 + Math.sin(t * 0.24) * 0.10;
      const auraR = (critStreak >= 3 ? drawSz * 0.56 : (critStreak === 2 ? drawSz * 0.46 : drawSz * 0.38)) * pulse;
      const rg = ctx.createRadialGradient(0, drawSz * 0.04, drawSz * 0.05, 0, 0, auraR);
      if (critStreak >= 3) {
        rg.addColorStop(0, "rgba(255, 250, 175, 0.92)");
        rg.addColorStop(0.5, "rgba(255, 202, 58, 0.60)");
        rg.addColorStop(1, "rgba(255, 130, 0, 0)");
      } else if (critStreak === 2) {
        rg.addColorStop(0, "rgba(255, 210, 90, 0.72)");
        rg.addColorStop(0.58, "rgba(255, 145, 32, 0.34)");
        rg.addColorStop(1, "rgba(255, 120, 0, 0)");
      } else {
        rg.addColorStop(0, "rgba(255, 224, 110, 0.44)");
        rg.addColorStop(0.65, "rgba(255, 180, 40, 0.18)");
        rg.addColorStop(1, "rgba(255, 140, 0, 0)");
      }
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();
      if (critStreak >= 3) {
        ctx.fillStyle = "rgba(255, 224, 92, 0.68)";
        ctx.beginPath();
        const spikes = 12;
        for (let si = 0; si < spikes * 2; si++) {
          const ang = (si / (spikes * 2)) * Math.PI * 2 + Math.sin(t * 0.18 + si) * 0.06;
          const rad = (si % 2 === 0 ? drawSz * 0.46 : drawSz * 0.27) * pulse;
          const px0 = Math.cos(ang) * rad;
          const py0 = Math.sin(ang) * rad;
          if (si === 0) ctx.moveTo(px0, py0);
          else ctx.lineTo(px0, py0);
        }
        ctx.closePath();
        ctx.fill();
      }
      if (critStreak >= 2) {
        ctx.fillStyle = critStreak >= 3 ? "#fff8b8" : "#ffca3a";
        for (let mi = 0; mi < (critStreak >= 3 ? 7 : 5); mi++) {
          const my = (drawSz * 0.42) - ((t * 1.7 + mi * 23) % (drawSz * 0.86));
          const mx = Math.sin(mi * 2.4 + t * 0.12) * (drawSz * 0.30);
          ctx.beginPath();
          ctx.arc(mx, my, critStreak >= 3 ? 2.4 : 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.translate(Math.round(centerX), Math.round(feetY));
    if (o.faceLeft) ctx.scale(-1, 1);
    ctx.drawImage(img, sx, sy, sw, sh, -anchorX, -anchorY, drawSz, drawSz);
    ctx.restore();
    return true;
  }

  let _activeCutin = null;
  function triggerCutin(opts) {
    if (!opts) return;
    const mode = (typeof SFX !== "undefined" && SFX.cutinMode) ? SFX.cutinMode : "full";
    if (mode === "off") return;
    _activeCutin = {
      side: opts.side || "left",
      mood: opts.mood || "attack",
      key: opts.key || "",
      fallbackId: opts.fallbackId || "",
      usePlayerAvatar: !!opts.usePlayerAvatar,
      accent: opts.accent || "#ffca3a",
      label: opts.label || "",
      mode: mode,
      t: 0,
      dur: Math.max(0.95, opts.dur || 0.95)
    };
  }

  function debugGetCutinState() {
    return _activeCutin ? Object.assign({}, _activeCutin) : null;
  }

  function drawActiveCutin(ctx, CW, CH, reduced) {
    if (!_activeCutin) return;
    const c = _activeCutin;
    if (c.mode === "off") { _activeCutin = null; return; }
    if (c.t >= c.dur) { _activeCutin = null; return; }
    const isCompact = reduced || c.mode === "compact";
    const p = c.t / c.dur;
    const enterP = isCompact ? 1 : Math.min(1, p / 0.16);
    const exitP = p > 0.84 ? (p - 0.84) / 0.16 : 0;
    const ease = 1 - Math.pow(1 - enterP, 3);
    const alpha = Math.max(0, Math.min(1, ease * (1 - exitP)));
    const isRight = c.side === "right";
    const slideDir = isRight ? 1 : -1;
    const bandShiftX = isCompact ? 0 : (isRight ? ((1 - ease) * CW + exitP * CW * 0.4) : (-(1 - ease) * CW - exitP * CW * 0.4));

    ctx.save();
    ctx.globalAlpha = alpha * (isCompact ? 0.90 : 0.95);
    const baseBandY = isCompact ? Math.round(CH * 0.30) : Math.round(CH * 0.28);
    const bandY = ARENA_IS_TALL
      ? Math.max(baseBandY, ARENA_TOP_HUD_BOTTOM_Y + ((session && session.banner && session.banner.text) ? 48 : 16))
      : baseBandY;
    const bandH = isCompact ? 76 : 114;

    ctx.save();
    ctx.translate(bandShiftX, 0);
    ctx.fillStyle = "rgba(18, 13, 29, 0.88)";
    ctx.beginPath();
    ctx.moveTo(0, bandY + (isCompact ? 6 : 12));
    ctx.lineTo(CW, bandY - (isCompact ? 4 : 8));
    ctx.lineTo(CW, bandY + bandH - (isCompact ? 5 : 10));
    ctx.lineTo(0, bandY + bandH + (isCompact ? 5 : 10));
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = c.accent;
    ctx.lineWidth = isCompact ? 2 : 3;
    ctx.stroke();

    // Parallax comic speedlines (skipped in compact / reduced-motion mode)
    if (!isCompact) {
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = c.accent;
      ctx.globalAlpha = alpha * 0.35;
      ctx.lineWidth = 2;
      for (let li = 0; li < 9; li++) {
        const ly = bandY + 6 + li * 13;
        const lx = ((c.t * 520 * -slideDir) + li * 73) % (CW + 120) - 60;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + 68, ly - 3);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    // Directional Sprite Slide: Left enters from -sw-20 -> 18; Right enters from CW+20 -> CW-sw-18
    const sw = isCompact ? 82 : 134;
    const sh = isCompact ? 70 : 108;
    const targetX = isRight ? (CW - sw - 18) : 18;
    const startX = isRight ? (CW + 20) : (-sw - 20);
    const exitOffset = isCompact ? 0 : (slideDir * exitP * (sw + 36));
    const dx = (isCompact ? targetX : (startX + (targetX - startX) * ease)) + exitOffset;
    const dy = bandY + (bandH - sh) / 2 - 2;
    if (c.usePlayerAvatar && typeof AvatarComposer !== "undefined" && AvatarComposer.getComposedCanvas && session) {
      const pCanvas = AvatarComposer.getComposedCanvas(session.playerAvatarConfig, c.mood || "attack");
      const flipPlayer = (c.faceLeft === true) || (isRight && c.faceRight !== true);
      if (pCanvas) {
        const px = dx + (sw - sh) / 2;
        if (flipPlayer) {
          ctx.save();
          ctx.translate(px + sh / 2, dy + sh / 2);
          ctx.scale(-1, 1);
          ctx.drawImage(pCanvas, -sh / 2, -sh / 2, sh, sh);
          ctx.restore();
        } else {
          ctx.drawImage(pCanvas, px, dy, sh, sh);
        }
      } else if (typeof AvatarRenderer !== "undefined" && AvatarRenderer.drawBattleAvatar) {
        AvatarRenderer.drawBattleAvatar(ctx, "player", dx + (sw - sh) / 2, dy, sh, {
          outcome: c.mood === "hit" ? "ko_cry" : null,
          faceLeft: flipPlayer,
          reducedMotion: true
        });
      }
    } else {
      const img = getCutinImg(c.key);
      if (img) {
        // Canonical rival cut-in assets face LEFT toward player; flip only if placed on left side or explicitly requested
        const flipRival = (c.faceRight === true) || (!isRight && c.faceLeft !== true);
        if (flipRival) {
          ctx.save();
          ctx.translate(dx + sw / 2, dy + sh / 2);
          ctx.scale(-1, 1);
          ctx.drawImage(img, -sw / 2, -sh / 2, sw, sh);
          ctx.restore();
        } else {
          ctx.drawImage(img, dx, dy, sw, sh);
        }
      }
    }

    if (c.label) {
      ctx.font = (isCompact ? "900 16px" : "900 20px") + " 'SwfDisplay', 'Trebuchet MS', sans-serif";
      ctx.textAlign = isRight ? "left" : "right";
      ctx.textBaseline = "middle";
      const txBase = isRight ? 22 : (CW - 22);
      const tx = txBase + (isCompact ? 0 : (bandShiftX * 0.35));
      const ty = bandY + bandH / 2;
      ctx.lineWidth = isCompact ? 4 : 5;
      ctx.strokeStyle = "#120d1d";
      ctx.strokeText(c.label, tx, ty);
      ctx.fillStyle = c.accent;
      ctx.fillText(c.label, tx, ty);
    }
    ctx.restore();
  }

  function triggerBanner(text, sub, color, bg, durationSec) {
    if (!session) return;
    session.bubble = null;
    session.banner = {
      text: String(text || ""),
      sub: String(sub || ""),
      color: color || "#ffd447",
      bg: bg || "#7a1426",
      time: 0,
      dur: durationSec || 1.35
    };
  }

  function triggerBubble(text, durationSec) {
    if (!session || !text) return;
    const str = String(text);
    session.bubble = {
      text: str,
      time: 0,
      dur: durationSec || 2.3
    };
    if (!Array.isArray(session.quotesSeen)) session.quotesSeen = [];
    if (session.quotesSeen.indexOf(str) === -1 && session.quotesSeen.length < 8) {
      session.quotesSeen.push(str);
    }
  }

  function checkRivalHurtBanter() {
    if (!session || !session.rival || session.rivalHp <= 0) return;
    const pct = session.rivalHp / Math.max(1, session.rivalMaxHp);
    if (!session.hurt40Triggered && pct <= 0.40) {
      session.hurt40Triggered = true;
      session.hurt70Triggered = true;
      triggerBubble(typeof RivalPersonas !== "undefined" ? RivalPersonas.pickLine(session.rival.customerId, "hurtLines", "Oof!") : "Oof!", 2.2);
    } else if (!session.hurt70Triggered && pct <= 0.70) {
      session.hurt70Triggered = true;
      triggerBubble(typeof RivalPersonas !== "undefined" ? RivalPersonas.pickLine(session.rival.customerId, "hurtLines", "Hey!") : "Hey!", 2.0);
    }
  }

  function updateHpUI() {
    if (!session) return;
    const pMax = Math.max(1, session.playerMaxHp || 100);
    const rMax = Math.max(1, session.rivalMaxHp || 100);
    const pHp = Math.max(0, Math.round(session.playerHp));
    const rHp = Math.max(0, Math.round(session.rivalHp));
    const pShield = Math.max(0, Math.round(session.playerShieldHp || 0));
    const rShield = Math.max(0, Math.round(session.rivalShieldHp || 0));
    const pPct = Math.max(0, Math.min(100, Math.round((pHp / pMax) * 100))) + "%";
    const rPct = Math.max(0, Math.min(100, Math.round((rHp / rMax) * 100))) + "%";
    const pTxtVal = pShield > 0 ? (pHp + "+" + pShield + "🛡/" + pMax) : (pHp + "/" + pMax);
    const rTxtVal = rShield > 0 ? (rHp + "+" + rShield + "🛡/" + rMax) : (rHp + "/" + rMax);
    const ds = session._domState || (session._domState = {});
    const pBar = getCachedEl("bPlayerHpBar");
    const rBar = getCachedEl("bRivalHpBar");
    const pTrail = getCachedEl("bPlayerHpTrail");
    const rTrail = getCachedEl("bRivalHpTrail");
    const pTxt = getCachedEl("bPlayerHpTxt");
    const rTxt = getCachedEl("bRivalHpTxt");
    if (ds.pPct !== pPct) {
      ds.pPct = pPct;
      if (pBar) pBar.style.width = pPct;
      if (pTrail) pTrail.style.width = pPct;
    }
    if (ds.rPct !== rPct) {
      ds.rPct = rPct;
      if (rBar) rBar.style.width = rPct;
      if (rTrail) rTrail.style.width = rPct;
    }
    if (ds.pTxt !== pTxtVal) {
      ds.pTxt = pTxtVal;
      if (pTxt) pTxt.textContent = pTxtVal;
    }
    if (ds.rTxt !== rTxtVal) {
      ds.rTxt = rTxtVal;
      if (rTxt) rTxt.textContent = rTxtVal;
    }
  }

  function drawTurnRaceTrack() {
    if (typeof document === "undefined" || !session) return;
    const canvas = getCachedEl("turnRaceCanvas");
    if (!canvas) return;
    const ctx = getCachedCtx("turnRaceCanvas", "__turnRaceCtx");
    if (!ctx) return;

    syncHiDPICanvas(canvas, ctx, RACE_W, RACE_H);
    ctx.clearRect(0, 0, RACE_W, RACE_H);

    const raceFrameImg = getCombatUIArtImage("raceFrame");
    // Measured transparent central track window of 720x72 ui_race_track_frame.webp -> at 360x36: x:[31.0..328.5], y:[9.5..26.0]
    const winX0 = raceFrameImg ? 31.0 : 2;
    const winX1 = raceFrameImg ? 328.5 : (RACE_W - 2);
    const winY0 = raceFrameImg ? 9.5 : 2;
    const winY1 = raceFrameImg ? 26.0 : (RACE_H - 2);
    const winW = winX1 - winX0;
    const winH = winY1 - winY0;
    const midY = (winY0 + winY1) * 0.5;

    const padL = raceFrameImg ? 37 : 16;
    const padR = raceFrameImg ? 37 : 26;
    const trackW = RACE_W - padL - padR;

    // Recessed slate track body (scoped inside bezel window when HD frame is active)
    const bgGrad = ctx.createLinearGradient(0, winY0, 0, winY1);
    bgGrad.addColorStop(0, "#14182b");
    bgGrad.addColorStop(1, "#0d0f1d");
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    if (raceFrameImg) {
      ctx.roundRect(winX0 - 2, winY0 - 2, winW + 4, winH + 4, 4);
      ctx.fill();
    } else {
      ctx.roundRect(1, 1, RACE_W - 2, RACE_H - 2, 8);
      ctx.fill();
      ctx.strokeStyle = "#2d3557";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    const pNorm = Math.max(0, Math.min(1, (session.playerGauge || 0) / 100));
    const rNorm = Math.max(0, Math.min(1, (session.rivalGauge || 0) / 100));
    const px = padL + pNorm * trackW;
    const rx = padL + rNorm * trackW;
    const pY = raceFrameImg ? (winY0 + winH * 0.28) : 9;
    const rY = raceFrameImg ? (winY0 + winH * 0.72) : (RACE_H - 9);
    const fx = padL + trackW;

    const pBand = getSpeedBand(session.playerWeapon && session.playerWeapon.speed);
    const rBand = getSpeedBand(session.rival && session.rival.weapon && session.rival.weapon.speed);

    // Clip lane divider, ticks, goo strips, skid trails & fill bars cleanly inside the track window
    ctx.save();
    ctx.beginPath();
    ctx.rect(winX0, winY0, winW, winH);
    ctx.clip();

    // Subtle lane divider & quarter ticks
    ctx.strokeStyle = "rgba(188, 195, 219, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, midY);
    ctx.lineTo(fx, midY);
    for (let t = 1; t < 4; t++) {
      const tx = padL + (trackW * t) / 4;
      ctx.moveTo(tx, winY0 + 1);
      ctx.lineTo(tx, winY1 - 1);
    }
    ctx.stroke();

    // STICKY dripping pink goo lane overlay on slowed racer's lane
    if (session.rivalGooStacks > 0) {
      ctx.save();
      ctx.fillStyle = "rgba(255, 110, 180, 0.34)";
      ctx.fillRect(padL, midY + 0.5, trackW, winY1 - midY);
      ctx.fillStyle = "#ff6eb4";
      for (let gi = 0; gi < Math.min(8, 3 + session.rivalGooStacks * 2); gi++) {
        const gx = padL + 18 + gi * 36;
        ctx.beginPath();
        ctx.ellipse(gx, winY1 - 1.5, 8, 2.0 + (gi % 2) * 1.1, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (session.playerGooStacks > 0) {
      ctx.save();
      ctx.fillStyle = "rgba(255, 110, 180, 0.28)";
      ctx.fillRect(padL, winY0, trackW, midY - winY0);
      ctx.fillStyle = "#ff6eb4";
      for (let gi = 0; gi < Math.min(7, 2 + session.playerGooStacks * 2); gi++) {
        const gx = padL + 22 + gi * 40;
        ctx.beginPath();
        ctx.ellipse(gx, winY0 + 1.5, 7, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // LOUD yellow soundwave flash behind boosted racer
    if (session.loudFlash > 0.02) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.9, session.loudFlash);
      ctx.strokeStyle = "#ffd447";
      ctx.lineWidth = 2;
      for (let wi = 0; wi < 3; wi++) {
        ctx.beginPath();
        ctx.arc(px - 4 - wi * 5, pY, 4 + wi * 1.8, -0.9, 0.9);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Heavy STAGGER orange skid trail on rival track when knocked back
    if (session.rRaceSkid > 0.02) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, session.rRaceSkid);
      ctx.fillStyle = "rgba(255, 159, 67, 0.58)";
      ctx.fillRect(Math.min(fx, rx), rY - 2.5, 28, 5);
      ctx.restore();
    }

    // Player lane fill + FAST chevrons
    ctx.fillStyle = "rgba(79, 209, 232, 0.48)";
    ctx.fillRect(padL, pY - 2, Math.max(2, px - padL), 4);
    if (pBand.id === "FAST") {
      ctx.fillStyle = "rgba(110, 231, 135, 0.72)";
      ctx.font = "900 9px sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText("»", px - 9, pY + 0.5);
    }

    // Rival lane fill + FAST chevrons
    ctx.fillStyle = "rgba(255, 92, 108, 0.48)";
    ctx.fillRect(padL, rY - 2, Math.max(2, rx - padL), 4);
    if (rBand.id === "FAST") {
      ctx.fillStyle = "rgba(255, 159, 67, 0.78)";
      ctx.font = "900 9px sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText("»", rx - 9, rY + 0.5);
    }

    // Finish line marker inside window
    ctx.fillStyle = "rgba(255, 212, 71, 0.85)";
    ctx.fillRect(fx, winY0, 2, winH);
    ctx.restore();

    if (raceFrameImg) {
      // Draw riveted metallic/oak workshop race frame with subtle translucency so slightly-dipping avatar boot tips show softly through the top bezel
      ctx.save();
      ctx.globalAlpha = 0.86;
      ctx.drawImage(raceFrameImg, 0, 0, RACE_W, RACE_H);
      ctx.restore();
    } else {
      ctx.fillStyle = "#ffd447";
      ctx.font = "900 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("⚔", fx + 13, RACE_H / 2 + 0.5);
    }

    // Player racer mini icon (cyan ring + weapon thumbnail fallback to P)
    const pTokenImg = getCachedEl("bPlayerPortrait");
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, pY, 7.6, 0, Math.PI * 2);
    ctx.fillStyle = "#102438";
    ctx.fill();
    if (pTokenImg && pTokenImg.complete && pTokenImg.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, pY, 6.2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(pTokenImg, px - 6.2, pY - 6.2, 12.4, 12.4);
      ctx.restore();
    } else {
      ctx.fillStyle = "#4fd1e8";
      ctx.font = "900 8px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("P", px, pY + 0.5);
    }
    ctx.strokeStyle = "#4fd1e8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, pY, 7.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Rival racer mini icon (crimson ring + rival thumbnail fallback to R) + Frost ice cube
    const rTokenImg = getCachedEl("bRivalPortrait");
    ctx.save();
    ctx.beginPath();
    ctx.arc(rx, rY, 7.6, 0, Math.PI * 2);
    ctx.fillStyle = session.rivalFreezeTimer > 0 ? "#184654" : "#38121b";
    ctx.fill();
    if (rTokenImg && rTokenImg.complete && rTokenImg.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(rx, rY, 6.2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(rTokenImg, rx - 6.2, rY - 6.2, 12.4, 12.4);
      ctx.restore();
    } else {
      ctx.fillStyle = session.rivalFreezeTimer > 0 ? "#a8f9ff" : "#ff5c6c";
      ctx.font = "900 8px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("R", rx, rY + 0.5);
    }
    ctx.strokeStyle = session.rivalFreezeTimer > 0 ? "#a8f9ff" : "#ff5c6c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rx, rY, 7.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    if (session.rivalFreezeTimer > 0) {
      ctx.fillStyle = "rgba(168, 249, 255, 0.45)";
      ctx.strokeStyle = "#e8fdff";
      ctx.lineWidth = 1.5;
      ctx.fillRect(rx - 9, rY - 9, 18, 18);
      ctx.strokeRect(rx - 9, rY - 9, 18, 18);
    }
  }

  function updateAtbUI() {
    if (!session) return;
    drawTurnRaceTrack();
  }

  function updateMutButtonUI() {
    const btn = document.getElementById("mutBlastBtn");
    if (!btn || !session) return;
    const mut = session.playerWeapon && session.playerWeapon.mutation;
    if (!mut) {
      btn.style.display = "none";
      return;
    }
    btn.style.display = "inline-flex";
    const left = Math.max(0, session.playerMutCharges || 0);
    const maxC = session.playerWeapon.mutationMaxCharges || mut.maxCharges || 1;
    let pips = "";
    for (let i = 0; i < maxC; i++) pips += i < left ? "●" : "○";
    btn.style.background = left > 0 ? mut.color : "#34394d";
    btn.style.color = left > 0 ? "#120d1d" : "#a3a8be";
    btn.classList.toggle("spent", left <= 0);
    btn.disabled = left <= 0 || session.phase !== "READY_STRIKE";
    btn.innerHTML = left > 0
      ? ('<span>' + mut.abilityName + '</span><span class="mut-pips">' + pips + '</span>')
      : ('<span>SPENT</span><span class="mut-pips">' + pips + '</span>');
  }

  function renderMinigamePips(done, total, color) {
    const el = document.getElementById("minigamePips");
    if (!el) return;
    const n = Math.max(0, Math.floor(total || 0));
    const d = Math.max(0, Math.min(n, Math.floor(done || 0)));
    let html = "";
    for (let i = 0; i < n; i++) {
      const lit = i < d;
      html += '<span class="mg-pip' + (lit ? ' lit' : '') + '"' + (lit && color ? (' style="background:' + color + ';border-color:' + color + ';"') : '') + '></span>';
    }
    el.innerHTML = html;
  }

  function setBattleLog(msg) {
    // Removed verbose #battleLogLine narration bar in Wave 3 declutter.
    void msg;
  }

  function showActionDeck(mode) {
    const modal = document.getElementById("battleModal");
    const modalBox = getCachedEl("battleModalBox");
    const liveChrome = getCachedEl("battleLiveChrome");
    const critSec = getCachedEl("critBarSection");
    const qteDeck = getCachedEl("qteDeck");
    const mgDeck = getCachedEl("minigameDeck");
    const resBox = getCachedEl("battleResultBox");
    const unlockBox = getCachedEl("unlockStepBox");
    const isMg = mode === "minigame";
    if (modal) modal.classList.toggle("is-minigame-active", isMg);
    if (modalBox) {
      modalBox.classList.toggle("is-result-view", mode === "result");
      modalBox.classList.toggle("is-minigame-active", isMg);
    }
    if (liveChrome) liveChrome.style.display = mode === "result" ? "none" : "flex";
    if (critSec) critSec.style.display = mode === "crit" ? "flex" : "none";
    if (qteDeck) qteDeck.style.display = mode === "qte" ? "flex" : "none";
    if (mgDeck) mgDeck.style.display = isMg ? "flex" : "none";
    if (resBox) resBox.style.display = mode === "result" ? "flex" : "none";
    if (unlockBox) unlockBox.style.display = "none";
    markCanvasLayoutDirty();
    if (mode === "crit" && session) {
      drawTurnRaceTrack();
    }
  }

  function getCurrentCritWindow() {
    const boost = session && session.nextGoldBoostCharges > 0 ? 1.55 : 1.0;
    return computeCritWindow(
      session.playerWeapon,
      session.playerWeapon.wins || 0,
      boost,
      getEncTier(),
      isBossEncounter()
    );
  }

  function getCritSpeedNow(cw, bounces, pos, reduced) {
    const bounceMult = reduced ? 1.0 : Math.min(1.48, 1 + Math.min(4, bounces || 0) * 0.12);
    const pendMult = (!reduced && cw.hasPendulum) ? (0.75 + 0.39 * Math.sin(clampNum(pos, 0, 1) * Math.PI)) : 1.0;
    return cw.barSpeed * bounceMult * pendMult;
  }

  function randomizeCritZone() {
    if (!session) return;
    const cw = getCurrentCritWindow();
    session.activeCritWindow = cw;
    const g = cw.greenWidth;
    const driftPad = cw.hasDrift ? 0.075 : 0;
    const margin = Math.max(0.18, g / 2 + 0.08 + driftPad);
    const safeMin = Math.min(0.45, margin);
    const safeMax = Math.max(0.55, 1 - margin);
    session.zoneAnchor = safeMin + Math.random() * Math.max(0.05, safeMax - safeMin);
    session.zoneCenter = session.zoneAnchor;
    session.driftPhase = Math.random() * Math.PI * 2;
    session.driftFreq = isBossEncounter() ? (0.68 + Math.min(0.17, (getEncTier() / 20) * 0.17)) : 0.55;
    setCritZones(session.zoneCenter, g, cw.goldWidth);
  }

  function evaluateStrike() {
    if (!session) return { grade: "GOOD", mult: 1.05, color: "#6ee787", label: "HIT!" };
    const cw = session.activeCritWindow || getCurrentCritWindow();
    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    const subDt = session.lastTs ? Math.max(0, Math.min(0.05, (performance.now() - session.lastTs) / 1000)) : 0;
    const spdNow = getCritSpeedNow(cw, session.critBounces || 0, session.markerPos, reduced);
    let pos = session.markerPos + session.markerDir * spdNow * subDt;
    if (pos > 1) pos = 2 - pos;
    else if (pos < 0) pos = -pos;
    pos = Math.max(0, Math.min(1, pos));
    session.markerPos = pos;

    let zCenter = session.zoneCenter;
    if (!reduced && cw.hasDrift && subDt > 0) {
      const futurePhase = (session.driftPhase || 0) + subDt * (session.driftFreq || 0.6) * Math.PI * 2;
      const g = cw.greenWidth;
      const margin = Math.max(0.12, g / 2 + 0.02);
      zCenter = clampNum((session.zoneAnchor || 0.5) + Math.sin(futurePhase) * 0.075, margin, 1 - margin);
    }

    const dist = Math.abs(pos - zCenter);
    if (dist <= cw.goldWidth / 2) {
      spawnCritGaugeSpark(pos, "CRIT", "#ffd447");
      drawCritGauge();
      return { grade: "CRIT", mult: 1.55, color: "#ffd447", label: "PERFECT CRIT!" };
    }
    if (dist <= cw.greenWidth / 2) {
      spawnCritGaugeSpark(pos, "GOOD", "#6ee787");
      drawCritGauge();
      return { grade: "GOOD", mult: 1.05, color: "#6ee787", label: "GOOD HIT!" };
    }
    session.critSpark = null;
    drawCritGauge();
    return { grade: "MISS", mult: 0.65, color: "#b0a4d4", label: "GLANCING..." };
  }

  function getSessionSnapshot() {
    if (!session) return null;
    return {
      fighterUid: session.playerWeapon.uid,
      rival: session.rival,
      wagerEscrowed: session.wager,
      wagerBand: session.wagerSpec ? session.wagerSpec.band : "even",
      wagerProfit: session.wagerSpec ? session.wagerSpec.wagerProfit : 0,
      scaledBaseReward: session.wagerSpec ? session.wagerSpec.scaledBaseReward : 0,
      playerHp: Math.max(1, Math.round(session.playerHp)),
      rivalHp: Math.max(1, Math.round(session.rivalHp)),
      playerGauge: Math.max(0, Math.round(session.playerGauge)),
      rivalGauge: Math.max(0, Math.round(session.rivalGauge)),
      braceUsesLeft: session.braceUsesLeft || 0,
      parryUsesLeft: session.parryUsesLeft || 0,
      counterUsesLeft: session.counterUsesLeft || 0,
      bossMutUsed: !!session.bossMutUsed,
      discoBonusActive: !!session.discoBonusActive,
      startedAt: session.startedAt || Date.now()
    };
  }

  function emitCheckpoint() {
    if (session && typeof session.onTurnCheckpoint === "function") {
      try { session.onTurnCheckpoint(getSessionSnapshot()); } catch (_) {}
    }
  }

  function enterReadyStrike() {
    if (!session) return;
    session.phase = "READY_STRIKE";
    session.phaseTime = 0;
    session.phaseGuardSec = 0.13;
    session.critSpark = null;
    session.critBounces = 0;
    session.markerPos = Math.random() < 0.5 ? 0.06 : 0.94;
    session.markerDir = session.markerPos < 0.5 ? 1 : -1;
    randomizeCritZone();
    if ((session.nextGoldBoostCharges || 0) > 0) {
      session.nextGoldBoostCharges--;
    }
    showActionDeck("crit");
    drawCritGauge();
    const strikeBtn = document.getElementById("strikeBtn");
    if (strikeBtn) strikeBtn.disabled = false;
    const fBtn = document.getElementById("forfeitBattleBtn");
    if (fBtn) fBtn.disabled = false;
    updateMutButtonUI();
    if (typeof SFX !== "undefined" && SFX.atbReady) SFX.atbReady();
  }

  function enterCombatCharge() {
    if (!session) return;
    session.phase = "COMBAT_CHARGE";
    session.phaseTime = 0;
    session.critSpark = null;
    const strikeBtn = document.getElementById("strikeBtn");
    if (strikeBtn) strikeBtn.disabled = true;
    const mutBtn = document.getElementById("mutBlastBtn");
    if (mutBtn) mutBtn.disabled = true;
    const fBtn = document.getElementById("forfeitBattleBtn");
    if (fBtn) fBtn.disabled = false;
    showActionDeck("crit");
    drawCritGauge();
    updateAtbUI();
    updateMutButtonUI();
  }

  function updateDefenseDeckButtons(enabled) {
    const bBtn = document.getElementById("qteBraceBtn");
    const pBtn = document.getElementById("qteParryBtn");
    const cBtn = document.getElementById("qteCounterBtn");
    const skipBtn = document.getElementById("qteTakeHitBtn");
    const bStock = getCurrentStock("brace");
    const pStock = getCurrentStock("parry");
    const cStock = getCurrentStock("counter");
    const bLeft = session ? Math.max(0, session.braceUsesLeft || 0) : 0;
    const pLeft = session ? Math.max(0, session.parryUsesLeft || 0) : 0;
    const cLeft = session ? Math.max(0, session.counterUsesLeft || 0) : 0;
    const bUsable = Math.min(bLeft, bStock);
    const pUsable = Math.min(pLeft, pStock);
    const cUsable = Math.min(cLeft, cStock);

    if (bBtn) {
      const ok = enabled && bUsable > 0;
      bBtn.disabled = !ok;
      bBtn.innerHTML = '<span>&#128737; BRACE</span><small>&times;' + bUsable + '</small>';
    }
    if (pBtn) {
      const ok = enabled && pUsable > 0;
      pBtn.disabled = !ok;
      pBtn.innerHTML = '<span>&#10022; PARRY</span><small>&times;' + pUsable + '</small>';
    }
    if (cBtn) {
      const ok = enabled && cUsable > 0;
      cBtn.disabled = !ok;
      cBtn.innerHTML = '<span>&#9889;&#xFE0E; COUNTER</span><small>&times;' + cUsable + '</small>';
    }
    if (skipBtn) {
      const hasAny = (bUsable + pUsable + cUsable) > 0;
      skipBtn.style.display = hasAny ? "inline-flex" : "none";
      skipBtn.disabled = !(enabled && hasAny);
    }
  }

  function enterRivalTelegraph() {
    if (!session) return;
    const rMut = session.rival.weapon && session.rival.weapon.mutation;
    session.pendingBossMut = !!(rMut && !session.bossMutUsed && isBossEncounter() && session.rivalHp / Math.max(1, session.rivalMaxHp) <= 0.65);
    session.phase = "RIVAL_TELEGRAPH";
    session.phaseTime = 0;
    session.qteResolved = false;
    session.qteOutcome = null;
    session.braceResult = null;
    session.minigame = null;
    const bUsable = Math.min(Math.max(0, session.braceUsesLeft || 0), getCurrentStock("brace"));
    const pUsable = Math.min(Math.max(0, session.parryUsesLeft || 0), getCurrentStock("parry"));
    const cUsable = Math.min(Math.max(0, session.counterUsesLeft || 0), getCurrentStock("counter"));
    session.noKitsAutoSkip = (bUsable + pUsable + cUsable) <= 0;
    session.qteDuration = (typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion()) ? 2.40 : 1.85;
    if (typeof SFX !== "undefined") {
      if (session.pendingBossMut && SFX.bossWarn) SFX.bossWarn();
      else if (SFX.qteWarn) SFX.qteWarn();
    }
    showActionDeck("qte");
    updateDefenseDeckButtons(false);
    const pt = document.getElementById("qtePromptText");
    if (pt) {
      pt.textContent = session.noKitsAutoSkip
        ? "INCOMING!"
        : (session.pendingBossMut
          ? ("BOSS BURST: " + rMut.name.toUpperCase())
          : (session.rival.name.toUpperCase() + " ATTACKS"));
    }
    const bar = document.getElementById("qteBarFill");
    if (bar) bar.style.width = "0%";
    setBattleLog(session.noKitsAutoSkip ? "INCOMING! (No kits left)" : (session.pendingBossMut ? "Incoming Boss Burst!" : "Incoming attack!"));
  }

  function startParryMinigame() {
    if (!session) return;
    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    const t = getEncTier();
    const len = getParryPatternLength();
    const target = generateParryPattern(len, t);
    const watchScale = Math.max(0.76, 1 - (t / 20) * 0.20);
    const watchDur = (0.28 + len * 0.22) * watchScale + (reduced ? 0.20 : 0);
    const inputDur = (0.65 + len * 0.28) * Math.max(0.78, 1 - (t / 20) * 0.16) + (reduced ? 0.35 : 0);
    session.minigame = {
      kind: "parry",
      tier: t,
      target: target,
      playerPath: [],
      pressAt: {},
      dragging: false,
      lastPtr: null,
      watchDur: watchDur,
      inputDur: inputDur,
      lastShownIdx: -1,
      resolved: false,
      tapCount: 0,
      draggedMulti: false
    };
    session.phase = "PARRY_WATCH";
    session.phaseTime = 0;
    const canvas = document.getElementById("minigameCanvas");
    if (canvas) {
      canvas.width = PARRY_W;
      canvas.height = PARRY_H;
      canvas.style.aspectRatio = PARRY_W + " / " + PARRY_H;
    }
    const title = document.getElementById("minigameTitle");
    if (title) title.textContent = "WATCH";
    renderMinigamePips(0, len, "#4fd1e8");
    const fill = document.getElementById("minigameTimerFill");
    if (fill) fill.style.width = "0%";
    showActionDeck("minigame");
    drawMinigameCanvas();
  }

  function resolveParryMinigame() {
    if (!session || !session.minigame || session.minigame.resolved) return;
    const mg = session.minigame;
    mg.resolved = true;
    const target = mg.target;
    const path = mg.playerPath;
    const n = target.length;
    let k = 0;
    for (let i = 0; i < Math.min(n, path.length); i++) {
      if (path[i] === target[i]) k++;
    }
    const w = Math.max(0, path.length - k);
    const acc = k / Math.max(1, n);
    const timeLeftRatio = Math.max(0, Math.min(1, (mg.inputDur - session.phaseTime) / Math.max(0.1, mg.inputDur)));

    session.parryResult = { k: k, w: w, n: n, acc: acc, timeLeftRatio: timeLeftRatio };
    if (k === n && w === 0 && timeLeftRatio >= 0.42) {
      session.qteOutcome = "PARRY_PERFECT";
    } else if (k === n && w === 0) {
      session.qteOutcome = "PARRY_CLEAN";
    } else if (acc >= 0.65) {
      session.qteOutcome = "PARRY_PARTIAL";
    } else {
      session.qteOutcome = "GUARD_BREAK";
    }
    session.qteResolved = true;
    session.minigame = null;
    const parryCallout = session.qteOutcome === "PARRY_PERFECT" ? ["PERFECT PARRY!", "#ffd447"]
      : (session.qteOutcome === "PARRY_CLEAN" ? ["CLEAN PARRY!", "#4fd1e8"]
      : (session.qteOutcome === "PARRY_PARTIAL" ? ["PARTIAL PARRY", "#6ee787"] : ["GUARD BREAK!", "#ff5c6c"]));
    enterMinigameClearBeat(parryCallout[0], parryCallout[1]);
  }

  function tryAddParryNode(nodeId, fromDrag) {
    if (!session || session.phase !== "PARRY_SWIPE" || !session.minigame || session.minigame.resolved) return;
    const mg = session.minigame;
    if (mg.playerPath.indexOf(nodeId) !== -1) return;
    mg.playerPath.push(nodeId);
    if (!mg.pressAt) mg.pressAt = {};
    mg.pressAt[nodeId] = performance.now();
    if (fromDrag && mg.playerPath.length >= 2) mg.draggedMulti = true;
    if (typeof SFX !== "undefined" && SFX.parryNode) SFX.parryNode(mg.playerPath.length - 1, true);
    renderMinigamePips(mg.playerPath.length, mg.target.length, "#4fd1e8");
    if (mg.playerPath.length >= mg.target.length) {
      resolveParryMinigame();
    }
  }

  function startCounterMinigame() {
    if (!session) return;
    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    const t = getEncTier();
    const len = getCounterPatternLength();
    const seq = generateCounterSequence(len);
    const rhythmMode = !!COUNTER_RHYTHM_MODE;
    const leadInDur = rhythmMode ? (reduced ? 0.58 : 0.45) : 0;
    const seqInputDur = Math.max(2.5, +(1.45 + len * 0.58 - (t / 20) * 0.35 + (reduced ? 0.65 : 0)).toFixed(2));
    session.minigame = {
      kind: "counter",
      rhythmMode: rhythmMode,
      tier: t,
      isBoss: isBossEncounter(),
      pads: seq.pads,
      cueTimes: seq.cueTimes,
      watchDur: seq.watchDur + (reduced ? 0.20 : 0),
      leadInDur: leadInDur,
      inputDur: rhythmMode ? (seq.replayDur + leadInDur + 0.35 + (reduced ? 0.35 : 0)) : seqInputDur,
      lastCuedIdx: -1,
      lastLeadTick: -1,
      tapIndex: 0,
      tapScores: [],
      tapTimestamps: [],
      tapFeedback: [],
      pressAt: {},
      wrongAt: {},
      wrongCount: 0,
      seqHits: 0,
      tightHits: 0,
      marvHits: 0,
      resolved: false
    };
    session.phase = "COUNTER_WATCH";
    session.phaseTime = 0;
    const canvas = document.getElementById("minigameCanvas");
    if (canvas) {
      canvas.width = COUNTER_W;
      canvas.height = COUNTER_H;
      canvas.style.aspectRatio = COUNTER_W + " / " + COUNTER_H;
    }
    const title = document.getElementById("minigameTitle");
    if (title) title.textContent = "LISTEN";
    renderMinigamePips(0, len, "#ffca3a");
    const fill = document.getElementById("minigameTimerFill");
    if (fill) fill.style.width = "0%";
    showActionDeck("minigame");
    drawMinigameCanvas();
  }

  function resolveCounterMinigame() {
    if (!session || !session.minigame || session.minigame.resolved) return;
    const mg = session.minigame;
    mg.resolved = true;
    const n = mg.pads.length;
    let sum = 0;
    for (let i = 0; i < mg.tapScores.length; i++) sum += mg.tapScores[i];
    const score = sum / Math.max(1, n);
    const seqHits = mg.seqHits;
    const tight = mg.tightHits;
    const marv = mg.marvHits;
    const needMarv = Math.ceil(n * 0.6);

    const m = session.matchup;
    const encTier = getEncTier();
    const pScalar = getPerHitScalar(session.playerWeapon.speed);
    const basePlayerHit = Math.max(6, Math.round(tierHpRef(encTier) * 0.135 * pScalar * ratioFactor(m.pEff, m.rEff) * (0.94 + Math.random() * 0.12)));

    let outcome = "COUNTER_WHIFF";
    let mult = 0;
    let rhythmBonusMult = 1.0;
    let avgRhythmErrMs = null;
    if (!mg.rhythmMode) {
      const mistakes = mg.wrongCount || 0;
      if (seqHits === n && mistakes === 0) {
        outcome = "COUNTER_GODLIKE";
        mult = 1.50;
      } else if (seqHits === n && mistakes <= 2) {
        outcome = "COUNTER_SHARP";
        mult = mistakes === 1 ? 1.12 : 0.88;
      } else if (seqHits >= Math.ceil(n * 0.5) && mistakes < 3) {
        outcome = "COUNTER_CLASH";
        mult = 0.42;
      } else {
        outcome = "COUNTER_WHIFF";
        mult = 0;
      }
      if (mult > 0 && Array.isArray(mg.tapTimestamps) && mg.tapTimestamps.length >= 2 && Array.isArray(mg.cueTimes) && mg.cueTimes.length >= mg.tapTimestamps.length) {
        let errSum = 0;
        let errCnt = 0;
        const t0 = mg.tapTimestamps[0];
        const c0 = mg.cueTimes[0];
        for (let ri = 1; ri < mg.tapTimestamps.length; ri++) {
          const actualRelMs = mg.tapTimestamps[ri] - t0;
          const targetRelMs = (mg.cueTimes[ri] - c0) * 1000;
          errSum += Math.abs(actualRelMs - targetRelMs);
          errCnt++;
        }
        if (errCnt > 0) {
          avgRhythmErrMs = Math.round(errSum / errCnt);
          if (avgRhythmErrMs <= 140) {
            rhythmBonusMult = 1.60;
          } else if (avgRhythmErrMs < 420) {
            rhythmBonusMult = +(1.00 + 0.60 * ((420 - avgRhythmErrMs) / 280)).toFixed(2);
          } else {
            rhythmBonusMult = 1.00;
          }
        }
      }
    } else if (seqHits === n && tight === n && marv >= needMarv) {
      outcome = "COUNTER_GODLIKE";
      mult = Math.max(1.45, Math.min(1.60, 1.45 + Math.max(0, score - 0.85) * 1.0));
    } else if (seqHits === n && score >= 0.72) {
      outcome = "COUNTER_SHARP";
      mult = Math.max(0.85, Math.min(1.20, 0.85 + ((score - 0.72) / 0.28) * 0.35));
    } else if (score >= 0.35) {
      outcome = "COUNTER_CLASH";
      mult = Math.max(0.25, Math.min(0.58, 0.25 + ((score - 0.35) / 0.37) * 0.33));
    } else {
      outcome = "COUNTER_WHIFF";
      mult = 0;
    }

    const totalCounterMult = mult * rhythmBonusMult;
    session.counterResult = {
      score: score,
      seqHits: seqHits,
      tight: tight,
      marv: marv,
      mistakes: mg.wrongCount || 0,
      n: n,
      rhythmBonusMult: rhythmBonusMult,
      avgRhythmErrMs: avgRhythmErrMs,
      counterDmg: totalCounterMult > 0 ? Math.max(5, Math.round(basePlayerHit * totalCounterMult)) : 0,
      mult: totalCounterMult
    };
    session.qteOutcome = outcome;
    session.qteResolved = true;
    session.minigame = null;
    const ctrCallout = outcome === "COUNTER_GODLIKE" ? ["GODLIKE COUNTER!", "#ffd447"]
      : (outcome === "COUNTER_SHARP" ? ["SHARP COUNTER!", "#4ce08a"]
      : (outcome === "COUNTER_CLASH" ? ["CLASH!", "#4fd1e8"] : ["COUNTER WHIFF!", "#ff5c6c"]));
    enterMinigameClearBeat(ctrCallout[0], ctrCallout[1]);
  }

  function handleCounterPadTap(padIdx) {
    if (!session || session.phase !== "COUNTER_TAP" || !session.minigame || session.minigame.resolved) return;
    const mg = session.minigame;
    const idx = mg.tapIndex;
    if (idx >= mg.pads.length) return;
    const expectedPad = mg.pads[idx];

    if (!mg.rhythmMode) {
      const tappedPad = (padIdx >= 0 && mg.pads[padIdx]) ? mg.pads[padIdx] : expectedPad;
      if (padIdx >= 0) {
        if (!mg.pressAt) mg.pressAt = {};
        mg.pressAt[padIdx] = performance.now();
      }
      if (padIdx === expectedPad.id) {
        mg.seqHits++;
        mg.tightHits++;
        mg.marvHits++;
        mg.tapScores.push(1.0);
        if (!Array.isArray(mg.tapTimestamps)) mg.tapTimestamps = [];
        mg.tapTimestamps.push(performance.now());
        const isLast = (mg.tapIndex + 1 >= mg.pads.length);
        const label = isLast ? "COUNTER!" : ("#" + (mg.tapIndex + 1));
        const col = isLast ? "#ffd447" : "#6ee787";
        if (typeof SFX !== "undefined") {
          if (SFX.counterHit) SFX.counterHit(expectedPad.freq, isLast ? "MARVELOUS" : "PERFECT");
          else if (SFX.counterCue) SFX.counterCue(expectedPad.freq);
        }
        mg.tapFeedback.push({ x: expectedPad.x, y: expectedPad.y, text: label, color: col, time: 0 });
        mg.tapIndex++;
        renderMinigamePips(mg.tapIndex, mg.pads.length, "#ffca3a");
        drawMinigameCanvas();
        if (mg.tapIndex >= mg.pads.length) {
          resolveCounterMinigame();
        }
      } else {
        mg.wrongCount = (mg.wrongCount || 0) + 1;
        if (padIdx >= 0) {
          if (!mg.wrongAt) mg.wrongAt = {};
          mg.wrongAt[padIdx] = performance.now();
        }
        if (typeof SFX !== "undefined") {
          if (SFX.counterHit) SFX.counterHit(expectedPad.freq, "WRONG");
          else if (SFX.guardBreak) SFX.guardBreak();
        }
        mg.tapFeedback.push({ x: tappedPad.x, y: tappedPad.y, text: "WRONG!", color: "#ff5c6c", time: 0 });
        drawMinigameCanvas();
        if (mg.wrongCount >= 3) {
          resolveCounterMinigame();
        }
      }
      return;
    }

    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    const winMult = reduced ? 1.2 : 1.0;
    const t = typeof mg.tier === "number" ? mg.tier : getEncTier();
    const isBoss = !!mg.isBoss;
    const marvMs = Math.max(27, Math.round(42 - (t / 20) * 12 - (isBoss ? 3 : 0))) * winMult;
    const perfMs = Math.max(58, Math.round(92 - (t / 20) * 24 - (isBoss ? 6 : 0))) * winMult;
    const goodMs = Math.max(115, Math.round(170 - (t / 20) * 38 - (isBoss ? 8 : 0))) * winMult;
    const elapsedReplay = session.phaseTime - mg.leadInDur;
    const targetRel = mg.cueTimes[idx] - mg.cueTimes[0];
    const errMs = Math.abs(elapsedReplay - targetRel) * 1000;

    let tapVal = 0;
    let label = "MISS";
    let col = "#ff5c6c";
    if (padIdx === expectedPad.id) {
      mg.seqHits++;
      if (errMs <= marvMs) {
        tapVal = 1.0; mg.tightHits++; mg.marvHits++; label = "MARVELOUS"; col = "#ffd447";
      } else if (errMs <= perfMs) {
        tapVal = 0.82; mg.tightHits++; label = "PERFECT"; col = "#6ee787";
      } else if (errMs <= goodMs) {
        tapVal = 0.50; label = "GOOD"; col = "#4fd1e8"; // GOOD excluded from tightHits!
      } else if (errMs <= 260) {
        tapVal = 0.22; label = "OFF-BEAT"; col = "#ff9f43";
      } else {
        tapVal = 0.08; label = "LATE/EARLY"; col = "#ff79c6";
      }
      if (typeof SFX !== "undefined") {
        if (SFX.counterHit) SFX.counterHit(expectedPad.freq, label);
        else if (SFX.counterCue) SFX.counterCue(expectedPad.freq);
      }
    } else {
      label = "WRONG";
      if (padIdx >= 0) {
        if (!mg.wrongAt) mg.wrongAt = {};
        mg.wrongAt[padIdx] = performance.now();
      }
      if (typeof SFX !== "undefined") {
        if (SFX.counterHit) SFX.counterHit(expectedPad.freq, label);
        else if (SFX.guardBreak) SFX.guardBreak();
      }
    }
    if (padIdx >= 0) {
      if (!mg.pressAt) mg.pressAt = {};
      mg.pressAt[padIdx] = performance.now();
    }
    mg.tapScores.push(tapVal);
    mg.tapFeedback.push({ x: expectedPad.x, y: expectedPad.y, text: label, color: col, time: 0 });
    mg.tapIndex++;
    renderMinigamePips(mg.tapIndex, mg.pads.length, "#ffca3a");
    if (mg.tapIndex >= mg.pads.length) {
      resolveCounterMinigame();
    }
  }

  function spawnBraceTarget(mg) {
    const idx = Math.max(0, Math.min(BRACE_MAX_HITS - 1, mg.hits));
    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    const t = typeof mg.tier === "number" ? mg.tier : getEncTier();
    const isBoss = !!mg.isBoss;
    const spdScale = 1 + (t / 20) * 0.16 + (isBoss ? 0.08 : 0);
    const arcScale = Math.max(0.64, 1 - (t / 20) * 0.24 - (isBoss ? 0.08 : 0));
    const defArcDeg = mg.defArcBonusDeg || getBraceDefArcBonusDeg();
    mg.speed = (BRACE_SPEEDS[idx] || 4.85) * spdScale * (reduced ? 0.80 : 1.0);
    const rawDeg = ((BRACE_ARC_DEGS[idx] || 20) * arcScale) + defArcDeg;
    mg.halfArc = (rawDeg * Math.PI / 180) / 2;
    // Strict >= 42ms 60Hz full-arc floor (0.0215 * speed half-arc => >= 43ms window)
    mg.halfArc = Math.max(mg.halfArc, 0.0215 * mg.speed);
    mg.targetDist = 2.05 + Math.random() * 2.05;
    mg.travel = 0;
  }

  function startBraceMinigame() {
    if (!session) return;
    const mg = {
      kind: "brace",
      tier: getEncTier(),
      isBoss: isBossEncounter(),
      defArcBonusDeg: getBraceDefArcBonusDeg(),
      defBonusMaxPct: getBraceDefBonusMaxPct(),
      hits: 0,
      maxHits: BRACE_MAX_HITS,
      spawnAngle: -Math.PI / 2,
      dir: Math.random() < 0.5 ? 1 : -1,
      travel: 0,
      targetDist: 2.5,
      halfArc: 0.5,
      speed: BRACE_SPEEDS[0],
      flash: null,
      waves: [],
      ending: false,
      completed: false,
      endTimer: 0,
      resolved: false
    };
    spawnBraceTarget(mg);
    session.minigame = mg;
    session.braceResult = null;
    session.phase = "BRACE_DIAL";
    session.phaseTime = 0;
    session.phaseGuardSec = 0.14;
    const canvas = document.getElementById("minigameCanvas");
    if (canvas) {
      canvas.width = BRACE_W;
      canvas.height = BRACE_H;
      canvas.style.aspectRatio = BRACE_W + " / " + BRACE_H;
    }
    const title = document.getElementById("minigameTitle");
    if (title) title.textContent = "BRACE";
    renderMinigamePips(0, BRACE_MAX_HITS, "#4ce08a");
    const fill = document.getElementById("minigameTimerFill");
    if (fill) fill.style.width = "0%";
    showActionDeck("minigame");
    drawMinigameCanvas();
  }

  function finishBraceMinigame(completed) {
    if (!session || !session.minigame || session.minigame.ending || session.minigame.resolved) return;
    const mg = session.minigame;
    mg.ending = true;
    mg.completed = !!completed;
    mg.endTimer = 0.22;
  }

  function calcBraceRedPct(mg, hits) {
    const base = Math.min(40, hits * BRACE_PCT_PER_HIT);
    const defMax = (mg && typeof mg.defBonusMaxPct === "number") ? mg.defBonusMaxPct : getBraceDefBonusMaxPct();
    const bonus = Math.round(defMax * (hits / BRACE_MAX_HITS));
    return Math.min(48, base + bonus);
  }

  function commitBraceMinigameResult() {
    if (!session || !session.minigame || session.minigame.resolved) return;
    const mg = session.minigame;
    mg.resolved = true;
    const hits = Math.max(0, Math.min(BRACE_MAX_HITS, mg.hits || 0));
    const redPct = calcBraceRedPct(mg, hits);
    session.braceResult = {
      hits: hits,
      maxHits: BRACE_MAX_HITS,
      redPct: redPct,
      perfect: hits >= BRACE_MAX_HITS
    };
    session.qteOutcome = "BRACE";
    session.qteResolved = true;
    session.minigame = null;
    enterMinigameClearBeat(redPct > 0 ? ("BRACED -" + redPct + "%!") : "BRACE MISSED!", redPct >= 32 ? "#4ce08a" : (redPct > 0 ? "#4fd1e8" : "#ff5c6c"));
  }

  function enterMinigameClearBeat(label, color) {
    if (!session) return;
    showActionDeck("none");
    if (label) {
      addPopup(CW * 0.5, Math.max(130, ARENA_WPN_Y - 16), label, color || "#ffd447", 1.25);
    }
    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    session.phase = "MG_CLEAR_BEAT";
    session.phaseTime = 0;
    session.mgClearDur = reduced ? 0.12 : 0.22;
  }

  function handleBraceDialTap() {
    if (!active || paused || !session || session.phase !== "BRACE_DIAL" || !session.minigame || session.minigame.ending || session.minigame.resolved || session.phaseGuardSec > 0) return;
    const mg = session.minigame;
    const curAngle = mg.spawnAngle + mg.dir * mg.travel;
    const err = Math.abs(mg.travel - mg.targetDist);
    const title = document.getElementById("minigameTitle");

    if (err <= mg.halfArc) {
      mg.hits++;
      const redPct = calcBraceRedPct(mg, mg.hits);
      mg.flash = { type: "hit", angle: curAngle, time: 0, text: "+" + BRACE_PCT_PER_HIT + "%" };
      if (!Array.isArray(mg.waves)) mg.waves = [];
      mg.waves.push({ time: 0, color: mg.hits >= mg.maxHits ? "#ff79c6" : "#6ee787" });
      if (title) title.textContent = "BRACE -" + redPct + "%";
      renderMinigamePips(mg.hits, mg.maxHits, "#4ce08a");
      if (mg.hits >= mg.maxHits) {
        if (typeof SFX !== "undefined") {
          if (SFX.ironBrace) SFX.ironBrace();
          else if (SFX.parry) SFX.parry();
          else if (SFX.braceTick) SFX.braceTick(9);
        }
        finishBraceMinigame(true);
      } else {
        if (typeof SFX !== "undefined" && SFX.braceTick) SFX.braceTick(mg.hits * 2 - 1);
        mg.dir = -mg.dir;
        mg.spawnAngle = curAngle;
        spawnBraceTarget(mg);
      }
    } else {
      mg.flash = { type: "miss", angle: curAngle, time: 0, text: "MISS!" };
      if (typeof SFX !== "undefined") {
        if (SFX.braceMiss) SFX.braceMiss();
        else if (SFX.unslot) SFX.unslot();
        else if (SFX.denied) SFX.denied();
      }
      finishBraceMinigame(false);
    }
  }

  function drawMinigameCanvas() {
    const canvas = getCachedEl("minigameCanvas");
    if (!canvas || !session || !session.minigame) return;
    const mg = session.minigame;
    const ctx = getCachedCtx("minigameCanvas", "__minigameCtx");
    if (!ctx) return;
    const lw = mg.kind === "counter" ? COUNTER_W : (mg.kind === "brace" ? BRACE_W : PARRY_W);
    const lh = mg.kind === "counter" ? COUNTER_H : (mg.kind === "brace" ? BRACE_H : PARRY_H);
    syncHiDPICanvas(canvas, ctx, lw, lh);

    ctx.clearRect(0, 0, lw, lh);
    if (mg.kind === "parry") {
      ctx.fillStyle = "rgba(14, 10, 26, 0.44)";
      ctx.beginPath();
      ctx.roundRect(10, 10, lw - 20, lh - 20, 14);
      ctx.fill();
    } else if (mg.kind === "counter") {
      ctx.fillStyle = "rgba(14, 10, 26, 0.44)";
      ctx.beginPath();
      ctx.roundRect(10, 12, lw - 20, lh - 24, 14);
      ctx.fill();
    } else {
      ctx.fillStyle = "rgba(14, 10, 26, 0.36)";
      ctx.beginPath();
      ctx.arc(lw / 2, lh / 2, Math.min(lw, lh) * 0.44, 0, Math.PI * 2);
      ctx.fill();
    }

    if (mg.kind === "parry") {
      const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
      const pTier = typeof mg.tier === "number" ? mg.tier : getEncTier();
      const watchPhase = session.phase === "PARRY_WATCH";
      const showCount = watchPhase
        ? Math.min(mg.target.length, Math.floor(Math.max(0, session.phaseTime - 0.14) / ((mg.watchDur - 0.22) / Math.max(1, mg.target.length))) + 1)
        : 0;
      const pureBeacon = watchPhase && !reduced && pTier >= 15;
      const fadeTrail = watchPhase && !reduced && pTier >= 5 && pTier < 15;
      const watchStartIdx = pureBeacon ? Math.max(0, showCount - 1) : (fadeTrail ? Math.max(0, showCount - 2) : 0);

      // Draw watch preview lines OR player's swipe path
      const drawSeq = watchPhase ? mg.target.slice(watchStartIdx, showCount) : mg.playerPath;
      if (!pureBeacon && drawSeq.length >= 2) {
        ctx.save();
        ctx.strokeStyle = watchPhase ? "#ffd447" : "#4fd1e8";
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        for (let i = 0; i < drawSeq.length; i++) {
          const pt = getParryNodePos(drawSeq[i]);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        if (!watchPhase && mg.dragging && mg.lastPtr) {
          ctx.lineTo(mg.lastPtr.x, mg.lastPtr.y);
        }
        ctx.stroke();
        ctx.restore();
      } else if (!watchPhase && drawSeq.length === 1 && mg.dragging && mg.lastPtr) {
        const pt = getParryNodePos(drawSeq[0]);
        ctx.strokeStyle = "rgba(79, 209, 232, 0.7)";
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(mg.lastPtr.x, mg.lastPtr.y);
        ctx.stroke();
      }

      const nowMs = performance.now();
      for (let i = 0; i < 9; i++) {
        const pt = getParryNodePos(i);
        const relWatchIdx = watchPhase ? drawSeq.indexOf(i) : -1;
        const wIdx = relWatchIdx !== -1 ? (watchStartIdx + relWatchIdx) : -1;
        const pIdx = !watchPhase ? mg.playerPath.indexOf(i) : -1;
        const activeWatch = relWatchIdx !== -1;
        const activePlay = pIdx !== -1;
        const isLatest = activeWatch && wIdx === showCount - 1;
        // Transient 180ms press & elastic rebound (never stays permanently depressed)
        let pressScale = 1;
        let pressGlow = 0;
        const pressedTs = mg.pressAt && mg.pressAt[i];
        if (pressedTs) {
          const dtMs = nowMs - pressedTs;
          if (dtMs >= 0 && dtMs < 180) {
            const u = dtMs / 180;
            pressScale = u < 0.35 ? (1 - (u / 0.35) * 0.16) : (0.84 + ((u - 0.35) / 0.65) * 0.16);
            pressGlow = 1 - u;
          }
        }
        const nodeR = (isLatest ? 23 : 20) * pressScale;

        if (pressGlow > 0.02) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, nodeR + (1 - pressGlow) * 14, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(127, 240, 255, " + (pressGlow * 0.85).toFixed(2) + ")";
          ctx.lineWidth = 3 * pressGlow;
          ctx.stroke();
          ctx.restore();
        }

        const parrySprite = activePlay
          ? getCombatUIArtImage("parryActive")
          : (activeWatch ? getCombatUIArtImage("parryCue") : getCombatUIArtImage("parryIdle"));
        if (parrySprite) {
          const drawSz = Math.round(nodeR * 2.55);
          ctx.save();
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(parrySprite, pt.x - drawSz / 2, pt.y - drawSz / 2, drawSz, drawSz);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, nodeR, 0, Math.PI * 2);
          ctx.fillStyle = activeWatch ? "rgba(255, 212, 71, 0.25)" : (activePlay ? "rgba(79, 209, 232, 0.26)" : "#1d1931");
          ctx.fill();
          ctx.lineWidth = isLatest ? 3.5 : 2.5;
          ctx.strokeStyle = activeWatch ? "#ffd447" : (activePlay ? "#4fd1e8" : "#49406e");
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 8 * pressScale, 0, Math.PI * 2);
          ctx.fillStyle = activeWatch ? "#ffe88f" : (activePlay ? "#7ff0ff" : "#7c739e");
          ctx.fill();
        }

        if (activeWatch && !pureBeacon) {
          ctx.save();
          ctx.font = "900 14px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = "#120d1d";
          ctx.strokeText(String(wIdx + 1), pt.x, pt.y + 1);
          ctx.fillStyle = "#fff8dc";
          ctx.fillText(String(wIdx + 1), pt.x, pt.y + 1);
          ctx.restore();
        }
      }
      const parryFrameImg = getCombatUIArtImage("parry");
      if (parryFrameImg) {
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(parryFrameImg, 0, 0, PARRY_W, PARRY_H);
        ctx.restore();
      }
    } else if (mg.kind === "counter") {
      const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
      const cTier = typeof mg.tier === "number" ? mg.tier : getEncTier();
      const hideCheatRing = !reduced && cTier >= 3;
      const hideBeatTicks = !reduced && cTier >= 10;
      const watchPhase = session.phase === "COUNTER_WATCH";
      const elapsedReplay = session.phaseTime - mg.leadInDur;

      // Guide bar inset cleanly inside ui_counter_frame safe area
      const barX = 36;
      const barW = COUNTER_W - 72;
      const barY = 42;
      ctx.fillStyle = "#211c36";
      ctx.fillRect(barX, barY, barW, 8);
      if (!watchPhase) {
        if (!mg.rhythmMode) {
          const remRatio = Math.max(0, Math.min(1, 1 - session.phaseTime / Math.max(0.1, mg.inputDur)));
          ctx.fillStyle = remRatio > 0.45 ? "#6ee787" : (remRatio > 0.22 ? "#ffd447" : "#ff5c6c");
          ctx.fillRect(barX, barY, barW * remRatio, 8);
        } else {
          const span = Math.max(0.5, (mg.cueTimes[mg.cueTimes.length - 1] - mg.cueTimes[0]) + 0.35);
          const rel = elapsedReplay / span;
          if (elapsedReplay < 0) {
            const leadPct = 1 - Math.abs(elapsedReplay) / Math.max(0.1, mg.leadInDur);
            ctx.fillStyle = "#ff9f43";
            ctx.fillRect(barX, barY, barW * Math.max(0, leadPct), 8);
          } else {
            ctx.fillStyle = "#6ee787";
            ctx.fillRect(barX, barY, barW * Math.max(0, Math.min(1, rel)), 8);
          }
          // Beat tick markers (hidden at T10+ unless Reduced Motion)
          if (!hideBeatTicks) {
            for (let i = 0; i < mg.cueTimes.length; i++) {
              const bx = barX + ((mg.cueTimes[i] - mg.cueTimes[0]) / span) * barW;
              ctx.fillStyle = i < mg.tapIndex ? "#4a4366" : "#ffd447";
              ctx.fillRect(bx - 1.5, barY - 2, 3, 12);
            }
          }
        }
      } else {
        ctx.fillStyle = "#ffd447";
        ctx.fillRect(barX, barY, barW * Math.min(1, session.phaseTime / Math.max(0.1, mg.watchDur)), 8);
      }

      const nowMsC = performance.now();
      for (let i = 0; i < mg.pads.length; i++) {
        const p = mg.pads[i];
        let lit = 0;
        if (watchPhase) {
          const dtCue = session.phaseTime - mg.cueTimes[i];
          if (dtCue >= 0 && dtCue <= 0.34) lit = 1 - dtCue / 0.34;
        }
        const alreadyDone = !watchPhase && i < mg.tapIndex;
        const isCurrentRing = !watchPhase && elapsedReplay >= -0.05 && i === mg.tapIndex;
        // Transient 180ms press & rebound animation on tap (never stays permanently depressed)
        let pressScale = 1;
        let pressGlow = 0;
        const pressedTs = mg.pressAt && mg.pressAt[p.id];
        if (pressedTs) {
          const dtMs = nowMsC - pressedTs;
          if (dtMs >= 0 && dtMs < 180) {
            const u = dtMs / 180;
            pressScale = u < 0.35 ? (1 - (u / 0.35) * 0.16) : (0.84 + ((u - 0.35) / 0.65) * 0.16);
            pressGlow = 1 - u;
          }
        }
        const rBase = 25 * pressScale;

        if (pressGlow > 0.02) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(p.x, p.y, rBase + (1 - pressGlow) * 16, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(255, 212, 71, " + (pressGlow * 0.88).toFixed(2) + ")";
          ctx.lineWidth = 3 * pressGlow;
          ctx.stroke();
          ctx.restore();
        }

        const wrongTs = mg.wrongAt && mg.wrongAt[p.id];
        const isWrongFlash = !!(wrongTs && (nowMsC - wrongTs) >= 0 && (nowMsC - wrongTs) < 220);
        const isPressedDown = !!(pressedTs && (nowMsC - pressedTs) >= 0 && (nowMsC - pressedTs) < 140);
        const counterSprite = isWrongFlash
          ? getCombatUIArtImage("counterWrong")
          : (isPressedDown
            ? getCombatUIArtImage("counterPressed")
            : (lit > 0.05
              ? getCombatUIArtImage("counterCue")
              : (alreadyDone
                ? getCombatUIArtImage("counterDone")
                : getCombatUIArtImage("counterIdle"))));

        if (counterSprite) {
          const drawSz = Math.round((rBase + lit * 3.5) * 2.45);
          const pressYOff = isPressedDown ? 2.5 : 0;
          ctx.save();
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(counterSprite, p.x - drawSz / 2, p.y - drawSz / 2 + pressYOff, drawSz, drawSz);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, rBase + lit * 4, 0, Math.PI * 2);
          ctx.fillStyle = lit > 0.05
            ? ("rgba(255, 212, 71, " + (0.28 + lit * 0.55).toFixed(2) + ")")
            : (pressGlow > 0.05 ? "rgba(255, 212, 71, 0.24)" : (alreadyDone ? "#191529" : "#221d38"));
          ctx.fill();
          ctx.lineWidth = (lit > 0.05 || pressGlow > 0.05) ? 3.5 : 2.5;
          ctx.strokeStyle = (lit > 0.05 || pressGlow > 0.05) ? "#ffd447" : (alreadyDone ? "#36304d" : "#6a6091");
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(p.x, p.y, 8 * pressScale, 0, Math.PI * 2);
          ctx.fillStyle = (lit > 0.05 || pressGlow > 0.05) ? "#fff6c2" : (alreadyDone ? "#3c3657" : "#9c94c0");
          ctx.fill();
        }

        // Subtle shrinking beat cue ring on next expected pad (rhythm mode only)
        if (mg.rhythmMode && !hideCheatRing && isCurrentRing && !watchPhase) {
          const targetRel = mg.cueTimes[i] - mg.cueTimes[0];
          const toGo = targetRel - elapsedReplay;
          if (toGo >= -0.25 && toGo <= 0.65) {
            const ringR = rBase + Math.max(0, toGo) * 36;
            ctx.beginPath();
            ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
            ctx.strokeStyle = Math.abs(toGo) <= 0.08 ? "rgba(255, 212, 71, 0.72)" : "rgba(110, 231, 135, 0.38)";
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }
      }

      // Draw short tap feedback text
      for (let i = mg.tapFeedback.length - 1; i >= 0; i--) {
        const fb = mg.tapFeedback[i];
        ctx.font = "900 11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = fb.color;
        ctx.globalAlpha = Math.max(0, 1 - fb.time / 0.55);
        ctx.fillText(fb.text, fb.x, fb.y - 30 - fb.time * 22);
        ctx.globalAlpha = 1;
      }
      const counterFrameImg = getCombatUIArtImage("counter");
      if (counterFrameImg) {
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(counterFrameImg, 0, 0, COUNTER_W, COUNTER_H);
        ctx.restore();
      }
    } else if (mg.kind === "brace") {
      const cx = BRACE_W / 2;
      const cy = BRACE_H / 2;
      const R = 96;
      const targetCenter = mg.spawnAngle + mg.dir * mg.targetDist;
      const a0 = targetCenter - mg.halfArc;
      const a1 = targetCenter + mg.halfArc;
      const curAngle = mg.spawnAngle + mg.dir * mg.travel;
      const zoneColor = mg.hits >= BRACE_MAX_HITS - 1 ? "#ff79c6" : (mg.hits >= 3 ? "#ffd447" : "#4fd1e8");
      const redPct = calcBraceRedPct(mg, mg.hits);

      // Outer shield rim & dark dial track (uses HD ui_brace_frame when dropped in, procedural fallback otherwise)
      const braceFrameImg = getCombatUIArtImage("brace");
      if (braceFrameImg) {
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(braceFrameImg, 0, 0, BRACE_W, BRACE_H);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(cx, cy, R + 13, 0, Math.PI * 2);
        ctx.fillStyle = "#191529";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#3c3361";
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.lineWidth = 18;
      ctx.strokeStyle = "#262040";
      ctx.stroke();

      // Target arc zone
      if (!mg.ending || mg.completed) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R, a0, a1);
        ctx.lineWidth = 18;
        ctx.lineCap = "butt";
        ctx.strokeStyle = zoneColor;
        ctx.globalAlpha = mg.ending ? 0.9 : 0.78;
        ctx.stroke();

        // Crisp white zone boundary ticks
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.92;
        [a0, a1].forEach(ang => {
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * (R - 11), cy + Math.sin(ang) * (R - 11));
          ctx.lineTo(cx + Math.cos(ang) * (R + 11), cy + Math.sin(ang) * (R + 11));
          ctx.stroke();
        });
        ctx.restore();
      }

      // 5 inner streak pips
      for (let i = 0; i < BRACE_MAX_HITS; i++) {
        const segSpan = (Math.PI * 2) / BRACE_MAX_HITS;
        const sa = -Math.PI / 2 + i * segSpan + 0.08;
        const sb = -Math.PI / 2 + (i + 1) * segSpan - 0.08;
        ctx.beginPath();
        ctx.arc(cx, cy, R - 20, sa, sb);
        ctx.lineWidth = 5;
        ctx.strokeStyle = i < mg.hits ? (i >= BRACE_MAX_HITS - 1 ? "#ff79c6" : (i >= 3 ? "#ffd447" : "#6ee787")) : "#30284c";
        ctx.stroke();
      }

      // Shockwave ring VFX on Brace hits
      if (Array.isArray(mg.waves) && mg.waves.length) {
        for (let wi = 0; wi < mg.waves.length; wi++) {
          const w = mg.waves[wi];
          const wp = Math.min(1, w.time / 0.34);
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, R + wp * 30, 0, Math.PI * 2);
          ctx.lineWidth = 5 * (1 - wp * 0.75);
          ctx.strokeStyle = w.color || "#6ee787";
          ctx.globalAlpha = Math.max(0, (1 - wp) * 0.85);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Flash ring on hit or miss
      if (mg.flash) {
        const p = Math.min(1, mg.flash.time / 0.25);
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R + p * 10, 0, Math.PI * 2);
        ctx.lineWidth = 4 * (1 - p * 0.6);
        ctx.strokeStyle = mg.flash.type === "hit" ? "#6ee787" : "#ff5c6c";
        ctx.globalAlpha = Math.max(0, 1 - p);
        ctx.stroke();
        ctx.restore();
      }

      // Rotating pointer needle + glowing tip
      const nx = cx + Math.cos(curAngle) * (R + 10);
      const ny = cy + Math.sin(curAngle) * (R + 10);
      const bx = cx + Math.cos(curAngle) * (R - 14);
      const by = cy + Math.sin(curAngle) * (R - 14);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(nx, ny);
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      ctx.strokeStyle = mg.flash && mg.flash.type === "miss" ? "#ff5c6c" : "#ffffff";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx + Math.cos(curAngle) * R, cy + Math.sin(curAngle) * R, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = mg.flash && mg.flash.type === "miss" ? "#ff5c6c" : "#ffd447";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#120d1d";
      ctx.stroke();

      // Center readout
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "900 28px sans-serif";
      ctx.fillStyle = mg.hits >= BRACE_MAX_HITS ? "#ff79c6" : (mg.hits >= 6 ? "#ffd447" : "#ffffff");
      ctx.fillText(mg.hits + "/" + BRACE_MAX_HITS, cx, cy - 8);
      ctx.font = "800 12px sans-serif";
      ctx.fillStyle = redPct > 0 ? "#6ee787" : "#b0a4d4";
      ctx.fillText("-" + redPct + "% DMG", cx, cy + 16);

      if (mg.flash && mg.flash.text) {
        ctx.font = "900 12px sans-serif";
        ctx.fillStyle = mg.flash.type === "hit" ? "#6ee787" : "#ff5c6c";
        ctx.globalAlpha = Math.max(0, 1 - mg.flash.time / 0.28);
        ctx.fillText(mg.flash.text, cx, cy + 35);
        ctx.globalAlpha = 1;
      }
    }
  }

  function canvasEventToLogical(canvas, e, lw, lh) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * lw,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * lh
    };
  }

  function attachMinigameListeners() {
    detachMinigameListeners();
    const canvas = document.getElementById("minigameCanvas");
    const deck = document.getElementById("minigameDeck");
    if (!canvas) return;
    const onDeckDown = function (e) {
      if (!active || paused || !session || !session.minigame) return;
      const mg = session.minigame;
      if (session.phase === "BRACE_DIAL" && mg.kind === "brace") {
        if (e.target && e.target.closest && e.target.closest("button")) return;
        e.preventDefault();
        handleBraceDialTap();
        drawMinigameCanvas();
      }
    };
    const onDown = function (e) {
      if (!active || paused || !session || !session.minigame) return;
      const mg = session.minigame;
      if (session.phase === "PARRY_SWIPE" && mg.kind === "parry") {
        e.preventDefault();
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
        const pt = canvasEventToLogical(canvas, e, PARRY_W, PARRY_H);
        mg.dragging = true;
        mg.lastPtr = pt;
        mg.draggedMulti = false;
        mg.tapCount++;
        for (let i = 0; i < 9; i++) {
          const np = getParryNodePos(i);
          if (Math.hypot(pt.x - np.x, pt.y - np.y) <= 30) {
            tryAddParryNode(i, false);
            break;
          }
        }
        drawMinigameCanvas();
      } else if (session.phase === "COUNTER_TAP" && mg.kind === "counter") {
        e.preventDefault();
        const pt = canvasEventToLogical(canvas, e, COUNTER_W, COUNTER_H);
        let hitIdx = -1;
        let bestDist = 36;
        for (let i = 0; i < mg.pads.length; i++) {
          const d = Math.hypot(pt.x - mg.pads[i].x, pt.y - mg.pads[i].y);
          if (d <= bestDist) { bestDist = d; hitIdx = mg.pads[i].id; }
        }
        if (hitIdx !== -1) handleCounterPadTap(hitIdx);
        else handleCounterPadTap(-1);
        drawMinigameCanvas();
      } else if (session.phase === "BRACE_DIAL" && mg.kind === "brace" && !deck) {
        e.preventDefault();
        handleBraceDialTap();
        drawMinigameCanvas();
      }
    };
    const onMove = function (e) {
      if (!active || paused || !session || session.phase !== "PARRY_SWIPE" || !session.minigame || !session.minigame.dragging) return;
      e.preventDefault();
      const mg = session.minigame;
      const prev = mg.lastPtr;
      const pt = canvasEventToLogical(canvas, e, PARRY_W, PARRY_H);
      mg.lastPtr = pt;
      for (let i = 0; i < 9; i++) {
        const np = getParryNodePos(i);
        const direct = Math.hypot(pt.x - np.x, pt.y - np.y) <= 30;
        const along = prev ? distPointToSeg(np.x, np.y, prev.x, prev.y, pt.x, pt.y) <= 22 : false;
        if (direct || along) {
          tryAddParryNode(i, true);
        }
      }
      drawMinigameCanvas();
    };
    const onUp = function (e) {
      if (!session || !session.minigame || session.minigame.kind !== "parry") return;
      const mg = session.minigame;
      if (mg.dragging) {
        mg.dragging = false;
        mg.lastPtr = null;
        if (mg.draggedMulti && !mg.resolved) {
          resolveParryMinigame();
        }
      }
    };
    const modalEl = document.getElementById("battleModal");
    const onTouchMoveLock = function (e) {
      if (!active || paused || !session) return;
      if (session.phase === "PARRY_SWIPE" || session.phase === "COUNTER_TAP" || session.phase === "BRACE_DIAL") {
        e.preventDefault();
      }
    };
    if (deck) deck.addEventListener("pointerdown", onDeckDown);
    if (modalEl) modalEl.addEventListener("touchmove", onTouchMoveLock, { passive: false });
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    minigameBindings = { canvas: canvas, deck: deck, modalEl: modalEl, onDeckDown: onDeckDown, onTouchMoveLock: onTouchMoveLock, onDown: onDown, onMove: onMove, onUp: onUp };
  }

  function detachMinigameListeners() {
    if (!minigameBindings) return;
    const b = minigameBindings;
    if (b.deck && b.onDeckDown) b.deck.removeEventListener("pointerdown", b.onDeckDown);
    if (b.modalEl && b.onTouchMoveLock) b.modalEl.removeEventListener("touchmove", b.onTouchMoveLock);
    b.canvas.removeEventListener("pointerdown", b.onDown);
    b.canvas.removeEventListener("pointermove", b.onMove);
    b.canvas.removeEventListener("pointerup", b.onUp);
    b.canvas.removeEventListener("pointercancel", b.onUp);
    minigameBindings = null;
  }

  function finishBattle(outcome) {
    if (!session) return;
    session.phase = "DONE";
    session.outcome = outcome;
    active = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }

    const titleEl = document.getElementById("bResultTitle");
    const subEl = document.getElementById("bResultSub");
    const rewEl = document.getElementById("bResultReward");
    const sellBtn = document.getElementById("bSellAfterWinBtn");
    const portEl = document.getElementById("bResultPortrait");
    const forfeitBtn = document.getElementById("forfeitBattleBtn");
    if (forfeitBtn) forfeitBtn.style.display = "none";

    showActionDeck("result");
    if (portEl && session.rival && session.rival.customerId) {
      const cid = session.rival.customerId;
      if (typeof AvatarRenderer !== "undefined" && AvatarRenderer.setReactionPortrait) {
        AvatarRenderer.setReactionPortrait(portEl, cid, outcome === "WIN" ? "ko_cry" : "win_gloat");
      } else if (typeof AvatarRenderer !== "undefined" && AvatarRenderer.renderReactionPortraitURL) {
        portEl.src = AvatarRenderer.renderReactionPortraitURL(cid, outcome === "WIN" ? "ko_cry" : "win_gloat");
        portEl.className = "b-res-portrait hd-portrait";
      } else if (typeof SpriteEngine !== "undefined") {
        portEl.src = outcome === "WIN"
          ? (SpriteEngine.getCustomerDefeatURL ? SpriteEngine.getCustomerDefeatURL(cid) : SpriteEngine.getCustomerURL(cid))
          : SpriteEngine.getCustomerURL(cid);
        portEl.className = "b-res-portrait" + (SpriteEngine.hasHDCustomer && SpriteEngine.hasHDCustomer(cid) ? " hd-portrait" : "");
      }
      portEl.alt = session.rival.name + (outcome === "WIN" ? " defeated" : " victorious");
    }
    const quoteEl = document.getElementById("bResultQuote");
    if (quoteEl && session.rival && session.rival.customerId) {
      const line = (typeof RivalPersonas !== "undefined" && RivalPersonas.pickLine)
        ? RivalPersonas.pickLine(session.rival.customerId, outcome === "WIN" ? "loseLines" : "winLines", "Good clash!")
        : "Good clash!";
      quoteEl.textContent = '"' + line + '"';
    }

    const m = session.matchup;
    const wager = session.wager || 0;
    const ws = session.wagerSpec || computeWagerSpec(session.playerWeapon, session.rival, 999999, "low");
    const baseReward = (typeof session.scaledBaseRewardOverride === "number")
      ? session.scaledBaseRewardOverride
      : (ws ? ws.scaledBaseReward : m.totalReward);
    const wagerProfit = (outcome === "WIN" && wager > 0)
      ? (typeof session.wagerProfitOverride === "number" ? session.wagerProfitOverride : ws.wagerProfit)
      : 0;
    const discoBonus = (outcome === "WIN" && session.discoBonusActive) ? Math.round(baseReward * 0.25) : 0;
    const royalBonusPct = (outcome === "WIN" && session.royalCoinBonusPct > 0) ? Math.min(40, session.royalCoinBonusPct) : 0;
    const royalBonus = royalBonusPct > 0 ? Math.round(baseReward * (royalBonusPct / 100)) : 0;
    const antiFlexBonus = (outcome === "WIN" && session.playerWeapon && session.playerWeapon.isAntiSynergy) ? (baseReward + discoBonus + royalBonus) : 0;
    const totalReward = outcome === "WIN" ? (baseReward + discoBonus + royalBonus + antiFlexBonus + wagerProfit) : 0;
    const payout = outcome === "WIN" ? (wager + totalReward) : 0;
    const newWins = outcome === "WIN" ? ((session.playerWeapon.wins || 0) + 1) : (session.playerWeapon.wins || 0);
    const nextStreak = getStreakChallenge(newWins);
    const supplyDrop = !!(outcome === "WIN" && session.rival.isGateBoss);
    const isExhibition = !!(ws && ws.isExhibition);

    const playDefeatAudio = () => {
      if (typeof Music !== "undefined" && Music.canPlayStinger && Music.canPlayStinger("defeat")) {
        Music.playStinger("defeat", -6).then((ok) => {
          if (!ok && typeof SFX !== "undefined" && SFX.defeat) SFX.defeat();
        });
        if (typeof SFX !== "undefined" && SFX.vibrate) SFX.vibrate([35, 30, 45]);
      } else if (typeof SFX !== "undefined" && SFX.defeat) {
        SFX.defeat();
      }
    };

    if (outcome === "WIN") {
      if (typeof SFX !== "undefined" && SFX.vibrate) SFX.vibrate([18, 16, 26, 16, 36]);
      if (typeof Music !== "undefined" && Music.setState) Music.setState("victory", { staggerSec: 0 });
      if (titleEl) {
        titleEl.textContent = isExhibition ? "EXHIBITION WIN!" : (m.isUnderdog ? "UNDERDOG VICTORY!" : "VICTORY!");
        titleEl.style.color = "var(--gold)";
      }
      if (subEl) {
        subEl.innerHTML = isExhibition
          ? ('<span class="b-res-streak-pill">EXHIBITION</span>')
          : (session.playerWeapon.name + ' <span class="b-res-streak-pill">&#127942; ' + newWins + 'W</span>');
      }
      if (rewEl) {
        const extra = [];
        if (discoBonus > 0) extra.push("Disco +&#9733;" + discoBonus);
        if (royalBonus > 0) extra.push("Royal +&#9733;" + royalBonus);
        const exTxt = extra.length ? (' <span class="b-res-bonus-chip">' + extra.join(" &middot; ") + '</span>') : "";
        rewEl.style.display = "block";
        rewEl.innerHTML = "+&#9733;" + totalReward + exTxt;
        rewEl.style.color = "var(--gold)";
      }
      if (sellBtn) {
        const pw = session.playerWeapon;
        const pwPaid = pw ? (typeof pw.paidCraftCost === "number" ? pw.paidCraftCost : (typeof pw.craftCost === "number" ? pw.craftCost : 0)) : 0;
        const pwUnsellable = !!(pw && (pw.isSellable === false || pwPaid <= 0));
        sellBtn.classList.remove("act-scrap");
        if (pwUnsellable) {
          sellBtn.style.display = "none";
        } else {
          sellBtn.style.display = "inline-flex";
          sellBtn.textContent = "SELL WEAPON";
        }
      }
    } else if (outcome === "GATE_DEFEAT") {
      playDefeatAudio();
      if (titleEl) {
        titleEl.textContent = "DEFEAT";
        titleEl.style.color = "var(--orange)";
      }
      if (subEl) {
        subEl.innerHTML = '<span class="b-res-safe-pill">&#128737; SAFE</span> ' + session.playerWeapon.name;
      }
      if (rewEl) {
        if (wager > 0) {
          rewEl.style.display = "block";
          rewEl.textContent = "-★" + wager;
          rewEl.style.color = "var(--red)";
        } else {
          rewEl.style.display = "none";
          rewEl.textContent = "";
        }
      }
      if (sellBtn) sellBtn.style.display = "none";
    } else if (outcome === "SHIELD_SAVE") {
      if (titleEl) { titleEl.textContent = "SAVED"; titleEl.style.color = "var(--cyan)"; }
      if (subEl) subEl.innerHTML = '<span class="b-res-safe-pill">&#128737; SHIELD SAVE</span> ' + session.playerWeapon.name;
      if (rewEl) {
        if (wager > 0) {
          rewEl.style.display = "block";
          rewEl.textContent = "-★" + wager;
          rewEl.style.color = "var(--red)";
        } else {
          rewEl.style.display = "none";
          rewEl.textContent = "";
        }
      }
      if (sellBtn) sellBtn.style.display = "none";
    } else {
      playDefeatAudio();
      if (titleEl) { titleEl.textContent = "SHATTERED"; titleEl.style.color = "var(--red)"; }
      if (subEl) subEl.textContent = session.playerWeapon.name;
      if (rewEl) {
        if (wager > 0) {
          rewEl.style.display = "block";
          rewEl.textContent = "-★" + wager;
          rewEl.style.color = "var(--red)";
        } else {
          rewEl.style.display = "none";
          rewEl.textContent = "";
        }
      }
      if (sellBtn) sellBtn.style.display = "none";
    }

    if (typeof session.onComplete === "function") {
      const cb = session.onComplete;
      session.onComplete = null;
      cb({
        outcome: outcome,
        playerWeapon: session.playerWeapon,
        rival: session.rival,
        matchup: m,
        isUnderdog: m.isUnderdog,
        wager: wager,
        wagerProfit: wagerProfit,
        payout: payout,
        totalReward: totalReward,
        baseReward: baseReward,
        discoBonus: discoBonus,
        royalBonus: royalBonus,
        antiFlexBonus: antiFlexBonus,
        isExhibition: isExhibition,
        supplyDrop: supplyDrop,
        braceSpent: session.braceSpentCount || 0,
        parrySpent: session.parrySpentCount || 0,
        counterSpent: session.counterSpentCount || 0,
        ladderClearedBefore: session.ladderClearedBefore,
        nextStageLabel: session.nextStageLabel,
        nextStageUnlocked: session.nextStageUnlocked,
        underdogBonus: outcome === "WIN" ? m.underdogBonus : 0,
        rookieFreshActive: !!session.rookieFreshActive,
        bossMutationWitnessed: session.bossMutationWitnessed || null,
        bestHit: session.bestPlayerHit || 0,
        durationSec: Math.max(1, Math.round(((Date.now() - (session.startedAt || Date.now())) / 1000) * 10) / 10),
        quotesSeen: Array.isArray(session.quotesSeen) ? session.quotesSeen.slice() : []
      });
    }
  }

  function triggerStrike() {
    if (!active || !session || session.phase !== "READY_STRIKE" || session.phaseGuardSec > 0) return;
    const res = evaluateStrike();
    if (res.grade === "CRIT") {
      session.critStreak = Math.min(3, (session.critStreak || 0) + 1);
      if (session.critStreak >= 3) {
        res.mult = 2.00;
        res.label = "SUPER CHARGED! ×3";
      } else if (session.critStreak === 2) {
        res.mult = 1.75;
        res.label = "ON FIRE! ×2";
      } else {
        res.mult = 1.55;
      }
      res.critStreak = session.critStreak;
    } else if (res.grade === "MISS") {
      session.critStreak = 0;
      res.critStreak = 0;
    } else {
      res.critStreak = session.critStreak || 0;
    }
    session.playerAfterimages = [];
    if (typeof SFX !== "undefined" && SFX.strikeConfirm) {
      SFX.strikeConfirm(res.grade, {
        motion: session.playerWeapon && session.playerWeapon.motion,
        effect: session.playerWeapon && session.playerWeapon.effect,
        traits: session.playerWeapon && session.playerWeapon.traits,
        silly: session.playerWeapon && session.playerWeapon.silly,
        battleType: session.playerWeapon && session.playerWeapon.battleType
      });
    }
    const m = session.matchup;
    const encTier = getEncTier();
    const pScalar = getPerHitScalar(session.playerWeapon.speed);
    let traitMult = 1.0;
    if (session.playerLoudFirstHit) {
      traitMult *= 1.25;
      session.playerLoudFirstHit = false;
    }
    const hasCosmic = hasWeaponTrait(session.playerWeapon, "COSMIC");
    const isVoidMut = !!(session.playerWeapon && session.playerWeapon.mutation && session.playerWeapon.mutation.id === "void");
    if (hasCosmic && (isVoidMut || (m.pMatch && m.pMatch.cosmicPierced))) {
      traitMult *= 1.10;
    }
    const dmg = Math.max(6, Math.round(tierHpRef(encTier) * 0.135 * pScalar * ratioFactor(m.pEff, m.rEff) * res.mult * traitMult * (0.94 + Math.random() * 0.12)));
    session.pendingPlayerDmg = dmg;
    session.pendingStrike = res;
    session.phase = "PLAYER_ANIM";
    session.phaseTime = 0;
    session.playerHitApplied = false;
    session.bouncyPending = false;
    const strikeBtn = document.getElementById("strikeBtn");
    if (strikeBtn) strikeBtn.disabled = true;
    const mutBtn = document.getElementById("mutBlastBtn");
    if (mutBtn) mutBtn.disabled = true;
    const fBtn = document.getElementById("forfeitBattleBtn");
    if (fBtn) fBtn.disabled = true;
    setBattleLog(res.label + " " + session.playerWeapon.name + " lunges!");
  }

  function triggerMutation() {
    if (!active || !session || session.phase !== "READY_STRIKE" || session.phaseGuardSec > 0) return;
    const mut = session.playerWeapon && session.playerWeapon.mutation;
    if (!mut || (session.playerMutCharges || 0) <= 0) return;

    if (typeof SFX !== "undefined" && SFX.mutCharge) SFX.mutCharge();

    session.playerMutCharges = Math.max(0, session.playerMutCharges - 1);
    session.playerWeapon.mutationCharges = session.playerMutCharges;
    if (session.playerMutCharges <= 0) session.playerWeapon.mutationDepleted = true;
    if (typeof session.onMutationSpent === "function") {
      try { session.onMutationSpent(session.playerWeapon.uid, session.playerMutCharges); } catch (_) {}
    }

    const m = session.matchup;
    const encTier = getEncTier();
    const rawRatio = ratioFactor(m.pEff, m.rEff);
    const typeFactor = mut.abilityKind === "true_nuke" ? Math.max(1.0, rawRatio) : rawRatio;
    const cosmicVoidMult = (hasWeaponTrait(session.playerWeapon, "COSMIC") && mut.id === "void") ? 1.10 : 1.0;
    const dmg = Math.max(10, Math.round(tierHpRef(encTier) * 0.165 * typeFactor * (mut.dmgMult || 1.0) * cosmicVoidMult * (0.95 + Math.random() * 0.10)));
    session.pendingMut = mut;
    session.pendingPlayerDmg = dmg;
    session.phase = "PLAYER_MUT_ANIM";
    session.phaseTime = 0;
    session.playerHitApplied = false;
    const strikeBtn = document.getElementById("strikeBtn");
    if (strikeBtn) strikeBtn.disabled = true;
    const fBtn = document.getElementById("forfeitBattleBtn");
    if (fBtn) fBtn.disabled = true;
    updateMutButtonUI();
    setBattleLog(mut.abilityName + "!! Burning 1 permanent charge!");
    triggerCutin({
      side: "left",
      mood: "attack",
      key: (session.playerAvatarId || "player") + "_atk",
      fallbackId: session.playerAvatarId || "player",
      usePlayerAvatar: true,
      accent: mut.color || "#4fd1e8",
      label: (mut.abilityName || "MUTATION!").toUpperCase(),
      dur: 1.05
    });
  }

  function triggerQte(kind) {
    if (!active || paused || !session || session.phase !== "RIVAL_QTE" || session.qteResolved || session.phaseGuardSec > 0) return;
    const mode = kind === "dodge" ? "brace" : kind;
    if (mode === "take_hit") {
      session.qteResolved = true;
      session.qteOutcome = "HIT";
      updateDefenseDeckButtons(false);
      startRivalAnimFromQte();
      return;
    }
    if (mode === "parry") {
      const stk = getCurrentStock("parry");
      if ((session.parryUsesLeft || 0) <= 0 || stk <= 0) {
        if (typeof SFX !== "undefined" && SFX.denied) SFX.denied();
        return;
      }
      session.parryUsesLeft = Math.max(0, (session.parryUsesLeft || 0) - 1);
      session.parrySpentCount = (session.parrySpentCount || 0) + 1;
      session.localParryStock = Math.max(0, (session.localParryStock || 0) - 1);
      if (typeof session.onTacticalSpent === "function") {
        try { session.onTacticalSpent("parry"); } catch (_) {}
      }
      emitCheckpoint();
      updateDefenseDeckButtons(false);
      if (typeof SFX !== "undefined" && SFX.qteSelect) SFX.qteSelect("parry");
      startParryMinigame();
      return;
    }
    if (mode === "counter") {
      const stk = getCurrentStock("counter");
      if ((session.counterUsesLeft || 0) <= 0 || stk <= 0) {
        if (typeof SFX !== "undefined" && SFX.denied) SFX.denied();
        return;
      }
      session.counterUsesLeft = Math.max(0, (session.counterUsesLeft || 0) - 1);
      session.counterSpentCount = (session.counterSpentCount || 0) + 1;
      session.localCounterStock = Math.max(0, (session.localCounterStock || 0) - 1);
      if (typeof session.onTacticalSpent === "function") {
        try { session.onTacticalSpent("counter"); } catch (_) {}
      }
      emitCheckpoint();
      updateDefenseDeckButtons(false);
      if (typeof SFX !== "undefined" && SFX.qteSelect) SFX.qteSelect("counter");
      startCounterMinigame();
      return;
    }
    // Paid single-use Brace Kit (5 rapid dial taps -> -40% + DEF bonus up to -48% + 10% ATB on 5/5)
    const bStk = getCurrentStock("brace");
    if ((session.braceUsesLeft || 0) <= 0 || bStk <= 0) {
      if (typeof SFX !== "undefined" && SFX.denied) SFX.denied();
      return;
    }
    session.braceUsesLeft = Math.max(0, (session.braceUsesLeft || 0) - 1);
    session.braceSpentCount = (session.braceSpentCount || 0) + 1;
    session.localBraceStock = Math.max(0, (session.localBraceStock || 0) - 1);
    if (typeof session.onTacticalSpent === "function") {
      try { session.onTacticalSpent("brace"); } catch (_) {}
    }
    emitCheckpoint();
    updateDefenseDeckButtons(false);
    if (typeof SFX !== "undefined" && SFX.qteSelect) SFX.qteSelect("brace");
    startBraceMinigame();
  }

  function applyDmgToPlayer(amt) {
    if (!session || amt <= 0) return 0;
    let rem = Math.round(amt);
    if (session.playerShieldHp > 0) {
      const abs = Math.min(session.playerShieldHp, rem);
      session.playerShieldHp -= abs;
      rem -= abs;
      if (abs > 0) addPopup(ARENA_PX + 8, ARENA_WPN_Y - 52, "ROYAL -" + abs + "🛡", "#ffd447", 0.85);
    }
    if (rem > 0) {
      session.playerHp = Math.max(0, session.playerHp - rem);
      session.playerHitAnimSec = 0.72;
      session.playerHitAnimDur = 0.72;
    }
    return rem;
  }

  function applyDmgToRival(amt) {
    if (!session || amt <= 0) return 0;
    let rem = Math.round(amt);
    if (rem > (session.bestPlayerHit || 0)) session.bestPlayerHit = rem;
    if (session.rivalShieldHp > 0) {
      const abs = Math.min(session.rivalShieldHp, rem);
      session.rivalShieldHp -= abs;
      rem -= abs;
      if (abs > 0) addPopup(ARENA_RX - 16, ARENA_WPN_Y - 52, "SHIELD -" + abs, "#ffd447", 0.85);
    }
    if (rem > 0) {
      session.rivalHp = Math.max(0, session.rivalHp - rem);
      session.rivalHitAnimSec = 0.72;
      session.rivalHitAnimDur = 0.72;
    }
    return rem;
  }

  function startRivalAnimFromQte() {
    if (!session) return;
    const encTier = getEncTier();
    const atkMult = typeof session.rival.atkMult === "number"
      ? session.rival.atkMult
      : (isBossEncounter() ? 1.30 : (session.rival.tierId === "contender" ? 1.12 : 0.84));
    const rScalar = getPerHitScalar(session.rival.weapon.speed);
    const mutMult = session.pendingBossMut ? 1.25 : 1.0;

    // SLIPPY trait: every 2nd rival attack against a SLIPPY player trips (-30% dmg + -15% ATB recovery)
    session.rivalAttackCount = (session.rivalAttackCount || 0) + 1;
    let slippyTripped = false;
    let slippyMult = 1.0;
    if (hasWeaponTrait(session.playerWeapon, "SLIPPY") && session.rivalAttackCount % 2 === 0) {
      slippyTripped = true;
      slippyMult = 0.70;
    }
    if (session.rivalLoudFirstHit) {
      slippyMult *= 1.125;
      session.rivalLoudFirstHit = false;
    }

    const rawDmg = Math.max(6, Math.round(tierHpRef(encTier) * 0.132 * atkMult * rScalar * mutMult * slippyMult * ratioFactor(session.matchup.rEff, session.matchup.pEff) * (0.92 + Math.random() * 0.16)));

    let finalDmg = rawDmg;
    let counterDmg = 0;
    let playerFirst = false;

    const oc = session.qteOutcome;
    if (oc === "PARRY_PERFECT" || oc === "PARRY") {
      finalDmg = 0;
    } else if (oc === "PARRY_CLEAN") {
      const tr = (session.parryResult && session.parryResult.timeLeftRatio) || 0.2;
      const mit = Math.max(0.72, Math.min(0.82, 0.72 + (tr / 0.42) * 0.10));
      finalDmg = Math.max(2, Math.round(rawDmg * (1 - mit)));
    } else if (oc === "PARRY_PARTIAL") {
      const acc = (session.parryResult && session.parryResult.acc) || 0.65;
      const mit = Math.max(0.42, Math.min(0.68, 0.42 + ((acc - 0.65) / 0.35) * 0.26));
      finalDmg = Math.max(3, Math.round(rawDmg * (1 - mit)));
    } else if (oc === "GUARD_BREAK") {
      finalDmg = Math.round(rawDmg * 1.20);
    } else if (oc === "COUNTER_GODLIKE") {
      finalDmg = Math.max(2, Math.round(rawDmg * 0.15));
      counterDmg = (session.counterResult && session.counterResult.counterDmg) || 12;
      playerFirst = true;
    } else if (oc === "COUNTER_SHARP") {
      finalDmg = Math.max(3, Math.round(rawDmg * 0.35));
      counterDmg = (session.counterResult && session.counterResult.counterDmg) || 8;
      playerFirst = true;
    } else if (oc === "COUNTER_CLASH") {
      const sc = (session.counterResult && session.counterResult.score) || 0.5;
      const dmgFrac = Math.max(0.50, Math.min(0.75, 0.75 - ((sc - 0.35) / 0.37) * 0.25));
      finalDmg = Math.max(4, Math.round(rawDmg * dmgFrac));
      counterDmg = (session.counterResult && session.counterResult.counterDmg) || 5;
      playerFirst = false;
    } else if (oc === "COUNTER_WHIFF") {
      finalDmg = Math.round(rawDmg * 1.15);
      counterDmg = 0;
    } else if (oc === "BRACE") {
      const br = session.braceResult || { hits: 0, redPct: 0, perfect: false };
      const redPct = Math.min(48, Math.max(0, br.redPct || 0));
      finalDmg = redPct > 0 ? Math.max(4, Math.round(rawDmg * (1 - redPct / 100))) : rawDmg;
    } else {
      finalDmg = rawDmg;
    }

    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    const isParryOutcome = oc === "PARRY_PERFECT" || oc === "PARRY" || oc === "PARRY_CLEAN" || oc === "PARRY_PARTIAL";
    const isCounter2Beat = oc === "COUNTER_GODLIKE" || oc === "COUNTER_SHARP";
    session.pendingRivalDmg = finalDmg;
    session.pendingRivalRawDmg = rawDmg;
    session.pendingCounterDmg = counterDmg;
    session.pendingSlippyTrip = slippyTripped;
    session.counterPlayerFirst = playerFirst;
    session.counterBeat2Applied = false;
    session.rivalBouncyPending = false;
    session.rivalAnimDur = reduced ? 0.72 : (isCounter2Beat ? 1.06 : (isParryOutcome ? 0.92 : 0.82));
    session.phase = "RIVAL_ANIM";
    session.phaseTime = 0;
    session.rivalHitApplied = false;
    const isPlayerFail = oc === "GUARD_BREAK" || oc === "COUNTER_WHIFF";
    session.pendingRivalCrit = !isBossEncounter() && !isPlayerFail && oc === "HIT" && Math.random() < 0.22;
    if (session.rival && session.pendingBossMut) {
      const rId = session.rival.customerId || "knight";
      triggerCutin({
        side: "right",
        mood: "attack",
        key: rId + "_atk",
        fallbackId: rId,
        accent: "#ff5964",
        label: "BOSS SPECIAL!",
        dur: 1.05
      });
      session.pendingRivalCrit = false;
    } else if (isPlayerFail) {
      triggerCutin({
        side: "left",
        mood: "hit",
        key: (session.playerAvatarId || "player") + "_hit",
        fallbackId: session.playerAvatarId || "player",
        usePlayerAvatar: true,
        accent: "#ff5c6c",
        label: oc === "GUARD_BREAK" ? "GUARD BREAK!" : "WHIFFED!",
        dur: 0.95
      });
    } else if (session.rival && !isBossEncounter() && session.pendingRivalCrit) {
      const rId = session.rival.customerId || "knight";
      triggerCutin({
        side: "right",
        mood: "attack",
        key: rId + "_atk",
        fallbackId: rId,
        accent: "#ff9f43",
        label: "CRITICAL!",
        dur: 0.95
      });
      session.pendingRivalCrit = false;
    }
    showActionDeck("qte");
    updateDefenseDeckButtons(false);
  }

  function enterKoBeat(outcome) {
    if (!session) return;
    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    session.phase = "KO_BEAT";
    session.phaseTime = 0;
    session.pendingOutcome = outcome;
    session.koBeatDur = reduced ? 0.40 : 1.35;
    const isHyperFinisher = !reduced && outcome === "WIN" && (
      (session.pendingStrike && session.pendingStrike.grade === "CRIT") ||
      !!session.pendingMut ||
      session.qteOutcome === "COUNTER_GODLIKE"
    );
    session.hyperKoActive = isHyperFinisher;
    session.hyperKoOrigin = { x: ARENA_RX - 8, y: ARENA_WPN_Y };
    if (isHyperFinisher) {
      session.superFlashSec = 0.08;
    }
    if (session.rival) {
      const rId = session.rival.customerId || "knight";
      if (outcome === "WIN") {
        triggerCutin({
          side: isHyperFinisher ? "left" : "right",
          mood: isHyperFinisher ? "attack" : "hit",
          key: isHyperFinisher ? ((session.playerAvatarId || "player") + "_atk") : (rId + "_hit"),
          fallbackId: isHyperFinisher ? (session.playerAvatarId || "player") : rId,
          usePlayerAvatar: isHyperFinisher,
          accent: "#ffd447",
          label: isHyperFinisher ? "HYPER K.O.!!" : "K.O.!!",
          dur: 1.20
        });
      } else {
        const failLabel = outcome === "SHATTERED" ? "SHATTERED!" : (outcome === "SHIELD_SAVE" ? "SHIELD SAVED!" : "DEFEATED!");
        triggerCutin({
          side: "left",
          mood: "hit",
          key: (session.playerAvatarId || "player") + "_hit",
          fallbackId: session.playerAvatarId || "player",
          usePlayerAvatar: true,
          accent: outcome === "SHIELD_SAVE" ? "#5ce1e6" : "#ff5c6c",
          label: failLabel,
          dur: 1.15
        });
      }
    }
    if (outcome === "WIN" && typeof Music !== "undefined" && Music.prewarmState) {
      Music.prewarmState("victory");
    }
    if (typeof SFX !== "undefined" && SFX.koImpact) SFX.koImpact(outcome);
    const fBtn = document.getElementById("forfeitBattleBtn");
    if (fBtn) fBtn.disabled = true;
  }

  function forfeitBattle() {
    if (!active || !session || (session.phase !== "READY_STRIKE" && session.phase !== "COMBAT_CHARGE")) return null;
    const s = session;
    const payload = {
      outcome: "FORFEIT",
      playerWeapon: s.playerWeapon,
      rival: s.rival,
      matchup: s.matchup,
      isUnderdog: s.matchup.isUnderdog,
      wager: s.wager || 0,
      payout: 0,
      totalReward: 0,
      underdogBonus: 0
    };
    const cb = s.onComplete;
    s.onComplete = null;
    stopBattle();
    if (typeof cb === "function") cb(payload);
    return payload;
  }

  function drawArenaFrame() {
    const canvas = getCachedEl("battleCanvas");
    if (!canvas || !session) return;
    syncArenaStageSize(canvas);
    const ctx = getCachedCtx("battleCanvas", "__battleCtx");
    if (!ctx) return;
    syncHiDPICanvas(canvas, ctx, CW, CH);

    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    ctx.save();
    // Brief Camera Zoom Punch on Crits / Mutations / Parries / KOs!
    if (!reduced && session.zoomPunch > 0.002) {
      const z = 1 + session.zoomPunch;
      ctx.translate(CW / 2, CH / 2);
      ctx.scale(z, z);
      ctx.translate(-CW / 2, -CH / 2);
    }
    if (!reduced && session.trauma > 0.01) {
      const shakeAmt = session.trauma * session.trauma * 12;
      const ox = (0.6 * Math.sin(session.tick * 1.9) + 0.4 * Math.sin(session.tick * 3.3)) * shakeAmt;
      const oy = (0.6 * Math.sin(session.tick * 2.3) + 0.4 * Math.sin(session.tick * 3.9)) * shakeAmt;
      ctx.translate(ox, oy);
    }

    // 20-Tier Theme Mapping (5 curated cel-shaded palettes, 4 tiers per biome)
    const encTierRaw = Math.max(1, Math.min(20, (session.rival && (session.rival.ladderTier || session.rival.tierCap)) || 1));
    const arenaTier = Math.max(1, Math.min(5, Math.ceil(encTierRaw / 4)));
    const isBossStage = !!(session.rival && session.rival.isGateBoss);
    const themes = {
      1: { sky0: "#242847", sky1: "#4f3448", floor0: "#4c352a", floor1: "#2e1f19", rail: "#8c573c", spotL: "rgba(255, 210, 102, 0.14)", spotR: "rgba(255, 118, 92, 0.14)" },
      2: { sky0: "#193052", sky1: "#2a4a6e", floor0: "#7a5330", floor1: "#4d311b", rail: "#d99b43", spotL: "rgba(116, 232, 255, 0.14)", spotR: "rgba(255, 202, 58, 0.14)" },
      3: { sky0: "#171d45", sky1: "#2e2561", floor0: "#262b4d", floor1: "#161933", rail: "#4fd1e8", spotL: "rgba(79, 209, 232, 0.16)", spotR: "rgba(255, 110, 180, 0.16)" },
      4: { sky0: "#102b36", sky1: "#1c4a52", floor0: "#2c3d47", floor1: "#172229", rail: "#4ce08a", spotL: "rgba(76, 224, 138, 0.15)", spotR: "rgba(79, 209, 232, 0.15)" },
      5: { sky0: "#241938", sky1: "#472c4d", floor0: "#3d2f45", floor1: "#211829", rail: "#ffca3a", spotL: "rgba(255, 202, 58, 0.18)", spotR: "rgba(255, 110, 180, 0.18)" }
    };
    const th = isBossStage
      ? { sky0: "#2b1628", sky1: "#572438", floor0: "#40262b", floor1: "#221319", rail: "#ffca3a", spotL: "rgba(255, 202, 58, 0.18)", spotR: "rgba(255, 89, 100, 0.20)" }
      : (themes[arenaTier] || themes[1]);

    const bgImg = getTierBgImg(encTierRaw);
    if (bgImg) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const bScale = Math.max(CW / bgImg.naturalWidth, CH / bgImg.naturalHeight);
      const bsw = CW / bScale;
      const bsh = CH / bScale;
      const bsx = (bgImg.naturalWidth - bsw) / 2;
      const bsy = (bgImg.naturalHeight - bsh) / 2;
      ctx.drawImage(bgImg, bsx, bsy, bsw, bsh, -8, -8, CW + 16, CH + 16);
      if (isBossStage) {
        ctx.fillStyle = "rgba(110, 18, 36, 0.24)";
        ctx.fillRect(-8, -8, CW + 16, CH + 16);
      } else {
        ctx.fillStyle = "rgba(16, 12, 28, 0.14)";
        ctx.fillRect(-8, -8, CW + 16, CH + 16);
      }
      ctx.restore();
    } else {
    const bg = ctx.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, th.sky0);
    bg.addColorStop(0.71, th.sky1);
    bg.addColorStop(0.72, th.floor0);
    bg.addColorStop(1, th.floor1);
    ctx.fillStyle = bg;
    ctx.fillRect(-16, -16, CW + 32, CH + 32);

    // Subtle Cartoon Stage Architecture (Pennant bunting + distant arches / pillars)
    ctx.fillStyle = "rgba(18, 13, 29, 0.22)";
    ctx.fillRect(0, 128, CW, 30);
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    for (let pi = 0; pi < 6; pi++) {
      ctx.fillRect(14 + pi * 62, 74, 24, 84);
    }
    // Festive overhead coliseum bunting triangles
    const flagCols = isBossStage ? ["#ffca3a", "#ff5964", "#ff9f43"] : ["#ffca3a", "#4fd1e8", "#ff6eb4"];
    for (let fi = 0; fi < 10; fi++) {
      const fx = 62 + fi * 24;
      ctx.fillStyle = flagCols[fi % flagCols.length];
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.moveTo(fx, 0); ctx.lineTo(fx + 20, 0); ctx.lineTo(fx + 10, 14); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Warm Angled Coliseum Spotlight Cones
    ctx.fillStyle = th.spotL;
    ctx.beginPath(); ctx.moveTo(46, 0); ctx.lineTo(164, 162); ctx.lineTo(12, 162); ctx.closePath(); ctx.fill();
    ctx.fillStyle = th.spotR;
    ctx.beginPath(); ctx.moveTo(CW - 46, 0); ctx.lineTo(CW - 12, 162); ctx.lineTo(CW - 164, 162); ctx.closePath(); ctx.fill();

    // Crisp Cartoon Arena Rail & Perspective Floor Markings
    ctx.fillStyle = "#140e1a";
    ctx.fillRect(0, 155, CW, 7);
    ctx.fillStyle = th.rail;
    ctx.fillRect(0, 157, CW, 3);
    // Perspective arena ring ellipse
    ctx.strokeStyle = "rgba(255, 232, 160, 0.22)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(CW / 2, 186, 144, 22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 212, 71, 0.28)";
    ctx.fillRect(CW / 2 - 2, 162, 4, 52);
    }

    // Floating Ambient Stage Motes
    if (!reduced) {
      ctx.fillStyle = isBossStage ? "rgba(255, 202, 58, 0.45)" : "rgba(255, 245, 210, 0.28)";
      for (let mi = 0; mi < 6; mi++) {
        const mx = (mi * 64 + session.tick * (0.25 + (mi % 3) * 0.1)) % CW;
        const my = 48 + ((mi * 29 + Math.sin(session.tick * 0.04 + mi) * 14) % 102);
        ctx.beginPath(); ctx.arc(mx, my, 1.6 + (mi % 2), 0, Math.PI * 2); ctx.fill();
      }
    }

    // Radial Expanding Capcom / X-Men vs. SF Color Sunburst during Hyper KO (subtle thin ring, pure vibrant colors, no explosion clipart!)
    if (!reduced && session.phase === "KO_BEAT" && session.hyperKoActive) {
      const koP = Math.min(1, session.phaseTime / 0.30);
      const easeOut = 1 - Math.pow(1 - koP, 3);
      const hox = (session.hyperKoOrigin && session.hyperKoOrigin.x) || (CW * 0.55);
      const hoy = (session.hyperKoOrigin && session.hyperKoOrigin.y) || (CH * 0.50);
      const maxR = Math.hypot(CW, CH) * 1.15;
      const expandR = Math.max(12, easeOut * maxR);
      const palette = ["#ff1756", "#ffd43b", "#00d4ff", "#8b2cf5", "#ff6d00", "#fff4b8", "#00e676", "#ff2e93"];
      const rayCount = 24;
      const spin = session.phaseTime * 1.35;
      ctx.save();
      ctx.beginPath();
      ctx.arc(hox, hoy, expandR, 0, Math.PI * 2);
      ctx.clip();
      for (let ri = 0; ri < rayCount; ri++) {
        const a0 = (ri / rayCount) * Math.PI * 2 + spin;
        const a1 = ((ri + 1) / rayCount) * Math.PI * 2 + spin;
        ctx.beginPath();
        ctx.moveTo(hox, hoy);
        ctx.arc(hox, hoy, expandR + 6, a0, a1);
        ctx.closePath();
        ctx.fillStyle = palette[ri % palette.length];
        ctx.fill();
      }
      ctx.restore();
      if (expandR < maxR * 0.96) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(hox, hoy, expandR, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Contact Ground Shadows (grounded beneath characters on tall 9:16 stage, or beneath weapons on compact landscape)
    const shRx = Math.round((ARENA_IS_TALL ? ARENA_CHAR_SZ : ARENA_WPN_SZ) * 0.42);
    const shRy = Math.round(Math.max(10, (ARENA_IS_TALL ? ARENA_CHAR_SZ : ARENA_WPN_SZ) * 0.095));
    ctx.fillStyle = "rgba(12, 8, 18, 0.46)";
    ctx.beginPath(); ctx.ellipse(ARENA_PX, ARENA_SHADOW_Y, shRx, shRy, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(ARENA_RX, ARENA_SHADOW_Y, shRx, shRy, 0, 0, Math.PI * 2); ctx.fill();

    // Tall 9:16 Stage: Draw both fighters standing grounded ON the arena floor beneath their floating weapons!
    const pHpPctNow = session.playerHp / Math.max(1, session.playerMaxHp);
    const rHpPctNow = session.rivalHp / Math.max(1, session.rivalMaxHp);
    const pLeadPct = pHpPctNow - rHpPctNow;
    const rLeadPct = rHpPctNow - pHpPctNow;
    if (typeof Music !== "undefined" && Music.setBattleTension && session.phase !== "DONE" && session.phase !== "KO_BEAT") {
      const musicTension = (pHpPctNow <= 0.40 || pLeadPct <= -0.22)
        ? "losing"
        : ((pLeadPct >= 0.22 || (session.critStreak || 0) >= 2) ? "winning" : "neutral");
      Music.setBattleTension(musicTension);
    }
    if (ARENA_IS_TALL) {
      const pOutcome = session.phase === "DONE" ? (session.outcome === "WIN" ? "win_gloat" : "ko_cry") : null;
      let pMood = "idle";
      if (session.playerFlash > 0 || pOutcome === "ko_cry") pMood = "hit";
      else if (pOutcome === "win_gloat") pMood = "winning";
      else if (session.phase === "PLAYER_ANIM" || session.phase === "PLAYER_MUT_ANIM") pMood = "attack";
      else if (pHpPctNow <= 0.40) pMood = "duress";
      else if (pLeadPct >= 0.30) pMood = "winning";

      const pAtkLunge = (!reduced && (session.phase === "PLAYER_ANIM" || session.phase === "PLAYER_MUT_ANIM"))
        ? Math.sin(Math.min(1, session.phaseTime / 0.55) * Math.PI) * 14 : 0;
      const pHitRecoil = (!reduced && session.playerFlash > 0) ? -Math.min(12, session.playerFlash * 1.4) : 0;
      const rAtkLunge = (!reduced && session.phase === "RIVAL_ANIM")
        ? -Math.sin(Math.min(1, session.phaseTime / 0.55) * Math.PI) * 14 : 0;
      const rHitRecoil = (!reduced && session.rivalFlash > 0) ? Math.min(12, session.rivalFlash * 1.4) : 0;

      const pCharX = Math.round(ARENA_PX - ARENA_CHAR_SZ / 2 + pAtkLunge + pHitRecoil);
      const pCharY = Math.round(ARENA_CHAR_Y - ARENA_CHAR_SZ / 2);
      const rCharX = Math.round(ARENA_RX - ARENA_CHAR_SZ / 2 + rAtkLunge + rHitRecoil);
      const rCharY = Math.round(ARENA_CHAR_Y - ARENA_CHAR_SZ / 2);

      // Prefer full-body Veo 8-frame sprite strips when available for this character!
      const pVeoPrefix = (typeof AvatarComposer !== "undefined" && AvatarComposer.resolveCharacterId)
        ? AvatarComposer.resolveCharacterId(session.playerAvatarConfig)
        : "hero_01";
      const isPlayerCounterBeat1 = session.phase === "RIVAL_ANIM" &&
        (session.qteOutcome === "COUNTER_GODLIKE" || session.qteOutcome === "COUNTER_SHARP") &&
        (session.phaseTime / Math.max(0.1, session.rivalAnimDur || 0.82)) < 0.50;
      let pVeoMood = (pOutcome === "win_gloat" || pLeadPct >= 0.30)
        ? "winning"
        : (pHpPctNow <= 0.40 ? "duress" : "idle");
      let pVeoFrame = reduced ? 0 : (Math.floor(session.tick * 0.085) % 8);
      let pVeoShiftX = 0;
      if (session.phase === "PLAYER_ANIM" || session.phase === "PLAYER_MUT_ANIM") {
        const atkDur = session.phase === "PLAYER_MUT_ANIM" ? (reduced ? 0.72 : 1.12) : (reduced ? 0.72 : 0.84);
        pVeoMood = "attack";
        pVeoFrame = reduced ? 3 : Math.min(7, Math.floor((session.phaseTime / atkDur) * 8));
        pVeoShiftX = reduced ? 0 : Math.sin(Math.min(1, session.phaseTime / atkDur) * Math.PI) * 5;
      } else if (isPlayerCounterBeat1) {
        const cbDur = Math.max(0.2, (session.rivalAnimDur || 0.82) * 0.50);
        pVeoMood = "attack";
        pVeoFrame = reduced ? 3 : Math.min(7, Math.floor((session.phaseTime / cbDur) * 8));
        pVeoShiftX = reduced ? 0 : Math.sin(Math.min(1, session.phaseTime / cbDur) * Math.PI) * 6;
      } else if (session.phase === "KO_BEAT" && session.pendingOutcome === "WIN" && session.hyperKoActive) {
        const kDur = Math.max(0.2, session.koBeatDur || 1.35);
        pVeoMood = "attack";
        pVeoFrame = Math.min(7, 4 + Math.floor((session.phaseTime / kDur) * 4));
      } else if (session.playerHitAnimSec > 0 || (session.phase === "KO_BEAT" && session.pendingOutcome !== "WIN") || pOutcome === "ko_cry") {
        pVeoMood = "hit";
        if (session.playerHitAnimSec > 0) {
          const hp01 = 1 - (session.playerHitAnimSec / Math.max(0.1, session.playerHitAnimDur || 0.72));
          pVeoFrame = reduced ? 2 : Math.min(7, Math.floor(hp01 * 8));
          pVeoShiftX = reduced ? 0 : -Math.sin(Math.min(1, hp01) * Math.PI) * 7;
        } else {
          pVeoFrame = 6;
        }
      }
      const veoStageSz = Math.round(ARENA_CHAR_SZ * 1.28);
      const drewPlayerVeo = drawVeoStageChar(ctx, pVeoPrefix, pVeoMood, pVeoFrame, ARENA_PX + pVeoShiftX, ARENA_SHADOW_Y + 4, veoStageSz, {
        critStreak: session.critStreak || 0,
        outcome: pOutcome,
        hitFlash: session.playerFlash,
        tick: session.tick,
        reducedMotion: reduced
      });

      if (!drewPlayerVeo && typeof AvatarComposer !== "undefined" && AvatarComposer.drawPlayerAvatar) {
        ctx.save();
        if (session.playerFlash > 0 && Math.floor(session.playerFlash) % 2 === 0) ctx.globalAlpha = 0.65;
        AvatarComposer.drawPlayerAvatar(ctx, pCharX, pCharY, ARENA_CHAR_SZ, {
          config: session.playerAvatarConfig,
          mood: pMood,
          transparentBg: true,
          critStreak: session.critStreak || 0,
          hpPct: pHpPctNow,
          leadPct: pLeadPct,
          outcome: pOutcome,
          hitFlash: session.playerFlash,
          tick: session.tick,
          isRightSide: false,
          faceRight: true,
          reducedMotion: reduced
        });
        ctx.restore();
      } else if (!drewPlayerVeo && typeof AvatarRenderer !== "undefined" && AvatarRenderer.drawBattleAvatar) {
        AvatarRenderer.drawBattleAvatar(ctx, session.playerAvatarId || "player", pCharX, pCharY, ARENA_CHAR_SZ, {
          transparentBg: true,
          critStreak: session.critStreak || 0,
          hpPct: pHpPctNow,
          leadPct: pLeadPct,
          outcome: pOutcome,
          hitFlash: session.playerFlash,
          tick: session.tick,
          isRightSide: false,
          reducedMotion: reduced
        });
      }
      if ((session.critStreak || 0) >= 2 && session.phase !== "DONE") {
        ctx.save();
        const csLabel = session.critStreak >= 3 ? "🔥 2.0×" : "🔥 1.75×";
        const bw = 68;
        const bh = 20;
        const bx = Math.round(ARENA_PX - bw / 2);
        const by = Math.round(ARENA_SHADOW_Y - 6);
        ctx.fillStyle = session.critStreak >= 3 ? "#ffca3a" : "#ff9f43";
        ctx.strokeStyle = "#120d1d";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#120d1d";
        ctx.font = "900 11px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(csLabel, bx + bw / 2, by + bh / 2 + 0.5);
        ctx.restore();
      }
      const rOutcome = session.phase === "DONE" ? (session.outcome === "WIN" ? "ko_cry" : "win_gloat") : null;
      const rVeoPrefix = "rival_" + (session.rival.customerId || "knight");
      let rVeoMood = (rOutcome === "win_gloat" || rLeadPct >= 0.30)
        ? "winning"
        : (rHpPctNow <= 0.40 ? "duress" : "idle");
      let rVeoFrame = reduced ? 0 : (Math.floor((session.tick + 19) * 0.085) % 8);
      let rVeoShiftX = 0;
      if (session.phase === "RIVAL_ANIM" && !isPlayerCounterBeat1) {
        const rDur = session.rivalAnimDur || (reduced ? 0.72 : 0.82);
        rVeoMood = "attack";
        rVeoFrame = reduced ? 3 : Math.min(7, Math.floor((session.phaseTime / rDur) * 8));
        rVeoShiftX = reduced ? 0 : -Math.sin(Math.min(1, session.phaseTime / rDur) * Math.PI) * 5;
      } else if (session.rivalHitAnimSec > 0 || (session.phase === "KO_BEAT" && session.pendingOutcome === "WIN") || rOutcome === "ko_cry") {
        rVeoMood = "hit";
        if (session.rivalHitAnimSec > 0) {
          const rhp01 = 1 - (session.rivalHitAnimSec / Math.max(0.1, session.rivalHitAnimDur || 0.72));
          rVeoFrame = reduced ? 2 : Math.min(7, Math.floor(rhp01 * 8));
          rVeoShiftX = reduced ? 0 : Math.sin(Math.min(1, rhp01) * Math.PI) * 7;
        } else {
          rVeoFrame = 6;
        }
      }
      const drewRivalVeo = drawVeoStageChar(ctx, rVeoPrefix, rVeoMood, rVeoFrame, ARENA_RX + rVeoShiftX, ARENA_SHADOW_Y + 4, veoStageSz, {
        outcome: rOutcome,
        hitFlash: session.rivalFlash,
        tick: session.tick,
        faceLeft: true,
        reducedMotion: reduced
      });
      if (!drewRivalVeo && typeof AvatarRenderer !== "undefined" && AvatarRenderer.drawBattleAvatar) {
        ctx.save();
        if (session.rivalFlash > 0 && Math.floor(session.rivalFlash) % 2 === 0) ctx.globalAlpha = 0.65;
        AvatarRenderer.drawBattleAvatar(ctx, session.rival.customerId || "knight", rCharX, rCharY, ARENA_CHAR_SZ, {
          transparentBg: true,
          hpPct: rHpPctNow,
          leadPct: rLeadPct,
          outcome: rOutcome,
          hitFlash: session.rivalFlash,
          tick: session.tick,
          isRightSide: true,
          faceLeft: true,
          reducedMotion: reduced
        });
        ctx.restore();
      }
    }

    let px = ARENA_PX, py = ARENA_WPN_Y + Math.sin(session.tick * 0.09) * 3.0, pRot = -0.05, pAlpha = 1;
    let rx = ARENA_RX, ry = ARENA_WPN_Y + Math.sin(session.tick * 0.09 + 1.8) * 3.0, rRot = 0.05, rAlpha = 1;
    let pSx = 1 + (session.pSquash || 0), pSy = 1 - (session.pSquash || 0) * 0.7;
    let rSx = 1 + (session.rSquash || 0), rSy = 1 - (session.rSquash || 0) * 0.7;
    let activeMotionBeam = null;
    let activeProj = null;
    let activeDrop = null;
    let activeSwingArc = null;
    let activeSpinWhirl = null;

    if (session.phase === "PLAYER_ANIM" || session.phase === "PLAYER_MUT_ANIM") {
      const dur = session.phase === "PLAYER_MUT_ANIM"
        ? (reduced ? 0.72 : 1.12)
        : (reduced ? 0.72 : 0.84);
      const p = Math.min(1, session.phaseTime / dur);
      const motion = (session.playerWeapon && session.playerWeapon.motion) || "swing";
      const pMoveIdx = (session.playerHitCount || 0) % 4;
      const isPlayerCritAnim = !!(session.pendingStrike && session.pendingStrike.grade === "CRIT");
      if (motion === "beam" && session.phase === "PLAYER_ANIM") {
        px = ARENA_PX - 8 + (reduced ? 0 : Math.sin(session.tick * 1.6) * 2.5);
        if (p >= 0.16 && p <= 0.80) activeMotionBeam = { x0: px + 38, x1: ARENA_RX - 16, y: py - 4, color: getTypeInfo(session.matchup.pType).color, element: session.matchup.pType, dir: 1, moveIdx: pMoveIdx, isCrit: isPlayerCritAnim };
        if (p >= 0.42 && p < 0.72) { rx = ARENA_RX + Math.sin(p * 30) * 8; rRot = 0.22; }
      } else if (motion === "shoot" && session.phase === "PLAYER_ANIM") {
        px = p < 0.45 ? (ARENA_PX - Math.sin((p / 0.45) * Math.PI) * 18) : ARENA_PX;
        if (p < 0.45) { pSx = 0.90; pSy = 1.12; }
        if (p >= 0.15 && p <= 0.58) activeProj = { x: (ARENA_PX + 24) + ((p - 0.15) / 0.43) * (ARENA_RX - ARENA_PX - 34), y: ARENA_WPN_Y - 6, color: getTypeInfo(session.matchup.pType).color, element: session.matchup.pType, dir: 1, isCrit: isPlayerCritAnim };
        if (p >= 0.45 && p < 0.75) { rx = ARENA_RX + Math.sin(p * 28) * 8; rRot = 0.22; }
      } else if (motion === "drop" && session.phase === "PLAYER_ANIM") {
        px = ARENA_PX; pRot = -0.35 * Math.sin(p * Math.PI);
        const dropStartY = ARENA_IS_TALL ? (ARENA_TOP_HUD_BOTTOM_Y + 14) : -16;
        if (p >= 0.18 && p <= 0.62) activeDrop = { x: ARENA_RX, y: dropStartY + ((p - 0.18) / 0.44) * (ARENA_WPN_Y + 10 - dropStartY), color: getTypeInfo(session.matchup.pType).color, element: session.matchup.pType, weapon: session.playerWeapon, dir: 1 };
        if (p >= 0.46 && p < 0.78) { rx = ARENA_RX; ry = ARENA_WPN_Y + 10; rSx = 1.24; rSy = 0.78; rRot = 0.28; }
      } else if (p < 0.214) {
        // Anticipation pull-back wind-up (180ms on 840ms strike / 280ms on 1120ms mut)!
        const wk = p / 0.214;
        px = ARENA_PX - wk * 16;
        pRot = -0.05 - wk * 0.26;
        pSx = 1 - wk * 0.12; pSy = 1 + wk * 0.12;
      } else if (p < 0.452) {
        // Explosive eased lunge peaking at impact (380ms on 840ms / 500ms on 1120ms)!
        const k = (p - 0.214) / 0.238;
        const e = 1 - Math.pow(1 - k, 3);
        px = (ARENA_PX - 16) + e * (ARENA_RX - ARENA_PX - 16);
        py = ARENA_WPN_Y - Math.sin(k * Math.PI) * (session.phase === "PLAYER_MUT_ANIM" ? 40 : 32);
        pRot = (motion === "spin") ? k * Math.PI * 5 : (-0.31 + e * 0.85);
        pSx = 1.18; pSy = 0.86;
        if (motion === "swing" && k > 0.35) activeSwingArc = { x: px + 10, y: py, dir: 1, color: getTypeInfo(session.matchup.pType).color, element: session.matchup.pType, moveIdx: pMoveIdx, isCrit: isPlayerCritAnim };
        if (motion === "spin" && k > 0.12) activeSpinWhirl = { x: px, y: py, dir: 1, element: session.matchup.pType, scale: 1.05 + k * 0.18 };
      } else {
        const k = (p - 0.452) / 0.548;
        const e = 1 - Math.pow(1 - k, 2);
        px = (ARENA_RX - 32) - e * (ARENA_RX - ARENA_PX - 32);
        py = ARENA_WPN_Y - Math.sin(k * Math.PI) * 12;
        pRot = (motion === "spin") ? (1 - k) * Math.PI * 3 : (1 - e) * 0.54;
        if (motion === "spin" && k < 0.38) activeSpinWhirl = { x: px, y: py, dir: 1, element: session.matchup.pType, scale: 1.12 * (1 - k * 0.7), alpha: 1 - k / 0.38 };
        if (k < 0.55) { rx = ARENA_RX + (1 - k / 0.55) * 18 + Math.sin(k * 28) * 7; rRot = 0.26; }
      }
    } else if (session.phase === "RIVAL_TELEGRAPH" || session.phase === "RIVAL_QTE") {
      rx = ARENA_RX + 16 + (reduced ? 0 : Math.sin(session.tick * 0.5) * 2.5);
      rRot = 0.26;
      rSx = 0.92; rSy = 1.08;
    } else if (session.phase === "RIVAL_ANIM") {
      const oc = session.qteOutcome;
      const isCounter2Beat = oc === "COUNTER_GODLIKE" || oc === "COUNTER_SHARP";
      const dur = session.rivalAnimDur || (reduced ? 0.72 : 0.82);
      const p = Math.min(1, session.phaseTime / dur);
      const rMotion = (session.rival.weapon && session.rival.weapon.motion) || "swing";
      const rMoveIdx = (session.rivalAttackCount || 0) % 4;
      if (isCounter2Beat) {
        // 2-beat counter choreography: Beat 1 (0..0.50) visible player counter-slash lunge; Beat 2 (0.50..1.0) rival follow-up/recoil!
        if (p < 0.50) {
          const bp = p / 0.50;
          if (bp < 0.24) {
            const wk = bp / 0.24;
            px = ARENA_PX - wk * 14;
            pRot = -0.05 - wk * 0.28;
            pSx = 1 - wk * 0.10; pSy = 1 + wk * 0.10;
          } else if (bp < 0.68) {
            const k = (bp - 0.24) / 0.44;
            const e = 1 - Math.pow(1 - k, 3);
            px = (ARENA_PX - 14) + e * (ARENA_RX - ARENA_PX - 22);
            py = ARENA_WPN_Y - Math.sin(k * Math.PI) * 28;
            pRot = -0.33 + e * 0.92;
            pSx = 1.20; pSy = 0.84;
            if (k > 0.28) activeSwingArc = { x: px + 12, y: py, dir: 1, color: oc === "COUNTER_GODLIKE" ? "#ffd447" : "#6ee787", element: session.matchup.pType, moveIdx: 3, isCrit: oc === "COUNTER_GODLIKE" };
            if (k > 0.6) { rx = ARENA_RX + 16; rRot = 0.26; }
          } else {
            const k = (bp - 0.68) / 0.32;
            const e = 1 - Math.pow(1 - k, 2);
            px = (ARENA_RX - 36) - e * (ARENA_RX - ARENA_PX - 36);
            py = ARENA_WPN_Y - Math.sin(k * Math.PI) * 10;
            pRot = (1 - e) * 0.59;
            rx = ARENA_RX + (1 - e) * 16;
            rRot = (1 - e) * 0.26;
          }
        } else if (session.rivalHp > 0) {
          const bp = (p - 0.50) / 0.50;
          if (bp < 0.52) {
            const k = bp / 0.52;
            const e = 1 - Math.pow(1 - k, 2);
            rx = ARENA_RX - e * 126;
            ry = ARENA_WPN_Y - Math.sin(k * Math.PI) * 18;
            rRot = 0.12 - e * 0.42;
          } else {
            const k = (bp - 0.52) / 0.48;
            const e = 1 - Math.pow(1 - k, 2);
            rx = (ARENA_RX - 126) + e * 126;
            ry = ARENA_WPN_Y - Math.sin(k * Math.PI) * 8;
            rRot = -(1 - e) * 0.30;
            if (k < 0.5) { px = ARENA_PX - (1 - k * 2) * 10; pRot = -0.14; }
          }
        }
      } else if (rMotion === "beam") {
        rx = ARENA_RX + 6 + (reduced ? 0 : Math.sin(session.tick * 1.6) * 2.5);
        if (p >= 0.16 && p <= 0.80) activeMotionBeam = { x0: ARENA_PX + 16, x1: rx - 38, y: ry - 4, color: getTypeInfo(session.matchup.rType).color, element: session.matchup.rType, dir: -1, moveIdx: rMoveIdx, isCrit: false };
      } else if (rMotion === "shoot") {
        rx = p < 0.45 ? (ARENA_RX + Math.sin((p / 0.45) * Math.PI) * 18) : ARENA_RX;
        if (p >= 0.15 && p <= 0.58) activeProj = { x: (ARENA_RX - 24) - ((p - 0.15) / 0.43) * (ARENA_RX - ARENA_PX - 34), y: ARENA_WPN_Y - 6, color: getTypeInfo(session.matchup.rType).color, element: session.matchup.rType, dir: -1, isCrit: false };
      } else if (rMotion === "drop") {
        rx = ARENA_RX; rRot = 0.35 * Math.sin(p * Math.PI);
        const dropStartY = ARENA_IS_TALL ? (ARENA_TOP_HUD_BOTTOM_Y + 14) : -16;
        if (p >= 0.18 && p <= 0.62) activeDrop = { x: ARENA_PX, y: dropStartY + ((p - 0.18) / 0.44) * (ARENA_WPN_Y + 10 - dropStartY), color: getTypeInfo(session.matchup.rType).color, element: session.matchup.rType, weapon: session.rival.weapon, dir: -1 };
      } else if (p < 0.18) {
        const wk = p / 0.18;
        rx = ARENA_RX + wk * 14;
        rRot = 0.05 + wk * 0.24;
        rSx = 1 - wk * 0.1; rSy = 1 + wk * 0.1;
      } else if (p < 0.46) {
        const k = (p - 0.18) / 0.28;
        const e = 1 - Math.pow(1 - k, 3);
        rx = (ARENA_RX + 14) - e * (ARENA_RX - ARENA_PX - 20);
        ry = ARENA_WPN_Y - Math.sin(k * Math.PI) * 32;
        rRot = (rMotion === "spin") ? -k * Math.PI * 5 : (0.29 - e * 0.78);
        rSx = 1.18; rSy = 0.86;
        if (rMotion === "swing" && k > 0.35) activeSwingArc = { x: rx - 10, y: ry, dir: -1, color: getTypeInfo(session.matchup.rType).color, element: session.matchup.rType, moveIdx: rMoveIdx, isCrit: false };
        if (rMotion === "spin" && k > 0.12) activeSpinWhirl = { x: rx, y: ry, dir: -1, element: session.matchup.rType, scale: 1.05 + k * 0.18 };
      } else {
        const k = (p - 0.46) / 0.54;
        const e = 1 - Math.pow(1 - k, 2);
        rx = (ARENA_PX + 34) + e * (ARENA_RX - ARENA_PX - 34);
        ry = ARENA_WPN_Y - Math.sin(k * Math.PI) * 12;
        rRot = (rMotion === "spin") ? -(1 - k) * Math.PI * 3 : -(1 - e) * 0.48;
        if (rMotion === "spin" && k < 0.38) activeSpinWhirl = { x: rx, y: ry, dir: -1, element: session.matchup.rType, scale: 1.12 * (1 - k * 0.7), alpha: 1 - k / 0.38 };
        if (k < 0.55 && oc !== "PARRY_PERFECT" && oc !== "PARRY") {
          px = ARENA_PX - (1 - k / 0.55) * 16 - Math.sin(k * 28) * 7;
          pRot = -0.26;
        }
      }
      if (!isCounter2Beat && (oc === "PARRY_PERFECT" || oc === "PARRY")) {
        px = ARENA_PX - 18;
        pAlpha = 0.94;
      }
    } else if (session.phase === "KO_BEAT") {
      const kDur = Math.max(0.2, session.koBeatDur || 1.35);
      const tKo = session.phaseTime;
      const tumbleP = reduced ? Math.min(1, tKo / kDur) : Math.max(0, Math.min(1, (tKo - 0.15) / 0.70));
      const e = 1 - Math.pow(1 - tumbleP, 2);
      if (session.pendingOutcome === "WIN") {
        rx = ARENA_RX + (reduced ? 12 : e * 68);
        ry = ARENA_WPN_Y + e * 36 - (reduced ? 0 : Math.sin(tumbleP * Math.PI) * 28);
        rRot = 0.05 + e * (reduced ? 0.95 : 2.35);
        rAlpha = 1 - e * 0.72;
      } else if (session.pendingOutcome === "SHATTERED") {
        px = ARENA_PX - (reduced ? 10 : e * 56);
        py = ARENA_WPN_Y + e * 36 - (reduced ? 0 : Math.sin(tumbleP * Math.PI) * 24);
        pRot = -0.05 - e * (reduced ? 0.95 : 2.25);
        pAlpha = 1 - e * 0.78;
      }
    } else if (session.phase === "DONE") {
      if (session.outcome === "WIN") { rAlpha = 0.25; rRot = 1.2; ry = ARENA_WPN_Y + 36; }
      else if (session.outcome === "SHATTERED") { pAlpha = 0.15; pRot = -1.2; py = ARENA_WPN_Y + 38; }
    }

    // Status tints & Physical Trait VFX auras (HD VFX sprites with Canvas 2D offline fallback)
    const getVfxImg = (k) => (typeof SpriteEngine !== "undefined" && SpriteEngine.getVfxArtImage) ? SpriteEngine.getVfxArtImage(k) : null;
    const iceBlockImg = session.rivalFreezeTimer > 0 ? getVfxImg("vfx_ice_block") : null;
    const gooSplatImg = (session.rivalGooStacks > 0 || session.playerGooStacks > 0) ? getVfxImg("vfx_goo_splat") : null;
    const stinkCloudImg = (session.rivalStinkStacks > 0 || session.playerStinkStacks > 0) ? getVfxImg("vfx_stink_cloud") : null;
    const shieldBubbleImg = (session.playerShieldHp > 0 || session.rivalShieldHp > 0 || session.voidAutoParry || session.playerWeapon.insured || session.shieldFlash > 0) ? getVfxImg("vfx_shield_bubble") : null;

    const wpnAuraR = Math.round(ARENA_WPN_SZ * 0.46);
    if (session.rivalFreezeTimer > 0) {
      ctx.fillStyle = "rgba(168, 249, 255, 0.22)";
      ctx.beginPath(); ctx.arc(ARENA_RX, ARENA_WPN_Y, wpnAuraR, 0, Math.PI * 2); ctx.fill();
    } else if (session.rivalSlowTimer > 0) {
      ctx.fillStyle = "rgba(180, 255, 107, 0.18)";
      ctx.beginPath(); ctx.arc(ARENA_RX, ARENA_WPN_Y, wpnAuraR, 0, Math.PI * 2); ctx.fill();
    }
    if (session.rivalGooStacks > 0) {
      if (gooSplatImg) {
        const gs = 68 + session.rivalGooStacks * 12;
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.drawImage(gooSplatImg, ARENA_RX - gs * 0.5, ARENA_WPN_Y + 28 - gs * 0.42, gs, gs * 0.72);
        ctx.restore();
      } else {
        ctx.fillStyle = "rgba(255, 110, 180, 0.28)";
        ctx.beginPath(); ctx.ellipse(ARENA_RX, ARENA_WPN_Y + 34, 34 + session.rivalGooStacks * 6, 10, 0, 0, Math.PI * 2); ctx.fill();
        if (!reduced) {
          for (let gi = 0; gi < session.rivalGooStacks; gi++) {
            const dripY = ARENA_WPN_Y + 12 + ((session.tick * 1.4 + gi * 17) % 34);
            ctx.fillStyle = "#ff6eb4";
            ctx.beginPath(); ctx.arc(ARENA_RX - 18 + gi * 18, dripY, 4, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
    }
    if (session.playerGooStacks > 0) {
      if (gooSplatImg) {
        const gs = 62 + session.playerGooStacks * 10;
        ctx.save();
        ctx.globalAlpha = 0.84;
        ctx.drawImage(gooSplatImg, ARENA_PX - gs * 0.5, ARENA_WPN_Y + 28 - gs * 0.42, gs, gs * 0.72);
        ctx.restore();
      } else {
        ctx.fillStyle = "rgba(255, 110, 180, 0.22)";
        ctx.beginPath(); ctx.ellipse(ARENA_PX, ARENA_WPN_Y + 34, 30 + session.playerGooStacks * 5, 9, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (session.rivalStinkStacks > 0) {
      if (stinkCloudImg) {
        const sz = 66 + session.rivalStinkStacks * 12;
        const bob = reduced ? 0 : Math.sin(session.tick * 0.08) * 5;
        ctx.save();
        ctx.globalAlpha = 0.78;
        ctx.drawImage(stinkCloudImg, ARENA_RX - sz * 0.5, ARENA_WPN_Y - 38 - sz * 0.5 + bob, sz, sz);
        ctx.restore();
      } else if (!reduced) {
        for (let si = 0; si < session.rivalStinkStacks * 2; si++) {
          const sy = ARENA_WPN_Y - ((session.tick * 0.9 + si * 23) % 52);
          const sx = ARENA_RX - 24 + (si * 17) % 52 + Math.sin(session.tick * 0.08 + si) * 6;
          ctx.fillStyle = "rgba(155, 255, 74, 0.42)";
          ctx.beginPath(); ctx.arc(sx, sy, 5 + (si % 3) * 2, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    if (session.playerStinkStacks > 0) {
      if (stinkCloudImg) {
        const sz = 62 + session.playerStinkStacks * 10;
        const bob = reduced ? 0 : Math.sin(session.tick * 0.08 + 1.4) * 5;
        ctx.save();
        ctx.globalAlpha = 0.74;
        ctx.drawImage(stinkCloudImg, ARENA_PX - sz * 0.5, ARENA_WPN_Y - 38 - sz * 0.5 + bob, sz, sz);
        ctx.restore();
      } else if (!reduced) {
        for (let si = 0; si < session.playerStinkStacks * 2; si++) {
          const sy = ARENA_WPN_Y - ((session.tick * 0.9 + si * 21) % 52);
          const sx = ARENA_PX - 24 + (si * 16) % 48 + Math.sin(session.tick * 0.08 + si) * 6;
          ctx.fillStyle = "rgba(155, 255, 74, 0.36)";
          ctx.beginPath(); ctx.arc(sx, sy, 5 + (si % 2) * 2, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    if (session.slippyPeelTimer > 0) {
      const peelImg = getVfxImg("vfx_banana_peel");
      ctx.save();
      ctx.translate(ARENA_RX - 10, ARENA_SHADOW_Y - 12);
      if (peelImg) {
        const wobble = reduced ? 0 : Math.sin(session.tick * 0.35) * 0.14;
        ctx.rotate(wobble);
        ctx.drawImage(peelImg, -22, -20, 44, 40);
      } else {
        ctx.fillStyle = "#ffd447";
        ctx.strokeStyle = "#120d1d";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 11, Math.PI, Math.PI * 2); ctx.lineTo(14, 7); ctx.lineTo(-14, 7); ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    if (session.loudWaveTimer > 0 && !reduced) {
      const p = 1 - session.loudWaveTimer / 0.65;
      const sonicImg = getVfxImg("vfx_sonic_wave");
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p);
      if (sonicImg) {
        const sw = 72 + p * 68;
        const sh = 64 + p * 54;
        ctx.drawImage(sonicImg, ARENA_PX + 12 + p * 96 - sw * 0.35, ARENA_WPN_Y - 6 - sh * 0.5, sw, sh);
      } else {
        ctx.strokeStyle = "#ffd447";
        ctx.lineWidth = 4;
        for (let wi = 0; wi < 3; wi++) {
          ctx.beginPath();
          ctx.arc(ARENA_PX + 22 + p * 95, ARENA_WPN_Y - 6, 22 + wi * 16 + p * 28, -0.75, 0.75);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    if (session.bouncyCoilTimer > 0 && !reduced) {
      const coilImg = getVfxImg("vfx_spring_coil");
      ctx.save();
      ctx.globalAlpha = Math.min(1, session.bouncyCoilTimer * 3);
      if (coilImg) {
        const boing = 1 + Math.sin(session.tick * 0.6) * 0.16;
        ctx.translate(ARENA_RX, ARENA_WPN_Y + 38);
        ctx.scale(1 / boing, boing);
        ctx.drawImage(coilImg, -26, -42, 52, 48);
      } else {
        ctx.strokeStyle = "#4fd1e8";
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let ci = 0; ci < 4; ci++) {
          const cy0 = ARENA_WPN_Y + 38 - ci * 7;
          ctx.ellipse(ARENA_RX, cy0, 18, 4, 0, 0, Math.PI * 2);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    if (session.cosmicWarpTimer > 0 && !reduced) {
      const p = 1 - session.cosmicWarpTimer / 0.55;
      const warpImg = getVfxImg("vfx_mut_cosmic");
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p);
      if (warpImg) {
        const ws = 76 + p * 74;
        ctx.translate(ARENA_RX - 4, ARENA_WPN_Y - 4);
        ctx.rotate(p * 1.4);
        ctx.drawImage(warpImg, -ws * 0.5, -ws * 0.5, ws, ws);
      } else {
        ctx.strokeStyle = "#c77dff";
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.ellipse(ARENA_RX - 4, ARENA_WPN_Y - 4, 24 + p * 44, 14 + p * 24, -0.35, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    const royalDim = Math.round(ARENA_WPN_SZ * 1.12);
    const royalHalf = royalDim * 0.5;
    if (session.playerShieldHp > 0) {
      ctx.save();
      if (shieldBubbleImg) {
        ctx.globalAlpha = 0.62;
        ctx.drawImage(shieldBubbleImg, ARENA_PX - royalHalf, ARENA_WPN_Y - royalHalf, royalDim, royalDim);
        ctx.globalAlpha = 1;
      } else {
        ctx.strokeStyle = "#ffd447";
        ctx.lineWidth = 2.5;
        ctx.fillStyle = "rgba(255, 212, 71, 0.14)";
        ctx.beginPath(); ctx.arc(ARENA_PX, ARENA_WPN_Y, Math.round(ARENA_WPN_SZ * 0.50), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.font = "900 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffd447";
      ctx.fillText("👑", ARENA_PX, ARENA_WPN_Y - Math.round(ARENA_WPN_SZ * 0.50));
      ctx.restore();
    }
    if (session.rivalShieldHp > 0) {
      ctx.save();
      if (shieldBubbleImg) {
        ctx.globalAlpha = 0.56;
        ctx.drawImage(shieldBubbleImg, ARENA_RX - royalHalf, ARENA_WPN_Y - royalHalf, royalDim, royalDim);
      } else {
        ctx.strokeStyle = "#ffd447";
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(ARENA_RX, ARENA_WPN_Y, Math.round(ARENA_WPN_SZ * 0.50), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    // MvC-Style Weapon Afterimage Ghosts (last 3 positions during strikes, mutations, and 2-beat counters)
    const isPlayerLunging = !reduced && (
      session.phase === "PLAYER_ANIM" ||
      session.phase === "PLAYER_MUT_ANIM" ||
      (session.phase === "RIVAL_ANIM" && (session.qteOutcome === "COUNTER_GODLIKE" || session.qteOutcome === "COUNTER_SHARP"))
    );
    if (isPlayerLunging) {
      if (!Array.isArray(session.playerAfterimages)) session.playerAfterimages = [];
      const ghostTint = session.phase === "PLAYER_MUT_ANIM"
        ? ((session.pendingMut && session.pendingMut.color) || "#ff79c6")
        : (session.phase === "RIVAL_ANIM"
          ? "#4fd1e8"
          : ((session.pendingStrike && session.pendingStrike.grade === "CRIT") ? "#ffd447" : "#6ee787"));
      if (session.tick % 2 === 0) {
        session.playerAfterimages.push({ x: px, y: py, rot: pRot, sx: pSx, sy: pSy, tint: ghostTint });
        if (session.playerAfterimages.length > 3) session.playerAfterimages.shift();
      }
      for (let gi = 0; gi < session.playerAfterimages.length; gi++) {
        const gh = session.playerAfterimages[gi];
        const ga = (0.14 + (gi / Math.max(1, session.playerAfterimages.length)) * 0.24) * pAlpha;
        ctx.save();
        ctx.globalAlpha = ga;
        ctx.translate(Math.round(gh.x), Math.round(gh.y));
        ctx.rotate(gh.rot);
        ctx.scale(gh.sx, gh.sy);
        drawWeaponWithSilhouetteFlash(ctx, session.playerWeapon, ARENA_WPN_SZ, session.tick, 0, true, true);
        ctx.restore();
      }
    } else if (session.playerAfterimages && session.playerAfterimages.length) {
      session.playerAfterimages.length = 0;
    }

    // Draw hero-sized player weapon with squash/stretch & silhouette hit-flash!
    const shBubbleDim = Math.round(ARENA_WPN_SZ * 1.12);
    ctx.save();
    ctx.globalAlpha = pAlpha;
    ctx.translate(Math.round(px), Math.round(py));
    ctx.rotate(pRot);
    ctx.scale(pSx, pSy);
    const isFastWpnMotion = !reduced && (session.trauma > 0.08 || session.phase === "PLAYER_ANIM" || session.phase === "PLAYER_MUT_ANIM" || session.phase === "RIVAL_ANIM");
    drawWeaponWithSilhouetteFlash(ctx, session.playerWeapon, ARENA_WPN_SZ, session.tick, session.playerFlash, reduced, isFastWpnMotion);
    if (session.voidAutoParry) {
      if (shieldBubbleImg) {
        ctx.save();
        ctx.globalAlpha = 0.66;
        ctx.drawImage(shieldBubbleImg, -shBubbleDim * 0.5, -shBubbleDim * 0.5, shBubbleDim, shBubbleDim);
        ctx.restore();
      } else {
        ctx.strokeStyle = "#9b5de5";
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(0, 0, ARENA_WPN_SZ * 0.52, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (session.playerWeapon.insured && session.outcome !== "SHATTERED") {
      if (shieldBubbleImg) {
        ctx.save();
        ctx.globalAlpha = 0.52;
        ctx.drawImage(shieldBubbleImg, -shBubbleDim * 0.48, -shBubbleDim * 0.48, shBubbleDim * 0.96, shBubbleDim * 0.96);
        ctx.restore();
      } else {
        ctx.strokeStyle = "#5ce1e6";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, ARENA_WPN_SZ * 0.50, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.restore();

    // Draw hero-sized rival weapon (flipped) with squash/stretch & silhouette hit-flash!
    ctx.save();
    ctx.globalAlpha = rAlpha;
    ctx.translate(Math.round(rx), Math.round(ry));
    ctx.rotate(rRot);
    ctx.scale(-rSx, rSy);
    drawWeaponWithSilhouetteFlash(ctx, session.rival.weapon, ARENA_WPN_SZ, session.tick + 17, session.rivalFlash, reduced, isFastWpnMotion);
    ctx.restore();

    // Frozen ice-cube overlay encasing rival weapon
    if (session.rivalFreezeTimer > 0 && iceBlockImg) {
      const iceDim = Math.round(ARENA_WPN_SZ * 1.06);
      ctx.save();
      ctx.globalAlpha = 0.62;
      ctx.drawImage(iceBlockImg, Math.round(rx) - iceDim * 0.5, Math.round(ry) - iceDim * 0.5, iceDim, iceDim);
      ctx.restore();
    }

    // Active motion FX (element-matched HD VFX sprites with 4-move choreography + Canvas 2D fallback)
    if (activeSpinWhirl) {
      const whirlImg = getVfxImg("vfx_spin_whirl");
      if (whirlImg) {
        const ws = Math.round(122 * (activeSpinWhirl.scale || 1));
        ctx.save();
        ctx.globalAlpha = activeSpinWhirl.alpha != null ? activeSpinWhirl.alpha : 0.92;
        ctx.translate(activeSpinWhirl.x, activeSpinWhirl.y);
        if (!reduced) ctx.rotate(session.tick * 0.42 * (activeSpinWhirl.dir || 1));
        ctx.drawImage(whirlImg, -ws * 0.5, -ws * 0.5, ws, ws);
        ctx.restore();
      }
    }
    if (activeSwingArc) {
      const slashImg = getVfxImg(getSlashVfxKey(activeSwingArc.element)) || getVfxImg("vfx_slash_arc");
      ctx.save();
      if (slashImg) {
        const mIdx = activeSwingArc.isCrit ? 3 : (activeSwingArc.moveIdx || 0);
        const sDim = mIdx === 2 ? 124 : (activeSwingArc.isCrit ? 122 : 114);
        ctx.translate(activeSwingArc.x, activeSwingArc.y);
        if (activeSwingArc.dir < 0) ctx.scale(-1, 1);
        if (mIdx === 1) {
          ctx.scale(1, -1);
          ctx.rotate(-0.28);
          ctx.drawImage(slashImg, -sDim * 0.5, -sDim * 0.5, sDim, sDim);
        } else if (mIdx === 2) {
          ctx.rotate(0.38);
          ctx.drawImage(slashImg, -sDim * 0.5, -sDim * 0.5, sDim, sDim);
        } else if (mIdx === 3) {
          // X-Cross double-slash move!
          ctx.save();
          ctx.rotate(-0.22);
          ctx.drawImage(slashImg, -sDim * 0.5, -sDim * 0.5, sDim, sDim);
          ctx.restore();
          ctx.save();
          ctx.globalAlpha = 0.88;
          ctx.scale(1, -1);
          ctx.rotate(-0.18);
          ctx.drawImage(slashImg, -sDim * 0.46 + 8, -sDim * 0.46, sDim * 0.92, sDim * 0.92);
          ctx.restore();
        } else {
          ctx.drawImage(slashImg, -sDim * 0.5, -sDim * 0.5, sDim, sDim);
        }
      } else {
        ctx.strokeStyle = activeSwingArc.color;
        ctx.lineWidth = 5;
        ctx.beginPath();
        if (activeSwingArc.dir > 0) ctx.arc(activeSwingArc.x - 18, activeSwingArc.y + 8, 44, -1.1, 0.4);
        else ctx.arc(activeSwingArc.x + 18, activeSwingArc.y + 8, 44, Math.PI - 0.4, Math.PI + 1.1);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (activeMotionBeam) {
      const bw = Math.max(8, activeMotionBeam.x1 - activeMotionBeam.x0);
      const beamImg = getVfxImg(getBeamVfxKey(activeMotionBeam.element)) || getVfxImg("vfx_beam_stream");
      if (beamImg) {
        ctx.save();
        const midX = (activeMotionBeam.x0 + activeMotionBeam.x1) * 0.5;
        const mIdx = activeMotionBeam.moveIdx || 0;
        ctx.translate(midX, activeMotionBeam.y);
        if (activeMotionBeam.dir < 0) ctx.scale(-1, 1);
        const baseBh = activeMotionBeam.isCrit ? 62 : (mIdx === 1 ? 58 : (mIdx === 2 ? 44 : 50));
        const bh = reduced ? baseBh : (baseBh + Math.sin(session.tick * (mIdx === 2 ? 1.3 : 0.8)) * 5);
        if (activeMotionBeam.isCrit || mIdx === 3) {
          ctx.save();
          ctx.globalAlpha = 0.78;
          ctx.drawImage(beamImg, -bw * 0.5, -bh * 0.62 - 9, bw, bh * 0.85);
          ctx.scale(1, -1);
          ctx.drawImage(beamImg, -bw * 0.5, -bh * 0.62 - 9, bw, bh * 0.85);
          ctx.restore();
        }
        ctx.drawImage(beamImg, -bw * 0.5, -bh * 0.5, bw, bh);
        ctx.restore();
      } else {
        ctx.fillStyle = activeMotionBeam.color;
        ctx.fillRect(activeMotionBeam.x0, activeMotionBeam.y - 10, bw, 20);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(activeMotionBeam.x0, activeMotionBeam.y - 3, bw, 6);
      }
    }
    if (activeProj) {
      const elLow = String(activeProj.element || "neutral").toLowerCase();
      const elKey = "vfx_proj_" + elLow;
      const projImg = getVfxImg(elKey) || getVfxImg("vfx_proj_neutral");
      if (projImg) {
        ctx.save();
        ctx.translate(activeProj.x, activeProj.y);
        if (activeProj.dir < 0) ctx.scale(-1, 1);
        const basePs = activeProj.isCrit ? 72 : 62;
        const ps = reduced ? basePs : (basePs + Math.sin(session.tick * 0.9) * 4);
        if (!reduced && (elLow === "metal" || elLow === "electric")) {
          ctx.rotate(session.tick * 0.25);
        } else if (!reduced) {
          ctx.rotate(Math.sin(session.tick * 0.6) * 0.08);
        }
        ctx.drawImage(projImg, -ps * 0.5, -ps * 0.5, ps, ps);
        ctx.restore();
      } else {
        ctx.fillStyle = "#120d1d";
        ctx.beginPath(); ctx.arc(activeProj.x, activeProj.y, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = activeProj.color;
        ctx.beginPath(); ctx.arc(activeProj.x, activeProj.y, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(activeProj.x - 2.5, activeProj.y - 2.5, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (activeDrop) {
      const dropKey = getDropVfxKey(activeDrop.weapon, activeDrop.element);
      const dropImg = getVfxImg(dropKey) || getVfxImg("vfx_drop_anvil");
      if (dropImg) {
        ctx.save();
        ctx.translate(activeDrop.x, activeDrop.y);
        if (!reduced) {
          const wob = dropKey === "vfx_drop_rubberduck" ? Math.sin(session.tick * 0.55) * 0.14 : (dropKey === "vfx_drop_piano" ? -0.06 : 0);
          if (wob) ctx.rotate(wob);
        }
        const dsz = dropKey === "vfx_lightning_bolt" ? 104 : (dropKey === "vfx_drop_piano" ? 94 : 88);
        ctx.drawImage(dropImg, -dsz * 0.5, -dsz * 0.5, dsz, dsz);
        ctx.restore();
      } else {
        ctx.fillStyle = "#120d1d";
        ctx.fillRect(activeDrop.x - 18, activeDrop.y - 14, 36, 28);
        ctx.fillStyle = activeDrop.color;
        ctx.fillRect(activeDrop.x - 15, activeDrop.y - 11, 30, 22);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(activeDrop.x - 12, activeDrop.y - 8, 9, 6);
      }
    }

    // Transient HD VFX sprite animations (impacts, crits, QTE flashes, and all 8 mutation blasts)
    if (session.vfxAnims && session.vfxAnims.length) {
      for (let vi = 0; vi < session.vfxAnims.length; vi++) {
        const va = session.vfxAnims[vi];
        if (va.t < 0) continue;
        const vImg = getVfxImg(va.key);
        if (!vImg) continue;
        const p = Math.max(0, Math.min(1, va.t / va.dur));
        const popScale = reduced ? 1 : (0.58 + 0.48 * Math.min(1, p * 3.4) + p * 0.16);
        const fade = p > 0.62 ? Math.max(0, (1 - p) / 0.38) : 1;
        const sz = 116 * va.scale * popScale;
        ctx.save();
        ctx.globalAlpha = va.alpha * fade;
        ctx.translate(va.x + (va.vx || 0) * va.t, va.y + (va.vy || 0) * va.t);
        if (!reduced && (va.rot || va.spin)) ctx.rotate(va.rot + va.spin * va.t);
        else if (va.rot) ctx.rotate(va.rot);
        if (va.flipX || va.flipY) ctx.scale(va.flipX ? -1 : 1, va.flipY ? -1 : 1);
        if (va.cols > 1 || va.rows > 1) {
          const totalF = Math.max(1, va.frames || (va.cols * va.rows));
          const fIdx = Math.min(totalF - 1, Math.floor(p * totalF));
          const colIdx = fIdx % va.cols;
          const rowIdx = Math.floor(fIdx / va.cols);
          const sw = vImg.naturalWidth / va.cols;
          const sh = vImg.naturalHeight / va.rows;
          ctx.drawImage(vImg, colIdx * sw, rowIdx * sh, sw, sh, -sz * 0.5, -sz * 0.5, sz, sz);
        } else {
          ctx.drawImage(vImg, -sz * 0.5, -sz * 0.5, sz, sz);
        }
        ctx.restore();
      }
    }

    // Compact Landscape Mode Only: Embedded Live HD Avatars (78x78 portraits in top corners)
    if (!ARENA_IS_TALL) {
    if (typeof AvatarComposer !== "undefined" && AvatarComposer.drawPlayerAvatar) {
      const pOutcome = session.phase === "DONE" ? (session.outcome === "WIN" ? "win_gloat" : "ko_cry") : null;
      let pMood = "idle";
      if (session.playerFlash > 0 || pOutcome === "ko_cry") pMood = "hit";
      else if (pOutcome === "win_gloat") pMood = "winning";
      else if (session.phase === "PLAYER_ANIM" || session.phase === "PLAYER_MUT_ANIM") pMood = "attack";
      else if (pHpPctNow <= 0.40) pMood = "duress";
      else if (pLeadPct >= 0.30) pMood = "winning";
      ctx.save();
      if (session.playerFlash > 0 && Math.floor(session.playerFlash) % 2 === 0) ctx.globalAlpha = 0.65;
      AvatarComposer.drawPlayerAvatar(ctx, 8, 8, ARENA_PORTRAIT_SZ, {
        config: session.playerAvatarConfig,
        mood: pMood,
        critStreak: session.critStreak || 0,
        hpPct: pHpPctNow,
        leadPct: pLeadPct,
        outcome: pOutcome,
        hitFlash: session.playerFlash,
        tick: session.tick,
        isRightSide: false,
        faceRight: true,
        reducedMotion: reduced
      });
      ctx.restore();
    } else if (typeof AvatarRenderer !== "undefined" && AvatarRenderer.drawBattleAvatar) {
      const pOutcome = session.phase === "DONE" ? (session.outcome === "WIN" ? "win_gloat" : "ko_cry") : null;
      AvatarRenderer.drawBattleAvatar(ctx, session.playerAvatarId || "player", 8, 8, ARENA_PORTRAIT_SZ, {
        critStreak: session.critStreak || 0,
        hpPct: pHpPctNow,
        leadPct: pLeadPct,
        outcome: pOutcome,
        hitFlash: session.playerFlash,
        tick: session.tick,
        isRightSide: false,
        reducedMotion: reduced
      });
    }
    if ((session.critStreak || 0) >= 2 && session.phase !== "DONE") {
      ctx.save();
      const csLabel = session.critStreak >= 3 ? "🔥 2.0×" : "🔥 1.75×";
      const bx = 8;
      const by = 8 + ARENA_PORTRAIT_SZ + 5;
      const bw = 64;
      const bh = 18;
      ctx.fillStyle = session.critStreak >= 3 ? "#ffca3a" : "#ff9f43";
      ctx.strokeStyle = "#120d1d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#120d1d";
      ctx.font = "900 11px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(csLabel, bx + bw / 2, by + bh / 2 + 0.5);
      ctx.restore();
    }
    if (typeof AvatarRenderer !== "undefined" && AvatarRenderer.drawBattleAvatar) {
      const rOutcome = session.phase === "DONE" ? (session.outcome === "WIN" ? "ko_cry" : "win_gloat") : null;
      AvatarRenderer.drawBattleAvatar(ctx, session.rival.customerId || "knight", CW - ARENA_PORTRAIT_SZ - 8, 8, ARENA_PORTRAIT_SZ, {
        hpPct: rHpPctNow,
        leadPct: rLeadPct,
        outcome: rOutcome,
        hitFlash: session.rivalFlash,
        tick: session.tick,
        isRightSide: true,
        faceLeft: true,
        reducedMotion: reduced
      });
    }
    }

    // Compact comic Rival Speech Bubble (cleanly centered between portraits on landscape, or floating right beneath slim top HP bar on tall 9:16 stage)
    if (session.bubble && session.bubble.text) {
      ctx.save();
      const bx = ARENA_IS_TALL ? 62 : (ARENA_PORTRAIT_SZ + 14);
      const by = ARENA_IS_TALL ? (ARENA_TOP_HUD_BOTTOM_Y + 10) : 10;
      const bw = ARENA_IS_TALL ? (CW - 124) : (CW - (ARENA_PORTRAIT_SZ + 14) * 2);
      ctx.font = "700 10.5px 'Trebuchet MS', 'Segoe UI', sans-serif";
      const maxLineW = bw - 16;
      const words = session.bubble.text.split(" ");
      const lines = [];
      let cur = "";
      for (let wi = 0; wi < words.length; wi++) {
        const test = cur ? (cur + " " + words[wi]) : words[wi];
        if (ctx.measureText(test).width <= maxLineW || !cur) {
          cur = test;
        } else {
          lines.push(cur);
          cur = words[wi];
        }
      }
      if (cur) lines.push(cur);
      const shownLines = lines.slice(0, 3);
      const lineH = 13;
      const bh = Math.max(34, shownLines.length * lineH + 12);
      const alpha = Math.min(1, Math.min(session.bubble.time / 0.14, (session.bubble.dur - session.bubble.time) / 0.25));
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = "#fff9e6";
      ctx.strokeStyle = "#120d1d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 8);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx + bw - 1, by + 13);
      ctx.lineTo(bx + bw + 8, by + 18);
      ctx.lineTo(bx + bw - 1, by + 23);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#120d1d";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const startY = by + bh / 2 - ((shownLines.length - 1) * lineH) / 2;
      for (let li = 0; li < shownLines.length; li++) {
        ctx.fillText(shownLines[li], bx + bw / 2, startY + li * lineH);
      }
      ctx.restore();
    }

    // Slanted Comic Impact Banner!
    if (session.banner && session.banner.text) {
      const bn = session.banner;
      const p = bn.time / Math.max(0.1, bn.dur);
      const pop = reduced ? 1 : (p < 0.14 ? (0.72 + (p / 0.14) * 0.34) : (p < 0.25 ? 1.06 - ((p - 0.14) / 0.11) * 0.06 : 1));
      const fade = p > 0.78 ? Math.max(0, (1 - p) / 0.22) : 1;
      ctx.save();
      ctx.globalAlpha = fade;
      const bannerY = ARENA_IS_TALL ? (ARENA_TOP_HUD_BOTTOM_Y + 30) : 102;
      ctx.translate(CW / 2, bannerY);
      if (!reduced) ctx.rotate(-0.04);
      ctx.scale(pop, pop);
      ctx.fillStyle = "#120d1d";
      ctx.fillRect(-114, -18, 228, bn.sub ? 38 : 28);
      ctx.fillStyle = bn.bg;
      ctx.fillRect(-111, -15, 222, bn.sub ? 32 : 22);
      ctx.strokeStyle = bn.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(-111, -15, 222, bn.sub ? 32 : 22);
      ctx.font = "900 14px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#120d1d";
      ctx.strokeText(bn.text, 0, bn.sub ? -5 : -2);
      ctx.fillStyle = bn.color;
      ctx.fillText(bn.text, 0, bn.sub ? -5 : -2);
      if (bn.sub) {
        ctx.font = "700 10px 'Trebuchet MS', sans-serif";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(bn.sub, 0, 10);
      }
      ctx.restore();
    }

    if (session.phase === "RIVAL_TELEGRAPH") {
      ctx.fillStyle = "#ffca3a";
      ctx.font = "900 34px sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#120d1d";
      const bangY = Math.max(ARENA_IS_TALL ? (ARENA_TOP_HUD_BOTTOM_Y + 26) : 76, ARENA_WPN_Y - Math.round(ARENA_WPN_SZ * 0.56));
      ctx.strokeText("!", ARENA_RX, bangY);
      ctx.fillText("!", ARENA_RX, bangY);
    }

    if (session.phase === "COMBAT_CHARGE") {
      ctx.font = "700 12px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(18, 13, 29, 0.78)";
      ctx.strokeText("CHARGING...", CW / 2, ARENA_STATUS_Y);
      ctx.fillStyle = "rgba(255, 224, 102, 0.85)";
      ctx.fillText("CHARGING...", CW / 2, ARENA_STATUS_Y);
    } else if (session.phase === "READY_STRIKE") {
      ctx.font = "800 14px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(18, 13, 29, 0.82)";
      ctx.strokeText("STRIKE!", CW / 2, ARENA_STATUS_Y);
      ctx.fillStyle = "rgba(255, 224, 102, 0.94)";
      ctx.fillText("STRIKE!", CW / 2, ARENA_STATUS_Y);
    }

    if (session.shieldFlash > 0) {
      ctx.save();
      ctx.globalAlpha = session.shieldFlash;
      if (shieldBubbleImg) {
        ctx.drawImage(shieldBubbleImg, ARENA_PX - 76, ARENA_WPN_Y - 76, 152, 152);
      } else {
        ctx.fillStyle = "rgba(92, 225, 230, 0.35)";
        ctx.beginPath(); ctx.arc(ARENA_PX, ARENA_WPN_Y, 70, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#5ce1e6"; ctx.lineWidth = 4; ctx.stroke();
      }
      ctx.restore();
    }

    // Comic Corner Impact Speedlines on Crits / Mutations / Parries / KOs!
    if (!reduced && session.speedLines > 0.02) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.65, session.speedLines * 0.65);
      ctx.strokeStyle = "#fff6b8";
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      const cx0 = CW / 2, cy0 = CH / 2;
      for (let li = 0; li < 18; li++) {
        const ang = (li / 18) * Math.PI * 2 + (session.tick * 0.02);
        const rIn = 118 + (li % 3) * 14;
        const rOut = 215;
        ctx.beginPath();
        ctx.moveTo(cx0 + Math.cos(ang) * rIn, cy0 + Math.sin(ang) * rIn);
        ctx.lineTo(cx0 + Math.cos(ang) * rOut, cy0 + Math.sin(ang) * rOut);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Expanding Cel-Shaded Shockwave Impact Rings (pure draw; stepped in loop)
    if (session.rings) {
      for (let ri = 0; ri < session.rings.length; ri++) {
        const rg = session.rings[ri];
        if (rg.life <= 0) continue;
        const prog = 1 - rg.life / rg.maxLife;
        const curR = 10 + prog * rg.maxR;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - prog);
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = Math.max(1.5, rg.thick * (1 - prog * 0.65));
        ctx.beginPath(); ctx.arc(rg.x, rg.y, curR, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    // Smooth Cel-Shaded Comic Impact Particles (pure draw; stepped in loop)
    for (let i = 0; i < session.particles.length; i++) {
      const pt = session.particles[i];
      if (pt.life <= 0) continue;
      const alpha = Math.max(0, Math.min(1, pt.life / Math.min(18, pt.maxLife)));
      ctx.save();
      ctx.globalAlpha = alpha;
      if (pt.kind === "streak") {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(2, pt.size * 0.72);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - pt.vx * 2.4, pt.y - pt.vy * 2.4);
        ctx.stroke();
      } else if (pt.kind === "star") {
        const s = pt.size * 1.15;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - s); ctx.lineTo(pt.x + s * 0.35, pt.y - s * 0.35);
        ctx.lineTo(pt.x + s, pt.y); ctx.lineTo(pt.x + s * 0.35, pt.y + s * 0.35);
        ctx.lineTo(pt.x, pt.y + s); ctx.lineTo(pt.x - s * 0.35, pt.y + s * 0.35);
        ctx.lineTo(pt.x - s, pt.y); ctx.lineTo(pt.x - s * 0.35, pt.y - s * 0.35);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // Spring-Popping Bold Cartoon Damage Popups (pure draw; stepped in loop)
    for (let i = 0; i < session.popups.length; i++) {
      const pop = session.popups[i];
      if (pop.life <= 0) continue;
      const age = pop.maxLife - pop.life;
      const popScale = age < 6 ? (0.65 + (age / 6) * 0.72) : (age < 12 ? (1.37 - ((age - 6) / 6) * 0.37) : 1.0);
      ctx.save();
      ctx.globalAlpha = Math.min(1, pop.life / 16);
      ctx.translate(Math.round(pop.x), Math.round(pop.y));
      ctx.scale(popScale, popScale);
      ctx.font = "400 " + Math.round(16 * pop.scale) + "px 'SwfDisplay', 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.lineJoin = "round";
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = "#161020";
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (!reduced && session.superFlashSec > 0) {
      ctx.save();
      ctx.fillStyle = "rgba(255, 250, 224, " + Math.min(0.65, (session.superFlashSec / 0.08) * 0.65) + ")";
      ctx.fillRect(-16, -16, CW + 32, CH + 32);
      ctx.restore();
    }
    // Wave 4B HD Battle Cut-In Overlay (rendered last so banners/popups never obscure character art)
    drawActiveCutin(ctx, CW, CH, reduced);
    ctx.restore();
  }

  function applyMutationAbility(mut, dmg) {
    applyDmgToRival(dmg);
    const col = mut.color || "#ffd447";
    if (typeof SFX !== "undefined" && SFX.mutation) SFX.mutation(mut.id, { pan: 0.14 });
    session.trauma = Math.min(1, session.trauma + 0.72);
    session.hitStopSec = 0.115;
    session.rivalFlash = 5;
    session.zoomPunch = 0.075;
    session.speedLines = 1.0;
    session.rSquash = 0.28;
    spawnImpactRing(ARENA_RX - 8, ARENA_WPN_Y, col, 74, 5);
    spawnVfxAnim("vfx_mut_" + mut.id, ARENA_RX - 6, ARENA_WPN_Y - 4, {
      scale: 1.38,
      dur: 0.56,
      spin: (typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion()) ? 0 : 1.0
    });
    spawnParticles(ARENA_RX - 12, ARENA_WPN_Y - 6, col, 28, 4.6);
    addPopup(ARENA_RX - 42, Math.max(92, ARENA_WPN_Y - 72), mut.abilityName + "! -" + dmg, col, 1.2);
    triggerBanner(mut.abilityName.toUpperCase() + "!", "MUTATION BLAST", col, "#23123d", 1.35);
    checkRivalHurtBanter();

    switch (mut.abilityKind) {
      case "atb_boost":
        session.playerGauge = Math.min(95, session.playerGauge + 45);
        if (typeof SFX !== "undefined" && SFX.statusBuff) SFX.statusBuff("buff");
        addPopup(ARENA_PX, Math.max(78, ARENA_WPN_Y - 68), "+45% Turn Bar!", "#5ce1e6", 0.9);
        break;
      case "slow":
        session.rivalSlowTimer = 8.0;
        addPopup(ARENA_RX - 24, Math.max(66, ARENA_WPN_Y - 82), "SLOWED!", "#b4ff6b", 0.9);
        break;
      case "freeze":
        session.rivalFreezeTimer = 4.5;
        addPopup(ARENA_RX - 24, Math.max(66, ARENA_WPN_Y - 82), "FROZEN 4.5s!", "#a8f9ff", 1.0);
        break;
      case "burn":
        session.rivalBurnTicks = 4;
        addPopup(ARENA_RX - 24, Math.max(66, ARENA_WPN_Y - 82), "INFERNO x4!", "#ff5c6c", 0.95);
        break;
      case "shock_crit":
        session.rivalGauge = Math.max(0, session.rivalGauge - 45);
        session.nextGoldBoostCharges = 2;
        if (typeof SFX !== "undefined" && SFX.statusBuff) SFX.statusBuff("buff");
        addPopup(ARENA_PX, Math.max(78, ARENA_WPN_Y - 68), "CRIT UP ×2!", "#ffd447", 0.9);
        break;
      case "auto_parry_heal": {
        const heal = Math.round(session.playerMaxHp * 0.25);
        session.playerHp = Math.min(session.playerMaxHp, session.playerHp + heal);
        session.voidAutoParry = true;
        if (typeof SFX !== "undefined" && SFX.statusBuff) SFX.statusBuff("heal");
        addPopup(ARENA_PX, Math.max(78, ARENA_WPN_Y - 68), "+" + heal + " HP + SHIELD", "#9b5de5", 0.9);
        break;
      }
      case "stun_coins":
        session.rivalGauge = 0;
        session.discoBonusActive = true;
        if (typeof SFX !== "undefined" && SFX.statusBuff) SFX.statusBuff("stun");
        addPopup(ARENA_RX - 24, Math.max(66, ARENA_WPN_Y - 82), "BOOGIE STUN!", "#ff79c6", 0.95);
        break;
      default:
        break;
    }
    updateHpUI();
    updateAtbUI();
  }

  function tickBurnDot() {
    if (session.rivalBurnTicks > 0 && session.rivalHp > 0) {
      session.rivalBurnTicks--;
      const dot = Math.max(4, Math.round(session.rivalMaxHp * 0.05));
      applyDmgToRival(dot);
      if (typeof SFX !== "undefined" && SFX.burnTick) SFX.burnTick();
      addPopup(ARENA_RX - 28, Math.max(82, ARENA_WPN_Y - 56), "BURN -" + dot, "#ff6b4a", 0.85);
      updateHpUI();
    }
  }

  function stepArenaParticles(fScale) {
    if (!session) return;
    if (session.shieldFlash > 0) {
      session.shieldFlash = Math.max(0, session.shieldFlash - 0.025 * fScale);
    }
    if (session.rings) {
      for (let ri = session.rings.length - 1; ri >= 0; ri--) {
        const rg = session.rings[ri];
        rg.life -= fScale;
        if (rg.life <= 0) session.rings.splice(ri, 1);
      }
    }
    for (let i = session.particles.length - 1; i >= 0; i--) {
      const pt = session.particles[i];
      pt.x += pt.vx * fScale;
      pt.y += pt.vy * fScale;
      pt.vy += 0.14 * fScale;
      pt.life -= fScale;
      if (pt.life <= 0) session.particles.splice(i, 1);
    }
    const minPopY = getSafePopupCeilingY();
    for (let i = session.popups.length - 1; i >= 0; i--) {
      const pop = session.popups[i];
      pop.x = Math.max(62, Math.min(CW - 62, pop.x + (pop.vx || 0) * fScale));
      pop.y = Math.max(minPopY, pop.y + pop.vy * fScale);
      pop.vy *= Math.pow(0.95, fScale);
      pop.life -= fScale;
      if (pop.life <= 0) session.popups.splice(i, 1);
    }
  }

  function loop(now) {
    if (!session || !active) { rafId = null; return; }
    if (typeof document !== "undefined" && document.hidden) {
      session.lastTs = 0;
      rafId = null;
      return;
    }
    const ts = typeof now === "number" ? now : performance.now();
    if (!session.lastTs) session.lastTs = ts;
    const rawDt = (ts - session.lastTs) / 1000;
    session.lastTs = ts;
    const dt = Math.min(0.05, Math.max(0, rawDt));
    const fScale = dt * 60;
    session.lastFrameScale = fScale;

    if (paused) {
      session.lastTs = 0;
      drawArenaFrame();
      rafId = null;
      return;
    }

    if (session.hitStopSec > 0) {
      session.hitStopSec = Math.max(0, session.hitStopSec - dt);
      // Decay camera trauma in real time while holding flashes & squash-stretch during freeze!
      if (session.trauma > 0) session.trauma = Math.max(0, session.trauma - 2.7 * dt);
      drawArenaFrame();
      if (session && active && !paused) rafId = requestAnimationFrame(loop);
      else rafId = null;
      return;
    }

    session.tick += fScale;
    if (session.trauma > 0) session.trauma = Math.max(0, session.trauma - 2.7 * dt);
    if (session.zoomPunch > 0) session.zoomPunch = Math.max(0, session.zoomPunch - 0.34 * dt);
    if (session.speedLines > 0) session.speedLines = Math.max(0, session.speedLines - 3.6 * dt);
    if (session.superFlashSec > 0) session.superFlashSec = Math.max(0, session.superFlashSec - dt);
    if (session.pSquash) session.pSquash *= Math.pow(0.80, fScale);
    if (session.rSquash) session.rSquash *= Math.pow(0.80, fScale);
    if (session.playerFlash > 0) session.playerFlash = Math.max(0, session.playerFlash - fScale);
    if (session.rivalFlash > 0) session.rivalFlash = Math.max(0, session.rivalFlash - fScale);
    if (session.playerHitAnimSec > 0) session.playerHitAnimSec = Math.max(0, session.playerHitAnimSec - dt);
    if (session.rivalHitAnimSec > 0) session.rivalHitAnimSec = Math.max(0, session.rivalHitAnimSec - dt);
    if (session.phaseGuardSec > 0) session.phaseGuardSec = Math.max(0, session.phaseGuardSec - dt);
    if (session.loudFlash > 0) session.loudFlash = Math.max(0, session.loudFlash - dt * 1.4);
    if (session.loudWaveTimer > 0) session.loudWaveTimer = Math.max(0, session.loudWaveTimer - dt);
    if (session.rRaceSkid > 0) session.rRaceSkid = Math.max(0, session.rRaceSkid - dt * 1.2);
    if (session.slippyPeelTimer > 0) session.slippyPeelTimer = Math.max(0, session.slippyPeelTimer - dt);
    if (session.bouncyCoilTimer > 0) session.bouncyCoilTimer = Math.max(0, session.bouncyCoilTimer - dt);
    if (session.cosmicWarpTimer > 0) session.cosmicWarpTimer = Math.max(0, session.cosmicWarpTimer - dt);
    if (session.banner) {
      session.banner.time += dt;
      if (session.banner.time >= session.banner.dur) session.banner = null;
    }
    if (session.bubble) {
      session.bubble.time += dt;
      if (session.bubble.time >= session.bubble.dur) session.bubble = null;
    }
    if (_activeCutin) {
      _activeCutin.t += dt;
      if (_activeCutin.t >= _activeCutin.dur) _activeCutin = null;
    }
    if (session.vfxAnims && session.vfxAnims.length) {
      for (let vi = session.vfxAnims.length - 1; vi >= 0; vi--) {
        session.vfxAnims[vi].t += dt;
        if (session.vfxAnims[vi].t >= session.vfxAnims[vi].dur) {
          session.vfxAnims.splice(vi, 1);
        }
      }
    }
    stepArenaParticles(fScale);

    if (active && session.phase === "COMBAT_CHARGE") {
      session.combatElapsed = (session.combatElapsed || 0) + dt;
      if (session.rivalSlowTimer > 0) session.rivalSlowTimer = Math.max(0, session.rivalSlowTimer - dt);
      if (session.rivalFreezeTimer > 0) session.rivalFreezeTimer = Math.max(0, session.rivalFreezeTimer - dt);

      // LOUD trait horn blast at t=0.20s of clash start
      if (!session.loudTriggered && session.combatElapsed >= 0.20) {
        session.loudTriggered = true;
        if (hasWeaponTrait(session.playerWeapon, "LOUD")) {
          session.playerGauge = Math.min(98, session.playerGauge + 22);
          session.rivalGauge = Math.max(0, session.rivalGauge - 18);
          session.playerLoudFirstHit = true;
          session.loudFlash = 1.0;
          session.loudWaveTimer = 0.65;
          session.trauma = Math.min(1, session.trauma + 0.35);
          if (typeof SFX !== "undefined") {
            if (SFX.statusBuff) SFX.statusBuff("buff");
            else if (SFX.crit) SFX.crit();
          }
          addPopup(ARENA_PX + 12, ARENA_WPN_Y - 38, "HONK! +22% Turn Bar", "#ffd447", 0.95);
          addPopup(ARENA_RX - 22, ARENA_WPN_Y - 22, "Pushed Back 18%!", "#ff9f43", 0.88);
        }
        const rPot = getRivalTraitPotency();
        if (rPot > 0 && hasWeaponTrait(session.rival.weapon, "LOUD")) {
          session.rivalGauge = Math.min(98, session.rivalGauge + Math.round(22 * rPot));
          session.playerGauge = Math.max(0, session.playerGauge - Math.round(18 * rPot));
          session.rivalLoudFirstHit = true;
          session.loudWaveTimer = 0.55;
          addPopup(ARENA_RX - 16, ARENA_WPN_Y - 38, "HONK!", "#ff9f43", 0.9);
        }
      }

      // STICKY Goo decay timers
      if (session.rivalGooStacks > 0) {
        session.rivalGooTimer = Math.max(0, (session.rivalGooTimer || 0) - dt);
        if (session.rivalGooTimer <= 0) session.rivalGooStacks = 0;
      }
      if (session.playerGooStacks > 0) {
        session.playerGooTimer = Math.max(0, (session.playerGooTimer || 0) - dt);
        if (session.playerGooTimer <= 0) session.playerGooStacks = 0;
      }

      // STINKY Cloud DoT (2.5% Max HP/stack every 4.5s, 9s max duration)
      if (session.rivalStinkStacks > 0 && session.rivalHp > 0) {
        session.rivalStinkTimer = Math.max(0, (session.rivalStinkTimer || 0) - dt);
        session.rivalStinkTick = (session.rivalStinkTick || 0) + dt;
        if (session.rivalStinkTick >= 4.5) {
          session.rivalStinkTick -= 4.5;
          const sDmg = Math.max(4, Math.round(session.rivalMaxHp * 0.025 * session.rivalStinkStacks));
          applyDmgToRival(sDmg);
          addPopup(ARENA_RX - 16, ARENA_WPN_Y - 48, "-" + sDmg + " STINK", "#9bff4a", 0.9);
          updateHpUI();
          if (session.rivalHp <= 0) {
            enterKoBeat("WIN");
          }
        }
        if (session.rivalStinkTimer <= 0) { session.rivalStinkStacks = 0; session.rivalStinkTick = 0; }
      }
      if (session.playerStinkStacks > 0 && session.playerHp > 0) {
        session.playerStinkTimer = Math.max(0, (session.playerStinkTimer || 0) - dt);
        session.playerStinkTick = (session.playerStinkTick || 0) + dt;
        if (session.playerStinkTick >= 4.5) {
          session.playerStinkTick -= 4.5;
          const sDmg = Math.max(3, Math.round(session.playerMaxHp * 0.025 * 0.5 * session.playerStinkStacks));
          applyDmgToPlayer(sDmg);
          addPopup(ARENA_PX + 10, ARENA_WPN_Y - 48, "-" + sDmg + " STINK", "#9bff4a", 0.85);
          updateHpUI();
        }
        if (session.playerStinkTimer <= 0) { session.playerStinkStacks = 0; session.playerStinkTick = 0; }
      }

      if (session.phase === "COMBAT_CHARGE") {
        const pCd = getCooldownSec(session.playerWeapon.speed);
        const rCd = getCooldownSec(session.rival.weapon.speed);
        const rGooMult = session.rivalGooStacks > 0 ? Math.max(0.79, 1 - session.rivalGooStacks * 0.07) : 1.0;
        const pGooMult = session.playerGooStacks > 0 ? Math.max(0.895, 1 - session.playerGooStacks * 0.035) : 1.0;
        const rMod = (session.rivalFreezeTimer > 0 ? 0 : (session.rivalSlowTimer > 0 ? 0.65 : 1.0)) * rGooMult;
        const pMod = pGooMult;
        session.playerGauge = Math.min(100, session.playerGauge + (100 / pCd) * pMod * dt);
        session.rivalGauge = Math.min(100, session.rivalGauge + (100 / rCd) * rMod * dt);
        updateAtbUI();

        if (session.playerGauge >= 100) {
          enterReadyStrike();
        } else if (session.rivalGauge >= 100) {
          enterRivalTelegraph();
        }
      }
    } else if (active && session.phase === "READY_STRIKE") {
      const cw = session.activeCritWindow || getCurrentCritWindow();
      const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
      const spdNow = getCritSpeedNow(cw, session.critBounces || 0, session.markerPos, reduced);
      session.markerPos += session.markerDir * spdNow * dt;
      if (session.markerPos >= 1) {
        session.markerPos = 1;
        session.markerDir = -1;
        session.critBounces = (session.critBounces || 0) + 1;
      } else if (session.markerPos <= 0) {
        session.markerPos = 0;
        session.markerDir = 1;
        session.critBounces = (session.critBounces || 0) + 1;
      }
      if (!reduced && cw.hasDrift) {
        session.driftPhase = (session.driftPhase || 0) + dt * (session.driftFreq || 0.6) * Math.PI * 2;
        const margin = Math.max(0.12, cw.greenWidth / 2 + 0.02);
        session.zoneCenter = clampNum((session.zoneAnchor || 0.5) + Math.sin(session.driftPhase) * 0.075, margin, 1 - margin);
        setCritZones(session.zoneCenter, cw.greenWidth, cw.goldWidth);
      } else {
        drawCritGauge();
      }
    } else if (active && session.phase === "PLAYER_ANIM") {
      if (session.critSpark) {
        session.critSpark.t += dt;
        const parts = session.critSpark.particles;
        for (let i = 0; i < parts.length; i++) {
          parts[i].x += parts[i].vx * dt;
          parts[i].y += parts[i].vy * dt;
          parts[i].vy += 220 * dt;
        }
        drawCritGauge();
        if (session.critSpark.t >= session.critSpark.dur) {
          session.critSpark = null;
          drawCritGauge();
        }
      }
      const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
      const totalDur = reduced ? 0.72 : 0.88;
      const hitAt = reduced ? 0.32 : 0.38;
      session.phaseTime += dt;
      if (!session.playerHitApplied && session.phaseTime >= hitAt) {
        session.playerHitApplied = true;
        session.playerHitCount = (session.playerHitCount || 0) + 1;
        applyDmgToRival(session.pendingPlayerDmg);
        updateHpUI();
        const st = session.pendingStrike;
        const pCol = getTypeInfo(session.matchup.pType).color;
        const isHeavyStagger = (session.playerWeapon.speed || 55) < 40;
        const hasBouncy = hasWeaponTrait(session.playerWeapon, "BOUNCY");
        const hasSticky = hasWeaponTrait(session.playerWeapon, "STICKY");
        const hasStinky = hasWeaponTrait(session.playerWeapon, "STINKY");
        const hasCosmic = hasWeaponTrait(session.playerWeapon, "COSMIC");
        const hasRoyal = hasWeaponTrait(session.playerWeapon, "ROYAL");

        if (st.grade === "CRIT") {
          const isSuper = session.matchup.pMatch.cls === "super";
          const csNow = session.critStreak || 1;
          if (typeof SFX !== "undefined") {
            if (SFX.crit) SFX.crit({ bouncy: hasBouncy, stagger: isHeavyStagger, superEffective: isSuper, pan: 0.16 });
            if (SFX.effect) SFX.effect(session.playerWeapon.effect, { pitchMult: 1.07 + (csNow - 1) * 0.04, volMult: 0.78, pan: 0.16 });
          }
          session.trauma = Math.min(1, session.trauma + (csNow >= 2 ? 0.80 : 0.65));
          session.hitStopSec = csNow >= 2 ? 0.135 : 0.115;
          session.rivalFlash = 5;
          session.zoomPunch = csNow >= 2 ? 0.090 : 0.068;
          session.speedLines = csNow >= 2 ? 1.0 : 0.90;
          if (csNow >= 2 && !reduced) session.superFlashSec = 0.07;
          session.rSquash = 0.28;
          spawnImpactRing(ARENA_RX - 8, ARENA_WPN_Y, "#ffd447", csNow >= 2 ? 82 : 72, 5);
          if (session.rivalHp > 0) {
            spawnElementImpactVfx(session.matchup.pType, session.playerWeapon, ARENA_RX - 8, ARENA_WPN_Y - 4, {
              isCrit: true,
              scale: csNow >= 2 ? 1.42 : 1.28,
              dur: 0.46,
              slot: "player"
            });
          }
          spawnParticles(ARENA_RX - 14, ARENA_WPN_Y - 6, "#ffd447", csNow >= 2 ? 32 : 24, 4.5);
          spawnParticles(ARENA_RX - 14, ARENA_WPN_Y - 6, pCol, 14, 3.6);
          const critPop = csNow >= 3 ? ("SUPER ×3! -" + session.pendingPlayerDmg) : (csNow === 2 ? ("ON FIRE ×2! -" + session.pendingPlayerDmg) : ("CRIT! -" + session.pendingPlayerDmg));
          const critBan = csNow >= 3 ? "SUPER CHARGED! ×3" : (csNow === 2 ? "ON FIRE! ×2" : "CRITICAL ATTACK!");
          addPopup(ARENA_RX - 36, Math.max(92, ARENA_WPN_Y - 58), critPop, "#ffd447", csNow >= 2 ? 1.32 : 1.25);
          triggerBanner(critBan, "-" + session.pendingPlayerDmg + " DMG", "#ffd447", "#7a1426", 1.35);
          if (session.rivalHp > 0) {
            triggerCutin({
              side: "left",
              mood: "attack",
              key: (session.playerAvatarId || "player") + "_atk",
              fallbackId: session.playerAvatarId || "player",
              usePlayerAvatar: true,
              accent: "#ffd447",
              label: "CRITICAL!",
              dur: 0.95
            });
          }
          if (hasRoyal && (session.royalCoinBonusPct || 0) < 40) {
            session.royalCoinBonusPct = Math.min(40, (session.royalCoinBonusPct || 0) + 8);
            spawnParticles(ARENA_RX - 14, ARENA_WPN_Y - 12, "#ffd447", 14, 3.9);
            addPopup(ARENA_RX - 24, Math.max(66, ARENA_WPN_Y - 82), "+8% GOLD!", "#ffd447", 0.9);
          }
          if (isHeavyStagger) {
            session.rivalGauge = Math.max(0, session.rivalGauge - 24);
            session.rRaceSkid = 0.90;
            spawnImpactRing(ARENA_RX - 8, ARENA_WPN_Y, "#ff9f43", 60, 4);
            addPopup(ARENA_RX - 32, Math.max(68, ARENA_WPN_Y - 80), "Pushed Back 24%!", "#ff9f43", 0.95);
          }
        } else if (st.grade === "MISS") {
          if (typeof SFX !== "undefined") {
            if (SFX.effect) SFX.effect(session.playerWeapon.effect, { muffled: true, pan: 0.16 });
            if (session.matchup.pMatch.cls === "weak" && SFX.matchup) SFX.matchup("weak", 0.04);
          }
          session.trauma = Math.min(1, session.trauma + 0.18);
          session.rivalFlash = 2;
          if (hasVfxKey("vfx_smoke_puff")) {
            spawnVfxAnim("vfx_smoke_puff", ARENA_RX - 10, ARENA_WPN_Y - 4, {
              scale: 0.78, dur: 0.38, vy: -24, alpha: 0.84
            });
          }
          spawnParticles(ARENA_RX - 16, ARENA_WPN_Y - 8, pCol, 14, 3.0);
          addPopup(ARENA_RX - 42, Math.max(92, ARENA_WPN_Y - 58), "-" + session.pendingPlayerDmg, st.color, 1.0);
          if (session.matchup.pMatch.cls === "super") {
            triggerBanner(session.matchup.pMatch.tag || "SUPER EFFECTIVE!", "", "#6ee787", "#0f3d2e", 1.35);
          }
        } else {
          if (typeof SFX !== "undefined") {
            if (SFX.effect) SFX.effect(session.playerWeapon.effect, { pan: 0.16 });
            if ((session.matchup.pMatch.cls === "super" || session.matchup.pMatch.cls === "weak") && SFX.matchup) {
              SFX.matchup(session.matchup.pMatch.cls, 0.04);
            }
          }
          session.trauma = Math.min(1, session.trauma + 0.36);
          session.hitStopSec = 0.055;
          session.rivalFlash = 3;
          session.rSquash = 0.18;
          spawnImpactRing(ARENA_RX - 8, ARENA_WPN_Y, pCol, 48, 3.5);
          spawnElementImpactVfx(session.matchup.pType, session.playerWeapon, ARENA_RX - 8, ARENA_WPN_Y - 4, {
            scale: 1.12,
            dur: 0.38,
            slot: "player"
          });
          spawnParticles(ARENA_RX - 12, ARENA_WPN_Y - 4, pCol, 14, 3.2);
          addPopup(ARENA_RX - 42, Math.max(92, ARENA_WPN_Y - 58), "-" + session.pendingPlayerDmg, st.color, 1.0);
          if (isHeavyStagger) {
            session.rivalGauge = Math.max(0, session.rivalGauge - 12);
            session.rRaceSkid = 0.65;
            spawnImpactRing(ARENA_RX - 8, ARENA_WPN_Y, "#ff9f43", 52, 3.5);
            addPopup(ARENA_RX - 32, Math.max(68, ARENA_WPN_Y - 80), "Pushed Back 12%!", "#ff9f43", 0.85);
          }
          if (session.matchup.pMatch.cls === "super") {
            triggerBanner(session.matchup.pMatch.tag || "SUPER EFFECTIVE!", "", "#6ee787", "#0f3d2e", 1.35);
          }
        }

        // Physical Trait on-hit procs (Player 100%)
        if (hasBouncy && (st.grade === "CRIT" || session.playerHitCount % 3 === 0) && session.rivalHp > 0) {
          session.bouncyPending = true;
          session.bouncyAt = session.phaseTime + 0.28;
        }
        if (hasSticky) {
          session.rivalGooStacks = Math.min(3, (session.rivalGooStacks || 0) + 1);
          session.rivalGooTimer = 6.0;
          spawnParticles(ARENA_RX - 10, ARENA_WPN_Y + 6, "#ff6eb4", 10, 2.6);
          addPopup(ARENA_RX - 12, Math.max(98, ARENA_WPN_Y - 38), "Slowed ×" + session.rivalGooStacks, "#ff6eb4", 0.8);
        }
        if (hasStinky) {
          session.rivalStinkStacks = Math.min(2, (session.rivalStinkStacks || 0) + 1);
          session.rivalStinkTimer = 9.0;
          addPopup(ARENA_RX - 12, Math.max(114, ARENA_WPN_Y - 22), "STINK ×" + session.rivalStinkStacks, "#9bff4a", 0.8);
        }
        if (hasCosmic && session.matchup.pMatch && session.matchup.pMatch.cosmicPierced) {
          session.cosmicWarpTimer = 0.55;
          addPopup(ARENA_RX - 36, Math.max(70, ARENA_WPN_Y - 82), "WARP!", "#c77dff", 0.95);
        }

        if (session.matchup.pMatch.cls === "super") addPopup(ARENA_RX - 36, Math.max(74, ARENA_WPN_Y - 78), session.matchup.pMatch.tag || "SUPER EFFECTIVE!", "#6ee787", 0.85);
        else if (session.matchup.pMatch.cls === "weak") addPopup(ARENA_RX - 36, Math.max(74, ARENA_WPN_Y - 78), "NOT EFFECTIVE", "#ff9f43", 0.80);
        checkRivalHurtBanter();
        tickBurnDot();
      }
      // BOUNCY delayed rebound 2nd hit (+35% dmg, 0.28s later)
      if (session.bouncyPending && session.phaseTime >= session.bouncyAt) {
        session.bouncyPending = false;
        if (session.rivalHp > 0) {
          const bDmg = Math.max(4, Math.round(session.pendingPlayerDmg * 0.35));
          applyDmgToRival(bDmg);
          session.bouncyCoilTimer = 0.45;
          session.rivalFlash = 3;
          session.rSquash = 0.22;
          spawnParticles(ARENA_RX - 8, ARENA_WPN_Y, "#4fd1e8", 12, 3.4);
          addPopup(ARENA_RX - 24, Math.max(82, ARENA_WPN_Y - 64), "BOING! -" + bDmg, "#4fd1e8", 1.0);
          updateHpUI();
        }
      }
      if (session.phaseTime >= totalDur) {
        if (session.rivalHp <= 0) {
          session.trauma = 0.95; session.hitStopSec = 0.150; session.rivalFlash = 6;
          session.zoomPunch = 0.095; session.speedLines = 1.0; session.rSquash = 0.34;
          if (!(session.pendingStrike && session.pendingStrike.grade === "CRIT")) {
            spawnImpactRing(ARENA_RX - 6, ARENA_WPN_Y, "#ffd447", 88, 6);
            spawnVfxAnim(getCritVfxKey(session.matchup.pType), ARENA_RX - 6, ARENA_WPN_Y - 4, {
              scale: 1.48,
              dur: 0.52
            });
          }
          if (hasVfxKey("vfx_smoke_puff")) {
            spawnVfxAnim("vfx_smoke_puff", ARENA_RX + 6, ARENA_WPN_Y + 12, {
              scale: 1.05, dur: 0.56, vy: -26, alpha: 0.85
            });
          }
          spawnParticles(ARENA_RX - 10, ARENA_WPN_Y - 4, "#ffd447", 36, 5.0);
          addPopup(ARENA_RX - 42, Math.max(86, ARENA_WPN_Y - 56), "KO!", "#ffd447", 1.6);
          setBattleLog("KO! " + session.rival.name + "'s weapon goes flying");
          enterKoBeat("WIN");
        } else {
          session.playerGauge = 0;
          emitCheckpoint();
          enterCombatCharge();
        }
      }
    } else if (active && session.phase === "PLAYER_MUT_ANIM") {
      const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
      const totalDur = reduced ? 0.72 : 1.12;
      const hitAt = reduced ? 0.32 : 0.50;
      session.phaseTime += dt;
      if (!session.playerHitApplied && session.phaseTime >= hitAt) {
        session.playerHitApplied = true;
        applyMutationAbility(session.pendingMut, session.pendingPlayerDmg);
      }
      if (session.phaseTime >= totalDur) {
        if (session.rivalHp <= 0) {
          session.trauma = 0.95; session.hitStopSec = 0.150;
          spawnParticles(ARENA_RX - 14, ARENA_WPN_Y - 6, "#ffd447", 36, 4.8);
          addPopup(ARENA_RX - 42, Math.max(86, ARENA_WPN_Y - 56), "KO!", "#ffd447", 1.6);
          enterKoBeat("WIN");
        } else {
          session.playerGauge = Math.min(95, session.pendingMut.abilityKind === "atb_boost" ? 45 : 0);
          emitCheckpoint();
          enterCombatCharge();
        }
      }
    } else if (active && session.phase === "RIVAL_TELEGRAPH") {
      session.phaseTime += dt;
      if (session.phaseTime >= 0.55) {
        if (session.voidAutoParry) {
          session.voidAutoParry = false;
          session.qteOutcome = "PARRY_PERFECT";
          session.qteResolved = true;
          startRivalAnimFromQte();
        } else if (session.noKitsAutoSkip) {
          session.qteOutcome = "HIT";
          session.qteResolved = true;
          startRivalAnimFromQte();
        } else {
          session.phase = "RIVAL_QTE";
          session.phaseTime = 0;
          session.phaseGuardSec = 0.08;
          updateDefenseDeckButtons(true);
          setBattleLog("INCOMING! DEFEND!");
        }
      }
    } else if (active && session.phase === "RIVAL_QTE") {
      session.phaseTime += dt;
      const pct = Math.min(100, (session.phaseTime / Math.max(0.1, session.qteDuration)) * 100);
      const qPctStr = pct.toFixed(1) + "%";
      const dsQ = session._domState || (session._domState = {});
      if (dsQ.qtePct !== qPctStr) {
        dsQ.qtePct = qPctStr;
        const bar = getCachedEl("qteBarFill");
        if (bar) bar.style.width = qPctStr;
      }
      if (session.phaseTime >= session.qteDuration && !session.qteResolved) {
        session.qteResolved = true;
        session.qteOutcome = "HIT";
        updateDefenseDeckButtons(false);
        startRivalAnimFromQte();
      }
    } else if (active && session.phase === "PARRY_WATCH" && session.minigame) {
      session.phaseTime += dt;
      const mg = session.minigame;
      const stepDur = (mg.watchDur - 0.22) / Math.max(1, mg.target.length);
      const shown = Math.min(mg.target.length - 1, Math.floor(Math.max(0, session.phaseTime - 0.14) / Math.max(0.1, stepDur)));
      if (shown > mg.lastShownIdx && session.phaseTime >= 0.14) {
        mg.lastShownIdx = shown;
        if (typeof SFX !== "undefined" && SFX.parryNode) SFX.parryNode(shown, false);
      }
      const pwPctStr = Math.min(100, (session.phaseTime / Math.max(0.1, mg.watchDur)) * 100).toFixed(1) + "%";
      const dsPw = session._domState || (session._domState = {});
      if (dsPw.mgPct !== pwPctStr) {
        dsPw.mgPct = pwPctStr;
        const fill = getCachedEl("minigameTimerFill");
        if (fill) fill.style.width = pwPctStr;
      }
      drawMinigameCanvas();
      if (session.phaseTime >= mg.watchDur) {
        session.phase = "PARRY_SWIPE";
        session.phaseTime = 0;
        if (typeof SFX !== "undefined" && SFX.minigameGo) SFX.minigameGo();
        const title = getCachedEl("minigameTitle");
        if (title) title.textContent = "TRACE!";
        renderMinigamePips(0, mg.target.length, "#4fd1e8");
        drawMinigameCanvas();
      }
    } else if (active && session.phase === "PARRY_SWIPE" && session.minigame) {
      session.phaseTime += dt;
      const mg = session.minigame;
      const remPctStr = Math.max(0, 100 - (session.phaseTime / Math.max(0.1, mg.inputDur)) * 100).toFixed(1) + "%";
      const dsPs = session._domState || (session._domState = {});
      if (dsPs.mgPct !== remPctStr) {
        dsPs.mgPct = remPctStr;
        const fill = getCachedEl("minigameTimerFill");
        if (fill) fill.style.width = remPctStr;
      }
      drawMinigameCanvas();
      if (session.phaseTime >= mg.inputDur) {
        resolveParryMinigame();
      }
    } else if (active && session.phase === "COUNTER_WATCH" && session.minigame) {
      session.phaseTime += dt;
      const mg = session.minigame;
      for (let i = 0; i < mg.cueTimes.length; i++) {
        if (i > mg.lastCuedIdx && session.phaseTime >= mg.cueTimes[i]) {
          mg.lastCuedIdx = i;
          if (typeof SFX !== "undefined" && SFX.counterCue) SFX.counterCue(mg.pads[i].freq);
        }
      }
      const cwPctStr = Math.min(100, (session.phaseTime / Math.max(0.1, mg.watchDur)) * 100).toFixed(1) + "%";
      const dsCw = session._domState || (session._domState = {});
      if (dsCw.mgPct !== cwPctStr) {
        dsCw.mgPct = cwPctStr;
        const fill = getCachedEl("minigameTimerFill");
        if (fill) fill.style.width = cwPctStr;
      }
      drawMinigameCanvas();
      if (session.phaseTime >= mg.watchDur) {
        session.phase = "COUNTER_TAP";
        session.phaseTime = 0;
        if (typeof SFX !== "undefined" && SFX.minigameGo) SFX.minigameGo();
        const title = getCachedEl("minigameTitle");
        if (title) title.textContent = "TAP!";
        renderMinigamePips(0, mg.pads.length, "#ffca3a");
        drawMinigameCanvas();
      }
    } else if (active && session.phase === "COUNTER_TAP" && session.minigame) {
      session.phaseTime += dt;
      const mg = session.minigame;
      if (mg.rhythmMode) {
        if (mg.lastLeadTick < 0 && session.phaseTime >= 0.04) {
          mg.lastLeadTick = 0;
          if (typeof SFX !== "undefined" && SFX.counterLeadTick) SFX.counterLeadTick();
        } else if (mg.lastLeadTick < 1 && session.phaseTime >= mg.leadInDur * 0.52) {
          mg.lastLeadTick = 1;
          if (typeof SFX !== "undefined" && SFX.counterLeadTick) SFX.counterLeadTick();
        }
      }
      for (let i = mg.tapFeedback.length - 1; i >= 0; i--) {
        mg.tapFeedback[i].time += dt;
        if (mg.tapFeedback[i].time >= 0.55) mg.tapFeedback.splice(i, 1);
      }
      const ctPctStr = Math.max(0, 100 - (session.phaseTime / Math.max(0.1, mg.inputDur)) * 100).toFixed(1) + "%";
      const dsCt = session._domState || (session._domState = {});
      if (dsCt.mgPct !== ctPctStr) {
        dsCt.mgPct = ctPctStr;
        const fill = getCachedEl("minigameTimerFill");
        if (fill) fill.style.width = ctPctStr;
      }
      drawMinigameCanvas();
      if (session.phaseTime >= mg.inputDur) {
        resolveCounterMinigame();
      }
    } else if (active && session.phase === "BRACE_DIAL" && session.minigame) {
      session.phaseTime += dt;
      const mg = session.minigame;
      if (mg.flash) {
        mg.flash.time += dt;
        if (mg.flash.time >= 0.28) mg.flash = null;
      }
      if (Array.isArray(mg.waves) && mg.waves.length) {
        for (let wi = mg.waves.length - 1; wi >= 0; wi--) {
          mg.waves[wi].time += dt;
          if (mg.waves[wi].time >= 0.34) mg.waves.splice(wi, 1);
        }
      }
      if (mg.ending) {
        mg.endTimer -= dt;
        drawMinigameCanvas();
        if (mg.endTimer <= 0) {
          commitBraceMinigameResult();
        }
      } else {
        mg.travel += mg.speed * dt;
        const passLimit = mg.targetDist + mg.halfArc + 0.16;
        const brPctStr = Math.min(100, (mg.travel / Math.max(0.1, passLimit)) * 100).toFixed(1) + "%";
        const dsBr = session._domState || (session._domState = {});
        if (dsBr.mgPct !== brPctStr) {
          dsBr.mgPct = brPctStr;
          const fill = getCachedEl("minigameTimerFill");
          if (fill) fill.style.width = brPctStr;
        }
        if (mg.travel > passLimit) {
          const redPct = calcBraceRedPct(mg, mg.hits);
          mg.flash = { type: "miss", angle: mg.spawnAngle + mg.dir * mg.travel, time: 0, text: "TOO LATE!" };
          if (typeof SFX !== "undefined") {
            if (SFX.braceMiss) SFX.braceMiss();
            else if (SFX.unslot) SFX.unslot();
            else if (SFX.denied) SFX.denied();
          }
          finishBraceMinigame(false);
        }
        drawMinigameCanvas();
      }
    } else if (active && session.phase === "MG_CLEAR_BEAT") {
      session.phaseTime += dt;
      if (session.phaseTime >= (session.mgClearDur || 0.22)) {
        startRivalAnimFromQte();
      }
    } else if (active && session.phase === "RIVAL_ANIM") {
      const oc = session.qteOutcome;
      const isCounter2Beat = oc === "COUNTER_GODLIKE" || oc === "COUNTER_SHARP";
      const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
      const totalDur = session.rivalAnimDur || (reduced ? 0.72 : 0.82);
      const hitAt = isCounter2Beat ? 0.26 : (reduced ? 0.30 : 0.36);
      session.phaseTime += dt;
      if (!session.rivalHitApplied && session.phaseTime >= hitAt) {
        session.rivalHitApplied = true;
        if (session.pendingBossMut && session.rival.weapon.mutation) {
          const rMut = session.rival.weapon.mutation;
          session.bossMutUsed = true;
          session.bossMutationWitnessed = rMut.id;
          session.pendingBossMut = false;
          if (typeof SFX !== "undefined" && SFX.mutation) SFX.mutation(rMut.id, { pan: -0.14 });
          spawnVfxAnim("vfx_mut_" + rMut.id, ARENA_PX + 6, ARENA_WPN_Y - 4, {
            scale: 1.32,
            dur: 0.54
          });
          spawnParticles(ARENA_PX + 12, ARENA_WPN_Y - 8, rMut.color, 26, 4.0);
          addPopup(CW / 2, Math.max(70, ARENA_WPN_Y - 80), "BOSS: " + rMut.name.toUpperCase() + "!", rMut.color, 1.0);
        }

        const rCol = getTypeInfo(session.matchup.rType).color;
        if (session.pendingSlippyTrip) {
          session.slippyPeelTimer = 0.85;
          addPopup(ARENA_RX - 24, Math.max(96, ARENA_WPN_Y - 28), "WHOOPS!", "#ffd447", 1.0);
        }
        if (oc === "PARRY_PERFECT" || oc === "PARRY") {
          if (typeof SFX !== "undefined" && SFX.parry) SFX.parry();
          session.playerGauge = Math.min(100, session.playerGauge + 20);
          session.rivalFlash = 3;
          session.trauma = Math.min(1, session.trauma + 0.42);
          session.hitStopSec = 0.115;
          session.zoomPunch = 0.058;
          session.speedLines = 0.80;
          spawnImpactRing(ARENA_PX + 28, ARENA_WPN_Y, "#ffd447", 64, 5);
          if (hasVfxKey("vfx_parry_clang")) {
            spawnVfxAnim("vfx_parry_clang", ARENA_PX + 28, ARENA_WPN_Y - 4, {
              scale: 1.32,
              dur: 0.44
            });
          }
          spawnParticles(ARENA_PX + 42, ARENA_WPN_Y - 8, "#ffd447", 24, 4.2);
          addPopup(ARENA_PX + 12, Math.max(82, ARENA_WPN_Y - 64), "PERFECT! 0 DMG", "#ffd447", 1.2);
          addPopup(ARENA_PX + 12, Math.max(102, ARENA_WPN_Y - 44), "+20% Turn Bar", "#5ce1e6", 0.9);
          triggerBanner("PERFECT PARRY", "0 DAMAGE · +20% Turn Bar", "#ffd447", "#0d3a4d", 1.35);
          setBattleLog("Perfect Parry — 0 damage taken");
        } else if (oc === "PARRY_CLEAN") {
          if (typeof SFX !== "undefined") {
            if (SFX.deflect) SFX.deflect();
            else if (SFX.parry) SFX.parry();
          }
          applyDmgToPlayer(session.pendingRivalDmg);
          session.trauma = Math.min(1, session.trauma + 0.28);
          session.hitStopSec = 0.055;
          if (hasVfxKey("vfx_spark_burst")) {
            spawnVfxAnim("vfx_spark_burst", ARENA_PX + 26, ARENA_WPN_Y - 4, {
              scale: 1.12,
              dur: 0.36
            });
          }
          spawnParticles(ARENA_PX + 36, ARENA_WPN_Y - 6, "#4fd1e8", 16, 3.2);
          addPopup(ARENA_PX + 6, Math.max(84, ARENA_WPN_Y - 60), "DEFLECT -" + session.pendingRivalDmg, "#4fd1e8", 1.05);
          triggerBanner("CLEAN DEFLECT", "REDUCED DAMAGE", "#4fd1e8", "#10283d", 1.35);
          setBattleLog("Clean Deflect — took only " + session.pendingRivalDmg);
        } else if (oc === "PARRY_PARTIAL") {
          if (typeof SFX !== "undefined") {
            if (SFX.shieldBlock) SFX.shieldBlock(50);
            else if (SFX.dodge) SFX.dodge();
          }
          applyDmgToPlayer(session.pendingRivalDmg);
          session.playerFlash = 2;
          session.hitStopSec = 0.055;
          if (hasVfxKey("vfx_spark_burst")) {
            spawnVfxAnim("vfx_spark_burst", ARENA_PX + 18, ARENA_WPN_Y - 4, {
              scale: 0.96,
              dur: 0.32
            });
          }
          spawnParticles(ARENA_PX + 18, ARENA_WPN_Y - 6, "#4fd1e8", 12, 2.8);
          addPopup(ARENA_PX + 4, Math.max(86, ARENA_WPN_Y - 58), "PARTIAL -" + session.pendingRivalDmg, "#8ae8ff", 1.0);
          triggerBanner("PARTIAL PARRY", "CHIPPED -" + session.pendingRivalDmg, "#8ae8ff", "#162638", 1.35);
          setBattleLog("Partial Parry — mitigated part of the hit");
        } else if (oc === "COUNTER_GODLIKE") {
          if (typeof SFX !== "undefined") {
            if (SFX.counterStrike) SFX.counterStrike("godlike");
            else if (SFX.crit) SFX.crit();
            if (SFX.effect) SFX.effect(session.playerWeapon.effect, { pitchMult: 1.06, volMult: 0.72, pan: 0.16 });
          }
          applyDmgToRival(session.pendingCounterDmg);
          session.playerGauge = Math.min(100, session.playerGauge + 20);
          session.rivalFlash = 5;
          session.trauma = Math.min(1, session.trauma + 0.65);
          session.hitStopSec = 0.125;
          session.zoomPunch = 0.090;
          session.speedLines = 0.95;
          if (!reduced) session.superFlashSec = 0.07;
          session.rSquash = 0.28;
          spawnImpactRing(ARENA_RX - 8, ARENA_WPN_Y, "#ffd447", 72, 5);
          spawnVfxAnim(hasVfxKey("vfx_counter_flash") ? "vfx_counter_flash" : getCritVfxKey(session.matchup.pType), ARENA_RX - 8, ARENA_WPN_Y - 4, {
            scale: 1.38,
            dur: 0.46
          });
          spawnElementImpactVfx(session.matchup.pType, session.playerWeapon, ARENA_RX - 4, ARENA_WPN_Y - 2, {
            scale: 0.96,
            dur: 0.38,
            slot: "player"
          });
          spawnParticles(ARENA_RX - 14, ARENA_WPN_Y - 6, "#ffd447", 28, 4.6);
          addPopup(ARENA_RX - 36, Math.max(84, ARENA_WPN_Y - 60), "GODLIKE -" + session.pendingCounterDmg, "#ffd447", 1.25);
          const rBonusPct = (session.counterResult && session.counterResult.rhythmBonusMult > 1.04)
            ? Math.round((session.counterResult.rhythmBonusMult - 1) * 100)
            : 0;
          if (rBonusPct > 0) {
            addPopup(ARENA_RX - 24, Math.max(62, ARENA_WPN_Y - 84), "ON-BEAT +" + rBonusPct + "%!", "#4fd1e8", 1.05);
          }
          triggerBanner("GODLIKE COUNTER", "HIT -" + session.pendingCounterDmg + (rBonusPct > 0 ? (" · ON-BEAT +" + rBonusPct + "%") : " · +20% Turn Bar"), "#ffd447", "#143d2b", 1.35);
          setBattleLog("Godlike Counter — struck first for " + session.pendingCounterDmg);
        } else if (oc === "COUNTER_SHARP") {
          if (typeof SFX !== "undefined") {
            if (SFX.counterStrike) SFX.counterStrike("sharp");
            else if (SFX.parry) SFX.parry();
          }
          applyDmgToRival(session.pendingCounterDmg);
          session.rivalFlash = 4;
          session.trauma = Math.min(1, session.trauma + 0.48);
          session.hitStopSec = 0.115;
          session.rSquash = 0.22;
          spawnImpactRing(ARENA_RX - 8, ARENA_WPN_Y, "#6ee787", 58, 4);
          spawnVfxAnim(hasVfxKey("vfx_counter_flash") ? "vfx_counter_flash" : "vfx_hit_star", ARENA_RX - 8, ARENA_WPN_Y - 4, {
            scale: 1.18,
            dur: 0.40
          });
          spawnParticles(ARENA_RX - 14, ARENA_WPN_Y - 6, "#6ee787", 20, 3.8);
          addPopup(ARENA_RX - 36, Math.max(86, ARENA_WPN_Y - 58), "COUNTER -" + session.pendingCounterDmg, "#6ee787", 1.15);
          const srBonusPct = (session.counterResult && session.counterResult.rhythmBonusMult > 1.04)
            ? Math.round((session.counterResult.rhythmBonusMult - 1) * 100)
            : 0;
          if (srBonusPct > 0) {
            addPopup(ARENA_RX - 24, Math.max(64, ARENA_WPN_Y - 82), "ON-BEAT +" + srBonusPct + "%!", "#4fd1e8", 1.0);
          }
          triggerBanner("SHARP COUNTER", "STRUCK FIRST -" + session.pendingCounterDmg + (srBonusPct > 0 ? (" · ON-BEAT +" + srBonusPct + "%") : ""), "#6ee787", "#0f3d2e", 1.35);
          setBattleLog("Sharp Counter — struck first for " + session.pendingCounterDmg);
        } else if (oc === "COUNTER_CLASH") {
          if (typeof SFX !== "undefined") {
            if (SFX.effect) SFX.effect(session.rival.weapon.effect, { pan: -0.15 });
            if (SFX.shieldBlock) SFX.shieldBlock(30);
          }
          applyDmgToPlayer(session.pendingRivalDmg);
          if (session.playerHp > 0 && session.pendingCounterDmg > 0) {
            applyDmgToRival(session.pendingCounterDmg);
            addPopup(ARENA_RX - 36, Math.max(88, ARENA_WPN_Y - 54), "CHIP -" + session.pendingCounterDmg, "#6ee787", 0.95);
          }
          session.playerFlash = 3;
          session.hitStopSec = 0.055;
          session.trauma = Math.min(1, session.trauma + 0.36);
          if (hasVfxKey("vfx_spark_burst")) {
            spawnVfxAnim("vfx_spark_burst", (ARENA_PX + ARENA_RX) * 0.5, ARENA_WPN_Y - 4, {
              scale: 1.14,
              dur: 0.36
            });
          }
          addPopup(ARENA_PX + 2, Math.max(86, ARENA_WPN_Y - 58), "-" + session.pendingRivalDmg, "#ff9f43", 1.05);
          triggerBanner("COUNTER CLASH", "TRADED BLOWS", "#ff9f43", "#3d220d", 1.35);
          setBattleLog("Counter Clash — traded blows");
        } else if (oc === "COUNTER_WHIFF" || oc === "GUARD_BREAK") {
          if (typeof SFX !== "undefined" && SFX.guardBreak) SFX.guardBreak();
          applyDmgToPlayer(session.pendingRivalDmg);
          session.playerFlash = 4;
          session.hitStopSec = 0.055;
          session.trauma = Math.min(1, session.trauma + 0.56);
          spawnElementImpactVfx(session.matchup.rType, session.rival.weapon, ARENA_PX + 8, ARENA_WPN_Y - 4, {
            scale: 1.14,
            dur: 0.38,
            flipX: true,
            slot: "rival"
          });
          spawnParticles(ARENA_PX + 6, ARENA_WPN_Y - 6, rCol, 20, 3.6);
          addPopup(ARENA_PX + 4, Math.max(68, ARENA_WPN_Y - 78), oc === "COUNTER_WHIFF" ? "WHIFFED" : "GUARD BREAK", "#ff5c6c", 1.0);
          addPopup(ARENA_PX + 4, Math.max(86, ARENA_WPN_Y - 58), "-" + session.pendingRivalDmg, "#ff5c6c", 1.12);
          triggerBanner(oc === "COUNTER_WHIFF" ? "COUNTER WHIFF" : "GUARD BROKEN", oc === "COUNTER_WHIFF" ? "115% PUNISH" : "120% DAMAGE", "#ff5c6c", "#420d16", 1.35);
          setBattleLog("Defense broken — took " + session.pendingRivalDmg);
        } else if (oc === "BRACE") {
          const br = session.braceResult || { hits: 0, redPct: 0, perfect: false };
          const redPct = Math.min(48, Math.max(0, br.redPct || 0));
          applyDmgToPlayer(session.pendingRivalDmg);
          if (br.perfect) {
            if (typeof SFX !== "undefined") {
              if (SFX.ironBrace) SFX.ironBrace();
              else if (SFX.parry) SFX.parry();
            }
            session.playerGauge = Math.min(100, session.playerGauge + 10);
            session.rivalFlash = 2;
            session.trauma = Math.min(1, session.trauma + 0.30);
            session.hitStopSec = 0.115;
            if (hasVfxKey("vfx_spark_burst")) {
              spawnVfxAnim("vfx_spark_burst", ARENA_PX + 20, ARENA_WPN_Y - 4, {
                scale: 1.18,
                dur: 0.38
              });
            }
            spawnParticles(ARENA_PX + 18, ARENA_WPN_Y - 6, "#ff79c6", 22, 3.8);
            addPopup(ARENA_PX + 6, Math.max(84, ARENA_WPN_Y - 60), "IRON BRACE -" + session.pendingRivalDmg, "#ff79c6", 1.15);
            addPopup(ARENA_PX + 6, Math.max(104, ARENA_WPN_Y - 40), "+10% Turn Bar", "#5ce1e6", 0.9);
            triggerBanner("IRON BRACE", "MAX -" + redPct + "% · +10% Turn Bar", "#ff79c6", "#2c113d", 1.35);
            setBattleLog("Iron Brace (5/5, -" + redPct + "%) — took " + session.pendingRivalDmg);
          } else if (redPct > 0) {
            if (typeof SFX !== "undefined") {
              if (SFX.shieldBlock) SFX.shieldBlock(redPct * 2);
              else if (SFX.dodge) SFX.dodge();
              else if (SFX.effect) SFX.effect(session.rival.weapon.effect, { pan: -0.15 });
            }
            session.playerFlash = 2;
            session.hitStopSec = 0.055;
            session.trauma = Math.min(1, session.trauma + 0.30);
            if (hasVfxKey("vfx_spark_burst")) {
              spawnVfxAnim("vfx_spark_burst", ARENA_PX + 16, ARENA_WPN_Y - 4, {
                scale: 0.94,
                dur: 0.32
              });
            }
            spawnParticles(ARENA_PX + 6, ARENA_WPN_Y - 6, "#4fd1e8", 14, 3.0);
            addPopup(ARENA_PX + 4, Math.max(86, ARENA_WPN_Y - 58), "BRACE -" + redPct + "% (-" + session.pendingRivalDmg + ")", "#4fd1e8", 1.02);
            setBattleLog("Braced (" + br.hits + "/" + BRACE_MAX_HITS + ", -" + redPct + "%) — took " + session.pendingRivalDmg);
          } else {
            if (typeof SFX !== "undefined" && SFX.effect) SFX.effect(session.rival.weapon.effect, { pan: -0.15 });
            session.playerFlash = 3;
            session.hitStopSec = 0.055;
            session.trauma = Math.min(1, session.trauma + 0.40);
            spawnParticles(ARENA_PX + 6, ARENA_WPN_Y - 6, rCol, 16, 3.2);
            addPopup(ARENA_PX + 4, Math.max(86, ARENA_WPN_Y - 58), "WHIFF -" + session.pendingRivalDmg, "#ff9f43", 1.06);
            setBattleLog("Brace missed — took full " + session.pendingRivalDmg);
          }
        } else {
          applyDmgToPlayer(session.pendingRivalDmg);
          if (typeof SFX !== "undefined" && SFX.effect) SFX.effect(session.rival.weapon.effect, { pan: -0.15 });
          session.trauma = Math.min(1, session.trauma + (isBossEncounter() ? 0.58 : 0.42));
          session.hitStopSec = 0.055;
          session.playerFlash = 3;
          spawnElementImpactVfx(session.matchup.rType, session.rival.weapon, ARENA_PX + 8, ARENA_WPN_Y - 4, {
            scale: 1.08,
            dur: 0.38,
            flipX: true,
            slot: "rival"
          });
          spawnParticles(ARENA_PX + 6, ARENA_WPN_Y - 6, rCol, 16, 3.2);
          addPopup(ARENA_PX + 4, Math.max(86, ARENA_WPN_Y - 58), "-" + session.pendingRivalDmg, "#ff5c6c", 1.08);
          setBattleLog("Direct hit — took " + session.pendingRivalDmg);
        }

        // Rival Physical Trait on-hit procs (0% Rookie, 50% potency Contender/Boss)
        const rPot = getRivalTraitPotency();
        if (rPot > 0 && oc !== "PARRY_PERFECT" && oc !== "PARRY" && session.playerHp > 0) {
          if (hasWeaponTrait(session.rival.weapon, "STICKY")) {
            session.playerGooStacks = Math.min(3, (session.playerGooStacks || 0) + 1);
            session.playerGooTimer = 6.0;
          }
          if (hasWeaponTrait(session.rival.weapon, "STINKY")) {
            session.playerStinkStacks = Math.min(2, (session.playerStinkStacks || 0) + 1);
            session.playerStinkTimer = 9.0;
          }
          if (hasWeaponTrait(session.rival.weapon, "BOUNCY") && session.rivalAttackCount % 3 === 0) {
            session.rivalBouncyPending = true;
            session.rivalBouncyAt = session.phaseTime + 0.28;
          }
        }

        updateHpUI();
        updateAtbUI();
      }
      if (session.rivalBouncyPending && session.phaseTime >= session.rivalBouncyAt) {
        session.rivalBouncyPending = false;
        if (session.playerHp > 0 && session.pendingRivalDmg > 0) {
          const rbDmg = Math.max(3, Math.round(session.pendingRivalDmg * 0.175));
          applyDmgToPlayer(rbDmg);
          addPopup(ARENA_PX + 6, Math.max(76, ARENA_WPN_Y - 68), "BOING! -" + rbDmg, "#4fd1e8", 0.9);
          updateHpUI();
        }
      }
      if (isCounter2Beat && !session.counterBeat2Applied && session.phaseTime >= totalDur * 0.58) {
        session.counterBeat2Applied = true;
        if (session.rivalHp > 0) {
          applyDmgToPlayer(session.pendingRivalDmg);
          session.playerFlash = 2;
          session.pSquash = 0.14;
          if (typeof SFX !== "undefined" && SFX.shieldBlock) SFX.shieldBlock(40);
          addPopup(ARENA_PX + 6, Math.max(86, ARENA_WPN_Y - 58), "-" + session.pendingRivalDmg, oc === "COUNTER_GODLIKE" ? "#6ee787" : "#ff9f43", 0.95);
          updateHpUI();
        }
      }
      if (session.phaseTime >= totalDur) {
        if (session.playerHp <= 0 && !session.counterPlayerFirst) {
          if (session.rival.noShatter) {
            addPopup(ARENA_PX + 6, Math.max(86, ARENA_WPN_Y - 54), "KNOCKED BACK", "#ff9f43", 1.2);
            enterKoBeat("GATE_DEFEAT");
          } else if (session.playerWeapon.insured) {
            session.shieldFlash = 1.0; session.trauma = 0.72; session.hitStopSec = 0.150;
            spawnParticles(ARENA_PX, ARENA_WPN_Y - 6, "#5ce1e6", 30, 4.2);
            addPopup(ARENA_PX + 8, Math.max(84, ARENA_WPN_Y - 58), "SAVED BY TAPE", "#5ce1e6", 1.15);
            enterKoBeat("SHIELD_SAVE");
          } else {
            session.trauma = 0.92; session.hitStopSec = 0.150; session.playerFlash = 5;
            spawnParticles(ARENA_PX, ARENA_WPN_Y - 6, "#ff5c6c", 34, 4.8);
            addPopup(ARENA_PX + 6, Math.max(86, ARENA_WPN_Y - 54), "SHATTERED", "#ff5c6c", 1.35);
            enterKoBeat("SHATTERED");
          }
        } else if (session.rivalHp <= 0) {
          session.trauma = 0.95; session.hitStopSec = 0.150; session.rivalFlash = 6;
          addPopup(ARENA_RX - 42, Math.max(86, ARENA_WPN_Y - 56), "KO!", "#ffd447", 1.4);
          enterKoBeat("WIN");
        } else if (session.playerHp <= 0) {
          if (session.rival.noShatter) {
            addPopup(ARENA_PX + 6, Math.max(86, ARENA_WPN_Y - 54), "KNOCKED BACK", "#ff9f43", 1.2);
            enterKoBeat("GATE_DEFEAT");
          } else if (session.playerWeapon.insured) {
            session.shieldFlash = 1.0; session.trauma = 0.72; session.hitStopSec = 0.150;
            spawnParticles(ARENA_PX, ARENA_WPN_Y - 6, "#5ce1e6", 30, 4.2);
            addPopup(ARENA_PX + 8, Math.max(84, ARENA_WPN_Y - 58), "SAVED BY TAPE", "#5ce1e6", 1.15);
            enterKoBeat("SHIELD_SAVE");
          } else {
            session.trauma = 0.92; session.hitStopSec = 0.150; session.playerFlash = 5;
            spawnParticles(ARENA_PX, ARENA_WPN_Y - 6, "#ff5c6c", 34, 4.8);
            addPopup(ARENA_PX + 6, Math.max(86, ARENA_WPN_Y - 54), "SHATTERED", "#ff5c6c", 1.35);
            enterKoBeat("SHATTERED");
          }
        } else {
          session.rivalGauge = session.pendingSlippyTrip ? -15 : 0;
          session.pendingSlippyTrip = false;
          emitCheckpoint();
          enterCombatCharge();
        }
      }
    } else if (active && session.phase === "KO_BEAT") {
      session.phaseTime += dt;
      if (session.phaseTime >= (session.koBeatDur || 1.35)) {
        finishBattle(session.pendingOutcome || "WIN");
      }
    }

    drawArenaFrame();
    if (session && active && !paused) rafId = requestAnimationFrame(loop);
    else rafId = null;
  }

  function startBattle(playerWeapon, rival, onComplete, opts) {
    stopBattle();
    const o = opts || {};
    const rs = o.resumeState || null;
    const isBossFight = !!(rival.isGateBoss || rival.isRoamingBoss || rival.tierId === "boss");
    if (typeof Music !== "undefined") {
      if (Music.resetBattleTension) Music.resetBattleTension();
      if (Music.setState) Music.setState(isBossFight ? "boss" : "arena");
    }
    preloadCombatUIArt();
    if (typeof AvatarRenderer !== "undefined" && AvatarRenderer.preloadPortrait && rival && rival.customerId) {
      AvatarRenderer.preloadPortrait(rival.customerId);
    }
    if (typeof FusionRenderer !== "undefined" && FusionRenderer.preloadWeapon) {
      FusionRenderer.preloadWeapon(playerWeapon);
      FusionRenderer.preloadWeapon(rival.weapon);
    }
    if (typeof SpriteEngine !== "undefined" && SpriteEngine.preloadVfxArt) {
      SpriteEngine.preloadVfxArt();
    }
    const prePCharId = (typeof AvatarComposer !== "undefined" && AvatarComposer.resolveCharacterId)
      ? AvatarComposer.resolveCharacterId(o.playerAvatarConfig || null)
      : "hero_01";
    preloadVeoStageChar(prePCharId);
    if (rival && rival.customerId) preloadVeoStageChar("rival_" + rival.customerId);
    const matchup = estimateMatchup(playerWeapon, rival);
    const pMaxHp = getWeaponMaxHp(playerWeapon);
    const rMaxHp = rival.maxHp || 100;
    const wagerSpec = computeWagerSpec(playerWeapon, rival, o.playerCoins != null ? o.playerCoins : 999999, o.wagerMode || "low", o.wagerOpts || null);
    const wager = rs ? (rs.wagerEscrowed || 0) : (o.wagerAmount != null ? o.wagerAmount : wagerSpec.wagerAmount);
    const scaledBaseOverride = rs && typeof rs.scaledBaseReward === "number" && rs.scaledBaseReward > 0 ? rs.scaledBaseReward : wagerSpec.scaledBaseReward;
    const wagerProfitOverride = rs && typeof rs.wagerProfit === "number" ? rs.wagerProfit : wagerSpec.wagerProfit;

    session = {
      playerWeapon: playerWeapon,
      rival: rival,
      matchup: matchup,
      wagerSpec: wagerSpec,
      scaledBaseRewardOverride: scaledBaseOverride,
      wagerProfitOverride: wagerProfitOverride,
      onComplete: onComplete,
      onTurnCheckpoint: o.onTurnCheckpoint || null,
      onMutationSpent: o.onMutationSpent || null,
      onTacticalSpent: o.onTacticalSpent || null,
      getStock: o.getStock || null,
      localBraceStock: o.braceStock != null ? o.braceStock : 3,
      localParryStock: o.parryStock != null ? o.parryStock : 2,
      localCounterStock: o.counterStock != null ? o.counterStock : 1,
      braceUsesLeft: (rs && typeof rs.braceUsesLeft === "number") ? rs.braceUsesLeft : (isBossFight ? 4 : 3),
      parryUsesLeft: (rs && typeof rs.parryUsesLeft === "number") ? rs.parryUsesLeft : (isBossFight ? 3 : 2),
      counterUsesLeft: (rs && typeof rs.counterUsesLeft === "number") ? rs.counterUsesLeft : 2,
      braceSpentCount: 0,
      parrySpentCount: 0,
      counterSpentCount: 0,
      minigame: null,
      parryResult: null,
      counterResult: null,
      braceResult: null,
      rookieFreshActive: !!(wagerSpec && wagerSpec.rookieFreshActive),
      pendingCounterDmg: 0,
      counterPlayerFirst: false,
      pendingOutcome: null,
      koBeatDur: 1.35,
      rivalAnimDur: 0.82,
      counterBeat2Applied: false,
      phase: "COMBAT_CHARGE",
      phaseTime: 0,
      phaseGuardSec: 0,
      combatElapsed: 0,
      tick: 0,
      lastTs: 0,
      lastFrameScale: 1,
      playerHp: rs ? Math.min(pMaxHp, Math.max(1, rs.playerHp)) : pMaxHp,
      playerMaxHp: pMaxHp,
      rivalHp: rs ? Math.min(rMaxHp, Math.max(1, rs.rivalHp)) : rMaxHp,
      rivalMaxHp: rMaxHp,
      playerShieldHp: hasWeaponTrait(playerWeapon, "ROYAL") ? Math.round(pMaxHp * 0.10) : 0,
      rivalShieldHp: (rival.tierId !== "rookie" && hasWeaponTrait(rival.weapon, "ROYAL")) ? Math.round(rMaxHp * 0.05) : 0,
      playerGauge: rs ? Math.max(0, rs.playerGauge || 0) : 35,
      rivalGauge: rs ? Math.max(0, rs.rivalGauge || 0) : 20,
      playerMutCharges: (playerWeapon.mutation && !playerWeapon.mutationDepleted) ? (playerWeapon.mutationCharges || playerWeapon.mutation.maxCharges || 1) : 0,
      wager: wager,
      markerPos: 0.05,
      markerDir: 1,
      zoneCenter: 0.5,
      zoneAnchor: 0.5,
      driftPhase: 0,
      driftFreq: 0.6,
      critBounces: 0,
      critZone: { center: 0.5, greenWidth: 0.25, goldWidth: 0.07 },
      critSpark: null,
      activeCritWindow: null,
      pendingPlayerDmg: 0,
      pendingRivalDmg: 0,
      pendingRivalRawDmg: 0,
      pendingStrike: null,
      pendingMut: null,
      pendingBossMut: false,
      pendingSlippyTrip: false,
      bossMutUsed: rs ? !!rs.bossMutUsed : false,
      bossMutationWitnessed: null,
      qteResolved: false,
      qteOutcome: null,
      qteDuration: 0.80,
      noKitsAutoSkip: false,
      rivalSlowTimer: 0,
      rivalFreezeTimer: 0,
      rivalBurnTicks: 0,
      rivalGooStacks: 0,
      rivalGooTimer: 0,
      playerGooStacks: 0,
      playerGooTimer: 0,
      rivalStinkStacks: 0,
      rivalStinkTimer: 0,
      rivalStinkTick: 0,
      playerStinkStacks: 0,
      playerStinkTimer: 0,
      playerStinkTick: 0,
      loudTriggered: false,
      playerLoudFirstHit: false,
      rivalLoudFirstHit: false,
      loudFlash: 0,
      loudWaveTimer: 0,
      rRaceSkid: 0,
      slippyPeelTimer: 0,
      bouncyPending: false,
      bouncyAt: 0,
      bouncyCoilTimer: 0,
      rivalBouncyPending: false,
      rivalBouncyAt: 0,
      cosmicWarpTimer: 0,
      royalCoinBonusPct: 0,
      playerHitCount: 0,
      rivalAttackCount: 0,
      nextGoldBoostCharges: 0,
      voidAutoParry: false,
      banner: null,
      bubble: { text: rival.taunt || "Bring it on!", time: 0, dur: 2.5 },
      hurt70Triggered: false,
      hurt40Triggered: false,
      firstBattle: !!o.firstBattle,
      ladderClearedBefore: typeof o.ladderClearedBefore === "number" ? o.ladderClearedBefore : 0,
      nextStageLabel: o.nextStageLabel || "",
      nextStageUnlocked: !!o.nextStageUnlocked,
      playerAvatarId: "player",
      playerAvatarConfig: o.playerAvatarConfig || null,
      bestPlayerHit: 0,
      quotesSeen: (rival && rival.taunt) ? [String(rival.taunt)] : [],
      pendingRivalCrit: false,
      discoBonusActive: rs ? !!rs.discoBonusActive : false,
      playerHitApplied: false,
      rivalHitApplied: false,
      trauma: 0,
      zoomPunch: 0,
      speedLines: 0,
      pSquash: 0,
      rSquash: 0,
      hitStopSec: 0,
      playerFlash: 0,
      rivalFlash: 0,
      playerHitAnimSec: 0,
      playerHitAnimDur: 0.72,
      rivalHitAnimSec: 0,
      rivalHitAnimDur: 0.72,
      shieldFlash: 0,
      startedAt: rs ? (rs.startedAt || Date.now()) : Date.now(),
      particles: [],
      rings: [],
      vfxAnims: [],
      popups: []
    };
    active = true;

    const titleEl = document.getElementById("bModalTitle");
    if (titleEl) titleEl.textContent = "VS " + rival.name.toUpperCase() + " (" + rival.tierLabel + ")";
    const rOwnerEl = document.getElementById("bRivalOwnerTag");
    if (rOwnerEl) {
      const rawRivalName = String(rival.shortName || rival.name || "RIVAL").trim();
      const basePhrase = rawRivalName.replace(/^THE\s+/i, "").split(/\s+THE\s+/i)[0].trim();
      const parts = basePhrase.split(/\s+/).filter(Boolean);
      let callsign = basePhrase.toUpperCase();
      if (callsign.length > 7 && parts.length >= 2) {
        const prefixRe = /^(GRANDMA|GRANDPA|CHEF|DJ|COACH|CAPTAIN|CAPT\.?|PROF\.?|PROFESSOR|PRINCIPAL|SIR|LORD|LADY|KING|QUEEN|DR\.?|SPLASHY|MAD|BIG|LIL)$/i;
        callsign = (prefixRe.test(parts[0]) ? parts[parts.length - 1] : parts[0]).toUpperCase();
      }
      rOwnerEl.textContent = callsign || "RIVAL";
      rOwnerEl.title = rival.name + " (" + rival.tierLabel + ")";
    }
    observeMatchup(matchup.pMatch.usedType || matchup.pType, matchup.rType, matchup.pMatch);
    observeMatchup(matchup.rType, matchup.pType, matchup.rMatch);

    const pn = document.getElementById("bPlayerName");
    const pt = document.getElementById("bPlayerType");
    const pBtn = document.getElementById("bPlayerWeaponBtn");
    const pMed = document.getElementById("bPlayerMedallion");
    const rn = document.getElementById("bRivalName");
    const rt = document.getElementById("bRivalType");
    const rBtn = document.getElementById("bRivalWeaponBtn");
    const rMed = document.getElementById("bRivalMedallion");
    if (pn) pn.textContent = playerWeapon.name;
    if (pt) {
      if (typeof TypeSystem !== "undefined" && TypeSystem.getElementSvg) {
        pt.innerHTML = TypeSystem.getElementSvg(matchup.pType, 15);
      } else {
        pt.textContent = matchup.pType.slice(0, 1);
      }
      pt.className = "btype-pill b-medallion-icon btype-" + matchup.pType;
    }
    if (pMed) pMed.className = "b-el-medallion btype-" + matchup.pType;
    if (pBtn) {
      pBtn.title = matchup.pType + " — Inspect " + playerWeapon.name;
      pBtn.setAttribute("aria-label", matchup.pType + " — Inspect " + playerWeapon.name);
    }
    if (rn) rn.textContent = rival.weapon.name;
    if (rt) {
      if (typeof TypeSystem !== "undefined" && TypeSystem.getElementSvg) {
        rt.innerHTML = TypeSystem.getElementSvg(matchup.rType, 15);
      } else {
        rt.textContent = matchup.rType.slice(0, 1);
      }
      rt.className = "btype-pill b-medallion-icon btype-" + matchup.rType;
    }
    if (rMed) rMed.className = "b-el-medallion btype-" + matchup.rType;
    if (rBtn) {
      rBtn.title = matchup.rType + " — Inspect " + rival.weapon.name;
      rBtn.setAttribute("aria-label", matchup.rType + " — Inspect " + rival.weapon.name);
    }
    const pPort = document.getElementById("bPlayerPortrait");
    const rPort = document.getElementById("bRivalPortrait");
    if (pPort && typeof FusionRenderer !== "undefined" && FusionRenderer.getWeaponSnapshotURL) {
      pPort.src = FusionRenderer.getWeaponSnapshotURL(playerWeapon);
      pPort.className = "b-hud-portrait " + ((FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(playerWeapon.key)) ? "hd-art" : ((FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(playerWeapon)) ? "hd-smooth" : ""));
    }
    if (rPort && typeof FusionRenderer !== "undefined" && FusionRenderer.getWeaponSnapshotURL) {
      rPort.src = FusionRenderer.getWeaponSnapshotURL(rival.weapon);
      rPort.className = "b-hud-portrait " + ((FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(rival.weapon.key)) ? "hd-art" : ((FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(rival.weapon)) ? "hd-smooth" : ""));
    }

    const forfeitBtn = document.getElementById("forfeitBattleBtn");
    if (forfeitBtn) {
      forfeitBtn.style.display = "inline-flex";
      forfeitBtn.disabled = false;
      forfeitBtn.classList.remove("confirming");
      forfeitBtn.dataset.confirming = "0";
      forfeitBtn.dataset.wager = String(wager || 0);
      const forfeitLbl = document.getElementById("forfeitBattleLbl");
      if (forfeitLbl) {
        forfeitLbl.textContent = wager > 0 ? ("-★" + wager) : "EXIT";
      } else {
        forfeitBtn.textContent = wager > 0 ? ("FORFEIT -★" + wager) : "FORFEIT";
      }
    }

    updateHpUI();
    updateAtbUI();
    enterCombatCharge();
    setBattleLog('"' + rival.taunt + '"');

    const toastEl = document.getElementById("toast");
    if (toastEl) toastEl.classList.remove("show");
    const modal = document.getElementById("battleModal");
    if (modal) modal.classList.add("open");
    if (typeof document !== "undefined" && document.body) document.body.classList.add("modal-open");
    bindCombatDOM();
    if (typeof window !== "undefined") {
      resizeHandler = markCanvasLayoutDirty;
      window.addEventListener("resize", resizeHandler, { passive: true });
      window.addEventListener("orientationchange", resizeHandler, { passive: true });
    }
    if (typeof ResizeObserver !== "undefined") {
      const bc = getCachedEl("battleCanvas");
      if (bc && bc.parentElement) {
        resizeObserver = new ResizeObserver(markCanvasLayoutDirty);
        resizeObserver.observe(bc.parentElement);
      }
    }
    if (typeof document !== "undefined") {
      visHandler = () => {
        if (!document.hidden && session && active && !paused && !rafId) {
          session.lastTs = 0;
          rafId = requestAnimationFrame(loop);
        }
      };
      document.addEventListener("visibilitychange", visHandler);
    }

    attachMinigameListeners();
    keyHandler = function (e) {
      if (!active || paused || !session) return;
      if (session.phase === "READY_STRIKE") {
        if (e.code === "Space") { e.preventDefault(); triggerStrike(); }
        else if (e.code === "KeyM") { e.preventDefault(); triggerMutation(); }
      } else if (session.phase === "RIVAL_QTE") {
        if (e.code === "KeyA" || e.code === "ArrowLeft" || e.code === "Digit1") { e.preventDefault(); triggerQte("brace"); }
        else if (e.code === "KeyS" || e.code === "KeyD" || e.code === "Space" || e.code === "Digit2") { e.preventDefault(); triggerQte("parry"); }
        else if (e.code === "KeyC" || e.code === "ArrowRight" || e.code === "Digit3") { e.preventDefault(); triggerQte("counter"); }
      } else if (session.phase === "PARRY_SWIPE" && session.minigame) {
        const keyMap = { KeyQ: 0, KeyW: 1, KeyE: 2, KeyA: 3, KeyS: 4, KeyD: 5, KeyZ: 6, KeyX: 7, KeyC: 8 };
        if (keyMap[e.code] != null) { e.preventDefault(); tryAddParryNode(keyMap[e.code], false); drawMinigameCanvas(); }
        else if (e.code === "Enter") { e.preventDefault(); resolveParryMinigame(); }
      } else if (session.phase === "COUNTER_TAP" && session.minigame) {
        const digitMap = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5 };
        if (digitMap[e.code] != null && digitMap[e.code] < session.minigame.pads.length) {
          e.preventDefault();
          handleCounterPadTap(digitMap[e.code]);
          drawMinigameCanvas();
        }
      } else if (session.phase === "BRACE_DIAL" && session.minigame) {
        if (e.code === "Space" || e.code === "Enter") {
          e.preventDefault();
          handleBraceDialTap();
          drawMinigameCanvas();
        }
      }
    };
    window.addEventListener("keydown", keyHandler);
    rafId = requestAnimationFrame(loop);
  }

  function stopBattle() {
    active = false;
    paused = false;
    session = null;
    _activeCutin = null;
    detachMinigameListeners();
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (keyHandler) { window.removeEventListener("keydown", keyHandler); keyHandler = null; }
    if (resizeHandler && typeof window !== "undefined") {
      window.removeEventListener("resize", resizeHandler);
      window.removeEventListener("orientationchange", resizeHandler);
      resizeHandler = null;
    }
    if (resizeObserver) {
      try { resizeObserver.disconnect(); } catch (_) {}
      resizeObserver = null;
    }
    if (visHandler && typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", visHandler);
      visHandler = null;
    }
    domCache = {};
    markCanvasLayoutDirty();
    if (typeof document !== "undefined") {
      const modal = document.getElementById("battleModal");
      if (modal) modal.classList.remove("is-minigame-active");
      const modalBox = document.getElementById("battleModalBox");
      if (modalBox) {
        modalBox.classList.remove("is-result-view");
        modalBox.classList.remove("is-minigame-active");
      }
    }
  }

  return {
    BASE_RACK_SLOTS: BASE_RACK_SLOTS,
    MAX_RACK_SLOTS: MAX_RACK_SLOTS,
    RACK_SLOT_COSTS: RACK_SLOT_COSTS,
    FUSION_LICENSE_TIER: FUSION_LICENSE_TIER,
    FUSION_LICENSE_COST: FUSION_LICENSE_COST,
    SHIELD_COST: SHIELD_COST,
    getShieldCost: getShieldCost,
    MAX_SHIELDS: MAX_SHIELDS,
    MAX_BRACE_STOCK: MAX_BRACE_STOCK,
    MAX_PARRY_STOCK: MAX_PARRY_STOCK,
    MAX_COUNTER_STOCK: MAX_COUNTER_STOCK,
    BRACE_COSTS: BRACE_COSTS,
    PARRY_COSTS: PARRY_COSTS,
    COUNTER_COSTS: COUNTER_COSTS,
    SHIELD_COSTS: SHIELD_COSTS,
    ROOKIE_PRIZES: ROOKIE_PRIZES,
    CONTENDER_PRIZES: CONTENDER_PRIZES,
    GATE_BOSS_PRIZES: GATE_BOSS_PRIZES,
    STAGE_COUNTS_BY_TIER: STAGE_COUNTS_BY_TIER,
    getStageCountForTier: getStageCountForTier,
    getTierStagePrizes: getTierStagePrizes,
    getStageBasePrize: getStageBasePrize,
    getStageArchetype: getStageArchetype,
    applyCrossTierElementCap: applyCrossTierElementCap,
    getEntryAllowedElements: getEntryAllowedElements,
    rollTierStageElements: rollTierStageElements,
    getBraceCost: getBraceCost,
    getParryCost: getParryCost,
    getCounterCost: getCounterCost,
    setCounterRhythmMode: setCounterRhythmMode,
    isCounterRhythmMode: isCounterRhythmMode,
    getRerollCost: getRerollCost,
    tierHpRef: tierHpRef,
    defHpMult: defHpMult,
    ratioFactor: ratioFactor,
    BRACE_MAX_HITS: BRACE_MAX_HITS,
    BRACE_ARC_DEGS: BRACE_ARC_DEGS,
    BRACE_SPEEDS: BRACE_SPEEDS,
    REROLL_COST: REROLL_COST,
    TYPE_RING_ORDER: TYPE_RING_ORDER,
    TIER_GATE_BOSSES: TIER_GATE_BOSSES,
    ROAMING_MUTATION_BOSSES: ROAMING_MUTATION_BOSSES,
    COMBAT_UI_ART_KEYS: COMBAT_UI_ART_KEYS,
    resolveTierBgKey: resolveTierBgKey,
    get BATTLE_TYPES() {
      return (typeof TypeSystem !== "undefined") ? TypeSystem.TYPES : {};
    },
    getWeaponBattleType: getWeaponBattleType,
    getTypeInfo: getTypeInfo,
    getTypeMatchup: getTypeMatchup,
    getSpeedBand: getSpeedBand,
    getCooldownSec: getCooldownSec,
    getPerHitScalar: getPerHitScalar,
    getWeaponMaxHp: getWeaponMaxHp,
    getWeaponCombatPower: getWeaponCombatPower,
    getStreakChallenge: getStreakChallenge,
    computeCritWindow: computeCritWindow,
    computeWagerSpec: computeWagerSpec,
    getMinAboveRookieWager: getMinAboveRookieWager,
    getLadderStageReq: getLadderStageReq,
    evaluateRivalLock: evaluateRivalLock,
    setMatchupObserver: setMatchupObserver,
    estimateMatchup: estimateMatchup,
    createThemedRival: createThemedRival,
    generateSingleRungRival: generateSingleRungRival,
    generateRivals: generateRivals,
    startBattle: startBattle,
    stopBattle: stopBattle,
    setPaused: setPaused,
    debugGetMinigameState: debugGetMinigameState,
    debugGetCutinState: debugGetCutinState,
    debugSpawnVfx: function (key, side, opts) {
      if (!session || !key) return;
      const x = side === "player" ? (ARENA_PX + 22) : (side === "mid" ? ((ARENA_PX + ARENA_RX) * 0.5) : (ARENA_RX - 8));
      spawnVfxAnim(key, x, ARENA_WPN_Y - 4, opts || { scale: 1.24, dur: 0.65 });
      drawArenaFrame();
    },
    ELEMENT_HIT_VFX: ELEMENT_HIT_VFX,
    getDropVfxKey: getDropVfxKey,
    getSlashVfxKey: getSlashVfxKey,
    getBeamVfxKey: getBeamVfxKey,
    getCritVfxKey: getCritVfxKey,
    isActive: function () { return !!active; },
    getActiveCombatants: function () { return session ? { playerWeapon: session.playerWeapon, rival: session.rival } : null; },
    getSessionSnapshot: getSessionSnapshot,
    forfeitBattle: forfeitBattle,
    triggerStrike: triggerStrike,
    triggerMutation: triggerMutation,
    triggerQte: triggerQte
  };
})();
