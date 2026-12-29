/* ============================================================================
   SILLY WEAPON FORGE v6 - UNIVERSAL INSPECT & TRAIT POPOVER SEAM (WAVE 0)
   Canonical 7 Physical Trait micro-tooltips (docs/writing_and_comedy_bible.md)
   and safe delegation hooks for Wave 3 universal tap-to-inspect extraction.
   Zero DOM lookups or side effects on load.
   ============================================================================ */

const UIInspect = (() => {
  const TRAIT_TOOLTIPS = {
    BOUNCY: {
      chip: "2ND BOING",
      text: "Gold Crits & every 3rd hit bounce for +35% bonus dmg."
    },
    STICKY: {
      chip: "GOO SLOW",
      text: "Hits apply Goo (max 3x, 6s): -7% rival speed per stack."
    },
    SLIPPY: {
      chip: "TRIP SLIDE",
      text: "Every 2nd rival attack trips: -30% dmg & -15% recovery."
    },
    LOUD: {
      chip: "HORN BLAST",
      text: "Start of fight: +22% your bar, -18% theirs, +25% 1st hit."
    },
    STINKY: {
      chip: "STINK DOT",
      text: "Applies Stink (max 2x, 9s): 2.5% max HP dmg every 4.5s."
    },
    COSMIC: {
      chip: "WARP PIERCE",
      text: "Ignores 0.75x weakness, +10% Void dmg, +12% Crit width."
    },
    ROYAL: {
      chip: "GOLD BOUNTY",
      text: "Start w/ 10% shield HP. Gold Crits drop +8% bonus coins."
    }
  };

  let deps = {
    openInspect: null,
    closeInspect: null,
    openArtZoom: null,
    onTraitTap: null
  };

  function init(overrides) {
    if (!overrides || typeof overrides !== "object") return;
    if (typeof overrides.openInspect === "function") deps.openInspect = overrides.openInspect;
    if (typeof overrides.closeInspect === "function") deps.closeInspect = overrides.closeInspect;
    if (typeof overrides.openArtZoom === "function") deps.openArtZoom = overrides.openArtZoom;
    if (typeof overrides.onTraitTap === "function") deps.onTraitTap = overrides.onTraitTap;
  }

  function getTraitTooltip(traitId) {
    if (!traitId || typeof traitId !== "string") return null;
    const key = traitId.toUpperCase();
    return Object.prototype.hasOwnProperty.call(TRAIT_TOOLTIPS, key) ? TRAIT_TOOLTIPS[key] : null;
  }

  function open(weapon, opts) {
    if (deps.openInspect) return deps.openInspect(weapon, opts);
    if (typeof openWeaponInspect === "function") return openWeaponInspect(weapon, opts);
    return false;
  }

  function close() {
    if (deps.closeInspect) return deps.closeInspect();
    if (typeof closeWeaponInspect === "function") return closeWeaponInspect();
    return false;
  }

  function showTraitPopover(anchorEl, traitId) {
    const info = getTraitTooltip(traitId);
    if (!info) return null;
    if (deps.onTraitTap) deps.onTraitTap(anchorEl, traitId, info);
    return info;
  }

  function dismissTraitPopover() {
    return true;
  }

  return {
    TRAIT_TOOLTIPS: TRAIT_TOOLTIPS,
    init: init,
    getTraitTooltip: getTraitTooltip,
    open: open,
    close: close,
    showTraitPopover: showTraitPopover,
    dismissTraitPopover: dismissTraitPopover
  };
})();
