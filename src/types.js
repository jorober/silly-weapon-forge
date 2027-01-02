/* ============================================================================
   SILLY WEAPON FORGE v4 - REAL-WORLD PHYSICS TYPES & INHERITABLE TRAITS
   ============================================================================ */

const TypeSystem = (() => {
  const TYPE_ORDER = ["WATER", "FIRE", "ELECTRIC", "METAL", "WOOD", "NEUTRAL", "ASTRAL", "CHAOS"];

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
    },
    ASTRAL: {
      id: "ASTRAL", label: "ASTRAL", color: "#ffe066", ink: "#1f1400", dark: "#362800",
      icon: "✦", desc: "Starlight, glowing prisms, and space gear. Strong against Chaos, and weak to it too."
    },
    CHAOS: {
      id: "CHAOS", label: "CHAOS", color: "#ff3b9a", ink: "#240314", dark: "#3d0721",
      icon: "◈", desc: "Wild portals, glitches, and cartoon magic. Strong against Astral, and weak to it too."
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
    NEUTRAL: {},
    ASTRAL: {
      CHAOS: { mult: 1.5, cls: "super", tag: "SUPER EFFECTIVE!", verb: "pierces chaos with starlight!" }
    },
    CHAOS: {
      ASTRAL: { mult: 1.5, cls: "super", tag: "SUPER EFFECTIVE!", verb: "warps astral order!" }
    }
  };

  const PHYSICAL_TRAITS = {
    SLIPPY: {
      id: "SLIPPY", label: "SLIPPERY", icon: "🍌", chip: "SLIPPERY", color: "#5ce1e6", ink: "#052226",
      desc: "Every 2nd enemy attack slips, dealing less damage and delaying their next turn."
    },
    STINKY: {
      id: "STINKY", label: "STINK CLOUD", icon: "☁️", chip: "STINK CLOUD", color: "#a3e635", ink: "#142402",
      desc: "Poisons the enemy with a stink cloud that drains their HP over time."
    },
    STICKY: {
      id: "STICKY", label: "STICKY GOO", icon: "🩷", chip: "STICKY GOO", color: "#f472b6", ink: "#2b081b",
      desc: "Your hits slow the enemy down so they attack less often."
    },
    LOUD: {
      id: "LOUD", label: "LOUD START", icon: "📢", chip: "LOUD START", color: "#facc15", ink: "#2b2000",
      desc: "Start the fight ahead and slam them with a stronger first hit."
    },
    BOUNCY: {
      id: "BOUNCY", label: "BOUNCE HIT", icon: "🏀", chip: "BOUNCE HIT", color: "#38bdf8", ink: "#042230",
      desc: "Every 3rd hit (and every Gold Crit) bounces for big bonus damage."
    },
    COSMIC: {
      id: "COSMIC", label: "COSMIC PIERCE", icon: "🌌", chip: "COSMIC PIERCE", color: "#c084fc", ink: "#210a38",
      desc: "Never weakened by bad element matchups, hits harder, and makes Crits easier."
    },
    ROYAL: {
      id: "ROYAL", label: "ROYAL SHIELD", icon: "👑", chip: "ROYAL SHIELD", color: "#fbbf24", ink: "#291800",
      desc: "Start the fight with a free shield and earn bonus Coins on every Gold Crit."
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

  function getWeaponAttackMatchup(weapon, defType, defWeapon) {
    if (weapon && weapon.isSecretOneShot) {
      return {
        mult: 1.5,
        cls: "super",
        tag: "SUPER EFFECTIVE!",
        verb: "shards & plastic everywhere!",
        usedType: "NEUTRAL",
        isHybridHit: false,
        isSecretOneShot: true
      };
    }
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
    if (weapon && weapon.isVeteranFusion) {
      if (res.cls === "super") {
        res.mult = 1.85;
        res.tag = "VETERAN SUPER!";
        res.veteranOverclock = true;
      } else if (res.mult < 1.0) {
        res.mult = 1.0;
        res.cls = "neutral";
        res.tag = "NO RESIST!";
        res.verb = "ignores resistance!";
        res.veteranWarded = true;
      }
    }
    if (weapon && Array.isArray(weapon.traits) && weapon.traits.indexOf("COSMIC") !== -1 && res.mult < 1.0) {
      res.mult = 1.0;
      res.cls = "neutral";
      res.tag = "WARP PIERCE!";
      res.verb = "warps past resistance!";
      res.cosmicPierced = true;
    }
    // Veteran Fusion defensive armor: reduces incoming rival Super Effective attacks from 1.5x -> 1.10x
    if (defWeapon && defWeapon.isVeteranFusion && res.cls === "super" && res.mult > 1.10) {
      res.mult = 1.10;
      res.tag = "ARMOR BLOCK!";
      res.veteranDefWard = true;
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

  function getElementHdSrc(typeId) {
    const id = (typeId && TYPES[typeId]) ? typeId : "NEUTRAL";
    if (typeof HD_UI_ART !== "undefined" && HD_UI_ART) {
      const k = "el_" + id.toLowerCase();
      if (HD_UI_ART[k]) return HD_UI_ART[k];
    }
    return "";
  }

  function getElementSvg(typeId, size) {
    const id = (typeId && TYPES[typeId]) ? typeId : "NEUTRAL";
    const s = (typeof size === "number" && size > 0) ? size : 14;
    const hdSrc = getElementHdSrc(id);
    if (hdSrc) {
      return '<img class="el-img el-svg el-svg-' + id + '" src="' + hdSrc + '" width="' + s + '" height="' + s + '" alt="" draggable="false" />';
    }
    let body = "";
    if (id === "WATER") {
      body = '<path d="M12 2.5C12 2.5 5 10.2 5 14.8C5 18.7 8.1 21.8 12 21.8C15.9 21.8 19 18.7 19 14.8C19 10.2 12 2.5 12 2.5Z" fill="#4fd1e8" stroke="#08242b" stroke-width="2" stroke-linejoin="round"/><path d="M9.5 14.8C9.5 16.5 10.5 17.8 12 18.2" stroke="#d8fcff" stroke-width="2" stroke-linecap="round"/>';
    } else if (id === "FIRE") {
      body = '<path d="M12.6 2.4C13.6 6.2 17.5 8.8 17.5 14.2C17.5 18.4 15.1 21.6 12 21.6C8.5 21.6 6 18.6 6 14.7C6 11.7 7.6 9.5 8.8 8.3C8.8 10.3 9.7 11.2 10.5 11.2C10.5 8 11.2 4.6 12.6 2.4Z" fill="#ff6b4a" stroke="#2e0b03" stroke-width="2" stroke-linejoin="round"/><path d="M12 12.8C13.3 14.4 14 15.9 14 17.3C14 18.7 13.1 19.7 12 19.7C10.9 19.7 10 18.7 10 17.3C10 15.9 10.7 14.4 12 12.8Z" fill="#ffe066"/>';
    } else if (id === "ELECTRIC") {
      body = '<path d="M13.5 2L5.5 13H11.5L10.2 22L18.5 10.8H12.5L13.5 2Z" fill="#b388ff" stroke="#180836" stroke-width="2" stroke-linejoin="round"/><path d="M12.6 5.4L8.4 11.4H12.2" stroke="#f0e6ff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
    } else if (id === "METAL") {
      body = '<path d="M12 3L20.5 19.5H3.5L12 3Z" fill="#ff9f43" stroke="#291200" stroke-width="2" stroke-linejoin="round"/><path d="M12 7.2L16.5 16.5H12V7.2Z" fill="#ffe0b2"/>';
    } else if (id === "WOOD") {
      body = '<path d="M19.5 4.5C12.5 4.2 6.5 8.5 5 15.5C4.6 17.5 5.4 19 6.5 19.5C13.5 19.8 19.2 14.8 19.8 7.5C19.9 6.2 19.7 5.2 19.5 4.5Z" fill="#8ce84b" stroke="#0d2403" stroke-width="2" stroke-linejoin="round"/><path d="M7.2 18.2L15.2 9.8" stroke="#dfffba" stroke-width="2" stroke-linecap="round"/>';
    } else if (id === "ASTRAL") {
      body = '<path d="M12 2L14.9 9.1L22 12L14.9 14.9L12 22L9.1 14.9L2 12L9.1 9.1L12 2Z" fill="#ffe066" stroke="#1b1229" stroke-width="2" stroke-linejoin="round"/><path d="M12 7L13.5 10.5L17 12L13.5 13.5L12 17L10.5 13.5L7 12L10.5 10.5L12 7Z" fill="#fffbe0"/>';
    } else if (id === "CHAOS") {
      body = '<circle cx="12" cy="12" r="8.5" fill="#ff3b9a" stroke="#1b1229" stroke-width="2"/><path d="M12 6C15.3 6 17.5 8.5 17 11.8C16.5 14.6 14 16.5 11.2 16C8.8 15.5 7.5 13.3 8.2 11.2C8.8 9.6 10.8 9 12.2 10.2" stroke="#fff0f8" stroke-width="2.1" stroke-linecap="round"/>';
    } else {
      body = '<path d="M12 2.8L14.8 8.7L21.3 9.5L16.5 14L17.8 20.4L12 17.2L6.2 20.4L7.5 14L2.7 9.5L9.2 8.7L12 2.8Z" fill="#e6b88a" stroke="#291908" stroke-width="2" stroke-linejoin="round"/><path d="M12 6.4L13.5 9.8" stroke="#fff3e0" stroke-width="1.6" stroke-linecap="round"/>';
    }
    return '<svg class="el-svg el-svg-' + id + '" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" aria-hidden="true">' + body + '</svg>';
  }

  function renderElementPill(typeId, compact) {
    const info = getTypeInfo(typeId);
    const cls = "btype-pill btype-" + info.id + (compact ? " btype-compact" : "");
    return '<span class="' + cls + '" title="' + info.label + '">' + getElementSvg(info.id, compact ? 13 : 12) + (compact ? "" : (" <span>" + info.label + "</span>")) + '</span>';
  }

  function renderElementBadge(typeId) {
    const info = getTypeInfo(typeId);
    return '<span class="item-el-badge el-badge-' + info.id + '" title="' + info.label + '" aria-label="' + info.label + '">' + getElementSvg(info.id, 12) + '</span>';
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
    precisionBand: precisionBand,
    getElementSvg: getElementSvg,
    renderElementPill: renderElementPill,
    renderElementBadge: renderElementBadge
  };
})();
