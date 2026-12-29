/* ============================================================================
   SILLY WEAPON FORGE v4 - REAL-WORLD PHYSICS TYPES & INHERITABLE TRAITS
   ============================================================================ */

const TypeSystem = (() => {
  const TYPE_ORDER = ["WATER", "FIRE", "ELECTRIC", "METAL", "WOOD", "NEUTRAL"];

  const TYPES = {
    WATER: {
      id: "WATER", label: "WATER", color: "#4fd1e8", ink: "#052226", dark: "#0a2f36",
      icon: "💧", desc: "Wet, splashy, icy, and liquid."
    },
    FIRE: {
      id: "FIRE", label: "FIRE", color: "#ff6b4a", ink: "#2b0902", dark: "#3b140d",
      icon: "🔥", desc: "Flame, heat, spicy, and explosive."
    },
    ELECTRIC: {
      id: "ELECTRIC", label: "ELECTRIC", color: "#b388ff", ink: "#190838", dark: "#22143d",
      icon: "⚡", desc: "Zappy, magnetic, lasers, and sci-fi."
    },
    METAL: {
      id: "METAL", label: "METAL", color: "#ff9f43", ink: "#241000", dark: "#3b1f05",
      icon: "▲", desc: "Iron, rock, and solid blunt impact."
    },
    WOOD: {
      id: "WOOD", label: "WOOD", color: "#8ce84b", ink: "#0e2204", dark: "#163008",
      icon: "🪵", desc: "Wood, paper, rubber, cloth, and springs."
    },
    NEUTRAL: {
      id: "NEUTRAL", label: "NEUTRAL", color: "#cfa072", ink: "#1f1307", dark: "#2e2012",
      icon: "★", desc: "Everyday slapstick and prank gear."
    }
  };

  // Clean 1-to-1 real-world physics ring (each element has 1 Strength & 1 Weakness)
  // WATER > FIRE > METAL > WOOD > ELECTRIC > WATER
  const MATCHUP_MATRIX = {
    WATER: {
      FIRE: { mult: 1.5, cls: "super", tag: "SUPER EFFECTIVE!", verb: "douses flames!" },
      ELECTRIC: { mult: 0.75, cls: "weak", tag: "NOT EFFECTIVE", verb: "conducts shocks!" }
    },
    FIRE: {
      METAL: { mult: 1.5, cls: "super", tag: "SUPER EFFECTIVE!", verb: "melts metal!" },
      WATER: { mult: 0.75, cls: "weak", tag: "NOT EFFECTIVE", verb: "doused by water!" }
    },
    METAL: {
      WOOD: { mult: 1.5, cls: "super", tag: "SUPER EFFECTIVE!", verb: "chops & crushes wood!" },
      FIRE: { mult: 0.75, cls: "weak", tag: "NOT EFFECTIVE", verb: "melted by fire!" }
    },
    WOOD: {
      ELECTRIC: { mult: 1.5, cls: "super", tag: "SUPER EFFECTIVE!", verb: "insulates shocks!" },
      METAL: { mult: 0.75, cls: "weak", tag: "NOT EFFECTIVE", verb: "chopped by metal!" }
    },
    ELECTRIC: {
      WATER: { mult: 1.5, cls: "super", tag: "SUPER EFFECTIVE!", verb: "electrifies water!" },
      WOOD: { mult: 0.75, cls: "weak", tag: "NOT EFFECTIVE", verb: "grounded by wood!" }
    },
    NEUTRAL: {}
  };

  const PHYSICAL_TRAITS = {
    SLIPPY: {
      id: "SLIPPY", label: "SLIPPY", icon: "🍌", chip: "TRIP SLIDE", color: "#5ce1e6", ink: "#052226",
      desc: "Every 2nd rival attack trips: -30% dmg & -15% recovery."
    },
    STINKY: {
      id: "STINKY", label: "STINKY", icon: "☁️", chip: "STINK DOT", color: "#a3e635", ink: "#142402",
      desc: "Applies Stink (max 2x, 9s): 2.5% max HP dmg every 4.5s."
    },
    STICKY: {
      id: "STICKY", label: "STICKY", icon: "🩷", chip: "GOO SLOW", color: "#f472b6", ink: "#2b081b",
      desc: "Hits apply Goo (max 3x, 6s): -7% rival speed per stack."
    },
    LOUD: {
      id: "LOUD", label: "LOUD", icon: "📢", chip: "HORN BLAST", color: "#facc15", ink: "#2b2000",
      desc: "Start of fight: +22% your bar, -18% theirs, +25% 1st hit."
    },
    BOUNCY: {
      id: "BOUNCY", label: "BOUNCY", icon: "🏀", chip: "2ND BOING", color: "#38bdf8", ink: "#042230",
      desc: "Gold Crits & every 3rd hit bounce for +35% bonus dmg."
    },
    COSMIC: {
      id: "COSMIC", label: "COSMIC", icon: "🌌", chip: "WARP PIERCE", color: "#c084fc", ink: "#210a38",
      desc: "Ignores 0.75x weakness, +10% Void dmg, +12% Crit width."
    },
    ROYAL: {
      id: "ROYAL", label: "ROYAL", icon: "👑", chip: "GOLD BOUNTY", color: "#fbbf24", ink: "#291800",
      desc: "Start w/ 10% shield HP. Gold Crits drop +8% bonus coins."
    }
  };

  function getTypeInfo(typeId) {
    return (typeId && TYPES[typeId]) ? TYPES[typeId] : TYPES.NEUTRAL;
  }

  function getTraitInfo(traitId) {
    return (traitId && PHYSICAL_TRAITS[traitId]) ? PHYSICAL_TRAITS[traitId] : null;
  }

  function getTypeMatchup(atkType, defType) {
    const atk = (atkType && TYPES[atkType]) ? atkType : "NEUTRAL";
    const def = (defType && TYPES[defType]) ? defType : "NEUTRAL";
    const row = MATCHUP_MATRIX[atk];
    if (row && row[def]) {
      return {
        mult: row[def].mult,
        cls: row[def].cls,
        tag: row[def].tag,
        verb: row[def].verb
      };
    }
    return { mult: 1.0, cls: "neutral", tag: "NEUTRAL", verb: "" };
  }

  function getWeaponAttackMatchup(weapon, defType) {
    const primaryType = (weapon && weapon.battleType && TYPES[weapon.battleType]) ? weapon.battleType : "NEUTRAL";
    let res = Object.assign({}, getTypeMatchup(primaryType, defType), {
      usedType: primaryType,
      isHybridHit: false
    });
    if (weapon && weapon.secondaryType && TYPES[weapon.secondaryType] && weapon.secondaryType !== "NEUTRAL" && weapon.secondaryType !== primaryType) {
      const sec = getTypeMatchup(weapon.secondaryType, defType);
      if (sec.mult > res.mult) {
        res = {
          mult: sec.cls === "super" ? 1.35 : sec.mult,
          cls: sec.cls,
          tag: sec.cls === "super" ? "HYBRID EFFECTIVE!" : sec.tag,
          verb: sec.verb,
          usedType: weapon.secondaryType,
          isHybridHit: sec.cls === "super"
        };
      }
    }
    if (weapon && weapon.isBoosted && res.cls === "super") {
      const bonus = typeof weapon.boostSuperBonus === "number" ? weapon.boostSuperBonus : 0.15;
      res.mult = Math.min(1.75, Math.round((res.mult + bonus) * 100) / 100);
      res.tag = res.isHybridHit ? "OVERDRIVE HYBRID!" : "OVERDRIVE SUPER!";
    }
    if (weapon && Array.isArray(weapon.traits) && weapon.traits.indexOf("COSMIC") !== -1 && res.mult < 1.0) {
      res.mult = 1.0;
      res.cls = "neutral";
      res.tag = "WARP PIERCE!";
      res.verb = "warps past resistance!";
      res.cosmicPierced = true;
    }
    return res;
  }

  function getStrengths(typeId) {
    const row = MATCHUP_MATRIX[typeId];
    if (!row) return [];
    const out = [];
    for (let i = 0; i < TYPE_ORDER.length; i++) {
      const target = TYPE_ORDER[i];
      if (row[target] && row[target].cls === "super") out.push(target);
    }
    return out;
  }

  function getWeaknesses(typeId) {
    const out = [];
    for (let i = 0; i < TYPE_ORDER.length; i++) {
      const atk = TYPE_ORDER[i];
      const row = MATCHUP_MATRIX[atk];
      if (row && row[typeId] && row[typeId].cls === "super") out.push(atk);
    }
    return out;
  }

  function matchupKey(atkType, defType) {
    return ((atkType && TYPES[atkType]) ? atkType : "NEUTRAL") + ">" + ((defType && TYPES[defType]) ? defType : "NEUTRAL");
  }

  function deriveWeaponType(itemA, itemB, starOverride) {
    if (starOverride && TYPES[starOverride]) return starOverride;
    const tA = (itemA && itemA.physicsType && TYPES[itemA.physicsType]) ? itemA.physicsType : "NEUTRAL";
    const tB = (itemB && itemB.physicsType && TYPES[itemB.physicsType]) ? itemB.physicsType : "NEUTRAL";
    if (tA !== "NEUTRAL" && tB === "NEUTRAL") return tA;
    if (tB !== "NEUTRAL" && tA === "NEUTRAL") return tB;
    if (tA !== "NEUTRAL" && tB !== "NEUTRAL") return tA; // Slot 1 controls type!
    return "NEUTRAL";
  }

  function deriveWeaponTraits(itemA, itemB) {
    // Hard 0-1 trait cap with Slot 1 priority
    const lists = [
      (itemA && Array.isArray(itemA.traits)) ? itemA.traits : [],
      (itemB && Array.isArray(itemB.traits)) ? itemB.traits : []
    ];
    for (let l = 0; l < lists.length; l++) {
      for (let i = 0; i < lists[l].length; i++) {
        const id = lists[l][i];
        if (id && PHYSICAL_TRAITS[id]) {
          return [id];
        }
      }
    }
    return [];
  }

  function getDirectMatchupSummary(typeId, secondaryType) {
    const pType = (typeId && TYPES[typeId]) ? typeId : "NEUTRAL";
    const sList = getStrengths(pType);
    const wList = getWeaknesses(pType);
    let hybridStrongVs = null;
    if (secondaryType && TYPES[secondaryType] && secondaryType !== "NEUTRAL" && secondaryType !== pType) {
      const hs = getStrengths(secondaryType);
      if (hs.length && hs[0] !== sList[0]) hybridStrongVs = hs[0];
    }
    return {
      primaryType: pType,
      strongVs: sList.length ? sList[0] : null,
      weakTo: wList.length ? wList[0] : null,
      hybridStrongVs: hybridStrongVs
    };
  }

  function precisionBand(precision) {
    const p = typeof precision === "number" ? precision : 48;
    if (p >= 75) return { label: "WIDE", cls: "prec-wide" };
    if (p >= 45) return { label: "NORMAL", cls: "prec-std" };
    return { label: "TIGHT", cls: "prec-tight" };
  }

  return {
    TYPE_ORDER: TYPE_ORDER,
    TYPES: TYPES,
    MATCHUP_MATRIX: MATCHUP_MATRIX,
    PHYSICAL_TRAITS: PHYSICAL_TRAITS,
    getTypeInfo: getTypeInfo,
    getTraitInfo: getTraitInfo,
    getTypeMatchup: getTypeMatchup,
    getWeaponAttackMatchup: getWeaponAttackMatchup,
    getStrengths: getStrengths,
    getWeaknesses: getWeaknesses,
    getDirectMatchupSummary: getDirectMatchupSummary,
    matchupKey: matchupKey,
    deriveWeaponType: deriveWeaponType,
    deriveWeaponTraits: deriveWeaponTraits,
    precisionBand: precisionBand
  };
})();
