/* ============================================================================
   SILLY WEAPON FORGE v6 - TIER JUMP GRID, OPPONENT DEX & UPSELLS (WAVE 3)
   Canonical Biome Era metadata (E0-E5), 4-column T1-T20 Jump Grid modal,
   and repeatable single-use Post-Battle Upsell pills (1 tap = +1 kit).
   ============================================================================ */

const UIDexShop = (() => {
  const BIOME_ERAS = [
    { id: "E0", label: "Starter Junk", minTier: 0, maxTier: 0 },
    { id: "E1", label: "Backyard Scrapyard", minTier: 1, maxTier: 4 },
    { id: "E2", label: "Kitchen & Poolside", minTier: 5, maxTier: 8 },
    { id: "E3", label: "Neon Arcade & Garage", minTier: 9, maxTier: 12 },
    { id: "E4", label: "Mad Scientist Reactor", minTier: 13, maxTier: 16 },
    { id: "E5", label: "Grand Championship", minTier: 17, maxTier: 20 }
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
    const selectedTier = (typeof ctx.selectedTier === "number" && !isNaN(ctx.selectedTier)) ? ctx.selectedTier : (mode === "arena" ? 0 : 1);
    const unlockedTiers = Array.isArray(ctx.unlockedTiers) ? ctx.unlockedTiers : [0];
    if (titleEl) titleEl.textContent = mode === "shop" ? "SHOP TIERS (T1-T20)" : "ARENA TIERS (T0-T20)";

    const paidTiers = (typeof TIERS !== "undefined" ? TIERS : []).filter(function (t) { return mode === "arena" ? (t.tier >= 0) : (t.tier >= 1); });
    grid.innerHTML = paidTiers.map(function (t) {
      const unlocked = unlockedTiers.indexOf(t.tier) !== -1;
      const isCur = t.tier === selectedTier;
      let statusTxt = "";
      if (mode === "arena") {
        const sc = (typeof BattleSystem !== "undefined" && BattleSystem.getStageCountForTier)
          ? BattleSystem.getStageCountForTier(t.tier)
          : 3;
        const cleared = ctx.getTierCleared ? ctx.getTierCleared(t.tier) : 0;
        statusTxt = !unlocked ? "&#128274;" : (cleared >= sc ? ("&#10003; " + sc + "/" + sc) : (cleared + "/" + sc));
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
    const activeEntry = (result.outcome !== "SHATTERED" && result.playerWeapon && result.playerWeapon.uid && !result.playerWeapon.isSecretOneShot && Array.isArray(st.rack))
      ? st.rack.find(function (e) { return e && e.uid === result.playerWeapon.uid; })
      : null;
    if (activeEntry && (!activeEntry.kits || typeof activeEntry.kits !== "object")) {
      activeEntry.kits = { brace: 0, parry: 0, counter: 0 };
    }
    const wpnTier = (result.playerWeapon && typeof result.playerWeapon.maxTier === "number")
      ? Math.max(1, result.playerWeapon.maxTier)
      : maxT;

    function getOfferList() {
      const picks = [];
      if (result.outcome === "SHIELD_SAVE" || result.outcome === "SHATTERED") {
        if ((st.shields || 0) < BattleSystem.MAX_SHIELDS) {
          picks.push({ id: "shield", icon: "&#128737;", label: "Shield", cost: BattleSystem.getShieldCost(maxT), cls: "upsell-cyan", max: BattleSystem.MAX_SHIELDS, getStock: function () { return st.shields || 0; } });
        }
      }
      if (activeEntry) {
        if ((result.braceSpent || 0) > 0 && (activeEntry.kits.brace || 0) < BattleSystem.MAX_BRACE_STOCK) {
          picks.push({ id: "brace", icon: "&#128737;", label: "Brace", cost: BattleSystem.getBraceCost(wpnTier), cls: "upsell-green", max: BattleSystem.MAX_BRACE_STOCK, getStock: function () { return activeEntry.kits.brace || 0; } });
        }
        if ((result.parrySpent || 0) > 0 && (activeEntry.kits.parry || 0) < BattleSystem.MAX_PARRY_STOCK) {
          picks.push({ id: "parry", icon: "&#10022;", label: "Parry", cost: BattleSystem.getParryCost(wpnTier), cls: "upsell-purple", max: BattleSystem.MAX_PARRY_STOCK, getStock: function () { return activeEntry.kits.parry || 0; } });
        }
        if ((result.counterSpent || 0) > 0 && (activeEntry.kits.counter || 0) < BattleSystem.MAX_COUNTER_STOCK) {
          picks.push({ id: "counter", icon: "&#9889;", label: "Counter", cost: BattleSystem.getCounterCost(wpnTier), cls: "upsell-gold", max: BattleSystem.MAX_COUNTER_STOCK, getStock: function () { return activeEntry.kits.counter || 0; } });
        }
      }
      if (picks.length < 2 && st.rack.length >= st.rackCapacity && st.rackCapacity < BattleSystem.MAX_RACK_SLOTS) {
        const slotCost = BattleSystem.RACK_SLOT_COSTS[st.rackCapacity - BattleSystem.BASE_RACK_SLOTS];
        picks.push({ id: "slot", icon: "+", label: "Slot", cost: slotCost, cls: "upsell-gold", max: BattleSystem.MAX_RACK_SLOTS, getStock: function () { return st.rackCapacity; } });
      }
      if (activeEntry && picks.length < 2 && (activeEntry.kits.brace || 0) <= 1 && (activeEntry.kits.brace || 0) < BattleSystem.MAX_BRACE_STOCK) {
        if (!picks.some(function (x) { return x.id === "brace"; })) {
          picks.push({ id: "brace", icon: "&#128737;", label: "Brace", cost: BattleSystem.getBraceCost(wpnTier), cls: "upsell-green", max: BattleSystem.MAX_BRACE_STOCK, getStock: function () { return activeEntry.kits.brace || 0; } });
        }
      }
      if (activeEntry && picks.length < 2 && (activeEntry.kits.parry || 0) === 0 && (activeEntry.kits.parry || 0) < BattleSystem.MAX_PARRY_STOCK) {
        if (!picks.some(function (x) { return x.id === "parry"; })) {
          picks.push({ id: "parry", icon: "&#10022;", label: "Parry", cost: BattleSystem.getParryCost(wpnTier), cls: "upsell-purple", max: BattleSystem.MAX_PARRY_STOCK, getStock: function () { return activeEntry.kits.parry || 0; } });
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

    const hdr = document.createElement("div");
    hdr.className = "upsell-strip-header";
    hdr.textContent = "QUICK RESTOCK";
    strip.appendChild(hdr);

    const btnRow = document.createElement("div");
    btnRow.className = "upsell-strip-row";
    strip.appendChild(btnRow);

    const hintEl = document.createElement("div");
    hintEl.className = "upsell-deny-hint";
    hintEl.style.display = "none";
    strip.appendChild(hintEl);
    let hintTimer = null;

    function syncPill(btn, p) {
      const stockNow = p.getStock();
      const maxed = stockNow >= p.max;
      const canAfford = st.coins >= p.cost;
      const cnt = boughtCounts[p.id] || 0;
      btn.disabled = maxed;
      btn.setAttribute("aria-disabled", (maxed || !canAfford) ? "true" : "false");
      btn.className = "btn btn-ghost btn-sm upsell-pill-btn " + (maxed ? "" : p.cls) + (!maxed && !canAfford ? " unaffordable" : "");
      const countTxt = cnt > 0 ? (' <span class="upsell-cnt">(+' + cnt + ')</span>') : "";
      btn.innerHTML = maxed
        ? (p.icon + ' ' + p.label.toUpperCase() + ' MAX')
        : ('BUY ' + p.icon + ' ' + p.label.toUpperCase() + ' &middot; -&#9733;' + p.cost + countTxt);
    }

    const refs = [];
    shown.forEach(function (p) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-upsell-id", p.id);
      syncPill(btn, p);
      btn.addEventListener("click", function () {
        if (p.getStock() >= p.max) return;
        if (st.coins < p.cost) {
          const shortBy = p.cost - st.coins;
          btn.classList.remove("upsell-deny-shake");
          void btn.offsetWidth;
          btn.classList.add("upsell-deny-shake");
          setTimeout(function () { btn.classList.remove("upsell-deny-shake"); }, 380);
          hintEl.textContent = "Not enough coins! Need \u2605" + shortBy + " more for " + p.label + ".";
          hintEl.style.display = "block";
          clearTimeout(hintTimer);
          hintTimer = setTimeout(function () { hintEl.style.display = "none"; }, 2200);
          if (typeof ctx.onCantAfford === "function") ctx.onCantAfford(p, shortBy);
          return;
        }
        if (p.id === "brace" && activeEntry && (activeEntry.kits.brace || 0) < BattleSystem.MAX_BRACE_STOCK) activeEntry.kits.brace = (activeEntry.kits.brace || 0) + 1;
        else if (p.id === "parry" && activeEntry && (activeEntry.kits.parry || 0) < BattleSystem.MAX_PARRY_STOCK) activeEntry.kits.parry = (activeEntry.kits.parry || 0) + 1;
        else if (p.id === "counter" && activeEntry && (activeEntry.kits.counter || 0) < BattleSystem.MAX_COUNTER_STOCK) activeEntry.kits.counter = (activeEntry.kits.counter || 0) + 1;
        else if (p.id === "shield" && (st.shields || 0) < BattleSystem.MAX_SHIELDS) st.shields = (st.shields || 0) + 1;
        else if (p.id === "slot" && st.rackCapacity < BattleSystem.MAX_RACK_SLOTS) st.rackCapacity++;
        else return;
        st.coins -= p.cost;
        boughtCounts[p.id] = (boughtCounts[p.id] || 0) + 1;
        if (typeof ctx.onBought === "function") ctx.onBought(p, boughtCounts[p.id]);
        refs.forEach(function (r) { syncPill(r.btn, r.p); });
      });
      refs.push({ btn: btn, p: p });
      btnRow.appendChild(btn);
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

  function renderGuidePanel(containerId, opts) {
    if (typeof document === "undefined") return false;
    const host = document.getElementById(containerId || "dexGuidePanel");
    if (!host) return false;
    const maxTier = (opts && typeof opts.maxTier === "number") ? opts.maxTier : 0;

    // Build data-driven 5-element cycle strictly from TypeSystem
    const ringOrder = [];
    if (typeof TypeSystem !== "undefined" && TypeSystem.getStrengths) {
      let cur = "WATER";
      const seen = {};
      for (let i = 0; i < 6; i++) {
        if (!cur || seen[cur]) break;
        seen[cur] = true;
        ringOrder.push(cur);
        const sList = TypeSystem.getStrengths(cur);
        cur = (sList && sList.length) ? sList[0] : null;
      }
    }
    const cycle = ringOrder.length === 5 ? ringOrder : ["WATER", "FIRE", "METAL", "WOOD", "ELECTRIC"];

    // Compute live matchup rows from TypeSystem
    const edges = cycle.map(function (atk, idx) {
      const def = cycle[(idx + 1) % cycle.length];
      const m = (typeof TypeSystem !== "undefined" && TypeSystem.getTypeMatchup)
        ? TypeSystem.getTypeMatchup(atk, def)
        : { mult: 1.5, verb: "beats" };
      return { atk: atk, def: def, mult: m.mult || 1.5, verb: m.verb || "beats" };
    });

    const sameTierMult = edges.length ? edges[0].mult : 1.5;
    const crossTierCap = 1.15;

    // SVG Pentagon Element Ring (320x236 viewBox)
    const cx = 160, cy = 118, rad = 82;
    const pts = cycle.map(function (el, i) {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / cycle.length;
      return {
        id: el,
        info: (typeof TypeSystem !== "undefined" && TypeSystem.getTypeInfo) ? TypeSystem.getTypeInfo(el) : { id: el, label: el, color: "#cfa072" },
        x: Math.round(cx + Math.cos(ang) * rad),
        y: Math.round(cy + Math.sin(ang) * rad)
      };
    });

    let svgArrows = "";
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const ux = dx / dist, uy = dy / dist;
      const x1 = +(a.x + ux * 31).toFixed(1);
      const y1 = +(a.y + uy * 31).toFixed(1);
      const x2 = +(b.x - ux * 34).toFixed(1);
      const y2 = +(b.y - uy * 34).toFixed(1);
      svgArrows += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + a.info.color + '" stroke-width="3" stroke-linecap="round" marker-end="url(#guideArrowHead)" opacity="0.92"/>';
    }

    let svgNodes = "";
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const shortLbl = p.info.label === "ELECTRIC" ? "ELEC" : p.info.label;
      svgNodes +=
        '<g class="guide-ring-node">' +
          '<circle cx="' + p.x + '" cy="' + p.y + '" r="26" fill="' + (p.info.dark || "#1a1625") + '" stroke="' + p.info.color + '" stroke-width="3"/>' +
          '<text x="' + p.x + '" y="' + (p.y + 4) + '" text-anchor="middle" fill="' + p.info.color + '" font-size="12" font-weight="800" font-family="system-ui, sans-serif">' + shortLbl + '</text>' +
        '</g>';
    }

    const neutralInfo = (typeof TypeSystem !== "undefined" && TypeSystem.getTypeInfo)
      ? TypeSystem.getTypeInfo("NEUTRAL")
      : { id: "NEUTRAL", label: "NEUTRAL", color: "#cfa072", desc: "Balanced everyday gear." };

    const edgeRowsHtml = edges.map(function (e) {
      const pillA = (typeof TypeSystem !== "undefined" && TypeSystem.renderElementPill) ? TypeSystem.renderElementPill(e.atk, false) : e.atk;
      const pillB = (typeof TypeSystem !== "undefined" && TypeSystem.renderElementPill) ? TypeSystem.renderElementPill(e.def, false) : e.def;
      return '<div class="guide-edge-row">' +
        '<div class="guide-edge-pair">' + pillA + '<span class="guide-edge-arrow" aria-hidden="true">&rarr;</span>' + pillB + '</div>' +
        '<span class="guide-edge-verb">' + e.verb + '</span>' +
      '</div>';
    }).join("");

    const t1Stages = (typeof BattleSystem !== "undefined" && BattleSystem.getStageCountForTier) ? BattleSystem.getStageCountForTier(1) : 3;
    const t20Stages = (typeof BattleSystem !== "undefined" && BattleSystem.getStageCountForTier) ? BattleSystem.getStageCountForTier(20) : 12;
    let apexNoteHtml = "";
    if (maxTier >= 15) {
      apexNoteHtml =
        '<div class="guide-apex-note">' +
          '<div class="guide-edge-pair">' +
            ((typeof TypeSystem !== "undefined" && TypeSystem.renderElementPill) ? TypeSystem.renderElementPill("ASTRAL", false) : "ASTRAL") +
            '<span class="guide-edge-arrow" aria-hidden="true">&harr;</span>' +
            ((typeof TypeSystem !== "undefined" && TypeSystem.renderElementPill) ? TypeSystem.renderElementPill("CHAOS", false) : "CHAOS") +
          '</div>' +
          '<span>Astral and Chaos deal extra damage (1.5x) to each other, and normal damage to everything else. Tip: Fuse two 10-win Veterans to soften their big hits!</span>' +
        '</div>';
    } else if (maxTier >= 10) {
      apexNoteHtml =
        '<div class="guide-apex-note">' +
          '<div class="guide-edge-pair">' +
            ((typeof TypeSystem !== "undefined" && TypeSystem.renderElementPill) ? TypeSystem.renderElementPill("ASTRAL", false) : "ASTRAL") +
          '</div>' +
          '<span>Unlocked at Tier 10! Astral deals and takes normal damage against the 5 basic elements. Watch for its rival at Tier 15!</span>' +
        '</div>';
    }

    host.innerHTML =
      '<div class="guide-stack">' +
        '<section class="px-box guide-card">' +
          '<div class="guide-card-head">' +
            '<span class="guide-card-title">ELEMENT CYCLE</span>' +
            '<span class="badge badge-star">' + sameTierMult + 'x SAME-TIER</span>' +
          '</div>' +
          '<div class="guide-ring-wrap">' +
            '<svg class="guide-ring-svg" viewBox="0 0 320 236" role="img" aria-label="Element advantage ring">' +
              '<defs>' +
                '<marker id="guideArrowHead" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">' +
                  '<path d="M 0 1 L 10 5 L 0 9 z" fill="#ffe066"/>' +
                '</marker>' +
              '</defs>' +
              svgArrows +
              svgNodes +
              '<text x="160" y="114" text-anchor="middle" fill="#ffe066" font-size="14" font-weight="900">' + sameTierMult + 'x</text>' +
              '<text x="160" y="130" text-anchor="middle" fill="#b8b2cc" font-size="12" font-weight="700">BEATS</text>' +
            '</svg>' +
          '</div>' +
          '<div class="guide-edge-list">' + edgeRowsHtml + '</div>' +
          '<div class="guide-neutral-note">' +
            ((typeof TypeSystem !== "undefined" && TypeSystem.renderElementPill) ? TypeSystem.renderElementPill("NEUTRAL", false) : "NEUTRAL") +
            '<span>' + (neutralInfo.desc || "No elemental weakness or bonus.") + ' Deals 1.0x vs all types.</span>' +
          '</div>' +
          apexNoteHtml +
          '<div class="guide-callout">' +
            '<strong>Cross-Tier Cap:</strong> Same-tier Super Effective deals <strong>' + sameTierMult + 'x</strong> damage. Against higher-tier enemies, elemental bonus caps at <strong>' + crossTierCap + 'x</strong>. Forge current-tier supplies to overpower tougher tiers.' +
          '</div>' +
        '</section>' +

        '<section class="px-box guide-card">' +
          '<div class="guide-card-head">' +
            '<span class="guide-card-title">WEAPON STATS</span>' +
            '<span class="guide-card-tag">FORGE &amp; GEAR</span>' +
          '</div>' +
          '<div class="guide-grid">' +
            '<div class="guide-tile"><strong>PWR</strong><span>Core hit damage. Scales sharply with weapon Tier, Iconic recipes, and Fusion.</span></div>' +
            '<div class="guide-tile"><strong>DEF</strong><span>Raises Max HP in battle and boosts incoming damage reduction when you Brace.</span></div>' +
            '<div class="guide-tile"><strong>SPD</strong><span>Sets turn cooldown (FAST / MED / HEAVY) and adjusts per-hit weight.</span></div>' +
            '<div class="guide-tile"><strong>CRIT</strong><span>Widens the Gold Crit and Green Hit timing windows on the Strike bar.</span></div>' +
          '</div>' +
          '<div class="guide-sub-note"><strong>Traits &amp; Mutations:</strong> Slot 1 controls element &amp; trait priority. Mutations add finite charges of bonus HP, power, and elemental specials.</div>' +
        '</section>' +

        '<section class="px-box guide-card">' +
          '<div class="guide-card-head">' +
            '<span class="guide-card-title">TIER PROGRESSION</span>' +
            '<span class="guide-card-tag">T1 &ndash; T20</span>' +
          '</div>' +
          '<p class="guide-copy">Beat each tier\'s Gate Boss (' + t1Stages + '&ndash;' + t20Stages + ' stages) to unlock higher-tier Shop supplies. Higher-tier items deal and soak way more damage.</p>' +
        '</section>' +

        '<section class="px-box guide-card">' +
          '<div class="guide-card-head">' +
            '<span class="guide-card-title">COMBAT ACTIONS</span>' +
            '<span class="guide-card-tag">TURN BAR</span>' +
          '</div>' +
          '<div class="guide-action-list">' +
            '<div class="guide-action-row"><span class="guide-act-pill act-strike">STRIKE</span><span>Tap the moving bar: <strong>Gold Crit</strong> deals peak damage, <strong>Green</strong> lands solid hits, outer zones <strong>Glance</strong>.</span></div>' +
            '<div class="guide-action-row"><span class="guide-act-pill act-brace">BRACE</span><span>Hit the 5-tap rotating arc to soak heavy enemy blows and fill your Turn Bar faster.</span></div>' +
            '<div class="guide-action-row"><span class="guide-act-pill act-parry">PARRY</span><span>Trace the 3&times;3 glowing pattern to block 100% damage and gain +20% Turn Bar.</span></div>' +
            '<div class="guide-action-row"><span class="guide-act-pill act-counter">COUNTER</span><span>Tap the flashing pads in rhythm order to strike first for heavy bonus damage.</span></div>' +
          '</div>' +
        '</section>' +
      '</div>';

    return true;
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
    renderPostBattleUpsells: renderPostBattleUpsells,
    renderGuidePanel: renderGuidePanel
  };
})();
