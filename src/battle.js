/* ============================================================================
   SILLY WEAPON FORGE v3 - 5-TYPE BATTLE RING, RIVAL SCOUTING & CLASH ARENA
   Plain ES6 browser script (relies on items.js, recipes.js, customers.js, sfx.js)
   ============================================================================ */

const BattleSystem = (() => {
  const BASE_RACK_SLOTS = 5;
  const MAX_RACK_SLOTS = 10;
  const RACK_SLOT_COSTS = [350, 1100, 3200, 9000, 24000];
  const SHIELD_COST = 180;
  function getShieldCost(maxUnlockedTier) {
    const t = Math.max(1, maxUnlockedTier || 1);
    if (t <= 1) return 45;
    if (t === 2) return 95;
    return SHIELD_COST;
  }
  const MAX_SHIELDS = 3;
  const REROLL_COST = 20;

  const TYPE_RING_ORDER = ["WATER", "FIRE", "SILLY", "HEAVY", "ELECTRIC"];

  const BATTLE_TYPES = {
    WATER: {
      id: "WATER", label: "WATER", color: "#5ce1e6", dark: "#0a2f36",
      beats: "FIRE", weakTo: "ELECTRIC", verb: "puts out"
    },
    FIRE: {
      id: "FIRE", label: "FIRE", color: "#ff6b4a", dark: "#3b140d",
      beats: "SILLY", weakTo: "WATER", verb: "burns"
    },
    SILLY: {
      id: "SILLY", label: "SILLY", color: "#ff79c6", dark: "#381229",
      beats: "HEAVY", weakTo: "FIRE", verb: "trips"
    },
    HEAVY: {
      id: "HEAVY", label: "HEAVY", color: "#ffd447", dark: "#362807",
      beats: "ELECTRIC", weakTo: "SILLY", verb: "smashes"
    },
    ELECTRIC: {
      id: "ELECTRIC", label: "ELECTRIC", color: "#b388ff", dark: "#22143d",
      beats: "WATER", weakTo: "HEAVY", verb: "zaps"
    }
  };

  const FIRE_IDS = [
    "toaster", "waffleiron", "hotsauce", "firework", "jetpack",
    "nitrocan", "dragonchili", "phoenixfeather", "lavalamp"
  ];
  const ELECTRIC_IDS = [
    "magnet", "giantmagnet", "teslacoil", "plasmaglobe", "laserpointer",
    "shrinkray", "xraygoggles", "drone", "hoverboard", "alienraygun",
    "lightninghammer", "pixelsword", "trafficlight", "portalring", "vacuum"
  ];

  const RIVAL_TIERS = [
    { id: "rookie", label: "ROOKIE", cls: "tier-rookie", powerMult: 0.76, prizeMult: 0.75, tierOffset: 0, hpMult: 0.85 },
    { id: "contender", label: "CONTENDER", cls: "tier-contender", powerMult: 0.98, prizeMult: 1.15, tierOffset: 0, hpMult: 1.00 },
    { id: "highroller", label: "HIGH-ROLLER", cls: "tier-highroller", powerMult: 1.32, prizeMult: 1.75, tierOffset: 1, hpMult: 1.20 },
    { id: "boss", label: "ARENA BOSS", cls: "tier-boss", powerMult: 1.68, prizeMult: 2.65, tierOffset: 1, hpMult: 1.45 }
  ];

  const BASE_PRIZES_BY_TIER = [0, 24, 65, 145, 320, 720];

  const RIVAL_TAUNTS = {
    knight: [
      "En garde! Hope thy duct tape holds!",
      "Prepare to taste backyard chivalry!"
    ],
    clown: [
      "HONK! Ready to get embarrassed in front of the crowd?",
      "Don't slip! Actually, DO slip — it's hilarious!"
    ],
    ninja: [
      "You won't even see my silly swing coming.",
      "Stealth check: 100. Mercy check: 0."
    ],
    grandma: [
      "Stand tall, dearie — Grandma plays for keeps!",
      "Time for a proper kitchen smackdown!"
    ],
    alien: [
      "PREPARE TO BE BONKED, EARTHLING!",
      "My scanner says your weapon lacks sparkle!"
    ],
    collector: [
      "Oooh, nice piece! Mind if I wreck it for my trophy shelf?",
      "Winner takes the glory — and the appraisal!"
    ],
    scientist: [
      "For science! Stand still while I test this hypothesis!",
      "Safety goggles optional. Winning mandatory!"
    ],
    dj: [
      "Let's drop the beat AND your HP bar!",
      "This battle is going straight on my highlight reel!"
    ],
    pirate: [
      "YARR! Hand over those shiny arena coins, matey!",
      "Prepare to walk the cardboard plank!"
    ],
    principal: [
      "Bring that contraption here — it's detention time!",
      "No running, no shouting, MAXIMUM SMACKDOWN!"
    ]
  };

  function getWeaponBattleType(weapon) {
    if (!weapon) return "HEAVY";
    const eff = weapon.baseEffect || weapon.effect || "whack";
    const items = Array.isArray(weapon.items) ? weapon.items : [];
    const hasItem = function (list) {
      for (let i = 0; i < items.length; i++) {
        if (list.indexOf(items[i]) !== -1) return true;
      }
      return false;
    };

    if (eff === "water" || eff === "freeze" || eff === "slime" || eff === "ink") return "WATER";
    if (eff === "boom" || hasItem(FIRE_IDS)) return "FIRE";
    if (eff === "zap" || eff === "laser" || hasItem(ELECTRIC_IDS)) return "ELECTRIC";
    if (eff === "poof" || eff === "slip" || eff === "honk" || eff === "sonic" || eff === "glitter" || eff === "sticky") return "SILLY";
    return "HEAVY";
  }

  function getTypeInfo(typeId) {
    return BATTLE_TYPES[typeId] || BATTLE_TYPES.HEAVY;
  }

  function getTypeMatchup(atkType, defType) {
    const a = getTypeInfo(atkType);
    if (a.beats === defType) {
      return { mult: 1.5, tag: "SUPER EFFECTIVE!", cls: "super" };
    }
    if (a.weakTo === defType) {
      return { mult: 0.78, tag: "NOT EFFECTIVE", cls: "weak" };
    }
    return { mult: 1.0, tag: "NEUTRAL", cls: "neutral" };
  }

  function getWeaponMaxHp(weapon) {
    if (!weapon) return 75;
    const mt = Math.max(1, Math.min(5, weapon.maxTier || 1));
    const base = [0, 75, 92, 100, 115, 135][mt] || 75;
    return base + (weapon.mutation ? 10 : 0);
  }

  function getWeaponCombatPower(weapon) {
    if (!weapon) return 26;
    const bt = getWeaponBattleType(weapon);
    const eff = weapon.eff || 10;
    const silly = weapon.silly || 10;
    const mt = weapon.maxTier || 1;
    const coreStat = (bt === "SILLY")
      ? Math.max(eff, Math.round(silly * 0.92))
      : Math.round(eff * 0.80 + silly * 0.20);
    const tierBase = [0, 26, 66, 115, 178, 255][mt] || 26;
    let rating = tierBase + Math.round(coreStat * (0.38 + mt * 0.14));
    if (weapon.isStar) rating = Math.round(rating * 1.12);
    if (weapon.mutation) rating = Math.round(rating * (1.12 + weapon.mutation.tier * 0.06));
    return Math.max(24, rating);
  }

  function getStreakChallenge(wins) {
    const w = Math.max(0, Math.floor(wins || 0));
    if (w === 0) {
      return { wins: 0, rivalBoost: 1.00, greenWidth: 0.30, goldWidth: 0.11, barSpeed: 1.00, resaleMult: 1.00, prizeMult: 1.00, label: "" };
    }
    if (w === 1) {
      return { wins: 1, rivalBoost: 1.12, greenWidth: 0.24, goldWidth: 0.085, barSpeed: 1.16, resaleMult: 1.25, prizeMult: 1.20, label: "1 WIN" };
    }
    if (w === 2) {
      return { wins: 2, rivalBoost: 1.26, greenWidth: 0.19, goldWidth: 0.068, barSpeed: 1.32, resaleMult: 1.50, prizeMult: 1.40, label: "2 WINS" };
    }
    if (w === 3) {
      return { wins: 3, rivalBoost: 1.44, greenWidth: 0.14, goldWidth: 0.052, barSpeed: 1.48, resaleMult: 1.75, prizeMult: 1.65, label: "3-WIN CHAMP" };
    }
    if (w === 4) {
      return { wins: 4, rivalBoost: 1.65, greenWidth: 0.10, goldWidth: 0.038, barSpeed: 1.66, resaleMult: 2.00, prizeMult: 1.95, label: "4-WIN CHAMP" };
    }
    if (w === 5) {
      return { wins: 5, rivalBoost: 1.90, greenWidth: 0.07, goldWidth: 0.028, barSpeed: 1.85, resaleMult: 2.30, prizeMult: 2.30, label: "5-WIN LEGEND" };
    }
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

  function estimateMatchup(playerWeapon, rival) {
    const pType = getWeaponBattleType(playerWeapon);
    const rType = rival.battleType || getWeaponBattleType(rival.weapon);
    const pMatch = getTypeMatchup(pType, rType);
    const rMatch = getTypeMatchup(rType, pType);
    const streak = getStreakChallenge(playerWeapon && playerWeapon.wins ? playerWeapon.wins : 0);

    const pRaw = getWeaponCombatPower(playerWeapon);
    let rBasePower = rival.power;
    const baseTierArr = [0, 54, 110, 195, 305, 450];
    if (rival.tierCap && playerWeapon && playerWeapon.maxTier && playerWeapon.maxTier < rival.tierCap) {
      const effTier = (rival.tierCap + playerWeapon.maxTier) / 2;
      const lo = Math.max(1, Math.min(5, Math.floor(effTier)));
      const hi = Math.max(1, Math.min(5, Math.ceil(effTier)));
      const blendedTierPow = (baseTierArr[lo] + baseTierArr[hi]) / 2;
      const wPow = typeof rival.rawWeaponPower === "number" ? rival.rawWeaponPower : rival.power;
      rBasePower = Math.max(28, Math.round((blendedTierPow * 0.72 + wPow * 0.28) * (rival.rtPowerMult || 1)));
    }
    const rRaw = Math.round(rBasePower * streak.rivalBoost);
    const pEff = pRaw * pMatch.mult;
    const rEff = rRaw * rMatch.mult;
    const ratio = pEff / Math.max(1, rEff);
    const winChance = Math.max(8, Math.min(94, Math.round(100 / (1 + Math.exp(-3.4 * (ratio - 1.0))))));
    const isUnderdog = winChance < 40;
    const baseReward = Math.round(rival.basePrize * streak.prizeMult);
    const underdogBonus = isUnderdog ? Math.round(baseReward * 0.50) : 0;

    return {
      pType: pType,
      rType: rType,
      pMatch: pMatch,
      rMatch: rMatch,
      streak: streak,
      pRaw: pRaw,
      rRaw: rRaw,
      pEff: pEff,
      rEff: rEff,
      winChance: winChance,
      isUnderdog: isUnderdog,
      baseReward: baseReward,
      underdogBonus: underdogBonus,
      totalReward: baseReward + underdogBonus
    };
  }

  function pickRivalWeapon(targetTier, preferredType, usedKeys) {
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
        let weight = (dist === 0 ? 4 : 1) + (hasHD ? 5 : 0) + (bt === preferredType ? 6 : 0);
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

  function generateRivals(maxUnlockedTier) {
    const tierCap = Math.max(1, Math.min(5, maxUnlockedTier || 1));
    const custPool = CUSTOMERS.slice().sort(() => Math.random() - 0.5);
    const typeOrder = TYPE_RING_ORDER.slice().sort(() => Math.random() - 0.5);
    const usedKeys = {};
    const rivals = [];

    for (let i = 0; i < RIVAL_TIERS.length; i++) {
      const rt = RIVAL_TIERS[i];
      const cust = custPool[i % custPool.length];
      const targetTier = Math.max(1, Math.min(5, tierCap + (rt.tierOffset > 0 && Math.random() < 0.65 ? 1 : 0)));
      const w = pickRivalWeapon(targetTier, typeOrder[i % typeOrder.length], usedKeys);

      // Give Boss/High-Roller at T2+ an occasional mutation for extra flair
      if (tierCap >= 2 && rt.id === "boss" && typeof MUTATIONS !== "undefined") {
        const mutPool = MUTATIONS.filter(m => m.tier <= Math.min(5, tierCap));
        if (mutPool.length > 0 && Math.random() < 0.6) {
          const mut = mutPool[Math.floor(Math.random() * mutPool.length)];
          const mutated = craftWeapon(w.items[0], w.items[1], mut.id);
          if (mutated) {
            Object.assign(w, mutated);
          }
        }
      }

      const bt = getWeaponBattleType(w);
      const baseTierPow = [0, 54, 110, 195, 305, 450][tierCap] || 54;
      const baseTierHp = [0, 82, 110, 140, 178, 220][tierCap] || 82;
      const wPow = getWeaponCombatPower(w);
      const power = Math.max(28, Math.round((baseTierPow * 0.72 + wPow * 0.28) * rt.powerMult));
      const maxHp = Math.round(baseTierHp * (rt.hpMult || 1));
      const basePrize = Math.max(20, Math.round((BASE_PRIZES_BY_TIER[tierCap] || 24) * rt.prizeMult * (0.92 + Math.random() * 0.16)));
      const wager = rt.id === "boss" ? Math.max(15, Math.round(basePrize * 0.55)) : 0;
      const taunts = RIVAL_TAUNTS[cust.id] || ["Bring it on!"];
      const taunt = taunts[Math.floor(Math.random() * taunts.length)];

      rivals.push({
        id: "rv_" + Date.now() + "_" + i + "_" + Math.floor(Math.random() * 999),
        tierId: rt.id,
        tierLabel: rt.label,
        tierCls: rt.cls,
        customerId: cust.id,
        name: cust.name,
        taunt: taunt,
        weapon: w,
        battleType: bt,
        power: power,
        tierCap: tierCap,
        rtPowerMult: rt.powerMult,
        rawWeaponPower: wPow,
        maxHp: maxHp,
        basePrize: basePrize,
        wager: wager
      });
    }

    return rivals;
  }

  /* ==========================================================================
     INTERACTIVE CARTOON CLASH ARENA (Canvas + 1-Tap Crit Timing Bar)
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
        x: cx,
        y: cy,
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
      x: x,
      y: y,
      vy: -0.75,
      text: text,
      color: color || "#ffd447",
      scale: scale || 1,
      life: 54,
      maxLife: 54
    });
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

  function setBattleLog(msg) {
    const el = document.getElementById("battleLogLine");
    if (el) el.textContent = msg;
  }

  function randomizeCritZone() {
    if (!session) return;
    const g = session.matchup.streak.greenWidth;
    const margin = Math.max(0.18, g / 2 + 0.08);
    session.zoneCenter = margin + Math.random() * (1 - margin * 2);
    setCritZones(session.zoneCenter, g, session.matchup.streak.goldWidth);
  }

  function evaluateStrike() {
    if (!session) return { grade: "GOOD", mult: 1.0, color: "#6ee787", label: "HIT!" };
    const dist = Math.abs(session.markerPos - session.zoneCenter);
    const goldHalf = session.matchup.streak.goldWidth / 2;
    const greenHalf = session.matchup.streak.greenWidth / 2;
    if (dist <= goldHalf) {
      return { grade: "CRIT", mult: 1.50, color: "#ffd447", label: "PERFECT CRIT!" };
    }
    if (dist <= greenHalf) {
      return { grade: "GOOD", mult: 1.15, color: "#6ee787", label: "GOOD HIT!" };
    }
    return { grade: "MISS", mult: 0.78, color: "#b0a4d4", label: "GLANCING..." };
  }

  function finishBattle(outcome) {
    if (!session) return;
    session.phase = "DONE";
    session.outcome = outcome;
    active = false;

    const critSec = document.getElementById("critBarSection");
    const resBox = document.getElementById("battleResultBox");
    const titleEl = document.getElementById("bResultTitle");
    const subEl = document.getElementById("bResultSub");
    const rewEl = document.getElementById("bResultReward");
    const sellBtn = document.getElementById("bSellAfterWinBtn");
    const portEl = document.getElementById("bResultPortrait");

    if (critSec) critSec.style.display = "none";
    if (resBox) resBox.style.display = "flex";
    if (portEl && typeof SpriteEngine !== "undefined" && session.rival && session.rival.customerId) {
      const cid = session.rival.customerId;
      portEl.src = outcome === "WIN"
        ? (SpriteEngine.getCustomerDefeatURL ? SpriteEngine.getCustomerDefeatURL(cid) : SpriteEngine.getCustomerURL(cid))
        : SpriteEngine.getCustomerURL(cid);
      portEl.className = "b-res-portrait" + (SpriteEngine.hasHDCustomer && SpriteEngine.hasHDCustomer(cid) ? " hd-portrait" : "");
      portEl.alt = session.rival.name + (outcome === "WIN" ? " defeated" : " victorious");
    }

    const m = session.matchup;
    const wager = session.wager || 0;
    const payout = outcome === "WIN" ? (wager + m.totalReward) : 0;
    const newWins = outcome === "WIN" ? ((session.playerWeapon.wins || 0) + 1) : (session.playerWeapon.wins || 0);
    const nextStreak = getStreakChallenge(newWins);

    if (outcome === "WIN") {
      if (typeof SFX !== "undefined" && SFX.star) SFX.star();
      if (titleEl) {
        titleEl.textContent = m.isUnderdog ? "UNDERDOG VICTORY!!" : "VICTORY!!";
        titleEl.style.color = "var(--gold)";
      }
      if (subEl) {
        subEl.textContent = session.playerWeapon.name + " now has " + newWins + " win" + (newWins === 1 ? "" : "s") +
          " (+" + Math.round((nextStreak.resaleMult - 1) * 100) + "% resale! Next fights get tougher!)";
      }
      if (rewEl) {
        if (wager > 0) {
          rewEl.textContent = "WON ★" + payout + " (WAGER ★" + wager + " + ★" + m.totalReward + " PROFIT!)";
        } else {
          rewEl.textContent = m.isUnderdog
            ? ("+" + m.totalReward + " COINS (incl. +" + m.underdogBonus + " UPSET BONUS!)")
            : ("+" + m.totalReward + " COINS!");
        }
        rewEl.style.color = "var(--green)";
      }
      if (sellBtn) sellBtn.style.display = "inline-flex";
    } else if (outcome === "SHIELD_SAVE") {
      if (typeof SFX !== "undefined" && SFX.shieldSave) SFX.shieldSave();
      if (titleEl) {
        titleEl.textContent = "DUCT-TAPE SAVE!!";
        titleEl.style.color = "var(--cyan)";
      }
      if (subEl) {
        subEl.textContent = "Your Insurance Shield absorbed the final blow and saved " + session.playerWeapon.name + "!";
      }
      if (rewEl) {
        rewEl.textContent = wager > 0
          ? ("WEAPON SAVED · WAGER LOST (-★" + wager + ")")
          : "WEAPON RETURNED TO RACK (SHIELD USED)";
        rewEl.style.color = wager > 0 ? "var(--red)" : "var(--cyan)";
      }
      if (sellBtn) sellBtn.style.display = "none";
    } else {
      if (typeof SFX !== "undefined" && SFX.defeat) SFX.defeat();
      if (titleEl) {
        titleEl.textContent = "WEAPON SHATTERED!";
        titleEl.style.color = "var(--red)";
      }
      if (subEl) {
        subEl.textContent = session.rival.name + "'s " + session.rival.weapon.name + " broke your " + session.playerWeapon.name + ". Slot freed!";
      }
      if (rewEl) {
        rewEl.textContent = wager > 0
          ? ("WAGER LOST (-★" + wager + ") • FORGE A COUNTER!")
          : "0 COINS • FORGE A COUNTER!";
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
        totalReward: outcome === "WIN" ? m.totalReward : 0,
        underdogBonus: outcome === "WIN" ? m.underdogBonus : 0
      });
    }
  }

  function triggerStrike() {
    if (!active || !session || session.phase !== "READY_STRIKE") return;
    const res = evaluateStrike();
    const m = session.matchup;
    const dmg = Math.max(8, Math.min(82, Math.round(30 * (m.pEff / Math.max(1, m.rEff)) * res.mult * (0.92 + Math.random() * 0.16))));
    session.pendingPlayerDmg = dmg;
    session.pendingStrike = res;
    session.phase = "PLAYER_ANIM";
    session.phaseTime = 0;
    session.playerHitApplied = false;

    const btn = document.getElementById("strikeBtn");
    if (btn) btn.disabled = true;
    const fBtn = document.getElementById("forfeitBattleBtn");
    if (fBtn) fBtn.disabled = true;
    setBattleLog(res.label + " " + session.playerWeapon.name + " lunges!");
  }

  function forfeitBattle() {
    if (!active || !session || session.phase !== "READY_STRIKE") return null;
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

    // Background stadium gradient & floor
    const bg = ctx.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, "#1c1533");
    bg.addColorStop(0.66, "#2c1f4d");
    bg.addColorStop(0.67, "#1b162d");
    bg.addColorStop(1, "#120d1d");
    ctx.fillStyle = bg;
    ctx.fillRect(-10, -10, CW + 20, CH + 20);

    // Subtle arcade spotlights
    ctx.fillStyle = "rgba(92, 225, 230, 0.08)";
    ctx.beginPath();
    ctx.moveTo(45, 0); ctx.lineTo(135, 118); ctx.lineTo(20, 118); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255, 121, 198, 0.08)";
    ctx.beginPath();
    ctx.moveTo(275, 0); ctx.lineTo(300, 118); ctx.lineTo(185, 118); ctx.closePath(); ctx.fill();

    // Arena mat lines
    ctx.fillStyle = "#3f3269";
    ctx.fillRect(0, 114, CW, 3);
    ctx.fillStyle = "rgba(255, 212, 71, 0.28)";
    ctx.fillRect(CW / 2 - 2, 118, 4, 48);

    // Fighter ellipses on floor
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath(); ctx.ellipse(76, 134, 42, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(244, 134, 42, 9, 0, 0, Math.PI * 2); ctx.fill();

    // Compute animated positions
    let px = 76, py = 82 + Math.sin(session.tick * 0.09) * 3.5, pRot = -0.06, pAlpha = 1;
    let rx = 244, ry = 82 + Math.sin(session.tick * 0.09 + 1.8) * 3.5, rRot = 0.06, rAlpha = 1;

    if (session.phase === "PLAYER_ANIM") {
      const p = session.phaseTime / 28;
      if (p < 0.45) {
        const k = p / 0.45;
        px = 76 + k * 124;
        py = 82 - Math.sin(k * Math.PI) * 26;
        pRot = k * 0.42;
      } else {
        const k = (p - 0.45) / 0.55;
        px = 200 - k * 124;
        py = 82 - Math.sin(k * Math.PI) * 8;
        pRot = (1 - k) * 0.42;
        if (k < 0.5) {
          rx = 244 + Math.sin(k * 28) * 8;
          rRot = 0.22;
        }
      }
    } else if (session.phase === "RIVAL_ANIM") {
      const p = session.phaseTime / 30;
      if (p < 0.45) {
        const k = p / 0.45;
        rx = 244 - k * 124;
        ry = 82 - Math.sin(k * Math.PI) * 26;
        rRot = -k * 0.42;
      } else {
        const k = (p - 0.45) / 0.55;
        rx = 120 + k * 124;
        ry = 82 - Math.sin(k * Math.PI) * 8;
        rRot = -(1 - k) * 0.42;
        if (k < 0.5) {
          px = 76 - Math.sin(k * 28) * 8;
          pRot = -0.22;
        }
      }
    } else if (session.phase === "DONE") {
      if (session.outcome === "WIN") {
        rAlpha = 0.25;
        rRot = 1.2;
        ry = 114;
      } else if (session.outcome === "SHATTERED") {
        pAlpha = 0.15;
        pRot = -1.2;
        py = 116;
      }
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
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.fill();
    }
    if (session.playerWeapon.insured && session.outcome !== "SHATTERED") {
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Draw rival weapon (horizontally flipped to face player!)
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
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // VS crest in background center
    if (session.phase === "READY_STRIKE") {
      ctx.fillStyle = "rgba(255, 212, 71, 0.30)";
      ctx.font = "bold 16px 'Courier New', monospace";
      ctx.textAlign = "center";
      ctx.fillText("VS", CW / 2, 32);
    }

    // Shield Save bubble flash
    const fScale = typeof session.lastFrameScale === "number" ? session.lastFrameScale : 1;
    if (session.shieldFlash > 0) {
      ctx.save();
      ctx.globalAlpha = session.shieldFlash;
      ctx.fillStyle = "rgba(92, 225, 230, 0.35)";
      ctx.beginPath(); ctx.arc(76, 82, 52, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
      session.shieldFlash = Math.max(0, session.shieldFlash - 0.025 * fScale);
    }

    // Particles
    for (let i = session.particles.length - 1; i >= 0; i--) {
      const pt = session.particles[i];
      pt.x += pt.vx * fScale;
      pt.y += pt.vy * fScale;
      pt.vy += 0.14 * fScale;
      pt.life -= fScale;
      if (pt.life <= 0) {
        session.particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = pt.life / pt.maxLife;
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Floating popups
    for (let i = session.popups.length - 1; i >= 0; i--) {
      const pop = session.popups[i];
      pop.y += pop.vy * fScale;
      pop.life -= fScale;
      if (pop.life <= 0) {
        session.popups.splice(i, 1);
        continue;
      }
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

    if (session.hitStopFrames > 0) {
      session.hitStopFrames = Math.max(0, session.hitStopFrames - fScale);
      drawArenaFrame();
      if (session) rafId = requestAnimationFrame(loop);
      return;
    }

    if (active && session.phase === "READY_STRIKE") {
      const spd = 0.87 * session.matchup.streak.barSpeed * dt;
      session.markerPos += session.markerDir * spd;
      if (session.markerPos >= 1) {
        session.markerPos = 1;
        session.markerDir = -1;
      } else if (session.markerPos <= 0) {
        session.markerPos = 0;
        session.markerDir = 1;
      }
      const mEl = document.getElementById("critBarMarker");
      if (mEl) mEl.style.left = (session.markerPos * 100).toFixed(2) + "%";
    } else if (active && session.phase === "PLAYER_ANIM") {
      session.phaseTime += fScale;
      if (!session.playerHitApplied && session.phaseTime >= 13) {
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
        } else {
          if (typeof SFX !== "undefined" && SFX.effect) SFX.effect(session.playerWeapon.effect);
          session.trauma = Math.min(1, session.trauma + (st.grade === "GOOD" ? 0.36 : 0.18));
          session.rivalFlash = 2;
          spawnParticles(226, 78, pCol, 14, 3.0);
          addPopup(226, 48, "-" + session.pendingPlayerDmg, st.color, 1.0);
        }
        if (session.matchup.pMatch.cls === "super") {
          addPopup(226, 26, "SUPER EFFECTIVE!", "#6ee787", 0.85);
        } else if (session.matchup.pMatch.cls === "weak") {
          addPopup(226, 26, "NOT EFFECTIVE", "#ff9f43", 0.80);
        }
      }
      if (session.phaseTime >= 28) {
        if (session.rivalHp <= 0) {
          session.trauma = 0.95;
          session.hitStopFrames = 6;
          session.rivalFlash = 5;
          spawnParticles(240, 82, "#ffd447", 36, 4.8);
          addPopup(220, 62, "KO!!", "#ffd447", 1.6);
          setBattleLog("KO! " + session.rival.name + "'s weapon goes flying!");
          finishBattle("WIN");
        } else {
          // Prepare rival counter-attack (Bosses & High-Rollers hit noticeably harder)
          const rBase = session.rival.tierId === "boss" ? 34 : (session.rival.tierId === "highroller" ? 30 : 26);
          const rDmg = Math.max(10, Math.min(85, Math.round(rBase * (session.matchup.rEff / Math.max(1, session.matchup.pEff)) * (0.88 + Math.random() * 0.24))));
          session.pendingRivalDmg = rDmg;
          session.phase = "RIVAL_ANIM";
          session.phaseTime = 0;
          session.rivalHitApplied = false;
          setBattleLog(session.rival.name + " counters with " + session.rival.weapon.name + "!");
        }
      }
    } else if (active && session.phase === "RIVAL_ANIM") {
      session.phaseTime += fScale;
      if (!session.rivalHitApplied && session.phaseTime >= 13) {
        session.rivalHitApplied = true;
        session.playerHp = Math.max(0, session.playerHp - session.pendingRivalDmg);
        updateHpUI();
        const rCol = getTypeInfo(session.matchup.rType).color;
        if (typeof SFX !== "undefined" && SFX.effect) SFX.effect(session.rival.weapon.effect);
        session.trauma = Math.min(1, session.trauma + (session.rival.tierId === "boss" ? 0.58 : 0.42));
        session.playerFlash = 3;
        if (session.rival.tierId === "boss") session.hitStopFrames = 3;
        spawnParticles(92, 78, rCol, 16, 3.2);
        addPopup(92, 48, "-" + session.pendingRivalDmg, "#ff5c6c", 1.08);
      }
      if (session.phaseTime >= 30) {
        if (session.playerHp <= 0) {
          if (session.playerWeapon.insured) {
            session.shieldFlash = 1.0;
            session.trauma = 0.72;
            session.hitStopFrames = 5;
            spawnParticles(76, 82, "#5ce1e6", 30, 4.2);
            addPopup(100, 56, "SAVED BY TAPE!", "#5ce1e6", 1.15);
            setBattleLog("Duct-Tape Insurance Shield snaps into action and saves your weapon!");
            finishBattle("SHIELD_SAVE");
          } else {
            session.trauma = 0.92;
            session.hitStopFrames = 6;
            session.playerFlash = 5;
            spawnParticles(76, 82, "#ff5c6c", 34, 4.8);
            addPopup(96, 62, "SHATTERED!", "#ff5c6c", 1.35);
            setBattleLog("Oh no! Your weapon shattered in battle!");
            finishBattle("SHATTERED");
          }
        } else {
          // Next interactive strike round with freshly shifted crit zone!
          session.phase = "READY_STRIKE";
          session.markerPos = Math.random() < 0.5 ? 0.06 : 0.94;
          session.markerDir = session.markerPos < 0.5 ? 1 : -1;
          randomizeCritZone();
          const btn = document.getElementById("strikeBtn");
          if (btn) btn.disabled = false;
          const fBtn = document.getElementById("forfeitBattleBtn");
          if (fBtn) fBtn.disabled = false;
          setBattleLog("Tap STRIKE! in the gold zone for a 1.5x PERFECT CRIT!");
        }
      }
    }

    drawArenaFrame();
    if (session) {
      rafId = requestAnimationFrame(loop);
    }
  }

  function startBattle(playerWeapon, rival, onComplete) {
    stopBattle();
    if (typeof Music !== "undefined" && Music.setState) Music.setState("arena");
    const matchup = estimateMatchup(playerWeapon, rival);

    const pMaxHp = getWeaponMaxHp(playerWeapon);
    const rMaxHp = rival.maxHp || 100;
    const wager = rival.wager || 0;
    session = {
      playerWeapon: playerWeapon,
      rival: rival,
      matchup: matchup,
      onComplete: onComplete,
      phase: "READY_STRIKE",
      phaseTime: 0,
      tick: 0,
      lastTs: 0,
      lastFrameScale: 1,
      playerHp: pMaxHp,
      playerMaxHp: pMaxHp,
      rivalHp: rMaxHp,
      rivalMaxHp: rMaxHp,
      wager: wager,
      markerPos: 0.05,
      markerDir: 1,
      zoneCenter: 0.5,
      pendingPlayerDmg: 0,
      pendingRivalDmg: 0,
      pendingStrike: null,
      playerHitApplied: false,
      rivalHitApplied: false,
      trauma: 0,
      hitStopFrames: 0,
      playerFlash: 0,
      rivalFlash: 0,
      shieldFlash: 0,
      particles: [],
      popups: []
    };
    active = true;

    // Populate modal header & fighter info
    const titleEl = document.getElementById("bModalTitle");
    if (titleEl) titleEl.textContent = "VS " + rival.name.toUpperCase() + " (" + rival.tierLabel + ")";
    const mbEl = document.getElementById("bMatchupBadge");
    if (mbEl) {
      mbEl.textContent = matchup.pMatch.cls === "super" ? "1.5x SUPER EFFECTIVE!" : (matchup.pMatch.cls === "weak" ? "0.78x NOT EFFECTIVE" : "1.0x NEUTRAL");
      mbEl.className = "badge match-badge-" + matchup.pMatch.cls;
    }

    const pn = document.getElementById("bPlayerName");
    const pt = document.getElementById("bPlayerType");
    const rn = document.getElementById("bRivalName");
    const rt = document.getElementById("bRivalType");
    if (pn) pn.textContent = playerWeapon.name;
    if (pt) {
      pt.textContent = matchup.pType;
      pt.className = "btype-pill btype-" + matchup.pType;
    }
    if (rn) rn.textContent = rival.weapon.name;
    if (rt) {
      rt.textContent = matchup.rType;
      rt.className = "btype-pill btype-" + matchup.rType;
    }

    const hintEl = document.getElementById("critWindowHint");
    if (hintEl) {
      const wCount = playerWeapon.wins || 0;
      hintEl.textContent = wCount >= 3
        ? ("STREAK " + wCount + "! Needle-thin crit bar (" + matchup.streak.barSpeed.toFixed(2) + "x speed)!")
        : ("GOLD = 1.5x CRIT  •  GREEN = 1.15x GOOD  •  BAR SPEED " + matchup.streak.barSpeed.toFixed(1) + "x");
    }

    const critSec = document.getElementById("critBarSection");
    const resBox = document.getElementById("battleResultBox");
    const strikeBtn = document.getElementById("strikeBtn");
    const forfeitBtn = document.getElementById("forfeitBattleBtn");
    if (critSec) critSec.style.display = "flex";
    if (resBox) resBox.style.display = "none";
    if (strikeBtn) strikeBtn.disabled = false;
    if (forfeitBtn) {
      forfeitBtn.disabled = false;
      forfeitBtn.classList.remove("confirming");
      forfeitBtn.dataset.confirming = "0";
      forfeitBtn.textContent = wager > 0 ? ("FORFEIT (LOSE ★" + wager + ")") : "EXIT BATTLE";
    }

    updateHpUI();
    randomizeCritZone();
    setBattleLog((wager > 0 ? ("Wager ★" + wager + " in pot! ") : ('"' + rival.taunt + '" ')) + "Tap STRIKE!");

    const toastEl = document.getElementById("toast");
    if (toastEl) toastEl.classList.remove("show");
    const modal = document.getElementById("battleModal");
    if (modal) modal.classList.add("open");
    if (typeof document !== "undefined" && document.body) document.body.classList.add("modal-open");

    keyHandler = function (e) {
      if (e.code === "Space" && active && session && session.phase === "READY_STRIKE") {
        e.preventDefault();
        triggerStrike();
      }
    };
    window.addEventListener("keydown", keyHandler);

    rafId = requestAnimationFrame(loop);
  }

  function stopBattle() {
    active = false;
    session = null;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (keyHandler) {
      window.removeEventListener("keydown", keyHandler);
      keyHandler = null;
    }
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
    BATTLE_TYPES: BATTLE_TYPES,
    getWeaponBattleType: getWeaponBattleType,
    getTypeInfo: getTypeInfo,
    getTypeMatchup: getTypeMatchup,
    getWeaponCombatPower: getWeaponCombatPower,
    getStreakChallenge: getStreakChallenge,
    estimateMatchup: estimateMatchup,
    generateRivals: generateRivals,
    startBattle: startBattle,
    stopBattle: stopBattle,
    forfeitBattle: forfeitBattle,
    triggerStrike: triggerStrike
  };
})();
