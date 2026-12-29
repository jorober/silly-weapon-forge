#!/usr/bin/env node
// Silly Weapon Forge - Bespoke Combination Humor Batch Tool
// Zero external dependencies. Reads src/items.js, src/recipes.js, src/combo_descs.js, and assets/hd_weapons_cutout/.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const ITEMS_JS = path.join(ROOT, 'src', 'items.js');
const RECIPES_JS = path.join(ROOT, 'src', 'recipes.js');
const COMBO_DESCS_JS = path.join(ROOT, 'src', 'combo_descs.js');
const CUTOUT_DIR = path.join(ROOT, 'assets', 'hd_weapons_cutout');

const BANNED_PATTERNS = [
  { rx: /^Blends\b/i, reason: 'starts with "Blends"' },
  { rx: /^Combines\b/i, reason: 'starts with "Combines"' },
  { rx: /^Overclocked .* supercharged by/i, reason: 'matches old booster formula' },
  { rx: /duct tape, hope/i, reason: 'matches old AUTO_FLAVORS text' },
  { rx: /Definitely safe-ish/i, reason: 'matches old AUTO_FLAVORS text' },
  { rx: /^Fuses\b/i, reason: 'starts with formulaic "Fuses"' },
  { rx: /^A mix of\b/i, reason: 'starts with formulaic "A mix of"' },
  { rx: /\bspacetime\b/i, reason: 'uses banned flavor-parrot crutch "spacetime"' },
  { rx: /\bbedtime\b/i, reason: 'uses banned flavor-parrot crutch "bedtime"' },
  { rx: /\bcurfew\b/i, reason: 'uses banned flavor-parrot crutch "curfew"' },
  { rx: /shadow[- ]puppet/i, reason: 'uses banned flavor-parrot crutch "shadow puppet"' },
  { rx: /\bpretzel/i, reason: 'uses banned flavor-parrot crutch "pretzel"' },
  { rx: /\b2019\b/, reason: 'uses banned flavor-parrot crutch "2019"' },
  { rx: /\b2042\b/, reason: 'uses banned flavor-parrot crutch "2042"' },
  { rx: /\bzip[- ]code/i, reason: 'uses banned flavor-parrot crutch "zip code"' },
  { rx: /\b(?:into|low)\b.*\borbit\b/i, reason: 'uses banned random crutch "into/low orbit"' },
  { rx: /\braccoon/i, reason: 'uses banned flavor-parrot crutch "raccoon"' },
  { rx: /potato wedge/i, reason: 'uses banned flavor-parrot crutch "potato wedge"' },
  { rx: /neighbor'?s roses/i, reason: 'uses banned flavor-parrot crutch "neighbor\'s roses"' },
  { rx: /\bdoghouse\b/i, reason: 'uses banned flavor-parrot crutch "doghouse"' },
  { rx: /mystery dishwater/i, reason: 'uses banned flavor-parrot crutch "mystery dishwater"' },
  { rx: /picture day/i, reason: 'uses banned flavor-parrot crutch "picture day"' },
  { rx: /\beinstein\b/i, reason: 'uses banned flavor-parrot crutch "Einstein"' },
  { rx: /\blibrarian/i, reason: 'uses banned flavor-parrot crutch "librarian"' },
  { rx: /\bmailbox/i, reason: 'uses banned flavor-parrot crutch "mailbox"' },
  { rx: /\bballet\b/i, reason: 'uses banned flavor-parrot crutch "ballet"' },
  { rx: /[^\x20-\x7E]/, reason: 'contains non-ASCII character' }
];

function canonKey(a, b) {
  return a < b ? `${a}+${b}` : `${b}+${a}`;
}

function loadCatalog() {
  const itemsCode = fs.readFileSync(ITEMS_JS, 'utf8');
  const recipesCode = fs.readFileSync(RECIPES_JS, 'utf8');
  const fn = new Function(
    `${itemsCode}\n${recipesCode}\nreturn { ITEMS, STAR_RECIPES, ANTI_RECIPES, EASTER_EGG_RECIPES };`
  );
  const { ITEMS, STAR_RECIPES, ANTI_RECIPES, EASTER_EGG_RECIPES } = fn();
  const itemMap = new Map(ITEMS.map((it) => [it.id, it]));
  const bespokeKeys = new Set([
    ...Object.keys(STAR_RECIPES),
    ...Object.keys(ANTI_RECIPES),
    ...Object.keys(EASTER_EGG_RECIPES)
  ]);

  const hdKeys = new Set();
  if (fs.existsSync(CUTOUT_DIR)) {
    for (const f of fs.readdirSync(CUTOUT_DIR)) {
      if (!f.toLowerCase().endsWith('.png')) continue;
      const stem = f.slice(0, -4);
      const parts = stem.split('+');
      if (parts.length === 2 && itemMap.has(parts[0]) && itemMap.has(parts[1]) && parts[0] !== parts[1]) {
        hdKeys.add(canonKey(parts[0], parts[1]));
      }
    }
  }

  let comboDescs = {};
  if (fs.existsSync(COMBO_DESCS_JS)) {
    const descCode = fs.readFileSync(COMBO_DESCS_JS, 'utf8');
    const dfn = new Function(`${descCode}\nreturn (typeof COMBO_DESCS !== "undefined") ? COMBO_DESCS : {};`);
    comboDescs = dfn();
  }

  return { ITEMS, itemMap, STAR_RECIPES, ANTI_RECIPES, EASTER_EGG_RECIPES, bespokeKeys, hdKeys, comboDescs };
}

function detect20TierMode(ITEMS) {
  let maxTier = 0;
  for (let i = 0; i < ITEMS.length; i++) {
    const t = Number(ITEMS[i].tier) || 0;
    if (t > maxTier) maxTier = t;
  }
  return maxTier > 5;
}

function getItemEra(tier, is20TierMode) {
  const t = Number(tier) || 0;
  if (!is20TierMode) return t;
  if (t <= 0) return 0;
  return Math.min(5, Math.ceil(t / 4));
}

function buildAllPairs(ITEMS, bespokeKeys, hdKeys, comboDescs, is20TierMode) {
  const pairs = [];
  for (let i = 0; i < ITEMS.length; i++) {
    for (let j = i + 1; j < ITEMS.length; j++) {
      const a0 = ITEMS[i];
      const b0 = ITEMS[j];
      const a = a0.id < b0.id ? a0 : b0;
      const b = a0.id < b0.id ? b0 : a0;
      const key = `${a.id}+${b.id}`;
      const minT = Math.min(a.tier, b.tier);
      const maxT = Math.max(a.tier, b.tier);
      const minE = Math.min(getItemEra(a.tier, is20TierMode), getItemEra(b.tier, is20TierMode));
      const maxE = Math.max(getItemEra(a.tier, is20TierMode), getItemEra(b.tier, is20TierMode));
      const tierBucket = `T${minT}xT${maxT}`;
      const eraBucket = `E${minE}xE${maxE}`;
      pairs.push({
        key,
        a: {
          id: a.id, name: a.name, tier: a.tier,
          effect: a.effect, isBooster: !!a.isBooster
        },
        b: {
          id: b.id, name: b.name, tier: b.tier,
          effect: b.effect, isBooster: !!b.isBooster
        },
        minT,
        maxT,
        minE,
        maxE,
        tierBucket,
        eraBucket,
        bucket: is20TierMode ? eraBucket : tierBucket,
        bothStarter: !!(a.starter && b.starter),
        isBespokeRecipe: bespokeKeys.has(key),
        isHD: hdKeys.has(key),
        hasComboDesc: Object.prototype.hasOwnProperty.call(comboDescs, key)
      });
    }
  }
  pairs.sort((x, y) => x.key.localeCompare(y.key));
  return pairs;
}

function getBatchFilter(batchNum, is20TierMode) {
  // Group E0 (T0 free starters) with E1 in 20-tier mode so Batches 1..13 partition 100% of pairs.
  const effE = (e) => (is20TierMode && e === 0 ? 1 : e);
  const inEra = (p, lo, hi) => effE(p.minE) === lo && effE(p.maxE) === hi;
  switch (batchNum) {
    case 1: return (p) => inEra(p, 1, 1) || p.isHD;
    case 2: return (p) => inEra(p, 1, 2);
    case 3: return (p) => inEra(p, 2, 2);
    case 4: return (p) => inEra(p, 1, 3);
    case 5: return (p) => inEra(p, 2, 3);
    case 6: return (p) => inEra(p, 3, 3);
    case 7: return (p) => inEra(p, 1, 4);
    case 8: return (p) => inEra(p, 2, 4);
    case 9: return (p) => inEra(p, 3, 4) || inEra(p, 4, 4);
    case 10: return (p) => inEra(p, 1, 5);
    case 11: return (p) => inEra(p, 2, 5);
    case 12: return (p) => inEra(p, 3, 5);
    case 13: return (p) => inEra(p, 4, 5) || inEra(p, 5, 5);
    default: throw new Error(`Invalid --batch ${batchNum} (expected 1..13)`);
  }
}

function validateMap(map, itemMap, bespokeKeys, label = 'COMBO_DESCS') {
  const errors = [];
  const seenText = new Map();
  const entries = Object.entries(map);

  for (const [key, rawDesc] of entries) {
    const parts = key.split('+');
    if (parts.length !== 2) {
      errors.push(`${label} invalid key format: "${key}"`);
      continue;
    }
    const [a, b] = parts;
    if (a === b) {
      errors.push(`${label} self-pair not allowed: "${key}"`);
    } else if (a > b) {
      errors.push(`${label} non-canonical key order (expected "${b}+${a}"): "${key}"`);
    }
    if (!itemMap.has(a) || !itemMap.has(b)) {
      errors.push(`${label} unknown item ID in "${key}"`);
    }
    if (bespokeKeys.has(key)) {
      errors.push(`${label} overlaps STAR/ANTI/EASTER_EGG recipe: "${key}"`);
    }
    if (typeof rawDesc !== 'string') {
      errors.push(`${label} value for "${key}" is not a string`);
      continue;
    }
    const desc = rawDesc;
    if (desc !== desc.trim() || /[\r\n]/.test(desc)) {
      errors.push(`${label} "${key}" must be a trimmed single-line string`);
    }
    if (desc.length < 40 || desc.length > 115) {
      errors.push(`${label} "${key}" length ${desc.length} outside [40, 115]: ${desc}`);
    }
    for (const bp of BANNED_PATTERNS) {
      if (bp.rx.test(desc)) {
        errors.push(`${label} "${key}" violates rule (${bp.reason}): ${desc}`);
      }
    }
    if (a !== 'dragonchili' && b !== 'dragonchili' && /\bchili\b/i.test(desc)) {
      errors.push(`${label} "${key}" violates rule (uses banned flavor-parrot crutch "chili"): ${desc}`);
    }
    const norm = desc.toLowerCase();
    if (seenText.has(norm)) {
      errors.push(`${label} duplicate description shared by "${seenText.get(norm)}" and "${key}": ${desc}`);
    } else {
      seenText.set(norm, key);
    }
  }
  return errors;
}

function writeComboDescsFile(map) {
  const keys = Object.keys(map).sort((a, b) => a.localeCompare(b));
  const lines = [
    '/* ============================================================================',
    '   SILLY WEAPON FORGE - BESPOKE COMBINATION HUMOR (COMBO_DESCS)',
    '   Canonical keys ("a+b", a < b), distinct from STAR/ANTI/EASTER_EGG recipes.',
    '   Manage via: node tools/next_desc_batch.mjs --stats | --batch N | --merge | --validate',
    '   ============================================================================ */',
    '',
    'const COMBO_DESCS = {'
  ];
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const comma = i < keys.length - 1 ? ',' : '';
    lines.push(`  ${JSON.stringify(k)}: ${JSON.stringify(map[k])}${comma}`);
  }
  lines.push('};');
  lines.push('');
  fs.writeFileSync(COMBO_DESCS_JS, lines.join('\n'), 'utf8');
}

function printStats(cat, pairs, is20TierMode) {
  const total = pairs.length;
  const bespokeCount = pairs.filter((p) => p.isBespokeRecipe).length;
  const descCount = pairs.filter((p) => p.hasComboDesc).length;
  const coveredCount = pairs.filter((p) => p.isBespokeRecipe || p.hasComboDesc).length;
  const starterCount = cat.ITEMS.filter((it) => !!it.starter).length;
  const starterPairs = pairs.filter((p) => p.bothStarter);
  const starterCovered = starterPairs.filter((p) => p.isBespokeRecipe || p.hasComboDesc).length;
  const hdPairs = pairs.filter((p) => p.isHD);
  const hdCovered = hdPairs.filter((p) => p.isBespokeRecipe || p.hasComboDesc).length;
  const fileKb = fs.existsSync(COMBO_DESCS_JS)
    ? (fs.statSync(COMBO_DESCS_JS).size / 1024).toFixed(1)
    : '0.0';
  const fmtPct = (num, den) => (den > 0 ? ((num / den) * 100).toFixed(1) : '0.0');

  const bucketNames = [];
  if (is20TierMode) {
    for (let maxE = 0; maxE <= 5; maxE++) {
      for (let minE = 0; minE <= maxE; minE++) {
        bucketNames.push(`E${minE}xE${maxE}`);
      }
    }
  } else {
    for (let maxT = 1; maxT <= 5; maxT++) {
      for (let minT = 1; minT <= maxT; minT++) {
        bucketNames.push(`T${minT}xT${maxT}`);
      }
    }
  }

  const starterLabel = `Starter-${starterCount} x ${starterCount}:`.padEnd(20);
  console.log('=== Silly Weapon Forge - Bespoke Combination Humor Coverage ===');
  console.log(`Catalog mode:       ${is20TierMode ? '20-Tier Biome Eras (E0-E5)' : '5-Tier Classic (T1-T5)'}`);
  console.log(`Items:              ${cat.ITEMS.length}`);
  console.log(`Distinct pairs:     ${total}`);
  console.log(`Star/Anti/Egg:      ${bespokeCount} (${Object.keys(cat.STAR_RECIPES).length} Star + ${Object.keys(cat.ANTI_RECIPES).length} Anti + ${Object.keys(cat.EASTER_EGG_RECIPES).length} Egg)`);
  console.log(`COMBO_DESCS entries:${String(descCount).padStart(5)} (${fileKb} KB)`);
  console.log(`Total bespoke:      ${coveredCount} / ${total} (${total > 0 ? ((coveredCount / total) * 100).toFixed(2) : '0.00'}%)`);
  console.log(`Remaining fallback: ${total - coveredCount}`);
  console.log(`${starterLabel}${starterCovered} / ${starterPairs.length} (${fmtPct(starterCovered, starterPairs.length)}%)`);
  console.log(`HD-Art weapons:     ${hdCovered} / ${hdPairs.length} (${fmtPct(hdCovered, hdPairs.length)}%)`);
  console.log('');
  console.log(`${is20TierMode ? 'Biome Era' : 'Tier'} Bucket Coverage (bespoke recipes + COMBO_DESCS):`);
  for (const bk of bucketNames) {
    const bp = pairs.filter((p) => p.bucket === bk);
    if (bp.length === 0) continue;
    const bc = bp.filter((p) => p.isBespokeRecipe || p.hasComboDesc).length;
    const rem = bp.length - bc;
    const pct = fmtPct(bc, bp.length).padStart(5);
    console.log(`  ${bk.padEnd(6)} ${String(bc).padStart(3)} / ${String(bp.length).padStart(3)} (${pct}%) | remaining: ${rem}`);
  }
}

function parseArgs(argv) {
  const opts = {
    stats: false,
    validate: false,
    exportExisting: false,
    batch: null,
    bucket: null,
    json: false,
    out: null,
    merge: []
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--stats') opts.stats = true;
    else if (a === '--validate') opts.validate = true;
    else if (a === '--export-existing') opts.exportExisting = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--batch') opts.batch = Number(argv[++i]);
    else if (a === '--bucket') opts.bucket = String(argv[++i] || '').trim();
    else if (a === '--out') opts.out = String(argv[++i] || '').trim();
    else if (a === '--merge') {
      while (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
        opts.merge.push(String(argv[++i]).trim());
      }
    }
    else if (a === '--help' || a === '-h') {
      console.log('Usage: node tools/next_desc_batch.mjs [--stats] [--validate] [--export-existing] [--batch 1..13] [--bucket T1xT1|E0xE0|...|E5xE5|hd] [--json] [--out path] [--merge file.json ...]');
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const cat = loadCatalog();
  const is20TierMode = detect20TierMode(cat.ITEMS);
  const pairs = buildAllPairs(cat.ITEMS, cat.bespokeKeys, cat.hdKeys, cat.comboDescs, is20TierMode);

  if (opts.merge.length > 0) {
    const merged = { ...cat.comboDescs };
    let added = 0;
    for (const rel of opts.merge) {
      const abs = path.isAbsolute(rel) ? rel : path.join(ROOT, rel);
      const data = JSON.parse(fs.readFileSync(abs, 'utf8'));
      const chunkErrors = validateMap(data, cat.itemMap, cat.bespokeKeys, path.basename(abs));
      if (chunkErrors.length > 0) {
        console.error(`Validation failed for ${rel} (${chunkErrors.length} issues):`);
        chunkErrors.slice(0, 40).forEach((e) => console.error('  - ' + e));
        process.exit(1);
      }
      for (const [k, v] of Object.entries(data)) {
        if (!Object.prototype.hasOwnProperty.call(merged, k)) added++;
        merged[k] = v;
      }
    }
    const totalErrors = validateMap(merged, cat.itemMap, cat.bespokeKeys, 'MERGED_COMBO_DESCS');
    if (totalErrors.length > 0) {
      console.error(`Merged validation failed (${totalErrors.length} issues):`);
      totalErrors.slice(0, 40).forEach((e) => console.error('  - ' + e));
      process.exit(1);
    }
    writeComboDescsFile(merged);
    console.log(`Merged ${opts.merge.length} file(s): +${added} new entries, ${Object.keys(merged).length} total -> src/combo_descs.js`);
    return;
  }

  if (opts.validate) {
    const errs = validateMap(cat.comboDescs, cat.itemMap, cat.bespokeKeys, 'COMBO_DESCS');
    if (errs.length > 0) {
      console.error(`COMBO_DESCS validation FAILED (${errs.length} issues):`);
      errs.slice(0, 50).forEach((e) => console.error('  - ' + e));
      process.exit(1);
    }
    console.log(`COMBO_DESCS validation PASSED (${Object.keys(cat.comboDescs).length} valid unique bespoke descriptions).`);
    return;
  }

  if (opts.exportExisting || opts.batch !== null || opts.bucket !== null) {
    let selected;
    let label;
    if (opts.exportExisting) {
      selected = pairs.filter((p) => p.hasComboDesc);
      label = 'existing';
    } else {
      let filterFn;
      if (opts.batch !== null) {
        filterFn = getBatchFilter(opts.batch, is20TierMode);
        label = `batch-${opts.batch}`;
      } else if (opts.bucket.toLowerCase() === 'hd') {
        filterFn = (p) => p.isHD;
        label = 'hd';
      } else {
        const targetBucket = opts.bucket.toLowerCase();
        filterFn = (p) => p.tierBucket.toLowerCase() === targetBucket || p.eraBucket.toLowerCase() === targetBucket;
        label = opts.bucket;
      }
      selected = pairs.filter((p) => !p.isBespokeRecipe && !p.hasComboDesc && filterFn(p));
    }
    const payload = opts.json
      ? JSON.stringify(
          selected.map((p) => ({ key: p.key, bucket: p.bucket, isHD: p.isHD, a: p.a, b: p.b })),
          null,
          2
        )
      : [
          `# Pairs for ${label} (${selected.length} pairs)`,
          ...selected.map((p) => `- [${p.key}] (${p.bucket}${p.isHD ? ', HD' : ''}) "${p.a.name}" (${p.a.effect}) + "${p.b.name}" (${p.b.effect})`)
        ].join('\n');

    if (opts.out) {
      const outAbs = path.isAbsolute(opts.out) ? opts.out : path.join(ROOT, opts.out);
      fs.mkdirSync(path.dirname(outAbs), { recursive: true });
      fs.writeFileSync(outAbs, payload + '\n', 'utf8');
      console.log(`Wrote ${selected.length} pair(s) for ${label} -> ${opts.out}`);
    } else {
      console.log(payload);
    }
    return;
  }

  printStats(cat, pairs, is20TierMode);
}

main();
