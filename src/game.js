/* ============================================================================
   SILLY WEAPON FORGE v3 - MAIN GAME LOOP, 3-SLOT WORKBENCH, TIERS & SAVE
============================================================================ */

const SAVE_KEY_V2 = "silly_weapon_forge_v2";
const SAVE_KEY_V1 = "silly_weapon_forge_v1";

function defaultState() {
  return {
    coins: 25,
    totalEarned: 25,
    unlockedTiers: [1],
    unlocked: ITEMS.filter(i => i.cost === 0).map(i => i.id),
    discoveredStars: [],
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

function loadState() {
  try {
    const rawV2 = localStorage.getItem(SAVE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      const base = defaultState();
      const merged = Object.assign({}, base, parsed);
      if (!Array.isArray(merged.unlockedTiers) || merged.unlockedTiers.indexOf(1) === -1) {
        merged.unlockedTiers = [1];
      }
      if (!Array.isArray(merged.rack)) merged.rack = [];
      if (typeof merged.rackCapacity !== "number" || merged.rackCapacity < BattleSystem.BASE_RACK_SLOTS) {
        merged.rackCapacity = BattleSystem.BASE_RACK_SLOTS;
      }
      if (merged.rackCapacity > BattleSystem.MAX_RACK_SLOTS) {
        merged.rackCapacity = BattleSystem.MAX_RACK_SLOTS;
      }
      if (typeof merged.shields !== "number" || merged.shields < 0) merged.shields = 0;
      if (!Array.isArray(merged.hallOfFame)) merged.hallOfFame = [];
      if (!merged.soldRecipes || typeof merged.soldRecipes !== "object" || Array.isArray(merged.soldRecipes)) {
        merged.soldRecipes = {};
      }
      if (!merged.craftedCombos || typeof merged.craftedCombos !== "object" || Array.isArray(merged.craftedCombos)) {
        merged.craftedCombos = {};
        if (Array.isArray(merged.discoveredStars)) {
          merged.discoveredStars.forEach(k => { merged.craftedCombos[k] = true; });
        }
        merged.rack.forEach(e => {
          if (e && Array.isArray(e.items) && e.items.length >= 2) {
            merged.craftedCombos[comboHistoryKey(e.items[0], e.items[1], e.mutationId || null)] = true;
          }
        });
        merged.hallOfFame.forEach(h => {
          if (h && Array.isArray(h.items) && h.items.length >= 2) {
            merged.craftedCombos[comboHistoryKey(h.items[0], h.items[1], h.mutationId || null)] = true;
          }
        });
      }
      // Guarantee starters stay unlocked
      ITEMS.filter(i => i.cost === 0).forEach(i => {
        if (merged.unlocked.indexOf(i.id) === -1) merged.unlocked.push(i.id);
      });
      if (typeof merged.shopCravingId === "undefined") {
        const sc = rollCustomerCraving(merged.unlockedTiers);
        merged.shopCravingId = sc ? sc.id : null;
      }
      return merged;
    }

    // Automatic seamless migration from v1 saves!
    const rawV1 = localStorage.getItem(SAVE_KEY_V1);
    if (rawV1) {
      const v1 = JSON.parse(rawV1);
      const migrated = defaultState();
      migrated.coins = typeof v1.coins === "number" ? v1.coins : 25;
      migrated.craftedCount = v1.craftedCount || 0;
      migrated.soldCount = v1.soldCount || 0;
      migrated.bestSale = v1.bestSale || 0;
      migrated.totalEarned = Math.max(migrated.coins, migrated.bestSale, migrated.soldCount * 20);

      if (Array.isArray(v1.unlocked)) {
        v1.unlocked.forEach(id => {
          const item = ITEMS.find(x => x.id === id);
          if (item) {
            if (migrated.unlocked.indexOf(id) === -1) migrated.unlocked.push(id);
            if (migrated.unlockedTiers.indexOf(item.tier) === -1) migrated.unlockedTiers.push(item.tier);
          }
        });
      }
      if (Array.isArray(v1.discoveredStars)) {
        v1.discoveredStars.forEach(key => {
          if (STAR_RECIPES[key] && migrated.discoveredStars.indexOf(key) === -1) {
            migrated.discoveredStars.push(key);
          }
        });
      }
      localStorage.setItem(SAVE_KEY_V2, JSON.stringify(migrated));
      return migrated;
    }
  } catch (e) {}
  return defaultState();
}

let state = loadState();
if (typeof state.shopCravingId === "undefined") {
  const initCrav = rollCustomerCraving(state.unlockedTiers);
  state.shopCravingId = initCrav ? initCrav.id : null;
}
let slots = [null, null];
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
  try {
    localStorage.setItem(SAVE_KEY_V2, JSON.stringify(state));
  } catch (e) {}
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
  if (!entry || !Array.isArray(entry.items) || entry.items.length < 2) return null;
  const w = craftWeapon(entry.items[0], entry.items[1], entry.mutationId || null);
  if (!w) return null;
  w.uid = entry.uid;
  w.wins = entry.wins || 0;
  w.insured = !!entry.insured;
  w.bestUpsetOdds = typeof entry.bestUpsetOdds === "number" ? entry.bestUpsetOdds : 100;
  w.dummyStamp = entry.dummyStamp || null;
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
      key: weapon.key,
      items: weapon.items.slice(),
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

function renderSlots(popIndices) {
  renderForgeCraving();
  const pops = Array.isArray(popIndices) ? popIndices : [];
  [0, 1].forEach(idx => {
    const el = document.getElementById("slot" + idx);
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

  const rackFull = state.rack.length >= state.rackCapacity;
  const fullNotice = document.getElementById("rackFullNotice");
  if (fullNotice) fullNotice.style.display = rackFull ? "flex" : "none";

  forgeBtn.classList.remove("ready-pulse");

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
    const unlocked = state.unlockedTiers.indexOf(m.tier) !== -1 || maxTier >= m.tier;
    const isSel = selectedMutationId === m.id;
    const card = document.createElement("div");
    card.className = "mut-card" + (isSel ? " selected" : "") + (!unlocked ? " locked" : "");
    card.innerHTML =
      '<div class="mut-badge-box" style="background:' + m.color + ';">' + m.icon + '</div>' +
      '<div class="mut-info">' +
        '<div class="mut-name"><span>' + m.name + '</span><span class="mut-cost">' + (unlocked ? ('&#9733; ' + m.craftCost + '/use') : ('TIER ' + m.tier + ' LOCKED')) + '</span></div>' +
        '<div class="mut-stats">' + (unlocked ? ('+' + m.effBonus + '% EFF &bull; +' + m.sillyBonus + '% SILLY &bull; ' + m.valMult.toFixed(2) + 'x VALUE') : ('Unlocks with Tier ' + m.tier + ' License in SHOP (tap to view)')) + '</div>' +
        '<div class="mut-desc">' + m.desc + '</div>' +
      '</div>';
    if (unlocked) {
      card.addEventListener("click", () => {
        SFX.mutate();
        selectedMutationId = m.id;
        document.getElementById("mutModal").classList.remove("open");
        syncModalBodyClass();
        renderSlots([2]);
        showToast("Mutation equipped: " + m.name + "!");
      });
    } else {
      card.addEventListener("click", () => {
        if (SFX.denied) SFX.denied();
        document.getElementById("mutModal").classList.remove("open");
        syncModalBodyClass();
        shopTierTab = m.tier;
        switchTab("shop");
        showToast("Unlock Tier " + m.tier + " in SHOP to get " + m.name + "!");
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

function renderSupplyShop() {
  renderShopUpgrades();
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
    const ownedCount = ITEMS.filter(i => i.tier === tInfo.tier && state.unlocked.indexOf(i.id) !== -1).length;
    const feeTxt = tInfo.craftFee === 0 ? "FREE to craft (0 coins/item)" : ("Craft fee: " + tInfo.craftFee + " coins / item used");
    banner.style.borderColor = tInfo.color;
    banner.innerHTML =
      '<div class="tier-banner-top">' +
        '<div class="tier-banner-title" style="color:' + tInfo.color + ';">TIER ' + tInfo.tier + ': ' + tInfo.name.toUpperCase() + '</div>' +
        '<span class="badge" style="background:' + tInfo.color + ';color:#120d1d;">' + ownedCount + '/20</span>' +
      '</div>' +
      '<div class="tier-banner-desc">' + tInfo.desc + ' &bull; <strong style="color:var(--gold);">' + feeTxt + '</strong></div>' +
      mutNote;
  } else {
    const meetsStars = state.discoveredStars.length >= tInfo.reqStars;
    const meetsEarned = state.totalEarned >= tInfo.reqEarned;
    const meetsMilestone = meetsStars || meetsEarned;
    const canBuyLicense = meetsMilestone && state.coins >= tInfo.licenseCost;
    banner.style.borderColor = "var(--border-hi)";
    banner.innerHTML =
      '<div class="tier-banner-top">' +
        '<div class="tier-banner-title" style="color:' + tInfo.color + ';">LOCKED: TIER ' + tInfo.tier + ' - ' + tInfo.name.toUpperCase() + '</div>' +
      '</div>' +
      '<div class="tier-banner-desc">' + tInfo.desc + ' (Craft fee when unlocked: ' + tInfo.craftFee + ' coins/item)</div>' +
      mutNote +
      '<div class="req-box">' +
        '<div style="color:var(--gold);font-size:11px;">MEET EITHER MILESTONE TO UNLOCK LICENSE:</div>' +
        '<div class="req-row"><span>Star Recipes Found</span><span class="' + (meetsStars ? 'req-ok' : 'req-miss') + '">' + state.discoveredStars.length + ' / ' + tInfo.reqStars + (meetsStars ? ' [OK]' : '') + '</span></div>' +
        '<div class="req-row"><span>OR Total Coins Earned</span><span class="' + (meetsEarned ? 'req-ok' : 'req-miss') + '">' + state.totalEarned + ' / ' + tInfo.reqEarned + (meetsEarned ? ' [OK]' : '') + '</span></div>' +
      '</div>' +
      '<button class="btn ' + (canBuyLicense ? 'btn-gold' : 'btn-ghost') + ' btn-sm" id="buyTierLicenseBtn" ' + (canBuyLicense ? '' : 'disabled') + '>' +
        (meetsMilestone ? ('UNLOCK TIER ' + tInfo.tier + ' LICENSE (&#9733;' + tInfo.licenseCost + ')') : ('MILESTONE NEEDED (&#9733;' + tInfo.licenseCost + ')')) +
      '</button>';
    const licBtn = document.getElementById("buyTierLicenseBtn");
    if (licBtn && canBuyLicense) {
      licBtn.addEventListener("click", () => {
        state.coins -= tInfo.licenseCost;
        state.unlockedTiers.push(tInfo.tier);
        saveState();
        SFX.tierUp();
        showToast("TIER " + tInfo.tier + " UNLOCKED: " + tInfo.name + "!");
        renderHUD();
        renderSupplyShop();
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

  const list = document.getElementById("dexList");
  list.innerHTML = "";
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
        '<img loading="lazy"' + hdCls + ' src="' + SpriteEngine.getItemURL(idA) + '" style="filter:brightness(0) invert(0.35);" alt="Locked" />' +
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
      '<span>Insurance Shields: <strong style="color:var(--cyan);">' + state.shields + '/' + BattleSystem.MAX_SHIELDS + '</strong></span>' +
      '<button class="btn btn-ghost btn-sm btn-inline" id="rackToShopBtn">' +
        (maxed ? 'BUY SHIELDS' : 'SLOTS / SHIELDS') +
      '</button>';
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
    const isHDSmooth = !isHD && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(w.key);
    const bt = BattleSystem.getWeaponBattleType(w);
    const rarity = getWeaponRarity(w);
    const streak = BattleSystem.getStreakChallenge(w.wins);
    const pwr = BattleSystem.getWeaponCombatPower(w);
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
            '<span class="btype-pill btype-' + bt + '">' + bt + '</span>' +
            (w.wins > 0 ? '<span class="win-chip">&#9733; ' + streak.label + ' (+' + Math.round((streak.resaleMult - 1) * 100) + '%)</span>' : '') +
            (w.insured ? '<span class="shield-chip">SHIELDED</span>' : '') +
          '</div>' +
          '<div class="rack-meta">PWR ' + pwr + ' &bull; ~&#9733;' + estValue + ' value</div>' +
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
    const upsetTxt = state.biggestUpsetOdds < 100 ? (state.biggestUpsetOdds + "%") : "--";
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
    const fakeW = craftWeapon(h.items[0], h.items[1], h.mutationId || null) || { key: h.key, items: h.items, name: h.name, isStar: false, mutation: null, eff: 50, silly: 50 };
    const isHD = FusionRenderer.hasHDArt && FusionRenderer.hasHDArt(h.key);
    const isHDSmooth = !isHD && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(h.key);
    const fateTxt = h.fate === "SOLD" ? ("SOLD &#9733;" + (h.soldPrice || 0)) : (h.fate === "SHATTERED" ? "FELL IN GLORY" : "ACTIVE");
    const card = document.createElement("div");
    card.className = "hof-card";
    card.innerHTML =
      '<div class="hof-rank">#' + (idx + 1) + '</div>' +
      '<img' + (isHD ? ' class="hd-art"' : (isHDSmooth ? ' class="hd-smooth"' : '')) + ' src="' + FusionRenderer.getWeaponSnapshotURL(fakeW) + '" alt="' + h.name + '" />' +
      '<div class="hof-info">' +
        '<div class="hof-name">' + h.name + '</div>' +
        '<div class="hof-meta"><span class="btype-pill btype-' + h.battleType + '">' + h.battleType + '</span> &bull; ' + h.wins + ' WIN' + (h.wins === 1 ? '' : 'S') + (h.bestUpsetOdds < 40 ? (' &bull; ' + h.bestUpsetOdds + '% upset!') : '') + '</div>' +
      '</div>' +
      '<span class="fate-pill fate-' + (h.fate || 'ACTIVE') + '">' + fateTxt + '</span>';
    card.querySelector("img").addEventListener("click", () => openArtZoomModal(fakeW));
    list.appendChild(card);
  });
}

function ensureRivals() {
  if (!activeRivals || !activeRivals.length) {
    activeRivals = BattleSystem.generateRivals(getMaxUnlockedTier());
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
      const isHDSmooth = !isHD && FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(w.key);
      const isSel = w.uid === selectedFighterUid;
      const rarity = getWeaponRarity(w);
      const chip = document.createElement("div");
      chip.className = "fighter-chip" + (isSel ? " selected" : "");
      chip.innerHTML =
        '<img class="' + rarity.frameCls + (isHD ? ' hd-art' : (isHDSmooth ? ' hd-smooth' : '')) + '" src="' + FusionRenderer.getWeaponSnapshotURL(w) + '" alt="' + w.name + '" />' +
        '<div class="fighter-chip-name" style="color:' + rarity.color + ';">' + w.name + '</div>' +
        '<span class="btype-pill btype-' + w.battleType + '">' + w.battleType + '</span>' +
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
      helperMain.innerHTML =
        'Your <span class="btype-pill btype-' + tInfo.id + '">' + tInfo.label + '</span> beats <strong style="color:var(--green);">' + tInfo.beats + '</strong> (1.5x) &middot; weak to <strong style="color:var(--orange);">' + tInfo.weakTo + '</strong>';
    }
  } else if (helperMain) {
    helperMain.textContent = "Forge or pick a weapon below to see its matchup";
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
      let cls = m.winChance >= 62 ? "good" : (m.winChance >= 40 ? "even" : "bad");
      let lead = "Even matchup";
      if (m.pMatch.cls === "super") {
        lead = "1.5x advantage";
        if (cls === "even") cls = "good";
      } else if (m.pMatch.cls === "weak") {
        lead = "Type disadvantage";
        if (cls === "even") cls = "warn";
      }
      const upsetTxt = m.isUnderdog ? " (+50% upset bonus)" : "";
      matchHtml = '<div class="rival-match-line ' + cls + '">' + lead + ' &middot; ' + m.winChance + '% win' + upsetTxt + '</div>';
    }

    const rewardLine = wager > 0
      ? ('Wager &#9733;' + wager + ' &middot; Win +&#9733;' + prizeShow)
      : ('Win &#9733; ' + prizeShow);
    const btnText = !fighter ? 'FIGHT!' : (!canWager ? ('NEED &#9733;' + wager) : (wager > 0 ? 'WAGER &amp; FIGHT' : 'FIGHT!'));

    const card = document.createElement("div");
    const rRarity = getWeaponRarity(rv.weapon);
    const cardTierCls = rv.tierCls === "tier-boss" ? "rival-boss" : (rv.tierCls === "tier-highroller" ? "rival-highroller" : "");
    card.className = "px-box rival-card " + cardTierCls;
    card.innerHTML =
      '<div class="rival-top">' +
        '<img class="rival-weapon-img ' + rRarity.frameCls + (isHD ? ' hd-art' : (isHDSmooth ? ' hd-smooth' : '')) + '" src="' + FusionRenderer.getWeaponSnapshotURL(rv.weapon) + '" alt="' + rv.weapon.name + '" title="Tap to inspect weapon art" />' +
        '<div class="rival-info">' +
          '<div class="rival-name-row">' +
            '<div class="rival-who">' +
              '<img class="rival-portrait' + (SpriteEngine.hasHDCustomer && SpriteEngine.hasHDCustomer(rv.customerId) ? ' hd-portrait' : '') + '" src="' + SpriteEngine.getCustomerURL(rv.customerId) + '" alt="' + rv.name + '" />' +
              '<span class="rival-name">' + rv.name + '</span>' +
            '</div>' +
            '<span class="rival-tier-tag ' + rv.tierCls + '">' + rv.tierLabel + '</span>' +
          '</div>' +
          '<div class="rival-weapon-name" style="color:' + rRarity.color + ';">' + rv.weapon.name + '</div>' +
          '<div class="rival-meta-line">' +
            '<span class="badge ' + rRarity.cls + '" style="font-size:11px;padding:2px 6px;">' + rRarity.label + '</span>' +
            '<span class="btype-pill btype-' + rv.battleType + '">' + rv.battleType + '</span>' +
            '<span>Power ' + (m ? m.rRaw : rv.power) + ' &middot; ' + (rv.maxHp || 100) + ' HP</span>' +
          '</div>' +
          matchHtml +
        '</div>' +
      '</div>' +
      '<div class="rival-bottom">' +
        '<div>' +
          '<div class="rival-reward">' + rewardLine + '</div>' +
          (fighter && fighter.wins >= 3 ? '<div class="rival-warn">Streak ' + fighter.wins + ' &middot; Fast crit bar</div>' : '') +
        '</div>' +
        '<button class="btn ' + (canFight ? 'btn-red' : 'btn-ghost') + ' rival-fight-btn" ' + (canFight ? '' : 'disabled') + '>' + btnText + '</button>' +
      '</div>';

    card.querySelector(".rival-weapon-img").addEventListener("click", () => openArtZoomModal(rv.weapon));
    const fightBtn = card.querySelector("button");
    if (fightBtn && canFight) {
      fightBtn.addEventListener("click", () => {
        if (wager > 0 && state.coins < wager) {
          if (SFX.denied) SFX.denied();
          showToast("Need " + wager + " coins to wager against the Arena Boss!");
          return;
        }
        if (SFX.open) SFX.open();
        BattleSystem.startBattle(fighter, rv, onBattleComplete);
      });
    }
    board.appendChild(card);
  });

  renderHallOfFame();
}

function rollBuyerState(unlockedTiers, forcedCravingId) {
  const picked = CUSTOMERS.slice().sort(() => Math.random() - 0.5).slice(0, 3);
  let cravingId;
  if (typeof forcedCravingId !== "undefined") {
    cravingId = forcedCravingId;
  } else {
    const craving = rollCustomerCraving(unlockedTiers);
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
  if (!entry || !Array.isArray(entry.buyerIds) || entry.buyerIds.length === 0) {
    const fresh = rollBuyerState(state.unlockedTiers);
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
    const fresh = rollBuyerState(state.unlockedTiers);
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
    const craving = rollCustomerCraving(state.unlockedTiers);
    entry.cravingId = craving ? craving.id : null;
    needsSave = true;
  }
  currentCraving = entry.cravingId ? (MUTATIONS.find(m => m.id === entry.cravingId) || null) : null;
  if (needsSave) saveState();
}

function onBattleComplete(result) {
  lastBattleOutcome = result;
  const entry = getRackEntry(result.playerWeapon.uid);
  const wager = result.wager || 0;

  if (result.outcome === "FORFEIT") {
    if (wager > 0) {
      state.coins = Math.max(0, state.coins - wager);
    }
    saveState();
    renderHUD();
    renderRack();
    renderBattleScreen();
    return;
  }

  if (result.outcome === "WIN") {
    // Wager is not deducted upfront, so a win awards pure profit (totalReward)
    state.coins += result.totalReward;
    state.totalEarned += result.totalReward;
    state.battlesWon++;
    if (result.isUnderdog) {
      state.underdogWins++;
      if (result.matchup.winChance < state.biggestUpsetOdds) {
        state.biggestUpsetOdds = result.matchup.winChance;
      }
    }
    if (entry) {
      entry.wins = (entry.wins || 0) + 1;
      if (result.isUnderdog && result.matchup.winChance < (entry.bestUpsetOdds || 100)) {
        entry.bestUpsetOdds = result.matchup.winChance;
      }
      if (entry.wins > state.bestStreak) state.bestStreak = entry.wins;
      // Winning a battle naturally attracts a fresh set of buyers
      const fresh = rollBuyerState(state.unlockedTiers);
      entry.buyerIds = fresh.buyerIds;
      entry.buyerIndex = fresh.buyerIndex;
      entry.buyerJitters = fresh.buyerJitters;
      entry.cravingId = fresh.cravingId;
      const updated = hydrateRackWeapon(entry);
      recordHallOfFame(updated, "ACTIVE", 0);
    }
  } else if (result.outcome === "SHIELD_SAVE") {
    if (wager > 0) state.coins = Math.max(0, state.coins - wager);
    state.battlesLost++;
    if (entry) entry.insured = false;
  } else {
    if (wager > 0) state.coins = Math.max(0, state.coins - wager);
    state.battlesLost++;
    if (entry && entry.wins >= 1) {
      const fallen = hydrateRackWeapon(entry);
      recordHallOfFame(fallen, "SHATTERED", 0);
    }
    removeRackWeapon(result.playerWeapon.uid);
  }

  activeRivals = BattleSystem.generateRivals(getMaxUnlockedTier());
  saveState();
  renderHUD();
  renderSlots();
  renderRack();
  renderBattleScreen();
}

function openWeaponModal(weapon, opts) {
  clearToast();
  const options = opts || { isNew: true, startOnSell: false };
  currentWeapon = weapon;
  const isNew = options.isNew !== false;
  let isNewStar = false;

  if (isNew) {
    if (weapon.craftCost > 0) {
      state.coins = Math.max(0, state.coins - weapon.craftCost);
    }
    const uid = "w_" + Date.now() + "_" + Math.floor(Math.random() * 100000);
    weapon.uid = uid;
    weapon.wins = 0;
    weapon.insured = false;
    weapon.bestUpsetOdds = 100;
    weapon.battleType = BattleSystem.getWeaponBattleType(weapon);
    const freshBuyers = rollBuyerState(state.unlockedTiers, state.shopCravingId);
    state.rack.push({
      uid: uid,
      items: weapon.items.slice(),
      mutationId: weapon.mutation ? weapon.mutation.id : null,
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
    } else if (!options.skipForgeSfx) {
      SFX.forge();
    }
    if (!state.craftedCombos) state.craftedCombos = {};
    state.craftedCombos[comboHistoryKey(weapon.items[0], weapon.items[1], weapon.mutation ? weapon.mutation.id : null)] = true;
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

  const mutBadge = document.getElementById("mMutBadge");
  if (weapon.mutation) {
    mutBadge.style.display = "inline-block";
    mutBadge.textContent = weapon.mutation.name.toUpperCase();
    mutBadge.style.background = weapon.mutation.color;
    mutBadge.style.color = "#120d1d";
  } else {
    mutBadge.style.display = "none";
  }

  const titleEl = document.getElementById("mWeaponName");
  titleEl.textContent = weapon.name;
  titleEl.style.color = rarity.color;
  document.getElementById("mWeaponCombo").textContent = weapon.itemNames.join(" + ") + (weapon.craftCost > 0 ? "  (Fee: " + weapon.craftCost + ")" : "  (FREE)");
  document.getElementById("mWeaponDesc").textContent = weapon.desc;

  document.getElementById("mEffNum").textContent = weapon.eff + "/100";
  document.getElementById("mSillyNum").textContent = weapon.silly + "/100";
  document.getElementById("mEffBar").style.width = Math.min(100, weapon.eff) + "%";
  document.getElementById("mSillyBar").style.width = Math.min(100, weapon.silly) + "%";
  document.getElementById("mMotionTag").textContent = weapon.motion.toUpperCase();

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
    if (typeof Music !== "undefined" && Music.playStinger) Music.playStinger("shop", -6);
    showBuyer();
  } else {
    document.getElementById("phaseTest").style.display = "block";
    document.getElementById("phaseSell").style.display = "none";
  }
}

function calcOffer(customer, weapon, craving, jitterOverride) {
  let mult = customer.calcMult(weapon);
  const streak = BattleSystem.getStreakChallenge(weapon.wins || 0);
  mult *= streak.resaleMult;
  const sat = getMarketSaturation(weapon);
  mult *= sat.mult;
  if (weapon.dummyStamp) mult *= 1.05;
  const cravingMatch = !!(craving && weapon.mutation && weapon.mutation.id === craving.id);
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
document.getElementById("slot0").addEventListener("click", () => {
  if (slots[0]) {
    if (SFX.unslot) SFX.unslot(); else SFX.tap();
    slots[0] = null;
    renderSlots();
    renderItemGrid();
  }
});
document.getElementById("slot1").addEventListener("click", () => {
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
  const pool = state.unlocked.slice();
  if (pool.length < 2) return;
  const a = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
  const b = pool[Math.floor(Math.random() * pool.length)];
  slots = [a, b];
  renderSlots([0, 1]);
  renderItemGrid();
});

document.getElementById("forgeBtn").addEventListener("click", () => {
  if (isForging || !slots[0] || !slots[1]) return;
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
  activeRivals = BattleSystem.generateRivals(getMaxUnlockedTier());
  saveState();
  renderHUD();
  renderBattleScreen();
  showToast("Scouted 4 new arena rivals!");
});

document.getElementById("strikeBtn").addEventListener("click", () => BattleSystem.triggerStrike());
document.getElementById("battleCanvas").addEventListener("click", () => BattleSystem.triggerStrike());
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
});
document.getElementById("bDoneBtn").addEventListener("click", () => {
  if (SFX.close) SFX.close(); else SFX.tap();
  BattleSystem.stopBattle();
  if (typeof Music !== "undefined" && Music.setState) Music.setState("forge");
  document.getElementById("battleModal").classList.remove("open");
  syncModalBodyClass();
  renderBattleScreen();
});
document.getElementById("bSellAfterWinBtn").addEventListener("click", () => {
  SFX.tap();
  BattleSystem.stopBattle();
  if (typeof Music !== "undefined" && Music.setState) Music.setState("forge");
  document.getElementById("battleModal").classList.remove("open");
  syncModalBodyClass();
  const uid = lastBattleOutcome && lastBattleOutcome.playerWeapon ? lastBattleOutcome.playerWeapon.uid : null;
  const w = getRackWeaponByUid(uid);
  if (w) {
    openWeaponModal(w, { isNew: false, startOnSell: true });
  }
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

document.getElementById("goShopBtn").addEventListener("click", () => {
  SFX.tap();
  document.getElementById("phaseTest").style.display = "none";
  document.getElementById("phaseSell").style.display = "block";
  if (typeof Music !== "undefined" && Music.playStinger) Music.playStinger("shop", -6);
  showBuyer();
});

document.getElementById("backToTestBtn").addEventListener("click", () => {
  SFX.tap();
  document.getElementById("phaseSell").style.display = "none";
  document.getElementById("phaseTest").style.display = "block";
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
  const nextCraving = rollCustomerCraving(state.unlockedTiers);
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
  const isHDVisual = isHD || (FusionRenderer.hasHDVisual && FusionRenderer.hasHDVisual(weapon.key));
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
  imgEl.src = isHDVisual ? FusionRenderer.getHDArtURL(weapon.key) : FusionRenderer.getWeaponSnapshotURL(weapon);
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
  localStorage.removeItem(SAVE_KEY_V2);
  state = defaultState();
  const scReset = rollCustomerCraving(state.unlockedTiers);
  state.shopCravingId = scReset ? scReset.id : null;
  saveState();
  slots = [null, null];
  selectedMutationId = null;
  selectedFighterUid = null;
  activeRivals = BattleSystem.generateRivals(1);
  invTierFilter = 0;
  shopTierTab = 1;
  dexTierFilter = 0;
  dexSearchQuery = "";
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
  showToast("Save data reset!");
});

// Keyboard accessibility: Escape closes top-most dismissable modal; Enter/Space activates role="button" controls
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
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
DummyArena.init("dummyCanvas");
activeRivals = BattleSystem.generateRivals(getMaxUnlockedTier());
if (typeof Music !== "undefined" && Music.init) Music.init();
syncSettingsUI();
renderHUD();
renderSlots();
renderInvFilters();
renderItemGrid();

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
