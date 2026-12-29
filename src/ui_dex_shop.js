/* ============================================================================
   SILLY WEAPON FORGE v6 - TIER JUMP GRID, OPPONENT DEX & UPSELLS (WAVE 3)
   Canonical Biome Era metadata (E0-E5), 4-column T1-T20 Jump Grid modal,
   and repeatable single-use Post-Battle Upsell pills (1 tap = +1 kit).
   ============================================================================ */

const UIDexShop = (() => {
  const BIOME_ERAS = [
    { id: "E0", label: "Junk Drawer Basics", minTier: 0, maxTier: 0 },
    { id: "E1", label: "Backyard Scrapyard", minTier: 1, maxTier: 4 },
    { id: "E2", label: "Kitchen & Poolside", minTier: 5, maxTier: 8 },
    { id: "E3", label: "Neon Arcade & Garage", minTier: 9, maxTier: 12 },
    { id: "E4", label: "Mad Scientist Reactor", minTier: 13, maxTier: 16 },
    { id: "E5", label: "Cosmic Chaos Vault", minTier: 17, maxTier: 20 }
  ];

  let deps = {
    renderOpponentDex: null,
    renderShopWardrobe: null,
    renderUpsellStrip: null
  };

  function init(overrides) {
    if (!overrides || typeof overrides !== "object") return;
    if (typeof overrides.renderOpponentDex === "function") deps.renderOpponentDex = overrides.renderOpponentDex;
    if (typeof overrides.renderShopWardrobe === "function") deps.renderShopWardrobe = overrides.renderShopWardrobe;
    if (typeof overrides.renderUpsellStrip === "function") deps.renderUpsellStrip = overrides.renderUpsellStrip;
  }

  function getBiomeEraForTier(tier, is20TierMode) {
    const t = typeof tier === "number" && !isNaN(tier) ? Math.floor(tier) : 1;
    if (!is20TierMode) {
      const idx = Math.max(1, Math.min(5, t));
      return BIOME_ERAS[idx];
    }
    if (t <= 0) return BIOME_ERAS[0];
    const eraIdx = Math.min(5, Math.ceil(t / 4));
    return BIOME_ERAS[eraIdx];
  }

  function createEmptyOpponentDexEntry() {
    return {
      seen: false,
      wins: 0,
      losses: 0,
      bestHit: 0,
      fastestKoSec: null,
      quotesSeen: []
    };
  }

  function normalizeOpponentDexEntry(raw) {
    const def = createEmptyOpponentDexEntry();
    if (!raw || typeof raw !== "object") return def;
    return {
      seen: !!raw.seen,
      wins: (typeof raw.wins === "number" && raw.wins >= 0) ? Math.floor(raw.wins) : 0,
      losses: (typeof raw.losses === "number" && raw.losses >= 0) ? Math.floor(raw.losses) : 0,
      bestHit: (typeof raw.bestHit === "number" && raw.bestHit >= 0) ? Math.floor(raw.bestHit) : 0,
      fastestKoSec: (typeof raw.fastestKoSec === "number" && raw.fastestKoSec >= 0) ? raw.fastestKoSec : null,
      quotesSeen: Array.isArray(raw.quotesSeen) ? raw.quotesSeen.slice() : []
    };
  }

  function openTierJumpModal(ctx) {
    if (!ctx || typeof document === "undefined") return false;
    const modal = document.getElementById("tierJumpModal");
    const grid = document.getElementById("tierJumpGrid");
    const titleEl = document.getElementById("tierJumpTitle");
    if (!modal || !grid) return false;
    const mode = ctx.mode === "shop" ? "shop" : "arena";
    const selectedTier = ctx.selectedTier || 1;
    const unlockedTiers = Array.isArray(ctx.unlockedTiers) ? ctx.unlockedTiers : [0, 1];
    if (titleEl) titleEl.textContent = mode === "shop" ? "SHOP TIERS (T1-T20)" : "ARENA TIERS (T1-T20)";

    const paidTiers = (typeof TIERS !== "undefined" ? TIERS : []).filter(function (t) { return t.tier >= 1; });
    grid.innerHTML = paidTiers.map(function (t) {
      const unlocked = unlockedTiers.indexOf(t.tier) !== -1;
      const isCur = t.tier === selectedTier;
      let statusTxt = "";
      if (mode === "arena") {
        const cleared = ctx.getTierCleared ? ctx.getTierCleared(t.tier) : 0;
        statusTxt = !unlocked ? "&#128274;" : (cleared >= 3 ? "&#10003; 3/3" : (cleared + "/3"));
      } else {
        const counts = ctx.getTierOwned ? ctx.getTierOwned(t.tier) : { owned: 0, total: 5 };
        statusTxt = !unlocked ? "&#128274;" : (counts.owned >= counts.total ? ("&#10003; " + counts.owned + "/" + counts.total) : (counts.owned + "/" + counts.total));
      }
      const disabledAttr = (mode === "arena" && !unlocked) ? " disabled" : "";
      const cls = "tier-jump-cell" + (isCur ? " active" : "") + (!unlocked ? " locked" : "");
      return '<button type="button" class="' + cls + '" data-jump-tier="' + t.tier + '"' + disabledAttr + ' style="--tj-color:' + (t.color || "var(--gold)") + ';">' +
        '<span class="tj-num">T' + t.tier + '</span>' +
        '<span class="tj-status">' + statusTxt + '</span>' +
      '</button>';
    }).join("");

    grid.querySelectorAll("[data-jump-tier]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const tVal = parseInt(btn.getAttribute("data-jump-tier"), 10);
        if (isNaN(tVal)) return;
        modal.classList.remove("open");
        if (typeof ctx.onPick === "function") ctx.onPick(tVal);
      });
    });

    if (typeof SFX !== "undefined") {
      if (SFX.open) SFX.open(); else if (SFX.tap) SFX.tap();
    }
    modal.classList.add("open");
    if (typeof ctx.onOpened === "function") ctx.onOpened();
    return true;
  }

  function renderPostBattleUpsells(ctx) {
    if (deps.renderUpsellStrip) return deps.renderUpsellStrip(ctx);
    const strip = document.getElementById("bResUpsellStrip");
    if (!strip || !ctx || !ctx.result || !ctx.state) return false;
    const result = ctx.result;
    const st = ctx.state;
    const maxT = ctx.maxTier || 1;
    const boughtCounts = {};

    function getOfferList() {
      const picks = [];
      if (result.outcome === "SHIELD_SAVE" || result.outcome === "SHATTERED") {
        if ((st.shields || 0) < BattleSystem.MAX_SHIELDS) {
          picks.push({ id: "shield", icon: "&#128737;", label: "Shield", cost: BattleSystem.getShieldCost(maxT), cls: "upsell-cyan", max: BattleSystem.MAX_SHIELDS, getStock: function () { return st.shields || 0; } });
        }
      }
      if ((result.braceSpent || 0) > 0 && (st.braceCharges || 0) < BattleSystem.MAX_BRACE_STOCK) {
        picks.push({ id: "brace", icon: "&#128737;", label: "Brace", cost: BattleSystem.getBraceCost(maxT), cls: "upsell-green", max: BattleSystem.MAX_BRACE_STOCK, getStock: function () { return st.braceCharges || 0; } });
      }
      if ((result.parrySpent || 0) > 0 && (st.parryCharges || 0) < BattleSystem.MAX_PARRY_STOCK) {
        picks.push({ id: "parry", icon: "&#10022;", label: "Parry", cost: BattleSystem.getParryCost(maxT), cls: "upsell-purple", max: BattleSystem.MAX_PARRY_STOCK, getStock: function () { return st.parryCharges || 0; } });
      }
      if ((result.counterSpent || 0) > 0 && (st.counterCharges || 0) < BattleSystem.MAX_COUNTER_STOCK) {
        picks.push({ id: "counter", icon: "&#9889;", label: "Counter", cost: BattleSystem.getCounterCost(maxT), cls: "upsell-gold", max: BattleSystem.MAX_COUNTER_STOCK, getStock: function () { return st.counterCharges || 0; } });
      }
      if (picks.length < 2 && st.rack.length >= st.rackCapacity && st.rackCapacity < BattleSystem.MAX_RACK_SLOTS) {
        const slotCost = BattleSystem.RACK_SLOT_COSTS[st.rackCapacity - BattleSystem.BASE_RACK_SLOTS];
        picks.push({ id: "slot", icon: "+", label: "Slot", cost: slotCost, cls: "upsell-gold", max: BattleSystem.MAX_RACK_SLOTS, getStock: function () { return st.rackCapacity; } });
      }
      if (picks.length < 2 && (st.braceCharges || 0) <= 2 && (st.braceCharges || 0) < BattleSystem.MAX_BRACE_STOCK) {
        if (!picks.some(function (x) { return x.id === "brace"; })) {
          picks.push({ id: "brace", icon: "&#128737;", label: "Brace", cost: BattleSystem.getBraceCost(maxT), cls: "upsell-green", max: BattleSystem.MAX_BRACE_STOCK, getStock: function () { return st.braceCharges || 0; } });
        }
      }
      if (picks.length < 2 && (st.parryCharges || 0) <= 1 && (st.parryCharges || 0) < BattleSystem.MAX_PARRY_STOCK) {
        if (!picks.some(function (x) { return x.id === "parry"; })) {
          picks.push({ id: "parry", icon: "&#10022;", label: "Parry", cost: BattleSystem.getParryCost(maxT), cls: "upsell-purple", max: BattleSystem.MAX_PARRY_STOCK, getStock: function () { return st.parryCharges || 0; } });
        }
      }
      return picks.slice(0, 2);
    }

    const shown = getOfferList();
    strip.innerHTML = "";
    if (!shown.length) {
      strip.style.display = "none";
      return false;
    }
    strip.style.display = "flex";

    function syncPill(btn, p) {
      const stockNow = p.getStock();
      const maxed = stockNow >= p.max;
      const canAfford = st.coins >= p.cost;
      const cnt = boughtCounts[p.id] || 0;
      btn.disabled = maxed || !canAfford;
      btn.className = "btn btn-ghost btn-sm upsell-pill-btn " + (maxed ? "" : p.cls);
      const countTxt = cnt > 0 ? (' <span class="upsell-cnt">(+' + cnt + ')</span>') : "";
      btn.innerHTML = maxed
        ? (p.icon + ' ' + p.label + ' MAX')
        : (p.icon + ' ' + p.label + ' &#9733;' + p.cost + countTxt);
    }

    const refs = [];
    shown.forEach(function (p) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-upsell-id", p.id);
      syncPill(btn, p);
      btn.addEventListener("click", function () {
        if (st.coins < p.cost) return;
        if (p.id === "brace" && (st.braceCharges || 0) < BattleSystem.MAX_BRACE_STOCK) st.braceCharges = (st.braceCharges || 0) + 1;
        else if (p.id === "parry" && (st.parryCharges || 0) < BattleSystem.MAX_PARRY_STOCK) st.parryCharges = (st.parryCharges || 0) + 1;
        else if (p.id === "counter" && (st.counterCharges || 0) < BattleSystem.MAX_COUNTER_STOCK) st.counterCharges = (st.counterCharges || 0) + 1;
        else if (p.id === "shield" && (st.shields || 0) < BattleSystem.MAX_SHIELDS) st.shields = (st.shields || 0) + 1;
        else if (p.id === "slot" && st.rackCapacity < BattleSystem.MAX_RACK_SLOTS) st.rackCapacity++;
        else return;
        st.coins -= p.cost;
        boughtCounts[p.id] = (boughtCounts[p.id] || 0) + 1;
        if (typeof ctx.onBought === "function") ctx.onBought(p, boughtCounts[p.id]);
        refs.forEach(function (r) { syncPill(r.btn, r.p); });
      });
      refs.push({ btn: btn, p: p });
      strip.appendChild(btn);
    });
    return true;
  }

  function renderOpponentDex(ctx) {
    if (deps.renderOpponentDex) return deps.renderOpponentDex(ctx);
    return false;
  }

  function renderShopWardrobe(ctx) {
    if (deps.renderShopWardrobe) return deps.renderShopWardrobe(ctx);
    return false;
  }

  return {
    BIOME_ERAS: BIOME_ERAS,
    init: init,
    getBiomeEraForTier: getBiomeEraForTier,
    createEmptyOpponentDexEntry: createEmptyOpponentDexEntry,
    normalizeOpponentDexEntry: normalizeOpponentDexEntry,
    openTierJumpModal: openTierJumpModal,
    renderOpponentDex: renderOpponentDex,
    renderShopWardrobe: renderShopWardrobe,
    renderPostBattleUpsells: renderPostBattleUpsells
  };
})();
