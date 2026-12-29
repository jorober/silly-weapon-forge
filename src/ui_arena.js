/* ============================================================================
   SILLY WEAPON FORGE v6 - ARENA LAYOUT A CAROUSEL SEAM (WAVE 0)
   Duel Stage Carousel focus state and hook registry ready for Wave 3 extraction.
   Zero DOM lookups, rival mutation, or side effects on load.
   ============================================================================ */

const UIArena = (() => {
  const LAYOUT = "carousel_a";
  let focusedRivalIndex = 0;

  let deps = {
    render: null,
    bindSwipe: null
  };

  function init(overrides) {
    if (!overrides || typeof overrides !== "object") return;
    if (typeof overrides.render === "function") deps.render = overrides.render;
    if (typeof overrides.bindSwipe === "function") deps.bindSwipe = overrides.bindSwipe;
  }

  function getFocusedRivalIndex() {
    return focusedRivalIndex;
  }

  function setFocusedRivalIndex(idx, maxLen) {
    const n = typeof idx === "number" && !isNaN(idx) ? Math.floor(idx) : 0;
    if (typeof maxLen === "number" && maxLen > 0) {
      focusedRivalIndex = Math.max(0, Math.min(maxLen - 1, n));
    } else {
      focusedRivalIndex = Math.max(0, n);
    }
    return focusedRivalIndex;
  }

  function resolveNextFocusIndex(rivals, clearedRungs) {
    if (!Array.isArray(rivals) || rivals.length === 0) return 0;
    const cleared = typeof clearedRungs === "number" && !isNaN(clearedRungs) ? Math.floor(clearedRungs) : 0;
    return Math.max(0, Math.min(rivals.length - 1, cleared));
  }

  function render(ctx) {
    if (deps.render) return deps.render(ctx);
    return false;
  }

  function bindSwipeHandlers(ctx) {
    if (deps.bindSwipe) return deps.bindSwipe(ctx);
    return false;
  }

  return {
    LAYOUT: LAYOUT,
    init: init,
    getFocusedRivalIndex: getFocusedRivalIndex,
    setFocusedRivalIndex: setFocusedRivalIndex,
    resolveNextFocusIndex: resolveNextFocusIndex,
    render: render,
    bindSwipeHandlers: bindSwipeHandlers
  };
})();
