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

  // Only obvious real-world physics matchups apply (1.5x super / 0.75x weak / 1.0x neutral)
  const MATCHUP_MATRIX = {
    WATER: {
      FIRE: { mult: 1.5, cls: "super", tag: "SUPER EFFECTIVE!", verb: "douses flames!" },
      ELECTRIC: { mult: 0.75, cls: "weak", tag: "NOT EFFECTIVE", verb: "conducts shocks!" }
    },
    FIRE: {
      WOOD: { mult: 1.5, cls: "super", tag: "SUPER EFFECTIVE!", verb: "burns wood & fluff!" },
      WATER: { mult: 0.75, cls: "weak", tag: "NOT EFFECTIVE", verb: "doused by water!" },
      METAL: { mult: 0.75, cls: "weak", tag: "NOT EFFECTIVE", verb: "fireproof metal!" }
    },
    ELECTRIC: {
      WATER: { mult: 1.5, cls: "super", tag: "SUPER EFFECTIVE!", verb: "shocks water!" },
      METAL: { mult: 1.5, cls: "super", tag: "SUPER EFFECTIVE!", verb: "zaps & magnetizes metal!" },
      WOOD: { mult: 0.75, cls: "weak", tag: "NOT EFFECTIVE", verb: "insulated by wood/rubber!" }
    },
    METAL: {
      WOOD: { mult: 1.5, cls: "super", tag: "SUPER EFFECTIVE!", verb: "crushes wood & fluff!" },
      ELECTRIC: { mult: 0.75, cls: "weak", tag: "NOT EFFECTIVE", verb: "shocked & magnetized!" }
    },
    WOOD: {
      ELECTRIC: { mult: 1.5, cls: "super", tag: "SUPER EFFECTIVE!", verb: "insulates shocks!" },
      FIRE: { mult: 0.75, cls: "weak", tag: "NOT EFFECTIVE", verb: "catches fire!" },
      METAL: { mult: 0.75, cls: "weak", tag: "NOT EFFECTIVE", verb: "smashed by metal!" }
    },
    NEUTRAL: {}
  };

  const PHYSICAL_TRAITS = {
    SLIPPY: {
      id: "SLIPPY", label: "SLIPPY", color: "#5ce1e6", ink: "#052226",
      desc: "Slick, peel-y, icy, or wheeled."
    },
    STINKY: {
      id: "STINKY", label: "STINKY", color: "#a3e635", ink: "#142402",
      desc: "Guaranteed to clear a room."
    },
    STICKY: {
      id: "STICKY", label: "STICKY", color: "#f472b6", ink: "#2b081b",
      desc: "Tacky, gooey, inky, or clamped tight."
    },
    LOUD: {
      id: "LOUD", label: "LOUD", color: "#facc15", ink: "#2b2000",
      desc: "Honks, blasts, buzzes, or shreds."
    },
    BOUNCY: {
      id: "BOUNCY", label: "BOUNCY", color: "#38bdf8", ink: "#042230",
      desc: "Springy, fluffy, stretchy, or whirly."
    },
    COSMIC: {
      id: "COSMIC", label: "COSMIC", color: "#c084fc", ink: "#210a38",
      desc: "Warps scale, time, space, or physics."
    },
    ROYAL: {
      id: "ROYAL", label: "ROYAL", color: "#fbbf24", ink: "#291800",
      desc: "Sparkly, famous, fancy, or gleaming."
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
    const seen = {};
    const out = [];
    const lists = [
      (itemA && Array.isArray(itemA.traits)) ? itemA.traits : [],
      (itemB && Array.isArray(itemB.traits)) ? itemB.traits : []
    ];
    for (let l = 0; l < lists.length; l++) {
      for (let i = 0; i < lists[l].length; i++) {
        const id = lists[l][i];
        if (id && PHYSICAL_TRAITS[id] && !seen[id]) {
          seen[id] = true;
          out.push(id);
          if (out.length >= 3) return out;
        }
      }
    }
    return out;
  }

  function precisionBand(precision) {
    const p = typeof precision === "number" ? precision : 48;
    if (p >= 75) return { label: "WIDE", cls: "prec-wide" };
    if (p >= 45) return { label: "STD", cls: "prec-std" };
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
    matchupKey: matchupKey,
    deriveWeaponType: deriveWeaponType,
    deriveWeaponTraits: deriveWeaponTraits,
    precisionBand: precisionBand
  };
})();
