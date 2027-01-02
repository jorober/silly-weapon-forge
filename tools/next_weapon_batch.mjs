#!/usr/bin/env node
// Silly Weapon Forge v6 - Next Weapon Batch Selector & Prompt Generator
// Zero external dependencies. Reads src/items.js, src/recipes.js, src/combo_descs.js,
// cutouts, and assets/hd_weapons_sheets/sheets_manifest.json.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT = path.resolve(__dirname, '..');

export const ITEMS_JS = path.join(ROOT, 'src', 'items.js');
export const RECIPES_JS = path.join(ROOT, 'src', 'recipes.js');
export const COMBO_DESCS_JS = path.join(ROOT, 'src', 'combo_descs.js');
export const CUTOUT_DIR = path.join(ROOT, 'assets', 'hd_weapons_cutout');
export const RAW_DIR = path.join(ROOT, 'assets', 'hd_weapons_raw');
export const SHEETS_DIR = path.join(ROOT, 'assets', 'hd_weapons_sheets');
export const MANIFEST_PATH = path.join(SHEETS_DIR, 'sheets_manifest.json');
export const STYLE_ANCHOR_PATH = path.join(
  SHEETS_DIR,
  '.batch_jobs',
  'style_anchor_clean_v1.jpg'
);

export function canonKey(a, b) {
  return a < b ? `${a}+${b}` : `${b}+${a}`;
}

export function cellLabels(grid) {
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

export function buildStyleHeader(grid, useAnchorRef = true) {
  const count = grid * grid;
  const gridWord = `${grid}x${grid}`;
  const layoutDesc = grid === 2
    ? 'a clean 2x2 grid (Top-Left, Top-Right, Bottom-Left, Bottom-Right)'
    : grid === 3
      ? 'a clean 3x3 grid (Row 1 Left/Center/Right, Row 2 Left/Center/Right, Row 3 Left/Center/Right)'
      : 'a clean 4x4 grid (R1C1 through R4C4, left-to-right, top-to-bottom)';

  const anchorClause = useAnchorRef
    ? ' matching the exact fine material-tinted line weight, clean cel-shading, color harmony, and comedy craft of the attached 4-item reference style sheet'
    : '';

  return [
    `Generate ONE single 1:1 square 2048x2048 image containing EXACTLY ${count} completely separate floating weapon sprites arranged cleanly in ${layoutDesc}.`,
    ``,
    `ART STYLE — Clean Refined HD Cartoon Illustration (Fine Material-Tinted Linework & Crisp Cel-Shading):`,
    `High-craft modern 2D animated-comedy game item sprites${anchorClause} — crisp, clean, smooth high-definition cartoon illustration (NOT pixel art, and NOT thick black sticker outlines!).`,
    `- LINEWORK (CRITICAL): Use refined, clean, medium-thin tapered outlines COLOR-TINTED to each local material just like the attached reference sheet (warm golden-umber ink on sponge/wood/banana, cool icy slate-blue ink on translucent plastic/glass/water/bubbles, deep rose/crimson ink on pink gum/red rubber, crisp dark gunmetal on steel — STRICTLY NO thick heavy black marker borders, and NO black outlines around flames, lasers, or glowing effects!).`,
    `- SHADING & SURFACE: Vibrant harmonious colors, clean two-tone cel-shading with subtle material texture (sponge pores, wood grain, glossy bubbles), crisp white specular highlights, and delicate thin exterior motion ticks or tiny sparkle accents. Strictly NO pixel grid, NO pixelation, NO dithering, NO muddy blur.`,
    ``,
    `COMEDY & FUSION RULES:`,
    `- INVENTIVE SILHOUETTE FUSION (CRITICAL): Morph, weld, stuff, dip, carve, embed, or mechanically integrate BOTH items into one clever, unified cartoon weapon — vary the fusion technique across cells (e.g., item A shooting/spewing item B, item A made out of item B's material, item B built into item A's body, absurd mechanical/magical hybrid).`,
    `- NO LAZY DUCT-TAPE OR STRING DEFAULT: Do NOT lazily strap two separate intact items together with silver duct tape, twine, or string unless duct tape or string/rope is one of the items or explicitly described in that cell!`,
    `- Bake tiny micro-storytelling props directly onto the weapon (crumbs, sweat drops, sparks, oozing drips, loose springs, panic lines).`,
    `- Push expressive cartoon faces (googly eyes, panicked expressions, attitude) wherever a creature or character-item suits it.`,
    `- Diagonal hero framing (pointing upper-right, primary grip/handle near bottom-left) so every silhouette reads punchy even at thumbnail size.`,
    ``,
    `LAYOUT & TECHNICAL SPEC (STRICT):`,
    `- Aspect ratio: 1:1 square, clean ${gridWord} layout with EXACTLY ${count} standalone weapons, each strictly centered inside its own cell.`,
    `- Generous wide empty #F6F3EC outer margin AND wide empty #F6F3EC gutters separating every row and column so NO parts, sparks, beams, feathers, drips, or tips touch or cross into another cell!`,
    `- Keep all light beams, splashes, sparks, and motion ticks compact and fading out well inside each cell — NEVER let flashlight/laser beams extend to the outer canvas border!`,
    `- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) background across the entire canvas.`,
    `- STRICTLY FORBIDDEN: NO grid lines, NO dividing lines, NO crosshairs, NO boxes, NO borders, NO frames, NO ground/cast/oval shadows underneath any weapon, NO scenery, NO hands/characters holding weapons, NO readable text, NO comic sound-effect words ("pop", "zap", "bang"), NO labels, NO numbers, NO letters, NO watermarks.`,
  ].join('\n');
}

export function buildSheetPrompt(pairs, grid, COMBO_DESCS, useAnchorRef = true) {
  const labels = cellLabels(grid);
  const perSheet = grid * grid;
  const lines = [
    buildStyleHeader(grid, useAnchorRef),
    '',
    `CELL ASSIGNMENTS (EXACTLY ${pairs.length} standalone weapons — follow each cell's exact position and sight gag):`,
  ];
  for (let ci = 0; ci < pairs.length; ci++) {
    const p = pairs[ci];
    const lbl = labels[ci] || `Cell ${ci + 1}`;
    const desc = COMBO_DESCS[p.key];
    if (desc) {
      lines.push(
        `- ${lbl}: "${p.a.name}" + "${p.b.name}" — ${desc}`
      );
    } else {
      lines.push(
        `- ${lbl}: "${p.a.name}" (${p.a.tag}: ${p.a.flavor}) + "${p.b.name}" (${p.b.tag}: ${p.b.flavor}) — fuse their physical absurdity into one hilarious DIY weapon with micro-storytelling props.`
      );
    }
  }
  if (pairs.length < perSheet) {
    for (let ci = pairs.length; ci < perSheet; ci++) {
      lines.push(`- ${labels[ci]}: Leave completely blank solid #F6F3EC.`);
    }
  }
  return lines.join('\n');
}

export function loadGameData() {
  const itemsCode = fs.readFileSync(ITEMS_JS, 'utf8');
  const recipesCode = fs.readFileSync(RECIPES_JS, 'utf8');
  const descsCode = fs.existsSync(COMBO_DESCS_JS) ? fs.readFileSync(COMBO_DESCS_JS, 'utf8') : 'const COMBO_DESCS = {};';
  const fn = new Function(
    `${itemsCode}\n${recipesCode}\n${descsCode}\nreturn { TIERS, ITEMS, STAR_RECIPES, COMBO_DESCS };`
  );
  const { TIERS, ITEMS, STAR_RECIPES, COMBO_DESCS } = fn();
  const itemMap = new Map(ITEMS.map((it) => [it.id, it]));
  return { TIERS, ITEMS, itemMap, STAR_RECIPES, COMBO_DESCS };
}

export function loadClaimedState(itemMap, includeMissingManifest = false) {
  const cutoutKeys = new Set();
  const rawKeys = new Set();
  const existingSheetKeys = new Set();
  const missingManifestKeys = new Set();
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
      const sheetExists = entry.file && fs.existsSync(path.join(SHEETS_DIR, entry.file));
      for (const rk of entry.keys || []) {
        const trimmed = String(rk || '').trim();
        if (!trimmed || trimmed === '_' || trimmed.toLowerCase() === 'skip') continue;
        const parts = trimmed.split('+');
        if (parts.length === 2 && itemMap.has(parts[0]) && itemMap.has(parts[1]) && parts[0] !== parts[1]) {
          const ck = canonKey(parts[0], parts[1]);
          if (sheetExists) existingSheetKeys.add(ck);
          else missingManifestKeys.add(ck);
        }
      }
    }
  }

  const doneOnDisk = new Set([...cutoutKeys, ...rawKeys, ...existingSheetKeys]);
  const allClaimed = includeMissingManifest
    ? new Set([...doneOnDisk, ...missingManifestKeys])
    : new Set([...doneOnDisk]);

  return { cutoutKeys, rawKeys, existingSheetKeys, missingManifestKeys, doneOnDisk, allClaimed, manifestData };
}

export function getNextBatchNumber(manifestData, prefix = 'batch') {
  let maxNum = 0;
  const re = new RegExp(`^${prefix}_(\\d+)\\.`, 'i');
  for (const entry of manifestData.sheets || []) {
    const m = re.exec(String(entry.file || ''));
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  if (fs.existsSync(SHEETS_DIR)) {
    for (const f of fs.readdirSync(SHEETS_DIR)) {
      const m = re.exec(f);
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    }
  }
  return maxNum + 1;
}

function compareTuples(x, y) {
  for (let i = 0; i < x.length; i++) {
    if (x[i] < y[i]) return -1;
    if (x[i] > y[i]) return 1;
  }
  return 0;
}

/**
 * Selects unclaimed weapon pairs and packs them into diversity-balanced sheets
 * so the same item rarely appears twice on the same sheet (prevents cross-cell bleed).
 */
export function selectSheets(ITEMS, itemMap, claimedSet, opts) {
  const grid = opts.grid || 3;
  const perSheet = grid * grid;
  const maxSheets = opts.sheets || 1;
  const maxTier = Number.isInteger(opts.maxTier) ? opts.maxTier : 20;
  const minTierFilter = Number.isInteger(opts.minTier) ? opts.minTier : 0;

  if (opts.item && !itemMap.has(opts.item)) {
    throw new Error(`Unknown item ID for --item: ${opts.item}`);
  }

  const globalItemCounts = new Map(ITEMS.map((i) => [i.id, 0]));
  for (const k of claimedSet) {
    const [a, b] = k.split('+');
    if (globalItemCounts.has(a)) globalItemCounts.set(a, globalItemCounts.get(a) + 1);
    if (globalItemCounts.has(b)) globalItemCounts.set(b, globalItemCounts.get(b) + 1);
  }

  const pool = [];
  for (let i = 0; i < ITEMS.length; i++) {
    for (let j = i + 1; j < ITEMS.length; j++) {
      const a = ITEMS[i];
      const b = ITEMS[j];
      const key = canonKey(a.id, b.id);
      if (claimedSet.has(key)) continue;
      if (opts.item && a.id !== opts.item && b.id !== opts.item) continue;

      const pairMaxT = Math.max(a.tier, b.tier);
      const pairMinT = Math.min(a.tier, b.tier);
      const bothStarter = !!(a.starter && b.starter);

      if (opts.tier === 'starter' && !bothStarter) continue;
      if (opts.tier && opts.tier !== 'auto' && opts.tier !== 'starter') {
        const m = /^t(\d+)$/i.exec(opts.tier);
        if (m && pairMaxT !== Number(m[1])) continue;
      }
      if (pairMaxT > maxTier) continue;
      if (pairMaxT < minTierFilter) continue;

      pool.push({
        key,
        a: a.id < b.id ? a : b,
        b: a.id < b.id ? b : a,
        minT: pairMinT,
        maxT: pairMaxT,
        bothStarter,
      });
    }
  }

  const pickedKeys = new Set();
  const sheets = [];

  for (let s = 0; s < maxSheets; s++) {
    const sheetPairs = [];
    const sheetItemUse = new Map();

    for (let slot = 0; slot < perSheet; slot++) {
      let bestIdx = -1;
      let bestScore = null;

      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        if (pickedKeys.has(p.key)) continue;

        const useA = sheetItemUse.get(p.a.id) || 0;
        const useB = sheetItemUse.get(p.b.id) || 0;
        const sheetRepeatPenalty = useA + useB; // Strongly prefer 0 repeats on the same sheet!

        const ga = globalItemCounts.get(p.a.id) || 0;
        const gb = globalItemCounts.get(p.b.id) || 0;
        const hasZeroItem = (ga === 0 || gb === 0) ? 0 : 1;

        // Priority order:
        // 1. Keep sheet diverse (avoid repeating items on same grid to prevent bleed)
        // 2. Finish Starter-only pairs first
        // 3. Cover items with 0 bespoke HD combos
        // 4. Lower maxTier first (player progression order: T0->T4->T8->T12->T16->T20)
        // 5. Lower minTier, then least-covered items globally, then silliness
        const score = [
          sheetRepeatPenalty,
          p.bothStarter ? 0 : 1,
          hasZeroItem,
          p.maxT,
          p.minT,
          ga + gb,
          Math.max(ga, gb),
          -((p.a.silly || 0) + (p.b.silly || 0)),
          p.key,
        ];

        if (!bestScore || compareTuples(score, bestScore) < 0) {
          bestScore = score;
          bestIdx = i;
        }
      }

      if (bestIdx < 0) break;
      const chosen = pool[bestIdx];
      sheetPairs.push(chosen);
      pickedKeys.add(chosen.key);
      sheetItemUse.set(chosen.a.id, (sheetItemUse.get(chosen.a.id) || 0) + 1);
      sheetItemUse.set(chosen.b.id, (sheetItemUse.get(chosen.b.id) || 0) + 1);
      globalItemCounts.set(chosen.a.id, (globalItemCounts.get(chosen.a.id) || 0) + 1);
      globalItemCounts.set(chosen.b.id, (globalItemCounts.get(chosen.b.id) || 0) + 1);
    }

    if (sheetPairs.length === 0) break;
    sheets.push(sheetPairs);
  }

  return sheets;
}

export function buildStats(ITEMS, STAR_RECIPES, cutoutKeys, doneOnDisk, missingManifestKeys) {
  const starKeys = Object.keys(STAR_RECIPES);
  const totalPairs = (ITEMS.length * (ITEMS.length - 1)) / 2;
  const starDone = starKeys.filter((k) => cutoutKeys.has(k)).length;

  const bandLine = (label, maxT) => {
    let tot = 0;
    let cov = 0;
    for (let i = 0; i < ITEMS.length; i++) {
      for (let j = i + 1; j < ITEMS.length; j++) {
        if (ITEMS[i].tier <= maxT && ITEMS[j].tier <= maxT) {
          tot++;
          if (cutoutKeys.has(canonKey(ITEMS[i].id, ITEMS[j].id))) cov++;
        }
      }
    }
    const rem = tot - cov;
    const pct = ((cov / Math.max(1, tot)) * 100).toFixed(1);
    return `${label.padEnd(20)} ${String(cov).padStart(4)} / ${String(tot).padStart(4)} (${pct.padStart(5)}%) | left: ${String(rem).padStart(4)} (~${Math.ceil(rem / 9)} @ 3x3 | ~${Math.ceil(rem / 16)} @ 4x4)`;
  };

  const perItem = new Map(ITEMS.map((i) => [i.id, 0]));
  for (const k of cutoutKeys) {
    const [a, b] = k.split('+');
    if (perItem.has(a)) perItem.set(a, perItem.get(a) + 1);
    if (perItem.has(b)) perItem.set(b, perItem.get(b) + 1);
  }
  const fewest = [...perItem.entries()]
    .sort((x, y) => x[1] - y[1] || x[0].localeCompare(y[0]))
    .slice(0, 10);

  return [
    `=== Silly Weapon Forge v6 — Bespoke HD Weapon Coverage ===`,
    `Cutouts on disk:     ${cutoutKeys.size} / ${totalPairs} (${((cutoutKeys.size / totalPairs) * 100).toFixed(2)}%)`,
    `Done on disk total:  ${doneOnDisk.size} (cutouts + raw + downloaded sheets)`,
    `Missing in manifest: ${missingManifestKeys.size} (unrendered placeholder sheets)`,
    `Star Recipes:        ${starDone} / ${starKeys.length}`,
    ``,
    `Progression Wave Coverage (Cutouts on disk):`,
    `  ${bandLine('T0 (Starters):', 0)}`,
    `  ${bandLine('T0-T4  (Wave 1):', 4)}`,
    `  ${bandLine('T0-T8  (Wave 2):', 8)}`,
    `  ${bandLine('T0-T12 (Wave 3):', 12)}`,
    `  ${bandLine('T0-T16 (Wave 4):', 16)}`,
    `  ${bandLine('T0-T20 (Wave 5):', 20)}`,
    ``,
    `Items with fewest bespoke HD cutouts:`,
    ...fewest.map(([id, c]) => `  - ${id}: ${c}`),
  ].join('\n');
}

function parseArgs(argv) {
  const opts = {
    grid: 3,
    sheets: 3,
    tier: 'auto',
    maxTier: 20,
    minTier: 0,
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
    else if (a === '--max-tier') opts.maxTier = Number(argv[++i]);
    else if (a === '--min-tier') opts.minTier = Number(argv[++i]);
    else if (a === '--item') opts.item = String(argv[++i] || '').trim();
    else if (a === '--out') opts.out = String(argv[++i] || '').trim();
    else if (a === '--register') opts.register = true;
    else if (a === '--stats') opts.stats = true;
    else if (a === '--help' || a === '-h') {
      console.log('Usage: node tools/next_weapon_batch.mjs [--grid 2|3|4] [--sheets N] [--max-tier 0..20] [--tier auto|starter|t0..t20] [--item <id>] [--out <path>] [--register] [--stats]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  if (![2, 3, 4].includes(opts.grid)) throw new Error(`Invalid --grid ${opts.grid} (expected 2, 3, or 4)`);
  if (!Number.isInteger(opts.sheets) || opts.sheets < 1) throw new Error(`Invalid --sheets ${opts.sheets}`);
  return opts;
}

function formatMarkdown(sheetsOut, opts, registered, COMBO_DESCS) {
  const perSheet = opts.grid * opts.grid;
  const totalWeapons = sheetsOut.reduce((s, x) => s + x.pairs.length, 0);
  const lines = [
    `# Next HD Weapon Batch Prompt Pack (${sheetsOut.length} × ${opts.grid}×${opts.grid} = ${totalWeapons} weapons)`,
    ``,
    `- **Tier mode:** \`${opts.tier}\` (maxTier: \`T${opts.maxTier}\`)${opts.item ? ` | **Item filter:** \`${opts.item}\`` : ''}`,
    `- **Grid:** \`${opts.grid}×${opts.grid}\` (${perSheet} cells/sheet)`,
    `- **Manifest status:** ${registered ? 'Registered in `assets/hd_weapons_sheets/sheets_manifest.json`.' : 'Dry run (NOT registered yet).'}`,
    ``,
  ];

  const manifestSnippets = [];
  for (let si = 0; si < sheetsOut.length; si++) {
    const sh = sheetsOut[si];
    lines.push(`---`, ``, `## Sheet ${si + 1}: \`${sh.file}\``, ``, `Save generated image to: \`assets/hd_weapons_sheets/${sh.file}\``, ``);
    lines.push('```text');
    lines.push(buildSheetPrompt(sh.pairs, opts.grid, COMBO_DESCS, true));
    lines.push('```', ``);
    const paddedKeys = sh.pairs.map((p) => p.key);
    while (paddedKeys.length < perSheet) paddedKeys.push('skip');
    manifestSnippets.push({ file: sh.file, grid: opts.grid, keys: paddedKeys });
  }

  if (!registered) {
    lines.push(`---`, ``, `## Ready-to-Paste \`sheets_manifest.json\` Entries`, ``, '```json');
    lines.push(manifestSnippets.map((m) => JSON.stringify(m)).join(',\n'));
    lines.push('```', ``);
  }
  return lines.join('\n');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const opts = parseArgs(process.argv.slice(2));
  const { ITEMS, itemMap, STAR_RECIPES, COMBO_DESCS } = loadGameData();
  const { cutoutKeys, doneOnDisk, missingManifestKeys, manifestData } = loadClaimedState(itemMap, false);

  if (opts.stats) {
    console.log(buildStats(ITEMS, STAR_RECIPES, cutoutKeys, doneOnDisk, missingManifestKeys));
    process.exit(0);
  }

  const sheetGroups = selectSheets(ITEMS, itemMap, doneOnDisk, opts);
  if (sheetGroups.length === 0) {
    console.log('No unclaimed pairs matched your filters.');
    process.exit(0);
  }

  const perSheet = opts.grid * opts.grid;
  const startNum = getNextBatchNumber(manifestData, 'batch');
  const sheetsOut = sheetGroups.map((pairs, idx) => ({
    file: `batch_${String(startNum + idx).padStart(3, '0')}.jpg`,
    grid: opts.grid,
    pairs,
  }));

  if (opts.register) {
    manifestData.sheets = manifestData.sheets || [];
    for (const sh of sheetsOut) {
      const paddedKeys = sh.pairs.map((p) => p.key);
      while (paddedKeys.length < perSheet) paddedKeys.push('skip');
      manifestData.sheets.push({ file: sh.file, grid: opts.grid, keys: paddedKeys });
    }
    fs.mkdirSync(SHEETS_DIR, { recursive: true });
    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifestData, null, 2) + '\n', 'utf8');
  }

  const md = formatMarkdown(sheetsOut, opts, opts.register, COMBO_DESCS);
  if (opts.out) {
    const outAbs = path.isAbsolute(opts.out) ? opts.out : path.join(ROOT, opts.out);
    fs.mkdirSync(path.dirname(outAbs), { recursive: true });
    fs.writeFileSync(outAbs, md, 'utf8');
    console.log(`Wrote ${sheetsOut.length} sheet(s) (${sheetsOut.reduce((s, x) => s + x.pairs.length, 0)} unique weapons) -> ${opts.out}`);
  } else {
    console.log(md);
  }
}
