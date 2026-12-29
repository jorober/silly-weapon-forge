/* ============================================================================
   SILLY WEAPON FORGE v4 - MAIN GAME LOOP, 3-SLOT WORKBENCH, MULTI-SLOT & SAVE
============================================================================ */

function defaultState() {
  return {
    coins: 25,
    totalEarned: 25,
    unlockedTiers: [1],
    unlocked: ITEMS.filter(i => i.cost === 0).map(i => i.id),
    discoveredStars: [],
    discoveredBlunders: [],
    discoveredEasterEggs: [],
    unlockedDummies: ["straw"],
    equippedDummy: "straw",
    fusedCount: 0,
    discoveredMatchups: {},
    defeatedTierBosses: [],
    tierLadderProgress: { "1": 0 },
    rookieFarmStreak: 0,
    unlockedMutations: ["fizzy"],
    parryCharges: 3,
    counterCharges: 2,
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
let forgeMode = "items";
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
let invTierFilter = 0; // 0 = ALL
let shopTierTab = 1;
let shopSectionTab = "supplies"; // "supplies" | "gear"
let battleSubTab = "arena"; // "arena" | "arsenal"
let dexTierFilter = 0; // 0 = ALL
let dexModeTab = "recipes"; // "recipes" | "records"
let dexCategory = "stars"; // "stars" | "eggs" | "blunders"
let dexSearchQuery = "";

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

function comboHistoryKey(idA, idB, mutationId) {
  return pairKey(idA, idB) + (mutationId ? "@" + mutationId : "");
}

function isComboKnown(idA, idB, mutationId) {
  const ck = comboHistoryKey(idA, idB, mutationId);
  if (state.craftedCombos && state.craftedCombos[ck]) return true;
  if (!mutationId && state.discoveredStars && state.discoveredStars.indexOf(pairKey(idA, idB)) !== -1) return true;
  return false;
}

function saveState() {
  const sid = SaveManager.getActiveSlotId();
  if (!sid) return;
  const res = SaveManager.saveSlot(sid, state);
  if (res && !res.ok && res.error === "quota") {
    showToast("Storage full! Delete an unused save slot.");
  }
}

function recordDiscoveredMatchup(atkType, defType, res) {
  if (!res || !atkType || !defType || atkType === defType) return;
  if (atkType === "NEUTRAL" || defType === "NEUTRAL") return;
  if (!state.discoveredMatchups) state.discoveredMatchups = {};
  const key = TypeSystem.matchupKey(atkType, defType);
  if (!state.discoveredMatchups[key]) {
    state.discoveredMatchups[key] = res.cls || "neutral";
    saveState();
  }
}

function renderTraitsHtml(traits) {
  if (!Array.isArray(traits) || !traits.length || typeof TypeSystem === "undefined") return "";
  return traits.map(tid => {
    const info = TypeSystem.getTraitInfo(tid);
    if (!info) return "";
    return '<span class="trait-chip" style="background:' + info.color + ';color:' + info.ink + ';">' + info.label + '</span>';
  }).join("");
}

function renderDirectMatchupHtml(weapon) {
  if (!weapon || typeof TypeSystem === "undefined") return "";
  const bt = BattleSystem.getWeaponBattleType(weapon);
  const sum = TypeSystem.getDirectMatchupSummary(bt, weapon.secondaryType || null);
  if (!sum) return "";
  if (sum.primaryType === "NEUTRAL" && !sum.hybridStrongVs) {
    return '<span class="wm-neutral">No elemental strengths or weaknesses</span>';
  }
  const parts = [];
  if (sum.strongVs) {
    parts.push('<span class="wm-pair">Strong vs <span class="btype-pill btype-' + sum.strongVs + '">' + sum.strongVs + '</span></span>');
  } else if (sum.primaryType === "NEUTRAL") {
    parts.push('<span class="wm-pair">Neutral base</span>');
  }
  if (sum.hybridStrongVs && sum.hybridStrongVs !== sum.strongVs) {
    parts.push('<span class="wm-pair">Bonus vs <span class="btype-pill btype-' + sum.hybridStrongVs + '">' + sum.hybridStrongVs + '</span></span>');
  }
  if (sum.weakTo) {
    parts.push('<span class="wm-pair">Weak to <span class="btype-pill btype-' + sum.weakTo + '">' + sum.weakTo + '</span></span>');
  }
  return parts.join('<span class="wm-sep">&middot;</span>');
}

function openWeaponInspect(weapon, opts) {
  if (!weapon) return;
  const o = opts || {};
  clearToast();
  if (SFX.open) SFX.open(); else SFX.tap();
  if (BattleSystem.isActive && BattleSystem.isActive() && BattleSystem.setPaused) {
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

  const rEl = document.getElementById("wiRarity");
  if (rEl) { rEl.textContent = rarity.label; rEl.className = "badge " + rarity.cls; }
  const starEl = document.getElementById("wiStarBadge");
  if (starEl) starEl.style.display = weapon.isStar ? "inline-flex" : "none";
  const t1 = document.getElementById("wiTypeBadge");
  if (t1) { t1.textContent = bt; t1.className = "btype-pill btype-" + bt; }
  const t2 = document.getElementById("wiTypeBadge2");
  if (t2) {
    if (weapon.secondaryType) {
      t2.style.display = "inline-flex";
      t2.textContent = weapon.secondaryType;
      t2.className = "btype-pill btype-" + weapon.secondaryType;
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
    nameEl.textContent = (weapon.isStar ? "★ " : "") + (weapon.name || "Weapon");
    nameEl.style.color = rarity.color;
  }
  const isUndiscoveredStar = o.maskUndiscoveredStar && weapon.isStar && state.discoveredStars.indexOf(weapon.key) === -1;
  const recEl = document.getElementById("wiRecipe");
  if (recEl) {
    if (isUndiscoveredStar) {
      recEl.textContent = "Secret Star Recipe";
    } else if (Array.isArray(weapon.itemNames) && weapon.itemNames.length) {
      recEl.textContent = weapon.itemNames.join(" + ");
    } else {
      recEl.textContent = weapon.key || "";
    }
  }
  const trEl = document.getElementById("wiTraits");
  if (trEl) trEl.innerHTML = renderTraitsHtml(weapon.traits);

  const pEl = document.getElementById("wiPower");
  const sEl = document.getElementById("wiSpeed");
  const cEl = document.getElementById("wiCrit");
  const syEl = document.getElementById("wiSilly");
  if (pEl) pEl.textContent = String(pwr);
  if (sEl) sEl.textContent = spdBand.label;
  if (cEl) cEl.textContent = precBand.label;
  if (syEl) syEl.textContent = String(weapon.silly || 0);

  const mEl = document.getElementById("wiMatchup");
  if (mEl) mEl.innerHTML = renderDirectMatchupHtml(weapon);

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
    } else if (weapon.wins > 0) {
      bits.push(weapon.wins + "W streak");
    }
    if (weapon.insured) bits.push("Shielded");
    if (bits.length) {
      exEl.style.display = "block";
      exEl.textContent = bits.join(" · ");
    } else {
      exEl.style.display = "none";
    }
  }
  const dEl = document.getElementById("wiDesc");
  if (dEl) dEl.textContent = weapon.desc || "";

  const actEl = document.getElementById("wiActions");
  if (actEl) {
    actEl.innerHTML = "";
    if (o.actions && Array.isArray(o.actions)) {
      o.actions.forEach(a => {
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

function renderMainMenu() {
  const idx = SaveManager.getIndex();
  const buildInfo = AppUpdater.getBuildInfo();
  const setVer = document.getElementById("settingsBuildVersion");
  if (setVer) setVer.textContent = "Build: " + (buildInfo.version || "v5");

  const contBtn = document.getElementById("menuContinueBtn");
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
    if (lastMeta && !lastMeta.incompatible) {
      const rankShort = String(lastMeta.rank || "RANK 1").split(":")[0].replace("RANK ", "Rank ");
      sumEl.style.display = "block";
      sumEl.innerHTML = lastMeta.name + ' &middot; ' + rankShort + ' &middot; Tier ' + lastMeta.maxTier + ' &middot; <strong style="color:var(--gold);">&#9733;' + lastMeta.coins + '</strong>';
    } else {
      sumEl.style.display = "none";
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
    descEl.textContent = "This permanently deletes " + label + (meta ? (" (★" + meta.coins + ", T" + meta.maxTier + ", " + meta.starsFound + " Stars).") : ".");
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
  forgeMode = "items";
  fuseSlots = [null, null];
  selectedMutationId = null;
  currentWeapon = null;
  selectedFighterUid = state.rack.length > 0 ? state.rack[0].uid : null;
  activeRivals = BattleSystem.generateRivals(getMaxUnlockedTier(), state.unlockedTiers, state.unlockedMutations);
  invTierFilter = 0;
  shopTierTab = pickDefaultShopTier();
  battleSubTab = "arena";
  setBattleSubTab("arena");
  dexTierFilter = 0;
  dexCategory = "stars";
  dexSearchQuery = "";
  DummyArena.setDummy(state.equippedDummy || "straw", false);
  const ds = document.getElementById("dexSearch");
  if (ds) ds.value = "";
  const mm = document.getElementById("mainMenuScreen");
  if (mm) mm.classList.remove("open");
  if (typeof BackgroundStage !== "undefined" && BackgroundStage.sync) BackgroundStage.sync();
  if (SFX.open) SFX.open(); else SFX.tap();
  syncSettingsUI();
  setForgeMode("items");
  lastKnownRank = getRankNumber();
  lastMasteryEarnedCount = countEarnedMastery();
  renderHUD({ skipRankSfx: true });
  renderSlots();
  renderInvFilters();
  renderItemGrid();
  renderRack();
  renderBattleScreen();
  renderSupplyShop();
  renderDexFilters();
  renderDex();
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
  saveState();
  BattleSystem.stopBattle();
  DummyArena.close();
  stopWeaponPreviewLoop();
  if (typeof Music !== "undefined" && Music.setState) Music.setState("forge");
  document.querySelectorAll(".modal-backdrop.open").forEach(m => m.classList.remove("open"));
  const mm = document.getElementById("mainMenuScreen");
  if (mm) mm.classList.add("open");
  renderMainMenu();
  syncModalBodyClass();
  if (typeof BackgroundStage !== "undefined" && BackgroundStage.sync) BackgroundStage.sync();
}

function getMaxUnlockedTier() {
  return Math.max.apply(null, state.unlockedTiers.length ? state.unlockedTiers : [1]);
}

function getRankNumber() {
  const n = state.discoveredStars.length;
  const maxT = getMaxUnlockedTier();
  if (n >= 60 && maxT >= 5) return 8;
  if (n >= 42 && maxT >= 5) return 7;
  if (n >= 28 && maxT >= 4) return 6;
  if (n >= 18 && maxT >= 3) return 5;
  if (n >= 11 && maxT >= 3) return 4;
  if (n >= 5 && maxT >= 2) return 3;
  if (n >= 2) return 2;
  return 1;
}

function getRank() {
  const n = state.discoveredStars.length;
  const maxT = getMaxUnlockedTier();
  if (n >= 60 && maxT >= 5) return "RANK 8: COSMIC GOOFSMITH";
  if (n >= 42 && maxT >= 5) return "RANK 7: CHAOS ARCHITECT";
  if (n >= 28 && maxT >= 4) return "RANK 6: MAD INVENTOR";
  if (n >= 18 && maxT >= 3) return "RANK 5: MASTER OF SILLY";
  if (n >= 11 && maxT >= 3) return "RANK 4: ARCADE TINKERER";
  if (n >= 5 && maxT >= 2) return "RANK 3: BACKYARD WIZARD";
  if (n >= 2) return "RANK 2: TAPE APPRENTICE";
  return "RANK 1: JUNK TINKERER";
}

function countEarnedMastery() {
  const mutSet = {};
  if (state.craftedCombos && typeof state.craftedCombos === "object") {
    Object.keys(state.craftedCombos).forEach(k => {
      const idx = k.indexOf("@");
      if (idx !== -1) mutSet[k.slice(idx + 1)] = true;
    });
  }
  const distinctMuts = Object.keys(mutSet).length;
  const stars = state.discoveredStars.length;
  const wins = state.battlesWon || 0;
  const streak = state.bestStreak || 0;
  const maxT = getMaxUnlockedTier();
  let earned = 0;
  if (stars >= 10) earned++;
  if (stars >= 45) earned++;
  if (distinctMuts >= 4) earned++;
  if (wins >= 5) earned++;
  if (streak >= 3) earned++;
  if (maxT >= 5) earned++;
  return earned;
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
function hydrateRackWeapon(entry) {
  if (!entry) return null;
  let w = null;
  if (entry.kind === "fused" && Array.isArray(entry.parents) && entry.parents.length === 2 && typeof hydrateWeaponSpec === "function") {
    w = hydrateWeaponSpec(entry);
  } else if (Array.isArray(entry.items) && entry.items.length >= 2) {
    w = craftWeapon(entry.items[0], entry.items[1], entry.mutationId || null, {
      mutationCharges: entry.mutationCharges
    });
  }
  if (!w) return null;
  w.uid = entry.uid;
  w.wins = entry.wins || 0;
  w.insured = !!entry.insured;
  w.bestUpsetOdds = typeof entry.bestUpsetOdds === "number" ? entry.bestUpsetOdds : 100;
  w.dummyStamp = entry.dummyStamp || null;
  if (typeof entry.veteranRank === "number") w.veteranRank = entry.veteranRank;
  w.battleType = BattleSystem.getWeaponBattleType(w);
  return w;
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
  const VALID_SCENES = ["forge", "battle", "shop", "dex"];
  const PROP_CACHE = {};
  let _releaseTimer = null;
  let _inited = false;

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

    // Preload lightweight painted forge props (anvil & hammer) so first forge is instant
    getPropImage("anvil");
    getPropImage("hammer");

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

    // 1. Main Menu Landing Scene (animates ONLY while menu is open & motion allowed)
    const menuImg = document.getElementById("menuBgImg");
    const menuBleed = document.getElementById("menuBgBleedImg");
    if (menuBleed) setImgUrl(menuBleed, getSceneUrl("landing", false));
    if (menuImg) {
      const wantMenuAnim = menuOpen && !reduced && !hidden;
      setImgUrl(menuImg, getSceneUrl("landing", wantMenuAnim));
    }

    // 2. Active Game Tab Scene (crossfades cleanly; at most ONE animated WebP decodes!)
    const activeScene = resolveActiveTabScene();
    const atmoBleed = document.getElementById("atmoBleedImg");
    if (atmoBleed) setImgUrl(atmoBleed, getSceneUrl(activeScene, false));

    const canAnimateTab = !menuOpen && !reduced && !hidden && !battleModalOpen && currentTab !== "info";
    const activeImg = document.getElementById(SCENE_IDS[activeScene]);
    if (activeImg) setImgUrl(activeImg, getSceneUrl(activeScene, canAnimateTab));

    const atmoEl = document.getElementById("appAtmosphere");
    if (atmoEl) {
      atmoEl.setAttribute("data-bg-active", activeScene);
      atmoEl.classList.toggle("atmo-dimmed", currentTab === "info");
      atmoEl.querySelectorAll(".atmo-scene").forEach(layer => {
        layer.classList.toggle("active", layer.getAttribute("data-bg-scene") === activeScene);
      });
    }

    // Release inactive scenes back to lightweight frame-0 stills after crossfade completes
    if (_releaseTimer) {
      clearTimeout(_releaseTimer);
      _releaseTimer = null;
    }
    const releaseInactive = () => {
      VALID_SCENES.forEach(k => {
        if (k === activeScene) return;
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

function spawnCoinFlight(sourceEl, count) {
  if (isReducedMotionNow()) return;
  const layer = document.getElementById("vfxOverlayLayer");
  const target = document.getElementById("coinPill");
  if (!layer || !target) return;
  const tr = target.getBoundingClientRect();
  if (!tr.width) return;
  const sr = sourceEl && sourceEl.getBoundingClientRect ? sourceEl.getBoundingClientRect() : null;
  const sx0 = (sr && sr.width > 0) ? (sr.left + sr.width / 2) : (window.innerWidth * 0.5);
  const sy0 = (sr && sr.height > 0) ? (sr.top + sr.height / 2) : (window.innerHeight * 0.55);
  const tx = tr.left + tr.width * 0.35;
  const ty = tr.top + tr.height * 0.5;
  const total = Math.max(4, Math.min(9, count || 6));

  for (let i = 0; i < total; i++) {
    const coin = document.createElement("span");
    coin.className = "fly-coin";
    coin.textContent = "★";
    const sx = sx0 + (Math.random() - 0.5) * 44;
    const sy = sy0 + (Math.random() - 0.5) * 24;
    const cpx = (sx + tx) * 0.5 + (Math.random() - 0.5) * 110;
    const cpy = Math.min(sy, ty) - 45 - Math.random() * 55;
    const delay = i * 42;
    const dur = 430 + Math.random() * 110;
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
        if (i === 0 || i === total - 1) popElement(target, "pop");
      }
    }
    requestAnimationFrame(tickCoin);
  }
}

function spawnConfetti(containerEl, count) {
  if (!containerEl) return;
  containerEl.innerHTML = "";
  if (isReducedMotionNow()) return;
  const palette = ["#ffca3a", "#ff5964", "#4fd1e8", "#4ce08a", "#ff6eb4", "#fff3a1"];
  const n = count || 22;
  for (let i = 0; i < n; i++) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.setProperty("--cx", (6 + Math.random() * 88).toFixed(1) + "%");
    piece.style.setProperty("--cw", (6 + Math.random() * 5).toFixed(0) + "px");
    piece.style.setProperty("--ch", (8 + Math.random() * 7).toFixed(0) + "px");
    piece.style.setProperty("--cc", palette[i % palette.length]);
    piece.style.setProperty("--cd", (1.15 + Math.random() * 0.75).toFixed(2) + "s");
    piece.style.setProperty("--dl", (Math.random() * 0.32).toFixed(2) + "s");
    piece.style.setProperty("--cdx", Math.round((Math.random() - 0.5) * 90) + "px");
    piece.style.setProperty("--cr", Math.round((Math.random() > 0.5 ? 1 : -1) * (180 + Math.random() * 280)) + "deg");
    containerEl.appendChild(piece);
  }
  setTimeout(() => { if (containerEl) containerEl.innerHTML = ""; }, 2200);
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

function syncAmbientMusicState() {
  if (typeof Music === "undefined" || !Music.setState) return;
  const battleModal = document.getElementById("battleModal");
  if (battleModal && battleModal.classList.contains("open")) return;
  const onShopTab = (currentTab === "shop") || (currentTab === "info" && prevMainTab === "shop");
  Music.setState(onShopTab ? "shop" : "forge");
}

function pickDefaultShopTier() {
  const unlocked = (state.unlockedTiers || [1]).slice().sort((a, b) => b - a);
  for (let i = 0; i < unlocked.length; i++) {
    const t = unlocked[i];
    const hasUnowned = ITEMS.some(it => it.tier === t && state.unlocked.indexOf(it.id) === -1);
    if (hasUnowned) return t;
  }
  return unlocked[0] || 1;
}

function setBattleSubTab(tab) {
  battleSubTab = tab === "arsenal" ? "arsenal" : "arena";
  document.querySelectorAll("#battleSubTabs .mode-tab").forEach(b => {
    const act = b.getAttribute("data-battle-tab") === battleSubTab;
    b.classList.toggle("active", act);
    b.setAttribute("aria-selected", act ? "true" : "false");
  });
  const arenaP = document.getElementById("battleArenaPanel");
  const arsenalP = document.getElementById("battleArsenalPanel");
  if (arenaP) arenaP.classList.toggle("sub-hidden", battleSubTab !== "arena");
  if (arsenalP) arsenalP.classList.toggle("sub-hidden", battleSubTab !== "arsenal");
}

function switchTab(tab) {
  clearToast();
  const wantArsenal = tab === "rack";
  const nextTab = wantArsenal ? "battle" : tab;
  if (SFX.nav) SFX.nav();
  else SFX.tap();
  const order = { forge: 0, battle: 1, shop: 2, dex: 3, info: 4 };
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
    applyStagger(document.getElementById("itemGrid"), ".item-card, .fuse-weapon-card", 12);
  }
  if (nextTab === "battle") {
    if (wantArsenal) setBattleSubTab("arsenal");
    else setBattleSubTab(battleSubTab);
    renderBattleScreen();
    applyStagger(document.getElementById("rivalBoard"), ".rival-card", 6);
  }
  if (nextTab === "shop") {
    if (shopSectionTab === "supplies" && !ITEMS.some(it => it.tier === shopTierTab && state.unlocked.indexOf(it.id) === -1)) {
      shopTierTab = pickDefaultShopTier();
    }
    renderSupplyShop();
    applyStagger(document.getElementById("supplyGrid"), ".supply-card", 10);
  }
  if (nextTab === "dex") {
    renderDexFilters();
    renderDex();
    renderHallOfFame();
    applyStagger(document.getElementById("dexList"), ".dex-row", 8);
  }
  if (nextTab === "info") syncSettingsUI();
  if (typeof BackgroundStage !== "undefined" && BackgroundStage.sync) BackgroundStage.sync();
  syncAmbientMusicState();
}

function setShopSectionTab(tab) {
  shopSectionTab = tab === "gear" ? "gear" : "supplies";
  document.querySelectorAll("#shopModeTabs .mode-tab").forEach(b => {
    const act = b.getAttribute("data-shop-tab") === shopSectionTab;
    b.classList.toggle("active", act);
    b.setAttribute("aria-selected", act ? "true" : "false");
  });
  const supPanel = document.getElementById("shopSuppliesPanel");
  const gearPanel = document.getElementById("shopGearPanel");
  if (supPanel) supPanel.style.display = shopSectionTab === "supplies" ? "block" : "none";
  if (gearPanel) gearPanel.style.display = shopSectionTab === "gear" ? "block" : "none";
}

function openShopGearTab() {
  setShopSectionTab("gear");
  switchTab("shop");
}

function setDexModeTab(mode) {
  dexModeTab = mode === "records" ? "records" : "recipes";
  document.querySelectorAll("#dexModeTabs .mode-tab").forEach(b => {
    const act = b.getAttribute("data-dex-mode") === dexModeTab;
    b.classList.toggle("active", act);
    b.setAttribute("aria-selected", act ? "true" : "false");
  });
  const recP = document.getElementById("dexRecordsPanel");
  const listP = document.getElementById("dexRecipesPanel");
  if (recP) recP.style.display = dexModeTab === "records" ? "block" : "none";
  if (listP) listP.style.display = dexModeTab === "recipes" ? "block" : "none";
}

function renderHUD(opts) {
  animateCoinDisplay(state.coins);
  const rankNum = getRankNumber();
  const rankFull = getRank();
  const rankParts = rankFull.split(":");
  const rankTitleEl = document.getElementById("rankTitle");
  const rankLabelEl = document.getElementById("rankLabel");
  if (rankTitleEl) rankTitleEl.textContent = (rankParts[0] || ("RANK " + rankNum)).trim();
  if (rankLabelEl) rankLabelEl.textContent = (rankParts[1] || rankFull).trim();
  if (lastKnownRank !== null && rankNum > lastKnownRank) {
    lastKnownRank = rankNum;
    if (!(opts && opts.skipRankSfx) && SFX.tierUp) SFX.tierUp();
    if (!(opts && opts.skipRankToast)) showToast("RANK UP! " + rankFull);
  } else if (lastKnownRank === null || rankNum < lastKnownRank) {
    lastKnownRank = rankNum;
  }

  const fTitle = document.getElementById("forgeSectionTitle");
  const invEl = document.getElementById("invCount");
  if (forgeMode === "fuse") {
    if (fTitle) fTitle.textContent = "ARSENAL WEAPONS";
    if (invEl) invEl.textContent = state.rack.length + " / " + state.rackCapacity;
  } else {
    if (fTitle) fTitle.textContent = "ITEMS";
    if (invEl) invEl.textContent = state.unlocked.length + " / " + ITEMS.length;
  }

  const forgeToggle = document.getElementById("forgeModeToggle");
  if (forgeToggle) {
    forgeToggle.style.display = (state.rack.length >= 2 || forgeMode === "fuse") ? "grid" : "none";
  }

  const rackStr = state.rack.length + "/" + state.rackCapacity;
  const rackFull = state.rack.length >= state.rackCapacity;
  const navBadge = document.getElementById("navRackBadge");
  if (navBadge) {
    navBadge.textContent = rackStr;
    navBadge.className = "nav-badge" + (rackFull ? " full" : "");
  }
  const arsenalTabBtn = document.getElementById("battleArsenalTabBtn");
  if (arsenalTabBtn) {
    arsenalTabBtn.textContent = "ARSENAL (" + rackStr + ")";
  }
}

function renderForgeCraving() {
  const chip = document.getElementById("forgeCravingChip");
  if (!chip) return;
  const rackFull = state.rack.length >= state.rackCapacity;
  if (forgeMode === "fuse" || rackFull) {
    chip.style.display = "none";
    return;
  }
  const mut = state.shopCravingId ? getMutation(state.shopCravingId) : null;
  const hasPlayedOnce = (state.soldCount || 0) > 0 || (state.craftedCount || 0) >= 2 || (state.unlockedMutations || []).length > 1;
  if (!mut || !hasPlayedOnce) {
    chip.style.display = "none";
    return;
  }
  const matched = !!(selectedMutationId && selectedMutationId === mut.id);
  chip.style.display = "flex";
  chip.className = "forge-craving-chip" + (matched ? " matched" : "");
  chip.innerHTML = 'SHOP CRAVING: <strong style="color:' + mut.color + ';">' + mut.name.toUpperCase() + '</strong> (+25%)' + (matched ? ' &#10003;' : '');
}

function setForgeMode(mode) {
  forgeMode = mode === "fuse" ? "fuse" : "items";
  const mItems = document.getElementById("modeItemsBtn");
  const mFuse = document.getElementById("modeFuseBtn");
  const filterBar = document.getElementById("invFilterBar");
  const grid = document.getElementById("itemGrid");
  if (mItems) { mItems.classList.toggle("active", forgeMode === "items"); mItems.setAttribute("aria-selected", forgeMode === "items" ? "true" : "false"); }
  if (mFuse) { mFuse.classList.toggle("active", forgeMode === "fuse"); mFuse.setAttribute("aria-selected", forgeMode === "fuse" ? "true" : "false"); }
  if (filterBar) {
    const showFilters = forgeMode === "items" && (state.unlockedTiers || [1]).length > 1;
    filterBar.style.display = showFilters ? "flex" : "none";
  }
  if (grid) grid.classList.toggle("fuse-mode", forgeMode === "fuse");
  // Drop stale UIDs no longer on the rack
  fuseSlots = fuseSlots.map(uid => (uid && getRackEntry(uid)) ? uid : null);
  renderHUD({ skipRankSfx: true });
  renderSlots();
  renderItemGrid();
}

function renderSlots(popIndices) {
  renderForgeCraving();
  const pops = Array.isArray(popIndices) ? popIndices : [];
  const isFuse = forgeMode === "fuse";
  if (isFuse) {
    fuseSlots = fuseSlots.map(uid => (uid && getRackEntry(uid)) ? uid : null);
  }
  [0, 1].forEach(idx => {
    const el = document.getElementById("slot" + idx);
    if (isFuse) {
      const uid = fuseSlots[idx];
      const w = uid ? getRackWeaponByUid(uid) : null;
      const isTarget = !w && ((idx === 0 && !fuseSlots[0]) || (idx === 1 && fuseSlots[0] && !fuseSlots[1]));
      el.className = "slot" + (w ? " filled" : "") + (isTarget ? " active-target" : "");
      if (w) {
        const genTxt = w.fusionDepth ? ("GEN " + w.fusionDepth) : "GEN 0";
        el.innerHTML = '<span class="slot-clear">&times;</span><img class="hd-item" src="' + FusionRenderer.getWeaponSnapshotURL(w) + '" alt="' + w.name + '" /><div class="slot-label">' + w.name + '</div><div class="slot-fee">' + genTxt + '</div>';
      } else {
        el.innerHTML = '<div class="slot-empty">WEAPON ' + (idx + 1) + '</div>';
      }
      if (pops.indexOf(idx) !== -1) popElement(el, "slot-pop");
      return;
    }
    const id = slots[idx];
    const isTarget = !id && ((idx === 0 && !slots[0]) || (idx === 1 && slots[0] && !slots[1]));
    el.className = "slot" + (id ? " filled" : "") + (isTarget ? " active-target" : "");
    if (id) {
      const item = ITEMS.find(i => i.id === id);
      const tInfo = getTierInfo(item.tier);
      const feeHtml = tInfo.craftFee > 0 ? '<div class="slot-fee">&#9733;' + tInfo.craftFee + '</div>' : '';
      const hdCls = (SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(id)) ? ' class="hd-item"' : '';
      el.innerHTML = '<span class="slot-clear">&times;</span><img' + hdCls + ' src="' + SpriteEngine.getItemURL(id) + '" alt="' + item.name + '" /><div class="slot-label">' + item.name + '</div>' + feeHtml;
    } else {
      el.innerHTML = '<div class="slot-empty">SLOT ' + (idx + 1) + '</div>';
    }
    if (pops.indexOf(idx) !== -1) popElement(el, "slot-pop");
  });

  // 3rd Slot: Elemental Mutation (HD Cartoon Vial Art!)
  const mutEl = document.getElementById("slotMut");
  const mut = selectedMutationId ? getMutation(selectedMutationId) : null;
  if (mut) {
    const mutArtUrl = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("mut_" + mut.id)) || "";
    const mutVisual = mutArtUrl
      ? '<img class="mut-vial-img" src="' + mutArtUrl + '" alt="' + mut.name + '" />'
      : '<div class="mut-orb" style="background:' + mut.color + ';">' + mut.icon + '</div>';
    mutEl.className = "slot mut-slot filled";
    mutEl.innerHTML =
      '<span class="slot-clear">&times;</span>' +
      mutVisual +
      '<div class="slot-label">' + mut.name + '</div>' +
      '<div class="slot-fee">&#9733;' + mut.craftCost + '</div>';
  } else {
    mutEl.className = "slot mut-slot";
    mutEl.innerHTML = '<div class="slot-empty" style="color:var(--pink);">MUTATE</div>';
  }
  if (pops.indexOf(2) !== -1) popElement(mutEl, "slot-pop");

  // FORGE button & Arsenal-full swap (zero redundant warnings)
  const forgeBtn = document.getElementById("forgeBtn");
  const hint = document.getElementById("comboHint");
  const actionsRow = document.getElementById("benchActionsRow");
  const rackFull = !isFuse && state.rack.length >= state.rackCapacity;
  const fullNotice = document.getElementById("rackFullNotice");
  const fullText = document.getElementById("rackFullText");

  if (actionsRow) actionsRow.style.display = rackFull ? "none" : "flex";
  if (fullNotice) fullNotice.style.display = rackFull ? "flex" : "none";
  if (fullText && rackFull) {
    fullText.textContent = "Arsenal full (" + state.rack.length + "/" + state.rackCapacity + "). Free a slot to craft more.";
  }

  forgeBtn.classList.remove("ready-pulse");
  const benchEl = document.querySelector(".bench");
  if (benchEl) {
    const it0 = !isFuse && slots[0] ? getItem(slots[0]) : null;
    const it1 = !isFuse && slots[1] ? getItem(slots[1]) : null;
    const hasSingleBooster = !isFuse && (!!(it0 && it0.isBooster) !== !!(it1 && it1.isBooster));
    benchEl.classList.toggle("booster-glow", hasSingleBooster);
  }

  if (isFuse) {
    const wA = fuseSlots[0] ? getRackWeaponByUid(fuseSlots[0]) : null;
    const wB = fuseSlots[1] ? getRackWeaponByUid(fuseSlots[1]) : null;
    if (wA && wB && wA.uid !== wB.uid) {
      const nextGen = Math.max(wA.fusionDepth || 0, wB.fusionDepth || 0) + 1;
      if (nextGen > MAX_FUSION_GEN) {
        forgeBtn.disabled = true;
        forgeBtn.innerHTML = "<span>MAX GEN II REACHED</span>";
        hint.textContent = "Pick Gen 0 or Gen I weapons";
        hint.style.color = "var(--red)";
      } else {
        const fCost = getWeaponFusionCost(wA, wB, selectedMutationId);
        if (state.coins >= fCost.total) {
          forgeBtn.disabled = false;
          forgeBtn.classList.add("ready-pulse");
          forgeBtn.innerHTML = "<span>FUSE &middot; &#9733;" + fCost.total + "</span>";
        } else {
          const need = fCost.total - state.coins;
          forgeBtn.disabled = true;
          forgeBtn.innerHTML = "<span>NEED &#9733;" + need + " MORE</span>";
        }
        const preview = fuseWeapons(wA, wB, selectedMutationId);
        if (preview) {
          hint.innerHTML = 'Creates: <strong style="color:var(--cyan);">GEN ' + preview.fusionDepth + ' ' + preview.name + '</strong>';
          hint.style.color = "var(--text)";
        }
      }
    } else {
      forgeBtn.disabled = true;
      forgeBtn.innerHTML = "<span>FUSE WEAPONS</span>";
      hint.textContent = wA ? "Pick 1 more weapon" : "Pick 2 Arsenal weapons";
      hint.style.color = "var(--cyan)";
    }
    return;
  }

  if (rackFull) {
    hint.textContent = "Arsenal full";
    hint.style.color = "var(--red)";
  } else if (slots[0] && slots[1]) {
    const cost = getWeaponCraftCost(slots[0], slots[1], selectedMutationId);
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
      forgeBtn.innerHTML = "<span>NEED &#9733;" + need + " MORE</span>";
    }

    if (isComboKnown(slots[0], slots[1], selectedMutationId)) {
      const preview = craftWeapon(slots[0], slots[1], selectedMutationId);
      if (preview) {
        const rarity = getWeaponRarity(preview);
        hint.innerHTML = 'Creates: <strong style="color:' + rarity.color + ';">' + (preview.isStar ? '&#9733; ' : '') + preview.name + '</strong>';
        hint.style.color = "var(--text)";
      } else {
        hint.textContent = "Known recipe";
        hint.style.color = "var(--cyan)";
      }
    } else {
      hint.textContent = "??? Mystery combo";
      hint.style.color = "var(--muted)";
    }
  } else {
    forgeBtn.disabled = true;
    forgeBtn.innerHTML = mut ? ("<span>FORGE &middot; &#9733;" + mut.craftCost + "+</span>") : "<span>FORGE WEAPON</span>";
    hint.textContent = slots[0] ? "Pick 1 more" : "Pick 2 items";
    hint.style.color = "var(--muted)";
    const loneItem = slots[0] ? getItem(slots[0]) : (slots[1] ? getItem(slots[1]) : null);
    if (loneItem && loneItem.isBooster) {
      hint.textContent = "▲ BOOST! Pair any item to supercharge";
      hint.style.color = "var(--cyan)";
    }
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
  if (!wrap) return;
  const unlockedTiers = (state.unlockedTiers || [1]).slice().sort((a, b) => a - b);
  if (filterBar) {
    filterBar.style.display = (forgeMode === "items" && unlockedTiers.length > 1) ? "flex" : "none";
  }
  if (invTierFilter > 0 && unlockedTiers.indexOf(invTierFilter) === -1) {
    invTierFilter = 0;
  }
  wrap.innerHTML = "";
  const tabs = [{ val: 0, label: "ALL" }];
  unlockedTiers.forEach(t => tabs.push({ val: t, label: "T" + t }));
  tabs.forEach(tab => {
    const b = document.createElement("button");
    b.className = "tier-pill" + (invTierFilter === tab.val ? " active" : "");
    b.textContent = tab.label;
    b.addEventListener("click", () => {
      if (SFX.nav) SFX.nav();
      else SFX.tap();
      invTierFilter = tab.val;
      renderInvFilters();
      renderItemGrid();
    });
    wrap.appendChild(b);
  });
}

function renderItemGrid() {
  const grid = document.getElementById("itemGrid");
  grid.innerHTML = "";
  if (forgeMode === "fuse") {
    grid.classList.add("fuse-mode");
    const rackWeapons = state.rack.map(hydrateRackWeapon).filter(Boolean);
    if (!rackWeapons.length) {
      grid.innerHTML = '<div class="empty-msg">No weapons in your Arsenal yet. Craft 2 weapons in ITEMS mode first.</div>';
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
            '<span class="btype-pill btype-' + w.battleType + '">' + w.battleType + '</span>' +
            (w.secondaryType ? '<span class="btype-pill btype-' + w.secondaryType + '">' + w.secondaryType + '</span>' : '') +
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
      grid.appendChild(card);
    });
    return;
  }
  grid.classList.remove("fuse-mode");
  const list = ITEMS.filter(i => {
    if (state.unlocked.indexOf(i.id) === -1) return false;
    if (invTierFilter > 0 && i.tier !== invTierFilter) return false;
    return true;
  });

  if (!list.length) {
    grid.innerHTML = '<div class="empty-msg">No unlocked items in this tier yet. Visit SHOP to unlock more.</div>';
    return;
  }

  list.forEach(item => {
    const card = document.createElement("div");
    const isSelected = slots.indexOf(item.id) !== -1;
    card.className = "item-card" + (isSelected ? " selected" : "");
    const tInfo = getTierInfo(item.tier);
    const tierDot = invTierFilter === 0 ? ('<span class="item-tier-dot" style="background:' + tInfo.color + ';">T' + item.tier + '</span>') : '';
    const feeDot = tInfo.craftFee > 0 ? '<span class="item-fee-dot">' + tInfo.craftFee + '</span>' : '';
    const hdCls = (SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(item.id)) ? ' class="hd-item"' : '';
    card.innerHTML =
      tierDot +
      feeDot +
      '<img' + hdCls + ' src="' + SpriteEngine.getItemURL(item.id) + '" alt="' + item.name + '" />' +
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
  if (removed) { if (SFX.unslot) SFX.unslot(); else SFX.tap(); }
  else SFX.slot(changedIdx);
  renderSlots(removed ? [] : [changedIdx]);
  renderItemGrid();
}

function selectItem(id) {
  let changedIdx = -1;
  let removed = false;
  if (slots[0] === id) { slots[0] = null; changedIdx = 0; removed = true; }
  else if (slots[1] === id) { slots[1] = null; changedIdx = 1; removed = true; }
  else if (!slots[0]) { slots[0] = id; changedIdx = 0; }
  else if (!slots[1]) { slots[1] = id; changedIdx = 1; }
  else { slots[1] = id; changedIdx = 1; }

  if (removed) {
    if (SFX.unslot) SFX.unslot();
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
function openMutationModal() {
  clearToast();
  if (SFX.open) SFX.open();
  else SFX.tap();
  const list = document.getElementById("mutList");
  list.innerHTML = "";

  // NONE option
  const noneCard = document.createElement("div");
  noneCard.className = "mut-card" + (!selectedMutationId ? " selected" : "");
  noneCard.innerHTML =
    '<div class="mut-badge-box" style="background:#464d63;color:#fff;">OFF</div>' +
    '<div class="mut-info">' +
      '<div class="mut-name"><span>No Mutation</span><span class="mut-cost" style="color:var(--green);">FREE</span></div>' +
      '<div class="mut-desc">Standard weapon fusion · No extra fee</div>' +
    '</div>';
  noneCard.addEventListener("click", () => {
    if (SFX.unslot) SFX.unslot();
    else SFX.tap();
    selectedMutationId = null;
    closeModalEl("mutModal");
    syncModalBodyClass();
    renderSlots();
  });
  list.appendChild(noneCard);

  const uMuts = Array.isArray(state.unlockedMutations) ? state.unlockedMutations : ["fizzy"];
  const unlockedList = MUTATIONS.filter(m => uMuts.indexOf(m.id) !== -1);
  const lockedList = MUTATIONS.filter(m => uMuts.indexOf(m.id) === -1);

  unlockedList.forEach(m => {
    const isSel = selectedMutationId === m.id;
    const card = document.createElement("div");
    card.className = "mut-card" + (isSel ? " selected" : "");
    const mUrl = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("mut_" + m.id)) || "";
    const mBadge = mUrl
      ? '<div class="mut-badge-box has-hd" style="border-color:' + m.color + ';"><img src="' + mUrl + '" alt="' + m.name + '" /></div>'
      : '<div class="mut-badge-box" style="background:' + m.color + ';">' + m.icon + '</div>';
    card.innerHTML =
      mBadge +
      '<div class="mut-info">' +
        '<div class="mut-name"><span>' + m.name + '</span><span class="mut-cost">&#9733; ' + m.craftCost + ' &middot; ' + m.maxCharges + ' uses</span></div>' +
        '<div class="mut-stats">' + m.abilityName + ' &middot; ' + m.abilityDesc + '</div>' +
      '</div>';
    card.addEventListener("click", () => {
      SFX.mutate();
      selectedMutationId = m.id;
      closeModalEl("mutModal");
      syncModalBodyClass();
      renderSlots([2]);
      showToast("Mutation equipped: " + m.name);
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
          '<div class="mut-stats">Beat ' + (m.unlockBoss || 'Arena Boss') + '</div>' +
        '</div>';
      card.addEventListener("click", () => {
        if (SFX.denied) SFX.denied();
        closeModalEl("mutModal");
        syncModalBodyClass();
        setBattleSubTab("arena");
        switchTab("battle");
        showToast("Beat " + (m.unlockBoss || "Boss") + " in Arena to unlock " + m.name);
      });
      body.appendChild(card);
    });
    drawer.appendChild(body);
    list.appendChild(drawer);
  }

  document.getElementById("mutModal").classList.add("open");
  syncModalBodyClass();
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
  const shieldCost = BattleSystem.getShieldCost(maxT);
  const canBuyShield = state.shields < BattleSystem.MAX_SHIELDS && state.coins >= shieldCost;
  const shieldFull = state.shields >= BattleSystem.MAX_SHIELDS;

  const parryStock = typeof state.parryCharges === "number" ? state.parryCharges : 0;
  const parryCost = BattleSystem.getParryCost(maxT);
  const parryFull = parryStock >= BattleSystem.MAX_PARRY_STOCK;
  const canBuyParry = !parryFull && state.coins >= parryCost;

  const counterStock = typeof state.counterCharges === "number" ? state.counterCharges : 0;
  const counterCost = BattleSystem.getCounterCost(maxT);
  const counterFull = counterStock >= BattleSystem.MAX_COUNTER_STOCK;
  const canBuyCounter = !counterFull && state.coins >= counterCost;

  const slotIcon = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_slot")) || "";
  const shieldIcon = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_shield")) || "";
  const parryIcon = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_parry")) || "";
  const counterIcon = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_counter")) || "";
  const mkGearIcon = (url, alt) => url ? '<img class="gear-card-icon" src="' + url + '" alt="' + alt + '" />' : '';

  box.innerHTML =
    '<div class="upgrade-title"><span>BATTLE GEAR &amp; SLOTS</span><span>SLOTS: ' + cap + '/' + BattleSystem.MAX_RACK_SLOTS + '</span></div>' +
    '<div class="upgrade-grid upgrade-grid-2x2">' +
      '<div class="upgrade-card">' +
        '<div class="upgrade-card-top">' + mkGearIcon(slotIcon, "Arsenal Slot") + '<div class="upgrade-card-titles"><div class="upgrade-name">Arsenal Slot ' + (maxedSlots ? '(MAX)' : ('#' + (cap + 1))) + '</div><div class="upgrade-desc">Hold more weapons</div></div></div>' +
        '<button class="btn ' + (canBuySlot ? 'btn-gold' : 'btn-ghost') + ' btn-sm" id="buyRackSlotBtn" ' + (canBuySlot ? '' : 'disabled') + '>' +
          (maxedSlots ? 'MAX 10/10' : ('BUY &#9733;' + nextSlotCost)) +
        '</button>' +
      '</div>' +
      '<div class="upgrade-card">' +
        '<div class="upgrade-card-top">' + mkGearIcon(shieldIcon, "Shield") + '<div class="upgrade-card-titles"><div class="upgrade-name">Shield (' + state.shields + '/' + BattleSystem.MAX_SHIELDS + ')</div><div class="upgrade-desc">Prevents shatter</div></div></div>' +
        '<button class="btn ' + (canBuyShield ? 'btn-gold' : 'btn-ghost') + ' btn-sm" id="buyShieldBtn" ' + (canBuyShield ? '' : 'disabled') + '>' +
          (shieldFull ? 'FULL (3/3)' : ('BUY &#9733;' + shieldCost)) +
        '</button>' +
      '</div>' +
      '<div class="upgrade-card">' +
        '<div class="upgrade-card-top">' + mkGearIcon(parryIcon, "Parry Kit") + '<div class="upgrade-card-titles"><div class="upgrade-name">Parry Kit (' + parryStock + '/' + BattleSystem.MAX_PARRY_STOCK + ')</div><div class="upgrade-desc">Pattern defense</div></div></div>' +
        '<button class="btn ' + (canBuyParry ? 'btn-gold' : 'btn-ghost') + ' btn-sm" id="buyParryChargeBtn" ' + (canBuyParry ? '' : 'disabled') + '>' +
          (parryFull ? 'FULL' : ('BUY &#9733;' + parryCost)) +
        '</button>' +
      '</div>' +
      '<div class="upgrade-card">' +
        '<div class="upgrade-card-top">' + mkGearIcon(counterIcon, "Counter Kit") + '<div class="upgrade-card-titles"><div class="upgrade-name">Counter Kit (' + counterStock + '/' + BattleSystem.MAX_COUNTER_STOCK + ')</div><div class="upgrade-desc">Rhythm counter</div></div></div>' +
        '<button class="btn ' + (canBuyCounter ? 'btn-gold' : 'btn-ghost') + ' btn-sm" id="buyCounterChargeBtn" ' + (canBuyCounter ? '' : 'disabled') + '>' +
          (counterFull ? 'FULL' : ('BUY &#9733;' + counterCost)) +
        '</button>' +
      '</div>' +
    '</div>';

  const slotBtn = document.getElementById("buyRackSlotBtn");
  if (slotBtn && canBuySlot) {
    slotBtn.addEventListener("click", () => {
      if (state.rackCapacity >= BattleSystem.MAX_RACK_SLOTS || state.coins < nextSlotCost) return;
      state.coins -= nextSlotCost;
      state.rackCapacity++;
      saveState();
      SFX.tierUp();
      showToast("Arsenal expanded to " + state.rackCapacity + " slots");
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
  const parryBtn = document.getElementById("buyParryChargeBtn");
  if (parryBtn && canBuyParry) {
    parryBtn.addEventListener("click", () => {
      if ((state.parryCharges || 0) >= BattleSystem.MAX_PARRY_STOCK || state.coins < parryCost) return;
      state.coins -= parryCost;
      state.parryCharges = (state.parryCharges || 0) + 1;
      saveState();
      if (SFX.shopBuy) SFX.shopBuy(); else SFX.unlock();
      showToast("Bought Parry Kit (" + state.parryCharges + "/" + BattleSystem.MAX_PARRY_STOCK + ")");
      renderHUD();
      renderSupplyShop();
    });
  }
  const counterBtn = document.getElementById("buyCounterChargeBtn");
  if (counterBtn && canBuyCounter) {
    counterBtn.addEventListener("click", () => {
      if ((state.counterCharges || 0) >= BattleSystem.MAX_COUNTER_STOCK || state.coins < counterCost) return;
      state.coins -= counterCost;
      state.counterCharges = (state.counterCharges || 0) + 1;
      saveState();
      if (SFX.shopBuy) SFX.shopBuy(); else SFX.unlock();
      showToast("Bought Counter Kit (" + state.counterCharges + "/" + BattleSystem.MAX_COUNTER_STOCK + ")");
      renderHUD();
      renderSupplyShop();
    });
  }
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
    return '<div class="dummy-shop-card' + (isEq ? ' equipped' : '') + '">' +
      '<div class="dummy-shop-top">' +
        dThumb +
        '<div class="dummy-shop-head">' +
          '<span class="dummy-shop-name">' + d.name + '</span>' +
          '<span class="btype-pill btype-' + d.physicsType + '">' + d.physicsType + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="dummy-shop-desc">' + d.maxHp + ' HP &middot; ' + d.desc + '</div>' +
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
  const t = Math.max(1, Math.min(5, Math.floor(tier || getMaxUnlockedTier())));
  const map = (state.tierLadderProgress && typeof state.tierLadderProgress === "object") ? state.tierLadderProgress : {};
  const v = map[String(t)];
  return typeof v === "number" ? Math.max(0, Math.min(4, Math.floor(v))) : 0;
}

function isRookieFreshComeback(tierCap) {
  const tc = Math.max(1, Math.min(5, tierCap || getMaxUnlockedTier()));
  const minUp = BattleSystem.getMinAboveRookieWager(tc);
  return state.rack.length <= 1 && state.coins < minUp;
}

function getRivalLockStatus(rv) {
  const t = (rv && rv.ladderTier) || getMaxUnlockedTier();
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
  if (rv.isGateBoss) return "T" + rv.unlocksTier + " BOSS";
  if (rv.isRoamingBoss || rv.isThemedRival) return String(rv.name || "BOSS").split(" ")[0].toUpperCase();
  if (rv.tierId === "highroller") return "VET";
  if (rv.tierId === "contender") return "CONT";
  if (rv.tierId === "boss") return "BOSS";
  return "ROOKIE";
}

function renderLadderProgress(maxT, cleared) {
  const el = document.getElementById("battleLadderProgress");
  if (!el) return;
  const stepsHtml = activeRivals.slice(0, 4).map((rv, idx) => {
    const done = idx < cleared;
    const isCur = idx === cleared;
    const cls = done ? "done" : (isCur ? "current" : "locked");
    const numTxt = done ? "&#10003;" : String(idx + 1);
    return '<div class="ladder-step ' + cls + '">' +
      '<span class="lstep-num">' + numTxt + '</span>' +
      '<span class="lstep-lbl">' + getLadderShortLabel(rv) + '</span>' +
    '</div>';
  }).join("");
  el.innerHTML =
    '<div class="ladder-head">' +
      '<span>TIER ' + maxT + ' LADDER</span>' +
      '<span>' + Math.min(4, cleared) + '/4 CLEARED</span>' +
    '</div>' +
    '<div class="ladder-steps">' + stepsHtml + '</div>';
}

function renderSupplyShop() {
  renderShopUpgrades();
  renderShopDummies();
  const tabsWrap = document.getElementById("shopTierTabs");
  tabsWrap.innerHTML = "";
  TIERS.forEach(t => {
    const unlocked = state.unlockedTiers.indexOf(t.tier) !== -1;
    const btn = document.createElement("button");
    btn.className = "tier-pill" + (shopTierTab === t.tier ? " active" : "") + (!unlocked ? " locked-tab" : "");
    btn.innerHTML = unlocked ? ("T" + t.tier) : ("&#128274; T" + t.tier);
    btn.addEventListener("click", () => {
      if (SFX.nav) SFX.nav();
      else SFX.tap();
      shopTierTab = t.tier;
      renderSupplyShop();
    });
    tabsWrap.appendChild(btn);
  });

  const tInfo = getTierInfo(shopTierTab);
  const tierUnlocked = state.unlockedTiers.indexOf(tInfo.tier) !== -1;
  const banner = document.getElementById("shopTierBanner");

  if (tierUnlocked) {
    const tierItems = ITEMS.filter(i => i.tier === tInfo.tier);
    const ownedCount = tierItems.filter(i => state.unlocked.indexOf(i.id) !== -1).length;
    const feeTxt = tInfo.craftFee === 0 ? "Free to craft" : ("Craft fee: ★" + tInfo.craftFee + " / item");
    banner.style.borderColor = tInfo.color;
    banner.innerHTML =
      '<div class="tier-banner-top">' +
        '<div class="tier-banner-title" style="color:' + tInfo.color + ';">TIER ' + tInfo.tier + ': ' + tInfo.name.toUpperCase() + '</div>' +
        '<span class="badge" style="background:' + tInfo.color + ';color:#120d1d;">' + ownedCount + '/' + tierItems.length + '</span>' +
      '</div>' +
      '<div class="tier-banner-desc"><strong style="color:var(--gold);">' + feeTxt + '</strong> &middot; ' + tInfo.desc + '</div>';
  } else {
    const gateBoss = BattleSystem.TIER_GATE_BOSSES.find(b => b.unlocksTier === tInfo.tier);
    const bossMut = gateBoss && gateBoss.unlocksMutation ? getMutation(gateBoss.unlocksMutation) : null;
    const discoveries = state.discoveredStars.length + (state.discoveredEasterEggs || []).length;
    const paidOwnedCount = state.unlocked.filter(id => { const it = getItem(id); return it && it.cost > 0; }).length;
    const reqStars = (gateBoss && gateBoss.reqStars) || 0;
    const meetsReq = !reqStars || discoveries >= reqStars || paidOwnedCount >= reqStars * 2;
    const prevTier = tInfo.tier - 1;
    const ladderCleared = getTierLadderCleared(prevTier);
    const meetsLadder = ladderCleared >= 3;
    const tierReady = tInfo.tier === getMaxUnlockedTier() + 1;
    const readyNow = tierReady && meetsLadder && meetsReq;
    const btnEnabled = tierReady && (!meetsLadder || meetsReq);
    const btnLabel = !tierReady
      ? ('UNLOCK TIER ' + prevTier + ' FIRST')
      : (!meetsLadder
        ? ('CLIMB ARENA LADDER (' + ladderCleared + '/3)')
        : (!meetsReq
          ? ('NEED ' + reqStars + ' RECIPES (' + discoveries + '/' + reqStars + ')')
          : ('CHALLENGE ' + (gateBoss ? gateBoss.name.toUpperCase() : ('T' + tInfo.tier + ' BOSS')))));
    banner.style.borderColor = "var(--gold)";
    banner.innerHTML =
      '<div class="tier-banner-top">' +
        '<div class="tier-banner-title" style="color:' + tInfo.color + ';">&#128274; TIER ' + tInfo.tier + ': ' + tInfo.name.toUpperCase() + '</div>' +
      '</div>' +
      '<div class="req-box">' +
        '<div class="req-row"><span>Gate Boss</span><span class="req-val">' + (gateBoss ? gateBoss.name : ("Tier " + tInfo.tier + " Boss")) + '</span></div>' +
        '<div class="req-row"><span>Arena Ladder</span><span class="' + (meetsLadder ? 'req-ok' : 'req-val') + '">' + Math.min(3, ladderCleared) + '/3 Rivals' + (meetsLadder ? ' &#10003;' : '') + '</span></div>' +
        (reqStars ? ('<div class="req-row"><span>Discoveries</span><span class="' + (meetsReq ? 'req-ok' : 'req-val') + '">' + discoveries + '/' + reqStars + (meetsReq ? ' &#10003;' : '') + '</span></div>') : '') +
        '<div class="req-row"><span>Unlocks Free</span><span style="color:var(--pink);">Tier ' + tInfo.tier + (bossMut ? (' + ' + bossMut.name) : '') + '</span></div>' +
      '</div>' +
      '<button class="btn ' + (readyNow ? 'btn-gold' : (btnEnabled ? 'btn-cyan' : 'btn-ghost')) + ' btn-sm" id="challengeGateBossBtn" ' + (btnEnabled ? '' : 'disabled') + '>' +
        btnLabel +
      '</button>';
    const gbBtn = document.getElementById("challengeGateBossBtn");
    if (gbBtn && btnEnabled) {
      gbBtn.addEventListener("click", () => {
        activeRivals = BattleSystem.generateRivals(getMaxUnlockedTier(), state.unlockedTiers, state.unlockedMutations);
        setBattleSubTab("arena");
        switchTab("battle");
        if (readyNow) {
          setTimeout(() => {
            const bossCard = document.querySelector(".rival-gate-boss");
            if (bossCard && typeof bossCard.scrollIntoView === "function") {
              bossCard.scrollIntoView({ behavior: (SFX.isReducedMotion && SFX.isReducedMotion()) ? "auto" : "smooth", block: "center" });
            }
          }, 80);
          showToast("Defeat " + (gateBoss ? gateBoss.name : "the Gate Boss") + " to unlock Tier " + tInfo.tier);
        } else {
          showToast("Beat the next rival on the Tier " + prevTier + " Ladder (" + ladderCleared + "/3)");
        }
      });
    }
  }

  const grid = document.getElementById("supplyGrid");
  grid.innerHTML = "";
  const tierList = ITEMS.filter(i => i.tier === shopTierTab).slice().sort((a, b) => {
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
    card.innerHTML =
      '<img loading="lazy"' + hdCls + ' src="' + SpriteEngine.getItemURL(item.id) + '" alt="' + item.name + '" />' +
      '<div class="supply-name">' + item.name + '</div>' +
      '<span class="btype-pill btype-' + elType + '">' + elType + '</span>' +
      btnHtml;

    if (!owned && tierUnlocked) {
      const btn = card.querySelector("button");
      btn.addEventListener("click", () => {
        if (state.coins < item.cost) return;
        state.coins -= item.cost;
        state.unlocked.push(item.id);
        saveState();
        if (SFX.shopBuy) SFX.shopBuy(); else SFX.unlock();
        showToast("Unlocked " + item.name + "!");
        renderHUD();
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
  wrap.innerHTML = "";
  const tabs = [{ val: 0, label: "ALL" }];
  TIERS.forEach(t => tabs.push({ val: t.tier, label: "T" + t.tier }));
  tabs.forEach(tab => {
    const b = document.createElement("button");
    b.className = "tier-pill" + (dexTierFilter === tab.val ? " active" : "");
    b.textContent = tab.label;
    b.addEventListener("click", () => {
      if (SFX.nav) SFX.nav();
      else SFX.tap();
      dexTierFilter = tab.val;
      renderDexFilters();
      renderDex();
    });
    wrap.appendChild(b);
  });
}

function getRecipeMaxTier(key) {
  const parts = key.split("+");
  const a = ITEMS.find(i => i.id === parts[0]);
  const b = ITEMS.find(i => i.id === parts[1]);
  return Math.max(a ? a.tier : 1, b ? b.tier : 1);
}

function renderMasteryBadges() {
  const grid = document.getElementById("masteryGrid");
  const countEl = document.getElementById("masteryCount");
  if (!grid || !countEl) return;

  const mutSet = {};
  if (state.craftedCombos && typeof state.craftedCombos === "object") {
    Object.keys(state.craftedCombos).forEach(k => {
      const idx = k.indexOf("@");
      if (idx !== -1) mutSet[k.slice(idx + 1)] = true;
    });
  }
  const distinctMuts = Object.keys(mutSet).length;
  const stars = state.discoveredStars.length;
  const wins = state.battlesWon || 0;
  const streak = state.bestStreak || 0;
  const maxT = getMaxUnlockedTier();

  const badges = [
    { title: "Star Hunter",   prog: stars + "/10 Stars",        earned: stars >= 10 },
    { title: "Master Forger", prog: stars + "/45 Stars",        earned: stars >= 45 },
    { title: "Alchemist",     prog: distinctMuts + "/4 Elements", earned: distinctMuts >= 4 },
    { title: "Arena Champ",   prog: wins + "/5 Wins",           earned: wins >= 5 },
    { title: "Hot Streak",    prog: streak + "/3 Streak",       earned: streak >= 3 },
    { title: "Chaos Vault",   prog: "Tier " + maxT + "/5",      earned: maxT >= 5 }
  ];

  let earnedCount = 0;
  grid.innerHTML = "";
  badges.forEach(b => {
    if (b.earned) earnedCount++;
    const el = document.createElement("div");
    el.className = "mastery-badge" + (b.earned ? " earned" : "");
    el.innerHTML =
      '<div class="mastery-title">' + (b.earned ? "&#9733; " : "") + b.title + '</div>' +
      '<div class="mastery-prog">' + b.prog + '</div>';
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
    if (cat === "stars") btn.textContent = "STARS " + starFound + "/" + starTotal;
    else if (cat === "eggs") btn.textContent = "EGGS " + eggFound + "/" + eggTotal;
    else if (cat === "blunders") btn.textContent = "BLUNDERS " + blFound + "/" + blTotal;
  });

  const tierBar = document.getElementById("dexTierPills");
  const list = document.getElementById("dexList");
  list.innerHTML = "";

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
      return (foundList.indexOf(k) !== -1 && (r.name + " " + r.desc).toLowerCase().indexOf(q) !== -1) || k.toLowerCase().indexOf(q) !== -1;
    });
    if (!filtered.length) {
      list.innerHTML = '<div class="empty-msg">No matching entries.</div>';
      return;
    }
    filtered.forEach(key => {
      const r = table[key];
      const parts = key.split("+");
      const itemA = getItem(parts[0]);
      const itemB = getItem(parts[1]);
      const found = foundList.indexOf(key) !== -1;
      const row = document.createElement("div");
      row.className = "dex-row" + (found ? "" : " locked");
      if (found) {
        const fakeW = craftWeapon(parts[0], parts[1], null);
        const badgeCls = isEggs ? "badge-egg" : "badge-blunder";
        const badgeTxt = isEggs ? "EASTER EGG" : "BACKFIRE!";
        row.innerHTML =
          '<img loading="lazy" class="hd-smooth" src="' + FusionRenderer.getWeaponSnapshotURL(fakeW) + '" alt="' + r.name + '" />' +
          '<div class="dex-info">' +
            '<div class="dex-name">' + r.name + ' <span class="badge ' + badgeCls + '">' + badgeTxt + '</span></div>' +
            '<div class="dex-meta">' + (itemA ? itemA.name : parts[0]) + ' + ' + (itemB ? itemB.name : parts[1]) + '</div>' +
            '<div class="dex-desc">' + r.desc + '</div>' +
          '</div>';
        if (fakeW) {
          row.classList.add("inspectable-row");
          row.addEventListener("click", () => openWeaponInspect(fakeW));
        }
      } else {
        row.innerHTML =
          '<img loading="lazy" src="' + SpriteEngine.getItemURL(parts[0]) + '" style="filter:brightness(0) invert(0.45);background:transparent;" alt="Locked" />' +
          '<div class="dex-info">' +
            '<div class="dex-name">??? (' + (isEggs ? 'Secret Combo' : 'Mystery Blunder') + ')</div>' +
            '<div class="dex-meta">Hint: ' + (itemA ? itemA.name : parts[0]) + ' + ' + (itemB ? itemB.name.slice(0, 1) + '...' : '???') + '</div>' +
          '</div>';
      }
      list.appendChild(row);
    });
    return;
  }

  if (tierBar) tierBar.style.display = "flex";

  const allKeys = Object.keys(STAR_RECIPES);

  const q = dexSearchQuery.trim().toLowerCase();
  const filtered = allKeys.filter(key => {
    const r = STAR_RECIPES[key];
    const mt = getRecipeMaxTier(key);
    if (dexTierFilter > 0 && mt !== dexTierFilter) return false;
    if (q) {
      const found = state.discoveredStars.indexOf(key) !== -1;
      const parts = key.split("+");
      const a = ITEMS.find(i => i.id === parts[0]);
      const b = ITEMS.find(i => i.id === parts[1]);
      const hay = (found ? r.name + " " + r.desc + " " : "") + (a ? a.name : "") + " " + (found && b ? b.name : "");
      if (hay.toLowerCase().indexOf(q) === -1) return false;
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
    list.innerHTML = '<div class="empty-msg">No Star Recipes match this filter.</div>';
    return;
  }

  filtered.forEach(key => {
    const r = STAR_RECIPES[key];
    const parts = key.split("+");
    const idA = parts[0];
    const idB = parts[1];
    const itemA = ITEMS.find(i => i.id === idA);
    const itemB = ITEMS.find(i => i.id === idB);
    const mt = getRecipeMaxTier(key);
    const found = state.discoveredStars.indexOf(key) !== -1;
    const row = document.createElement("div");
    row.className = "dex-row" + (found ? "" : " locked");

    if (found) {
      const hydrated = craftWeapon(idA, idB, null) || { key: key, items: [idA, idB], itemNames: [itemA.name, itemB.name], maxTier: mt, name: r.name, desc: r.desc, isStar: true, mutation: null, seed: hashString(key), eff: r.eff, silly: r.silly, precision: 55, speed: 55 };
      const rarity = getWeaponRarity(hydrated);
      const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(key);
      row.classList.add("inspectable-row");
      row.innerHTML =
        '<img loading="lazy" class="' + rarity.frameCls + (isHD ? ' hd-art' : '') + '" src="' + FusionRenderer.getWeaponSnapshotURL(hydrated) + '" alt="' + r.name + '" title="Tap to inspect weapon" />' +
        '<div class="dex-info">' +
          '<div class="dex-name" style="color:' + rarity.color + ';">&#9733; ' + r.name + ' <span class="badge ' + rarity.cls + '" style="font-size:12px;padding:2px 6px;vertical-align:middle;">' + rarity.label + '</span></div>' +
          '<div class="dex-meta">' + itemA.name + ' + ' + itemB.name + '</div>' +
          '<div class="dex-desc">' + r.desc + '</div>' +
        '</div>';
      row.addEventListener("click", () => openWeaponInspect(hydrated));
    } else {
      const bothUnlocked = state.unlocked.indexOf(idA) !== -1 && state.unlocked.indexOf(idB) !== -1;
      const hdCls = (SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(idA)) ? ' class="hd-item"' : '';
      let bHint = '??? (Unlock Tier ' + mt + ' items!)';
      if (bothUnlocked || state.craftedCount >= 5) {
        const clueWord = itemB.name.split(" ")[0].toUpperCase();
        const fxClue = String(itemB.effect || "BONK").toUpperCase();
        bHint = 'Starts with "' + clueWord.slice(0, 1) + '..." &bull; ' + fxClue + (bothUnlocked ? ' (Both owned!)' : ' (Tier ' + itemB.tier + ')');
      }
      row.innerHTML =
        '<img loading="lazy"' + hdCls + ' src="' + SpriteEngine.getItemURL(idA) + '" style="filter:brightness(0) invert(0.45);background:transparent;" alt="Locked" />' +
        '<div class="dex-info">' +
          '<div class="dex-name">??? (Locked Star Recipe) <span style="color:' + getTierColor(mt) + ';font-size:12px;">[T' + mt + ']</span></div>' +
          '<div class="dex-meta">Hint: ' + itemA.name + ' + ' + bHint + '</div>' +
        '</div>';
    }
    list.appendChild(row);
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
  const dpr = Math.min(3, Math.max(1, (typeof window !== "undefined" && window.devicePixelRatio) ? window.devicePixelRatio : 1));
  const logical = 168;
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
      ctx.imageSmoothingEnabled = false;
      if (currentWeapon) {
        const bob = Math.sin(previewTick * 0.12) * 3.5;
        const drawSize = 148;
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
  if (capLabel) capLabel.textContent = state.rack.length + " / " + state.rackCapacity + " slots";

  const gearStrip = document.getElementById("rackGearStrip");
  if (gearStrip) {
    const pStk = typeof state.parryCharges === "number" ? state.parryCharges : 0;
    const cStk = typeof state.counterCharges === "number" ? state.counterCharges : 0;
    const canFuse = state.rack.length >= 2;
    gearStrip.innerHTML =
      '<div class="gear-counts">' +
        '<span>Shield <strong style="color:var(--cyan);">' + state.shields + '/' + BattleSystem.MAX_SHIELDS + '</strong></span>' +
        '<span>Parry <strong style="color:var(--cyan);">' + pStk + '/' + BattleSystem.MAX_PARRY_STOCK + '</strong></span>' +
        '<span>Counter <strong style="color:var(--gold);">' + cStk + '/' + BattleSystem.MAX_COUNTER_STOCK + '</strong></span>' +
      '</div>' +
      '<div class="rack-gear-btns">' +
        (canFuse ? '<button class="btn btn-gold btn-sm btn-inline" id="rackFuseBtn">FUSE</button>' : '') +
        '<button class="btn btn-ghost btn-sm btn-inline" id="rackToShopBtn">GEAR</button>' +
      '</div>';
    const rfb = document.getElementById("rackFuseBtn");
    if (rfb) rfb.addEventListener("click", () => {
      switchTab("forge");
      setForgeMode("fuse");
    });
    const rts = document.getElementById("rackToShopBtn");
    if (rts) rts.addEventListener("click", openShopGearTab);
  }

  const strip = document.getElementById("battleFighterStrip");
  const spot = document.getElementById("arsenalSpotlight");
  const rackWeapons = state.rack.map(hydrateRackWeapon).filter(Boolean);

  if (strip) {
    strip.innerHTML = "";
    if (!rackWeapons.length) {
      selectedFighterUid = null;
      strip.innerHTML =
        '<div class="spotlight-empty" style="width:100%;">' +
          '<span>Arsenal empty. Forge a weapon to start battling.</span>' +
          '<button class="btn btn-gold btn-sm btn-inline" id="spotGoForgeBtn">GO FORGE</button>' +
        '</div>';
      const gf = document.getElementById("spotGoForgeBtn");
      if (gf) gf.addEventListener("click", () => switchTab("forge"));
    } else {
      if (!selectedFighterUid || !rackWeapons.some(w => w.uid === selectedFighterUid)) {
        selectedFighterUid = rackWeapons[0].uid;
      }
      rackWeapons.forEach(w => {
        if (FusionRenderer.preloadWeapon) FusionRenderer.preloadWeapon(w);
        const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(w.key);
        const isHDSmooth = !isHD && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(w);
        const isSel = w.uid === selectedFighterUid;
        const rarity = getWeaponRarity(w);
        const chip = document.createElement("div");
        chip.className = "fighter-chip" + (isSel ? " selected" : "");
        chip.innerHTML =
          '<img class="' + rarity.frameCls + (isHD ? ' hd-art' : (isHDSmooth ? ' hd-smooth' : '')) + '" src="' + FusionRenderer.getWeaponSnapshotURL(w) + '" alt="' + w.name + '" />' +
          '<div class="fighter-chip-name" style="color:' + rarity.color + ';">' + w.name + '</div>' +
          '<span class="btype-pill btype-' + w.battleType + '">' + w.battleType + '</span>' +
          (w.wins > 0 ? '<span class="win-chip">' + w.wins + 'W</span>' : '') +
          (w.insured ? '<span class="shield-chip">SHIELD</span>' : '');
        chip.addEventListener("click", () => {
          if (w.uid === selectedFighterUid) {
            openWeaponInspect(w);
            return;
          }
          SFX.slot();
          selectedFighterUid = w.uid;
          renderBattleScreen();
        });
        strip.appendChild(chip);
      });
    }
  }

  if (!spot) return;
  const fighter = selectedFighterUid ? getRackWeaponByUid(selectedFighterUid) : null;
  if (!fighter) {
    spot.style.display = "none";
    return;
  }
  spot.style.display = "flex";

  const entry = getRackEntry(fighter.uid);
  const bt = BattleSystem.getWeaponBattleType(fighter);
  const rarity = getWeaponRarity(fighter);
  const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(fighter.key);
  const isHDSmooth = !isHD && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(fighter);
  const streak = BattleSystem.getStreakChallenge(fighter.wins);
  const pwr = BattleSystem.getWeaponCombatPower(fighter);
  const pBand = TypeSystem.precisionBand(typeof fighter.precision === "number" ? fighter.precision : 50);
  const spdBand = BattleSystem.getSpeedBand(fighter.speed);
  const estValue = Math.max(2, Math.round(fighter.baseValue * streak.resaleMult * getMarketSaturation(fighter).mult));

  spot.innerHTML =
    '<div class="rack-card-top">' +
      '<img class="spot-img ' + rarity.frameCls + (isHD ? ' hd-art' : (isHDSmooth ? ' hd-smooth' : '')) + '" src="' + FusionRenderer.getWeaponSnapshotURL(fighter) + '" alt="' + fighter.name + '" title="Tap to inspect weapon" />' +
      '<div class="rack-info">' +
        '<div class="rack-name" style="color:' + rarity.color + ';">' + (fighter.isStar ? '&#9733; ' : '') + fighter.name + '</div>' +
        '<div class="rack-tags">' +
          '<span class="badge ' + rarity.cls + '">' + rarity.label + '</span>' +
          (fighter.fusionDepth >= 1 ? ('<span class="badge badge-gen' + (fighter.fusionDepth >= 2 ? ' apex' : '') + '">GEN ' + fighter.fusionDepth + '</span>') : '') +
          '<span class="btype-pill btype-' + bt + '">' + bt + '</span>' +
          (fighter.secondaryType ? ('<span class="btype-pill btype-' + fighter.secondaryType + '">' + fighter.secondaryType + '</span>') : '') +
          renderTraitsHtml(fighter.traits) +
          (fighter.insured ? '<span class="shield-chip">SHIELDED</span>' : '') +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="weapon-stats-strip spot-stats">' +
      '<div class="wstat-tile"><span class="wstat-lbl">POWER</span><span class="wstat-val">' + pwr + '</span></div>' +
      '<div class="wstat-tile"><span class="wstat-lbl">SPEED</span><span class="wstat-val">' + spdBand.label + '</span></div>' +
      '<div class="wstat-tile"><span class="wstat-lbl">CRIT AIM</span><span class="wstat-val">' + pBand.label + '</span></div>' +
      '<div class="wstat-tile"><span class="wstat-lbl">SILLY</span><span class="wstat-val">' + (fighter.silly || 0) + '</span></div>' +
    '</div>' +
    '<div class="weapon-matchup-line">' + renderDirectMatchupHtml(fighter) + '</div>' +
    '<div class="spotlight-actions">' +
      '<button class="btn btn-red btn-sm" data-act="arena">BATTLE</button>' +
      '<button class="btn btn-gold btn-sm" data-act="sell">SELL ~&#9733;' + estValue + '</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="dummy">DUMMY</button>' +
      '<button class="btn ' + (fighter.insured ? 'btn-ghost' : 'btn-green') + ' btn-sm" data-act="shield" ' + (fighter.insured ? 'disabled' : '') + '>' +
        (fighter.insured ? 'SHIELDED' : 'SHIELD') +
      '</button>' +
    '</div>';

  spot.querySelector(".spot-img").addEventListener("click", () => openWeaponInspect(fighter));
  spot.querySelector('[data-act="arena"]').addEventListener("click", () => {
    setBattleSubTab("arena");
    window.scrollTo(0, 0);
  });
  spot.querySelector('[data-act="sell"]').addEventListener("click", () => openWeaponModal(fighter, { isNew: false, startOnSell: true }));
  spot.querySelector('[data-act="dummy"]').addEventListener("click", () => openWeaponModal(fighter, { isNew: false, startOnSell: false }));
  const shBtn = spot.querySelector('[data-act="shield"]');
  if (shBtn && !fighter.insured) {
    shBtn.addEventListener("click", () => {
      if (state.shields <= 0) {
        if (SFX.denied) SFX.denied();
        showToast("Buy a Duct-Tape Shield in Shop > Gear first");
        openShopGearTab();
        return;
      }
      if (!entry) return;
      state.shields--;
      entry.insured = true;
      saveState();
      if (SFX.tapeAttach) SFX.tapeAttach(); else SFX.shieldSave();
      showToast("Shield attached to " + fighter.name);
      renderHUD();
      renderRack();
      renderBattleScreen();
    });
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
    const fateTxt = h.fate === "SOLD" ? ("SOLD &#9733;" + (h.soldPrice || 0)) : (h.fate === "SHATTERED" ? "FELL IN GLORY" : (h.fate === "FUSED" ? "FUSED" : "ACTIVE"));
    const card = document.createElement("div");
    card.className = "hof-card";
    card.innerHTML =
      '<div class="hof-rank">#' + (idx + 1) + '</div>' +
      '<img' + (isHD ? ' class="hd-art"' : (isHDSmooth ? ' class="hd-smooth"' : '')) + ' src="' + FusionRenderer.getWeaponSnapshotURL(fakeW) + '" alt="' + h.name + '" />' +
      '<div class="hof-info">' +
        '<div class="hof-name">' + h.name + '</div>' +
        '<div class="hof-meta"><span class="btype-pill btype-' + h.battleType + '">' + h.battleType + '</span> &bull; ' + h.wins + ' WIN' + (h.wins === 1 ? '' : 'S') + (h.bestUpsetOdds < 40 ? ' &bull; UNDERDOG!' : '') + '</div>' +
      '</div>' +
      '<span class="fate-pill fate-' + (h.fate || 'ACTIVE') + '">' + fateTxt + '</span>';
    card.classList.add("inspectable-row");
    card.addEventListener("click", () => openWeaponInspect(fakeW, { hofMeta: { wins: h.wins, fate: h.fate, soldPrice: h.soldPrice } }));
    list.appendChild(card);
  });
}

function ensureRivals() {
  if (!activeRivals || !activeRivals.length) {
    activeRivals = BattleSystem.generateRivals(getMaxUnlockedTier(), state.unlockedTiers, state.unlockedMutations);
  }
}

function renderEquippedFighterBar() {
  const bar = document.getElementById("equippedFighterBar");
  if (!bar) return;
  const fighter = selectedFighterUid ? getRackWeaponByUid(selectedFighterUid) : null;
  if (!fighter) {
    bar.innerHTML =
      '<div class="eq-empty">' +
        '<span>No weapon ready — forge one to battle.</span>' +
        '<button class="btn btn-gold btn-sm btn-inline" id="eqGoForgeBtn">GO FORGE</button>' +
      '</div>';
    const b = document.getElementById("eqGoForgeBtn");
    if (b) b.addEventListener("click", () => switchTab("forge"));
    return;
  }
  const bt = BattleSystem.getWeaponBattleType(fighter);
  const rarity = getWeaponRarity(fighter);
  const pwr = BattleSystem.getWeaponCombatPower(fighter);
  const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(fighter.key);
  const isHDSmooth = !isHD && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(fighter);
  const canSwitch = state.rack.length > 1;
  bar.innerHTML =
    '<div class="eq-left" id="eqInspectArea" role="button" tabindex="0">' +
      '<img class="eq-thumb ' + rarity.frameCls + (isHD ? ' hd-art' : (isHDSmooth ? ' hd-smooth' : '')) + '" src="' + FusionRenderer.getWeaponSnapshotURL(fighter) + '" alt="' + fighter.name + '" />' +
      '<div class="eq-meta">' +
        '<div class="eq-name" style="color:' + rarity.color + ';">' + fighter.name + '</div>' +
        '<div class="eq-sub">' +
          '<span class="btype-pill btype-' + bt + '">' + bt + '</span>' +
          '<span>PWR ' + pwr + '</span>' +
          (fighter.wins > 0 ? '<span class="win-chip">' + fighter.wins + 'W</span>' : '') +
          (fighter.insured ? '<span class="shield-chip">SHIELD</span>' : '') +
        '</div>' +
      '</div>' +
    '</div>' +
    '<button class="btn btn-ghost btn-sm btn-inline" id="eqSwitchBtn">' + (canSwitch ? 'SWITCH' : 'MANAGE') + '</button>';

  const area = document.getElementById("eqInspectArea");
  if (area) area.addEventListener("click", () => openWeaponInspect(fighter));
  const swBtn = document.getElementById("eqSwitchBtn");
  if (swBtn) swBtn.addEventListener("click", () => {
    if (canSwitch) openFighterPickerModal();
    else setBattleSubTab("arsenal");
  });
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
    const row = document.createElement("button");
    row.type = "button";
    row.className = "fp-row" + (isSel ? " selected" : "");
    row.innerHTML =
      '<img class="fp-thumb ' + rarity.frameCls + (isHD ? ' hd-art' : (isHDSmooth ? ' hd-smooth' : '')) + '" src="' + FusionRenderer.getWeaponSnapshotURL(w) + '" alt="' + w.name + '" />' +
      '<div class="fp-info">' +
        '<div class="fp-name" style="color:' + rarity.color + ';">' + w.name + '</div>' +
        '<div class="fp-meta">' +
          '<span class="btype-pill btype-' + bt + '">' + bt + '</span>' +
          '<span>PWR ' + pwr + '</span>' +
          (w.wins > 0 ? '<span class="win-chip">' + w.wins + 'W</span>' : '') +
          (w.insured ? '<span class="shield-chip">SHIELD</span>' : '') +
        '</div>' +
      '</div>' +
      (isSel ? '<span class="badge badge-star">EQUIPPED</span>' : '');
    row.addEventListener("click", () => {
      SFX.slot();
      selectedFighterUid = w.uid;
      closeFighterPickerModal(true);
      renderBattleScreen();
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
  if (pType) { pType.textContent = matchup.pType; pType.className = "btype-pill btype-" + matchup.pType; }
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
  if (rType) { rType.textContent = matchup.rType; rType.className = "btype-pill btype-" + matchup.rType; }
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
    { id: "low", lbl: rv.tierId === "rookie" ? "FREE" : "SAFE" },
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
    sumEl.innerHTML = ws.wagerAmount > 0
      ? ('Stake &#9733;' + ws.wagerAmount + ' &rarr; Win <strong style="color:var(--green);">+&#9733;' + ws.totalWinGain + '</strong>')
      : ('Free &rarr; Win <strong style="color:var(--green);">+&#9733;' + ws.totalWinGain + '</strong>');
  }
  const noteEl = document.getElementById("pbWagerNote");
  if (noteEl) {
    if (!ws.affordable) {
      noteEl.textContent = "Not enough coins for this wager (you have ★" + state.coins + ").";
      noteEl.style.color = "var(--red)";
    } else if (rv.isGateBoss) {
      const um = rv.unlocksMutation ? getMutation(rv.unlocksMutation) : null;
      const umLabel = um ? um.name : (rv.unlocksMutation ? rv.unlocksMutation.toUpperCase() : "");
      noteEl.textContent = "Gate Boss: No weapon shatter on loss · Unlocks Tier " + rv.unlocksTier + (umLabel ? (" + " + umLabel) : "");
      noteEl.style.color = "var(--gold)";
    } else if (rv.isRoamingBoss && rv.unlocksMutation) {
      const um = getMutation(rv.unlocksMutation);
      noteEl.textContent = "Defeat to unlock " + (um ? um.name : rv.unlocksMutation.toUpperCase()) + " mutation!";
      noteEl.style.color = "var(--pink)";
    } else if (rv.tierId === "rookie" && ws.rookieDecayed) {
      noteEl.textContent = "Repeat Rookie payout reduced (-" + ws.rookieDecayPct + "%). Fight higher rivals to reset.";
      noteEl.style.color = "var(--orange)";
    } else if (ws.wagerAmount > 0) {
      noteEl.textContent = "Win pays back your ★" + ws.wagerAmount + " stake + ★" + ws.totalWinGain + " profit (" + ws.wagerMult.toFixed(2).replace(/\.00$/, "") + "x).";
      noteEl.style.color = "var(--muted)";
    } else {
      noteEl.textContent = "Free match — or choose a wager above to multiply winnings.";
      noteEl.style.color = "var(--muted)";
    }
  }

  // Shield & tactical gear prep
  const shBtn = document.getElementById("pbShieldToggleBtn");
  if (shBtn) {
    if (rv.noShatter) {
      shBtn.textContent = "NO SHATTER";
      shBtn.className = "btn btn-ghost btn-sm pb-shield-btn";
      shBtn.disabled = true;
    } else if (fighter.insured) {
      shBtn.textContent = "SHIELDED ✓";
      shBtn.className = "btn btn-green btn-sm pb-shield-btn";
      shBtn.disabled = true;
    } else if (state.shields > 0) {
      shBtn.textContent = "ATTACH SHIELD (" + state.shields + ")";
      shBtn.className = "btn btn-cyan btn-sm pb-shield-btn";
      shBtn.disabled = false;
    } else {
      shBtn.textContent = "0 SHIELDS";
      shBtn.className = "btn btn-ghost btn-sm pb-shield-btn";
      shBtn.disabled = true;
    }
  }
  const gearEl = document.getElementById("pbGearReadout");
  if (gearEl) {
    gearEl.textContent = "Parry " + (state.parryCharges || 0) + " · Counter " + (state.counterCharges || 0);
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
  renderRack();
  renderEquippedFighterBar();
  const board = document.getElementById("rivalBoard");
  if (!board) return;

  const maxT = getMaxUnlockedTier();
  const ladderCleared = getTierLadderCleared(maxT);
  renderLadderProgress(maxT, ladderCleared);

  const fighter = selectedFighterUid ? getRackWeaponByUid(selectedFighterUid) : null;

  board.innerHTML = "";
  activeRivals.forEach(rv => {
    if (FusionRenderer.preloadWeapon) FusionRenderer.preloadWeapon(rv.weapon);
    if (typeof AvatarRenderer !== "undefined" && AvatarRenderer.preloadPortrait) AvatarRenderer.preloadPortrait(rv.customerId);
    const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(rv.weapon.key);
    const isHDSmooth = !isHD && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(rv.weapon.key);
    const wagerOpts = {
      rookieFarmStreak: state.rookieFarmStreak || 0,
      rookieFresh: isRookieFreshComeback(rv.tierCap)
    };
    const wsLow = BattleSystem.computeWagerSpec(fighter, rv, state.coins, "low", wagerOpts);
    const lock = getRivalLockStatus(rv);
    const canEnter = !!(fighter && lock.unlocked);

    const subNote = !lock.unlocked
      ? ('<div class="rival-warn" style="color:var(--orange);">' + lock.reasons[0] + '</div>')
      : (rv.isGateBoss
          ? ('<div class="rival-warn" style="color:var(--gold);">Unlocks Tier ' + rv.unlocksTier + (rv.unlocksMutation ? (' + ' + ((getMutation(rv.unlocksMutation) && getMutation(rv.unlocksMutation).name) || rv.unlocksMutation.toUpperCase())) : '') + '</div>')
          : (rv.isRoamingBoss && rv.unlocksMutation
              ? ('<div class="rival-warn" style="color:var(--pink);">Unlocks ' + ((getMutation(rv.unlocksMutation) && getMutation(rv.unlocksMutation).name) || rv.unlocksMutation.toUpperCase()) + '</div>')
              : (lock.isCleared
                  ? '<div class="rival-warn" style="color:var(--green);">Cleared &#10003;</div>'
                  : (lock.isCurrent ? '<div class="rival-warn" style="color:var(--gold);">Next rung</div>' : ''))));

    const rewardLine = wsLow.wagerAmount > 0
      ? ('Min wager &#9733;' + wsLow.wagerAmount + ' &middot; Win +&#9733;' + wsLow.totalWinGain + '+')
      : ('Free &middot; Win +&#9733;' + wsLow.totalWinGain + '+');
    const btnText = !fighter ? 'BATTLE' : (!lock.unlocked ? lock.shortBtn : 'BATTLE');

    const card = document.createElement("div");
    const rRarity = getWeaponRarity(rv.weapon);
    const cardTierCls = rv.isGateBoss ? "rival-gate-boss" : (rv.isThemedRival ? "rival-themed" : (rv.tierCls === "tier-boss" ? "rival-boss" : (rv.tierCls === "tier-highroller" ? "rival-highroller" : "")));
    const cardStateCls = !lock.unlocked ? " rival-locked" : (lock.isCleared ? " rival-cleared" : (lock.isCurrent ? " rival-current" : ""));
    const rPortraitSrc = (typeof AvatarRenderer !== "undefined" && AvatarRenderer.getPortraitURL)
      ? AvatarRenderer.getPortraitURL(rv.customerId)
      : SpriteEngine.getCustomerURL(rv.customerId);
    const rPortraitHd = rv.customerId === "swimmer" || !!(SpriteEngine.hasHDCustomer && SpriteEngine.hasHDCustomer(rv.customerId));
    card.className = "px-box rival-card " + cardTierCls + cardStateCls;
    card.innerHTML =
      '<div class="rival-top">' +
        '<img class="rival-weapon-img ' + rRarity.frameCls + (isHD ? ' hd-art' : (isHDSmooth ? ' hd-smooth' : '')) + '" src="' + FusionRenderer.getWeaponSnapshotURL(rv.weapon) + '" alt="' + rv.weapon.name + '" title="Tap to inspect rival weapon" />' +
        '<div class="rival-info">' +
          '<div class="rival-name-row">' +
            '<div class="rival-who">' +
              '<img class="rival-portrait' + (rPortraitHd ? ' hd-portrait' : '') + '" src="' + rPortraitSrc + '" alt="' + rv.name + '" />' +
              '<span class="rival-name">' + rv.name + '</span>' +
            '</div>' +
            '<span class="rival-tier-tag ' + rv.tierCls + '">' + rv.tierLabel + '</span>' +
          '</div>' +
          '<div class="rival-weapon-row">' +
            '<span class="rival-weapon-name" style="color:' + rRarity.color + ';">' + (rv.weapon.isStar ? '&#9733; ' : '') + rv.weapon.name + '</span>' +
            '<span class="btype-pill btype-' + rv.battleType + '">' + rv.battleType + '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="rival-bottom">' +
        '<div>' +
          '<div class="rival-reward">' + rewardLine + '</div>' +
          subNote +
        '</div>' +
        '<button class="btn ' + (canEnter ? 'btn-red' : 'btn-ghost') + ' rival-fight-btn" ' + (canEnter ? '' : 'disabled') + '>' + btnText + '</button>' +
      '</div>';

    card.querySelector(".rival-weapon-img").addEventListener("click", () => openWeaponInspect(rv.weapon, { maskUndiscoveredStar: true }));
    const fightBtn = card.querySelector("button");
    if (fightBtn && canEnter) {
      fightBtn.addEventListener("click", () => openPreBattleModal(rv));
    }
    board.appendChild(card);
  });

  renderHallOfFame();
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
      playerGauge: 68,
      rivalGauge: 24,
      parryUsesLeft: 2,
      counterUsesLeft: (rival.isGateBoss || rival.isRoamingBoss || rival.tierId === "boss") ? 2 : 1,
      bossMutUsed: false,
      discoBonusActive: false,
      startedAt: Date.now()
    };
    saveState();
  }
  const rvLadderTier = (rival && rival.ladderTier) || getMaxUnlockedTier();
  const ladderClearedBefore = getTierLadderCleared(rvLadderTier);
  const nextStageRv = (typeof rival.ladderStage === "number" && rival.ladderStage < 3)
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
  BattleSystem.startBattle(fighter, rival, onBattleComplete, {
    resumeState: resumeState || null,
    firstBattle: (state.battlesWon === 0 && state.battlesLost === 0),
    ladderClearedBefore: ladderClearedBefore,
    nextStageLabel: nextStageLabel,
    nextStageUnlocked: nextStageUnlocked,
    wagerMode: state.wagerMode || "low",
    wagerAmount: wager,
    wagerOpts: wagerOpts,
    playerCoins: state.coins,
    parryStock: typeof state.parryCharges === "number" ? state.parryCharges : 0,
    counterStock: typeof state.counterCharges === "number" ? state.counterCharges : 0,
    getStock: () => ({ parry: state.parryCharges || 0, counter: state.counterCharges || 0 }),
    onTacticalSpent: (kind) => {
      if (kind === "parry") state.parryCharges = Math.max(0, (state.parryCharges || 0) - 1);
      else if (kind === "counter") state.counterCharges = Math.max(0, (state.counterCharges || 0) - 1);
      saveState();
      renderRack();
    },
    onTurnCheckpoint: (snap) => {
      if (snap) {
        state.pendingBattle = snap;
        saveState();
      }
    },
    onMutationSpent: (uid, chargesLeft) => {
      const entry = getRackEntry(uid);
      if (entry) {
        entry.mutationCharges = chargesLeft;
        saveState();
        renderRack();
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
  const stepBox = document.getElementById("unlockStepBox");
  const resBox = document.getElementById("battleResultBox");
  if (!stepBox || !pendingRewardQueue.length || idx >= pendingRewardQueue.length) {
    closeBattleAndRewards();
    return;
  }
  pendingRewardIdx = idx;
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

function closeBattleAndRewards(targetTab, targetShopTier) {
  pendingRewardQueue = [];
  pendingRewardIdx = 0;
  BattleSystem.stopBattle();
  closeModalEl("battleModal");
  const liveChrome = document.getElementById("battleLiveChrome");
  if (liveChrome) liveChrome.style.display = "block";
  const stepBox = document.getElementById("unlockStepBox");
  if (stepBox) stepBox.style.display = "none";
  syncAmbientMusicState();
  syncModalBodyClass();
  renderInvFilters();
  renderBattleScreen();
  renderSupplyShop();
  if (targetTab === "shop") {
    if (targetShopTier) shopTierTab = targetShopTier;
    setShopSectionTab("supplies");
    switchTab("shop");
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
    saveState();
    renderHUD();
    renderRack();
    renderBattleScreen();
    return;
  }

  // Track Rookie farm streak (resets when challenging upwards or unlocking a tier)
  if (result.rival && result.rival.tierId === "rookie") {
    if (result.outcome === "WIN" && !result.rookieFreshActive) {
      state.rookieFarmStreak = (state.rookieFarmStreak || 0) + 1;
    }
  } else if (result.rival && result.rival.tierId !== "rookie") {
    state.rookieFarmStreak = 0;
  }

  let playedTierUp = false;
  let newlyUnlockedTier = null;
  if (result.outcome === "WIN") {
    clearToast();
    // Refund escrowed wager + pure profit reward
    state.coins += wagerEscrowed + result.totalReward;
    state.totalEarned += result.totalReward;
    state.battlesWon++;
    if (result.isUnderdog) {
      state.underdogWins++;
      if (result.matchup.winChance < state.biggestUpsetOdds) {
        state.biggestUpsetOdds = result.matchup.winChance;
        state.biggestUpsetLabel = (result.matchup.vibe && result.matchup.vibe.upsetLabel) ? result.matchup.vibe.upsetLabel : "UNDERDOG UPSET!";
      }
    }
    if (result.supplyDrop) {
      state.parryCharges = Math.min(BattleSystem.MAX_PARRY_STOCK, (state.parryCharges || 0) + 2);
      state.counterCharges = Math.min(BattleSystem.MAX_COUNTER_STOCK, (state.counterCharges || 0) + 1);
    }
    // Advance Rival Ladder progress for the rival's tier
    if (!state.tierLadderProgress || typeof state.tierLadderProgress !== "object") {
      state.tierLadderProgress = {};
    }
    if (result.rival && typeof result.rival.ladderStage === "number") {
      const rvTier = result.rival.ladderTier || getMaxUnlockedTier();
      const curCleared = getTierLadderCleared(rvTier);
      const nextCleared = Math.max(curCleared, result.rival.ladderStage + 1);
      state.tierLadderProgress[String(rvTier)] = nextCleared;
      if (result.rival.ladderStage === curCleared && result.rival.ladderStage < 3 && !result.rival.unlocksTier) {
        const nextRv = activeRivals.find(r => r.ladderStage === result.rival.ladderStage + 1);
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
      }
    }
    // REQ-BATTLE-05: Gateway / Roaming Boss Tier & Mutation Unlocks -> Stepped 1-at-a-time Reveal!
    if (result.rival && result.rival.unlocksTier && state.unlockedTiers.indexOf(result.rival.unlocksTier) === -1) {
      const nextT = result.rival.unlocksTier;
      newlyUnlockedTier = nextT;
      state.unlockedTiers.push(nextT);
      state.rookieFarmStreak = 0;
      state.tierLadderProgress[String(nextT - 1)] = 4;
      if (typeof state.tierLadderProgress[String(nextT)] !== "number") {
        state.tierLadderProgress[String(nextT)] = 0;
      }
      if (!Array.isArray(state.defeatedTierBosses)) state.defeatedTierBosses = [];
      if (state.defeatedTierBosses.indexOf(nextT) === -1) {
        state.defeatedTierBosses.push(nextT);
      }
      playedTierUp = true;
      if (SFX.tierUp) SFX.tierUp();
      const tInfo = getTierInfo(nextT);
      const sampleItems = ITEMS.filter(it => it.tier === nextT).slice(0, 3);
      const thumbsHtml = sampleItems.map((it, idx) =>
        '<div class="unlock-item-chip" style="--chip-i:' + idx + ';"><img class="hd-item" src="' + SpriteEngine.getItemURL(it.id) + '" alt="' + it.name + '" /><span>' + it.name + '</span></div>'
      ).join("");
      pendingRewardQueue.push({
        title: "TIER " + nextT + " UNLOCKED!",
        color: tInfo ? tInfo.color : "#ffca3a",
        desc: (tInfo ? (tInfo.name + " — ") : "") + ITEMS.filter(it => it.tier === nextT).length + " new items are now open in the Supply Shop.",
        visualHtml: '<div class="unlock-items-row">' + thumbsHtml + '</div>',
        shopTier: nextT
      });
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
          desc: um ? (um.abilityName + " — " + um.abilityDesc) : "Equip this new element in the Forge Anvil.",
          visualHtml: umVis
        });
      }
    }
    if (result.supplyDrop) {
      const pIconUrl = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_parry")) || "";
      const cIconUrl = (SpriteEngine.getUIArtURL && SpriteEngine.getUIArtURL("gear_counter")) || "";
      pendingRewardQueue.push({
        title: "BOSS SUPPLY DROP",
        color: "#4fd1e8",
        desc: "Your defensive kits were restocked for the next Arena ladder.",
        visualHtml:
          '<div class="unlock-gear-row">' +
            '<div class="unlock-gear-tile">' + (pIconUrl ? '<img class="unlock-gear-icon" src="' + pIconUrl + '" alt="Parry Kits" />' : '') + '<strong style="color:var(--cyan);">+2</strong><span>Parry Kits</span></div>' +
            '<div class="unlock-gear-tile">' + (cIconUrl ? '<img class="unlock-gear-icon" src="' + cIconUrl + '" alt="Counter Kit" />' : '') + '<strong style="color:var(--gold);">+1</strong><span>Counter Kit</span></div>' +
          '</div>'
      });
    }
    if (newlyUnlockedTier && pendingRewardQueue.length > 0) {
      const lastCard = pendingRewardQueue[pendingRewardQueue.length - 1];
      lastCard.finalActionLabel = "VISIT TIER " + newlyUnlockedTier + " SHOP";
      lastCard.finalShopTier = newlyUnlockedTier;
    }

    if (entry) {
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
  if (resBoxEl) {
    resBoxEl.classList.toggle("is-win", result.outcome === "WIN");
    popElement(resBoxEl, "outcome-enter");
    const confEl = document.getElementById("bResConfetti");
    if (result.outcome === "WIN") {
      spawnConfetti(confEl, result.rival && result.rival.isGateBoss ? 30 : 20);
      if (result.totalReward > 0) {
        setTimeout(() => spawnCoinFlight(document.getElementById("bResultReward"), result.rival && result.rival.isGateBoss ? 8 : 6), 220);
      }
    } else if (confEl) {
      confEl.innerHTML = "";
    }
  }

  activeRivals = BattleSystem.generateRivals(getMaxUnlockedTier(), state.unlockedTiers, state.unlockedMutations);
  saveState();
  renderHUD({ skipRankSfx: playedTierUp, skipRankToast: pendingRewardQueue.length > 0 });
  renderInvFilters();
  renderSlots();
  renderRack();
  renderSupplyShop();
  renderBattleScreen();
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

    isNewStar = weapon.isStar && state.discoveredStars.indexOf(weapon.key) === -1;
    if (isNewStar) {
      state.discoveredStars.push(weapon.key);
      if (SFX.starDiscovery) SFX.starDiscovery(); else SFX.star();
    } else if (weapon.isEasterEgg) {
      if (!Array.isArray(state.discoveredEasterEggs)) state.discoveredEasterEggs = [];
      if (state.discoveredEasterEggs.indexOf(weapon.key) === -1) {
        isNewEgg = true;
        state.discoveredEasterEggs.push(weapon.key);
        if (SFX.easterEgg) SFX.easterEgg(); else if (SFX.starDiscovery) SFX.starDiscovery(); else SFX.star();
        showToast("SECRET EASTER EGG: " + weapon.name + "!");
      } else if (weapon.isStar) {
        SFX.star();
      } else if (!options.skipForgeSfx) {
        SFX.forge();
      }
    } else if (weapon.isAntiSynergy) {
      if (!Array.isArray(state.discoveredBlunders)) state.discoveredBlunders = [];
      if (state.discoveredBlunders.indexOf(weapon.key) === -1) {
        state.discoveredBlunders.push(weapon.key);
        // Flat +25 stipend + base craft fee refund (excludes mutation cost exploit)
        const baseFeeOnly = Math.max(0, (weapon.craftCost || 0) - (weapon.mutation ? weapon.mutation.craftCost : 0));
        const grant = baseFeeOnly + 25;
        state.coins += grant;
        state.totalEarned += grant;
        if (SFX.blunder) SFX.blunder(); else if (SFX.coin) SFX.coin();
        showToast("BACKFIRE! Science Fail Grant +★" + grant + "!");
      } else if (!options.skipForgeSfx) {
        SFX.forge();
      }
    } else if (weapon.isStar) {
      SFX.star();
    } else {
      if (!options.skipForgeSfx) SFX.forge();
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
  const previewWrap = document.getElementById("weaponPreviewWrap");
  if (previewWrap) {
    previewWrap.className = "weapon-preview-wrap " + rarity.frameCls;
  }

  const classBadge = document.getElementById("mTypeClassBadge");
  if (classBadge) {
    classBadge.textContent = bt;
    classBadge.className = "btype-pill btype-" + bt;
  }
  const classBadge2 = document.getElementById("mTypeClassBadge2");
  if (classBadge2) {
    if (weapon.secondaryType && weapon.secondaryType !== bt) {
      classBadge2.style.display = "inline-block";
      classBadge2.textContent = weapon.secondaryType;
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
  titleEl.textContent = (weapon.isStar ? "★ " : "") + weapon.name;
  titleEl.style.color = rarity.color;

  // Single clean Star/Secret celebration banner (no triple repetition)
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
      starBanner.textContent = "★ NEW STAR WEAPON · #" + state.discoveredStars.length + " / " + Object.keys(STAR_RECIPES).length;
    } else if (isNewEgg) {
      starBanner.style.display = "block";
      starBanner.className = "star-reveal-banner egg";
      starBanner.textContent = "SECRET EASTER EGG DISCOVERED!";
    } else if (weapon.isStar) {
      starBanner.style.display = "block";
      starBanner.className = "star-reveal-banner known";
      starBanner.textContent = "★ STAR RECIPE · +12% POWER";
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
  const pEl = document.getElementById("mPowerNum");
  const syEl = document.getElementById("mSillyNum");
  if (pEl) pEl.textContent = String(pwr);
  if (syEl) syEl.textContent = String(weapon.silly);

  if (!isNew && SFX.open) SFX.open();

  // Restore persisted buyers & craving for this Rack weapon (prevents free reroll exploit)
  hydrateBuyerState(weapon.uid ? getRackEntry(weapon.uid) : null);

  document.getElementById("weaponModal").classList.add("open");
  syncModalBodyClass();
  DummyArena.open(weapon, { delayAutoHitMs: isSpecialCelebrate ? 760 : 240 });
  startWeaponPreviewLoop();

  if (options.startOnSell) {
    document.getElementById("phaseTest").style.display = "none";
    document.getElementById("phaseSell").style.display = "block";
    syncAmbientMusicState();
    showBuyer();
  } else {
    document.getElementById("phaseTest").style.display = "block";
    document.getElementById("phaseSell").style.display = "none";
    syncAmbientMusicState();
  }
}

function calcOffer(customer, weapon, craving, jitterOverride) {
  let mult = customer.calcMult(weapon);
  // Physical trait buyer micro-perks (capped gently)
  if (Array.isArray(weapon.traits)) {
    if (weapon.traits.indexOf("STINKY") !== -1 && (customer.id === "clown" || customer.id === "alien" || customer.id === "scientist")) {
      mult += 0.10;
    }
    if (weapon.traits.indexOf("ROYAL") !== -1 && (customer.id === "collector" || customer.id === "knight" || customer.id === "dj")) {
      mult += 0.10;
    }
  }
  const streak = BattleSystem.getStreakChallenge(weapon.wins || 0);
  mult *= streak.resaleMult;
  const sat = getMarketSaturation(weapon);
  mult *= sat.mult;
  if (weapon.dummyStamp === "GOLD CRUSHER") mult *= 1.10;
  else if (weapon.dummyStamp) mult *= 1.05;
  const cravingMatch = !!(craving && weapon.mutation && !weapon.mutationDepleted && weapon.mutation.id === craving.id);
  if (cravingMatch) mult *= 1.25;
  const jitter = typeof jitterOverride === "number" ? jitterOverride : (0.93 + Math.random() * 0.14);
  return {
    price: Math.max(2, Math.round(weapon.baseValue * mult * jitter)),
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
      swName.textContent = (currentWeapon.isStar ? "★ " : "") + currentWeapon.name;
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
      swAttrs.innerHTML =
        '<span class="attr-chip eff">PWR ' + BattleSystem.getWeaponCombatPower(currentWeapon) + '</span>' +
        '<span class="attr-chip silly">SILLY ' + currentWeapon.silly + '</span>' +
        (currentWeapon.dummyStamp ? '<span class="attr-chip" style="color:var(--gold);border-color:var(--gold);">' + currentWeapon.dummyStamp + ' +5%</span>' : '');
    }
  }

  const cImg = document.getElementById("cImg");
  cImg.src = SpriteEngine.getCustomerURL(c.id);
  cImg.classList.toggle("hd-portrait", !!(SpriteEngine.hasHDCustomer && SpriteEngine.hasHDCustomer(c.id)));
  document.getElementById("cName").textContent = c.name;
  document.getElementById("cTrait").textContent = c.trait;
  document.getElementById("cQuote").textContent = '"' + c.quote(currentWeapon) + '"';
  document.getElementById("cOffer").innerHTML = "&#9733; " + currentOffer;

  const cravBanner = document.getElementById("cravingBanner");
  if (currentCraving && res.cravingMatch) {
    cravBanner.style.display = "flex";
    cravBanner.className = "craving-banner matched";
    document.getElementById("cravingText").textContent = "CRAVING: " + currentCraving.name.toUpperCase() + " (+25% BONUS)";
    document.getElementById("cravingStatus").textContent = "MATCHED";
  } else {
    cravBanner.style.display = "none";
  }

  const ratio = currentOffer / Math.max(1, currentWeapon.baseValue);
  currentOfferMeta = { ratio: ratio, cravingMatch: res.cravingMatch };
  const noteEl = document.getElementById("cNote");
  if (res.cravingMatch) { noteEl.textContent = "Craving Jackpot"; noteEl.style.color = "var(--gold)"; }
  else if (ratio >= 1.32) { noteEl.textContent = "Mega Deal"; noteEl.style.color = "var(--gold)"; }
  else if (ratio >= 1.06) { noteEl.textContent = "Great offer"; noteEl.style.color = "var(--green)"; }
  else if (ratio <= 0.8) { noteEl.textContent = "Lowball offer"; noteEl.style.color = "var(--red)"; }
  else { noteEl.textContent = "Fair offer"; noteEl.style.color = "var(--cyan)"; }
  if (typeof SFX !== "undefined" && SFX.buyerReaction) {
    if (res.cravingMatch || ratio >= 1.32) SFX.buyerReaction("jackpot");
    else if (ratio <= 0.8) SFX.buyerReaction("lowball");
  }

  const satTag = document.getElementById("cSatTag");
  if (satTag) {
    if (res.sat && res.sat.count > 0) {
      satTag.style.display = "inline-block";
      satTag.textContent = res.sat.label;
      satTag.className = "offer-sat-tag" + (res.sat.count >= 2 ? " severe" : "");
    } else {
      satTag.style.display = "none";
    }
  }

  const profit = currentOffer - currentWeapon.craftCost;
  const pLine = document.getElementById("cProfitLine");
  if (pLine) {
    if (currentWeapon.craftCost > 0) {
      const pCls = profit >= 0 ? "profit-pos" : "profit-neg";
      const pSign = profit >= 0 ? "+" : "";
      pLine.style.display = "block";
      pLine.innerHTML = 'Fee &#9733;' + currentWeapon.craftCost + ' &middot; Net <span class="' + pCls + '">' + pSign + '&#9733;' + profit + '</span>';
    } else {
      pLine.style.display = "none";
    }
  }

  document.getElementById("acceptOfferBtn").textContent = "SELL · ★" + currentOffer;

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
document.getElementById("modeItemsBtn").addEventListener("click", () => {
  if (SFX.nav) SFX.nav(); else SFX.tap();
  setForgeMode("items");
});
document.getElementById("modeFuseBtn").addEventListener("click", () => {
  if (SFX.nav) SFX.nav(); else SFX.tap();
  setForgeMode("fuse");
});
document.querySelectorAll("#dexCategoryTabs .dex-cat-tab").forEach(btn => {
  btn.addEventListener("click", () => {
    if (SFX.nav) SFX.nav(); else SFX.tap();
    dexCategory = btn.getAttribute("data-dex-cat") || "stars";
    renderDex();
  });
});

document.getElementById("slot0").addEventListener("click", () => {
  if (forgeMode === "fuse") {
    if (fuseSlots[0]) { if (SFX.unslot) SFX.unslot(); else SFX.tap(); fuseSlots[0] = null; renderSlots(); renderItemGrid(); }
    return;
  }
  if (slots[0]) {
    if (SFX.unslot) SFX.unslot(); else SFX.tap();
    slots[0] = null;
    renderSlots();
    renderItemGrid();
  }
});
document.getElementById("slot1").addEventListener("click", () => {
  if (forgeMode === "fuse") {
    if (fuseSlots[1]) { if (SFX.unslot) SFX.unslot(); else SFX.tap(); fuseSlots[1] = null; renderSlots(); renderItemGrid(); }
    return;
  }
  if (slots[1]) {
    if (SFX.unslot) SFX.unslot(); else SFX.tap();
    slots[1] = null;
    renderSlots();
    renderItemGrid();
  }
});
document.getElementById("slotMut").addEventListener("click", () => {
  openMutationModal();
});
document.getElementById("closeMutBtn").addEventListener("click", () => {
  if (SFX.close) SFX.close(); else SFX.tap();
  closeModalEl("mutModal");
  syncModalBodyClass();
});

document.getElementById("randomBtn").addEventListener("click", () => {
  if (SFX.randomize) SFX.randomize(); else SFX.slot();
  if (forgeMode === "fuse") {
    const elig = state.rack.map(hydrateRackWeapon).filter(w => w && (w.fusionDepth || 0) < MAX_FUSION_GEN);
    if (elig.length < 2) { showToast("Need 2 Gen 0/I weapons to fuse!"); return; }
    const a = elig.splice(Math.floor(Math.random() * elig.length), 1)[0];
    const b = elig[Math.floor(Math.random() * elig.length)];
    fuseSlots = [a.uid, b.uid];
    renderSlots([0, 1]);
    renderItemGrid();
    return;
  }
  const pool = state.unlocked.slice();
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
  const totalMs = reduced ? 240 : (isSpecial ? 1260 : 980);

  if (!overlay || !canvas) {
    if (typeof onDone === "function") onDone();
    return;
  }

  const ctx = canvas.getContext("2d");
  const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  const LW = 280, LH = 220;
  canvas.width = Math.round(LW * dpr);
  canvas.height = Math.round(LH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const leftImg = new Image();
  const rightImg = new Image();
  if (opts && opts.leftUrl) leftImg.src = opts.leftUrl;
  if (opts && opts.rightUrl) rightImg.src = opts.rightUrl;
  const resultImg = new Image();
  if (opts && opts.resultUrl) resultImg.src = opts.resultUrl;
  const accent = (opts && opts.accentColor) || "#ffca3a";

  overlay.classList.add("open");
  if (labelEl) labelEl.textContent = isFuse ? "FUSING WEAPONS..." : "HEATING ANVIL...";
  if (skipEl) skipEl.style.opacity = reduced ? "0.9" : "0.35";
  if (!reduced && typeof SFX !== "undefined" && SFX.forgeWindup) SFX.forgeWindup(isFuse);

  let done = false;
  let slam1Played = false;
  let slam2Played = false;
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
    if (!slam1Played) {
      slam1Played = true;
      if (typeof SFX !== "undefined" && SFX.forge) SFX.forge(isFuse);
    }
    if (finalImpact && !slam2Played) {
      slam2Played = true;
      if (isSpecial && typeof SFX !== "undefined" && SFX.forge) SFX.forge(isFuse);
      if (isFuse) {
        if (typeof SFX !== "undefined" && SFX.fusionReveal) SFX.fusionReveal();
        if (typeof Music !== "undefined" && Music.playStinger) Music.playStinger("fusion", -6);
      }
    }
  }

  function finish() {
    if (done) return;
    done = true;
    triggerForgeSlam(true);
    if (raf) cancelAnimationFrame(raf);
    overlay.classList.remove("open");
    overlay.removeEventListener("click", onSkip);
    window.removeEventListener("keydown", onKey);
    if (typeof onDone === "function") onDone();
  }
  function onSkip() {
    const elapsed = performance.now() - start;
    if (reduced || elapsed >= 320) finish();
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
      ctx.shadowColor = "rgba(0, 0, 0, 0.48)";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      ctx.drawImage(hammerPropImg, -hw * 0.5, -hh * 0.84, hw, hh);
      ctx.shadowColor = "transparent";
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
    ctx.translate(140, 198);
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
      ctx.shadowColor = "rgba(0, 0, 0, 0.58)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 6;
      ctx.drawImage(anvilPropImg, -aw * 0.50, -ah * 0.94, aw, ah);
      ctx.shadowColor = "transparent";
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
    if (!reduced && elapsed >= 320 && skipEl) skipEl.style.opacity = "0.9";
    ctx.clearRect(0, 0, LW, LH);

    if (reduced) {
      const p = elapsed / totalMs;
      ctx.globalAlpha = Math.min(1, p * 1.45);
      if (resultImg.complete && resultImg.naturalWidth > 0) {
        const s = 114 + p * 14;
        ctx.drawImage(resultImg, 140 - s / 2, 108 - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
      return;
    }

    // Impact timing: 1 slam for normal (500ms), dramatic double-slam for Star/Egg/Fusion (480ms & 700ms!)
    const slamT = isSpecial ? 700 : 500;
    const revealT = isSpecial ? 830 : 625;

    // Camera impact trauma shake
    let shakeX = 0, shakeY = 0;
    let anvilSquash = 1;
    let hotGlow = elapsed >= 300 ? Math.min(1, (elapsed - 300) / 300) : 0.15;
    if (isSpecial && elapsed >= 480 && elapsed < 590) {
      const d = 1 - (elapsed - 480) / 110;
      shakeX = Math.sin(elapsed * 0.25) * 5 * d;
      shakeY = Math.cos(elapsed * 0.31) * 4 * d;
      anvilSquash = 1 - 0.12 * d;
    } else if (elapsed >= slamT && elapsed < slamT + 140) {
      const d = 1 - (elapsed - slamT) / 140;
      shakeX = Math.sin(elapsed * 0.28) * (isSpecial ? 8 : 6) * d;
      shakeY = Math.cos(elapsed * 0.34) * (isSpecial ? 6 : 4.5) * d;
      anvilSquash = 1 - (isSpecial ? 0.18 : 0.13) * d;
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // Warm Furnace Backdrop Glow
    const glow = ctx.createRadialGradient(140, 118, 10, 140, 118, 122);
    glow.addColorStop(0, "rgba(255, 198, 66, " + (0.16 + hotGlow * 0.36).toFixed(2) + ")");
    glow.addColorStop(0.55, "rgba(255, 112, 42, " + (0.08 + hotGlow * 0.18).toFixed(2) + ")");
    glow.addColorStop(1, "rgba(24, 16, 26, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(-10, -10, LW + 20, LH + 20);

    drawCartoonAnvil(anvilSquash, hotGlow);

    if (elapsed < 310) {
      // ACT 1: Ingredients soar along parabolic arcs & fuse!
      const k = elapsed / 310;
      const e = 1 - Math.pow(1 - k, 3);
      const arcY = -Math.sin(k * Math.PI) * 42;
      const lx = 44 + e * 92;
      const rx = 236 - e * 92;
      const sz = 66 - e * 16;
      if (leftImg.complete && leftImg.naturalWidth > 0) {
        ctx.save(); ctx.translate(lx, 114 + arcY); ctx.rotate(e * 0.45);
        ctx.drawImage(leftImg, -sz / 2, -sz / 2, sz, sz); ctx.restore();
      }
      if (rightImg.complete && rightImg.naturalWidth > 0) {
        ctx.save(); ctx.translate(rx, 114 + arcY); ctx.rotate(-e * 0.45);
        ctx.drawImage(rightImg, -sz / 2, -sz / 2, sz, sz); ctx.restore();
      }
    } else if (elapsed < revealT) {
      // ACT 2: Molten core on anvil face + Hammer anticipation wind-up & slam(s)
      const pulseR = 18 + Math.sin(elapsed * 0.04) * 4 + (isSpecial ? 5 : 0);
      const coreG = ctx.createRadialGradient(140, 120, 3, 140, 120, pulseR * 1.45);
      coreG.addColorStop(0, "#fffbe0");
      coreG.addColorStop(0.45, accent);
      coreG.addColorStop(1, "rgba(255, 130, 36, 0)");
      ctx.fillStyle = coreG;
      ctx.beginPath(); ctx.arc(140, 120, pulseR * 1.45, 0, Math.PI * 2); ctx.fill();

      if (isSpecial && elapsed < 590) {
        if (elapsed < 480) {
          const wk = (elapsed - 310) / 170;
          drawCartoonHammer(186, 128, 0.16 + wk * 0.66, 1 + wk * 0.05, 1 - wk * 0.05, 0);
        } else {
          if (!slam1Played) {
            triggerForgeSlam(false);
            if (labelEl) labelEl.textContent = "CLANG!!";
          }
          const sk = Math.min(1, (elapsed - 480) / 50);
          drawCartoonHammer(196, 144, 0.82 - sk * 1.94, 1.08, 0.92, sk < 0.85 ? (1 - sk) : 0);
          const r1 = 16 + ((elapsed - 480) / 110) * 76;
          ctx.strokeStyle = "#fff7b2"; ctx.lineWidth = 4;
          ctx.globalAlpha = Math.max(0, 1 - (elapsed - 480) / 110);
          ctx.beginPath(); ctx.arc(140, 120, r1, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 1;
        }
      } else if (elapsed < slamT) {
        const wStart = isSpecial ? 590 : 310;
        const wk = (elapsed - wStart) / Math.max(1, slamT - wStart);
        if (isSpecial && labelEl) labelEl.textContent = "SUPERCHARGING...";
        drawCartoonHammer(184, 126, 0.20 + wk * 0.72, 1 + wk * 0.08, 1 - wk * 0.06, 0);
      } else {
        if (!slam2Played) {
          triggerForgeSlam(true);
          if (labelEl) labelEl.textContent = isFuse ? "CHIMERA FUSED!" : (isSpecial ? "STAR FORGED!" : "CLANG!");
        }
        // Fast swing + crisp 55ms hit-stop hold squarely onto anvil face (140, 120)
        const sk = Math.min(1, (elapsed - slamT) / 48);
        drawCartoonHammer(196, 144, 0.92 - sk * 2.06, 1.10, 0.90, sk < 0.85 ? (1 - sk) : 0);
        const rp = Math.min(1, (elapsed - slamT) / (revealT - slamT));
        ctx.strokeStyle = accent; ctx.lineWidth = 5 * (1 - rp * 0.5);
        ctx.globalAlpha = Math.max(0, 1 - rp);
        ctx.beginPath(); ctx.arc(140, 120, 16 + rp * 98, 0, Math.PI * 2); ctx.stroke();
        // Crisp warm impact flash burst
        if (rp < 0.35) {
          ctx.fillStyle = "rgba(255, 250, 210, " + ((1 - rp / 0.35) * 0.52).toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(140, 118, 72, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    } else {
      // ACT 3: Ember streaks + God-rays + Elastic Weapon Reveal Pop!
      const k = (elapsed - revealT) / Math.max(1, totalMs - revealT);
      const pop = k < 0.26
        ? (0.38 + (k / 0.26) * 0.78)
        : (k < 0.48 ? (1.16 - ((k - 0.26) / 0.22) * 0.16) : 1.0);

      // Tapered glowing ember streaks with gravity arc
      const dtSpark = (elapsed - slamT) * 0.042;
      sparks.forEach(sp => {
        const px = 140 + Math.cos(sp.ang) * sp.spd * dtSpark;
        const py = 122 + Math.sin(sp.ang) * sp.spd * dtSpark + 0.14 * dtSpark * dtSpark;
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

      // Spinning sunburst rays behind weapon
      ctx.save();
      ctx.translate(140, 98);
      ctx.rotate(k * (isSpecial ? 2.2 : 1.1));
      const rayCount = isSpecial ? 14 : 8;
      for (let ri = 0; ri < rayCount; ri++) {
        ctx.rotate((Math.PI * 2) / rayCount);
        ctx.fillStyle = isSpecial ? "rgba(255, 218, 102, 0.30)" : "rgba(255, 218, 102, 0.14)";
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-10, -96); ctx.lineTo(10, -96); ctx.closePath(); ctx.fill();
      }
      ctx.restore();

      if (resultImg.complete && resultImg.naturalWidth > 0) {
        const s = 118 * pop;
        const rx = 140 - s / 2;
        const ry = 98 - s / 2;
        ctx.save();
        ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 5;
        ctx.beginPath();
        ctx.roundRect(rx, ry, s, s, 14);
        ctx.clip();
        ctx.drawImage(resultImg, rx, ry, s, s);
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
  if (forgeMode === "fuse") {
    const wA = fuseSlots[0] ? getRackWeaponByUid(fuseSlots[0]) : null;
    const wB = fuseSlots[1] ? getRackWeaponByUid(fuseSlots[1]) : null;
    if (!wA || !wB || wA.uid === wB.uid) return;
    if (Math.max(wA.fusionDepth || 0, wB.fusionDepth || 0) + 1 > MAX_FUSION_GEN) {
      if (SFX.denied) SFX.denied();
      showToast("Max Gen II fusion reached!");
      return;
    }
    const fCost = getWeaponFusionCost(wA, wB, selectedMutationId);
    if (state.coins < fCost.total) {
      if (SFX.denied) SFX.denied();
      showToast("Need " + (fCost.total - state.coins) + " more coins to fuse!");
      return;
    }
    const mutId = selectedMutationId;
    const hybrid = fuseWeapons(wA, wB, mutId);
    if (!hybrid) { renderSlots(); return; }
    isForging = true;
    const forgeBtn = document.getElementById("forgeBtn");
    if (forgeBtn) { forgeBtn.disabled = true; forgeBtn.innerHTML = "<span>FUSING...</span>"; }
    const leftUrl = FusionRenderer.getWeaponSnapshotURL(wA);
    const rightUrl = FusionRenderer.getWeaponSnapshotURL(wB);
    const resultUrl = FusionRenderer.getWeaponSnapshotURL(hybrid);
    playForgeAnimation({ isFuse: true, isSpecial: true, leftUrl: leftUrl, rightUrl: rightUrl, resultUrl: resultUrl, accentColor: "#ff79c6" }, () => {
      isForging = false;
      state.coins = Math.max(0, state.coins - fCost.total);
      let refunded = 0;
      [wA, wB].forEach(pw => {
        if (pw.insured) { state.shields = Math.min(BattleSystem.MAX_SHIELDS, state.shields + 1); refunded++; }
        if ((pw.wins || 0) >= 1) recordHallOfFame(pw, "FUSED", 0);
      });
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
        veteranRank: hybrid.veteranRank || 0,
        mutationId: hybrid.mutation ? hybrid.mutation.id : null,
        mutationCharges: hybrid.mutation ? hybrid.mutationCharges : 0,
        mutationMaxCharges: hybrid.mutation ? hybrid.mutationMaxCharges : 0,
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
    return;
  }
  if (!slots[0] || !slots[1]) return;
  if (state.rack.length >= state.rackCapacity) {
    if (SFX.denied) SFX.denied();
    showToast("Arsenal full. Fuse or battle a weapon first.");
    return;
  }
  const cost = getWeaponCraftCost(slots[0], slots[1], selectedMutationId);
  if (state.coins < cost.total) {
    if (SFX.denied) SFX.denied();
    showToast("Need " + (cost.total - state.coins) + " more coins to forge this");
    return;
  }

  const itemA = slots[0];
  const itemB = slots[1];
  const mutId = selectedMutationId;
  const weapon = craftWeapon(itemA, itemB, mutId);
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
  syncAmbientMusicState();
  if (currentWeapon && currentWeapon.uid) {
    selectedFighterUid = currentWeapon.uid;
  }
  setBattleSubTab("arena");
  switchTab("battle");
});

document.getElementById("noticeGoFuseBtn").addEventListener("click", () => {
  switchTab("forge");
  setForgeMode("fuse");
});
document.getElementById("noticeGoBattleBtn").addEventListener("click", () => {
  setBattleSubTab("arsenal");
  switchTab("battle");
});
document.getElementById("forgeCravingChip").addEventListener("click", () => {
  openMutationModal();
});
document.querySelectorAll("#battleSubTabs .mode-tab").forEach(btn => {
  btn.addEventListener("click", () => {
    if (SFX.nav) SFX.nav(); else SFX.tap();
    setBattleSubTab(btn.getAttribute("data-battle-tab"));
  });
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
  if (state.rack.length > 1) openFighterPickerModal(() => renderPreBattleModal());
  else {
    const f = selectedFighterUid ? getRackWeaponByUid(selectedFighterUid) : null;
    if (f) openWeaponInspect(f);
  }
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
  if (state.coins < BattleSystem.REROLL_COST) {
    if (SFX.denied) SFX.denied();
    showToast("Need " + BattleSystem.REROLL_COST + " coins to scout new rivals!");
    return;
  }
  if (SFX.scoutRivals) SFX.scoutRivals(); else SFX.skip();
  state.coins -= BattleSystem.REROLL_COST;
  activeRivals = BattleSystem.generateRivals(getMaxUnlockedTier(), state.unlockedTiers, state.unlockedMutations);
  saveState();
  renderHUD();
  renderBattleScreen();
  showToast("Scouted new arena rivals!");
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
  saveState();
  document.getElementById("resumeBattleModal").classList.remove("open");
  syncModalBodyClass();
  renderHUD();
  renderBattleScreen();
  showToast(pb && pb.wagerEscrowed > 0 ? ("Forfeited interrupted clash (-★" + pb.wagerEscrowed + ").") : "Interrupted clash cleared. Weapon safe!");
});
let forfeitConfirmTimer = null;
document.getElementById("forfeitBattleBtn").addEventListener("click", (e) => {
  const btn = e.currentTarget;
  if (!btn || btn.disabled) return;
  if (btn.dataset.confirming !== "1") {
    SFX.tap();
    btn.dataset.confirming = "1";
    btn.classList.add("confirming");
    const wagerMatch = (btn.textContent || "").match(/★\d+/);
    btn.dataset.origLabel = btn.textContent;
    btn.textContent = wagerMatch ? ("SURE? -" + wagerMatch[0]) : "SURE?";
    clearTimeout(forfeitConfirmTimer);
    forfeitConfirmTimer = setTimeout(() => {
      if (btn.dataset.confirming === "1") {
        btn.dataset.confirming = "0";
        btn.classList.remove("confirming");
        btn.textContent = btn.dataset.origLabel || "EXIT";
      }
    }, 3500);
    return;
  }
  clearTimeout(forfeitConfirmTimer);
  btn.dataset.confirming = "0";
  btn.classList.remove("confirming");
  const res = BattleSystem.forfeitBattle();
  document.getElementById("battleModal").classList.remove("open");
  syncAmbientMusicState();
  syncModalBodyClass();
  if (res) {
    if (SFX.close) SFX.close(); else SFX.tap();
    showToast(res.wager > 0 ? ("Forfeited battle (-★" + res.wager + " wager).") : "Exited battle. Weapon safe in Arsenal!");
  }
  AppUpdater.flushPendingUpdate();
});
document.getElementById("bDoneBtn").addEventListener("click", () => {
  if (pendingRewardQueue.length > 0) {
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
  SFX.tap();
  const uid = lastBattleOutcome && lastBattleOutcome.playerWeapon ? lastBattleOutcome.playerWeapon.uid : null;
  closeBattleAndRewards();
  const w = getRackWeaponByUid(uid);
  if (w) {
    openWeaponModal(w, { isNew: false, startOnSell: true });
  }
});

document.getElementById("respawnDummyBtn").addEventListener("click", () => {
  DummyArena.respawn();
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
  const isJackpotSale = !!(currentOfferMeta && (currentOfferMeta.cravingMatch || currentOfferMeta.ratio >= 1.32)) || currentOffer >= 150;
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
  const mmSound = document.getElementById("menuSoundToggleBtn");
  if (mmSound) {
    const anyOn = !SFX.muted || (typeof Music !== "undefined" && !Music.muted);
    mmSound.textContent = "SOUND: " + (anyOn ? "ON" : "OFF");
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
if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (mq && typeof mq.addEventListener === "function") {
    mq.addEventListener("change", () => syncSettingsUI());
  }
}

document.getElementById("dexSearch").addEventListener("input", (e) => {
  dexSearchQuery = e.target.value;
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
  forgeMode = "items";
  fuseSlots = [null, null];
  selectedMutationId = null;
  selectedFighterUid = null;
  activeRivals = BattleSystem.generateRivals(1, [1], ["fizzy"]);
  invTierFilter = 0;
  shopTierTab = pickDefaultShopTier();
  battleSubTab = "arena";
  setBattleSubTab("arena");
  dexTierFilter = 0;
  dexCategory = "stars";
  dexSearchQuery = "";
  DummyArena.setDummy("straw", false);
  setForgeMode("items");
  document.getElementById("dexSearch").value = "";
  closeResetModal();
  syncSettingsUI();
  lastKnownRank = getRankNumber();
  lastMasteryEarnedCount = countEarnedMastery();
  renderHUD({ skipRankSfx: true });
  renderSlots();
  renderInvFilters();
  renderItemGrid();
  renderRack();
  renderBattleScreen();
  renderSupplyShop();
  renderDexFilters();
  renderDex();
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
document.getElementById("menuSoundToggleBtn").addEventListener("click", () => {
  const anyOn = !SFX.muted || (typeof Music !== "undefined" && !Music.muted);
  if (anyOn) {
    if (!SFX.muted) SFX.toggle();
    if (typeof Music !== "undefined" && !Music.muted && Music.toggle) Music.toggle();
  } else {
    if (SFX.muted) SFX.toggle();
    if (typeof Music !== "undefined" && Music.muted && Music.toggle) Music.toggle();
  }
  syncSettingsUI();
});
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
    const wiModal = document.getElementById("weaponInspectModal");
    if (wiModal && wiModal.classList.contains("open")) {
      e.preventDefault();
      closeWeaponInspect();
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

["slot0", "slot1", "slotMut", "weaponPreviewWrap"].forEach(id => {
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
  } else if (document.getElementById("weaponModal").classList.contains("open")) {
    startWeaponPreviewLoop();
  }
  if (typeof BackgroundStage !== "undefined" && BackgroundStage.sync) BackgroundStage.sync();
});
window.addEventListener("pagehide", () => {
  saveState();
  stopWeaponPreviewLoop();
});

// Boot!
BackgroundStage.init();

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
BattleSystem.setMatchupObserver(recordDiscoveredMatchup);
DummyArena.setMatchupObserver(recordDiscoveredMatchup);
DummyArena.init("dummyCanvas", onDummyStatus);
if (typeof Music !== "undefined" && Music.init) Music.init();
AppUpdater.init({
  onBeforeReload: () => saveState(),
  onToast: (msg) => showToast(msg),
  onManualReloadNeeded: () => showToast("New update ready — refresh when convenient!")
});
syncSettingsUI();
lastKnownRank = getRankNumber();
lastMasteryEarnedCount = countEarnedMastery();
renderMainMenu();
setBattleSubTab("arena");
renderHUD({ skipRankSfx: true });
renderSlots();
renderInvFilters();
renderItemGrid();
if (typeof location !== "undefined" && location.search.indexOf("autoload=1") !== -1) {
  const autoSlot = SaveManager.getIndex().lastPlayedSlotId;
  if (autoSlot) enterGameWithSlot(autoSlot);
}
