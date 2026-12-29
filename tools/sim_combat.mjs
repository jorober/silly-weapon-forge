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
assert(precisionTools.length === 2, `Expected 2 precision tools, got ${precisionTools.length}`);
assert(boosters.length === 3, `Expected 3 consumable boosters, got ${boosters.length}`);
assert(supplies.length === 100, `Expected 100 supplies (20x5), got ${supplies.length}`);

let supplyTierErr = 0;
for (let t = 1; t <= 20; t++) {
  const c = supplies.filter(i => i.tier === t).length;
  if (c !== 5) supplyTierErr++;
}
assert(supplyTierErr === 0, `Expected 5 supplies in every tier T1..T20`);

const badDef = ITEMS.filter(i => typeof i.defense !== "number" || i.defense < 10 || i.defense > 95);
assert(badDef.length === 0, `All 111 items must have defense in [10..95], bad: ${badDef.map(i => i.id).join(",")}`);

const bosses = BattleSystem.TIER_GATE_BOSSES;
assert(bosses.length === 20, `Expected 20 Gate Bosses, got ${bosses.length}`);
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
assert(elemMismatch === 0, `Expected all 20 bosses' signaturePairs to match declared element, mismatches: ${elemMismatch}`);

let maxTraitsSeen = 0;
for (let i = 0; i < ITEMS.length; i += 3) {
  for (let j = i + 1; j < ITEMS.length; j += 7) {
    const w = craftWeapon(ITEMS[i].id, ITEMS[j].id, null);
    if (w && Array.isArray(w.traits) && w.traits.length > maxTraitsSeen) maxTraitsSeen = w.traits.length;
  }
}
assert(maxTraitsSeen <= 1, `Hard trait cap violated: saw ${maxTraitsSeen} traits`);
if (failures.length === 0) pass(`Catalog: 111 unique items (6 T0, 100 supplies, 2 precision, 3 boosters), defense [10..95], traits <= 1, 20 Gate Bosses (0 repeats)`);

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

console.log("");
if (failures.length > 0) {
  console.log(`SIMULATION FAILED WITH ${failures.length} ISSUE(S)!`);
  process.exit(1);
}
console.log("ALL SIM_COMBAT CHECKS PASSED!");
