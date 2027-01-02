#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const PILOT_DIR = path.join(ROOT, 'playtest', 'veo_sprite_pilot');
const INPUTS_DIR = path.join(PILOT_DIR, 'inputs');
const RAW_DIR = path.join(PILOT_DIR, 'raw');
const PROMPTS_PATH = path.join(PILOT_DIR, 'prompts.txt');

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const POLL_INTERVAL_MS = 10_000;
const MAX_WAIT_MS = 600_000;

const require = createRequire(import.meta.url);
function loadPlaywright() {
  const candidates = [
    'playwright',
    path.join(ROOT, 'playtest', 'node_modules', 'playwright'),
    'C:\\Users\\Josh\\.gemini\\antigravity\\brain\\8e538e50-a76c-4b9d-b7a6-064e3f081bd2\\scratch\\pw\\node_modules\\playwright'
  ];
  for (const candidate of candidates) {
    try {
      return require(candidate);
    } catch {
      // try next
    }
  }
  throw new Error('Could not locate playwright. Install it in playtest/node_modules or repo root.');
}

function readDotEnv(envPath) {
  if (!fs.existsSync(envPath)) return {};
  const out = {};
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function getApiKey() {
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
    return process.env.GEMINI_API_KEY.trim();
  }
  if (process.env.GOOGLE_API_KEY && process.env.GOOGLE_API_KEY.trim()) {
    return process.env.GOOGLE_API_KEY.trim();
  }

  const dotenv = readDotEnv(path.join(ROOT, '.env'));
  if (dotenv.GEMINI_API_KEY) return dotenv.GEMINI_API_KEY;
  if (dotenv.GOOGLE_API_KEY) return dotenv.GOOGLE_API_KEY;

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
  throw new Error('GEMINI_API_KEY not found in process.env, .env, or Windows User env vars.');
}

function parseArgs(argv) {
  const opts = {
    char: 'coach',
    model: 'gemini-omni-1.2-flash',
    duration: 3,
    resolution: '720p',
    aspectRatio: '16:9',
    frames: 6,
    start: 0.25,
    window: null,
    skipPack: false,
    help: false
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      opts.help = true;
      continue;
    }
    if (arg === '--skip-pack') {
      opts.skipPack = true;
      continue;
    }
    const next = argv[i + 1];
    switch (arg) {
      case '--char':
        opts.char = next;
        i++;
        break;
      case '--model':
        opts.model = next;
        i++;
        break;
      case '--duration':
        opts.duration = Number.parseInt(next, 10);
        i++;
        break;
      case '--resolution':
        opts.resolution = next;
        i++;
        break;
      case '--aspect-ratio':
        opts.aspectRatio = next;
        i++;
        break;
      case '--frames':
        opts.frames = Number.parseInt(next, 10);
        i++;
        break;
      case '--start':
        opts.start = Number.parseFloat(next);
        i++;
        break;
      case '--window':
        opts.window = Number.parseFloat(next);
        i++;
        break;
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (opts.window === null) {
    opts.window = Math.max(0.5, opts.duration - opts.start * 2);
  }
  return opts;
}

function printHelp() {
  console.log(`Usage:
  node tools/gen_veo_pilot.mjs [options]

Options:
  --char <id>           Character ID from inputs/ (default: coach)
  --model <id>          Video model (default: gemini-omni-1.2-flash)
  --duration <sec>      Clip duration in seconds, 3..10 (default: 3)
  --resolution <res>    360p | 720p | 1080p | 4k (default: 720p)
  --aspect-ratio <ar>   16:9 | 9:16 (default: 16:9)
  --frames <n>          Frames to pack into sprite strip (default: 6)
  --start <sec>         Packer start offset in seconds (default: 0.25)
  --window <sec>        Packer sampling window in seconds (default: duration - 2*start)
  --skip-pack           Do not automatically run pack_veo_sprite_strip.mjs
  -h, --help            Show this help message`);
}

function readPromptForChar(charId) {
  if (!fs.existsSync(PROMPTS_PATH)) {
    throw new Error(`Missing ${PROMPTS_PATH}. Run 'node tools/prep_veo_sprite_input.mjs' first.`);
  }
  const text = fs.readFileSync(PROMPTS_PATH, 'utf8');
  const lines = text.split(/\r?\n/);
  const headerPrefix = `=== ${charId} `;
  let inSection = false;
  let expectingPrompt = false;

  for (const line of lines) {
    if (line.startsWith('=== ')) {
      inSection = line.startsWith(headerPrefix);
      expectingPrompt = false;
      continue;
    }
    if (!inSection) continue;
    if (line.trim() === 'Prompt:') {
      expectingPrompt = true;
      continue;
    }
    if (expectingPrompt && line.trim()) {
      return line.trim();
    }
  }
  throw new Error(`Could not find prompt for '${charId}' in ${PROMPTS_PATH}`);
}

async function padImageTo16x9Base64(pngPath) {
  const raw = fs.readFileSync(pngPath);
  const dataUrl = 'data:image/png;base64,' + raw.toString('base64');

  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    const outDataUrl = await page.evaluate(async ({ srcUrl }) => {
      const img = new Image();
      img.src = srcUrl;
      await img.decode();

      // Exact 16:9 720p frame with pure #00FF00 side padding so character is never stretched
      const W = 1280;
      const H = 720;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#00FF00';
      ctx.fillRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const scale = Math.min(W / img.naturalWidth, H / img.naturalHeight);
      const dw = Math.round(img.naturalWidth * scale);
      const dh = Math.round(img.naturalHeight * scale);
      const dx = Math.round((W - dw) / 2);
      const dy = Math.round((H - dh) / 2);
      ctx.drawImage(img, dx, dy, dw, dh);

      return c.toDataURL('image/png');
    }, { srcUrl: dataUrl });

    const prefix = 'data:image/png;base64,';
    if (!outDataUrl.startsWith(prefix)) {
      throw new Error('Failed to pad input image to 16:9 PNG.');
    }
    return outDataUrl.slice(prefix.length);
  } finally {
    await browser.close();
  }
}

function extractVideoFromInteraction(data) {
  if (data?.output_video && (data.output_video.data || data.output_video.uri)) {
    return data.output_video;
  }

  const steps = Array.isArray(data?.steps) ? data.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    const content = Array.isArray(step?.content) ? step.content : [];
    for (const item of content) {
      if (item?.type === 'video' && (item.data || item.uri)) {
        return item;
      }
    }
  }

  const outputs = Array.isArray(data?.outputs) ? data.outputs : [];
  for (let i = outputs.length - 1; i >= 0; i--) {
    const item = outputs[i];
    if (item?.type === 'video' && (item.data || item.uri)) {
      return item;
    }
  }

  return null;
}

async function downloadVideoUri(uri, apiKey) {
  let url = uri;
  if (url.startsWith('files/')) {
    url = `${API_BASE}/${url}:download?alt=media`;
  } else if (!url.includes(':download') && url.includes('/files/')) {
    url = `${url}:download?alt=media`;
  }

  const res = await fetch(url, {
    method: 'GET',
    headers: { 'x-goog-api-key': apiKey },
    redirect: 'follow'
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Failed downloading video (${res.status}): ${errText.slice(0, 300)}`);
  }
  const arrBuf = await res.arrayBuffer();
  return Buffer.from(arrBuf);
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    process.exit(0);
  }

  if (!Number.isInteger(opts.duration) || opts.duration < 3 || opts.duration > 10) {
    throw new Error(`Invalid --duration ${opts.duration}: first/last-frame interpolation requires 3..10 seconds.`);
  }

  const apiKey = getApiKey();
  const inputPng = path.join(INPUTS_DIR, `${opts.char}_green.png`);
  if (!fs.existsSync(inputPng)) {
    throw new Error(`Missing input frame: ${inputPng}. Run 'node tools/prep_veo_sprite_input.mjs' first.`);
  }

  const basePrompt = readPromptForChar(opts.char);
  const fullPrompt = `${basePrompt} Use this image as both the starting frame and the final frame.`;

  console.log(`[GEN] Character:  ${opts.char}`);
  console.log(`[GEN] Model:      ${opts.model}`);
  console.log(`[GEN] Settings:   ${opts.duration}s @ ${opts.resolution} (${opts.aspectRatio}), first+last frame loop`);
  console.log(`[GEN] Preparing 16:9 chroma-padded keyframe from ${path.relative(ROOT, inputPng)}...`);

  const frameB64 = await padImageTo16x9Base64(inputPng);

  const body = {
    model: opts.model,
    background: true,
    input: [
      { type: 'image', data: frameB64, mime_type: 'image/png' },
      { type: 'image', data: frameB64, mime_type: 'image/png' },
      { type: 'text', text: fullPrompt }
    ],
    response_format: {
      type: 'video',
      aspect_ratio: opts.aspectRatio,
      duration: `${opts.duration}s`,
      resolution: opts.resolution
    }
  };

  console.log('[GEN] Submitting Interactions API video generation job...');
  const createRes = await fetch(`${API_BASE}/interactions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify(body)
  });

  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => '');
    throw new Error(`Interactions create failed (${createRes.status}): ${errText.slice(0, 600)}`);
  }

  let interaction = await createRes.json();
  const interactionId = interaction.id;
  console.log(`[GEN] Interaction ID: ${interactionId} | initial status: ${interaction.status || 'unknown'}`);

  const startedAt = Date.now();
  while (interaction.status && interaction.status !== 'completed') {
    if (interaction.status === 'failed' || interaction.status === 'cancelled') {
      throw new Error(`Generation ${interaction.status}: ${JSON.stringify(interaction.error || interaction).slice(0, 500)}`);
    }
    if (Date.now() - startedAt > MAX_WAIT_MS) {
      throw new Error(`Timed out waiting for interaction ${interactionId} after ${MAX_WAIT_MS / 1000}s.`);
    }

    const elapsed = Math.round((Date.now() - startedAt) / 1000);
    console.log(`[GEN] Status: ${interaction.status} (${elapsed}s elapsed) — polling again in ${POLL_INTERVAL_MS / 1000}s...`);
    await sleep(POLL_INTERVAL_MS);

    const pollRes = await fetch(`${API_BASE}/interactions/${encodeURIComponent(interactionId)}`, {
      method: 'GET',
      headers: { 'x-goog-api-key': apiKey }
    });
    if (!pollRes.ok) {
      const errText = await pollRes.text().catch(() => '');
      throw new Error(`Poll failed (${pollRes.status}): ${errText.slice(0, 400)}`);
    }
    interaction = await pollRes.json();
  }

  const totalSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`[GEN] Completed in ${totalSec}s!`);
  if (interaction.usage) {
    console.log(`[GEN] Usage: ${JSON.stringify(interaction.usage)}`);
  }

  const videoItem = extractVideoFromInteraction(interaction);
  if (!videoItem) {
    throw new Error(`No video output found in completed interaction: ${JSON.stringify(interaction).slice(0, 500)}`);
  }

  let mp4Buf;
  if (videoItem.data) {
    mp4Buf = Buffer.from(videoItem.data, 'base64');
  } else if (videoItem.uri) {
    console.log('[GEN] Downloading generated MP4 from URI...');
    mp4Buf = await downloadVideoUri(videoItem.uri, apiKey);
  } else {
    throw new Error('Video output item had neither base64 data nor URI.');
  }

  fs.mkdirSync(RAW_DIR, { recursive: true });
  const outMp4 = path.join(RAW_DIR, `${opts.char}_attack.mp4`);
  fs.writeFileSync(outMp4, mp4Buf);
  console.log(`[GEN] Saved MP4: ${path.relative(ROOT, outMp4)} (${(mp4Buf.length / 1024).toFixed(1)} KB)`);

  if (!opts.skipPack) {
    const outName = `${opts.char}_attack`;
    console.log(`\n[GEN] Running sprite strip packer for '${outName}'...`);
    const packScript = path.join(ROOT, 'tools', 'pack_veo_sprite_strip.mjs');
    const packArgs = [
      packScript,
      '--input',
      outMp4,
      '--frames',
      String(opts.frames),
      '--start',
      String(opts.start),
      '--duration',
      String(opts.window),
      '--out',
      outName
    ];
    const packRes = spawnSync(process.execPath, packArgs, { stdio: 'inherit' });
    if (packRes.status !== 0) {
      throw new Error(`pack_veo_sprite_strip.mjs exited with code ${packRes.status}`);
    }
  }
}

main().catch(err => {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
});
