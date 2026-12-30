#!/usr/bin/env node
/**
 * sync_gemini_lite.mjs
 *
 * Generates (and optionally pushes) an asset-free, Gemini-readable mirror of
 * silly-weapon-forge for planning Markdown specs in Gemini Web ("Import code").
 *
 * Usage:
 *   node tools/sync_gemini_lite.mjs                 # Build local lite repo only
 *   node tools/sync_gemini_lite.mjs --push          # Build, commit, and push to origin main
 *   node tools/sync_gemini_lite.mjs --bundle        # Also flatten into repo_bundle.md for direct upload
 *   node tools/sync_gemini_lite.mjs --out <dir>     # Custom output directory
 *   node tools/sync_gemini_lite.mjs --remote <url>  # Custom git remote URL
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_ROOT = path.resolve(__dirname, '..');

// Parse CLI args
const args = process.argv.slice(2);
let outDir = path.resolve(SRC_ROOT, '..', 'silly-weapon-forge-lite');
let remoteUrl = 'https://github.com/jorober/silly-weapon-forge-lite.git';
let doPush = false;
let doBundle = false;
let bundlePath = path.join(SRC_ROOT, 'repo_bundle.md');

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--push') {
    doPush = true;
  } else if (args[i] === '--bundle') {
    doBundle = true;
    if (args[i + 1] && !args[i + 1].startsWith('--')) {
      bundlePath = path.resolve(args[++i]);
    }
  } else if (args[i] === '--out' && args[i + 1]) {
    outDir = path.resolve(args[++i]);
  } else if (args[i] === '--remote' && args[i + 1]) {
    remoteUrl = args[++i];
  } else if (args[i] === '--help' || args[i] === '-h') {
    console.log(
      'Usage: node tools/sync_gemini_lite.mjs [--push] [--bundle [path]] [--out <dir>] [--remote <url>]'
    );
    process.exit(0);
  }
}

if (outDir === SRC_ROOT || outDir.startsWith(SRC_ROOT + path.sep)) {
  console.error('Error: --out directory must be outside the main repo root.');
  process.exit(1);
}

function runGit(cmd, cwd) {
  return execSync(cmd, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function getSourceGitInfo() {
  let sha = 'unknown';
  let branch = 'main';
  let dirty = false;
  try {
    sha = runGit('git rev-parse --short HEAD', SRC_ROOT);
    branch = runGit('git rev-parse --abbrev-ref HEAD', SRC_ROOT);
    dirty = runGit('git status --porcelain', SRC_ROOT).length > 0;
  } catch {
    // ignore
  }
  return { sha, branch, dirty };
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function cleanTargetDir(dir) {
  ensureDir(dir);
  for (const entry of fs.readdirSync(dir)) {
    if (entry === '.git') continue;
    fs.rmSync(path.join(dir, entry), { recursive: true, force: true });
  }
}

function copyFileRel(relPath) {
  const src = path.join(SRC_ROOT, relPath);
  if (!fs.existsSync(src)) return false;
  const dst = path.join(outDir, relPath);
  ensureDir(path.dirname(dst));
  fs.copyFileSync(src, dst);
  return true;
}

function copyDirRecursive(relDir, filterFn = () => true) {
  const absDir = path.join(SRC_ROOT, relDir);
  if (!fs.existsSync(absDir)) return;
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const childRel = path.join(relDir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      copyDirRecursive(childRel, filterFn);
    } else if (entry.isFile()) {
      if (filterFn(childRel, entry.name)) {
        copyFileRel(childRel);
      }
    }
  }
}

/**
 * Extracts top-level string keys from a generated JS object literal file
 * like `const HD_WEAPON_ART = { "key": "data:image/...", ... };`
 * When `maxKeys` is exceeded, emits a representative head/tail sample instead
 * of dumping thousands of repetitive keys.
 */
function parseKeyValueStub(relPath, constName, realAssetHint, { maxKeys = 200, extraNote = '' } = {}) {
  const src = path.join(SRC_ROOT, relPath);
  const content = fs.readFileSync(src, 'utf8');
  const keys = [];
  const keyRe = /^\s*"([^"]+)"\s*:/gm;
  let m;
  while ((m = keyRe.exec(content)) !== null) {
    keys.push(m[1]);
  }
  const origMB = (Buffer.byteLength(content, 'utf8') / (1024 * 1024)).toFixed(2);
  const truncated = keys.length > maxKeys;
  const bodyLines = truncated
    ? [
        ...keys.slice(0, 12).map((k) => `  ${JSON.stringify(k)}: "[STRIPPED_ASSET]",`),
        `  // ... (${(keys.length - 17).toLocaleString()} additional keys omitted in lite mirror) ...`,
        ...keys.slice(-5).map((k, idx) => `  ${JSON.stringify(k)}: "[STRIPPED_ASSET]"${idx < 4 ? ',' : ''}`)
      ]
    : keys.map((k, idx) => `  ${JSON.stringify(k)}: "[STRIPPED_ASSET]"${idx < keys.length - 1 ? ',' : ''}`);

  const lines = [
    '/* ============================================================================',
    `   LITE PLANNING STUB FOR ${relPath}`,
    `   Original size: ${origMB} MB (${keys.length.toLocaleString()} base64-encoded PNG/WebP entries stripped)`,
    `   Real assets live in: ${realAssetHint}`,
    ...(extraNote ? [`   ${extraNote}`] : []),
    truncated
      ? '   Representative sample shown below; full key map lives in the main repo.'
      : '   Keys below match the real repo 1:1 so planning docs can reference exact IDs.',
    '   ============================================================================ */',
    '',
    `const ${constName} = {`,
    ...bodyLines,
    '};',
    ''
  ];
  const dst = path.join(outDir, relPath);
  ensureDir(path.dirname(dst));
  fs.writeFileSync(dst, lines.join('\n'), 'utf8');
  return { count: keys.length, origMB };
}

/**
 * Replaces legacy ASCII pixel-art sprite files (sprites_weapons.js, sprites_items_*.js)
 * with tiny stubs so ~100 KB of high-token-density pixel matrices are not ingested.
 */
function buildPixelSpriteStub(relPath, targetGlobals) {
  const src = path.join(SRC_ROOT, relPath);
  const content = fs.readFileSync(src, 'utf8');
  const origKB = (Buffer.byteLength(content, 'utf8') / 1024).toFixed(1);
  const lines = [
    '/* ============================================================================',
    `   LITE PLANNING STUB FOR ${relPath}`,
    `   Original size: ${origKB} KB (legacy 16x16 / 24x24 ASCII pixel-art fallback matrices)`,
    '   Omitted here to save ~50k+ tokens; HD WebP art is primary at runtime.',
    '   ============================================================================ */',
    '',
    ...targetGlobals.map((g) => `// Populates ${g} with fallback pixel matrices in full repo.`),
    ''
  ];
  const dst = path.join(outDir, relPath);
  ensureDir(path.dirname(dst));
  fs.writeFileSync(dst, lines.join('\n'), 'utf8');
  return { origKB };
}

/**
 * Replaces src/combo_descs.js with a compact sample + schema stub.
 */
function buildComboDescsStub() {
  const relPath = path.join('src', 'combo_descs.js');
  const content = fs.readFileSync(path.join(SRC_ROOT, relPath), 'utf8');
  const entryRe = /^\s*("([^"]+)":\s*"((?:[^"\\]|\\.)*)"),?\s*$/gm;
  const entries = [];
  let m;
  while ((m = entryRe.exec(content)) !== null) {
    entries.push({ key: m[2], raw: m[1] });
  }
  const origKB = (Buffer.byteLength(content, 'utf8') / 1024).toFixed(1);
  const head = entries.slice(0, 12);
  const tail = entries.slice(-8);

  const lines = [
    '/* ============================================================================',
    '   LITE PLANNING STUB FOR src/combo_descs.js',
    `   Original file: ${origKB} KB (${entries.length.toLocaleString()} bespoke weapon combo descriptions)`,
    '   Canonical keys ("itemA+itemB", alphabetically sorted), distinct from',
    '   STAR_RECIPES, ANTI_RECIPES, and EASTER_EGG_RECIPES in src/recipes.js.',
    '   Manage/validate in real repo via:',
    '     node tools/next_desc_batch.mjs --stats | --batch N | --merge | --validate',
    '   ----------------------------------------------------------------------------',
    '   Full list omitted here to save ~180k context tokens during Gemini planning.',
    '   Representative real entries (first 12 and last 8) are shown below.',
    '   ============================================================================ */',
    '',
    'const COMBO_DESCS = {',
    ...head.map((e) => `  ${e.raw},`),
    `  // ... (${(entries.length - head.length - tail.length).toLocaleString()} additional bespoke entries omitted in lite mirror) ...`,
    ...tail.map((e, idx) => `  ${e.raw}${idx < tail.length - 1 ? ',' : ''}`),
    '};',
    ''
  ];

  const dst = path.join(outDir, relPath);
  ensureDir(path.dirname(dst));
  fs.writeFileSync(dst, lines.join('\n'), 'utf8');
  return { count: entries.length, origKB };
}

function listFiles(absDir) {
  if (!fs.existsSync(absDir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const full = path.join(absDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function buildAssetManifest(stubStats) {
  const sections = [];
  sections.push('# Asset Manifest (Binary Assets Excluded from Lite Mirror)');
  sections.push('');
  sections.push(
    'All binary media (`assets/`, `dist/`, `icons/`, built `index.html`, `art_gallery.html`, and `playtest/` screenshots) are omitted from this repository so Gemini can ingest the full codebase cleanly. Every runtime asset key and filename present in the real `silly-weapon-forge` repository is indexed below.'
  );
  sections.push('');

  // High-level folder summary
  sections.push('## Directory Summary (`assets/`)');
  sections.push('');
  sections.push('| Directory | Files | Size (MB) | Notes |');
  sections.push('|---|---:|---:|---|');
  const assetsDir = path.join(SRC_ROOT, 'assets');
  if (fs.existsSync(assetsDir)) {
    for (const entry of fs.readdirSync(assetsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const files = listFiles(path.join(assetsDir, entry.name));
      const mb = (
        files.reduce((sum, f) => sum + fs.statSync(f).size, 0) /
        (1024 * 1024)
      ).toFixed(2);
      sections.push(`| \`assets/${entry.name}/\` | ${files.length} | ${mb} | Binary media / source sheets |`);
    }
  }
  sections.push('');

  // Runtime WebP breakdown
  sections.push('## Runtime WebP Packs (`assets/webp/`)');
  sections.push('');
  const webpDir = path.join(assetsDir, 'webp');
  const listInFull = new Set(['bg', 'ui', 'avatar', 'cutins', 'customers']);
  if (fs.existsSync(webpDir)) {
    for (const entry of fs.readdirSync(webpDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const files = fs
        .readdirSync(path.join(webpDir, entry.name))
        .filter((f) => !f.startsWith('.'))
        .sort();
      sections.push(`### \`assets/webp/${entry.name}/\` (${files.length} files)`);
      if (listInFull.has(entry.name)) {
        sections.push(files.map((f) => `\`${f}\``).join(', '));
      } else if (entry.name === 'items') {
        sections.push(
          `1:1 WebP exports for all ${stubStats.items.count} base items. Full key list is in \`src/hd_items.js\`.`
        );
      } else if (entry.name === 'weapons') {
        sections.push(
          `1:1 WebP exports for all ${files.length.toLocaleString()} bespoke HD weapons (100% coverage of all canonical \`itemA+itemB\` pairs). Inline offline subset (${stubStats.weapons.count} keys) is stubbed in \`src/hd_weapons.js\`.`
        );
      } else {
        sections.push(files.map((f) => `\`${f}\``).join(', '));
      }
      sections.push('');
    }
  }

  // Audio tracks
  const audioDir = path.join(assetsDir, 'audio');
  if (fs.existsSync(audioDir)) {
    const audioFiles = fs.readdirSync(audioDir).sort();
    sections.push(`## Audio Tracks (\`assets/audio/\` — ${audioFiles.length} files)`);
    sections.push('');
    sections.push(audioFiles.map((f) => `- \`${f}\``).join('\n'));
    sections.push('');
  }

  // Fonts & PWA Icons
  const fontsDir = path.join(assetsDir, 'fonts');
  const iconsDir = path.join(SRC_ROOT, 'icons');
  sections.push('## Fonts & PWA Icons');
  sections.push('');
  if (fs.existsSync(fontsDir)) {
    sections.push(
      `- **Fonts (\`assets/fonts/\`)**: ${fs
        .readdirSync(fontsDir)
        .sort()
        .map((f) => `\`${f}\``)
        .join(', ')}`
    );
  }
  if (fs.existsSync(iconsDir)) {
    sections.push(
      `- **PWA Icons (\`icons/\`)**: ${fs
        .readdirSync(iconsDir)
        .sort()
        .map((f) => `\`${f}\``)
        .join(', ')}`
    );
  }
  sections.push('');

  fs.writeFileSync(path.join(outDir, 'ASSET_MANIFEST.md'), sections.join('\n'), 'utf8');
}

function buildPlanningGuide(gitInfo) {
  const guide = `# Gemini Planning Guide for Silly Weapon Forge

This repository (**\`silly-weapon-forge-lite\`**) is an **asset-free, read-only planning mirror** of [\`jorober/silly-weapon-forge\`](https://github.com/jorober/silly-weapon-forge) synced from \`${gitInfo.branch}@${gitInfo.sha}\`${gitInfo.dirty ? ' (including current local edits)' : ''}.

## Purpose & Workflow
1. **Plan here in Gemini**: Read the real source code (\`src/\`), design bibles (\`docs/\`), build/verify tooling (\`build.ps1\`, \`verify.ps1\`, \`tools/\`), and \`ASSET_MANIFEST.md\`.
2. **Output executable Markdown specs (\`.md\`)**: Produce concrete implementation plans that Antigravity will execute directly inside the full \`silly-weapon-forge\` repository.
3. **Do not commit feature code to this lite repo**: All real edits happen in \`silly-weapon-forge\`, and this mirror is refreshed with:
   \`\`\`powershell
   node tools/sync_gemini_lite.mjs --push
   \`\`\`

## What Was Stripped or Stubbed Here
- **Excluded binary/generated output**: \`assets/\`, \`playtest/\`, \`dist/\`, \`tools/\`, \`verify.ps1\`, built \`index.html\`, \`art_gallery.html\`, \`icons/\`, and historical/completed \`docs/\` plans & prompt dumps.
- **Included living design bibles**: \`docs/ui_and_ux_bible.md\`, \`docs/audio_and_feel_bible.md\`, \`docs/writing_and_comedy_bible.md\`.
- **Stubbed art & flavor data**:
  - \`src/hd_weapons.js\`: 100% HD WebP coverage for all 6,105 canonical \`itemA+itemB\` pairs (sample stubbed).
  - \`src/hd_customers.js\`, \`src/hd_items.js\`, \`src/hd_ui.js\`: retain every exact asset key with \`"[STRIPPED_ASSET]"\` placeholders.
  - \`src/sprites_weapons.js\`, \`src/sprites_items_1.js\`, \`src/sprites_items_2.js\`: legacy ASCII pixel-art fallbacks stubbed.
  - \`src/combo_descs.js\`: schema notes + 20 representative entries instead of all bespoke flavor lines.
- **Indexed instead**: See \`ASSET_MANIFEST.md\` for exact audio, background, UI, avatar, cut-in, and portrait filenames.

## Main-Repo Tooling Reference (Omitted from Lite Mirror)
- \`build.ps1\` — builds offline \`index.html\` + \`dist/\` PWA (included in this mirror for concat order).
- \`verify.ps1\` — automated static/data integrity check suite.
- \`playtest/playtest_full.mjs\` — Playwright end-to-end UI, forge, shop, and combat verification.
- \`tools/sim_combat.mjs\` — headless combat balance simulator.
- \`tools/next_desc_batch.mjs\` — manage/validate bespoke \`src/combo_descs.js\` entries (\`--stats\`, \`--validate\`).
- \`tools/export_webp.mjs\`, \`tools/export_backgrounds.mjs\`, \`tools/pack_hd_*.ps1\` — HD WebP art & background packing pipelines.
- \`tools/master_audio.mjs\` — audio mastering pipeline for \`assets/audio/\`.
- \`tools/sync_gemini_lite.mjs\` — regenerates and pushes this lite mirror.

## Key Engineering Invariants for Execution Plans
When writing an implementation \`.md\` for Antigravity, keep these project constraints in mind:
- **Zero external runtime dependencies**: \`build.ps1\` compiles \`src/\` into both a self-contained offline \`index.html\` and a synced \`dist/\` WebP PWA (\`dist/sw.js\`, \`dist/version.json\`). Never rely on external CDNs or runtime npm packages in \`src/\`.
- **Global script concat architecture**: Files in \`src/\` are concatenated into \`src/template.html\` in the exact order defined in \`build.ps1\` (no ES module imports inside \`src/\`). Always check \`build.ps1\` if adding a new \`src/*.js\` file.
- **Mobile-first UI constraints**: \`>= 44px\` touch targets, \`>= 12px\` minimum readable font size, portrait-first frosted glass HUD (see \`docs/ui_and_ux_bible.md\`).
- **Save compatibility**: LocalStorage persistence lives in \`src/storage.js\` (\`schemaVersion: 6\`); any new persisted fields must default cleanly for existing saves.
- **Standard Verification Commands** (include relevant ones in every execution plan):
  - \`powershell -ExecutionPolicy Bypass -File .\\build.ps1\`
  - \`powershell -ExecutionPolicy Bypass -File .\\verify.ps1\`
  - \`node tools/next_desc_batch.mjs --validate\` (if touching recipes/items/descs)
  - \`node playtest/playtest_full.mjs\` (for UI/combat/end-to-end changes)

## Recommended Execution \`.md\` Template
Structure generated planning docs so Antigravity can execute them cleanly in one pass:
1. **Goal & User Experience** — what changes and why.
2. **Exact Files to Modify** — concrete paths (\`src/battle.js\`, \`src/styles.css\`, etc.), symbols/functions, and edge cases.
3. **Data / Asset Requirements** — existing keys from \`ASSET_MANIFEST.md\` or new assets needed.
4. **Acceptance Criteria** — testable checks (mobile viewport, audio, save migration, combat math).
5. **Verification Steps** — which build/verify/playtest commands must pass.
`;
  fs.writeFileSync(path.join(outDir, 'GEMINI_PLANNING_GUIDE.md'), guide, 'utf8');
}

function buildLiteReadme(gitInfo) {
  const origReadme = fs.readFileSync(path.join(SRC_ROOT, 'README.md'), 'utf8');
  const syncDate = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const banner = [
    '> **Gemini Planning Mirror (`silly-weapon-forge-lite`)**',
    `> Auto-generated asset-free mirror of \`jorober/silly-weapon-forge\` (\`${gitInfo.branch}@${gitInfo.sha}\`${gitInfo.dirty ? ' + local edits' : ''}, synced \`${syncDate}\`).`,
    '> Binary assets, build outputs, base64 payloads, and full `combo_descs.js` are stripped/stubbed so Gemini can import the full codebase comfortably under size and context limits.',
    '> See [`GEMINI_PLANNING_GUIDE.md`](./GEMINI_PLANNING_GUIDE.md) and [`ASSET_MANIFEST.md`](./ASSET_MANIFEST.md).',
    '',
    '---',
    ''
  ].join('\n');
  fs.writeFileSync(path.join(outDir, 'README.md'), banner + origReadme, 'utf8');
}

function measureOutput(dir) {
  const files = listFiles(dir).filter((f) => !f.includes(`${path.sep}.git${path.sep}`));
  const totalBytes = files.reduce((sum, f) => sum + fs.statSync(f).size, 0);
  return {
    fileCount: files.length,
    totalBytes,
    totalMB: (totalBytes / (1024 * 1024)).toFixed(2),
    estTokens: Math.round(totalBytes / 4)
  };
}

// ============================================================================
// Main Execution
// ============================================================================

const gitInfo = getSourceGitInfo();
console.log(`Syncing silly-weapon-forge (${gitInfo.branch}@${gitInfo.sha}) -> ${outDir}`);

cleanTargetDir(outDir);

// 1. Root code & config files (explicitly excluding built index.html, art_gallery.html, verify.ps1)
const rootFiles = [
  'build.ps1',
  'sw.js',
  'manifest.webmanifest',
  '.gitignore'
];
for (const rf of rootFiles) copyFileRel(rf);

// 2. Core src/ files (excluding the 8 stubbed art/data files)
const stubbedSrc = new Set([
  'hd_weapons.js',
  'hd_customers.js',
  'hd_items.js',
  'hd_ui.js',
  'combo_descs.js',
  'sprites_weapons.js',
  'sprites_items_1.js',
  'sprites_items_2.js'
]);
copyDirRecursive('src', (_rel, name) => !stubbedSrc.has(name));

// 3. Generate compact stubs for HD asset maps, legacy pixel sprites, and combo_descs.js
const stubStats = {
  weapons: parseKeyValueStub(
    path.join('src', 'hd_weapons.js'),
    'HD_WEAPON_ART',
    'assets/webp/weapons/ & assets/hd_weapons_cutout/',
    {
      maxKeys: 200,
      extraNote: '100% coverage: every canonical "itemA+itemB" pair of the 110 ITEMS in src/items.js has HD art.'
    }
  ),
  customers: parseKeyValueStub(
    path.join('src', 'hd_customers.js'),
    'HD_CUSTOMER_ART',
    'assets/webp/customers/ & assets/hd_customers_cutout/'
  ),
  items: parseKeyValueStub(
    path.join('src', 'hd_items.js'),
    'HD_ITEM_ART',
    'assets/webp/items/ & assets/hd_items_cutout/'
  ),
  ui: parseKeyValueStub(
    path.join('src', 'hd_ui.js'),
    'HD_UI_ART',
    'assets/webp/ui/ & assets/hd_ui_cutout/'
  ),
  comboDescs: buildComboDescsStub(),
  spritesWeapons: buildPixelSpriteStub(path.join('src', 'sprites_weapons.js'), ['STAR_WEAPON_SPRITES']),
  spritesItems1: buildPixelSpriteStub(path.join('src', 'sprites_items_1.js'), ['ITEM_SPRITES', 'CUSTOMER_SPRITES']),
  spritesItems2: buildPixelSpriteStub(path.join('src', 'sprites_items_2.js'), ['ITEM_SPRITES'])
};

// 4. Only the 3 active living design bibles from docs/ (omit historical plans & prompt dumps)
const coreDocs = [
  path.join('docs', 'ui_and_ux_bible.md'),
  path.join('docs', 'audio_and_feel_bible.md'),
  path.join('docs', 'writing_and_comedy_bible.md')
];
for (const docPath of coreDocs) copyFileRel(docPath);

// 5. Generate lite-specific docs
buildLiteReadme(gitInfo);
buildAssetManifest(stubStats);
buildPlanningGuide(gitInfo);

function buildFlatBundle(dir, targetPath, gitInfo, stats) {
  const files = listFiles(dir)
    .filter((f) => !f.includes(`${path.sep}.git${path.sep}`))
    .map((f) => ({ abs: f, rel: path.relative(dir, f).replace(/\\/g, '/') }))
    .sort((a, b) => a.rel.localeCompare(b.rel));

  const extToLang = {
    '.js': 'javascript',
    '.mjs': 'javascript',
    '.css': 'css',
    '.html': 'html',
    '.ps1': 'powershell',
    '.json': 'json',
    '.webmanifest': 'json',
    '.md': 'markdown'
  };

  const parts = [
    `# Silly Weapon Forge — Flattened Codebase Bundle`,
    ``,
    `- Source: \`${gitInfo.branch}@${gitInfo.sha}\`${gitInfo.dirty ? ' (working tree)' : ''}`,
    `- Files: ${files.length}`,
    `- Approx tokens: ~${stats.estTokens.toLocaleString()}`,
    ``,
    `## Table of Contents`,
    ...files.map((f) => `- \`${f.rel}\``),
    ``
  ];

  for (const f of files) {
    const ext = path.extname(f.rel).toLowerCase();
    const lang = extToLang[ext] || '';
    const content = fs.readFileSync(f.abs, 'utf8').replace(/\r\n/g, '\n');
    // Use 4 backticks if content contains triple backticks (e.g. markdown docs)
    const fence = content.includes('```') ? '````' : '```';
    parts.push(`---`);
    parts.push(`## FILE: ${f.rel}`);
    parts.push(`${fence}${lang}`);
    parts.push(content.endsWith('\n') ? content.slice(0, -1) : content);
    parts.push(fence);
    parts.push('');
  }

  ensureDir(path.dirname(targetPath));
  fs.writeFileSync(targetPath, parts.join('\n'), 'utf8');
  const bytes = fs.statSync(targetPath).size;
  return {
    targetPath,
    fileCount: files.length,
    mb: (bytes / (1024 * 1024)).toFixed(2),
    estTokens: Math.round(bytes / 4)
  };
}

const stats = measureOutput(outDir);
console.log('');
console.log('=== Lite Mirror Ready ===');
console.log(`Output:      ${outDir}`);
console.log(`Files:       ${stats.fileCount}`);
console.log(`Total size:  ${stats.totalMB} MB (${stats.totalBytes.toLocaleString()} bytes)`);
console.log(`Est tokens:  ~${stats.estTokens.toLocaleString()} tokens`);
console.log(
  `Stubbed:     weapons(${stubStats.weapons.count}), customers(${stubStats.customers.count}), items(${stubStats.items.count}), ui(${stubStats.ui.count}), combo_descs(${stubStats.comboDescs.count} -> 20 samples)`
);

if (doBundle) {
  const b = buildFlatBundle(outDir, bundlePath, gitInfo, stats);
  console.log('');
  console.log('=== Flat Bundle Ready ===');
  console.log(`Bundle:      ${b.targetPath}`);
  console.log(`Files:       ${b.fileCount}`);
  console.log(`Size:        ${b.mb} MB (~${b.estTokens.toLocaleString()} tokens)`);
}

if (doPush) {
  console.log('');
  console.log('=== Git Commit & Push ===');
  if (!fs.existsSync(path.join(outDir, '.git'))) {
    runGit('git init -b main', outDir);
  }
  try {
    const existingRemote = runGit('git remote get-url origin', outDir);
    if (existingRemote !== remoteUrl) {
      runGit(`git remote set-url origin ${remoteUrl}`, outDir);
    }
  } catch {
    runGit(`git remote add origin ${remoteUrl}`, outDir);
  }

  runGit('git add -A', outDir);
  const status = runGit('git status --porcelain', outDir);
  if (status.length === 0) {
    console.log('No changes to commit.');
  } else {
    const msg = `Sync lite mirror from ${gitInfo.branch}@${gitInfo.sha}${gitInfo.dirty ? ' (working tree)' : ''}`;
    runGit(`git commit -m "${msg}"`, outDir);
    console.log(`Committed: ${msg}`);
  }
  execSync('git push -u origin main', { cwd: outDir, stdio: 'inherit' });
}
