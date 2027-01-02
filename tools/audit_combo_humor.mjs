#!/usr/bin/env node
// Silly Weapon Forge — Workstream 3 §4.3: Weapon Art & Humor Audit (Gemini Carbon Batch API)
// Zero external runtime dependencies (uses Node.js built-in fetch/fs/streams + Windows System.Drawing for PNG contact sheets).
//
// Modes:
//   --dry-run [--sample 50 | --full]        : Preview stratified selection & theoretical cost ($0 spent)
//   --submit  [--sample 50 | --full] [--wait]: Submit 50%-off Gemini Batch API job (gemini-4-carbon)
//   --sync    [--sample 50]                 : Run small sample synchronously via generateContent (standard pricing)
//   --poll    <jobTag|latest> [--wait]      : Poll Batch API job(s), save ranked JSON, render PNG contact sheet & regen batch
//   --render-sheet <auditJson> [--out <png>]: Render Lowest vs. Highest comparison PNG contact sheet from saved audit JSON
//   --export-regen <auditJson>              : Export ready-to-run Nano Banana regeneration prompts + keys for weakest combos
//   --list-jobs                             : List saved audit batch jobs

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { Readable } from 'node:stream';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildStyleHeader, cellLabels } from './next_weapon_batch.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const API_BASE = 'https://generativelanguage.googleapis.com';
const DEFAULT_MODEL = 'gemini-4-carbon';

const WEBP_WEAPONS_DIR = path.join(ROOT, 'assets', 'webp', 'weapons');
const CUTOUT_WEAPONS_DIR = path.join(ROOT, 'assets', 'hd_weapons_cutout');
const SHEETS_MANIFEST_PATH = path.join(ROOT, 'assets', 'hd_weapons_sheets', 'sheets_manifest.json');
const PLAYTEST_DIR = path.join(ROOT, 'playtest');
const JOBS_DIR = path.join(PLAYTEST_DIR, '.carbon_audit_jobs');

// Official Gemini 4 Carbon pricing per 1M tokens in USD (effective Dec 1, 2026+)
// Ref: https://ai.google.dev/gemini-api/docs/pricing#gemini-4-carbon
const PRICING_PER_1M_USD = {
  'gemini-4-carbon': {
    batch: { input: 2.00, cachedInput: 0.10, output: 10.00 },
    sync:  { input: 4.00, cachedInput: 0.20, output: 20.00 },
  },
  'gemini-4-neon': {
    batch: { input: 1.50, cachedInput: 0.075, output: 7.50 },
    sync:  { input: 3.00, cachedInput: 0.15, output: 15.00 },
  },
  'gemini-helium': {
    batch: { input: 0.25, cachedInput: 0.025, output: 1.50 },
    sync:  { input: 0.50, cachedInput: 0.05, output: 3.00 },
  },
};

// Media resolution token budgets on Gemini 4 models (per image)
const IMAGE_TOKENS_BY_RES = {
  low: 280,
  medium: 560,
  high: 1120,
  unspecified: 1120,
};

const MEDIA_RES_ENUM = {
  low: 'MEDIA_RESOLUTION_LOW',
  medium: 'MEDIA_RESOLUTION_MEDIUM',
  high: 'MEDIA_RESOLUTION_HIGH',
  unspecified: 'MEDIA_RESOLUTION_UNSPECIFIED',
};

const THINKING_LEVEL_ENUM = {
  low: 'LOW',
  medium: 'MEDIUM',
  high: 'HIGH',
};

// Items where tape, glue, bands, or ties are legitimately one of the two ingredients
const FASTENER_ITEMS = new Set(['ducttape', 'glue', 'rubberband', 'hairbobble']);

const AUDIT_SHEETS_DIR = path.join(PLAYTEST_DIR, 'audit_sheets');
const AUDIT_RESULTS_DIR = path.join(AUDIT_SHEETS_DIR, 'results');

const SYSTEM_INSTRUCTION_TEXT = [
  `You are the Lead Cartoon Art & Slapstick Comedy Director auditing 2D weapon sprites for "Silly Weapon Forge" (a Saturday-morning cartoon crafting RPG inspired by Cuphead, Brawl Stars, and Acme contraptions).`,
  ``,
  `Each weapon combines two everyday/wacky items (Ingredient A + Ingredient B) into one playable cartoon weapon sprite, paired with an in-game Name and 1-2 sentence Description.`,
  `Older AI art batches cheated in THREE lazy ways: (a) slapping silver duct tape around two separate items, (b) pasting two disconnected items side-by-side, or (c) passively mounting/perching one unmodified stock item onto another unmodified stock item (e.g., X-ray goggles just resting on top of calipers, or a unicorn horn stuck onto the top of an upright toaster). Our v1.0 bar rejects ALL THREE.`,
  ``,
  `Evaluate each weapon sprite alongside its Name, Ingredients, and Description on TWO strict 1-5 integer rubrics:`,
  ``,
  `1. ductTapeScore (1-5) — Structural Fusion & Anti-Lazy-Mount Score:`,
  `   - 1 = DISCONNECTED / RAW DUCT-TAPE / MISSING ITEM: Two separate untouched objects sitting or floating side-by-side (e.g. a kazoo floating next to a duster, a banana peel beside a spoon), OR unmodified objects wrapped together with silver duct tape/straps (e.g. nitro cans duct-taped under a skateboard), OR one of the two ingredients is completely missing.`,
  `   - 2 = LAZY STOCK-ON-STOCK MOUNT (FAIL — NEEDS REDESIGN): One mostly unmodified stock item is simply perched, clipped, mounted, resting, or bolted onto another mostly unmodified stock item without transforming either object into a unified contraption (e.g. "Peeky Caliper" where X-ray goggles just sit on unaltered calipers; "Mega Sparkly-Toaster" where a unicorn horn just sits atop an upright toaster; a Tesla coil simply sitting atop a stock jetpack; or an item merely covered in colored drips of the second item). Even with zero visible tape, passive stock-on-stock mounting MUST score 2 (never 3+).`,
  `   - 3 = FUNCTIONAL HYBRID CHASSIS: Both items are genuinely reshaped, hollowed, re-oriented, or plumbed into a single believable weapon chassis (neither item is just passively perched on the other), though the visual gag is straightforward.`,
  `   - 4 = CLEVER MORPHOLOGICAL / ACTIVE CONTRAPTION: One item's body/material morphs directly into the other, OR one item is rebuilt as an active launcher/mechanism firing or driven by the other (e.g. a pool noodle forming a screaming rubber chicken's serpentine body; a stinky sock folded into an origami paper airplane; a slime vat serving as a raygun's pressurized glass chamber).`,
  `   - 5 = MASTERCLASS REIMAGINED INVENTION: Both items are ingeniously re-engineered into an iconic Acme/Cuphead weapon silhouette (e.g. bent plastic forks forming crossbow limbs powered by a stretched rubber band firing a fork-and-tater-tot bolt).`,
  ``,
  `2. humorPhysicsScore (1-5) — Visual Humor & Active Contraption Physics:`,
  `   - 1 = BROKEN / CONFUSING / NON-WEAPON: Visual muddle, missing ingredient, or fails to read as a usable weapon.`,
  `   - 2 = PASSIVE / STATIC PROP (FAIL — NEEDS REDESIGN): No active comedic mechanism or cause-and-effect physics — just two items sitting attached ("goggles on calipers", "horn on toaster") with no funny physical action.`,
  `   - 3 = SERVICEABLE PLAYFUL TOOL: Clear weapon action with basic cartoon logic, though predictable.`,
  `   - 4 = FUNNY ACTIVE SIGHT-GAG: Instant cartoon cause-and-effect (firing absurd ammo out of an unexpected slot, perilous backfire hazard, pressurized splatter, panicked expressive face, micro-props).`,
  `   - 5 = LAUGH-OUT-LOUD SLAPSTICK CONTRAPTION: Peak Saturday-morning cartoon engineering — irresistible visual punchline and playful physical logic.`,
  ``,
  `Also output:`,
  `- hasUnjustifiedTapeOrStrap (boolean): true if visible silver tape/straps, disconnected side-by-side pasting, or lazy stock-on-stock mounting is used when neither ingredient justifies it.`,
  `- reason (string): Crisp 1-sentence diagnosis (max 24 words) citing specific visual evidence in the sprite.`,
  `- redesignIdea (string): Required whenever ductTapeScore <= 3 OR humorPhysicsScore <= 3 (return "" ONLY if BOTH scores >= 4). Write ONE concrete, active mechanical contraption or material-morph sight-gag (max 28 words, zero duct tape, NEVER "mount X onto Y" — e.g. "Turn the toaster sideways as a chrome launcher firing glowing rainbow unicorn horns out of its red-hot bread slots").`,
].join('\n');

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    ductTapeScore: {
      type: 'INTEGER',
      description: '1 (lazy duct-taped or pasted side-by-side) to 5 (genuinely fused/reimagined silhouette)',
    },
    humorPhysicsScore: {
      type: 'INTEGER',
      description: '1 (boring/generic/confusing) to 5 (laugh-out-loud cartoon contraption with playful physics)',
    },
    hasUnjustifiedTapeOrStrap: {
      type: 'BOOLEAN',
      description: 'True if sprite uses lazy visible tape/straps or raw side-by-side pasting',
    },
    reason: {
      type: 'STRING',
      description: 'Short 1-sentence visual critique explaining the scores',
    },
    redesignIdea: {
      type: 'STRING',
      description: 'Concrete 1-sentence sight-gag fusion redesign idea when either score <= 3, else empty string',
    },
  },
  required: [
    'ductTapeScore',
    'humorPhysicsScore',
    'hasUnjustifiedTapeOrStrap',
    'reason',
    'redesignIdea',
  ],
};

function getApiKey() {
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
    return process.env.GEMINI_API_KEY.trim();
  }
  if (process.env.GOOGLE_API_KEY && process.env.GOOGLE_API_KEY.trim()) {
    return process.env.GOOGLE_API_KEY.trim();
  }
  if (process.platform === 'win32') {
    try {
      const val = execFileSync(
        'powershell.exe',
        ['-NoProfile', '-Command', "[Environment]::GetEnvironmentVariable('GEMINI_API_KEY','User')"],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
      ).trim();
      if (val) return val;
    } catch {
      // ignore
    }
  }
  throw new Error('GEMINI_API_KEY not found in environment or Windows User env vars.');
}

function parseArgs(argv) {
  const opts = {
    mode: 'dry-run', // dry-run | submit | sync | poll | list-jobs | render-sheet | export-regen
    scope: 'sample', // sample | full
    sampleSize: 50,
    seed: 4301,
    includeSecret: false,
    model: DEFAULT_MODEL,
    mediaRes: 'medium', // low | medium | high | unspecified
    thinkingLevel: 'low', // low | medium | high
    shardSize: 2200, // Keeps each batch shard ~1.9M tokens (< Tier-1 5M enqueued cap)
    concurrency: 6,
    maxUsd: 35.0,
    wait: false,
    pollTarget: null,
    inputJson: null,
    outJson: null,
    outPng: null,
    compareCount: 10, // Bottom N vs Top N on contact sheet
    regenMaxAvg: 2.5,
    regenMaxMin: 2,
    regenLimit: 180,
    regenGrid: 3,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run' || a === '--plan') opts.mode = 'dry-run';
    else if (a === '--submit') opts.mode = 'submit';
    else if (a === '--sync') opts.mode = 'sync';
    else if (a === '--poll') { opts.mode = 'poll'; opts.pollTarget = argv[++i] || 'latest'; }
    else if (a === '--poll-latest') { opts.mode = 'poll'; opts.pollTarget = 'latest'; }
    else if (a === '--list-jobs') opts.mode = 'list-jobs';
    else if (a === '--build-local-sheets') opts.mode = 'build-local-sheets';
    else if (a === '--merge-local') opts.mode = 'merge-local';
    else if (a === '--render-sheet') { opts.mode = 'render-sheet'; opts.inputJson = argv[++i]; }
    else if (a === '--export-regen') { opts.mode = 'export-regen'; opts.inputJson = argv[++i]; }
    else if (a === '--full') opts.scope = 'full';
    else if (a === '--sample') {
      opts.scope = 'sample';
      if (argv[i + 1] && !argv[i + 1].startsWith('--')) opts.sampleSize = Number(argv[++i]);
    }
    else if (a === '--seed') opts.seed = Number(argv[++i]);
    else if (a === '--include-secret') opts.includeSecret = true;
    else if (a === '--model') opts.model = String(argv[++i] || DEFAULT_MODEL).trim();
    else if (a === '--media-res') opts.mediaRes = String(argv[++i] || 'medium').toLowerCase();
    else if (a === '--thinking-level') opts.thinkingLevel = String(argv[++i] || 'low').toLowerCase();
    else if (a === '--shard-size') opts.shardSize = Number(argv[++i]);
    else if (a === '--concurrency') opts.concurrency = Number(argv[++i]);
    else if (a === '--max-usd') opts.maxUsd = Number(argv[++i]);
    else if (a === '--out-json') opts.outJson = String(argv[++i] || '').trim();
    else if (a === '--out' || a === '--out-png') opts.outPng = String(argv[++i] || '').trim();
    else if (a === '--compare-count') opts.compareCount = Number(argv[++i]);
    else if (a === '--regen-max-avg') opts.regenMaxAvg = Number(argv[++i]);
    else if (a === '--regen-limit') opts.regenLimit = Number(argv[++i]);
    else if (a === '--regen-grid') opts.regenGrid = Number(argv[++i]);
    else if (a === '--wait') opts.wait = true;
    else if (a === '--help' || a === '-h') {
      console.log([
        'Usage: node tools/audit_combo_humor.mjs [mode] [options]',
        '',
        'Modes:',
        '  --dry-run [--sample 50 | --full]         Preview selection & token/USD cost ($0 spent)',
        '  --submit  [--sample 50 | --full] [--wait] Submit 50%-off Gemini Batch API job (gemini-4-carbon)',
        '  --sync    [--sample 50]                  Score small sample synchronously via generateContent',
        '  --poll    <jobTag|latest> [--wait]       Poll batch job(s), write ranked JSON, PNG sheet & regen pack',
        '  --render-sheet <auditJson> [--out <png>] Render Bottom-N vs Top-N PNG contact sheet',
        '  --export-regen <auditJson>               Export Nano Banana regeneration prompt pack for weakest combos',
        '  --list-jobs                              List saved batch audit jobs',
        '',
        'Options:',
        '  --sample N           Stratified calibration sample size (default: 50)',
        '  --full               Audit all 6,105 weapon combinations',
        '  --include-secret     Also include secret_binbag_cdcase.webp (6,106 total)',
        '  --model <id>         Gemini model (default: gemini-4-carbon)',
        '  --media-res <level>  low|medium|high|unspecified (default: medium = 560 tok/img for 256x256 sprites)',
        '  --thinking-level <l> low|medium|high (default: low)',
        '  --shard-size N       Max combos per Batch API shard (default: 2200)',
        '  --max-usd N          Hard USD spend cap (default: 35.00)',
        '  --regen-limit N      Max weakest combos in Nano Banana regen batch (default: 180)',
      ].join('\n'));
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }

  if (!MEDIA_RES_ENUM[opts.mediaRes]) {
    throw new Error(`Invalid --media-res: ${opts.mediaRes} (expected low|medium|high|unspecified)`);
  }
  if (!THINKING_LEVEL_ENUM[opts.thinkingLevel]) {
    throw new Error(`Invalid --thinking-level: ${opts.thinkingLevel} (expected low|medium|high)`);
  }
  return opts;
}

function loadFullCatalog() {
  const paletteCode = fs.readFileSync(path.join(ROOT, 'src', 'palette.js'), 'utf8');
  const itemsCode = fs.readFileSync(path.join(ROOT, 'src', 'items.js'), 'utf8');
  const mutationsCode = fs.readFileSync(path.join(ROOT, 'src', 'mutations.js'), 'utf8');
  const descsCode = fs.readFileSync(path.join(ROOT, 'src', 'combo_descs.js'), 'utf8');
  const recipesCode = fs.readFileSync(path.join(ROOT, 'src', 'recipes.js'), 'utf8');

  const loader = new Function(
    `${paletteCode}\n${itemsCode}\n${mutationsCode}\n${descsCode}\n${recipesCode}\n` +
    `return { TIERS, ITEMS, STAR_RECIPES, ANTI_RECIPES, EASTER_EGG_RECIPES, COMBO_DESCS, craftWeapon, createSecretWeapon, pairKey, hashString };`
  );
  const game = loader();
  const itemMap = new Map(game.ITEMS.map((it) => [it.id, it]));

  // Map each combo key -> source sheet & chronological sheet index from sheets_manifest.json
  const sheetLookup = new Map();
  if (fs.existsSync(SHEETS_MANIFEST_PATH)) {
    const manifest = JSON.parse(fs.readFileSync(SHEETS_MANIFEST_PATH, 'utf8'));
    const sheets = manifest.sheets || [];
    for (let si = 0; si < sheets.length; si++) {
      const sh = sheets[si];
      const keys = sh.keys || [];
      for (let ci = 0; ci < keys.length; ci++) {
        const k = String(keys[ci] || '').trim();
        if (!k || k === 'skip' || k === '_') continue;
        const parts = k.split('+');
        if (parts.length === 2) {
          const ck = game.pairKey(parts[0], parts[1]);
          sheetLookup.set(ck, {
            sheetFile: sh.file,
            sheetIndex: si,
            grid: sh.grid || 3,
            cellIndex: ci,
          });
        }
      }
    }
  }

  const combos = [];
  for (let i = 0; i < game.ITEMS.length; i++) {
    for (let j = i + 1; j < game.ITEMS.length; j++) {
      const a0 = game.ITEMS[i];
      const b0 = game.ITEMS[j];
      const a = a0.id < b0.id ? a0 : b0;
      const b = a0.id < b0.id ? b0 : a0;
      const key = `${a.id}+${b.id}`;
      const crafted = game.craftWeapon(a.id, b.id, null);
      const minTier = Math.min(a.tier, b.tier);
      const maxTier = Math.max(a.tier, b.tier);
      const tierBand = maxTier <= 6 ? 'early' : (maxTier <= 13 ? 'mid' : 'late');

      let recipeType = 'normal';
      if (crafted.isStar) recipeType = 'star';
      else if (crafted.isEasterEgg) recipeType = 'easter_egg';
      else if (crafted.isAntiSynergy) recipeType = 'anti_synergy';
      else if (crafted.isBoosted) recipeType = 'booster';

      const webpPath = path.join(WEBP_WEAPONS_DIR, `${key}.webp`);
      const cutoutPath = path.join(CUTOUT_WEAPONS_DIR, `${key}.png`);
      const shMeta = sheetLookup.get(key) || null;

      combos.push({
        key,
        itemA: { id: a.id, name: a.name, tier: a.tier, tag: a.tag, flavor: a.flavor },
        itemB: { id: b.id, name: b.name, tier: b.tier, tag: b.tag, flavor: b.flavor },
        minTier,
        maxTier,
        tierBand,
        recipeType,
        isStar: !!crafted.isStar,
        hasFastenerIngredient: FASTENER_ITEMS.has(a.id) || FASTENER_ITEMS.has(b.id),
        name: crafted.name,
        desc: crafted.desc,
        popup: crafted.popup,
        silly: crafted.silly,
        eff: crafted.eff,
        webpPath,
        cutoutPath,
        sourceSheet: shMeta ? shMeta.sheetFile : null,
        sourceSheetIndex: shMeta ? shMeta.sheetIndex : -1,
        sourceGrid: shMeta ? shMeta.grid : null,
      });
    }
  }

  // Optional secret weapon
  const secretCrafted = game.createSecretWeapon('binbag_cdcase', { maxTier: 10 });
  const secretEntry = {
    key: 'secret_binbag_cdcase',
    itemA: { id: 'binbag', name: 'Bin Bag', tier: 10, tag: 'SECRET', flavor: 'Crinkly black plastic sack.' },
    itemB: { id: 'cdcase', name: 'CD Case', tier: 10, tag: 'SECRET', flavor: 'Cracked plastic jewel cases.' },
    minTier: 10,
    maxTier: 10,
    tierBand: 'mid',
    recipeType: 'secret',
    isStar: false,
    hasFastenerIngredient: false,
    name: secretCrafted.name,
    desc: secretCrafted.desc,
    popup: secretCrafted.popup,
    silly: secretCrafted.silly,
    eff: secretCrafted.eff,
    webpPath: path.join(WEBP_WEAPONS_DIR, 'secret_binbag_cdcase.webp'),
    cutoutPath: path.join(CUTOUT_WEAPONS_DIR, 'secret_binbag_cdcase.png'),
    sourceSheet: null,
    sourceSheetIndex: -1,
    sourceGrid: null,
  };

  return { ITEMS: game.ITEMS, itemMap, COMBO_DESCS: game.COMBO_DESCS, combos, secretEntry, hashString: game.hashString };
}

/**
 * Selects a deterministic, unbiased stratified sample across:
 *   - Early (T0-T6), Mid (T7-T13), Late (T14-T20) progression bands
 *   - Star Recipes (~30%) vs Normal/Special combos (~70%)
 *   - Evenly spaced across chronological sheet history (oldest Neon sheets -> newest sheets)
 *   - Item diversity bonus so a 50-combo sample inspects ~75+ distinct items
 */
function selectStratifiedSample(combos, sampleSize, seed, hashString) {
  if (sampleSize >= combos.length) return combos.slice();

  const bands = ['early', 'mid', 'late'];
  const basePerBand = Math.floor(sampleSize / 3);
  const rem = sampleSize - basePerBand * 3;
  const bandQuotas = {
    early: basePerBand + (rem >= 1 ? 1 : 0),
    mid: basePerBand + (rem >= 2 ? 1 : 0),
    late: basePerBand,
  };

  const selected = [];
  const pickedKeys = new Set();
  const itemUse = new Map();

  for (const band of bands) {
    const quota = bandQuotas[band];
    const starTarget = Math.max(1, Math.round(quota * 0.30)); // e.g. 5 of 17
    const poolBand = combos.filter((c) => c.tierBand === band);

    // Deterministic sort by chronological sourceSheetIndex (with seeded jitter inside same sheet)
    const sortChrono = (arr) =>
      arr.slice().sort((x, y) => {
        const sx = x.sourceSheetIndex >= 0 ? x.sourceSheetIndex : 9999;
        const sy = y.sourceSheetIndex >= 0 ? y.sourceSheetIndex : 9999;
        if (sx !== sy) return sx - sy;
        const hx = hashString(`${seed}:${x.key}`);
        const hy = hashString(`${seed}:${y.key}`);
        return hx - hy;
      });

    const stars = sortChrono(poolBand.filter((c) => c.isStar));
    const normals = sortChrono(poolBand.filter((c) => !c.isStar));

    const pickEvenlySpaced = (pool, count) => {
      if (count <= 0 || pool.length === 0) return [];
      const actual = Math.min(count, pool.length);
      const out = [];
      for (let b = 0; b < actual; b++) {
        // Partition pool into `actual` chronological strata and pick least-used items inside each stratum
        const start = Math.floor((b * pool.length) / actual);
        const end = Math.max(start + 1, Math.floor(((b + 1) * pool.length) / actual));
        let best = null;
        let bestRank = null;
        for (let idx = start; idx < end; idx++) {
          const cand = pool[idx];
          if (pickedKeys.has(cand.key)) continue;
          const rep = (itemUse.get(cand.itemA.id) || 0) + (itemUse.get(cand.itemB.id) || 0);
          const h = hashString(`${seed}:pick:${cand.key}`);
          const rank = [rep, h];
          if (!bestRank || rank[0] < bestRank[0] || (rank[0] === bestRank[0] && rank[1] < bestRank[1])) {
            best = cand;
            bestRank = rank;
          }
        }
        if (best) {
          out.push(best);
          pickedKeys.add(best.key);
          itemUse.set(best.itemA.id, (itemUse.get(best.itemA.id) || 0) + 1);
          itemUse.set(best.itemB.id, (itemUse.get(best.itemB.id) || 0) + 1);
        }
      }
      return out;
    };

    const pickedStars = pickEvenlySpaced(stars, starTarget);
    const normalTarget = quota - pickedStars.length;
    const pickedNormals = pickEvenlySpaced(normals, normalTarget);
    selected.push(...pickedStars, ...pickedNormals);
  }

  return selected;
}

function buildComboUserPrompt(combo) {
  const fastenerNote = combo.hasFastenerIngredient
    ? `Note: One ingredient IS a fastener/adhesive (${combo.itemA.id} / ${combo.itemB.id}), so judge whether the sprite creatively transforms/sculpts with it vs. lazily placing two raw objects together.`
    : `Note: NEITHER ingredient is tape, glue, string, or straps — any visible silver duct tape, generic tie/strap, or raw side-by-side pasting is unjustified.`;

  return [
    `Combo Key: ${combo.key} (${combo.recipeType.toUpperCase()}, Max Tier T${combo.maxTier})`,
    `Ingredient A: "${combo.itemA.name}" (T${combo.itemA.tier}, ${combo.itemA.tag}) — ${combo.itemA.flavor}`,
    `Ingredient B: "${combo.itemB.name}" (T${combo.itemB.tier}, ${combo.itemB.tag}) — ${combo.itemB.flavor}`,
    `Weapon Name: "${combo.name}"`,
    `In-Game Description: "${combo.desc}"`,
    fastenerNote,
    `Inspect the attached 256x256 weapon sprite and return the JSON rubric evaluation.`,
  ].join('\n');
}

function buildGenerateContentRequest(combo, opts) {
  if (!fs.existsSync(combo.webpPath)) {
    throw new Error(`Missing weapon WebP sprite: ${combo.webpPath}`);
  }
  const b64 = fs.readFileSync(combo.webpPath).toString('base64');
  const promptText = buildComboUserPrompt(combo);

  const generationConfig = {
    responseMimeType: 'application/json',
    responseSchema: RESPONSE_SCHEMA,
    thinkingConfig: {
      thinkingLevel: THINKING_LEVEL_ENUM[opts.thinkingLevel],
    },
  };
  if (opts.mediaRes !== 'unspecified') {
    generationConfig.mediaResolution = MEDIA_RES_ENUM[opts.mediaRes];
  }

  return {
    systemInstruction: {
      parts: [{ text: SYSTEM_INSTRUCTION_TEXT }],
    },
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType: 'image/webp', data: b64 } },
          { text: promptText },
        ],
      },
    ],
    generationConfig,
  };
}

function estimateTheoreticalCost(count, opts, mode) {
  const pricingTable = PRICING_PER_1M_USD[opts.model] || PRICING_PER_1M_USD[DEFAULT_MODEL];
  const rates = mode === 'sync' ? pricingTable.sync : pricingTable.batch;

  const imgTokens = IMAGE_TOKENS_BY_RES[opts.mediaRes] || 560;
  const sysTokens = Math.ceil(SYSTEM_INSTRUCTION_TEXT.length / 4); // ~520 tokens
  const userTextTokens = 165;
  const inputTokensPerReq = imgTokens + sysTokens + userTextTokens;

  // Empirical thinking + JSON output budget estimate by thinkingLevel
  const outTokensByThinking = { low: 210, medium: 520, high: 1150 };
  const outputTokensPerReq = outTokensByThinking[opts.thinkingLevel] || 210;

  const totalInputTokens = count * inputTokensPerReq;
  const totalOutputTokens = count * outputTokensPerReq;
  const inputUsd = (totalInputTokens / 1_000_000) * rates.input;
  const outputUsd = (totalOutputTokens / 1_000_000) * rates.output;
  const totalUsd = inputUsd + outputUsd;

  return {
    count,
    rates,
    imgTokens,
    inputTokensPerReq,
    outputTokensPerReq,
    totalInputTokens,
    totalOutputTokens,
    inputUsd,
    outputUsd,
    totalUsd,
    perComboUsd: totalUsd / Math.max(1, count),
  };
}

function computeEmpiricalCostFromUsage(usageRecords, model, targetCount = 6105) {
  const pricingTable = PRICING_PER_1M_USD[model] || PRICING_PER_1M_USD[DEFAULT_MODEL];
  const batchRates = pricingTable.batch;
  const syncRates = pricingTable.sync;

  const n = Math.max(1, usageRecords.length);
  let sumPrompt = 0;
  let sumCached = 0;
  let sumCand = 0;
  let sumThoughts = 0;

  for (const u of usageRecords) {
    sumPrompt += u.promptTokenCount || 0;
    sumCached += u.cachedContentTokenCount || 0;
    sumCand += u.candidatesTokenCount || 0;
    sumThoughts += u.thoughtsTokenCount || 0;
  }

  const avgPrompt = sumPrompt / n;
  const avgCached = sumCached / n;
  const avgUncachedInput = Math.max(0, avgPrompt - avgCached);
  const avgCand = sumCand / n;
  const avgThoughts = sumThoughts / n;
  const avgBilledOutput = avgCand + avgThoughts;

  const calcForRates = (rates, cnt) => {
    const uncachedInUsd = ((avgUncachedInput * cnt) / 1_000_000) * rates.input;
    const cachedInUsd = ((avgCached * cnt) / 1_000_000) * rates.cachedInput;
    const outUsd = ((avgBilledOutput * cnt) / 1_000_000) * rates.output;
    return {
      inputUsd: Number((uncachedInUsd + cachedInUsd).toFixed(4)),
      uncachedInUsd: Number(uncachedInUsd.toFixed(4)),
      cachedInUsd: Number(cachedInUsd.toFixed(4)),
      outputUsd: Number(outUsd.toFixed(4)),
      totalUsd: Number((uncachedInUsd + cachedInUsd + outUsd).toFixed(4)),
      perComboUsd: Number(((uncachedInUsd + cachedInUsd + outUsd) / Math.max(1, cnt)).toFixed(6)),
    };
  };

  // Also compute zero-cache conservative ceiling for Batch API (in case batch workers don't share cache hits)
  const batchNoCacheInUsd = ((avgPrompt * targetCount) / 1_000_000) * batchRates.input;
  const batchNoCacheOutUsd = ((avgBilledOutput * targetCount) / 1_000_000) * batchRates.output;
  const batchNoCacheTotalUsd = Number((batchNoCacheInUsd + batchNoCacheOutUsd).toFixed(4));

  return {
    sampleCount: usageRecords.length,
    avgTokensPerCombo: {
      promptTokens: Number(avgPrompt.toFixed(1)),
      cachedInputTokens: Number(avgCached.toFixed(1)),
      uncachedInputTokens: Number(avgUncachedInput.toFixed(1)),
      jsonOutputTokens: Number(avgCand.toFixed(1)),
      thinkingTokens: Number(avgThoughts.toFixed(1)),
      billedOutputTokens: Number(avgBilledOutput.toFixed(1)),
      totalTokens: Number((avgPrompt + avgBilledOutput).toFixed(1)),
    },
    actualSampleBatchUsd: calcForRates(batchRates, usageRecords.length),
    actualSampleSyncEquivalentUsd: calcForRates(syncRates, usageRecords.length),
    projectedFull6105BatchUsd: {
      ...calcForRates(batchRates, targetCount),
      noCacheCeilingUsd: batchNoCacheTotalUsd,
      noCacheInputUsd: Number(batchNoCacheInUsd.toFixed(4)),
      noCacheOutputUsd: Number(batchNoCacheOutUsd.toFixed(4)),
      projectedTotalInputTokens: Math.round(avgPrompt * targetCount),
      projectedTotalBilledOutputTokens: Math.round(avgBilledOutput * targetCount),
    },
    projectedFull6105StandardSyncUsd: calcForRates(syncRates, targetCount),
  };
}

function extractJsonAndUsage(respObj) {
  const usage = respObj?.usageMetadata || {};
  const usageNorm = {
    promptTokenCount: usage.promptTokenCount || 0,
    cachedContentTokenCount: usage.cachedContentTokenCount || 0,
    candidatesTokenCount: usage.candidatesTokenCount || 0,
    thoughtsTokenCount: usage.thoughtsTokenCount || 0,
    totalTokenCount: usage.totalTokenCount || 0,
  };

  const candidates = respObj?.candidates || [];
  let text = '';
  for (const cand of candidates) {
    const parts = cand?.content?.parts || [];
    for (const part of parts) {
      if (part.thought) continue;
      if (typeof part.text === 'string') text += part.text;
    }
    if (text) break;
  }

  if (!text.trim()) {
    throw new Error(`Empty text candidate in response: ${JSON.stringify(respObj).slice(0, 350)}`);
  }

  const clean = text.trim().replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const parsed = JSON.parse(clean);
  const clamp15 = (n) => Math.max(1, Math.min(5, Math.round(Number(n) || 1)));

  const ductTapeScore = clamp15(parsed.ductTapeScore);
  const humorPhysicsScore = clamp15(parsed.humorPhysicsScore);
  const avgScore = Number(((ductTapeScore + humorPhysicsScore) / 2).toFixed(2));
  const minScore = Math.min(ductTapeScore, humorPhysicsScore);

  return {
    scores: {
      ductTapeScore,
      humorPhysicsScore,
      avgScore,
      minScore,
      hasUnjustifiedTapeOrStrap: Boolean(parsed.hasUnjustifiedTapeOrStrap),
      reason: String(parsed.reason || '').trim(),
      redesignIdea: String(parsed.redesignIdea || '').trim(),
    },
    usage: usageNorm,
  };
}

function rankResultsWorstFirst(records) {
  return records.slice().sort((a, b) => {
    if (a.avgScore !== b.avgScore) return a.avgScore - b.avgScore;
    if (a.minScore !== b.minScore) return a.minScore - b.minScore;
    if (a.ductTapeScore !== b.ductTapeScore) return a.ductTapeScore - b.ductTapeScore;
    if (a.humorPhysicsScore !== b.humorPhysicsScore) return a.humorPhysicsScore - b.humorPhysicsScore;
    if (a.hasUnjustifiedTapeOrStrap !== b.hasUnjustifiedTapeOrStrap) {
      return a.hasUnjustifiedTapeOrStrap ? -1 : 1;
    }
    if (a.isStar !== b.isStar) return a.isStar ? -1 : 1;
    if (a.maxTier !== b.maxTier) return a.maxTier - b.maxTier;
    return a.key.localeCompare(b.key);
  });
}

function buildAuditSummary(ranked, costBreakdown, meta) {
  const n = Math.max(1, ranked.length);
  let sumTape = 0;
  let sumHumor = 0;
  let sumAvg = 0;
  const tapeHist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const humorHist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let unjustifiedTapeCount = 0;
  let severeOffenders = 0; // ductTapeScore <= 2 || humorPhysicsScore <= 2
  let weakCandidates = 0;  // avgScore <= 2.5 || minScore <= 2

  const byBand = {
    early: { count: 0, sumAvg: 0, weak: 0 },
    mid:   { count: 0, sumAvg: 0, weak: 0 },
    late:  { count: 0, sumAvg: 0, weak: 0 },
  };
  const byWavePrefix = new Map();

  for (const r of ranked) {
    sumTape += r.ductTapeScore;
    sumHumor += r.humorPhysicsScore;
    sumAvg += r.avgScore;
    tapeHist[r.ductTapeScore] = (tapeHist[r.ductTapeScore] || 0) + 1;
    humorHist[r.humorPhysicsScore] = (humorHist[r.humorPhysicsScore] || 0) + 1;
    if (r.hasUnjustifiedTapeOrStrap) unjustifiedTapeCount++;
    const isWeak = r.avgScore <= 2.5 || r.minScore <= 2;
    if (r.ductTapeScore <= 2 || r.humorPhysicsScore <= 2) severeOffenders++;
    if (isWeak) weakCandidates++;

    if (byBand[r.tierBand]) {
      byBand[r.tierBand].count++;
      byBand[r.tierBand].sumAvg += r.avgScore;
      if (isWeak) byBand[r.tierBand].weak++;
    }

    const wave = r.sourceSheet ? r.sourceSheet.split('_')[0] : 'standalone';
    if (!byWavePrefix.has(wave)) byWavePrefix.set(wave, { count: 0, sumTape: 0, sumHumor: 0, weak: 0 });
    const w = byWavePrefix.get(wave);
    w.count++;
    w.sumTape += r.ductTapeScore;
    w.sumHumor += r.humorPhysicsScore;
    if (isWeak) w.weak++;
  }

  const waveSummary = {};
  for (const [k, w] of [...byWavePrefix.entries()].sort((x, y) => (x[1].sumTape / x[1].count) - (y[1].sumTape / y[1].count))) {
    waveSummary[k] = {
      count: w.count,
      meanDuctTape: Number((w.sumTape / w.count).toFixed(2)),
      meanHumor: Number((w.sumHumor / w.count).toFixed(2)),
      weakCount: w.weak,
      weakPct: Number(((w.weak / w.count) * 100).toFixed(1)),
    };
  }

  return {
    generatedAt: new Date().toISOString(),
    model: meta.model,
    scope: meta.scope,
    mediaResolution: meta.mediaRes,
    thinkingLevel: meta.thinkingLevel,
    auditedCount: ranked.length,
    meanDuctTapeScore: Number((sumTape / n).toFixed(2)),
    meanHumorPhysicsScore: Number((sumHumor / n).toFixed(2)),
    meanOverallScore: Number((sumAvg / n).toFixed(2)),
    ductTapeHistogram: tapeHist,
    humorPhysicsHistogram: humorHist,
    unjustifiedTapeOrStrapCount: unjustifiedTapeCount,
    unjustifiedTapeOrStrapPct: Number(((unjustifiedTapeCount / n) * 100).toFixed(1)),
    severeOffendersLeq2Count: severeOffenders,
    severeOffendersLeq2Pct: Number(((severeOffenders / n) * 100).toFixed(1)),
    regenRecommendedCount: weakCandidates,
    regenRecommendedPct: Number(((weakCandidates / n) * 100).toFixed(1)),
    tierBandBreakdown: Object.fromEntries(
      Object.entries(byBand).map(([b, v]) => [
        b,
        {
          count: v.count,
          meanOverallScore: v.count ? Number((v.sumAvg / v.count).toFixed(2)) : 0,
          weakCount: v.weak,
        },
      ])
    ),
    sheetWaveBreakdown: waveSummary,
    costAnalysis: costBreakdown,
  };
}

async function uploadFileResumable(apiKey, filePath, mimeType, displayName) {
  const stat = fs.statSync(filePath);
  const startRes = await fetch(`${API_BASE}/upload/v1beta/files`, {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey,
      'X-Goog-Upload-Protocol': 'resumable',
      'X-Goog-Upload-Command': 'start',
      'X-Goog-Upload-Header-Content-Length': String(stat.size),
      'X-Goog-Upload-Header-Content-Type': mimeType,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ file: { display_name: displayName } }),
  });
  if (!startRes.ok) {
    throw new Error(`Files API start upload failed (${startRes.status}): ${await startRes.text()}`);
  }
  const uploadUrl = startRes.headers.get('x-goog-upload-url');
  if (!uploadUrl) throw new Error('Files API did not return x-goog-upload-url header.');

  // Stream in 8 MB chunks so even 130 MB full-catalog JSONLs use minimal RAM
  const CHUNK_SIZE = 8 * 1024 * 1024;
  const fd = fs.openSync(filePath, 'r');
  let offset = 0;
  let finalData = null;
  try {
    while (offset < stat.size) {
      const remaining = stat.size - offset;
      const toRead = Math.min(CHUNK_SIZE, remaining);
      const buf = Buffer.allocUnsafe(toRead);
      const bytesRead = fs.readSync(fd, buf, 0, toRead, offset);
      const isLast = offset + bytesRead >= stat.size;
      const cmd = isLast ? 'upload, finalize' : 'upload';

      const res = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          'Content-Length': String(bytesRead),
          'X-Goog-Upload-Offset': String(offset),
          'X-Goog-Upload-Command': cmd,
        },
        body: bytesRead === buf.length ? buf : buf.subarray(0, bytesRead),
      });
      if (!res.ok) {
        throw new Error(`Files API chunk upload failed at offset ${offset} (${res.status}): ${await res.text()}`);
      }
      if (isLast) {
        finalData = await res.json();
      }
      offset += bytesRead;
    }
  } finally {
    fs.closeSync(fd);
  }
  return finalData?.file || finalData;
}

async function submitBatchRun(apiKey, targets, opts, estCost) {
  fs.mkdirSync(JOBS_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const runTag = `carbon_audit_${opts.scope}${targets.length}_${stamp}`;

  const shards = [];
  for (let i = 0; i < targets.length; i += opts.shardSize) {
    shards.push(targets.slice(i, i + opts.shardSize));
  }

  console.log(`Preparing ${shards.length} Batch API shard(s) for ${targets.length} weapon combos...`);
  const shardMetas = [];

  for (let si = 0; si < shards.length; si++) {
    const shardItems = shards[si];
    const shardTag = shards.length === 1 ? runTag : `${runTag}_s${si + 1}of${shards.length}`;
    const jsonlPath = path.join(JOBS_DIR, `${shardTag}.jsonl`);

    const ws = fs.createWriteStream(jsonlPath, { encoding: 'utf8' });
    for (const combo of shardItems) {
      const req = buildGenerateContentRequest(combo, opts);
      ws.write(JSON.stringify({ key: combo.key, request: req }) + '\n');
    }
    await new Promise((resolve, reject) => {
      ws.end(resolve);
      ws.on('error', reject);
    });

    const mb = (fs.statSync(jsonlPath).size / (1024 * 1024)).toFixed(2);
    console.log(`  [Shard ${si + 1}/${shards.length}] Wrote ${shardItems.length} requests (${mb} MB) -> ${path.relative(ROOT, jsonlPath)}`);

    const uploaded = await uploadFileResumable(apiKey, jsonlPath, 'application/jsonl', shardTag);
    console.log(`  [Shard ${si + 1}/${shards.length}] Uploaded JSONL -> ${uploaded.name}`);

    const createRes = await fetch(`${API_BASE}/v1beta/models/${opts.model}:batchGenerateContent`, {
      method: 'POST',
      headers: {
        'x-goog-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        batch: {
          display_name: shardTag,
          input_config: {
            file_name: uploaded.name,
          },
        },
      }),
    });

    if (!createRes.ok) {
      const errTxt = await createRes.text();
      // Save partial progress if multi-shard hit an enqueued token limit so remaining shards can queue after shard 1 finishes
      if (shardMetas.length > 0) {
        console.warn(`  [WARN] Shard ${si + 1} hit API error (${createRes.status}); saving ${shardMetas.length} submitted shard(s) and queuing remaining ${shards.length - si} shard(s) as pending.`);
        for (let remIdx = si; remIdx < shards.length; remIdx++) {
          const remTag = `${runTag}_s${remIdx + 1}of${shards.length}`;
          const remJsonl = path.join(JOBS_DIR, `${remTag}.jsonl`);
          if (!fs.existsSync(remJsonl)) {
            const rws = fs.createWriteStream(remJsonl, { encoding: 'utf8' });
            for (const c of shards[remIdx]) rws.write(JSON.stringify({ key: c.key, request: buildGenerateContentRequest(c, opts) }) + '\n');
            await new Promise((res, rej) => { rws.end(res); rws.on('error', rej); });
          }
          shardMetas.push({
            shardTag: remTag,
            jsonlPath: path.relative(ROOT, remJsonl),
            batchName: null,
            state: 'LOCAL_QUEUED_AWAITING_QUOTA',
            keys: shards[remIdx].map((c) => c.key),
          });
        }
        break;
      }
      throw new Error(`batchGenerateContent failed (${createRes.status}): ${errTxt}`);
    }

    const jobResp = await createRes.json();
    console.log(`  [Shard ${si + 1}/${shards.length}] Created Gemini Batch Job: ${jobResp.name}`);
    shardMetas.push({
      shardTag,
      jsonlPath: path.relative(ROOT, jsonlPath),
      uploadedFileName: uploaded.name,
      batchName: jobResp.name,
      state: jobResp.metadata?.state || 'JOB_STATE_PENDING',
      keys: shardItems.map((c) => c.key),
    });
  }

  const defaultOutJson = opts.outJson || (
    opts.scope === 'full'
      ? path.join(PLAYTEST_DIR, 'carbon_art_audit.json')
      : path.join(PLAYTEST_DIR, `carbon_art_audit_sample${targets.length}.json`)
  );
  const defaultOutPng = opts.outPng || (
    opts.scope === 'full'
      ? path.join(PLAYTEST_DIR, 'carbon_art_audit_comparison.png')
      : path.join(PLAYTEST_DIR, `carbon_art_audit_sample${targets.length}.png`)
  );

  const meta = {
    runTag,
    scope: opts.scope,
    model: opts.model,
    mediaRes: opts.mediaRes,
    thinkingLevel: opts.thinkingLevel,
    totalCombos: targets.length,
    estUsd: Number(estCost.totalUsd.toFixed(4)),
    createdAt: new Date().toISOString(),
    state: 'JOB_STATE_PENDING',
    outJson: path.relative(ROOT, path.resolve(ROOT, defaultOutJson)),
    outPng: path.relative(ROOT, path.resolve(ROOT, defaultOutPng)),
    shards: shardMetas,
  };

  const metaPath = path.join(JOBS_DIR, `${runTag}.meta.json`);
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n', 'utf8');
  console.log(`Saved audit run metadata: ${path.relative(ROOT, metaPath)}`);

  if (opts.wait) {
    await pollBatchRun(apiKey, runTag, true, opts);
  } else {
    console.log(`To poll and finalize results, run:\n  node tools/audit_combo_humor.mjs --poll ${runTag} --wait`);
  }
}

function findJobMetaPath(target) {
  if (!fs.existsSync(JOBS_DIR)) throw new Error('No audit batch jobs directory found.');
  const files = fs.readdirSync(JOBS_DIR).filter((f) => f.endsWith('.meta.json')).sort();
  if (files.length === 0) throw new Error('No saved audit batch jobs found.');
  if (!target || target === 'latest') return path.join(JOBS_DIR, files[files.length - 1]);
  const exact = files.find((f) => f === `${target}.meta.json` || f === target);
  if (exact) return path.join(JOBS_DIR, exact);
  const partial = files.find((f) => f.includes(target));
  if (partial) return path.join(JOBS_DIR, partial);
  throw new Error(`Could not find audit job matching: ${target}`);
}

async function pollBatchRun(apiKey, target, waitUntilDone, opts) {
  const metaPath = findJobMetaPath(target);
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));

  const doneStates = new Set([
    'JOB_STATE_SUCCEEDED', 'JOB_STATE_FAILED', 'JOB_STATE_CANCELLED', 'JOB_STATE_EXPIRED',
    'BATCH_STATE_SUCCEEDED', 'BATCH_STATE_FAILED', 'BATCH_STATE_CANCELLED', 'BATCH_STATE_EXPIRED',
  ]);
  const okStates = new Set(['JOB_STATE_SUCCEEDED', 'BATCH_STATE_SUCCEEDED']);

  while (true) {
    let allFinished = true;
    let activeSubmittedCount = 0;

    for (let si = 0; si < meta.shards.length; si++) {
      const sh = meta.shards[si];
      if (!sh.batchName) {
        allFinished = false;
        continue;
      }
      if (doneStates.has(sh.state) && sh.responsesFile) {
        continue;
      }

      const res = await fetch(`${API_BASE}/v1beta/${sh.batchName}`, {
        headers: { 'x-goog-api-key': apiKey },
      });
      if (!res.ok) {
        throw new Error(`Failed polling ${sh.batchName} (${res.status}): ${await res.text()}`);
      }
      const statusData = await res.json();
      const state = statusData.metadata?.state || (statusData.done ? 'JOB_STATE_SUCCEEDED' : 'JOB_STATE_RUNNING');
      const stats = statusData.metadata?.batchStats || {};
      sh.state = state;
      if (statusData.response?.responsesFile) {
        sh.responsesFile = statusData.response.responsesFile;
      }
      if (statusData.error) {
        sh.error = statusData.error;
      }

      console.log(
        `[${sh.shardTag}] state=${state}` +
        (stats.requestCount ? ` | total=${stats.requestCount} ok=${stats.successfulRequestCount || 0} fail=${stats.failedRequestCount || 0}` : '')
      );

      if (!doneStates.has(state) && !statusData.done) {
        allFinished = false;
        activeSubmittedCount++;
      }
    }

    // Submit any locally queued shard once active shards free up enqueued-token quota
    for (let si = 0; si < meta.shards.length; si++) {
      const sh = meta.shards[si];
      if (!sh.batchName && activeSubmittedCount === 0) {
        const absJsonl = path.resolve(ROOT, sh.jsonlPath);
        console.log(`Submitting queued shard ${sh.shardTag}...`);
        const uploaded = await uploadFileResumable(apiKey, absJsonl, 'application/jsonl', sh.shardTag);
        const createRes = await fetch(`${API_BASE}/v1beta/models/${meta.model}:batchGenerateContent`, {
          method: 'POST',
          headers: {
            'x-goog-api-key': apiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            batch: {
              display_name: sh.shardTag,
              input_config: { file_name: uploaded.name },
            },
          }),
        });
        if (createRes.ok) {
          const jobResp = await createRes.json();
          sh.uploadedFileName = uploaded.name;
          sh.batchName = jobResp.name;
          sh.state = jobResp.metadata?.state || 'JOB_STATE_PENDING';
          activeSubmittedCount++;
          allFinished = false;
          console.log(`  Created Gemini Batch Job: ${sh.batchName}`);
        }
      }
    }

    meta.lastPolledAt = new Date().toISOString();
    meta.state = allFinished
      ? (meta.shards.every((s) => okStates.has(s.state)) ? 'JOB_STATE_SUCCEEDED' : 'JOB_STATE_PARTIAL_OR_FAILED')
      : 'JOB_STATE_RUNNING';
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n', 'utf8');

    if (allFinished || !waitUntilDone) break;
    await new Promise((r) => setTimeout(r, 15000));
  }

  if (!meta.shards.every((s) => okStates.has(s.state))) {
    console.log(`Run ${meta.runTag} is currently in state: ${meta.state}`);
    return;
  }

  // Download and assemble all shard responses
  const { combos, secretEntry } = loadFullCatalog();
  const comboMap = new Map(combos.map((c) => [c.key, c]));
  comboMap.set(secretEntry.key, secretEntry);

  const scoredRecords = [];
  const usageRecords = [];
  const failedKeys = [];

  for (const sh of meta.shards) {
    if (!sh.responsesFile) {
      throw new Error(`Shard ${sh.shardTag} succeeded without responsesFile!`);
    }
    console.log(`Downloading batch results from ${sh.responsesFile}...`);
    const dlRes = await fetch(`${API_BASE}/download/v1beta/${sh.responsesFile}:download?alt=media`, {
      headers: { 'x-goog-api-key': apiKey },
    });
    if (!dlRes.ok) {
      throw new Error(`Failed downloading ${sh.responsesFile} (${dlRes.status}): ${await dlRes.text()}`);
    }

    const rl = readline.createInterface({
      input: Readable.fromWeb(dlRes.body),
      crlfDelay: Infinity,
    });

    for await (const line of rl) {
      if (!line || !line.trim()) continue;
      const obj = JSON.parse(line);
      const key = obj.key;
      if (obj.error) {
        failedKeys.push({ key, error: obj.error });
        console.error(`  [FAIL] ${key}: ${JSON.stringify(obj.error)}`);
        continue;
      }
      const combo = comboMap.get(key);
      if (!combo) continue;
      try {
        const { scores, usage } = extractJsonAndUsage(obj.response);
        usageRecords.push(usage);
        scoredRecords.push(formatAuditedRecord(combo, scores, usage));
      } catch (parseErr) {
        failedKeys.push({ key, error: parseErr.message });
        console.error(`  [PARSE-ERR] ${key}: ${parseErr.message}`);
      }
    }
  }

  // Retry any rare transient per-item failures synchronously so the dataset has 100% coverage
  if (failedKeys.length > 0 && failedKeys.length <= 40) {
    console.log(`Retrying ${failedKeys.length} failed item(s) via generateContent fallback...`);
    for (const fk of failedKeys) {
      const combo = comboMap.get(fk.key);
      if (!combo) continue;
      try {
        const { scores, usage } = await scoreOneSync(apiKey, combo, {
          model: meta.model,
          mediaRes: meta.mediaRes,
          thinkingLevel: meta.thinkingLevel,
        });
        usageRecords.push(usage);
        scoredRecords.push(formatAuditedRecord(combo, scores, usage));
      } catch (retryErr) {
        console.error(`  [RETRY-FAIL] ${fk.key}: ${retryErr.message}`);
      }
    }
  }

  await finalizeAuditOutputs(scoredRecords, usageRecords, meta, opts);
}

function formatAuditedRecord(combo, scores, usage) {
  return {
    key: combo.key,
    name: combo.name,
    desc: combo.desc,
    items: [combo.itemA.id, combo.itemB.id],
    itemNames: [combo.itemA.name, combo.itemB.name],
    tiers: [combo.itemA.tier, combo.itemB.tier],
    minTier: combo.minTier,
    maxTier: combo.maxTier,
    tierBand: combo.tierBand,
    recipeType: combo.recipeType,
    isStar: combo.isStar,
    hasFastenerIngredient: combo.hasFastenerIngredient,
    sourceSheet: combo.sourceSheet,
    sourceGrid: combo.sourceGrid,
    webpFile: `assets/webp/weapons/${combo.key}.webp`,
    ductTapeScore: scores.ductTapeScore,
    humorPhysicsScore: scores.humorPhysicsScore,
    avgScore: scores.avgScore,
    minScore: scores.minScore,
    hasUnjustifiedTapeOrStrap: scores.hasUnjustifiedTapeOrStrap,
    reason: scores.reason,
    redesignIdea: scores.redesignIdea,
    tokens: {
      input: usage.promptTokenCount,
      cachedInput: usage.cachedContentTokenCount,
      output: usage.candidatesTokenCount,
      thinking: usage.thoughtsTokenCount,
    },
  };
}

async function scoreOneSync(apiKey, combo, opts) {
  const reqBody = buildGenerateContentRequest(combo, opts);
  const url = `${API_BASE}/v1beta/models/${opts.model}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(reqBody),
  });
  if (!res.ok) {
    throw new Error(`generateContent HTTP ${res.status} for ${combo.key}: ${(await res.text()).slice(0, 400)}`);
  }
  const data = await res.json();
  return extractJsonAndUsage(data);
}

async function runSyncSample(apiKey, targets, opts) {
  const scoredRecords = [];
  const usageRecords = [];
  let done = 0;

  for (let i = 0; i < targets.length; i += opts.concurrency) {
    const chunk = targets.slice(i, i + opts.concurrency);
    const results = await Promise.all(
      chunk.map(async (combo) => {
        const { scores, usage } = await scoreOneSync(apiKey, combo, opts);
        return { combo, scores, usage };
      })
    );
    for (const r of results) {
      usageRecords.push(r.usage);
      scoredRecords.push(formatAuditedRecord(r.combo, r.scores, r.usage));
      done++;
    }
    console.log(`  [SYNC] Scored ${done}/${targets.length} combos...`);
  }

  const outJson = opts.outJson || (
    opts.scope === 'full'
      ? path.join(PLAYTEST_DIR, 'carbon_art_audit.json')
      : path.join(PLAYTEST_DIR, `carbon_art_audit_sample${targets.length}.json`)
  );
  const outPng = opts.outPng || (
    opts.scope === 'full'
      ? path.join(PLAYTEST_DIR, 'carbon_art_audit_comparison.png')
      : path.join(PLAYTEST_DIR, `carbon_art_audit_sample${targets.length}.png`)
  );

  const meta = {
    runTag: `sync_${opts.scope}${targets.length}`,
    scope: opts.scope,
    model: opts.model,
    mediaRes: opts.mediaRes,
    thinkingLevel: opts.thinkingLevel,
    outJson: path.relative(ROOT, path.resolve(ROOT, outJson)),
    outPng: path.relative(ROOT, path.resolve(ROOT, outPng)),
  };

  await finalizeAuditOutputs(scoredRecords, usageRecords, meta, opts);
}

async function finalizeAuditOutputs(scoredRecords, usageRecords, meta, opts) {
  fs.mkdirSync(PLAYTEST_DIR, { recursive: true });
  const ranked = rankResultsWorstFirst(scoredRecords);
  const costBreakdown = computeEmpiricalCostFromUsage(usageRecords, meta.model, 6105);
  const summary = buildAuditSummary(ranked, costBreakdown, meta);

  const outJsonAbs = path.resolve(ROOT, opts.outJson || meta.outJson);
  const payload = {
    summary,
    results: ranked,
  };
  fs.mkdirSync(path.dirname(outJsonAbs), { recursive: true });
  fs.writeFileSync(outJsonAbs, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`\nSaved ranked audit JSON (worst-first, ${ranked.length} combos): ${path.relative(ROOT, outJsonAbs)}`);

  printConsoleSummary(summary, ranked);

  const outPngAbs = path.resolve(ROOT, opts.outPng || meta.outPng);
  renderComparisonContactSheetPng(payload, outPngAbs, opts.compareCount);
  console.log(`Rendered comparison PNG contact sheet: ${path.relative(ROOT, outPngAbs)}`);

  if (meta.scope === 'full') {
    exportNanoBananaRegenBatch(payload, opts);
  }
}

function printConsoleSummary(s, ranked) {
  const c = s.costAnalysis;
  const p = c.projectedFull6105BatchUsd;
  console.log(`\n=== Gemini Carbon Weapon Art & Humor Audit Summary (${s.auditedCount} combos) ===`);
  console.log(`Model:                 ${s.model} (mediaRes=${s.mediaResolution}, thinking=${s.thinkingLevel})`);
  console.log(`Mean Duct-Tape Score:  ${s.meanDuctTapeScore} / 5.00  | Histogram: 1:${s.ductTapeHistogram[1]} 2:${s.ductTapeHistogram[2]} 3:${s.ductTapeHistogram[3]} 4:${s.ductTapeHistogram[4]} 5:${s.ductTapeHistogram[5]}`);
  console.log(`Mean Humor & Physics:  ${s.meanHumorPhysicsScore} / 5.00  | Histogram: 1:${s.humorPhysicsHistogram[1]} 2:${s.humorPhysicsHistogram[2]} 3:${s.humorPhysicsHistogram[3]} 4:${s.humorPhysicsHistogram[4]} 5:${s.humorPhysicsHistogram[5]}`);
  console.log(`Unjustified Tape/Paste:${s.unjustifiedTapeOrStrapCount} / ${s.auditedCount} (${s.unjustifiedTapeOrStrapPct}%)`);
  console.log(`Weak / Regen Flagged:  ${s.regenRecommendedCount} / ${s.auditedCount} (${s.regenRecommendedPct}%) [avg <= 2.5 or min <= 2]`);
  console.log(`\n--- Empirical Token & Full 6,105-Combo Batch Cost Breakdown ---`);
  console.log(`Avg Tokens / Combo:    ${c.avgTokensPerCombo.promptTokens} input (${c.avgTokensPerCombo.cachedInputTokens} cached) + ${c.avgTokensPerCombo.billedOutputTokens} billed output (${c.avgTokensPerCombo.jsonOutputTokens} JSON + ${c.avgTokensPerCombo.thinkingTokens} thinking)`);
  console.log(`This Run Batch Cost:   $${c.actualSampleBatchUsd.totalUsd.toFixed(4)} USD (vs $${c.actualSampleSyncEquivalentUsd.totalUsd.toFixed(4)} standard sync)`);
  console.log(`Full 6,105 Batch Est.: $${p.totalUsd.toFixed(2)} USD (with observed cache rate) — $${p.noCacheCeilingUsd.toFixed(2)} USD max ceiling (0% cache)`);
  console.log(`  - Input (6,105):     ~${p.projectedTotalInputTokens.toLocaleString()} tokens -> $${p.noCacheInputUsd.toFixed(2)} USD @ $2.00/1M (50%-off Batch)`);
  console.log(`  - Output+Think:      ~${p.projectedTotalBilledOutputTokens.toLocaleString()} tokens -> $${p.noCacheOutputUsd.toFixed(2)} USD @ $10.00/1M (50%-off Batch)`);
  console.log(`  - Standard Sync Eq.: $${c.projectedFull6105StandardSyncUsd.totalUsd.toFixed(2)} USD (Batch saves 50%!)`);

  console.log(`\nBottom 5 Lowest-Scoring Combos:`);
  for (const r of ranked.slice(0, 5)) {
    console.log(`  [AVG ${r.avgScore.toFixed(1)} | Tape ${r.ductTapeScore}/5 | Humor ${r.humorPhysicsScore}/5] ${r.key} ("${r.name}") — ${r.reason}`);
  }
  console.log(`\nTop 5 Highest-Scoring Combos:`);
  for (const r of ranked.slice(-5).reverse()) {
    console.log(`  [AVG ${r.avgScore.toFixed(1)} | Tape ${r.ductTapeScore}/5 | Humor ${r.humorPhysicsScore}/5] ${r.key} ("${r.name}") — ${r.reason}`);
  }
}

/**
 * Renders a crisp 1920px-wide PNG contact sheet comparing the Lowest-Scoring N vs Highest-Scoring N weapons
 * using built-in Windows .NET System.Drawing (zero external dependencies).
 */
function renderComparisonContactSheetPng(auditData, outPngAbs, countPerGroup = 10) {
  const ranked = auditData.results || [];
  if (ranked.length === 0) throw new Error('No results in audit JSON to render.');

  const k = Math.min(countPerGroup, Math.floor(ranked.length / 2) || ranked.length);
  const lowest = ranked.slice(0, k);
  // Highest ordered best-first (5.0 down)
  const highest = ranked
    .slice(Math.max(0, ranked.length - k))
    .reverse();

  const resolveSpritePng = (rec) => {
    const p = path.join(CUTOUT_WEAPONS_DIR, `${rec.key}.png`);
    return fs.existsSync(p) ? p : '';
  };

  const specPath = path.join(JOBS_DIR, '_render_sheet_spec.json');
  fs.mkdirSync(JOBS_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(outPngAbs), { recursive: true });

  const s = auditData.summary;
  const pCost = s.costAnalysis?.projectedFull6105BatchUsd;
  const costClause = s.scope === 'local-full'
    ? `Mode: Local In-Session Carbon Vision ($0.00 API Spend)`
    : `Model: ${s.model}  |  Est. Full 6,105 Batch: $${pCost ? pCost.totalUsd.toFixed(2) : '0.00'} USD`;
  const headerSub =
    `${costClause}  |  ` +
    `Audited: ${s.auditedCount} combos  |  Mean Fusion: ${s.meanDuctTapeScore}/5  |  Mean Humor: ${s.meanHumorPhysicsScore}/5  |  ` +
    `Flagged Weak (<=2.5 or min<=2): ${s.regenRecommendedCount}/${s.auditedCount} (${s.regenRecommendedPct}%)`;

  const spec = {
    outPng: outPngAbs,
    title: `Silly Weapon Forge — Weapon Art & Humor Audit (${s.auditedCount.toLocaleString()} Combos)`,
    subtitle: headerSub,
    lowestTitle: `LOWEST-SCORING ${lowest.length} WEAPONS — Lazy Duct-Tape / Side-by-Side / Weak Sight-Gag Offenders`,
    highestTitle: `HIGHEST-SCORING ${highest.length} WEAPONS — Inventive Silhouette Fusions & Slapstick Contraptions`,
    lowest: lowest.map((r, idx) => ({
      rankLabel: `WORST #${idx + 1}`,
      tierLabel: `T${r.maxTier} ${r.isStar ? 'STAR' : r.recipeType.toUpperCase()}`,
      sheetLabel: r.sourceSheet || 'raw',
      key: r.key,
      name: r.name,
      ingredients: `${r.itemNames[0]} + ${r.itemNames[1]}`,
      tape: r.ductTapeScore,
      humor: r.humorPhysicsScore,
      avg: r.avgScore.toFixed(1),
      tapeFlag: r.hasUnjustifiedTapeOrStrap,
      reason: r.reason,
      redesign: r.redesignIdea,
      pngPath: resolveSpritePng(r),
    })),
    highest: highest.map((r, idx) => ({
      rankLabel: `BEST #${idx + 1}`,
      tierLabel: `T${r.maxTier} ${r.isStar ? 'STAR' : r.recipeType.toUpperCase()}`,
      sheetLabel: r.sourceSheet || 'raw',
      key: r.key,
      name: r.name,
      ingredients: `${r.itemNames[0]} + ${r.itemNames[1]}`,
      tape: r.ductTapeScore,
      humor: r.humorPhysicsScore,
      avg: r.avgScore.toFixed(1),
      tapeFlag: r.hasUnjustifiedTapeOrStrap,
      reason: r.reason,
      redesign: '',
      pngPath: resolveSpritePng(r),
    })),
  };

  fs.writeFileSync(specPath, JSON.stringify(spec, null, 2), 'utf8');

  const psScript = `
Add-Type -AssemblyName System.Drawing
$specJson = [System.IO.File]::ReadAllText('${specPath.replace(/'/g, "''")}', [System.Text.Encoding]::UTF8)
$spec = $specJson | ConvertFrom-Json

$cols = 5
$cardW = 362
$lowCardH = 442
$highCardH = 386
$gap = 18
$padX = 24
$W = $padX * 2 + $cols * $cardW + ($cols - 1) * $gap

$lowRows = [Math]::Ceiling($spec.lowest.Count / $cols)
$highRows = [Math]::Ceiling($spec.highest.Count / $cols)

$headerH = 92
$secBannerH = 44
$H = $headerH + $secBannerH + $lowRows * ($lowCardH + $gap) + 14 + $secBannerH + $highRows * ($highCardH + $gap) + 20

$bmp = New-Object System.Drawing.Bitmap($W, $H, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit

function New-Brush($hex) {
  return New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($hex))
}
function New-Pen($hex, $w) {
  return New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml($hex), $w)
}
function Fill-RoundRect($gfx, $brush, $x, $y, $w, $h, $r) {
  $gp = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $gp.AddArc($x, $y, $d, $d, 180, 90)
  $gp.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $gp.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $gp.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $gp.CloseFigure()
  $gfx.FillPath($brush, $gp)
  $gp.Dispose()
}
function Draw-RoundRect($gfx, $pen, $x, $y, $w, $h, $r) {
  $gp = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $gp.AddArc($x, $y, $d, $d, 180, 90)
  $gp.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $gp.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $gp.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $gp.CloseFigure()
  $gfx.DrawPath($pen, $gp)
  $gp.Dispose()
}

$bgBrush = New-Brush '#131019'
$g.FillRectangle($bgBrush, 0, 0, $W, $H)

$fTitle = New-Object System.Drawing.Font('Segoe UI', 19, [System.Drawing.FontStyle]::Bold)
$fSub = New-Object System.Drawing.Font('Segoe UI', 10.5, [System.Drawing.FontStyle]::Regular)
$fSec = New-Object System.Drawing.Font('Segoe UI', 13, [System.Drawing.FontStyle]::Bold)
$fBadge = New-Object System.Drawing.Font('Segoe UI', 8.5, [System.Drawing.FontStyle]::Bold)
$fName = New-Object System.Drawing.Font('Segoe UI', 11.5, [System.Drawing.FontStyle]::Bold)
$fIng = New-Object System.Drawing.Font('Segoe UI', 9, [System.Drawing.FontStyle]::Italic)
$fBody = New-Object System.Drawing.Font('Segoe UI', 8.5, [System.Drawing.FontStyle]::Regular)
$fFix = New-Object System.Drawing.Font('Segoe UI', 8.3, [System.Drawing.FontStyle]::Bold)

$bGold = New-Brush '#FFCA3A'
$bWhite = New-Brush '#F6F3EC'
$bMuted = New-Brush '#B6AFC4'
$bDarkText = New-Brush '#14101C'
$bSpriteWell = New-Brush '#F6F3EC'
$bCardLow = New-Brush '#231720'
$bCardHigh = New-Brush '#16231F'
$pLowBorder = New-Pen '#E04F5F' 2
$pHighBorder = New-Pen '#3BD686' 2

$g.DrawString($spec.title, $fTitle, $bGold, $padX, 16)
$g.DrawString($spec.subtitle, $fSub, $bMuted, $padX, 54)

function Score-Brush($val) {
  if ($val -le 2) { return New-Brush '#FF4D5A' }
  if ($val -eq 3) { return New-Brush '#FFB74D' }
  return New-Brush '#4CE08A'
}

function Draw-Group($items, $startY, $bannerText, $bannerBgHex, $bannerFgHex, $cardBrush, $borderPen, $cardH, $isLow) {
  $bBanBg = New-Brush $bannerBgHex
  $bBanFg = New-Brush $bannerFgHex
  Fill-RoundRect $g $bBanBg $padX $startY ($W - $padX * 2) 36 8
  $g.DrawString($bannerText, $fSec, $bBanFg, ($padX + 14), ($startY + 6))
  $bBanBg.Dispose(); $bBanFg.Dispose()

  $y0 = $startY + $secBannerH
  for ($i = 0; $i -lt $items.Count; $i++) {
    $it = $items[$i]
    $col = $i % $cols
    $row = [Math]::Floor($i / $cols)
    $cx = $padX + $col * ($cardW + $gap)
    $cy = $y0 + $row * ($cardH + $gap)

    Fill-RoundRect $g $cardBrush $cx $cy $cardW $cardH 12
    Draw-RoundRect $g $borderPen $cx $cy $cardW $cardH 12

    # Top rank + tier + source sheet row
    $bRank = if ($isLow) { New-Brush '#FF4D5A' } else { New-Brush '#4CE08A' }
    Fill-RoundRect $g $bRank ($cx + 10) ($cy + 10) 84 22 6
    $g.DrawString($it.rankLabel, $fBadge, $bDarkText, ($cx + 16), ($cy + 13))
    $bRank.Dispose()

    $bTier = New-Brush '#352F44'
    Fill-RoundRect $g $bTier ($cx + 100) ($cy + 10) 96 22 6
    $g.DrawString($it.tierLabel, $fBadge, $bGold, ($cx + 106), ($cy + 13))
    $bTier.Dispose()

    $g.DrawString($it.sheetLabel, $fBadge, $bMuted, ($cx + 204), ($cy + 13))

    # Warm #F6F3EC sprite inspection well (188x188) so duct-tape / cut lines pop cleanly
    $wx = $cx + 12
    $wy = $cy + 40
    $ww = 184
    $wh = 184
    Fill-RoundRect $g $bSpriteWell $wx $wy $ww $wh 10

    if ($it.pngPath -and (Test-Path $it.pngPath)) {
      $sp = [System.Drawing.Image]::FromFile($it.pngPath)
      $g.DrawImage($sp, ($wx + 6), ($wy + 6), ($ww - 12), ($wh - 12))
      $sp.Dispose()
    }

    # Right-side score column next to sprite well
    $sx = $wx + $ww + 12
    $sy = $wy + 4
    $bTape = Score-Brush ([int]$it.tape)
    Fill-RoundRect $g $bTape $sx $sy 142 36 8
    $g.DrawString("DUCT-TAPE: $($it.tape) / 5", $fBadge, $bDarkText, ($sx + 10), ($sy + 10))
    $bTape.Dispose()

    $bHum = Score-Brush ([int]$it.humor)
    Fill-RoundRect $g $bHum $sx ($sy + 44) 142 36 8
    $g.DrawString("HUMOR/PHYS: $($it.humor) / 5", $fBadge, $bDarkText, ($sx + 10), ($sy + 54))
    $bHum.Dispose()

    $bAvg = New-Brush '#2F293D'
    Fill-RoundRect $g $bAvg $sx ($sy + 88) 142 36 8
    $g.DrawString("OVERALL AVG: $($it.avg)", $fBadge, $bWhite, ($sx + 10), ($sy + 98))
    $bAvg.Dispose()

    if ($it.tapeFlag) {
      $bFlag = New-Brush '#7A1C28'
      Fill-RoundRect $g $bFlag $sx ($sy + 132) 142 44 8
      $rectFlag = New-Object System.Drawing.RectangleF(($sx + 8), ($sy + 136), 128, 38)
      $bPink = New-Brush '#FFD2D7'
      $g.DrawString("FLAG: Unjustified Tape / Raw Paste", $fBadge, $bPink, $rectFlag)
      $bPink.Dispose(); $bFlag.Dispose()
    }

    # Weapon title & ingredients
    $ty = $wy + $wh + 8
    $rectName = New-Object System.Drawing.RectangleF(($cx + 12), $ty, ($cardW - 24), 22)
    $g.DrawString($it.name, $fName, $bWhite, $rectName)

    $rectIng = New-Object System.Drawing.RectangleF(($cx + 12), ($ty + 21), ($cardW - 24), 18)
    $g.DrawString("($($it.key))  $($it.ingredients)", $fIng, $bGold, $rectIng)

    # 1-sentence reason
    $rectReason = New-Object System.Drawing.RectangleF(($cx + 12), ($ty + 42), ($cardW - 24), 68)
    $g.DrawString("Critique: $($it.reason)", $fBody, $bMuted, $rectReason)

    # Redesign idea for low cards
    if ($isLow -and $it.redesign) {
      $bFixBox = New-Brush '#2D2130'
      Fill-RoundRect $g $bFixBox ($cx + 10) ($ty + 110) ($cardW - 20) 86 8
      $bCyan = New-Brush '#7CEEFF'
      $rectFix = New-Object System.Drawing.RectangleF(($cx + 16), ($ty + 114), ($cardW - 32), 78)
      $g.DrawString("Carbon Fix: $($it.redesign)", $fFix, $bCyan, $rectFix)
      $bCyan.Dispose(); $bFixBox.Dispose()
    }
  }
}

Draw-Group $spec.lowest $headerH $spec.lowestTitle '#3B1822' '#FF9AA5' $bCardLow $pLowBorder $lowCardH $true
$highStartY = $headerH + $secBannerH + $lowRows * ($lowCardH + $gap) + 14
Draw-Group $spec.highest $highStartY $spec.highestTitle '#153828' '#7BF1B4' $bCardHigh $pHighBorder $highCardH $false

$bmp.Save($spec.outPng, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$bmp.Dispose()
`;

  const psScriptPath = path.join(JOBS_DIR, '_render_sheet.ps1');
  fs.writeFileSync(psScriptPath, psScript, 'utf8');
  execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', psScriptPath], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

/**
 * Exports a ready-to-run Nano Banana regeneration batch for the weakest combos:
 *   1. playtest/carbon_regen_weakest_keys.json (compatible directly with tools/gen_weapon_batch_api.mjs --keys-file)
 *   2. playtest/carbon_regen_descs_patch.json  (Carbon's sight-gag redesign descriptions keyed by combo key)
 *   3. playtest/carbon_regen_prompts.md        (3x3 diversity-packed Nano Banana sheet prompts with Carbon's redesign ideas baked in)
 */
function exportNanoBananaRegenBatch(auditData, opts) {
  const ranked = auditData.results || [];
  const { itemMap, COMBO_DESCS } = loadFullCatalog();

  const candidates = ranked.filter(
    (r) => r.key !== 'secret_binbag_cdcase' && (r.avgScore <= opts.regenMaxAvg || r.minScore <= opts.regenMaxMin)
  );
  const picked = candidates.slice(0, opts.regenLimit);

  if (picked.length === 0) {
    console.log('No weak combos matched regeneration threshold — nothing to export!');
    return;
  }

  // Pack picked combos into diversity-balanced grid*grid sheets (avoiding duplicate items on the same sheet)
  const grid = opts.regenGrid || 3;
  const perSheet = grid * grid;
  const remaining = picked.slice();
  const sheets = [];

  while (remaining.length > 0) {
    const sheetCombos = [];
    const usedItems = new Set();
    for (let slot = 0; slot < perSheet && remaining.length > 0; slot++) {
      // Find earliest (worst-ranked) combo that doesn't repeat an item already placed on this sheet
      let chosenIdx = remaining.findIndex((c) => !usedItems.has(c.items[0]) && !usedItems.has(c.items[1]));
      if (chosenIdx < 0) chosenIdx = 0; // fallback if unavoidable at tail
      const [chosen] = remaining.splice(chosenIdx, 1);
      sheetCombos.push(chosen);
      usedItems.add(chosen.items[0]);
      usedItems.add(chosen.items[1]);
    }
    sheets.push(sheetCombos);
  }

  const orderedKeys = sheets.flatMap((sh) => sh.map((c) => c.key));
  const descsPatch = {};
  for (const c of picked) {
    if (c.redesignIdea) {
      descsPatch[c.key] = c.redesignIdea;
    }
  }

  const keysOutPath = path.join(PLAYTEST_DIR, 'carbon_regen_weakest_keys.json');
  const patchOutPath = path.join(PLAYTEST_DIR, 'carbon_regen_descs_patch.json');
  const mdOutPath = path.join(PLAYTEST_DIR, 'carbon_regen_prompts.md');

  fs.writeFileSync(keysOutPath, JSON.stringify({ count: orderedKeys.length, grid, keys: orderedKeys }, null, 2) + '\n', 'utf8');
  fs.writeFileSync(patchOutPath, JSON.stringify(descsPatch, null, 2) + '\n', 'utf8');

  const labels = cellLabels(grid);
  const mdLines = [
    `# Carbon-Guided Nano Banana Weapon Regeneration Batch`,
    ``,
    `- **Selected Weakest Combos:** \`${orderedKeys.length}\` (out of \`${candidates.length}\` total flagged weak combos with \`avgScore <= ${opts.regenMaxAvg}\` or \`minScore <= ${opts.regenMaxMin}\`)`,
    `- **Packed Sheets:** \`${sheets.length}\` sheets @ \`${grid}x${grid}\` (anti-bleed item-diversity packed)`,
    `- **Est. Nano Banana 2.1 Batch API Cost (@ 2K):** \`$${(sheets.length * 0.027).toFixed(2)} USD\` (\`$0.027/sheet\`)`,
    `- **Direct Batch Runner Command:**`,
    `  \`\`\`powershell`,
    `  node tools/gen_weapon_batch_api.mjs --submit --grid ${grid} --sheets ${sheets.length} --prefix carbonfix --keys-file playtest/carbon_regen_weakest_keys.json --descs-file playtest/carbon_regen_descs_patch.json`,
    `  \`\`\``,
    ``,
  ];

  for (let si = 0; si < sheets.length; si++) {
    const sh = sheets[si];
    const fileName = `carbonfix_${String(si + 1).padStart(3, '0')}.jpg`;
    mdLines.push(`---`, ``, `## Sheet ${si + 1}/${sheets.length}: \`${fileName}\``, ``);
    mdLines.push('```text');
    mdLines.push(buildStyleHeader(grid, true));
    mdLines.push('');
    mdLines.push(`CELL ASSIGNMENTS (EXACTLY ${sh.length} standalone weapons — follow Carbon's inventive physical fusion sight-gag, NO lazy duct tape!):`);
    for (let ci = 0; ci < sh.length; ci++) {
      const c = sh[ci];
      const a = itemMap.get(c.items[0]);
      const b = itemMap.get(c.items[1]);
      const sightGag = c.redesignIdea || COMBO_DESCS[c.key] || c.desc;
      mdLines.push(`- ${labels[ci]}: "${a.name}" + "${b.name}" ("${c.name}") — ${sightGag}`);
    }
    if (sh.length < perSheet) {
      for (let ci = sh.length; ci < perSheet; ci++) {
        mdLines.push(`- ${labels[ci]}: Leave completely blank solid #F6F3EC.`);
      }
    }
    mdLines.push('```', '');
  }

  fs.writeFileSync(mdOutPath, mdLines.join('\n'), 'utf8');
  console.log(`Exported Nano Banana regeneration batch (${orderedKeys.length} combos, ${sheets.length} sheets):`);
  console.log(`  - Keys file:    ${path.relative(ROOT, keysOutPath)}`);
  console.log(`  - Redesign map: ${path.relative(ROOT, patchOutPath)}`);
  console.log(`  - Prompt pack:  ${path.relative(ROOT, mdOutPath)}`);
}

function buildLocalAuditSheets(opts) {
  const { combos, secretEntry } = loadFullCatalog();
  const targets = opts.includeSecret ? [...combos, secretEntry] : combos.slice();

  // Sort chronologically by sourceSheetIndex, then cellIndex/maxTier/key so original generation waves stay grouped
  targets.sort((a, b) => {
    const sa = a.sourceSheetIndex >= 0 ? a.sourceSheetIndex : 99999;
    const sb = b.sourceSheetIndex >= 0 ? b.sourceSheetIndex : 99999;
    if (sa !== sb) return sa - sb;
    if (a.maxTier !== b.maxTier) return a.maxTier - b.maxTier;
    return a.key.localeCompare(b.key);
  });

  fs.mkdirSync(AUDIT_SHEETS_DIR, { recursive: true });
  fs.mkdirSync(AUDIT_RESULTS_DIR, { recursive: true });

  const COLS = 6;
  const ROWS = 6;
  const PER_SHEET = COLS * ROWS; // 36 sprites/sheet -> 170 sheets for 6,105 combos
  const sheetsMeta = [];
  const renderSpecSheets = [];

  const tapeRegex = /\b(taped|strapped|duct[- ]?tape|glued|tied|bolted)\b/i;

  for (let i = 0; i < targets.length; i += PER_SHEET) {
    const slice = targets.slice(i, i + PER_SHEET);
    const sheetNum = Math.floor(i / PER_SHEET) + 1;
    const sheetId = `sheet_${String(sheetNum).padStart(3, '0')}`;
    const pngRel = `playtest/audit_sheets/${sheetId}.png`;
    const pngAbs = path.join(AUDIT_SHEETS_DIR, `${sheetId}.png`);

    const cellsMeta = slice.map((c, idx) => {
      const descMentionsLazyJoin = !c.hasFastenerIngredient && tapeRegex.test(c.desc);
      return {
        idx: idx + 1,
        key: c.key,
        name: c.name,
        items: [c.itemA.id, c.itemB.id],
        itemNames: [c.itemA.name, c.itemB.name],
        maxTier: c.maxTier,
        recipeType: c.recipeType,
        isStar: c.isStar,
        hasFastenerIngredient: c.hasFastenerIngredient,
        descMentionsLazyJoin,
        sourceSheet: c.sourceSheet,
        desc: c.desc,
      };
    });

    sheetsMeta.push({
      sheetNum,
      sheetId,
      pngRel,
      pngAbs,
      count: slice.length,
      cells: cellsMeta,
    });

    renderSpecSheets.push({
      outPng: pngAbs,
      title: `${sheetId.toUpperCase()} (${slice.length} sprites) — Combos #${i + 1}..#${i + slice.length} of ${targets.length}`,
      cells: slice.map((c, idx) => ({
        hdr1: `[${String(idx + 1).padStart(2, '0')}] ${c.key}`,
        hdr2: `${c.isStar ? '★ ' : ''}T${c.maxTier} ${c.name}`,
        hdr3: `${c.itemA.name} + ${c.itemB.name}`,
        pngPath: fs.existsSync(c.cutoutPath) ? c.cutoutPath : '',
      })),
    });
  }

  const manifestPath = path.join(AUDIT_SHEETS_DIR, 'manifest.json');
  fs.writeFileSync(
    manifestPath,
    JSON.stringify({ generatedAt: new Date().toISOString(), totalCombos: targets.length, perSheet: PER_SHEET, totalSheets: sheetsMeta.length, sheets: sheetsMeta }, null, 2) + '\n',
    'utf8'
  );

  // Fast compiled C# System.Drawing batch renderer so all 170 sheets render in ~5-8 seconds
  const renderSpecPath = path.join(AUDIT_SHEETS_DIR, '_batch_render_spec.json');
  fs.writeFileSync(renderSpecPath, JSON.stringify(renderSpecSheets), 'utf8');

  const psBatch = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Web.Extensions

$cs = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.IO;
using System.Threading.Tasks;

public class AuditCellSpec {
    public string hdr1 { get; set; }
    public string hdr2 { get; set; }
    public string hdr3 { get; set; }
    public string pngPath { get; set; }
}
public class AuditSheetSpec {
    public string outPng { get; set; }
    public string title { get; set; }
    public List<AuditCellSpec> cells { get; set; }
}

public static class FastAuditSheetRenderer {
    public static void RenderAll(List<AuditSheetSpec> sheets) {
        Parallel.ForEach(sheets, new ParallelOptions { MaxDegreeOfParallelism = Environment.ProcessorCount }, sh => {
            if (File.Exists(sh.outPng)) return;
            RenderOne(sh);
        });
    }

    public static void RenderOne(AuditSheetSpec sh) {
        int cols = 6;
        int rows = 6;
        int cellW = 236;
        int cellH = 266;
        int gap = 10;
        int pad = 16;
        int topH = 42;
        int W = pad * 2 + cols * cellW + (cols - 1) * gap;
        int H = topH + pad + rows * cellH + (rows - 1) * gap;

        using (Bitmap bmp = new Bitmap(W, H, PixelFormat.Format32bppArgb))
        using (Graphics g = Graphics.FromImage(bmp))
        using (SolidBrush bg = new SolidBrush(Color.FromArgb(20, 17, 27)))
        using (SolidBrush cardBg = new SolidBrush(Color.FromArgb(36, 31, 49)))
        using (SolidBrush wellBg = new SolidBrush(Color.FromArgb(246, 243, 236)))
        using (SolidBrush bGold = new SolidBrush(Color.FromArgb(255, 202, 58)))
        using (SolidBrush bWhite = new SolidBrush(Color.FromArgb(244, 241, 250)))
        using (SolidBrush bMuted = new SolidBrush(Color.FromArgb(182, 175, 200)))
        using (Pen borderPen = new Pen(Color.FromArgb(74, 65, 96), 1.5f))
        using (Font fTitle = new Font("Segoe UI", 13f, FontStyle.Bold))
        using (Font fIdx = new Font("Consolas", 8.8f, FontStyle.Bold))
        using (Font fName = new Font("Segoe UI", 8.5f, FontStyle.Bold))
        using (Font fIng = new Font("Segoe UI", 7.6f, FontStyle.Regular))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.TextRenderingHint = TextRenderingHint.ClearTypeGridFit;
            g.FillRectangle(bg, 0, 0, W, H);
            g.DrawString(sh.title, fTitle, bGold, pad, 10);

            StringFormat clipFmt = new StringFormat(StringFormatFlags.NoWrap);
            clipFmt.Trimming = StringTrimming.EllipsisCharacter;

            for (int i = 0; i < sh.cells.Count; i++) {
                var c = sh.cells[i];
                int col = i % cols;
                int row = i / cols;
                int cx = pad + col * (cellW + gap);
                int cy = topH + row * (cellH + gap);

                g.FillRectangle(cardBg, cx, cy, cellW, cellH);
                g.DrawRectangle(borderPen, cx, cy, cellW, cellH);

                g.DrawString(c.hdr1, fIdx, bGold, new RectangleF(cx + 6, cy + 4, cellW - 12, 15), clipFmt);
                g.DrawString(c.hdr2, fName, bWhite, new RectangleF(cx + 6, cy + 19, cellW - 12, 15), clipFmt);
                g.DrawString(c.hdr3, fIng, bMuted, new RectangleF(cx + 6, cy + 34, cellW - 12, 14), clipFmt);

                int wx = cx + 10;
                int wy = cy + 52;
                int ww = cellW - 20;
                int wh = cellH - 60;
                g.FillRectangle(wellBg, wx, wy, ww, wh);

                if (!string.IsNullOrEmpty(c.pngPath) && File.Exists(c.pngPath)) {
                    using (Image sp = Image.FromFile(c.pngPath)) {
                        int side = Math.Min(ww, wh) - 8;
                        int dx = wx + (ww - side) / 2;
                        int dy = wy + (wh - side) / 2;
                        g.DrawImage(sp, dx, dy, side, side);
                    }
                }
            }
            bmp.Save(sh.outPng, ImageFormat.Png);
        }
    }
}
"@

Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing
$ser = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$ser.MaxJsonLength = 67108864
$raw = [System.IO.File]::ReadAllText('${renderSpecPath.replace(/'/g, "''")}', [System.Text.Encoding]::UTF8)
$list = $ser.Deserialize($raw, [System.Collections.Generic.List[AuditSheetSpec]])
[FastAuditSheetRenderer]::RenderAll($list)
`;

  const psPath = path.join(AUDIT_SHEETS_DIR, '_render_all_sheets.ps1');
  fs.writeFileSync(psPath, psBatch, 'utf8');
  const t0 = Date.now();
  execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', psPath], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const sec = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`Built ${sheetsMeta.length} local 6x6 contact sheets (${targets.length} sprites) in ${sec}s -> ${path.relative(ROOT, AUDIT_SHEETS_DIR)}`);
}

function mergeLocalAuditResults(opts) {
  const { combos, secretEntry } = loadFullCatalog();
  const comboMap = new Map(combos.map((c) => [c.key, c]));
  comboMap.set(secretEntry.key, secretEntry);

  if (!fs.existsSync(AUDIT_RESULTS_DIR)) {
    throw new Error(`Missing local audit results directory: ${AUDIT_RESULTS_DIR}`);
  }
  const files = fs.readdirSync(AUDIT_RESULTS_DIR).filter((f) => f.endsWith('.json')).sort();
  if (files.length === 0) {
    throw new Error(`No chunk result JSONs found in ${AUDIT_RESULTS_DIR}`);
  }

  const seen = new Map();
  for (const f of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(AUDIT_RESULTS_DIR, f), 'utf8'));
    const items = Array.isArray(raw) ? raw : (raw.items || raw.scores || raw.results || []);
    for (const it of items) {
      const key = String(it.k || it.key || '').trim();
      const combo = comboMap.get(key);
      if (!combo) continue;
      const clamp15 = (n) => Math.max(1, Math.min(5, Math.round(Number(n) || 2)));
      const ductTapeScore = clamp15(it.t ?? it.ductTapeScore);
      const humorPhysicsScore = clamp15(it.h ?? it.humorPhysicsScore);
      const avgScore = Number(((ductTapeScore + humorPhysicsScore) / 2).toFixed(2));
      const minScore = Math.min(ductTapeScore, humorPhysicsScore);
      const scores = {
        ductTapeScore,
        humorPhysicsScore,
        avgScore,
        minScore,
        hasUnjustifiedTapeOrStrap: Boolean(it.u ?? it.hasUnjustifiedTapeOrStrap ?? (ductTapeScore <= 2 && !combo.hasFastenerIngredient)),
        reason: String(it.r ?? it.reason ?? '').trim(),
        redesignIdea: String(it.f ?? it.redesignIdea ?? '').trim(),
      };
      const rec = formatAuditedRecord(combo, scores, {});
      delete rec.tokens;
      seen.set(key, rec);
    }
  }

  const missingKeys = combos.filter((c) => !seen.has(c.key)).map((c) => c.key);
  console.log(`Merged ${seen.size} / ${combos.length} weapon combos from ${files.length} result chunk(s).`);
  if (missingKeys.length > 0) {
    console.warn(`WARNING: ${missingKeys.length} combo(s) missing scores (first 15): ${missingKeys.slice(0, 15).join(', ')}`);
  }

  const ranked = rankResultsWorstFirst([...seen.values()]);
  const zeroCost = {
    mode: 'local_antigravity_carbon_vision',
    externalApiKeyUsd: 0,
  };
  const summary = buildAuditSummary(ranked, zeroCost, {
    model: 'antigravity-carbon-local',
    scope: 'local-full',
    mediaRes: '6x6-contact-sheet-png',
    thinkingLevel: 'carbon-medium',
  });
  summary.missingCombosCount = missingKeys.length;

  const outJsonAbs = path.resolve(ROOT, opts.outJson || path.join(PLAYTEST_DIR, 'carbon_art_audit.json'));
  const payload = { summary, results: ranked };
  fs.writeFileSync(outJsonAbs, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Saved ranked full audit JSON (worst-first, ${ranked.length} combos): ${path.relative(ROOT, outJsonAbs)}`);

  console.log(`\n=== Local Carbon Weapon Art & Humor Audit Summary (${summary.auditedCount} combos) ===`);
  console.log(`Mean Fusion / Anti-Mount: ${summary.meanDuctTapeScore} / 5.00 | Histogram: 1:${summary.ductTapeHistogram[1]} 2:${summary.ductTapeHistogram[2]} 3:${summary.ductTapeHistogram[3]} 4:${summary.ductTapeHistogram[4]} 5:${summary.ductTapeHistogram[5]}`);
  console.log(`Mean Humor & Physics:     ${summary.meanHumorPhysicsScore} / 5.00 | Histogram: 1:${summary.humorPhysicsHistogram[1]} 2:${summary.humorPhysicsHistogram[2]} 3:${summary.humorPhysicsHistogram[3]} 4:${summary.humorPhysicsHistogram[4]} 5:${summary.humorPhysicsHistogram[5]}`);
  console.log(`Lazy Tape/Paste/Mount:    ${summary.unjustifiedTapeOrStrapCount} / ${summary.auditedCount} (${summary.unjustifiedTapeOrStrapPct}%)`);
  console.log(`Weak / Regen Flagged:     ${summary.regenRecommendedCount} / ${summary.auditedCount} (${summary.regenRecommendedPct}%) [avg <= 2.5 or min <= 2]`);

  const outPngAbs = path.resolve(ROOT, opts.outPng || path.join(PLAYTEST_DIR, 'carbon_art_audit_comparison.png'));
  renderComparisonContactSheetPng(payload, outPngAbs, opts.compareCount);
  console.log(`Rendered comparison PNG contact sheet: ${path.relative(ROOT, outPngAbs)}`);

  exportNanoBananaRegenBatch(payload, opts);
}

function listJobs() {
  if (!fs.existsSync(JOBS_DIR)) {
    console.log('No audit batch jobs recorded yet.');
    return;
  }
  const files = fs.readdirSync(JOBS_DIR).filter((f) => f.endsWith('.meta.json')).sort();
  if (files.length === 0) {
    console.log('No audit batch jobs recorded yet.');
    return;
  }
  for (const f of files) {
    const m = JSON.parse(fs.readFileSync(path.join(JOBS_DIR, f), 'utf8'));
    console.log(`${m.runTag} | ${m.state} | ${m.totalCombos} combos (${m.shards.length} shard(s), ${m.model}) | est $${m.estUsd}`);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.mode === 'list-jobs') {
    listJobs();
    return;
  }

  if (opts.mode === 'build-local-sheets') {
    buildLocalAuditSheets(opts);
    return;
  }

  if (opts.mode === 'merge-local') {
    mergeLocalAuditResults(opts);
    return;
  }

  if (opts.mode === 'render-sheet') {
    if (!opts.inputJson) throw new Error('--render-sheet requires path to saved audit JSON.');
    const inAbs = path.resolve(ROOT, opts.inputJson);
    const data = JSON.parse(fs.readFileSync(inAbs, 'utf8'));
    const outPng = path.resolve(ROOT, opts.outPng || inAbs.replace(/\.json$/i, '.png'));
    renderComparisonContactSheetPng(data, outPng, opts.compareCount);
    console.log(`Rendered contact sheet -> ${path.relative(ROOT, outPng)}`);
    return;
  }

  if (opts.mode === 'export-regen') {
    if (!opts.inputJson) throw new Error('--export-regen requires path to saved audit JSON.');
    const inAbs = path.resolve(ROOT, opts.inputJson);
    const data = JSON.parse(fs.readFileSync(inAbs, 'utf8'));
    exportNanoBananaRegenBatch(data, opts);
    return;
  }

  if (opts.mode === 'poll') {
    const apiKey = getApiKey();
    await pollBatchRun(apiKey, opts.pollTarget, opts.wait, opts);
    return;
  }

  const { combos, secretEntry, hashString } = loadFullCatalog();
  let targets;
  if (opts.scope === 'full') {
    targets = opts.includeSecret ? [...combos, secretEntry] : combos.slice();
  } else {
    targets = selectStratifiedSample(combos, opts.sampleSize, opts.seed, hashString);
  }

  const est = estimateTheoreticalCost(targets.length, opts, opts.mode === 'sync' ? 'sync' : 'batch');
  const fullEst = estimateTheoreticalCost(6105, opts, 'batch');

  const bandCounts = { early: 0, mid: 0, late: 0 };
  let starCount = 0;
  const distinctItems = new Set();
  for (const t of targets) {
    bandCounts[t.tierBand] = (bandCounts[t.tierBand] || 0) + 1;
    if (t.isStar) starCount++;
    distinctItems.add(t.itemA.id);
    distinctItems.add(t.itemB.id);
  }

  console.log(`=== Gemini Carbon Weapon Art & Humor Audit Plan (${opts.mode.toUpperCase()}) ===`);
  console.log(`Model:          ${opts.model} (mediaRes=${opts.mediaRes} [${est.imgTokens} tok/img], thinking=${opts.thinkingLevel})`);
  console.log(`Target Scope:   ${opts.scope.toUpperCase()} — ${targets.length} combos (Early T0-T6: ${bandCounts.early}, Mid T7-T13: ${bandCounts.mid}, Late T14-T20: ${bandCounts.late})`);
  console.log(`Composition:    ${starCount} Star Recipes (${((starCount / targets.length) * 100).toFixed(0)}%) + ${targets.length - starCount} Normal/Special | ${distinctItems.size} distinct items covered`);
  console.log(`Est. Run Cost:  $${est.totalUsd.toFixed(4)} USD (~$${est.perComboUsd.toFixed(5)}/combo @ ${opts.mode === 'sync' ? 'Standard' : '50%-off Batch'} pricing)`);
  console.log(`Est. Full 6105: $${fullEst.totalUsd.toFixed(2)} USD (50%-off Batch: ~$${fullEst.inputUsd.toFixed(2)} input + ~$${fullEst.outputUsd.toFixed(2)} output/thinking)`);

  if (targets.length <= 60) {
    console.log(`\nSampled Combos (first 12 of ${targets.length}):`);
    for (const t of targets.slice(0, 12)) {
      console.log(`  - [${t.tierBand.toUpperCase()} T${t.maxTier} ${t.isStar ? 'STAR' : 'NORM'} | ${t.sourceSheet || 'raw'}] ${t.key} -> "${t.name}"`);
    }
  }

  if (est.totalUsd > opts.maxUsd) {
    throw new Error(`ABORTED: Estimated run cost $${est.totalUsd.toFixed(2)} exceeds --max-usd $${opts.maxUsd.toFixed(2)} cap!`);
  }

  if (opts.mode === 'dry-run') {
    console.log('\n[DRY RUN] $0 spent. Re-run with --submit --sample 50 --wait to execute the 50-combo Batch API calibration run.');
    return;
  }

  const apiKey = getApiKey();
  if (opts.mode === 'sync') {
    await runSyncSample(apiKey, targets, opts);
  } else if (opts.mode === 'submit') {
    await submitBatchRun(apiKey, targets, opts, est);
  }
}

main().catch((err) => {
  console.error('ERROR:', err.message || err);
  process.exit(1);
});
