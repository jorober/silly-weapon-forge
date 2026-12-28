/* ============================================================================
   SILLY WEAPON FORGE v4 - MULTI-SLOT SAVE MANAGER & v3 AUTO-MIGRATION
   ============================================================================ */

const SaveManager = (() => {
  const INDEX_KEY = "swf_slots_index_v1";
  const SLOT_PREFIX = "swf_slot_";
  const LEGACY_ARCHIVE_KEY = "swf_legacy_archive_v1";
  const LEGACY_KEY_V2 = "silly_weapon_forge_v2";
  const LEGACY_KEY_V1 = "silly_weapon_forge_v1";
  const SLOT_IDS = ["slot1", "slot2", "slot3"];

  let activeSlotId = null;
  let indexData = null;

  function getBuildMeta() {
    if (typeof window !== "undefined" && window.__SWF_BUILD__) {
      return window.__SWF_BUILD__;
    }
    return { version: "v4-dev", schemaVersion: 4, minCompatSchema: 1 };
  }

  function safeGetItem(key) {
    try {
      return localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function pruneBackups() {
    try {
      for (let i = 0; i < SLOT_IDS.length; i++) {
        localStorage.removeItem(SLOT_PREFIX + SLOT_IDS[i] + "_bak");
      }
    } catch (_) {}
  }

  function safeSetItem(key, val) {
    try {
      localStorage.setItem(key, val);
      return { ok: true };
    } catch (err) {
      // Retry once after clearing rolling backups
      try {
        pruneBackups();
        localStorage.setItem(key, val);
        return { ok: true, pruned: true };
      } catch (err2) {
        return { ok: false, error: "quota" };
      }
    }
  }

  function safeRemoveItem(key) {
    try {
      localStorage.removeItem(key);
    } catch (_) {}
  }

  function emptyIndex() {
    return {
      indexVersion: 1,
      maxSlots: 3,
      lastPlayedSlotId: null,
      slots: { slot1: null, slot2: null, slot3: null }
    };
  }

  function computeRank(stateObj) {
    const n = (stateObj && Array.isArray(stateObj.discoveredStars)) ? stateObj.discoveredStars.length : 0;
    const tiers = (stateObj && Array.isArray(stateObj.unlockedTiers) && stateObj.unlockedTiers.length) ? stateObj.unlockedTiers : [1];
    const maxT = Math.max.apply(null, tiers);
    if (n >= 60 && maxT >= 5) return "RANK 8: COSMIC GOOFSMITH";
    if (n >= 42 && maxT >= 5) return "RANK 7: CHAOS ARCHITECT";
    if (n >= 28 && maxT >= 4) return "RANK 6: MAD INVENTOR";
    if (n >= 18 && maxT >= 3) return "RANK 5: MASTER OF SILLY";
    if (n >= 11 && maxT >= 3) return "RANK 4: ARCADE TINKERER";
    if (n >= 5 && maxT >= 2) return "RANK 3: BACKYARD WIZARD";
    if (n >= 2) return "RANK 2: TAPE APPRENTICE";
    return "RANK 1: JUNK TINKERER";
  }

  function buildSummary(slotId, name, stateObj, existingMeta) {
    const tiers = (stateObj && Array.isArray(stateObj.unlockedTiers) && stateObj.unlockedTiers.length) ? stateObj.unlockedTiers : [1];
    const maxT = Math.max.apply(null, tiers);
    return {
      id: slotId,
      name: name || (existingMeta && existingMeta.name) || ("Slot " + slotId.replace("slot", "")),
      rank: computeRank(stateObj),
      coins: typeof stateObj.coins === "number" ? stateObj.coins : 0,
      maxTier: maxT,
      starsFound: Array.isArray(stateObj.discoveredStars) ? stateObj.discoveredStars.length : 0,
      battlesWon: typeof stateObj.battlesWon === "number" ? stateObj.battlesWon : 0,
      updatedAt: Date.now(),
      importedFromV3: !!(existingMeta && existingMeta.importedFromV3),
      incompatible: false
    };
  }

  function normalizeState(raw, defaultStateFn) {
    const base = defaultStateFn();
    const parsed = (raw && typeof raw === "object") ? raw : {};
    const merged = Object.assign({}, base, parsed);

    if (!Array.isArray(merged.unlockedTiers) || merged.unlockedTiers.indexOf(1) === -1) {
      merged.unlockedTiers = [1];
    }
    if (!Array.isArray(merged.unlocked)) merged.unlocked = [];
    if (!Array.isArray(merged.discoveredStars)) merged.discoveredStars = [];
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
    if (!merged.soldBaseCounts || typeof merged.soldBaseCounts !== "object" || Array.isArray(merged.soldBaseCounts)) {
      merged.soldBaseCounts = {};
    }
    if (typeof merged.parryCharges !== "number" || merged.parryCharges < 0) merged.parryCharges = 3;
    if (typeof merged.counterCharges !== "number" || merged.counterCharges < 0) merged.counterCharges = 2;
    if (typeof merged.wagerMode !== "string") merged.wagerMode = "low";
    if (!merged.discoveredMatchups || typeof merged.discoveredMatchups !== "object" || Array.isArray(merged.discoveredMatchups)) {
      merged.discoveredMatchups = {};
    }
    if (!merged.craftedCombos || typeof merged.craftedCombos !== "object" || Array.isArray(merged.craftedCombos)) {
      merged.craftedCombos = {};
      merged.discoveredStars.forEach(k => { merged.craftedCombos[k] = true; });
      merged.rack.forEach(e => {
        if (e && e.kind !== "fused" && Array.isArray(e.items) && e.items.length >= 2) {
          const ck = pairKey(e.items[0], e.items[1]) + (e.mutationId ? "@" + e.mutationId : "");
          merged.craftedCombos[ck] = true;
        }
      });
      merged.hallOfFame.forEach(h => {
        if (h && h.kind !== "fused" && Array.isArray(h.items) && h.items.length >= 2) {
          const ck = pairKey(h.items[0], h.items[1]) + (h.mutationId ? "@" + h.mutationId : "");
          merged.craftedCombos[ck] = true;
        }
      });
    }
    // Guarantee all free starters remain unlocked
    if (typeof ITEMS !== "undefined") {
      ITEMS.filter(i => i.cost === 0).forEach(i => {
        if (merged.unlocked.indexOf(i.id) === -1) merged.unlocked.push(i.id);
      });
    }
    // Milestone 5B backfills: Boss Gateways, Unlocked Mutations, pendingBattle, mutationCharges
    const maxTierNow = Math.max.apply(null, merged.unlockedTiers.length ? merged.unlockedTiers : [1]);
    if (!Array.isArray(merged.defeatedTierBosses)) {
      merged.defeatedTierBosses = merged.unlockedTiers.filter(t => t > 1);
    }
    if (!parsed.tierLadderProgress || typeof parsed.tierLadderProgress !== "object" || Array.isArray(parsed.tierLadderProgress)) {
      merged.tierLadderProgress = {};
      merged.unlockedTiers.forEach(t => {
        merged.tierLadderProgress[String(t)] = merged.unlockedTiers.indexOf(t + 1) !== -1 ? 4 : 0;
      });
    }
    if (typeof merged.rookieFarmStreak !== "number" || merged.rookieFarmStreak < 0) {
      merged.rookieFarmStreak = 0;
    }
    if (typeof merged.tierLadderProgress[String(maxTierNow)] !== "number") {
      merged.tierLadderProgress[String(maxTierNow)] = 0;
    }
    if (!Array.isArray(merged.unlockedMutations)) {
      merged.unlockedMutations = ["fizzy"];
      if (typeof MUTATIONS !== "undefined") {
        MUTATIONS.forEach(m => {
          if (m.tier <= maxTierNow && merged.unlockedMutations.indexOf(m.id) === -1) {
            merged.unlockedMutations.push(m.id);
          }
        });
      }
    } else if (merged.unlockedMutations.indexOf("fizzy") === -1) {
      merged.unlockedMutations.push("fizzy");
    }
    if (typeof merged.pendingBattle === "undefined") {
      merged.pendingBattle = null;
    }
    if (typeof merged.biggestUpsetLabel !== "string") {
      merged.biggestUpsetLabel = (typeof merged.biggestUpsetOdds === "number" && merged.biggestUpsetOdds < 40) ? "UNDERDOG UPSET!" : "";
    }
    if (typeof getMutation === "function") {
      merged.rack.forEach(e => {
        if (e && e.mutationId) {
          const mut = getMutation(e.mutationId);
          if (mut && typeof e.mutationCharges !== "number") {
            e.mutationCharges = mut.maxCharges || 1;
            e.mutationMaxCharges = mut.maxCharges || 1;
          }
        }
      });
    }
    if (typeof merged.shopCravingId === "undefined" && typeof rollCustomerCraving === "function") {
      const sc = rollCustomerCraving(merged.unlockedMutations);
      merged.shopCravingId = sc ? sc.id : null;
    }
    // Milestone 5C backfills: Blunders, Easter Eggs, Swappable Dummies, Fusion counter
    if (!Array.isArray(merged.discoveredBlunders)) merged.discoveredBlunders = [];
    if (!Array.isArray(merged.discoveredEasterEggs)) merged.discoveredEasterEggs = [];
    if (!Array.isArray(merged.unlockedDummies)) merged.unlockedDummies = ["straw"];
    if (merged.unlockedDummies.indexOf("straw") === -1) merged.unlockedDummies.unshift("straw");
    if (typeof merged.equippedDummy !== "string" || merged.unlockedDummies.indexOf(merged.equippedDummy) === -1) {
      merged.equippedDummy = "straw";
    }
    if (typeof merged.fusedCount !== "number") merged.fusedCount = 0;
    return merged;
  }

  function migrateV1ToV2(v1Raw, defaultStateFn) {
    const migrated = defaultStateFn();
    migrated.coins = typeof v1Raw.coins === "number" ? v1Raw.coins : 25;
    migrated.craftedCount = v1Raw.craftedCount || 0;
    migrated.soldCount = v1Raw.soldCount || 0;
    migrated.bestSale = v1Raw.bestSale || 0;
    migrated.totalEarned = Math.max(migrated.coins, migrated.bestSale, migrated.soldCount * 20);
    if (Array.isArray(v1Raw.unlocked)) {
      v1Raw.unlocked.forEach(id => {
        const item = ITEMS.find(x => x.id === id);
        if (item) {
          if (migrated.unlocked.indexOf(id) === -1) migrated.unlocked.push(id);
          if (migrated.unlockedTiers.indexOf(item.tier) === -1) migrated.unlockedTiers.push(item.tier);
        }
      });
    }
    if (Array.isArray(v1Raw.discoveredStars)) {
      v1Raw.discoveredStars.forEach(key => {
        if (STAR_RECIPES[key] && migrated.discoveredStars.indexOf(key) === -1) {
          migrated.discoveredStars.push(key);
        }
      });
    }
    return migrated;
  }

  function writeIndex() {
    if (!indexData) indexData = emptyIndex();
    return safeSetItem(INDEX_KEY, JSON.stringify(indexData));
  }

  function init(defaultStateFn) {
    const rawIdx = safeGetItem(INDEX_KEY);
    if (rawIdx) {
      try {
        const parsed = JSON.parse(rawIdx);
        if (parsed && typeof parsed === "object" && parsed.slots) {
          indexData = Object.assign(emptyIndex(), parsed);
          indexData.slots = Object.assign({ slot1: null, slot2: null, slot3: null }, parsed.slots);
          return indexData;
        }
      } catch (_) {}
    }

    // First v4 boot: check legacy single-slot saves (v2/v3 first, then v1)
    indexData = emptyIndex();
    const rawV2 = safeGetItem(LEGACY_KEY_V2);
    const rawV1 = !rawV2 ? safeGetItem(LEGACY_KEY_V1) : null;
    const rawLegacy = rawV2 || rawV1;

    if (rawLegacy) {
      try {
        // Keep a rolling backup and leave legacy keys untouched!
        safeSetItem(SLOT_PREFIX + "slot1_bak", rawLegacy);
        const parsedLegacy = JSON.parse(rawLegacy);
        const stateObj = rawV2
          ? normalizeState(parsedLegacy, defaultStateFn)
          : normalizeState(migrateV1ToV2(parsedLegacy, defaultStateFn), defaultStateFn);
        const meta = getBuildMeta();
        const env = {
          schemaVersion: meta.schemaVersion || 4,
          buildVersion: meta.version || "v4-dev",
          savedAt: Date.now(),
          data: stateObj
        };
        const res = safeSetItem(SLOT_PREFIX + "slot1", JSON.stringify(env));
        if (res.ok) {
          indexData.slots.slot1 = buildSummary("slot1", "Slot 1", stateObj, { importedFromV3: true });
          indexData.lastPlayedSlotId = "slot1";
        }
      } catch (_) {}
    }

    writeIndex();
    return indexData;
  }

  function getIndex() {
    if (!indexData) indexData = emptyIndex();
    return indexData;
  }

  function getActiveSlotId() {
    return activeSlotId;
  }

  function getSlotIds() {
    return SLOT_IDS.slice();
  }

  function loadSlot(slotId, defaultStateFn) {
    if (SLOT_IDS.indexOf(slotId) === -1) return { ok: false, error: "invalid_slot" };
    const key = SLOT_PREFIX + slotId;
    const raw = safeGetItem(key) || safeGetItem(key + "_bak");
    if (!raw) return { ok: false, error: "empty" };

    let env;
    try {
      env = JSON.parse(raw);
    } catch (_) {
      const rawBak = safeGetItem(key + "_bak");
      if (rawBak && rawBak !== raw) {
        try { env = JSON.parse(rawBak); } catch (_2) { return { ok: false, error: "corrupt" }; }
      } else {
        return { ok: false, error: "corrupt" };
      }
    }

    const meta = getBuildMeta();
    const minCompat = typeof meta.minCompatSchema === "number" ? meta.minCompatSchema : 1;
    const envSchema = (env && typeof env.schemaVersion === "number") ? env.schemaVersion : 2;
    if (envSchema < minCompat) {
      safeSetItem(LEGACY_ARCHIVE_KEY, raw);
      if (indexData && indexData.slots[slotId]) {
        indexData.slots[slotId].incompatible = true;
        writeIndex();
      }
      return { ok: false, incompatible: true, envSchema: envSchema, rawBackup: raw };
    }

    const payload = (env && env.data && typeof env.data === "object") ? env.data : env;
    const stateObj = normalizeState(payload, defaultStateFn);
    activeSlotId = slotId;
    if (!indexData) indexData = emptyIndex();
    indexData.lastPlayedSlotId = slotId;
    indexData.slots[slotId] = buildSummary(slotId, indexData.slots[slotId] ? indexData.slots[slotId].name : null, stateObj, indexData.slots[slotId]);
    writeIndex();
    return { ok: true, state: stateObj, slotId: slotId, meta: indexData.slots[slotId] };
  }

  function saveSlot(slotId, stateObj) {
    const target = slotId || activeSlotId;
    if (!target || SLOT_IDS.indexOf(target) === -1 || !stateObj) return { ok: false, error: "no_slot" };
    const key = SLOT_PREFIX + target;
    const prevRaw = safeGetItem(key);
    if (prevRaw) {
      // Keep single-step rolling backup best-effort
      try { localStorage.setItem(key + "_bak", prevRaw); } catch (_) {}
    }
    const meta = getBuildMeta();
    const env = {
      schemaVersion: meta.schemaVersion || 4,
      buildVersion: meta.version || "v4-dev",
      savedAt: Date.now(),
      data: stateObj
    };
    const res = safeSetItem(key, JSON.stringify(env));
    if (!res.ok) return res;
    if (!indexData) indexData = emptyIndex();
    const existing = indexData.slots[target];
    indexData.slots[target] = buildSummary(target, existing ? existing.name : null, stateObj, existing);
    indexData.lastPlayedSlotId = target;
    writeIndex();
    return { ok: true };
  }

  function createSlot(slotId, stateObj, customName) {
    if (SLOT_IDS.indexOf(slotId) === -1) return { ok: false, error: "invalid_slot" };
    activeSlotId = slotId;
    if (!indexData) indexData = emptyIndex();
    const name = customName || ("Slot " + slotId.replace("slot", ""));
    indexData.slots[slotId] = buildSummary(slotId, name, stateObj, { importedFromV3: false });
    return saveSlot(slotId, stateObj);
  }

  function overwriteSlot(slotId, stateObj, customName) {
    return createSlot(slotId, stateObj, customName);
  }

  function deleteSlot(slotId) {
    if (SLOT_IDS.indexOf(slotId) === -1) return;
    safeRemoveItem(SLOT_PREFIX + slotId);
    safeRemoveItem(SLOT_PREFIX + slotId + "_bak");
    if (!indexData) indexData = emptyIndex();
    indexData.slots[slotId] = null;
    if (activeSlotId === slotId) activeSlotId = null;
    if (indexData.lastPlayedSlotId === slotId) {
      let fallback = null;
      let latest = -1;
      for (let i = 0; i < SLOT_IDS.length; i++) {
        const s = indexData.slots[SLOT_IDS[i]];
        if (s && (s.updatedAt || 0) > latest) {
          latest = s.updatedAt || 0;
          fallback = SLOT_IDS[i];
        }
      }
      indexData.lastPlayedSlotId = fallback;
    }
    writeIndex();
  }

  function exportSlotJSON(slotId) {
    if (SLOT_IDS.indexOf(slotId) === -1) return null;
    return safeGetItem(SLOT_PREFIX + slotId) || safeGetItem(LEGACY_ARCHIVE_KEY);
  }

  return {
    INDEX_KEY: INDEX_KEY,
    SLOT_PREFIX: SLOT_PREFIX,
    LEGACY_KEY_V2: LEGACY_KEY_V2,
    LEGACY_KEY_V1: LEGACY_KEY_V1,
    init: init,
    getIndex: getIndex,
    getActiveSlotId: getActiveSlotId,
    getSlotIds: getSlotIds,
    loadSlot: loadSlot,
    saveSlot: saveSlot,
    createSlot: createSlot,
    overwriteSlot: overwriteSlot,
    deleteSlot: deleteSlot,
    exportSlotJSON: exportSlotJSON
  };
})();
