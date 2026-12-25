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
  const MAX_PARRY_STOCK = 6;
  const MAX_COUNTER_STOCK = 4;
  const REROLL_COST = 20;

  function getParryCost(maxUnlockedTier) {
    const t = Math.max(1, Math.min(5, Math.floor(maxUnlockedTier || 1)));
    return [0, 14, 30, 60, 115, 200][t] || 14;
  }

  function getCounterCost(maxUnlockedTier) {
    const t = Math.max(1, Math.min(5, Math.floor(maxUnlockedTier || 1)));
    return [0, 20, 44, 90, 170, 290][t] || 20;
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

  const RIVAL_TIERS = [
    { id: "rookie", label: "ROOKIE", cls: "tier-rookie", powerMult: 0.78, prizeMult: 0.80, tierOffset: 0, hpMult: 0.85 },
    { id: "contender", label: "CONTENDER", cls: "tier-contender", powerMult: 0.98, prizeMult: 1.15, tierOffset: 0, hpMult: 1.00 },
    { id: "highroller", label: "VETERAN", cls: "tier-highroller", powerMult: 1.28, prizeMult: 1.75, tierOffset: 1, hpMult: 1.18 },
    { id: "boss", label: "ARENA BOSS", cls: "tier-boss", powerMult: 1.60, prizeMult: 2.65, tierOffset: 1, hpMult: 1.40 }
  ];

  // 4 Tier Gateway Bosses (★0 wager, NO weapon shatter, unlock next tier + signature mutation!)
  const TIER_GATE_BOSSES = [
    {
      id: "gate_t2", unlocksTier: 2, unlocksMutation: "slime", reqStars: 3,
      customerId: "principal", name: "Principal Strict",
      signaturePair: ["bat", "pen"], powerMult: 1.08, hpMult: 1.15, basePrize: 40,
      taunt: "Detention! Defeat my Slime-soaked baton to earn Tier 2!"
    },
    {
      id: "gate_t3", unlocksTier: 3, unlocksMutation: "inferno", reqStars: 8,
      customerId: "pirate", name: "Capt. Crunchbeard",
      signaturePair: ["pan", "toaster"], powerMult: 1.14, hpMult: 1.22, basePrize: 85,
      taunt: "Yarr! Survive me Blazing Skillet for the Tier 3 pass!"
    },
    {
      id: "gate_t4", unlocksTier: 4, unlocksMutation: "void", reqStars: 15,
      customerId: "alien", name: "Zorp from Mars",
      signaturePair: ["discoball", "firework"], powerMult: 1.18, hpMult: 1.28, basePrize: 185,
      taunt: "EARTHLING! Beat my Shadow Void relic for Tier 4 Lab access!"
    },
    {
      id: "gate_t5", unlocksTier: 5, unlocksMutation: "cosmic", reqStars: 24,
      customerId: "knight", name: "Sir Clank Supreme",
      signaturePair: ["jetpack", "robotarm"], powerMult: 1.22, hpMult: 1.35, basePrize: 380,
      taunt: "None enter the Chaos Vault without parrying my Cosmic Nova!"
    }
  ];

  // 3 Optional Roaming Bosses unlocking the remaining mutations!
  const ROAMING_MUTATION_BOSSES = [
    {
      id: "roam_frost", reqTier: 2, unlocksMutation: "frost",
      customerId: "scientist", name: "Dr. Fizz",
      signaturePair: ["gardenhose", "pan"], powerMult: 1.18, hpMult: 1.18, basePrize: 65,
      taunt: "Hold still — testing my sub-zero Frostbite hypothesis!"
    },
    {
      id: "roam_volt", reqTier: 3, unlocksMutation: "volt",
      customerId: "dj", name: "DJ Sparkles",
      signaturePair: ["discoball", "megaphone"], powerMult: 1.24, hpMult: 1.22, basePrize: 135,
      taunt: "Feel the Volt-Zap bass drop! Parry this if you can!"
    },
    {
      id: "roam_disco", reqTier: 4, unlocksMutation: "disco",
      customerId: "collector", name: "Collector Carl",
      signaturePair: ["confetticannon", "discoball"], powerMult: 1.28, hpMult: 1.26, basePrize: 280,
      taunt: "Mint-condition Rainbow Disco! Winner takes the secret!"
    }
  ];

  const BASE_PRIZES_BY_TIER = [0, 16, 42, 92, 195, 420];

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
    // Physical trait combat perk: COSMIC +6% combat power
    if (Array.isArray(weapon.traits) && weapon.traits.indexOf("COSMIC") !== -1) rating = Math.round(rating * 1.06);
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
    if (w === 1) return { wins: 1, rivalBoost: 1.12, greenWidth: 0.24, goldWidth: 0.085, barSpeed: 1.16, resaleMult: 1.15, prizeMult: 1.10, label: "1 WIN" };
    if (w === 2) return { wins: 2, rivalBoost: 1.26, greenWidth: 0.19, goldWidth: 0.068, barSpeed: 1.32, resaleMult: 1.30, prizeMult: 1.22, label: "2 WINS" };
    if (w === 3) return { wins: 3, rivalBoost: 1.44, greenWidth: 0.14, goldWidth: 0.052, barSpeed: 1.48, resaleMult: 1.45, prizeMult: 1.35, label: "3-WIN CHAMP" };
    if (w === 4) return { wins: 4, rivalBoost: 1.65, greenWidth: 0.10, goldWidth: 0.038, barSpeed: 1.66, resaleMult: 1.60, prizeMult: 1.50, label: "4-WIN CHAMP" };
    if (w === 5) return { wins: 5, rivalBoost: 1.90, greenWidth: 0.07, goldWidth: 0.028, barSpeed: 1.85, resaleMult: 1.75, prizeMult: 1.65, label: "5-WIN LEGEND" };
    const extra = w - 5;
    return {
      wins: w,
      rivalBoost: +(1.90 + extra * 0.28).toFixed(2),
      greenWidth: Math.max(0.04, +(0.07 - extra * 0.01).toFixed(3)),
      goldWidth: Math.max(0.018, +(0.028 - extra * 0.004).toFixed(3)),
      barSpeed: Math.min(2.45, +(1.85 + extra * 0.18).toFixed(2)),
      resaleMult: Math.min(2.25, +(1.75 + extra * 0.12).toFixed(2)),
      prizeMult: Math.min(2.15, +(1.65 + extra * 0.12).toFixed(2)),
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

  function computeWagerSpec(playerWeapon, rival, playerCoins, wagerMode) {
    const tierCap = Math.max(1, Math.min(5, (rival && rival.tierCap) || 1));
    const tierRef = BASE_PRIZES_BY_TIER[tierCap] || 16;
    const coins = Math.max(0, Math.floor(playerCoins || 0));
    const pType = playerWeapon ? getWeaponBattleType(playerWeapon) : "NEUTRAL";
    const rType = (rival && (rival.battleType || getWeaponBattleType(rival.weapon))) || "NEUTRAL";
    const pMatch = (playerWeapon && typeof TypeSystem !== "undefined" && TypeSystem.getWeaponAttackMatchup)
      ? TypeSystem.getWeaponAttackMatchup(playerWeapon, rType)
      : getTypeMatchup(pType, rType);
    const rMatch = getTypeMatchup(rType, pType);
    const streak = getStreakChallenge(playerWeapon && playerWeapon.wins ? playerWeapon.wins : 0);
    const pRaw = playerWeapon ? getWeaponCombatPower(playerWeapon) : 30;
    const unscaledRivalPower = Math.max(24, Math.round(((rival && rival.power) || 36) * (rival && rival.isGateBoss ? 1.0 : streak.rivalBoost)));
    const pEff = pRaw * pMatch.mult;
    const rEff = unscaledRivalPower * rMatch.mult;
    const ratio = pEff / Math.max(1, rEff);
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

    const isGate = !!(rival && rival.isGateBoss);
    const isRookie = !!(rival && rival.tierId === "rookie");
    const rawMin = Math.max(4, Math.round(tierRef * 0.25));
    let maxWager = Math.max(10, Math.round(tierRef * maxWagerMult));
    if (isGate) maxWager = Math.max(maxWager, Math.round(tierRef * 1.5));
    const minWager = isGate ? 0 : (isRookie ? Math.min(coins, rawMin) : Math.min(maxWager, rawMin));
    maxWager = Math.max(minWager, maxWager);

    const modeKey = (wagerMode === "mid" || wagerMode === "high" || wagerMode === "max") ? wagerMode : "low";
    const amounts = {
      low: minWager,
      mid: Math.round(minWager + (maxWager - minWager) * 0.35),
      high: Math.round(minWager + (maxWager - minWager) * 0.70),
      max: maxWager
    };
    const wagerAmount = amounts[modeKey];
    const scaledBaseReward = Math.max(4, Math.round(((rival && rival.basePrize) || tierRef) * (isGate ? 1.0 : streak.prizeMult) * prizeScale));
    const wagerProfitCap = Math.round(tierRef * 6.5);
    const wagerProfit = wagerAmount > 0 ? Math.min(wagerProfitCap, Math.round(wagerAmount * wagerMult)) : 0;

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
      isRookie: isRookie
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
      const hasHdFn = typeof SpriteEngine !== "undefined" && SpriteEngine.hasHDItem;
      const allTierPool = ITEMS.filter(it => it.tier <= Math.max(1, targetTier));
      const hdPool = hasHdFn ? allTierPool.filter(it => SpriteEngine.hasHDItem(it.id)) : allTierPool;
      const pool = hdPool.length >= 4 ? hdPool : allTierPool;
      const tierExact = pool.filter(it => it.tier === Math.max(1, targetTier));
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
      tierLabel: isGateBoss ? ("T" + spec.unlocksTier + " GATE BOSS") : "MUTATION BOSS",
      tierCls: isGateBoss ? "tier-gate" : "tier-boss",
      isGateBoss: !!isGateBoss,
      isRoamingBoss: !isGateBoss,
      unlocksTier: isGateBoss ? spec.unlocksTier : 0,
      unlocksMutation: spec.unlocksMutation || null,
      reqStars: isGateBoss ? (spec.reqStars || 0) : 0,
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
      for (let ci = custPool.length - 1; ci >= 0; ci--) {
        if (custPool[ci].id === gateSpec.customerId && custPool.length > 4) custPool.splice(ci, 1);
      }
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

    // Sort ascending so Tier Gate Boss is ALWAYS the bottom capstone!
    function rivalSortWeight(rv) {
      if (rv.isGateBoss) return 99;
      if (rv.tierId === "boss" && !rv.isRoamingBoss) return 90;
      if (rv.isRoamingBoss) return 50;
      if (rv.isThemedRival) return 40;
      if (rv.tierId === "highroller") return 30;
      if (rv.tierId === "contender") return 20;
      return 10;
    }
    rivals.sort((a, b) => rivalSortWeight(a) - rivalSortWeight(b));
    return rivals;
  }

  /* ==========================================================================
     INTERACTIVE WAIT-ATB CLASH ARENA (QTE Dodge/Parry + Permanent Mut Burn)
     ========================================================================== */
  const CW = 360;
  const CH = 220;
  const PARRY_W = 220;
  const PARRY_H = 220;
  const COUNTER_W = 260;
  const COUNTER_H = 196;
  const COUNTER_FREQS = [330, 392, 440, 523.25, 587.33, 659.25];
  let active = false;
  let paused = false;
  let rafId = null;
  let keyHandler = null;
  let minigameBindings = null;
  let session = null;

  function getParryNodePos(idx) {
    const r = Math.floor(idx / 3);
    const c = idx % 3;
    return { x: 38 + c * 72, y: 38 + r * 72, id: idx };
  }

  function areKingNeighbors(a, b) {
    if (a === b || a < 0 || b < 0 || a > 8 || b > 8) return false;
    const ra = Math.floor(a / 3), ca = a % 3;
    const rb = Math.floor(b / 3), cb = b % 3;
    return Math.abs(ra - rb) <= 1 && Math.abs(ca - cb) <= 1;
  }

  function generateParryPattern(len) {
    const targetLen = Math.max(3, Math.min(7, len || 4));
    for (let attempt = 0; attempt < 40; attempt++) {
      const path = [Math.floor(Math.random() * 9)];
      const used = {};
      used[path[0]] = true;
      while (path.length < targetLen) {
        const cur = path[path.length - 1];
        const nexts = [];
        for (let n = 0; n < 9; n++) {
          if (!used[n] && areKingNeighbors(cur, n)) nexts.push(n);
        }
        if (!nexts.length) break;
        const pick = nexts[Math.floor(Math.random() * nexts.length)];
        path.push(pick);
        used[pick] = true;
      }
      if (path.length === targetLen) return path;
    }
    return [0, 1, 4, 5].slice(0, targetLen);
  }

  function generateCounterSequence(len) {
    const targetLen = Math.max(3, Math.min(6, len || 3));
    const pads = [];
    let guard = 0;
    while (pads.length < targetLen && guard < 400) {
      guard++;
      const x = 38 + Math.random() * (COUNTER_W - 76);
      const y = 42 + Math.random() * (COUNTER_H - 78);
      let ok = true;
      for (let i = 0; i < pads.length; i++) {
        const dx = pads[i].x - x;
        const dy = pads[i].y - y;
        if (Math.hypot(dx, dy) < 58) { ok = false; break; }
      }
      if (ok) pads.push({ id: pads.length, x: Math.round(x), y: Math.round(y), freq: COUNTER_FREQS[pads.length % COUNTER_FREQS.length] });
    }
    // Deterministic fallback grid if random packing failed
    if (pads.length < targetLen) {
      pads.length = 0;
      const fallbackPts = [[52, 58], [130, 58], [208, 58], [68, 138], [130, 138], [192, 138]];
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
    const isBoss = !!(rv.isGateBoss || rv.isRoamingBoss || rv.tierId === "boss");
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
    const isBoss = !!(rv.isGateBoss || rv.isRoamingBoss || rv.tierId === "boss");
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
        return kind === "parry" ? (s.parry || 0) : (s.counter || 0);
      } catch (_) {}
    }
    return kind === "parry" ? (session.localParryStock || 0) : (session.localCounterStock || 0);
  }

  function setPaused(flag) {
    paused = !!flag;
    if (!paused && session) session.lastTs = 0;
  }

  function debugGetMinigameState() {
    if (!session) return null;
    const mg = session.minigame;
    if (!mg) {
      return {
        phase: session.phase,
        paused: paused,
        playerHp: session.playerHp,
        rivalHp: session.rivalHp,
        parryUsesLeft: session.parryUsesLeft,
        counterUsesLeft: session.counterUsesLeft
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
    const dpr = Math.min(3, Math.max(1, (typeof window !== "undefined" && window.devicePixelRatio) ? window.devicePixelRatio : 1));
    const cssW = canvas.clientWidth || logicalW;
    const scale = Math.min(3.5, Math.max(dpr, (cssW * dpr) / logicalW));
    const bw = Math.round(logicalW * scale);
    const bh = Math.round(logicalH * scale);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    ctx.setTransform(bw / logicalW, 0, 0, bh / logicalH, 0, 0);
    return scale;
  }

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
    const mgDeck = document.getElementById("minigameDeck");
    const resBox = document.getElementById("battleResultBox");
    if (critSec) critSec.style.display = mode === "crit" ? "flex" : "none";
    if (qteDeck) qteDeck.style.display = mode === "qte" ? "flex" : "none";
    if (mgDeck) mgDeck.style.display = mode === "minigame" ? "flex" : "none";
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
    const hasBouncy = session.playerWeapon && Array.isArray(session.playerWeapon.traits) && session.playerWeapon.traits.indexOf("BOUNCY") !== -1;
    if (dist <= cw.goldWidth / 2) return { grade: "CRIT", mult: hasBouncy ? 1.70 : 1.60, color: "#ffd447", label: hasBouncy ? "BOUNCY CRIT!" : "PERFECT CRIT!" };
    if (dist <= cw.greenWidth / 2) return { grade: "GOOD", mult: 1.10, color: "#6ee787", label: "GOOD HIT!" };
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
      playerGauge: Math.round(session.playerGauge),
      rivalGauge: Math.round(session.rivalGauge),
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
    if (hintEl) hintEl.textContent = "GOLD CRIT · GREEN HIT";
    setBattleLog("Your turn — tap STRIKE" + (session.playerMutCharges > 0 ? " or Mutation" : ""));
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

  function updateDefenseDeckButtons(enabled) {
    const bBtn = document.getElementById("qteBraceBtn");
    const pBtn = document.getElementById("qteParryBtn");
    const cBtn = document.getElementById("qteCounterBtn");
    const pStock = getCurrentStock("parry");
    const cStock = getCurrentStock("counter");
    const pLeft = session ? Math.max(0, session.parryUsesLeft || 0) : 0;
    const cLeft = session ? Math.max(0, session.counterUsesLeft || 0) : 0;

    if (bBtn) {
      bBtn.disabled = !enabled;
      bBtn.innerHTML = '<span>BRACE</span><small>FREE &middot; -12%</small>';
    }
    if (pBtn) {
      const ok = enabled && pLeft > 0 && pStock > 0;
      pBtn.disabled = !ok;
      pBtn.innerHTML = '<span>PARRY</span><small>' + (pStock <= 0 ? 'NO STOCK' : (pLeft + ' LEFT &middot; ' + pStock + ' STK')) + '</small>';
    }
    if (cBtn) {
      const ok = enabled && cLeft > 0 && cStock > 0;
      cBtn.disabled = !ok;
      cBtn.innerHTML = '<span>COUNTER</span><small>' + (cStock <= 0 ? 'NO STOCK' : (cLeft + ' LEFT &middot; ' + cStock + ' STK')) + '</small>';
    }
  }

  function enterRivalTelegraph() {
    if (!session) return;
    const rMut = session.rival.weapon && session.rival.weapon.mutation;
    session.pendingBossMut = !!(rMut && !session.bossMutUsed && (session.rival.isGateBoss || session.rival.isRoamingBoss || session.rival.tierId === "boss") && session.rivalHp / Math.max(1, session.rivalMaxHp) <= 0.65);
    session.phase = "RIVAL_TELEGRAPH";
    session.phaseTime = 0;
    session.qteResolved = false;
    session.qteOutcome = null;
    session.minigame = null;
    session.qteDuration = (typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion()) ? 2.40 : 1.85;
    if (typeof SFX !== "undefined" && SFX.qteWarn) SFX.qteWarn();
    showActionDeck("qte");
    updateDefenseDeckButtons(false);
    const pt = document.getElementById("qtePromptText");
    if (pt) {
      pt.textContent = session.pendingBossMut
        ? ("BOSS BURST: " + rMut.name.toUpperCase())
        : (session.rival.name.toUpperCase() + " ATTACKS");
    }
    const bar = document.getElementById("qteBarFill");
    if (bar) bar.style.width = "0%";
    setBattleLog(session.pendingBossMut ? "Boss Mutation incoming — choose defense" : "Choose BRACE, PARRY, or COUNTER");
  }

  function startParryMinigame() {
    if (!session) return;
    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    const len = getParryPatternLength();
    const target = generateParryPattern(len);
    const watchDur = 0.28 + len * 0.22 + (reduced ? 0.18 : 0);
    const inputDur = 0.65 + len * 0.28 + (reduced ? 0.35 : 0);
    session.minigame = {
      kind: "parry",
      target: target,
      playerPath: [],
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
    const sub = document.getElementById("minigameSub");
    if (title) title.textContent = "WATCH PATTERN (" + len + " DOTS)";
    if (sub) sub.textContent = "Remember the swipe order";
    const fill = document.getElementById("minigameTimerFill");
    if (fill) fill.style.width = "0%";
    showActionDeck("minigame");
    setBattleLog("Memorize the " + len + "-dot Parry pattern");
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
    } else if (acc >= 0.50) {
      session.qteOutcome = "PARRY_PARTIAL";
    } else {
      session.qteOutcome = "GUARD_BREAK";
    }
    session.qteResolved = true;
    session.minigame = null;
    startRivalAnimFromQte();
  }

  function tryAddParryNode(nodeId, fromDrag) {
    if (!session || session.phase !== "PARRY_SWIPE" || !session.minigame || session.minigame.resolved) return;
    const mg = session.minigame;
    if (mg.playerPath.indexOf(nodeId) !== -1) return;
    mg.playerPath.push(nodeId);
    if (fromDrag && mg.playerPath.length >= 2) mg.draggedMulti = true;
    if (typeof SFX !== "undefined" && SFX.parryNode) SFX.parryNode(mg.playerPath.length - 1);
    if (mg.playerPath.length >= mg.target.length) {
      resolveParryMinigame();
    }
  }

  function startCounterMinigame() {
    if (!session) return;
    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    const len = getCounterPatternLength();
    const seq = generateCounterSequence(len);
    const leadInDur = reduced ? 0.58 : 0.45;
    session.minigame = {
      kind: "counter",
      pads: seq.pads,
      cueTimes: seq.cueTimes,
      watchDur: seq.watchDur + (reduced ? 0.20 : 0),
      leadInDur: leadInDur,
      inputDur: seq.replayDur + leadInDur + 0.35 + (reduced ? 0.35 : 0),
      lastCuedIdx: -1,
      tapIndex: 0,
      tapScores: [],
      tapFeedback: [],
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
    const sub = document.getElementById("minigameSub");
    if (title) title.textContent = "LISTEN & WATCH (" + len + " TAPS)";
    if (sub) sub.textContent = "Copy the rhythm and order";
    const fill = document.getElementById("minigameTimerFill");
    if (fill) fill.style.width = "0%";
    showActionDeck("minigame");
    setBattleLog("Memorize the " + len + "-beat Counter rhythm");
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
    const pScalar = getPerHitScalar(session.playerWeapon.speed);
    const basePlayerHit = Math.max(8, Math.round(30 * pScalar * (m.pEff / Math.max(1, m.rEff)) * (0.94 + Math.random() * 0.12)));

    let outcome = "COUNTER_WHIFF";
    let mult = 0;
    if (seqHits === n && tight === n && marv >= needMarv) {
      outcome = "COUNTER_GODLIKE";
      mult = Math.max(1.35, Math.min(1.50, 1.35 + (score - 0.85) * 1.0));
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

    session.counterResult = { score: score, seqHits: seqHits, tight: tight, marv: marv, n: n, counterDmg: mult > 0 ? Math.max(4, Math.round(basePlayerHit * mult)) : 0, mult: mult };
    session.qteOutcome = outcome;
    session.qteResolved = true;
    session.minigame = null;
    startRivalAnimFromQte();
  }

  function handleCounterPadTap(padIdx) {
    if (!session || session.phase !== "COUNTER_TAP" || !session.minigame || session.minigame.resolved) return;
    const mg = session.minigame;
    const idx = mg.tapIndex;
    if (idx >= mg.pads.length) return;
    const expectedPad = mg.pads[idx];
    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    const winMult = reduced ? 1.2 : 1.0;
    const elapsedReplay = session.phaseTime - mg.leadInDur;
    const targetRel = mg.cueTimes[idx] - mg.cueTimes[0];
    const errMs = Math.abs(elapsedReplay - targetRel) * 1000;

    let tapVal = 0;
    let label = "MISS";
    let col = "#ff5c6c";
    if (padIdx === expectedPad.id) {
      mg.seqHits++;
      if (errMs <= 55) {
        tapVal = 1.0; mg.tightHits++; mg.marvHits++; label = "MARVELOUS"; col = "#ffd447";
      } else if (errMs <= 110 * winMult) {
        tapVal = 0.82; mg.tightHits++; label = "PERFECT"; col = "#6ee787";
      } else if (errMs <= 200 * winMult) {
        tapVal = 0.50; mg.tightHits++; label = "GOOD"; col = "#4fd1e8";
      } else if (errMs <= 280) {
        tapVal = 0.22; label = "OFF-BEAT"; col = "#ff9f43";
      } else {
        tapVal = 0.08; label = "LATE/EARLY"; col = "#ff79c6";
      }
      if (typeof SFX !== "undefined" && SFX.counterCue) SFX.counterCue(expectedPad.freq);
    } else {
      if (typeof SFX !== "undefined" && SFX.guardBreak) SFX.guardBreak();
      label = "WRONG";
    }
    mg.tapScores.push(tapVal);
    mg.tapFeedback.push({ x: expectedPad.x, y: expectedPad.y, text: label, color: col, time: 0 });
    mg.tapIndex++;
    if (mg.tapIndex >= mg.pads.length) {
      resolveCounterMinigame();
    }
  }

  function drawMinigameCanvas() {
    const canvas = document.getElementById("minigameCanvas");
    if (!canvas || !session || !session.minigame) return;
    const mg = session.minigame;
    const ctx = canvas.getContext("2d");
    const lw = mg.kind === "counter" ? COUNTER_W : PARRY_W;
    const lh = mg.kind === "counter" ? COUNTER_H : PARRY_H;
    syncHiDPICanvas(canvas, ctx, lw, lh);

    ctx.fillStyle = "#120f20";
    ctx.fillRect(0, 0, lw, lh);

    if (mg.kind === "parry") {
      const watchPhase = session.phase === "PARRY_WATCH";
      const showCount = watchPhase
        ? Math.min(mg.target.length, Math.floor(Math.max(0, session.phaseTime - 0.14) / ((mg.watchDur - 0.22) / Math.max(1, mg.target.length))) + 1)
        : 0;

      // Draw watch preview lines OR player's swipe path
      const drawSeq = watchPhase ? mg.target.slice(0, showCount) : mg.playerPath;
      if (drawSeq.length >= 2) {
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

      for (let i = 0; i < 9; i++) {
        const pt = getParryNodePos(i);
        const wIdx = watchPhase ? drawSeq.indexOf(i) : -1;
        const pIdx = !watchPhase ? mg.playerPath.indexOf(i) : -1;
        const activeWatch = wIdx !== -1;
        const activePlay = pIdx !== -1;
        const isLatest = activeWatch && wIdx === showCount - 1;

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, isLatest ? 23 : 19, 0, Math.PI * 2);
        ctx.fillStyle = activeWatch ? "rgba(255, 212, 71, 0.25)" : (activePlay ? "rgba(79, 209, 232, 0.26)" : "#1d1931");
        ctx.fill();
        ctx.lineWidth = isLatest ? 3.5 : 2.5;
        ctx.strokeStyle = activeWatch ? "#ffd447" : (activePlay ? "#4fd1e8" : "#49406e");
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = activeWatch ? "#ffe88f" : (activePlay ? "#7ff0ff" : "#7c739e");
        ctx.fill();

        if (activeWatch) {
          ctx.fillStyle = "#120d1d";
          ctx.font = "900 10px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(wIdx + 1), pt.x, pt.y);
        }
      }
    } else if (mg.kind === "counter") {
      const watchPhase = session.phase === "COUNTER_WATCH";
      const elapsedReplay = session.phaseTime - mg.leadInDur;

      // Subtle rhythm guide bar at top
      const barY = 10;
      ctx.fillStyle = "#211c36";
      ctx.fillRect(16, barY, COUNTER_W - 32, 8);
      if (!watchPhase) {
        const span = Math.max(0.5, (mg.cueTimes[mg.cueTimes.length - 1] - mg.cueTimes[0]) + 0.35);
        const rel = elapsedReplay / span;
        if (elapsedReplay < 0) {
          const leadPct = 1 - Math.abs(elapsedReplay) / Math.max(0.1, mg.leadInDur);
          ctx.fillStyle = "#ff9f43";
          ctx.fillRect(16, barY, (COUNTER_W - 32) * Math.max(0, leadPct), 8);
        } else {
          ctx.fillStyle = "#6ee787";
          ctx.fillRect(16, barY, (COUNTER_W - 32) * Math.max(0, Math.min(1, rel)), 8);
        }
        // Beat tick markers
        for (let i = 0; i < mg.cueTimes.length; i++) {
          const bx = 16 + ((mg.cueTimes[i] - mg.cueTimes[0]) / span) * (COUNTER_W - 32);
          ctx.fillStyle = i < mg.tapIndex ? "#4a4366" : "#ffd447";
          ctx.fillRect(bx - 1.5, barY - 2, 3, 12);
        }
      } else {
        ctx.fillStyle = "#ffd447";
        ctx.fillRect(16, barY, (COUNTER_W - 32) * Math.min(1, session.phaseTime / Math.max(0.1, mg.watchDur)), 8);
      }

      for (let i = 0; i < mg.pads.length; i++) {
        const p = mg.pads[i];
        let lit = 0;
        if (watchPhase) {
          const dtCue = session.phaseTime - mg.cueTimes[i];
          if (dtCue >= 0 && dtCue <= 0.34) lit = 1 - dtCue / 0.34;
        }
        const alreadyDone = !watchPhase && i < mg.tapIndex;
        const isCurrentRing = !watchPhase && elapsedReplay >= -0.05 && i === mg.tapIndex;
        const rBase = 24;

        ctx.beginPath();
        ctx.arc(p.x, p.y, rBase + lit * 6, 0, Math.PI * 2);
        ctx.fillStyle = lit > 0.05
          ? ("rgba(255, 212, 71, " + (0.28 + lit * 0.55).toFixed(2) + ")")
          : (alreadyDone ? "#191529" : "#221d38");
        ctx.fill();
        ctx.lineWidth = lit > 0.05 ? 3.5 : 2.5;
        ctx.strokeStyle = lit > 0.05 ? "#ffd447" : (alreadyDone ? "#36304d" : "#6a6091");
        ctx.stroke();

        // Subtle shrinking beat cue ring on next expected pad once lead-in ends
        if (isCurrentRing && !watchPhase) {
          const targetRel = mg.cueTimes[i] - mg.cueTimes[0];
          const toGo = targetRel - elapsedReplay;
          if (toGo >= -0.25 && toGo <= 0.65) {
            const ringR = rBase + Math.max(0, toGo) * 34;
            ctx.beginPath();
            ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
            ctx.strokeStyle = Math.abs(toGo) <= 0.08 ? "rgba(255, 212, 71, 0.72)" : "rgba(110, 231, 135, 0.38)";
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = lit > 0.05 ? "#fff6c2" : (alreadyDone ? "#3c3657" : "#9c94c0");
        ctx.fill();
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
    if (!canvas) return;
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
          if (Math.hypot(pt.x - np.x, pt.y - np.y) <= 25) {
            tryAddParryNode(i, false);
            break;
          }
        }
        drawMinigameCanvas();
      } else if (session.phase === "COUNTER_TAP" && mg.kind === "counter") {
        e.preventDefault();
        const pt = canvasEventToLogical(canvas, e, COUNTER_W, COUNTER_H);
        let hitIdx = -1;
        let bestDist = 30;
        for (let i = 0; i < mg.pads.length; i++) {
          const d = Math.hypot(pt.x - mg.pads[i].x, pt.y - mg.pads[i].y);
          if (d <= bestDist) { bestDist = d; hitIdx = mg.pads[i].id; }
        }
        if (hitIdx !== -1) handleCounterPadTap(hitIdx);
        else handleCounterPadTap(-1);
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
        const direct = Math.hypot(pt.x - np.x, pt.y - np.y) <= 25;
        const along = prev ? distPointToSeg(np.x, np.y, prev.x, prev.y, pt.x, pt.y) <= 18 : false;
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
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    minigameBindings = { canvas: canvas, onDown: onDown, onMove: onMove, onUp: onUp };
  }

  function detachMinigameListeners() {
    if (!minigameBindings) return;
    const b = minigameBindings;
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

    const titleEl = document.getElementById("bResultTitle");
    const subEl = document.getElementById("bResultSub");
    const rewEl = document.getElementById("bResultReward");
    const unlockEl = document.getElementById("bUnlockBanner");
    const sellBtn = document.getElementById("bSellAfterWinBtn");
    const portEl = document.getElementById("bResultPortrait");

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
    const antiFlexBonus = (outcome === "WIN" && session.playerWeapon && session.playerWeapon.isAntiSynergy) ? (baseReward + discoBonus) : 0;
    const totalReward = outcome === "WIN" ? (baseReward + discoBonus + antiFlexBonus + wagerProfit) : 0;
    const payout = outcome === "WIN" ? (wager + totalReward) : 0;
    const newWins = outcome === "WIN" ? ((session.playerWeapon.wins || 0) + 1) : (session.playerWeapon.wins || 0);
    const nextStreak = getStreakChallenge(newWins);
    const supplyDrop = !!(outcome === "WIN" && session.rival.isGateBoss);

    if (unlockEl) {
      const unlocks = [];
      if (outcome === "WIN") {
        if (antiFlexBonus > 0) unlocks.push("ANTI-SYNERGY 2x BASE");
        if (session.rival.unlocksTier) unlocks.push("TIER " + session.rival.unlocksTier + " UNLOCKED");
        if (session.rival.unlocksMutation) {
          const um = typeof getMutation === "function" ? getMutation(session.rival.unlocksMutation) : null;
          unlocks.push("MUTATION: " + (um ? um.name.toUpperCase() : session.rival.unlocksMutation.toUpperCase()));
        }
        if (supplyDrop) unlocks.push("+2 PARRY · +1 COUNTER");
      }
      if (unlocks.length) {
        unlockEl.style.display = "block";
        unlockEl.textContent = unlocks.join(" · ");
      } else {
        unlockEl.style.display = "none";
      }
    }

    if (outcome === "WIN") {
      if (typeof SFX !== "undefined" && SFX.star) SFX.star();
      if (typeof Music !== "undefined" && Music.setState) Music.setState("victory");
      if (titleEl) {
        titleEl.textContent = m.isUnderdog ? "UNDERDOG VICTORY" : "VICTORY";
        titleEl.style.color = "var(--gold)";
      }
      if (subEl) {
        subEl.textContent = session.playerWeapon.name + " now has " + newWins + " win" + (newWins === 1 ? "" : "s") +
          " (+" + Math.round((nextStreak.resaleMult - 1) * 100) + "% resale)";
      }
      if (rewEl) {
        if (wager > 0) rewEl.textContent = "WON ★" + payout + " (Stake ★" + wager + " + ★" + totalReward + " gain)";
        else rewEl.textContent = "+★" + totalReward + (discoBonus > 0 ? (" (Disco +★" + discoBonus + ")") : "");
        rewEl.style.color = "var(--green)";
      }
      if (sellBtn) sellBtn.style.display = "inline-flex";
    } else if (outcome === "GATE_DEFEAT") {
      if (typeof SFX !== "undefined" && SFX.defeat) SFX.defeat();
      if (titleEl) {
        titleEl.textContent = "BOSS TOO TOUGH";
        titleEl.style.color = "var(--orange)";
      }
      if (subEl) {
        const wInfo = getTypeInfo(m.rType);
        const hintWeaks = typeof TypeSystem !== "undefined" ? TypeSystem.getWeaknesses(wInfo.id) : [];
        const hintTxt = hintWeaks.length ? (" Try " + hintWeaks[0] + " weapons.") : " Try higher Precision or a Mutation.";
        subEl.textContent = "Weapon returned safely (no shatter)." + hintTxt;
      }
      if (rewEl) {
        rewEl.textContent = wager > 0 ? ("NO SHATTER · WAGER LOST (-★" + wager + ")") : "NO SHATTER · ★0 LOST";
        rewEl.style.color = wager > 0 ? "var(--red)" : "var(--cyan)";
      }
      if (sellBtn) sellBtn.style.display = "none";
    } else if (outcome === "SHIELD_SAVE") {
      if (typeof SFX !== "undefined" && SFX.shieldSave) SFX.shieldSave();
      if (titleEl) { titleEl.textContent = "DUCT-TAPE SAVE"; titleEl.style.color = "var(--cyan)"; }
      if (subEl) subEl.textContent = "Insurance Shield saved " + session.playerWeapon.name + ".";
      if (rewEl) {
        rewEl.textContent = wager > 0 ? ("WEAPON SAVED · WAGER LOST (-★" + wager + ")") : "WEAPON SAVED (SHIELD USED)";
        rewEl.style.color = wager > 0 ? "var(--red)" : "var(--cyan)";
      }
      if (sellBtn) sellBtn.style.display = "none";
    } else {
      if (typeof SFX !== "undefined" && SFX.defeat) SFX.defeat();
      if (titleEl) { titleEl.textContent = "WEAPON SHATTERED"; titleEl.style.color = "var(--red)"; }
      if (subEl) subEl.textContent = session.rival.name + " broke " + session.playerWeapon.name + ". Slot freed.";
      if (rewEl) {
        rewEl.textContent = wager > 0 ? ("WAGER LOST (-★" + wager + ")") : "0 COINS";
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
        wagerProfit: wagerProfit,
        payout: payout,
        totalReward: totalReward,
        supplyDrop: supplyDrop,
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
    if (!active || paused || !session || session.phase !== "RIVAL_QTE" || session.qteResolved || session.phaseGuardSec > 0) return;
    const mode = kind === "dodge" ? "brace" : kind;
    if (mode === "parry") {
      const stk = getCurrentStock("parry");
      if ((session.parryUsesLeft || 0) <= 0 || stk <= 0) {
        if (typeof SFX !== "undefined" && SFX.denied) SFX.denied();
        return;
      }
      session.parryUsesLeft = Math.max(0, (session.parryUsesLeft || 0) - 1);
      session.localParryStock = Math.max(0, (session.localParryStock || 0) - 1);
      if (typeof session.onTacticalSpent === "function") {
        try { session.onTacticalSpent("parry"); } catch (_) {}
      }
      emitCheckpoint();
      updateDefenseDeckButtons(false);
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
      session.localCounterStock = Math.max(0, (session.localCounterStock || 0) - 1);
      if (typeof session.onTacticalSpent === "function") {
        try { session.onTacticalSpent("counter"); } catch (_) {}
      }
      emitCheckpoint();
      updateDefenseDeckButtons(false);
      startCounterMinigame();
      return;
    }
    // Free BRACE (88% dmg)
    session.qteResolved = true;
    updateDefenseDeckButtons(false);
    session.qteOutcome = "BRACE";
    startRivalAnimFromQte();
  }

  function startRivalAnimFromQte() {
    if (!session) return;
    const rBase = (session.rival.tierId === "boss" || session.rival.isGateBoss) ? 34 : (session.rival.tierId === "highroller" ? 30 : 26);
    const rScalar = getPerHitScalar(session.rival.weapon.speed);
    const mutMult = session.pendingBossMut ? 1.25 : 1.0;
    const pHasSlippy = session.playerWeapon && Array.isArray(session.playerWeapon.traits) && session.playerWeapon.traits.indexOf("SLIPPY") !== -1;
    const rawDmg = Math.max(10, Math.min(88, Math.round(rBase * rScalar * mutMult * (pHasSlippy ? 0.92 : 1.0) * (session.matchup.rEff / Math.max(1, session.matchup.pEff)) * (0.90 + Math.random() * 0.20))));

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
      const acc = (session.parryResult && session.parryResult.acc) || 0.5;
      const mit = Math.max(0.40, Math.min(0.68, 0.40 + ((acc - 0.50) / 0.50) * 0.28));
      finalDmg = Math.max(3, Math.round(rawDmg * (1 - mit)));
    } else if (oc === "GUARD_BREAK") {
      finalDmg = Math.round(rawDmg * 1.15);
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
      finalDmg = Math.round(rawDmg * 1.10);
      counterDmg = 0;
    } else if (oc === "BRACE") {
      finalDmg = Math.max(4, Math.round(rawDmg * 0.88));
    } else {
      finalDmg = rawDmg;
    }

    session.pendingRivalDmg = finalDmg;
    session.pendingRivalRawDmg = rawDmg;
    session.pendingCounterDmg = counterDmg;
    session.counterPlayerFirst = playerFirst;
    session.phase = "RIVAL_ANIM";
    session.phaseTime = 0;
    session.rivalHitApplied = false;
    showActionDeck("qte");
    updateDefenseDeckButtons(false);
  }

  function enterKoBeat(outcome) {
    if (!session) return;
    const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
    session.phase = "KO_BEAT";
    session.phaseTime = 0;
    session.pendingOutcome = outcome;
    session.koBeatDur = reduced ? 0.20 : 0.58;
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
    const canvas = document.getElementById("battleCanvas");
    if (!canvas || !session) return;
    const ctx = canvas.getContext("2d");
    syncHiDPICanvas(canvas, ctx, CW, CH);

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
    bg.addColorStop(0.72, session.rival.isGateBoss ? "#3e1c47" : "#2c1f4d");
    bg.addColorStop(0.73, "#1b162d");
    bg.addColorStop(1, "#120d1d");
    ctx.fillStyle = bg;
    ctx.fillRect(-10, -10, CW + 20, CH + 20);

    ctx.fillStyle = "rgba(92, 225, 230, 0.08)";
    ctx.beginPath(); ctx.moveTo(52, 0); ctx.lineTo(156, 162); ctx.lineTo(18, 162); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255, 121, 198, 0.08)";
    ctx.beginPath(); ctx.moveTo(CW - 52, 0); ctx.lineTo(CW - 18, 162); ctx.lineTo(CW - 156, 162); ctx.closePath(); ctx.fill();

    ctx.fillStyle = "#3f3269";
    ctx.fillRect(0, 158, CW, 3);
    ctx.fillStyle = "rgba(255, 212, 71, 0.28)";
    ctx.fillRect(CW / 2 - 2, 162, 4, 52);

    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath(); ctx.ellipse(88, 178, 54, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(272, 178, 54, 11, 0, 0, Math.PI * 2); ctx.fill();

    let px = 88, py = 120 + Math.sin(session.tick * 0.09) * 3.0, pRot = -0.05, pAlpha = 1;
    let rx = 272, ry = 120 + Math.sin(session.tick * 0.09 + 1.8) * 3.0, rRot = 0.05, rAlpha = 1;
    let activeMotionBeam = null;
    let activeProj = null;
    let activeDrop = null;
    let activeSwingArc = null;

    if (session.phase === "PLAYER_ANIM" || session.phase === "PLAYER_MUT_ANIM") {
      const dur = session.phase === "PLAYER_MUT_ANIM" ? 0.62 : 0.48;
      const p = Math.min(1, session.phaseTime / dur);
      const motion = (session.playerWeapon && session.playerWeapon.motion) || "swing";
      if (motion === "beam" && session.phase === "PLAYER_ANIM") {
        px = 80 + (reduced ? 0 : Math.sin(session.tick * 1.6) * 2.5);
        if (p >= 0.16 && p <= 0.80) activeMotionBeam = { x0: px + 36, x1: 256, y: py - 4, color: getTypeInfo(session.matchup.pType).color };
        if (p >= 0.42 && p < 0.72) { rx = 272 + Math.sin(p * 30) * 8; rRot = 0.22; }
      } else if (motion === "shoot" && session.phase === "PLAYER_ANIM") {
        px = p < 0.45 ? (88 - Math.sin((p / 0.45) * Math.PI) * 16) : 88;
        if (p >= 0.15 && p <= 0.58) activeProj = { x: 112 + ((p - 0.15) / 0.43) * 150, y: 114, color: getTypeInfo(session.matchup.pType).color };
        if (p >= 0.45 && p < 0.75) { rx = 272 + Math.sin(p * 28) * 8; rRot = 0.22; }
      } else if (motion === "drop" && session.phase === "PLAYER_ANIM") {
        px = 88; pRot = -0.35 * Math.sin(p * Math.PI);
        if (p >= 0.18 && p <= 0.62) activeDrop = { x: 272, y: -16 + ((p - 0.18) / 0.44) * 130, color: getTypeInfo(session.matchup.pType).color };
        if (p >= 0.46 && p < 0.78) { rx = 272; ry = 128; rRot = 0.28; }
      } else if (p < 0.45) {
        const k = p / 0.45;
        px = 88 + k * 142;
        py = 120 - Math.sin(k * Math.PI) * (session.phase === "PLAYER_MUT_ANIM" ? 36 : 28);
        pRot = (motion === "spin") ? k * Math.PI * 5 : k * 0.48;
        if (motion === "swing" && k > 0.45) activeSwingArc = { x: px + 10, y: py, dir: 1, color: "#ffd447" };
      } else {
        const k = (p - 0.45) / 0.55;
        px = 230 - k * 142;
        py = 120 - Math.sin(k * Math.PI) * 10;
        pRot = (motion === "spin") ? (1 - k) * Math.PI * 3 : (1 - k) * 0.48;
        if (k < 0.5) { rx = 272 + Math.sin(k * 28) * 9; rRot = 0.22; }
      }
    } else if (session.phase === "RIVAL_TELEGRAPH" || session.phase === "RIVAL_QTE") {
      rx = 286 + (reduced ? 0 : Math.sin(session.tick * 0.5) * 2);
      rRot = 0.22;
    } else if (session.phase === "RIVAL_ANIM") {
      const p = Math.min(1, session.phaseTime / 0.48);
      const rMotion = (session.rival.weapon && session.rival.weapon.motion) || "swing";
      if (rMotion === "beam") {
        rx = 278 + (reduced ? 0 : Math.sin(session.tick * 1.6) * 2.5);
        if (p >= 0.16 && p <= 0.80) activeMotionBeam = { x0: 104, x1: rx - 36, y: ry - 4, color: getTypeInfo(session.matchup.rType).color };
      } else if (rMotion === "shoot") {
        rx = p < 0.45 ? (272 + Math.sin((p / 0.45) * Math.PI) * 16) : 272;
        if (p >= 0.15 && p <= 0.58) activeProj = { x: 248 - ((p - 0.15) / 0.43) * 150, y: 114, color: getTypeInfo(session.matchup.rType).color };
      } else if (p < 0.45) {
        const k = p / 0.45;
        rx = 272 - k * 142;
        ry = 120 - Math.sin(k * Math.PI) * 28;
        rRot = (rMotion === "spin") ? -k * Math.PI * 5 : -k * 0.42;
        if (rMotion === "swing" && k > 0.45) activeSwingArc = { x: rx - 10, y: ry, dir: -1, color: "#ff79c6" };
      } else {
        const k = (p - 0.45) / 0.55;
        rx = 130 + k * 142;
        ry = 120 - Math.sin(k * Math.PI) * 10;
        rRot = (rMotion === "spin") ? -(1 - k) * Math.PI * 3 : -(1 - k) * 0.42;
        if (k < 0.5 && session.qteOutcome !== "PARRY_PERFECT" && session.qteOutcome !== "PARRY") {
          px = 88 - Math.sin(k * 28) * 9;
          pRot = -0.22;
        }
      }
      if (session.qteOutcome === "PARRY_PERFECT" || session.qteOutcome === "PARRY") {
        px = 70;
        pAlpha = 0.92;
      }
    } else if (session.phase === "KO_BEAT") {
      if (session.pendingOutcome === "WIN") { rAlpha = 0.35; rRot = 0.95; ry = 148; }
      else if (session.pendingOutcome === "SHATTERED") { pAlpha = 0.28; pRot = -0.95; py = 150; }
    } else if (session.phase === "DONE") {
      if (session.outcome === "WIN") { rAlpha = 0.25; rRot = 1.2; ry = 152; }
      else if (session.outcome === "SHATTERED") { pAlpha = 0.15; pRot = -1.2; py = 154; }
    }

    // Status tints
    if (session.rivalFreezeTimer > 0) {
      ctx.fillStyle = "rgba(168, 249, 255, 0.22)";
      ctx.beginPath(); ctx.arc(272, 118, 60, 0, Math.PI * 2); ctx.fill();
    } else if (session.rivalSlowTimer > 0) {
      ctx.fillStyle = "rgba(180, 255, 107, 0.18)";
      ctx.beginPath(); ctx.arc(272, 118, 60, 0, Math.PI * 2); ctx.fill();
    }

    // Draw hero-sized player weapon (118x118 logical, ~354x354 physical on 3x DPR!)
    ctx.save();
    ctx.globalAlpha = pAlpha;
    ctx.translate(Math.round(px), Math.round(py));
    ctx.rotate(pRot);
    if (typeof FusionRenderer !== "undefined") {
      FusionRenderer.drawAnimatedWeapon(ctx, session.playerWeapon, -59, -59, 118, session.tick);
    }
    if (session.playerFlash > 0) {
      ctx.fillStyle = reduced ? "rgba(255, 255, 255, 0.22)" : "rgba(255, 255, 255, 0.72)";
      ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill();
    }
    if (session.voidAutoParry) {
      ctx.strokeStyle = "#9b5de5";
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke();
    } else if (session.playerWeapon.insured && session.outcome !== "SHATTERED") {
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    // Draw hero-sized rival weapon (flipped)
    ctx.save();
    ctx.globalAlpha = rAlpha;
    ctx.translate(Math.round(rx), Math.round(ry));
    ctx.rotate(rRot);
    ctx.scale(-1, 1);
    if (typeof FusionRenderer !== "undefined") {
      FusionRenderer.drawAnimatedWeapon(ctx, session.rival.weapon, -59, -59, 118, session.tick + 17);
    }
    if (session.rivalFlash > 0) {
      ctx.fillStyle = reduced ? "rgba(255, 255, 255, 0.22)" : "rgba(255, 255, 255, 0.72)";
      ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Active motion FX
    if (activeSwingArc) {
      ctx.save();
      ctx.strokeStyle = activeSwingArc.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      if (activeSwingArc.dir > 0) ctx.arc(activeSwingArc.x - 18, activeSwingArc.y + 8, 44, -1.1, 0.4);
      else ctx.arc(activeSwingArc.x + 18, activeSwingArc.y + 8, 44, Math.PI - 0.4, Math.PI + 1.1);
      ctx.stroke();
      ctx.restore();
    }
    if (activeMotionBeam) {
      const bw = Math.max(8, activeMotionBeam.x1 - activeMotionBeam.x0);
      ctx.fillStyle = activeMotionBeam.color;
      ctx.fillRect(activeMotionBeam.x0, activeMotionBeam.y - 10, bw, 20);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(activeMotionBeam.x0, activeMotionBeam.y - 3, bw, 6);
    }
    if (activeProj) {
      ctx.fillStyle = "#120d1d";
      ctx.beginPath(); ctx.arc(activeProj.x, activeProj.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = activeProj.color;
      ctx.beginPath(); ctx.arc(activeProj.x, activeProj.y, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(activeProj.x - 2.5, activeProj.y - 2.5, 3, 0, Math.PI * 2); ctx.fill();
    }
    if (activeDrop) {
      ctx.fillStyle = "#120d1d";
      ctx.fillRect(activeDrop.x - 18, activeDrop.y - 14, 36, 28);
      ctx.fillStyle = activeDrop.color;
      ctx.fillRect(activeDrop.x - 15, activeDrop.y - 11, 30, 22);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(activeDrop.x - 12, activeDrop.y - 8, 9, 6);
    }

    // Embedded Live HD Avatars!
    if (typeof AvatarRenderer !== "undefined" && AvatarRenderer.drawBattleAvatar) {
      const pOutcome = session.phase === "DONE" ? (session.outcome === "WIN" ? "win_gloat" : "ko_cry") : null;
      const rOutcome = session.phase === "DONE" ? (session.outcome === "WIN" ? "ko_cry" : "win_gloat") : null;
      AvatarRenderer.drawBattleAvatar(ctx, session.playerAvatarId || "player", 8, 8, 48, {
        hpPct: session.playerHp / Math.max(1, session.playerMaxHp),
        outcome: pOutcome,
        hitFlash: session.playerFlash,
        tick: session.tick,
        isRightSide: false,
        reducedMotion: reduced
      });
      AvatarRenderer.drawBattleAvatar(ctx, session.rival.customerId || "knight", CW - 56, 8, 48, {
        hpPct: session.rivalHp / Math.max(1, session.rivalMaxHp),
        outcome: rOutcome,
        hitFlash: session.rivalFlash,
        tick: session.tick,
        isRightSide: true,
        reducedMotion: reduced
      });
    }

    // Compact comic Rival Speech Bubble (fixed word-wrap order!)
    if (session.bubble && session.bubble.text) {
      ctx.save();
      const bx = 64;
      const by = 10;
      const bw = CW - 128;
      const bh = 38;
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
      ctx.moveTo(bx + bw - 1, by + 14);
      ctx.lineTo(bx + bw + 8, by + 19);
      ctx.lineTo(bx + bw - 1, by + 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const words = session.bubble.text.split(" ");
      let l1 = "";
      let l2 = "";
      for (let wi = 0; wi < words.length; wi++) {
        if (!l2 && (l1 + " " + words[wi]).trim().length <= 32) l1 = (l1 + " " + words[wi]).trim();
        else l2 = (l2 + " " + words[wi]).trim();
      }
      if (l2.length > 32) l2 = l2.slice(0, 30) + "..";
      ctx.fillStyle = "#120d1d";
      ctx.font = "700 10.5px 'Trebuchet MS', 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (l2) {
        ctx.fillText(l1, bx + bw / 2, by + 13);
        ctx.fillText(l2, bx + bw / 2, by + 26);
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
      ctx.translate(CW / 2, 66);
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
      ctx.font = "900 32px sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#120d1d";
      ctx.strokeText("!", 272, 68);
      ctx.fillText("!", 272, 68);
    } else if ((session.phase === "RIVAL_QTE" || session.phase === "PARRY_WATCH" || session.phase === "PARRY_SWIPE" || session.phase === "COUNTER_WATCH" || session.phase === "COUNTER_TAP") && !reduced) {
      const pulse = 0.5 + 0.5 * Math.sin(session.tick * 0.22);
      ctx.strokeStyle = (session.phase === "COUNTER_WATCH" || session.phase === "COUNTER_TAP") ? "rgba(110, 231, 135, 0.6)" : "rgba(255, 202, 58, 0.55)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(CW / 2, 114, 24 + pulse * 10, 0, Math.PI * 2); ctx.stroke();
    }

    if (session.phase === "COMBAT_CHARGE") {
      ctx.fillStyle = "rgba(255, 212, 71, 0.48)";
      ctx.font = "700 12px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("CHARGING...", CW / 2, 204);
    } else if (session.phase === "READY_STRIKE") {
      ctx.fillStyle = "rgba(255, 212, 71, 0.65)";
      ctx.font = "800 14px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("STRIKE!", CW / 2, 204);
    }

    const fScale = typeof session.lastFrameScale === "number" ? session.lastFrameScale : 1;
    if (session.shieldFlash > 0) {
      ctx.save();
      ctx.globalAlpha = session.shieldFlash;
      ctx.fillStyle = "rgba(92, 225, 230, 0.35)";
      ctx.beginPath(); ctx.arc(88, 120, 66, 0, Math.PI * 2); ctx.fill();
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

    if (paused) {
      session.lastTs = 0;
      drawArenaFrame();
      if (session) rafId = requestAnimationFrame(loop);
      return;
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
      const rSticky = session.rival.weapon && Array.isArray(session.rival.weapon.traits) && session.rival.weapon.traits.indexOf("STICKY") !== -1;
      const pSticky = session.playerWeapon && Array.isArray(session.playerWeapon.traits) && session.playerWeapon.traits.indexOf("STICKY") !== -1;
      const rMod = (session.rivalFreezeTimer > 0 ? 0 : (session.rivalSlowTimer > 0 ? 0.65 : 1.0)) * (pSticky ? 0.92 : 1.0);
      const pMod = rSticky ? 0.92 : 1.0;
      session.playerGauge = Math.min(100, session.playerGauge + (100 / pCd) * pMod * dt);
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
          addPopup(220, 62, "KO!", "#ffd447", 1.6);
          setBattleLog("KO! " + session.rival.name + "'s weapon goes flying");
          enterKoBeat("WIN");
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
          addPopup(220, 62, "KO!", "#ffd447", 1.6);
          enterKoBeat("WIN");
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
          session.qteOutcome = "PARRY_PERFECT";
          session.qteResolved = true;
          startRivalAnimFromQte();
        } else {
          session.phase = "RIVAL_QTE";
          session.phaseTime = 0;
          session.phaseGuardSec = 0.08;
          updateDefenseDeckButtons(true);
          setBattleLog("BRACE (free), PARRY (pattern), or COUNTER (rhythm)");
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
        if (typeof SFX !== "undefined" && SFX.parryNode) SFX.parryNode(shown);
      }
      const fill = document.getElementById("minigameTimerFill");
      if (fill) fill.style.width = Math.min(100, (session.phaseTime / Math.max(0.1, mg.watchDur)) * 100).toFixed(1) + "%";
      drawMinigameCanvas();
      if (session.phaseTime >= mg.watchDur) {
        session.phase = "PARRY_SWIPE";
        session.phaseTime = 0;
        const title = document.getElementById("minigameTitle");
        const sub = document.getElementById("minigameSub");
        if (title) title.textContent = "SWIPE THE PATTERN";
        if (sub) sub.textContent = "Drag or tap the " + mg.target.length + " dots in order";
        setBattleLog("Copy the Parry pattern");
        drawMinigameCanvas();
      }
    } else if (active && session.phase === "PARRY_SWIPE" && session.minigame) {
      session.phaseTime += dt;
      const mg = session.minigame;
      const fill = document.getElementById("minigameTimerFill");
      const remPct = Math.max(0, 100 - (session.phaseTime / Math.max(0.1, mg.inputDur)) * 100);
      if (fill) fill.style.width = remPct.toFixed(1) + "%";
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
      const fill = document.getElementById("minigameTimerFill");
      if (fill) fill.style.width = Math.min(100, (session.phaseTime / Math.max(0.1, mg.watchDur)) * 100).toFixed(1) + "%";
      drawMinigameCanvas();
      if (session.phaseTime >= mg.watchDur) {
        session.phase = "COUNTER_TAP";
        session.phaseTime = 0;
        const title = document.getElementById("minigameTitle");
        const sub = document.getElementById("minigameSub");
        if (title) title.textContent = "REPEAT THE RHYTHM";
        if (sub) sub.textContent = "Tap the pads in order on the beat";
        setBattleLog("Wait for lead-in, then tap in rhythm");
        drawMinigameCanvas();
      }
    } else if (active && session.phase === "COUNTER_TAP" && session.minigame) {
      session.phaseTime += dt;
      const mg = session.minigame;
      for (let i = mg.tapFeedback.length - 1; i >= 0; i--) {
        mg.tapFeedback[i].time += dt;
        if (mg.tapFeedback[i].time >= 0.55) mg.tapFeedback.splice(i, 1);
      }
      const fill = document.getElementById("minigameTimerFill");
      const remPct = Math.max(0, 100 - (session.phaseTime / Math.max(0.1, mg.inputDur)) * 100);
      if (fill) fill.style.width = remPct.toFixed(1) + "%";
      drawMinigameCanvas();
      if (session.phaseTime >= mg.inputDur) {
        resolveCounterMinigame();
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

        const oc = session.qteOutcome;
        const rCol = getTypeInfo(session.matchup.rType).color;
        if (oc === "PARRY_PERFECT" || oc === "PARRY") {
          if (typeof SFX !== "undefined" && SFX.parry) SFX.parry();
          session.playerGauge = Math.min(100, session.playerGauge + 15);
          session.rivalFlash = 3;
          session.trauma = Math.min(1, session.trauma + 0.42);
          session.hitStopFrames = 4;
          spawnParticles(160, 80, "#ffd447", 24, 4.2);
          addPopup(110, 42, "PERFECT! 0 DMG", "#ffd447", 1.2);
          addPopup(110, 62, "+15 ATB", "#5ce1e6", 0.9);
          triggerBanner("PERFECT PARRY", "0 DAMAGE · +15 ATB", "#ffd447", "#0d3a4d", 0.92);
          setBattleLog("Perfect Parry — 0 damage taken");
        } else if (oc === "PARRY_CLEAN") {
          if (typeof SFX !== "undefined" && SFX.parry) SFX.parry();
          session.playerHp = Math.max(0, session.playerHp - session.pendingRivalDmg);
          session.trauma = Math.min(1, session.trauma + 0.28);
          spawnParticles(150, 80, "#4fd1e8", 16, 3.2);
          addPopup(100, 46, "DEFLECT -" + session.pendingRivalDmg, "#4fd1e8", 1.05);
          triggerBanner("CLEAN DEFLECT", "REDUCED DAMAGE", "#4fd1e8", "#10283d", 0.80);
          setBattleLog("Clean Deflect — took only " + session.pendingRivalDmg);
        } else if (oc === "PARRY_PARTIAL") {
          if (typeof SFX !== "undefined" && SFX.dodge) SFX.dodge();
          session.playerHp = Math.max(0, session.playerHp - session.pendingRivalDmg);
          session.playerFlash = 2;
          spawnParticles(120, 80, "#4fd1e8", 12, 2.8);
          addPopup(96, 48, "PARTIAL -" + session.pendingRivalDmg, "#8ae8ff", 1.0);
          triggerBanner("PARTIAL PARRY", "CHIPPED -" + session.pendingRivalDmg, "#8ae8ff", "#162638", 0.78);
          setBattleLog("Partial Parry — mitigated part of the hit");
        } else if (oc === "COUNTER_GODLIKE") {
          if (typeof SFX !== "undefined" && SFX.crit) SFX.crit();
          session.rivalHp = Math.max(0, session.rivalHp - session.pendingCounterDmg);
          if (session.rivalHp > 0) session.playerHp = Math.max(0, session.playerHp - session.pendingRivalDmg);
          session.playerGauge = Math.min(100, session.playerGauge + 20);
          session.rivalFlash = 5;
          session.trauma = Math.min(1, session.trauma + 0.65);
          session.hitStopFrames = 5;
          spawnParticles(226, 78, "#ffd447", 28, 4.5);
          addPopup(226, 46, "GODLIKE -" + session.pendingCounterDmg, "#ffd447", 1.25);
          if (session.rivalHp > 0) addPopup(96, 48, "-" + session.pendingRivalDmg, "#6ee787", 0.95);
          triggerBanner("GODLIKE COUNTER", "HIT -" + session.pendingCounterDmg + " · +20 ATB", "#ffd447", "#143d2b", 0.95);
          setBattleLog("Godlike Counter — struck first for " + session.pendingCounterDmg);
        } else if (oc === "COUNTER_SHARP") {
          if (typeof SFX !== "undefined" && SFX.parry) SFX.parry();
          session.rivalHp = Math.max(0, session.rivalHp - session.pendingCounterDmg);
          if (session.rivalHp > 0) session.playerHp = Math.max(0, session.playerHp - session.pendingRivalDmg);
          session.rivalFlash = 4;
          session.trauma = Math.min(1, session.trauma + 0.48);
          session.hitStopFrames = 4;
          spawnParticles(226, 78, "#6ee787", 20, 3.8);
          addPopup(226, 48, "COUNTER -" + session.pendingCounterDmg, "#6ee787", 1.15);
          if (session.rivalHp > 0) addPopup(96, 48, "-" + session.pendingRivalDmg, "#ff9f43", 0.95);
          triggerBanner("SHARP COUNTER", "STRUCK FIRST -" + session.pendingCounterDmg, "#6ee787", "#0f3d2e", 0.88);
          setBattleLog("Sharp Counter — struck first for " + session.pendingCounterDmg);
        } else if (oc === "COUNTER_CLASH") {
          if (typeof SFX !== "undefined" && SFX.effect) SFX.effect(session.rival.weapon.effect);
          session.playerHp = Math.max(0, session.playerHp - session.pendingRivalDmg);
          if (session.playerHp > 0 && session.pendingCounterDmg > 0) {
            session.rivalHp = Math.max(0, session.rivalHp - session.pendingCounterDmg);
            addPopup(226, 52, "CHIP -" + session.pendingCounterDmg, "#6ee787", 0.95);
          }
          session.playerFlash = 3;
          session.trauma = Math.min(1, session.trauma + 0.36);
          addPopup(92, 48, "-" + session.pendingRivalDmg, "#ff9f43", 1.05);
          triggerBanner("COUNTER CLASH", "TRADED BLOWS", "#ff9f43", "#3d220d", 0.82);
          setBattleLog("Counter Clash — traded blows");
        } else if (oc === "COUNTER_WHIFF" || oc === "GUARD_BREAK") {
          if (typeof SFX !== "undefined" && SFX.guardBreak) SFX.guardBreak();
          session.playerHp = Math.max(0, session.playerHp - session.pendingRivalDmg);
          session.playerFlash = 4;
          session.trauma = Math.min(1, session.trauma + 0.56);
          spawnParticles(92, 78, rCol, 20, 3.6);
          addPopup(92, 30, oc === "COUNTER_WHIFF" ? "WHIFFED" : "GUARD BREAK", "#ff5c6c", 1.0);
          addPopup(92, 48, "-" + session.pendingRivalDmg, "#ff5c6c", 1.12);
          triggerBanner(oc === "COUNTER_WHIFF" ? "COUNTER WHIFF" : "GUARD BROKEN", oc === "COUNTER_WHIFF" ? "110% PUNISH" : "115% DAMAGE", "#ff5c6c", "#420d16", 0.86);
          setBattleLog("Defense broken — took " + session.pendingRivalDmg);
        } else if (oc === "BRACE") {
          if (typeof SFX !== "undefined" && SFX.effect) SFX.effect(session.rival.weapon.effect);
          session.playerHp = Math.max(0, session.playerHp - session.pendingRivalDmg);
          session.playerFlash = 2;
          session.trauma = Math.min(1, session.trauma + 0.34);
          spawnParticles(92, 78, rCol, 14, 3.0);
          addPopup(92, 48, "BRACE -" + session.pendingRivalDmg, "#c8c2e0", 1.02);
          setBattleLog("Braced — took " + session.pendingRivalDmg);
        } else {
          session.playerHp = Math.max(0, session.playerHp - session.pendingRivalDmg);
          if (typeof SFX !== "undefined" && SFX.effect) SFX.effect(session.rival.weapon.effect);
          session.trauma = Math.min(1, session.trauma + (session.rival.tierId === "boss" || session.rival.isGateBoss ? 0.58 : 0.42));
          session.playerFlash = 3;
          spawnParticles(92, 78, rCol, 16, 3.2);
          addPopup(92, 48, "-" + session.pendingRivalDmg, "#ff5c6c", 1.08);
          setBattleLog("Direct hit — took " + session.pendingRivalDmg);
        }
        updateHpUI();
        updateAtbUI();
      }
      if (session.phaseTime >= 0.48) {
        if (session.playerHp <= 0 && !session.counterPlayerFirst) {
          if (session.rival.noShatter) {
            addPopup(96, 62, "KNOCKED BACK", "#ff9f43", 1.2);
            enterKoBeat("GATE_DEFEAT");
          } else if (session.playerWeapon.insured) {
            session.shieldFlash = 1.0; session.trauma = 0.72; session.hitStopFrames = 5;
            spawnParticles(76, 82, "#5ce1e6", 30, 4.2);
            addPopup(100, 56, "SAVED BY TAPE", "#5ce1e6", 1.15);
            enterKoBeat("SHIELD_SAVE");
          } else {
            session.trauma = 0.92; session.hitStopFrames = 6; session.playerFlash = 5;
            spawnParticles(76, 82, "#ff5c6c", 34, 4.8);
            addPopup(96, 62, "SHATTERED", "#ff5c6c", 1.35);
            enterKoBeat("SHATTERED");
          }
        } else if (session.rivalHp <= 0) {
          addPopup(220, 62, "KO!", "#ffd447", 1.4);
          enterKoBeat("WIN");
        } else if (session.playerHp <= 0) {
          if (session.rival.noShatter) {
            addPopup(96, 62, "KNOCKED BACK", "#ff9f43", 1.2);
            enterKoBeat("GATE_DEFEAT");
          } else if (session.playerWeapon.insured) {
            session.shieldFlash = 1.0; session.trauma = 0.72; session.hitStopFrames = 5;
            spawnParticles(76, 82, "#5ce1e6", 30, 4.2);
            addPopup(100, 56, "SAVED BY TAPE", "#5ce1e6", 1.15);
            enterKoBeat("SHIELD_SAVE");
          } else {
            session.trauma = 0.92; session.hitStopFrames = 6; session.playerFlash = 5;
            spawnParticles(76, 82, "#ff5c6c", 34, 4.8);
            addPopup(96, 62, "SHATTERED", "#ff5c6c", 1.35);
            enterKoBeat("SHATTERED");
          }
        } else {
          session.rivalGauge = 0;
          emitCheckpoint();
          enterCombatCharge();
        }
      }
    } else if (active && session.phase === "KO_BEAT") {
      session.phaseTime += dt;
      if (session.phaseTime >= (session.koBeatDur || 0.58)) {
        finishBattle(session.pendingOutcome || "WIN");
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
    if (typeof FusionRenderer !== "undefined" && FusionRenderer.preloadWeapon) {
      FusionRenderer.preloadWeapon(playerWeapon);
      FusionRenderer.preloadWeapon(rival.weapon);
    }
    const matchup = estimateMatchup(playerWeapon, rival);
    const pMaxHp = getWeaponMaxHp(playerWeapon);
    const rMaxHp = rival.maxHp || 100;
    const isBossFight = !!(rival.isGateBoss || rival.isRoamingBoss || rival.tierId === "boss");
    const wagerSpec = computeWagerSpec(playerWeapon, rival, o.playerCoins != null ? o.playerCoins : 999999, o.wagerMode || "low");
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
      localParryStock: o.parryStock != null ? o.parryStock : 3,
      localCounterStock: o.counterStock != null ? o.counterStock : 2,
      parryUsesLeft: (rs && typeof rs.parryUsesLeft === "number") ? rs.parryUsesLeft : 2,
      counterUsesLeft: (rs && typeof rs.counterUsesLeft === "number") ? rs.counterUsesLeft : (isBossFight ? 2 : 1),
      minigame: null,
      parryResult: null,
      counterResult: null,
      pendingCounterDmg: 0,
      counterPlayerFirst: false,
      pendingOutcome: null,
      koBeatDur: 0.58,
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
      playerGauge: rs ? (rs.playerGauge || 0) : Math.min(85, 68 + (Array.isArray(playerWeapon.traits) && playerWeapon.traits.indexOf("LOUD") !== -1 ? 10 : 0)),
      rivalGauge: rs ? (rs.rivalGauge || 0) : Math.min(85, 24 + (rival.weapon && Array.isArray(rival.weapon.traits) && rival.weapon.traits.indexOf("LOUD") !== -1 ? 10 : 0)),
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
      forfeitBtn.disabled = false;
      forfeitBtn.classList.remove("confirming");
      forfeitBtn.dataset.confirming = "0";
      forfeitBtn.textContent = wager > 0 ? ("EXIT -★" + wager) : "EXIT";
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
      }
    };
    window.addEventListener("keydown", keyHandler);
    rafId = requestAnimationFrame(loop);
  }

  function stopBattle() {
    active = false;
    paused = false;
    session = null;
    detachMinigameListeners();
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
    MAX_PARRY_STOCK: MAX_PARRY_STOCK,
    MAX_COUNTER_STOCK: MAX_COUNTER_STOCK,
    getParryCost: getParryCost,
    getCounterCost: getCounterCost,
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
    computeWagerSpec: computeWagerSpec,
    setMatchupObserver: setMatchupObserver,
    estimateMatchup: estimateMatchup,
    createThemedRival: createThemedRival,
    generateRivals: generateRivals,
    startBattle: startBattle,
    stopBattle: stopBattle,
    setPaused: setPaused,
    debugGetMinigameState: debugGetMinigameState,
    isActive: function () { return !!active; },
    getActiveCombatants: function () { return session ? { playerWeapon: session.playerWeapon, rival: session.rival } : null; },
    getSessionSnapshot: getSessionSnapshot,
    forfeitBattle: forfeitBattle,
    triggerStrike: triggerStrike,
    triggerMutation: triggerMutation,
    triggerQte: triggerQte
  };
})();
