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
    unlockedMutations: ["fizzy"],
    pendingBattle: null,
    biggestUpsetLabel: "",
    craftedCombos: {},
    craftedCount: 0,
    soldCount: 0,
    soldRecipes: {},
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
let currentCraving = null;
let activeRivals = [];
let selectedFighterUid = null;
let lastBattleOutcome = null;
let currentTab = "forge";
let prevMainTab = "forge";

// Filter states
let invTierFilter = 0; // 0 = ALL
let shopTierTab = 1;
let dexTierFilter = 0; // 0 = ALL
let dexCategory = "stars"; // "stars" | "eggs" | "blunders"
let dexSearchQuery = "";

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

function openFieldNotesModal() {
  clearToast();
  if (SFX.open) SFX.open(); else SFX.tap();
  const grid = document.getElementById("fieldNotesGrid");
  if (!grid) return;
  grid.innerHTML = "";
  const dm = state.discoveredMatchups || {};
  TypeSystem.TYPE_ORDER.forEach(tid => {
    const info = TypeSystem.getTypeInfo(tid);
    const row = document.createElement("div");
    row.className = "fn-row";
    if (tid === "NEUTRAL") {
      row.innerHTML =
        '<div class="fn-head"><span class="btype-pill btype-NEUTRAL">NEUTRAL</span><span class="fn-detail">No elemental strengths or weaknesses</span></div>';
    } else {
      const strengths = TypeSystem.getStrengths(tid).map(target => {
        const key = TypeSystem.matchupKey(tid, target);
        return dm[key] ? ('<strong class="fn-super">' + target + '</strong>') : '???';
      });
      const weaknesses = TypeSystem.getWeaknesses(tid).map(atk => {
        const key = TypeSystem.matchupKey(atk, tid);
        return dm[key] ? ('<strong class="fn-weak">' + atk + '</strong>') : '???';
      });
      row.innerHTML =
        '<div class="fn-head"><span class="btype-pill btype-' + info.id + '">' + info.label + '</span><span class="fn-detail">' + info.desc + '</span></div>' +
        '<div class="fn-detail">Beats (1.5x): ' + (strengths.length ? strengths.join(", ") : "None") +
        ' &middot; Weak to: ' + (weaknesses.length ? weaknesses.join(", ") : "None") + '</div>';
    }
    grid.appendChild(row);
  });
  document.getElementById("fieldNotesModal").classList.add("open");
  syncModalBodyClass();
}

function closeFieldNotesModal() {
  if (SFX.close) SFX.close(); else SFX.tap();
  document.getElementById("fieldNotesModal").classList.remove("open");
  syncModalBodyClass();
}

function renderMainMenu() {
  const idx = SaveManager.getIndex();
  const buildInfo = AppUpdater.getBuildInfo();
  const bTag = document.getElementById("menuBuildTag");
  if (bTag) bTag.textContent = buildInfo.version || "v4";
  const setVer = document.getElementById("settingsBuildVersion");
  if (setVer) setVer.textContent = "Build: " + (buildInfo.version || "v4");

  const contBtn = document.getElementById("menuContinueBtn");
  const lastId = idx.lastPlayedSlotId;
  const lastMeta = lastId ? idx.slots[lastId] : null;
  if (contBtn) {
    if (lastMeta && !lastMeta.incompatible) {
      contBtn.style.display = "block";
      contBtn.textContent = "CONTINUE · " + lastMeta.name.toUpperCase() + " (★" + lastMeta.coins + ")";
    } else {
      contBtn.style.display = "none";
    }
  }

  const grid = document.getElementById("menuSlotsGrid");
  if (!grid) return;
  grid.innerHTML = "";
  SaveManager.getSlotIds().forEach(sid => {
    const meta = idx.slots[sid];
    const num = sid.replace("slot", "");
    const card = document.createElement("div");
    if (!meta) {
      card.className = "save-slot-card empty";
      card.innerHTML =
        '<div class="save-slot-top"><span class="save-slot-name">SLOT ' + num + '</span><span class="save-slot-meta">Empty</span></div>' +
        '<button class="btn btn-cyan" data-slot-act="new">START NEW FORGE</button>';
      card.querySelector('[data-slot-act="new"]').addEventListener("click", () => {
        const fresh = defaultState();
        const sc = rollCustomerCraving(fresh.unlockedMutations);
        fresh.shopCravingId = sc ? sc.id : null;
        SaveManager.createSlot(sid, fresh, "Slot " + num);
        enterGameWithSlot(sid);
      });
    } else if (meta.incompatible) {
      card.className = "save-slot-card incompatible";
      card.innerHTML =
        '<div class="save-slot-top"><span class="save-slot-name">' + meta.name + '</span><span class="save-slot-badge bad">LEGACY</span></div>' +
        '<div class="save-slot-meta">Incompatible older save archived safely.</div>' +
        '<div class="save-slot-actions">' +
          '<button class="btn btn-cyan" data-slot-act="backup">ARCHIVE</button>' +
          '<button class="btn btn-red" data-slot-act="overwrite">FRESH</button>' +
        '</div>';
      card.querySelector('[data-slot-act="backup"]').addEventListener("click", () => openSlotConfirmModal("incompatible", sid));
      card.querySelector('[data-slot-act="overwrite"]').addEventListener("click", () => openSlotConfirmModal("overwrite", sid));
    } else {
      const isLast = sid === lastId;
      const dtStr = meta.updatedAt ? new Date(meta.updatedAt).toLocaleDateString() : "";
      card.className = "save-slot-card" + (isLast ? " last-played" : "");
      card.innerHTML =
        '<div class="save-slot-top">' +
          '<span class="save-slot-name">' + meta.name + '</span>' +
          (meta.importedFromV3
            ? '<span class="save-slot-badge imported">v3 IMPORT</span>'
            : (isLast ? '<span class="save-slot-badge">RECENT</span>' : '')) +
        '</div>' +
        '<div class="save-slot-meta"><strong>★' + meta.coins + '</strong> &middot; T' + meta.maxTier + ' &middot; ' + meta.starsFound + '&#9733; &middot; ' + meta.battlesWon + 'W</div>' +
        '<div class="save-slot-meta">' + meta.rank + (dtStr ? (' &middot; ' + dtStr) : '') + '</div>' +
        '<div class="save-slot-actions">' +
          '<button class="btn btn-gold" data-slot-act="load">PLAY</button>' +
          '<button class="btn btn-ghost btn-slot-del" data-slot-act="overwrite">NEW</button>' +
          '<button class="btn btn-red btn-slot-del" data-slot-act="delete">DEL</button>' +
        '</div>';
      card.querySelector('[data-slot-act="load"]').addEventListener("click", () => enterGameWithSlot(sid));
      card.querySelector('[data-slot-act="overwrite"]').addEventListener("click", () => openSlotConfirmModal("overwrite", sid));
      card.querySelector('[data-slot-act="delete"]').addEventListener("click", () => openSlotConfirmModal("delete", sid));
    }
    grid.appendChild(card);
  });
  syncSettingsUI();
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
  document.getElementById("slotConfirmModal").classList.remove("open");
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
  shopTierTab = 1;
  dexTierFilter = 0;
  dexCategory = "stars";
  dexSearchQuery = "";
  DummyArena.setDummy(state.equippedDummy || "straw", false);
  const ds = document.getElementById("dexSearch");
  if (ds) ds.value = "";
  const mm = document.getElementById("mainMenuScreen");
  if (mm) mm.classList.remove("open");
  if (SFX.open) SFX.open(); else SFX.tap();
  syncSettingsUI();
  setForgeMode("items");
  renderHUD();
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
}

function getMaxUnlockedTier() {
  return Math.max.apply(null, state.unlockedTiers.length ? state.unlockedTiers : [1]);
}

function getRank() {
  const n = state.discoveredStars.length;
  const maxT = getMaxUnlockedTier();
  if (n >= 65 || (maxT >= 5 && n >= 50)) return "RANK 8: COSMIC GOOFSMITH";
  if (n >= 45 || maxT >= 5) return "RANK 7: CHAOS ARCHITECT";
  if (n >= 32 || maxT >= 4) return "RANK 6: MAD INVENTOR";
  if (n >= 20) return "RANK 5: MASTER OF SILLY";
  if (n >= 12 || maxT >= 3) return "RANK 4: ARCADE TINKERER";
  if (n >= 6 || maxT >= 2) return "RANK 3: BACKYARD WIZARD";
  if (n >= 2) return "RANK 2: DUCT-TAPE APPRENTICE";
  return "RANK 1: JUNK TINKERER";
}

function getTierColor(tierNum) {
  const info = getTierInfo(tierNum);
  return info ? info.color : "#6ee787";
}

function clearToast() {
  clearTimeout(showToast._t);
  const el = document.getElementById("toast");
  if (el) el.classList.remove("show");
}

function syncModalBodyClass() {
  if (typeof document === "undefined" || !document.body) return;
  document.body.classList.toggle("modal-open", !!document.querySelector(".modal-backdrop.open"));
}

function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove("show"), 1800);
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
  const duration = 260;
  const startTime = performance.now();
  let lastTick = 0;

  if (coinAnimId) cancelAnimationFrame(coinAnimId);
  popElement(pillEl, "pop");

  function step(now) {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    displayedCoins = Math.round(start + diff * eased);
    countEl.textContent = displayedCoins;
    if (diff > 0 && t < 0.95 && now - lastTick > 70) {
      lastTick = now;
      if (SFX.coinTick) SFX.coinTick();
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
  const weaponModal = document.getElementById("weaponModal");
  const phaseSell = document.getElementById("phaseSell");
  const inSellCounter = !!(weaponModal && weaponModal.classList.contains("open") && phaseSell && phaseSell.style.display !== "none");
  const onShopTab = (currentTab === "shop") || (currentTab === "info" && prevMainTab === "shop");
  Music.setState((inSellCounter || onShopTab) ? "shop" : "forge");
}

function switchTab(tab) {
  if (SFX.nav) SFX.nav();
  else SFX.tap();
  if (tab !== "info") prevMainTab = tab;
  currentTab = tab;
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
  document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === "screen-" + tab));
  window.scrollTo(0, 0);
  if (tab === "rack") renderRack();
  if (tab === "battle") renderBattleScreen();
  if (tab === "shop") renderSupplyShop();
  if (tab === "dex") { renderDexFilters(); renderDex(); }
  if (tab === "info") syncSettingsUI();
  syncAmbientMusicState();
}

function renderHUD() {
  animateCoinDisplay(state.coins);
  document.getElementById("rankLabel").textContent = getRank();
  document.getElementById("invCount").textContent = state.unlocked.length + " / " + ITEMS.length;
  document.getElementById("shopTierSummary").textContent = "Tier " + getMaxUnlockedTier() + " / " + TIERS.length;

  const rackStr = state.rack.length + "/" + state.rackCapacity;
  const rackFull = state.rack.length >= state.rackCapacity;
  const navBadge = document.getElementById("navRackBadge");
  if (navBadge) {
    navBadge.textContent = rackStr;
    navBadge.className = "nav-badge" + (rackFull ? " full" : "");
  }
}

function renderForgeCraving() {
  const chip = document.getElementById("forgeCravingChip");
  if (!chip) return;
  const mut = state.shopCravingId ? getMutation(state.shopCravingId) : null;
  if (!mut) {
    chip.style.display = "none";
    return;
  }
  const matched = !!(selectedMutationId && selectedMutationId === mut.id);
  chip.style.display = "flex";
  chip.className = "forge-craving-chip" + (matched ? " matched" : "");
  chip.innerHTML = 'SHOP CRAVING: <strong style="color:' + mut.color + ';">' + mut.name.toUpperCase() + '</strong> (+35%)' + (matched ? ' &#10003;' : '');
}

function setForgeMode(mode) {
  forgeMode = mode === "fuse" ? "fuse" : "items";
  const mItems = document.getElementById("modeItemsBtn");
  const mFuse = document.getElementById("modeFuseBtn");
  const fHint = document.getElementById("fuseModeHint");
  const tierBar = document.getElementById("invTierPills");
  const grid = document.getElementById("itemGrid");
  if (mItems) { mItems.classList.toggle("active", forgeMode === "items"); mItems.setAttribute("aria-selected", forgeMode === "items" ? "true" : "false"); }
  if (mFuse) { mFuse.classList.toggle("active", forgeMode === "fuse"); mFuse.setAttribute("aria-selected", forgeMode === "fuse" ? "true" : "false"); }
  if (fHint) fHint.style.display = forgeMode === "fuse" ? "block" : "none";
  if (tierBar) tierBar.style.display = forgeMode === "fuse" ? "none" : "flex";
  if (grid) grid.classList.toggle("fuse-mode", forgeMode === "fuse");
  // Drop stale UIDs no longer on the rack
  fuseSlots = fuseSlots.map(uid => (uid && getRackEntry(uid)) ? uid : null);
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
      const feeHtml = tInfo.craftFee > 0 ? '<div class="slot-fee">FEE ' + tInfo.craftFee + '</div>' : '<div class="slot-fee" style="color:var(--green);border-color:rgba(110,231,135,0.4);">FREE</div>';
      const hdCls = (SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(id)) ? ' class="hd-item"' : '';
      el.innerHTML = '<span class="slot-clear">&times;</span><img' + hdCls + ' src="' + SpriteEngine.getItemURL(id) + '" alt="' + item.name + '" /><div class="slot-label">' + item.name + '</div>' + feeHtml;
    } else {
      el.innerHTML = '<div class="slot-empty">SLOT ' + (idx + 1) + '</div>';
    }
    if (pops.indexOf(idx) !== -1) popElement(el, "slot-pop");
  });

  // 3rd Slot: Elemental Mutation
  const mutEl = document.getElementById("slotMut");
  const mut = selectedMutationId ? getMutation(selectedMutationId) : null;
  if (mut) {
    mutEl.className = "slot mut-slot filled";
    mutEl.innerHTML =
      '<span class="slot-clear">&times;</span>' +
      '<div class="mut-orb" style="background:' + mut.color + ';">' + mut.icon + '</div>' +
      '<div class="slot-label">' + mut.name + '</div>' +
      '<div class="slot-fee">FEE ' + mut.craftCost + '</div>';
  } else {
    mutEl.className = "slot mut-slot";
    mutEl.innerHTML = '<div class="slot-empty" style="color:var(--pink);">MUTATE</div>';
  }
  if (pops.indexOf(2) !== -1) popElement(mutEl, "slot-pop");

  // Cost breakdown bar & FORGE button
  const forgeBtn = document.getElementById("forgeBtn");
  const hint = document.getElementById("comboHint");
  const costBar = document.getElementById("costBar");
  const costBreakdown = document.getElementById("costBreakdown");
  const costTotal = document.getElementById("costTotal");

  const rackFull = !isFuse && state.rack.length >= state.rackCapacity;
  const fullNotice = document.getElementById("rackFullNotice");
  if (fullNotice) fullNotice.style.display = rackFull ? "flex" : "none";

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
        costBar.className = "cost-bar short";
        costBreakdown.textContent = "Weapons cannot fuse past Gen II";
        costTotal.textContent = "MAX";
        hint.textContent = "Pick Gen 0/I weapons";
        hint.style.color = "var(--red)";
      } else {
        const fCost = getWeaponFusionCost(wA, wB, selectedMutationId);
        const fParts = ["Fusion " + fCost.baseFee];
        if (fCost.mutFee > 0) fParts.push(fCost.mutFee + " mut");
        costBreakdown.textContent = fParts.join(" + ") + " · Frees 1 slot";
        if (state.coins >= fCost.total) {
          costBar.className = "cost-bar paid";
          costTotal.innerHTML = "&#9733; " + fCost.total;
          forgeBtn.disabled = false;
          forgeBtn.classList.add("ready-pulse");
          forgeBtn.innerHTML = "<span>FUSE (&#9733;" + fCost.total + ")</span>";
        } else {
          const need = fCost.total - state.coins;
          costBar.className = "cost-bar short";
          costTotal.textContent = "NEED " + need;
          forgeBtn.disabled = true;
          forgeBtn.innerHTML = "<span>NEED " + need + " COINS</span>";
        }
        const preview = fuseWeapons(wA, wB, selectedMutationId);
        if (preview) {
          hint.innerHTML = 'Creates: <strong style="color:var(--cyan);">GEN ' + preview.fusionDepth + ' ' + preview.name + '</strong>';
          hint.style.color = "var(--text)";
        }
      }
    } else {
      forgeBtn.disabled = true;
      forgeBtn.innerHTML = "<span>FUSE WEAPONS!</span>";
      costBar.className = "cost-bar ok";
      costBreakdown.textContent = "Fusing merges 2 weapons into 1 (net -1 slot)";
      costTotal.textContent = "GEN I/II";
      hint.textContent = wA ? "Pick 1 more weapon" : "Pick 2 Rack weapons";
      hint.style.color = "var(--cyan)";
    }
    return;
  }

  if (rackFull) {
    forgeBtn.disabled = true;
    forgeBtn.innerHTML = "<span>RACK FULL (" + state.rack.length + "/" + state.rackCapacity + ")</span>";
    costBar.className = "cost-bar short";
    costBreakdown.textContent = "Sell or battle a weapon first";
    costTotal.textContent = "FULL";
    hint.textContent = "Rack full";
    hint.style.color = "var(--red)";
  } else if (slots[0] && slots[1]) {
    const cost = getWeaponCraftCost(slots[0], slots[1], selectedMutationId);
    const parts = [];
    if (cost.feeA > 0) parts.push(cost.feeA);
    if (cost.feeB > 0) parts.push(cost.feeB);
    if (cost.mutFee > 0) parts.push(cost.mutFee + " mut");
    const desc = cost.total === 0 ? "Tier 1 combos are free" : "Fees: " + parts.join(" + ");
    costBreakdown.textContent = desc;

    if (cost.total === 0) {
      costBar.className = "cost-bar ok";
      costTotal.textContent = "FREE";
      forgeBtn.disabled = false;
      forgeBtn.classList.add("ready-pulse");
      forgeBtn.innerHTML = "<span>FORGE WEAPON!</span>";
    } else if (state.coins >= cost.total) {
      costBar.className = "cost-bar paid";
      costTotal.innerHTML = "&#9733; " + cost.total;
      forgeBtn.disabled = false;
      forgeBtn.classList.add("ready-pulse");
      forgeBtn.innerHTML = "<span>FORGE (&#9733;" + cost.total + ")</span>";
    } else {
      const need = cost.total - state.coins;
      costBar.className = "cost-bar short";
      costTotal.textContent = "NEED " + need;
      forgeBtn.disabled = true;
      forgeBtn.innerHTML = "<span>NEED " + need + " COINS</span>";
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
    forgeBtn.innerHTML = "<span>FORGE WEAPON!</span>";
    costBar.className = "cost-bar ok";
    const mutFeePreview = mut ? mut.craftCost : 0;
    costBreakdown.textContent = mut ? ("Mutation: " + mut.name) : "Tier 1 combos are free";
    costTotal.innerHTML = mut ? ("+&#9733;" + mutFeePreview) : "FREE";
    hint.textContent = slots[0] ? "Pick 1 more" : "Pick 2 items";
    hint.style.color = "var(--muted)";
    const loneItem = slots[0] ? getItem(slots[0]) : (slots[1] ? getItem(slots[1]) : null);
    if (loneItem && loneItem.isBooster) {
      hint.textContent = "▲ BOOST! Pair any item to supercharge";
      hint.style.color = "var(--cyan)";
    }
  }
}

/* ============================================================================
   JUNK BIN (Tier Filters + Search)
============================================================================ */
function renderInvFilters() {
  const wrap = document.getElementById("invTierPills");
  wrap.innerHTML = "";
  const tabs = [{ val: 0, label: "ALL" }];
  TIERS.forEach(t => tabs.push({ val: t.tier, label: "T" + t.tier }));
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
      grid.innerHTML = '<div class="empty-msg">No weapons on your Rack yet. Craft 2 weapons in ITEMS mode first!</div>';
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
        '<img class="' + rarity.frameCls + '" src="' + FusionRenderer.getWeaponSnapshotURL(w) + '" alt="' + w.name + '" />' +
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
    const feeDot = tInfo.craftFee > 0 ? '<span class="item-fee-dot">' + tInfo.craftFee + '</span>' : '';
    const hdCls = (SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(item.id)) ? ' class="hd-item"' : '';
    card.innerHTML =
      '<span class="item-tier-dot" style="background:' + tInfo.color + ';">T' + item.tier + '</span>' +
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
  else SFX.slot();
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
    SFX.slot();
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
  const maxTier = getMaxUnlockedTier();

  // NONE option
  const noneCard = document.createElement("div");
  noneCard.className = "mut-card" + (!selectedMutationId ? " selected" : "");
  noneCard.innerHTML =
    '<div class="mut-badge-box" style="background:#464d63;color:#fff;">OFF</div>' +
    '<div class="mut-info">' +
      '<div class="mut-name"><span>No Mutation</span><span class="mut-cost" style="color:var(--green);">FREE</span></div>' +
      '<div class="mut-desc">Pure unfettered weapon fusion without extra per-forge fees.</div>' +
    '</div>';
  noneCard.addEventListener("click", () => {
    if (SFX.unslot) SFX.unslot();
    else SFX.tap();
    selectedMutationId = null;
    document.getElementById("mutModal").classList.remove("open");
    syncModalBodyClass();
    renderSlots();
  });
  list.appendChild(noneCard);

  MUTATIONS.forEach(m => {
    const uMuts = Array.isArray(state.unlockedMutations) ? state.unlockedMutations : ["fizzy"];
    const unlocked = uMuts.indexOf(m.id) !== -1;
    const isSel = selectedMutationId === m.id;
    const card = document.createElement("div");
    card.className = "mut-card" + (isSel ? " selected" : "") + (!unlocked ? " locked" : "");
    card.innerHTML =
      '<div class="mut-badge-box" style="background:' + m.color + ';">' + m.icon + '</div>' +
      '<div class="mut-info">' +
        '<div class="mut-name"><span>' + m.name + '</span><span class="mut-cost">' + (unlocked ? ('&#9733; ' + m.craftCost + ' · ' + m.maxCharges + 'x BURN') : 'BOSS LOCKED') + '</span></div>' +
        '<div class="mut-stats">' + (unlocked ? (m.abilityName + ': ' + m.abilityDesc + ' (' + m.valMult.toFixed(2) + 'x VAL)') : ('Defeat ' + (m.unlockBoss || 'Arena Boss') + ' to unlock!')) + '</div>' +
        '<div class="mut-desc">' + m.desc + '</div>' +
      '</div>';
    if (unlocked) {
      card.addEventListener("click", () => {
        SFX.mutate();
        selectedMutationId = m.id;
        document.getElementById("mutModal").classList.remove("open");
        syncModalBodyClass();
        renderSlots([2]);
        showToast("Mutation equipped: " + m.name + " (" + m.maxCharges + "x burn)!");
      });
    } else {
      card.addEventListener("click", () => {
        if (SFX.denied) SFX.denied();
        document.getElementById("mutModal").classList.remove("open");
        syncModalBodyClass();
        switchTab("battle");
        showToast("Beat " + (m.unlockBoss || "Boss") + " in Arena to learn " + m.name + "!");
      });
    }
    list.appendChild(card);
  });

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

  const shieldCost = BattleSystem.getShieldCost(getMaxUnlockedTier());
  const canBuyShield = state.shields < BattleSystem.MAX_SHIELDS && state.coins >= shieldCost;
  const shieldFull = state.shields >= BattleSystem.MAX_SHIELDS;

  box.innerHTML =
    '<div class="upgrade-title"><span>RACK &amp; BATTLE GEAR</span><span>SLOTS: ' + cap + '/' + BattleSystem.MAX_RACK_SLOTS + '</span></div>' +
    '<div class="upgrade-grid">' +
      '<div class="upgrade-card">' +
        '<div class="upgrade-name">Extra Rack Slot ' + (maxedSlots ? '(MAX)' : ('#' + (cap + 1))) + '</div>' +
        '<div class="upgrade-desc">Store more forged weapons before selling or fighting!</div>' +
        '<button class="btn ' + (canBuySlot ? 'btn-gold' : 'btn-ghost') + ' btn-sm" id="buyRackSlotBtn" ' + (canBuySlot ? '' : 'disabled') + '>' +
          (maxedSlots ? 'MAXED 10/10' : ('UNLOCK &#9733;' + nextSlotCost)) +
        '</button>' +
      '</div>' +
      '<div class="upgrade-card">' +
        '<div class="upgrade-name">Duct-Tape Shield (' + state.shields + '/' + BattleSystem.MAX_SHIELDS + ')</div>' +
        '<div class="upgrade-desc">Attach in RACK to save one weapon from shattering on defeat!</div>' +
        '<button class="btn ' + (canBuyShield ? 'btn-cyan' : 'btn-ghost') + ' btn-sm" id="buyShieldBtn" ' + (canBuyShield ? '' : 'disabled') + '>' +
          (shieldFull ? 'STOCK FULL (3/3)' : ('BUY &#9733;' + shieldCost)) +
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
      showToast("Weapon Rack expanded to " + state.rackCapacity + " slots!");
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
      SFX.unlock();
      showToast("Bought Duct-Tape Insurance Shield! (" + state.shields + "/" + BattleSystem.MAX_SHIELDS + ")");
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
    return '<div class="dummy-shop-card' + (isEq ? ' equipped' : '') + '">' +
      '<div class="dummy-shop-head">' +
        '<span class="dummy-shop-name">' + d.name + '</span>' +
        '<span class="btype-pill btype-' + d.physicsType + '">' + d.physicsType + '</span>' +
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
      SFX.unlock();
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

function renderSupplyShop() {
  renderShopUpgrades();
  renderShopDummies();
  const tabsWrap = document.getElementById("shopTierTabs");
  tabsWrap.innerHTML = "";
  TIERS.forEach(t => {
    const unlocked = state.unlockedTiers.indexOf(t.tier) !== -1;
    const btn = document.createElement("button");
    btn.className = "tier-pill" + (shopTierTab === t.tier ? " active" : "") + (!unlocked ? " locked-tab" : "");
    btn.textContent = unlocked ? ("T" + t.tier) : ("T" + t.tier + "*");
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
  const tierMuts = MUTATIONS.filter(m => m.tier === tInfo.tier).map(m => m.name);
  const mutNote = tierMuts.length ? ('<div class="tier-banner-desc" style="color:var(--pink);">Elements: ' + tierMuts.join(", ") + '</div>') : '';

  if (tierUnlocked) {
    const tierItems = ITEMS.filter(i => i.tier === tInfo.tier);
    const ownedCount = tierItems.filter(i => state.unlocked.indexOf(i.id) !== -1).length;
    const feeTxt = tInfo.craftFee === 0 ? "FREE to craft (0 coins/item)" : ("Craft fee: " + tInfo.craftFee + " coins / item used");
    banner.style.borderColor = tInfo.color;
    banner.innerHTML =
      '<div class="tier-banner-top">' +
        '<div class="tier-banner-title" style="color:' + tInfo.color + ';">TIER ' + tInfo.tier + ': ' + tInfo.name.toUpperCase() + '</div>' +
        '<span class="badge" style="background:' + tInfo.color + ';color:#120d1d;">' + ownedCount + '/' + tierItems.length + '</span>' +
      '</div>' +
      '<div class="tier-banner-desc">' + tInfo.desc + ' &bull; <strong style="color:var(--gold);">' + feeTxt + '</strong></div>' +
      mutNote;
  } else {
    const gateBoss = BattleSystem.TIER_GATE_BOSSES.find(b => b.unlocksTier === tInfo.tier);
    const bossMut = gateBoss && gateBoss.unlocksMutation ? getMutation(gateBoss.unlocksMutation) : null;
    const readyNow = tInfo.tier === getMaxUnlockedTier() + 1;
    banner.style.borderColor = "var(--gold)";
    banner.innerHTML =
      '<div class="tier-banner-top">' +
        '<div class="tier-banner-title" style="color:' + tInfo.color + ';">GATEWAY: TIER ' + tInfo.tier + ' - ' + tInfo.name.toUpperCase() + '</div>' +
      '</div>' +
      '<div class="tier-banner-desc">' + tInfo.desc + '</div>' +
      '<div class="req-box">' +
        '<div style="color:var(--gold);font-size:11px;font-weight:700;">DEFEAT THE TIER ' + tInfo.tier + ' GATE BOSS TO UNLOCK FREE!</div>' +
        '<div class="req-row"><span>Boss</span><span class="req-ok">' + (gateBoss ? gateBoss.name : ("Tier " + tInfo.tier + " Boss")) + '</span></div>' +
        '<div class="req-row"><span>Bonus Unlock</span><span style="color:var(--pink);">' + (bossMut ? bossMut.name : "New Mutation") + '</span></div>' +
        '<div class="req-row"><span>Stakes</span><span style="color:var(--cyan);">&#9733;0 WAGER &middot; NO SHATTER</span></div>' +
      '</div>' +
      '<button class="btn ' + (readyNow ? 'btn-gold' : 'btn-ghost') + ' btn-sm" id="challengeGateBossBtn" ' + (readyNow ? '' : 'disabled') + '>' +
        (readyNow ? ('CHALLENGE TIER ' + tInfo.tier + ' GATE BOSS') : ('UNLOCK TIER ' + (tInfo.tier - 1) + ' FIRST')) +
      '</button>';
    const gbBtn = document.getElementById("challengeGateBossBtn");
    if (gbBtn && readyNow) {
      gbBtn.addEventListener("click", () => {
        activeRivals = BattleSystem.generateRivals(getMaxUnlockedTier(), state.unlockedTiers, state.unlockedMutations);
        switchTab("battle");
        showToast("Defeat " + (gateBoss ? gateBoss.name : "the Gate Boss") + " to unlock Tier " + tInfo.tier + "!");
      });
    }
  }

  const grid = document.getElementById("supplyGrid");
  grid.innerHTML = "";
  ITEMS.filter(i => i.tier === shopTierTab).forEach(item => {
    const owned = state.unlocked.indexOf(item.id) !== -1;
    const card = document.createElement("div");
    card.className = "px-box supply-card" + (owned ? " owned" : "") + (!tierUnlocked ? " locked-item" : "");
    const btnHtml = owned
      ? '<button class="btn btn-ghost btn-sm" disabled>OWNED</button>'
      : !tierUnlocked
        ? '<button class="btn btn-ghost btn-sm" disabled>T' + item.tier + ' LOCKED</button>'
        : '<button class="btn ' + (state.coins >= item.cost ? 'btn-gold' : 'btn-ghost') + ' btn-sm" ' + (state.coins < item.cost ? 'disabled' : '') + '>BUY &#9733;' + item.cost + '</button>';
    const statsText = "PWR " + item.power + " &bull; SILLY " + item.silly + (tInfo.craftFee > 0 ? (" &bull; FEE " + tInfo.craftFee) : "");
    const hdCls = (SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(item.id)) ? ' class="hd-item"' : '';
    card.innerHTML =
      '<img loading="lazy"' + hdCls + ' src="' + SpriteEngine.getItemURL(item.id) + '" alt="' + item.name + '" />' +
      '<div class="supply-name">' + item.name + '</div>' +
      '<div class="supply-flavor">' + item.flavor + '</div>' +
      '<div class="supply-stats">' + statsText + '</div>' +
      btnHtml;

    if (!owned && tierUnlocked) {
      const btn = card.querySelector("button");
      btn.addEventListener("click", () => {
        if (state.coins < item.cost) return;
        state.coins -= item.cost;
        state.unlocked.push(item.id);
        saveState();
        SFX.unlock();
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
}

function renderDex() {
  document.getElementById("recCrafted").textContent = state.craftedCount;
  document.getElementById("recBestPrice").textContent = state.bestSale;
  document.getElementById("recSold").textContent = state.soldCount;
  document.getElementById("recEarned").textContent = state.totalEarned;
  renderMasteryBadges();

  document.querySelectorAll("#dexCategoryTabs .dex-cat-tab").forEach(btn => {
    const active = btn.getAttribute("data-dex-cat") === dexCategory;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });

  const titleEl = document.getElementById("dexTitleLabel");
  const tierBar = document.getElementById("dexTierPills");
  const list = document.getElementById("dexList");
  list.innerHTML = "";

  if (dexCategory === "eggs" || dexCategory === "blunders") {
    if (tierBar) tierBar.style.display = "none";
    const isEggs = dexCategory === "eggs";
    const table = isEggs ? EASTER_EGG_RECIPES : ANTI_RECIPES;
    const foundList = isEggs ? (state.discoveredEasterEggs || []) : (state.discoveredBlunders || []);
    const allKeys = Object.keys(table);
    if (titleEl) titleEl.textContent = isEggs ? "SECRET EASTER EGGS" : "SCIENCE BLUNDERS";
    document.getElementById("dexSub").textContent = foundList.length + " / " + allKeys.length + " found";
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
            '<div class="dex-meta">' + (itemA ? itemA.name : parts[0]) + ' + ' + (itemB ? itemB.name : parts[1]) + ' &bull; EFF ' + r.eff + ' / SILLY ' + r.silly + '</div>' +
            '<div class="dex-desc">' + r.desc + '</div>' +
          '</div>';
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
  if (titleEl) titleEl.textContent = "STAR RECIPES";

  const allKeys = Object.keys(STAR_RECIPES);
  document.getElementById("dexSub").textContent = state.discoveredStars.length + " / " + allKeys.length + " found";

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
      const fakeWeapon = { key: key, items: [idA, idB], itemNames: [itemA.name, itemB.name], maxTier: mt, name: r.name, desc: r.desc, isStar: true, mutation: null, seed: hashString(key), eff: r.eff, silly: r.silly };
      const rarity = getWeaponRarity(fakeWeapon);
      const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(key);
      row.innerHTML =
        '<img loading="lazy" class="' + rarity.frameCls + (isHD ? ' hd-art' : '') + '" src="' + FusionRenderer.getWeaponSnapshotURL(fakeWeapon) + '" alt="' + r.name + '" title="Tap to zoom weapon art" />' +
        '<div class="dex-info">' +
          '<div class="dex-name" style="color:' + rarity.color + ';">&#9733; ' + r.name + ' <span class="badge ' + rarity.cls + '" style="font-size:11px;padding:2px 6px;vertical-align:middle;">' + rarity.label + '</span></div>' +
          '<div class="dex-meta">' + itemA.name + ' + ' + itemB.name + ' &bull; EFF ' + r.eff + ' / SILLY ' + r.silly + '</div>' +
          '<div class="dex-desc">' + r.desc + '</div>' +
        '</div>';
      const thumb = row.querySelector("img");
      if (thumb) {
        thumb.addEventListener("click", () => openArtZoomModal(fakeWeapon));
      }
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
          '<div class="dex-name">??? (Locked Star Recipe) <span style="color:' + getTierColor(mt) + ';font-size:11px;">[T' + mt + ']</span></div>' +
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
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      if (currentWeapon) {
        const bob = Math.sin(previewTick * 0.12) * 3.5;
        const drawSize = 148;
        const pad = Math.round((canvas.width - drawSize) / 2);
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
  const count = (state.soldRecipes && sKey && state.soldRecipes[sKey]) ? state.soldRecipes[sKey] : 0;
  if (count <= 0) return { count: 0, mult: 1.0, label: "" };
  if (count === 1) return { count: 1, mult: 0.75, label: "Repeat craft (-25%)" };
  if (count === 2) return { count: 2, mult: 0.50, label: "Flooded market (-50%)" };
  return { count: count, mult: 0.30, label: "Scrap value (-70%)" };
}

function renderRack() {
  const capLabel = document.getElementById("rackCapLabel");
  if (capLabel) capLabel.textContent = state.rack.length + " / " + state.rackCapacity + " slots";

  const gearStrip = document.getElementById("rackGearStrip");
  if (gearStrip) {
    const maxed = state.rackCapacity >= BattleSystem.MAX_RACK_SLOTS;
    gearStrip.innerHTML =
      '<span>Shields: <strong style="color:var(--cyan);">' + state.shields + '/' + BattleSystem.MAX_SHIELDS + '</strong></span>' +
      '<div class="rack-gear-btns">' +
        '<button class="btn btn-gold btn-sm btn-inline" id="rackFuseBtn">FUSE</button>' +
        '<button class="btn btn-ghost btn-sm btn-inline" id="rackToShopBtn">' +
          (maxed ? 'SHIELDS' : 'SLOTS') +
        '</button>' +
      '</div>';
    const rfb = document.getElementById("rackFuseBtn");
    if (rfb) rfb.addEventListener("click", () => {
      switchTab("forge");
      setForgeMode("fuse");
    });
    const rts = document.getElementById("rackToShopBtn");
    if (rts) rts.addEventListener("click", () => switchTab("shop"));
  }

  const list = document.getElementById("rackList");
  if (!list) return;
  list.innerHTML = "";

  if (!state.rack.length) {
    list.innerHTML = '<div class="empty-msg">Your Weapon Rack is empty! Head to FORGE to craft some ridiculous weapons.</div>';
    return;
  }

  for (let i = state.rack.length - 1; i >= 0; i--) {
    const entry = state.rack[i];
    const w = hydrateRackWeapon(entry);
    if (!w) continue;
    const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(w.key);
    const isHDSmooth = !isHD && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(w);
    const bt = BattleSystem.getWeaponBattleType(w);
    const rarity = getWeaponRarity(w);
    const streak = BattleSystem.getStreakChallenge(w.wins);
    const pwr = BattleSystem.getWeaponCombatPower(w);
    const pBand = TypeSystem.precisionBand(w.precision);
    const spdBand = BattleSystem.getSpeedBand(w.speed);
    const mutTxt = w.mutation ? (w.mutationDepleted ? ' &bull; BURNED' : (' &bull; ' + w.mutation.icon + ' ' + w.mutationCharges + '/' + w.mutationMaxCharges)) : '';
    const estValue = Math.max(2, Math.round(w.baseValue * streak.resaleMult * getMarketSaturation(w).mult));

    const card = document.createElement("div");
    card.className = "px-box rack-card";
    card.innerHTML =
      '<div class="rack-card-top">' +
        '<img class="' + rarity.frameCls + (isHD ? ' hd-art' : (isHDSmooth ? ' hd-smooth' : '')) + '" src="' + FusionRenderer.getWeaponSnapshotURL(w) + '" alt="' + w.name + '" title="Tap to inspect artwork" />' +
        '<div class="rack-info">' +
          '<div class="rack-name" style="color:' + rarity.color + ';">' + (w.isStar ? '&#9733; ' : '') + w.name + '</div>' +
          '<div class="rack-tags">' +
            '<span class="badge ' + rarity.cls + '">' + rarity.label + '</span>' +
            (w.fusionDepth >= 1 ? ('<span class="badge badge-gen' + (w.fusionDepth >= 2 ? ' apex' : '') + '">GEN ' + w.fusionDepth + '</span>') : '') +
            (w.isAntiSynergy ? '<span class="badge badge-blunder">BACKFIRE!</span>' : '') +
            (w.isEasterEgg ? '<span class="badge badge-egg">EGG</span>' : '') +
            (w.isBoosted ? ('<span class="badge badge-boost">BOOST</span>') : '') +
            '<span class="btype-pill btype-' + bt + '">' + bt + '</span>' +
            (w.secondaryType ? ('<span class="btype-pill btype-' + w.secondaryType + '">' + w.secondaryType + '</span>') : '') +
            '<span class="spd-pill ' + spdBand.cls + '">' + spdBand.label + '</span>' +
            renderTraitsHtml(w.traits) +
            (w.wins > 0 ? '<span class="win-chip">&#9733; ' + streak.label + ' (+' + Math.round((streak.resaleMult - 1) * 100) + '%)</span>' : '') +
            (w.insured ? '<span class="shield-chip">SHIELDED</span>' : '') +
          '</div>' +
          '<div class="rack-meta">PWR ' + pwr + ' &bull; PREC ' + pBand.label + mutTxt + ' &bull; ~&#9733;' + estValue + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="rack-actions-primary">' +
        '<button class="btn btn-gold" data-act="sell">SELL</button>' +
        '<button class="btn btn-red" data-act="battle">BATTLE</button>' +
      '</div>' +
      '<div class="rack-actions-secondary">' +
        '<button class="btn btn-cyan btn-sm" data-act="dummy">TEST DUMMY</button>' +
        '<button class="btn ' + (w.insured ? 'btn-ghost' : 'btn-green') + ' btn-sm" data-act="shield" ' + (w.insured ? 'disabled' : '') + '>' +
          (w.insured ? 'SHIELDED' : 'ADD SHIELD') +
        '</button>' +
      '</div>';

    card.querySelector("img").addEventListener("click", () => openArtZoomModal(w));
    card.querySelector('[data-act="battle"]').addEventListener("click", () => {
      selectedFighterUid = w.uid;
      switchTab("battle");
    });
    card.querySelector('[data-act="sell"]').addEventListener("click", () => {
      openWeaponModal(w, { isNew: false, startOnSell: true });
    });
    card.querySelector('[data-act="dummy"]').addEventListener("click", () => {
      openWeaponModal(w, { isNew: false, startOnSell: false });
    });
    const shBtn = card.querySelector('[data-act="shield"]');
    if (shBtn && !w.insured) {
      shBtn.addEventListener("click", () => {
        if (state.shields <= 0) {
          if (SFX.denied) SFX.denied();
          showToast("Buy a Duct-Tape Shield in SHOP first!");
          switchTab("shop");
          return;
        }
        state.shields--;
        entry.insured = true;
        saveState();
        SFX.shieldSave();
        showToast("Duct-Tape Shield attached to " + w.name + "!");
        renderHUD();
        renderRack();
      });
    }
    list.appendChild(card);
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
    card.querySelector("img").addEventListener("click", () => openArtZoomModal(fakeW));
    list.appendChild(card);
  });
}

function ensureRivals() {
  if (!activeRivals || !activeRivals.length) {
    activeRivals = BattleSystem.generateRivals(getMaxUnlockedTier(), state.unlockedTiers, state.unlockedMutations);
  }
}

function renderBattleScreen() {
  ensureRivals();
  const strip = document.getElementById("battleFighterStrip");
  const infoEl = document.getElementById("battleSelectedInfo");
  const board = document.getElementById("rivalBoard");
  if (!strip || !board) return;

  strip.innerHTML = "";
  const rackWeapons = state.rack.map(hydrateRackWeapon).filter(Boolean);
  if (!rackWeapons.length) {
    selectedFighterUid = null;
    if (infoEl) infoEl.textContent = "Forge a weapon first!";
    strip.innerHTML = '<div class="empty-msg" style="width:100%;padding:10px;">Your Rack is empty! Forge a weapon to battle!</div>';
  } else {
    if (!selectedFighterUid || !rackWeapons.some(w => w.uid === selectedFighterUid)) {
      selectedFighterUid = rackWeapons[0].uid;
    }
    rackWeapons.forEach(w => {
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
        (w.secondaryType ? '<span class="btype-pill btype-' + w.secondaryType + '">' + w.secondaryType + '</span>' : '') +
        (w.wins > 0 ? '<span class="win-chip">' + w.wins + 'W</span>' : '') +
        (w.insured ? '<span class="shield-chip">SAFE</span>' : '');
      chip.addEventListener("click", () => {
        SFX.slot();
        selectedFighterUid = w.uid;
        renderBattleScreen();
      });
      strip.appendChild(chip);
    });
  }

  const fighter = selectedFighterUid ? getRackWeaponByUid(selectedFighterUid) : null;
  const helperMain = document.getElementById("matchupHelperMain");
  if (fighter && infoEl) {
    const sc = BattleSystem.getStreakChallenge(fighter.wins);
    infoEl.textContent = fighter.battleType + " · Power " + BattleSystem.getWeaponCombatPower(fighter) + (fighter.wins > 0 ? (" · " + fighter.wins + "W") : "");
    if (helperMain) {
      const tInfo = BattleSystem.getTypeInfo(fighter.battleType);
      const dm = state.discoveredMatchups || {};
      const knownBeats = TypeSystem.getStrengths(tInfo.id).filter(t => !!dm[TypeSystem.matchupKey(tInfo.id, t)]);
      const knownWeak = TypeSystem.getWeaknesses(tInfo.id).filter(t => !!dm[TypeSystem.matchupKey(t, tInfo.id)]);
      if (tInfo.id === "NEUTRAL") {
        helperMain.innerHTML = 'Your <span class="btype-pill btype-NEUTRAL">NEUTRAL</span> has no elemental weaknesses';
      } else {
        const bTxt = knownBeats.length ? ('<strong style="color:var(--green);">' + knownBeats.join("/") + '</strong>') : '???';
        const wTxt = knownWeak.length ? ('<strong style="color:var(--orange);">' + knownWeak.join("/") + '</strong>') : '???';
        helperMain.innerHTML =
          '<span class="btype-pill btype-' + tInfo.id + '">' + tInfo.label + '</span> beats ' + bTxt + ' &middot; weak to ' + wTxt;
      }
    }
  } else if (helperMain) {
    helperMain.textContent = "Forge or pick a weapon to check witnessed matchups";
  }

  board.innerHTML = "";
  activeRivals.forEach(rv => {
    const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(rv.weapon.key);
    const isHDSmooth = !isHD && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(rv.weapon.key);
    const m = fighter ? BattleSystem.estimateMatchup(fighter, rv) : null;
    const prizeShow = m ? m.totalReward : rv.basePrize;
    const wager = rv.wager || 0;
    const canWager = wager <= 0 || state.coins >= wager;
    const canFight = !!(fighter && canWager);

    let matchHtml = "";
    if (m) {
      const vibe = m.vibe || { label: "TOSS-UP!", cls: "even" };
      const upsetTxt = m.isUnderdog ? " (+50% upset)" : "";
      matchHtml = '<div class="rival-match-line ' + vibe.cls + '">' + vibe.label + upsetTxt + '</div>';
    }
    const rSpd = BattleSystem.getSpeedBand(rv.weapon.speed);
    const gateNote = rv.isGateBoss
      ? ('<div class="rival-warn" style="color:var(--gold);">★0 wager · No shatter · Unlocks T' + rv.unlocksTier + (rv.unlocksMutation ? (' + ' + rv.unlocksMutation.toUpperCase()) : '') + '</div>')
      : (rv.isRoamingBoss && rv.unlocksMutation
        ? ('<div class="rival-warn" style="color:var(--pink);">Unlocks ' + rv.unlocksMutation.toUpperCase() + ' mutation!</div>')
        : (fighter && fighter.wins >= 3 ? '<div class="rival-warn">Streak ' + fighter.wins + ' · Fast crit bar</div>' : ''));

    const rewardLine = wager > 0
      ? ('Wager &#9733;' + wager + ' &middot; Win +&#9733;' + prizeShow)
      : ('Win &#9733; ' + prizeShow);
    const btnText = !fighter ? 'FIGHT!' : (!canWager ? ('NEED &#9733;' + wager) : (wager > 0 ? 'WAGER &amp; FIGHT' : 'FIGHT!'));

    const card = document.createElement("div");
    const rRarity = getWeaponRarity(rv.weapon);
    const cardTierCls = rv.isGateBoss ? "rival-gate-boss" : (rv.isThemedRival ? "rival-themed" : (rv.tierCls === "tier-boss" ? "rival-boss" : (rv.tierCls === "tier-highroller" ? "rival-highroller" : "")));
    const rPortraitSrc = (typeof AvatarRenderer !== "undefined" && AvatarRenderer.getPortraitURL)
      ? AvatarRenderer.getPortraitURL(rv.customerId)
      : SpriteEngine.getCustomerURL(rv.customerId);
    const rPortraitHd = rv.customerId === "swimmer" || !!(SpriteEngine.hasHDCustomer && SpriteEngine.hasHDCustomer(rv.customerId));
    card.className = "px-box rival-card " + cardTierCls;
    card.innerHTML =
      '<div class="rival-top">' +
        '<img class="rival-weapon-img ' + rRarity.frameCls + (isHD ? ' hd-art' : (isHDSmooth ? ' hd-smooth' : '')) + '" src="' + FusionRenderer.getWeaponSnapshotURL(rv.weapon) + '" alt="' + rv.weapon.name + '" title="Tap to inspect weapon art" />' +
        '<div class="rival-info">' +
          '<div class="rival-name-row">' +
            '<div class="rival-who">' +
              '<img class="rival-portrait' + (rPortraitHd ? ' hd-portrait' : '') + '" src="' + rPortraitSrc + '" alt="' + rv.name + '" />' +
              '<span class="rival-name">' + rv.name + '</span>' +
            '</div>' +
            '<span class="rival-tier-tag ' + rv.tierCls + '">' + rv.tierLabel + '</span>' +
          '</div>' +
          '<div class="rival-weapon-name" style="color:' + rRarity.color + ';">' + (rv.weapon.isStar ? '&#9733; ' : '') + rv.weapon.name + '</div>' +
          '<div class="rival-meta-line">' +
            '<span class="badge ' + rRarity.cls + '" style="font-size:11px;padding:2px 6px;">' + rRarity.label + '</span>' +
            '<span class="btype-pill btype-' + rv.battleType + '">' + rv.battleType + '</span>' +
            '<span class="spd-pill ' + rSpd.cls + '">' + rSpd.pips + ' ' + rSpd.label + '</span>' +
          '</div>' +
          matchHtml +
        '</div>' +
      '</div>' +
      '<div class="rival-bottom">' +
        '<div>' +
          '<div class="rival-reward">' + rewardLine + '</div>' +
          gateNote +
        '</div>' +
        '<button class="btn ' + (canFight ? 'btn-red' : 'btn-ghost') + ' rival-fight-btn" ' + (canFight ? '' : 'disabled') + '>' + btnText + '</button>' +
      '</div>';

    card.querySelector(".rival-weapon-img").addEventListener("click", () => openArtZoomModal(rv.weapon));
    const fightBtn = card.querySelector("button");
    if (fightBtn && canFight) {
      fightBtn.addEventListener("click", () => beginBattle(fighter, rv, null));
    }
    board.appendChild(card);
  });

  renderHallOfFame();
}

function beginBattle(fighter, rival, resumeState) {
  if (!fighter || !rival) return;
  const wager = resumeState ? (resumeState.wagerEscrowed || 0) : (rival.wager || 0);
  if (!resumeState) {
    if (wager > 0 && state.coins < wager) {
      if (SFX.denied) SFX.denied();
      showToast("Need " + wager + " coins to wager against the Arena Boss!");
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
      playerHp: BattleSystem.getWeaponMaxHp(fighter),
      rivalHp: rival.maxHp || 100,
      playerGauge: 72,
      rivalGauge: 25,
      bossMutUsed: false,
      discoBonusActive: false,
      startedAt: Date.now()
    };
    saveState();
  }
  if (SFX.open) SFX.open();
  BattleSystem.startBattle(fighter, rival, onBattleComplete, {
    resumeState: resumeState || null,
    firstBattle: (state.battlesWon === 0 && state.battlesLost === 0),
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

function onBattleComplete(result) {
  lastBattleOutcome = result;
  const entry = getRackEntry(result.playerWeapon.uid);
  const wagerEscrowed = (state.pendingBattle && typeof state.pendingBattle.wagerEscrowed === "number")
    ? state.pendingBattle.wagerEscrowed
    : 0;
  // Always clear pending battle escrow atomically on completion
  state.pendingBattle = null;

  if (result.outcome === "FORFEIT") {
    // Escrowed wager was already deducted upfront — do NOT double-deduct!
    saveState();
    renderHUD();
    renderRack();
    renderBattleScreen();
    return;
  }

  if (result.outcome === "WIN") {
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
    // REQ-BATTLE-05: Gateway / Roaming Boss Tier & Mutation Unlocks!
    if (result.rival && result.rival.unlocksTier && state.unlockedTiers.indexOf(result.rival.unlocksTier) === -1) {
      state.unlockedTiers.push(result.rival.unlocksTier);
      if (!Array.isArray(state.defeatedTierBosses)) state.defeatedTierBosses = [];
      if (state.defeatedTierBosses.indexOf(result.rival.unlocksTier) === -1) {
        state.defeatedTierBosses.push(result.rival.unlocksTier);
      }
      if (SFX.tierUp) SFX.tierUp();
      showToast("TIER " + result.rival.unlocksTier + " UNLOCKED FREE!");
    }
    if (result.rival && result.rival.unlocksMutation) {
      if (!Array.isArray(state.unlockedMutations)) state.unlockedMutations = ["fizzy"];
      if (state.unlockedMutations.indexOf(result.rival.unlocksMutation) === -1) {
        state.unlockedMutations.push(result.rival.unlocksMutation);
        const um = getMutation(result.rival.unlocksMutation);
        showToast("MUTATION UNLOCKED: " + (um ? um.name : result.rival.unlocksMutation) + "!");
      }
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
    // Tier Gate Bosses NEVER shatter your weapon or steal coins!
    state.battlesLost++;
    if (entry) entry.wins = 0;
  } else if (result.outcome === "SHIELD_SAVE") {
    // Escrowed wager already forfeited upfront
    state.battlesLost++;
    if (entry) entry.insured = false;
  } else {
    // Escrowed wager already forfeited upfront
    state.battlesLost++;
    if (entry && entry.wins >= 1) {
      const fallen = hydrateRackWeapon(entry);
      recordHallOfFame(fallen, "SHATTERED", 0);
    }
    removeRackWeapon(result.playerWeapon.uid);
  }

  activeRivals = BattleSystem.generateRivals(getMaxUnlockedTier(), state.unlockedTiers, state.unlockedMutations);
  saveState();
  renderHUD();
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
      SFX.star();
      if (typeof Music !== "undefined" && Music.playStinger) Music.playStinger("fusion", -7);
      showToast("NEW STAR RECIPE: " + weapon.name + "!");
    } else if (weapon.isEasterEgg) {
      if (!Array.isArray(state.discoveredEasterEggs)) state.discoveredEasterEggs = [];
      if (state.discoveredEasterEggs.indexOf(weapon.key) === -1) {
        state.discoveredEasterEggs.push(weapon.key);
        SFX.star();
        if (typeof Music !== "undefined" && Music.playStinger) Music.playStinger("fusion", -7);
        showToast("SECRET EASTER EGG: " + weapon.name + "!");
      } else if (!options.skipForgeSfx) {
        SFX.forge();
      }
    } else if (weapon.isAntiSynergy) {
      if (!Array.isArray(state.discoveredBlunders)) state.discoveredBlunders = [];
      if (state.discoveredBlunders.indexOf(weapon.key) === -1) {
        state.discoveredBlunders.push(weapon.key);
        const grant = Math.max(25, Math.round((weapon.craftCost || 0) * 1.20));
        state.coins += grant;
        state.totalEarned += grant;
        if (SFX.coin) SFX.coin();
        showToast("BACKFIRE! Science Fail Grant +★" + grant + "!");
      } else if (!options.skipForgeSfx) {
        SFX.forge();
      }
    } else if (!options.skipForgeSfx) {
      SFX.forge();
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
  const eqDummy = DummyArena.setDummy(state.equippedDummy || "straw", false);
  const dLbl = document.getElementById("activeDummyLabel");
  if (dLbl && eqDummy) {
    dLbl.textContent = eqDummy.name + " · " + eqDummy.physicsType + " (" + eqDummy.maxHp + " HP)";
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
  document.getElementById("mWeaponCombo").textContent = weapon.itemNames.join(" + ") + (weapon.craftCost > 0 ? "  (Fee: " + weapon.craftCost + ")" : "  (FREE)");
  const traitsRow = document.getElementById("mTraitsRow");
  if (traitsRow) traitsRow.innerHTML = renderTraitsHtml(weapon.traits);
  document.getElementById("mWeaponDesc").textContent = weapon.desc;

  document.getElementById("mEffNum").textContent = weapon.eff + "/100";
  document.getElementById("mSillyNum").textContent = weapon.silly + "/100";
  document.getElementById("mEffBar").style.width = Math.min(100, weapon.eff) + "%";
  document.getElementById("mSillyBar").style.width = Math.min(100, weapon.silly) + "%";
  const precVal = typeof weapon.precision === "number" ? weapon.precision : 50;
  const precBand = TypeSystem.precisionBand(precVal);
  const precNum = document.getElementById("mPrecNum");
  const precBar = document.getElementById("mPrecBar");
  if (precNum) precNum.textContent = precVal + " (" + precBand.label + ")";
  if (precBar) precBar.style.width = Math.min(100, precVal) + "%";
  const spdBand = BattleSystem.getSpeedBand(weapon.speed);
  document.getElementById("mMotionTag").textContent = spdBand.label + " · " + weapon.motion.toUpperCase();

  const dmgEl = document.getElementById("mDmgNum");
  dmgEl.textContent = weapon.damage === 0 ? "0" : String(weapon.damage);
  dmgEl.className = "dmg-big" + (weapon.damage === 0 ? " zero" : (weapon.damage >= 100 ? " overkill" : ""));

  if (!isNew && SFX.open) SFX.open();

  // Restore persisted buyers & craving for this Rack weapon (prevents free reroll exploit)
  hydrateBuyerState(weapon.uid ? getRackEntry(weapon.uid) : null);

  document.getElementById("weaponModal").classList.add("open");
  syncModalBodyClass();
  DummyArena.open(weapon);
  startWeaponPreviewLoop();

  if (options.startOnSell) {
    document.getElementById("phaseTest").style.display = "none";
    document.getElementById("phaseSell").style.display = "block";
    if (typeof Music !== "undefined" && Music.playStinger) Music.playStinger("shop", -7);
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
  const streak = BattleSystem.getStreakChallenge(weapon.wins || 0);
  mult *= streak.resaleMult;
  const sat = getMarketSaturation(weapon);
  mult *= sat.mult;
  if (weapon.dummyStamp === "GOLD CRUSHER") mult *= 1.10;
  else if (weapon.dummyStamp) mult *= 1.05;
  const cravingMatch = !!(craving && weapon.mutation && !weapon.mutationDepleted && weapon.mutation.id === craving.id);
  if (cravingMatch) mult *= 1.35;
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
      swImg.onclick = () => openArtZoomModal(currentWeapon);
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
        '<span class="attr-chip eff">EFF ' + currentWeapon.eff + '</span>' +
        '<span class="attr-chip silly">SILLY ' + currentWeapon.silly + '</span>' +
        '<span class="attr-chip">FX: ' + String(currentWeapon.effect || "whack").toUpperCase() + '</span>' +
        '<span class="attr-chip">MOVE: ' + String(currentWeapon.motion || "swing").toUpperCase() + '</span>' +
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
  if (currentCraving) {
    cravBanner.style.display = "flex";
    cravBanner.className = "craving-banner" + (res.cravingMatch ? " matched" : "");
    document.getElementById("cravingText").textContent = "CRAVING: " + currentCraving.name.toUpperCase() + " (+35% BONUS!)";
    document.getElementById("cravingStatus").textContent = res.cravingMatch ? "MATCHED!!" : "NO MATCH";
  } else {
    cravBanner.style.display = "none";
  }

  const ratio = currentOffer / Math.max(1, currentWeapon.baseValue);
  const noteEl = document.getElementById("cNote");
  if (res.cravingMatch) { noteEl.textContent = "CRAVING JACKPOT!!"; noteEl.style.color = "var(--gold)"; }
  else if (ratio >= 1.32) { noteEl.textContent = "MEGA DEAL!!"; noteEl.style.color = "var(--gold)"; }
  else if (ratio >= 1.06) { noteEl.textContent = "Great offer!"; noteEl.style.color = "var(--green)"; }
  else if (ratio <= 0.8) { noteEl.textContent = "Lowball offer..."; noteEl.style.color = "var(--red)"; }
  else { noteEl.textContent = "Fair offer"; noteEl.style.color = "var(--cyan)"; }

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
  const pCls = profit >= 0 ? "profit-pos" : "profit-neg";
  const pSign = profit >= 0 ? "+" : "";
  pLine.innerHTML = 'Craft fee: ' + currentWeapon.craftCost + ' | Net: <span class="' + pCls + '">' + pSign + profit + ' coins</span>';

  document.getElementById("acceptOfferBtn").textContent = "SELL · ★" + currentOffer;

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
  document.getElementById("mutModal").classList.remove("open");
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
    isForging = true;
    const forgeBtn = document.getElementById("forgeBtn");
    const bench = document.querySelector(".bench");
    const mutId = selectedMutationId;
    SFX.forge();
    if (forgeBtn) { forgeBtn.disabled = true; forgeBtn.innerHTML = "<span>FUSING...</span>"; }
    popElement(bench, "forging");
    setTimeout(() => {
      isForging = false;
      if (bench) bench.classList.remove("forging");
      const hybrid = fuseWeapons(wA, wB, mutId);
      if (!hybrid) { renderSlots(); return; }
      state.coins = Math.max(0, state.coins - fCost.total);
      // Refund any Duct-Tape Shields attached to fused parents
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
      if (typeof Music !== "undefined" && Music.playStinger) Music.playStinger("fusion", -7);
      showToast("FUSED GEN " + hybrid.fusionDepth + ": " + hybrid.name + (refunded ? (" (+" + refunded + " shield returned)") : "!"));
      openWeaponModal(hybrid, { isNew: true, alreadyPersisted: true, startOnSell: false, skipForgeSfx: true });
    }, 155);
    return;
  }
  if (!slots[0] || !slots[1]) return;
  if (state.rack.length >= state.rackCapacity) {
    if (SFX.denied) SFX.denied();
    showToast("Weapon Rack full! Sell or Battle a weapon first.");
    return;
  }
  const cost = getWeaponCraftCost(slots[0], slots[1], selectedMutationId);
  if (state.coins < cost.total) {
    if (SFX.denied) SFX.denied();
    showToast("Need " + (cost.total - state.coins) + " more coins to forge this!");
    return;
  }

  isForging = true;
  const forgeBtn = document.getElementById("forgeBtn");
  const bench = document.querySelector(".bench");
  const itemA = slots[0];
  const itemB = slots[1];
  const mutId = selectedMutationId;

  SFX.forge();
  if (forgeBtn) {
    forgeBtn.disabled = true;
    forgeBtn.innerHTML = "<span>FORGING...</span>";
  }
  popElement(bench, "forging");

  setTimeout(() => {
    isForging = false;
    if (bench) bench.classList.remove("forging");
    const weapon = craftWeapon(itemA, itemB, mutId);
    if (weapon) {
      openWeaponModal(weapon, { isNew: true, startOnSell: false, skipForgeSfx: true });
    } else {
      renderSlots();
    }
  }, 155);
});

document.getElementById("keepRackBtn").addEventListener("click", () => {
  if (SFX.close) SFX.close(); else SFX.tap();
  DummyArena.close();
  stopWeaponPreviewLoop();
  document.getElementById("weaponModal").classList.remove("open");
  syncModalBodyClass();
  syncAmbientMusicState();
  showToast("Saved in Weapon Rack (" + state.rack.length + "/" + state.rackCapacity + ")!");
  renderHUD();
  renderRack();
});

document.getElementById("goBattleBtn").addEventListener("click", () => {
  SFX.tap();
  DummyArena.close();
  stopWeaponPreviewLoop();
  document.getElementById("weaponModal").classList.remove("open");
  syncModalBodyClass();
  syncAmbientMusicState();
  if (currentWeapon && currentWeapon.uid) {
    selectedFighterUid = currentWeapon.uid;
  }
  switchTab("battle");
});

document.getElementById("noticeGoRackBtn").addEventListener("click", () => switchTab("rack"));
document.getElementById("noticeGoBattleBtn").addEventListener("click", () => switchTab("battle"));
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
  SFX.skip();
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
bindFastAction("qteDodgeBtn", () => BattleSystem.triggerQte("dodge"));
bindFastAction("qteParryBtn", () => BattleSystem.triggerQte("parry"));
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
    btn.dataset.confirming = "1";
    btn.classList.add("confirming");
    const wagerMatch = (btn.textContent || "").match(/★\d+/);
    btn.dataset.origLabel = btn.textContent;
    btn.textContent = wagerMatch ? ("CONFIRM FORFEIT (LOSE " + wagerMatch[0] + ")") : "CONFIRM EXIT BATTLE";
    clearTimeout(forfeitConfirmTimer);
    forfeitConfirmTimer = setTimeout(() => {
      if (btn.dataset.confirming === "1") {
        btn.dataset.confirming = "0";
        btn.classList.remove("confirming");
        btn.textContent = btn.dataset.origLabel || "EXIT BATTLE";
      }
    }, 3500);
    return;
  }
  clearTimeout(forfeitConfirmTimer);
  btn.dataset.confirming = "0";
  btn.classList.remove("confirming");
  const res = BattleSystem.forfeitBattle();
  if (typeof Music !== "undefined" && Music.setState) Music.setState("forge");
  document.getElementById("battleModal").classList.remove("open");
  syncModalBodyClass();
  if (res) {
    if (SFX.close) SFX.close(); else SFX.tap();
    showToast(res.wager > 0 ? ("Forfeited battle (-★" + res.wager + " wager).") : "Exited battle. Weapon safe on Rack!");
  }
  AppUpdater.flushPendingUpdate();
});
document.getElementById("bDoneBtn").addEventListener("click", () => {
  if (SFX.close) SFX.close(); else SFX.tap();
  BattleSystem.stopBattle();
  if (typeof Music !== "undefined" && Music.setState) Music.setState("forge");
  document.getElementById("battleModal").classList.remove("open");
  syncModalBodyClass();
  renderBattleScreen();
  AppUpdater.flushPendingUpdate();
});
document.getElementById("bSellAfterWinBtn").addEventListener("click", () => {
  SFX.tap();
  BattleSystem.stopBattle();
  document.getElementById("battleModal").classList.remove("open");
  syncModalBodyClass();
  const uid = lastBattleOutcome && lastBattleOutcome.playerWeapon ? lastBattleOutcome.playerWeapon.uid : null;
  const w = getRackWeaponByUid(uid);
  if (w) {
    openWeaponModal(w, { isNew: false, startOnSell: true });
  } else {
    syncAmbientMusicState();
  }
  AppUpdater.flushPendingUpdate();
});

document.getElementById("testDummyBtn").addEventListener("click", () => {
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
      showToast("DUMMY STAMP: " + stamp + " (+5% sale tip!)");
    }
  }
});

document.getElementById("respawnDummyBtn").addEventListener("click", () => {
  DummyArena.respawn();
});

document.getElementById("swapDummyBtn").addEventListener("click", () => {
  const owned = Array.isArray(state.unlockedDummies) ? state.unlockedDummies : ["straw"];
  if (owned.length <= 1) {
    DummyArena.close();
    stopWeaponPreviewLoop();
    document.getElementById("weaponModal").classList.remove("open");
    syncModalBodyClass();
    switchTab("shop");
    showToast("Buy more Target Dummies in the Shop to swap!");
    return;
  }
  const curIdx = owned.indexOf(state.equippedDummy || "straw");
  const nextId = owned[(curIdx + 1) % owned.length];
  state.equippedDummy = nextId;
  const nextD = DummyArena.setDummy(nextId, true);
  saveState();
  const dLbl = document.getElementById("activeDummyLabel");
  if (dLbl) dLbl.textContent = nextD.name + " · " + nextD.physicsType + " (" + nextD.maxHp + " HP)";
  showToast("Swapped to " + nextD.name + " (" + nextD.physicsType + ")!");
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
    showToast("GOLD CRUSHER STAMP! (+10% sale tip!)");
  }
}

document.getElementById("goShopBtn").addEventListener("click", () => {
  SFX.tap();
  document.getElementById("phaseTest").style.display = "none";
  document.getElementById("phaseSell").style.display = "block";
  if (typeof Music !== "undefined" && Music.playStinger) Music.playStinger("shop", -7);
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
  SFX.coin();
  state.coins += currentOffer;
  state.totalEarned += currentOffer;
  state.soldCount++;
  if (currentWeapon && currentWeapon.key) {
    if (!state.soldRecipes) state.soldRecipes = {};
    const satKey = getSaturationKey(currentWeapon);
    state.soldRecipes[satKey] = (state.soldRecipes[satKey] || 0) + 1;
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
  document.getElementById("weaponModal").classList.remove("open");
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
  document.getElementById("artZoomModal").classList.remove("open");
  syncModalBodyClass();
}

document.getElementById("weaponPreviewWrap").addEventListener("click", () => {
  if (currentWeapon) openArtZoomModal(currentWeapon);
});
document.getElementById("closeArtZoomBtn").addEventListener("click", closeArtZoomModal);
document.getElementById("artZoomModal").addEventListener("click", (e) => {
  if (e.target && e.target.id === "artZoomModal") closeArtZoomModal();
});

function syncSoundButton() {
  const btn = document.getElementById("soundBtn");
  if (btn) {
    btn.textContent = SFX.muted ? "OFF" : "SFX";
    btn.classList.toggle("muted", !!SFX.muted);
  }
  const mBtn = document.getElementById("musicBtn");
  if (mBtn && typeof Music !== "undefined") {
    mBtn.textContent = Music.muted ? "OFF" : "BGM";
    mBtn.classList.toggle("muted", !!Music.muted);
  }
}

function setToggleButtonState(id, isOn) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.textContent = isOn ? "ON" : "OFF";
  btn.setAttribute("aria-pressed", isOn ? "true" : "false");
  btn.className = "btn " + (isOn ? "btn-green" : "btn-ghost") + " btn-sm setting-toggle-btn";
}

function syncSettingsUI() {
  syncSoundButton();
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
  const mmMusic = document.getElementById("menuMusicBtn");
  if (mmMusic && typeof Music !== "undefined") mmMusic.textContent = "BGM: " + (Music.muted ? "OFF" : "ON");
  const mmSfx = document.getElementById("menuSfxBtn");
  if (mmSfx) mmSfx.textContent = "SFX: " + (SFX.muted ? "OFF" : "ON");
  const mmMotion = document.getElementById("menuMotionBtn");
  if (mmMotion) mmMotion.textContent = "SHAKE: " + (SFX.reduceMotion ? "OFF" : "ON");
  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.classList.toggle("reduce-motion", !!(SFX.isReducedMotion && SFX.isReducedMotion()));
  }
}

document.getElementById("musicBtn").addEventListener("click", () => {
  if (typeof Music !== "undefined" && Music.toggle) Music.toggle();
  syncSettingsUI();
});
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
document.getElementById("soundBtn").addEventListener("click", () => {
  SFX.toggle();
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
  document.getElementById("resetModal").classList.remove("open");
  syncModalBodyClass();
}

document.getElementById("resetBtn").addEventListener("click", openResetModal);
document.getElementById("cancelResetBtn").addEventListener("click", closeResetModal);
document.getElementById("closeResetModalBtn").addEventListener("click", closeResetModal);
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
  shopTierTab = 1;
  dexTierFilter = 0;
  dexCategory = "stars";
  dexSearchQuery = "";
  DummyArena.setDummy("straw", false);
  setForgeMode("items");
  document.getElementById("dexSearch").value = "";
  closeResetModal();
  syncSettingsUI();
  renderHUD();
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
  const lastId = SaveManager.getIndex().lastPlayedSlotId;
  if (lastId) enterGameWithSlot(lastId);
});
document.getElementById("menuMusicBtn").addEventListener("click", () => {
  if (typeof Music !== "undefined" && Music.toggle) Music.toggle();
  syncSettingsUI();
});
document.getElementById("menuSfxBtn").addEventListener("click", () => {
  SFX.toggle();
  syncSettingsUI();
});
document.getElementById("menuMotionBtn").addEventListener("click", () => {
  if (SFX.toggleReduceMotion) SFX.toggleReduceMotion();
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
document.getElementById("openFieldNotesBtn").addEventListener("click", openFieldNotesModal);
document.getElementById("closeFieldNotesBtn").addEventListener("click", closeFieldNotesModal);
document.getElementById("fieldNotesModal").addEventListener("click", (e) => {
  if (e.target && e.target.id === "fieldNotesModal") closeFieldNotesModal();
});
document.getElementById("closeSlotConfirmBtn").addEventListener("click", closeSlotConfirmModal);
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
    const fnModal = document.getElementById("fieldNotesModal");
    if (fnModal && fnModal.classList.contains("open")) {
      e.preventDefault();
      closeFieldNotesModal();
      return;
    }
    const resetModal = document.getElementById("resetModal");
    if (resetModal && resetModal.classList.contains("open")) {
      e.preventDefault();
      closeResetModal();
      return;
    }
    const artModal = document.getElementById("artZoomModal");
    if (artModal && artModal.classList.contains("open")) {
      e.preventDefault();
      closeArtZoomModal();
      return;
    }
    const mutModal = document.getElementById("mutModal");
    if (mutModal && mutModal.classList.contains("open")) {
      e.preventDefault();
      if (SFX.close) SFX.close(); else SFX.tap();
      mutModal.classList.remove("open");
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
});
window.addEventListener("pagehide", () => {
  saveState();
  stopWeaponPreviewLoop();
});

// Boot!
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
renderMainMenu();
renderHUD();
renderSlots();
renderInvFilters();
renderItemGrid();
if (typeof location !== "undefined" && location.search.indexOf("autoload=1") !== -1) {
  const autoSlot = SaveManager.getIndex().lastPlayedSlotId;
  if (autoSlot) enterGameWithSlot(autoSlot);
}
