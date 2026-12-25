/* ============================================================================
   SILLY WEAPON FORGE v4 - ACTIVE WAIT-ATB BATTLE, QTE PARRY, FINITE MUTATIONS,
   PROCEDURAL REGULAR RIVALS & TIER GATE BOSSES
   ============================================================================ */

const BattleSystem = (() => {
  const BASE_RACK_SLOTS = 5;
  const MAX_RACK_SLOTS = 10;
  const RACK_SLOT_COSTS = [250, 700, 1800, 4200, 9500];
  const SHIELD_COST = 180;
  function getShieldCost(maxUnlockedTier) {
    const t = Math.max(1, maxUnlockedTier || 1);
    if (t <= 1) return 45;
    if (t === 2) return 95;
    return SHIELD_COST;
  }
  const MAX_SHIELDS = 3;
  const REROLL_COST = 20;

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

  const RIVAL_TIERS = [
    { id: "rookie", label: "ROOKIE", cls: "tier-rookie", powerMult: 0.78, prizeMult: 0.80, tierOffset: 0, hpMult: 0.85 },
    { id: "contender", label: "CONTENDER", cls: "tier-contender", powerMult: 0.98, prizeMult: 1.15, tierOffset: 0, hpMult: 1.00 },
    { id: "highroller", label: "HIGH-ROLLER", cls: "tier-highroller", powerMult: 1.28, prizeMult: 1.75, tierOffset: 1, hpMult: 1.18 },
    { id: "boss", label: "ARENA BOSS", cls: "tier-boss", powerMult: 1.60, prizeMult: 2.65, tierOffset: 1, hpMult: 1.40 }
  ];

  // 4 Tier Gateway Bosses (★0 wager, NO weapon shatter, unlock next tier + signature mutation!)
  const TIER_GATE_BOSSES = [
    {
      id: "gate_t2", unlocksTier: 2, unlocksMutation: "slime",
      customerId: "principal", name: "Principal Strict",
      signaturePair: ["bat", "pen"], powerMult: 1.08, hpMult: 1.15, basePrize: 55,
      taunt: "Detention! Defeat my Slime-soaked baton to earn Tier 2!"
    },
    {
      id: "gate_t3", unlocksTier: 3, unlocksMutation: "inferno",
      customerId: "pirate", name: "Capt. Crunchbeard",
      signaturePair: ["pan", "toaster"], powerMult: 1.14, hpMult: 1.22, basePrize: 120,
      taunt: "Yarr! Survive me Blazing Skillet for the Tier 3 pass!"
    },
    {
      id: "gate_t4", unlocksTier: 4, unlocksMutation: "void",
      customerId: "alien", name: "Zorp from Mars",
      signaturePair: ["discoball", "firework"], powerMult: 1.18, hpMult: 1.28, basePrize: 260,
      taunt: "EARTHLING! Beat my Shadow Void relic for Tier 4 Lab access!"
    },
    {
      id: "gate_t5", unlocksTier: 5, unlocksMutation: "cosmic",
      customerId: "knight", name: "Sir Clank Supreme",
      signaturePair: ["jetpack", "robotarm"], powerMult: 1.22, hpMult: 1.35, basePrize: 550,
      taunt: "None enter the Chaos Vault without parrying my Cosmic Nova!"
    }
  ];

  // 3 Optional Roaming Bosses unlocking the remaining mutations!
  const ROAMING_MUTATION_BOSSES = [
    {
      id: "roam_frost", reqTier: 2, unlocksMutation: "frost",
      customerId: "scientist", name: "Dr. Fizz",
      signaturePair: ["gardenhose", "pan"], powerMult: 1.18, hpMult: 1.18, basePrize: 95,
      taunt: "Hold still — testing my sub-zero Frostbite hypothesis!"
    },
    {
      id: "roam_volt", reqTier: 3, unlocksMutation: "volt",
      customerId: "dj", name: "DJ Sparkles",
      signaturePair: ["discoball", "megaphone"], powerMult: 1.24, hpMult: 1.22, basePrize: 195,
      taunt: "Feel the Volt-Zap bass drop! Parry this if you can!"
    },
    {
      id: "roam_disco", reqTier: 4, unlocksMutation: "disco",
      customerId: "collector", name: "Collector Carl",
      signaturePair: ["confetticannon", "discoball"], powerMult: 1.28, hpMult: 1.26, basePrize: 410,
      taunt: "Mint-condition Rainbow Disco! Winner takes the secret!"
    }
  ];

  const BASE_PRIZES_BY_TIER = [0, 24, 65, 145, 320, 720];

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
    const s = Math.max(15, Math.min(100, typeof speed === "number" ? speed : 55));
    return Math.max(1.25, +(3.2 - (s / 100) * 1.9).toFixed(2));
  }

  function getPerHitScalar(speed) {
    return Math.max(0.65, Math.min(1.48, getCooldownSec(speed) / 2.15));
  }

  function getWeaponMaxHp(weapon) {
    if (!weapon) return 75;
    const mt = Math.max(1, Math.min(5, weapon.maxTier || 1));
    const base = [0, 75, 92, 100, 115, 135][mt] || 75;
    return base + (weapon.mutation && !weapon.mutationDepleted ? 10 : 0);
  }

  function getWeaponCombatPower(weapon) {
    if (!weapon) return 26;
    if (weapon.isAntiSynergy) {
      return Math.max(12, Math.round((weapon.eff || 6) * 2.5) + (weapon.mutation && !weapon.mutationDepleted ? 8 : 0));
    }
    const bt = getWeaponBattleType(weapon);
    const eff = weapon.eff || 10;
    const silly = weapon.silly || 10;
    const mt = weapon.maxTier || 1;
    const blended = Math.round(eff * 0.80 + silly * 0.20);
    const coreStat = (bt === "NEUTRAL")
      ? Math.max(blended, Math.round(silly * 0.72))
      : blended;
    const tierBase = [0, 26, 66, 115, 178, 255][mt] || 26;
    let rating = tierBase + Math.round(coreStat * (0.38 + mt * 0.14));
    if (weapon.isStar) rating = Math.round(rating * 1.12);
    if (weapon.isEasterEgg) rating = Math.round(rating * 1.15);
    if (weapon.fusionDepth === 1) rating = Math.round(rating * 1.08);
    else if (weapon.fusionDepth >= 2) rating = Math.round(rating * 1.16);
    if (weapon.veteranRank > 0) rating = Math.round(rating * (1 + weapon.veteranRank * 0.04));
    // REQ-BATTLE-03: trimmed passive bonus so active expendable bursts are the star!
    if (weapon.mutation && !weapon.mutationDepleted) rating = Math.round(rating * 1.08);
    return Math.max(24, rating);
  }

  function computeCritWindow(weapon, wins, goldBoostMult) {
    const p = Math.max(15, Math.min(100, (weapon && typeof weapon.precision === "number") ? weapon.precision : 48));
    const w = Math.max(0, Math.floor(wins || 0));
    const baseGold = 0.045 + (p / 100) * 0.115;
    const baseGreen = 0.140 + (p / 100) * 0.240;
    const streakShrink = Math.max(0.45, 1.0 - w * 0.11);
    const gBoost = typeof goldBoostMult === "number" ? goldBoostMult : 1;
    const goldWidth = Math.min(0.32, Math.max(0.025, baseGold * streakShrink * gBoost));
    const greenWidth = Math.max(goldWidth + 0.04, Math.max(0.08, baseGreen * streakShrink));
    return {
      greenWidth: +greenWidth.toFixed(3),
      goldWidth: +goldWidth.toFixed(3),
      barSpeed: Math.min(1.65, +(1.0 + w * 0.10).toFixed(2)),
      precision: p
    };
  }

  function getStreakChallenge(wins) {
    const w = Math.max(0, Math.floor(wins || 0));
    if (w === 0) return { wins: 0, rivalBoost: 1.00, greenWidth: 0.30, goldWidth: 0.11, barSpeed: 1.00, resaleMult: 1.00, prizeMult: 1.00, label: "" };
    if (w === 1) return { wins: 1, rivalBoost: 1.12, greenWidth: 0.24, goldWidth: 0.085, barSpeed: 1.16, resaleMult: 1.25, prizeMult: 1.20, label: "1 WIN" };
    if (w === 2) return { wins: 2, rivalBoost: 1.26, greenWidth: 0.19, goldWidth: 0.068, barSpeed: 1.32, resaleMult: 1.50, prizeMult: 1.40, label: "2 WINS" };
    if (w === 3) return { wins: 3, rivalBoost: 1.44, greenWidth: 0.14, goldWidth: 0.052, barSpeed: 1.48, resaleMult: 1.75, prizeMult: 1.65, label: "3-WIN CHAMP" };
    if (w === 4) return { wins: 4, rivalBoost: 1.65, greenWidth: 0.10, goldWidth: 0.038, barSpeed: 1.66, resaleMult: 2.00, prizeMult: 1.95, label: "4-WIN CHAMP" };
    if (w === 5) return { wins: 5, rivalBoost: 1.90, greenWidth: 0.07, goldWidth: 0.028, barSpeed: 1.85, resaleMult: 2.30, prizeMult: 2.30, label: "5-WIN LEGEND" };
    const extra = w - 5;
    return {
      wins: w,
      rivalBoost: +(1.90 + extra * 0.28).toFixed(2),
      greenWidth: Math.max(0.04, +(0.07 - extra * 0.01).toFixed(3)),
      goldWidth: Math.max(0.018, +(0.028 - extra * 0.004).toFixed(3)),
      barSpeed: Math.min(2.45, +(1.85 + extra * 0.18).toFixed(2)),
      resaleMult: +(2.30 + extra * 0.35).toFixed(2),
      prizeMult: +(2.30 + extra * 0.40).toFixed(2),
      label: w + "-WIN MYTH!"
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

  function estimateMatchup(playerWeapon, rival) {
    const pType = getWeaponBattleType(playerWeapon);
    const rType = rival.battleType || getWeaponBattleType(rival.weapon);
    const pMatch = (typeof TypeSystem !== "undefined" && TypeSystem.getWeaponAttackMatchup)
      ? TypeSystem.getWeaponAttackMatchup(playerWeapon, rType)
      : getTypeMatchup(pType, rType);
    const rMatch = getTypeMatchup(rType, pType);
    const streak = getStreakChallenge(playerWeapon && playerWeapon.wins ? playerWeapon.wins : 0);
    const critWindow = computeCritWindow(playerWeapon, playerWeapon && playerWeapon.wins ? playerWeapon.wins : 0);

    const pRaw = getWeaponCombatPower(playerWeapon);
    let rBasePower = rival.power;
    const baseTierArr = [0, 54, 110, 195, 305, 450];
    if (!rival.isGateBoss && rival.tierCap && playerWeapon && playerWeapon.maxTier && playerWeapon.maxTier < rival.tierCap) {
      const effTier = (rival.tierCap + playerWeapon.maxTier) / 2;
      const lo = Math.max(1, Math.min(5, Math.floor(effTier)));
      const hi = Math.max(1, Math.min(5, Math.ceil(effTier)));
      const blendedTierPow = (baseTierArr[lo] + baseTierArr[hi]) / 2;
      const wPow = typeof rival.rawWeaponPower === "number" ? rival.rawWeaponPower : rival.power;
      rBasePower = Math.max(28, Math.round((blendedTierPow * 0.72 + wPow * 0.28) * (rival.rtPowerMult || 1)));
    }
    const rRaw = Math.round(rBasePower * (rival.isGateBoss ? 1.0 : streak.rivalBoost));
    const pEff = pRaw * pMatch.mult;
    const rEff = rRaw * rMatch.mult;
    const ratio = pEff / Math.max(1, rEff);
    const winChance = Math.max(8, Math.min(94, Math.round(100 / (1 + Math.exp(-3.4 * (ratio - 1.0))))));
    const isUnderdog = ratio < 0.88;
    const vibe = getScoutVibe(ratio, (playerWeapon ? playerWeapon.key : "x") + "|" + rival.id);
    const baseReward = Math.round(rival.basePrize * (rival.isGateBoss ? 1.0 : streak.prizeMult));
    const underdogBonus = isUnderdog ? Math.round(baseReward * 0.50) : 0;

    return {
      pType: pType,
      rType: rType,
      pMatch: pMatch,
      rMatch: rMatch,
      streak: streak,
      critWindow: critWindow,
      pRaw: pRaw,
      rRaw: rRaw,
      pEff: pEff,
      rEff: rEff,
      ratio: ratio,
      winChance: winChance,
      vibe: vibe,
      isUnderdog: isUnderdog,
      baseReward: baseReward,
      underdogBonus: underdogBonus,
      totalReward: baseReward + underdogBonus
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

    // REQ-BATTLE-06: Regular rivals wield non-Star procedural contraptions showcasing upgraded HD items!
    if (o.proceduralOnly) {
      const pool = ITEMS.filter(it => it.tier <= Math.max(1, targetTier));
      const tierExact = ITEMS.filter(it => it.tier === Math.max(1, targetTier));
      let fallback = null;
      for (let attempt = 0; attempt < 40; attempt++) {
        const a = (tierExact.length && Math.random() < 0.72)
          ? tierExact[Math.floor(Math.random() * tierExact.length)]
          : pool[Math.floor(Math.random() * pool.length)];
        const b = pool[Math.floor(Math.random() * pool.length)];
        if (!a || !b || a.id === b.id) continue;
        const k = pairKey(a.id, b.id);
        if (STAR_RECIPES[k] || usedKeys[k]) continue;
        if (typeof ANTI_RECIPES !== "undefined" && ANTI_RECIPES[k]) continue;
        if (typeof EASTER_EGG_RECIPES !== "undefined" && EASTER_EGG_RECIPES[k]) continue;
        const w = craftWeapon(a.id, b.id, null);
        if (!w) continue;
        if (!fallback) fallback = w;
        if (getWeaponBattleType(w) === preferredType) {
          usedKeys[k] = true;
          return w;
        }
      }
      if (fallback) {
        usedKeys[fallback.key] = true;
        return fallback;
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

  function buildSpecialBoss(spec, tierCap, isGateBoss, usedKeys) {
    const w = pickRivalWeapon(tierCap, "NEUTRAL", usedKeys, {
      signaturePair: spec.signaturePair,
      mutationId: spec.unlocksMutation || null
    });
    const bt = getWeaponBattleType(w);
    const baseTierPow = [0, 54, 110, 195, 305, 450][tierCap] || 54;
    const baseTierHp = [0, 86, 116, 148, 186, 232][tierCap] || 86;
    const wPow = getWeaponCombatPower(w);
    const power = Math.max(30, Math.round((baseTierPow * 0.72 + wPow * 0.28) * (spec.powerMult || 1.15)));
    const maxHp = Math.round(baseTierHp * (spec.hpMult || 1.2));
    return {
      id: spec.id,
      tierId: isGateBoss ? "gateboss" : "boss",
      tierLabel: isGateBoss ? ("TIER " + spec.unlocksTier + " GATE BOSS") : "MUTATION BOSS",
      tierCls: isGateBoss ? "tier-gate" : "tier-boss",
      isGateBoss: !!isGateBoss,
      isRoamingBoss: !isGateBoss,
      unlocksTier: isGateBoss ? spec.unlocksTier : 0,
      unlocksMutation: spec.unlocksMutation || null,
      noShatter: !!isGateBoss,
      customerId: spec.customerId,
      name: spec.name,
      taunt: spec.taunt,
      weapon: w,
      battleType: bt,
      power: power,
      tierCap: tierCap,
      rtPowerMult: spec.powerMult || 1.15,
      rawWeaponPower: wPow,
      maxHp: maxHp,
      basePrize: spec.basePrize,
      wager: isGateBoss ? 0 : Math.max(20, Math.round(spec.basePrize * 0.45))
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
    const tc = Math.max(1, Math.min(5, tierCap || 2));
    const p = (typeof RivalPersonas !== "undefined" && RivalPersonas.getPersona)
      ? RivalPersonas.getPersona(personaId || "swimmer")
      : { id: "swimmer", name: "Splashy Stan", title: "POOL CHAMP", signatureCombos: [["banana", "hammock"]] };
    const pair = (typeof RivalPersonas !== "undefined" && RivalPersonas.pickSignaturePair)
      ? RivalPersonas.pickSignaturePair(p.id, tc)
      : ["banana", "hammock"];
    const w = craftWeapon(pair[0], pair[1], null) || craftWeapon("bat", "banana", null);
    const bt = getWeaponBattleType(w);
    const baseTierPow = [0, 54, 110, 195, 305, 450][tc] || 110;
    const baseTierHp = [0, 82, 110, 140, 178, 220][tc] || 110;
    const wPow = getWeaponCombatPower(w);
    const rt = RIVAL_TIERS[2];
    const power = Math.max(30, Math.round((baseTierPow * 0.72 + wPow * 0.28) * 1.12));
    const maxHp = Math.round(baseTierHp * 1.12);
    const basePrize = Math.max(36, Math.round((BASE_PRIZES_BY_TIER[tc] || 65) * 1.45));
    return {
      id: "rv_themed_" + p.id + "_" + Date.now(),
      tierId: rt.id,
      tierLabel: p.title || "THEMED RIVAL",
      tierCls: "tier-themed",
      isThemedRival: true,
      customerId: p.id,
      name: p.name,
      personaTitle: p.title || "",
      taunt: getPersonaTaunt(p.id),
      weapon: w,
      battleType: bt,
      power: power,
      tierCap: tc,
      rtPowerMult: 1.12,
      rawWeaponPower: wPow,
      maxHp: maxHp,
      basePrize: basePrize,
      wager: 0
    };
  }

  function generateRivals(maxUnlockedTier, unlockedTiersArr, unlockedMutsArr) {
    const tierCap = Math.max(1, Math.min(5, maxUnlockedTier || 1));
    const uTiers = Array.isArray(unlockedTiersArr) && unlockedTiersArr.length ? unlockedTiersArr : [1];
    const uMuts = Array.isArray(unlockedMutsArr) ? unlockedMutsArr : ["fizzy"];
    const custPool = CUSTOMERS.slice().sort(() => Math.random() - 0.5);
    const typeOrder = ((typeof TypeSystem !== "undefined" ? TypeSystem.TYPE_ORDER : TYPE_RING_ORDER)).slice().sort(() => Math.random() - 0.5);
    const usedKeys = {};
    const rivals = [];

    // 1. Next locked Tier Gate Boss (★0 wager, no shatter, unlocks Tier + Mutation!)
    const nextTier = tierCap + 1;
    const gateSpec = (nextTier <= 5 && uTiers.indexOf(nextTier) === -1)
      ? TIER_GATE_BOSSES.find(b => b.unlocksTier === nextTier)
      : null;
    if (gateSpec) {
      rivals.push(buildSpecialBoss(gateSpec, tierCap, true, usedKeys));
    }

    // 2. Standard procedural rivals (non-Star contraptions!)
    const stdSlots = gateSpec ? [RIVAL_TIERS[0], RIVAL_TIERS[1]] : [RIVAL_TIERS[0], RIVAL_TIERS[1], RIVAL_TIERS[2]];
    for (let i = 0; i < stdSlots.length; i++) {
      const rt = stdSlots[i];
      const cust = custPool[i % custPool.length];
      const targetTier = Math.max(1, Math.min(5, tierCap + (rt.tierOffset > 0 && Math.random() < 0.55 ? 1 : 0)));
      const w = pickRivalWeapon(targetTier, typeOrder[i % typeOrder.length], usedKeys, { proceduralOnly: true });
      const bt = getWeaponBattleType(w);
      const baseTierPow = [0, 54, 110, 195, 305, 450][tierCap] || 54;
      const baseTierHp = [0, 82, 110, 140, 178, 220][tierCap] || 82;
      const wPow = getWeaponCombatPower(w);
      const power = Math.max(26, Math.round((baseTierPow * 0.72 + wPow * 0.28) * rt.powerMult));
      const maxHp = Math.round(baseTierHp * (rt.hpMult || 1));
      const basePrize = Math.max(20, Math.round((BASE_PRIZES_BY_TIER[tierCap] || 24) * rt.prizeMult * (0.92 + Math.random() * 0.16)));
      const taunts = RIVAL_TAUNTS[cust.id] || ["Bring it on!"];
      rivals.push({
        id: "rv_" + Date.now() + "_" + i + "_" + Math.floor(Math.random() * 999),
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
        rtPowerMult: rt.powerMult,
        rawWeaponPower: wPow,
        maxHp: maxHp,
        basePrize: basePrize,
        wager: 0
      });
    }

    // 3. Final slot: locked Roaming Mutation Boss, OR Swimmer/Themed Signature Rival (T2+), OR High-Stakes Arena Boss
    const roamingSpec = ROAMING_MUTATION_BOSSES.find(b => b.reqTier <= tierCap && uMuts.indexOf(b.unlocksMutation) === -1);
    if (roamingSpec) {
      rivals.push(buildSpecialBoss(roamingSpec, tierCap, false, usedKeys));
    } else if (tierCap >= 2 && Math.random() < 0.50) {
      rivals.push(createThemedRival("swimmer", tierCap));
    } else if (gateSpec) {
      // Extra procedural High-Roller alongside Gate Boss
      const rt = RIVAL_TIERS[2];
      const cust = custPool[3 % custPool.length];
      const w = pickRivalWeapon(tierCap, typeOrder[3 % typeOrder.length], usedKeys, { proceduralOnly: true });
      const bt = getWeaponBattleType(w);
      const baseTierPow = [0, 54, 110, 195, 305, 450][tierCap] || 54;
      const baseTierHp = [0, 82, 110, 140, 178, 220][tierCap] || 82;
      const wPow = getWeaponCombatPower(w);
      const power = Math.max(28, Math.round((baseTierPow * 0.72 + wPow * 0.28) * rt.powerMult));
      const maxHp = Math.round(baseTierHp * (rt.hpMult || 1));
      const basePrize = Math.max(28, Math.round((BASE_PRIZES_BY_TIER[tierCap] || 24) * rt.prizeMult));
      const taunts = RIVAL_TAUNTS[cust.id] || ["Bring it on!"];
      rivals.push({
        id: "rv_hr_" + Date.now() + "_" + Math.floor(Math.random() * 999),
        tierId: rt.id, tierLabel: rt.label, tierCls: rt.cls,
        customerId: cust.id, name: cust.name,
        taunt: getPersonaTaunt(cust.id, taunts),
        weapon: w, battleType: bt, power: power, tierCap: tierCap,
        rtPowerMult: rt.powerMult, rawWeaponPower: wPow, maxHp: maxHp,
        basePrize: basePrize, wager: 0
      });
    } else {
      const rt = RIVAL_TIERS[3];
      const cust = custPool[3 % custPool.length];
      const w = pickRivalWeapon(Math.min(5, tierCap + 1), typeOrder[3 % typeOrder.length], usedKeys, {});
      if (tierCap >= 2 && typeof MUTATIONS !== "undefined") {
        const mutPool = MUTATIONS.filter(m => m.tier <= Math.min(5, tierCap));
        if (mutPool.length > 0 && Math.random() < 0.7) {
          const mut = mutPool[Math.floor(Math.random() * mutPool.length)];
          const mutated = craftWeapon(w.items[0], w.items[1], mut.id);
          if (mutated) Object.assign(w, mutated);
        }
      }
      const bt = getWeaponBattleType(w);
      const baseTierPow = [0, 54, 110, 195, 305, 450][tierCap] || 54;
      const baseTierHp = [0, 82, 110, 140, 178, 220][tierCap] || 82;
      const wPow = getWeaponCombatPower(w);
      const power = Math.max(30, Math.round((baseTierPow * 0.72 + wPow * 0.28) * rt.powerMult));
      const maxHp = Math.round(baseTierHp * (rt.hpMult || 1));
      const basePrize = Math.max(40, Math.round((BASE_PRIZES_BY_TIER[tierCap] || 24) * rt.prizeMult));
      const wager = Math.max(15, Math.round(basePrize * 0.50));
      const taunts = RIVAL_TAUNTS[cust.id] || ["Bring it on!"];
      rivals.push({
        id: "rv_boss_" + Date.now() + "_" + Math.floor(Math.random() * 999),
        tierId: rt.id, tierLabel: rt.label, tierCls: rt.cls,
        customerId: cust.id, name: cust.name,
        taunt: getPersonaTaunt(cust.id, taunts),
        weapon: w, battleType: bt, power: power, tierCap: tierCap,
        rtPowerMult: rt.powerMult, rawWeaponPower: wPow, maxHp: maxHp,
        basePrize: basePrize, wager: wager
      });
    }

    return rivals;
  }

  /* ==========================================================================
     INTERACTIVE WAIT-ATB CLASH ARENA (QTE Dodge/Parry + Permanent Mut Burn)
     ========================================================================== */
  const CW = 320;
  const CH = 170;
  let active = false;
  let rafId = null;
  let keyHandler = null;
  let session = null;

  function setCritZones(center, greenWidth, goldWidth) {
    const greenEl = document.getElementById("critGreenZone");
    const goldEl = document.getElementById("critGoldZone");
    if (greenEl) {
      const gLeft = Math.max(0, (center - greenWidth / 2) * 100);
      const gW = Math.min(100 - gLeft, greenWidth * 100);
      greenEl.style.left = gLeft.toFixed(2) + "%";
      greenEl.style.width = gW.toFixed(2) + "%";
    }
    if (goldEl) {
      const cLeft = Math.max(0, (center - goldWidth / 2) * 100);
      const cW = Math.min(100 - cLeft, goldWidth * 100);
      goldEl.style.left = cLeft.toFixed(2) + "%";
      goldEl.style.width = cW.toFixed(2) + "%";
    }
  }

  function spawnParticles(cx, cy, color, count, speed) {
    if (!session) return;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (speed || 2.8) * (0.4 + Math.random() * 0.9);
      session.particles.push({
        x: cx, y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        size: 2 + Math.random() * 3.5,
        color: color,
        life: 24 + Math.floor(Math.random() * 18),
        maxLife: 42
      });
    }
  }

  function addPopup(x, y, text, color, scale) {
    if (!session) return;
    session.popups.push({
      x: x, y: y, vy: -0.75,
      text: text, color: color || "#ffd447", scale: scale || 1,
      life: 54, maxLife: 54
    });
  }

  function triggerBanner(text, sub, color, bg, durationSec) {
    if (!session) return;
    session.banner = {
      text: String(text || ""),
      sub: String(sub || ""),
      color: color || "#ffd447",
      bg: bg || "#7a1426",
      time: 0,
      dur: durationSec || 0.92
    };
  }

  function triggerBubble(text, durationSec) {
    if (!session || !text) return;
    session.bubble = {
      text: String(text),
      time: 0,
      dur: durationSec || 2.3
    };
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
    const pBar = document.getElementById("bPlayerHpBar");
    const rBar = document.getElementById("bRivalHpBar");
    const pTxt = document.getElementById("bPlayerHpTxt");
    const rTxt = document.getElementById("bRivalHpTxt");
    if (pBar) pBar.style.width = Math.max(0, Math.min(100, Math.round((pHp / pMax) * 100))) + "%";
    if (rBar) rBar.style.width = Math.max(0, Math.min(100, Math.round((rHp / rMax) * 100))) + "%";
    if (pTxt) pTxt.textContent = pHp + "/" + pMax;
    if (rTxt) rTxt.textContent = rHp + "/" + rMax;
  }

  function updateAtbUI() {
    if (!session) return;
    const pAtb = document.getElementById("bPlayerAtbBar");
    const rAtb = document.getElementById("bRivalAtbBar");
    if (pAtb) pAtb.style.width = Math.max(0, Math.min(100, Math.round(session.playerGauge))) + "%";
    if (rAtb) rAtb.style.width = Math.max(0, Math.min(100, Math.round(session.rivalGauge))) + "%";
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
      ? ('<span>' + mut.icon + ' ' + mut.abilityName + '</span><span class="mut-pips">' + pips + '</span>')
      : ('<span>SPENT</span><span class="mut-pips">' + pips + '</span>');
  }

  function setBattleLog(msg) {
    const el = document.getElementById("battleLogLine");
    if (el) el.textContent = msg;
  }

  function showActionDeck(mode) {
    const critSec = document.getElementById("critBarSection");
    const qteDeck = document.getElementById("qteDeck");
    const resBox = document.getElementById("battleResultBox");
    if (critSec) critSec.style.display = mode === "crit" ? "flex" : "none";
    if (qteDeck) qteDeck.style.display = mode === "qte" ? "flex" : "none";
    if (resBox) resBox.style.display = mode === "result" ? "flex" : "none";
  }

  function getCurrentCritWindow() {
    const boost = session && session.nextGoldBoost ? 1.55 : 1.0;
    return computeCritWindow(session.playerWeapon, session.playerWeapon.wins || 0, boost);
  }

  function randomizeCritZone() {
    if (!session) return;
    const cw = getCurrentCritWindow();
    session.activeCritWindow = cw;
    const g = cw.greenWidth;
    const margin = Math.max(0.18, g / 2 + 0.08);
    session.zoneCenter = margin + Math.random() * (1 - margin * 2);
    setCritZones(session.zoneCenter, g, cw.goldWidth);
  }

  function evaluateStrike() {
    if (!session) return { grade: "GOOD", mult: 1.0, color: "#6ee787", label: "HIT!" };
    const cw = session.activeCritWindow || getCurrentCritWindow();
    const dist = Math.abs(session.markerPos - session.zoneCenter);
    if (dist <= cw.goldWidth / 2) return { grade: "CRIT", mult: 1.60, color: "#ffd447", label: "PERFECT CRIT!" };
    if (dist <= cw.greenWidth / 2) return { grade: "GOOD", mult: 1.10, color: "#6ee787", label: "GOOD HIT!" };
    return { grade: "MISS", mult: 0.65, color: "#b0a4d4", label: "GLANCING..." };
  }

  function getSessionSnapshot() {
    if (!session) return null;
    return {
      fighterUid: session.playerWeapon.uid,
      rival: session.rival,
      wagerEscrowed: session.wager,
      playerHp: Math.max(1, Math.round(session.playerHp)),
      rivalHp: Math.max(1, Math.round(session.rivalHp)),
      playerGauge: Math.round(session.playerGauge),
      rivalGauge: Math.round(session.rivalGauge),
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
    session.markerPos = Math.random() < 0.5 ? 0.06 : 0.94;
    session.markerDir = session.markerPos < 0.5 ? 1 : -1;
    randomizeCritZone();
    session.nextGoldBoost = false;
    showActionDeck("crit");
    const strikeBtn = document.getElementById("strikeBtn");
    if (strikeBtn) strikeBtn.disabled = false;
    const fBtn = document.getElementById("forfeitBattleBtn");
    if (fBtn) fBtn.disabled = false;
    updateMutButtonUI();
    const cw = session.activeCritWindow;
    const band = (typeof TypeSystem !== "undefined" ? TypeSystem.precisionBand(cw.precision).label : "STD");
    const hintEl = document.getElementById("critWindowHint");
    if (hintEl) hintEl.textContent = "PREC " + cw.precision + " (" + band + ") • GOLD 1.6x CRIT • SPD " + cw.barSpeed.toFixed(2) + "x";
    setBattleLog("Your turn! Tap STRIKE!" + (session.playerMutCharges > 0 ? " Or burn your Mutation!" : ""));
  }

  function enterCombatCharge() {
    if (!session) return;
    session.phase = "COMBAT_CHARGE";
    session.phaseTime = 0;
    const strikeBtn = document.getElementById("strikeBtn");
    if (strikeBtn) strikeBtn.disabled = true;
    const mutBtn = document.getElementById("mutBlastBtn");
    if (mutBtn) mutBtn.disabled = true;
    const fBtn = document.getElementById("forfeitBattleBtn");
    if (fBtn) fBtn.disabled = false;
    showActionDeck("crit");
    updateAtbUI();
    updateMutButtonUI();
  }

  function enterRivalTelegraph() {
    if (!session) return;
    const rMut = session.rival.weapon && session.rival.weapon.mutation;
    session.pendingBossMut = !!(rMut && !session.bossMutUsed && (session.rival.isGateBoss || session.rival.isRoamingBoss || session.rival.tierId === "boss") && session.rivalHp / Math.max(1, session.rivalMaxHp) <= 0.65);
    session.phase = "RIVAL_TELEGRAPH";
    session.phaseTime = 0;
    session.qteResolved = false;
    session.qteOutcome = null;
    session.qteDuration = (typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion())
      ? 1.05
      : (session.firstBattle ? 0.95 : 0.80);
    if (typeof SFX !== "undefined" && SFX.qteWarn) SFX.qteWarn();
    showActionDeck("qte");
    const dBtn = document.getElementById("qteDodgeBtn");
    const pBtn = document.getElementById("qteParryBtn");
    if (dBtn) dBtn.disabled = true;
    if (pBtn) pBtn.disabled = true;
    const pt = document.getElementById("qtePromptText");
    if (pt) {
      pt.textContent = session.pendingBossMut
        ? ("BOSS BURST: " + rMut.name.toUpperCase() + " INCOMING!!")
        : (session.rival.name.toUpperCase() + " WINDS UP!");
    }
    const bar = document.getElementById("qteBarFill");
    if (bar) bar.style.width = "0%";
    setBattleLog(session.pendingBossMut ? "Watch out! Boss Mutation incoming!" : "Get ready to DODGE or PARRY!");
  }

  function finishBattle(outcome) {
    if (!session) return;
    session.phase = "DONE";
    session.outcome = outcome;
    active = false;

    const titleEl = document.getElementById("bResultTitle");
    const subEl = document.getElementById("bResultSub");
    const rewEl = document.getElementById("bResultReward");
    const unlockEl = document.getElementById("bUnlockBanner");
    const sellBtn = document.getElementById("bSellAfterWinBtn");
    const portEl = document.getElementById("bResultPortrait");

    showActionDeck("result");
    if (portEl && session.rival && session.rival.customerId) {
      const cid = session.rival.customerId;
      if (typeof AvatarRenderer !== "undefined" && AvatarRenderer.renderReactionPortraitURL) {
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
    const discoBonus = (outcome === "WIN" && session.discoBonusActive) ? Math.round(m.totalReward * 0.25) : 0;
    const antiFlexBonus = (outcome === "WIN" && session.playerWeapon && session.playerWeapon.isAntiSynergy) ? (m.totalReward + discoBonus) : 0;
    const totalReward = outcome === "WIN" ? (m.totalReward + discoBonus + antiFlexBonus) : 0;
    const payout = outcome === "WIN" ? (wager + totalReward) : 0;
    const newWins = outcome === "WIN" ? ((session.playerWeapon.wins || 0) + 1) : (session.playerWeapon.wins || 0);
    const nextStreak = getStreakChallenge(newWins);

    if (unlockEl) {
      const unlocks = [];
      if (outcome === "WIN") {
        if (antiFlexBonus > 0) unlocks.push("ANTI-SYNERGY FLEX 2x!");
        if (session.rival.unlocksTier) unlocks.push("TIER " + session.rival.unlocksTier + " SHOP UNLOCKED!");
        if (session.rival.unlocksMutation) {
          const um = typeof getMutation === "function" ? getMutation(session.rival.unlocksMutation) : null;
          unlocks.push("MUTATION LEARNED: " + (um ? um.name.toUpperCase() : session.rival.unlocksMutation.toUpperCase()) + "!");
        }
      }
      if (unlocks.length) {
        unlockEl.style.display = "block";
        unlockEl.textContent = unlocks.join("  •  ");
      } else {
        unlockEl.style.display = "none";
      }
    }

    if (outcome === "WIN") {
      if (typeof SFX !== "undefined" && SFX.star) SFX.star();
      if (typeof Music !== "undefined" && Music.setState) Music.setState("victory");
      if (titleEl) {
        titleEl.textContent = m.isUnderdog ? "UNDERDOG VICTORY!!" : "VICTORY!!";
        titleEl.style.color = "var(--gold)";
      }
      if (subEl) {
        subEl.textContent = session.playerWeapon.name + " now has " + newWins + " win" + (newWins === 1 ? "" : "s") +
          " (+" + Math.round((nextStreak.resaleMult - 1) * 100) + "% resale!)";
      }
      if (rewEl) {
        if (wager > 0) rewEl.textContent = "WON ★" + payout + " (WAGER ★" + wager + " + ★" + totalReward + " PROFIT!)";
        else if (m.isUnderdog) rewEl.textContent = "+" + totalReward + " COINS (incl. +" + m.underdogBonus + " UPSET BONUS!)";
        else rewEl.textContent = "+" + totalReward + " COINS!" + (discoBonus > 0 ? " (DISCO +★" + discoBonus + "!)" : "");
        rewEl.style.color = "var(--green)";
      }
      if (sellBtn) sellBtn.style.display = "inline-flex";
    } else if (outcome === "GATE_DEFEAT") {
      if (typeof SFX !== "undefined" && SFX.defeat) SFX.defeat();
      if (titleEl) {
        titleEl.textContent = "BOSS TOO TOUGH!";
        titleEl.style.color = "var(--orange)";
      }
      if (subEl) {
        const wInfo = getTypeInfo(m.rType);
        const hintWeaks = typeof TypeSystem !== "undefined" ? TypeSystem.getWeaknesses(wInfo.id) : [];
        const hintTxt = hintWeaks.length ? (" Try " + hintWeaks.join("/") + " weapons!") : " Try higher Precision or a Mutation!";
        subEl.textContent = "Weapon returned safely to Rack (no shatter, ★0 lost)." + hintTxt;
      }
      if (rewEl) {
        rewEl.textContent = "NO SHATTER · RETRY ANYTIME!";
        rewEl.style.color = "var(--cyan)";
      }
      if (sellBtn) sellBtn.style.display = "none";
    } else if (outcome === "SHIELD_SAVE") {
      if (typeof SFX !== "undefined" && SFX.shieldSave) SFX.shieldSave();
      if (titleEl) { titleEl.textContent = "DUCT-TAPE SAVE!!"; titleEl.style.color = "var(--cyan)"; }
      if (subEl) subEl.textContent = "Your Insurance Shield absorbed the final blow and saved " + session.playerWeapon.name + "!";
      if (rewEl) {
        rewEl.textContent = wager > 0 ? ("WEAPON SAVED · WAGER LOST (-★" + wager + ")") : "WEAPON RETURNED TO RACK (SHIELD USED)";
        rewEl.style.color = wager > 0 ? "var(--red)" : "var(--cyan)";
      }
      if (sellBtn) sellBtn.style.display = "none";
    } else {
      if (typeof SFX !== "undefined" && SFX.defeat) SFX.defeat();
      if (titleEl) { titleEl.textContent = "WEAPON SHATTERED!"; titleEl.style.color = "var(--red)"; }
      if (subEl) subEl.textContent = session.rival.name + "'s " + session.rival.weapon.name + " broke your " + session.playerWeapon.name + ". Slot freed!";
      if (rewEl) {
        rewEl.textContent = wager > 0 ? ("WAGER LOST (-★" + wager + ") • FORGE A COUNTER!") : "0 COINS • FORGE A COUNTER!";
        rewEl.style.color = wager > 0 ? "var(--red)" : "var(--muted)";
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
        payout: payout,
        totalReward: totalReward,
        underdogBonus: outcome === "WIN" ? m.underdogBonus : 0,
        bossMutationWitnessed: session.bossMutationWitnessed || null
      });
    }
  }

  function triggerStrike() {
    if (!active || !session || session.phase !== "READY_STRIKE" || session.phaseGuardSec > 0) return;
    const res = evaluateStrike();
    const m = session.matchup;
    const pScalar = getPerHitScalar(session.playerWeapon.speed);
    const dmg = Math.max(8, Math.min(95, Math.round(30 * pScalar * (m.pEff / Math.max(1, m.rEff)) * res.mult * (0.92 + Math.random() * 0.16))));
    session.pendingPlayerDmg = dmg;
    session.pendingStrike = res;
    session.phase = "PLAYER_ANIM";
    session.phaseTime = 0;
    session.playerHitApplied = false;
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

    session.playerMutCharges = Math.max(0, session.playerMutCharges - 1);
    session.playerWeapon.mutationCharges = session.playerMutCharges;
    if (session.playerMutCharges <= 0) session.playerWeapon.mutationDepleted = true;
    if (typeof session.onMutationSpent === "function") {
      try { session.onMutationSpent(session.playerWeapon.uid, session.playerMutCharges); } catch (_) {}
    }

    const m = session.matchup;
    const typeFactor = mut.abilityKind === "true_nuke" ? Math.max(1.0, m.pEff / Math.max(1, m.rEff)) : (m.pEff / Math.max(1, m.rEff));
    const dmg = Math.max(12, Math.min(130, Math.round(34 * typeFactor * (mut.dmgMult || 1.0) * (0.95 + Math.random() * 0.12))));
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
  }

  function triggerQte(kind) {
    if (!active || !session || session.phase !== "RIVAL_QTE" || session.qteResolved || session.phaseGuardSec > 0) return;
    session.qteResolved = true;
    const dBtn = document.getElementById("qteDodgeBtn");
    const pBtn = document.getElementById("qteParryBtn");
    if (dBtn) dBtn.disabled = true;
    if (pBtn) pBtn.disabled = true;

    const tNorm = Math.max(0, Math.min(1, session.phaseTime / Math.max(0.1, session.qteDuration)));
    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    const pLo = reduced ? 0.36 : 0.46;
    const pHi = reduced ? 0.95 : 0.90;

    if (kind === "dodge") {
      if (tNorm >= 0.10) {
        session.qteOutcome = (session.playerWeapon.speed || 50) >= 70 ? "FAST_DODGE" : "DODGED";
      } else {
        session.qteOutcome = "EARLY";
      }
    } else {
      session.qteOutcome = (tNorm >= pLo && tNorm <= pHi) ? "PARRY" : "GUARD_BREAK";
    }
    startRivalAnimFromQte();
  }

  function startRivalAnimFromQte() {
    if (!session) return;
    const rBase = (session.rival.tierId === "boss" || session.rival.isGateBoss) ? 34 : (session.rival.tierId === "highroller" ? 30 : 26);
    const rScalar = getPerHitScalar(session.rival.weapon.speed);
    const mutMult = session.pendingBossMut ? 1.25 : 1.0;
    const rawDmg = Math.max(10, Math.min(88, Math.round(rBase * rScalar * mutMult * (session.matchup.rEff / Math.max(1, session.matchup.pEff)) * (0.90 + Math.random() * 0.20))));
    let finalDmg = rawDmg;
    if (session.qteOutcome === "FAST_DODGE" || session.qteOutcome === "PARRY") finalDmg = 0;
    else if (session.qteOutcome === "DODGED") finalDmg = Math.max(2, Math.round(rawDmg * 0.22));
    else if (session.qteOutcome === "EARLY") finalDmg = Math.round(rawDmg * 0.85);
    else if (session.qteOutcome === "GUARD_BREAK") finalDmg = Math.round(rawDmg * 1.15);

    session.pendingRivalDmg = finalDmg;
    session.pendingRivalRawDmg = rawDmg;
    session.phase = "RIVAL_ANIM";
    session.phaseTime = 0;
    session.rivalHitApplied = false;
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
    const canvas = document.getElementById("battleCanvas");
    if (!canvas || !session) return;
    const ctx = canvas.getContext("2d");

    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    ctx.save();
    if (!reduced && session.trauma > 0.01) {
      const shakeAmt = session.trauma * session.trauma * 11;
      const ox = (0.6 * Math.sin(session.tick * 1.9) + 0.4 * Math.sin(session.tick * 3.3)) * shakeAmt;
      const oy = (0.6 * Math.sin(session.tick * 2.3) + 0.4 * Math.sin(session.tick * 3.9)) * shakeAmt;
      ctx.translate(ox, oy);
    }

    const bg = ctx.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, session.rival.isGateBoss ? "#2a1230" : "#1c1533");
    bg.addColorStop(0.66, session.rival.isGateBoss ? "#3e1c47" : "#2c1f4d");
    bg.addColorStop(0.67, "#1b162d");
    bg.addColorStop(1, "#120d1d");
    ctx.fillStyle = bg;
    ctx.fillRect(-10, -10, CW + 20, CH + 20);

    ctx.fillStyle = "rgba(92, 225, 230, 0.08)";
    ctx.beginPath(); ctx.moveTo(45, 0); ctx.lineTo(135, 118); ctx.lineTo(20, 118); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255, 121, 198, 0.08)";
    ctx.beginPath(); ctx.moveTo(275, 0); ctx.lineTo(300, 118); ctx.lineTo(185, 118); ctx.closePath(); ctx.fill();

    ctx.fillStyle = "#3f3269";
    ctx.fillRect(0, 114, CW, 3);
    ctx.fillStyle = "rgba(255, 212, 71, 0.28)";
    ctx.fillRect(CW / 2 - 2, 118, 4, 48);

    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath(); ctx.ellipse(76, 134, 42, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(244, 134, 42, 9, 0, 0, Math.PI * 2); ctx.fill();

    let px = 76, py = 88 + Math.sin(session.tick * 0.09) * 3.0, pRot = -0.06, pAlpha = 1;
    let rx = 244, ry = 88 + Math.sin(session.tick * 0.09 + 1.8) * 3.0, rRot = 0.06, rAlpha = 1;
    let activeMotionBeam = null;
    let activeProj = null;
    let activeDrop = null;
    let activeSwingArc = null;

    if (session.phase === "PLAYER_ANIM" || session.phase === "PLAYER_MUT_ANIM") {
      const dur = session.phase === "PLAYER_MUT_ANIM" ? 0.62 : 0.48;
      const p = Math.min(1, session.phaseTime / dur);
      const motion = (session.playerWeapon && session.playerWeapon.motion) || "swing";
      if (motion === "beam" && session.phase === "PLAYER_ANIM") {
        px = 70 + (reduced ? 0 : Math.sin(session.tick * 1.6) * 2.5);
        if (p >= 0.16 && p <= 0.80) activeMotionBeam = { x0: px + 26, x1: 230, y: py - 4, color: getTypeInfo(session.matchup.pType).color };
        if (p >= 0.42 && p < 0.72) { rx = 244 + Math.sin(p * 30) * 7; rRot = 0.22; }
      } else if (motion === "shoot" && session.phase === "PLAYER_ANIM") {
        px = p < 0.45 ? (76 - Math.sin((p / 0.45) * Math.PI) * 14) : 76;
        if (p >= 0.15 && p <= 0.58) activeProj = { x: 96 + ((p - 0.15) / 0.43) * 142, y: 84, color: getTypeInfo(session.matchup.pType).color };
        if (p >= 0.45 && p < 0.75) { rx = 244 + Math.sin(p * 28) * 8; rRot = 0.22; }
      } else if (motion === "drop" && session.phase === "PLAYER_ANIM") {
        px = 76; pRot = -0.35 * Math.sin(p * Math.PI);
        if (p >= 0.18 && p <= 0.62) activeDrop = { x: 244, y: -12 + ((p - 0.18) / 0.44) * 96, color: getTypeInfo(session.matchup.pType).color };
        if (p >= 0.46 && p < 0.78) { rx = 244; ry = 94; rRot = 0.28; }
      } else if (p < 0.45) {
        const k = p / 0.45;
        px = 76 + k * 124;
        py = 88 - Math.sin(k * Math.PI) * (session.phase === "PLAYER_MUT_ANIM" ? 32 : 24);
        pRot = (motion === "spin") ? k * Math.PI * 5 : k * 0.48;
        if (motion === "swing" && k > 0.45) activeSwingArc = { x: px + 8, y: py, dir: 1, color: "#ffd447" };
      } else {
        const k = (p - 0.45) / 0.55;
        px = 200 - k * 124;
        py = 88 - Math.sin(k * Math.PI) * 8;
        pRot = (motion === "spin") ? (1 - k) * Math.PI * 3 : (1 - k) * 0.48;
        if (k < 0.5) { rx = 244 + Math.sin(k * 28) * 8; rRot = 0.22; }
      }
    } else if (session.phase === "RIVAL_TELEGRAPH" || session.phase === "RIVAL_QTE") {
      rx = 260 + (reduced ? 0 : Math.sin(session.tick * 0.5) * 2);
      rRot = 0.22;
    } else if (session.phase === "RIVAL_ANIM") {
      const p = Math.min(1, session.phaseTime / 0.48);
      const rMotion = (session.rival.weapon && session.rival.weapon.motion) || "swing";
      if (rMotion === "beam") {
        rx = 250 + (reduced ? 0 : Math.sin(session.tick * 1.6) * 2.5);
        if (p >= 0.16 && p <= 0.80) activeMotionBeam = { x0: 88, x1: rx - 26, y: ry - 4, color: getTypeInfo(session.matchup.rType).color };
      } else if (rMotion === "shoot") {
        rx = p < 0.45 ? (244 + Math.sin((p / 0.45) * Math.PI) * 14) : 244;
        if (p >= 0.15 && p <= 0.58) activeProj = { x: 224 - ((p - 0.15) / 0.43) * 142, y: 84, color: getTypeInfo(session.matchup.rType).color };
      } else if (p < 0.45) {
        const k = p / 0.45;
        rx = 244 - k * 124;
        ry = 88 - Math.sin(k * Math.PI) * 24;
        rRot = (rMotion === "spin") ? -k * Math.PI * 5 : -k * 0.42;
        if (rMotion === "swing" && k > 0.45) activeSwingArc = { x: rx - 8, y: ry, dir: -1, color: "#ff79c6" };
      } else {
        const k = (p - 0.45) / 0.55;
        rx = 120 + k * 124;
        ry = 88 - Math.sin(k * Math.PI) * 8;
        rRot = (rMotion === "spin") ? -(1 - k) * Math.PI * 3 : -(1 - k) * 0.42;
        if (k < 0.5 && session.qteOutcome !== "DODGED" && session.qteOutcome !== "FAST_DODGE") {
          px = 76 - Math.sin(k * 28) * 8;
          pRot = -0.22;
        }
      }
      if (session.qteOutcome === "DODGED" || session.qteOutcome === "FAST_DODGE") {
        px = 42;
        pAlpha = 0.72;
      }
    } else if (session.phase === "DONE") {
      if (session.outcome === "WIN") { rAlpha = 0.25; rRot = 1.2; ry = 114; }
      else if (session.outcome === "SHATTERED") { pAlpha = 0.15; pRot = -1.2; py = 116; }
    }

    // Status tints
    if (session.rivalFreezeTimer > 0) {
      ctx.fillStyle = "rgba(168, 249, 255, 0.22)";
      ctx.beginPath(); ctx.arc(244, 84, 48, 0, Math.PI * 2); ctx.fill();
    } else if (session.rivalSlowTimer > 0) {
      ctx.fillStyle = "rgba(180, 255, 107, 0.18)";
      ctx.beginPath(); ctx.arc(244, 84, 48, 0, Math.PI * 2); ctx.fill();
    }

    // Draw player weapon
    ctx.save();
    ctx.globalAlpha = pAlpha;
    ctx.translate(Math.round(px), Math.round(py));
    ctx.rotate(pRot);
    if (typeof FusionRenderer !== "undefined") {
      FusionRenderer.drawAnimatedWeapon(ctx, session.playerWeapon, -42, -42, 84, session.tick);
    }
    if (session.playerFlash > 0) {
      ctx.fillStyle = reduced ? "rgba(255, 255, 255, 0.22)" : "rgba(255, 255, 255, 0.72)";
      ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.fill();
    }
    if (session.voidAutoParry) {
      ctx.strokeStyle = "#9b5de5";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.stroke();
    } else if (session.playerWeapon.insured && session.outcome !== "SHATTERED") {
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    // Draw rival weapon (flipped)
    ctx.save();
    ctx.globalAlpha = rAlpha;
    ctx.translate(Math.round(rx), Math.round(ry));
    ctx.rotate(rRot);
    ctx.scale(-1, 1);
    if (typeof FusionRenderer !== "undefined") {
      FusionRenderer.drawAnimatedWeapon(ctx, session.rival.weapon, -42, -42, 84, session.tick + 17);
    }
    if (session.rivalFlash > 0) {
      ctx.fillStyle = reduced ? "rgba(255, 255, 255, 0.22)" : "rgba(255, 255, 255, 0.72)";
      ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Active motion FX (beam / projectile / drop / swing smear!)
    if (activeSwingArc) {
      ctx.save();
      ctx.strokeStyle = activeSwingArc.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      if (activeSwingArc.dir > 0) ctx.arc(activeSwingArc.x - 16, activeSwingArc.y + 8, 34, -1.1, 0.4);
      else ctx.arc(activeSwingArc.x + 16, activeSwingArc.y + 8, 34, Math.PI - 0.4, Math.PI + 1.1);
      ctx.stroke();
      ctx.restore();
    }
    if (activeMotionBeam) {
      const bw = Math.max(8, activeMotionBeam.x1 - activeMotionBeam.x0);
      ctx.fillStyle = activeMotionBeam.color;
      ctx.fillRect(activeMotionBeam.x0, activeMotionBeam.y - 9, bw, 18);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(activeMotionBeam.x0, activeMotionBeam.y - 3, bw, 6);
    }
    if (activeProj) {
      ctx.fillStyle = "#120d1d";
      ctx.beginPath(); ctx.arc(activeProj.x, activeProj.y, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = activeProj.color;
      ctx.beginPath(); ctx.arc(activeProj.x, activeProj.y, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(activeProj.x - 2, activeProj.y - 2, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    if (activeDrop) {
      ctx.fillStyle = "#120d1d";
      ctx.fillRect(activeDrop.x - 16, activeDrop.y - 12, 32, 24);
      ctx.fillStyle = activeDrop.color;
      ctx.fillRect(activeDrop.x - 13, activeDrop.y - 9, 26, 18);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(activeDrop.x - 10, activeDrop.y - 6, 8, 5);
    }

    // Embedded Live Road Rash / Puzzle Fighter Avatars!
    if (typeof AvatarRenderer !== "undefined" && AvatarRenderer.drawBattleAvatar) {
      const pOutcome = session.phase === "DONE" ? (session.outcome === "WIN" ? "win_gloat" : "ko_cry") : null;
      const rOutcome = session.phase === "DONE" ? (session.outcome === "WIN" ? "ko_cry" : "win_gloat") : null;
      AvatarRenderer.drawBattleAvatar(ctx, session.playerAvatarId || "player", 6, 6, 42, {
        hpPct: session.playerHp / Math.max(1, session.playerMaxHp),
        outcome: pOutcome,
        hitFlash: session.playerFlash,
        tick: session.tick,
        isRightSide: false,
        reducedMotion: reduced
      });
      AvatarRenderer.drawBattleAvatar(ctx, session.rival.customerId || "knight", CW - 48, 6, 42, {
        hpPct: session.rivalHp / Math.max(1, session.rivalMaxHp),
        outcome: rOutcome,
        hitFlash: session.rivalFlash,
        tick: session.tick,
        isRightSide: true,
        reducedMotion: reduced
      });
    }

    // Compact comic Rival Speech Bubble!
    if (session.bubble && session.bubble.text) {
      ctx.save();
      const bx = 56;
      const by = 8;
      const bw = CW - 112;
      const bh = 32;
      const alpha = Math.min(1, Math.min(session.bubble.time / 0.14, (session.bubble.dur - session.bubble.time) / 0.25));
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = "#fff9e6";
      ctx.strokeStyle = "#120d1d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 6);
      ctx.fill();
      ctx.stroke();
      // Pointer triangle toward rival avatar
      ctx.beginPath();
      ctx.moveTo(bx + bw - 1, by + 12);
      ctx.lineTo(bx + bw + 7, by + 16);
      ctx.lineTo(bx + bw - 1, by + 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Simple 2-line wrap
      const words = session.bubble.text.split(" ");
      let l1 = "";
      let l2 = "";
      for (let wi = 0; wi < words.length; wi++) {
        if ((l1 + " " + words[wi]).trim().length <= 29) l1 = (l1 + " " + words[wi]).trim();
        else l2 = (l2 + " " + words[wi]).trim();
      }
      if (l2.length > 29) l2 = l2.slice(0, 27) + "..";
      ctx.fillStyle = "#120d1d";
      ctx.font = "bold 9px 'Courier New', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (l2) {
        ctx.fillText(l1, bx + bw / 2, by + 11);
        ctx.fillText(l2, bx + bw / 2, by + 22);
      } else {
        ctx.fillText(l1, bx + bw / 2, by + bh / 2);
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
      ctx.translate(CW / 2, 54);
      if (!reduced) ctx.rotate(-0.045);
      ctx.scale(pop, pop);
      ctx.fillStyle = "#120d1d";
      ctx.fillRect(-102, -16, 204, bn.sub ? 34 : 26);
      ctx.fillStyle = bn.bg;
      ctx.fillRect(-99, -13, 198, bn.sub ? 28 : 20);
      ctx.strokeStyle = bn.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(-99, -13, 198, bn.sub ? 28 : 20);
      ctx.font = "900 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#120d1d";
      ctx.strokeText(bn.text, 0, bn.sub ? -4 : -2);
      ctx.fillStyle = bn.color;
      ctx.fillText(bn.text, 0, bn.sub ? -4 : -2);
      if (bn.sub) {
        ctx.font = "bold 9px 'Courier New', monospace";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(bn.sub, 0, 9);
      }
      ctx.restore();
    }

    // Shenmue-style shrinking QTE ring!
    if (session.phase === "RIVAL_TELEGRAPH") {
      ctx.fillStyle = "#ffca3a";
      ctx.font = "bold 28px 'Courier New', monospace";
      ctx.textAlign = "center";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#120d1d";
      ctx.strokeText("!", 244, 42);
      ctx.fillText("!", 244, 42);
    } else if (session.phase === "RIVAL_QTE" && !reduced) {
      const tNorm = Math.max(0, Math.min(1, session.phaseTime / Math.max(0.1, session.qteDuration)));
      const outerR = Math.max(14, 58 - tNorm * 40);
      ctx.strokeStyle = (tNorm >= 0.46 && tNorm <= 0.90) ? "#ffca3a" : "#4fd1e8";
      ctx.lineWidth = (tNorm >= 0.46 && tNorm <= 0.90) ? 5 : 3;
      ctx.beginPath(); ctx.arc(CW / 2, 82, outerR, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(255, 202, 58, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(CW / 2, 82, 24, 0, Math.PI * 2); ctx.stroke();
    }

    if (session.phase === "COMBAT_CHARGE") {
      ctx.fillStyle = "rgba(255, 212, 71, 0.42)";
      ctx.font = "bold 12px 'Courier New', monospace";
      ctx.textAlign = "center";
      ctx.fillText("CHARGING...", CW / 2, 152);
    } else if (session.phase === "READY_STRIKE") {
      ctx.fillStyle = "rgba(255, 212, 71, 0.50)";
      ctx.font = "bold 14px 'Courier New', monospace";
      ctx.textAlign = "center";
      ctx.fillText("STRIKE!", CW / 2, 152);
    }

    const fScale = typeof session.lastFrameScale === "number" ? session.lastFrameScale : 1;
    if (session.shieldFlash > 0) {
      ctx.save();
      ctx.globalAlpha = session.shieldFlash;
      ctx.fillStyle = "rgba(92, 225, 230, 0.35)";
      ctx.beginPath(); ctx.arc(76, 82, 52, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#5ce1e6"; ctx.lineWidth = 4; ctx.stroke();
      ctx.restore();
      session.shieldFlash = Math.max(0, session.shieldFlash - 0.025 * fScale);
    }

    for (let i = session.particles.length - 1; i >= 0; i--) {
      const pt = session.particles[i];
      pt.x += pt.vx * fScale; pt.y += pt.vy * fScale; pt.vy += 0.14 * fScale; pt.life -= fScale;
      if (pt.life <= 0) { session.particles.splice(i, 1); continue; }
      ctx.globalAlpha = pt.life / pt.maxLife;
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    for (let i = session.popups.length - 1; i >= 0; i--) {
      const pop = session.popups[i];
      pop.y += pop.vy * fScale; pop.life -= fScale;
      if (pop.life <= 0) { session.popups.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, pop.life / 18);
      ctx.font = "bold " + Math.round(13 * pop.scale) + "px 'Courier New', monospace";
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#120d1d";
      ctx.strokeText(pop.text, Math.round(pop.x), Math.round(pop.y));
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function applyMutationAbility(mut, dmg) {
    session.rivalHp = Math.max(0, session.rivalHp - dmg);
    const col = mut.color || "#ffd447";
    if (typeof SFX !== "undefined" && SFX.mutation) SFX.mutation(mut.id);
    session.trauma = Math.min(1, session.trauma + 0.72);
    session.hitStopFrames = 5;
    session.rivalFlash = 5;
    spawnParticles(226, 78, col, 28, 4.4);
    addPopup(226, 44, mut.abilityName + "! -" + dmg, col, 1.2);
    triggerBanner(mut.abilityName.toUpperCase() + "!", "MUTATION BLAST", col, "#23123d", 0.95);
    checkRivalHurtBanter();

    switch (mut.abilityKind) {
      case "atb_boost":
        session.playerGauge = Math.min(95, session.playerGauge + 45);
        addPopup(78, 44, "+45% ATB!", "#5ce1e6", 0.9);
        break;
      case "slow":
        session.rivalSlowTimer = 8.0;
        addPopup(240, 24, "SLOWED!", "#b4ff6b", 0.9);
        break;
      case "freeze":
        session.rivalFreezeTimer = 3.5;
        addPopup(240, 24, "FROZEN!", "#a8f9ff", 1.0);
        break;
      case "burn":
        session.rivalBurnTicks = 3;
        addPopup(240, 24, "BURNING!", "#ff5c6c", 0.95);
        break;
      case "shock_crit":
        session.rivalGauge = Math.max(0, session.rivalGauge - 45);
        session.nextGoldBoost = true;
        addPopup(78, 44, "CRIT UP!", "#ffd447", 0.9);
        break;
      case "auto_parry_heal": {
        const heal = Math.round(session.playerMaxHp * 0.25);
        session.playerHp = Math.min(session.playerMaxHp, session.playerHp + heal);
        session.voidAutoParry = true;
        addPopup(78, 44, "+" + heal + " HP + SHIELD", "#9b5de5", 0.9);
        break;
      }
      case "stun_coins":
        session.rivalGauge = 0;
        session.discoBonusActive = true;
        addPopup(240, 24, "BOOGIE STUN!", "#ff79c6", 0.95);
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
      const dot = Math.max(4, Math.round(session.rivalMaxHp * 0.06));
      session.rivalHp = Math.max(0, session.rivalHp - dot);
      addPopup(236, 62, "BURN -" + dot, "#ff6b4a", 0.85);
      updateHpUI();
    }
  }

  function loop(now) {
    if (!session) return;
    if (typeof document !== "undefined" && document.hidden) {
      session.lastTs = 0;
      rafId = requestAnimationFrame(loop);
      return;
    }
    const ts = typeof now === "number" ? now : performance.now();
    if (!session.lastTs) session.lastTs = ts;
    const rawDt = (ts - session.lastTs) / 1000;
    session.lastTs = ts;
    const dt = Math.min(0.05, Math.max(0, rawDt));
    const fScale = dt * 60;
    session.lastFrameScale = fScale;

    session.tick += fScale;
    if (session.trauma > 0) session.trauma = Math.max(0, session.trauma - 2.7 * dt);
    if (session.playerFlash > 0) session.playerFlash = Math.max(0, session.playerFlash - fScale);
    if (session.rivalFlash > 0) session.rivalFlash = Math.max(0, session.rivalFlash - fScale);
    if (session.phaseGuardSec > 0) session.phaseGuardSec = Math.max(0, session.phaseGuardSec - dt);
    if (session.banner) {
      session.banner.time += dt;
      if (session.banner.time >= session.banner.dur) session.banner = null;
    }
    if (session.bubble) {
      session.bubble.time += dt;
      if (session.bubble.time >= session.bubble.dur) session.bubble = null;
    }

    if (session.hitStopFrames > 0) {
      session.hitStopFrames = Math.max(0, session.hitStopFrames - fScale);
      drawArenaFrame();
      if (session) rafId = requestAnimationFrame(loop);
      return;
    }

    if (active && session.phase === "COMBAT_CHARGE") {
      if (session.rivalSlowTimer > 0) session.rivalSlowTimer = Math.max(0, session.rivalSlowTimer - dt);
      if (session.rivalFreezeTimer > 0) session.rivalFreezeTimer = Math.max(0, session.rivalFreezeTimer - dt);

      const pCd = getCooldownSec(session.playerWeapon.speed);
      const rCd = getCooldownSec(session.rival.weapon.speed);
      const rMod = session.rivalFreezeTimer > 0 ? 0 : (session.rivalSlowTimer > 0 ? 0.65 : 1.0);
      session.playerGauge = Math.min(100, session.playerGauge + (100 / pCd) * dt);
      session.rivalGauge = Math.min(100, session.rivalGauge + (100 / rCd) * rMod * dt);
      updateAtbUI();

      if (session.playerGauge >= 100) {
        enterReadyStrike();
      } else if (session.rivalGauge >= 100) {
        enterRivalTelegraph();
      }
    } else if (active && session.phase === "READY_STRIKE") {
      const cw = session.activeCritWindow || getCurrentCritWindow();
      const spd = 0.87 * cw.barSpeed * dt;
      session.markerPos += session.markerDir * spd;
      if (session.markerPos >= 1) { session.markerPos = 1; session.markerDir = -1; }
      else if (session.markerPos <= 0) { session.markerPos = 0; session.markerDir = 1; }
      const mEl = document.getElementById("critBarMarker");
      if (mEl) mEl.style.left = (session.markerPos * 100).toFixed(2) + "%";
    } else if (active && session.phase === "PLAYER_ANIM") {
      session.phaseTime += dt;
      if (!session.playerHitApplied && session.phaseTime >= 0.22) {
        session.playerHitApplied = true;
        session.rivalHp = Math.max(0, session.rivalHp - session.pendingPlayerDmg);
        updateHpUI();
        const st = session.pendingStrike;
        const pCol = getTypeInfo(session.matchup.pType).color;
        if (st.grade === "CRIT") {
          if (typeof SFX !== "undefined" && SFX.crit) SFX.crit();
          session.trauma = Math.min(1, session.trauma + 0.65);
          session.hitStopFrames = 4;
          session.rivalFlash = 4;
          spawnParticles(226, 78, "#ffd447", 22, 4.2);
          spawnParticles(226, 78, pCol, 14, 3.5);
          addPopup(226, 46, "CRIT! -" + session.pendingPlayerDmg, "#ffd447", 1.25);
          triggerBanner("CRITICAL ATTACK!", "-" + session.pendingPlayerDmg + " DMG", "#ffd447", "#7a1426", 0.95);
          if ((session.playerWeapon.speed || 55) < 40) {
            session.rivalGauge = Math.max(0, session.rivalGauge - 15);
            addPopup(236, 20, "STAGGER!", "#ff9f43", 0.85);
          }
        } else {
          if (typeof SFX !== "undefined" && SFX.effect) SFX.effect(session.playerWeapon.effect);
          session.trauma = Math.min(1, session.trauma + (st.grade === "GOOD" ? 0.36 : 0.18));
          session.rivalFlash = 2;
          spawnParticles(226, 78, pCol, 14, 3.0);
          addPopup(226, 48, "-" + session.pendingPlayerDmg, st.color, 1.0);
          if (session.matchup.pMatch.cls === "super") {
            triggerBanner(session.matchup.pMatch.tag || "SUPER EFFECTIVE!", "", "#6ee787", "#0f3d2e", 0.82);
          }
        }
        if (session.matchup.pMatch.cls === "super") addPopup(226, 26, session.matchup.pMatch.tag || "SUPER EFFECTIVE!", "#6ee787", 0.85);
        else if (session.matchup.pMatch.cls === "weak") addPopup(226, 26, "NOT EFFECTIVE", "#ff9f43", 0.80);
        checkRivalHurtBanter();
        tickBurnDot();
      }
      if (session.phaseTime >= 0.48) {
        if (session.rivalHp <= 0) {
          session.trauma = 0.95; session.hitStopFrames = 6; session.rivalFlash = 5;
          spawnParticles(240, 82, "#ffd447", 36, 4.8);
          addPopup(220, 62, "KO!!", "#ffd447", 1.6);
          setBattleLog("KO! " + session.rival.name + "'s weapon goes flying!");
          finishBattle("WIN");
        } else {
          session.playerGauge = 0;
          emitCheckpoint();
          enterCombatCharge();
        }
      }
    } else if (active && session.phase === "PLAYER_MUT_ANIM") {
      session.phaseTime += dt;
      if (!session.playerHitApplied && session.phaseTime >= 0.26) {
        session.playerHitApplied = true;
        applyMutationAbility(session.pendingMut, session.pendingPlayerDmg);
      }
      if (session.phaseTime >= 0.62) {
        if (session.rivalHp <= 0) {
          session.trauma = 0.95; session.hitStopFrames = 6;
          spawnParticles(240, 82, "#ffd447", 36, 4.8);
          addPopup(220, 62, "KO!!", "#ffd447", 1.6);
          finishBattle("WIN");
        } else {
          session.playerGauge = Math.min(95, session.pendingMut.abilityKind === "atb_boost" ? 45 : 0);
          emitCheckpoint();
          enterCombatCharge();
        }
      }
    } else if (active && session.phase === "RIVAL_TELEGRAPH") {
      session.phaseTime += dt;
      if (session.phaseTime >= 0.42) {
        if (session.voidAutoParry) {
          session.voidAutoParry = false;
          session.qteOutcome = "PARRY";
          session.qteResolved = true;
          startRivalAnimFromQte();
        } else {
          session.phase = "RIVAL_QTE";
          session.phaseTime = 0;
          session.phaseGuardSec = 0.08;
          const dBtn = document.getElementById("qteDodgeBtn");
          const pBtn = document.getElementById("qteParryBtn");
          if (dBtn) dBtn.disabled = false;
          if (pBtn) pBtn.disabled = false;
          setBattleLog("TAP DODGE (SAFE) OR PARRY IN GOLD!");
        }
      }
    } else if (active && session.phase === "RIVAL_QTE") {
      session.phaseTime += dt;
      const pct = Math.min(100, (session.phaseTime / Math.max(0.1, session.qteDuration)) * 100);
      const bar = document.getElementById("qteBarFill");
      if (bar) bar.style.width = pct.toFixed(1) + "%";
      if (session.phaseTime >= session.qteDuration && !session.qteResolved) {
        session.qteResolved = true;
        session.qteOutcome = "HIT";
        const dBtn = document.getElementById("qteDodgeBtn");
        const pBtn = document.getElementById("qteParryBtn");
        if (dBtn) dBtn.disabled = true;
        if (pBtn) pBtn.disabled = true;
        startRivalAnimFromQte();
      }
    } else if (active && session.phase === "RIVAL_ANIM") {
      session.phaseTime += dt;
      if (!session.rivalHitApplied && session.phaseTime >= 0.22) {
        session.rivalHitApplied = true;
        if (session.pendingBossMut && session.rival.weapon.mutation) {
          const rMut = session.rival.weapon.mutation;
          session.bossMutUsed = true;
          session.bossMutationWitnessed = rMut.id;
          session.pendingBossMut = false;
          if (typeof SFX !== "undefined" && SFX.mutation) SFX.mutation(rMut.id);
          spawnParticles(180, 74, rMut.color, 26, 4.0);
          addPopup(160, 26, "BOSS: " + rMut.name.toUpperCase() + "!", rMut.color, 1.0);
        }

        if (session.qteOutcome === "PARRY") {
          if (typeof SFX !== "undefined" && SFX.parry) SFX.parry();
          const counterDmg = Math.max(6, Math.round(session.pendingRivalRawDmg * 0.55));
          session.rivalHp = Math.max(0, session.rivalHp - counterDmg);
          session.playerGauge = Math.min(100, session.playerGauge + 25);
          session.rivalFlash = 4;
          session.trauma = Math.min(1, session.trauma + 0.55);
          session.hitStopFrames = 5;
          spawnParticles(160, 80, "#ffd447", 24, 4.2);
          addPopup(110, 42, "PARRIED!", "#ffd447", 1.25);
          addPopup(226, 56, "COUNTER -" + counterDmg, "#5ce1e6", 1.05);
          triggerBanner("PERFECT PARRY!", "COUNTER -" + counterDmg, "#ffd447", "#0d3a4d", 0.92);
          triggerBubble(typeof RivalPersonas !== "undefined" ? RivalPersonas.pickLine(session.rival.customerId, "hurtLines", "Whoa!") : "Whoa!", 2.0);
          setBattleLog("PERFECT PARRY! Counter-hit for " + counterDmg + "!");
        } else if (session.qteOutcome === "DODGED" || session.qteOutcome === "FAST_DODGE") {
          if (typeof SFX !== "undefined" && SFX.dodge) SFX.dodge();
          if (session.pendingRivalDmg > 0) {
            session.playerHp = Math.max(0, session.playerHp - session.pendingRivalDmg);
            addPopup(92, 48, "DODGED -" + session.pendingRivalDmg, "#4fd1e8", 1.0);
          } else {
            addPopup(92, 48, "WHOOSH! 0 DMG", "#4fd1e8", 1.1);
          }
          triggerBanner(session.qteOutcome === "FAST_DODGE" ? "FAST DODGE!" : "DODGED!", session.pendingRivalDmg > 0 ? "GLANCING HIT" : "0 DMG", "#4fd1e8", "#10283d", 0.72);
          setBattleLog(session.qteOutcome === "FAST_DODGE" ? "Fast weapon clean dodge!" : "Dodged most of the blow!");
        } else {
          session.playerHp = Math.max(0, session.playerHp - session.pendingRivalDmg);
          const rCol = getTypeInfo(session.matchup.rType).color;
          if (session.qteOutcome === "GUARD_BREAK") {
            if (typeof SFX !== "undefined" && SFX.guardBreak) SFX.guardBreak();
            addPopup(92, 30, "GUARD BREAK!", "#ff5c6c", 1.0);
            triggerBanner("GUARD BROKEN!", "115% DAMAGE", "#ff5c6c", "#420d16", 0.85);
          } else {
            if (typeof SFX !== "undefined" && SFX.effect) SFX.effect(session.rival.weapon.effect);
            if (Math.random() < 0.45 && typeof RivalPersonas !== "undefined") {
              triggerBubble(RivalPersonas.pickLine(session.rival.customerId, "bigHitLines", "BAM!"), 1.9);
            }
          }
          session.trauma = Math.min(1, session.trauma + (session.rival.tierId === "boss" || session.rival.isGateBoss ? 0.58 : 0.42));
          session.playerFlash = 3;
          spawnParticles(92, 78, rCol, 16, 3.2);
          addPopup(92, 48, "-" + session.pendingRivalDmg, "#ff5c6c", 1.08);
        }
        updateHpUI();
      }
      if (session.phaseTime >= 0.48) {
        if (session.rivalHp <= 0) {
          addPopup(220, 62, "PARRY KO!!", "#ffd447", 1.4);
          finishBattle("WIN");
        } else if (session.playerHp <= 0) {
          if (session.rival.noShatter) {
            addPopup(96, 62, "KNOCKED BACK!", "#ff9f43", 1.2);
            finishBattle("GATE_DEFEAT");
          } else if (session.playerWeapon.insured) {
            session.shieldFlash = 1.0; session.trauma = 0.72; session.hitStopFrames = 5;
            spawnParticles(76, 82, "#5ce1e6", 30, 4.2);
            addPopup(100, 56, "SAVED BY TAPE!", "#5ce1e6", 1.15);
            finishBattle("SHIELD_SAVE");
          } else {
            session.trauma = 0.92; session.hitStopFrames = 6; session.playerFlash = 5;
            spawnParticles(76, 82, "#ff5c6c", 34, 4.8);
            addPopup(96, 62, "SHATTERED!", "#ff5c6c", 1.35);
            finishBattle("SHATTERED");
          }
        } else {
          session.rivalGauge = 0;
          emitCheckpoint();
          enterCombatCharge();
        }
      }
    }

    drawArenaFrame();
    if (session) rafId = requestAnimationFrame(loop);
  }

  function startBattle(playerWeapon, rival, onComplete, opts) {
    stopBattle();
    const o = opts || {};
    const rs = o.resumeState || null;
    if (typeof Music !== "undefined" && Music.setState) Music.setState("arena");
    if (typeof AvatarRenderer !== "undefined" && AvatarRenderer.preloadPortrait && rival && rival.customerId) {
      AvatarRenderer.preloadPortrait(rival.customerId);
    }
    const matchup = estimateMatchup(playerWeapon, rival);
    const pMaxHp = getWeaponMaxHp(playerWeapon);
    const rMaxHp = rival.maxHp || 100;
    const wager = rs ? (rs.wagerEscrowed || 0) : (rival.wager || 0);

    session = {
      playerWeapon: playerWeapon,
      rival: rival,
      matchup: matchup,
      onComplete: onComplete,
      onTurnCheckpoint: o.onTurnCheckpoint || null,
      onMutationSpent: o.onMutationSpent || null,
      phase: "COMBAT_CHARGE",
      phaseTime: 0,
      phaseGuardSec: 0,
      tick: 0,
      lastTs: 0,
      lastFrameScale: 1,
      playerHp: rs ? Math.min(pMaxHp, Math.max(1, rs.playerHp)) : pMaxHp,
      playerMaxHp: pMaxHp,
      rivalHp: rs ? Math.min(rMaxHp, Math.max(1, rs.rivalHp)) : rMaxHp,
      rivalMaxHp: rMaxHp,
      playerGauge: rs ? (rs.playerGauge || 0) : 72, // start snappy!
      rivalGauge: rs ? (rs.rivalGauge || 0) : 25,
      playerMutCharges: (playerWeapon.mutation && !playerWeapon.mutationDepleted) ? (playerWeapon.mutationCharges || playerWeapon.mutation.maxCharges || 1) : 0,
      wager: wager,
      markerPos: 0.05,
      markerDir: 1,
      zoneCenter: 0.5,
      activeCritWindow: null,
      pendingPlayerDmg: 0,
      pendingRivalDmg: 0,
      pendingRivalRawDmg: 0,
      pendingStrike: null,
      pendingMut: null,
      pendingBossMut: false,
      bossMutUsed: rs ? !!rs.bossMutUsed : false,
      bossMutationWitnessed: null,
      qteResolved: false,
      qteOutcome: null,
      qteDuration: 0.80,
      rivalSlowTimer: 0,
      rivalFreezeTimer: 0,
      rivalBurnTicks: 0,
      nextGoldBoost: false,
      voidAutoParry: false,
      banner: null,
      bubble: { text: rival.taunt || "Bring it on!", time: 0, dur: 2.5 },
      hurt70Triggered: false,
      hurt40Triggered: false,
      firstBattle: !!o.firstBattle,
      playerAvatarId: "player",
      discoBonusActive: rs ? !!rs.discoBonusActive : false,
      playerHitApplied: false,
      rivalHitApplied: false,
      trauma: 0,
      hitStopFrames: 0,
      playerFlash: 0,
      rivalFlash: 0,
      shieldFlash: 0,
      startedAt: rs ? (rs.startedAt || Date.now()) : Date.now(),
      particles: [],
      popups: []
    };
    active = true;

    const titleEl = document.getElementById("bModalTitle");
    if (titleEl) titleEl.textContent = "VS " + rival.name.toUpperCase() + " (" + rival.tierLabel + ")";
    const mbEl = document.getElementById("bMatchupBadge");
    if (mbEl) {
      const multTxt = matchup.pMatch.mult.toFixed(2).replace(/\.00$/, ".0").replace(/(\.\d)0$/, "$1") + "x ";
      mbEl.textContent = matchup.pMatch.cls === "super"
        ? (multTxt + (matchup.pMatch.tag || "SUPER EFFECTIVE!"))
        : (matchup.pMatch.cls === "weak" ? "0.75x NOT EFFECTIVE" : "1.0x NEUTRAL");
      mbEl.className = "badge match-badge-" + matchup.pMatch.cls;
    }
    observeMatchup(matchup.pMatch.usedType || matchup.pType, matchup.rType, matchup.pMatch);
    observeMatchup(matchup.rType, matchup.pType, matchup.rMatch);

    const pn = document.getElementById("bPlayerName");
    const pt = document.getElementById("bPlayerType");
    const rn = document.getElementById("bRivalName");
    const rt = document.getElementById("bRivalType");
    if (pn) pn.textContent = playerWeapon.name;
    if (pt) { pt.textContent = matchup.pType; pt.className = "btype-pill btype-" + matchup.pType; }
    if (rn) rn.textContent = rival.weapon.name;
    if (rt) { rt.textContent = matchup.rType; rt.className = "btype-pill btype-" + matchup.rType; }

    const forfeitBtn = document.getElementById("forfeitBattleBtn");
    if (forfeitBtn) {
      forfeitBtn.disabled = false;
      forfeitBtn.classList.remove("confirming");
      forfeitBtn.dataset.confirming = "0";
      forfeitBtn.textContent = wager > 0 ? ("FORFEIT (LOSE ★" + wager + ")") : "EXIT BATTLE";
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

    keyHandler = function (e) {
      if (!active || !session) return;
      if (session.phase === "READY_STRIKE") {
        if (e.code === "Space") { e.preventDefault(); triggerStrike(); }
        else if (e.code === "KeyM") { e.preventDefault(); triggerMutation(); }
      } else if (session.phase === "RIVAL_QTE") {
        if (e.code === "KeyA" || e.code === "ArrowLeft") { e.preventDefault(); triggerQte("dodge"); }
        else if (e.code === "KeyD" || e.code === "ArrowRight" || e.code === "Space") { e.preventDefault(); triggerQte("parry"); }
      }
    };
    window.addEventListener("keydown", keyHandler);
    rafId = requestAnimationFrame(loop);
  }

  function stopBattle() {
    active = false;
    session = null;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (keyHandler) { window.removeEventListener("keydown", keyHandler); keyHandler = null; }
  }

  return {
    BASE_RACK_SLOTS: BASE_RACK_SLOTS,
    MAX_RACK_SLOTS: MAX_RACK_SLOTS,
    RACK_SLOT_COSTS: RACK_SLOT_COSTS,
    SHIELD_COST: SHIELD_COST,
    getShieldCost: getShieldCost,
    MAX_SHIELDS: MAX_SHIELDS,
    REROLL_COST: REROLL_COST,
    TYPE_RING_ORDER: TYPE_RING_ORDER,
    TIER_GATE_BOSSES: TIER_GATE_BOSSES,
    ROAMING_MUTATION_BOSSES: ROAMING_MUTATION_BOSSES,
    get BATTLE_TYPES() {
      return (typeof TypeSystem !== "undefined") ? TypeSystem.TYPES : {};
    },
    getWeaponBattleType: getWeaponBattleType,
    getTypeInfo: getTypeInfo,
    getTypeMatchup: getTypeMatchup,
    getSpeedBand: getSpeedBand,
    getCooldownSec: getCooldownSec,
    getWeaponMaxHp: getWeaponMaxHp,
    getWeaponCombatPower: getWeaponCombatPower,
    getStreakChallenge: getStreakChallenge,
    computeCritWindow: computeCritWindow,
    setMatchupObserver: setMatchupObserver,
    estimateMatchup: estimateMatchup,
    createThemedRival: createThemedRival,
    generateRivals: generateRivals,
    startBattle: startBattle,
    stopBattle: stopBattle,
    isActive: function () { return !!active; },
    getSessionSnapshot: getSessionSnapshot,
    forfeitBattle: forfeitBattle,
    triggerStrike: triggerStrike,
    triggerMutation: triggerMutation,
    triggerQte: triggerQte
  };
})();
