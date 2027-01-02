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
  const V5_BACKUP_SUFFIX = "_v5_bak";
  const V5_TO_V6_TIER_MAP = { 1: 1, 2: 5, 3: 10, 4: 15, 5: 20 };
  const V5_STARTER_IDS = ["cushion", "nunchucks", "hairbobble", "ducttape", "banana"];
  const V6_NEW_FREE_STARTER_REFUNDS = { sponge: 25, torch: 22, battery: 26 };
  const V6_BOOSTER_IDS = ["guitaramp", "carturbo", "nitrokit"];
  const TIER_STAGE_COUNTS = [3, 3, 5, 9, 10, 11, 11, 11, 11, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12];
  const migrationHooks = [];

  function getTierStageCount(tier) {
    const raw = (typeof tier === "number" && !isNaN(tier)) ? Math.floor(tier) : 0;
    const t = Math.max(0, Math.min(20, raw));
    if (typeof BattleSystem !== "undefined" && BattleSystem && typeof BattleSystem.getStageCountForTier === "function") {
      return BattleSystem.getStageCountForTier(t);
    }
    return TIER_STAGE_COUNTS[t] || 3;
  }

  let activeSlotId = null;
  let indexData = null;

  function getBuildMeta() {
    if (typeof window !== "undefined" && window.__SWF_BUILD__) {
      return window.__SWF_BUILD__;
    }
    return { version: "v6-dev", schemaVersion: 6, minCompatSchema: 1 };
  }

  function safeGetItem(key) {
    try {
      return localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function pruneBackups() {
    // Only clear routine rolling _bak keys so pre-v6 _v5_bak archives survive quota pressure.
    try {
      for (let i = 0; i < SLOT_IDS.length; i++) {
        localStorage.removeItem(SLOT_PREFIX + SLOT_IDS[i] + "_bak");
      }
    } catch (_) {}
  }

  function createV5Backup(slotId, rawOverride) {
    if (SLOT_IDS.indexOf(slotId) === -1) return { ok: false, error: "invalid_slot" };
    const bakKey = SLOT_PREFIX + slotId + V5_BACKUP_SUFFIX;
    // Never overwrite an already preserved pre-v6 snapshot
    if (safeGetItem(bakKey)) return { ok: true, alreadyExists: true };
    const raw = (typeof rawOverride === "string" && rawOverride.length)
      ? rawOverride
      : (safeGetItem(SLOT_PREFIX + slotId) || safeGetItem(SLOT_PREFIX + slotId + "_bak"));
    if (!raw) return { ok: false, error: "empty" };
    return safeSetItem(bakKey, raw);
  }

  function hasV5Backup(slotId) {
    if (SLOT_IDS.indexOf(slotId) === -1) return false;
    return !!safeGetItem(SLOT_PREFIX + slotId + V5_BACKUP_SUFFIX);
  }

  function getV5BackupJSON(slotId) {
    if (SLOT_IDS.indexOf(slotId) === -1) return null;
    return safeGetItem(SLOT_PREFIX + slotId + V5_BACKUP_SUFFIX);
  }

  function registerMigrationHook(fn) {
    if (typeof fn === "function" && migrationHooks.indexOf(fn) === -1) {
      migrationHooks.push(fn);
    }
  }

  function normalizeV6Fields(merged, parsed) {
    const src = (parsed && typeof parsed === "object") ? parsed : {};
    const tiers = Array.isArray(merged.unlockedTiers) && merged.unlockedTiers.length ? merged.unlockedTiers : [0];
    const maxT = Math.max(0, Math.max.apply(null, tiers));

    if (typeof merged.selectedArenaTier !== "number" || isNaN(merged.selectedArenaTier) || merged.selectedArenaTier < 0 || merged.selectedArenaTier > maxT) {
      merged.selectedArenaTier = maxT;
    }
    if (!merged.tierProgress || typeof merged.tierProgress !== "object" || Array.isArray(merged.tierProgress)) {
      merged.tierProgress = {};
    }
    if (!merged.tierLadderProgress || typeof merged.tierLadderProgress !== "object" || Array.isArray(merged.tierLadderProgress)) {
      merged.tierLadderProgress = {};
    }
    if (!merged.tierRivals || typeof merged.tierRivals !== "object" || Array.isArray(merged.tierRivals)) {
      merged.tierRivals = {};
    }

    // Clamp & reconcile stage progress and persisted rival arrays across expanded stage curve (T0..T20)
    for (let t = 0; t <= 20; t++) {
      const k = String(t);
      const sc = getTierStageCount(t);
      const hasTp = merged.tierProgress[k] && typeof merged.tierProgress[k] === "object" && !Array.isArray(merged.tierProgress[k]);
      const hasLdr = typeof merged.tierLadderProgress[k] === "number" && !isNaN(merged.tierLadderProgress[k]);
      const nextTierUnlocked = Array.isArray(merged.unlockedTiers) && merged.unlockedTiers.indexOf(t + 1) !== -1;
      const bossRecorded = Array.isArray(merged.defeatedTierBosses) && merged.defeatedTierBosses.indexOf(t + 1) !== -1;
      if (hasTp || hasLdr || t <= maxT) {
        const tp = hasTp ? merged.tierProgress[k] : {};
        const rawLdr = hasLdr ? Math.floor(merged.tierLadderProgress[k]) : 0;
        const rawCr = typeof tp.clearedRungs === "number" && !isNaN(tp.clearedRungs) ? Math.floor(tp.clearedRungs) : rawLdr;
        const hasExplicitBossFlag = typeof tp.bossDefeated === "boolean";
        const conquered = hasExplicitBossFlag
          ? (tp.bossDefeated || nextTierUnlocked || bossRecorded)
          : (nextTierUnlocked || bossRecorded || rawCr >= sc || rawLdr >= sc);
        const clampedCr = conquered ? sc : Math.max(0, Math.min(sc - 1, Math.max(rawCr, rawLdr)));
        merged.tierProgress[k] = {
          clearedRungs: clampedCr,
          rookieCleared: clampedCr >= 1 || !!tp.rookieCleared,
          contenderCleared: clampedCr >= 2 || !!tp.contenderCleared,
          bossDefeated: conquered,
          supplyDropClaimed: typeof tp.supplyDropClaimed === "boolean" ? tp.supplyDropClaimed : conquered
        };
        merged.tierLadderProgress[k] = clampedCr;
      }
      if (Object.prototype.hasOwnProperty.call(merged.tierRivals, k)) {
        const list = merged.tierRivals[k];
        if (!Array.isArray(list) || list.length !== sc || !list[sc - 1] || !list[sc - 1].isGateBoss) {
          delete merged.tierRivals[k];
        } else {
          for (let si = 0; si < list.length; si++) {
            if (list[si] && typeof list[si] === "object") {
              list[si].ladderStage = si;
              list[si].ladderTier = t;
            }
          }
        }
      }
    }
    if (merged.pendingBattle && merged.pendingBattle.rival && typeof merged.pendingBattle.rival === "object") {
      const pbTier = Math.max(1, Math.min(20, Math.floor(merged.pendingBattle.rival.ladderTier || merged.pendingBattle.rival.tierCap || 1)));
      const pbSc = getTierStageCount(pbTier);
      if (typeof merged.pendingBattle.rival.ladderStage === "number") {
        merged.pendingBattle.rival.ladderStage = Math.max(0, Math.min(pbSc - 1, Math.floor(merged.pendingBattle.rival.ladderStage)));
      }
    }
    if (typeof merged.fusionUnlocked !== "boolean") {
      merged.fusionUnlocked = false;
    }
    if (typeof merged.braceCharges !== "number" || merged.braceCharges < 0) {
      merged.braceCharges = 3;
    }
    if (!merged.boosterStock || typeof merged.boosterStock !== "object" || Array.isArray(merged.boosterStock)) {
      merged.boosterStock = {};
    }
    for (let i = 0; i < V6_BOOSTER_IDS.length; i++) {
      const bid = V6_BOOSTER_IDS[i];
      const curStock = merged.boosterStock[bid];
      merged.boosterStock[bid] = (typeof curStock === "number" && curStock >= 0) ? Math.min(3, Math.floor(curStock)) : 0;
    }
    if (!merged.opponentDex || typeof merged.opponentDex !== "object" || Array.isArray(merged.opponentDex)) {
      merged.opponentDex = {};
    }
    if (typeof AvatarComposer !== "undefined" && AvatarComposer && typeof AvatarComposer.normalizeConfig === "function") {
      merged.avatarConfig = AvatarComposer.normalizeConfig(src.avatarConfig || merged.avatarConfig);
    } else if (!merged.avatarConfig || typeof merged.avatarConfig !== "object" || Array.isArray(merged.avatarConfig)) {
      merged.avatarConfig = {
        heroId: "hero_01",
        skinId: null,
        aura: null
      };
    }
    if (!Array.isArray(merged.ownedCosmetics)) {
      merged.ownedCosmetics = [];
    }
    // Migrate legacy v6 modular cosmetics -> cohesive skins + one-time full coin refund for retired items
    const LEGACY_TO_SKIN = (typeof AvatarComposer !== "undefined" && AvatarComposer && AvatarComposer.LEGACY_COSMETIC_TO_SKIN)
      ? AvatarComposer.LEGACY_COSMETIC_TO_SKIN
      : {
          out_duct_jacket: "skin_ducttape",
          out_pirate_coat: "skin_pirate",
          hat_tricorne: "skin_pirate",
          hat_knight_plume: "skin_knight",
          out_ninja_gi: "skin_ninja",
          out_hazmat_coat: "skin_hazmat",
          hat_wizard_star: "skin_wizard",
          hat_cardboard_crown: "skin_principal",
          hat_chef_toque: "skin_chef",
          hat_arcade_phones: "skin_dj",
          hat_tesla_crown: "skin_tesla",
          set_golden_monarch: "skin_monarch"
        };
    const RETIRED_COSMETIC_REFUNDS = {
      eye_googly: 120,
      eye_pixel: 340,
      eye_pool_goggles: 620,
      eye_monocle: 1180,
      eye_cyber_visor: 2150,
      hat_bucket: 280,
      out_battle_sweater: 480
    };
    if (merged.ownedCosmetics.length > 0) {
      const nextOwned = [];
      let refundCoins = 0;
      for (let ci = 0; ci < merged.ownedCosmetics.length; ci++) {
        const cid = merged.ownedCosmetics[ci];
        if (!cid || typeof cid !== "string") continue;
        if (Object.prototype.hasOwnProperty.call(LEGACY_TO_SKIN, cid)) {
          const mapped = LEGACY_TO_SKIN[cid];
          if (nextOwned.indexOf(mapped) === -1) nextOwned.push(mapped);
        } else if (Object.prototype.hasOwnProperty.call(RETIRED_COSMETIC_REFUNDS, cid)) {
          if (!merged.legacyCosmeticRefunded) {
            refundCoins += RETIRED_COSMETIC_REFUNDS[cid];
          }
        } else {
          if (nextOwned.indexOf(cid) === -1) nextOwned.push(cid);
        }
      }
      merged.ownedCosmetics = nextOwned;
      if (refundCoins > 0 && !merged.legacyCosmeticRefunded) {
        merged.coins = (typeof merged.coins === "number" ? merged.coins : 0) + refundCoins;
        merged.legacyCosmeticRefunded = true;
      }
    }
    if (!merged.upsellCounters || typeof merged.upsellCounters !== "object" || Array.isArray(merged.upsellCounters)) {
      merged.upsellCounters = {};
    }
    if (Array.isArray(merged.rack)) {
      for (let r = 0; r < merged.rack.length; r++) {
        const w = merged.rack[r];
        if (!w || typeof w !== "object") continue;
        if (typeof w.bonusTrait !== "string") {
          w.bonusTrait = null;
        }
        if (typeof w.paidCraftCost !== "number" || w.paidCraftCost < 0) {
          let inferred = (typeof w.craftCost === "number" && w.craftCost > 0) ? Math.floor(w.craftCost) : 0;
          if (inferred <= 0) {
            try {
              if (w.kind === "fused" && Array.isArray(w.parents) && w.parents.length === 2 && typeof hydrateWeaponSpec === "function") {
                const hw = hydrateWeaponSpec(w);
                if (hw && typeof hw.paidCraftCost === "number") inferred = hw.paidCraftCost;
              } else if (Array.isArray(w.items) && w.items.length >= 2 && typeof craftWeapon === "function") {
                const cw = craftWeapon(w.items[0], w.items[1], w.mutationId || null, { mutationCharges: w.mutationCharges, bonusTrait: w.bonusTrait });
                if (cw && typeof cw.paidCraftCost === "number") inferred = cw.paidCraftCost;
              }
            } catch (_) {}
          }
          w.paidCraftCost = Math.max(0, Math.floor(inferred));
        }
        if (typeof w.isSellable !== "boolean") {
          w.isSellable = w.paidCraftCost > 0;
        }
      }
    }
    return merged;
  }

  function migrateV5ToV6(slotId, payload, rawEnvelope, defaultStateFn) {
    // 1. Preserve immutable pre-v6 backup before any mutation
    createV5Backup(slotId, rawEnvelope);

    const stateObj = normalizeState(payload, defaultStateFn);
    const oldTiers = (payload && Array.isArray(payload.unlockedTiers) && payload.unlockedTiers.length)
      ? payload.unlockedTiers
      : (Array.isArray(stateObj.unlockedTiers) && stateObj.unlockedTiers.length ? stateObj.unlockedTiers : [1]);
    const oldMaxTier = Math.max(1, Math.min(5, Math.max.apply(null, oldTiers)));
    const mappedFloor = V5_TO_V6_TIER_MAP[oldMaxTier] || 1;

    // 2. Proportional tier upgrade respecting highest owned non-starter item tier
    let highestOwnedTier = mappedFloor;
    const rawUnlocked = (payload && Array.isArray(payload.unlocked)) ? payload.unlocked : stateObj.unlocked;
    if (typeof ITEMS !== "undefined" && Array.isArray(rawUnlocked)) {
      for (let i = 0; i < rawUnlocked.length; i++) {
        const id = rawUnlocked[i];
        if (V5_STARTER_IDS.indexOf(id) !== -1) continue;
        const found = ITEMS.find(function (it) { return it.id === id; });
        if (found && !found.isBooster && typeof found.tier === "number" && found.tier > highestOwnedTier) {
          highestOwnedTier = found.tier;
        }
      }
    }
    const newMaxTier = Math.max(mappedFloor, Math.min(20, highestOwnedTier));
    const newTiers = [0];
    for (let t = 1; t <= newMaxTier; t++) {
      newTiers.push(t);
    }
    stateObj.unlockedTiers = newTiers;
    stateObj.selectedArenaTier = Math.min(newMaxTier, Math.max(1, mappedFloor));

    // Populate tierProgress across expanded stage curve for migrated tiers
    if (!stateObj.tierProgress || typeof stateObj.tierProgress !== "object") {
      stateObj.tierProgress = {};
    }
    if (!stateObj.tierLadderProgress || typeof stateObj.tierLadderProgress !== "object") {
      stateObj.tierLadderProgress = {};
    }
    for (let t = 1; t <= newMaxTier; t++) {
      const sc = getTierStageCount(t);
      if (t < newMaxTier) {
        stateObj.tierProgress[String(t)] = { clearedRungs: sc, rookieCleared: true, contenderCleared: true, bossDefeated: true, supplyDropClaimed: true };
        stateObj.tierLadderProgress[String(t)] = sc;
      } else {
        const oldProg = (payload && payload.tierLadderProgress && typeof payload.tierLadderProgress[String(oldMaxTier)] === "number")
          ? payload.tierLadderProgress[String(oldMaxTier)]
          : 0;
        const cl = Math.max(0, Math.min(sc - 1, Math.floor(oldProg)));
        stateObj.tierProgress[String(t)] = { clearedRungs: cl, rookieCleared: cl >= 1, contenderCleared: cl >= 2, bossDefeated: false, supplyDropClaimed: false };
        stateObj.tierLadderProgress[String(t)] = cl;
      }
    }

    // 3. Grandfather existing v5 Arsenal slots & Fusion unlock
    if (typeof stateObj.rackCapacity !== "number" || stateObj.rackCapacity < 5) {
      stateObj.rackCapacity = 5;
    }
    const hasFusedWeapon = Array.isArray(stateObj.rack) && stateObj.rack.some(function (w) { return w && w.kind === "fused"; });
    if ((typeof stateObj.fusedCount === "number" && stateObj.fusedCount > 0) || hasFusedWeapon || newMaxTier >= 14) {
      stateObj.fusionUnlocked = true;
    }

    // 4. Grant new T0 free starters (refunding prior purchases up to 73) & keep owned v5 starters
    if (!Array.isArray(stateObj.unlocked)) stateObj.unlocked = [];
    let refundTotal = 0;
    const freeIds = Object.keys(V6_NEW_FREE_STARTER_REFUNDS);
    for (let f = 0; f < freeIds.length; f++) {
      const fid = freeIds[f];
      if (Array.isArray(rawUnlocked) && rawUnlocked.indexOf(fid) !== -1) {
        refundTotal += V6_NEW_FREE_STARTER_REFUNDS[fid];
      }
      if (stateObj.unlocked.indexOf(fid) === -1) {
        stateObj.unlocked.push(fid);
      }
    }
    if (refundTotal > 0) {
      const cappedRefund = Math.min(73, refundTotal);
      stateObj.coins = (typeof stateObj.coins === "number" ? stateObj.coins : 0) + cappedRefund;
    }
    if (payload && Array.isArray(payload.unlocked)) {
      for (let s = 0; s < V5_STARTER_IDS.length; s++) {
        const sid = V5_STARTER_IDS[s];
        if (payload.unlocked.indexOf(sid) !== -1 && stateObj.unlocked.indexOf(sid) === -1) {
          stateObj.unlocked.push(sid);
        }
      }
    }

    // Grant 2 starter consumable charges for each previously owned Booster, then remove from permanent unlocked[]
    if (!stateObj.boosterStock || typeof stateObj.boosterStock !== "object") {
      stateObj.boosterStock = {};
    }
    for (let b = 0; b < V6_BOOSTER_IDS.length; b++) {
      const bid = V6_BOOSTER_IDS[b];
      const ownedV5 = Array.isArray(rawUnlocked) && rawUnlocked.indexOf(bid) !== -1;
      if (ownedV5) {
        const curB = typeof stateObj.boosterStock[bid] === "number" ? stateObj.boosterStock[bid] : 0;
        stateObj.boosterStock[bid] = Math.min(3, Math.max(2, curB));
      } else if (typeof stateObj.boosterStock[bid] !== "number") {
        stateObj.boosterStock[bid] = 0;
      }
      const uIdx = stateObj.unlocked.indexOf(bid);
      if (uIdx !== -1) stateObj.unlocked.splice(uIdx, 1);
    }

    // 5. Backfill v6 fields (incl. paidCraftCost on migrated v5 rack weapons) & execute any registered hooks
    stateObj.braceCharges = 3;
    if (Array.isArray(stateObj.rack)) {
      for (let r = 0; r < stateObj.rack.length; r++) {
        const w = stateObj.rack[r];
        if (!w || typeof w !== "object") continue;
        delete w.paidCraftCost;
        delete w.isSellable;
      }
    }
    normalizeV6Fields(stateObj, payload);
    for (let h = 0; h < migrationHooks.length; h++) {
      try { migrationHooks[h](stateObj, payload, oldMaxTier, newMaxTier); } catch (_) {}
    }
    return stateObj;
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
    const tiers = (stateObj && Array.isArray(stateObj.unlockedTiers) && stateObj.unlockedTiers.length) ? stateObj.unlockedTiers : [0];
    const maxT = Math.max.apply(null, tiers);
    if (n >= 60 && maxT >= 20) return "RANK 8: COSMIC GOOFSMITH";
    if (n >= 42 && maxT >= 15) return "RANK 7: CHAOS ARCHITECT";
    if (n >= 28 && maxT >= 12) return "RANK 6: MAD INVENTOR";
    if (n >= 18 && maxT >= 10) return "RANK 5: MASTER OF FORGE";
    if (n >= 11 && maxT >= 6) return "RANK 4: ARCADE TINKERER";
    if (n >= 5 && maxT >= 4) return "RANK 3: BACKYARD WIZARD";
    if (n >= 2 && maxT >= 2) return "RANK 2: TAPE APPRENTICE";
    return "RANK 1: JUNK TINKERER";
  }

  function normalizeAvatarForIndex(rawCfg) {
    if (!rawCfg || typeof rawCfg !== "object") return null;
    if (typeof AvatarComposer !== "undefined" && AvatarComposer.normalizeConfig) {
      return AvatarComposer.normalizeConfig(rawCfg);
    }
    return Object.assign({}, rawCfg);
  }

  function buildSummary(slotId, name, stateObj, existingMeta) {
    const tiers = (stateObj && Array.isArray(stateObj.unlockedTiers) && stateObj.unlockedTiers.length) ? stateObj.unlockedTiers : [1];
    const maxT = Math.max.apply(null, tiers);
    const avCfg = normalizeAvatarForIndex(
      (stateObj && stateObj.avatarConfig && typeof stateObj.avatarConfig === "object")
        ? stateObj.avatarConfig
        : (existingMeta && existingMeta.avatarConfig)
    );
    return {
      id: slotId,
      name: name || (existingMeta && existingMeta.name) || ("Slot " + slotId.replace("slot", "")),
      rank: computeRank(stateObj),
      coins: typeof stateObj.coins === "number" ? stateObj.coins : 0,
      maxTier: maxT,
      starsFound: Array.isArray(stateObj.discoveredStars) ? stateObj.discoveredStars.length : 0,
      battlesWon: typeof stateObj.battlesWon === "number" ? stateObj.battlesWon : 0,
      avatarConfig: avCfg,
      updatedAt: Date.now(),
      importedFromV3: !!(existingMeta && existingMeta.importedFromV3),
      incompatible: false
    };
  }

  function normalizeState(raw, defaultStateFn) {
    const base = defaultStateFn();
    const parsed = (raw && typeof raw === "object") ? raw : {};
    const merged = Object.assign({}, base, parsed);

    if (!Array.isArray(merged.unlockedTiers) || merged.unlockedTiers.length === 0) {
      merged.unlockedTiers = [0];
    } else if (merged.unlockedTiers.indexOf(0) === -1) {
      merged.unlockedTiers.unshift(0);
    }
    if (!Array.isArray(merged.unlocked)) merged.unlocked = [];
    if (!Array.isArray(merged.discoveredStars)) merged.discoveredStars = [];
    if (!Array.isArray(merged.rack)) merged.rack = [];
    if (typeof merged.rackCapacity !== "number" || merged.rackCapacity < BattleSystem.BASE_RACK_SLOTS) {
      merged.rackCapacity = BattleSystem.BASE_RACK_SLOTS;
    }
    const t0BossCleared = !!((merged.tierProgress && merged.tierProgress["0"] && merged.tierProgress["0"].bossDefeated) ||
      (Array.isArray(merged.unlockedTiers) && merged.unlockedTiers.indexOf(1) !== -1) ||
      (Array.isArray(merged.defeatedTierBosses) && merged.defeatedTierBosses.indexOf(1) !== -1));
    if (t0BossCleared && merged.rackCapacity < 2) {
      merged.rackCapacity = 2;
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
    if (typeof merged.braceCharges !== "number" || merged.braceCharges < 0) merged.braceCharges = 3;
    if (typeof merged.parryCharges !== "number" || merged.parryCharges < 0) merged.parryCharges = 2;
    if (typeof merged.counterCharges !== "number" || merged.counterCharges < 0) merged.counterCharges = 1;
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
    // Guarantee all T0 free starters remain unlocked (non-booster cost === 0)
    if (typeof ITEMS !== "undefined") {
      ITEMS.filter(i => i.cost === 0 && !i.isBooster).forEach(i => {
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
        if (t >= 1) {
          merged.tierLadderProgress[String(t)] = merged.unlockedTiers.indexOf(t + 1) !== -1 ? getTierStageCount(t) : 0;
        }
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
    // Milestone 2: Per-weapon defense kits (brace:3, parry:3, counter:2) + 10-win Veteran fields
    const kitCapB = (typeof BattleSystem !== "undefined" && BattleSystem.MAX_BRACE_STOCK) ? BattleSystem.MAX_BRACE_STOCK : 3;
    const kitCapP = (typeof BattleSystem !== "undefined" && BattleSystem.MAX_PARRY_STOCK) ? BattleSystem.MAX_PARRY_STOCK : 3;
    const kitCapC = (typeof BattleSystem !== "undefined" && BattleSystem.MAX_COUNTER_STOCK) ? BattleSystem.MAX_COUNTER_STOCK : 2;
    merged.rack.forEach((e) => {
      if (!e || typeof e !== "object") return;
      if (typeof e.isVeteran !== "boolean") e.isVeteran = (e.wins || 0) >= 10;
      if (typeof e.veteranTrait === "undefined") e.veteranTrait = null;
      if (typeof e.isVeteranFusion !== "boolean") e.isVeteranFusion = false;
      if (!e.kits || typeof e.kits !== "object") {
        e.kits = { brace: 0, parry: 0, counter: 0 };
      } else {
        e.kits = {
          brace: Math.max(0, Math.floor(Number(e.kits.brace) || 0)),
          parry: Math.max(0, Math.floor(Number(e.kits.parry) || 0)),
          counter: Math.max(0, Math.floor(Number(e.kits.counter) || 0))
        };
      }
    });
    if (!merged.kitsMigratedToWeapons) {
      merged.kitsMigratedToWeapons = true;
      const legB = typeof parsed.braceCharges === "number" ? Math.max(0, Math.floor(parsed.braceCharges)) : 0;
      const legP = typeof parsed.parryCharges === "number" ? Math.max(0, Math.floor(parsed.parryCharges)) : 0;
      const legC = typeof parsed.counterCharges === "number" ? Math.max(0, Math.floor(parsed.counterCharges)) : 0;
      if (merged.rack.length > 0 && (legB > 0 || legP > 0 || legC > 0)) {
        const target = merged.rack[0];
        if (target && target.kits && (target.kits.brace + target.kits.parry + target.kits.counter === 0)) {
          target.kits = {
            brace: Math.min(kitCapB, legB),
            parry: Math.min(kitCapP, legP),
            counter: Math.min(kitCapC, legC)
          };
        }
      }
    }
    const meta = getBuildMeta();
    if (!meta || typeof meta.schemaVersion !== "number" || meta.schemaVersion >= 6) {
      normalizeV6Fields(merged, parsed);
    }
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
    const raw = JSON.stringify(indexData);
    scheduleMirrorWrite(INDEX_KEY, raw);
    return safeSetItem(INDEX_KEY, raw);
  }

  function init(defaultStateFn) {
    const rawIdx = safeGetItem(INDEX_KEY);
    if (rawIdx) {
      try {
        const parsed = JSON.parse(rawIdx);
        if (parsed && typeof parsed === "object" && parsed.slots) {
          indexData = Object.assign(emptyIndex(), parsed);
          indexData.slots = Object.assign({ slot1: null, slot2: null, slot3: null }, parsed.slots);
          SLOT_IDS.forEach((sid) => {
            const sm = indexData.slots[sid];
            if (sm && typeof sm.rank === "string" && sm.rank.indexOf("MASTER OF SILLY") !== -1) {
              sm.rank = "RANK 5: MASTER OF FORGE";
            }
          });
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
        const meta = getBuildMeta();
        const stateObj = (meta.schemaVersion >= 6)
          ? migrateV5ToV6("slot1", rawV2 ? parsedLegacy : migrateV1ToV2(parsedLegacy, defaultStateFn), rawLegacy, defaultStateFn)
          : (rawV2
              ? normalizeState(parsedLegacy, defaultStateFn)
              : normalizeState(migrateV1ToV2(parsedLegacy, defaultStateFn), defaultStateFn));
        const env = {
          schemaVersion: meta.schemaVersion || 6,
          buildVersion: meta.version || "v6-dev",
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
    const targetSchema = typeof meta.schemaVersion === "number" ? meta.schemaVersion : 4;
    let stateObj;
    if (targetSchema >= 6 && envSchema < 6) {
      stateObj = migrateV5ToV6(slotId, payload, raw, defaultStateFn);
    } else {
      stateObj = normalizeState(payload, defaultStateFn);
      if (targetSchema >= 6) {
        normalizeV6Fields(stateObj, payload);
      }
    }
    if (stateObj && typeof AvatarComposer !== "undefined" && AvatarComposer.normalizeConfig) {
      stateObj.avatarConfig = AvatarComposer.normalizeConfig(stateObj.avatarConfig);
    }
    activeSlotId = slotId;
    if (!indexData) indexData = emptyIndex();
    indexData.lastPlayedSlotId = slotId;
    indexData.slots[slotId] = buildSummary(slotId, indexData.slots[slotId] ? indexData.slots[slotId].name : null, stateObj, indexData.slots[slotId]);
    writeIndex();
    return { ok: true, state: stateObj, slotId: slotId, meta: indexData.slots[slotId] };
  }

  function peekSlotAvatarConfig(slotId) {
    if (SLOT_IDS.indexOf(slotId) === -1) return null;
    if (indexData && indexData.slots && indexData.slots[slotId] && indexData.slots[slotId].avatarConfig) {
      const norm = normalizeAvatarForIndex(indexData.slots[slotId].avatarConfig);
      indexData.slots[slotId].avatarConfig = norm;
      return norm;
    }
    const raw = safeGetItem(SLOT_PREFIX + slotId) || safeGetItem(SLOT_PREFIX + slotId + "_bak");
    if (!raw) return null;
    try {
      const env = JSON.parse(raw);
      const payload = (env && env.data && typeof env.data === "object") ? env.data : env;
      const norm = normalizeAvatarForIndex(payload && payload.avatarConfig);
      if (norm && indexData && indexData.slots && indexData.slots[slotId]) {
        indexData.slots[slotId].avatarConfig = norm;
        writeIndex();
      }
      return norm;
    } catch (_) {
      return null;
    }
  }

  const IDB_NAME = "swf_save_mirror_v1";
  const IDB_STORE = "kv";
  let _idbPending = {};
  let _idbFlushTimer = null;
  let _persistRequested = false;

  function canUseIDB() {
    try { return typeof indexedDB !== "undefined" && indexedDB && typeof indexedDB.open === "function"; } catch (_) { return false; }
  }

  function openMirrorDB() {
    return new Promise((resolve, reject) => {
      if (!canUseIDB()) { reject(new Error("no_idb")); return; }
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error("idb_open_failed"));
      } catch (e) {
        reject(e);
      }
    });
  }

  function flushMirrorQueue() {
    _idbFlushTimer = null;
    const keys = Object.keys(_idbPending);
    if (!keys.length || !canUseIDB()) return;
    const snap = _idbPending;
    _idbPending = {};
    if (typeof NativeBridge !== "undefined" && NativeBridge.isNative && NativeBridge.isNative()) {
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        const v = snap[k];
        if (v === null) NativeBridge.mirrorRemove(k);
        else NativeBridge.mirrorSet(k, v);
      }
    }
    if (!canUseIDB()) return;
    openMirrorDB().then((db) => {
      try {
        const tx = db.transaction(IDB_STORE, "readwrite");
        const st = tx.objectStore(IDB_STORE);
        for (let i = 0; i < keys.length; i++) {
          const k = keys[i];
          const v = snap[k];
          if (v === null) st.delete(k);
          else st.put(v, k);
        }
        tx.oncomplete = () => { try { db.close(); } catch (_) {} };
        tx.onerror = () => { try { db.close(); } catch (_) {} };
      } catch (_) {
        try { db.close(); } catch (__) {}
      }
    }).catch(() => {});
  }

  function scheduleMirrorWrite(key, value) {
    const canNative = typeof NativeBridge !== "undefined" && NativeBridge.isNative && NativeBridge.isNative();
    if ((!canUseIDB() && !canNative) || !key) return;
    _idbPending[key] = value == null ? null : String(value);
    if (_idbFlushTimer) clearTimeout(_idbFlushTimer);
    _idbFlushTimer = setTimeout(flushMirrorQueue, 500);
  }

  function requestPersistentStorage() {
    if (_persistRequested) return;
    _persistRequested = true;
    try {
      if (typeof navigator !== "undefined" && navigator.storage && typeof navigator.storage.persist === "function") {
        navigator.storage.persist().catch(() => {});
      }
    } catch (_) {}
  }

  function restoreFromMirrorIfEmpty(defaultStateFn, onRestored) {
    const hasAnyLocal = SLOT_IDS.some((id) => !!safeGetItem(SLOT_PREFIX + id));
    if (hasAnyLocal) return;
    const targets = [INDEX_KEY].concat(SLOT_IDS.map((id) => SLOT_PREFIX + id));
    const applyRestored = (restored) => {
      if (!restored) return false;
      const foundSlot = SLOT_IDS.some((id) => typeof restored[SLOT_PREFIX + id] === "string" && restored[SLOT_PREFIX + id].length > 0);
      if (!foundSlot) return false;
      for (const rk in restored) {
        if (Object.prototype.hasOwnProperty.call(restored, rk)) {
          safeSetItem(rk, restored[rk]);
        }
      }
      init(defaultStateFn);
      if (typeof onRestored === "function") onRestored();
      return true;
    };
    const restoreFromIDB = () => {
      if (!canUseIDB()) return;
      openMirrorDB().then((db) => {
        try {
          const tx = db.transaction(IDB_STORE, "readonly");
          const st = tx.objectStore(IDB_STORE);
          const restored = {};
          let done = 0;
          targets.forEach((k) => {
            const g = st.get(k);
            g.onsuccess = () => {
              if (typeof g.result === "string" && g.result.length > 0) {
                restored[k] = g.result;
              }
              done++;
              if (done === targets.length) {
                try { db.close(); } catch (_) {}
                applyRestored(restored);
              }
            };
            g.onerror = () => {
              done++;
              if (done === targets.length) { try { db.close(); } catch (_) {} }
            };
          });
        } catch (_) {
          try { db.close(); } catch (__) {}
        }
      }).catch(() => {});
    };
    if (typeof NativeBridge !== "undefined" && NativeBridge.isNative && NativeBridge.isNative() && NativeBridge.mirrorGetAll) {
      NativeBridge.mirrorGetAll(targets).then((res) => {
        if (!applyRestored(res)) restoreFromIDB();
      }).catch(restoreFromIDB);
      return;
    }
    restoreFromIDB();
  }

  function saveSlot(slotId, stateObj, opts) {
    const target = slotId || activeSlotId;
    if (!target || SLOT_IDS.indexOf(target) === -1 || !stateObj) return { ok: false, error: "no_slot" };
    const o = opts || {};
    const key = SLOT_PREFIX + target;
    if (!o.checkpointOnly) {
      const prevRaw = safeGetItem(key);
      if (prevRaw) {
        // Keep single-step rolling backup best-effort
        try { localStorage.setItem(key + "_bak", prevRaw); } catch (_) {}
      }
    }
    const meta = getBuildMeta();
    const env = {
      schemaVersion: meta.schemaVersion || 4,
      buildVersion: meta.version || "v4-dev",
      savedAt: Date.now(),
      data: stateObj
    };
    const serialized = JSON.stringify(env);
    const res = safeSetItem(key, serialized);
    if (!res.ok) return res;
    scheduleMirrorWrite(key, serialized);
    if (!o.checkpointOnly) {
      if (!indexData) indexData = emptyIndex();
      const existing = indexData.slots[target];
      indexData.slots[target] = buildSummary(target, existing ? existing.name : null, stateObj, existing);
      indexData.lastPlayedSlotId = target;
      writeIndex();
    }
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
    safeRemoveItem(SLOT_PREFIX + slotId + V5_BACKUP_SUFFIX);
    scheduleMirrorWrite(SLOT_PREFIX + slotId, null);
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
    peekSlotAvatarConfig: peekSlotAvatarConfig,
    loadSlot: loadSlot,
    saveSlot: saveSlot,
    requestPersistentStorage: requestPersistentStorage,
    restoreFromMirrorIfEmpty: restoreFromMirrorIfEmpty,
    createSlot: createSlot,
    overwriteSlot: overwriteSlot,
    deleteSlot: deleteSlot,
    exportSlotJSON: exportSlotJSON,
    createV5Backup: createV5Backup,
    hasV5Backup: hasV5Backup,
    getV5BackupJSON: getV5BackupJSON,
    normalizeState: normalizeState,
    normalizeV6Fields: normalizeV6Fields,
    migrateV5ToV6: migrateV5ToV6,
    registerMigrationHook: registerMigrationHook
  };
})();
