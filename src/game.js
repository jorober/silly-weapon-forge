/* ============================================================================
   SILLY WEAPON FORGE v4 - MAIN GAME LOOP, 3-SLOT WORKBENCH, MULTI-SLOT & SAVE
============================================================================ */

function defaultState() {
  return {
    coins: 25,
    totalEarned: 25,
    unlockedTiers: [0],
    unlocked: ITEMS.filter(i => i.cost === 0 && !i.isWorkshopTool).map(i => i.id),
    discoveredStars: [],
    discoveredBlunders: [],
    discoveredEasterEggs: [],
    unlockedDummies: ["straw"],
    equippedDummy: "straw",
    fusedCount: 0,
    fusionUnlocked: false,
    discoveredMatchups: {},
    defeatedTierBosses: [],
    selectedArenaTier: 0,
    tierProgress: { "1": { rookieCleared: false, contenderCleared: false, bossDefeated: false, supplyDropClaimed: false } },
    tierLadderProgress: { "1": 0 },
    tierRivals: {},
    opponentDex: {},
    ownedCosmetics: [],
    avatarConfig: (typeof AvatarComposer !== "undefined" && AvatarComposer.createDefaultConfig) ? AvatarComposer.createDefaultConfig() : {
      heroId: "hero_01", skinId: null, aura: null
    },
    upsellCounters: {},
    rookieFarmStreak: 0,
    unlockedMutations: ["fizzy"],
    braceCharges: 3,
    parryCharges: 2,
    counterCharges: 1,
    boosterStock: { guitaramp: 0, carturbo: 0, nitrokit: 0 },
    wagerMode: "low",
    pendingBattle: null,
    biggestUpsetLabel: "",
    craftedCombos: {},
    craftedCount: 0,
    soldCount: 0,
    soldRecipes: {},
    soldBaseCounts: {},
    bestSale: 0,
    rack: [],
    rackCapacity: BattleSystem.BASE_RACK_SLOTS,
    shields: 0,
    battlesWon: 0,
    battlesLost: 0,
    underdogWins: 0,
    bestStreak: 0,
    biggestUpsetOdds: 100,
    hallOfFame: [],
    shopCravingId: undefined
  };
}

let state = defaultState();
let pendingSlotConfirm = null;
let slots = [null, null];
let fuseSlots = [null, null];
let selectedMutationId = null;
let currentWeapon = null;
let buyerQueue = [];
let buyerIndex = 0;
let buyerJitters = [];
let currentOffer = 0;
let currentOfferMeta = null;
let currentCraving = null;
let activeRivals = [];
let selectedFighterUid = null;
let lastBattleOutcome = null;
let lastKnownRank = null;
let lastMasteryEarnedCount = null;
let currentTab = "forge";
let prevMainTab = "forge";

// Filter states
let invTierFilter = -1; // -1 = ALL, 0 = T0 Free Starter, 1..20 = Paid Tiers
let invElementFilters = []; // [] = ALL, else OR array of element IDs ("WATER" | "FIRE" | "ELECTRIC" | "METAL" | "WOOD" | "NEUTRAL")
let shopTierTab = 1;
let shopSectionTab = "supplies"; // "supplies" | "gear" | "wardrobe"
let mutTargetUid = null;
let dexTierFilter = -1; // -1 = ALL, 0..20 = Tier
let dexModeTab = "recipes"; // "recipes" | "opponents" | "records"
let dexCategory = "stars"; // "stars" | "all" | "eggs" | "blunders"
let dexSearchQuery = "";
let dexAllSubView = "items"; // "items" | "discovered"
let dexSelectedItemId = null;
let dexPartnerFilter = "all"; // "all" | "crafted" | "missing"
let dexDiscoveredPage = 1;
let dexLazyObserver = null;
const DEX_PAGE_SIZE = 40;
const TOTAL_ALL_COMBOS = Math.floor((ITEMS.length * (ITEMS.length - 1)) / 2);
let activeOppDetailId = null;
let activeOppDetailPose = "main";
let activeAvatarMood = "idle";

// Pre-battle setup, stepped reward reveals & FIFO toast queue
let pendingPreBattleRival = null;
let pendingRewardQueue = [];
let pendingRewardIdx = 0;
let toastQueue = [];
let toastActive = false;

// Live animated weapon preview loop (throttled for mobile battery)
let previewAnimId = null;
let previewTick = 0;
let previewLastDraw = 0;
let isForging = false;
let keepVictoryMusic = false;
let victoryCardOpenedAt = 0;
let coinFlightTimer = null;
let activeCoinFlightId = 0;
let resultRewardAnimId = null;
let confettiWaveTimer = null;
let confettiTrickleTimer = null;

function comboHistoryKey(idA, idB, mutationId) {
  return pairKey(idA, idB) + (mutationId ? "@" + mutationId : "");
}

function isComboKnown(idA, idB, mutationId) {
  const ck = comboHistoryKey(idA, idB, mutationId);
  if (state.craftedCombos && state.craftedCombos[ck]) return true;
  if (!mutationId && state.discoveredStars && state.discoveredStars.indexOf(pairKey(idA, idB)) !== -1) return true;
  return false;
}

const dirtyTabs = { forge: false, arena: false, arsenal: false, shop: false, dex: false };
let checkpointSaveTimer = null;
let checkpointSavePending = false;

function isBattleModalOpen() {
  if (typeof document === "undefined") return false;
  const bm = document.getElementById("battleModal");
  return !!(bm && bm.classList.contains("open"));
}

function flushDirtyTab(tab) {
  if (!tab || !dirtyTabs[tab]) return;
  dirtyTabs[tab] = false;
  if (tab === "forge") {
    renderInvFilters();
    renderItemGrid();
    renderSlots();
  } else if (tab === "arena") {
    renderBattleScreen();
  } else if (tab === "arsenal") {
    renderRack();
  } else if (tab === "shop") {
    renderSupplyShop();
    if (shopSectionTab === "wardrobe") renderShopWardrobe();
  } else if (tab === "dex") {
    renderDexFilters();
    renderDex();
    renderOpponentDex();
    renderHallOfFame();
  }
}

function saveState() {
  if (checkpointSaveTimer) {
    clearTimeout(checkpointSaveTimer);
    checkpointSaveTimer = null;
  }
  checkpointSavePending = false;
  const sid = SaveManager.getActiveSlotId();
  if (!sid) return;
  const res = SaveManager.saveSlot(sid, state);
  if (res && !res.ok && res.error === "quota") {
    showToast("Storage full! Delete an unused save slot.");
  }
}

function scheduleCheckpointSave() {
  checkpointSavePending = true;
  if (checkpointSaveTimer) return;
  const runWrite = () => {
    checkpointSaveTimer = null;
    if (!checkpointSavePending) return;
    checkpointSavePending = false;
    const sid = SaveManager.getActiveSlotId();
    if (!sid) return;
    const res = SaveManager.saveSlot(sid, state, { checkpointOnly: true });
    if (res && !res.ok && res.error === "quota") {
      showToast("Storage full! Delete an unused save slot.");
    }
  };
  checkpointSaveTimer = setTimeout(() => {
    if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(runWrite, { timeout: 300 });
    } else {
      runWrite();
    }
  }, 160);
}

function flushPendingSave() {
  if (checkpointSavePending) saveState();
}

function recordDiscoveredMatchup(atkType, defType, res) {
  if (!res || !atkType || !defType || atkType === defType) return;
  if (atkType === "NEUTRAL" || defType === "NEUTRAL") return;
  if (!state.discoveredMatchups) state.discoveredMatchups = {};
  const key = TypeSystem.matchupKey(atkType, defType);
  if (!state.discoveredMatchups[key]) {
    state.discoveredMatchups[key] = res.cls || "neutral";
    if (isBattleModalOpen()) scheduleCheckpointSave();
    else saveState();
  }
}

function showTraitPopover(anchorEl, traitId) {
  if (typeof UIInspect !== "undefined" && UIInspect.showTraitPopover) {
    UIInspect.showTraitPopover(anchorEl, traitId);
    return;
  }
}

function dismissTraitPopover() {
  if (typeof UIInspect !== "undefined" && UIInspect.dismissTraitPopover) {
    UIInspect.dismissTraitPopover();
    return;
  }
  const pop = document.getElementById("traitPopover");
  if (pop) pop.style.display = "none";
}

function renderTraitsHtml(traits) {
  if (typeof UIInspect !== "undefined" && UIInspect.renderTraitsHtml) {
    return UIInspect.renderTraitsHtml(traits);
  }
  if (!Array.isArray(traits) || !traits.length || typeof TypeSystem === "undefined") return "";
  return traits.slice(0, 1).map(tid => {
    const info = TypeSystem.getTraitInfo(tid);
    if (!info) return "";
    const chipTxt = info.chip ? (info.icon ? (info.icon + " " + info.chip) : info.chip) : info.label;
    return '<button type="button" class="trait-chip trait-chip-btn" data-trait-id="' + info.id + '" style="color:' + info.color + ';border-color:' + info.color + '88;"><span class="trait-pfx">TRAIT:</span> ' + chipTxt + '</button>';
  }).join("");
}

function renderDirectMatchupHtml(weapon) {
  if (!weapon || typeof TypeSystem === "undefined") return "";
  if (weapon && weapon.isSecretOneShot) {
    return '<span class="matchup-seg strong" style="color:var(--gold);">&#9733; SUPER EFFECTIVE (1.5&times;) vs EVERY ELEMENT!</span>';
  }
  const bt = BattleSystem.getWeaponBattleType(weapon);
  const sum = TypeSystem.getDirectMatchupSummary(bt, weapon.secondaryType || null);
  if (!sum) return "";
  const mkPill = (elId) => TypeSystem.renderElementPill ? TypeSystem.renderElementPill(elId, false) : ('<span class="btype-pill btype-' + elId + '">' + elId + '</span>');
  if (sum.primaryType === "NEUTRAL" && !sum.hybridStrongVs) {
    return '<span class="wm-neutral">Balanced Neutral</span>';
  }
  const parts = [];
  if (sum.strongVs) {
    parts.push('<span class="wm-pair">&#9650; ' + mkPill(sum.strongVs) + '</span>');
  }
  if (sum.hybridStrongVs && sum.hybridStrongVs !== sum.strongVs) {
    parts.push('<span class="wm-pair">+ ' + mkPill(sum.hybridStrongVs) + '</span>');
  }
  if (sum.weakTo) {
    parts.push('<span class="wm-pair">&#9660; ' + mkPill(sum.weakTo) + '</span>');
  }
  return parts.join('<span class="wm-sep">&middot;</span>');
}

function openWeaponInspect(weapon, opts) {
  if (!weapon) return;
  const o = opts || {};
  clearToast();
  if (SFX.open) SFX.open(); else SFX.tap();
  const battleActive = !!(BattleSystem.isActive && BattleSystem.isActive());
  if (battleActive && BattleSystem.setPaused) {
    BattleSystem.setPaused(true);
  }
  const modal = document.getElementById("weaponInspectModal");
  if (!modal) return;
  const bt = BattleSystem.getWeaponBattleType(weapon);
  const rarity = getWeaponRarity(weapon);
  const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(weapon.key);
  const isHDSmooth = !isHD && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(weapon);
  const pwr = BattleSystem.getWeaponCombatPower(weapon);
  const spdBand = BattleSystem.getSpeedBand(weapon.speed);
  const precBand = TypeSystem.precisionBand(typeof weapon.precision === "number" ? weapon.precision : 50);

  const pausedEl = document.getElementById("wiPausedBadge");
  if (pausedEl) pausedEl.style.display = battleActive ? "inline-flex" : "none";
  const tierEl = document.getElementById("wiTierBadge");
  if (tierEl) tierEl.textContent = "T" + Math.max(0, Math.min(20, typeof weapon.maxTier === "number" ? weapon.maxTier : 1));
  const rEl = document.getElementById("wiRarity");
  if (rEl) { rEl.textContent = rarity.label; rEl.className = "badge " + rarity.cls; }
  const vetBadgeEl = document.getElementById("wiVetBadge");
  if (vetBadgeEl) {
    if (weapon.isVeteranFusion) {
      vetBadgeEl.style.display = "inline-flex";
      vetBadgeEl.innerHTML = "&#9733; VET FUSION";
    } else if (weapon.isVeteran || (weapon.wins || 0) >= 10) {
      vetBadgeEl.style.display = "inline-flex";
      vetBadgeEl.innerHTML = "&#9733; VETERAN";
    } else {
      vetBadgeEl.style.display = "none";
    }
  }
  const starEl = document.getElementById("wiStarBadge");
  if (starEl) starEl.style.display = weapon.isStar ? "inline-flex" : "none";
  const t1 = document.getElementById("wiTypeBadge");
  if (t1) {
    t1.className = "btype-pill btype-" + bt;
    t1.innerHTML = (TypeSystem.getElementSvg ? (TypeSystem.getElementSvg(bt, 12) + ' ') : '') + '<span>' + bt + '</span>';
  }
  const t2 = document.getElementById("wiTypeBadge2");
  if (t2) {
    if (weapon.secondaryType) {
      t2.style.display = "inline-flex";
      t2.className = "btype-pill btype-" + weapon.secondaryType;
      t2.innerHTML = (TypeSystem.getElementSvg ? (TypeSystem.getElementSvg(weapon.secondaryType, 12) + ' ') : '') + '<span>' + weapon.secondaryType + '</span>';
    } else {
      t2.style.display = "none";
    }
  }
  const imgEl = document.getElementById("wiImg");
  if (imgEl) {
    imgEl.src = FusionRenderer.getWeaponSnapshotURL(weapon);
    imgEl.className = rarity.frameCls + (isHD ? " hd-art" : (isHDSmooth ? " hd-smooth" : ""));
    imgEl.alt = weapon.name || "Weapon";
  }
  const zoomBtn = document.getElementById("wiArtZoomBtn");
  if (zoomBtn) {
    zoomBtn.onclick = () => openArtZoomModal(weapon);
  }
  const nameEl = document.getElementById("wiName");
  if (nameEl) {
    nameEl.textContent = weapon.name || "Weapon";
    nameEl.style.color = rarity.color;
  }
  const isUndiscoveredStar = o.maskUndiscoveredStar && weapon.isStar && state.discoveredStars.indexOf(weapon.key) === -1;
  const recEl = document.getElementById("wiRecipe");
  if (recEl) {
    if (isUndiscoveredStar) {
      recEl.textContent = "Secret Iconic Recipe";
    } else if (Array.isArray(weapon.itemNames) && weapon.itemNames.length) {
      recEl.textContent = weapon.itemNames.join(" + ");
    } else {
      recEl.textContent = weapon.key || "";
    }
  }
  const trEl = document.getElementById("wiTraits");
  if (trEl) trEl.innerHTML = renderTraitsHtml(weapon.traits);

  const pEl = document.getElementById("wiPower");
  const dEl2 = document.getElementById("wiDef");
  const sEl = document.getElementById("wiSpeed");
  const cEl = document.getElementById("wiCrit");
  const wDef = typeof weapon.defense === "number" ? weapon.defense : 50;
  const wHp = BattleSystem.getWeaponMaxHp ? BattleSystem.getWeaponMaxHp(weapon) : 200;
  if (pEl) pEl.textContent = String(pwr);
  if (dEl2) dEl2.textContent = wDef + " (" + wHp + ")";
  if (sEl) sEl.textContent = spdBand.label;
  if (cEl) cEl.textContent = precBand.label;

  const mEl = document.getElementById("wiMatchup");
  if (mEl) mEl.innerHTML = renderDirectMatchupHtml(weapon);

  const vetBoxEl = document.getElementById("wiVetBox");
  if (vetBoxEl) {
    const ownedVetEntry = weapon.uid ? getRackEntry(weapon.uid) : null;
    if (weapon.isSecretOneShot) {
      vetBoxEl.style.display = "block";
      vetBoxEl.className = "wi-vet-box is-secret";
      vetBoxEl.innerHTML = "<strong>&#10022; 1-FIGHT SECRET WEAPON:</strong> Shatters into 1,000 pieces after 1 battle (even with a Shield).";
    } else if (weapon.isVeteranFusion) {
      vetBoxEl.style.display = "block";
      vetBoxEl.className = "wi-vet-box is-vet";
      vetBoxEl.innerHTML = "<strong>&#9733; VETERAN FUSION:</strong> 1.85&times; Super hits on both elements, ignores elemental resist, softens rival Super hits &amp; holds up to 4 Traits!";
    } else if (weapon.isVeteran || (weapon.wins || 0) >= 10) {
      vetBoxEl.style.display = "block";
      vetBoxEl.className = "wi-vet-box is-vet";
      vetBoxEl.innerHTML = "<strong>&#9733; VETERAN (10/10):</strong> +1 Bonus Trait unlocked! Fuse two Veterans for 1.85&times; Super hits, tough elemental defense &amp; 4 Traits.";
    } else if (ownedVetEntry) {
      const wNow = Math.min(10, Math.max(0, weapon.wins || 0));
      vetBoxEl.style.display = "block";
      vetBoxEl.className = "wi-vet-box";
      vetBoxEl.innerHTML = "<strong>VETERAN: " + wNow + "/10</strong> &middot; Reach 10 wins for +1 bonus trait &amp; Veteran Fusion bonuses.";
    } else {
      vetBoxEl.style.display = "none";
      vetBoxEl.innerHTML = "";
    }
  }

  const kitBoxEl = document.getElementById("wiKitBox");
  if (kitBoxEl) {
    const ownedKitEntry = (!battleActive && weapon.uid && !weapon.isSecretOneShot) ? getRackEntry(weapon.uid) : null;
    if (ownedKitEntry) {
      renderWeaponInspectKits(kitBoxEl, ownedKitEntry, weapon, o);
    } else {
      kitBoxEl.style.display = "none";
      kitBoxEl.innerHTML = "";
    }
  }

  const exEl = document.getElementById("wiExtra");
  if (exEl) {
    const bits = [];
    if (weapon.mutation) {
      bits.push(weapon.mutation.name + (weapon.mutationDepleted ? " (burned)" : (" (" + weapon.mutationCharges + "/" + weapon.mutationMaxCharges + " uses)")));
    }
    if (o.hofMeta) {
      bits.push((o.hofMeta.wins || 0) + " wins");
      if (o.hofMeta.fate === "SOLD") bits.push("Sold ★" + (o.hofMeta.soldPrice || 0));
      else if (o.hofMeta.fate === "SHATTERED") bits.push("Shattered");
      else if (o.hofMeta.fate === "FUSED") bits.push("Fused");
      else if (o.hofMeta.fate === "SCRAPPED") bits.push("Scrapped");
    } else if (weapon.wins > 0) {
      bits.push(weapon.wins + "W streak");
    }
    if (weapon.insured) bits.push("Shielded");
    if (bits.length || (o.hofMeta && o.hofMeta.upsetWin)) {
      exEl.style.display = "block";
      const upsetHtml = (o.hofMeta && o.hofMeta.upsetWin) ? ' <span class="upset-win-badge">&#9889; UPSET WIN</span>' : '';
      exEl.innerHTML = (bits.length ? ('<span>' + bits.join(" &middot; ") + '</span>') : '') + upsetHtml;
    } else {
      exEl.style.display = "none";
    }
  }
  const dEl = document.getElementById("wiDesc");
  if (dEl) dEl.textContent = weapon.desc || "";

  const actEl = document.getElementById("wiActions");
  if (actEl) {
    actEl.innerHTML = "";
    const actionsList = (o.actions && Array.isArray(o.actions)) ? o.actions.slice() : [];
    const ownedEntry = (!o.hideMutate && !battleActive && weapon.uid && !weapon.isSecretOneShot) ? getRackEntry(weapon.uid) : null;
    if (ownedEntry && !actionsList.some(a => a && a.id === "mutate")) {
      actionsList.push({
        id: "mutate",
        label: "MUTATE",
        cls: "btn-cyan",
        onClick: () => openWeaponMutationModal(ownedEntry.uid)
      });
    }
    actionsList.forEach(a => {
      const btn = document.createElement("button");
      btn.className = "btn " + (a.cls || "btn-ghost") + " btn-sm";
      btn.textContent = a.label;
      btn.addEventListener("click", () => {
        closeWeaponInspect();
        if (typeof a.onClick === "function") a.onClick();
      });
      actEl.appendChild(btn);
    });
  }

  modal.classList.add("open");
  syncModalBodyClass();
}

function closeWeaponInspect() {
  const modal = document.getElementById("weaponInspectModal");
  if (!modal || !modal.classList.contains("open")) return;
  if (SFX.close) SFX.close(); else SFX.tap();
  closeModalEl(modal);
  if (BattleSystem.isActive && BattleSystem.isActive() && BattleSystem.setPaused) {
    BattleSystem.setPaused(false);
  }
  syncModalBodyClass();
}

let menuAvatarConfig = null;

function getMenuAvatarDisplayName(avCfg) {
  if (!avCfg || typeof AvatarComposer === "undefined") return "";
  if (avCfg.skinId && Array.isArray(AvatarComposer.WARDROBE_CATALOG)) {
    const sk = AvatarComposer.WARDROBE_CATALOG.find(c => c.id === avCfg.skinId);
    if (sk && sk.name) return sk.name;
  }
  if (avCfg.heroId && Array.isArray(AvatarComposer.HERO_PRESETS)) {
    const hr = AvatarComposer.HERO_PRESETS.find(h => h.id === avCfg.heroId);
    if (hr && hr.label) return hr.label;
  }
  return "";
}

function renderMainMenu() {
  const idx = SaveManager.getIndex();
  const buildInfo = AppUpdater.getBuildInfo();
  const setVer = document.getElementById("settingsBuildVersion");
  if (setVer) setVer.textContent = "Build: " + (buildInfo.version || "v5");

  const contBtn = document.getElementById("menuContinueBtn");
  const heroStrip = document.getElementById("menuHeroStrip");
  const sumEl = document.getElementById("menuActiveSummary");
  const slotsBtn = document.getElementById("openSaveSlotsBtn");
  const lastId = idx.lastPlayedSlotId;
  const lastMeta = lastId ? idx.slots[lastId] : null;
  const usedCount = SaveManager.getSlotIds().filter(sid => !!idx.slots[sid]).length;

  if (contBtn) {
    contBtn.style.display = "flex";
    if (lastMeta && !lastMeta.incompatible) {
      contBtn.textContent = "CONTINUE";
    } else {
      contBtn.textContent = "PLAY";
    }
  }
  if (sumEl) {
    const mAvWrap = document.getElementById("menuAvatarWrap");
    const mAvImg = document.getElementById("menuAvatarImg");
    if (lastMeta && !lastMeta.incompatible) {
      const rankShort = String(lastMeta.rank || "RANK 1").split(":")[0].replace("RANK ", "Rank ");
      let rawSlotAv = (lastMeta && lastMeta.avatarConfig) ? lastMeta.avatarConfig : null;
      if (!rawSlotAv && lastId && SaveManager.peekSlotAvatarConfig) {
        rawSlotAv = SaveManager.peekSlotAvatarConfig(lastId);
      }
      const slotAvCfg = (typeof AvatarComposer !== "undefined" && AvatarComposer.normalizeConfig)
        ? AvatarComposer.normalizeConfig(rawSlotAv || state.avatarConfig)
        : (rawSlotAv || state.avatarConfig);
      menuAvatarConfig = slotAvCfg;
      const heroTitle = getMenuAvatarDisplayName(slotAvCfg);
      const line1 = heroTitle ? (lastMeta.name + ' &middot; ' + heroTitle) : lastMeta.name;
      if (heroStrip) heroStrip.style.display = "flex";
      sumEl.style.display = "block";
      sumEl.innerHTML =
        '<div class="menu-sum-title">' + line1 + '</div>' +
        '<div class="menu-sum-meta">' + rankShort + ' &middot; Tier ' + lastMeta.maxTier + ' &middot; <strong style="color:var(--gold);">&#9733;' + lastMeta.coins + '</strong></div>';
      if (mAvWrap && mAvImg && typeof AvatarComposer !== "undefined" && AvatarComposer.getPortraitURL) {
        const paintMenuAv = () => {
          const avSrc = AvatarComposer.getPortraitURL(slotAvCfg, "idle");
          if (avSrc) { mAvImg.src = avSrc; mAvWrap.style.display = "flex"; }
          syncPlayerAvatarUI();
        };
        if (AvatarComposer.preloadConfig) {
          AvatarComposer.preloadConfig(slotAvCfg, paintMenuAv);
        } else {
          paintMenuAv();
        }
      }
    } else {
      menuAvatarConfig = null;
      if (heroStrip) heroStrip.style.display = "none";
      sumEl.style.display = "none";
      if (mAvWrap) mAvWrap.style.display = "none";
    }
  }
  if (slotsBtn) {
    slotsBtn.textContent = usedCount > 0 ? ("SAVE SLOTS (" + usedCount + "/3)") : "SAVE SLOTS";
  }

  const grid = document.getElementById("menuSlotsGrid");
  if (!grid) return;
  grid.innerHTML = "";
  const trashSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>';
  SaveManager.getSlotIds().forEach(sid => {
    const meta = idx.slots[sid];
    const num = sid.replace("slot", "");
    const card = document.createElement("div");
    if (!meta) {
      card.className = "save-slot-card empty";
      card.innerHTML =
        '<div class="save-slot-empty-info"><span class="save-slot-name">Slot ' + num + '</span><span class="save-slot-meta">Empty</span></div>' +
        '<button class="btn btn-cyan btn-sm btn-slot-new" data-slot-act="new">NEW GAME</button>';
      card.querySelector('[data-slot-act="new"]').addEventListener("click", () => {
        const fresh = defaultState();
        const sc = rollCustomerCraving(fresh.unlockedMutations);
        fresh.shopCravingId = sc ? sc.id : null;
        SaveManager.createSlot(sid, fresh, "Slot " + num);
        closeSaveSlotsModal(true);
        enterGameWithSlot(sid);
      });
    } else if (meta.incompatible) {
      card.className = "save-slot-card incompatible";
      card.innerHTML =
        '<div class="save-slot-top"><span class="save-slot-name">' + meta.name + '</span><span class="save-slot-badge bad">LEGACY</span></div>' +
        '<div class="save-slot-meta">Older save archived safely.</div>' +
        '<div class="save-slot-actions">' +
          '<button class="btn btn-cyan" data-slot-act="backup">ARCHIVE</button>' +
          '<button class="btn btn-ghost btn-slot-del" data-slot-act="overwrite" aria-label="Start fresh in ' + meta.name + '">' + trashSvg + '</button>' +
        '</div>';
      card.querySelector('[data-slot-act="backup"]').addEventListener("click", () => openSlotConfirmModal("incompatible", sid));
      card.querySelector('[data-slot-act="overwrite"]').addEventListener("click", () => openSlotConfirmModal("overwrite", sid));
    } else {
      const isLast = sid === lastId;
      const rankShort = String(meta.rank || "RANK 1").split(":")[0].replace("RANK ", "Rank ");
      card.className = "save-slot-card" + (isLast ? " last-played" : "");
      card.innerHTML =
        '<div class="save-slot-head-block">' +
          '<div class="save-slot-top">' +
            '<span class="save-slot-name">' + meta.name + '</span>' +
            (meta.importedFromV3
              ? '<span class="save-slot-badge imported">v3 IMPORT</span>'
              : (isLast ? '<span class="save-slot-badge">ACTIVE</span>' : '')) +
          '</div>' +
          '<div class="save-slot-meta">' + rankShort + ' &middot; Tier ' + meta.maxTier + ' &middot; <strong>&#9733;' + meta.coins + '</strong></div>' +
        '</div>' +
        '<div class="save-slot-actions">' +
          '<button class="btn ' + (isLast ? 'btn-gold' : 'btn-cyan') + '" data-slot-act="load">' + (isLast ? 'RESUME' : 'LOAD') + '</button>' +
          '<button class="btn btn-ghost btn-slot-del" data-slot-act="delete" aria-label="Delete ' + meta.name + '" title="Delete ' + meta.name + '">' + trashSvg + '</button>' +
        '</div>';
      card.querySelector('[data-slot-act="load"]').addEventListener("click", () => {
        closeSaveSlotsModal(true);
        enterGameWithSlot(sid);
      });
      card.querySelector('[data-slot-act="delete"]').addEventListener("click", () => openSlotConfirmModal("delete", sid));
    }
    grid.appendChild(card);
  });
  syncSettingsUI();
}

function openSaveSlotsModal() {
  renderMainMenu();
  if (SFX.open) SFX.open(); else SFX.tap();
  const m = document.getElementById("saveSlotsModal");
  if (m) m.classList.add("open");
  syncModalBodyClass();
}

function closeSaveSlotsModal(silent) {
  const m = document.getElementById("saveSlotsModal");
  if (!m || !m.classList.contains("open")) return;
  if (!silent) { if (SFX.close) SFX.close(); else SFX.tap(); }
  closeModalEl(m);
  syncModalBodyClass();
}

function openSlotConfirmModal(mode, slotId) {
  pendingSlotConfirm = { mode: mode, slotId: slotId };
  const idx = SaveManager.getIndex();
  const meta = idx.slots[slotId];
  const label = (meta && meta.name) ? meta.name : ("Slot " + slotId.replace("slot", ""));
  const titleEl = document.getElementById("slotConfirmTitle");
  const descEl = document.getElementById("slotConfirmDesc");
  const okBtn = document.getElementById("slotConfirmOkBtn");
  const copyBtn = document.getElementById("slotCopyBackupBtn");
  const badgeEl = document.getElementById("slotConfirmBadge");

  if (mode === "delete") {
    badgeEl.textContent = "DELETE SAVE";
    titleEl.textContent = "DELETE " + label.toUpperCase() + "?";
    titleEl.style.color = "var(--red)";
    descEl.textContent = "This permanently deletes " + label + (meta ? (" (★" + meta.coins + ", T" + meta.maxTier + ", " + meta.starsFound + " Iconic).") : ".");
    okBtn.textContent = "DELETE SLOT";
    okBtn.className = "btn btn-red";
    copyBtn.style.display = "none";
  } else if (mode === "overwrite") {
    badgeEl.textContent = "OVERWRITE SAVE";
    titleEl.textContent = "OVERWRITE " + label.toUpperCase() + "?";
    titleEl.style.color = "var(--orange)";
    descEl.textContent = "Starting a fresh game will replace " + label + (meta ? (" (★" + meta.coins + ", T" + meta.maxTier + ").") : ".");
    okBtn.textContent = "START FRESH";
    okBtn.className = "btn btn-red";
    copyBtn.style.display = "none";
  } else {
    badgeEl.textContent = "LEGACY ARCHIVE";
    titleEl.textContent = label.toUpperCase() + " BACKUP";
    titleEl.style.color = "var(--cyan)";
    descEl.textContent = "Your older incompatible save is safely archived. Copy the backup JSON if you want to keep it, or start fresh in this slot.";
    okBtn.textContent = "START FRESH";
    okBtn.className = "btn btn-gold";
    copyBtn.style.display = "block";
  }
  if (SFX.open) SFX.open(); else SFX.tap();
  document.getElementById("slotConfirmModal").classList.add("open");
  syncModalBodyClass();
}

function closeSlotConfirmModal() {
  pendingSlotConfirm = null;
  if (SFX.close) SFX.close(); else SFX.tap();
  closeModalEl("slotConfirmModal");
  syncModalBodyClass();
}

function enterGameWithSlot(slotId) {
  const res = SaveManager.loadSlot(slotId, defaultState);
  if (!res || !res.ok) {
    if (res && res.incompatible) {
      openSlotConfirmModal("incompatible", slotId);
    } else {
      showToast("Could not load save slot.");
    }
    return;
  }
  state = res.state;
  if (typeof state.shopCravingId === "undefined") {
    const sc = rollCustomerCraving(state.unlockedMutations || ["fizzy"]);
    state.shopCravingId = sc ? sc.id : null;
  }
  slots = [null, null];
  fuseSlots = [null, null];
  selectedMutationId = null;
  currentWeapon = null;
  selectedFighterUid = state.rack.length > 0 ? state.rack[0].uid : null;
  const maxTInit = getMaxUnlockedTier();
  const rawSelT = (typeof state.selectedArenaTier === "number" && !isNaN(state.selectedArenaTier)) ? state.selectedArenaTier : maxTInit;
  state.selectedArenaTier = Math.max(0, Math.min(maxTInit, rawSelT));
  activeRivals = ensureTierRivals(state.selectedArenaTier);
  invTierFilter = -1;
  invElementFilters = [];
  shopTierTab = pickDefaultShopTier();
  dexTierFilter = -1;
  dexCategory = "stars";
  dexSearchQuery = "";
  dexAllSubView = "items";
  dexSelectedItemId = null;
  dexPartnerFilter = "all";
  dexDiscoveredPage = 1;
  DummyArena.setDummy(state.equippedDummy || "straw", false);
  const ds = document.getElementById("dexSearch");
  if (ds) ds.value = "";
  const mm = document.getElementById("mainMenuScreen");
  if (mm) mm.classList.remove("open");
  if (!SFX.muted && SFX.unlockAudio) SFX.unlockAudio();
  if (typeof Music !== "undefined" && !Music.muted && Music.unlockAndResume) {
    Music.unlockAndResume();
  }
  if (typeof BackgroundStage !== "undefined" && BackgroundStage.sync) BackgroundStage.sync();
  if (SFX.open) SFX.open(); else SFX.tap();
  syncSettingsUI();
  syncPlayerAvatarUI();
  lastKnownRank = getRankNumber();
  lastMasteryEarnedCount = countEarnedMastery();
  renderHUD({ skipRankSfx: true });
  dirtyTabs.forge = false;
  dirtyTabs.arena = true;
  dirtyTabs.arsenal = true;
  dirtyTabs.shop = true;
  dirtyTabs.dex = true;
  switchTab("forge");
  if (state.pendingBattle && state.pendingBattle.fighterUid && state.pendingBattle.rival && getRackEntry(state.pendingBattle.fighterUid)) {
    const pb = state.pendingBattle;
    const desc = document.getElementById("resumeBattleDesc");
    if (desc) {
      desc.textContent = "Your clash vs " + pb.rival.name + " (" + pb.playerHp + " HP vs " + pb.rivalHp + " HP) was interrupted." + (pb.wagerEscrowed > 0 ? (" Escrowed wager: ★" + pb.wagerEscrowed + ".") : "");
    }
    const rm = document.getElementById("resumeBattleModal");
    if (rm) rm.classList.add("open");
    syncModalBodyClass();
  } else if (state.pendingBattle) {
    state.pendingBattle = null;
    saveState();
  }
}

function returnToMainMenu() {
  flushPendingSave();
  saveState();
  BattleSystem.stopBattle();
  DummyArena.close();
  stopWeaponPreviewLoop();
  keepVictoryMusic = false;
  if (typeof Music !== "undefined" && Music.setState) Music.setState("ambient");
  document.querySelectorAll(".modal-backdrop.open").forEach(m => m.classList.remove("open"));
  const mm = document.getElementById("mainMenuScreen");
  if (mm) mm.classList.add("open");
  renderMainMenu();
  syncPlayerAvatarUI();
  syncModalBodyClass();
  if (typeof BackgroundStage !== "undefined" && BackgroundStage.sync) BackgroundStage.sync();
}

function getMaxUnlockedTier() {
  const tiers = (state.unlockedTiers || [0]).filter(t => typeof t === "number" && t >= 0);
  return tiers.length ? Math.max.apply(null, tiers) : 0;
}

function isTierUnlocked(tier) {
  const t = typeof tier === "number" && !isNaN(tier) ? Math.floor(tier) : 0;
  if (t <= 0) return true;
  return Array.isArray(state.unlockedTiers) && state.unlockedTiers.indexOf(t) !== -1;
}

function isItemTierUnlocked(itemOrId) {
  const item = typeof itemOrId === "string" ? getItem(itemOrId) : itemOrId;
  if (!item) return false;
  return isTierUnlocked(item.tier || 0);
}

function getNextLockedTier() {
  for (let t = 1; t <= 20; t++) {
    if (!isTierUnlocked(t)) return t;
  }
  return null;
}

function getArenaTier() {
  const maxT = getMaxUnlockedTier();
  const raw = (typeof state.selectedArenaTier === "number" && !isNaN(state.selectedArenaTier)) ? state.selectedArenaTier : maxT;
  return Math.max(0, Math.min(maxT, Math.floor(raw)));
}

function getLoadoutGuardContext() {
  const weapons = (state && Array.isArray(state.rack))
    ? state.rack.map(hydrateRackWeapon).filter(Boolean)
    : [];
  const eq = selectedFighterUid ? getRackWeaponByUid(selectedFighterUid) : null;
  return {
    weapons: weapons,
    equippedWeapon: eq,
    rackCapacity: (state && typeof state.rackCapacity === "number") ? state.rackCapacity : BattleSystem.BASE_RACK_SLOTS,
    maxRackSlots: BattleSystem.MAX_RACK_SLOTS
  };
}

function ensureTierProgress(tier) {
  const raw = (typeof tier === "number" && !isNaN(tier)) ? Math.floor(tier) : 0;
  const t = Math.max(0, Math.min(20, raw));
  const sc = BattleSystem.getStageCountForTier ? BattleSystem.getStageCountForTier(t) : 3;
  if (!state.tierProgress || typeof state.tierProgress !== "object") state.tierProgress = {};
  const k = String(t);
  const nextUnlocked = Array.isArray(state.unlockedTiers) && state.unlockedTiers.indexOf(t + 1) !== -1;
  const bossInList = Array.isArray(state.defeatedTierBosses) && state.defeatedTierBosses.indexOf(t + 1) !== -1;
  if (!state.tierProgress[k] || typeof state.tierProgress[k] !== "object") {
    const legacy = (state.tierLadderProgress && typeof state.tierLadderProgress[k] === "number") ? state.tierLadderProgress[k] : 0;
    const conquered = legacy >= sc || nextUnlocked || bossInList;
    const cr = conquered ? sc : Math.max(0, Math.min(sc - 1, Math.floor(legacy)));
    state.tierProgress[k] = {
      clearedRungs: cr,
      rookieCleared: cr >= 1,
      contenderCleared: cr >= 2,
      bossDefeated: conquered,
      supplyDropClaimed: conquered
    };
  } else {
    const tp = state.tierProgress[k];
    const rawCr = typeof tp.clearedRungs === "number" && !isNaN(tp.clearedRungs) ? Math.floor(tp.clearedRungs) : 0;
    const conquered = !!tp.bossDefeated || rawCr >= sc || nextUnlocked || bossInList;
    tp.bossDefeated = conquered;
    tp.clearedRungs = conquered ? sc : Math.max(0, Math.min(sc - 1, rawCr));
    tp.rookieCleared = tp.clearedRungs >= 1 || !!tp.rookieCleared;
    tp.contenderCleared = tp.clearedRungs >= 2 || !!tp.contenderCleared;
    if (typeof tp.supplyDropClaimed !== "boolean") tp.supplyDropClaimed = !!tp.bossDefeated;
  }
  return state.tierProgress[k];
}

function ensureTierRivals(tier) {
  const raw = (typeof tier === "number" && !isNaN(tier)) ? Math.floor(tier) : getArenaTier();
  const t = Math.max(0, Math.min(20, raw));
  const sc = BattleSystem.getStageCountForTier ? BattleSystem.getStageCountForTier(t) : 3;
  if (!state.tierRivals || typeof state.tierRivals !== "object") state.tierRivals = {};
  const k = String(t);
  const existing = state.tierRivals[k];
  const tp = ensureTierProgress(t);
  const guardCtx = getLoadoutGuardContext();
  if (Array.isArray(existing) && existing.length === sc && existing.every(Boolean) && existing[sc - 1].isGateBoss) {
    // If tier was pre-rolled while player had 0 weapons (fresh save boot) and Stage 0 is still untouched, enforce Tier-Entry Element Guard once player equips a weapon
    if ((tp.clearedRungs || 0) === 0 && !tp.bossDefeated && !existing[0]._entryGuardedWithLoadout && guardCtx.weapons.length > 0 && BattleSystem.getEntryAllowedElements) {
      const allowed = BattleSystem.getEntryAllowedElements(guardCtx);
      if (allowed.indexOf(existing[0].battleType) === -1) {
        const guardedR0 = BattleSystem.generateSingleRungRival(t, 0, existing, guardCtx);
        if (guardedR0) {
          guardedR0.ladderTier = t;
          guardedR0.ladderStage = 0;
          existing[0] = guardedR0;
        }
      } else {
        existing[0]._entryGuardedWithLoadout = true;
      }
    }
    return existing;
  }
  const gen = BattleSystem.generateRivals(t, state.unlockedTiers, state.unlockedMutations, tp, guardCtx);
  state.tierRivals[k] = gen;
  return gen;
}

function isForgeItemAvailable(item) {
  if (!item) return false;
  if (item.isConsumableBooster) {
    return !!(state.boosterStock && (state.boosterStock[item.id] || 0) > 0);
  }
  return state.unlocked.indexOf(item.id) !== -1;
}

function getRankNumber() {
  const n = state.discoveredStars.length;
  const maxT = getMaxUnlockedTier();
  if (n >= 60 && maxT >= 20) return 8;
  if (n >= 42 && maxT >= 15) return 7;
  if (n >= 28 && maxT >= 12) return 6;
  if (n >= 18 && maxT >= 10) return 5;
  if (n >= 11 && maxT >= 6) return 4;
  if (n >= 5 && maxT >= 4) return 3;
  if (n >= 2 && maxT >= 2) return 2;
  return 1;
}

function getRank() {
  const r = getRankNumber();
  const names = {
    1: "RANK 1: JUNK TINKERER",
    2: "RANK 2: TAPE APPRENTICE",
    3: "RANK 3: BACKYARD WIZARD",
    4: "RANK 4: ARCADE TINKERER",
    5: "RANK 5: MASTER OF FORGE",
    6: "RANK 6: MAD INVENTOR",
    7: "RANK 7: CHAOS ARCHITECT",
    8: "RANK 8: COSMIC GOOFSMITH"
  };
  return names[r] || names[1];
}

function getMasteryBadgeSpecs() {
  const iconic = state.discoveredStars.length;
  const wins = state.battlesWon || 0;
  const streak = state.bestStreak || 0;
  const maxT = getMaxUnlockedTier();
  return [
    { id: "wins25",   title: "Arena Brawler",   prog: wins + "/25 Wins",       earned: wins >= 25,   rule: "Win 25 Arena battles across any tier." },
    { id: "wins75",   title: "Arena Legend",    prog: wins + "/75 Wins",       earned: wins >= 75,   rule: "Win 75 Arena battles to cement your legacy." },
    { id: "iconic15", title: "Iconic Hunter",   prog: iconic + "/15 Iconic",   earned: iconic >= 15, rule: "Discover 15 Iconic Weapons by forging signature recipes." },
    { id: "iconic50", title: "Master Forger",   prog: iconic + "/50 Iconic",   earned: iconic >= 50, rule: "Discover 50 Iconic Weapons in your Dex." },
    { id: "streak5",  title: "Hot Streak",      prog: streak + "/5 Streak",    earned: streak >= 5,  rule: "Win 5 Arena battles in a row without a loss." },
    { id: "streak10", title: "Unstoppable",     prog: streak + "/10 Streak",   earned: streak >= 10, rule: "Reach a 10-battle Arena win streak." },
    { id: "tier10",   title: "Mid-Tier Champ",  prog: "Tier " + maxT + "/10",  earned: maxT >= 10,   rule: "Unlock Arena Tier 10 by defeating Gate Bosses." },
    { id: "tier20",   title: "Grand Champion",  prog: "Tier " + maxT + "/20",  earned: maxT >= 20,   rule: "Reach Arena Tier 20: Cosmic Vault." }
  ];
}

function countEarnedMastery() {
  return getMasteryBadgeSpecs().filter(b => b.earned).length;
}

function getTierColor(tierNum) {
  const info = getTierInfo(tierNum);
  return info ? info.color : "#6ee787";
}

function clearToast() {
  clearTimeout(showToast._t);
  clearTimeout(showToast._gap);
  toastQueue = [];
  toastActive = false;
  const el = document.getElementById("toast");
  if (el) el.classList.remove("show");
}

function syncModalBodyClass() {
  if (typeof document === "undefined" || !document.body) return;
  document.body.classList.toggle("modal-open", !!document.querySelector(".modal-backdrop.open"));
  if (typeof BackgroundStage !== "undefined" && BackgroundStage.sync) BackgroundStage.sync();
}

function isSteppedRevealShowing() {
  const bm = document.getElementById("battleModal");
  if (!bm || !bm.classList.contains("open")) return false;
  const rb = document.getElementById("battleResultBox");
  const ub = document.getElementById("unlockStepBox");
  return (rb && rb.style.display !== "none") || (ub && ub.style.display !== "none");
}

function pumpToastQueue() {
  const el = document.getElementById("toast");
  if (!el || toastActive || toastQueue.length === 0) return;
  const msg = toastQueue.shift();
  toastActive = true;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    el.classList.remove("show");
    toastActive = false;
    if (toastQueue.length > 0) {
      clearTimeout(showToast._gap);
      showToast._gap = setTimeout(pumpToastQueue, 220);
    }
  }, 1900);
}

function showToast(msg, opts) {
  if (!msg) return;
  if (!(opts && opts.force) && isSteppedRevealShowing()) return;
  const el = document.getElementById("toast");
  if (!el) return;
  if (toastQueue.length > 0 && toastQueue[toastQueue.length - 1] === msg) return;
  if (toastActive && el.textContent === msg) return;
  toastQueue.push(msg);
  if (toastQueue.length > 4) toastQueue.shift();
  pumpToastQueue();
}

/* ============================================================================
   HUD & 3-SLOT WORKBENCH
============================================================================ */
function ensureEntryKits(entry) {
  if (!entry || typeof entry !== "object") return { brace: 0, parry: 0, counter: 0 };
  if (!entry.kits || typeof entry.kits !== "object") {
    entry.kits = { brace: 0, parry: 0, counter: 0 };
  }
  entry.kits.brace = Math.max(0, Math.floor(Number(entry.kits.brace) || 0));
  entry.kits.parry = Math.max(0, Math.floor(Number(entry.kits.parry) || 0));
  entry.kits.counter = Math.max(0, Math.floor(Number(entry.kits.counter) || 0));
  return entry.kits;
}

function rollFreeRandomKit() {
  const kinds = ["brace", "parry", "counter"];
  const pick = kinds[Math.floor(Math.random() * kinds.length)];
  return {
    brace: pick === "brace" ? 1 : 0,
    parry: pick === "parry" ? 1 : 0,
    counter: pick === "counter" ? 1 : 0
  };
}

function getWeaponKitCost(kind, weapon) {
  const t = Math.max(1, Math.min(20, (weapon && typeof weapon.maxTier === "number") ? weapon.maxTier : getMaxUnlockedTier()));
  if (kind === "brace") return BattleSystem.getBraceCost(t);
  if (kind === "parry") return BattleSystem.getParryCost(t);
  return BattleSystem.getCounterCost(t);
}

function rollVeteranBonusTrait(weapon) {
  if (typeof TypeSystem === "undefined" || !TypeSystem.PHYSICAL_TRAITS) return null;
  const existing = (weapon && Array.isArray(weapon.traits)) ? weapon.traits : [];
  const allIds = Object.keys(TypeSystem.PHYSICAL_TRAITS).filter(id => existing.indexOf(id) === -1);
  if (!allIds.length) return null;
  return allIds[Math.floor(Math.random() * allIds.length)];
}

function renderWeaponInspectKits(kitBoxEl, entry, weapon, inspectOpts) {
  if (!kitBoxEl || !entry) return;
  const kits = ensureEntryKits(entry);
  const caps = {
    brace: BattleSystem.MAX_BRACE_STOCK,
    parry: BattleSystem.MAX_PARRY_STOCK,
    counter: BattleSystem.MAX_COUNTER_STOCK
  };
  const defs = [
    { kind: "brace", label: "BRACE", icon: (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_brace")) || "", glyph: "&#128737;" },
    { kind: "parry", label: "PARRY", icon: (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_parry")) || "", glyph: "&#10022;" },
    { kind: "counter", label: "COUNTER", icon: (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_counter")) || "", glyph: "&#9889;" }
  ];
  const cardsHtml = defs.map(d => {
    const qty = kits[d.kind] || 0;
    const cap = caps[d.kind];
    const cost = getWeaponKitCost(d.kind, weapon);
    const overCap = qty > cap;
    const full = qty >= cap;
    const canBuy = !full && state.coins >= cost;
    const btnLbl = overCap ? "MAX+" : (full ? "FULL" : ("+1 &#9733;" + cost));
    const btnCls = overCap ? "btn-ghost wi-kit-over" : (canBuy ? "btn-gold" : "btn-ghost");
    const iconHtml = d.icon ? ('<img class="wi-kit-icon" src="' + d.icon + '" alt="' + d.label + '" />') : ('<span class="wi-kit-glyph">' + d.glyph + '</span>');
    return '<div class="wi-kit-card' + (overCap ? ' is-overcap' : '') + '">' +
      iconHtml +
      '<div class="wi-kit-cnt">' + d.label + ' ' + qty + '/' + cap + '</div>' +
      '<button type="button" class="btn ' + btnCls + ' btn-sm wi-kit-buy-btn" data-kit-buy="' + d.kind + '"' + (canBuy ? '' : ' disabled') + '>' + btnLbl + '</button>' +
    '</div>';
  }).join("");
  kitBoxEl.style.display = "flex";
  kitBoxEl.innerHTML =
    '<div class="wi-kit-head"><span>LOAD KITS ONTO THIS WEAPON</span><span class="wi-kit-coins">&#9733;' + state.coins + '</span></div>' +
    '<div class="wi-kit-row">' + cardsHtml + '</div>' +
    '<div class="wi-kit-warn">Loaded kits are lost if this weapon shatters (Shield saves both).</div>';
  kitBoxEl.querySelectorAll("[data-kit-buy]").forEach(btn => {
    btn.addEventListener("click", () => {
      const k = btn.getAttribute("data-kit-buy");
      const cur = ensureEntryKits(entry)[k] || 0;
      const cap = caps[k];
      const cost = getWeaponKitCost(k, weapon);
      if (cur >= cap || state.coins < cost) return;
      state.coins -= cost;
      entry.kits[k] = cur + 1;
      saveState();
      if (SFX.shopBuy) SFX.shopBuy(); else SFX.unlock();
      renderHUD();
      renderRack();
      renderBattleScreen();
      const refreshed = hydrateRackWeapon(entry) || weapon;
      renderWeaponInspectKits(kitBoxEl, entry, refreshed, inspectOpts);
      showToast("Loaded +1 " + k.toUpperCase() + " onto " + refreshed.name);
    });
  });
}

function hydrateRackWeapon(entry) {
  if (!entry) return null;
  let w = null;
  if (entry.kind === "secret" && typeof createSecretWeapon === "function") {
    w = createSecretWeapon(entry.secretId || "binbag_cdcase", { maxTier: entry.maxTier });
  } else if (entry.kind === "fused" && Array.isArray(entry.parents) && entry.parents.length === 2 && typeof hydrateWeaponSpec === "function") {
    w = hydrateWeaponSpec(entry);
  } else if (Array.isArray(entry.items) && entry.items.length >= 2) {
    w = craftWeapon(entry.items[0], entry.items[1], entry.mutationId || null, {
      mutationCharges: entry.mutationCharges,
      bonusTrait: entry.bonusTrait || null
    });
  }
  if (!w) return null;
  if (entry.bonusTrait && !w.isVeteranFusion && typeof TypeSystem !== "undefined" && TypeSystem.PHYSICAL_TRAITS && TypeSystem.PHYSICAL_TRAITS[entry.bonusTrait]) {
    w.bonusTrait = entry.bonusTrait;
    if (!Array.isArray(w.traits)) w.traits = [];
    if (w.traits.indexOf(entry.bonusTrait) === -1) w.traits = [entry.bonusTrait].concat(w.traits);
  }
  w.uid = entry.uid;
  w.wins = entry.wins || 0;
  w.insured = !!entry.insured;
  w.bestUpsetOdds = typeof entry.bestUpsetOdds === "number" ? entry.bestUpsetOdds : 100;
  w.dummyStamp = entry.dummyStamp || null;
  w.veteranRank = 0;
  w.isVeteran = !!(entry.isVeteran || w.wins >= 10);
  w.veteranTrait = entry.veteranTrait || null;
  w.isVeteranFusion = !!(entry.isVeteranFusion || w.isVeteranFusion);
  if (w.veteranTrait && typeof TypeSystem !== "undefined" && TypeSystem.PHYSICAL_TRAITS && TypeSystem.PHYSICAL_TRAITS[w.veteranTrait]) {
    if (!Array.isArray(w.traits)) w.traits = [];
    if (w.traits.indexOf(w.veteranTrait) === -1 && w.traits.length < 4) {
      w.traits = w.traits.concat([w.veteranTrait]);
    }
  }
  w.kits = Object.assign({}, ensureEntryKits(entry));
  if (typeof entry.paidCraftCost === "number") {
    w.paidCraftCost = entry.paidCraftCost;
    w.isSellable = entry.isSellable !== undefined ? !!entry.isSellable : entry.paidCraftCost > 0;
    w.baseValue = w.isSellable ? Math.max(1, Math.floor(w.paidCraftCost * 0.50)) : 0;
  } else if (typeof entry.isSellable === "boolean") {
    w.isSellable = entry.isSellable;
    if (!w.isSellable) w.baseValue = 0;
  }
  w.battleType = BattleSystem.getWeaponBattleType(w);
  return w;
}

function isUnsellableWeapon(w) {
  if (!w) return false;
  const paid = typeof w.paidCraftCost === "number"
    ? w.paidCraftCost
    : (typeof w.craftCost === "number" ? w.craftCost : 0);
  return w.isSellable === false || paid <= 0;
}

function scrapRackWeapon(weapon, toastMsg) {
  if (!weapon) return false;
  if (SFX.unslot) SFX.unslot(); else SFX.tap();
  if ((weapon.wins || 0) >= 1) recordHallOfFame(weapon, "SCRAPPED", 0);
  if (weapon.uid) removeRackWeapon(weapon.uid);
  saveState();
  renderHUD();
  renderSlots();
  renderItemGrid();
  renderRack();
  renderBattleScreen();
  showToast(toastMsg || "Scrapped free starter (slot freed)");
  return true;
}

function getRackEntry(uid) {
  if (!uid) return null;
  for (let i = 0; i < state.rack.length; i++) {
    if (state.rack[i].uid === uid) return state.rack[i];
  }
  return null;
}

function getRackWeaponByUid(uid) {
  const entry = getRackEntry(uid);
  return entry ? hydrateRackWeapon(entry) : null;
}

function removeRackWeapon(uid) {
  if (!uid) return;
  state.rack = state.rack.filter(e => e.uid !== uid);
  if (state.rack.length === 0) {
    state.rookieFarmStreak = 0;
  }
  if (selectedFighterUid === uid) {
    selectedFighterUid = state.rack.length > 0 ? state.rack[0].uid : null;
  }
}

function recordHallOfFame(weapon, fate, soldPrice) {
  if (!weapon || (weapon.wins || 0) < 1) return;
  let found = null;
  for (let i = 0; i < state.hallOfFame.length; i++) {
    if (state.hallOfFame[i].uid === weapon.uid) {
      found = state.hallOfFame[i];
      break;
    }
  }
  if (found) {
    found.wins = Math.max(found.wins || 0, weapon.wins || 0);
    found.bestUpsetOdds = Math.min(found.bestUpsetOdds || 100, weapon.bestUpsetOdds || 100);
    found.fate = fate || found.fate || "ACTIVE";
    if (soldPrice) found.soldPrice = soldPrice;
  } else {
    state.hallOfFame.push({
      uid: weapon.uid,
      kind: weapon.kind || "base",
      fusionDepth: weapon.fusionDepth || 0,
      parents: weapon.parents || null,
      veteranRank: weapon.veteranRank || 0,
      key: weapon.key,
      items: Array.isArray(weapon.items) ? weapon.items.slice() : [],
      mutationId: weapon.mutation ? weapon.mutation.id : null,
      name: weapon.name,
      battleType: weapon.battleType || BattleSystem.getWeaponBattleType(weapon),
      wins: weapon.wins || 0,
      bestUpsetOdds: weapon.bestUpsetOdds || 100,
      fate: fate || "ACTIVE",
      soldPrice: soldPrice || 0
    });
  }
  state.hallOfFame.sort((a, b) => {
    if ((b.wins || 0) !== (a.wins || 0)) return (b.wins || 0) - (a.wins || 0);
    return (a.bestUpsetOdds || 100) - (b.bestUpsetOdds || 100);
  });
  if (state.hallOfFame.length > 5) state.hallOfFame.length = 5;
}

let displayedCoins = state.coins;
let coinAnimId = null;

function popElement(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

function isReducedMotionNow() {
  return !!(typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion());
}

const BackgroundStage = (() => {
  const SCENE_IDS = {
    forge: "bgSceneForge",
    battle: "bgSceneBattle",
    shop: "bgSceneShop",
    dex: "bgSceneDex"
  };
  const VIDEO_IDS = {
    landing: "menuBgVideo",
    forge: "bgVideoForge",
    battle: "bgVideoBattle",
    shop: "bgVideoShop",
    dex: "bgVideoDex"
  };
  const VALID_SCENES = ["forge", "battle", "shop", "dex"];
  const PROP_CACHE = {};
  let _releaseTimer = null;
  let _inited = false;

  function isFileProtocolBg() {
    try {
      return typeof location !== "undefined" && location.protocol === "file:";
    } catch (_) {
      return false;
    }
  }
  function getBgVideoSpec(sceneKey) {
    if (isFileProtocolBg()) return null;
    try {
      const list = (typeof window !== "undefined" && window.__SWF_BUILD__ && Array.isArray(window.__SWF_BUILD__.bgVideos))
        ? window.__SWF_BUILD__.bgVideos
        : null;
      if (!list || !list.length) return null;
      for (let i = 0; i < list.length; i++) {
        if (list[i] && list[i].scene === sceneKey) return list[i];
      }
    } catch (_) {}
    return null;
  }
  function syncSceneVideo(sceneKey, shouldPlay, freezeInPlace) {
    const vid = document.getElementById(VIDEO_IDS[sceneKey]);
    if (!vid) return false;
    const spec = getBgVideoSpec(sceneKey);
    if (!spec || !shouldPlay) {
      if (vid.classList.contains("active")) {
        vid.classList.remove("active");
        try { vid.pause(); } catch (_) {}
      }
      return false;
    }
    const posterUrl = getSceneUrl(sceneKey, false);
    if (posterUrl && vid.getAttribute("poster") !== posterUrl) {
      vid.setAttribute("poster", posterUrl);
    }
    vid.muted = true;
    vid.defaultMuted = true;
    vid.playsInline = true;
    if (freezeInPlace) {
      if (vid.classList.contains("active")) {
        try { if (!vid.paused) vid.pause(); } catch (_) {}
        return true;
      }
      return false;
    }
    if (vid.dataset.bgVideoBound !== sceneKey) {
      vid.dataset.bgVideoBound = sceneKey;
      vid.innerHTML = "";
      if (spec.webm) {
        const sWebm = document.createElement("source");
        sWebm.src = spec.webm;
        sWebm.type = "video/webm";
        vid.appendChild(sWebm);
      }
      if (spec.mp4) {
        const sMp4 = document.createElement("source");
        sMp4.src = spec.mp4;
        sMp4.type = "video/mp4";
        vid.appendChild(sMp4);
      }
      try { vid.load(); } catch (_) {}
    }
    vid.classList.add("active");
    try {
      const p = vid.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (_) {}
    return true;
  }

  function getArtUrl(key) {
    return (typeof HD_BG_ART !== "undefined" && HD_BG_ART && HD_BG_ART[key]) ? HD_BG_ART[key] : "";
  }
  function getPropImage(key) {
    if (PROP_CACHE[key]) return PROP_CACHE[key];
    const url = getArtUrl(key);
    if (!url || typeof Image === "undefined") return null;
    const im = new Image();
    im.src = url;
    PROP_CACHE[key] = im;
    return im;
  }
  function getSceneUrl(sceneKey, animated) {
    if (animated) {
      const a = getArtUrl(sceneKey + "_anim");
      if (a) return a;
    }
    return getArtUrl(sceneKey + "_still") || getArtUrl(sceneKey + "_anim") || "";
  }
  function setImgUrl(img, url) {
    if (!img || !url) return;
    if (img.dataset.bgSrc !== url) {
      img.dataset.bgSrc = url;
      img.src = url;
    }
  }
  function resolveActiveTabScene() {
    const raw = (currentTab === "info") ? (prevMainTab || "forge") : (currentTab || "forge");
    if (raw === "arena" || raw === "arsenal") return "battle";
    return VALID_SCENES.indexOf(raw) !== -1 ? raw : "forge";
  }

  function init() {
    if (_inited) return;
    _inited = true;
    const logoImg = document.getElementById("menuLogoImg");
    const logoUrl = getArtUrl("logo");
    if (logoImg && logoUrl) setImgUrl(logoImg, logoUrl);

    const bleedMenu = document.getElementById("menuBgBleedImg");
    if (bleedMenu) setImgUrl(bleedMenu, getSceneUrl("landing", false));

    // Preload lightweight painted forge props & VFX so first forge is instant
    getPropImage("anvil");
    getPropImage("hammer");
    getPropImage("bg_forge_hearth");
    if (typeof SpriteEngine !== "undefined" && SpriteEngine.getUIArtImage) {
      ["forge_anvil_hot", "forge_burst_1", "forge_burst_2", "forge_burst_3", "forge_reveal_crest"].forEach(k => SpriteEngine.getUIArtImage(k));
    }

    // Pre-populate active forge still immediately; warm other tiny stills gently on idle
    const forgeImg = document.getElementById(SCENE_IDS.forge);
    if (forgeImg) setImgUrl(forgeImg, getSceneUrl("forge", false));

    const warmStills = () => {
      VALID_SCENES.forEach(k => {
        const el = document.getElementById(SCENE_IDS[k]);
        if (el && !el.dataset.bgSrc) setImgUrl(el, getSceneUrl(k, false));
      });
    };
    if (typeof window !== "undefined") {
      if (typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(warmStills, { timeout: 1200 });
      } else {
        setTimeout(warmStills, 550);
      }
    }
    sync();
  }

  function sync() {
    if (typeof document === "undefined") return;
    const reduced = isReducedMotionNow();
    const hidden = !!document.hidden;
    const mm = document.getElementById("mainMenuScreen");
    const menuOpen = !!(mm && mm.classList.contains("open"));
    const bm = document.getElementById("battleModal");
    const battleModalOpen = !!(bm && bm.classList.contains("open"));
    const fm = document.getElementById("forgeStageOverlay");
    const forgeOpen = !!(fm && fm.classList.contains("open"));
    const wm = document.getElementById("weaponModal");
    const weaponModalOpen = !!(wm && wm.classList.contains("open"));
    const freezeTabVideo = forgeOpen || weaponModalOpen;

    // 1. Main Menu Landing Scene (animates ONLY while menu is open & motion allowed; prefers <video> in dist/ PWA builds)
    const menuImg = document.getElementById("menuBgImg");
    const menuBleed = document.getElementById("menuBgBleedImg");
    if (menuBleed) setImgUrl(menuBleed, getSceneUrl("landing", false));
    const wantMenuAnim = menuOpen && !reduced && !hidden;
    const menuVideoActive = syncSceneVideo("landing", wantMenuAnim, false);
    if (menuImg) {
      setImgUrl(menuImg, getSceneUrl("landing", wantMenuAnim && !menuVideoActive));
    }

    // 2. Active Game Tab Scene (crossfades cleanly; prefers <video> in dist/ PWA builds, at most ONE animated scene decodes!)
    const activeScene = resolveActiveTabScene();
    const atmoBleed = document.getElementById("atmoBleedImg");
    if (atmoBleed) setImgUrl(atmoBleed, getSceneUrl(activeScene, false));

    const canAnimateTab = !menuOpen && !reduced && !hidden && !battleModalOpen && currentTab !== "info";
    const tabVideoActive = syncSceneVideo(activeScene, canAnimateTab, freezeTabVideo);
    const activeImg = document.getElementById(SCENE_IDS[activeScene]);
    if (activeImg) setImgUrl(activeImg, getSceneUrl(activeScene, canAnimateTab && !freezeTabVideo && !tabVideoActive));

    const atmoEl = document.getElementById("appAtmosphere");
    if (atmoEl) {
      atmoEl.setAttribute("data-bg-active", activeScene);
      atmoEl.classList.toggle("atmo-dimmed", currentTab === "info");
      atmoEl.querySelectorAll(".atmo-scene").forEach(layer => {
        layer.classList.toggle("active", layer.getAttribute("data-bg-scene") === activeScene);
      });
    }

    // Release inactive scenes back to lightweight frame-0 stills & pause inactive videos after crossfade completes
    if (_releaseTimer) {
      clearTimeout(_releaseTimer);
      _releaseTimer = null;
    }
    const releaseInactive = () => {
      VALID_SCENES.forEach(k => {
        if (k === activeScene) return;
        syncSceneVideo(k, false);
        const el = document.getElementById(SCENE_IDS[k]);
        if (el) setImgUrl(el, getSceneUrl(k, false));
      });
    };
    if (reduced || menuOpen || hidden || battleModalOpen) {
      releaseInactive();
    } else {
      _releaseTimer = setTimeout(releaseInactive, 320);
    }
  }

  return { init, sync, getPropImage };
})();

function closeModalEl(elOrId) {
  const el = typeof elOrId === "string" ? document.getElementById(elOrId) : elOrId;
  if (!el) return;
  const wasOpen = el.classList.contains("open");
  el.classList.remove("open");
  if (!wasOpen || isReducedMotionNow()) {
    el.classList.remove("closing");
    return;
  }
  el.classList.add("closing");
  clearTimeout(el._closeTimer);
  el._closeTimer = setTimeout(() => {
    el.classList.remove("closing");
  }, 145);
}

function applyStagger(container, selector, maxItems) {
  if (!container || isReducedMotionNow()) return;
  const limit = maxItems || 10;
  const nodes = container.querySelectorAll(selector);
  for (let i = 0; i < nodes.length && i < limit; i++) {
    nodes[i].style.setProperty("--stagger-i", String(i));
    nodes[i].classList.add("stagger-in");
  }
}

function spawnTapSparks(clientX, clientY, color) {
  if (isReducedMotionNow()) return;
  const layer = document.getElementById("vfxOverlayLayer");
  if (!layer) return;
  const cols = color ? [color, "#fff8b8", "#ffca3a"] : ["#ffca3a", "#fff8b8", "#5ce1e6"];
  for (let i = 0; i < 6; i++) {
    const sp = document.createElement("span");
    sp.className = "tap-spark";
    const ang = (i / 6) * Math.PI * 2 + Math.random() * 0.45;
    const dist = 24 + Math.random() * 24;
    sp.style.left = Math.round(clientX) + "px";
    sp.style.top = Math.round(clientY) + "px";
    sp.style.background = cols[i % cols.length];
    sp.style.setProperty("--sx", Math.round(Math.cos(ang) * dist) + "px");
    sp.style.setProperty("--sy", Math.round(Math.sin(ang) * dist) + "px");
    layer.appendChild(sp);
    setTimeout(() => { if (sp.parentNode) sp.remove(); }, 400);
  }
}

function flushCoinFlightAndHud() {
  if (coinFlightTimer) {
    clearTimeout(coinFlightTimer);
    coinFlightTimer = null;
  }
  activeCoinFlightId++;
  if (typeof document !== "undefined" && document.body) {
    document.body.classList.remove("coin-flight-elevate");
  }
  if (displayedCoins !== state.coins) {
    animateCoinDisplay(state.coins);
  }
}

function spawnCoinFlight(sourceEl, count, opts) {
  const o = opts || {};
  const clearElevate = () => {
    if (typeof document !== "undefined" && document.body) {
      document.body.classList.remove("coin-flight-elevate");
    }
  };
  if (isReducedMotionNow()) {
    clearElevate();
    if (typeof o.onFirstArrive === "function") o.onFirstArrive();
    return;
  }
  const layer = document.getElementById("vfxOverlayLayer");
  const customTarget = (o.targetEl && o.targetEl.getBoundingClientRect && o.targetEl.getBoundingClientRect().width > 0) ? o.targetEl : null;
  const target = customTarget || document.getElementById("coinPill");
  if (!layer || !target) {
    clearElevate();
    if (typeof o.onFirstArrive === "function") o.onFirstArrive();
    return;
  }
  const tr = target.getBoundingClientRect();
  if (!tr.width) {
    clearElevate();
    if (typeof o.onFirstArrive === "function") o.onFirstArrive();
    return;
  }
  const sr = sourceEl && sourceEl.getBoundingClientRect ? sourceEl.getBoundingClientRect() : null;
  const sx0 = (sr && sr.width > 0) ? (sr.left + sr.width / 2) : (window.innerWidth * 0.5);
  const sy0 = (sr && sr.height > 0) ? (sr.top + sr.height / 2) : (window.innerHeight * 0.55);
  const tx = tr.left + tr.width * 0.35;
  const ty = tr.top + tr.height * 0.5;
  const total = Math.max(4, Math.min(9, count || 6));

  const flightId = ++activeCoinFlightId;
  let firstArrived = false;
  let remaining = total;
  if (typeof document !== "undefined" && document.body) {
    document.body.classList.add("coin-flight-elevate");
  }

  for (let i = 0; i < total; i++) {
    const coin = document.createElement("span");
    coin.className = "fly-coin";
    coin.textContent = "★";
    const sx = sx0 + (Math.random() - 0.5) * 48;
    const sy = sy0 + (Math.random() - 0.5) * 26;
    const cpx = (sx + tx) * 0.5 + (Math.random() - 0.5) * 116;
    const cpy = Math.min(sy, ty) - 48 - Math.random() * 58;
    const delay = i * 85;
    const dur = 880 + Math.random() * 200;
    coin.style.transform = "translate3d(" + (sx - 10) + "px," + (sy - 10) + "px,0) scale(0.5)";
    coin.style.opacity = "0";
    layer.appendChild(coin);

    const startT = performance.now() + delay;
    function tickCoin(now) {
      if (now < startT) { requestAnimationFrame(tickCoin); return; }
      const p = Math.min(1, (now - startT) / dur);
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      const omt = 1 - e;
      const x = omt * omt * sx + 2 * omt * e * cpx + e * e * tx;
      const y = omt * omt * sy + 2 * omt * e * cpy + e * e * ty;
      const sc = p < 0.2 ? (0.55 + (p / 0.2) * 0.55) : (1.1 - p * 0.35);
      coin.style.opacity = p > 0.88 ? String((1 - p) / 0.12) : "1";
      coin.style.transform = "translate3d(" + (x - 10).toFixed(1) + "px," + (y - 10).toFixed(1) + "px,0) scale(" + sc.toFixed(2) + ")";
      if (p < 1) {
        requestAnimationFrame(tickCoin);
      } else {
        if (coin.parentNode) coin.remove();
        if (!firstArrived) {
          firstArrived = true;
          if (flightId === activeCoinFlightId && typeof o.onFirstArrive === "function") {
            o.onFirstArrive();
          }
        }
        if (typeof SFX !== "undefined" && SFX.coinTick) {
          SFX.coinTick(i / Math.max(1, total - 1));
        }
        if (i === 0 || i === total - 1) popElement(target, "pop");
        remaining--;
        if (remaining <= 0 && flightId === activeCoinFlightId && typeof document !== "undefined" && document.body) {
          document.body.classList.remove("coin-flight-elevate");
        }
      }
    }
    requestAnimationFrame(tickCoin);
  }
}

function stopConfetti(containerEl) {
  if (confettiWaveTimer) {
    clearTimeout(confettiWaveTimer);
    confettiWaveTimer = null;
  }
  if (confettiTrickleTimer) {
    clearInterval(confettiTrickleTimer);
    confettiTrickleTimer = null;
  }
  if (containerEl) containerEl.innerHTML = "";
}

function spawnConfetti(containerEl, count) {
  stopConfetti(containerEl);
  if (!containerEl || isReducedMotionNow()) return;
  const palette = ["#ffca3a", "#ff5964", "#4fd1e8", "#4ce08a", "#ff6eb4", "#fff3a1"];
  const n1 = Math.max(36, Math.min(48, count || 40));

  function addWave(num, minDur, maxDur, maxDelay) {
    if (!containerEl) return;
    for (let i = 0; i < num; i++) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      piece.style.setProperty("--cx", (4 + Math.random() * 92).toFixed(1) + "%");
      piece.style.setProperty("--cw", (6 + Math.random() * 5).toFixed(0) + "px");
      piece.style.setProperty("--ch", (9 + Math.random() * 7).toFixed(0) + "px");
      piece.style.setProperty("--cc", palette[Math.floor(Math.random() * palette.length)]);
      piece.style.setProperty("--cd", (minDur + Math.random() * (maxDur - minDur)).toFixed(2) + "s");
      piece.style.setProperty("--dl", (Math.random() * maxDelay).toFixed(2) + "s");
      piece.style.setProperty("--cdx", Math.round((Math.random() - 0.5) * 110) + "px");
      piece.style.setProperty("--sway", Math.round((Math.random() > 0.5 ? 1 : -1) * (16 + Math.random() * 26)) + "px");
      piece.style.setProperty("--rx", Math.round(360 + Math.random() * 540) + "deg");
      piece.style.setProperty("--ry", Math.round(240 + Math.random() * 480) + "deg");
      piece.style.setProperty("--cr", Math.round((Math.random() > 0.5 ? 1 : -1) * (220 + Math.random() * 340)) + "deg");
      piece.addEventListener("animationend", () => { if (piece.parentNode) piece.remove(); });
      containerEl.appendChild(piece);
    }
  }

  addWave(n1, 3.2, 4.8, 0.42);
  confettiWaveTimer = setTimeout(() => {
    confettiWaveTimer = null;
    const resBox = document.getElementById("battleResultBox");
    const bm = document.getElementById("battleModal");
    if (!bm || !bm.classList.contains("open") || !resBox || resBox.style.display === "none") return;
    addWave(Math.max(22, Math.min(30, Math.round(n1 * 0.65))), 3.0, 4.4, 0.35);
  }, 900);

  confettiTrickleTimer = setInterval(() => {
    const resBox = document.getElementById("battleResultBox");
    const bm = document.getElementById("battleModal");
    if (!bm || !bm.classList.contains("open") || !resBox || resBox.style.display === "none") {
      stopConfetti(null);
      return;
    }
    if (containerEl.childElementCount < 75) {
      addWave(3, 3.2, 4.4, 0.15);
    }
  }, 550);
}

let modalCoinDisplayed = 0;
let modalCoinAnimId = null;

function syncModalCoinPills(delta, opts) {
  const o = opts || {};
  const pills = document.querySelectorAll(".modal-coin-pill");
  if (!pills.length) return;
  const target = typeof o.valueOverride === "number" ? Math.max(0, Math.round(o.valueOverride)) : Math.max(0, Math.round(state.coins || 0));
  const diff = typeof delta === "number" ? Math.round(delta) : 0;

  if (o.flashDeny) {
    pills.forEach(p => {
      p.classList.remove("deny-flash");
      void p.offsetWidth;
      p.classList.add("deny-flash");
      setTimeout(() => p.classList.remove("deny-flash"), 420);
    });
    return;
  }

  if (modalCoinAnimId) {
    cancelAnimationFrame(modalCoinAnimId);
    modalCoinAnimId = null;
  }

  const shouldAnimate = !o.instant && !isReducedMotionNow() && diff !== 0;
  const startVal = shouldAnimate ? Math.max(0, target - diff) : target;

  if (diff !== 0) {
    pills.forEach(pillEl => {
      if (!pillEl.offsetParent) return;
      popElement(pillEl, "pop");
      const oldDelta = pillEl.querySelector(".coin-delta");
      if (oldDelta) oldDelta.remove();
      const chip = document.createElement("span");
      chip.className = "coin-delta " + (diff > 0 ? "pos" : "neg");
      chip.textContent = (diff > 0 ? "+★" : "-★") + Math.abs(diff);
      pillEl.appendChild(chip);
      setTimeout(() => { if (chip.parentNode) chip.remove(); }, 860);
    });
  }

  if (!shouldAnimate) {
    modalCoinDisplayed = target;
    pills.forEach(p => {
      const n = p.querySelector(".modal-coin-num");
      if (n) n.textContent = String(target);
    });
    return;
  }

  const dur = Math.max(220, Math.min(540, 200 + Math.abs(diff) * 2));
  const t0 = performance.now();
  function step(now) {
    const t = Math.min(1, (now - t0) / dur);
    const eased = 1 - Math.pow(1 - t, 3);
    modalCoinDisplayed = Math.round(startVal + (target - startVal) * eased);
    pills.forEach(p => {
      const n = p.querySelector(".modal-coin-num");
      if (n) n.textContent = String(modalCoinDisplayed);
    });
    if (t < 1) {
      modalCoinAnimId = requestAnimationFrame(step);
    } else {
      modalCoinDisplayed = target;
      pills.forEach(p => {
        const n = p.querySelector(".modal-coin-num");
        if (n) n.textContent = String(target);
      });
      modalCoinAnimId = null;
    }
  }
  modalCoinAnimId = requestAnimationFrame(step);
}

function animateCoinDisplay(target) {
  const countEl = document.getElementById("coinCount");
  const pillEl = document.getElementById("coinPill");
  if (!countEl) return;
  if (displayedCoins === target) {
    countEl.textContent = target;
    return;
  }
  const start = displayedCoins;
  const diff = target - start;
  const duration = Math.max(240, Math.min(580, 220 + Math.abs(diff) * 2));
  const startTime = performance.now();
  let lastTick = 0;

  if (coinAnimId) cancelAnimationFrame(coinAnimId);
  popElement(pillEl, "pop");

  if (pillEl && Math.abs(diff) >= 1) {
    const oldDelta = pillEl.querySelector(".coin-delta");
    if (oldDelta) oldDelta.remove();
    const chip = document.createElement("span");
    chip.className = "coin-delta " + (diff > 0 ? "pos" : "neg");
    chip.textContent = (diff > 0 ? "+★" : "-★") + Math.abs(diff);
    pillEl.appendChild(chip);
    setTimeout(() => { if (chip.parentNode) chip.remove(); }, 820);
  }

  function step(now) {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    displayedCoins = Math.round(start + diff * eased);
    countEl.textContent = displayedCoins;
    if (diff > 0 && t < 0.95 && now - lastTick > 70) {
      lastTick = now;
      if (SFX.coinTick) SFX.coinTick(t);
    }
    if (t < 1) {
      coinAnimId = requestAnimationFrame(step);
    } else {
      displayedCoins = target;
      countEl.textContent = target;
      coinAnimId = null;
    }
  }
  coinAnimId = requestAnimationFrame(step);
}

function syncAmbientMusicState(opts) {
  if (opts && opts.keepVictoryMusic) {
    keepVictoryMusic = true;
  }
  if (typeof Music === "undefined" || !Music.setState) return;
  const battleModal = document.getElementById("battleModal");
  if (battleModal && battleModal.classList.contains("open")) return;
  if (keepVictoryMusic && Music.state === "victory") return;
  Music.setState("ambient", opts);
}

function pickDefaultShopTier() {
  const unlocked = (state.unlockedTiers || [1]).filter(t => t >= 1).sort((a, b) => b - a);
  for (let i = 0; i < unlocked.length; i++) {
    const t = unlocked[i];
    const hasUnowned = ITEMS.some(it => it.tier === t && !it.isWorkshopTool && state.unlocked.indexOf(it.id) === -1);
    if (hasUnowned) return t;
  }
  return unlocked[0] || 1;
}

function jumpToForgeElement(elId) {
  invTierFilter = -1;
  const norm = (elId && elId !== "ALL") ? String(elId).toUpperCase() : "";
  invElementFilters = norm ? [norm] : [];
  switchTab("forge");
  renderInvFilters();
  renderItemGrid();
  if (norm) {
    showToast("Forge: " + norm);
  }
}

function switchTab(tab) {
  clearToast();
  let nextTab = tab;
  if (nextTab === "battle") nextTab = "arena";
  else if (nextTab === "rack") nextTab = "arsenal";
  if (SFX.nav) SFX.nav();
  else SFX.tap();
  const order = { forge: 0, arena: 1, arsenal: 2, shop: 3, dex: 4, info: 5 };
  const prevIdx = order[currentTab] != null ? order[currentTab] : 0;
  const nextIdx = order[nextTab] != null ? order[nextTab] : 0;
  if (nextTab !== "info") prevMainTab = nextTab;
  currentTab = nextTab;
  const appEl = document.querySelector(".app");
  if (appEl) appEl.setAttribute("data-active-tab", nextTab);
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === nextTab));
  document.querySelectorAll(".screen").forEach(s => {
    const isAct = s.id === "screen-" + nextTab;
    s.classList.toggle("active", isAct);
    s.classList.remove("slide-in-right", "slide-in-left");
    if (isAct) {
      void s.offsetWidth;
      s.classList.add(nextIdx >= prevIdx ? "slide-in-right" : "slide-in-left");
    }
  });
  window.scrollTo(0, 0);
  if (nextTab === "forge") {
    renderInvFilters();
    renderItemGrid();
    renderSlots();
    applyStagger(document.getElementById("itemGrid"), ".item-card", 12);
  }
  if (nextTab === "arena") {
    renderBattleScreen();
  }
  if (nextTab === "arsenal") {
    renderRack();
    applyStagger(document.getElementById("arsenalCardsList"), ".arsenal-card", 8);
  }
  if (nextTab === "shop") {
    if (shopSectionTab === "supplies" && !ITEMS.some(it => it.tier === shopTierTab && state.unlocked.indexOf(it.id) === -1)) {
      shopTierTab = pickDefaultShopTier();
    }
    renderSupplyShop();
    if (shopSectionTab === "wardrobe") renderShopWardrobe();
    applyStagger(document.getElementById("supplyGrid"), ".supply-card", 10);
  }
  if (nextTab === "dex") {
    renderDexFilters();
    renderDex();
    renderOpponentDex();
    renderHallOfFame();
    applyStagger(document.getElementById("dexList"), ".dex-row", 8);
  }
  if (nextTab === "info") syncSettingsUI();
  dirtyTabs[nextTab] = false;
  if (typeof BackgroundStage !== "undefined" && BackgroundStage.sync) BackgroundStage.sync();
  syncAmbientMusicState();
}

function setShopSectionTab(tab) {
  shopSectionTab = (tab === "gear" || tab === "wardrobe") ? tab : "supplies";
  document.querySelectorAll("#shopModeTabs .mode-tab").forEach(b => {
    const act = b.getAttribute("data-shop-tab") === shopSectionTab;
    b.classList.toggle("active", act);
    b.setAttribute("aria-selected", act ? "true" : "false");
  });
  const supPanel = document.getElementById("shopSuppliesPanel");
  const gearPanel = document.getElementById("shopGearPanel");
  const wardPanel = document.getElementById("shopWardrobePanel");
  if (supPanel) supPanel.style.display = shopSectionTab === "supplies" ? "block" : "none";
  if (gearPanel) gearPanel.style.display = shopSectionTab === "gear" ? "block" : "none";
  if (wardPanel) wardPanel.style.display = shopSectionTab === "wardrobe" ? "block" : "none";
  if (shopSectionTab === "wardrobe") renderShopWardrobe();
}

function openShopGearTab() {
  setShopSectionTab("gear");
  switchTab("shop");
}

function setDexModeTab(mode) {
  dexModeTab = (mode === "records" || mode === "opponents" || mode === "guide") ? mode : "recipes";
  document.querySelectorAll("#dexModeTabs .mode-tab").forEach(b => {
    const act = b.getAttribute("data-dex-mode") === dexModeTab;
    b.classList.toggle("active", act);
    b.setAttribute("aria-selected", act ? "true" : "false");
  });
  const recP = document.getElementById("dexRecordsPanel");
  const listP = document.getElementById("dexRecipesPanel");
  const oppP = document.getElementById("dexOpponentsPanel");
  const guideP = document.getElementById("dexGuidePanel");
  if (recP) recP.style.display = dexModeTab === "records" ? "block" : "none";
  if (listP) listP.style.display = dexModeTab === "recipes" ? "block" : "none";
  if (oppP) oppP.style.display = dexModeTab === "opponents" ? "block" : "none";
  if (guideP) guideP.style.display = dexModeTab === "guide" ? "block" : "none";
  if (dexModeTab === "opponents") renderOpponentDex();
  if (dexModeTab === "guide" && typeof UIDexShop !== "undefined" && UIDexShop.renderGuidePanel) {
    UIDexShop.renderGuidePanel("dexGuidePanel", { maxTier: getMaxUnlockedTier() });
  }
}

function syncPlayerAvatarUI() {
  if (typeof AvatarComposer === "undefined" || !AvatarComposer.getPortraitURL) return;
  const cfg = state.avatarConfig || AvatarComposer.createDefaultConfig();
  const src = AvatarComposer.getPortraitURL(cfg, "idle");
  const hudImg = document.getElementById("hudAvatarImg");
  if (hudImg && src) hudImg.src = src;
  const menuOverlay = document.getElementById("mainMenuScreen");
  const menuCfg = (menuOverlay && menuOverlay.classList.contains("open") && menuAvatarConfig) ? menuAvatarConfig : cfg;
  const menuSrc = AvatarComposer.getPortraitURL(menuCfg, "idle");
  const menuImg = document.getElementById("menuAvatarImg");
  if (menuImg && menuSrc) menuImg.src = menuSrc;
  const bPlayerImg = document.getElementById("bPlayerPortrait");
  if (bPlayerImg && src) bPlayerImg.src = src;
  const prevImg = document.getElementById("avatarPreviewImg");
  const avModal = document.getElementById("avatarModal");
  if (prevImg && avModal && avModal.classList.contains("open")) {
    const pSrc = AvatarComposer.getPortraitURL(cfg, activeAvatarMood || "idle");
    if (pSrc) prevImg.src = pSrc;
  }
  const wardPrev = document.getElementById("wardrobeAvatarPreview");
  if (wardPrev && src) wardPrev.src = src;
}

function playTierUpAudio() {
  if (typeof Music !== "undefined" && Music.canPlayStinger && Music.canPlayStinger("tierUp")) {
    Music.playStinger("tierUp", -5).then((ok) => {
      if (!ok && typeof SFX !== "undefined" && SFX.tierUp) SFX.tierUp();
    });
    if (typeof SFX !== "undefined" && SFX.vibrate) SFX.vibrate([22, 18, 34]);
  } else if (typeof SFX !== "undefined" && SFX.tierUp) {
    SFX.tierUp();
  }
}

function playStarDiscoveryAudio(isEasterEgg) {
  if (typeof Music !== "undefined" && Music.canPlayStinger && Music.canPlayStinger("starDiscovery")) {
    Music.playStinger("starDiscovery", -5).then((ok) => {
      if (!ok && typeof SFX !== "undefined") {
        if (isEasterEgg && SFX.easterEgg) SFX.easterEgg();
        else if (SFX.starDiscovery) SFX.starDiscovery();
        else if (SFX.star) SFX.star();
      }
    });
    if (typeof SFX !== "undefined" && SFX.vibrate) {
      SFX.vibrate(isEasterEgg ? [14, 16, 28] : [16, 24, 42]);
    }
  } else if (typeof SFX !== "undefined") {
    if (isEasterEgg && SFX.easterEgg) SFX.easterEgg();
    else if (SFX.starDiscovery) SFX.starDiscovery();
    else if (SFX.star) SFX.star();
  }
}

function renderHUD(opts) {
  if (!(opts && opts.deferCoinRollup)) {
    animateCoinDisplay(state.coins);
  }
  const rankNum = getRankNumber();
  const rankFull = getRank();
  const rankParts = rankFull.split(":");
  const rankTitleEl = document.getElementById("rankTitle");
  const rankLabelEl = document.getElementById("rankLabel");
  if (rankTitleEl) rankTitleEl.textContent = (rankParts[0] || ("RANK " + rankNum)).trim();
  if (rankLabelEl) rankLabelEl.textContent = (rankParts[1] || rankFull).trim();
  if (lastKnownRank !== null && rankNum > lastKnownRank) {
    lastKnownRank = rankNum;
    if (!(opts && opts.skipRankSfx)) playTierUpAudio();
    if (!(opts && opts.skipRankToast)) showToast("RANK UP! " + rankFull);
  } else if (lastKnownRank === null || rankNum < lastKnownRank) {
    lastKnownRank = rankNum;
  }

  const fTitle = document.getElementById("forgeSectionTitle");
  const invEl = document.getElementById("invCount");
  const forgeSuppliesTotal = ITEMS.filter(i => !i.isWorkshopTool).length;
  if (fTitle) fTitle.textContent = "ITEMS";
  if (invEl) invEl.textContent = state.unlocked.filter(id => { const it = getItem(id); return it && !it.isConsumableBooster; }).length + " / " + forgeSuppliesTotal;

  const rackStr = state.rack.length + "/" + state.rackCapacity;
  const rackFull = state.rack.length >= state.rackCapacity;
  const navBadge = document.getElementById("navRackBadge");
  if (navBadge) {
    navBadge.textContent = rackStr;
    navBadge.className = "nav-badge" + (rackFull ? " full" : "");
  }
  syncPlayerAvatarUI();
}

function renderSlots(popIndices) {
  const pops = Array.isArray(popIndices) ? popIndices : [];
  [0, 1].forEach(idx => {
    const el = document.getElementById("slot" + idx);
    if (!el) return;
    const id = slots[idx];
    const isTarget = !id && ((idx === 0 && !slots[0]) || (idx === 1 && slots[0] && !slots[1]));
    el.className = "slot" + (id ? " filled" : "") + (isTarget ? " active-target" : "");
    if (id) {
      const item = ITEMS.find(i => i.id === id);
      const tInfo = getTierInfo(item.tier);
      const feeHtml = tInfo.craftFee > 0 ? ('<div class="slot-fee">&#9733;' + tInfo.craftFee + '</div>') : '';
      const elBadge = (TypeSystem.renderElementBadge && item) ? TypeSystem.renderElementBadge(item.physicsType || "NEUTRAL") : '';
      const hdCls = (SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(id)) ? ' class="hd-item"' : '';
      el.innerHTML =
        (idx === 0 ? '<span class="slot-prio-tag">1&deg;</span>' : '') +
        '<div class="slot-img-wrap"><img' + hdCls + ' src="' + SpriteEngine.getItemURL(id) + '" alt="' + item.name + '" />' + elBadge + '</div>' +
        '<div class="slot-label">' + item.name + '</div>' + feeHtml;
    } else {
      el.innerHTML = '<div class="slot-empty">SLOT ' + (idx + 1) + '</div>';
    }
    if (pops.indexOf(idx) !== -1) popElement(el, "slot-pop");
  });

  // Swap Priority Button (+ -> tappable swap when 2 different elements slotted)
  const swapBtn = document.getElementById("swapSlotsBtn");
  let canSwap = false;
  if (slots[0] && slots[1]) {
    const aIt = getItem(slots[0]);
    const bIt = getItem(slots[1]);
    const aEl = (aIt && aIt.physicsType) || "NEUTRAL";
    const bEl = (bIt && bIt.physicsType) || "NEUTRAL";
    canSwap = aEl !== "NEUTRAL" && bEl !== "NEUTRAL" && aEl !== bEl;
  }
  if (swapBtn) {
    swapBtn.disabled = !canSwap;
    swapBtn.classList.toggle("can-swap", canSwap);
    swapBtn.innerHTML = canSwap ? "&#8644;" : "+";
    swapBtn.title = canSwap ? "Swap Slot 1 priority" : "Combine";
  }

  // Output Preview Slot (replaces Mutate slot under Option A)
  const previewEl = document.getElementById("slotPreview");
  let previewWeapon = null;
  let predEl = "NEUTRAL";
  if (previewEl) {
    previewEl.dataset.previewState = "empty";
    previewEl.style.borderColor = "";
    previewEl.style.background = "";
    if (slots[0] && slots[1]) {
      const it0 = getItem(slots[0]);
      const it1 = getItem(slots[1]);
      const predMaxTier = Math.max(0, Math.min(20, Math.max((it0 && it0.tier) || 0, (it1 && it1.tier) || 0)));
      const tierPillHtml = '<span class="badge badge-tier preview-tier-pill">T' + predMaxTier + '</span>';
      predEl = TypeSystem.deriveWeaponType ? TypeSystem.deriveWeaponType(it0, it1, null) : "NEUTRAL";
      const pInfo = TypeSystem.getTypeInfo(predEl);
      const known = isComboKnown(slots[0], slots[1], null);
      if (known) {
        previewWeapon = craftWeapon(slots[0], slots[1], null);
      }
      if (previewWeapon) {
        const rarity = getWeaponRarity(previewWeapon);
        previewEl.className = "slot preview-slot filled known " + rarity.frameCls;
        previewEl.dataset.previewState = "known";
        previewEl.style.borderColor = pInfo.color;
        previewEl.style.background = "radial-gradient(circle, " + pInfo.color + "32, rgba(14,12,24,0.64))";
        const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(previewWeapon.key);
        previewEl.innerHTML =
          '<img class="preview-wpn-img ' + (isHD ? 'hd-art' : 'hd-smooth') + '" src="' + FusionRenderer.getWeaponSnapshotURL(previewWeapon) + '" alt="' + previewWeapon.name + '" />' +
          '<div class="slot-label">' + previewWeapon.name + '</div>' +
          '<div class="preview-pills">' + tierPillHtml + TypeSystem.renderElementPill(predEl, false) + '</div>';
      } else {
        previewEl.className = "slot preview-slot mystery";
        previewEl.dataset.previewState = "mystery";
        previewEl.style.borderColor = pInfo.color;
        previewEl.style.background = "radial-gradient(circle, " + pInfo.color + "36, rgba(14,12,24,0.64))";
        previewEl.innerHTML =
          '<div class="preview-mystery-q" style="color:' + pInfo.color + ';">???</div>' +
          '<div class="preview-pills">' + tierPillHtml + TypeSystem.renderElementPill(predEl, false) + '</div>';
      }
    } else if (slots[0] || slots[1]) {
      const lone = getItem(slots[0] || slots[1]);
      predEl = (lone && lone.physicsType) || "NEUTRAL";
      const pInfo = TypeSystem.getTypeInfo(predEl);
      previewEl.className = "slot preview-slot";
      previewEl.style.borderColor = pInfo.color + "88";
      previewEl.innerHTML =
        '<div class="preview-mystery-q half" style="color:' + pInfo.color + ';">?</div>' +
        '<div class="preview-pills">' + TypeSystem.renderElementPill(predEl, true) + '</div>';
    } else {
      previewEl.className = "slot preview-slot";
      previewEl.innerHTML = '<div class="slot-empty">OUTPUT</div>';
    }
    previewEl._previewWeapon = previewWeapon;
    if (pops.indexOf(2) !== -1) popElement(previewEl, "slot-pop");
  }

  // FORGE button & Arsenal-full swap
  const forgeBtn = document.getElementById("forgeBtn");
  const actionsRow = document.getElementById("benchActionsRow");
  const rackFull = state.rack.length >= state.rackCapacity;
  const fullNotice = document.getElementById("rackFullNotice");
  const fullText = document.getElementById("rackFullText");

  if (actionsRow) actionsRow.style.display = rackFull ? "none" : "flex";
  if (fullNotice) fullNotice.style.display = rackFull ? "flex" : "none";
  if (fullText && rackFull) {
    fullText.textContent = "Arsenal full · " + state.rack.length + "/" + state.rackCapacity;
  }
  const noticeBuyBtn = document.getElementById("noticeBuySlotBtn");
  if (noticeBuyBtn && rackFull) {
    const maxedS = state.rackCapacity >= BattleSystem.MAX_RACK_SLOTS;
    const costS = maxedS ? 0 : BattleSystem.RACK_SLOT_COSTS[state.rackCapacity - BattleSystem.BASE_RACK_SLOTS];
    noticeBuyBtn.style.display = maxedS ? "none" : "inline-flex";
    noticeBuyBtn.innerHTML = "+1 SLOT &middot; &#9733;" + costS;
    noticeBuyBtn.className = "btn " + (state.coins >= costS ? "btn-gold" : "btn-ghost") + " btn-sm";
  }
  const noticeFuseBtn = document.getElementById("noticeGoFuseBtn");
  if (noticeFuseBtn && rackFull) {
    const hasFreeStarter = state.rack.some(e => e.isSellable === false || (e.paidCraftCost === 0));
    if (hasFreeStarter) {
      noticeFuseBtn.style.display = "inline-flex";
      noticeFuseBtn.textContent = "SCRAP";
      noticeFuseBtn.dataset.act = "scrap";
    } else if (state.fusionUnlocked && state.rack.length >= 2) {
      noticeFuseBtn.style.display = "inline-flex";
      noticeFuseBtn.textContent = "FUSE";
      noticeFuseBtn.dataset.act = "fuse";
    } else {
      noticeFuseBtn.style.display = "none";
    }
  }

  forgeBtn.classList.remove("ready-pulse");
  const benchEl = document.querySelector(".bench");
  if (benchEl) {
    const it0 = slots[0] ? getItem(slots[0]) : null;
    const it1 = slots[1] ? getItem(slots[1]) : null;
    const hasSingleBooster = !!(it0 && it0.isBooster) !== !!(it1 && it1.isBooster);
    benchEl.classList.toggle("booster-glow", hasSingleBooster);
  }

  if (!rackFull && slots[0] && slots[1]) {
    const cost = getWeaponCraftCost(slots[0], slots[1], null);
    if (cost.total === 0) {
      forgeBtn.disabled = false;
      forgeBtn.classList.add("ready-pulse");
      forgeBtn.innerHTML = "<span>FORGE &middot; FREE</span>";
    } else if (state.coins >= cost.total) {
      forgeBtn.disabled = false;
      forgeBtn.classList.add("ready-pulse");
      forgeBtn.innerHTML = "<span>FORGE &middot; &#9733;" + cost.total + "</span>";
    } else {
      const need = cost.total - state.coins;
      forgeBtn.disabled = true;
      forgeBtn.innerHTML = "<span>NEED &#9733;" + need + "</span>";
    }
  } else {
    forgeBtn.disabled = true;
    forgeBtn.innerHTML = "<span>FORGE</span>";
  }
  const benchDockEl = document.querySelector(".bench-dock");
  if (benchDockEl) {
    benchDockEl.classList.toggle("forge-ready", !forgeBtn.disabled);
  }
}

/* ============================================================================
   JUNK BIN (Tier Filters)
============================================================================ */
function renderInvFilters() {
  const filterBar = document.getElementById("invFilterBar");
  const wrap = document.getElementById("invTierPills");
  const elWrap = document.getElementById("invElFilterRow");
  const unlockedTiers = (state.unlockedTiers || [0, 1]).slice().sort((a, b) => a - b);
  if (filterBar) {
    filterBar.style.display = "flex";
  }
  if (wrap) {
    wrap.style.display = unlockedTiers.length > 1 ? "flex" : "none";
    if (invTierFilter >= 0 && invTierFilter !== 0 && unlockedTiers.indexOf(invTierFilter) === -1) {
      invTierFilter = -1;
    }
    wrap.innerHTML = "";
    const tabs = [{ val: -1, label: "ALL" }];
    unlockedTiers.forEach(t => tabs.push({ val: t, label: t === 0 ? "T0" : ("T" + t) }));
    tabs.forEach(tab => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tier-pill" + (invTierFilter === tab.val ? " active" : "");
      b.textContent = tab.label;
      b.addEventListener("click", () => {
        if (SFX.nav) SFX.nav();
        else SFX.tap();
        invTierFilter = (invTierFilter === tab.val && tab.val !== -1) ? -1 : tab.val;
        renderInvFilters();
        renderItemGrid();
      });
      wrap.appendChild(b);
    });
  }
  if (elWrap) {
    elWrap.innerHTML = "";
    const maxUnlockedT = getMaxUnlockedTier();
    const hasOwnedEl = (elId) => state.unlocked.some(id => {
      const it = getItem(id);
      return it && it.physicsType === elId;
    });
    const visibleEls = TypeSystem.TYPE_ORDER.filter(elId => {
      if (elId === "ASTRAL") return maxUnlockedT >= 10 || hasOwnedEl("ASTRAL");
      if (elId === "CHAOS") return maxUnlockedT >= 15 || hasOwnedEl("CHAOS");
      return true;
    });
    const elIds = ["ALL"].concat(visibleEls);
    elIds.forEach(elId => {
      const isAll = elId === "ALL";
      const isActive = isAll ? invElementFilters.length === 0 : invElementFilters.indexOf(elId) !== -1;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "el-filter-btn" + (isActive ? " active" : "") + (!isAll ? (" el-f-" + elId) : "");
      b.setAttribute("aria-label", isAll ? "All elements" : elId);
      b.setAttribute("aria-pressed", isActive ? "true" : "false");
      b.title = elId;
      b.innerHTML = isAll ? "ALL" : TypeSystem.getElementSvg(elId, 16);
      b.addEventListener("click", () => {
        if (SFX.nav) SFX.nav();
        else SFX.tap();
        if (isAll) {
          invElementFilters = [];
        } else {
          const pos = invElementFilters.indexOf(elId);
          if (pos !== -1) {
            invElementFilters.splice(pos, 1);
          } else {
            invElementFilters.push(elId);
          }
        }
        renderInvFilters();
        renderItemGrid();
      });
      elWrap.appendChild(b);
    });
  }
}

function renderItemGrid() {
  const grid = document.getElementById("itemGrid");
  grid.innerHTML = "";
  grid.classList.remove("fuse-mode");
  const list = ITEMS.filter(i => {
    if (!isForgeItemAvailable(i)) return false;
    if (invTierFilter >= 0 && i.tier !== invTierFilter) return false;
    if (invElementFilters.length > 0 && invElementFilters.indexOf(i.physicsType || "NEUTRAL") === -1) return false;
    return true;
  });

  if (!list.length) {
    const tierTxt = invTierFilter >= 1 ? ("No Tier " + invTierFilter + " items owned yet.") : "No items match this filter.";
    grid.innerHTML =
      '<div class="empty-msg">' +
        '<div>' + tierTxt + '</div>' +
        '<button type="button" class="btn btn-gold empty-shop-cta" id="emptyForgeGoShopBtn">&#128722; GO TO SHOP</button>' +
      '</div>';
    const goBtn = document.getElementById("emptyForgeGoShopBtn");
    if (goBtn) {
      goBtn.addEventListener("click", () => {
        if (SFX.tap) SFX.tap();
        if (invTierFilter >= 1) {
          shopTierTab = invTierFilter;
        }
        setShopSectionTab("supplies");
        switchTab("shop");
      });
    }
    return;
  }

  list.forEach(item => {
    const card = document.createElement("div");
    const isSelected = slots.indexOf(item.id) !== -1;
    card.className = "item-card" + (isSelected ? " selected" : "");
    const tInfo = getTierInfo(item.tier);
    const tierDot = invTierFilter < 0 ? ('<span class="item-tier-dot" style="background:' + tInfo.color + ';">' + (item.tier === 0 ? 'FREE' : ('T' + item.tier)) + '</span>') : '';
    const feeDot = tInfo.craftFee > 0 ? '<span class="item-fee-dot">&#9733;' + tInfo.craftFee + '</span>' : '';
    const qty = item.isConsumableBooster ? ((state.boosterStock && state.boosterStock[item.id]) || 0) : 0;
    const qtyDot = item.isConsumableBooster ? ('<span class="booster-qty-dot">&times;' + qty + '</span>') : '';
    const elBadge = TypeSystem.renderElementBadge ? TypeSystem.renderElementBadge(item.physicsType || "NEUTRAL") : '';
    const hdCls = (SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(item.id)) ? ' class="hd-item"' : '';
    card.innerHTML =
      tierDot +
      feeDot +
      qtyDot +
      '<div class="item-sprite-wrap"><img' + hdCls + ' src="' + SpriteEngine.getItemURL(item.id) + '" alt="' + item.name + '" />' + elBadge + '</div>' +
      '<div class="item-card-name">' + item.name + '</div>';
    card.title = item.name + " - " + item.flavor;
    card.addEventListener("click", () => selectItem(item.id));
    grid.appendChild(card);
  });
}

function selectFuseWeapon(uid, maxed) {
  if (maxed) {
    if (SFX.denied) SFX.denied();
    showToast("Gen II Apex Chimeras cannot be fused further!");
    return;
  }
  let changedIdx = -1;
  let removed = false;
  if (fuseSlots[0] === uid) { fuseSlots[0] = null; changedIdx = 0; removed = true; }
  else if (fuseSlots[1] === uid) { fuseSlots[1] = null; changedIdx = 1; removed = true; }
  else if (!fuseSlots[0]) { fuseSlots[0] = uid; changedIdx = 0; }
  else if (!fuseSlots[1]) { fuseSlots[1] = uid; changedIdx = 1; }
  else { fuseSlots[1] = uid; changedIdx = 1; }
  if (removed) { if (SFX.unslot) SFX.unslot(changedIdx); else SFX.tap(); }
  else SFX.slot(changedIdx);
  renderFuseModal(removed ? [] : [changedIdx]);
}

function openFuseModal() {
  if (!state.fusionUnlocked) {
    openShopGearTab();
    showToast("Unlock Master Fusion License in SHOP > GEAR at Tier 14!");
    return;
  }
  clearToast();
  fuseSlots = fuseSlots.map(uid => (uid && getRackEntry(uid)) ? uid : null);
  if (SFX.open) SFX.open(); else SFX.tap();
  const modal = document.getElementById("fuseModal");
  if (modal) modal.classList.add("open");
  syncModalBodyClass();
  renderFuseModal();
  syncModalCoinPills(0, { instant: true });
}

function closeFuseModal() {
  if (SFX.close) SFX.close(); else SFX.tap();
  closeModalEl("fuseModal");
  syncModalBodyClass();
}

function renderFuseModal(popIndices) {
  const pops = Array.isArray(popIndices) ? popIndices : [];
  fuseSlots = fuseSlots.map(uid => (uid && getRackEntry(uid)) ? uid : null);
  [0, 1].forEach(idx => {
    const el = document.getElementById("fuseSlot" + idx);
    if (!el) return;
    const uid = fuseSlots[idx];
    const w = uid ? getRackWeaponByUid(uid) : null;
    const isTarget = !w && ((idx === 0 && !fuseSlots[0]) || (idx === 1 && fuseSlots[0] && !fuseSlots[1]));
    el.className = "slot" + (w ? " filled" : "") + (isTarget ? " active-target" : "");
    if (w) {
      const genTxt = w.fusionDepth ? ("GEN " + w.fusionDepth) : "GEN 0";
      el.innerHTML =
        (idx === 0 ? '<span class="slot-prio-tag">1&deg;</span>' : '') +
        '<img class="hd-item" src="' + FusionRenderer.getWeaponSnapshotURL(w) + '" alt="' + w.name + '" />' +
        '<div class="slot-label">' + w.name + '</div>' +
        '<div class="slot-fee">' + genTxt + '</div>';
    } else {
      el.innerHTML = '<div class="slot-empty">WPN ' + (idx + 1) + '</div>';
    }
    if (pops.indexOf(idx) !== -1) popElement(el, "slot-pop");
  });

  const swapBtn = document.getElementById("fuseSwapBtn");
  const canSwap = !!(fuseSlots[0] && fuseSlots[1] && fuseSlots[0] !== fuseSlots[1]);
  if (swapBtn) {
    swapBtn.disabled = !canSwap;
    swapBtn.classList.toggle("can-swap", canSwap);
    swapBtn.innerHTML = canSwap ? "&#8644;" : "+";
  }

  const prevEl = document.getElementById("fuseSlotPreview");
  const confirmBtn = document.getElementById("confirmFuseBtn");
  const wA = fuseSlots[0] ? getRackWeaponByUid(fuseSlots[0]) : null;
  const wB = fuseSlots[1] ? getRackWeaponByUid(fuseSlots[1]) : null;
  if (prevEl) {
    prevEl.style.borderColor = "";
    prevEl.style.background = "";
    prevEl._previewWeapon = null;
    if (wA && wB && wA.uid !== wB.uid) {
      const nextGen = Math.max(wA.fusionDepth || 0, wB.fusionDepth || 0) + 1;
      if (nextGen <= MAX_FUSION_GEN) {
        const pw = fuseWeapons(wA, wB, null);
        if (pw) {
          const predEl = pw.battleType || "NEUTRAL";
          const pInfo = TypeSystem.getTypeInfo(predEl);
          prevEl.className = "slot preview-slot filled known";
          prevEl.style.borderColor = pInfo.color;
          prevEl.style.background = "radial-gradient(circle, " + pInfo.color + "30, rgba(14,12,24,0.62))";
          prevEl.innerHTML =
            '<img class="preview-wpn-img hd-item" src="' + FusionRenderer.getWeaponSnapshotURL(pw) + '" alt="' + pw.name + '" />' +
            '<div class="slot-label">' + pw.name + '</div>' +
            '<div class="preview-pills">' +
              '<span class="badge badge-gen preview-tier-pill">G' + pw.fusionDepth + '</span>' +
              TypeSystem.renderElementPill(predEl, true) +
              (pw.secondaryType ? TypeSystem.renderElementPill(pw.secondaryType, true) : '') +
            '</div>';
          prevEl._previewWeapon = pw;
        }
      } else {
        prevEl.className = "slot preview-slot";
        prevEl.innerHTML = '<div class="slot-empty" style="color:var(--red);">MAX II</div>';
      }
    } else {
      prevEl.className = "slot preview-slot";
      prevEl.innerHTML = '<div class="slot-empty">CHIMERA</div>';
    }
    if (pops.indexOf(2) !== -1) popElement(prevEl, "slot-pop");
  }

  if (confirmBtn) {
    if (wA && wB && wA.uid !== wB.uid) {
      const nextGen = Math.max(wA.fusionDepth || 0, wB.fusionDepth || 0) + 1;
      if (nextGen > MAX_FUSION_GEN) {
        confirmBtn.disabled = true;
        confirmBtn.innerHTML = "<span>MAX GEN II</span>";
      } else {
        const fCost = getWeaponFusionCost(wA, wB, null);
        if (state.coins >= fCost.total) {
          confirmBtn.disabled = false;
          confirmBtn.innerHTML = "<span>&#9879; FUSE &middot; &#9733;" + fCost.total + "</span>";
        } else {
          confirmBtn.disabled = true;
          confirmBtn.innerHTML = "<span>NEED &#9733;" + (fCost.total - state.coins) + "</span>";
        }
      }
    } else {
      confirmBtn.disabled = true;
      confirmBtn.innerHTML = "<span>&#9879; SELECT 2 WEAPONS</span>";
    }
  }

  const listEl = document.getElementById("fuseWeaponList");
  if (!listEl) return;
  listEl.innerHTML = "";
  const rackWeapons = state.rack.map(hydrateRackWeapon).filter(w => w && !w.isSecretOneShot);
  if (!rackWeapons.length) {
    listEl.innerHTML = '<div class="empty-msg">No weapons in your Arsenal yet. Forge 2 weapons first.</div>';
    return;
  }
  rackWeapons.forEach(w => {
    const maxed = (w.fusionDepth || 0) >= MAX_FUSION_GEN;
    const isSel = fuseSlots.indexOf(w.uid) !== -1;
    const rarity = getWeaponRarity(w);
    const genLabel = maxed ? "MAX GEN II" : ("GEN " + (w.fusionDepth || 0));
    const pwr = BattleSystem.getWeaponCombatPower(w);
    const card = document.createElement("div");
    card.className = "fuse-weapon-card" + (isSel ? " selected" : "") + (maxed ? " max-gen" : "");
    card.innerHTML =
      '<img class="fuse-inspect-img ' + rarity.frameCls + '" src="' + FusionRenderer.getWeaponSnapshotURL(w) + '" alt="' + w.name + '" title="Tap to inspect weapon" />' +
      '<div class="fuse-weapon-info">' +
        '<div class="fuse-weapon-name" style="color:' + rarity.color + ';">' + w.name + '</div>' +
        '<div class="fuse-weapon-meta">' +
          '<span class="badge badge-gen' + (w.fusionDepth >= 2 ? ' apex' : '') + '">' + genLabel + '</span>' +
          (TypeSystem.renderElementPill ? TypeSystem.renderElementPill(w.battleType, false) : ('<span class="btype-pill btype-' + w.battleType + '">' + w.battleType + '</span>')) +
          (w.secondaryType ? (TypeSystem.renderElementPill ? TypeSystem.renderElementPill(w.secondaryType, false) : ('<span class="btype-pill btype-' + w.secondaryType + '">' + w.secondaryType + '</span>')) : '') +
          '<span>PWR ' + pwr + '</span>' +
          (w.wins > 0 ? '<span class="win-chip">' + w.wins + 'W</span>' : '') +
          (w.insured ? '<span class="shield-chip">SHIELD</span>' : '') +
        '</div>' +
      '</div>';
    const fImg = card.querySelector(".fuse-inspect-img");
    if (fImg) {
      fImg.addEventListener("click", (e) => {
        e.stopPropagation();
        openWeaponInspect(w);
      });
    }
    card.addEventListener("click", () => selectFuseWeapon(w.uid, maxed));
    listEl.appendChild(card);
  });
}

function selectItem(id) {
  let changedIdx = -1;
  let removed = false;
  const chosenCheck = typeof getItem === "function" ? getItem(id) : null;
  if (slots[0] === id) { slots[0] = null; changedIdx = 0; removed = true; }
  else if (slots[1] === id) { slots[1] = null; changedIdx = 1; removed = true; }
  else {
    if (chosenCheck && chosenCheck.isConsumableBooster) {
      const stk = (state.boosterStock && state.boosterStock[id]) || 0;
      const alreadyCount = (slots[0] === id ? 1 : 0) + (slots[1] === id ? 1 : 0);
      if (stk <= alreadyCount) {
        if (SFX.denied) SFX.denied();
        showToast("Need " + (alreadyCount + 1) + " charges of " + chosenCheck.name + " (have " + stk + ")");
        return;
      }
    }
    if (!slots[0]) { slots[0] = id; changedIdx = 0; }
    else if (!slots[1]) { slots[1] = id; changedIdx = 1; }
    else { slots[1] = id; changedIdx = 1; }
  }

  if (removed) {
    if (SFX.unslot) SFX.unslot(changedIdx);
    else SFX.tap();
  } else {
    SFX.slot(changedIdx);
    const chosenItem = typeof getItem === "function" ? getItem(id) : null;
    if (chosenItem && chosenItem.isBooster && SFX.boosterHum) SFX.boosterHum();
  }
  renderSlots(removed ? [] : [changedIdx]);
  renderItemGrid();
}

/* ============================================================================
   MUTATION PICKER MODAL
============================================================================ */
function openWeaponMutationModal(weaponUid) {
  const entry = weaponUid ? getRackEntry(weaponUid) : null;
  const weapon = weaponUid ? getRackWeaponByUid(weaponUid) : null;
  if (!entry || !weapon) {
    if (SFX.denied) SFX.denied();
    showToast("Pick an owned weapon to mutate.");
    return;
  }
  if (weapon.isSecretOneShot) {
    if (SFX.denied) SFX.denied();
    showToast("Secret 1-fight weapons cannot be mutated!");
    return;
  }
  mutTargetUid = weaponUid;
  clearToast();
  if (SFX.open) SFX.open();
  else SFX.tap();

  const cravBanner = document.getElementById("mutModalCraving");
  const activeCrav = state.shopCravingId ? getMutation(state.shopCravingId) : null;
  if (cravBanner) {
    if (activeCrav) {
      cravBanner.style.display = "flex";
      cravBanner.innerHTML = 'SHOP CRAVING: <strong style="color:' + activeCrav.color + ';">' + activeCrav.name.toUpperCase() + '</strong> (+25%)';
    } else {
      cravBanner.style.display = "none";
    }
  }

  const list = document.getElementById("mutList");
  list.innerHTML = "";

  const currentMutId = entry.mutationId || null;
  const uMuts = Array.isArray(state.unlockedMutations) ? state.unlockedMutations : ["fizzy"];
  const unlockedList = MUTATIONS.filter(m => uMuts.indexOf(m.id) !== -1);
  const lockedList = MUTATIONS.filter(m => uMuts.indexOf(m.id) === -1);

  unlockedList.forEach(m => {
    const isSel = currentMutId === m.id && (entry.mutationCharges || 0) > 0;
    const canAfford = state.coins >= m.craftCost;
    const card = document.createElement("div");
    card.className = "mut-card" + (isSel ? " selected" : "") + (!canAfford ? " unaffordable" : "");
    const mUrl = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("mut_" + m.id)) || "";
    const mBadge = mUrl
      ? '<div class="mut-badge-box has-hd" style="border-color:' + m.color + ';"><img src="' + mUrl + '" alt="' + m.name + '" /></div>'
      : '<div class="mut-badge-box" style="background:' + m.color + ';">' + m.icon + '</div>';
    card.innerHTML =
      mBadge +
      '<div class="mut-info">' +
        '<div class="mut-name"><span>' + m.name + (isSel ? ' &#10003;' : '') + '</span><span class="mut-cost" style="color:' + (canAfford ? 'var(--gold)' : 'var(--red)') + ';">&#9733;' + m.craftCost + ' &middot; &times;' + m.maxCharges + '</span></div>' +
        '<div class="mut-stats">' + m.abilityName + ' &middot; ' + m.abilityDesc + '</div>' +
      '</div>';
    card.addEventListener("click", () => {
      if (state.coins < m.craftCost) {
        if (SFX.denied) SFX.denied();
        syncModalCoinPills(0, { flashDeny: true });
        showToast("Not enough coins! Need ★" + (m.craftCost - state.coins) + " more");
        return;
      }
      state.coins -= m.craftCost;
      syncModalCoinPills(-m.craftCost);
      entry.mutationId = m.id;
      entry.mutationCharges = m.maxCharges;
      entry.mutationMaxCharges = m.maxCharges;
      entry.paidCraftCost = (typeof entry.paidCraftCost === "number" ? entry.paidCraftCost : 0) + m.craftCost;
      entry.isSellable = entry.paidCraftCost > 0;
      if (!state.craftedCombos) state.craftedCombos = {};
      if (Array.isArray(entry.items) && entry.items.length >= 2) {
        state.craftedCombos[comboHistoryKey(entry.items[0], entry.items[1], m.id)] = true;
      }
      const updated = hydrateRackWeapon(entry);
      saveState();
      SFX.mutate();
      closeModalEl("mutModal");
      syncModalBodyClass();
      renderHUD();
      renderRack();
      renderBattleScreen();
      const wm = document.getElementById("weaponModal");
      if (wm && wm.classList.contains("open") && currentWeapon && currentWeapon.uid === entry.uid && updated) {
        openWeaponModal(updated, { isNew: false, startOnSell: false, skipForgeSfx: true });
      }
      showToast("Infused " + m.name + "!");
    });
    list.appendChild(card);
  });

  if (lockedList.length > 0) {
    const drawer = document.createElement("details");
    drawer.className = "mut-locked-drawer";
    const summary = document.createElement("summary");
    summary.className = "mut-locked-summary";
    summary.textContent = "Locked Mutations (" + lockedList.length + ")";
    drawer.appendChild(summary);

    const body = document.createElement("div");
    body.className = "mut-locked-body";
    lockedList.forEach(m => {
      const card = document.createElement("div");
      card.className = "mut-card locked";
      const mUrl = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("mut_" + m.id)) || "";
      const mBadge = mUrl
        ? '<div class="mut-badge-box has-hd"><img src="' + mUrl + '" alt="' + m.name + '" /></div>'
        : '<div class="mut-badge-box" style="background:' + m.color + ';">' + m.icon + '</div>';
      card.innerHTML =
        mBadge +
        '<div class="mut-info">' +
          '<div class="mut-name"><span>' + m.name + '</span><span class="mut-cost">LOCKED</span></div>' +
          '<div class="mut-stats">' + (m.unlockBoss || 'Arena Boss') + '</div>' +
        '</div>';
      card.addEventListener("click", () => {
        if (SFX.denied) SFX.denied();
        closeModalEl("mutModal");
        syncModalBodyClass();
        switchTab("arena");
        showToast("Beat " + (m.unlockBoss || "Boss") + " to unlock " + m.name);
      });
      body.appendChild(card);
    });
    drawer.appendChild(body);
    list.appendChild(drawer);
  }

  document.getElementById("mutModal").classList.add("open");
  syncModalBodyClass();
  syncModalCoinPills(0, { instant: true });
}

function openMutationModal() {
  const uid = mutTargetUid || (currentWeapon && currentWeapon.uid) || selectedFighterUid;
  openWeaponMutationModal(uid);
}

/* ============================================================================
   SUPPLY SHOP (5 Tier Tabs + License Gates + 100 Items)
============================================================================ */
function renderShopUpgrades() {
  const box = document.getElementById("shopUpgradesBox");
  if (!box) return;
  const cap = state.rackCapacity;
  const maxedSlots = cap >= BattleSystem.MAX_RACK_SLOTS;
  const nextCostIdx = cap - BattleSystem.BASE_RACK_SLOTS;
  const nextSlotCost = maxedSlots ? 0 : BattleSystem.RACK_SLOT_COSTS[nextCostIdx];
  const canBuySlot = !maxedSlots && state.coins >= nextSlotCost;

  const maxT = getMaxUnlockedTier();
  const braceStock = typeof state.braceCharges === "number" ? state.braceCharges : 0;
  const braceCost = BattleSystem.getBraceCost(maxT);
  const braceFull = braceStock >= BattleSystem.MAX_BRACE_STOCK;
  const canBuyBrace = !braceFull && state.coins >= braceCost;

  const parryStock = typeof state.parryCharges === "number" ? state.parryCharges : 0;
  const parryCost = BattleSystem.getParryCost(maxT);
  const parryFull = parryStock >= BattleSystem.MAX_PARRY_STOCK;
  const canBuyParry = !parryFull && state.coins >= parryCost;

  const counterStock = typeof state.counterCharges === "number" ? state.counterCharges : 0;
  const counterCost = BattleSystem.getCounterCost(maxT);
  const counterFull = counterStock >= BattleSystem.MAX_COUNTER_STOCK;
  const canBuyCounter = !counterFull && state.coins >= counterCost;

  const shieldCost = BattleSystem.getShieldCost(maxT);
  const shieldFull = state.shields >= BattleSystem.MAX_SHIELDS;
  const canBuyShield = !shieldFull && state.coins >= shieldCost;

  const licUnlocked = !!state.fusionUnlocked;
  const licReqTier = BattleSystem.FUSION_LICENSE_TIER || 14;
  const licCost = BattleSystem.FUSION_LICENSE_COST || 8500;
  const licEligible = !licUnlocked && maxT >= licReqTier && cap >= 2;
  const canBuyLic = licEligible && state.coins >= licCost;

  const slotIcon = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_slot")) || "";
  const shieldIcon = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_shield")) || "";
  const parryIcon = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_parry")) || "";
  const braceIcon = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_brace")) || parryIcon;
  const counterIcon = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_counter")) || "";
  const mkGearIcon = (url, alt) => url ? '<img class="gear-card-icon" src="' + url + '" alt="' + alt + '" />' : '';

  const workshopTools = ITEMS.filter(i => i.isWorkshopTool).sort((a, b) => a.tier - b.tier);
  const toolsHtml = workshopTools.map(tool => {
    const tOk = isTierUnlocked(tool.tier);
    const elPill = TypeSystem.renderElementPill(tool.physicsType || "NEUTRAL", false);
    if (!tOk) {
      return '<div class="upgrade-card upgrade-card-locked">' +
        '<div class="upgrade-card-top">' +
          '<div class="gear-mystery-box" aria-label="Locked tier tool">?</div>' +
          '<div class="upgrade-card-titles">' +
            '<div class="upgrade-name">???</div>' +
            '<div class="upgrade-desc upgrade-desc-teaser">' + elPill + ' <span>T' + tool.tier + '</span></div>' +
          '</div>' +
        '</div>' +
        '<button class="btn btn-ghost btn-sm" data-tool-buy="' + tool.id + '" disabled>T' + tool.tier + ' REQ</button>' +
      '</div>';
    }
    if (tool.isConsumableBooster) {
      if (!state.boosterStock) state.boosterStock = {};
      const qty = state.boosterStock[tool.id] || 0;
      const full = qty >= 3;
      const canBuy = !full && state.coins >= tool.cost;
      const lbl = full ? 'MAX 3/3' : ('BUY &#9733;' + tool.cost);
      const hdCls = (SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(tool.id)) ? ' hd-item' : '';
      return '<div class="upgrade-card">' +
        '<div class="upgrade-card-top"><img class="gear-card-icon' + hdCls + '" src="' + SpriteEngine.getItemURL(tool.id) + '" alt="' + tool.name + '" /><div class="upgrade-card-titles"><div class="upgrade-name">' + tool.name + ' (' + qty + '/3)</div><div class="upgrade-desc">1-Use Boost &middot; T' + tool.tier + '</div></div></div>' +
        '<button class="btn ' + (canBuy ? 'btn-gold' : 'btn-ghost') + ' btn-sm" data-tool-buy="' + tool.id + '" ' + (canBuy ? '' : 'disabled') + '>' + lbl + '</button>' +
      '</div>';
    }
    const owned = state.unlocked.indexOf(tool.id) !== -1;
    const canBuy = !owned && state.coins >= tool.cost;
    const lbl = owned ? 'OWNED' : ('BUY &#9733;' + tool.cost);
    const hdCls = (SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(tool.id)) ? ' hd-item' : '';
    return '<div class="upgrade-card">' +
      '<div class="upgrade-card-top"><img class="gear-card-icon' + hdCls + '" src="' + SpriteEngine.getItemURL(tool.id) + '" alt="' + tool.name + '" /><div class="upgrade-card-titles"><div class="upgrade-name">' + tool.name + '</div><div class="upgrade-desc">Wide Crit &middot; T' + tool.tier + '</div></div></div>' +
      '<button class="btn ' + (canBuy ? 'btn-gold' : 'btn-ghost') + ' btn-sm" data-tool-buy="' + tool.id + '" ' + (canBuy ? '' : 'disabled') + '>' + lbl + '</button>' +
    '</div>';
  }).join("");

  box.innerHTML =
    '<div class="upgrade-title"><span>GLOBAL GEAR (T' + maxT + ')</span><span>SLOTS ' + cap + '/' + BattleSystem.MAX_RACK_SLOTS + '</span></div>' +
    '<div class="upgrade-grid upgrade-grid-2x2">' +
      '<div class="upgrade-card">' +
        '<div class="upgrade-card-top">' + mkGearIcon(shieldIcon, "Shield") + '<div class="upgrade-card-titles"><div class="upgrade-name">Shield (' + state.shields + '/' + BattleSystem.MAX_SHIELDS + ')</div><div class="upgrade-desc">Saves wpn + kits</div></div></div>' +
        '<button class="btn ' + (canBuyShield ? 'btn-gold' : 'btn-ghost') + ' btn-sm" id="buyShieldBtn" ' + (canBuyShield ? '' : 'disabled') + '>' +
          (shieldFull ? 'FULL (3/3)' : ('BUY &#9733;' + shieldCost)) +
        '</button>' +
      '</div>' +
      '<div class="upgrade-card">' +
        '<div class="upgrade-card-top">' + mkGearIcon(slotIcon, "Arsenal Slot") + '<div class="upgrade-card-titles"><div class="upgrade-name">Arsenal Slot ' + (maxedSlots ? '(MAX)' : ('#' + (cap + 1))) + '</div><div class="upgrade-desc">+1 Arsenal Slot</div></div></div>' +
        '<button class="btn ' + (canBuySlot ? 'btn-gold' : 'btn-ghost') + ' btn-sm" id="buyRackSlotBtn" ' + (canBuySlot ? '' : 'disabled') + '>' +
          (maxedSlots ? 'MAX 10/10' : ('BUY &#9733;' + nextSlotCost)) +
        '</button>' +
      '</div>' +
      '<div class="upgrade-card wide-card">' +
        '<div class="upgrade-card-top"><div class="upgrade-card-titles"><div class="upgrade-name">Fusion License</div><div class="upgrade-desc">Fuse Weapons &middot; T' + licReqTier + ' &middot; 2 Slots</div></div></div>' +
        '<button class="btn ' + (canBuyLic ? 'btn-gold' : 'btn-ghost') + ' btn-sm" id="buyFusionLicenseBtn" ' + (canBuyLic ? '' : 'disabled') + '>' +
          (licUnlocked ? 'OWNED' : (maxT < licReqTier ? ('T' + licReqTier + ' REQ') : (cap < 2 ? '2 SLOTS' : ('BUY &#9733;' + licCost)))) +
        '</button>' +
      '</div>' +
    '</div>' +
    '<div class="shop-kits-hint">Load Defense Kits (&#128737; Brace / &#10022; Parry / &#9889; Counter) onto any weapon via <strong>Arsenal &rarr; + KITS</strong>.</div>' +
    '<div class="workshop-tools-box">' +
      '<div class="upgrade-title"><span>TOOLS &amp; BOOSTERS</span><span>1-USE</span></div>' +
      '<div class="upgrade-grid upgrade-grid-2x2">' + toolsHtml + '</div>' +
    '</div>';

  const slotBtn = document.getElementById("buyRackSlotBtn");
  if (slotBtn && canBuySlot) {
    slotBtn.addEventListener("click", () => {
      if (state.rackCapacity >= BattleSystem.MAX_RACK_SLOTS || state.coins < nextSlotCost) return;
      state.coins -= nextSlotCost;
      state.rackCapacity++;
      saveState();
      playTierUpAudio();
      showToast("Arsenal expanded to " + state.rackCapacity + " slots");
      renderHUD();
      renderSlots();
      renderSupplyShop();
    });
  }
  const licBtn = document.getElementById("buyFusionLicenseBtn");
  if (licBtn && canBuyLic) {
    licBtn.addEventListener("click", () => {
      if (state.fusionUnlocked || state.coins < licCost || maxT < licReqTier || state.rackCapacity < 2) return;
      state.coins -= licCost;
      state.fusionUnlocked = true;
      saveState();
      playTierUpAudio();
      showToast("Master Fusion License unlocked!");
      renderHUD();
      renderSlots();
      renderSupplyShop();
    });
  }
  const shieldBtn = document.getElementById("buyShieldBtn");
  if (shieldBtn && canBuyShield) {
    shieldBtn.addEventListener("click", () => {
      if (state.shields >= BattleSystem.MAX_SHIELDS || state.coins < shieldCost) return;
      state.coins -= shieldCost;
      state.shields++;
      saveState();
      if (SFX.shopBuy) SFX.shopBuy(); else SFX.unlock();
      showToast("Bought Duct-Tape Shield (" + state.shields + "/" + BattleSystem.MAX_SHIELDS + ")");
      renderHUD();
      renderSupplyShop();
    });
  }
  box.querySelectorAll("[data-tool-buy]").forEach(btn => {
    btn.addEventListener("click", () => {
      const tid = btn.getAttribute("data-tool-buy");
      const tool = getItem(tid);
      if (!tool || maxT < tool.tier || state.coins < tool.cost) return;
      if (tool.isConsumableBooster) {
        if (!state.boosterStock) state.boosterStock = {};
        if ((state.boosterStock[tid] || 0) >= 3) return;
        state.coins -= tool.cost;
        state.boosterStock[tid] = (state.boosterStock[tid] || 0) + 1;
        showToast("Bought " + tool.name + " (" + state.boosterStock[tid] + "/3 charges)");
      } else {
        if (state.unlocked.indexOf(tid) !== -1) return;
        state.coins -= tool.cost;
        state.unlocked.push(tid);
        showToast("Unlocked permanent tool: " + tool.name + "!");
      }
      saveState();
      if (SFX.shopBuy) SFX.shopBuy(); else SFX.unlock();
      renderHUD();
      renderItemGrid();
      renderSupplyShop();
    });
  });
}

function renderShopDummies() {
  const box = document.getElementById("shopDummiesBox");
  if (!box) return;
  const unlocked = Array.isArray(state.unlockedDummies) ? state.unlockedDummies : ["straw"];
  const equipped = state.equippedDummy || "straw";
  const cardsHtml = DummyArena.TARGET_DUMMIES.map(d => {
    const owned = unlocked.indexOf(d.id) !== -1;
    const isEq = equipped === d.id;
    const canBuy = !owned && state.coins >= d.cost;
    const btnHtml = isEq
      ? '<button class="btn btn-green btn-sm" disabled>EQUIPPED</button>'
      : owned
        ? '<button class="btn btn-cyan btn-sm" data-dummy-equip="' + d.id + '">EQUIP</button>'
        : '<button class="btn ' + (canBuy ? 'btn-gold' : 'btn-ghost') + ' btn-sm" data-dummy-buy="' + d.id + '" ' + (canBuy ? '' : 'disabled') + '>BUY &#9733;' + d.cost + '</button>';
    const dUrl = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("dummy_" + d.id)) || "";
    const dThumb = dUrl ? '<img class="dummy-shop-thumb" src="' + dUrl + '" alt="' + d.name + '" />' : '';
    const dWeaks = TypeSystem.getWeaknesses ? TypeSystem.getWeaknesses(d.physicsType) : [];
    const weakChip = dWeaks.length
      ? ('<span class="dummy-chip">&#9660; ' + TypeSystem.getElementSvg(dWeaks[0], 11) + '</span>')
      : ('<span class="dummy-chip">+4% Tip</span>');
    return '<div class="dummy-shop-card' + (isEq ? ' equipped' : '') + '">' +
      '<div class="dummy-shop-top">' +
        dThumb +
        '<div class="dummy-shop-head">' +
          '<span class="dummy-shop-name">' + d.name + '</span>' +
          TypeSystem.renderElementPill(d.physicsType, false) +
        '</div>' +
      '</div>' +
      '<div class="dummy-chips-row"><span class="dummy-chip">' + d.maxHp + ' HP</span>' + weakChip + '</div>' +
      btnHtml +
    '</div>';
  }).join("");

  box.innerHTML =
    '<div class="upgrade-title"><span>TARGET DUMMIES</span><span>OWNED: ' + unlocked.length + '/' + DummyArena.TARGET_DUMMIES.length + '</span></div>' +
    '<div class="dummy-shop-grid">' + cardsHtml + '</div>';

  box.querySelectorAll("[data-dummy-buy]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-dummy-buy");
      const d = DummyArena.getDummy(id);
      if (!d || state.unlockedDummies.indexOf(d.id) !== -1 || state.coins < d.cost) return;
      state.coins -= d.cost;
      state.unlockedDummies.push(d.id);
      state.equippedDummy = d.id;
      DummyArena.setDummy(d.id, false);
      saveState();
      if (SFX.shopBuy) SFX.shopBuy(); else SFX.unlock();
      showToast("Bought & equipped " + d.name + "!");
      renderHUD();
      renderSupplyShop();
    });
  });
  box.querySelectorAll("[data-dummy-equip]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-dummy-equip");
      if (state.unlockedDummies.indexOf(id) === -1) return;
      state.equippedDummy = id;
      DummyArena.setDummy(id, false);
      saveState();
      SFX.slot();
      showToast("Equipped " + DummyArena.getDummy(id).name + "!");
      renderShopDummies();
    });
  });
}

function getTierLadderCleared(tier) {
  const raw = (typeof tier === "number" && !isNaN(tier)) ? Math.floor(tier) : getArenaTier();
  const t = Math.max(0, Math.min(20, raw));
  const sc = BattleSystem.getStageCountForTier ? BattleSystem.getStageCountForTier(t) : 3;
  const tp = ensureTierProgress(t);
  if (tp.bossDefeated) return sc;
  const cr = typeof tp.clearedRungs === "number" ? Math.floor(tp.clearedRungs) : 0;
  const legacy = (state.tierLadderProgress && typeof state.tierLadderProgress[String(t)] === "number")
    ? Math.floor(state.tierLadderProgress[String(t)])
    : 0;
  return Math.max(0, Math.min(sc - 1, Math.max(cr, legacy)));
}

function isRookieFreshComeback(tierCap) {
  const raw = (typeof tierCap === "number" && !isNaN(tierCap)) ? Math.floor(tierCap) : getArenaTier();
  const tc = Math.max(0, Math.min(20, raw));
  const minUp = BattleSystem.getMinAboveRookieWager(tc);
  return state.rack.length <= 1 && state.coins < minUp;
}

function getRivalLockStatus(rv) {
  const t = (rv && typeof rv.ladderTier === "number") ? rv.ladderTier : getArenaTier();
  const discoveries = state.discoveredStars.length + (state.discoveredEasterEggs || []).length;
  const paidOwnedCount = state.unlocked.filter(id => { const it = getItem(id); return it && it.cost > 0; }).length;
  return BattleSystem.evaluateRivalLock(rv, {
    ladderCleared: getTierLadderCleared(t),
    craftedCount: state.craftedCount || 0,
    discoveries: discoveries,
    paidOwnedCount: paidOwnedCount
  });
}

function getLadderShortLabel(rv) {
  if (!rv) return "";
  if (rv.isGateBoss) return rv.isFinalBoss ? "FINALE" : ("T" + rv.unlocksTier + " BOSS");
  if (rv.isRoamingBoss || rv.isThemedRival) return String(rv.name || "BOSS").split(" ")[0].toUpperCase();
  if (rv.tierId === "contender") return "CONT";
  if (rv.tierId === "boss") return "BOSS";
  return "ROOKIE";
}

function renderLadderProgress() {
  // Replaced by Arena Layout A Tier Stepper + Bottom Rung Carousel in UIArena.
}

function renderSupplyShop() {
  renderShopUpgrades();
  renderShopDummies();
  const prevBtn = document.getElementById("shopTierPrevBtn");
  const nextBtn = document.getElementById("shopTierNextBtn");
  const jumpBtn = document.getElementById("shopTierJumpBtn");
  shopTierTab = Math.max(1, Math.min(20, shopTierTab || 1));
  const tInfo = getTierInfo(shopTierTab);
  const tierUnlocked = state.unlockedTiers.indexOf(tInfo.tier) !== -1;
  if (prevBtn) prevBtn.disabled = shopTierTab <= 1;
  if (nextBtn) nextBtn.disabled = shopTierTab >= 20;
  if (jumpBtn) {
    const tName = tInfo && tInfo.name ? tInfo.name.toUpperCase() : ("TIER " + shopTierTab);
    const tShort = tName.length > 15 ? (tName.slice(0, 14) + "...") : tName;
    jumpBtn.innerHTML = (tierUnlocked ? "" : "&#128274; ") + "T" + shopTierTab + " &middot; " + tShort + " &#9662;";
    jumpBtn.style.color = tierUnlocked ? (tInfo.color || "var(--gold)") : "var(--muted)";
  }
  const banner = document.getElementById("shopTierBanner");

  if (tierUnlocked) {
    const tierItems = ITEMS.filter(i => i.tier === tInfo.tier && !i.isWorkshopTool);
    const ownedCount = tierItems.filter(i => state.unlocked.indexOf(i.id) !== -1).length;
    const feeTxt = tInfo.craftFee === 0 ? "Free craft" : ("Craft cost: &#9733;" + tInfo.craftFee);
    banner.style.borderColor = tInfo.color;
    banner.innerHTML =
      '<div class="tier-banner-top">' +
        '<div class="tier-banner-title" style="color:' + tInfo.color + ';">Tier ' + tInfo.tier + ' &middot; ' + tInfo.name.toUpperCase() + '</div>' +
        '<span class="badge" style="background:' + tInfo.color + ';color:#120d1d;">' + ownedCount + '/' + tierItems.length + '</span>' +
      '</div>' +
      '<div class="tier-banner-desc"><strong style="color:var(--gold);">' + feeTxt + '</strong> &middot; ' + tInfo.desc + '</div>';
  } else {
    const gateBoss = BattleSystem.TIER_GATE_BOSSES.find(b => b.unlocksTier === tInfo.tier);
    const bossMut = gateBoss && gateBoss.unlocksMutation ? getMutation(gateBoss.unlocksMutation) : null;
    const prevTier = tInfo.tier - 1;
    const prevStageCount = BattleSystem.getStageCountForTier ? BattleSystem.getStageCountForTier(prevTier) : 3;
    const reqPreBoss = Math.max(1, prevStageCount - 1);
    const ladderCleared = getTierLadderCleared(prevTier);
    const meetsLadder = ladderCleared >= reqPreBoss;
    const tierReady = tInfo.tier === getMaxUnlockedTier() + 1;
    const readyNow = tierReady && meetsLadder;
    const bossName = gateBoss ? gateBoss.name : ("T" + prevTier + " Boss");
    const rem = Math.max(0, reqPreBoss - ladderCleared);
    const btnEnabled = tierReady;
    const btnLabel = !tierReady
      ? ('UNLOCK TIER ' + prevTier + ' FIRST')
      : (readyNow
        ? ('FIGHT ' + bossName.toUpperCase())
        : ('GO TO TIER ' + prevTier + ' ARENA'));
    const plainUnlockCopy = !tierReady
      ? ('Unlock Tier ' + prevTier + ' first to reach this bracket.')
      : (readyNow
        ? ('Defeat the Tier ' + prevTier + ' Boss (' + bossName + ') to unlock!')
        : ('Defeat ' + rem + ' more Tier ' + prevTier + ' rival' + (rem === 1 ? '' : 's') + ', then ' + bossName + ' to unlock!'));
    banner.style.borderColor = "var(--gold)";
    banner.innerHTML =
      '<div class="tier-banner-top">' +
        '<div class="tier-banner-title" style="color:' + tInfo.color + ';">&#128274; T' + tInfo.tier + ' &middot; ' + tInfo.name.toUpperCase() + '</div>' +
      '</div>' +
      '<div class="tier-banner-desc" style="margin-bottom:6px;">' + plainUnlockCopy + '</div>' +
      '<div class="req-box">' +
        '<div class="req-row"><span>Boss</span><span class="req-val">' + bossName + '</span></div>' +
        '<div class="req-row"><span>Rivals Cleared</span><span class="' + (meetsLadder ? 'req-ok' : 'req-val') + '">' + Math.min(reqPreBoss, ladderCleared) + '/' + reqPreBoss + (meetsLadder ? ' &#10003;' : '') + '</span></div>' +
        '<div class="req-row"><span>Unlocks</span><span style="color:var(--pink);">T' + tInfo.tier + (bossMut ? (' + ' + bossMut.name) : '') + '</span></div>' +
      '</div>' +
      '<button class="btn ' + (readyNow ? 'btn-gold' : (btnEnabled ? 'btn-cyan' : 'btn-ghost')) + ' btn-sm" id="challengeGateBossBtn" ' + (btnEnabled ? '' : 'disabled') + '>' +
        btnLabel +
      '</button>';
    const gbBtn = document.getElementById("challengeGateBossBtn");
    if (gbBtn && btnEnabled) {
      gbBtn.addEventListener("click", () => {
        state.selectedArenaTier = getMaxUnlockedTier();
        activeRivals = ensureTierRivals(state.selectedArenaTier);
        if (typeof UIArena !== "undefined") {
          const targetIdx = readyNow ? (activeRivals.length - 1) : UIArena.resolveNextFocusIndex(activeRivals, ladderCleared);
          UIArena.setFocusedRivalIndex(targetIdx, activeRivals.length);
        }
        switchTab("arena");
        showToast(plainUnlockCopy);
      });
    }
  }

  const grid = document.getElementById("supplyGrid");
  grid.innerHTML = "";
  const tierList = ITEMS.filter(i => i.tier === shopTierTab && !i.isWorkshopTool).slice().sort((a, b) => {
    const aOwned = state.unlocked.indexOf(a.id) !== -1 ? 1 : 0;
    const bOwned = state.unlocked.indexOf(b.id) !== -1 ? 1 : 0;
    if (aOwned !== bOwned) return aOwned - bOwned;
    return a.cost - b.cost;
  });
  tierList.forEach(item => {
    const owned = state.unlocked.indexOf(item.id) !== -1;
    const card = document.createElement("div");
    card.className = "px-box supply-card" + (owned ? " owned" : "") + (!tierUnlocked ? " locked-item" : "");
    const btnHtml = owned
      ? '<button class="btn btn-ghost btn-sm" disabled>OWNED</button>'
      : !tierUnlocked
        ? '<button class="btn btn-ghost btn-sm" disabled>LOCKED</button>'
        : '<button class="btn ' + (state.coins >= item.cost ? 'btn-gold' : 'btn-ghost') + ' btn-sm" ' + (state.coins < item.cost ? 'disabled' : '') + '>BUY &#9733;' + item.cost + '</button>';
    const hdCls = (SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(item.id)) ? ' class="hd-item"' : '';
    const elType = item.physicsType || "NEUTRAL";
    const itemCraftLine = '<div class="supply-craft-meta">Tier ' + item.tier + ' &middot; Craft cost: <strong>&#9733;' + tInfo.craftFee + '</strong></div>';
    if (!tierUnlocked) {
      card.innerHTML =
        '<div class="supply-mystery-box" aria-label="Locked tier weapon">?</div>' +
        '<div class="supply-name supply-name-locked">???</div>' +
        itemCraftLine +
        TypeSystem.renderElementPill(elType, false) +
        btnHtml;
    } else {
      card.innerHTML =
        '<img loading="lazy"' + hdCls + ' src="' + SpriteEngine.getItemURL(item.id) + '" alt="' + item.name + '" />' +
        '<div class="supply-name">' + item.name + '</div>' +
        itemCraftLine +
        TypeSystem.renderElementPill(elType, false) +
        btnHtml;
    }

    if (!owned && tierUnlocked) {
      const btn = card.querySelector("button");
      btn.addEventListener("click", () => {
        if (state.coins < item.cost) return;
        state.coins -= item.cost;
        state.unlocked.push(item.id);
        // Reconcile Forge filters so newly purchased item is immediately visible on return to Forge
        const boughtEl = item.physicsType || "NEUTRAL";
        if (invElementFilters.length > 0 && invElementFilters.indexOf(boughtEl) === -1) {
          invElementFilters = [];
        }
        if (invTierFilter >= 0 && invTierFilter !== item.tier) {
          invTierFilter = item.tier;
        }
        saveState();
        if (SFX.shopBuy) SFX.shopBuy(); else SFX.unlock();
        showToast("Unlocked " + item.name + "!");
        renderHUD();
        renderInvFilters();
        renderItemGrid();
        renderSupplyShop();
      });
    }
    grid.appendChild(card);
  });
}

/* ============================================================================
   WEAPON DEX (80+ Star Recipes with Unified Fused Thumbnails!)
============================================================================ */
function renderDexFilters() {
  const wrap = document.getElementById("dexTierPills");
  if (!wrap) return;
  wrap.innerHTML = "";
  const tabs = [{ val: -1, label: "ALL" }];
  if (dexCategory === "all") {
    const unlockedTiers = (state.unlockedTiers || [0, 1]).slice().sort((a, b) => a - b);
    if (dexTierFilter >= 0 && unlockedTiers.indexOf(dexTierFilter) === -1) {
      dexTierFilter = -1;
    }
    unlockedTiers.forEach(t => tabs.push({ val: t, label: "T" + t }));
  } else {
    TIERS.forEach(t => tabs.push({ val: t.tier, label: "T" + t.tier }));
  }
  tabs.forEach(tab => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tier-pill" + (dexTierFilter === tab.val ? " active" : "");
    b.textContent = tab.label;
    b.addEventListener("click", () => {
      if (SFX.nav) SFX.nav();
      else SFX.tap();
      dexTierFilter = tab.val;
      dexDiscoveredPage = 1;
      renderDexFilters();
      renderDex();
    });
    wrap.appendChild(b);
  });
}

function getRecipeMaxTier(key) {
  const parts = key.split("+");
  const a = getItem(parts[0]);
  const b = getItem(parts[1]);
  return Math.max(a ? a.tier : 1, b ? b.tier : 1);
}

function getDiscoveredBaseCombosSet() {
  const set = {};
  const addKey = (rawKey) => {
    if (!rawKey || typeof rawKey !== "string") return;
    const base = rawKey.indexOf("@") !== -1 ? rawKey.slice(0, rawKey.indexOf("@")) : rawKey;
    const parts = base.split("+");
    if (parts.length !== 2 || parts[0] === parts[1]) return;
    if (!getItem(parts[0]) || !getItem(parts[1])) return;
    set[pairKey(parts[0], parts[1])] = true;
  };
  if (state.craftedCombos && typeof state.craftedCombos === "object") {
    Object.keys(state.craftedCombos).forEach(k => {
      if (state.craftedCombos[k]) addKey(k);
    });
  }
  if (Array.isArray(state.discoveredStars)) state.discoveredStars.forEach(addKey);
  if (Array.isArray(state.discoveredEasterEggs)) state.discoveredEasterEggs.forEach(addKey);
  if (Array.isArray(state.discoveredBlunders)) state.discoveredBlunders.forEach(addKey);
  return set;
}

function hydrateDexLazyThumb(imgEl) {
  if (!imgEl || imgEl.dataset.hydrated === "1") return;
  const comboKey = imgEl.getAttribute("data-lazy-combo");
  if (!comboKey) return;
  const parts = comboKey.split("+");
  if (parts.length !== 2) return;
  imgEl.dataset.hydrated = "1";
  const w = craftWeapon(parts[0], parts[1], null);
  if (!w) return;
  const rarity = getWeaponRarity(w);
  const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(w.key);
  imgEl.className = "dex-lazy-thumb " + rarity.frameCls + (isHD ? " hd-art" : " hd-smooth");
  imgEl.src = FusionRenderer.getWeaponSnapshotURL(w);
  imgEl.alt = w.name;
}

function setupDexLazyThumbs(container) {
  if (dexLazyObserver) {
    dexLazyObserver.disconnect();
    dexLazyObserver = null;
  }
  if (!container) return;
  const imgs = container.querySelectorAll("img.dex-lazy-thumb[data-lazy-combo]");
  if (!imgs.length) return;
  if (typeof IntersectionObserver === "undefined") {
    imgs.forEach(hydrateDexLazyThumb);
    return;
  }
  dexLazyObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        hydrateDexLazyThumb(entry.target);
        if (dexLazyObserver) dexLazyObserver.unobserve(entry.target);
      }
    });
  }, { root: null, rootMargin: "240px 0px", threshold: 0.01 });
  imgs.forEach(img => dexLazyObserver.observe(img));
}

function loadComboIntoForge(idA, idB) {
  const itemA = getItem(idA);
  const itemB = getItem(idB);
  if (!itemA || !itemB) return;
  if (!isForgeItemAvailable(itemA) || !isForgeItemAvailable(itemB)) {
    if (SFX.denied) SFX.denied();
    showToast("Buy both items in Shop first!");
    return;
  }
  slots = [idA, idB];
  renderSlots([0, 1]);
  renderItemGrid();
  if (SFX.slot) SFX.slot(0);
  switchTab("forge");
  showToast("Loaded " + itemA.name + " + " + itemB.name + "!");
}

function buildDiscoveredComboRow(idA, idB) {
  const itemA = getItem(idA);
  const itemB = getItem(idB);
  const key = pairKey(idA, idB);
  const hydrated = craftWeapon(idA, idB, null);
  const row = document.createElement("div");
  row.className = "dex-row inspectable-row";
  if (!hydrated) return row;

  const rarity = getWeaponRarity(hydrated);
  let specialBadge = "";
  if (hydrated.isStar) {
    specialBadge = '<span class="badge badge-star">ICONIC</span>';
  } else if (hydrated.isEasterEgg) {
    specialBadge = '<span class="badge badge-egg">SECRET</span>';
  } else if (hydrated.isAntiSynergy) {
    specialBadge = '<span class="badge badge-blunder">BACKFIRE</span>';
  } else if (hydrated.isBoosted) {
    specialBadge = '<span class="badge badge-mix">BOOST</span>';
  }
  const starPrefix = hydrated.isStar ? "&#9733; " : "";
  const mt = hydrated.maxTier || 0;

  row.innerHTML =
    '<img class="dex-lazy-thumb ' + rarity.frameCls + '" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" data-lazy-combo="' + key + '" alt="' + hydrated.name + '" title="Tap to inspect weapon" />' +
    '<div class="dex-info">' +
      '<div class="dex-name" style="color:' + rarity.color + ';">' + starPrefix + hydrated.name + ' <span class="badge ' + rarity.cls + ' dex-inline-badge">' + rarity.label + '</span> ' + specialBadge + '</div>' +
      '<div class="dex-meta">' + (itemA ? itemA.name : idA) + ' + ' + (itemB ? itemB.name : idB) + ' <span class="dex-tier-chip" style="color:' + getTierColor(mt) + ';">[T' + mt + ']</span></div>' +
      '<div class="dex-desc">' + hydrated.desc + '</div>' +
    '</div>';
  row.addEventListener("click", () => openWeaponInspect(hydrated));
  return row;
}

function renderLockedRecipeRow(itemA, itemB, mt, badgeHtml) {
  const aUnl = isItemTierUnlocked(itemA);
  const bUnl = isItemTierUnlocked(itemB);
  const row = document.createElement("div");
  row.className = "dex-row locked";

  if (!aUnl && !bUnl) {
    row.innerHTML =
      '<div class="dex-mystery-thumb" aria-label="Locked recipe">?</div>' +
      '<div class="dex-info">' +
        '<div class="dex-name">??? ' + badgeHtml + '</div>' +
        '<div class="dex-meta dex-meta-locked">&#128274; Unlock T' + mt + ' to reveal</div>' +
      '</div>';
    return row;
  }

  if (aUnl !== bUnl) {
    const knownIt = aUnl ? itemA : itemB;
    const lockedIt = aUnl ? itemB : itemA;
    const hdCls = (SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(knownIt.id)) ? ' class="hd-item"' : '';
    row.innerHTML =
      '<img loading="lazy"' + hdCls + ' src="' + SpriteEngine.getItemURL(knownIt.id) + '" style="filter:brightness(0) invert(0.45);background:transparent;" alt="Locked" />' +
      '<div class="dex-info">' +
        '<div class="dex-name">??? ' + badgeHtml + '</div>' +
        '<div class="dex-meta">' + knownIt.name + ' + ??? <span class="dex-meta-locked">(Unlock T' + lockedIt.tier + ')</span></div>' +
      '</div>';
    return row;
  }

  const bothOwned = isForgeItemAvailable(itemA) && isForgeItemAvailable(itemB);
  const hdCls = (SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(itemA.id)) ? ' class="hd-item"' : '';
  const bHint = (bothOwned || state.craftedCount >= 5)
    ? (itemB.name.split(" ")[0].slice(0, 1).toUpperCase() + '...' + (bothOwned ? ' &#10003;' : ''))
    : ('T' + itemB.tier);
  row.innerHTML =
    '<img loading="lazy"' + hdCls + ' src="' + SpriteEngine.getItemURL(itemA.id) + '" style="filter:brightness(0) invert(0.45);background:transparent;" alt="Locked" />' +
    '<div class="dex-info">' +
      '<div class="dex-name">??? ' + badgeHtml + '</div>' +
      '<div class="dex-meta">' + itemA.name + ' + ' + bHint + '</div>' +
    '</div>';
  return row;
}

function renderAllCombosDex(list, tierBar, controlsEl, searchEl, discoveredSet, discoveredCount) {
  const unlockedItems = ITEMS.filter(i => isItemTierUnlocked(i));
  const lockedItems = ITEMS.filter(i => !isItemTierUnlocked(i));
  const availTotal = Math.floor((unlockedItems.length * (unlockedItems.length - 1)) / 2);

  // Fast single-pass per-item counts
  const itemTotalCrafted = {};
  const itemAvailCrafted = {};
  let availDiscovered = 0;
  Object.keys(discoveredSet).forEach(k => {
    const parts = k.split("+");
    const a = parts[0];
    const b = parts[1];
    itemTotalCrafted[a] = (itemTotalCrafted[a] || 0) + 1;
    itemTotalCrafted[b] = (itemTotalCrafted[b] || 0) + 1;
    if (isItemTierUnlocked(a) && isItemTierUnlocked(b)) {
      availDiscovered++;
      itemAvailCrafted[a] = (itemAvailCrafted[a] || 0) + 1;
      itemAvailCrafted[b] = (itemAvailCrafted[b] || 0) + 1;
    }
  });

  if (dexSelectedItemId && !isItemTierUnlocked(dexSelectedItemId)) {
    dexSelectedItemId = null;
  }

  if (controlsEl) {
    controlsEl.style.display = "flex";
    const availPct = availTotal > 0 ? Math.round((availDiscovered / availTotal) * 100) : 0;
    controlsEl.innerHTML =
      '<div class="dex-all-summary px-box">' +
        '<div class="dex-all-stat">' +
          '<span class="dex-all-stat-lbl">ALL COMBOS</span>' +
          '<span class="dex-all-stat-val">' + discoveredCount + ' / ' + TOTAL_ALL_COMBOS + '</span>' +
        '</div>' +
        '<div class="dex-all-stat dex-all-stat-right">' +
          '<span class="dex-all-stat-lbl">AVAILABLE NOW</span>' +
          '<span class="dex-all-stat-val dex-all-stat-cyan">' + availDiscovered + ' / ' + availTotal + ' (' + availPct + '%)</span>' +
        '</div>' +
      '</div>' +
      '<div class="dex-sub-tabs" role="tablist" aria-label="Combinations view">' +
        '<button type="button" class="dex-sub-tab' + (dexAllSubView === "items" ? ' active' : '') + '" data-dex-sub="items" role="tab" aria-selected="' + (dexAllSubView === "items" ? 'true' : 'false') + '">BY ITEM</button>' +
        '<button type="button" class="dex-sub-tab' + (dexAllSubView === "discovered" ? ' active' : '') + '" data-dex-sub="discovered" role="tab" aria-selected="' + (dexAllSubView === "discovered" ? 'true' : 'false') + '">DISCOVERED (' + discoveredCount + ')</button>' +
      '</div>';

    controlsEl.querySelectorAll("[data-dex-sub]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (SFX.nav) SFX.nav(); else SFX.tap();
        const next = btn.getAttribute("data-dex-sub") || "items";
        dexAllSubView = next;
        dexSelectedItemId = null;
        dexDiscoveredPage = 1;
        renderDexFilters();
        renderDex();
      });
    });
  }

  const q = dexSearchQuery.trim().toLowerCase();

  // ---- SUB-VIEW 2: DISCOVERED GALLERY ----
  if (dexAllSubView === "discovered") {
    if (tierBar) tierBar.style.display = "flex";
    if (searchEl) searchEl.placeholder = "Search discovered weapons...";

    const allDiscKeys = Object.keys(discoveredSet);
    const matching = [];
    for (let i = 0; i < allDiscKeys.length; i++) {
      const k = allDiscKeys[i];
      const parts = k.split("+");
      const itemA = getItem(parts[0]);
      const itemB = getItem(parts[1]);
      if (!itemA || !itemB) continue;
      const mt = Math.max(itemA.tier || 0, itemB.tier || 0);
      if (dexTierFilter >= 0 && mt !== dexTierFilter) continue;
      if (q) {
        const w = craftWeapon(parts[0], parts[1], null);
        const hay = ((w ? (w.name + " " + w.desc) : "") + " " + itemA.name + " " + itemB.name).toLowerCase();
        if (hay.indexOf(q) === -1) continue;
      }
      const isSpecial = !!(STAR_RECIPES[k] || EASTER_EGG_RECIPES[k]);
      matching.push({ key: k, a: parts[0], b: parts[1], mt: mt, isSpecial: isSpecial });
    }

    matching.sort((x, y) => {
      if (x.mt !== y.mt) return y.mt - x.mt;
      if (x.isSpecial !== y.isSpecial) return x.isSpecial ? -1 : 1;
      return x.key.localeCompare(y.key);
    });

    if (!matching.length) {
      list.innerHTML = '<div class="empty-msg">' + (discoveredCount === 0 ? 'Craft weapons in the Forge to fill your Dex!' : 'No discovered combinations match this filter.') + '</div>';
      return;
    }

    const limit = dexDiscoveredPage * DEX_PAGE_SIZE;
    const slice = matching.slice(0, limit);
    slice.forEach(entry => {
      list.appendChild(buildDiscoveredComboRow(entry.a, entry.b));
    });

    if (matching.length > limit) {
      const moreWrap = document.createElement("div");
      moreWrap.className = "dex-load-more-wrap";
      const moreBtn = document.createElement("button");
      moreBtn.type = "button";
      moreBtn.className = "btn btn-ghost btn-sm dex-load-more-btn";
      moreBtn.textContent = "LOAD MORE (" + slice.length + " / " + matching.length + ")";
      moreBtn.addEventListener("click", () => {
        if (SFX.tap) SFX.tap();
        dexDiscoveredPage++;
        renderDex();
      });
      moreWrap.appendChild(moreBtn);
      list.appendChild(moreWrap);
    }
    setupDexLazyThumbs(list);
    return;
  }

  // ---- SUB-VIEW 1 / LEVEL 2: SELECTED ITEM PARTNER LIST (<= 110 PARTNERS) ----
  if (dexSelectedItemId) {
    if (tierBar) tierBar.style.display = "none";
    if (searchEl) searchEl.placeholder = "Filter partners...";
    const selItem = getItem(dexSelectedItemId);
    if (!selItem) {
      dexSelectedItemId = null;
      renderDex();
      return;
    }

    const unlockedPartners = unlockedItems.filter(it => it.id !== selItem.id);
    const lockedPartners = lockedItems.filter(it => it.id !== selItem.id);
    const availPartnersCount = unlockedPartners.length;
    const totalPartnersCount = ITEMS.length - 1;
    const craftedAvail = itemAvailCrafted[selItem.id] || 0;
    const craftedTotal = itemTotalCrafted[selItem.id] || 0;
    const missingAvail = Math.max(0, availPartnersCount - craftedAvail);
    const hdSel = (SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(selItem.id)) ? ' class="hd-item"' : '';

    const header = document.createElement("div");
    header.className = "px-box dex-drill-header";
    header.innerHTML =
      '<div class="dex-drill-top">' +
        '<button type="button" class="btn btn-ghost btn-sm btn-inline dex-back-btn" id="dexBackToItemsBtn">&larr; ITEMS</button>' +
        '<div class="dex-drill-prog">' +
          '<span class="badge ' + (craftedAvail >= availPartnersCount && availPartnersCount > 0 ? 'badge-ok' : 'badge-star') + '">' + craftedAvail + ' / ' + availPartnersCount + '</span>' +
          (lockedPartners.length > 0 ? '<span class="dex-drill-total">(' + craftedTotal + '/' + totalPartnersCount + ')</span>' : '') +
        '</div>' +
      '</div>' +
      '<div class="dex-drill-item">' +
        '<img' + hdSel + ' src="' + SpriteEngine.getItemURL(selItem.id) + '" alt="' + selItem.name + '" />' +
        '<div class="dex-drill-meta">' +
          '<div class="dex-drill-name">' + selItem.name + ' <span class="dex-tier-chip" style="color:' + getTierColor(selItem.tier) + ';">[T' + selItem.tier + ']</span></div>' +
          '<div class="dex-drill-pills">' + TypeSystem.renderElementPill(selItem.physicsType || "NEUTRAL", false) + (!isForgeItemAvailable(selItem) ? '<span class="dex-need-tag">' + (selItem.isConsumableBooster ? 'BUY STOCK' : 'IN SHOP') + '</span>' : '') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="dex-partner-filters" role="group" aria-label="Filter combinations">' +
        '<button type="button" class="dex-pf-btn' + (dexPartnerFilter === "all" ? ' active' : '') + '" data-pf="all">ALL (' + availPartnersCount + ')</button>' +
        '<button type="button" class="dex-pf-btn' + (dexPartnerFilter === "crafted" ? ' active' : '') + '" data-pf="crafted">CRAFTED (' + craftedAvail + ')</button>' +
        '<button type="button" class="dex-pf-btn' + (dexPartnerFilter === "missing" ? ' active' : '') + '" data-pf="missing">MISSING (' + missingAvail + ')</button>' +
      '</div>';
    list.appendChild(header);

    const backBtn = header.querySelector("#dexBackToItemsBtn");
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        if (SFX.nav) SFX.nav(); else SFX.tap();
        dexSelectedItemId = null;
        dexSearchQuery = "";
        if (searchEl) searchEl.value = "";
        renderDexFilters();
        renderDex();
      });
    }
    header.querySelectorAll("[data-pf]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (SFX.nav) SFX.nav(); else SFX.tap();
        dexPartnerFilter = btn.getAttribute("data-pf") || "all";
        renderDex();
      });
    });

    const filteredPartners = unlockedPartners.filter(partner => {
      const k = pairKey(selItem.id, partner.id);
      const crafted = !!discoveredSet[k];
      if (dexPartnerFilter === "crafted" && !crafted) return false;
      if (dexPartnerFilter === "missing" && crafted) return false;
      if (q) {
        let hay = partner.name + " " + (partner.physicsType || "");
        if (crafted) {
          const w = craftWeapon(selItem.id, partner.id, null);
          if (w) hay += " " + w.name + " " + w.desc;
        }
        if (hay.toLowerCase().indexOf(q) === -1) return false;
      }
      return true;
    });

    filteredPartners.sort((a, b) => {
      const ca = discoveredSet[pairKey(selItem.id, a.id)] ? 0 : 1;
      const cb = discoveredSet[pairKey(selItem.id, b.id)] ? 0 : 1;
      if (ca !== cb) return ca - cb;
      if (a.tier !== b.tier) return a.tier - b.tier;
      return a.name.localeCompare(b.name);
    });

    if (!filteredPartners.length) {
      const emptyEl = document.createElement("div");
      emptyEl.className = "empty-msg";
      emptyEl.textContent = dexPartnerFilter === "crafted"
        ? ("No crafted combinations with " + selItem.name + " yet.")
        : (dexPartnerFilter === "missing"
          ? ("All available " + selItem.name + " combinations crafted!")
          : "No matching combinations.");
      list.appendChild(emptyEl);
    } else {
      const selOwned = isForgeItemAvailable(selItem);
      filteredPartners.forEach(partner => {
        const k = pairKey(selItem.id, partner.id);
        const crafted = !!discoveredSet[k];
        if (crafted) {
          list.appendChild(buildDiscoveredComboRow(selItem.id, partner.id));
        } else {
          const row = document.createElement("div");
          row.className = "dex-row locked dex-partner-missing";
          const partnerOwned = isForgeItemAvailable(partner);
          const canQuickForge = selOwned && partnerOwned;
          const hdP = (SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(partner.id)) ? ' class="hd-item dex-partner-ico"' : ' class="dex-partner-ico"';
          const mt = Math.max(selItem.tier || 0, partner.tier || 0);
          const actionHtml = canQuickForge
            ? '<button type="button" class="btn btn-gold btn-sm dex-quick-forge-btn">FORGE</button>'
            : '<span class="dex-need-tag">' + (!partnerOwned ? (partner.isConsumableBooster ? 'BUY STOCK' : 'IN SHOP') : (selItem.isConsumableBooster ? 'BUY STOCK' : 'IN SHOP')) + '</span>';

          row.innerHTML =
            '<div class="dex-missing-thumb-wrap">' +
              '<img loading="lazy"' + hdP + ' src="' + SpriteEngine.getItemURL(partner.id) + '" alt="' + partner.name + '" />' +
              '<span class="dex-missing-q" aria-hidden="true">?</span>' +
            '</div>' +
            '<div class="dex-info">' +
              '<div class="dex-name">??? <span class="dex-tier-chip" style="color:' + getTierColor(mt) + ';">[T' + mt + ']</span></div>' +
              '<div class="dex-meta">' + selItem.name + ' + ' + partner.name + '</div>' +
              '<div class="dex-missing-pills">' + TypeSystem.renderElementPill(partner.physicsType || "NEUTRAL", false) + '</div>' +
            '</div>' +
            '<div class="dex-row-action">' + actionHtml + '</div>';

          if (canQuickForge) {
            const fBtn = row.querySelector(".dex-quick-forge-btn");
            if (fBtn) {
              fBtn.addEventListener("click", (ev) => {
                ev.stopPropagation();
                loadComboIntoForge(selItem.id, partner.id);
              });
            }
          }
          list.appendChild(row);
        }
      });
    }

    if (lockedPartners.length > 0 && dexPartnerFilter !== "crafted") {
      const nextT = getNextLockedTier();
      const nextCount = nextT ? lockedPartners.filter(it => it.tier === nextT).length : 0;
      const restCount = Math.max(0, lockedPartners.length - nextCount);
      const callout = document.createElement("div");
      callout.className = "px-box dex-locked-callout";
      callout.innerHTML =
        '<div class="dex-locked-title">&#128274; Unlock T' + nextT + ' to reveal ' + nextCount + ' more combination' + (nextCount === 1 ? '' : 's') + '</div>' +
        (restCount > 0 ? '<div class="dex-locked-sub">+' + restCount + ' more locked across T' + (nextT + 1) + '&ndash;T20</div>' : '');
      list.appendChild(callout);
    }

    setupDexLazyThumbs(list);
    return;
  }

  // ---- SUB-VIEW 1 / LEVEL 1: ITEM INDEX (<= 111 ITEMS) ----
  if (tierBar) tierBar.style.display = "flex";
  if (searchEl) searchEl.placeholder = "Search items or crafted weapons...";

  const availPartnersPerItem = Math.max(0, unlockedItems.length - 1);
  const visibleItems = unlockedItems.filter(it => {
    if (dexTierFilter >= 0 && it.tier !== dexTierFilter) return false;
    if (q) {
      const hay = (it.name + " " + (it.physicsType || "") + " t" + it.tier).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });

  if (visibleItems.length > 0) {
    const grid = document.createElement("div");
    grid.className = "dex-item-grid";
    visibleItems.forEach(item => {
      const cAvail = itemAvailCrafted[item.id] || 0;
      const completeAvail = availPartnersPerItem > 0 && cAvail >= availPartnersPerItem;
      const pct = availPartnersPerItem > 0 ? Math.min(100, Math.round((cAvail / availPartnersPerItem) * 100)) : 0;
      const owned = isForgeItemAvailable(item);
      const hdCls = (SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(item.id)) ? ' class="hd-item"' : '';
      const elSvg = TypeSystem.getElementSvg ? TypeSystem.getElementSvg(item.physicsType || "NEUTRAL", 13) : "";

      const card = document.createElement("button");
      card.type = "button";
      card.className = "px-box dex-item-card" + (completeAvail ? " complete" : "") + (!owned ? " unowned-item" : "");
      card.innerHTML =
        '<div class="dex-item-top">' +
          '<span class="dex-item-tier" style="color:' + getTierColor(item.tier) + ';">T' + item.tier + '</span>' +
          '<span class="dex-item-el" aria-hidden="true">' + elSvg + '</span>' +
        '</div>' +
        '<img loading="lazy"' + hdCls + ' src="' + SpriteEngine.getItemURL(item.id) + '" alt="' + item.name + '" />' +
        '<div class="dex-item-name">' + item.name + '</div>' +
        '<div class="dex-item-prog-bar"><div class="dex-item-prog-fill" style="width:' + pct + '%;"></div></div>' +
        '<div class="dex-item-prog-txt">' + (completeAvail ? '&#10003; ' : '') + cAvail + '/' + availPartnersPerItem + '</div>';

      card.addEventListener("click", () => {
        if (SFX.tap) SFX.tap();
        dexSelectedItemId = item.id;
        dexPartnerFilter = "all";
        dexSearchQuery = "";
        if (searchEl) searchEl.value = "";
        renderDex();
      });
      grid.appendChild(card);
    });
    list.appendChild(grid);
  }

  // If searching from Level 1, also show directly matching DISCOVERED weapon combos
  if (q) {
    const discMatches = [];
    Object.keys(discoveredSet).forEach(k => {
      const parts = k.split("+");
      const a = getItem(parts[0]);
      const b = getItem(parts[1]);
      if (!a || !b) return;
      const w = craftWeapon(parts[0], parts[1], null);
      const hay = ((w ? (w.name + " " + w.desc) : "") + " " + a.name + " " + b.name).toLowerCase();
      if (hay.indexOf(q) !== -1) {
        discMatches.push({ a: parts[0], b: parts[1], mt: Math.max(a.tier || 0, b.tier || 0) });
      }
    });
    discMatches.sort((x, y) => y.mt - x.mt);

    if (discMatches.length > 0) {
      const secHdr = document.createElement("div");
      secHdr.className = "section-title dex-search-sec-title";
      secHdr.innerHTML = '<span>CRAFTED MATCHES</span><span class="section-sub">' + discMatches.length + ' found</span>';
      list.appendChild(secHdr);

      const limit = dexDiscoveredPage * DEX_PAGE_SIZE;
      discMatches.slice(0, limit).forEach(m => {
        list.appendChild(buildDiscoveredComboRow(m.a, m.b));
      });
      if (discMatches.length > limit) {
        const moreWrap = document.createElement("div");
        moreWrap.className = "dex-load-more-wrap";
        const moreBtn = document.createElement("button");
        moreBtn.type = "button";
        moreBtn.className = "btn btn-ghost btn-sm dex-load-more-btn";
        moreBtn.textContent = "LOAD MORE (" + limit + " / " + discMatches.length + ")";
        moreBtn.addEventListener("click", () => {
          if (SFX.tap) SFX.tap();
          dexDiscoveredPage++;
          renderDex();
        });
        moreWrap.appendChild(moreBtn);
        list.appendChild(moreWrap);
      }
      setupDexLazyThumbs(list);
    } else if (!visibleItems.length) {
      list.innerHTML = '<div class="empty-msg">No unlocked items or crafted weapons match "' + dexSearchQuery.trim() + '".</div>';
    }
    return;
  }

  // Locked-tier teaser banner ("Unlock T# to reveal")
  if (lockedItems.length > 0 && dexTierFilter === -1) {
    const nextT = getNextLockedTier();
    const nextTierItems = nextT ? lockedItems.filter(it => it.tier === nextT).length : 0;
    const nextTierNewCombos = nextTierItems * unlockedItems.length + Math.floor((nextTierItems * (nextTierItems - 1)) / 2);
    const totalLockedCombos = Math.max(0, TOTAL_ALL_COMBOS - availTotal);
    const callout = document.createElement("div");
    callout.className = "px-box dex-locked-callout";
    callout.innerHTML =
      '<div class="dex-locked-title">&#128274; Unlock T' + nextT + ' to reveal</div>' +
      '<div class="dex-locked-sub">+' + nextTierItems + ' new items (+' + nextTierNewCombos + ' combos) in T' + nextT + ' &middot; ' + lockedItems.length + ' items (' + totalLockedCombos + ' combos) left in T' + nextT + '&ndash;T20</div>';
    list.appendChild(callout);
  }
}

function renderMasteryBadges() {
  const grid = document.getElementById("masteryGrid");
  const countEl = document.getElementById("masteryCount");
  if (!grid || !countEl) return;

  const badges = getMasteryBadgeSpecs();

  let earnedCount = 0;
  grid.innerHTML = "";
  badges.forEach(b => {
    if (b.earned) earnedCount++;
    const el = document.createElement("button");
    el.type = "button";
    el.className = "mastery-badge" + (b.earned ? " earned" : "");
    el.innerHTML =
      '<div class="mastery-title">' + (b.earned ? "&#10003; " : "") + b.title + '</div>' +
      '<div class="mastery-prog">' + b.prog + '</div>';
    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const statusTxt = b.earned ? "Unlocked! " : ("Progress: " + b.prog + " · ");
      if (typeof UIInspect !== "undefined" && UIInspect.showInfoPopover) {
        UIInspect.showInfoPopover(el, b.title, statusTxt + b.rule);
      } else {
        showToast(b.title + ": " + b.rule);
      }
    });
    grid.appendChild(el);
  });
  countEl.textContent = earnedCount + " / " + badges.length + " earned";
  if (lastMasteryEarnedCount !== null && earnedCount > lastMasteryEarnedCount) {
    lastMasteryEarnedCount = earnedCount;
    if (SFX.unlock) SFX.unlock();
  } else if (lastMasteryEarnedCount === null || earnedCount < lastMasteryEarnedCount) {
    lastMasteryEarnedCount = earnedCount;
  }
}

function renderDex() {
  document.getElementById("recCrafted").textContent = state.craftedCount;
  document.getElementById("recBestPrice").textContent = state.bestSale;
  document.getElementById("recSold").textContent = state.soldCount;
  document.getElementById("recEarned").textContent = state.totalEarned;
  renderMasteryBadges();

  const discoveredSet = getDiscoveredBaseCombosSet();
  const discoveredAllCount = Object.keys(discoveredSet).length;
  const starFound = state.discoveredStars.length;
  const starTotal = Object.keys(STAR_RECIPES).length;
  const eggFound = (state.discoveredEasterEggs || []).length;
  const eggTotal = Object.keys(EASTER_EGG_RECIPES).length;
  const blFound = (state.discoveredBlunders || []).length;
  const blTotal = Object.keys(ANTI_RECIPES).length;

  document.querySelectorAll("#dexCategoryTabs .dex-cat-tab").forEach(btn => {
    const cat = btn.getAttribute("data-dex-cat");
    const active = cat === dexCategory;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
    if (cat === "stars") btn.innerHTML = '<span class="dex-cat-lbl">ICONIC WEAPONS</span><span class="dex-cat-cnt">' + starFound + '/' + starTotal + '</span>';
    else if (cat === "all") btn.innerHTML = '<span class="dex-cat-lbl">ALL</span><span class="dex-cat-cnt">' + discoveredAllCount + '/' + TOTAL_ALL_COMBOS + '</span>';
    else if (cat === "eggs") btn.innerHTML = '<span class="dex-cat-lbl">SECRETS</span><span class="dex-cat-cnt">' + eggFound + '/' + eggTotal + '</span>';
    else if (cat === "blunders") btn.innerHTML = '<span class="dex-cat-lbl">BACKFIRES</span><span class="dex-cat-cnt">' + blFound + '/' + blTotal + '</span>';
  });

  const tierBar = document.getElementById("dexTierPills");
  const controlsEl = document.getElementById("dexAllControls");
  const searchEl = document.getElementById("dexSearch");
  const list = document.getElementById("dexList");
  if (dexLazyObserver) {
    dexLazyObserver.disconnect();
    dexLazyObserver = null;
  }
  list.innerHTML = "";

  if (dexCategory === "all") {
    renderAllCombosDex(list, tierBar, controlsEl, searchEl, discoveredSet, discoveredAllCount);
    return;
  }

  if (controlsEl) {
    controlsEl.style.display = "none";
    controlsEl.innerHTML = "";
  }
  if (searchEl) searchEl.placeholder = "Search recipes...";

  if (dexCategory === "eggs" || dexCategory === "blunders") {
    if (tierBar) tierBar.style.display = "none";
    const isEggs = dexCategory === "eggs";
    const table = isEggs ? EASTER_EGG_RECIPES : ANTI_RECIPES;
    const foundList = isEggs ? (state.discoveredEasterEggs || []) : (state.discoveredBlunders || []);
    const allKeys = Object.keys(table);
    const q = dexSearchQuery.trim().toLowerCase();
    const filtered = allKeys.filter(k => {
      const r = table[k];
      if (!q) return true;
      const found = foundList.indexOf(k) !== -1;
      const parts = k.split("+");
      const a = getItem(parts[0]);
      const b = getItem(parts[1]);
      if (found) {
        return (r.name + " " + r.desc + " " + (a ? a.name : "") + " " + (b ? b.name : "")).toLowerCase().indexOf(q) !== -1;
      }
      const aUnl = isItemTierUnlocked(a);
      const bUnl = isItemTierUnlocked(b);
      let hay = "";
      if (aUnl && bUnl) hay = a ? a.name : "";
      else if (aUnl) hay = a ? a.name : "";
      else if (bUnl) hay = b ? b.name : "";
      return hay.toLowerCase().indexOf(q) !== -1;
    });
    if (!filtered.length) {
      list.innerHTML = '<div class="empty-msg">No matching entries.</div>';
      return;
    }
    const subLine = document.createElement("div");
    subLine.className = "dex-tab-sub";
    subLine.textContent = isEggs
      ? "Hidden joke combos discovered by mixing unexpected gear."
      : "Hilarious crafting misfires that pay a workshop safety stipend.";
    list.appendChild(subLine);
    filtered.forEach(key => {
      const r = table[key];
      const parts = key.split("+");
      const itemA = getItem(parts[0]);
      const itemB = getItem(parts[1]);
      const found = foundList.indexOf(key) !== -1;
      const mt = getRecipeMaxTier(key);
      if (found) {
        const row = document.createElement("div");
        row.className = "dex-row";
        const fakeW = craftWeapon(parts[0], parts[1], null);
        row.innerHTML =
          '<img loading="lazy" class="hd-smooth" src="' + FusionRenderer.getWeaponSnapshotURL(fakeW) + '" alt="' + r.name + '" />' +
          '<div class="dex-info">' +
            '<div class="dex-name">' + r.name + '</div>' +
            '<div class="dex-meta">' + (itemA ? itemA.name : parts[0]) + ' + ' + (itemB ? itemB.name : parts[1]) + '</div>' +
            '<div class="dex-desc">' + r.desc + '</div>' +
          '</div>';
        if (fakeW) {
          row.classList.add("inspectable-row");
          row.addEventListener("click", () => openWeaponInspect(fakeW));
        }
        list.appendChild(row);
      } else {
        const badgeHtml = '<span class="dex-tier-chip" style="color:' + getTierColor(mt) + ';">Tier ' + mt + '</span>';
        list.appendChild(renderLockedRecipeRow(itemA, itemB, mt, badgeHtml));
      }
    });
    return;
  }

  if (tierBar) tierBar.style.display = "flex";

  const allKeys = Object.keys(STAR_RECIPES);

  const q = dexSearchQuery.trim().toLowerCase();
  const filtered = allKeys.filter(key => {
    const r = STAR_RECIPES[key];
    const mt = getRecipeMaxTier(key);
    if (dexTierFilter >= 0 && mt !== dexTierFilter) return false;
    if (q) {
      const found = state.discoveredStars.indexOf(key) !== -1;
      const parts = key.split("+");
      const a = getItem(parts[0]);
      const b = getItem(parts[1]);
      if (found) {
        const hay = (r.name + " " + r.desc + " " + (a ? a.name : "") + " " + (b ? b.name : "")).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      } else {
        const aUnl = isItemTierUnlocked(a);
        const bUnl = isItemTierUnlocked(b);
        let hay = "";
        if (aUnl && bUnl) hay = a ? a.name : "";
        else if (aUnl) hay = a ? a.name : "";
        else if (bUnl) hay = b ? b.name : "";
        if (hay.toLowerCase().indexOf(q) === -1) return false;
      }
    }
    return true;
  });

  filtered.sort((a, b) => {
    const da = state.discoveredStars.indexOf(a) !== -1 ? 0 : 1;
    const db = state.discoveredStars.indexOf(b) !== -1 ? 0 : 1;
    if (da !== db) return da - db;
    return getRecipeMaxTier(a) - getRecipeMaxTier(b);
  });

  if (!filtered.length) {
    list.innerHTML = '<div class="empty-msg">No Iconic Weapons match this filter.</div>';
    return;
  }

  filtered.forEach(key => {
    const r = STAR_RECIPES[key];
    const parts = key.split("+");
    const idA = parts[0];
    const idB = parts[1];
    const itemA = getItem(idA);
    const itemB = getItem(idB);
    const mt = getRecipeMaxTier(key);
    const found = state.discoveredStars.indexOf(key) !== -1;

    if (found) {
      const row = document.createElement("div");
      row.className = "dex-row inspectable-row";
      const hydrated = craftWeapon(idA, idB, null) || { key: key, items: [idA, idB], itemNames: [itemA.name, itemB.name], maxTier: mt, name: r.name, desc: r.desc, isStar: true, mutation: null, seed: hashString(key), eff: r.eff, silly: r.silly, precision: 55, speed: 55 };
      const rarity = getWeaponRarity(hydrated);
      const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(key);
      row.innerHTML =
        '<img loading="lazy" class="' + rarity.frameCls + (isHD ? ' hd-art' : '') + '" src="' + FusionRenderer.getWeaponSnapshotURL(hydrated) + '" alt="' + r.name + '" title="Tap to inspect weapon" />' +
        '<div class="dex-info">' +
          '<div class="dex-name" style="color:' + rarity.color + ';">' + r.name + ' <span class="badge ' + rarity.cls + '" style="font-size:12px;padding:2px 6px;vertical-align:middle;">' + rarity.label + '</span></div>' +
          '<div class="dex-meta">' + itemA.name + ' + ' + itemB.name + '</div>' +
          '<div class="dex-desc">' + r.desc + '</div>' +
        '</div>';
      row.addEventListener("click", () => openWeaponInspect(hydrated));
      list.appendChild(row);
    } else {
      const badgeHtml = '<span class="dex-tier-chip" style="color:' + getTierColor(mt) + ';">[T' + mt + ']</span>';
      list.appendChild(renderLockedRecipeRow(itemA, itemB, mt, badgeHtml));
    }
  });
}

/* ============================================================================
   ANIMATED WEAPON PREVIEW & DUMMY TEST -> SELL FLOW
============================================================================ */
function startWeaponPreviewLoop() {
  stopWeaponPreviewLoop();
  const canvas = document.getElementById("mWeaponCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(3, Math.max(2, (typeof window !== "undefined" && window.devicePixelRatio) ? window.devicePixelRatio : 2));
  const logical = 180;
  const bw = Math.round(logical * dpr);
  if (canvas.width !== bw || canvas.height !== bw) {
    canvas.width = bw;
    canvas.height = bw;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  previewLastDraw = 0;

  function frame(now) {
    const modalOpen = document.getElementById("weaponModal").classList.contains("open");
    const sellVisible = document.getElementById("phaseSell").style.display !== "none";
    if (!modalOpen || document.hidden) {
      previewAnimId = null;
      return;
    }
    if (!sellVisible && (!previewLastDraw || now - previewLastDraw >= 42)) {
      previewLastDraw = now;
      previewTick++;
      ctx.clearRect(0, 0, logical, logical);
      const useSmooth = !!(currentWeapon && typeof FusionRenderer !== "undefined" && ((FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(currentWeapon.key)) || (FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(currentWeapon))));
      ctx.imageSmoothingEnabled = useSmooth;
      if (useSmooth) ctx.imageSmoothingQuality = "high";
      if (currentWeapon) {
        const bob = Math.sin(previewTick * 0.12) * 3.5;
        const drawSize = 164;
        const pad = Math.round((logical - drawSize) / 2);
        FusionRenderer.drawAnimatedWeapon(ctx, currentWeapon, pad, pad + Math.round(bob), drawSize, previewTick);
      }
    }
    previewAnimId = requestAnimationFrame(frame);
  }
  previewAnimId = requestAnimationFrame(frame);
}

function stopWeaponPreviewLoop() {
  if (previewAnimId) {
    cancelAnimationFrame(previewAnimId);
    previewAnimId = null;
  }
}

function getSaturationKey(weaponOrKey, mutationId) {
  if (!weaponOrKey) return "";
  if (typeof weaponOrKey === "string") {
    return weaponOrKey + (mutationId ? "@" + mutationId : "");
  }
  const mId = mutationId || (weaponOrKey.mutation ? weaponOrKey.mutation.id : null);
  return (weaponOrKey.key || "") + (mId ? "@" + mId : "");
}

function getMarketSaturation(keyOrWeapon, mutationId) {
  const sKey = getSaturationKey(keyOrWeapon, mutationId);
  const baseKey = typeof keyOrWeapon === "string" ? keyOrWeapon : ((keyOrWeapon && keyOrWeapon.key) || "");
  const count = (state.soldRecipes && sKey && state.soldRecipes[sKey]) ? state.soldRecipes[sKey] : 0;
  let mult = 1.0;
  let label = "";
  if (count === 1) { mult = 0.72; label = "Repeat craft (-28%)"; }
  else if (count === 2) { mult = 0.48; label = "Flooded market (-52%)"; }
  else if (count >= 3) { mult = 0.28; label = "Scrap value (-72%)"; }
  const baseCount = (state.soldBaseCounts && baseKey && state.soldBaseCounts[baseKey]) ? state.soldBaseCounts[baseKey] : 0;
  if (baseCount >= 2) {
    mult *= Math.max(0.60, 1 - (baseCount - 1) * 0.12);
    if (!label) label = "Familiar recipe";
  }
  return { count: count, mult: +mult.toFixed(3), label: label };
}

function renderRack() {
  const capLabel = document.getElementById("rackCapLabel");
  if (capLabel) capLabel.textContent = state.rack.length + " / " + state.rackCapacity;

  const fuseBtn = document.getElementById("arsenalFuseBtn");
  if (fuseBtn) {
    if (state.fusionUnlocked) {
      fuseBtn.innerHTML = "&#9879; FUSE WEAPONS";
      fuseBtn.className = "btn btn-cyan btn-sm btn-inline arsenal-fuse-btn is-unlocked";
    } else {
      fuseBtn.innerHTML = "&#128274; FUSE &middot; T14";
      fuseBtn.className = "btn btn-ghost btn-sm btn-inline arsenal-fuse-btn is-locked";
    }
  }

  const gearStrip = document.getElementById("rackGearStrip");
  if (gearStrip) {
    gearStrip.innerHTML =
      '<div class="gear-counts">' +
        '<span class="gear-chip gear-chip-sh">&#128737;&#xFE0E; <strong>' + state.shields + '/' + BattleSystem.MAX_SHIELDS + '</strong> Shields</span>' +
        '<span class="gear-chip gear-chip-hint">Tap weapon to load Kits</span>' +
      '</div>' +
      '<div class="rack-gear-btns">' +
        '<button type="button" class="btn btn-ghost btn-sm btn-inline" id="rackToShopBtn">SHOP GEAR</button>' +
      '</div>';
    const rts = document.getElementById("rackToShopBtn");
    if (rts) rts.addEventListener("click", openShopGearTab);
  }

  const listEl = document.getElementById("arsenalCardsList");
  if (!listEl) return;
  listEl.innerHTML = "";
  const rackWeapons = state.rack.map(hydrateRackWeapon).filter(Boolean);

  if (rackWeapons.length && (!selectedFighterUid || !rackWeapons.some(w => w.uid === selectedFighterUid))) {
    selectedFighterUid = rackWeapons[0].uid;
  }

  if (!rackWeapons.length) {
    selectedFighterUid = null;
    const emptyBox = document.createElement("div");
    emptyBox.className = "px-box arsenal-empty-card";
    emptyBox.innerHTML =
      '<span>No weapons in Arsenal yet.</span>' +
      '<button type="button" class="btn btn-gold btn-sm" id="spotGoForgeBtn">FORGE</button>';
    listEl.appendChild(emptyBox);
    const gf = document.getElementById("spotGoForgeBtn");
    if (gf) gf.addEventListener("click", () => switchTab("forge"));
  } else {
    rackWeapons.forEach(fighter => {
      if (FusionRenderer.preloadWeapon) FusionRenderer.preloadWeapon(fighter);
      const entry = getRackEntry(fighter.uid);
      const isEq = fighter.uid === selectedFighterUid;
      const bt = BattleSystem.getWeaponBattleType(fighter);
      const rarity = getWeaponRarity(fighter);
      const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(fighter.key);
      const isHDSmooth = !isHD && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(fighter);
      const streak = BattleSystem.getStreakChallenge(fighter.wins);
      const pwr = BattleSystem.getWeaponCombatPower(fighter);
      const fDef = typeof fighter.defense === "number" ? fighter.defense : 50;
      const fHp = BattleSystem.getWeaponMaxHp ? BattleSystem.getWeaponMaxHp(fighter) : 200;
      const fSpd = typeof fighter.speed === "number" ? Math.round(fighter.speed) : 50;
      const fPrec = (typeof TypeSystem !== "undefined" && TypeSystem.precisionBand)
        ? TypeSystem.precisionBand(typeof fighter.precision === "number" ? fighter.precision : 48)
        : { label: "NORM", cls: "prec-std" };
      const fCritShort = fPrec.label === "NORMAL" ? "NORM" : fPrec.label;
      const mutObj = (fighter.mutation && typeof getMutation === "function") ? getMutation(fighter.mutation) : null;
      const mutChipHtml = (mutObj && (fighter.mutationCharges || 0) > 0)
        ? ('<span class="arsenal-mut-chip">' + (mutObj.prefix || mutObj.name).toUpperCase() + ' &times;' + fighter.mutationCharges + '</span>')
        : '';
      const fUnsellable = isUnsellableWeapon(fighter);
      const estOffer = fUnsellable ? 0 : Math.min(Math.floor((fighter.paidCraftCost || fighter.craftCost || 0) * 0.50), Math.max(1, Math.round((fighter.baseValue || 0) * streak.resaleMult * getMarketSaturation(fighter).mult)));

      const fKits = ensureEntryKits(entry);
      const vetTagHtml = fighter.isVeteranFusion
        ? '<span class="badge badge-vet">★ VET FUSION</span>'
        : (fighter.isVeteran ? '<span class="badge badge-vet">★ VET</span>' : '');
      const kitSummaryHtml = !fighter.isSecretOneShot
        ? ('<div class="arsenal-kit-row">' +
            '<span class="arsenal-kit-pills">' +
              '<span>&#128737;' + fKits.brace + '</span>' +
              '<span>&#10022;' + fKits.parry + '</span>' +
              '<span>&#9889;' + fKits.counter + '</span>' +
            '</span>' +
            '<button type="button" class="btn btn-ghost btn-sm arsenal-kits-btn" data-act="inspect">+ KITS</button>' +
          '</div>')
        : '';

      const card = document.createElement("div");
      card.className = "px-box arsenal-card" + (isEq ? " is-equipped" : "");
      card.innerHTML =
        '<div class="arsenal-card-top">' +
          '<button type="button" class="arsenal-thumb-btn" data-act="inspect" aria-label="Inspect ' + fighter.name + '">' +
            '<img class="spot-img ' + rarity.frameCls + (isHD ? ' hd-art' : (isHDSmooth ? ' hd-smooth' : '')) + '" src="' + FusionRenderer.getWeaponSnapshotURL(fighter) + '" alt="' + fighter.name + '" />' +
            '<span class="inspect-pip" aria-hidden="true">&#128269;</span>' +
          '</button>' +
          '<div class="arsenal-card-info">' +
            '<div class="arsenal-name-row">' +
              '<span class="arsenal-name-left">' +
                '<span class="badge badge-tier arsenal-tier-chip">T' + Math.max(0, Math.min(20, typeof fighter.maxTier === "number" ? fighter.maxTier : 1)) + '</span>' +
                '<span class="rack-name" style="color:' + rarity.color + ';">' + (fighter.isStar ? '&#9733; ' : '') + fighter.name + '</span>' +
                (fighter.wins > 0 ? '<span class="win-chip">' + fighter.wins + 'W</span>' : '') +
              '</span>' +
              (isEq ? '<span class="badge badge-star eq-pill">EQUIPPED</span>' : '') +
            '</div>' +
            '<div class="arsenal-stat-strip">' +
              '<div class="arsenal-sbox pwr"><span class="slbl">PWR</span><span class="sval">' + pwr + '</span></div>' +
              '<div class="arsenal-sbox hp"><span class="slbl">HP</span><span class="sval">' + fHp + '</span></div>' +
              '<div class="arsenal-sbox def"><span class="slbl">DEF</span><span class="sval">' + fDef + '</span></div>' +
              '<div class="arsenal-sbox spd"><span class="slbl">SPD</span><span class="sval">' + fSpd + '</span></div>' +
              '<div class="arsenal-sbox crit"><span class="slbl">CRIT</span><span class="sval">' + fCritShort + '</span></div>' +
            '</div>' +
            '<div class="rack-tags">' +
              TypeSystem.renderElementPill(bt, false) +
              (fighter.secondaryType ? TypeSystem.renderElementPill(fighter.secondaryType, true) : '') +
              vetTagHtml +
              renderTraitsHtml(fighter.traits) +
              mutChipHtml +
              (fighter.insured ? '<span class="shield-chip">SHIELD</span>' : '') +
              (fighter.fusionDepth >= 1 ? ('<span class="badge badge-gen' + (fighter.fusionDepth >= 2 ? ' apex' : '') + '">G' + fighter.fusionDepth + '</span>') : '') +
            '</div>' +
            kitSummaryHtml +
          '</div>' +
        '</div>' +
        '<div class="arsenal-card-actions">' +
          (isEq
            ? '<button type="button" class="btn btn-red btn-sm" data-act="arena">BATTLE</button>'
            : '<button type="button" class="btn btn-gold btn-sm" data-act="equip">EQUIP</button>') +
          (!fighter.isSecretOneShot
            ? '<button type="button" class="btn btn-cyan btn-sm" data-act="mutate">MUTATE</button>'
            : '') +
          ((!fighter.isSecretOneShot && !fighter.insured && state.shields > 0)
            ? '<button type="button" class="btn btn-green btn-sm" data-act="shield">SHIELD</button>'
            : '<button type="button" class="btn btn-ghost btn-sm" data-act="dummy">DUMMY</button>') +
          '<button type="button" class="btn btn-ghost btn-sm ' + (fUnsellable ? 'act-scrap' : 'act-sell') + '" data-act="sell">' + (fUnsellable ? 'SCRAP' : ('SELL ~&#9733;' + estOffer)) + '</button>' +
        '</div>';

      if (FusionRenderer.preloadWeapon) {
        FusionRenderer.preloadWeapon(fighter, () => {
          const im = card.querySelector(".spot-img");
          if (im) im.src = FusionRenderer.getWeaponSnapshotURL(fighter);
        });
      }
      card.querySelectorAll('[data-act="inspect"]').forEach((el) => {
        el.addEventListener("click", () => openWeaponInspect(fighter));
      });
      const eqBtn = card.querySelector('[data-act="equip"]');
      if (eqBtn) {
        eqBtn.addEventListener("click", () => {
          SFX.slot();
          selectedFighterUid = fighter.uid;
          renderRack();
          renderBattleScreen();
        });
      }
      const arBtn = card.querySelector('[data-act="arena"]');
      if (arBtn) {
        arBtn.addEventListener("click", () => switchTab("arena"));
      }
      const mutBtn = card.querySelector('[data-act="mutate"]');
      if (mutBtn) {
        mutBtn.addEventListener("click", () => openWeaponMutationModal(fighter.uid));
      }
      const dBtn = card.querySelector('[data-act="dummy"]');
      if (dBtn) {
        dBtn.addEventListener("click", () => openWeaponModal(fighter, { isNew: false, startOnSell: false }));
      }
      const shBtn = card.querySelector('[data-act="shield"]');
      if (shBtn && entry && !fighter.insured) {
        shBtn.addEventListener("click", () => {
          if (state.shields <= 0) return;
          state.shields--;
          entry.insured = true;
          saveState();
          if (SFX.tapeAttach) SFX.tapeAttach(); else SFX.shieldSave();
          showToast("Shield attached!");
          renderHUD();
          renderRack();
          renderBattleScreen();
        });
      }
      card.querySelector('[data-act="sell"]').addEventListener("click", () => {
        if (fUnsellable) {
          scrapRackWeapon(fighter, "Scrapped free starter (slot freed)");
          return;
        }
        openWeaponModal(fighter, { isNew: false, startOnSell: true });
      });
      listEl.appendChild(card);
    });
  }

  // Locked Next-Slot Card
  if (state.rackCapacity < BattleSystem.MAX_RACK_SLOTS) {
    const nextNum = state.rackCapacity + 1;
    const nextCost = BattleSystem.RACK_SLOT_COSTS[state.rackCapacity - BattleSystem.BASE_RACK_SLOTS];
    const canBuy = state.coins >= nextCost;
    const lockedCard = document.createElement("button");
    lockedCard.type = "button";
    lockedCard.className = "arsenal-locked-slot" + (canBuy ? " can-buy" : "");
    lockedCard.innerHTML =
      '<span class="locked-slot-label">&#128274; SLOT #' + nextNum + '</span>' +
      '<span class="locked-slot-price">' + (canBuy ? 'BUY ' : '') + '&#9733;' + nextCost + '</span>';
    lockedCard.addEventListener("click", () => {
      if (state.coins >= nextCost && state.rackCapacity < BattleSystem.MAX_RACK_SLOTS) {
        state.coins -= nextCost;
        state.rackCapacity++;
        saveState();
        playTierUpAudio();
        showToast("Unlocked Slot #" + state.rackCapacity + "!");
        renderHUD();
        renderSlots();
        renderRack();
        renderSupplyShop();
      } else {
        openShopGearTab();
        showToast("Need ★" + nextCost + " for Slot #" + nextNum);
      }
    });
    listEl.appendChild(lockedCard);
  }
}

function renderHallOfFame() {
  const statsRow = document.getElementById("hofStatsRow");
  if (statsRow) {
    const total = state.battlesWon + state.battlesLost;
    const rate = total > 0 ? Math.round((state.battlesWon / total) * 100) + "%" : "--";
    const upsetTxt = state.biggestUpsetLabel ? state.biggestUpsetLabel.replace(" UPSET!", "") : (state.underdogWins > 0 ? (state.underdogWins + " UPSETS") : "--");
    statsRow.innerHTML =
      '<div class="record-box"><div class="record-val">' + state.battlesWon + '</div><div class="record-lbl">Wins</div></div>' +
      '<div class="record-box"><div class="record-val">' + state.bestStreak + '</div><div class="record-lbl">Best Streak</div></div>' +
      '<div class="record-box"><div class="record-val">' + upsetTxt + '</div><div class="record-lbl">Top Upset</div></div>' +
      '<div class="record-box"><div class="record-val">' + rate + '</div><div class="record-lbl">Win Rate</div></div>';
  }

  const list = document.getElementById("hofList");
  if (!list) return;
  list.innerHTML = "";
  if (!state.hallOfFame.length) {
    list.innerHTML = '<div class="empty-msg">Win a battle in the Arena to enshrine your first Legend!</div>';
    return;
  }

  state.hallOfFame.forEach((h, idx) => {
    const fakeW = (h.kind === "fused" && Array.isArray(h.parents) && typeof hydrateWeaponSpec === "function")
      ? hydrateWeaponSpec(h)
      : (craftWeapon(h.items[0], h.items[1], h.mutationId || null) || { key: h.key, items: h.items, name: h.name, isStar: false, mutation: null, eff: 50, silly: 50 });
    const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(h.key);
    const isHDSmooth = !isHD && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(fakeW);
    const fateTxt = h.fate === "SOLD" ? ("SOLD &#9733;" + (h.soldPrice || 0)) : (h.fate === "SHATTERED" ? "FELL IN GLORY" : (h.fate === "FUSED" ? "FUSED" : (h.fate === "SCRAPPED" ? "SCRAPPED" : "ACTIVE")));
    const card = document.createElement("div");
    card.className = "hof-card";
    card.innerHTML =
      '<div class="hof-rank">#' + (idx + 1) + '</div>' +
      '<img' + (isHD ? ' class="hd-art"' : (isHDSmooth ? ' class="hd-smooth"' : '')) + ' src="' + FusionRenderer.getWeaponSnapshotURL(fakeW) + '" alt="' + h.name + '" />' +
      '<div class="hof-info">' +
        '<div class="hof-name">' + h.name + '</div>' +
        '<div class="hof-meta">' + (TypeSystem.renderElementPill ? TypeSystem.renderElementPill(h.battleType, false) : ('<span class="btype-pill btype-' + h.battleType + '">' + h.battleType + '</span>')) + ' &bull; ' + h.wins + ' WIN' + (h.wins === 1 ? '' : 'S') + '</div>' +
      '</div>' +
      '<span class="fate-pill fate-' + (h.fate || 'ACTIVE') + '">' + fateTxt + '</span>';
    card.classList.add("inspectable-row");
    card.addEventListener("click", () => openWeaponInspect(fakeW, { hofMeta: { wins: h.wins, fate: h.fate, soldPrice: h.soldPrice, upsetWin: (typeof h.bestUpsetOdds === "number" && h.bestUpsetOdds < 40) } }));
    list.appendChild(card);
  });
}

function ensureRivals() {
  activeRivals = ensureTierRivals(getArenaTier());
}

function renderEquippedFighterBar() {
  // Rendered dynamically inside UIArena.renderArenaLayoutA() with live matchup pill.
}

function openFighterPickerModal(onPicked) {
  const modal = document.getElementById("fighterPickerModal");
  const list = document.getElementById("fighterPickerList");
  if (!modal || !list) return;
  const rackWeapons = state.rack.map(hydrateRackWeapon).filter(Boolean);
  list.innerHTML = "";
  rackWeapons.forEach(w => {
    const bt = BattleSystem.getWeaponBattleType(w);
    const rarity = getWeaponRarity(w);
    const pwr = BattleSystem.getWeaponCombatPower(w);
    const isSel = w.uid === selectedFighterUid;
    const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(w.key);
    const isHDSmooth = !isHD && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(w);
    const row = document.createElement("div");
    row.className = "fp-row" + (isSel ? " selected" : "");
    row.innerHTML =
      '<button type="button" class="fp-inspect-btn" aria-label="Inspect ' + w.name + '">' +
        '<img class="fp-thumb ' + rarity.frameCls + (isHD ? ' hd-art' : (isHDSmooth ? ' hd-smooth' : '')) + '" src="' + FusionRenderer.getWeaponSnapshotURL(w) + '" alt="' + w.name + '" />' +
        '<span class="inspect-pip" aria-hidden="true">&#128269;</span>' +
      '</button>' +
      '<button type="button" class="fp-select-btn" aria-label="Equip ' + w.name + '">' +
        '<span class="fp-info">' +
          '<span class="fp-name" style="color:' + rarity.color + ';">' + w.name + '</span>' +
          '<span class="fp-meta">' +
            TypeSystem.renderElementPill(bt, true) +
            '<span>PWR ' + pwr + '</span>' +
            (w.wins > 0 ? '<span class="win-chip">' + w.wins + 'W</span>' : '') +
            (w.insured ? '<span class="shield-chip">SHIELD</span>' : '') +
          '</span>' +
        '</span>' +
        '<span class="fp-equip-tag ' + (isSel ? 'is-active' : '') + '">' + (isSel ? '&#10003;' : 'EQUIP') + '</span>' +
      '</button>';
    row.querySelector(".fp-inspect-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      openWeaponInspect(w);
    });
    row.querySelector(".fp-select-btn").addEventListener("click", () => {
      SFX.slot();
      selectedFighterUid = w.uid;
      closeFighterPickerModal(true);
      renderBattleScreen();
      renderRack();
      if (typeof onPicked === "function") onPicked();
    });
    list.appendChild(row);
  });
  if (SFX.open) SFX.open(); else SFX.tap();
  modal.classList.add("open");
  syncModalBodyClass();
}

function closeFighterPickerModal(silent) {
  const modal = document.getElementById("fighterPickerModal");
  if (!modal || !modal.classList.contains("open")) return;
  if (!silent) { if (SFX.close) SFX.close(); else SFX.tap(); }
  closeModalEl(modal);
  syncPlayerAvatarUI();
  syncModalBodyClass();
}

function openPreBattleModal(rv) {
  if (!rv) return;
  const fighter = selectedFighterUid ? getRackWeaponByUid(selectedFighterUid) : null;
  if (!fighter) {
    if (SFX.denied) SFX.denied();
    showToast("Forge a weapon first to battle!");
    return;
  }
  pendingPreBattleRival = rv;
  renderPreBattleModal();
  if (SFX.open) SFX.open(); else SFX.tap();
  const m = document.getElementById("preBattleModal");
  if (m) m.classList.add("open");
  syncModalBodyClass();
  syncModalCoinPills(0, { instant: true });
}

function closePreBattleModal(silent) {
  const m = document.getElementById("preBattleModal");
  if (!m || !m.classList.contains("open")) return;
  if (!silent) { if (SFX.close) SFX.close(); else SFX.tap(); }
  closeModalEl(m);
  pendingPreBattleRival = null;
  syncModalBodyClass();
}

function renderPreBattleModal() {
  const rv = pendingPreBattleRival;
  if (!rv) return;
  const fighter = selectedFighterUid ? getRackWeaponByUid(selectedFighterUid) : null;
  if (!fighter) { closePreBattleModal(true); return; }

  const wMode = state.wagerMode || "low";
  const wagerOpts = {
    rookieFarmStreak: state.rookieFarmStreak || 0,
    rookieFresh: isRookieFreshComeback(rv.tierCap)
  };
  const ws = BattleSystem.computeWagerSpec(fighter, rv, state.coins, wMode, wagerOpts);
  const matchup = BattleSystem.estimateMatchup(fighter, rv);

  const tierTag = document.getElementById("pbTierTag");
  if (tierTag) { tierTag.textContent = rv.tierLabel; tierTag.className = "rival-tier-tag " + rv.tierCls; }
  const rNameEl = document.getElementById("pbRivalName");
  if (rNameEl) rNameEl.textContent = rv.name;

  // Player side
  const pRarity = getWeaponRarity(fighter);
  const pIsHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(fighter.key);
  const pIsHDSmooth = !pIsHD && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(fighter);
  const pImg = document.getElementById("pbPlayerImg");
  if (pImg) {
    pImg.src = FusionRenderer.getWeaponSnapshotURL(fighter);
    pImg.className = "pb-weapon-img " + pRarity.frameCls + (pIsHD ? " hd-art" : (pIsHDSmooth ? " hd-smooth" : ""));
  }
  const pName = document.getElementById("pbPlayerName");
  if (pName) { pName.textContent = fighter.name; pName.style.color = pRarity.color; }
  const pType = document.getElementById("pbPlayerType");
  if (pType) {
    pType.innerHTML = (TypeSystem.getElementSvg ? (TypeSystem.getElementSvg(matchup.pType, 12) + ' ') : '') + '<span>' + matchup.pType + '</span>';
    pType.className = "btype-pill btype-" + matchup.pType;
  }
  const pPwr = document.getElementById("pbPlayerPwr");
  if (pPwr) pPwr.textContent = "PWR " + BattleSystem.getWeaponCombatPower(fighter);
  const swBtn = document.getElementById("pbSwitchFighterBtn");
  if (swBtn) swBtn.style.display = state.rack.length > 1 ? "inline-flex" : "none";

  // Rival side
  const rRarity = getWeaponRarity(rv.weapon);
  const rIsHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(rv.weapon.key);
  const rIsHDSmooth = !rIsHD && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(rv.weapon.key);
  const rImg = document.getElementById("pbRivalImg");
  if (rImg) {
    rImg.src = FusionRenderer.getWeaponSnapshotURL(rv.weapon);
    rImg.className = "pb-weapon-img " + rRarity.frameCls + (rIsHD ? " hd-art" : (rIsHDSmooth ? " hd-smooth" : ""));
  }
  const rwName = document.getElementById("pbRivalWeaponName");
  if (rwName) { rwName.textContent = (rv.weapon.isStar ? "★ " : "") + rv.weapon.name; rwName.style.color = rRarity.color; }
  const rType = document.getElementById("pbRivalType");
  if (rType) {
    rType.innerHTML = (TypeSystem.getElementSvg ? (TypeSystem.getElementSvg(matchup.rType, 12) + ' ') : '') + '<span>' + matchup.rType + '</span>';
    rType.className = "btype-pill btype-" + matchup.rType;
  }
  const rPwr = document.getElementById("pbRivalPwr");
  if (rPwr) rPwr.textContent = "PWR " + BattleSystem.getWeaponCombatPower(rv.weapon);

  // Matchup center
  const edgeEl = document.getElementById("pbEdgeBadge");
  if (edgeEl) {
    const multTxt = matchup.pMatch.mult.toFixed(2).replace(/\.00$/, ".0").replace(/(\.\d)0$/, "$1") + "x";
    edgeEl.textContent = matchup.pMatch.cls === "super" ? (multTxt + " EDGE") : (matchup.pMatch.cls === "weak" ? (multTxt + " WEAK") : "1.0x");
    edgeEl.className = "badge pb-edge-badge match-badge-" + matchup.pMatch.cls;
  }
  const oddsEl = document.getElementById("pbOddsLabel");
  if (oddsEl) {
    const bandCls = ws.band === "longshot" ? "bad" : (ws.band === "underdog" ? "warn" : (ws.band === "even" ? "even" : "good"));
    oddsEl.textContent = ws.bandLabel;
    oddsEl.className = "pb-odds-label " + bandCls;
  }

  // Wager buttons with exact live coin stakes!
  const modes = [
    { id: "low", lbl: rv.tierId === "rookie" ? "NO BET" : "SAFE" },
    { id: "mid", lbl: "STANDARD" },
    { id: "high", lbl: "BOLD" },
    { id: "max", lbl: "MAX" }
  ];
  document.querySelectorAll("#pbWagerBar .wager-pill").forEach(btn => {
    const mId = btn.getAttribute("data-wager");
    const spec = BattleSystem.computeWagerSpec(fighter, rv, state.coins, mId, wagerOpts);
    const meta = modes.find(x => x.id === mId) || { lbl: mId.toUpperCase() };
    btn.classList.toggle("active", mId === wMode);
    btn.classList.toggle("unaffordable", !spec.affordable);
    const stakeTxt = spec.wagerAmount > 0 ? ("★" + spec.wagerAmount) : "FREE";
    btn.innerHTML = '<span>' + meta.lbl + '</span><small>' + stakeTxt + '</small>';
  });

  const sumEl = document.getElementById("pbWagerSummary");
  if (sumEl) {
    if (!ws.affordable) {
      sumEl.innerHTML = '<span style="color:var(--red);">NEED &#9733;' + ws.wagerAmount + '</span>';
    } else if (ws.wagerAmount > 0) {
      sumEl.innerHTML = '&#9733;' + ws.wagerAmount + ' &rarr; <strong style="color:var(--green);">+&#9733;' + ws.totalWinGain + '</strong>';
    } else {
      sumEl.innerHTML = 'FREE &rarr; <strong style="color:var(--green);">+&#9733;' + ws.totalWinGain + '</strong>';
    }
  }
  const bdgEl = document.getElementById("pbWagerBadges");
  if (bdgEl) {
    const tags = [];
    if (ws.wagerAmount > 0) {
      tags.push('<span class="pb-mini-tag mult">BET BONUS ' + ws.wagerMult.toFixed(2).replace(/\.00$/, "") + 'x</span>');
    }
    if (rv.noShatter) {
      tags.push('<span class="pb-mini-tag safe">&#128737; SAFE</span>');
    }
    if (rv.isGateBoss && rv.unlocksTier) {
      tags.push('<span class="pb-mini-tag unlock">&#128275; T' + rv.unlocksTier + '</span>');
    } else if (rv.tierId === "rookie" && ws.rookieDecayed) {
      tags.push('<span class="pb-mini-tag warn">-' + ws.rookieDecayPct + '%</span>');
    }
    bdgEl.innerHTML = tags.join("");
  }

  // Shield & tactical gear prep
  const shBtn = document.getElementById("pbShieldToggleBtn");
  if (shBtn) {
    if (fighter.isSecretOneShot) {
      shBtn.textContent = "1-FIGHT";
      shBtn.className = "btn btn-ghost btn-sm pb-shield-btn";
      shBtn.disabled = true;
    } else if (rv.noShatter) {
      shBtn.innerHTML = "&#128737; SAFE";
      shBtn.className = "btn btn-ghost btn-sm pb-shield-btn";
      shBtn.disabled = true;
    } else if (fighter.insured) {
      shBtn.textContent = "SHIELDED ✓";
      shBtn.className = "btn btn-green btn-sm pb-shield-btn";
      shBtn.disabled = true;
    } else if (state.shields > 0) {
      shBtn.textContent = "SHIELD (" + state.shields + ")";
      shBtn.className = "btn btn-cyan btn-sm pb-shield-btn";
      shBtn.disabled = false;
    } else {
      shBtn.textContent = "NO SHIELD";
      shBtn.className = "btn btn-ghost btn-sm pb-shield-btn";
      shBtn.disabled = true;
    }
  }
  const gearEl = document.getElementById("pbGearReadout");
  if (gearEl) {
    const fEntry = getRackEntry(fighter.uid);
    const fk = ensureEntryKits(fEntry);
    gearEl.innerHTML = "&#128737; " + fk.brace + " &middot; &#10022; " + fk.parry + " &middot; &#9889; " + fk.counter;
  }

  // Primary FIGHT CTA
  const fightBtn = document.getElementById("pbFightBtn");
  if (fightBtn) {
    fightBtn.disabled = !ws.affordable;
    if (!ws.affordable) {
      fightBtn.textContent = "NEED ★" + ws.wagerAmount;
      fightBtn.className = "btn btn-ghost btn-cta";
    } else if (ws.wagerAmount > 0) {
      fightBtn.textContent = "FIGHT · ★" + ws.wagerAmount + " WAGER";
      fightBtn.className = "btn btn-red btn-cta";
    } else {
      fightBtn.textContent = "FIGHT!";
      fightBtn.className = "btn btn-red btn-cta";
    }
  }
}

function renderBattleScreen() {
  ensureRivals();
  const arenaTier = getArenaTier();
  const maxT = getMaxUnlockedTier();
  const fighter = selectedFighterUid ? getRackWeaponByUid(selectedFighterUid) : null;
  const rackWeapons = state.rack.map(hydrateRackWeapon).filter(Boolean);
  const rCost = BattleSystem.getRerollCost ? BattleSystem.getRerollCost(arenaTier) : BattleSystem.REROLL_COST;

  if (typeof UIArena !== "undefined" && UIArena.renderArenaLayoutA) {
    UIArena.renderArenaLayoutA({
      arenaTier: arenaTier,
      maxTier: maxT,
      tierInfo: getTierInfo(arenaTier),
      rivals: activeRivals,
      fighter: fighter,
      rackWeapons: rackWeapons,
      rerollCost: rCost,
      reducedMotion: isReducedMotionNow(),
      getRarity: getWeaponRarity,
      getLockStatus: getRivalLockStatus,
      getWagerSpec: (f, rv) => BattleSystem.computeWagerSpec(f, rv, state.coins, "low", {
        rookieFarmStreak: state.rookieFarmStreak || 0,
        rookieFresh: isRookieFreshComeback(rv.tierCap)
      }),
      onFocusChange: (_idx, opts) => {
        if (SFX.nav) SFX.nav(); else SFX.tap();
        if (!opts || !opts.inPlace) {
          renderBattleScreen();
        }
      },
      onInspectWeapon: (w) => openWeaponInspect(w),
      onInspectRivalWeapon: (rv) => openWeaponInspect(rv.weapon, { maskUndiscoveredStar: true }),
      onSwitchFighter: () => openFighterPickerModal(),
      onOpenArsenal: () => switchTab("arsenal"),
      onGoForge: () => switchTab("forge"),
      onEquipWeapon: (uid) => {
        SFX.slot();
        selectedFighterUid = uid;
        renderBattleScreen();
        renderRack();
      },
      onForgeElement: (elId) => jumpToForgeElement(elId),
      onMutateFighter: (uid) => openWeaponMutationModal(uid),
      onChallengeRival: (rv) => openPreBattleModal(rv)
    });
  }
}

function beginBattle(fighter, rival, resumeState, wagerSpecArg) {
  if (!fighter || !rival) return;
  const wagerOpts = {
    rookieFarmStreak: state.rookieFarmStreak || 0,
    rookieFresh: isRookieFreshComeback(rival.tierCap)
  };
  const ws = wagerSpecArg || BattleSystem.computeWagerSpec(fighter, rival, state.coins, state.wagerMode || "low", wagerOpts);
  const wager = resumeState ? (resumeState.wagerEscrowed || 0) : ws.wagerAmount;
  if (!resumeState) {
    if (typeof rival.ladderStage === "number" && rival.ladderTier === getMaxUnlockedTier()) {
      const lock = getRivalLockStatus(rival);
      if (!lock.unlocked) {
        if (SFX.denied) SFX.denied();
        showToast(lock.reasons[0] || "Beat the previous rival first");
        return;
      }
    }
    if (wager > 0 && state.coins < wager) {
      if (SFX.denied) SFX.denied();
      showToast("Need " + wager + " coins for that wager");
      return;
    }
    if (wager > 0) {
      state.coins -= wager;
      renderHUD();
    }
    state.pendingBattle = {
      fighterUid: fighter.uid,
      rival: rival,
      wagerEscrowed: wager,
      wagerBand: ws.band,
      wagerProfit: ws.wagerProfit,
      scaledBaseReward: ws.scaledBaseReward,
      playerHp: BattleSystem.getWeaponMaxHp(fighter),
      rivalHp: rival.maxHp || 100,
      playerGauge: 35,
      rivalGauge: 20,
      braceUsesLeft: (rival.isGateBoss || rival.isRoamingBoss || rival.tierId === "boss") ? 4 : 3,
      parryUsesLeft: (rival.isGateBoss || rival.isRoamingBoss || rival.tierId === "boss") ? 3 : 2,
      counterUsesLeft: 2,
      bossMutUsed: false,
      discoBonusActive: false,
      startedAt: Date.now()
    };
    saveState();
  }
  const rvLadderTier = (rival && rival.ladderTier) || getArenaTier();
  const rvStageCount = BattleSystem.getStageCountForTier ? BattleSystem.getStageCountForTier(rvLadderTier) : activeRivals.length;
  const ladderClearedBefore = getTierLadderCleared(rvLadderTier);
  const nextStageRv = (typeof rival.ladderStage === "number" && rival.ladderStage < rvStageCount - 1)
    ? activeRivals.find(r => r.ladderStage === rival.ladderStage + 1)
    : null;
  const nextStageLabel = nextStageRv
    ? ((nextStageRv.isGateBoss || nextStageRv.isRoamingBoss || nextStageRv.isThemedRival) ? nextStageRv.name.toUpperCase() : nextStageRv.tierLabel)
    : "";
  let nextStageUnlocked = false;
  if (nextStageRv) {
    const discoveriesNow = state.discoveredStars.length + (state.discoveredEasterEggs || []).length;
    const paidOwnedNow = state.unlocked.filter(id => { const it = getItem(id); return it && it.cost > 0; }).length;
    nextStageUnlocked = BattleSystem.evaluateRivalLock(nextStageRv, {
      ladderCleared: Math.max(ladderClearedBefore, rival.ladderStage + 1),
      craftedCount: state.craftedCount || 0,
      discoveries: discoveriesNow,
      paidOwnedCount: paidOwnedNow
    }).unlocked;
  }
  if (SFX.open) SFX.open();
  if (SaveManager.requestPersistentStorage) SaveManager.requestPersistentStorage();
  const fighterRackEntry = getRackEntry(fighter.uid);
  const fighterKits = ensureEntryKits(fighterRackEntry);
  BattleSystem.startBattle(fighter, rival, onBattleComplete, {
    resumeState: resumeState || null,
    firstBattle: (state.battlesWon === 0 && state.battlesLost === 0),
    playerAvatarConfig: state.avatarConfig || null,
    ladderClearedBefore: ladderClearedBefore,
    nextStageLabel: nextStageLabel,
    nextStageUnlocked: nextStageUnlocked,
    wagerMode: state.wagerMode || "low",
    wagerAmount: wager,
    wagerOpts: wagerOpts,
    playerCoins: state.coins,
    braceStock: fighterKits.brace,
    parryStock: fighterKits.parry,
    counterStock: fighterKits.counter,
    getStock: () => {
      const ek = ensureEntryKits(getRackEntry(fighter.uid));
      return { brace: ek.brace, parry: ek.parry, counter: ek.counter };
    },
    onTacticalSpent: (kind) => {
      const eNow = getRackEntry(fighter.uid);
      if (eNow) {
        const ek = ensureEntryKits(eNow);
        if (kind === "brace") ek.brace = Math.max(0, ek.brace - 1);
        else if (kind === "parry") ek.parry = Math.max(0, ek.parry - 1);
        else if (kind === "counter") ek.counter = Math.max(0, ek.counter - 1);
      }
      dirtyTabs.arsenal = true;
      dirtyTabs.shop = true;
      scheduleCheckpointSave();
    },
    onTurnCheckpoint: (snap) => {
      if (snap) {
        state.pendingBattle = snap;
        scheduleCheckpointSave();
      }
    },
    onMutationSpent: (uid, chargesLeft) => {
      const entry = getRackEntry(uid);
      if (entry) {
        entry.mutationCharges = chargesLeft;
        dirtyTabs.arsenal = true;
        dirtyTabs.arena = true;
        scheduleCheckpointSave();
      }
    }
  });
}

function rollBuyerState(unlockedMutsOrTiers, forcedCravingId) {
  const picked = CUSTOMERS.slice().sort(() => Math.random() - 0.5).slice(0, 3);
  let cravingId;
  if (typeof forcedCravingId !== "undefined") {
    cravingId = forcedCravingId;
  } else {
    const craving = rollCustomerCraving(unlockedMutsOrTiers);
    cravingId = craving ? craving.id : null;
  }
  return {
    buyerIds: picked.map(c => c.id),
    buyerIndex: 0,
    buyerJitters: picked.map(() => +(0.93 + Math.random() * 0.14).toFixed(4)),
    cravingId: cravingId
  };
}

function hydrateBuyerState(entry) {
  let needsSave = false;
  const mutList = state.unlockedMutations || ["fizzy"];
  if (!entry || !Array.isArray(entry.buyerIds) || entry.buyerIds.length === 0) {
    const fresh = rollBuyerState(mutList);
    if (entry) {
      entry.buyerIds = fresh.buyerIds;
      entry.buyerIndex = fresh.buyerIndex;
      entry.buyerJitters = fresh.buyerJitters;
      entry.cravingId = fresh.cravingId;
      needsSave = true;
    } else {
      buyerQueue = fresh.buyerIds.map(id => CUSTOMERS.find(c => c.id === id)).filter(Boolean);
      buyerIndex = 0;
      buyerJitters = fresh.buyerJitters;
      currentCraving = fresh.cravingId ? (MUTATIONS.find(m => m.id === fresh.cravingId) || null) : null;
      return;
    }
  }
  const restored = entry.buyerIds.map(id => CUSTOMERS.find(c => c.id === id)).filter(Boolean);
  if (restored.length === 0) {
    const fresh = rollBuyerState(mutList);
    entry.buyerIds = fresh.buyerIds;
    entry.buyerIndex = 0;
    entry.buyerJitters = fresh.buyerJitters;
    entry.cravingId = fresh.cravingId;
    needsSave = true;
    buyerQueue = fresh.buyerIds.map(id => CUSTOMERS.find(c => c.id === id)).filter(Boolean);
  } else {
    buyerQueue = restored;
  }
  const maxIdx = Math.max(0, buyerQueue.length - 1);
  buyerIndex = Math.max(0, Math.min(maxIdx, typeof entry.buyerIndex === "number" ? entry.buyerIndex : 0));
  if (!Array.isArray(entry.buyerJitters) || entry.buyerJitters.length !== buyerQueue.length) {
    entry.buyerJitters = buyerQueue.map(() => +(0.93 + Math.random() * 0.14).toFixed(4));
    needsSave = true;
  }
  buyerJitters = entry.buyerJitters.slice();
  if (typeof entry.cravingId === "undefined") {
    const craving = rollCustomerCraving(mutList);
    entry.cravingId = craving ? craving.id : null;
    needsSave = true;
  }
  currentCraving = entry.cravingId ? (MUTATIONS.find(m => m.id === entry.cravingId) || null) : null;
  if (needsSave) saveState();
}

function showRewardStep(idx) {
  const modalBox = document.getElementById("battleModalBox");
  const stepBox = document.getElementById("unlockStepBox");
  const resBox = document.getElementById("battleResultBox");
  if (!stepBox || !pendingRewardQueue.length || idx >= pendingRewardQueue.length) {
    closeBattleAndRewards();
    return;
  }
  pendingRewardIdx = idx;
  if (modalBox) modalBox.classList.add("is-result-view");
  if (resBox) resBox.style.display = "none";
  stepBox.style.display = "flex";

  const item = pendingRewardQueue[idx];
  const total = pendingRewardQueue.length;
  const isLast = idx === total - 1;
  const accent = item.color || "#ffca3a";
  stepBox.style.setProperty("--unlock-accent", accent);
  stepBox.style.setProperty("--unlock-accent-glow", accent.indexOf("#") === 0 ? (accent + "48") : "rgba(255, 202, 58, 0.30)");

  const badgeEl = document.getElementById("unlockStepBadge");
  if (badgeEl) badgeEl.textContent = "UNLOCK " + (idx + 1) + " OF " + total;

  const dotsEl = document.getElementById("unlockStepDots");
  if (dotsEl) {
    dotsEl.innerHTML = pendingRewardQueue.map((_, i) =>
      '<span class="unlock-dot' + (i === idx ? ' active' : (i < idx ? ' done' : '')) + '"></span>'
    ).join("");
  }

  const visEl = document.getElementById("unlockStepVisual");
  if (visEl) visEl.innerHTML = item.visualHtml || "";

  const titleEl = document.getElementById("unlockStepTitle");
  if (titleEl) {
    titleEl.textContent = item.title || "UNLOCKED!";
    titleEl.style.color = accent;
  }

  const descEl = document.getElementById("unlockStepDesc");
  if (descEl) descEl.textContent = item.desc || "";

  // Replay bouncy beat entrance & celebratory star burst!
  popElement(stepBox, "step-enter");
  const burstEl = document.getElementById("unlockStepBurst");
  if (burstEl) {
    burstEl.innerHTML = "";
    if (!isReducedMotionNow()) {
      for (let bi = 0; bi < 12; bi++) {
        const sp = document.createElement("span");
        sp.className = "star-particle";
        sp.textContent = bi % 3 === 0 ? "✦" : "★";
        sp.style.color = bi % 2 === 0 ? accent : "#fff7b2";
        const ang = (bi / 12) * Math.PI * 2 + 0.15;
        const dist = 76 + (bi % 3) * 20;
        sp.style.setProperty("--tx", Math.round(Math.cos(ang) * dist) + "px");
        sp.style.setProperty("--ty", Math.round(Math.sin(ang) * dist) + "px");
        sp.style.animationDelay = (bi * 20) + "ms";
        burstEl.appendChild(sp);
      }
      setTimeout(() => { if (burstEl) burstEl.innerHTML = ""; }, 920);
    }
  }

  const nextBtn = document.getElementById("unlockNextBtn");
  const secBtn = document.getElementById("unlockSecondaryBtn");
  if (nextBtn) {
    if (!isLast) {
      nextBtn.textContent = "NEXT";
      nextBtn.className = "btn btn-gold btn-cta";
    } else if (item.finalActionLabel) {
      nextBtn.textContent = item.finalActionLabel;
      nextBtn.className = "btn btn-gold btn-cta";
    } else {
      nextBtn.textContent = "DONE";
      nextBtn.className = "btn btn-gold btn-cta";
    }
  }
  if (secBtn) {
    if (isLast && item.finalActionLabel) {
      secBtn.style.display = "inline-flex";
      secBtn.textContent = "BACK TO ARENA";
    } else {
      secBtn.style.display = "none";
    }
  }
  if (SFX.unlock) SFX.unlock(); else SFX.tap();
}

function drawShatteredWeaponOnCanvas(canvas, imgUrl, seed) {
  if (!canvas || !imgUrl) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const S = canvas.width || 160;
  const drawFromImg = (im) => {
    if (!im || !im.naturalWidth) return;
    ctx.clearRect(0, 0, S, S);
    const s = ((seed || 1) * 9301 + 49297) % 233280;
    const rng = (k) => {
      const x = Math.sin(s * 0.001 + k * 12.9898) * 43758.5453;
      return x - Math.floor(x);
    };
    const cx = S * (0.46 + rng(1) * 0.08);
    const cy = S * (0.46 + rng(2) * 0.08);
    const j1 = S * (0.12 + rng(3) * 0.14);
    const j2 = S * (0.74 + rng(4) * 0.14);
    const j3 = S * (0.14 + rng(5) * 0.14);
    const j4 = S * (0.74 + rng(6) * 0.14);
    const shards = [
      { poly: [[0, 0], [S, 0], [S, j3], [cx, cy], [j1, 0]], dx: -4 - rng(7) * 5, dy: -5 - rng(8) * 4, rot: -0.14 - rng(9) * 0.08 },
      { poly: [[S, j3], [S, S], [j2, S], [cx, cy]], dx: 5 + rng(10) * 5, dy: 2 + rng(11) * 5, rot: 0.12 + rng(12) * 0.09 },
      { poly: [[j2, S], [0, S], [0, j4], [cx, cy]], dx: -3 - rng(13) * 5, dy: 5 + rng(14) * 5, rot: -0.10 - rng(15) * 0.08 },
      { poly: [[0, j4], [0, 0], [j1, 0], [cx, cy]], dx: -6 - rng(16) * 4, dy: -1 + rng(17) * 4, rot: 0.08 + rng(18) * 0.08 }
    ];
    const pad = S * 0.11;
    const drawSz = S - pad * 2;
    for (let i = 0; i < shards.length; i++) {
      const sh = shards[i];
      ctx.save();
      ctx.translate(cx + sh.dx, cy + sh.dy);
      ctx.rotate(sh.rot);
      ctx.translate(-cx, -cy);
      ctx.beginPath();
      for (let p = 0; p < sh.poly.length; p++) {
        if (p === 0) ctx.moveTo(sh.poly[p][0], sh.poly[p][1]);
        else ctx.lineTo(sh.poly[p][0], sh.poly[p][1]);
      }
      ctx.closePath();
      ctx.clip();
      ctx.filter = "saturate(0.45) brightness(0.86)";
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(im, pad, pad, drawSz, drawSz);
      ctx.filter = "none";
      ctx.strokeStyle = "rgba(14, 10, 22, 0.92)";
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 118, 134, 0.55)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
    // Crisp dark fracture core & tiny impact sparks
    ctx.save();
    ctx.fillStyle = "#ff6b7d";
    for (let k = 0; k < 5; k++) {
      const a = rng(20 + k) * Math.PI * 2;
      const dist = 10 + rng(30 + k) * 26;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, 1.8 + rng(40 + k) * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  const im = new Image();
  im.onload = () => drawFromImg(im);
  im.src = imgUrl;
  if (im.complete && im.naturalWidth > 0) drawFromImg(im);
}

function renderResultWeaponClash(result) {
  const host = document.getElementById("bResWeaponClash");
  if (!host || !result || !result.playerWeapon || !result.rival || !result.rival.weapon) return;
  const isWin = result.outcome === "WIN";
  const victorWpn = isWin ? result.playerWeapon : result.rival.weapon;
  const loserWpn = isWin ? result.rival.weapon : result.playerWeapon;
  const victorOwner = isWin ? "YOU" : (result.rival.name || "RIVAL");
  const loserOwner = isWin ? (result.rival.name || "RIVAL") : "YOU";

  const vUrl = (typeof FusionRenderer !== "undefined" && FusionRenderer.getWeaponSnapshotURL) ? FusionRenderer.getWeaponSnapshotURL(victorWpn) : "";
  const lUrl = (typeof FusionRenderer !== "undefined" && FusionRenderer.getWeaponSnapshotURL) ? FusionRenderer.getWeaponSnapshotURL(loserWpn) : "";

  const isSaved = !isWin && (result.outcome === "SHIELD_SAVE" || result.outcome === "GATE_DEFEAT");
  const useDynamicShatter = !isSaved && !!lUrl;
  const loserBadgeTxt = isWin
    ? "KO"
    : (result.outcome === "SHIELD_SAVE"
      ? "&#128737; SAVED"
      : (result.outcome === "GATE_DEFEAT" ? "&#128737; SAFE" : "SHATTERED"));
  const loserBadgeCls = isSaved ? "clash-badge-saved" : "clash-badge-ko";

  host.innerHTML =
    '<div class="clash-slot victor">' +
      '<span class="clash-badge clash-badge-victor">&#127942; VICTOR</span>' +
      '<div class="clash-wpn-frame victor-frame">' +
        '<img class="clash-wpn-img" src="' + vUrl + '" alt="' + (victorWpn.name || "Victor weapon") + '" />' +
      '</div>' +
      '<div class="clash-wpn-name">' + (victorWpn.name || "Weapon") + '</div>' +
      '<div class="clash-wpn-owner">' + victorOwner + '</div>' +
    '</div>' +
    '<div class="clash-vs-sep" aria-hidden="true">' + (isWin ? "&#9876;" : "&#128165;") + '</div>' +
    '<div class="clash-slot defeated' + (isSaved ? ' is-saved' : '') + '">' +
      '<span class="clash-badge ' + loserBadgeCls + '">' + loserBadgeTxt + '</span>' +
      '<div class="clash-wpn-frame defeated-frame" id="bResDefeatedFrame">' +
        (useDynamicShatter
          ? '<canvas class="clash-shatter-canvas" id="bResShatterCanvas" width="160" height="160" aria-label="' + (loserWpn.name || "Shattered weapon") + '"></canvas>'
          : '<img class="clash-wpn-img defeated-img" src="' + lUrl + '" alt="' + (loserWpn.name || "Defeated weapon") + '" />') +
      '</div>' +
      '<div class="clash-wpn-name">' + (loserWpn.name || "Weapon") + '</div>' +
      '<div class="clash-wpn-owner">' + loserOwner + '</div>' +
    '</div>';

  if (useDynamicShatter) {
    const shatterCanvas = host.querySelector("#bResShatterCanvas");
    const defeatedFrame = host.querySelector("#bResDefeatedFrame");
    let sliceSeed = 1 + Math.floor(Math.random() * 999);
    drawShatteredWeaponOnCanvas(shatterCanvas, lUrl, sliceSeed);
    // Silent discoverable Easter egg: tapping the shattered weapon re-slices its shards!
    if (defeatedFrame && shatterCanvas) {
      defeatedFrame.addEventListener("click", () => {
        sliceSeed++;
        drawShatteredWeaponOnCanvas(shatterCanvas, lUrl, sliceSeed);
        if (typeof SFX !== "undefined" && SFX.tap) SFX.tap();
      });
    }
  }
}

function animateResultReward(rewEl, totalReward, payout, wager, discoBonus, royalBonus, antiFlexBonus) {
  if (!rewEl) return;
  void payout;
  void wager;
  if (resultRewardAnimId) {
    cancelAnimationFrame(resultRewardAnimId);
    resultRewardAnimId = null;
  }
  const burstUrl = (typeof SpriteEngine !== "undefined" && SpriteEngine.getUIArtURL) ? SpriteEngine.getUIArtURL("victory_coin_burst") : "";
  const chips = [];
  if (discoBonus > 0) chips.push('<span class="b-res-bonus-chip">Disco +&#9733;' + discoBonus + '</span>');
  if (royalBonus > 0) chips.push('<span class="b-res-bonus-chip">Royal +&#9733;' + royalBonus + '</span>');
  if (antiFlexBonus > 0) chips.push('<span class="b-res-bonus-chip">Flex +&#9733;' + antiFlexBonus + '</span>');
  const chipsRow = chips.length ? ('<div class="b-res-bonus-row">' + chips.join("") + '</div>') : "";

  rewEl.classList.add("is-payout-stage");
  rewEl.innerHTML =
    '<div class="b-res-payout-hero">' +
      (burstUrl ? '<img class="b-res-coin-burst-bg" src="' + burstUrl + '" alt="" aria-hidden="true" />' : '') +
      '<span class="b-res-payout-amt" id="bResPayoutAmt">+&#9733;0</span>' +
    '</div>' +
    chipsRow;

  const amtEl = rewEl.querySelector("#bResPayoutAmt");
  if (!amtEl) return;
  if (isReducedMotionNow() || totalReward <= 1) {
    amtEl.innerHTML = "+&#9733;" + totalReward;
    return;
  }
  const dur = 780;
  const startT = performance.now();
  function step(now) {
    const p = Math.min(1, (now - startT) / dur);
    const e = 1 - Math.pow(1 - p, 3);
    const curRew = Math.round(totalReward * e);
    amtEl.innerHTML = "+&#9733;" + curRew;
    if (p < 1) {
      resultRewardAnimId = requestAnimationFrame(step);
    } else {
      amtEl.innerHTML = "+&#9733;" + totalReward;
      resultRewardAnimId = null;
    }
  }
  resultRewardAnimId = requestAnimationFrame(step);
}

function closeBattleAndRewards(targetTab, targetShopTier, opts) {
  pendingRewardQueue = [];
  pendingRewardIdx = 0;
  if (resultRewardAnimId) {
    cancelAnimationFrame(resultRewardAnimId);
    resultRewardAnimId = null;
  }
  stopConfetti(document.getElementById("bResConfetti"));
  flushCoinFlightAndHud();
  BattleSystem.stopBattle();
  closeModalEl("battleModal");
  const modalBox = document.getElementById("battleModalBox");
  if (modalBox) modalBox.classList.remove("is-result-view");
  const liveChrome = document.getElementById("battleLiveChrome");
  if (liveChrome) liveChrome.style.display = "block";
  const stepBox = document.getElementById("unlockStepBox");
  if (stepBox) stepBox.style.display = "none";
  if (!(opts && opts.keepVictoryMusic)) {
    keepVictoryMusic = false;
  }
  syncAmbientMusicState(opts);
  syncModalBodyClass();
  if (targetTab === "shop") {
    dirtyTabs.shop = true;
    if (targetShopTier) shopTierTab = targetShopTier;
    setShopSectionTab("supplies");
    switchTab("shop");
  } else {
    flushDirtyTab(currentTab);
  }
  AppUpdater.flushPendingUpdate();
}

function onBattleComplete(result) {
  lastBattleOutcome = result;
  pendingRewardQueue = [];
  pendingRewardIdx = 0;
  const entry = getRackEntry(result.playerWeapon.uid);
  const wagerEscrowed = (state.pendingBattle && typeof state.pendingBattle.wagerEscrowed === "number")
    ? state.pendingBattle.wagerEscrowed
    : 0;
  // Always clear pending battle escrow atomically on completion
  state.pendingBattle = null;

  if (result.outcome === "FORFEIT") {
    state.battlesLost++;
    let keptShield = false;
    const wpnName = (result.playerWeapon && result.playerWeapon.name) || "Weapon";
    if (entry) {
      if (entry.insured) {
        state.shields = Math.min(BattleSystem.MAX_SHIELDS, (state.shields || 0) + 1);
        keptShield = true;
      }
      if ((entry.wins || 0) >= 1) {
        const fallen = hydrateRackWeapon(entry);
        recordHallOfFame(fallen, "SHATTERED", 0);
      }
      removeRackWeapon(entry.uid);
    } else if (result.playerWeapon && result.playerWeapon.uid) {
      removeRackWeapon(result.playerWeapon.uid);
    }
    if (SFX.shatter) SFX.shatter();
    saveState();
    renderHUD();
    renderRack();
    renderBattleScreen();
    renderSupplyShop();
    showToast("Forfeited! " + wpnName + " shattered." + (keptShield ? " Shield kept." : ""));
    return;
  }

  // Record Opponent Dex sighting, telemetry & defeat
  if (result.rival && result.rival.customerId) {
    if (!state.opponentDex || typeof state.opponentDex !== "object") state.opponentDex = {};
    const cid = result.rival.customerId;
    const entry = (typeof UIDexShop !== "undefined" && UIDexShop.normalizeOpponentDexEntry)
      ? UIDexShop.normalizeOpponentDexEntry(state.opponentDex[cid])
      : (state.opponentDex[cid] || { seen: false, wins: 0, losses: 0, bestHit: 0, fastestKoSec: null, quotesSeen: [] });
    entry.seen = true;
    if (result.outcome === "WIN") {
      entry.defeated = true;
      entry.wins = (entry.wins || 0) + 1;
      if (typeof result.durationSec === "number" && result.durationSec > 0) {
        if (entry.fastestKoSec === null || result.durationSec < entry.fastestKoSec) {
          entry.fastestKoSec = result.durationSec;
        }
      }
    } else if (result.outcome === "GATE_DEFEAT" || result.outcome === "SHIELD_SAVE" || result.outcome === "SHATTERED") {
      entry.losses = (entry.losses || 0) + 1;
    }
    if (typeof result.bestHit === "number" && result.bestHit > (entry.bestHit || 0)) {
      entry.bestHit = Math.round(result.bestHit);
    }
    if (Array.isArray(result.quotesSeen)) {
      if (!Array.isArray(entry.quotesSeen)) entry.quotesSeen = [];
      result.quotesSeen.forEach(q => {
        if (q && entry.quotesSeen.indexOf(q) === -1 && entry.quotesSeen.length < 8) {
          entry.quotesSeen.push(q);
        }
      });
    }
    state.opponentDex[cid] = entry;
  }

  // Track Rookie farm streak (resets when challenging upwards or unlocking a tier; skipped on Exhibition wins)
  if (!result.isExhibition) {
    if (result.rival && result.rival.tierId === "rookie") {
      if (result.outcome === "WIN" && !result.rookieFreshActive) {
        state.rookieFarmStreak = (state.rookieFarmStreak || 0) + 1;
      }
    } else if (result.rival && result.rival.tierId !== "rookie") {
      state.rookieFarmStreak = 0;
    }
  }

  let playedTierUp = false;
  let newlyUnlockedTier = null;
  let bossDropGranted = false;
  if (result.outcome === "WIN") {
    clearToast();
    // Refund escrowed wager + pure profit reward
    state.coins += wagerEscrowed + result.totalReward;
    state.totalEarned += result.totalReward;
    state.battlesWon++;
    if (result.isUnderdog && !result.isExhibition) {
      state.underdogWins++;
      if (result.matchup.winChance < state.biggestUpsetOdds) {
        state.biggestUpsetOdds = result.matchup.winChance;
        state.biggestUpsetLabel = (result.matchup.vibe && result.matchup.vibe.upsetLabel) ? result.matchup.vibe.upsetLabel : "UNDERDOG UPSET!";
      }
    }
    // Advance Rival Ladder progress for the rival's tier (FIXED: persist state.tierRivals[tier]!)
    if (!state.tierLadderProgress || typeof state.tierLadderProgress !== "object") {
      state.tierLadderProgress = {};
    }
    if (result.rival && typeof result.rival.ladderStage === "number") {
      const rvTier = (typeof result.rival.ladderTier === "number") ? result.rival.ladderTier : getArenaTier();
      const sc = BattleSystem.getStageCountForTier ? BattleSystem.getStageCountForTier(rvTier) : 3;
      const bossStage = sc - 1;
      const tp = ensureTierProgress(rvTier);
      const curCleared = getTierLadderCleared(rvTier);
      const stage = result.rival.ladderStage;
      const nextCleared = Math.min(sc, Math.max(curCleared, stage + 1));
      state.tierLadderProgress[String(rvTier)] = nextCleared;
      if (stage === 0) tp.rookieCleared = true;
      else if (stage < bossStage) tp.contenderCleared = true;
      else if (stage >= bossStage) tp.bossDefeated = true;
      tp.clearedRungs = Math.max(tp.clearedRungs || 0, nextCleared);

      // One-time Boss Supply Drop per tier (+1 Brace, +1 Parry, +1 Counter loaded onto winning weapon; allows temporary over-cap!)
      if (result.supplyDrop && !tp.supplyDropClaimed) {
        tp.supplyDropClaimed = true;
        bossDropGranted = true;
        if (entry && !result.playerWeapon.isSecretOneShot) {
          const wk = ensureEntryKits(entry);
          wk.brace = (wk.brace || 0) + 1;
          wk.parry = (wk.parry || 0) + 1;
          wk.counter = (wk.counter || 0) + 1;
        } else if (state.shields < BattleSystem.MAX_SHIELDS) {
          state.shields = Math.min(BattleSystem.MAX_SHIELDS, (state.shields || 0) + 1);
        }
      }

      const tierList = ensureTierRivals(rvTier);
      if (stage === curCleared && stage < bossStage && !result.rival.unlocksTier) {
        const nextRv = tierList.find(r => r && r.ladderStage === stage + 1);
        const nextLock = nextRv ? getRivalLockStatus(nextRv) : null;
        if (nextRv && nextLock && nextLock.unlocked) {
          const pSrc = (typeof AvatarRenderer !== "undefined" && AvatarRenderer.getPortraitURL)
            ? AvatarRenderer.getPortraitURL(nextRv.customerId)
            : SpriteEngine.getCustomerURL(nextRv.customerId);
          pendingRewardQueue.push({
            title: "NEXT RIVAL UNLOCKED",
            color: "var(--gold)",
            desc: nextRv.name + " (" + nextRv.tierLabel + ") is now ready to challenge in the Arena.",
            visualHtml: '<div class="unlock-rival-badge"><img class="unlock-portrait hd-portrait" src="' + pSrc + '" alt="' + nextRv.name + '" /></div>'
          });
        }
      } else if (stage < curCleared && stage < bossStage) {
        // Only refresh a rematched already-cleared non-boss rung (preserve untouched/newly unlocked rungs & boss!)
        const refreshed = BattleSystem.generateSingleRungRival(rvTier, stage, tierList, getLoadoutGuardContext());
        if (refreshed) {
          refreshed.ladderTier = rvTier;
          refreshed.ladderStage = stage;
          tierList[stage] = refreshed;
          state.tierRivals[String(rvTier)] = tierList;
        }
      }
      if (stage >= bossStage && tierList[bossStage]) {
        tierList[bossStage].bossDefeated = true;
        state.tierRivals[String(rvTier)] = tierList;
      }
    }
    // REQ-BATTLE-05: Gateway / Roaming Boss Tier & Mutation Unlocks -> Stepped 1-at-a-time Reveal!
    if (result.rival && result.rival.unlocksTier && state.unlockedTiers.indexOf(result.rival.unlocksTier) === -1) {
      const nextT = result.rival.unlocksTier;
      const prevSc = BattleSystem.getStageCountForTier ? BattleSystem.getStageCountForTier(nextT - 1) : 3;
      newlyUnlockedTier = nextT;
      state.unlockedTiers.push(nextT);
      state.rookieFarmStreak = 0;
      state.tierLadderProgress[String(nextT - 1)] = prevSc;
      const prevTp = ensureTierProgress(nextT - 1);
      prevTp.clearedRungs = prevSc; prevTp.rookieCleared = true; prevTp.contenderCleared = true; prevTp.bossDefeated = true;
      ensureTierProgress(nextT);
      if (typeof state.tierLadderProgress[String(nextT)] !== "number") {
        state.tierLadderProgress[String(nextT)] = 0;
      }
      state.selectedArenaTier = nextT;
      ensureTierRivals(nextT);
      if (!Array.isArray(state.defeatedTierBosses)) state.defeatedTierBosses = [];
      if (state.defeatedTierBosses.indexOf(nextT) === -1) {
        state.defeatedTierBosses.push(nextT);
      }
      playedTierUp = true;
      playTierUpAudio();
      const tInfo = getTierInfo(nextT);
      const sampleItems = ITEMS.filter(it => it.tier === nextT && !it.isWorkshopTool).slice(0, 3);
      const thumbsHtml = sampleItems.map((it, idx) =>
        '<div class="unlock-item-chip" style="--chip-i:' + idx + ';"><img class="hd-item" src="' + SpriteEngine.getItemURL(it.id) + '" alt="' + it.name + '" /><span>' + it.name + '</span></div>'
      ).join("");
      pendingRewardQueue.push({
        title: "TIER " + nextT + " UNLOCKED!",
        color: tInfo ? tInfo.color : "#ffca3a",
        desc: (tInfo ? (tInfo.name + " · ") : "") + ITEMS.filter(it => it.tier === nextT && !it.isWorkshopTool).length + " new items are now open in the Supply Shop.",
        visualHtml: '<div class="unlock-items-row">' + thumbsHtml + '</div>',
        shopTier: nextT
      });
      if (nextT === 1 && (state.rackCapacity || 1) < 2) {
        state.rackCapacity = 2;
        const slotIconUrl = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_slot")) || "";
        pendingRewardQueue.push({
          title: "ARSENAL SLOT #2 UNLOCKED!",
          color: "#5ce1e6",
          desc: "Free Tier 0 Boss bonus! Carry 2 weapons in your Arsenal and swap elements to counter rivals.",
          visualHtml: slotIconUrl
            ? '<div class="unlock-gear-row"><div class="unlock-gear-tile"><img class="unlock-gear-icon" src="' + slotIconUrl + '" alt="Arsenal Slot #2" /><strong style="color:var(--cyan);">SLOT #2</strong><span>Free Boss Bonus</span></div></div>'
            : '<div class="unlock-gear-row"><div class="unlock-gear-tile"><strong style="color:var(--cyan);">2 SLOTS</strong><span>Free Boss Bonus</span></div></div>'
        });
      }
      if (nextT === 10) {
        const astUrl = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("el_astral")) || "";
        pendingRewardQueue.push({
          title: "NEW ELEMENT: ASTRAL!",
          color: "#ffe066",
          desc: "Starlight gear is now in the Shop! Deals and takes normal damage against the 5 basic elements. Watch for its rival at Tier 15!",
          visualHtml: astUrl
            ? '<div class="unlock-mut-vial-wrap" style="background:radial-gradient(circle, #ffe06655 0%, #171324 78%);--mut-glow:#ffe06688;"><img src="' + astUrl + '" alt="Astral Element" /></div>'
            : '<div class="unlock-mut-orb" style="background:#ffe066;color:#1f1400;">ASTRAL</div>',
          shopTier: 10
        });
      }
      if (nextT === 15) {
        const chUrl = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("el_chaos")) || "";
        pendingRewardQueue.push({
          title: "NEW ELEMENT: CHAOS!",
          color: "#ff3b9a",
          desc: "Wild Chaos gear is now in the Shop! Astral and Chaos deal extra damage (1.5x) to each other, and normal damage to everything else.",
          visualHtml: chUrl
            ? '<div class="unlock-mut-vial-wrap" style="background:radial-gradient(circle, #ff3b9a55 0%, #171324 78%);--mut-glow:#ff3b9a88;"><img src="' + chUrl + '" alt="Chaos Element" /></div>'
            : '<div class="unlock-mut-orb" style="background:#ff3b9a;color:#240314;">CHAOS</div>',
          shopTier: 15
        });
      }
    }
    if (result.rival && result.rival.unlocksMutation) {
      if (!Array.isArray(state.unlockedMutations)) state.unlockedMutations = ["fizzy"];
      if (state.unlockedMutations.indexOf(result.rival.unlocksMutation) === -1) {
        state.unlockedMutations.push(result.rival.unlocksMutation);
        if (!playedTierUp && SFX.mutationUnlock) SFX.mutationUnlock();
        const um = getMutation(result.rival.unlocksMutation);
        const umUrl = (um && SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("mut_" + um.id)) || "";
        const umCol = um ? um.color : "#ff79c6";
        const umVis = umUrl
          ? '<div class="unlock-mut-vial-wrap" style="background:radial-gradient(circle, ' + umCol + '55 0%, #171324 78%);--mut-glow:' + umCol + '88;"><img src="' + umUrl + '" alt="' + um.name + '" /></div>'
          : '<div class="unlock-mut-orb" style="background:' + umCol + ';">' + (um ? um.icon : 'MUT') + '</div>';
        pendingRewardQueue.push({
          title: "MUTATION: " + (um ? um.name.toUpperCase() : result.rival.unlocksMutation.toUpperCase()),
          color: umCol,
          desc: um ? (um.abilityName + " · " + um.abilityDesc) : "Apply this mutation to any weapon via MUTATE.",
          visualHtml: umVis
        });
      }
    }
    if (bossDropGranted) {
      const pIconUrl = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_parry")) || "";
      const bIconUrl = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_brace")) || pIconUrl;
      const cIconUrl = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_counter")) || "";
      const dropTargetName = (result.playerWeapon && !result.playerWeapon.isSecretOneShot) ? result.playerWeapon.name : "your Arsenal";
      pendingRewardQueue.push({
        title: "BOSS SUPPLY DROP",
        color: "#4fd1e8",
        desc: "Loaded +1 Brace, +1 Parry & +1 Counter directly onto " + dropTargetName + "!",
        visualHtml:
          '<div class="unlock-gear-row">' +
            '<div class="unlock-gear-tile">' + (bIconUrl ? '<img class="unlock-gear-icon" src="' + bIconUrl + '" alt="Brace Kit" />' : '') + '<strong style="color:var(--green);">+1</strong><span>Brace</span></div>' +
            '<div class="unlock-gear-tile">' + (pIconUrl ? '<img class="unlock-gear-icon" src="' + pIconUrl + '" alt="Parry Kit" />' : '') + '<strong style="color:var(--cyan);">+1</strong><span>Parry</span></div>' +
            '<div class="unlock-gear-tile">' + (cIconUrl ? '<img class="unlock-gear-icon" src="' + cIconUrl + '" alt="Counter Kit" />' : '') + '<strong style="color:var(--gold);">+1</strong><span>Counter</span></div>' +
          '</div>'
      });
    }
    // Secret Easter Egg Drop (Option C): 15% from any Tier Gate Boss (guaranteed at T10 if never dropped) when not already held
    if (result.rival && result.rival.isGateBoss && typeof createSecretWeapon === "function") {
      const holdsSecret = state.rack.some(e => e && (e.kind === "secret" || e.secretId === "binbag_cdcase"));
      const bossTier = typeof result.rival.ladderTier === "number" ? result.rival.ladderTier : getArenaTier();
      const guaranteedT10 = (bossTier >= 10 && !state.binbagDroppedOnce);
      if (!holdsSecret && (guaranteedT10 || Math.random() < 0.15)) {
        state.binbagDroppedOnce = true;
        const secTier = Math.max(1, Math.min(20, Math.max(bossTier, getMaxUnlockedTier())));
        const secWpn = createSecretWeapon("binbag_cdcase", { maxTier: secTier });
        const secUid = "ws_" + Date.now() + "_" + Math.floor(Math.random() * 100000);
        const secBuyers = rollBuyerState(state.unlockedMutations || ["fizzy"], state.shopCravingId);
        state.rack.push({
          uid: secUid,
          kind: "secret",
          secretId: "binbag_cdcase",
          maxTier: secTier,
          items: [],
          mutationId: null,
          mutationCharges: 0,
          mutationMaxCharges: 0,
          paidCraftCost: 0,
          isSellable: false,
          wins: 0,
          insured: false,
          bestUpsetOdds: 100,
          isVeteran: false,
          veteranTrait: null,
          isVeteranFusion: false,
          kits: { brace: 0, parry: 0, counter: 0 },
          buyerIds: secBuyers.buyerIds,
          buyerIndex: secBuyers.buyerIndex,
          buyerJitters: secBuyers.buyerJitters,
          cravingId: secBuyers.cravingId
        });
        const secImgUrl = FusionRenderer.getWeaponSnapshotURL ? FusionRenderer.getWeaponSnapshotURL(secWpn) : "";
        pendingRewardQueue.push({
          title: "SECRET DROP: BIN BAG & CD CASE!",
          color: "#ffca3a",
          desc: "1-fight boss weapon! Deals 1.5x Super damage against EVERY element, then shatters into 1,000 pieces.",
          visualHtml: secImgUrl
            ? '<div class="unlock-gear-row"><div class="unlock-gear-tile"><img class="unlock-gear-icon hd-art" src="' + secImgUrl + '" alt="Bin Bag & CD Case" style="width:76px;height:76px;" /><strong style="color:var(--gold);">1-FIGHT SECRET</strong><span>Added to Arsenal</span></div></div>'
            : '<div class="unlock-gear-row"><div class="unlock-gear-tile"><strong style="color:var(--gold);">1-FIGHT SECRET</strong><span>Added to Arsenal</span></div></div>'
        });
      }
    }
    if (typeof checkWardrobeTrophies === "function") checkWardrobeTrophies(result);
    if (newlyUnlockedTier && pendingRewardQueue.length > 0) {
      const lastCard = pendingRewardQueue[pendingRewardQueue.length - 1];
      lastCard.finalActionLabel = "VISIT TIER " + newlyUnlockedTier + " SHOP";
      lastCard.finalShopTier = newlyUnlockedTier;
    }

    if (entry && !result.isExhibition && !result.playerWeapon.isSecretOneShot) {
      entry.wins = (entry.wins || 0) + 1;
      if (result.isUnderdog && result.matchup.winChance < (entry.bestUpsetOdds || 100)) {
        entry.bestUpsetOdds = result.matchup.winChance;
      }
      if (entry.wins > state.bestStreak) state.bestStreak = entry.wins;
      const fresh = rollBuyerState(state.unlockedMutations || ["fizzy"]);
      entry.buyerIds = fresh.buyerIds;
      entry.buyerIndex = fresh.buyerIndex;
      entry.buyerJitters = fresh.buyerJitters;
      entry.cravingId = fresh.cravingId;
      // 10-Win Veteran Milestone: unlock +1 distinct Physical Trait!
      if (entry.wins >= 10 && !entry.isVeteran) {
        entry.isVeteran = true;
        const preVet = hydrateRackWeapon(entry);
        const rolledTrait = rollVeteranBonusTrait(preVet);
        if (rolledTrait) {
          entry.veteranTrait = rolledTrait;
          const tInfo = TypeSystem.getTraitInfo ? TypeSystem.getTraitInfo(rolledTrait) : null;
          const tLabel = tInfo ? ((tInfo.icon ? (tInfo.icon + " ") : "") + tInfo.label) : rolledTrait;
          pendingRewardQueue.push({
            title: "VETERAN UNLOCKED!",
            color: "#ffca3a",
            desc: preVet.name + " reached 10 wins and earned +1 Trait: " + tLabel + "! Fuse two Veterans for 1.85x Super hits, tough defense & up to 4 Traits.",
            visualHtml: '<div class="unlock-gear-row"><div class="unlock-gear-tile"><strong style="color:var(--gold);">&#9733; VETERAN</strong><span>+1 Trait: ' + tLabel + '</span></div></div>'
          });
        }
      }
      const updated = hydrateRackWeapon(entry);
      recordHallOfFame(updated, "ACTIVE", 0);
    }
  } else if (result.outcome === "GATE_DEFEAT") {
    state.battlesLost++;
    if (entry) entry.wins = 0;
  } else if (result.outcome === "SHIELD_SAVE") {
    state.battlesLost++;
    if (entry) entry.insured = false;
  } else {
    state.battlesLost++;
    if (entry && entry.wins >= 1) {
      const fallen = hydrateRackWeapon(entry);
      recordHallOfFame(fallen, "SHATTERED", 0);
    }
    removeRackWeapon(result.playerWeapon.uid);
  }

  // Standalone 1-Use Secret Weapon ("Bin Bag & CD Case"): always shatters after 1 fight (win or loss)!
  if (result.playerWeapon && result.playerWeapon.isSecretOneShot) {
    if (!Array.isArray(state.discoveredEasterEggs)) state.discoveredEasterEggs = [];
    if (state.discoveredEasterEggs.indexOf("secret_binbag_cdcase") === -1) {
      state.discoveredEasterEggs.push("secret_binbag_cdcase");
    }
    const secFallen = Object.assign({}, result.playerWeapon, { wins: Math.max(1, (result.playerWeapon.wins || 0) + (result.outcome === "WIN" ? 1 : 0)) });
    recordHallOfFame(secFallen, "SHATTERED", 0);
    if (result.playerWeapon.uid) removeRackWeapon(result.playerWeapon.uid);
    if (SFX.shatter) SFX.shatter();
    showToast("The Bin Bag split and the CD Case shattered into 1,000 pieces!");
  }

  // Contextual single-use Post-Battle Upsell Strip (repeatable singles only, preserves victory_01!)
  renderPostBattleUpsells(result);

  // Defeat Counter Shortcut (WEAK TO [el] + 1-tap EQUIP/FORGE [el])
  const defCtrEl = document.getElementById("bResDefeatCounter");
  if (defCtrEl) {
    if (result.outcome !== "WIN" && result.rival && result.rival.battleType) {
      const weaks = TypeSystem.getWeaknesses ? TypeSystem.getWeaknesses(result.rival.battleType) : [];
      const weakEl = weaks.length ? weaks[0] : null;
      if (weakEl) {
        const rackWpns = state.rack.map(hydrateRackWeapon).filter(Boolean);
        const ownedCtr = rackWpns.find(w => w && (w.battleType === weakEl || w.secondaryType === weakEl));
        const actLabel = ownedCtr ? ("EQUIP " + TypeSystem.getElementSvg(weakEl, 13)) : ("FORGE " + TypeSystem.getElementSvg(weakEl, 13));
        defCtrEl.style.display = "flex";
        defCtrEl.innerHTML =
          '<span class="defeat-weak-lbl">WEAK TO ' + TypeSystem.renderElementPill(weakEl, false) + '</span>' +
          '<button type="button" class="btn ' + (ownedCtr ? 'btn-cyan' : 'btn-gold') + ' btn-sm" id="defeatCounterActBtn">' + actLabel + '</button>';
        const dcBtn = document.getElementById("defeatCounterActBtn");
        if (dcBtn) {
          dcBtn.addEventListener("click", () => {
            closeBattleAndRewards();
            if (ownedCtr) {
              selectedFighterUid = ownedCtr.uid;
              renderRack();
              renderBattleScreen();
              showToast("Equipped " + ownedCtr.name);
            } else {
              jumpToForgeElement(weakEl);
            }
          });
        }
      } else {
        defCtrEl.style.display = "none";
        defCtrEl.innerHTML = "";
      }
    } else {
      defCtrEl.style.display = "none";
      defCtrEl.innerHTML = "";
    }
  }

  // Update primary outcome CTA cleanly based on whether stepped unlocks await!
  const doneBtn = document.getElementById("bDoneBtn");
  if (doneBtn) {
    if (pendingRewardQueue.length > 0) {
      doneBtn.textContent = "CLAIM REWARDS (" + pendingRewardQueue.length + ")";
      doneBtn.className = "btn btn-gold btn-cta";
    } else {
      doneBtn.textContent = "CONTINUE";
      doneBtn.className = "btn btn-gold btn-cta";
    }
  }

  // Trigger Post-Battle Celebration Juice (Victory confetti + outcome stagger + coin flight!)
  const resBoxEl = document.getElementById("battleResultBox");
  if (result.outcome === "WIN") {
    victoryCardOpenedAt = performance.now();
  } else {
    victoryCardOpenedAt = 0;
  }
  if (resBoxEl) {
    resBoxEl.classList.toggle("is-win", result.outcome === "WIN");
    renderResultWeaponClash(result);
    popElement(resBoxEl, "outcome-enter");
    const confEl = document.getElementById("bResConfetti");
    const rewElNow = document.getElementById("bResultReward");
    if (rewElNow) rewElNow.classList.remove("is-payout-stage");
    if (result.outcome === "WIN") {
      spawnConfetti(confEl, result.rival && result.rival.isGateBoss ? 46 : 38);
      const gainTotal = wagerEscrowed + (result.totalReward || 0);
      if (result.totalReward > 0) {
        const discoAmt = result.discoBonus || 0;
        const royalAmt = result.royalBonus || 0;
        const flexAmt = result.antiFlexBonus || 0;
        animateResultReward(rewElNow, result.totalReward, result.payout || 0, result.wager || 0, discoAmt, royalAmt, flexAmt);
        if (!isReducedMotionNow()) {
          syncModalCoinPills(0, { instant: true, valueOverride: Math.max(0, state.coins - gainTotal) });
          if (coinFlightTimer) clearTimeout(coinFlightTimer);
          if (typeof document !== "undefined" && document.body) {
            document.body.classList.add("coin-flight-elevate");
          }
          coinFlightTimer = setTimeout(() => {
            coinFlightTimer = null;
            spawnCoinFlight(
              document.getElementById("bResultReward"),
              result.rival && result.rival.isGateBoss ? 9 : 6,
              {
                targetEl: document.getElementById("bResWalletPill"),
                onFirstArrive: () => {
                  animateCoinDisplay(state.coins);
                  syncModalCoinPills(gainTotal);
                }
              }
            );
          }, 220);
        } else {
          syncModalCoinPills(gainTotal, { instant: true });
        }
      } else {
        syncModalCoinPills(0, { instant: true });
      }
    } else {
      syncModalCoinPills(0, { instant: true });
      if (confEl) stopConfetti(confEl);
    }
  }

  activeRivals = ensureTierRivals(getArenaTier());
  if (typeof UIArena !== "undefined" && UIArena.resolveNextFocusIndex && UIArena.setFocusedRivalIndex) {
    const nextIdx = UIArena.resolveNextFocusIndex(activeRivals, getTierLadderCleared(getArenaTier()));
    UIArena.setFocusedRivalIndex(nextIdx, activeRivals.length);
  }
  saveState();
  const deferHudCoins = !!(result.outcome === "WIN" && result.totalReward > 0 && !isReducedMotionNow());
  renderHUD({ skipRankSfx: playedTierUp, skipRankToast: pendingRewardQueue.length > 0, deferCoinRollup: deferHudCoins });
  dirtyTabs.forge = true;
  dirtyTabs.arena = true;
  dirtyTabs.arsenal = true;
  dirtyTabs.shop = true;
  dirtyTabs.dex = true;
}

function renderPostBattleUpsells(result) {
  if (typeof UIDexShop !== "undefined" && UIDexShop.renderPostBattleUpsells) {
    UIDexShop.renderPostBattleUpsells({
      result: result,
      state: state,
      maxTier: getMaxUnlockedTier(),
      onBought: (p) => {
        saveState();
        if (SFX.shopBuy) SFX.shopBuy(); else if (SFX.coin) SFX.coin();
        if (coinFlightTimer) {
          clearTimeout(coinFlightTimer);
          coinFlightTimer = null;
        }
        syncModalCoinPills(-(p && p.cost ? p.cost : 0));
        renderHUD({ skipRankSfx: true, skipRankToast: true });
        dirtyTabs.arsenal = true;
        dirtyTabs.shop = true;
      },
      onCantAfford: (p, shortBy) => {
        if (SFX.denied) SFX.denied();
        syncModalCoinPills(0, { flashDeny: true });
        showToast("Not enough coins! Need ★" + shortBy + " more for " + (p ? p.label : "item") + ".", { force: true });
      }
    });
  }
}

function openWeaponModal(weapon, opts) {
  clearToast();
  const options = opts || { isNew: true, startOnSell: false };
  currentWeapon = weapon;
  const isNew = options.isNew !== false;
  let isNewStar = false;
  let isNewEgg = false;
  if (isNew && !options.alreadyPersisted) {
    if (weapon.craftCost > 0) {
      state.coins = Math.max(0, state.coins - weapon.craftCost);
    }
    // Consume single-use booster charges from state.boosterStock when forged
    if (Array.isArray(weapon.items)) {
      weapon.items.forEach(iid => {
        const it = typeof getItem === "function" ? getItem(iid) : null;
        if (it && it.isConsumableBooster && state.boosterStock && state.boosterStock[iid] > 0) {
          state.boosterStock[iid] = Math.max(0, state.boosterStock[iid] - 1);
        }
      });
    }
    const uid = "w_" + Date.now() + "_" + Math.floor(Math.random() * 100000);
    weapon.uid = uid;
    weapon.wins = 0;
    weapon.insured = false;
    weapon.bestUpsetOdds = 100;
    weapon.battleType = BattleSystem.getWeaponBattleType(weapon);
    const freshBuyers = rollBuyerState(state.unlockedMutations || ["fizzy"], state.shopCravingId);
    state.rack.push({
      uid: uid,
      kind: weapon.kind || "base",
      items: weapon.items.slice(),
      mutationId: weapon.mutation ? weapon.mutation.id : null,
      mutationCharges: weapon.mutation ? (weapon.mutationCharges != null ? weapon.mutationCharges : weapon.mutation.maxCharges) : 0,
      mutationMaxCharges: weapon.mutation ? (weapon.mutationMaxCharges || weapon.mutation.maxCharges) : 0,
      bonusTrait: weapon.bonusTrait || null,
      paidCraftCost: typeof weapon.paidCraftCost === "number" ? weapon.paidCraftCost : (weapon.craftCost || 0),
      boosterSunkCost: typeof weapon.boosterSunkCost === "number" ? weapon.boosterSunkCost : 0,
      isSellable: weapon.isSellable !== false,
      wins: 0,
      insured: false,
      bestUpsetOdds: 100,
      dummyStamp: null,
      isVeteran: false,
      veteranTrait: null,
      isVeteranFusion: false,
      kits: rollFreeRandomKit(),
      buyerIds: freshBuyers.buyerIds,
      buyerIndex: freshBuyers.buyerIndex,
      buyerJitters: freshBuyers.buyerJitters,
      cravingId: freshBuyers.cravingId
    });
    selectedFighterUid = uid;

    isNewStar = weapon.isStar && state.discoveredStars.indexOf(weapon.key) === -1;
    if (isNewStar) {
      state.discoveredStars.push(weapon.key);
      playStarDiscoveryAudio(false);
    } else if (weapon.isEasterEgg) {
      if (!Array.isArray(state.discoveredEasterEggs)) state.discoveredEasterEggs = [];
      if (state.discoveredEasterEggs.indexOf(weapon.key) === -1) {
        isNewEgg = true;
        state.discoveredEasterEggs.push(weapon.key);
        playStarDiscoveryAudio(true);
        showToast("SECRET EASTER EGG: " + weapon.name + "!");
      } else if (weapon.isStar) {
        SFX.star();
      } else if (!options.skipForgeSfx) {
        SFX.forge();
        if (SFX.forgeReveal) SFX.forgeReveal(false, false, { delay: 0.24 });
      }
    } else if (weapon.isAntiSynergy) {
      if (!Array.isArray(state.discoveredBlunders)) state.discoveredBlunders = [];
      if (state.discoveredBlunders.indexOf(weapon.key) === -1) {
        state.discoveredBlunders.push(weapon.key);
        // Plan 3 §2: Blunder trophy flat one-time +★25 grant (no craft fee refund!)
        const grant = 25;
        state.coins += grant;
        state.totalEarned += grant;
        if (SFX.blunder) SFX.blunder(); else if (SFX.coin) SFX.coin();
        showToast("BACKFIRE! Science Fail Trophy +★" + grant + "!");
      } else if (!options.skipForgeSfx) {
        SFX.forge();
        if (SFX.forgeReveal) SFX.forgeReveal(false, false, { delay: 0.24 });
      }
    } else if (weapon.isStar) {
      SFX.star();
    } else {
      if (!options.skipForgeSfx) {
        SFX.forge();
        if (SFX.forgeReveal) SFX.forgeReveal(false, false, { delay: 0.24 });
      }
      const revRarity = getWeaponRarity(weapon);
      if (!weapon.fusionDepth && SFX.rarityShimmer && (revRarity.label === "EPIC" || revRarity.label === "LEGENDARY" || revRarity.label === "MYTHIC" || weapon.isBoosted)) {
        SFX.rarityShimmer(revRarity.label);
      }
    }
    if (!state.craftedCombos) state.craftedCombos = {};
    if (weapon.items.length >= 2) {
      state.craftedCombos[comboHistoryKey(weapon.items[0], weapon.items[1], weapon.mutation ? weapon.mutation.id : null)] = true;
    }
    state.craftedCount++;
    slots = [null, null];
    selectedMutationId = null;
    saveState();
    renderHUD();
    renderSlots();
    renderItemGrid();
  }

  const bt = BattleSystem.getWeaponBattleType(weapon);
  const rarity = getWeaponRarity(weapon);
  const rarityBadge = document.getElementById("mRarityBadge");
  if (rarityBadge) {
    rarityBadge.textContent = rarity.label;
    rarityBadge.className = "badge " + rarity.cls;
  }
  const mTierEl = document.getElementById("mTierBadge");
  if (mTierEl) {
    const wTier = Math.max(0, Math.min(20, typeof weapon.maxTier === "number" ? weapon.maxTier : 1));
    mTierEl.textContent = "T" + wTier;
  }
  const mMutBtn = document.getElementById("mMutateBtn");
  if (mMutBtn) {
    mMutBtn.style.display = weapon.isSecretOneShot ? "none" : "";
  }
  const previewWrap = document.getElementById("weaponPreviewWrap");
  if (previewWrap) {
    previewWrap.className = "weapon-preview-wrap " + rarity.frameCls;
  }

  const classBadge = document.getElementById("mTypeClassBadge");
  if (classBadge) {
    classBadge.innerHTML = (TypeSystem.getElementSvg ? (TypeSystem.getElementSvg(bt, 12) + ' ') : '') + '<span>' + bt + '</span>';
    classBadge.className = "btype-pill btype-" + bt;
  }
  const classBadge2 = document.getElementById("mTypeClassBadge2");
  if (classBadge2) {
    if (weapon.secondaryType && weapon.secondaryType !== bt) {
      classBadge2.style.display = "inline-flex";
      classBadge2.innerHTML = (TypeSystem.getElementSvg ? (TypeSystem.getElementSvg(weapon.secondaryType, 12) + ' ') : '') + '<span>' + weapon.secondaryType + '</span>';
      classBadge2.className = "btype-pill btype-" + weapon.secondaryType;
    } else {
      classBadge2.style.display = "none";
    }
  }
  const specBadge = document.getElementById("mSpecialBadge");
  if (specBadge) {
    if (weapon.isAntiSynergy) {
      specBadge.style.display = "inline-block";
      specBadge.textContent = "BACKFIRE!";
      specBadge.className = "badge badge-blunder";
    } else if (weapon.fusionDepth >= 2) {
      specBadge.style.display = "inline-block";
      specBadge.textContent = "GEN II APEX";
      specBadge.className = "badge badge-gen apex";
    } else if (weapon.fusionDepth === 1) {
      specBadge.style.display = "inline-block";
      specBadge.textContent = "GEN I HYBRID";
      specBadge.className = "badge badge-gen";
    } else if (weapon.isEasterEgg) {
      specBadge.style.display = "inline-block";
      specBadge.textContent = "EASTER EGG!";
      specBadge.className = "badge badge-egg";
    } else if (weapon.isBoosted) {
      specBadge.style.display = "inline-block";
      specBadge.textContent = "BOOSTED T" + (weapon.boostTier || 1);
      specBadge.className = "badge badge-boost";
    } else {
      specBadge.style.display = "none";
    }
  }
  DummyArena.setDummy(state.equippedDummy || "straw", false);
  const swapBtn = document.getElementById("swapDummyBtn");
  if (swapBtn) {
    const ownedDummies = Array.isArray(state.unlockedDummies) ? state.unlockedDummies : ["straw"];
    swapBtn.style.display = ownedDummies.length > 1 ? "inline-flex" : "none";
  }

  const mutBadge = document.getElementById("mMutBadge");
  if (weapon.mutation) {
    mutBadge.style.display = "inline-block";
    if (weapon.mutationDepleted) {
      mutBadge.textContent = weapon.mutation.name.toUpperCase() + " (BURNED)";
      mutBadge.style.background = "#3d4257";
      mutBadge.style.color = "#b7bccf";
    } else {
      mutBadge.textContent = weapon.mutation.name.toUpperCase() + " " + weapon.mutationCharges + "/" + weapon.mutationMaxCharges;
      mutBadge.style.background = weapon.mutation.color;
      mutBadge.style.color = "#120d1d";
    }
  } else {
    mutBadge.style.display = "none";
  }

  const titleEl = document.getElementById("mWeaponName");
  titleEl.textContent = weapon.name;
  titleEl.style.color = rarity.color;

  // Single clean Iconic/Secret celebration banner (★ reserved strictly for Coins)
  const starBanner = document.getElementById("mStarRevealBanner");
  const heroShowcase = document.getElementById("mHeroShowcase");
  const burstLayer = document.getElementById("mStarBurstLayer");
  const isSpecialCelebrate = !!(isNew && (isNewStar || isNewEgg));
  if (previewWrap) {
    previewWrap.classList.toggle("star-showcase", !!(weapon.isStar || weapon.isEasterEgg));
    previewWrap.classList.toggle("new-star-discovery", isSpecialCelebrate);
  }
  if (heroShowcase) {
    heroShowcase.classList.toggle("star-showcase", !!(weapon.isStar || weapon.isEasterEgg));
  }
  if (starBanner) {
    if (isNewStar) {
      starBanner.style.display = "block";
      starBanner.className = "star-reveal-banner new";
      starBanner.textContent = "✦ NEW ICONIC WEAPON · #" + state.discoveredStars.length + " / " + Object.keys(STAR_RECIPES).length;
    } else if (isNewEgg) {
      starBanner.style.display = "block";
      starBanner.className = "star-reveal-banner egg";
      starBanner.textContent = "SECRET WEAPON DISCOVERED!";
    } else if (weapon.isStar) {
      starBanner.style.display = "block";
      starBanner.className = "star-reveal-banner known";
      starBanner.textContent = "✦ ICONIC RECIPE · +12% POWER";
    } else {
      starBanner.style.display = "none";
    }
  }
  if (burstLayer) {
    burstLayer.innerHTML = "";
    if (isSpecialCelebrate && !(SFX.isReducedMotion && SFX.isReducedMotion())) {
      const starTotal = 12;
      for (let si = 0; si < starTotal; si++) {
        const sp = document.createElement("span");
        sp.className = "star-particle";
        sp.textContent = "★";
        const ang = (si / starTotal) * Math.PI * 2 + ((si % 2) * 0.14);
        const dist = 58 + (si % 3) * 16;
        sp.style.setProperty("--tx", Math.round(Math.cos(ang) * dist) + "px");
        sp.style.setProperty("--ty", Math.round(Math.sin(ang) * dist) + "px");
        sp.style.animationDelay = (si * 18) + "ms";
        burstLayer.appendChild(sp);
      }
      setTimeout(() => { if (burstLayer) burstLayer.innerHTML = ""; }, 920);
    }
  }
  document.getElementById("mWeaponCombo").textContent = weapon.itemNames.join(" + ");
  document.getElementById("mWeaponDesc").textContent = weapon.desc;

  const pwr = BattleSystem.getWeaponCombatPower(weapon);
  const mDef = typeof weapon.defense === "number" ? weapon.defense : 50;
  const mHp = BattleSystem.getWeaponMaxHp ? BattleSystem.getWeaponMaxHp(weapon) : 200;
  const mSpd = BattleSystem.getSpeedBand(weapon.speed);
  const mCrit = TypeSystem.precisionBand(typeof weapon.precision === "number" ? weapon.precision : 50);
  const pEl = document.getElementById("mPowerNum");
  const dEl = document.getElementById("mDefNum");
  const spEl = document.getElementById("mSpdNum");
  const crEl = document.getElementById("mCritNum");
  const trRow = document.getElementById("mTraitRow");
  if (pEl) pEl.textContent = String(pwr);
  if (dEl) dEl.textContent = mDef + " (" + mHp + ")";
  if (spEl) spEl.textContent = mSpd.label;
  if (crEl) crEl.textContent = mCrit.label;
  if (trRow) {
    const baseTrHtml = renderTraitsHtml(weapon.traits);
    if (weapon.bonusTrait && isNew) {
      trRow.innerHTML =
        '<div class="bonus-trait-callout">' +
          '<span class="bonus-trait-heading">&#10024; BONUS TRAIT!</span>' +
          '<span class="bonus-trait-chip-slot">' + baseTrHtml + '</span>' +
        '</div>';
    } else {
      trRow.innerHTML = baseTrHtml;
    }
  }

  if (!isNew && SFX.open) SFX.open();

  // Restore persisted buyers & craving for this Rack weapon (prevents free reroll exploit)
  hydrateBuyerState(weapon.uid ? getRackEntry(weapon.uid) : null);

  document.getElementById("weaponModal").classList.add("open");
  syncModalBodyClass();
  DummyArena.open(weapon, { delayAutoHitMs: isSpecialCelebrate ? 1100 : 560 });
  startWeaponPreviewLoop();

  const isUnsellable = isUnsellableWeapon(weapon);
  const goShopBtnEl = document.getElementById("goShopBtn");
  if (goShopBtnEl) {
    if (isUnsellable) {
      goShopBtnEl.textContent = "SCRAP";
      goShopBtnEl.className = "btn btn-ghost btn-cta-sm act-scrap";
    } else {
      goShopBtnEl.textContent = "SELL";
      goShopBtnEl.className = "btn btn-gold btn-cta-sm";
    }
  }

  const musicSyncOpts = options && options.keepVictoryMusic ? { keepVictoryMusic: true } : undefined;
  if (options.startOnSell && !isUnsellable) {
    document.getElementById("phaseTest").style.display = "none";
    document.getElementById("phaseSell").style.display = "block";
    syncAmbientMusicState(musicSyncOpts);
    showBuyer();
  } else {
    document.getElementById("phaseTest").style.display = "block";
    document.getElementById("phaseSell").style.display = "none";
    syncAmbientMusicState(musicSyncOpts);
  }
}

function calcOffer(customer, weapon, craving, jitterOverride) {
  const paidCost = (weapon && typeof weapon.paidCraftCost === "number")
    ? weapon.paidCraftCost
    : (weapon && typeof weapon.craftCost === "number" ? weapon.craftCost : 0);
  const isSellable = !(weapon && (weapon.isSellable === false || paidCost <= 0));
  const streak = BattleSystem.getStreakChallenge(weapon.wins || 0);
  const sat = getMarketSaturation(weapon);
  const cravingMatch = !!(craving && weapon.mutation && !weapon.mutationDepleted && weapon.mutation.id === craving.id);
  if (!isSellable) {
    return {
      price: 0,
      paidCost: 0,
      salvageCap: 0,
      salvagePct: 0,
      isUnsellable: true,
      cravingMatch: false,
      streak: streak,
      sat: sat
    };
  }
  let mult = customer.calcMult(weapon);
  if (Array.isArray(weapon.traits)) {
    if (weapon.traits.indexOf("STINKY") !== -1 && (customer.id === "clown" || customer.id === "alien" || customer.id === "scientist")) {
      mult += 0.10;
    }
    if (weapon.traits.indexOf("ROYAL") !== -1 && (customer.id === "collector" || customer.id === "knight" || customer.id === "dj")) {
      mult += 0.10;
    }
  }
  mult *= streak.resaleMult;
  mult *= sat.mult;
  if (weapon.dummyStamp === "GOLD CRUSHER") mult *= 1.10;
  else if (weapon.dummyStamp) mult *= 1.05;
  if (cravingMatch) mult *= 1.25;
  const jitter = typeof jitterOverride === "number" ? jitterOverride : (0.93 + Math.random() * 0.14);
  const effMult = mult * jitter;
  // Plan 3 §2: strictly clamp recoup rate inside [24%..50%] and hard-cap floor(paidCraftCost * 0.50)!
  const salvageCap = Math.floor(paidCost * 0.50);
  const norm = Math.max(0, Math.min(1, (effMult - 0.72) / 1.15));
  const rate = Math.min(0.50, 0.24 + norm * 0.26);
  const price = salvageCap >= 1 ? Math.max(1, Math.min(salvageCap, Math.round(paidCost * rate))) : 0;
  const actualPct = paidCost > 0 ? Math.min(50, Math.round((price / paidCost) * 100)) : 0;
  return {
    price: price,
    paidCost: paidCost,
    salvageCap: salvageCap,
    salvagePct: actualPct,
    isUnsellable: false,
    cravingMatch: cravingMatch,
    streak: streak,
    sat: sat
  };
}

function showBuyer() {
  const c = buyerQueue[buyerIndex];
  const res = calcOffer(c, currentWeapon, currentCraving, buyerJitters[buyerIndex]);
  currentOffer = res.price;

  const sBanner = document.getElementById("sellStreakBanner");
  if (sBanner) {
    if (res.streak.wins > 0) {
      sBanner.style.display = "block";
      sBanner.textContent = "CHAMPION VALUE: " + res.streak.wins + " WIN" + (res.streak.wins === 1 ? "" : "S") + " (+" + Math.round((res.streak.resaleMult - 1) * 100) + "% RESALE BONUS!)";
    } else {
      sBanner.style.display = "none";
    }
  }

  document.getElementById("custCountBadge").textContent = "BUYER " + (buyerIndex + 1) + " OF " + buyerQueue.length;

  // Populate selling weapon summary & attributes
  const swImg = document.getElementById("sellWeaponImg");
  const swName = document.getElementById("sellWeaponName");
  const swRarity = document.getElementById("sellWeaponRarity");
  const swMut = document.getElementById("sellWeaponMut");
  const swItems = document.getElementById("sellWeaponItems");
  const swAttrs = document.getElementById("sellWeaponAttrs");
  if (currentWeapon) {
    const rarity = getWeaponRarity(currentWeapon);
    const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(currentWeapon.key);
    const isHDSmooth = !isHD && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(currentWeapon.key);
    if (swImg) {
      swImg.src = FusionRenderer.getWeaponSnapshotURL(currentWeapon);
      swImg.className = "sell-weapon-img " + rarity.frameCls + (isHD ? " hd-art" : (isHDSmooth ? " hd-smooth" : ""));
      swImg.onclick = (e) => { e.stopPropagation(); openWeaponInspect(currentWeapon); };
    }
    const swCard = document.getElementById("sellWeaponCard");
    if (swCard) {
      swCard.onclick = () => openWeaponInspect(currentWeapon);
    }
    if (swName) {
      swName.textContent = currentWeapon.name;
      swName.style.color = rarity.color;
    }
    if (swRarity) {
      swRarity.textContent = rarity.label;
      swRarity.className = "badge " + rarity.cls;
    }
    if (swMut) {
      if (currentWeapon.mutation) {
        swMut.style.display = "inline-block";
        swMut.textContent = currentWeapon.mutation.name.toUpperCase();
        swMut.style.background = currentWeapon.mutation.color;
        swMut.style.color = "#120d1d";
      } else {
        swMut.style.display = "none";
      }
    }
    if (swItems) {
      swItems.textContent = currentWeapon.itemNames.join(" + ") + " · Tier " + currentWeapon.maxTier;
    }
    if (swAttrs) {
      const swDef = typeof currentWeapon.defense === "number" ? currentWeapon.defense : 50;
      const swHp = BattleSystem.getWeaponMaxHp ? BattleSystem.getWeaponMaxHp(currentWeapon) : 200;
      const swSpd = BattleSystem.getSpeedBand(currentWeapon.speed);
      swAttrs.innerHTML =
        '<span class="attr-chip eff">PWR ' + BattleSystem.getWeaponCombatPower(currentWeapon) + '</span>' +
        '<span class="attr-chip">DEF ' + swDef + ' (' + swHp + ' HP)</span>' +
        '<span class="attr-chip">' + swSpd.label + '</span>' +
        (currentWeapon.dummyStamp ? '<span class="attr-chip" style="color:var(--gold);border-color:var(--gold);">' + currentWeapon.dummyStamp + '</span>' : '');
    }
  }

  const cImg = document.getElementById("cImg");
  cImg.src = SpriteEngine.getCustomerURL(c.id);
  cImg.classList.toggle("hd-portrait", !!(SpriteEngine.hasHDCustomer && SpriteEngine.hasHDCustomer(c.id)));
  document.getElementById("cName").textContent = c.name;
  const cTraitEl = document.getElementById("cTrait");
  if (cTraitEl) {
    if (Array.isArray(c.prefs) && c.prefs.length) {
      cTraitEl.innerHTML = '<div class="cust-prefs-row">' + c.prefs.map(p =>
        '<span class="cust-pref-chip ' + (p.kind === "dislike" ? "dislike" : "like") + '">' +
        (p.kind === "dislike" ? "&#10005; " : "&#9829; ") + p.label + '</span>'
      ).join("") + '</div>';
    } else {
      cTraitEl.textContent = c.trait;
    }
  }
  document.getElementById("cQuote").textContent = '"' + c.quote(currentWeapon) + '"';
  const cOfferEl = document.getElementById("cOffer");
  if (cOfferEl) cOfferEl.innerHTML = res.isUnsellable ? "&#9733; 0" : ("&#9733; " + currentOffer);

  const cravBanner = document.getElementById("cravingBanner");
  if (currentCraving && res.cravingMatch) {
    cravBanner.style.display = "flex";
    cravBanner.className = "craving-banner matched";
    document.getElementById("cravingText").textContent = "CRAVING: " + currentCraving.name.toUpperCase() + " (+25% BONUS)";
    document.getElementById("cravingStatus").textContent = "MATCHED";
  } else {
    cravBanner.style.display = "none";
  }

  const ratio = res.isUnsellable ? 0 : (currentOffer / Math.max(1, res.salvageCap || 1));
  currentOfferMeta = { ratio: ratio, cravingMatch: res.cravingMatch, isUnsellable: !!res.isUnsellable, salvagePct: res.salvagePct || 0 };
  const noteEl = document.getElementById("cNote");
  if (res.isUnsellable) { noteEl.textContent = "Free Starter · Scrap to free slot"; noteEl.style.color = "var(--muted)"; }
  else if (res.salvagePct >= 47) { noteEl.textContent = "MAX SALVAGE!"; noteEl.style.color = "var(--gold)"; }
  else if (res.cravingMatch) { noteEl.textContent = "Craving Bonus"; noteEl.style.color = "var(--gold)"; }
  else if (res.salvagePct >= 40) { noteEl.textContent = "Top Salvage"; noteEl.style.color = "var(--green)"; }
  else if (res.salvagePct <= 29) { noteEl.textContent = "Lowball Salvage"; noteEl.style.color = "var(--red)"; }
  else { noteEl.textContent = "Fair Salvage"; noteEl.style.color = "var(--cyan)"; }
  if (typeof SFX !== "undefined" && SFX.buyerReaction && !res.isUnsellable) {
    if (res.cravingMatch || res.salvagePct >= 47) SFX.buyerReaction("jackpot");
    else if (res.salvagePct <= 29) SFX.buyerReaction("lowball");
  }

  const satTag = document.getElementById("cSatTag");
  if (satTag) {
    if (!res.isUnsellable && res.sat && res.sat.count > 0) {
      satTag.style.display = "inline-block";
      satTag.textContent = res.sat.label;
      satTag.className = "offer-sat-tag" + (res.sat.count >= 2 ? " severe" : "");
    } else {
      satTag.style.display = "none";
    }
  }

  const pLine = document.getElementById("cProfitLine");
  if (pLine) {
    if (res.isUnsellable) {
      pLine.style.display = "block";
      pLine.innerHTML = '<span class="salvage-cap-note">Free T0 starter &middot; ★0 salvage value</span>';
    } else {
      pLine.style.display = "block";
      const cls = res.salvagePct >= 47 ? "salvage-cap-note maxed" : "salvage-cap-note";
      pLine.innerHTML = '<span class="' + cls + '">Spent &#9733;' + res.paidCost + ' &middot; Recoup ' + res.salvagePct + '% (Max 50%)</span>';
    }
  }

  document.getElementById("acceptOfferBtn").textContent = res.isUnsellable ? "SCRAP (FREE)" : ("SELL · ★" + currentOffer);

  // Smooth buyer arrival & price-stamp juice
  popElement(document.querySelector("#phaseSell .customer-card"), "buyer-enter");
  popElement(document.getElementById("cOffer"), "offer-stamp");

  const remaining = buyerQueue.length - 1 - buyerIndex;
  const nextBtn = document.getElementById("nextBuyerBtn");
  if (remaining > 0) {
    nextBtn.disabled = false;
    nextBtn.textContent = "NEXT BUYER (" + remaining + " LEFT)";
  } else {
    nextBtn.disabled = true;
    nextBtn.textContent = "FINAL BUYER";
  }
}

/* ============================================================================
   EVENT WIRING
============================================================================ */
document.getElementById("arsenalFuseBtn").addEventListener("click", () => {
  if (!state.fusionUnlocked) {
    if (SFX.tap) SFX.tap();
    openShopGearTab();
    showToast("Unlock Master Fusion License in SHOP > GEAR at Tier 14!");
    return;
  }
  openFuseModal();
});
document.getElementById("closeFuseModalBtn").addEventListener("click", closeFuseModal);
document.getElementById("fuseModal").addEventListener("click", (e) => {
  if (e.target && e.target.id === "fuseModal") closeFuseModal();
});
document.getElementById("fuseSlot0").addEventListener("click", () => {
  if (fuseSlots[0]) { if (SFX.unslot) SFX.unslot(0); else SFX.tap(); fuseSlots[0] = null; renderFuseModal(); }
});
document.getElementById("fuseSlot1").addEventListener("click", () => {
  if (fuseSlots[1]) { if (SFX.unslot) SFX.unslot(1); else SFX.tap(); fuseSlots[1] = null; renderFuseModal(); }
});
document.getElementById("fuseSwapBtn").addEventListener("click", () => {
  if (fuseSlots[0] && fuseSlots[1] && fuseSlots[0] !== fuseSlots[1]) {
    fuseSlots = [fuseSlots[1], fuseSlots[0]];
    SFX.slot(0);
    renderFuseModal([0, 1, 2]);
  }
});
document.getElementById("fuseSlotPreview").addEventListener("click", () => {
  const el = document.getElementById("fuseSlotPreview");
  const pw = el ? el._previewWeapon : null;
  if (pw) openWeaponInspect(pw, { hideMutate: true });
});
document.getElementById("confirmFuseBtn").addEventListener("click", () => {
  if (isForging) return;
  const wA = fuseSlots[0] ? getRackWeaponByUid(fuseSlots[0]) : null;
  const wB = fuseSlots[1] ? getRackWeaponByUid(fuseSlots[1]) : null;
  if (!wA || !wB || wA.uid === wB.uid) return;
  if (wA.isSecretOneShot || wB.isSecretOneShot) {
    if (SFX.denied) SFX.denied();
    showToast("Secret 1-use weapons cannot be fused!");
    return;
  }
  if (Math.max(wA.fusionDepth || 0, wB.fusionDepth || 0) + 1 > MAX_FUSION_GEN) {
    if (SFX.denied) SFX.denied();
    showToast("Max Gen II fusion reached!");
    return;
  }
  const fCost = getWeaponFusionCost(wA, wB, null);
  if (state.coins < fCost.total) {
    if (SFX.denied) SFX.denied();
    syncModalCoinPills(0, { flashDeny: true });
    showToast("Need " + (fCost.total - state.coins) + " more coins to fuse!");
    return;
  }
  const hybrid = fuseWeapons(wA, wB, null);
  if (!hybrid) { renderFuseModal(); return; }
  isForging = true;
  closeModalEl("fuseModal");
  syncModalBodyClass();
  const leftUrl = FusionRenderer.getWeaponSnapshotURL(wA);
  const rightUrl = FusionRenderer.getWeaponSnapshotURL(wB);
  const resultUrl = FusionRenderer.getWeaponSnapshotURL(hybrid);
  playForgeAnimation({ isFuse: true, isSpecial: true, leftUrl: leftUrl, rightUrl: rightUrl, resultUrl: resultUrl, accentColor: "#ff79c6" }, () => {
    isForging = false;
    state.coins = Math.max(0, state.coins - fCost.total);
    syncModalCoinPills(-fCost.total);
    let refunded = 0;
    [wA, wB].forEach(pw => {
      if (pw.insured) { state.shields = Math.min(BattleSystem.MAX_SHIELDS, state.shields + 1); refunded++; }
      if ((pw.wins || 0) >= 1) recordHallOfFame(pw, "FUSED", 0);
    });
    const kA = ensureEntryKits(getRackEntry(wA.uid));
    const kB = ensureEntryKits(getRackEntry(wB.uid));
    const carriedKits = {
      brace: (kA.brace || 0) + (kB.brace || 0),
      parry: (kA.parry || 0) + (kB.parry || 0),
      counter: (kA.counter || 0) + (kB.counter || 0)
    };
    removeRackWeapon(wA.uid);
    removeRackWeapon(wB.uid);
    const uid = "wf_" + Date.now() + "_" + Math.floor(Math.random() * 100000);
    hybrid.uid = uid;
    hybrid.wins = 0;
    hybrid.insured = false;
    hybrid.bestUpsetOdds = 100;
    const freshBuyers = rollBuyerState(state.unlockedMutations || ["fizzy"], state.shopCravingId);
    state.rack.push({
      uid: uid,
      kind: "fused",
      fusionDepth: hybrid.fusionDepth,
      parents: hybrid.parents,
      items: hybrid.items.slice(),
      veteranRank: 0,
      isVeteran: false,
      veteranTrait: null,
      isVeteranFusion: !!hybrid.isVeteranFusion,
      kits: carriedKits,
      mutationId: hybrid.mutation ? hybrid.mutation.id : null,
      mutationCharges: hybrid.mutation ? hybrid.mutationCharges : 0,
      mutationMaxCharges: hybrid.mutation ? hybrid.mutationMaxCharges : 0,
      paidCraftCost: typeof hybrid.paidCraftCost === "number" ? hybrid.paidCraftCost : fCost.total,
      isSellable: hybrid.isSellable !== false,
      wins: 0,
      insured: false,
      bestUpsetOdds: 100,
      dummyStamp: null,
      buyerIds: freshBuyers.buyerIds,
      buyerIndex: freshBuyers.buyerIndex,
      buyerJitters: freshBuyers.buyerJitters,
      cravingId: freshBuyers.cravingId
    });
    selectedFighterUid = uid;
    state.fusedCount = (state.fusedCount || 0) + 1;
    state.craftedCount++;
    fuseSlots = [null, null];
    selectedMutationId = null;
    saveState();
    renderHUD();
    renderSlots();
    renderItemGrid();
    renderRack();
    showToast("FUSED GEN " + hybrid.fusionDepth + ": " + hybrid.name + (refunded ? (" (+" + refunded + " shield returned)") : ""));
    openWeaponModal(hybrid, { isNew: true, alreadyPersisted: true, startOnSell: false, skipForgeSfx: true });
  });
});
document.querySelectorAll("#dexCategoryTabs .dex-cat-tab").forEach(btn => {
  btn.addEventListener("click", () => {
    if (SFX.nav) SFX.nav(); else SFX.tap();
    const nextCat = btn.getAttribute("data-dex-cat") || "stars";
    dexCategory = nextCat;
    dexSelectedItemId = null;
    dexDiscoveredPage = 1;
    renderDexFilters();
    renderDex();
  });
});

document.getElementById("slot0").addEventListener("click", () => {
  if (slots[0]) {
    if (SFX.unslot) SFX.unslot(0); else SFX.tap();
    slots[0] = null;
    renderSlots();
    renderItemGrid();
  }
});
document.getElementById("slot1").addEventListener("click", () => {
  if (slots[1]) {
    if (SFX.unslot) SFX.unslot(1); else SFX.tap();
    slots[1] = null;
    renderSlots();
    renderItemGrid();
  }
});
document.getElementById("swapSlotsBtn").addEventListener("click", () => {
  if (slots[0] && slots[1]) {
    slots = [slots[1], slots[0]];
    SFX.slot(0);
    renderSlots([0, 1, 2]);
    renderItemGrid();
  }
});
document.getElementById("slotPreview").addEventListener("click", () => {
  const el = document.getElementById("slotPreview");
  const w = el ? el._previewWeapon : null;
  if (w) {
    openWeaponInspect(w, { hideMutate: true });
  } else if (el && el.dataset.previewState === "mystery") {
    SFX.tap();
    showToast("Forge to discover!");
  }
});
document.getElementById("mMutateBtn").addEventListener("click", () => {
  if (currentWeapon && currentWeapon.uid) {
    openWeaponMutationModal(currentWeapon.uid);
  }
});
document.getElementById("closeMutBtn").addEventListener("click", () => {
  if (SFX.close) SFX.close(); else SFX.tap();
  closeModalEl("mutModal");
  syncModalBodyClass();
});

document.getElementById("randomBtn").addEventListener("click", () => {
  if (SFX.randomize) SFX.randomize(); else SFX.slot();
  const pool = state.unlocked.filter(id => {
    const it = typeof getItem === "function" ? getItem(id) : null;
    return it && !it.isConsumableBooster;
  });
  if (pool.length < 2) return;
  const a = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
  const b = pool[Math.floor(Math.random() * pool.length)];
  slots = [a, b];
  renderSlots([0, 1]);
  renderItemGrid();
});

function playForgeAnimation(opts, onDone) {
  const overlay = document.getElementById("forgeStageOverlay");
  const canvas = document.getElementById("forgeAnvilCanvas");
  const labelEl = document.getElementById("forgeStageLabel");
  const skipEl = document.getElementById("forgeSkipHint");
  const reduced = isReducedMotionNow();
  const isSpecial = !!(opts && opts.isSpecial);
  const isFuse = !!(opts && opts.isFuse);
  const totalMs = reduced ? 420 : (isSpecial ? 3100 : 2680);

  if (!overlay || !canvas) {
    if (typeof onDone === "function") onDone();
    return;
  }

  const ctx = canvas.getContext("2d");
  const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  const LW = 320, LH = 250;
  const CX = LW / 2;
  const ANVIL_Y = 224;
  const CORE_Y = 138;
  const REVEAL_Y = 112;
  canvas.width = Math.round(LW * dpr);
  canvas.height = Math.round(LH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const leftImg = new Image();
  const rightImg = new Image();
  if (opts && opts.leftUrl) leftImg.src = opts.leftUrl;
  if (opts && opts.rightUrl) rightImg.src = opts.rightUrl;
  const resultImg = new Image();
  if (opts && opts.resultUrl) resultImg.src = opts.resultUrl;
  const accent = (opts && opts.accentColor) || "#ffca3a";

  // Beat-locked choreography shared with audio cues (50ms clean silence pocket before impact, +280ms impact -> reveal)
  const mergeEnd = 620;
  const slam1T = 1080;
  const slam1ImpactT = 1160;
  const slam1FreezeEnd = 1250;
  const slamT = isSpecial ? 1740 : 1580;
  const slamImpactT = isSpecial ? 1820 : 1660;
  const slamFreezeEnd = isSpecial ? 1940 : 1760;
  const revealT = isSpecial ? 2100 : 1940;

  overlay.classList.add("open");
  if (typeof BackgroundStage !== "undefined" && BackgroundStage.sync) BackgroundStage.sync();
  if (labelEl) labelEl.textContent = isFuse ? "FUSING WEAPONS..." : "HEATING ANVIL...";
  if (skipEl) skipEl.style.opacity = reduced ? "0.9" : "0.35";
  const initialWindupSec = ((isSpecial ? slam1ImpactT : slamImpactT) - 50) / 1000;
  if (!reduced && typeof SFX !== "undefined" && SFX.forgeWindup) SFX.forgeWindup(isFuse, initialWindupSec);

  let done = false;
  let slam1Played = false;
  let windup2Started = false;
  let slam2Played = false;
  let revealPlayed = false;
  let raf = null;
  const start = performance.now();
  const sparks = [];
  for (let i = 0; i < 32; i++) {
    const a = -Math.PI + (i / 32) * Math.PI * 1.45 + (Math.random() - 0.5) * 0.4;
    sparks.push({
      ang: a,
      spd: 2.6 + Math.random() * 5.2,
      len: 7 + Math.random() * 10,
      w: 2.2 + Math.random() * 2.2,
      col: i % 3 === 0 ? accent : (i % 3 === 1 ? "#fff7b2" : "#ff9f43")
    });
  }

  function triggerForgeSlam(finalImpact) {
    if (!finalImpact && !slam1Played) {
      slam1Played = true;
      if (typeof SFX !== "undefined") {
        if (SFX.forgeAnvilHit) SFX.forgeAnvilHit();
        else if (SFX.forge) SFX.forge(isFuse, false);
      }
    }
    if (finalImpact && !slam2Played) {
      slam2Played = true;
      if (typeof SFX !== "undefined" && SFX.forge) SFX.forge(isFuse, isSpecial);
    }
  }

  function triggerForgeReveal(delaySec) {
    if (revealPlayed) return;
    revealPlayed = true;
    const d = Math.max(0, delaySec || 0);
    if (typeof SFX !== "undefined" && SFX.forgeReveal) SFX.forgeReveal(isFuse, isSpecial, { delay: d });
    if (isFuse) {
      if (typeof SFX !== "undefined" && SFX.fusionReveal) SFX.fusionReveal();
      if (typeof Music !== "undefined" && Music.playStinger) Music.playStinger("fusion", -6);
    }
  }

  function finish() {
    if (done) return;
    done = true;
    if (typeof SFX !== "undefined" && SFX.stopForgeWindup) SFX.stopForgeWindup();
    const hadSlam2 = slam2Played;
    if (!hadSlam2) triggerForgeSlam(true);
    if (!revealPlayed) triggerForgeReveal(hadSlam2 ? 0 : 0.24);
    if (raf) cancelAnimationFrame(raf);
    overlay.classList.remove("open");
    if (typeof BackgroundStage !== "undefined" && BackgroundStage.sync) BackgroundStage.sync();
    overlay.removeEventListener("click", onSkip);
    window.removeEventListener("keydown", onKey);
    if (typeof onDone === "function") onDone();
  }
  function onSkip() {
    const elapsed = performance.now() - start;
    if (reduced || elapsed >= 380) finish();
  }
  function onKey(e) {
    if (e.code === "Space" || e.code === "Enter" || e.key === "Escape") {
      e.preventDefault();
      onSkip();
    }
  }
  overlay.addEventListener("click", onSkip);
  window.addEventListener("keydown", onKey);

  const anvilPropImg = (typeof BackgroundStage !== "undefined" && BackgroundStage.getPropImage) ? BackgroundStage.getPropImage("anvil") : null;
  const hammerPropImg = (typeof BackgroundStage !== "undefined" && BackgroundStage.getPropImage) ? BackgroundStage.getPropImage("hammer") : null;
  const hearthBgImg = (typeof BackgroundStage !== "undefined" && BackgroundStage.getPropImage) ? BackgroundStage.getPropImage("bg_forge_hearth") : null;
  const anvilHotImg = (typeof SpriteEngine !== "undefined" && SpriteEngine.getUIArtImage) ? SpriteEngine.getUIArtImage("forge_anvil_hot") : null;
  const burstImgs = [
    (typeof SpriteEngine !== "undefined" && SpriteEngine.getUIArtImage) ? SpriteEngine.getUIArtImage("forge_burst_1") : null,
    (typeof SpriteEngine !== "undefined" && SpriteEngine.getUIArtImage) ? SpriteEngine.getUIArtImage("forge_burst_2") : null,
    (typeof SpriteEngine !== "undefined" && SpriteEngine.getUIArtImage) ? SpriteEngine.getUIArtImage("forge_burst_3") : null
  ];
  const revealCrestImg = (typeof SpriteEngine !== "undefined" && SpriteEngine.getUIArtImage) ? SpriteEngine.getUIArtImage("forge_reveal_crest") : null;

  const _preShadowCache = {};
  function getPreShadowedProp(img, key, drawW, drawH, blurPx, offsetY, color) {
    if (!img || !img.complete || img.naturalWidth <= 0 || typeof document === "undefined") return null;
    const w = Math.round(drawW);
    const h = Math.round(drawH);
    const pad = Math.ceil(blurPx * 2 + Math.abs(offsetY) + 4);
    const cKey = key + "_" + w + "x" + h + "_" + blurPx;
    if (_preShadowCache[cKey]) return _preShadowCache[cKey];
    const sc = 2;
    const cw = w + pad * 2;
    const ch = h + pad * 2;
    const off = document.createElement("canvas");
    off.width = cw * sc;
    off.height = ch * sc;
    const octx = off.getContext("2d");
    if (!octx) return null;
    octx.scale(sc, sc);
    octx.shadowColor = color;
    octx.shadowBlur = blurPx;
    octx.shadowOffsetY = offsetY;
    octx.drawImage(img, pad, pad, w, h);
    const entry = { canvas: off, pad: pad, w: cw, h: ch, dw: w, dh: h };
    _preShadowCache[cKey] = entry;
    return entry;
  }

  function drawCartoonHammer(x, y, rot, sx, sy, swingBlur) {
    ctx.save();
    ctx.translate(x, y);
    if (swingBlur > 0.05) {
      // Sweeping golden speed-smear arc trailing the mallet head on downswing
      ctx.save();
      ctx.strokeStyle = "rgba(255, 224, 130, " + (swingBlur * 0.42).toFixed(2) + ")";
      ctx.lineWidth = 18;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, 74, rot - Math.PI / 2, rot - Math.PI / 2 + 0.72, false);
      ctx.stroke();
      ctx.restore();
    }
    ctx.rotate(rot);
    ctx.scale(sx || 1, sy || 1);
    if (hammerPropImg && hammerPropImg.complete && hammerPropImg.naturalWidth > 0) {
      const hh = 104;
      const hw = hh * (hammerPropImg.naturalWidth / hammerPropImg.naturalHeight);
      const baked = getPreShadowedProp(hammerPropImg, "hammer", hw, hh, 10, 4, "rgba(0, 0, 0, 0.48)");
      if (baked) {
        ctx.drawImage(baked.canvas, -baked.dw * 0.5 - baked.pad, -baked.dh * 0.84 - baked.pad, baked.w, baked.h);
      } else {
        ctx.drawImage(hammerPropImg, -hw * 0.5, -hh * 0.84, hw, hh);
      }
      ctx.restore();
      return;
    }
    // Fallback procedural hammer if asset not yet decoded
    ctx.fillStyle = "#d9924c";
    ctx.strokeStyle = "#161020";
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.roundRect(-6.5, -56, 13, 72, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ff5964";
    ctx.beginPath(); ctx.roundRect(-7.5, -8, 15, 24, 5); ctx.fill(); ctx.stroke();
    const hg = ctx.createLinearGradient(-28, -72, 28, -44);
    hg.addColorStop(0, "#eef4ff");
    hg.addColorStop(0.55, "#92a0c2");
    hg.addColorStop(1, "#4e5878");
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.roundRect(-28, -72, 56, 28, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawCartoonAnvil(squashY, hotGlow) {
    ctx.save();
    ctx.translate(CX, ANVIL_Y);
    // Warm hearth floor shadow & bounce glow grounded cleanly inside canvas
    const fg = ctx.createRadialGradient(0, -4, 8, 0, -2, 92);
    fg.addColorStop(0, "rgba(255, 162, 48, " + (0.30 + hotGlow * 0.44).toFixed(2) + ")");
    fg.addColorStop(0.65, "rgba(255, 100, 24, " + (0.10 + hotGlow * 0.16).toFixed(2) + ")");
    fg.addColorStop(1, "rgba(255, 90, 20, 0)");
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.ellipse(0, -2, 92, 18, 0, 0, Math.PI * 2); ctx.fill();

    ctx.scale(1 + (1 - squashY) * 0.42, squashY);
    if (anvilPropImg && anvilPropImg.complete && anvilPropImg.naturalWidth > 0) {
      const aw = 160;
      const ah = aw * (anvilPropImg.naturalHeight / anvilPropImg.naturalWidth);
      const bakedAnvil = getPreShadowedProp(anvilPropImg, "anvil", aw, ah, 14, 6, "rgba(0, 0, 0, 0.58)");
      if (bakedAnvil) {
        ctx.drawImage(bakedAnvil.canvas, -bakedAnvil.dw * 0.50 - bakedAnvil.pad, -bakedAnvil.dh * 0.94 - bakedAnvil.pad, bakedAnvil.w, bakedAnvil.h);
      } else {
        ctx.drawImage(anvilPropImg, -aw * 0.50, -ah * 0.94, aw, ah);
      }
      // Cross-fade bespoke incandescent red-hot anvil sprite as furnace heat builds & hammer lands
      if (anvilHotImg && anvilHotImg.complete && anvilHotImg.naturalWidth > 0 && hotGlow > 0.08) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(0.95, (hotGlow - 0.08) * 1.05));
        ctx.drawImage(anvilHotImg, -aw * 0.50, -ah * 0.94, aw, ah);
        ctx.restore();
      }
      // Subtle additive furnace heat bounce on the striking top face during windup/slam
      if (hotGlow > 0.25) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const topGlow = ctx.createRadialGradient(4, -ah * 0.68, 4, 4, -ah * 0.68, 56);
        topGlow.addColorStop(0, "rgba(255, 212, 110, " + ((hotGlow - 0.25) * 0.52).toFixed(2) + ")");
        topGlow.addColorStop(1, "rgba(255, 130, 36, 0)");
        ctx.fillStyle = topGlow;
        ctx.beginPath(); ctx.ellipse(4, -ah * 0.68, 56, 20, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    // Fallback procedural anvil
    ctx.translate(0, -36);
    const ag = ctx.createLinearGradient(0, -16, 0, 34);
    ag.addColorStop(0, "#4f587a");
    ag.addColorStop(0.45, "#2d334a");
    ag.addColorStop(1, "#1c1f30");
    ctx.fillStyle = ag;
    ctx.strokeStyle = "#120d1d";
    ctx.lineWidth = 4;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(-50, -15); ctx.lineTo(50, -15); ctx.lineTo(72, -6); ctx.lineTo(40, 5);
    ctx.lineTo(29, 23); ctx.lineTo(46, 29); ctx.lineTo(46, 36); ctx.lineTo(-46, 36);
    ctx.lineTo(-46, 29); ctx.lineTo(-29, 23); ctx.lineTo(-38, 5); ctx.lineTo(-70, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function frame(now) {
    if (done) return;
    const elapsed = now - start;
    if (elapsed >= totalMs) {
      finish();
      return;
    }
    if (!reduced && elapsed >= 380 && skipEl) skipEl.style.opacity = "0.9";
    ctx.clearRect(0, 0, LW, LH);

    if (reduced) {
      const p = elapsed / totalMs;
      ctx.globalAlpha = Math.min(1, p * 1.45);
      if (resultImg.complete && resultImg.naturalWidth > 0) {
        const s = 148 + p * 14;
        ctx.drawImage(resultImg, CX - s / 2, REVEAL_Y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
      return;
    }

    // Camera impact trauma shake (uses shared beat constants defined at top of playForgeAnimation)
    let shakeX = 0, shakeY = 0;
    let anvilSquash = 1;
    let hotGlow = elapsed >= 450 ? Math.min(1, (elapsed - 450) / 450) : 0.15;
    if (isSpecial && elapsed >= slam1ImpactT && elapsed < slam1FreezeEnd + 90) {
      const d = 1 - Math.max(0, elapsed - slam1FreezeEnd) / 90;
      shakeX = Math.sin(elapsed * 0.25) * 5.5 * d;
      shakeY = Math.cos(elapsed * 0.31) * 4.5 * d;
      anvilSquash = 1 - 0.13 * d;
    } else if (elapsed >= slamImpactT && elapsed < slamFreezeEnd + 160) {
      const d = 1 - Math.max(0, elapsed - slamFreezeEnd) / 160;
      shakeX = Math.sin(elapsed * 0.28) * (isSpecial ? 8.5 : 6.5) * d;
      shakeY = Math.cos(elapsed * 0.34) * (isSpecial ? 6.5 : 4.8) * d;
      anvilSquash = 1 - (isSpecial ? 0.19 : 0.14) * d;
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // Cozy HD cartoon blacksmith hearth backdrop + breathing molten glow
    if (hearthBgImg && hearthBgImg.complete && hearthBgImg.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(0, 0, LW, LH, 16);
      ctx.clip();
      ctx.globalAlpha = 0.88;
      ctx.drawImage(hearthBgImg, -8, -8, LW + 16, LH + 16);
      ctx.globalAlpha = 1;
      const tint = ctx.createRadialGradient(CX, CORE_Y, 12, CX, CORE_Y, 166);
      tint.addColorStop(0, isFuse ? ("rgba(168, 100, 255, " + (0.14 + hotGlow * 0.28).toFixed(2) + ")") : ("rgba(255, 198, 66, " + (0.12 + hotGlow * 0.26).toFixed(2) + ")"));
      tint.addColorStop(0.6, "rgba(22, 14, 34, 0.28)");
      tint.addColorStop(1, "rgba(12, 9, 20, 0.62)");
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, LW, LH);
      ctx.restore();
    } else {
      const glow = ctx.createRadialGradient(CX, CORE_Y, 10, CX, CORE_Y, 140);
      glow.addColorStop(0, "rgba(255, 198, 66, " + (0.16 + hotGlow * 0.36).toFixed(2) + ")");
      glow.addColorStop(0.55, "rgba(255, 112, 42, " + (0.08 + hotGlow * 0.18).toFixed(2) + ")");
      glow.addColorStop(1, "rgba(24, 16, 26, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(-10, -10, LW + 20, LH + 20);
    }

    drawCartoonAnvil(anvilSquash, hotGlow);

    if (elapsed < mergeEnd) {
      // ACT 1: Ingredients soar along parabolic arcs & fuse!
      const k = elapsed / mergeEnd;
      const e = 1 - Math.pow(1 - k, 3);
      const arcY = -Math.sin(k * Math.PI) * 46;
      const lx = 50 + e * (CX - 54);
      const rx = (LW - 50) - e * (CX - 54);
      const sz = 72 - e * 18;
      if (leftImg.complete && leftImg.naturalWidth > 0) {
        ctx.save(); ctx.translate(lx, CORE_Y - 6 + arcY); ctx.rotate(e * 0.45);
        ctx.drawImage(leftImg, -sz / 2, -sz / 2, sz, sz); ctx.restore();
      }
      if (rightImg.complete && rightImg.naturalWidth > 0) {
        ctx.save(); ctx.translate(rx, CORE_Y - 6 + arcY); ctx.rotate(-e * 0.45);
        ctx.drawImage(rightImg, -sz / 2, -sz / 2, sz, sz); ctx.restore();
      }
    } else if (elapsed < revealT) {
      // ACT 2: Molten core on anvil face + Hammer anticipation wind-up, slam & hit-stop freeze!
      const pulseR = 20 + Math.sin(elapsed * 0.03) * 4 + (isSpecial ? 5 : 0);
      const coreG = ctx.createRadialGradient(CX, CORE_Y, 3, CX, CORE_Y, pulseR * 1.45);
      coreG.addColorStop(0, "#fffbe0");
      coreG.addColorStop(0.45, accent);
      coreG.addColorStop(1, "rgba(255, 130, 36, 0)");
      ctx.fillStyle = coreG;
      ctx.beginPath(); ctx.arc(CX, CORE_Y, pulseR * 1.45, 0, Math.PI * 2); ctx.fill();

      if (isSpecial && elapsed < slam1FreezeEnd) {
        if (elapsed < slam1T) {
          const wk = (elapsed - mergeEnd) / Math.max(1, slam1T - mergeEnd);
          drawCartoonHammer(CX + 46, CORE_Y + 8, 0.16 + wk * 0.66, 1 + wk * 0.05, 1 - wk * 0.05, 0);
        } else {
          if (!slam1Played && elapsed >= slam1ImpactT) {
            triggerForgeSlam(false);
            if (labelEl) labelEl.textContent = "CLANG!!";
          }
          const sk = Math.min(1, (elapsed - slam1T) / Math.max(1, slam1ImpactT - slam1T));
          drawCartoonHammer(CX + 56, CORE_Y + 24, 0.82 - sk * 1.94, 1.08, 0.92, sk < 0.85 ? (1 - sk) : 0);
          if (elapsed >= slam1ImpactT) {
            const rp = Math.min(1, (elapsed - slam1ImpactT) / Math.max(1, slam1FreezeEnd - slam1ImpactT));
            const bIdx = rp < 0.34 ? 0 : (rp < 0.68 ? 1 : 2);
            const bImg = burstImgs[bIdx];
            if (bImg && bImg.complete && bImg.naturalWidth > 0) {
              const bs = 124 + rp * 70;
              ctx.save();
              ctx.globalAlpha = Math.max(0.15, 1 - rp * 0.55);
              ctx.drawImage(bImg, CX - bs / 2, CORE_Y - bs / 2, bs, bs);
              ctx.restore();
            } else {
              const r1 = 16 + rp * 82;
              ctx.strokeStyle = "#fff7b2"; ctx.lineWidth = 4;
              ctx.globalAlpha = Math.max(0, 1 - rp);
              ctx.beginPath(); ctx.arc(CX, CORE_Y, r1, 0, Math.PI * 2); ctx.stroke();
              ctx.globalAlpha = 1;
            }
          }
        }
      } else if (elapsed < slamT) {
        const wStart = isSpecial ? slam1FreezeEnd : mergeEnd;
        const wk = (elapsed - wStart) / Math.max(1, slamT - wStart);
        if (isSpecial) {
          if (labelEl) labelEl.textContent = "SUPERCHARGING...";
          if (!windup2Started) {
            windup2Started = true;
            if (typeof SFX !== "undefined" && SFX.forgeWindup) {
              SFX.forgeWindup(true, Math.max(0.28, (slamImpactT - slam1FreezeEnd - 50) / 1000));
            }
          }
        }
        drawCartoonHammer(CX + 44, CORE_Y + 6, 0.20 + wk * 0.72, 1 + wk * 0.08, 1 - wk * 0.06, 0);
      } else {
        if (!slam2Played && elapsed >= slamImpactT) {
          triggerForgeSlam(true);
          if (labelEl) labelEl.textContent = isFuse ? "CHIMERA FUSED!" : (isSpecial ? "ICONIC FORGED!" : "CLANG!");
        }
        // Downswing (slamT..slamImpactT) then true hit-stop freeze on anvil face (slamImpactT..slamFreezeEnd)!
        const sk = Math.min(1, (elapsed - slamT) / Math.max(1, slamImpactT - slamT));
        drawCartoonHammer(CX + 56, CORE_Y + 24, 0.92 - sk * 2.06, 1.10, 0.90, sk < 0.85 ? (1 - sk) : 0);
        if (elapsed >= slamImpactT) {
          const rp = Math.min(1, (elapsed - slamImpactT) / Math.max(1, revealT - slamImpactT));
          const bIdx = rp < 0.28 ? 0 : (rp < 0.62 ? 1 : 2);
          const bImg = burstImgs[bIdx];
          if (bImg && bImg.complete && bImg.naturalWidth > 0) {
            const bs = (isSpecial ? 154 : 136) + rp * (isSpecial ? 98 : 80);
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - rp * 0.72);
            ctx.drawImage(bImg, CX - bs / 2, CORE_Y - bs / 2, bs, bs);
            ctx.restore();
          }
          ctx.strokeStyle = accent; ctx.lineWidth = 5 * (1 - rp * 0.5);
          ctx.globalAlpha = Math.max(0, 1 - rp);
          ctx.beginPath(); ctx.arc(CX, CORE_Y, 18 + rp * 108, 0, Math.PI * 2); ctx.stroke();
          // Crisp warm impact flash burst during hit-stop & spark burst
          if (elapsed < slamFreezeEnd || rp < 0.45) {
            const flashAlpha = elapsed < slamFreezeEnd ? 0.48 : ((1 - (rp - 0.25) / 0.75) * 0.36);
            ctx.fillStyle = "rgba(255, 250, 210, " + Math.max(0, flashAlpha).toFixed(2) + ")";
            ctx.beginPath(); ctx.arc(CX, CORE_Y - 2, 74, 0, Math.PI * 2); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }
    } else {
      // ACT 3: Ember streaks + God-rays + Elastic Weapon Reveal Pop + Showcase Hold!
      if (!slam2Played) triggerForgeSlam(true);
      if (!revealPlayed) triggerForgeReveal(0);
      const k = (elapsed - revealT) / Math.max(1, totalMs - revealT);
      const pop = k < 0.24
        ? (0.38 + (k / 0.24) * 0.78)
        : (k < 0.42 ? (1.16 - ((k - 0.24) / 0.18) * 0.16) : 1.0);

      // Tapered glowing ember streaks with gravity arc
      const dtSpark = Math.max(0, elapsed - slamImpactT) * 0.032;
      sparks.forEach(sp => {
        const px = CX + Math.cos(sp.ang) * sp.spd * dtSpark;
        const py = CORE_Y + Math.sin(sp.ang) * sp.spd * dtSpark + 0.14 * dtSpark * dtSpark;
        ctx.globalAlpha = Math.max(0, 1 - k * 1.15);
        ctx.strokeStyle = sp.col;
        ctx.lineWidth = sp.w;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - Math.cos(sp.ang) * sp.len, py - Math.sin(sp.ang) * sp.len);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;

      // Bespoke HD golden sunburst reveal crest + spinning rays behind forged weapon
      if (revealCrestImg && revealCrestImg.complete && revealCrestImg.naturalWidth > 0) {
        const crestSize = (isSpecial ? 228 : 198) * Math.min(1.08, 0.55 + k * 0.85);
        ctx.save();
        ctx.translate(CX, REVEAL_Y);
        ctx.rotate(k * (isSpecial ? 1.45 : 0.72));
        ctx.globalAlpha = Math.min(1, k * 2.2) * (isSpecial ? 0.96 : 0.78);
        ctx.drawImage(revealCrestImg, -crestSize / 2, -crestSize / 2, crestSize, crestSize);
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(CX, REVEAL_Y);
        ctx.rotate(k * (isSpecial ? 2.2 : 1.1));
        const rayCount = isSpecial ? 14 : 8;
        for (let ri = 0; ri < rayCount; ri++) {
          ctx.rotate((Math.PI * 2) / rayCount);
          ctx.fillStyle = isSpecial ? "rgba(255, 218, 102, 0.30)" : "rgba(255, 218, 102, 0.14)";
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-12, -110); ctx.lineTo(12, -110); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }

      if (resultImg.complete && resultImg.naturalWidth > 0) {
        const s = 156 * pop;
        const rx = CX - s / 2;
        const ry = REVEAL_Y - s / 2;
        ctx.save();
        ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
        ctx.beginPath();
        ctx.roundRect(rx + 2, ry + 7, s - 4, s - 2, 16);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(rx, ry, s, s, 14);
        ctx.clip();
        ctx.drawImage(resultImg, rx, ry, s, s);
        // Sweeping white-gold specular sheen across the revealed weapon frame
        if (k >= 0.16 && k <= 0.68) {
          const sheenP = (k - 0.16) / 0.52;
          const sx0 = rx - s * 0.4 + sheenP * s * 1.8;
          const sg = ctx.createLinearGradient(sx0 - 18, ry, sx0 + 18, ry + s * 0.6);
          sg.addColorStop(0, "rgba(255, 255, 255, 0)");
          sg.addColorStop(0.5, "rgba(255, 250, 210, 0.48)");
          sg.addColorStop(1, "rgba(255, 255, 255, 0)");
          ctx.fillStyle = sg;
          ctx.fillRect(rx, ry, s, s);
        }
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = isSpecial ? "#ffca3a" : "rgba(255, 226, 150, 0.72)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(rx, ry, s, s, 14);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
}

document.getElementById("forgeBtn").addEventListener("click", () => {
  if (isForging) return;
  if (!slots[0] || !slots[1]) return;
  if (state.rack.length >= state.rackCapacity) {
    if (SFX.denied) SFX.denied();
    showToast("Arsenal full. Fuse or battle a weapon first.");
    return;
  }
  const cost = getWeaponCraftCost(slots[0], slots[1], null);
  if (state.coins < cost.total) {
    if (SFX.denied) SFX.denied();
    showToast("Need " + (cost.total - state.coins) + " more coins to forge this");
    return;
  }

  const itemA = slots[0];
  const itemB = slots[1];
  const weapon = craftWeapon(itemA, itemB, null, { rollBonusTrait: true });
  if (!weapon) { renderSlots(); return; }

  isForging = true;
  const forgeBtn = document.getElementById("forgeBtn");
  if (forgeBtn) { forgeBtn.disabled = true; forgeBtn.innerHTML = "<span>FORGING...</span>"; }
  const rarity = getWeaponRarity(weapon);
  playForgeAnimation({
    isFuse: false,
    isSpecial: !!(weapon.isStar || weapon.isEasterEgg),
    leftUrl: SpriteEngine.getItemURL(itemA),
    rightUrl: SpriteEngine.getItemURL(itemB),
    resultUrl: FusionRenderer.getWeaponSnapshotURL(weapon),
    accentColor: weapon.isEasterEgg ? "#ff79c6" : (weapon.isStar ? "#ffca3a" : (rarity.color || "#4fd1e8"))
  }, () => {
    isForging = false;
    openWeaponModal(weapon, { isNew: true, startOnSell: false, skipForgeSfx: true });
  });
});

document.getElementById("keepRackBtn").addEventListener("click", () => {
  if (SFX.close) SFX.close(); else SFX.tap();
  DummyArena.close();
  stopWeaponPreviewLoop();
  closeModalEl("weaponModal");
  syncModalBodyClass();
  keepVictoryMusic = false;
  syncAmbientMusicState();
  showToast("Saved to Arsenal (" + state.rack.length + "/" + state.rackCapacity + ")");
  renderHUD();
  renderRack();
});

document.getElementById("goBattleBtn").addEventListener("click", () => {
  SFX.tap();
  DummyArena.close();
  stopWeaponPreviewLoop();
  closeModalEl("weaponModal");
  syncModalBodyClass();
  keepVictoryMusic = false;
  syncAmbientMusicState();
  if (currentWeapon && currentWeapon.uid) {
    selectedFighterUid = currentWeapon.uid;
  }
  switchTab("arena");
});

const noticeBuySlotBtn = document.getElementById("noticeBuySlotBtn");
if (noticeBuySlotBtn) {
  noticeBuySlotBtn.addEventListener("click", () => {
    const maxedS = state.rackCapacity >= BattleSystem.MAX_RACK_SLOTS;
    if (maxedS) return;
    const costS = BattleSystem.RACK_SLOT_COSTS[state.rackCapacity - BattleSystem.BASE_RACK_SLOTS];
    if (state.coins >= costS) {
      state.coins -= costS;
      state.rackCapacity++;
      saveState();
      playTierUpAudio();
      showToast("Arsenal expanded to " + state.rackCapacity + " slots!");
      renderHUD();
      renderSlots();
      renderRack();
      renderSupplyShop();
    } else {
      openShopGearTab();
      showToast("Need ★" + costS + " for Arsenal Slot #" + (state.rackCapacity + 1));
    }
  });
}
document.getElementById("noticeGoFuseBtn").addEventListener("click", (e) => {
  const act = e.currentTarget && e.currentTarget.dataset ? e.currentTarget.dataset.act : "";
  if (act === "scrap") {
    const freeIdx = state.rack.findIndex(r => r && (r.isSellable === false || r.paidCraftCost === 0));
    if (freeIdx !== -1) {
      const wFree = hydrateRackWeapon(state.rack[freeIdx]);
      if (wFree && (wFree.wins || 0) >= 1) recordHallOfFame(wFree, "SCRAPPED", 0);
      removeRackWeapon(state.rack[freeIdx].uid);
      saveState();
      if (SFX.unslot) SFX.unslot(); else SFX.tap();
      showToast("Scrapped free starter (slot freed!)");
      renderHUD();
      renderSlots();
      renderRack();
      renderBattleScreen();
      return;
    }
  }
  if (!state.fusionUnlocked) {
    openShopGearTab();
    showToast("Master Fusion License unlocks at Tier 14 in SHOP > GEAR");
    return;
  }
  switchTab("arsenal");
  openFuseModal();
});
document.getElementById("noticeGoBattleBtn").addEventListener("click", () => {
  switchTab("arsenal");
});
document.getElementById("arenaTierPrevBtn").addEventListener("click", () => {
  const cur = getArenaTier();
  if (cur <= 0) return;
  state.selectedArenaTier = cur - 1;
  activeRivals = ensureTierRivals(state.selectedArenaTier);
  if (typeof UIArena !== "undefined") {
    UIArena.setFocusedRivalIndex(UIArena.resolveNextFocusIndex(activeRivals, getTierLadderCleared(state.selectedArenaTier)), activeRivals.length);
  }
  saveState();
  if (SFX.nav) SFX.nav();
  renderBattleScreen();
});
document.getElementById("arenaTierNextBtn").addEventListener("click", () => {
  const cur = getArenaTier();
  const maxT = getMaxUnlockedTier();
  if (cur >= maxT) return;
  state.selectedArenaTier = cur + 1;
  activeRivals = ensureTierRivals(state.selectedArenaTier);
  if (typeof UIArena !== "undefined") {
    UIArena.setFocusedRivalIndex(UIArena.resolveNextFocusIndex(activeRivals, getTierLadderCleared(state.selectedArenaTier)), activeRivals.length);
  }
  saveState();
  if (SFX.nav) SFX.nav();
  renderBattleScreen();
});
document.getElementById("arenaTierJumpBtn").addEventListener("click", () => {
  if (typeof UIDexShop !== "undefined" && UIDexShop.openTierJumpModal) {
    UIDexShop.openTierJumpModal({
      mode: "arena",
      selectedTier: getArenaTier(),
      unlockedTiers: state.unlockedTiers || [0, 1],
      getTierCleared: getTierLadderCleared,
      onOpened: () => syncModalBodyClass(),
      onPick: (tVal) => {
        if ((state.unlockedTiers || []).indexOf(tVal) === -1) return;
        state.selectedArenaTier = tVal;
        activeRivals = ensureTierRivals(tVal);
        if (typeof UIArena !== "undefined") {
          UIArena.setFocusedRivalIndex(UIArena.resolveNextFocusIndex(activeRivals, getTierLadderCleared(tVal)), activeRivals.length);
        }
        saveState();
        syncModalBodyClass();
        renderBattleScreen();
      }
    });
  }
});
document.getElementById("shopTierPrevBtn").addEventListener("click", () => {
  if (shopTierTab <= 1) return;
  if (SFX.nav) SFX.nav();
  shopTierTab--;
  renderSupplyShop();
});
document.getElementById("shopTierNextBtn").addEventListener("click", () => {
  if (shopTierTab >= 20) return;
  if (SFX.nav) SFX.nav();
  shopTierTab++;
  renderSupplyShop();
});
document.getElementById("shopTierJumpBtn").addEventListener("click", () => {
  if (typeof UIDexShop !== "undefined" && UIDexShop.openTierJumpModal) {
    UIDexShop.openTierJumpModal({
      mode: "shop",
      selectedTier: shopTierTab,
      unlockedTiers: state.unlockedTiers || [0, 1],
      getTierOwned: (t) => {
        const list = ITEMS.filter(i => i.tier === t && !i.isWorkshopTool);
        const owned = list.filter(i => state.unlocked.indexOf(i.id) !== -1).length;
        return { owned: owned, total: list.length };
      },
      onOpened: () => syncModalBodyClass(),
      onPick: (tVal) => {
        shopTierTab = tVal;
        syncModalBodyClass();
        renderSupplyShop();
      }
    });
  }
});
document.getElementById("closeTierJumpBtn").addEventListener("click", () => {
  if (SFX.close) SFX.close(); else SFX.tap();
  closeModalEl("tierJumpModal");
  syncModalBodyClass();
});
document.getElementById("tierJumpModal").addEventListener("click", (e) => {
  if (e.target && e.target.id === "tierJumpModal") {
    if (SFX.close) SFX.close(); else SFX.tap();
    closeModalEl("tierJumpModal");
    syncModalBodyClass();
  }
});
document.querySelectorAll("#shopModeTabs .mode-tab").forEach(btn => {
  btn.addEventListener("click", () => {
    if (SFX.nav) SFX.nav(); else SFX.tap();
    setShopSectionTab(btn.getAttribute("data-shop-tab"));
  });
});
document.querySelectorAll("#dexModeTabs .mode-tab").forEach(btn => {
  btn.addEventListener("click", () => {
    if (SFX.nav) SFX.nav(); else SFX.tap();
    setDexModeTab(btn.getAttribute("data-dex-mode"));
    if (dexModeTab === "records") renderHallOfFame();
  });
});
document.querySelectorAll("#pbWagerBar .wager-pill").forEach(btn => {
  btn.addEventListener("click", () => {
    if (SFX.nav) SFX.nav(); else SFX.tap();
    state.wagerMode = btn.getAttribute("data-wager") || "low";
    saveState();
    renderPreBattleModal();
  });
});
document.getElementById("closePreBattleBtn").addEventListener("click", () => closePreBattleModal());
document.getElementById("preBattleModal").addEventListener("click", (e) => {
  if (e.target && e.target.id === "preBattleModal") closePreBattleModal();
});
document.getElementById("pbSwitchFighterBtn").addEventListener("click", (e) => {
  e.stopPropagation();
  openFighterPickerModal(() => renderPreBattleModal());
});
document.getElementById("pbPlayerSide").addEventListener("click", () => {
  const f = selectedFighterUid ? getRackWeaponByUid(selectedFighterUid) : null;
  if (f) openWeaponInspect(f);
});
document.getElementById("pbRivalSide").addEventListener("click", () => {
  if (pendingPreBattleRival && pendingPreBattleRival.weapon) {
    openWeaponInspect(pendingPreBattleRival.weapon, { maskUndiscoveredStar: true });
  }
});
document.getElementById("pbShieldToggleBtn").addEventListener("click", () => {
  const fighter = selectedFighterUid ? getRackWeaponByUid(selectedFighterUid) : null;
  const entry = fighter ? getRackEntry(fighter.uid) : null;
  if (!entry || entry.insured || state.shields <= 0) return;
  state.shields--;
  entry.insured = true;
  saveState();
  if (SFX.tapeAttach) SFX.tapeAttach(); else SFX.shieldSave();
  renderHUD();
  renderBattleScreen();
  renderPreBattleModal();
});
document.getElementById("pbFightBtn").addEventListener("click", () => {
  const rv = pendingPreBattleRival;
  const fighter = selectedFighterUid ? getRackWeaponByUid(selectedFighterUid) : null;
  if (!rv || !fighter) return;
  const wagerOpts = {
    rookieFarmStreak: state.rookieFarmStreak || 0,
    rookieFresh: isRookieFreshComeback(rv.tierCap)
  };
  const ws = BattleSystem.computeWagerSpec(fighter, rv, state.coins, state.wagerMode || "low", wagerOpts);
  if (!ws.affordable) {
    if (SFX.denied) SFX.denied();
    showToast("Need ★" + ws.wagerAmount + " for this wager");
    return;
  }
  closePreBattleModal(true);
  beginBattle(fighter, rv, null, ws);
});
document.getElementById("closeFighterPickerBtn").addEventListener("click", () => closeFighterPickerModal());
document.getElementById("fighterPickerModal").addEventListener("click", (e) => {
  if (e.target && e.target.id === "fighterPickerModal") closeFighterPickerModal();
});
document.getElementById("mInspectStatsBtn").addEventListener("click", () => {
  if (currentWeapon) openWeaponInspect(currentWeapon);
});
function whackDummyNow() {
  if (!currentWeapon) return;
  DummyArena.hit();
  const box = document.getElementById("weaponModalBox");
  box.classList.remove("shake");
  void box.offsetWidth;
  if (currentWeapon.damage >= 45 && !(SFX.isReducedMotion && SFX.isReducedMotion())) box.classList.add("shake");
  if (!currentWeapon.dummyStamp && currentWeapon.uid) {
    let stamp = null;
    if (currentWeapon.damage >= 100) stamp = "OVERKILL";
    else if (currentWeapon.damage === 0) stamp = "COZY";
    if (stamp) {
      currentWeapon.dummyStamp = stamp;
      const entry = getRackEntry(currentWeapon.uid);
      if (entry) {
        entry.dummyStamp = stamp;
        saveState();
      }
      if (SFX.stampEarned) SFX.stampEarned();
      showToast("DUMMY STAMP: " + stamp + " (+5% sale tip!)");
    }
  }
}
const dummyCanvasTap = document.getElementById("dummyCanvas");
if (dummyCanvasTap) {
  dummyCanvasTap.addEventListener("click", whackDummyNow);
}
document.getElementById("infoBtn").addEventListener("click", () => {
  if (currentTab === "info") switchTab(prevMainTab || "forge");
  else switchTab("info");
});
document.getElementById("infoBackBtn").addEventListener("click", () => switchTab(prevMainTab || "forge"));

document.getElementById("rerollRivalsBtn").addEventListener("click", () => {
  const arenaTier = getArenaTier();
  const rCost = BattleSystem.getRerollCost ? BattleSystem.getRerollCost(arenaTier) : BattleSystem.REROLL_COST;
  if (state.coins < rCost) {
    if (SFX.denied) SFX.denied();
    showToast("Need ★" + rCost + " to scout new rivals!");
    return;
  }
  if (SFX.scoutRivals) SFX.scoutRivals(); else SFX.skip();
  state.coins -= rCost;
  const cur = ensureTierRivals(arenaTier);
  const tp = ensureTierProgress(arenaTier);
  const bossEntry = cur[cur.length - 1];
  const freshList = BattleSystem.generateRivals(arenaTier, state.unlockedTiers, state.unlockedMutations, tp, getLoadoutGuardContext());
  for (let si = 0; si < cur.length - 1; si++) {
    cur[si] = freshList[si];
  }
  if (bossEntry && bossEntry.isGateBoss) {
    bossEntry.ladderStage = cur.length - 1;
    bossEntry.reqPrevLabel = cur.length >= 2 && cur[cur.length - 2] ? cur[cur.length - 2].tierLabel : "CONTENDER";
    cur[cur.length - 1] = bossEntry;
  }
  state.tierRivals[String(arenaTier)] = cur;
  activeRivals = cur;
  saveState();
  renderHUD();
  renderBattleScreen();
  showToast("Scouted new Tier " + arenaTier + " challengers!");
});

function bindFastAction(id, fn) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("pointerdown", (e) => {
    if (el.disabled) return;
    e.preventDefault();
    fn();
  });
  el.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && !el.disabled) {
      e.preventDefault();
      fn();
    }
  });
}
bindFastAction("strikeBtn", () => BattleSystem.triggerStrike());
bindFastAction("mutBlastBtn", () => BattleSystem.triggerMutation());
bindFastAction("qteBraceBtn", () => BattleSystem.triggerQte("brace"));
bindFastAction("qteParryBtn", () => BattleSystem.triggerQte("parry"));
bindFastAction("qteCounterBtn", () => BattleSystem.triggerQte("counter"));
bindFastAction("qteTakeHitBtn", () => BattleSystem.triggerQte("take_hit"));
document.getElementById("bPlayerWeaponBtn").addEventListener("click", () => {
  const c = BattleSystem.getActiveCombatants && BattleSystem.getActiveCombatants();
  if (c && c.playerWeapon) openWeaponInspect(c.playerWeapon);
});
document.getElementById("bRivalWeaponBtn").addEventListener("click", () => {
  const c = BattleSystem.getActiveCombatants && BattleSystem.getActiveCombatants();
  if (c && c.rival && c.rival.weapon) openWeaponInspect(c.rival.weapon, { maskUndiscoveredStar: true });
});
document.getElementById("battleCanvas").addEventListener("click", () => BattleSystem.triggerStrike());
document.getElementById("resumeBattleBtn").addEventListener("click", () => {
  const pb = state.pendingBattle;
  document.getElementById("resumeBattleModal").classList.remove("open");
  syncModalBodyClass();
  if (!pb) return;
  const f = getRackWeaponByUid(pb.fighterUid);
  if (!f || !pb.rival) {
    state.pendingBattle = null;
    saveState();
    return;
  }
  beginBattle(f, pb.rival, pb);
});
document.getElementById("forfeitPendingBattleBtn").addEventListener("click", () => {
  const pb = state.pendingBattle;
  state.pendingBattle = null;
  let wpnName = "Weapon";
  let keptShield = false;
  if (pb && pb.fighterUid) {
    const entry = getRackEntry(pb.fighterUid);
    if (entry) {
      const hydrated = hydrateRackWeapon(entry);
      if (hydrated && hydrated.name) wpnName = hydrated.name;
      if (entry.insured) {
        state.shields = Math.min(BattleSystem.MAX_SHIELDS, (state.shields || 0) + 1);
        keptShield = true;
      }
      if ((entry.wins || 0) >= 1 && hydrated) {
        recordHallOfFame(hydrated, "SHATTERED", 0);
      }
      removeRackWeapon(entry.uid);
    }
    state.battlesLost++;
  }
  if (SFX.shatter) SFX.shatter();
  saveState();
  document.getElementById("resumeBattleModal").classList.remove("open");
  syncModalBodyClass();
  renderHUD();
  renderRack();
  renderBattleScreen();
  renderSupplyShop();
  showToast("Forfeited! " + wpnName + " shattered." + (keptShield ? " Shield kept." : ""));
});
let forfeitConfirmTimer = null;
document.getElementById("forfeitBattleBtn").addEventListener("click", (e) => {
  const btn = e.currentTarget;
  if (!btn || btn.disabled) return;
  const lblEl = document.getElementById("forfeitBattleLbl");
  if (btn.dataset.confirming !== "1") {
    SFX.tap();
    btn.dataset.confirming = "1";
    btn.classList.add("confirming");
    const curText = lblEl ? (lblEl.textContent || "EXIT") : (btn.textContent || "EXIT");
    const wagerVal = Number(btn.dataset.wager || 0);
    btn.dataset.origLabel = curText;
    if (lblEl) {
      lblEl.textContent = "SURE?";
    } else {
      btn.textContent = wagerVal > 0 ? ("SURE? -★" + wagerVal) : "SHATTER?";
    }
    showToast(wagerVal > 0 ? ("Tap EXIT again to forfeit (-★" + wagerVal + " & weapon shatters!)") : "Tap EXIT again to forfeit (weapon shatters!)");
    clearTimeout(forfeitConfirmTimer);
    forfeitConfirmTimer = setTimeout(() => {
      if (btn.dataset.confirming === "1") {
        btn.dataset.confirming = "0";
        btn.classList.remove("confirming");
        if (lblEl) lblEl.textContent = btn.dataset.origLabel || "EXIT";
        else btn.textContent = btn.dataset.origLabel || "EXIT";
      }
    }, 3500);
    return;
  }
  clearTimeout(forfeitConfirmTimer);
  btn.dataset.confirming = "0";
  btn.classList.remove("confirming");
  if (lblEl) lblEl.textContent = btn.dataset.origLabel || "EXIT";
  BattleSystem.forfeitBattle();
  document.getElementById("battleModal").classList.remove("open");
  syncAmbientMusicState();
  syncModalBodyClass();
  AppUpdater.flushPendingUpdate();
});
document.getElementById("bDoneBtn").addEventListener("click", () => {
  if (lastBattleOutcome && lastBattleOutcome.outcome === "WIN" && (performance.now() - victoryCardOpenedAt) < 750) {
    return;
  }
  if (pendingRewardQueue.length > 0) {
    stopConfetti(document.getElementById("bResConfetti"));
    flushCoinFlightAndHud();
    showRewardStep(0);
    return;
  }
  if (SFX.close) SFX.close(); else SFX.tap();
  closeBattleAndRewards();
});
document.getElementById("unlockNextBtn").addEventListener("click", () => {
  const nextIdx = pendingRewardIdx + 1;
  if (nextIdx < pendingRewardQueue.length) {
    showRewardStep(nextIdx);
    return;
  }
  const cur = pendingRewardQueue[pendingRewardIdx];
  if (SFX.tap) SFX.tap();
  if (cur && cur.finalShopTier) {
    closeBattleAndRewards("shop", cur.finalShopTier);
  } else {
    closeBattleAndRewards();
  }
});
document.getElementById("unlockSecondaryBtn").addEventListener("click", () => {
  if (SFX.close) SFX.close(); else SFX.tap();
  closeBattleAndRewards();
});
document.getElementById("bSellAfterWinBtn").addEventListener("click", () => {
  if (lastBattleOutcome && lastBattleOutcome.outcome === "WIN" && (performance.now() - victoryCardOpenedAt) < 750) {
    return;
  }
  const uid = lastBattleOutcome && lastBattleOutcome.playerWeapon ? lastBattleOutcome.playerWeapon.uid : null;
  const w = getRackWeaponByUid(uid);
  if (w && isUnsellableWeapon(w)) return;
  SFX.tap();
  keepVictoryMusic = true;
  closeBattleAndRewards(null, null, { keepVictoryMusic: true });
  if (w) {
    openWeaponModal(w, { isNew: false, startOnSell: true, keepVictoryMusic: true });
  } else {
    keepVictoryMusic = false;
    syncAmbientMusicState();
  }
});

document.getElementById("swapDummyBtn").addEventListener("click", () => {
  const owned = Array.isArray(state.unlockedDummies) ? state.unlockedDummies : ["straw"];
  if (owned.length <= 1) return;
  const curIdx = owned.indexOf(state.equippedDummy || "straw");
  const nextId = owned[(curIdx + 1) % owned.length];
  state.equippedDummy = nextId;
  const nextD = DummyArena.setDummy(nextId, true);
  saveState();
  showToast("Target: " + nextD.name + " (" + nextD.physicsType + ")");
});

function onDummyStatus(info) {
  if (!info || !currentWeapon || !currentWeapon.uid) return;
  if (info.destroyed && info.dummyId === "goldtrophy" && currentWeapon.dummyStamp !== "GOLD CRUSHER") {
    currentWeapon.dummyStamp = "GOLD CRUSHER";
    const entry = getRackEntry(currentWeapon.uid);
    if (entry) {
      entry.dummyStamp = "GOLD CRUSHER";
      saveState();
    }
    if (SFX.stampEarned) SFX.stampEarned();
    showToast("GOLD CRUSHER STAMP! (+10% sale tip!)");
  }
}

document.getElementById("goShopBtn").addEventListener("click", () => {
  if (isUnsellableWeapon(currentWeapon)) {
    DummyArena.close();
    stopWeaponPreviewLoop();
    closeModalEl("weaponModal");
    syncModalBodyClass();
    keepVictoryMusic = false;
    syncAmbientMusicState();
    scrapRackWeapon(currentWeapon, "Scrapped free starter (slot freed)");
    return;
  }
  if (SFX.open) SFX.open(); else SFX.tap();
  document.getElementById("phaseTest").style.display = "none";
  document.getElementById("phaseSell").style.display = "block";
  syncAmbientMusicState();
  showBuyer();
});

document.getElementById("backToTestBtn").addEventListener("click", () => {
  SFX.tap();
  document.getElementById("phaseSell").style.display = "none";
  document.getElementById("phaseTest").style.display = "block";
  syncAmbientMusicState();
});

document.getElementById("nextBuyerBtn").addEventListener("click", () => {
  if (buyerIndex < buyerQueue.length - 1) {
    SFX.skip();
    buyerIndex++;
    if (currentWeapon && currentWeapon.uid) {
      const entry = getRackEntry(currentWeapon.uid);
      if (entry) {
        entry.buyerIndex = buyerIndex;
        saveState();
      }
    }
    showBuyer();
  }
});

document.getElementById("acceptOfferBtn").addEventListener("click", () => {
  if (currentOfferMeta && currentOfferMeta.isUnsellable) {
    if (SFX.unslot) SFX.unslot(); else SFX.tap();
    if (currentWeapon && (currentWeapon.wins || 0) >= 1) recordHallOfFame(currentWeapon, "SCRAPPED", 0);
    if (currentWeapon && currentWeapon.uid) removeRackWeapon(currentWeapon.uid);
    saveState();
    DummyArena.close();
    stopWeaponPreviewLoop();
    closeModalEl("weaponModal");
    syncModalBodyClass();
    keepVictoryMusic = false;
    syncAmbientMusicState();
    renderHUD();
    renderSlots();
    renderItemGrid();
    renderRack();
    renderBattleScreen();
    showToast("Scrapped free starter (slot freed)");
    return;
  }
  const isJackpotSale = !!(currentOfferMeta && (currentOfferMeta.cravingMatch || currentOfferMeta.salvagePct >= 47)) || currentOffer >= 150;
  if (isJackpotSale) {
    SFX.coin("jackpot");
    if (typeof Music !== "undefined" && Music.playStinger) Music.playStinger("shop", -4);
  } else {
    SFX.coin();
  }
  state.coins += currentOffer;
  state.totalEarned += currentOffer;
  state.soldCount++;
  if (currentWeapon && currentWeapon.key) {
    if (!state.soldRecipes) state.soldRecipes = {};
    if (!state.soldBaseCounts) state.soldBaseCounts = {};
    const satKey = getSaturationKey(currentWeapon);
    state.soldRecipes[satKey] = (state.soldRecipes[satKey] || 0) + 1;
    state.soldBaseCounts[currentWeapon.key] = (state.soldBaseCounts[currentWeapon.key] || 0) + 1;
  }
  const nextCraving = rollCustomerCraving(state.unlockedMutations || ["fizzy"]);
  state.shopCravingId = nextCraving ? nextCraving.id : null;
  if (currentOffer > state.bestSale) state.bestSale = currentOffer;
  if (currentWeapon && currentWeapon.uid) {
    if ((currentWeapon.wins || 0) >= 1) {
      recordHallOfFame(currentWeapon, "SOLD", currentOffer);
    }
    removeRackWeapon(currentWeapon.uid);
  }
  saveState();

  DummyArena.close();
  stopWeaponPreviewLoop();
  spawnCoinFlight(document.getElementById("acceptOfferBtn"), isJackpotSale ? 9 : 6);
  closeModalEl("weaponModal");
  syncModalBodyClass();
  keepVictoryMusic = false;
  syncAmbientMusicState();
  renderHUD();
  renderSlots();
  renderItemGrid();
  renderRack();
  renderBattleScreen();
  showToast("Sold " + currentWeapon.name + " for +" + currentOffer + " coins!");
});

function openArtZoomModal(weapon) {
  if (!weapon) return;
  clearToast();
  if (SFX.zoom) SFX.zoom(); else SFX.tap();
  const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(weapon.key);
  const isHDVisual = isHD || (FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(weapon));
  const rarity = getWeaponRarity(weapon);
  const rBadge = document.getElementById("artZoomRarity");
  if (rBadge) {
    rBadge.textContent = rarity.label;
    rBadge.className = "badge " + rarity.cls;
  }
  const stageEl = document.getElementById("artZoomStage");
  if (stageEl) {
    stageEl.className = "art-zoom-stage " + rarity.frameCls;
  }
  const imgEl = document.getElementById("artZoomImg");
  imgEl.src = (weapon.fusionDepth >= 1) ? FusionRenderer.getWeaponSnapshotURL(weapon) : (isHDVisual ? FusionRenderer.getHDArtURL(weapon.key) : FusionRenderer.getWeaponSnapshotURL(weapon));
  imgEl.className = isHDVisual ? "hd-smooth" : "pixel-zoom";
  const zTitle = document.getElementById("artZoomTitle");
  zTitle.textContent = weapon.name || "Weapon";
  zTitle.style.color = rarity.color;
  document.getElementById("artZoomCombo").textContent = Array.isArray(weapon.itemNames) ? weapon.itemNames.join(" + ") : (weapon.key || "");
  document.getElementById("artZoomDesc").textContent = weapon.desc || "";
  document.getElementById("artZoomModal").classList.add("open");
  syncModalBodyClass();
}

function closeArtZoomModal() {
  if (SFX.close) SFX.close(); else SFX.tap();
  closeModalEl("artZoomModal");
  const wiModal = document.getElementById("weaponInspectModal");
  const keepPaused = !!(wiModal && wiModal.classList.contains("open"));
  if (!keepPaused && BattleSystem.isActive && BattleSystem.isActive() && BattleSystem.setPaused) {
    BattleSystem.setPaused(false);
  }
  syncModalBodyClass();
}

document.getElementById("weaponPreviewWrap").addEventListener("click", () => {
  if (currentWeapon) openArtZoomModal(currentWeapon);
});
document.getElementById("closeArtZoomBtn").addEventListener("click", closeArtZoomModal);
document.getElementById("artZoomModal").addEventListener("click", (e) => {
  if (e.target && e.target.id === "artZoomModal") closeArtZoomModal();
});

function setToggleButtonState(id, isOn) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.textContent = isOn ? "ON" : "OFF";
  btn.setAttribute("aria-pressed", isOn ? "true" : "false");
  btn.className = "btn " + (isOn ? "btn-green" : "btn-ghost") + " btn-sm setting-toggle-btn";
}

function syncSettingsUI() {
  if (typeof Music !== "undefined") {
    setToggleButtonState("settingMusicBtn", !Music.muted);
    const mPct = Math.round((Music.muted ? 0 : (Music.volume == null ? 0.72 : Music.volume)) * 100);
    const mSlider = document.getElementById("settingMusicVol");
    const mVal = document.getElementById("settingMusicVolVal");
    if (mSlider) mSlider.value = String(Math.round((Music.volume == null ? 0.72 : Music.volume) * 100));
    if (mVal) mVal.textContent = Music.muted ? "MUTE" : (mPct + "%");
  }
  setToggleButtonState("settingSfxBtn", !SFX.muted);
  const sPct = Math.round((SFX.muted ? 0 : (SFX.volume == null ? 0.85 : SFX.volume)) * 100);
  const sSlider = document.getElementById("settingSfxVol");
  const sVal = document.getElementById("settingSfxVolVal");
  if (sSlider) sSlider.value = String(Math.round((SFX.volume == null ? 0.85 : SFX.volume) * 100));
  if (sVal) sVal.textContent = SFX.muted ? "MUTE" : (sPct + "%");
  setToggleButtonState("settingHapticsBtn", !!SFX.hapticsEnabled);
  setToggleButtonState("settingMotionBtn", !!SFX.reduceMotion);
  const cutinBtn = document.getElementById("settingCutinBtn");
  if (cutinBtn) {
    const cm = (SFX.cutinMode || "full").toUpperCase();
    cutinBtn.textContent = cm;
    cutinBtn.className = "btn " + (cm === "FULL" ? "btn-cyan" : (cm === "COMPACT" ? "btn-gold" : "btn-ghost")) + " btn-sm setting-toggle-btn";
  }
  const mmSound = document.getElementById("menuSoundToggleBtn");
  if (mmSound) {
    mmSound.classList.remove("tap-music-prompt");
    const anyOn = !SFX.muted || (typeof Music !== "undefined" && !Music.muted);
    mmSound.textContent = "SOUND: " + (anyOn ? "ON" : "OFF");
    mmSound.setAttribute("aria-pressed", anyOn ? "true" : "false");
  }
  if (typeof document !== "undefined") {
    const isRm = !!(SFX.isReducedMotion && SFX.isReducedMotion());
    if (document.documentElement) document.documentElement.classList.toggle("reduce-motion", isRm);
    if (document.body) document.body.classList.toggle("reduce-motion", isRm);
  }
  if (typeof BackgroundStage !== "undefined" && BackgroundStage.sync) BackgroundStage.sync();
}

document.getElementById("settingMusicBtn").addEventListener("click", () => {
  if (typeof Music !== "undefined" && Music.toggle) Music.toggle();
  syncSettingsUI();
});
document.getElementById("settingMusicVol").addEventListener("input", (e) => {
  if (typeof Music !== "undefined" && Music.setVolume) {
    Music.setVolume(Number(e.target.value) / 100);
  }
  syncSettingsUI();
});
document.getElementById("settingSfxBtn").addEventListener("click", () => {
  SFX.toggle();
  syncSettingsUI();
});
document.getElementById("settingSfxVol").addEventListener("input", (e) => {
  if (SFX.setVolume) {
    SFX.setVolume(Number(e.target.value) / 100);
  }
  syncSettingsUI();
});
document.getElementById("settingHapticsBtn").addEventListener("click", () => {
  if (SFX.toggleHaptics) SFX.toggleHaptics();
  syncSettingsUI();
});
document.getElementById("settingMotionBtn").addEventListener("click", () => {
  if (SFX.toggleReduceMotion) SFX.toggleReduceMotion();
  SFX.tap();
  syncSettingsUI();
});
const _cutinBtnEl = document.getElementById("settingCutinBtn");
if (_cutinBtnEl) {
  _cutinBtnEl.addEventListener("click", () => {
    if (SFX.cycleCutinMode) SFX.cycleCutinMode();
    syncSettingsUI();
  });
}
if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (mq && typeof mq.addEventListener === "function") {
    mq.addEventListener("change", () => syncSettingsUI());
  }
}

document.getElementById("dexSearch").addEventListener("input", (e) => {
  dexSearchQuery = e.target.value;
  dexDiscoveredPage = 1;
  renderDex();
});

function openResetModal() {
  clearToast();
  if (SFX.open) SFX.open(); else SFX.tap();
  document.getElementById("resetModal").classList.add("open");
  syncModalBodyClass();
}

function closeResetModal() {
  if (SFX.close) SFX.close(); else SFX.tap();
  closeModalEl("resetModal");
  syncModalBodyClass();
}

document.getElementById("resetBtn").addEventListener("click", openResetModal);
document.getElementById("cancelResetBtn").addEventListener("click", closeResetModal);
document.getElementById("resetModal").addEventListener("click", (e) => {
  if (e.target && e.target.id === "resetModal") closeResetModal();
});
document.getElementById("confirmResetBtn").addEventListener("click", () => {
  const sid = SaveManager.getActiveSlotId();
  state = defaultState();
  const scReset = rollCustomerCraving(state.unlockedMutations || ["fizzy"]);
  state.shopCravingId = scReset ? scReset.id : null;
  if (sid) SaveManager.overwriteSlot(sid, state);
  slots = [null, null];
  fuseSlots = [null, null];
  selectedMutationId = null;
  selectedFighterUid = null;
  activeRivals = ensureTierRivals(1);
  invTierFilter = -1;
  invElementFilters = [];
  shopTierTab = pickDefaultShopTier();
  dexTierFilter = -1;
  dexCategory = "stars";
  dexSearchQuery = "";
  dexAllSubView = "items";
  dexSelectedItemId = null;
  dexPartnerFilter = "all";
  dexDiscoveredPage = 1;
  DummyArena.setDummy("straw", false);
  document.getElementById("dexSearch").value = "";
  closeResetModal();
  syncSettingsUI();
  syncPlayerAvatarUI();
  lastKnownRank = getRankNumber();
  lastMasteryEarnedCount = countEarnedMastery();
  renderHUD({ skipRankSfx: true });
  dirtyTabs.forge = false;
  dirtyTabs.arena = true;
  dirtyTabs.arsenal = true;
  dirtyTabs.shop = true;
  dirtyTabs.dex = true;
  switchTab("forge");
  showToast("Save slot reset!");
});

  document.getElementById("menuContinueBtn").addEventListener("click", () => {
    const idx = SaveManager.getIndex();
    const lastId = idx.lastPlayedSlotId;
    if (lastId && idx.slots[lastId] && !idx.slots[lastId].incompatible) {
      enterGameWithSlot(lastId);
    } else {
      const fresh = defaultState();
      const sc = rollCustomerCraving(fresh.unlockedMutations);
      fresh.shopCravingId = sc ? sc.id : null;
      SaveManager.createSlot("slot1", fresh, "Slot 1");
      enterGameWithSlot("slot1");
    }
  });
document.getElementById("openSaveSlotsBtn").addEventListener("click", openSaveSlotsModal);
document.getElementById("closeSaveSlotsBtn").addEventListener("click", () => closeSaveSlotsModal());
document.getElementById("saveSlotsModal").addEventListener("click", (e) => {
  if (e.target && e.target.id === "saveSlotsModal") closeSaveSlotsModal();
});
const menuSoundBtnEl = document.getElementById("menuSoundToggleBtn");
if (menuSoundBtnEl) {
  menuSoundBtnEl.addEventListener("click", () => {
    const anyOn = !SFX.muted || (typeof Music !== "undefined" && !Music.muted);
    if (anyOn) {
      if (!SFX.muted) SFX.toggle();
      if (typeof Music !== "undefined" && !Music.muted && Music.toggle) Music.toggle();
    } else {
      if (SFX.muted) SFX.toggle();
      if (typeof Music !== "undefined" && Music.muted && Music.toggle) Music.toggle();
      if (!SFX.muted && SFX.unlockAudio) SFX.unlockAudio();
      if (typeof Music !== "undefined" && !Music.muted && Music.unlockAndResume) {
        Music.unlockAndResume().then(() => syncSettingsUI());
      }
    }
    syncSettingsUI();
  });
}
document.getElementById("goMainMenuBtn").addEventListener("click", returnToMainMenu);
document.getElementById("checkUpdatesBtn").addEventListener("click", () => {
  if (!AppUpdater.isSupportedEnv()) {
    showToast("Offline single-file mode (no update check).");
    return;
  }
  showToast("Checking for updates...");
  AppUpdater.checkNow().then(res => {
    if (res && res.upToDate) showToast("You are on the latest build!");
    else if (res && res.checked === false) showToast("Could not reach update server.");
  });
});
document.getElementById("closeWeaponInspectBtn").addEventListener("click", closeWeaponInspect);
document.getElementById("weaponInspectModal").addEventListener("click", (e) => {
  if (e.target && e.target.id === "weaponInspectModal") closeWeaponInspect();
});
document.getElementById("slotConfirmCancelBtn").addEventListener("click", closeSlotConfirmModal);
document.getElementById("slotConfirmModal").addEventListener("click", (e) => {
  if (e.target && e.target.id === "slotConfirmModal") closeSlotConfirmModal();
});
document.getElementById("slotCopyBackupBtn").addEventListener("click", () => {
  if (!pendingSlotConfirm) return;
  const json = SaveManager.exportSlotJSON(pendingSlotConfirm.slotId);
  if (json && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(json).then(() => showToast("Backup JSON copied!")).catch(() => showToast("Clipboard blocked."));
  } else {
    showToast("No backup available to copy.");
  }
});
document.getElementById("slotConfirmOkBtn").addEventListener("click", () => {
  if (!pendingSlotConfirm) return;
  const { mode, slotId } = pendingSlotConfirm;
  closeSlotConfirmModal();
  if (mode === "delete") {
    SaveManager.deleteSlot(slotId);
    renderMainMenu();
    showToast("Save slot deleted.");
  } else {
    const fresh = defaultState();
    const sc = rollCustomerCraving(fresh.unlockedMutations);
    fresh.shopCravingId = sc ? sc.id : null;
    SaveManager.overwriteSlot(slotId, fresh);
    enterGameWithSlot(slotId);
    showToast("Fresh save started!");
  }
});

// Keyboard accessibility: Escape closes top-most dismissable modal; Enter/Space activates role="button" controls
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const slotModal = document.getElementById("slotConfirmModal");
    if (slotModal && slotModal.classList.contains("open")) {
      e.preventDefault();
      closeSlotConfirmModal();
      return;
    }
    const artModal = document.getElementById("artZoomModal");
    if (artModal && artModal.classList.contains("open")) {
      e.preventDefault();
      closeArtZoomModal();
      return;
    }
    const tjModal = document.getElementById("tierJumpModal");
    if (tjModal && tjModal.classList.contains("open")) {
      e.preventDefault();
      if (SFX.close) SFX.close(); else SFX.tap();
      closeModalEl(tjModal);
      syncModalBodyClass();
      return;
    }
    const wiModal = document.getElementById("weaponInspectModal");
    if (wiModal && wiModal.classList.contains("open")) {
      e.preventDefault();
      closeWeaponInspect();
      return;
    }
    const avModal = document.getElementById("avatarModal");
    if (avModal && avModal.classList.contains("open")) {
      e.preventDefault();
      closeAvatarModal();
      return;
    }
    const oppModal = document.getElementById("opponentDetailModal");
    if (oppModal && oppModal.classList.contains("open")) {
      e.preventDefault();
      closeOpponentDetailModal();
      return;
    }
    const resetModal = document.getElementById("resetModal");
    if (resetModal && resetModal.classList.contains("open")) {
      e.preventDefault();
      closeResetModal();
      return;
    }
    const fpModal = document.getElementById("fighterPickerModal");
    if (fpModal && fpModal.classList.contains("open")) {
      e.preventDefault();
      closeFighterPickerModal();
      return;
    }
    const fuseModalEl = document.getElementById("fuseModal");
    if (fuseModalEl && fuseModalEl.classList.contains("open")) {
      e.preventDefault();
      closeFuseModal();
      return;
    }
    const pbModal = document.getElementById("preBattleModal");
    if (pbModal && pbModal.classList.contains("open")) {
      e.preventDefault();
      closePreBattleModal();
      return;
    }
    const ssModal = document.getElementById("saveSlotsModal");
    if (ssModal && ssModal.classList.contains("open")) {
      e.preventDefault();
      closeSaveSlotsModal();
      return;
    }
    const mutModal = document.getElementById("mutModal");
    if (mutModal && mutModal.classList.contains("open")) {
      e.preventDefault();
      if (SFX.close) SFX.close(); else SFX.tap();
      closeModalEl(mutModal);
      syncModalBodyClass();
    }
  }
});

["slot0", "slot1", "slotPreview", "weaponPreviewWrap"].forEach(id => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      el.click();
    }
  });
});

// Bottom Navigation
document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

// App backgrounding / lifecycle safety
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    saveState();
    stopWeaponPreviewLoop();
  } else {
    if (typeof AvatarComposer !== "undefined" && AvatarComposer.clearCache) {
      AvatarComposer.clearCache();
    }
    syncPlayerAvatarUI();
    if (document.getElementById("weaponModal").classList.contains("open")) {
      startWeaponPreviewLoop();
    }
  }
  if (typeof BackgroundStage !== "undefined" && BackgroundStage.sync) BackgroundStage.sync();
});
window.addEventListener("pagehide", () => {
  saveState();
  stopWeaponPreviewLoop();
});

/* ============================================================================
   WAVE 4B: WARDROBE SHOP, 6 TROPHY DROPS, OPPONENT DEX & AVATAR CREATOR
   ============================================================================ */
function ensureOwnedCosmetics() {
  if (!Array.isArray(state.ownedCosmetics)) state.ownedCosmetics = [];
  return state.ownedCosmetics;
}

function getPersonaTierMap() {
  const map = {};
  if (typeof BattleSystem !== "undefined" && Array.isArray(BattleSystem.TIER_GATE_BOSSES)) {
    BattleSystem.TIER_GATE_BOSSES.forEach(b => {
      if (b && b.customerId) {
        map[b.customerId] = { tier: b.tier || b.unlocksTier - 1 || 1, battleType: b.battleType || "NEUTRAL", name: b.name, sigPair: b.signaturePair || null };
      }
    });
  }
  return map;
}

function countDefeatedOpponents() {
  const dex = state.opponentDex || {};
  let cnt = 0;
  Object.keys(dex).forEach(k => {
    const e = dex[k];
    if (e && ((e.wins || 0) > 0 || e.defeated)) cnt++;
  });
  return cnt;
}

function checkWardrobeTrophies(result) {
  if (!result || result.outcome !== "WIN" || typeof AvatarComposer === "undefined") return;
  const owned = ensureOwnedCosmetics();
  const dex = state.opponentDex || {};
  const koCount = countDefeatedOpponents();
  const isBeat = (cid) => !!(dex[cid] && ((dex[cid].wins || 0) > 0 || dex[cid].defeated));
  const rules = [
    { id: "skin_principal", ok: isBeat("principal") },
    { id: "skin_chef", ok: isBeat("chef") },
    { id: "skin_dj", ok: isBeat("dj") || koCount >= 10 },
    { id: "skin_tesla", ok: isBeat("scientist") },
    { id: "skin_monarch", ok: isBeat("butterscotch") || koCount >= 18 },
    { id: "aura_supernova_wings", ok: !!(result && result.outcome === "WIN" && result.rival && (result.rival.id === "gate_t20" || result.rival.isFinalBoss)) }
  ];
  rules.forEach(r => {
    if (!r.ok || owned.indexOf(r.id) !== -1) return;
    owned.push(r.id);
    const item = AvatarComposer.getWardrobeItem ? AvatarComposer.getWardrobeItem(r.id) : null;
    if (!item) return;
    const pUrl = AvatarComposer.getLayerPreviewURL ? AvatarComposer.getLayerPreviewURL(item.id) : "";
    pendingRewardQueue.push({
      title: "TROPHY UNLOCKED!",
      color: "#ffd447",
      desc: item.name + " · " + (item.tag || "New prestige Avatar cosmetic."),
      visualHtml: pUrl
        ? '<div class="unlock-rival-badge"><img class="unlock-portrait hd-portrait" src="' + pUrl + '" alt="' + item.name + '" /></div>'
        : ''
    });
  });
}

function equipCosmetic(item) {
  if (!item || typeof AvatarComposer === "undefined") return;
  if (!state.avatarConfig) state.avatarConfig = AvatarComposer.createDefaultConfig();
  const cfg = AvatarComposer.normalizeConfig(state.avatarConfig);
  if (item.slot === "skin") cfg.skinId = (cfg.skinId === item.id) ? null : item.id;
  else if (item.slot === "aura") cfg.aura = (cfg.aura === item.id) ? null : item.id;
  state.avatarConfig = cfg;
  AvatarComposer.clearCache();
  saveState();
  syncPlayerAvatarUI();
}

function isCosmeticEquipped(item) {
  if (!item || !state.avatarConfig) return false;
  const cfg = state.avatarConfig;
  if (item.slot === "skin") return cfg.skinId === item.id;
  if (item.slot === "aura") return cfg.aura === item.id;
  return false;
}

function renderShopWardrobe() {
  const panel = document.getElementById("shopWardrobePanel");
  if (!panel || typeof AvatarComposer === "undefined") return;
  const owned = ensureOwnedCosmetics();
  const maxT = getMaxUnlockedTier();
  const cat = AvatarComposer.WARDROBE_CATALOG || [];
  const shopItems = cat.filter(c => c.source === "shop");
  const trophyItems = cat.filter(c => c.source === "trophy");
  const ownedTotal = cat.filter(c => owned.indexOf(c.id) !== -1).length;
  const avSrc = AvatarComposer.getPortraitURL(state.avatarConfig, "idle") || "";

  const slotGroups = [
    { key: "skin", title: "COSTUME SKINS" },
    { key: "aura", title: "AURAS & CAPES" }
  ];

  const renderCard = (item, isTrophy) => {
    const isOwned = owned.indexOf(item.id) !== -1;
    const isEq = isOwned && isCosmeticEquipped(item);
    const tOk = isTrophy ? isOwned : maxT >= (item.tier || 1);
    const canBuy = !isTrophy && !isOwned && tOk && state.coins >= (item.cost || 0);
    const activeHeroId = (state.avatarConfig && state.avatarConfig.heroId) || "hero_01";
    const thumb = AvatarComposer.getLayerPreviewURL(item.id, activeHeroId) || "";
    let btnCls = "btn-ghost";
    let btnTxt = "LOCKED";
    let disabled = true;
    if (isOwned) {
      btnCls = isEq ? "btn-green" : "btn-cyan";
      btnTxt = isEq ? "EQUIPPED" : "EQUIP";
      disabled = false;
    } else if (!isTrophy) {
      if (!tOk) {
        btnTxt = "T" + item.tier + " REQ";
      } else {
        btnCls = canBuy ? "btn-gold" : "btn-ghost";
        btnTxt = "BUY &#9733;" + item.cost;
        disabled = !canBuy;
      }
    }
    const subTxt = isTrophy ? (item.milestoneLabel || "Trophy Drop") : ("Tier " + item.tier);
    const hideShopLocked = !isTrophy && !tOk;
    const thumbHtml = hideShopLocked
      ? '<div class="wardrobe-mystery-box" aria-label="Locked tier cosmetic">?</div>'
      : (thumb ? '<img class="wardrobe-thumb' + (!isOwned && isTrophy ? ' locked-sil' : '') + '" src="' + thumb + '" alt="' + item.name + '" />' : '');
    const displayName = hideShopLocked ? '???' : item.name;
    const displayTag = hideShopLocked ? 'LOCKED' : (item.tag || '');
    return '<div class="px-box wardrobe-card' + (isOwned ? ' owned' : '') + (isEq ? ' equipped' : '') + (hideShopLocked ? ' locked-item' : '') + '">' +
      '<div class="wardrobe-thumb-wrap">' +
        thumbHtml +
      '</div>' +
      '<div class="wardrobe-name">' + displayName + '</div>' +
      '<div class="wardrobe-sub">' + subTxt + '</div>' +
      '<div class="wardrobe-tag">' + displayTag + '</div>' +
      '<button type="button" class="btn ' + btnCls + ' btn-sm wardrobe-act-btn" data-ward-id="' + item.id + '"' + (disabled ? ' disabled' : '') + '>' + btnTxt + '</button>' +
    '</div>';
  };

  let html =
    '<div class="px-box wardrobe-hero">' +
      '<div class="wardrobe-hero-left">' +
        (avSrc ? '<img id="wardrobeAvatarPreview" class="wardrobe-avatar-prev" src="' + avSrc + '" alt="Your Avatar" />' : '') +
        '<div>' +
          '<div class="wardrobe-hero-title">WARDROBE</div>' +
          '<div class="wardrobe-hero-sub">' + ownedTotal + ' / ' + cat.length + ' unlocked</div>' +
        '</div>' +
      '</div>' +
      '<button type="button" class="btn btn-cyan btn-sm" id="openAvatarCreatorBtn">AVATAR</button>' +
    '</div>';

  slotGroups.forEach(g => {
    const items = shopItems.filter(it => it.slot === g.key);
    if (!items.length) return;
    html += '<div class="section-title wardrobe-sec-title"><span>' + g.title + '</span><span class="section-sub">' + items.length + ' items</span></div>';
    html += '<div class="wardrobe-grid">' + items.map(it => renderCard(it, false)).join("") + '</div>';
  });

  html += '<div class="section-title wardrobe-sec-title"><span>PRESTIGE TROPHIES</span><span class="section-sub">6 drops</span></div>';
  html += '<div class="wardrobe-grid">' + trophyItems.map(it => renderCard(it, true)).join("") + '</div>';

  panel.innerHTML = html;

  const openAvBtn = document.getElementById("openAvatarCreatorBtn");
  if (openAvBtn) openAvBtn.addEventListener("click", () => openAvatarModal());

  panel.querySelectorAll("[data-ward-id]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-ward-id");
      const item = AvatarComposer.getWardrobeItem(id);
      if (!item) return;
      const list = ensureOwnedCosmetics();
      if (list.indexOf(id) !== -1) {
        equipCosmetic(item);
        if (isCosmeticEquipped(item)) {
          if (SFX.slot) SFX.slot(); else if (SFX.tap) SFX.tap();
        } else {
          if (SFX.unslot) SFX.unslot(); else if (SFX.tap) SFX.tap();
        }
        renderShopWardrobe();
        return;
      }
      if (item.source !== "shop" || maxT < (item.tier || 1) || state.coins < (item.cost || 0)) return;
      state.coins -= item.cost;
      list.push(id);
      equipCosmetic(item);
      if (SFX.buy) SFX.buy(); else if (SFX.star) SFX.star();
      showToast("Unlocked & equipped " + item.name + "!");
      renderHUD();
      renderShopWardrobe();
    });
  });
}

function renderOpponentDex() {
  const sumEl = document.getElementById("oppDexSummary");
  const gridEl = document.getElementById("oppDexGrid");
  if (!gridEl || typeof RivalPersonas === "undefined") return;
  const tierMap = getPersonaTierMap();
  const dex = state.opponentDex || {};
  const allIds = RivalPersonas.ALL_IDS.slice().sort((a, b) => {
    const ta = (tierMap[a] && tierMap[a].tier) || 99;
    const tb = (tierMap[b] && tierMap[b].tier) || 99;
    return ta - tb;
  });
  let seenCount = 0;
  let koCount = 0;
  allIds.forEach(id => {
    const e = dex[id];
    if (e && e.seen) seenCount++;
    if (e && ((e.wins || 0) > 0 || e.defeated)) koCount++;
  });
  if (sumEl) {
    sumEl.innerHTML = '<span class="badge badge-star">' + seenCount + ' / ' + allIds.length + ' MET</span> <span class="badge badge-ok">' + koCount + ' / ' + allIds.length + ' KO\'D</span>';
  }

  let html = '<div class="opp-dex-grid">';
  allIds.forEach(id => {
    const p = RivalPersonas.getPersona(id);
    const tMeta = tierMap[id] || { tier: 1, battleType: "NEUTRAL", name: p.name };
    const e = dex[id] || {};
    const seen = !!e.seen;
    const defeated = !!((e.wins || 0) > 0 || e.defeated);
    const pSrc = (typeof AvatarRenderer !== "undefined" && AvatarRenderer.getPortraitURL)
      ? AvatarRenderer.getPortraitURL(id, defeated ? "main" : "main")
      : "";
    html += '<button type="button" class="px-box opp-dex-card' + (seen ? ' seen' : ' unseen') + (defeated ? ' defeated' : '') + '" data-opp-id="' + id + '">' +
      (defeated ? '<span class="opp-ko-stamp">KO\'d</span>' : '') +
      '<span class="opp-tier-pill">T' + tMeta.tier + '</span>' +
      '<div class="opp-card-port-wrap">' +
        (pSrc ? '<img class="opp-card-port hd-portrait' + (seen ? '' : ' opp-silhouette') + '" src="' + pSrc + '" alt="' + (seen ? p.name : 'Unknown') + '" />' : '') +
      '</div>' +
      '<div class="opp-card-name">' + (seen ? p.name : '???') + '</div>' +
    '</button>';
  });
  html += '</div>';

  gridEl.innerHTML = html;
  gridEl.querySelectorAll("[data-opp-id]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-opp-id");
      const e = dex[id];
      if (!e || !e.seen) {
        const tNum = (tierMap[id] && tierMap[id].tier) || 1;
        if (SFX.denied) SFX.denied();
        showToast("Meet this rival in Tier " + tNum + " Arena!");
        return;
      }
      openOpponentDetailModal(id);
    });
  });
}

function updateOppDetailPortrait() {
  if (!activeOppDetailId) return;
  const img = document.getElementById("oppDetailImg");
  const nBtn = document.getElementById("oppPoseNormalBtn");
  const dBtn = document.getElementById("oppPoseDefeatBtn");
  const e = (state.opponentDex && state.opponentDex[activeOppDetailId]) || {};
  const defeated = !!((e.wins || 0) > 0 || e.defeated);
  if (activeOppDetailPose === "ko_cry" && !defeated) activeOppDetailPose = "main";
  if (img && typeof AvatarRenderer !== "undefined" && AvatarRenderer.getPortraitURL) {
    img.src = AvatarRenderer.getPortraitURL(activeOppDetailId, activeOppDetailPose === "ko_cry" ? "ko_cry" : "main");
  }
  if (nBtn) nBtn.className = "btn " + (activeOppDetailPose === "main" ? "btn-cyan" : "btn-ghost") + " btn-sm";
  if (dBtn) {
    dBtn.disabled = !defeated;
    dBtn.className = "btn " + (activeOppDetailPose === "ko_cry" ? "btn-gold" : "btn-ghost") + " btn-sm";
  }
}

function openOpponentDetailModal(personaId) {
  if (!personaId || typeof RivalPersonas === "undefined") return;
  const modal = document.getElementById("opponentDetailModal");
  if (!modal) return;
  const p = RivalPersonas.getPersona(personaId);
  const tierMap = getPersonaTierMap();
  const tMeta = tierMap[personaId] || { tier: 1, battleType: "NEUTRAL", sigPair: null };
  const e = (typeof UIDexShop !== "undefined" && UIDexShop.normalizeOpponentDexEntry)
    ? UIDexShop.normalizeOpponentDexEntry((state.opponentDex && state.opponentDex[personaId]) || {})
    : ((state.opponentDex && state.opponentDex[personaId]) || { wins: 0, losses: 0, bestHit: 0, fastestKoSec: null, quotesSeen: [] });

  activeOppDetailId = personaId;
  activeOppDetailPose = "main";
  const tierEl = document.getElementById("oppDetailTier");
  const nameEl = document.getElementById("oppDetailName");
  const statsEl = document.getElementById("oppDetailStats");
  const bioEl = document.getElementById("oppDetailBio");
  const wpnBtn = document.getElementById("oppDetailWeaponBtn");
  const wpnImg = document.getElementById("oppDetailWeaponImg");
  const wpnName = document.getElementById("oppDetailWeaponName");
  const qEl = document.getElementById("oppDetailQuotes");

  if (tierEl) tierEl.textContent = "T" + tMeta.tier + " · " + tMeta.battleType;
  if (nameEl) nameEl.textContent = p.name;
  if (statsEl) {
    statsEl.innerHTML =
      '<div class="opp-stat"><span>WINS</span><strong>' + (e.wins || 0) + '</strong></div>' +
      '<div class="opp-stat"><span>LOSSES</span><strong>' + (e.losses || 0) + '</strong></div>' +
      '<div class="opp-stat"><span>BEST HIT</span><strong>' + (e.bestHit || 0) + '</strong></div>' +
      '<div class="opp-stat"><span>FAST KO</span><strong>' + (e.fastestKoSec ? (e.fastestKoSec + 's') : '--') + '</strong></div>';
  }
  if (bioEl) bioEl.textContent = p.dexBio || "";

  const sigPair = (p.signatureCombos && p.signatureCombos[0]) || tMeta.sigPair || ["bat", "pen"];
  const sigWeapon = craftWeapon(sigPair[0], sigPair[1], null);
  if (wpnBtn && sigWeapon) {
    wpnBtn.style.display = "flex";
    if (wpnImg) wpnImg.src = FusionRenderer.getWeaponSnapshotURL(sigWeapon);
    if (wpnName) wpnName.textContent = sigWeapon.name;
    wpnBtn.onclick = () => openWeaponInspect(sigWeapon);
  } else if (wpnBtn) {
    wpnBtn.style.display = "none";
  }

  if (qEl) {
    const quotes = Array.isArray(e.quotesSeen) ? e.quotesSeen : [];
    if (quotes.length) {
      qEl.innerHTML = '<div class="opp-quotes-title">COLLECTED QUOTES</div>' +
        quotes.map(q => '<div class="opp-quote-item">"' + q + '"</div>').join("");
    } else {
      qEl.innerHTML = '<div class="opp-quotes-title">COLLECTED QUOTES</div><div class="opp-quote-empty">Battle to collect quotes.</div>';
    }
  }

  updateOppDetailPortrait();
  if (SFX.open) SFX.open(); else SFX.tap();
  modal.classList.add("open");
  syncModalBodyClass();
}

function closeOpponentDetailModal() {
  const modal = document.getElementById("opponentDetailModal");
  if (!modal || !modal.classList.contains("open")) return;
  if (SFX.close) SFX.close(); else SFX.tap();
  closeModalEl(modal);
  syncPlayerAvatarUI();
  syncModalBodyClass();
}

function renderAvatarModal() {
  const wrap = document.getElementById("avatarControls");
  const prevImg = document.getElementById("avatarPreviewImg");
  if (!wrap || typeof AvatarComposer === "undefined") return;
  const cfg = AvatarComposer.normalizeConfig(state.avatarConfig);
  state.avatarConfig = cfg;
  const owned = ensureOwnedCosmetics();
  if (prevImg) {
    const src = AvatarComposer.getPortraitURL(cfg, activeAvatarMood || "idle");
    if (src) prevImg.src = src;
  }
  document.querySelectorAll("#avatarMoodBtns [data-av-mood]").forEach(b => {
    const act = b.getAttribute("data-av-mood") === activeAvatarMood;
    b.className = "btn " + (act ? "btn-cyan" : "btn-ghost") + " btn-sm" + (act ? " active" : "");
  });

  const cat = AvatarComposer.WARDROBE_CATALOG || [];
  const heroes = AvatarComposer.HERO_PRESETS || [];
  const ownedSkins = [{ id: "", label: "None", thumb: "" }].concat(
    cat.filter(c => c.slot === "skin" && owned.indexOf(c.id) !== -1)
      .map(c => ({ id: c.id, label: c.name, thumb: AvatarComposer.getLayerPreviewURL(c.id, cfg.heroId) || "" }))
  );
  const ownedAuras = [{ id: "", label: "None", thumb: "" }].concat(
    cat.filter(c => c.slot === "aura" && owned.indexOf(c.id) !== -1)
      .map(c => ({ id: c.id, label: c.name, thumb: AvatarComposer.getLayerPreviewURL(c.id, cfg.heroId) || "" }))
  );

  const isActiveTrophy = !!(AvatarComposer.isTrophySkin && AvatarComposer.isTrophySkin(cfg.skinId));
  const renderTileSection = (label, field, list, isHeroSec) => {
    return '<div class="av-sec"><div class="av-sec-lbl">' + label + '</div><div class="avatar-tile-grid">' +
      list.map(x => {
        const curVal = cfg[field] || "";
        const active = isHeroSec ? ((!cfg.skinId || isActiveTrophy) && cfg.heroId === x.id) : (curVal === x.id);
        const thumb = isHeroSec ? (AvatarComposer.getLayerPreviewURL(x.id) || "") : x.thumb;
        const inner = thumb
          ? '<img class="av-tile-img" src="' + thumb + '" alt="' + x.label + '" />'
          : '<span class="av-tile-none" aria-hidden="true">&times;</span>';
        return '<button type="button" class="av-tile' + (active ? ' active' : '') + '" data-av-field="' + field + '" data-av-val="' + x.id + '" title="' + x.label + '">' +
          inner +
          '<span class="av-tile-lbl">' + x.label + '</span>' +
        '</button>';
      }).join("") +
    '</div></div>';
  };

  wrap.innerHTML =
    renderTileSection("STARTER HERO", "heroId", heroes, true) +
    renderTileSection("TROPHIES & COSTUMES", "skinId", ownedSkins, false) +
    renderTileSection("AURAS & CAPES", "aura", ownedAuras, false);

  wrap.querySelectorAll("[data-av-field]").forEach(btn => {
    btn.addEventListener("click", () => {
      const f = btn.getAttribute("data-av-field");
      const v = btn.getAttribute("data-av-val");
      if (f === "heroId") {
        state.avatarConfig.heroId = v || "hero_01";
        // Preserve Boss Trophy outfits when switching heroes (Option A persistent hero identity); clear standalone full-suit shop skins
        if (state.avatarConfig.skinId && !(AvatarComposer.isTrophySkin && AvatarComposer.isTrophySkin(state.avatarConfig.skinId))) {
          state.avatarConfig.skinId = null;
        }
      } else {
        state.avatarConfig[f] = v === "" ? null : v;
      }
      if (AvatarComposer.preloadConfig) AvatarComposer.preloadConfig(state.avatarConfig, syncPlayerAvatarUI);
      AvatarComposer.clearCache();
      saveState();
      if (f !== "heroId" && v === "") {
        if (SFX.unslot) SFX.unslot(); else if (SFX.tap) SFX.tap();
      } else {
        if (SFX.slot) SFX.slot(); else if (SFX.tap) SFX.tap();
      }
      syncPlayerAvatarUI();
      renderAvatarModal();
    });
  });
}

function openAvatarModal() {
  const modal = document.getElementById("avatarModal");
  if (!modal) return;
  activeAvatarMood = "idle";
  if (typeof AvatarComposer !== "undefined" && AvatarComposer.preloadAll) {
    AvatarComposer.preloadAll(syncPlayerAvatarUI);
  }
  renderAvatarModal();
  if (SFX.open) SFX.open(); else SFX.tap();
  modal.classList.add("open");
  syncModalBodyClass();
}

function closeAvatarModal() {
  const modal = document.getElementById("avatarModal");
  if (!modal || !modal.classList.contains("open")) return;
  if (SFX.close) SFX.close(); else SFX.tap();
  closeModalEl(modal);
  syncPlayerAvatarUI();
  syncModalBodyClass();
  if (shopSectionTab === "wardrobe") renderShopWardrobe();
}

const _closeOppBtn = document.getElementById("closeOppDetailBtn");
if (_closeOppBtn) _closeOppBtn.addEventListener("click", closeOpponentDetailModal);
const _oppModalEl = document.getElementById("opponentDetailModal");
if (_oppModalEl) _oppModalEl.addEventListener("click", (e) => { if (e.target && e.target.id === "opponentDetailModal") closeOpponentDetailModal(); });
const _oppNormBtn = document.getElementById("oppPoseNormalBtn");
if (_oppNormBtn) _oppNormBtn.addEventListener("click", () => { activeOppDetailPose = "main"; updateOppDetailPortrait(); });
const _oppDefBtn = document.getElementById("oppPoseDefeatBtn");
if (_oppDefBtn) _oppDefBtn.addEventListener("click", () => { activeOppDetailPose = "ko_cry"; updateOppDetailPortrait(); });

const _closeAvBtn = document.getElementById("closeAvatarModalBtn");
if (_closeAvBtn) _closeAvBtn.addEventListener("click", closeAvatarModal);
const _avModalEl = document.getElementById("avatarModal");
if (_avModalEl) _avModalEl.addEventListener("click", (e) => { if (e.target && e.target.id === "avatarModal") closeAvatarModal(); });
document.querySelectorAll("#avatarMoodBtns [data-av-mood]").forEach(btn => {
  btn.addEventListener("click", () => {
    activeAvatarMood = btn.getAttribute("data-av-mood") || "idle";
    if (SFX.tap) SFX.tap();
    renderAvatarModal();
  });
});
const _avRandBtn = document.getElementById("avatarRandomBtn");
if (_avRandBtn) {
  _avRandBtn.addEventListener("click", () => {
    if (typeof AvatarComposer === "undefined") return;
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const owned = ensureOwnedCosmetics();
    const cat = AvatarComposer.WARDROBE_CATALOG || [];
    const skinPool = [null].concat(cat.filter(c => c.slot === "skin" && owned.indexOf(c.id) !== -1).map(c => c.id));
    const auraPool = [null].concat(cat.filter(c => c.slot === "aura" && owned.indexOf(c.id) !== -1).map(c => c.id));
    state.avatarConfig = AvatarComposer.normalizeConfig({
      heroId: pick(AvatarComposer.HERO_PRESETS).id,
      skinId: pick(skinPool),
      aura: pick(auraPool)
    });
    AvatarComposer.clearCache();
    saveState();
    if (SFX.randomize) SFX.randomize(); else if (SFX.tap) SFX.tap();
    syncPlayerAvatarUI();
    renderAvatarModal();
  });
}

// Boot!
BackgroundStage.init();
if (typeof SpriteEngine !== "undefined" && SpriteEngine.getUIArtURL) {
  document.querySelectorAll("img[data-nav-art]").forEach(img => {
    const key = img.getAttribute("data-nav-art");
    const url = SpriteEngine.getUIArtURL(key);
    if (url) img.src = url;
  });
  document.querySelectorAll("img[data-ui-art]").forEach(img => {
    const key = img.getAttribute("data-ui-art");
    const url = SpriteEngine.getUIArtURL(key);
    if (url) img.src = url;
  });
}

// Delegated tactile button rebound + CTA micro-sparkles
document.addEventListener("pointerup", (e) => {
  const btn = e.target && e.target.closest ? e.target.closest(".btn:not(:disabled)") : null;
  if (!btn || isReducedMotionNow()) return;
  popElement(btn, "btn-rebound");
  if (btn.classList.contains("btn-cta") || btn.classList.contains("btn-cta-sm") || btn.classList.contains("btn-gold")) {
    const r = btn.getBoundingClientRect();
    const x = (typeof e.clientX === "number" && e.clientX > 0) ? e.clientX : (r.left + r.width / 2);
    const y = (typeof e.clientY === "number" && e.clientY > 0) ? e.clientY : (r.top + r.height / 2);
    spawnTapSparks(x, y, btn.classList.contains("btn-red") ? "#ff6b74" : (btn.classList.contains("btn-green") ? "#6ef0a4" : "#ffca3a"));
  }
}, { passive: true });

SaveManager.init(defaultState);
if (typeof UIInspect !== "undefined" && UIInspect.init) {
  UIInspect.init({
    openInspect: openWeaponInspect,
    closeInspect: closeWeaponInspect,
    openArtZoom: openArtZoomModal
  });
}
document.addEventListener("click", (e) => {
  const btn = e.target && e.target.closest ? e.target.closest(".trait-chip-btn[data-trait-id]") : null;
  if (btn) {
    e.stopPropagation();
    const tid = btn.getAttribute("data-trait-id");
    if (typeof UIInspect !== "undefined" && UIInspect.showTraitPopover) {
      UIInspect.showTraitPopover(btn, tid);
    } else {
      showTraitPopover(btn, tid);
    }
    return;
  }
  const pop = document.getElementById("traitPopover");
  if (pop && pop.style.display !== "none" && (!e.target || !e.target.closest || !e.target.closest("#traitPopover"))) {
    dismissTraitPopover();
  }
});
if (typeof UIDexShop !== "undefined" && UIDexShop.init) {
  UIDexShop.init({
    renderOpponentDex: renderOpponentDex,
    renderShopWardrobe: renderShopWardrobe
  });
}
if (typeof AvatarComposer !== "undefined") {
  if (AvatarComposer.preloadConfig) {
    AvatarComposer.preloadConfig(state.avatarConfig, syncPlayerAvatarUI);
  }
  if (AvatarComposer.preloadAll) {
    const deferAvatarAll = () => setTimeout(() => AvatarComposer.preloadAll(syncPlayerAvatarUI), 400);
    if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
      if (typeof document !== "undefined" && document.readyState === "complete") deferAvatarAll();
      else window.addEventListener("load", deferAvatarAll, { once: true });
    }
  }
}
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flushPendingSave);
  window.addEventListener("beforeunload", flushPendingSave);
}
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) flushPendingSave();
  });
}
if (typeof SaveManager !== "undefined" && SaveManager.restoreFromMirrorIfEmpty) {
  SaveManager.restoreFromMirrorIfEmpty(defaultState, () => renderMainMenu());
}
const _hudAvBtn = document.getElementById("hudAvatarBtn");
if (_hudAvBtn) {
  _hudAvBtn.addEventListener("click", () => openAvatarModal());
}
syncPlayerAvatarUI();
BattleSystem.setMatchupObserver(recordDiscoveredMatchup);
DummyArena.setMatchupObserver(recordDiscoveredMatchup);
DummyArena.init("dummyCanvas", onDummyStatus);
if (typeof Music !== "undefined") {
  if (Music.setAutoplayListener) Music.setAutoplayListener(() => syncSettingsUI());
  if (Music.init) Music.init();
}
AppUpdater.init({
  onBeforeReload: () => { flushPendingSave(); saveState(); },
  onToast: (msg) => showToast(msg),
  onManualReloadNeeded: () => showToast("New update ready. Refresh when convenient!")
});
function handleNativeBackButton() {
  const forgeOv = document.getElementById("forgeStageOverlay");
  if (forgeOv && forgeOv.classList.contains("open")) {
    forgeOv.click();
    return true;
  }
  const pop = document.getElementById("traitPopover");
  if (pop && pop.style.display !== "none") {
    dismissTraitPopover();
    return true;
  }
  const isOpen = (id) => {
    const el = document.getElementById(id);
    return !!(el && el.classList.contains("open"));
  };
  const clickBtn = (id) => {
    const el = document.getElementById(id);
    if (el) { el.click(); return true; }
    return false;
  };
  const modalCloseMap = [
    ["artZoomModal", "closeArtZoomBtn"],
    ["opponentDetailModal", "closeOppDetailBtn"],
    ["weaponInspectModal", "closeWeaponInspectBtn"],
    ["tierJumpModal", "closeTierJumpBtn"],
    ["fighterPickerModal", "closeFighterPickerBtn"],
    ["preBattleModal", "closePreBattleBtn"],
    ["fuseModal", "closeFuseModalBtn"],
    ["mutModal", "closeMutBtn"],
    ["slotConfirmModal", "slotConfirmCancelBtn"],
    ["saveSlotsModal", "closeSaveSlotsBtn"],
    ["avatarModal", "closeAvatarModalBtn"],
    ["resetModal", "cancelResetBtn"]
  ];
  if (isOpen("resumeBattleModal")) return true;
  for (let i = 0; i < modalCloseMap.length; i++) {
    if (isOpen(modalCloseMap[i][0])) {
      clickBtn(modalCloseMap[i][1]);
      return true;
    }
  }
  if (isOpen("weaponModal")) {
    const keepBtn = document.getElementById("keepRackBtn");
    if (keepBtn && keepBtn.offsetParent !== null) {
      keepBtn.click();
    } else {
      DummyArena.close();
      stopWeaponPreviewLoop();
      closeModalEl("weaponModal");
      syncModalBodyClass();
    }
    return true;
  }
  if (isOpen("battleModal")) {
    const ub = document.getElementById("unlockStepBox");
    if (ub && ub.style.display !== "none") {
      clickBtn("unlockNextBtn");
      return true;
    }
    const rb = document.getElementById("battleResultBox");
    if (rb && rb.style.display !== "none") {
      clickBtn("bDoneBtn");
      return true;
    }
    const fBtn = document.getElementById("forfeitBattleBtn");
    if (fBtn && fBtn.style.display !== "none" && !fBtn.disabled && fBtn.dataset.confirming !== "1") {
      fBtn.click();
    }
    return true;
  }
  if (isOpen("mainMenuScreen")) return false;
  if (currentTab !== "forge") {
    switchTab("forge");
    return true;
  }
  return false;
}
if (typeof NativeBridge !== "undefined" && NativeBridge.init) {
  NativeBridge.init({
    onBackgroundFlush: () => { flushPendingSave(); saveState(); },
    onBack: handleNativeBackButton
  });
}
syncSettingsUI();
lastKnownRank = getRankNumber();
lastMasteryEarnedCount = countEarnedMastery();
renderMainMenu();
if (typeof location !== "undefined" && location.search.indexOf("autoload=1") !== -1) {
  const autoSlot = SaveManager.getIndex().lastPlayedSlotId;
  if (autoSlot) enterGameWithSlot(autoSlot);
}
