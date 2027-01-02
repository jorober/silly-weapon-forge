#!/usr/bin/env node
// Silly Weapon Forge v6 - Gemini Nano Banana 2.1 Batch API & Pilot Runner
// Zero external dependencies (uses Node.js built-in fetch).
// Supports:
//   --dry-run   : Preview exact sheets, weapon count, and estimated USD cost (spends $0)
//   --sync      : Generate 1-2 pilot sheets synchronously (~$0.052/sheet @ 2K)
//   --submit    : Submit 50%-off Gemini Batch API job (~$0.027/sheet @ 2K)
//   --poll <id> : Check job status & download completed sheets into assets/hd_weapons_sheets/

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { Readable } from 'node:stream';
import { execFileSync } from 'node:child_process';
import {
  ROOT,
  SHEETS_DIR,
  MANIFEST_PATH,
  STYLE_ANCHOR_PATH,
  loadGameData,
  loadClaimedState,
  selectSheets,
  buildSheetPrompt,
  getNextBatchNumber,
} from './next_weapon_batch.mjs';

const API_BASE = 'https://generativelanguage.googleapis.com';
const DEFAULT_MODEL = 'gemini-nano-banana-2.1';
const JOBS_DIR = path.join(SHEETS_DIR, '.batch_jobs');
const ANCHOR_CACHE_PATH = path.join(JOBS_DIR, 'anchor_cache.json');

// Official Gemini Nano Banana 2.1 pricing (incl. ~1,200 input tokens + small thinking buffer)
const COST_PER_SHEET_USD = {
  batch: { '1K': 0.018, '2K': 0.027, '4K': 0.059 },
  sync:  { '1K': 0.036, '2K': 0.053, '4K': 0.116 },
};

function getApiKey() {
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
    return process.env.GEMINI_API_KEY.trim();
  }
  if (process.env.GOOGLE_API_KEY && process.env.GOOGLE_API_KEY.trim()) {
    return process.env.GOOGLE_API_KEY.trim();
  }
  // Windows fallback: read User environment variable without echoing it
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
    mode: 'dry-run', // dry-run | sync | submit | poll | list-jobs
    grid: 3,
    sheets: 1,
    maxTier: 20,
    minTier: 0,
    tier: 'auto',
    item: null,
    imageSize: '2K',
    model: DEFAULT_MODEL,
    maxUsd: 2.0,
    prefix: 'api',
    wait: false,
    pollTarget: null,
    keysFile: null, // Optional: JSON array of specific pair keys for surgical patching
    descsFile: null, // Optional: JSON map of { "a+b": "Carbon redesign sight-gag" } overriding COMBO_DESCS
    noRegister: false, // Optional: skip registering into sheets_manifest.json during pilot QA
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') opts.mode = 'dry-run';
    else if (a === '--sync') opts.mode = 'sync';
    else if (a === '--submit') opts.mode = 'submit';
    else if (a === '--poll') { opts.mode = 'poll'; opts.pollTarget = argv[++i]; }
    else if (a === '--poll-latest') { opts.mode = 'poll'; opts.pollTarget = 'latest'; }
    else if (a === '--list-jobs') opts.mode = 'list-jobs';
    else if (a === '--grid') opts.grid = Number(argv[++i]);
    else if (a === '--sheets') opts.sheets = Number(argv[++i]);
    else if (a === '--max-tier') opts.maxTier = Number(argv[++i]);
    else if (a === '--min-tier') opts.minTier = Number(argv[++i]);
    else if (a === '--tier') opts.tier = String(argv[++i] || 'auto').toLowerCase();
    else if (a === '--item') opts.item = String(argv[++i] || '').trim();
    else if (a === '--image-size') opts.imageSize = String(argv[++i] || '2K').toUpperCase();
    else if (a === '--model') opts.model = String(argv[++i] || DEFAULT_MODEL).trim();
    else if (a === '--max-usd') opts.maxUsd = Number(argv[++i]);
    else if (a === '--prefix') opts.prefix = String(argv[++i] || 'api').replace(/[^a-zA-Z0-9_-]/g, '');
    else if (a === '--keys-file') opts.keysFile = String(argv[++i] || '').trim();
    else if (a === '--descs-file') opts.descsFile = String(argv[++i] || '').trim();
    else if (a === '--no-register') opts.noRegister = true;
    else if (a === '--wait') opts.wait = true;
    else if (a === '--help' || a === '-h') {
      console.log([
        'Usage: node tools/gen_weapon_batch_api.mjs [mode] [options]',
        'Modes:',
        '  --dry-run            Preview sheets & estimated USD cost ($0 spent)',
        '  --sync               Generate sheets synchronously (use for 1-2 sheet pilot)',
        '  --submit [--wait]    Submit 50%-off Gemini Batch API job',
        '  --poll <jobTag|latest> Poll batch job and download completed sheets',
        '  --list-jobs          List saved batch jobs',
        'Options:',
        '  --grid 2|3|4         Grid size per sheet (default: 3)',
        '  --sheets N           Max sheets to generate (default: 1)',
        '  --max-tier 0..20     Max item tier included (default: 20)',
        '  --image-size 1K|2K|4K Resolution per sheet (default: 2K)',
        '  --max-usd N          Hard spend cap in USD (default: 2.00)',
        '  --prefix <name>      Output sheet filename prefix (default: api)',
        '  --keys-file <json>   Optional JSON file of specific pair keys (surgical patch mode)',
        '  --descs-file <json>  Optional JSON map overriding cell sight-gag descriptions (e.g. Carbon redesign patch)',
      ].join('\n'));
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  if (![2, 3, 4].includes(opts.grid)) throw new Error(`Invalid --grid: ${opts.grid}`);
  if (!['1K', '2K', '4K'].includes(opts.imageSize)) throw new Error(`Invalid --image-size: ${opts.imageSize}`);
  return opts;
}

async function uploadFileResumable(apiKey, filePath, mimeType, displayName) {
  const bytes = fs.readFileSync(filePath);
  const startRes = await fetch(`${API_BASE}/upload/v1beta/files`, {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey,
      'X-Goog-Upload-Protocol': 'resumable',
      'X-Goog-Upload-Command': 'start',
      'X-Goog-Upload-Header-Content-Length': String(bytes.length),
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

  const finishRes = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Content-Length': String(bytes.length),
      'X-Goog-Upload-Offset': '0',
      'X-Goog-Upload-Command': 'upload, finalize',
    },
    body: bytes,
  });
  if (!finishRes.ok) {
    throw new Error(`Files API finalize upload failed (${finishRes.status}): ${await finishRes.text()}`);
  }
  const data = await finishRes.json();
  return data.file || data;
}

async function getOrUploadStyleAnchor(apiKey) {
  if (!fs.existsSync(STYLE_ANCHOR_PATH)) {
    throw new Error(`Missing verified style anchor at ${STYLE_ANCHOR_PATH}`);
  }
  fs.mkdirSync(JOBS_DIR, { recursive: true });
  const now = Date.now();
  const anchorBase = path.basename(STYLE_ANCHOR_PATH);
  if (fs.existsSync(ANCHOR_CACHE_PATH)) {
    try {
      const cached = JSON.parse(fs.readFileSync(ANCHOR_CACHE_PATH, 'utf8'));
      // Reuse within 36 hours only if exact same style anchor filename (Files API TTL is 48 hours)
      if (cached.anchorFile === anchorBase && cached.uri && cached.uploadedAt && now - cached.uploadedAt < 36 * 3600 * 1000) {
        return cached;
      }
    } catch {
      // ignore corrupted cache
    }
  }
  console.log(`Uploading verified HD cartoon style anchor (${anchorBase}) to Gemini Files API (48h TTL)...`);
  const uploaded = await uploadFileResumable(apiKey, STYLE_ANCHOR_PATH, 'image/jpeg', 'swf-v6-clean-weapon-style-anchor');
  const record = {
    anchorFile: anchorBase,
    name: uploaded.name,
    uri: uploaded.uri,
    mimeType: uploaded.mimeType || 'image/jpeg',
    uploadedAt: now,
  };
  fs.writeFileSync(ANCHOR_CACHE_PATH, JSON.stringify(record, null, 2) + '\n', 'utf8');
  console.log(`Style anchor uploaded: ${record.name}`);
  return record;
}

function buildGenerateContentRequest(promptText, anchor, imageSize) {
  return {
    contents: [
      {
        role: 'user',
        parts: [
          { fileData: { fileUri: anchor.uri, mimeType: anchor.mimeType } },
          { text: promptText },
        ],
      },
    ],
    generationConfig: {
      responseModalities: ['IMAGE'],
      imageConfig: {
        aspectRatio: '1:1',
        imageSize,
      },
    },
  };
}

function extractImageFromResponse(respObj) {
  const candidates = respObj?.candidates || [];
  for (const cand of candidates) {
    const parts = cand?.content?.parts || [];
    for (const part of parts) {
      const inline = part.inlineData || part.inline_data;
      if (inline && inline.data) {
        return {
          mimeType: inline.mimeType || inline.mime_type || 'image/png',
          buffer: Buffer.from(inline.data, 'base64'),
        };
      }
    }
  }
  return null;
}

function registerSheetsInManifest(entries) {
  let manifestData = { sheets: [] };
  if (fs.existsSync(MANIFEST_PATH)) {
    manifestData = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  }
  manifestData.sheets = manifestData.sheets || [];
  const existingFiles = new Set(manifestData.sheets.map((s) => s.file));
  let added = 0;
  for (const ent of entries) {
    if (existingFiles.has(ent.file)) continue;
    manifestData.sheets.push({ file: ent.file, grid: ent.grid, keys: ent.keys });
    existingFiles.add(ent.file);
    added++;
  }
  if (added > 0) {
    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifestData, null, 2) + '\n', 'utf8');
  }
  return added;
}

function loadCustomKeysSheets(keysFile, itemMap, grid, maxSheets) {
  const raw = JSON.parse(fs.readFileSync(path.resolve(ROOT, keysFile), 'utf8'));
  const keys = Array.isArray(raw) ? raw : raw.keys || [];
  const pairs = [];
  for (const k of keys) {
    const [aId, bId] = String(k).split('+');
    const a = itemMap.get(aId);
    const b = itemMap.get(bId);
    if (!a || !b) throw new Error(`Invalid key in --keys-file: ${k}`);
    pairs.push({ key: a.id < b.id ? `${a.id}+${b.id}` : `${b.id}+${a.id}`, a: a.id < b.id ? a : b, b: a.id < b.id ? b : a });
  }
  const perSheet = grid * grid;
  const groups = [];
  for (let i = 0; i < pairs.length && groups.length < maxSheets; i += perSheet) {
    groups.push(pairs.slice(i, i + perSheet));
  }
  return groups;
}

async function runSync(apiKey, sheetsPlan, opts, COMBO_DESCS) {
  const anchor = await getOrUploadStyleAnchor(apiKey);
  const completedManifestEntries = [];

  for (let i = 0; i < sheetsPlan.length; i++) {
    const sh = sheetsPlan[i];
    const outPath = path.join(SHEETS_DIR, sh.file);
    if (fs.existsSync(outPath)) {
      console.log(`[SKIP] ${sh.file} already exists on disk.`);
      continue;
    }
    console.log(`[SYNC ${i + 1}/${sheetsPlan.length}] Generating ${sh.file} (${opts.grid}x${opts.grid} @ ${opts.imageSize}, ${sh.pairs.length} weapons)...`);
    const promptText = buildSheetPrompt(sh.pairs, opts.grid, COMBO_DESCS, true);
    const reqBody = buildGenerateContentRequest(promptText, anchor, opts.imageSize);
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
      throw new Error(`generateContent failed (${res.status}): ${await res.text()}`);
    }
    const data = await res.json();
    const img = extractImageFromResponse(data);
    if (!img) {
      throw new Error(`No image returned for ${sh.file}: ${JSON.stringify(data).slice(0, 400)}`);
    }
    fs.writeFileSync(outPath, img.buffer);
    const kb = (img.buffer.length / 1024).toFixed(1);
    console.log(`  Saved ${sh.file} (${kb} KB, ${img.mimeType})`);
    completedManifestEntries.push({ file: sh.file, grid: opts.grid, keys: sh.paddedKeys });
  }

  const added = opts.noRegister ? 0 : registerSheetsInManifest(completedManifestEntries);
  console.log(`Done! Saved ${completedManifestEntries.length} sheet(s), registered ${added} new manifest entry(s).`);
}

async function submitBatch(apiKey, sheetsPlan, opts, COMBO_DESCS, estUsd) {
  fs.mkdirSync(JOBS_DIR, { recursive: true });
  const anchor = await getOrUploadStyleAnchor(apiKey);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const jobTag = `${opts.prefix}_${opts.grid}x${opts.grid}_${sheetsPlan.length}sh_${stamp}`;
  const jsonlPath = path.join(JOBS_DIR, `${jobTag}.jsonl`);

  const lines = [];
  for (const sh of sheetsPlan) {
    const promptText = buildSheetPrompt(sh.pairs, opts.grid, COMBO_DESCS, true);
    const reqBody = buildGenerateContentRequest(promptText, anchor, opts.imageSize);
    lines.push(JSON.stringify({ key: sh.file, request: reqBody }));
  }
  fs.writeFileSync(jsonlPath, lines.join('\n') + '\n', 'utf8');
  console.log(`Wrote JSONL (${lines.length} requests): ${path.relative(ROOT, jsonlPath)}`);

  const uploaded = await uploadFileResumable(apiKey, jsonlPath, 'application/jsonl', jobTag);
  console.log(`Uploaded batch JSONL -> ${uploaded.name}`);

  const createRes = await fetch(`${API_BASE}/v1beta/models/${opts.model}:batchGenerateContent`, {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      batch: {
        display_name: jobTag,
        input_config: {
          file_name: uploaded.name,
        },
      },
    }),
  });
  if (!createRes.ok) {
    throw new Error(`batchGenerateContent failed (${createRes.status}): ${await createRes.text()}`);
  }
  const jobResp = await createRes.json();
  const batchName = jobResp.name;
  console.log(`Created Gemini Batch Job: ${batchName}`);

  const meta = {
    jobTag,
    batchName,
    model: opts.model,
    grid: opts.grid,
    imageSize: opts.imageSize,
    estUsd: Number(estUsd.toFixed(4)),
    createdAt: new Date().toISOString(),
    state: jobResp.metadata?.state || 'JOB_STATE_PENDING',
    sheets: sheetsPlan.map((s) => ({ file: s.file, grid: opts.grid, keys: s.paddedKeys })),
  };
  const metaPath = path.join(JOBS_DIR, `${jobTag}.meta.json`);
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n', 'utf8');
  console.log(`Saved job metadata: ${path.relative(ROOT, metaPath)}`);

  if (opts.wait) {
    await pollBatch(apiKey, jobTag, true);
  } else {
    console.log(`To check status and download results later, run:\n  node tools/gen_weapon_batch_api.mjs --poll ${jobTag}`);
  }
}

function findJobMetaPath(target) {
  if (!fs.existsSync(JOBS_DIR)) throw new Error('No batch jobs directory found.');
  const files = fs.readdirSync(JOBS_DIR).filter((f) => f.endsWith('.meta.json')).sort();
  if (files.length === 0) throw new Error('No saved batch jobs found.');
  if (target === 'latest') return path.join(JOBS_DIR, files[files.length - 1]);
  const exact = files.find((f) => f === `${target}.meta.json` || f === target);
  if (exact) return path.join(JOBS_DIR, exact);
  const partial = files.find((f) => f.includes(target));
  if (partial) return path.join(JOBS_DIR, partial);
  throw new Error(`Could not find job matching: ${target}`);
}

async function pollBatch(apiKey, target, waitUntilDone = false) {
  const metaPath = findJobMetaPath(target);
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const doneStates = new Set([
    'JOB_STATE_SUCCEEDED', 'JOB_STATE_FAILED', 'JOB_STATE_CANCELLED', 'JOB_STATE_EXPIRED',
    'BATCH_STATE_SUCCEEDED', 'BATCH_STATE_FAILED', 'BATCH_STATE_CANCELLED', 'BATCH_STATE_EXPIRED',
  ]);

  let statusData;
  let state = meta.state;

  while (true) {
    const res = await fetch(`${API_BASE}/v1beta/${meta.batchName}`, {
      headers: { 'x-goog-api-key': apiKey },
    });
    if (!res.ok) {
      throw new Error(`Failed polling ${meta.batchName} (${res.status}): ${await res.text()}`);
    }
    statusData = await res.json();
    state = statusData.metadata?.state || (statusData.done ? 'JOB_STATE_SUCCEEDED' : 'JOB_STATE_RUNNING');
    const stats = statusData.metadata?.batchStats || {};
    console.log(
      `[${meta.jobTag}] state=${state}` +
      (stats.requestCount ? ` | total=${stats.requestCount} ok=${stats.successfulRequestCount || 0} fail=${stats.failedRequestCount || 0}` : '')
    );

    meta.state = state;
    meta.lastPolledAt = new Date().toISOString();
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n', 'utf8');

    if (doneStates.has(state) || statusData.done || !waitUntilDone) break;
    await new Promise((r) => setTimeout(r, 20000));
  }

  if (state !== 'JOB_STATE_SUCCEEDED' && state !== 'BATCH_STATE_SUCCEEDED') {
    if (statusData.error) console.error('Batch error:', JSON.stringify(statusData.error));
    return;
  }

  const responsesFile = statusData.response?.responsesFile;
  if (!responsesFile) {
    throw new Error(`Job succeeded but no response.responsesFile found: ${JSON.stringify(statusData).slice(0, 500)}`);
  }

  console.log(`Streaming results file: ${responsesFile}...`);
  const dlRes = await fetch(`${API_BASE}/download/v1beta/${responsesFile}:download?alt=media`, {
    headers: { 'x-goog-api-key': apiKey },
  });
  if (!dlRes.ok) {
    throw new Error(`Failed downloading results (${dlRes.status}): ${await dlRes.text()}`);
  }
  const sheetByFile = new Map(meta.sheets.map((s) => [s.file, s]));
  const succeededEntries = [];
  let failCount = 0;

  const rl = readline.createInterface({
    input: Readable.fromWeb(dlRes.body),
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    if (!line || !line.trim()) continue;
    const obj = JSON.parse(line);
    const key = obj.key;
    if (obj.error) {
      failCount++;
      console.error(`  [FAIL] ${key}: ${JSON.stringify(obj.error)}`);
      continue;
    }
    const img = extractImageFromResponse(obj.response);
    if (!img) {
      failCount++;
      console.error(`  [NO-IMG] ${key}: response contained no inline image`);
      continue;
    }
    const outPath = path.join(SHEETS_DIR, key);
    fs.writeFileSync(outPath, img.buffer);
    const ent = sheetByFile.get(key);
    if (ent) succeededEntries.push(ent);
  }

  const added = registerSheetsInManifest(succeededEntries);
  console.log(`Downloaded ${succeededEntries.length}/${meta.sheets.length} sheets (${failCount} failed). Registered ${added} new manifest entries.`);
}

function listJobs() {
  if (!fs.existsSync(JOBS_DIR)) {
    console.log('No batch jobs recorded yet.');
    return;
  }
  const files = fs.readdirSync(JOBS_DIR).filter((f) => f.endsWith('.meta.json')).sort();
  if (files.length === 0) {
    console.log('No batch jobs recorded yet.');
    return;
  }
  for (const f of files) {
    const m = JSON.parse(fs.readFileSync(path.join(JOBS_DIR, f), 'utf8'));
    console.log(`${m.jobTag} | ${m.state} | ${m.sheets.length} sheets (${m.grid}x${m.grid} @ ${m.imageSize}) | est $${m.estUsd} | ${m.batchName}`);
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (opts.mode === 'list-jobs') {
    listJobs();
    return;
  }
  if (opts.mode === 'poll') {
    const apiKey = getApiKey();
    await pollBatch(apiKey, opts.pollTarget, opts.wait);
    return;
  }

  const { ITEMS, itemMap, COMBO_DESCS: rawComboDescs } = loadGameData();
  const COMBO_DESCS = { ...rawComboDescs };
  if (opts.descsFile) {
    const patchObj = JSON.parse(fs.readFileSync(path.resolve(ROOT, opts.descsFile), 'utf8'));
    Object.assign(COMBO_DESCS, patchObj);
  }
  const { doneOnDisk, manifestData } = loadClaimedState(itemMap, false);

  const sheetGroups = opts.keysFile
    ? loadCustomKeysSheets(opts.keysFile, itemMap, opts.grid, opts.sheets)
    : selectSheets(ITEMS, itemMap, doneOnDisk, opts);

  if (sheetGroups.length === 0) {
    console.log('No unclaimed weapon pairs match your filters — nothing to generate!');
    return;
  }

  const perSheet = opts.grid * opts.grid;
  const startNum = getNextBatchNumber(manifestData, opts.prefix);
  const sheetsPlan = sheetGroups.map((pairs, idx) => {
    const paddedKeys = pairs.map((p) => p.key);
    while (paddedKeys.length < perSheet) paddedKeys.push('skip');
    return {
      file: `${opts.prefix}_${String(startNum + idx).padStart(3, '0')}.jpg`,
      grid: opts.grid,
      pairs,
      paddedKeys,
    };
  });

  const totalWeapons = sheetsPlan.reduce((s, x) => s + x.pairs.length, 0);
  const priceKey = opts.mode === 'sync' ? 'sync' : 'batch';
  const unitUsd = COST_PER_SHEET_USD[priceKey][opts.imageSize];
  const estUsd = sheetsPlan.length * unitUsd;

  console.log(`=== Gemini Weapon Art Plan (${opts.mode.toUpperCase()}) ===`);
  console.log(`Model:        ${opts.model} (${opts.imageSize}, ${opts.grid}x${opts.grid})`);
  console.log(`Sheets:       ${sheetsPlan.length} (${totalWeapons} unique weapons, maxTier <= T${opts.maxTier})`);
  console.log(`Est. Cost:    $${estUsd.toFixed(3)} USD (~$${unitUsd.toFixed(3)}/sheet) | Cap: $${opts.maxUsd.toFixed(2)} USD`);
  for (const sh of sheetsPlan.slice(0, 5)) {
    console.log(`  - ${sh.file}: ${sh.pairs.map((p) => p.key).join(', ')}`);
  }
  if (sheetsPlan.length > 5) console.log(`  ... and ${sheetsPlan.length - 5} more sheet(s)`);

  if (estUsd > opts.maxUsd) {
    throw new Error(`ABORTED: Estimated cost $${estUsd.toFixed(3)} exceeds --max-usd $${opts.maxUsd.toFixed(2)} cap!`);
  }

  if (opts.mode === 'dry-run') {
    console.log('[DRY RUN] $0 spent. Re-run with --sync (pilot) or --submit (50%-off Batch API).');
    return;
  }

  const apiKey = getApiKey();
  if (opts.mode === 'sync') {
    await runSync(apiKey, sheetsPlan, opts, COMBO_DESCS);
  } else if (opts.mode === 'submit') {
    await submitBatch(apiKey, sheetsPlan, opts, COMBO_DESCS, estUsd);
  }
}

main().catch((err) => {
  console.error('ERROR:', err.message || err);
  process.exit(1);
});
