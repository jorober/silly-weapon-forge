/* ============================================================================
   SILLY WEAPON FORGE v6 - UNIVERSAL INSPECT & TRAIT POPOVER MODULE (WAVE 3)
   Canonical 7 Physical Trait micro-tooltips (docs/writing_and_comedy_bible.md)
   with 0-1 tappable chip rendering and viewport-clamped popover.
   ============================================================================ */

const UIInspect = (() => {
  const TRAIT_TOOLTIPS = {
    BOUNCY: {
      chip: "BOUNCE HIT",
      text: "Every 3rd hit (and every Gold Crit) bounces for big bonus damage."
    },
    STICKY: {
      chip: "STICKY GOO",
      text: "Your hits slow the enemy down so they attack less often."
    },
    SLIPPY: {
      chip: "SLIPPERY",
      text: "Every 2nd enemy attack slips, dealing less damage and delaying their next turn."
    },
    LOUD: {
      chip: "LOUD START",
      text: "Start the fight ahead and slam them with a stronger first hit."
    },
    STINKY: {
      chip: "STINK CLOUD",
      text: "Poisons the enemy with a stink cloud that drains their HP over time."
    },
    COSMIC: {
      chip: "COSMIC PIERCE",
      text: "Never weakened by bad element matchups, hits harder, and makes Crits easier."
    },
    ROYAL: {
      chip: "ROYAL SHIELD",
      text: "Start the fight with a free shield and earn bonus Coins on every Gold Crit."
    }
  };

  let deps = {
    openInspect: null,
    closeInspect: null,
    openArtZoom: null,
    onTraitTap: null
  };
  let popoverTimer = null;
  let activeAnchorEl = null;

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

  function renderTraitsHtml(traits) {
    if (!Array.isArray(traits) || !traits.length || typeof TypeSystem === "undefined") return "";
    const list = traits.slice(0, 4);
    const compact = list.length >= 2;
    return list.map(function (tid) {
      const info = TypeSystem.getTraitInfo(tid);
      if (!info) return "";
      const tip = getTraitTooltip(info.id);
      const chipTxt = (tip && tip.chip) || info.chip || info.label;
      return '<button type="button" class="trait-chip trait-chip-btn' + (compact ? ' is-compact' : '') + '" data-trait-id="' + info.id + '" style="color:' + info.color + ';border-color:' + info.color + '88;">' +
        (compact ? '' : '<span class="trait-pfx">TRAIT:</span> ') +
        (info.icon ? ('<span>' + info.icon + '</span> ') : '') +
        '<span>' + chipTxt + '</span>' +
        '<span class="trait-info-mark" aria-hidden="true">&#9432;</span>' +
      '</button>';
    }).join("");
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
    if (deps.onTraitTap) {
      deps.onTraitTap(anchorEl, traitId, info);
      return info;
    }
    const pop = document.getElementById("traitPopover");
    if (!pop) return info;
    if (pop.style.display !== "none" && anchorEl && anchorEl === activeAnchorEl) {
      dismissTraitPopover();
      return null;
    }
    activeAnchorEl = anchorEl || null;
    const tInfo = (typeof TypeSystem !== "undefined" && TypeSystem.getTraitInfo) ? TypeSystem.getTraitInfo(String(traitId || "").toUpperCase()) : null;
    const label = (info && info.chip) || (tInfo && tInfo.label) || String(traitId || "").toUpperCase();
    pop.innerHTML =
      '<div class="trait-pop-head"><strong>TRAIT &middot; ' + label + '</strong></div>' +
      '<div class="trait-pop-desc">' + info.text + '</div>';
    if (typeof SFX !== "undefined" && SFX.tap) SFX.tap();
    pop.style.display = "block";
    pop.classList.add("open");
    if (anchorEl && anchorEl.getBoundingClientRect) {
      const r = anchorEl.getBoundingClientRect();
      const popW = pop.offsetWidth || 280;
      const popH = pop.offsetHeight || 92;
      let top = r.bottom + 8;
      if (top + popH > window.innerHeight - 12 && r.top - popH - 8 >= 12) {
        top = r.top - popH - 8;
      }
      top = Math.max(12, Math.min(window.innerHeight - popH - 12, top));
      const left = Math.max(12, Math.min(window.innerWidth - popW - 12, r.left + r.width / 2 - popW / 2));
      pop.style.top = Math.round(top) + "px";
      pop.style.left = Math.round(left) + "px";
    } else {
      pop.style.top = "20%";
      pop.style.left = "50%";
    }
    clearTimeout(popoverTimer);
    popoverTimer = setTimeout(function () {
      activeAnchorEl = null;
      pop.style.display = "none";
      pop.classList.remove("open");
    }, 3600);
    return info;
  }

  function showInfoPopover(anchorEl, title, text) {
    const pop = document.getElementById("traitPopover");
    if (!pop) return false;
    if (pop.style.display !== "none" && anchorEl && anchorEl === activeAnchorEl) {
      dismissTraitPopover();
      return false;
    }
    activeAnchorEl = anchorEl || null;
    pop.innerHTML =
      '<div class="trait-pop-head"><strong>' + String(title || "") + '</strong></div>' +
      '<div class="trait-pop-desc">' + String(text || "") + '</div>';
    if (typeof SFX !== "undefined" && SFX.tap) SFX.tap();
    pop.style.display = "block";
    pop.classList.add("open");
    if (anchorEl && anchorEl.getBoundingClientRect) {
      const r = anchorEl.getBoundingClientRect();
      const popW = pop.offsetWidth || 280;
      const popH = pop.offsetHeight || 92;
      let top = r.bottom + 8;
      if (top + popH > window.innerHeight - 12 && r.top - popH - 8 >= 12) {
        top = r.top - popH - 8;
      }
      top = Math.max(12, Math.min(window.innerHeight - popH - 12, top));
      const left = Math.max(12, Math.min(window.innerWidth - popW - 12, r.left + r.width / 2 - popW / 2));
      pop.style.top = Math.round(top) + "px";
      pop.style.left = Math.round(left) + "px";
    } else {
      pop.style.top = "20%";
      pop.style.left = "50%";
    }
    clearTimeout(popoverTimer);
    popoverTimer = setTimeout(function () {
      activeAnchorEl = null;
      pop.style.display = "none";
      pop.classList.remove("open");
    }, 3600);
    return true;
  }

  function dismissTraitPopover() {
    clearTimeout(popoverTimer);
    activeAnchorEl = null;
    const pop = document.getElementById("traitPopover");
    if (pop) {
      pop.style.display = "none";
      pop.classList.remove("open");
    }
    return true;
  }

  return {
    TRAIT_TOOLTIPS: TRAIT_TOOLTIPS,
    init: init,
    getTraitTooltip: getTraitTooltip,
    renderTraitsHtml: renderTraitsHtml,
    open: open,
    close: close,
    showTraitPopover: showTraitPopover,
    showInfoPopover: showInfoPopover,
    dismissTraitPopover: dismissTraitPopover
  };
})();
