/* ============================================================================
   SILLY WEAPON FORGE v6 - HEADLESS COMBAT, ECONOMY, SALVAGE & MIGRATION SUITE
   Runs directly against live src/ modules in a Node vm sandbox.
   ============================================================================ */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const srcDir = path.join(root, "src");

const failures = [];
function assert(cond, msg) {
  if (!cond) {
    failures.push(msg);
    console.log("[FAIL] " + msg);
  }
}
function pass(msg) {
  console.log("[PASS] " + msg);
}

// Build minimal Node vm sandbox with localStorage + stubs
const store = new Map();
const localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
  clear: () => { store.clear(); },
  key: (i) => Array.from(store.keys())[i] || null,
  get length() { return store.size; }
};

const sandbox = {
  console,
  Math,
  Date,
  Object,
  Array,
  String,
  Number,
  Boolean,
  JSON,
  RegExp,
  Map,
  Set,
  Error,
  parseInt,
  parseFloat,
  isNaN,
  isFinite,
  localStorage,
  window: { localStorage, devicePixelRatio: 1 },
  document: {
    getElementById: () => null,
    createElement: () => ({
      width: 256, height: 256, style: {},
      getContext: () => ({
        save() {}, restore() {}, clearRect() {}, fillRect() {}, strokeRect() {},
        beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, roundRect() {},
        fill() {}, stroke() {}, clip() {}, translate() {}, rotate() {}, scale() {}, setTransform() {},
        createLinearGradient: () => ({ addColorStop() {} }),
        createRadialGradient: () => ({ addColorStop() {} }),
        fillText() {}, strokeText() {}, measureText: () => ({ width: 20 })
      }),
      toDataURL: () => "data:image/png;base64,AA=="
    })
  },
  performance: { now: () => 0 },
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: () => {},
  SWF_BUILD_META: { version: "v6.test", schemaVersion: 6, assetHash: "test" },
  CUSTOMERS: []
};
vm.createContext(sandbox);

// Load live source modules in exact build order
const mods = ["palette.js", "types.js", "items.js", "mutations.js", "combo_descs.js", "recipes.js", "customers.js", "personas.js", "storage.js", "battle.js"];
for (const m of mods) {
  const code = fs.readFileSync(path.join(srcDir, m), "utf8");
  vm.runInContext(code, sandbox, { filename: m });
}

// Helper to expose top-level consts inside vm cleanly
const api = vm.runInContext(`({
  TypeSystem, TIERS, ITEMS, MUTATIONS, STAR_RECIPES, EASTER_EGG_RECIPES, ANTI_RECIPES,
  CUSTOMERS, RivalPersonas, SaveManager, BattleSystem,
  getItem, getTierInfo, getWeaponCraftCost, craftWeapon, fuseWeapons, getWeaponFusionCost
})`, sandbox);

const { TypeSystem, TIERS, ITEMS, MUTATIONS, CUSTOMERS, RivalPersonas, SaveManager, BattleSystem,
  getItem, getWeaponCraftCost, craftWeapon, fuseWeapons } = api;

// ----------------------------------------------------------------------------
// 1. ITEM CATALOG, TIERS, DEFENSE, TRAITS & 20 GATE BOSSES
// ----------------------------------------------------------------------------
const idSet = new Set(ITEMS.map(i => i.id));
assert(ITEMS.length === 111 && idSet.size === 111, `Expected 111 unique items, got ${ITEMS.length} (${idSet.size} unique)`);
const t0 = ITEMS.filter(i => i.tier === 0);
const precisionTools = ITEMS.filter(i => i.isPrecisionTool);
const boosters = ITEMS.filter(i => i.isConsumableBooster);
const supplies = ITEMS.filter(i => !i.isWorkshopTool && i.tier >= 1);
assert(t0.length === 6 && t0.every(i => i.cost === 0), `Expected 6 free T0 starters, got ${t0.length}`);
const t0Types = new Set(t0.map(i => i.physicsType));
assert(t0Types.size === 6, `Expected T0 to cover all 6 elements, got ${Array.from(t0Types).join(",")}`);
assert(precisionTools.length === 0, `Expected 0 workshop precision tools (moved to standard Weapons pool), got ${precisionTools.length}`);
assert(boosters.length === 3, `Expected 3 consumable boosters, got ${boosters.length}`);
assert(supplies.length === 102, `Expected 102 standard weapons (T1-T20 incl. ruler & calipers), got ${supplies.length}`);

let supplyTierErr = 0;
for (let t = 1; t <= 20; t++) {
  const c = supplies.filter(i => i.tier === t).length;
  const expected = (t === 1 || t === 12) ? 6 : 5;
  if (c !== expected) supplyTierErr++;
}
assert(supplyTierErr === 0, `Expected 5 weapons per tier (6 in T1 & T12)`);

const badDef = ITEMS.filter(i => typeof i.defense !== "number" || i.defense < 10 || i.defense > 95);
assert(badDef.length === 0, `All 111 items must have defense in [10..95], bad: ${badDef.map(i => i.id).join(",")}`);

const bosses = BattleSystem.TIER_GATE_BOSSES;
assert(bosses.length === 21, `Expected 21 Gate Bosses (T0-T20), got ${bosses.length}`);
let consecSame = 0;
let elemMismatch = 0;
for (let i = 0; i < bosses.length; i++) {
  if (i > 0 && bosses[i].element === bosses[i - 1].element) consecSame++;
  const w = craftWeapon(bosses[i].signaturePair[0], bosses[i].signaturePair[1], bosses[i].wieldMutation || null);
  if (!w) elemMismatch++;
  else if (w.battleType !== bosses[i].element) {
    // Allow Slot-1 derivation to match boss element
    console.log(`  [WARN] Boss T${bosses[i].tier} ${bosses[i].name} pair ${bosses[i].signaturePair.join("+")} derived ${w.battleType}, expected ${bosses[i].element}`);
    elemMismatch++;
  }
}
assert(consecSame === 0, `Expected 0 consecutive boss element repeats, got ${consecSame}`);
assert(elemMismatch === 0, `Expected all 21 bosses' signaturePairs to match declared element, mismatches: ${elemMismatch}`);

let maxTraitsSeen = 0;
for (let i = 0; i < ITEMS.length; i += 3) {
  for (let j = i + 1; j < ITEMS.length; j += 7) {
    const w = craftWeapon(ITEMS[i].id, ITEMS[j].id, null);
    if (w && Array.isArray(w.traits) && w.traits.length > maxTraitsSeen) maxTraitsSeen = w.traits.length;
  }
}
assert(maxTraitsSeen <= 1, `Hard trait cap violated: saw ${maxTraitsSeen} traits`);
if (failures.length === 0) pass(`Catalog: 111 unique items (6 T0, 102 weapons, 3 boosters), defense [10..95], traits <= 1, 21 Gate Bosses (T0-T20, 0 repeats)`);

// ----------------------------------------------------------------------------
// 2. EXHAUSTIVE SALVAGE CAP PROOF (0 FREE SELLS, 0 PAID > 50% VIOLATIONS)
// ----------------------------------------------------------------------------
function simCalcOffer(customer, weapon, multExtra) {
  const paid = typeof weapon.paidCraftCost === "number" ? weapon.paidCraftCost : weapon.craftCost;
  if (weapon.isSellable === false || paid <= 0) return 0;
  const salvageCap = Math.floor(paid * 0.50);
  let mult = customer.calcMult(weapon) * multExtra;
  if (Array.isArray(weapon.traits)) {
    if (weapon.traits.includes("STINKY") && ["clown", "alien", "scientist"].includes(customer.id)) mult += 0.10;
    if (weapon.traits.includes("ROYAL") && ["collector", "knight", "dj"].includes(customer.id)) mult += 0.10;
  }
  const norm = Math.max(0, Math.min(1, (mult - 0.72) / 1.15));
  const rate = Math.min(0.50, 0.24 + norm * 0.26);
  return salvageCap >= 1 ? Math.max(1, Math.min(salvageCap, Math.round(paid * rate))) : 0;
}

const maxBuff = 1.75 * 1.10 * 1.25 * 1.07; // 5-win + GOLD CRUSHER + craving + max jitter
let freeViolations = 0;
let capViolations = 0;
let pairChecks = 0;

for (let i = 0; i < ITEMS.length; i++) {
  for (let j = i + 1; j < ITEMS.length; j++) {
    const a = ITEMS[i], b = ITEMS[j];
    const w0 = craftWeapon(a.id, b.id, null);
    if (!w0) continue;
    pairChecks++;
    if (a.tier === 0 && b.tier === 0) {
      if (w0.isSellable !== false || w0.baseValue !== 0) freeViolations++;
    } else {
      const cap = Math.floor(w0.paidCraftCost * 0.50);
      if (w0.baseValue > cap) capViolations++;
      for (const c of CUSTOMERS) {
        const off = simCalcOffer(c, w0, maxBuff);
        if (off > cap) capViolations++;
      }
    }
  }
}
// Sample mutated paid crafts across all 8 mutations
const mutSamples = ["bat", "rocks", "waterballoon", "waffleiron", "jetpack", "dragonchili"];
for (const aid of mutSamples) {
  for (const m of MUTATIONS) {
    const wm = craftWeapon(aid, "pan", m.id);
    if (!wm) continue;
    pairChecks++;
    const cap = Math.floor(wm.paidCraftCost * 0.50);
    if (wm.baseValue > cap) capViolations++;
    for (const c of CUSTOMERS) {
      const off = simCalcOffer(c, wm, maxBuff);
      if (off > cap) capViolations++;
    }
  }
}
assert(freeViolations === 0, `Free T0 sell violations: ${freeViolations}`);
assert(capViolations === 0, `Paid >50% salvage cap violations: ${capViolations}`);
if (freeViolations === 0 && capViolations === 0) {
  pass(`Salvage Proof: ${pairChecks} weapon builds x ${CUSTOMERS.length} buyers @ max buffs => 0 free-sell violations, 0 >50% cap violations`);
}

// ----------------------------------------------------------------------------
// 3. TIMING FLOORS (CRIT >= 16ms, BRACE HIT 5 >= 42ms ACROSS T0..T20 + BOSSES)
// ----------------------------------------------------------------------------
let minCritMs = Infinity;
let minBraceMs = Infinity;
for (let t = 0; t <= 20; t++) {
  for (const isBoss of [false, true]) {
    for (const prec of [15, 25, 50, 95]) {
      const cw = BattleSystem.computeCritWindow({ precision: prec, maxTier: t }, isBoss ? 5 : 0, 1.0, t, isBoss);
      const goldMs = (cw.goldWidth / cw.barSpeed) * 1000;
      if (goldMs < minCritMs) minCritMs = goldMs;
    }
    const spdScale = 1 + (t / 20) * 0.16 + (isBoss ? 0.08 : 0);
    const arcScale = Math.max(0.64, 1 - (t / 20) * 0.24 - (isBoss ? 0.08 : 0));
    const speed = BattleSystem.BRACE_SPEEDS[4] * spdScale;
    const rawDeg = (BattleSystem.BRACE_ARC_DEGS[4] * arcScale); // min DEF = 10 -> +0 deg
    const halfArc = Math.max((rawDeg * Math.PI / 180) / 2, 0.0215 * speed);
    const braceMs = (2 * halfArc / speed) * 1000;
    if (braceMs < minBraceMs) minBraceMs = braceMs;
  }
}
assert(minCritMs >= 16.0, `Crit Gold window dropped below 16ms floor: ${minCritMs.toFixed(2)}ms`);
assert(minBraceMs >= 42.0, `Brace Hit 5 window dropped below 42ms floor: ${minBraceMs.toFixed(2)}ms`);
if (minCritMs >= 16.0 && minBraceMs >= 42.0) {
  pass(`Timing Floors: min Crit Gold = ${minCritMs.toFixed(1)}ms (>=16ms), min Brace Hit 5 = ${minBraceMs.toFixed(1)}ms (>=42ms)`);
}

// ----------------------------------------------------------------------------
// 4. 400-RUN MONTE CARLO COMBAT SIMULATION ACROSS T0, T1, T5, T10, T15, T20
// ----------------------------------------------------------------------------
function mulberry32(a) {
  return function () {
    let t = a += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function simulateFight(opts) {
  const { tier, rivalKind, kitsMode, superEff, pDef, rDef, pSpeed, rSpeed, rng } = opts;
  const ref = BattleSystem.tierHpRef(tier);
  const rt = rivalKind === "rookie"
    ? { hp: 0.82, atk: 0.84 }
    : (rivalKind === "contender" ? { hp: 1.00, atk: 1.12 } : { hp: 1.58, atk: 1.30 });

  let pHp = Math.round(ref * BattleSystem.defHpMult(pDef));
  let rHp = Math.round(ref * BattleSystem.defHpMult(rDef) * rt.hp);
  let pG = 35, rG = 20;
  const pCd = BattleSystem.getCooldownSec(pSpeed);
  const rCd = BattleSystem.getCooldownSec(rSpeed);
  const pScalar = BattleSystem.getPerHitScalar(pSpeed);
  const rScalar = BattleSystem.getPerHitScalar(rSpeed);
  const pEff = superEff ? 1.5 : 1.0;
  const rEff = 1.0;
  let pHits = 0;

  let braceLeft = kitsMode === "none" ? 0 : (rivalKind === "boss" ? 4 : 3);
  let parryLeft = kitsMode === "none" ? 0 : (rivalKind === "boss" ? 3 : 2);
  let counterLeft = kitsMode === "none" ? 0 : (rivalKind === "boss" ? 2 : 1);

  const dt = 0.05;
  let guard = 0;
  while (pHp > 0 && rHp > 0 && guard < 6000) {
    guard++;
    pG += (100 / pCd) * dt;
    rG += (100 / rCd) * dt;
    if (pG >= 100) {
      pG = 0;
      pHits++;
      const roll = rng();
      const critMult = kitsMode === "pro"
        ? (roll < 0.55 ? 1.55 : (roll < 0.90 ? 1.05 : 0.65))
        : (roll < 0.28 ? 1.55 : (roll < 0.78 ? 1.05 : 0.65));
      const dmg = Math.max(6, Math.round(ref * 0.135 * pScalar * BattleSystem.ratioFactor(pEff, rEff) * critMult * (0.94 + rng() * 0.12)));
      rHp -= dmg;
      if (pSpeed < 40 && critMult >= 1.05) rG = Math.max(0, rG - (critMult > 1.2 ? 24 : 12));
    } else if (rG >= 100) {
      rG = 0;
      const raw = Math.max(6, Math.round(ref * 0.132 * rt.atk * rScalar * BattleSystem.ratioFactor(rEff, pEff) * (0.92 + rng() * 0.16)));
      let dmg = raw;
      if (kitsMode === "pro") {
        if (parryLeft > 0) {
          parryLeft--;
          dmg = 0;
          pG = Math.min(100, pG + 20);
        } else if (counterLeft > 0) {
          counterLeft--;
          const baseP = Math.max(6, Math.round(ref * 0.135 * pScalar * BattleSystem.ratioFactor(pEff, rEff)));
          rHp -= Math.round(baseP * 1.45);
          dmg = Math.round(raw * 0.15);
          pG = Math.min(100, pG + 20);
        } else if (braceLeft > 0) {
          braceLeft--;
          const redPct = Math.min(48, 40 + Math.round(((pDef - 10) / 90) * 8));
          dmg = Math.round(raw * (1 - redPct / 100));
          pG = Math.min(100, pG + 10);
        }
      }
      if (rHp > 0) pHp -= dmg;
    }
  }
  return { win: rHp <= 0, pHits };
}

const simTiers = [0, 1, 5, 10, 15, 20];
for (const tier of simTiers) {
  const rng = mulberry32(1000 + tier * 37);
  // Neutral hits-to-KO against Contender & Boss (no rival killing early so measure pure durability)
  const ref = BattleSystem.tierHpRef(tier);
  let cHitsSum = 0, bHitsSum = 0, rWins = 0, b0Wins = 0, bProWins = 0;
  const N = 400;
  for (let i = 0; i < N; i++) {
    // Hits-to-KO avg neutral hit (Plan 2 §2B: 35% gold, 50% green, 15% glance => E[critMult]=1.165, T10 avg hit ~89)
    let cHp = Math.round(ref * BattleSystem.defHpMult(50) * 1.00);
    let ch = 0;
    while (cHp > 0 && ch < 40) {
      ch++;
      const roll = rng();
      const cm = roll < 0.35 ? 1.55 : (roll < 0.85 ? 1.05 : 0.65);
      cHp -= Math.max(6, Math.round(ref * 0.135 * cm * (0.94 + rng() * 0.12)));
    }
    cHitsSum += ch;

    let bHp = Math.round(ref * BattleSystem.defHpMult(60) * 1.58);
    let bh = 0;
    while (bHp > 0 && bh < 40) {
      bh++;
      const roll = rng();
      const cm = roll < 0.35 ? 1.55 : (roll < 0.85 ? 1.05 : 0.65);
      bHp -= Math.max(6, Math.round(ref * 0.135 * cm * (0.94 + rng() * 0.12)));
    }
    bHitsSum += bh;

    if (simulateFight({ tier, rivalKind: "rookie", kitsMode: "none", superEff: false, pDef: 50, rDef: 45, pSpeed: 55, rSpeed: 55, rng }).win) rWins++;
    if (simulateFight({ tier, rivalKind: "boss", kitsMode: "none", superEff: false, pDef: 50, rDef: 60, pSpeed: 55, rSpeed: 55, rng }).win) b0Wins++;
    if (simulateFight({ tier, rivalKind: "boss", kitsMode: "pro", superEff: true, pDef: 55, rDef: 60, pSpeed: 55, rSpeed: 55, rng }).win) bProWins++;
  }
  const cAvg = cHitsSum / N;
  const bAvg = bHitsSum / N;
  const rPct = (rWins / N) * 100;
  const b0Pct = (b0Wins / N) * 100;
  const bProPct = (bProWins / N) * 100;
  console.log(`  T${String(tier).padStart(2)} | Cont KO=${cAvg.toFixed(2)} | Boss KO=${bAvg.toFixed(2)} | Rookie0=${rPct.toFixed(1)}% | Boss0=${b0Pct.toFixed(1)}% | BossPro+Ctr=${bProPct.toFixed(1)}%`);
  assert(cAvg >= 5.8 && cAvg <= 8.2, `T${tier} Contender hits-to-KO ${cAvg.toFixed(2)} outside [5.8, 8.2]`);
  assert(bAvg >= 8.0 && bAvg <= 12.5, `T${tier} Boss hits-to-KO ${bAvg.toFixed(2)} outside [8.0, 12.5]`);
  assert(rPct >= 95.0, `T${tier} Rookie 0-kit win rate ${rPct.toFixed(1)}% < 95%`);
  assert(b0Pct <= 20.0, `T${tier} Boss 0-kit neutral win rate ${b0Pct.toFixed(1)}% > 20%`);
  assert(bProPct >= 90.0, `T${tier} Boss pro+counter win rate ${bProPct.toFixed(1)}% < 90%`);
}
if (failures.length === 0) pass(`Monte Carlo: 400 runs x 6 tiers all inside target durability & win-rate bounds`);

// ----------------------------------------------------------------------------
// 5. v5 -> v6 LOSSLESS SAVE MIGRATION TEST
// ----------------------------------------------------------------------------
store.clear();
const v5Payload = {
  coins: 120,
  unlockedTiers: [1, 2, 3],
  unlocked: ["bat", "pen", "sponge", "rocks", "guitaramp", "toaster"],
  discoveredStars: ["bat+pen"],
  rackCapacity: 5,
  fusedCount: 1,
  tierLadderProgress: { "1": 4, "2": 4, "3": 1 },
  rack: [
    { uid: "w_v5_1", kind: "base", items: ["toaster", "pan"], mutationId: "fizzy", wins: 2, insured: false }
  ]
};
const v5Envelope = { schemaVersion: 4, buildVersion: "v5.0", data: v5Payload };
store.set("swf_slot_slot1", JSON.stringify(v5Envelope));
store.set("swf_slots_index_v1", JSON.stringify({
  indexVersion: 1, maxSlots: 3, lastPlayedSlotId: "slot1",
  slots: { slot1: { id: "slot1", name: "Test V5", incompatible: false } }
}));

const testDefaultState = () => ({
  coins: 25, unlockedTiers: [0, 1], unlocked: [], discoveredStars: [], rack: [], rackCapacity: 1
});
SaveManager.init(testDefaultState);
const loaded = SaveManager.loadSlot("slot1", testDefaultState);
assert(loaded && loaded.ok && loaded.state, "v5 migration loadSlot failed");
const st = loaded.state;
assert(!!store.get("swf_slot_slot1_v5_bak"), "Missing immutable v5 backup key swf_slot_slot1_v5_bak");
assert(st.unlockedTiers.includes(0) && Math.max(...st.unlockedTiers) >= 10, `Expected v5 T3 -> v6 >= T10, got max ${Math.max(...st.unlockedTiers)}`);
assert(st.rackCapacity >= 5, `Expected grandfathered rackCapacity >= 5, got ${st.rackCapacity}`);
assert(st.fusionUnlocked === true, `Expected grandfathered fusionUnlocked === true`);
assert(st.coins > 120 && st.coins <= 193, `Expected T0 refund in (0..73], got ${st.coins - 120}`);
assert(st.boosterStock && st.boosterStock.guitaramp === 2 && !st.unlocked.includes("guitaramp"), `Expected booster guitaramp=2 & removed from unlocked[]`);
assert(st.braceCharges === 3, `Expected braceCharges === 3, got ${st.braceCharges}`);
assert(st.rack[0] && st.rack[0].paidCraftCost > 0 && st.rack[0].isSellable === true, `Expected migrated paid rack weapon paidCraftCost > 0, got ${st.rack[0] && st.rack[0].paidCraftCost}`);
if (failures.length === 0) pass(`v5->v6 Migration: backup saved, tier scaled (>=T10), rackCapacity=5, fusionUnlocked, refund=+${st.coins - 120}, booster=2, brace=3, paidCraftCost=${st.rack[0].paidCraftCost}`);

// ----------------------------------------------------------------------------
// 6. WAVE 1 GATE: INTER-TIER SCALING, CROSS-TIER ELEMENTAL CAP, STAGE CURVE,
//    ANTI-STREAK ELEMENT SELECTION, TIER-ENTRY GUARD & SAVE STAGE CLAMPING
// ----------------------------------------------------------------------------
function simulateWeaponVsRival(playerWeapon, rival, rng, kitsMode = "none") {
  const m = BattleSystem.estimateMatchup(playerWeapon, rival);
  const encTier = rival.ladderTier || rival.tierCap || 1;
  const encRef = BattleSystem.tierHpRef(encTier);
  let pHp = BattleSystem.getWeaponMaxHp(playerWeapon);
  const rMaxHp = rival.maxHp;
  let rHp = rMaxHp;
  let pG = 35, rG = 20;
  const pCd = BattleSystem.getCooldownSec(playerWeapon.speed);
  const rCd = BattleSystem.getCooldownSec(rival.weapon.speed);
  const pScalar = BattleSystem.getPerHitScalar(playerWeapon.speed);
  const rScalar = BattleSystem.getPerHitScalar(rival.weapon.speed);
  const atkMult = typeof rival.atkMult === "number" ? rival.atkMult : 1.12;
  const isBoss = !!(rival.isGateBoss || rival.tierId === "boss");

  let braceLeft = kitsMode === "none" ? 0 : (isBoss ? 4 : 2);
  let parryLeft = kitsMode === "none" ? 0 : (isBoss ? 3 : 1);
  let counterLeft = kitsMode === "none" ? 0 : (isBoss ? 2 : 0);

  const dt = 0.05;
  let guard = 0;
  while (pHp > 0 && rHp > 0 && guard < 6000) {
    guard++;
    pG += (100 / pCd) * dt;
    rG += (100 / rCd) * dt;
    if (pG >= 100) {
      pG = 0;
      const roll = rng();
      const critMult = kitsMode === "pro"
        ? (roll < 0.50 ? 1.55 : (roll < 0.88 ? 1.05 : 0.65))
        : (roll < 0.32 ? 1.55 : (roll < 0.82 ? 1.05 : 0.65));
      const dmg = Math.max(6, Math.round(encRef * 0.135 * pScalar * BattleSystem.ratioFactor(m.pEff, m.rEff) * critMult * (0.94 + rng() * 0.12)));
      rHp -= dmg;
      if (playerWeapon.speed < 40 && critMult >= 1.05) rG = Math.max(0, rG - (critMult > 1.2 ? 24 : 12));
    } else if (rG >= 100) {
      rG = 0;
      const raw = Math.max(6, Math.round(encRef * 0.132 * atkMult * rScalar * BattleSystem.ratioFactor(m.rEff, m.pEff) * (0.92 + rng() * 0.16)));
      let dmg = raw;
      if (kitsMode !== "none") {
        if (parryLeft > 0) {
          parryLeft--;
          dmg = 0;
          pG = Math.min(100, pG + 20);
        } else if (counterLeft > 0) {
          counterLeft--;
          const baseP = Math.max(6, Math.round(encRef * 0.135 * pScalar * BattleSystem.ratioFactor(m.pEff, m.rEff)));
          rHp -= Math.round(baseP * 1.45);
          dmg = Math.round(raw * 0.15);
          pG = Math.min(100, pG + 20);
        } else if (braceLeft > 0) {
          braceLeft--;
          const pDef = playerWeapon.defense || 50;
          const redPct = Math.min(48, 40 + Math.round(((pDef - 10) / 90) * 8));
          dmg = Math.round(raw * (1 - redPct / 100));
          pG = Math.min(100, pG + 10);
        }
      }
      if (rHp > 0) pHp -= dmg;
    }
  }
  return {
    win: rHp <= 0,
    enemyHpLeftFrac: Math.max(0, rHp) / Math.max(1, rMaxHp)
  };
}

// 6A. Best Tier 1 weapon + elemental advantage vs. Tier 2 enemy = low win rate (close loss, not wipeout or reliable win)
// Seed Math.random for deterministic cohort & bonus-trait reproducibility across CI runs
const _origMathRandom6A = Math.random;
Math.random = mulberry32(20260619);
let bestT1Weapon = null;
let bestT1Pwr = -1;
let bestT1El = "NEUTRAL";
let weakToBestT1 = "NEUTRAL";
const t2WeakRivals = [];
try {
  const t01Items = ITEMS.filter(it => !it.isWorkshopTool && it.tier <= 1);
  for (let i = 0; i < t01Items.length; i++) {
    for (let j = 0; j < t01Items.length; j++) {
      if (i === j) continue;
      const cand = craftWeapon(t01Items[i].id, t01Items[j].id, null, { skipBonusTrait: true });
      if (!cand || cand.maxTier !== 1) continue;
      const bt = BattleSystem.getWeaponBattleType(cand);
      if (bt === "NEUTRAL") continue; // must be capable of elemental advantage
      const pwr = BattleSystem.getWeaponCombatPower(cand);
      if (pwr > bestT1Pwr) {
        bestT1Pwr = pwr;
        bestT1Weapon = cand;
      }
    }
  }
  assert(!!bestT1Weapon, "Failed to locate best Tier 1 elemental weapon");
  bestT1El = BattleSystem.getWeaponBattleType(bestT1Weapon);
  weakToBestT1 = TypeSystem.TYPE_ORDER.find(el => TypeSystem.getTypeMatchup(bestT1El, el).mult > 1.0);

  // Build a diverse cohort of 25 Tier 2 Contender rivals weak to bestT1Weapon
  for (let attempt = 0; attempt < 600 && t2WeakRivals.length < 25; attempt++) {
    const ladder = BattleSystem.generateRivals(2);
    const candRv = ladder[2]; // Stage 2 of 5 (mid Tier 2 Contender)
    if (candRv && candRv.battleType === weakToBestT1) t2WeakRivals.push(candRv);
  }
  if (t2WeakRivals.length === 0) {
    const baseLadder = BattleSystem.generateRivals(2);
    const t2WeakItem = ITEMS.find(it => !it.isWorkshopTool && it.tier <= 2 && it.physicsType === weakToBestT1);
    const t2Mate = ITEMS.find(it => !it.isWorkshopTool && it.tier === 2 && it.id !== t2WeakItem.id);
    const rw = craftWeapon(t2WeakItem.id, t2Mate.id, null);
    t2WeakRivals.push(Object.assign({}, baseLadder[2], { weapon: rw, battleType: weakToBestT1 }));
  }
} finally {
  Math.random = _origMathRandom6A;
}
const t2WeakRival = t2WeakRivals[0];

const crossMatch = BattleSystem.estimateMatchup(bestT1Weapon, t2WeakRival);
assert(crossMatch.crossTierCapped === true && crossMatch.pMatch.mult < 1.5 && crossMatch.pMatch.mult > 1.0,
  `Expected cross-tier elemental cap (1.0 < mult < 1.5) for T1 vs T2, got ${JSON.stringify(crossMatch.pMatch)}`);

// Verify same-tier elemental advantage remains full 1.5x
const sameTierCheck = BattleSystem.applyCrossTierElementCap({ mult: 1.5, cls: "super" }, { mult: 0.75, cls: "weak" }, bestT1Weapon, 1);
assert(sameTierCheck.crossTierCapped === false && sameTierCheck.pMatch.mult === 1.5,
  `Expected uncapped 1.5x elemental bonus within same tier, got ${JSON.stringify(sameTierCheck)}`);

const rngCross = mulberry32(202601);
let crossWins = 0;
let lossRemHpSum = 0;
let lossCount = 0;
const NCROSS = 500;
for (let i = 0; i < NCROSS; i++) {
  const rv = t2WeakRivals[i % t2WeakRivals.length];
  const res = simulateWeaponVsRival(bestT1Weapon, rv, rngCross, "none");
  if (res.win) crossWins++;
  else {
    lossCount++;
    lossRemHpSum += res.enemyHpLeftFrac;
  }
}
const crossWinPct = (crossWins / NCROSS) * 100;
const avgLossEnemyHpPct = lossCount > 0 ? (lossRemHpSum / lossCount) * 100 : 0;
console.log(`  Cross-Tier Gate | Best T1 (${bestT1Weapon.name}, ${bestT1El}, PWR=${bestT1Pwr}) vs T2 ${t2WeakRival.tierLabel} (${t2WeakRival.battleType}) => WinRate=${crossWinPct.toFixed(1)}%, AvgEnemyHpLeftOnLoss=${avgLossEnemyHpPct.toFixed(1)}%`);
assert(crossWinPct <= 28.0, `Best T1 + elemental advantage vs T2 enemy win rate too high (${crossWinPct.toFixed(1)}% > 28%) — should require T2 gear!`);
assert(avgLossEnemyHpPct > 0 && avgLossEnemyHpPct <= 45.0, `Best T1 + elemental advantage vs T2 enemy was a wipeout (${avgLossEnemyHpPct.toFixed(1)}% HP left > 45%) instead of a close loss!`);

// 6B. Entry Tier 2 weapon (neutral) vs. early Tier 2 enemy = >70% win rate
const t2Supplies = ITEMS.filter(it => !it.isWorkshopTool && it.tier === 2);
const t0Starters = ITEMS.filter(it => !it.isWorkshopTool && it.tier === 0);
let entryT2Weapon = null;
for (const s2 of t2Supplies) {
  for (const s0 of t0Starters) {
    const cand = craftWeapon(s2.id, s0.id, null);
    if (cand && cand.maxTier === 2 && !cand.isStar && !cand.isEasterEgg && !cand.isAntiSynergy) {
      entryT2Weapon = cand;
      break;
    }
  }
  if (entryT2Weapon) break;
}
assert(!!entryT2Weapon && entryT2Weapon.maxTier === 2, `Expected procedural Entry Tier 2 weapon, got ${entryT2Weapon && entryT2Weapon.name}`);
const entryEl = BattleSystem.getWeaponBattleType(entryT2Weapon);

// Find early Tier 2 Stage 0 (Rookie) and Stage 1 (Challenger) enemies with strictly 1.0x/1.0x neutral matchup vs entryT2Weapon
let earlyT2Rookie = null;
let earlyT2Stage1 = null;
for (let attempt = 0; attempt < 120 && (!earlyT2Rookie || !earlyT2Stage1); attempt++) {
  const lad = BattleSystem.generateRivals(2);
  if (!earlyT2Rookie) {
    const m0 = BattleSystem.estimateMatchup(entryT2Weapon, lad[0]);
    if (m0.pMatch.mult === 1.0 && m0.rMatch.mult === 1.0) earlyT2Rookie = lad[0];
  }
  if (!earlyT2Stage1) {
    const m1 = BattleSystem.estimateMatchup(entryT2Weapon, lad[1]);
    if (m1.pMatch.mult === 1.0 && m1.rMatch.mult === 1.0) earlyT2Stage1 = lad[1];
  }
}
assert(!!earlyT2Rookie && !!earlyT2Stage1, `Failed to roll neutral early Tier 2 rivals for ${entryEl}`);

const rngT2Entry = mulberry32(202602);
let entryVsRookieWins = 0;
let entryVsStage1Wins = 0;
for (let i = 0; i < NCROSS; i++) {
  if (simulateWeaponVsRival(entryT2Weapon, earlyT2Rookie, rngT2Entry, "none").win) entryVsRookieWins++;
  if (simulateWeaponVsRival(entryT2Weapon, earlyT2Stage1, rngT2Entry, "none").win) entryVsStage1Wins++;
}
const entryRookiePct = (entryVsRookieWins / NCROSS) * 100;
const entryStage1Pct = (entryVsStage1Wins / NCROSS) * 100;
console.log(`  Entry T2 Gate   | Entry T2 (${entryT2Weapon.name}, ${entryEl} vs neutral, PWR=${BattleSystem.getWeaponCombatPower(entryT2Weapon)}) => vs T2 Stage 0=${entryRookiePct.toFixed(1)}%, vs T2 Stage 1=${entryStage1Pct.toFixed(1)}%`);
assert(entryRookiePct > 70.0 && entryStage1Pct > 70.0,
  `Entry Tier 2 neutral weapon must exceed 70% win rate vs early Tier 2 enemies (got Stage0=${entryRookiePct.toFixed(1)}%, Stage1=${entryStage1Pct.toFixed(1)}%)`);

// 6C. Stage Curve, Gold Normalization, Zero Consecutive Duplicate Elements & Tier-Entry Guard
const expectedStageCounts = [0, 3, 5, 9, 10, 11, 11, 11, 11, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12];
for (let t = 1; t <= 20; t++) {
  const sc = BattleSystem.getStageCountForTier(t);
  assert(sc === expectedStageCounts[t], `Tier ${t} expected ${expectedStageCounts[t]} stages, got ${sc}`);
  const prizes = BattleSystem.getTierStagePrizes(t, sc);
  assert(prizes.length === sc, `Tier ${t} prizes length ${prizes.length} !== ${sc}`);
  for (let si = 1; si < sc; si++) {
    assert(prizes[si] >= prizes[si - 1], `Tier ${t} prizes not monotonic at stage ${si}: ${JSON.stringify(prizes)}`);
  }
}
const sumT1 = BattleSystem.getTierStagePrizes(1).reduce((a, b) => a + b, 0);
const sumT2 = BattleSystem.getTierStagePrizes(2).reduce((a, b) => a + b, 0);
const sumT3 = BattleSystem.getTierStagePrizes(3).reduce((a, b) => a + b, 0);
assert(sumT1 === 100 && sumT2 === 143 && sumT3 === 223, `Unexpected tier prize budgets: T1=${sumT1}, T2=${sumT2}, T3=${sumT3}`);

let streakDupes = 0;
let weaponTypeMismatches = 0;
let totalTransitionsChecked = 0;
for (let roll = 0; roll < 40; roll++) {
  for (let t = 1; t <= 20; t++) {
    const lad = BattleSystem.generateRivals(t);
    if (lad.length !== expectedStageCounts[t]) streakDupes++;
    for (let si = 0; si < lad.length; si++) {
      if (BattleSystem.getWeaponBattleType(lad[si].weapon) !== lad[si].battleType) weaponTypeMismatches++;
      if (si > 0) {
        totalTransitionsChecked++;
        if (lad[si].battleType === lad[si - 1].battleType) streakDupes++;
      }
    }
    // Also test single-rung refresh anti-streak on a random middle non-boss stage
    const midStage = Math.floor((lad.length - 1) / 2);
    const refreshed = BattleSystem.generateSingleRungRival(t, midStage, lad);
    if (midStage > 0 && refreshed.battleType === lad[midStage - 1].battleType) streakDupes++;
    if (midStage + 1 < lad.length && refreshed.battleType === lad[midStage + 1].battleType) streakDupes++;
  }
}
assert(streakDupes === 0, `Detected ${streakDupes} consecutive duplicate elements across ${totalTransitionsChecked} transitions!`);
assert(weaponTypeMismatches === 0, `Detected ${weaponTypeMismatches} rival weapon-element mismatches!`);

// Tier-Entry Element Guard for partial loadouts + full-slot exception
const woodStarter = craftWeapon("bat", "rocks", null); // WOOD
const waterStarter = craftWeapon("sponge", "rocks", null); // WATER
const fireStarter = craftWeapon("torch", "rocks", null); // FIRE
const elecStarter = craftWeapon("battery", "rocks", null); // ELECTRIC
const metalStarter = craftWeapon("pen", "rocks", null); // METAL

let entryGuardViolations = 0;
for (let r = 0; r < 120; r++) {
  const lad1 = BattleSystem.generateRivals(2, [0, 1, 2], ["fizzy"], null, {
    weapons: [woodStarter],
    rackCapacity: 1
  });
  // WOOD beats WATER -> Stage 0 must never roll WATER
  if (TypeSystem.getWeaponAttackMatchup(woodStarter, lad1[0].battleType).mult > 1.0) entryGuardViolations++;

  const lad3 = BattleSystem.generateRivals(3, [0, 1, 2, 3], ["fizzy"], null, {
    weapons: [waterStarter, fireStarter, elecStarter],
    rackCapacity: 3
  });
  // WATER beats FIRE, FIRE beats METAL, ELECTRIC beats WATER -> Stage 0 must never roll FIRE, METAL, or WATER
  if (["FIRE", "METAL", "WATER"].includes(lad3[0].battleType)) entryGuardViolations++;
}
assert(entryGuardViolations === 0, `Tier-entry element guard failed ${entryGuardViolations} times on partial loadouts!`);

// Full-slot exception: rackCapacity === MAX_RACK_SLOTS (10) & all 5 cycle elements covered -> normal roll allowed
let fullCoverCycleSeen = 0;
for (let r = 0; r < 80; r++) {
  const ladFull = BattleSystem.generateRivals(4, [0, 1, 2, 3, 4], ["fizzy"], null, {
    weapons: [woodStarter, waterStarter, fireStarter, elecStarter, metalStarter],
    rackCapacity: BattleSystem.MAX_RACK_SLOTS
  });
  if (ladFull[0].battleType !== "NEUTRAL") fullCoverCycleSeen++;
  if (ladFull[0].battleType === ladFull[1].battleType) streakDupes++;
}
assert(fullCoverCycleSeen > 10 && streakDupes === 0, `Full-slot all-element exception failed to roll cycle elements (${fullCoverCycleSeen}/80) or caused streak dupes (${streakDupes})`);

// Save Compatibility: out-of-bounds stage clamping & conquered 3-rung save upgrade
const oobSave = SaveManager.normalizeState({
  coins: 90,
  unlockedTiers: [0, 1, 2, 3],
  tierProgress: {
    "1": { clearedRungs: 3, bossDefeated: true, supplyDropClaimed: true },
    "2": { clearedRungs: 3, bossDefeated: true, supplyDropClaimed: true },
    "3": { clearedRungs: 99, bossDefeated: false, supplyDropClaimed: false }
  },
  tierLadderProgress: { "1": 3, "2": 3, "3": 99 },
  tierRivals: { "2": [{ id: "old0" }, { id: "old1" }, { id: "old2", isGateBoss: true }] },
  pendingBattle: { rival: { ladderTier: 3, ladderStage: 42 } }
}, testDefaultState);
assert(oobSave.tierProgress["1"].clearedRungs === 3 && oobSave.tierProgress["1"].bossDefeated === true, "T1 conquered clamping failed");
assert(oobSave.tierProgress["2"].clearedRungs === 5 && oobSave.tierLadderProgress["2"] === 5, `Expected conquered T2 mapped to 5/5 stages, got ${JSON.stringify(oobSave.tierProgress["2"])}`);
assert(oobSave.tierProgress["3"].clearedRungs === 8 && oobSave.tierLadderProgress["3"] === 8, `Expected unconquered T3 clamped to 8 (<9), got ${oobSave.tierProgress["3"].clearedRungs}`);
assert(!oobSave.tierRivals["2"], "Expected stale 3-rung tierRivals['2'] purged for 5-stage regeneration");
assert(oobSave.pendingBattle.rival.ladderStage === 8, `Expected pendingBattle ladderStage clamped to 8, got ${oobSave.pendingBattle.rival.ladderStage}`);

// 6D. T0 vs T1 Scaling Gate: T0 + elemental strength vs T1 rivals is EVEN/passable (0 OVERKILL),
//     while crafting with a T1 component + elemental strength unlocks OVERKILL on T1!
let t0AdvOverkillCount = 0;
let t0AdvTotal = 0;
let t1AdvOverkillCount = 0;
const t0AllWeapons = [];
for (let i = 0; i < t0Starters.length; i++) {
  for (let j = i + 1; j < t0Starters.length; j++) {
    const w = craftWeapon(t0Starters[i].id, t0Starters[j].id, null, { skipBonusTrait: true });
    if (w && !w.isAntiSynergy) t0AllWeapons.push(w);
  }
}
const t1SuppliesOnly = ITEMS.filter(it => !it.isWorkshopTool && it.tier === 1);
const t1EntryPool = [];
for (const s1 of t1SuppliesOnly) {
  for (const s0 of t0Starters) {
    const w = craftWeapon(s1.id, s0.id, null, { skipBonusTrait: true });
    if (w && !w.isAntiSynergy) t1EntryPool.push(w);
  }
}
for (let roll = 0; roll < 30; roll++) {
  const t1TestLadder = BattleSystem.generateRivals(1);
  for (const rv of t1TestLadder) {
    if (rv.isGateBoss) continue;
    for (const w0 of t0AllWeapons) {
      const m0 = BattleSystem.estimateMatchup(w0, rv);
      if (m0.pMatch.mult > 1.0) {
        t0AdvTotal++;
        const ws0 = BattleSystem.computeWagerSpec(w0, rv, 100, "low");
        if (ws0.bandLabel === "OVERKILL") t0AdvOverkillCount++;
      }
    }
    for (const w1 of t1EntryPool) {
      const m1 = BattleSystem.estimateMatchup(w1, rv);
      if (m1.pMatch.mult > 1.0) {
        const ws1 = BattleSystem.computeWagerSpec(w1, rv, 100, "low");
        if (ws1.bandLabel === "OVERKILL") t1AdvOverkillCount++;
      }
    }
  }
}
assert(t0AdvTotal > 0 && t0AdvOverkillCount === 0, `T0 weapon + elemental advantage should never be OVERKILL vs T1 enemies (got ${t0AdvOverkillCount}/${t0AdvTotal})`);
assert(t1AdvOverkillCount > 0, `T1 component weapon + elemental advantage should achieve OVERKILL vs T1 enemies (got ${t1AdvOverkillCount})`);

if (failures.length === 0) {
  pass(`Wave 1 Gate: T0+Elem vs T1=0/${t0AdvTotal} OVERKILL (T1+Elem=${t1AdvOverkillCount} OVERKILL), T1+Elem vs T2=${crossWinPct.toFixed(1)}% (close loss ${avgLossEnemyHpPct.toFixed(1)}% HP left), Entry T2 Neutral=${entryStage1Pct.toFixed(1)}% (>70%), ${totalTransitionsChecked} stage transitions w/ 0 element streaks, tier-entry guard & OOB save clamping verified`);
}

console.log("");
if (failures.length > 0) {
  console.log(`SIMULATION FAILED WITH ${failures.length} ISSUE(S)!`);
  process.exit(1);
}
console.log("ALL SIM_COMBAT CHECKS PASSED!");
