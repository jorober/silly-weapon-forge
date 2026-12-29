/* ============================================================================
   SILLY WEAPON FORGE v6 - ARENA LAYOUT A: DUEL STAGE CAROUSEL (WAVE 3)
   Swipeable Hero Fight Poster + Two-Way Synced Bottom Rung Carousel +
   Dynamic Equipped Bar Matchup Pill + 1-Tap Counter Shortcut.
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

  function formatMatchPill(fighter, rival) {
    if (!fighter || !rival || typeof BattleSystem === "undefined") {
      return { cls: "even", txt: "NO WEAPON" };
    }
    const m = BattleSystem.estimateMatchup(fighter, rival);
    if (!m || !m.pMatch) return { cls: "even", txt: "1.0x EVEN" };
    const multTxt = m.pMatch.mult.toFixed(2).replace(/\.00$/, ".0").replace(/(\.\d)0$/, "$1") + "x";
    if (m.pMatch.cls === "super") return { cls: "super", txt: "&#9650; " + multTxt + " SUPER" };
    if (m.pMatch.cls === "weak") return { cls: "weak", txt: "&#9660; " + multTxt + " WEAK" };
    return { cls: "even", txt: "1.0x EVEN" };
  }

  function elPillHtml(elId, compact) {
    if (typeof TypeSystem !== "undefined" && TypeSystem.renderElementPill) {
      return TypeSystem.renderElementPill(elId, compact);
    }
    return '<span class="btype-pill btype-' + elId + '">' + elId + '</span>';
  }

  function elSvgHtml(elId, size) {
    if (typeof TypeSystem !== "undefined" && TypeSystem.getElementSvg) {
      return TypeSystem.getElementSvg(elId, size || 13);
    }
    return elId;
  }

  function renderArenaLayoutA(ctx) {
    if (!ctx || typeof document === "undefined") return false;
    const rivals = Array.isArray(ctx.rivals) ? ctx.rivals : [];
    const fighter = ctx.fighter || null;
    const rackWeapons = Array.isArray(ctx.rackWeapons) ? ctx.rackWeapons : [];
    const arenaTier = ctx.arenaTier || 1;
    const maxTier = ctx.maxTier || 1;
    const tierInfo = ctx.tierInfo || null;
    const rerollCost = ctx.rerollCost || 20;
    const isReduced = !!ctx.reducedMotion;

    if (!rivals.length) return false;
    setFocusedRivalIndex(focusedRivalIndex, rivals.length);
    const activeRv = rivals[focusedRivalIndex] || rivals[0];

    // 1. Top Tier Stepper + Reroll Chip
    const prevBtn = document.getElementById("arenaTierPrevBtn");
    const nextBtn = document.getElementById("arenaTierNextBtn");
    const jumpBtn = document.getElementById("arenaTierJumpBtn");
    const rerollBtn = document.getElementById("rerollRivalsBtn");
    if (prevBtn) prevBtn.disabled = arenaTier <= 1;
    if (nextBtn) nextBtn.disabled = arenaTier >= maxTier;
    if (jumpBtn) {
      const tName = tierInfo && tierInfo.name ? tierInfo.name.toUpperCase() : ("TIER " + arenaTier);
      const tFirstWord = tName.split(/[\s&/]+/)[0] || ("T" + arenaTier);
      const tShort = tFirstWord.length > 10 ? (tFirstWord.slice(0, 9) + ".") : tFirstWord;
      jumpBtn.innerHTML = 'T' + arenaTier + ' &middot; ' + tShort + ' &#9662;';
      jumpBtn.style.color = (tierInfo && tierInfo.color) ? tierInfo.color : "var(--gold)";
    }
    if (rerollBtn) {
      rerollBtn.innerHTML = '&#8635; &#9733;' + rerollCost;
    }

    // 2. Pinned Equipped Weapon Strip (Inspect icon separate from SWITCH)
    const eqBar = document.getElementById("equippedFighterBar");
    if (eqBar) {
      if (!fighter) {
        eqBar.innerHTML =
          '<div class="eq-empty">' +
            '<span>No weapon equipped</span>' +
            '<button type="button" class="btn btn-gold btn-sm btn-inline" id="eqGoForgeBtn">FORGE</button>' +
          '</div>';
        const gf = document.getElementById("eqGoForgeBtn");
        if (gf && ctx.onGoForge) gf.addEventListener("click", ctx.onGoForge);
      } else {
        const bt = BattleSystem.getWeaponBattleType(fighter);
        const rarity = ctx.getRarity ? ctx.getRarity(fighter) : { color: "var(--gold)", frameCls: "" };
        const pwr = BattleSystem.getWeaponCombatPower(fighter);
        const isHD = (typeof FusionRenderer !== "undefined" && FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(fighter.key));
        const isHDSmooth = !isHD && (typeof FusionRenderer !== "undefined" && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(fighter));
        const mu = formatMatchPill(fighter, activeRv);
        const canSwitch = rackWeapons.length > 1;
        eqBar.innerHTML =
          '<button type="button" class="eq-left" id="eqInspectArea" aria-label="Inspect ' + fighter.name + '">' +
            '<span class="eq-thumb-wrap">' +
              '<img class="eq-thumb ' + rarity.frameCls + (isHD ? ' hd-art' : (isHDSmooth ? ' hd-smooth' : '')) + '" src="' + FusionRenderer.getWeaponSnapshotURL(fighter) + '" alt="' + fighter.name + '" />' +
              '<span class="inspect-pip" aria-hidden="true">&#128269;</span>' +
            '</span>' +
            '<span class="eq-meta">' +
              '<span class="eq-name" style="color:' + rarity.color + ';">' + fighter.name + '</span>' +
              '<span class="eq-sub">' +
                elPillHtml(bt, true) +
                '<span class="eq-pwr">PWR ' + pwr + '</span>' +
                '<span class="eq-match-pill eq-match-' + mu.cls + '">' + mu.txt + '</span>' +
              '</span>' +
            '</span>' +
          '</button>' +
          '<button type="button" class="btn btn-cyan btn-sm btn-inline eq-switch-btn" id="eqSwitchBtn">' + (canSwitch ? 'SWITCH' : 'ARSENAL') + '</button>';

        const inspArea = document.getElementById("eqInspectArea");
        if (inspArea && ctx.onInspectWeapon) {
          inspArea.addEventListener("click", function () { ctx.onInspectWeapon(fighter); });
        }
        const swBtn = document.getElementById("eqSwitchBtn");
        if (swBtn) {
          swBtn.addEventListener("click", function () {
            if (canSwitch && ctx.onSwitchFighter) ctx.onSwitchFighter();
            else if (ctx.onOpenArsenal) ctx.onOpenArsenal();
          });
        }
      }
    }

    // 3. Swipeable Hero Fight Poster
    const heroWrap = document.getElementById("arenaHeroCarousel");
    if (heroWrap) {
      const rv = activeRv;
      if (typeof FusionRenderer !== "undefined" && FusionRenderer.preloadWeapon) FusionRenderer.preloadWeapon(rv.weapon);
      if (typeof AvatarRenderer !== "undefined" && AvatarRenderer.preloadPortrait) AvatarRenderer.preloadPortrait(rv.customerId);
      const lock = ctx.getLockStatus ? ctx.getLockStatus(rv) : { unlocked: true, isCleared: false, isCurrent: true, shortBtn: "LOCKED", reasons: [] };
      const wsLow = ctx.getWagerSpec ? ctx.getWagerSpec(fighter, rv) : { wagerAmount: 0, totalWinGain: rv.baseReward || 20 };
      const canEnter = !!(fighter && lock.unlocked);
      const rRarity = ctx.getRarity ? ctx.getRarity(rv.weapon) : { color: "var(--gold)", frameCls: "" };
      const rIsHD = (typeof FusionRenderer !== "undefined" && FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(rv.weapon.key));
      const rIsHDSmooth = !rIsHD && (typeof FusionRenderer !== "undefined" && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(rv.weapon));
      const rPortraitSrc = (typeof AvatarRenderer !== "undefined" && AvatarRenderer.getPortraitURL)
        ? AvatarRenderer.getPortraitURL(rv.customerId)
        : SpriteEngine.getCustomerURL(rv.customerId);
      const rPortraitHd = rv.customerId === "swimmer" || !!(typeof SpriteEngine !== "undefined" && SpriteEngine.hasHDCustomer && SpriteEngine.hasHDCustomer(rv.customerId));

      const weakList = (typeof TypeSystem !== "undefined" && TypeSystem.getWeaknesses) ? TypeSystem.getWeaknesses(rv.battleType) : [];
      const weakEl = weakList.length ? weakList[0] : null;
      let counterActionHtml = "";
      if (!weakEl) {
        counterActionHtml = '<div class="arena-counter-bar"><span class="arena-weak-lbl">NEUTRAL MATCH</span></div>';
      } else {
        const fighterHasCounter = !!(fighter && (fighter.battleType === weakEl || fighter.secondaryType === weakEl));
        const ownedCounter = rackWeapons.find(function (w) { return w && (w.battleType === weakEl || w.secondaryType === weakEl); });
        let rightBtn = "";
        if (fighterHasCounter) {
          rightBtn = '<span class="counter-ready-pill">&#10003; READY</span>';
        } else if (ownedCounter) {
          rightBtn = '<button type="button" class="btn btn-cyan btn-sm counter-act-btn" id="arenaEquipCounterBtn">EQUIP ' + elSvgHtml(weakEl, 13) + '</button>';
        } else {
          rightBtn = '<button type="button" class="btn btn-gold btn-sm counter-act-btn" id="arenaForgeCounterBtn">FORGE ' + elSvgHtml(weakEl, 13) + '</button>';
        }
        counterActionHtml =
          '<div class="arena-counter-bar">' +
            '<div class="arena-weak-side"><span class="arena-weak-lbl">WEAK TO</span> ' + elPillHtml(weakEl, false) + '</div>' +
            rightBtn +
          '</div>';
      }

      const rankBadgeCls = rv.isGateBoss ? "hero-rank-boss" : (rv.isRoamingBoss ? "hero-rank-roamer" : "hero-rank-std");
      const statusChipHtml = !lock.unlocked
        ? '<span class="rival-status-chip locked">&#128274; ' + (lock.shortBtn || 'LOCKED') + '</span>'
        : (lock.isCleared
          ? '<span class="rival-status-chip done">&#10003; CLEARED</span>'
          : (rv.isGateBoss
            ? ('<span class="rival-status-chip boss-unlock">' + (rv.isFinalBoss ? 'FINALE' : ('&#128275; T' + rv.unlocksTier)) + '</span>')
            : '<span class="rival-status-chip cur">NEXT</span>'));

      const fightLabel = !fighter
        ? "FORGE WEAPON FIRST"
        : (!lock.unlocked
          ? (lock.shortBtn || "LOCKED")
          : (wsLow.wagerAmount > 0 ? ('FIGHT! &middot; &#9733;' + wsLow.wagerAmount + '+') : 'FIGHT! &middot; FREE'));

      const isPrevDisabled = focusedRivalIndex <= 0;
      const isNextDisabled = focusedRivalIndex >= rivals.length - 1;

      heroWrap.innerHTML =
        '<button type="button" class="arena-arrow-btn" id="arenaPrevRivalBtn" aria-label="Previous rival"' + (isPrevDisabled ? ' disabled' : '') + '>&#8249;</button>' +
        '<div class="px-box arena-hero-poster' + (rv.isGateBoss ? ' is-boss' : '') + (lock.unlocked ? '' : ' is-locked') + '" id="arenaHeroPoster">' +
          '<div class="hero-poster-top">' +
            '<div class="hero-rank-group">' +
              '<span class="rival-tier-tag ' + rv.tierCls + ' ' + rankBadgeCls + '">' + (rv.isGateBoss ? '&#128081; ' : '') + rv.tierLabel + '</span>' +
              statusChipHtml +
            '</div>' +
            '<span class="hero-prize">+&#9733;' + wsLow.totalWinGain + '</span>' +
          '</div>' +

          '<div class="hero-poster-center">' +
            '<div class="hero-portrait-wrap">' +
              '<img class="hero-portrait' + (rPortraitHd ? ' hd-portrait' : '') + '" src="' + rPortraitSrc + '" alt="' + rv.name + '" />' +
            '</div>' +
            '<div class="hero-rival-name">' + rv.name + '</div>' +
            '<button type="button" class="hero-weapon-pill" id="arenaInspectRivalWpnBtn" aria-label="Inspect ' + rv.weapon.name + '">' +
              '<img class="hero-wpn-thumb ' + rRarity.frameCls + (rIsHD ? ' hd-art' : (rIsHDSmooth ? ' hd-smooth' : '')) + '" src="' + FusionRenderer.getWeaponSnapshotURL(rv.weapon) + '" alt="' + rv.weapon.name + '" />' +
              '<span class="hero-wpn-name" style="color:' + rRarity.color + ';">' + (rv.weapon.isStar ? '&#9733; ' : '') + rv.weapon.name + '</span>' +
              elPillHtml(rv.battleType, true) +
              '<span class="hero-wpn-pip" aria-hidden="true">&#128269;</span>' +
            '</button>' +
          '</div>' +

          counterActionHtml +

          '<button type="button" class="btn ' + (canEnter ? 'btn-red' : 'btn-ghost') + ' btn-cta arena-fight-cta" id="arenaFightCtaBtn"' + (canEnter ? '' : ' disabled') + '>' + fightLabel + '</button>' +
        '</div>' +
        '<button type="button" class="arena-arrow-btn" id="arenaNextRivalBtn" aria-label="Next rival"' + (isNextDisabled ? ' disabled' : '') + '>&#8250;</button>';

      const prevRBtn = document.getElementById("arenaPrevRivalBtn");
      const nextRBtn = document.getElementById("arenaNextRivalBtn");
      if (prevRBtn && !isPrevDisabled) {
        prevRBtn.addEventListener("click", function () {
          setFocusedRivalIndex(focusedRivalIndex - 1, rivals.length);
          if (ctx.onFocusChange) ctx.onFocusChange(focusedRivalIndex);
        });
      }
      if (nextRBtn && !isNextDisabled) {
        nextRBtn.addEventListener("click", function () {
          setFocusedRivalIndex(focusedRivalIndex + 1, rivals.length);
          if (ctx.onFocusChange) ctx.onFocusChange(focusedRivalIndex);
        });
      }
      const inspectRBtn = document.getElementById("arenaInspectRivalWpnBtn");
      if (inspectRBtn && ctx.onInspectRivalWeapon) {
        inspectRBtn.addEventListener("click", function () { ctx.onInspectRivalWeapon(rv); });
      }
      const eqCtrBtn = document.getElementById("arenaEquipCounterBtn");
      if (eqCtrBtn && weakEl && ctx.onEquipWeapon) {
        const ownedCounter = rackWeapons.find(function (w) { return w && (w.battleType === weakEl || w.secondaryType === weakEl); });
        if (ownedCounter) {
          eqCtrBtn.addEventListener("click", function () { ctx.onEquipWeapon(ownedCounter.uid); });
        }
      }
      const fgCtrBtn = document.getElementById("arenaForgeCounterBtn");
      if (fgCtrBtn && weakEl && ctx.onForgeElement) {
        fgCtrBtn.addEventListener("click", function () { ctx.onForgeElement(weakEl); });
      }
      const fightBtn = document.getElementById("arenaFightCtaBtn");
      if (fightBtn && canEnter && ctx.onChallengeRival) {
        fightBtn.addEventListener("click", function () { ctx.onChallengeRival(rv); });
      }
      bindSwipeHandlers({
        zoneEl: document.getElementById("arenaHeroPoster"),
        count: rivals.length,
        onStep: function (delta) {
          const nextIdx = Math.max(0, Math.min(rivals.length - 1, focusedRivalIndex + delta));
          if (nextIdx !== focusedRivalIndex) {
            setFocusedRivalIndex(nextIdx, rivals.length);
            if (ctx.onFocusChange) ctx.onFocusChange(focusedRivalIndex);
          }
        }
      });
    }

    // 4. Synchronized Swipeable Bottom Rung Carousel
    const rungWrap = document.getElementById("arenaRungCarousel");
    if (rungWrap) {
      rungWrap.innerHTML = rivals.map(function (rv, i) {
        const lock = ctx.getLockStatus ? ctx.getLockStatus(rv) : { unlocked: true, isCleared: false, isCurrent: i === 0 };
        const isSel = i === focusedRivalIndex;
        const pSrc = (typeof AvatarRenderer !== "undefined" && AvatarRenderer.getPortraitURL)
          ? AvatarRenderer.getPortraitURL(rv.customerId)
          : SpriteEngine.getCustomerURL(rv.customerId);
        const firstName = String(rv.name || "Rival").split(" ")[0];
        const tagTxt = rv.isGateBoss ? "&#128081; BOSS" : (lock.isCleared ? ("&#10003; R" + (i + 1)) : (lock.isCurrent ? ("&#9673; R" + (i + 1)) : ("&#128274; R" + (i + 1))));
        const subTxt = rv.isGateBoss
          ? (lock.isCleared ? "Cleared" : (rv.isFinalBoss ? "Finale" : ("&#128275; T" + rv.unlocksTier)))
          : (lock.isCleared ? "Rematch" : (lock.isCurrent ? "Next Up" : "Locked"));
        return '<button type="button" role="tab" aria-selected="' + (isSel ? 'true' : 'false') + '" data-rung-idx="' + i + '" class="px-box rung-pill' + (isSel ? ' active' : '') + (rv.isGateBoss ? ' is-boss' : '') + (lock.isCleared ? ' is-done' : '') + (!lock.unlocked ? ' is-locked' : '') + '">' +
          '<div class="rung-pill-top">' +
            '<span class="rung-pill-tag">' + tagTxt + '</span>' +
            elPillHtml(rv.battleType, true) +
          '</div>' +
          '<div class="rung-pill-mid">' +
            '<img class="rung-pill-avatar" src="' + pSrc + '" alt="" />' +
            '<span class="rung-pill-name">' + firstName + '</span>' +
          '</div>' +
          '<div class="rung-pill-sub">' + subTxt + '</div>' +
        '</button>';
      }).join("");

      rungWrap.querySelectorAll("[data-rung-idx]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          const idx = parseInt(btn.getAttribute("data-rung-idx"), 10);
          if (!isNaN(idx) && idx !== focusedRivalIndex) {
            setFocusedRivalIndex(idx, rivals.length);
            if (ctx.onFocusChange) ctx.onFocusChange(focusedRivalIndex);
          }
        });
      });

      const activePill = rungWrap.querySelector('[data-rung-idx="' + focusedRivalIndex + '"]');
      if (activePill && typeof activePill.scrollIntoView === "function") {
        activePill.scrollIntoView({
          behavior: isReduced ? "auto" : "smooth",
          inline: "center",
          block: "nearest"
        });
      }
    }
    return true;
  }

  function render(ctx) {
    if (deps.render) return deps.render(ctx);
    return renderArenaLayoutA(ctx);
  }

  function bindSwipeHandlers(ctx) {
    if (deps.bindSwipe) return deps.bindSwipe(ctx);
    const el = ctx && ctx.zoneEl;
    if (!el || !ctx.onStep) return false;
    let startX = null;
    let startY = null;
    el.addEventListener("pointerdown", function (e) {
      if (e.target && e.target.closest && e.target.closest("button")) return;
      startX = e.clientX;
      startY = e.clientY;
    });
    el.addEventListener("pointerup", function (e) {
      if (startX === null) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      startX = null;
      startY = null;
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
        ctx.onStep(dx < 0 ? 1 : -1);
      }
    });
    el.addEventListener("pointercancel", function () {
      startX = null;
      startY = null;
    });
    return true;
  }

  return {
    LAYOUT: LAYOUT,
    init: init,
    getFocusedRivalIndex: getFocusedRivalIndex,
    setFocusedRivalIndex: setFocusedRivalIndex,
    resolveNextFocusIndex: resolveNextFocusIndex,
    renderArenaLayoutA: renderArenaLayoutA,
    render: render,
    bindSwipeHandlers: bindSwipeHandlers
  };
})();
