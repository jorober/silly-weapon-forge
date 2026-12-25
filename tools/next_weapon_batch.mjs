#!/usr/bin/env node
// Silly Weapon Forge v3 - Next Weapon Batch Prompt Generator
// Zero external dependencies. Reads src/items.js, src/recipes.js, cutouts, and sheets_manifest.json.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const ITEMS_JS = path.join(ROOT, 'src', 'items.js');
const RECIPES_JS = path.join(ROOT, 'src', 'recipes.js');
const CUTOUT_DIR = path.join(ROOT, 'assets', 'hd_weapons_cutout');
const RAW_DIR = path.join(ROOT, 'assets', 'hd_weapons_raw');
const SHEETS_DIR = path.join(ROOT, 'assets', 'hd_weapons_sheets');
const MANIFEST_PATH = path.join(SHEETS_DIR, 'sheets_manifest.json');

// ============================================================================
// EDITABLE STYLE TEMPLATE (update this block if your Weapon Art Bible changes)
// ============================================================================
const STYLE_TEMPLATE = (grid) => {
  const count = grid * grid;
  const gridWord = `${grid}x${grid}`;
  const layoutDesc = grid === 2
    ? 'a clean 2x2 grid (Top-Left, Top-Right, Bottom-Left, Bottom-Right)'
    : grid === 3
      ? 'a clean 3x3 grid (Row 1 Left/Center/Right, Row 2 Left/Center/Right, Row 3 Left/Center/Right)'
      : 'a clean 4x4 grid (R1C1 through R4C4, left-to-right, top-to-bottom)';
  return [
    `Generate ONE single 1:1 square image containing EXACTLY ${count} completely separate floating weapon sprites arranged cleanly in ${layoutDesc}.`,
    ``,
    `ART STYLE — Saturday-Morning HD Cartoon (Bold Ink & Cel-Shaded):`,
    `High-craft modern 2D animated-comedy game item sprites (Cuphead / Brawl Stars 2D icon art / modern Cartoon Network energy — crisp smooth high-definition cartoon illustration, NOT pixel art!). Bold, confident dark plum-black (#120D1D) ink outlines with dynamic tapered line weight, vibrant saturated colors, crisp two-tone cel-shading, glossy white comic specular highlights, lively exaggerated cartoon proportions, and unmistakable slapstick sight-gag humor. Strictly NO pixel grid, NO pixelation, NO dithering, NO muddy painterly blur — pure crisp HD Saturday-morning cartoon art.`,
    ``,
    `COMEDY & DESIGN RULES:`,
    `- Fuse the physical absurdity of BOTH items into one hilarious DIY contraption (crooked silver duct tape, bolts, sagging fabric, clashing materials, oversized valves).`,
    `- Bake tiny micro-storytelling props directly onto the weapon (crumbs, sweat drops, sparks, oozing drips, loose springs, panic lines).`,
    `- Push expressive cartoon faces (googly eyes, panicked expressions, attitude) wherever a creature/object suits it.`,
    `- Diagonal hero framing (pointing upper-right) so every silhouette reads punchy even at thumbnail size.`,
    ``,
    `LAYOUT & TECHNICAL SPEC (STRICT):`,
    `- Aspect ratio: 1:1 square, clean ${gridWord} layout with EXACTLY ${count} standalone weapons.`,
    `- Generous wide empty #F6F3EC margin around the outer border AND wide empty #F6F3EC gutters separating every row and column so NO parts, sparks, feathers, drips, or tips touch or overlap another cell!`,
    `- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) background across the entire canvas.`,
    `- STRICTLY FORBIDDEN: NO grid lines, NO dividing lines, NO crosshairs, NO boxes, NO borders, NO frames, NO ground/cast/oval shadows underneath any weapon, NO scenery, NO hands/characters holding weapons, NO text, NO labels, NO numbers, NO letters, NO watermarks.`
  ].join('\n');
};

function parseArgs(argv) {
  const opts = {
    grid: 3,
    sheets: 3,
    tier: 'auto',
    item: null,
    out: null,
    register: false,
    stats: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--grid') opts.grid = Number(argv[++i]);
    else if (a === '--sheets') opts.sheets = Number(argv[++i]);
    else if (a === '--tier') opts.tier = String(argv[++i] || 'auto').toLowerCase();
    else if (a === '--item') opts.item = String(argv[++i] || '').trim();
    else if (a === '--out') opts.out = String(argv[++i] || '').trim();
    else if (a === '--register') opts.register = true;
    else if (a === '--stats') opts.stats = true;
    else if (a === '--help' || a === '-h') {
      console.log('Usage: node tools/next_weapon_batch.mjs [--grid 2|3|4] [--sheets N] [--tier auto|starter|t1|t2|t3|t4|t5] [--item <id>] [--out <path>] [--register] [--stats]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  if (![2, 3, 4].includes(opts.grid)) throw new Error(`Invalid --grid ${opts.grid} (expected 2, 3, or 4)`);
  if (!Number.isInteger(opts.sheets) || opts.sheets < 1) throw new Error(`Invalid --sheets ${opts.sheets}`);
  if (!['auto', 'starter', 't1', 't2', 't3', 't4', 't5'].includes(opts.tier)) {
    throw new Error(`Invalid --tier ${opts.tier}`);
  }
  return opts;
}

function canonKey(a, b) {
  return a < b ? `${a}+${b}` : `${b}+${a}`;
}

function loadGameData() {
  const itemsCode = fs.readFileSync(ITEMS_JS, 'utf8');
  const recipesCode = fs.readFileSync(RECIPES_JS, 'utf8');
  const fn = new Function(`${itemsCode}\n${recipesCode}\nreturn { TIERS, ITEMS, STAR_RECIPES };`);
  const { TIERS, ITEMS, STAR_RECIPES } = fn();
  const itemMap = new Map(ITEMS.map((it) => [it.id, it]));
  return { TIERS, ITEMS, itemMap, STAR_RECIPES };
}

function loadClaimedState(itemMap) {
  const cutoutKeys = new Set();
  const manifestClaimed = new Set();
  const rawKeys = new Set();
  let manifestData = { sheets: [] };

  if (fs.existsSync(CUTOUT_DIR)) {
    for (const f of fs.readdirSync(CUTOUT_DIR)) {
      if (!f.toLowerCase().endsWith('.png')) continue;
      const stem = f.slice(0, -4);
      const parts = stem.split('+');
      if (parts.length === 2 && itemMap.has(parts[0]) && itemMap.has(parts[1]) && parts[0] !== parts[1]) {
        cutoutKeys.add(canonKey(parts[0], parts[1]));
      }
    }
  }

  if (fs.existsSync(RAW_DIR)) {
    for (const f of fs.readdirSync(RAW_DIR)) {
      if (!/\.(jpg|jpeg|png|webp)$/i.test(f)) continue;
      const stem = f.replace(/\.(jpg|jpeg|png|webp)$/i, '');
      const parts = stem.split('+');
      if (parts.length === 2 && itemMap.has(parts[0]) && itemMap.has(parts[1]) && parts[0] !== parts[1]) {
        rawKeys.add(canonKey(parts[0], parts[1]));
      }
    }
  }

  if (fs.existsSync(MANIFEST_PATH)) {
    manifestData = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    for (const entry of manifestData.sheets || []) {
      for (const rk of entry.keys || []) {
        const trimmed = String(rk || '').trim();
        if (!trimmed || trimmed === '_' || trimmed.toLowerCase() === 'skip') continue;
        const parts = trimmed.split('+');
        if (parts.length === 2 && itemMap.has(parts[0]) && itemMap.has(parts[1]) && parts[0] !== parts[1]) {
          manifestClaimed.add(canonKey(parts[0], parts[1]));
        }
      }
    }
  }

  const allClaimed = new Set([...cutoutKeys, ...manifestClaimed, ...rawKeys]);
  return { cutoutKeys, manifestClaimed, rawKeys, allClaimed, manifestData };
}

function getNextBatchNumber(manifestData) {
  let maxNum = 0;
  for (const entry of manifestData.sheets || []) {
    const m = /^batch_(\d+)\./i.exec(String(entry.file || ''));
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  return maxNum + 1;
}

function cellLabels(grid) {
  if (grid === 2) return ['Top-Left', 'Top-Right', 'Bottom-Left', 'Bottom-Right'];
  if (grid === 3) {
    return [
      'Row 1 Left', 'Row 1 Center', 'Row 1 Right',
      'Row 2 Left', 'Row 2 Center', 'Row 2 Right',
      'Row 3 Left', 'Row 3 Center', 'Row 3 Right',
    ];
  }
  const labels = [];
  for (let r = 1; r <= 4; r++) {
    for (let c = 1; c <= 4; c++) labels.push(`R${r}C${c}`);
  }
  return labels;
}

function buildStats(ITEMS, STAR_RECIPES, cutoutKeys, allClaimed) {
  const starKeys = Object.keys(STAR_RECIPES);
  const starters = ITEMS.filter((i) => i.starter).map((i) => i.id);
  const countPairSet = (idsA, idsB, same, keySet) => {
    let total = 0;
    let covered = 0;
    for (let i = 0; i < idsA.length; i++) {
      const startJ = same ? i + 1 : 0;
      for (let j = startJ; j < idsB.length; j++) {
        total++;
        if (keySet.has(canonKey(idsA[i], idsB[j]))) covered++;
      }
    }
    return { covered, total };
  };

  const t1 = ITEMS.filter((i) => i.tier === 1).map((i) => i.id);
  const t2 = ITEMS.filter((i) => i.tier === 2).map((i) => i.id);
  const totalPairs = (ITEMS.length * (ITEMS.length - 1)) / 2;
  const starDone = starKeys.filter((k) => cutoutKeys.has(k)).length;
  const starterStat = countPairSet(starters, starters, true, cutoutKeys);
  const t1t1Stat = countPairSet(t1, t1, true, cutoutKeys);
  const t1t2Stat = countPairSet(t1, t2, false, cutoutKeys);
  const t2t2Stat = countPairSet(t2, t2, true, cutoutKeys);

  const perItem = new Map(ITEMS.map((i) => [i.id, 0]));
  for (const k of cutoutKeys) {
    const [a, b] = k.split('+');
    if (perItem.has(a)) perItem.set(a, perItem.get(a) + 1);
    if (perItem.has(b)) perItem.set(b, perItem.get(b) + 1);
  }
  const fewest = [...perItem.entries()]
    .sort((x, y) => x[1] - y[1] || x[0].localeCompare(y[0]))
    .slice(0, 12);

  const pendingOnly = allClaimed.size - cutoutKeys.size;
  const lines = [
    `=== Silly Weapon Forge — Bespoke HD Weapon Coverage ===`,
    `Cutouts on disk:   ${cutoutKeys.size} / ${totalPairs} (${((cutoutKeys.size / totalPairs) * 100).toFixed(2)}%)`,
    `Pending in manifest: ${pendingOnly} (total claimed: ${allClaimed.size})`,
    `Star Recipes:      ${starDone} / ${starKeys.length}`,
    `Starter-8 x 8:     ${starterStat.covered} / ${starterStat.total} (${((starterStat.covered / starterStat.total) * 100).toFixed(1)}%)`,
    `T1 x T1:           ${t1t1Stat.covered} / ${t1t1Stat.total} (${((t1t1Stat.covered / t1t1Stat.total) * 100).toFixed(1)}%)`,
    `T1 x T2:           ${t1t2Stat.covered} / ${t1t2Stat.total} (${((t1t2Stat.covered / t1t2Stat.total) * 100).toFixed(1)}%)`,
    `T2 x T2:           ${t2t2Stat.covered} / ${t2t2Stat.total} (${((t2t2Stat.covered / t2t2Stat.total) * 100).toFixed(1)}%)`,
    ``,
    `Milestones:`,
    `  -> 1,000 weapons: ${Math.max(0, 1000 - allClaimed.size)} left (~${Math.ceil(Math.max(0, 1000 - allClaimed.size) / 9)} sheets @ 3x3, or ~${Math.ceil(Math.max(0, 1000 - allClaimed.size) / 16)} sheets @ 4x4)`,
    `  -> 2,000 weapons: ${Math.max(0, 2000 - allClaimed.size)} left (~${Math.ceil(Math.max(0, 2000 - allClaimed.size) / 9)} sheets @ 3x3, or ~${Math.ceil(Math.max(0, 2000 - allClaimed.size) / 16)} sheets @ 4x4)`,
    ``,
    `Items with fewest bespoke HD combos:`,
    ...fewest.map(([id, c]) => `  - ${id}: ${c}`),
  ];
  return lines.join('\n');
}

function selectPairs(ITEMS, itemMap, allClaimed, opts) {
  const needed = opts.sheets * opts.grid * opts.grid;
  const itemCounts = new Map(ITEMS.map((i) => [i.id, 0]));
  for (const k of allClaimed) {
    const [a, b] = k.split('+');
    if (itemCounts.has(a)) itemCounts.set(a, itemCounts.get(a) + 1);
    if (itemCounts.has(b)) itemCounts.set(b, itemCounts.get(b) + 1);
  }

  if (opts.item && !itemMap.has(opts.item)) {
    throw new Error(`Unknown item ID for --item: ${opts.item}`);
  }

  const allUnclaimed = [];
  for (let i = 0; i < ITEMS.length; i++) {
    for (let j = i + 1; j < ITEMS.length; j++) {
      const a = ITEMS[i];
      const b = ITEMS[j];
      const key = canonKey(a.id, b.id);
      if (allClaimed.has(key)) continue;
      if (opts.item && a.id !== opts.item && b.id !== opts.item) continue;

      const maxT = Math.max(a.tier, b.tier);
      const minT = Math.min(a.tier, b.tier);
      const bothStarter = !!(a.starter && b.starter);

      if (opts.tier === 'starter' && !bothStarter) continue;
      if (opts.tier === 't1' && maxT !== 1) continue;
      if (opts.tier === 't2' && maxT !== 2) continue;
      if (opts.tier === 't3' && maxT !== 3) continue;
      if (opts.tier === 't4' && maxT !== 4) continue;
      if (opts.tier === 't5' && maxT !== 5) continue;

      allUnclaimed.push({ key, a: a.id < b.id ? a : b, b: a.id < b.id ? b : a, minT, maxT, bothStarter });
    }
  }

  const picked = [];
  const pickedSet = new Set();

  const pickBestFromPool = (pool) => {
    let bestIdx = -1;
    let bestScore = null;
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (pickedSet.has(p.key)) continue;
      const ca = itemCounts.get(p.a.id) || 0;
      const cb = itemCounts.get(p.b.id) || 0;
      const score = [
        ca + cb,
        Math.max(ca, cb),
        -((p.a.silly || 0) + (p.b.silly || 0)),
        p.key,
      ];
      if (!bestScore || compareTuples(score, bestScore) < 0) {
        bestScore = score;
        bestIdx = i;
      }
    }
    if (bestIdx < 0) return false;
    const chosen = pool[bestIdx];
    picked.push(chosen);
    pickedSet.add(chosen.key);
    itemCounts.set(chosen.a.id, (itemCounts.get(chosen.a.id) || 0) + 1);
    itemCounts.set(chosen.b.id, (itemCounts.get(chosen.b.id) || 0) + 1);
    return true;
  };

  const compareTuples = (x, y) => {
    for (let i = 0; i < x.length; i++) {
      if (x[i] < y[i]) return -1;
      if (x[i] > y[i]) return 1;
    }
    return 0;
  };

  if (opts.tier !== 'auto') {
    while (picked.length < needed && pickBestFromPool(allUnclaimed)) { /* loop */ }
    return picked;
  }

  // Bucket 1: Finish all Starter-8 x Starter-8 pairs first
  const starterPool = allUnclaimed.filter((p) => p.bothStarter);
  while (picked.length < needed && pickBestFromPool(starterPool)) { /* loop */ }

  // Bucket 2: Cover any item currently at 0 bespoke HD combos (paired with T1/T2 comedy items)
  while (picked.length < needed) {
    const zeroItems = [...itemCounts.entries()].filter(([, c]) => c === 0).map(([id]) => id);
    if (zeroItems.length === 0) break;
    const zeroSet = new Set(zeroItems);
    const zeroPool = allUnclaimed.filter(
      (p) => !pickedSet.has(p.key) && (zeroSet.has(p.a.id) || zeroSet.has(p.b.id)) && Math.max(p.a.tier, p.b.tier) <= 2
    );
    const fallbackPool = zeroPool.length > 0
      ? zeroPool
      : allUnclaimed.filter((p) => !pickedSet.has(p.key) && (zeroSet.has(p.a.id) || zeroSet.has(p.b.id)));
    if (!pickBestFromPool(fallbackPool)) break;
  }

  // Bucket 3: Tier order (T1xT1, T1xT2, T2xT2, T1xT3, T2xT3, T3xT3, ..., T5xT5)
  const tierOrder = [];
  for (let maxT = 1; maxT <= 5; maxT++) {
    for (let minT = 1; minT <= maxT; minT++) {
      tierOrder.push([minT, maxT]);
    }
  }
  for (const [minT, maxT] of tierOrder) {
    if (picked.length >= needed) break;
    const pool = allUnclaimed.filter((p) => p.minT === minT && p.maxT === maxT);
    while (picked.length < needed && pickBestFromPool(pool)) { /* loop */ }
  }

  return picked;
}

function formatMarkdown(sheetsOut, opts, registered) {
  const labels = cellLabels(opts.grid);
  const perSheet = opts.grid * opts.grid;
  const lines = [
    `# Next HD Weapon Batch Prompt Pack (${sheetsOut.length} × ${opts.grid}×${opts.grid} = ${sheetsOut.reduce((s, x) => s + x.pairs.length, 0)} weapons)`,
    ``,
    `- **Tier mode:** \`${opts.tier}\`${opts.item ? ` | **Item filter:** \`${opts.item}\`` : ''}`,
    `- **Grid:** \`${opts.grid}×${opts.grid}\` (${perSheet} cells/sheet)`,
    `- **Manifest status:** ${registered ? 'Already registered in `assets/hd_weapons_sheets/sheets_manifest.json` — just save each generated JPG to `assets/hd_weapons_sheets/<file>` and run `tools/pack_hd_weapons.ps1`.' : 'Dry run (NOT registered yet). Paste the JSON snippets below into `assets/hd_weapons_sheets/sheets_manifest.json` or re-run with `--register`.'}`,
    ``,
  ];

  const manifestSnippets = [];

  for (let si = 0; si < sheetsOut.length; si++) {
    const sh = sheetsOut[si];
    lines.push(`---`);
    lines.push(``);
    lines.push(`## Sheet ${si + 1}: \`${sh.file}\``);
    lines.push(``);
    lines.push(`Save generated image to: \`assets/hd_weapons_sheets/${sh.file}\``);
    lines.push(``);
    lines.push('```text');
    lines.push(STYLE_TEMPLATE(opts.grid));
    lines.push('');
    lines.push(`CELL ASSIGNMENTS (EXACTLY ${sh.pairs.length} standalone weapons):`);
    for (let ci = 0; ci < sh.pairs.length; ci++) {
      const p = sh.pairs[ci];
      const lbl = labels[ci] || `Cell ${ci + 1}`;
      lines.push(
        `- ${lbl} [${p.key}]: "${p.a.name}" (${p.a.tag}: ${p.a.flavor}) + "${p.b.name}" (${p.b.tag}: ${p.b.flavor}) — fuse their physical absurdity into one hilarious DIY weapon with micro-storytelling props.`
      );
    }
    if (sh.pairs.length < perSheet) {
      for (let ci = sh.pairs.length; ci < perSheet; ci++) {
        lines.push(`- ${labels[ci]} [skip]: Leave completely blank #F6F3EC.`);
      }
    }
    lines.push('```');
    lines.push(``);

    const paddedKeys = sh.pairs.map((p) => p.key);
    while (paddedKeys.length < perSheet) paddedKeys.push('skip');
    manifestSnippets.push({ file: sh.file, grid: opts.grid, keys: paddedKeys });
  }

  if (!registered) {
    lines.push(`---`);
    lines.push(``);
    lines.push(`## Ready-to-Paste \`sheets_manifest.json\` Entries`);
    lines.push(``);
    lines.push('```json');
    lines.push(manifestSnippets.map((m) => JSON.stringify(m)).join(',\n'));
    lines.push('```');
    lines.push(``);
  }

  return lines.join('\n');
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { ITEMS, itemMap, STAR_RECIPES } = loadGameData();
  const { cutoutKeys, allClaimed, manifestData } = loadClaimedState(itemMap);

  if (opts.stats) {
    console.log(buildStats(ITEMS, STAR_RECIPES, cutoutKeys, allClaimed));
    return;
  }

  const picked = selectPairs(ITEMS, itemMap, allClaimed, opts);
  if (picked.length === 0) {
    console.log('No unclaimed pairs matched your filters.');
    return;
  }

  const perSheet = opts.grid * opts.grid;
  const startNum = getNextBatchNumber(manifestData);
  const sheetsOut = [];
  for (let i = 0; i < picked.length; i += perSheet) {
    const num = String(startNum + sheetsOut.length).padStart(3, '0');
    sheetsOut.push({
      file: `batch_${num}.jpg`,
      grid: opts.grid,
      pairs: picked.slice(i, i + perSheet),
    });
  }

  if (opts.register) {
    manifestData.sheets = manifestData.sheets || [];
    for (const sh of sheetsOut) {
      const paddedKeys = sh.pairs.map((p) => p.key);
      while (paddedKeys.length < perSheet) paddedKeys.push('skip');
      manifestData.sheets.push({
        file: sh.file,
        grid: opts.grid,
        keys: paddedKeys,
      });
    }
    fs.mkdirSync(SHEETS_DIR, { recursive: true });
    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifestData, null, 2) + '\n', 'utf8');
  }

  const md = formatMarkdown(sheetsOut, opts, opts.register);
  if (opts.out) {
    const outAbs = path.isAbsolute(opts.out) ? opts.out : path.join(ROOT, opts.out);
    fs.mkdirSync(path.dirname(outAbs), { recursive: true });
    fs.writeFileSync(outAbs, md, 'utf8');
    console.log(`Wrote ${sheetsOut.length} sheet(s) (${picked.length} unique weapons) -> ${opts.out}${opts.register ? ' [registered in sheets_manifest.json]' : ''}`);
  } else {
    console.log(md);
  }
}

main();
