#!/usr/bin/env node
// Silly Weapon Forge v6.3 - Phase 3 Final 6 Hero x Boss Trophy Sheets Generator (Nano Banana 3 Interactions API)
// Zero external dependencies (Node built-in fetch). Uses v1beta/interactions with gemini-nano-banana-3.
// Usage:
//   node tools/gen_phase3_nb3_api.mjs --dry-run
//   node tools/gen_phase3_nb3_api.mjs [--only hero_05_tesla,hero_06_chef] [--force] [--model gemini-nano-banana-3]

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const DEFAULT_MODEL = 'gemini-nano-banana-3';
const SHEETS_DIR = path.join(ROOT, 'assets', 'hd_phase3_sheets');
const AVATAR_CUT_DIR = path.join(ROOT, 'assets', 'hd_avatar_cutout');

const HERO_INFO = {
  hero_05: {
    name: 'Rocco',
    identity: 'warm apricot skin, flamboyant swept crimson-auburn pompadour hairstyle, and bold mischievous face',
    idle: 'mischievous',
  },
  hero_06: {
    name: 'Nova',
    identity: 'chestnut-brown skin, fluffy cloud-like lavender-silver curls, and chill quirky face',
    idle: 'chill cheerful',
  },
};

const TROPHY_INFO = {
  principal: {
    title: 'Principal Strict Boss Trophy outfit (principal — Detention Monarch)',
    gear: 'slightly bent corrugated cardboard crown with gold marker stars perched atop their hair, thick black horn-rimmed glasses, sharp navy-and-red school blazer with crimson tie, gleaming gold brass whistle on lanyard',
    hitNote: 'crown tilted back',
    duressNote: 'crooked cardboard crown and glasses, wide nervous eyes, blue sweat drop, gritted teeth',
    winningNote: 'ecstatic victorious grin, starry eyes behind gleaming glasses, fist pumped high, golden sparkle',
  },
  chef: {
    title: 'Chef Sizzle Boss Trophy outfit (chef — Flame Sous-Chef)',
    gear: 'tall puffy pleated white chef toque hat with toasted golden-flame tips, crisp double-breasted white chef jacket with red flame trim, bright crimson neckerchief',
    hitNote: 'toque flopping back',
    duressNote: 'toque askew with tiny smoke wisp, wide nervous eyes, blue sweat drop, gritted teeth',
    winningNote: 'ecstatic triumphant grin, starry eyes, fist pumped high, golden sparkle on toque',
  },
  dj: {
    title: 'DJ Sparkles Boss Trophy outfit (dj — Neon Turntablist)',
    gear: 'oversized glowing cyan-and-magenta arcade neon headphones around their head, retro star-shaped sunglasses, iridescent purple-and-gold holographic bomber jacket',
    hitNote: 'star shades askew showing squeezed >< eyes, headphones jolted',
    duressNote: 'headphones crooked, star shades slipping down showing wide nervous eyes, blue sweat drop, gritted teeth',
    winningNote: 'ecstatic victorious grin, gleaming star shades with golden sparkle, peace or fist celebration hand raised',
  },
  tesla: {
    title: 'Dr. Fizz Boss Trophy outfit (tesla — Mad Coil Inventor)',
    gear: 'brass headband topped with twin miniature copper Tesla coils crackling with cyan electric sparks, crisp white mad-scientist lab coat, glowing round cyan lab goggles',
    hitNote: 'coils bent slightly, goggles jolted',
    duressNote: 'goggles crooked, coils sparking wildly/crooked, wide nervous eyes, blue sweat drop, gritted teeth',
    winningNote: 'ecstatic mad-inventor triumph grin, starry eyes, fist pumped high, golden sparkle on Tesla coils',
  },
  monarch: {
    title: 'Queen Butterscotch Boss Trophy outfit (monarch — Golden Duck Monarch)',
    gear: 'gleaming jeweled royal golden crown topped with a tiny majestic yellow rubber duck figurine perched atop their hair, gilded gold-and-crimson royal armor tunic with fluffy white ermine collar',
    hitNote: 'duck crown jolted sideways',
    duressNote: 'duck crown tilted askew, wide nervous eyes, blue sweat drop, gritted teeth',
    winningNote: 'ecstatic royal triumph grin, starry eyes, fist pumped high, golden sparkle on rubber-duck crown',
  },
};

const REMAINING_SHEETS = [
  { id: 'hero_05_tesla',     hero: 'hero_05', trophy: 'tesla' },
  { id: 'hero_06_principal', hero: 'hero_06', trophy: 'principal' },
  { id: 'hero_06_chef',      hero: 'hero_06', trophy: 'chef' },
  { id: 'hero_06_dj',        hero: 'hero_06', trophy: 'dj' },
  { id: 'hero_06_tesla',     hero: 'hero_06', trophy: 'tesla' },
  { id: 'hero_06_monarch',   hero: 'hero_06', trophy: 'monarch' },
];

function buildPrompt(heroId, trophyId) {
  const h = HERO_INFO[heroId];
  const t = TROPHY_INFO[trophyId];
  return [
    `Generate ONE single wide 3:2 high-resolution Saturday-morning HD chibi cartoon sprite sheet arranged in a clean 3-column by 2-row grid (6 cells total: 5 character pose busts + Row 2 Right 100% EMPTY) showing the EXACT SAME player hero ${h.name} (${heroId}) wearing the ${t.title}.`,
    ``,
    `Image 1 (HERO IDENTITY): MUST keep this EXACT kid's ${h.identity}, matching the chibi proportions, curved upper-body bust framing (head + shoulders + expressive hands, NO legs, NO weapons), bold #161020 ink outlines, and vibrant two-tone cel shading 100%.`,
    `Image 2 (BOSS TROPHY OUTFIT): Adapt this exact trophy gear onto ${h.name}: ${t.gear}. ${h.name}'s unmistakable hair, skin tone, and face MUST remain clearly recognizable in all 5 poses!`,
    ``,
    `CRITICAL FACING DIRECTION: ALL 5 POSES MUST FACE 3/4 TO THE RIGHT (looking right toward the rival).`,
    ``,
    `CELL ASSIGNMENTS (STRICT 3 COLUMNS x 2 ROWS):`,
    `- Row 1 Left (idle): ${h.idle} confident battle-ready grin facing 3/4 right.`,
    `- Row 1 Center (attack): fierce battle-cry shout, dynamic forward lean, fist pumped forward with tiny motion energy, facing right.`,
    `- Row 1 Right (hit): hilarious cartoon bonked recoil (squeezed >< eyes, grimace, ${t.hitNote}, sweat drop), facing right.`,
    `- Row 2 Left (duress): panicked low-HP expression (${t.duressNote}), facing 3/4 right.`,
    `- Row 2 Center (winning): ${t.winningNote}, facing 3/4 right.`,
    `- Row 2 Right: Leave 100% COMPLETELY BLANK flat solid #F6F3EC warm off-white! Nothing drawn in Row 2 Right.`,
    ``,
    `LAYOUT & TECHNICAL SPEC (STRICT):`,
    `- Generous wide empty #F6F3EC outer margins AND wide empty #F6F3EC horizontal and vertical gutters separating all 6 cells so NO hats, coils, hair, hands, or sparkles ever touch or cross into another cell.`,
    `- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) across the entire canvas.`,
    `- STRICTLY FORBIDDEN: no grid lines, no dividing lines, no boxes, no frames, no shadows on background, no weapons, no text, no letters, no labels, no numbers, no comic words.`,
  ].join('\n');
}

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

function extractImageFromInteraction(data) {
  const steps = Array.isArray(data?.steps) ? data.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    if (step?.type !== 'model_output') continue;
    const content = Array.isArray(step.content) ? step.content : [];
    for (const item of content) {
      if (item?.type === 'image' && item?.data) {
        return {
          mimeType: item.mime_type || item.mimeType || 'image/jpeg',
          buffer: Buffer.from(item.data, 'base64'),
        };
      }
    }
  }
  const outputs = Array.isArray(data?.outputs) ? data.outputs : [];
  for (const item of outputs) {
    if (item?.type === 'image' && item?.data) {
      return {
        mimeType: item.mime_type || item.mimeType || 'image/jpeg',
        buffer: Buffer.from(item.data, 'base64'),
      };
    }
  }
  return null;
}

async function generateOne(apiKey, model, entry) {
  const heroPath = path.join(AVATAR_CUT_DIR, `${entry.hero}_idle.png`);
  const trophyPath = path.join(AVATAR_CUT_DIR, `skin_${entry.trophy}_idle.png`);
  if (!fs.existsSync(heroPath)) throw new Error(`Missing hero ref: ${heroPath}`);
  if (!fs.existsSync(trophyPath)) throw new Error(`Missing trophy ref: ${trophyPath}`);

  const heroB64 = fs.readFileSync(heroPath).toString('base64');
  const trophyB64 = fs.readFileSync(trophyPath).toString('base64');
  const prompt = buildPrompt(entry.hero, entry.trophy);

  const body = {
    model,
    input: [
      { type: 'image', mime_type: 'image/png', data: heroB64 },
      { type: 'image', mime_type: 'image/png', data: trophyB64 },
      { type: 'text', text: prompt },
    ],
    response_modalities: ['image'],
    generation_config: {
      thinking_level: 'medium',
    },
    response_format: {
      type: 'image',
      aspect_ratio: '3:2',
      image_size: '2K',
      mime_type: 'image/jpeg',
    },
    store: false,
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 300_000);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'x-goog-api-key': apiKey,
        'Content-Type': 'application/json',
        'Api-Revision': '2026-05-20',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`HTTP ${res.status} for ${entry.id}: ${txt.slice(0, 600)}`);
    }
    const data = await res.json();
    const img = extractImageFromInteraction(data);
    if (!img) {
      throw new Error(`No image in response for ${entry.id}: ${JSON.stringify(data).slice(0, 500)}`);
    }
    return img;
  } finally {
    clearTimeout(timeout);
  }
}

async function main() {
  const args = process.argv.slice(2);
  let dryRun = false;
  let force = false;
  let model = DEFAULT_MODEL;
  let only = null;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--dry-run') dryRun = true;
    else if (a === '--force') force = true;
    else if (a === '--model') model = String(args[++i] || DEFAULT_MODEL);
    else if (a === '--only') only = new Set(String(args[++i] || '').split(',').map((s) => s.trim()).filter(Boolean));
  }

  fs.mkdirSync(SHEETS_DIR, { recursive: true });
  let list = REMAINING_SHEETS;
  if (only) list = list.filter((e) => only.has(e.id));
  if (!force) list = list.filter((e) => !fs.existsSync(path.join(SHEETS_DIR, `${e.id}.jpg`)));

  console.log(`=== Phase 3 Final Sheets (${model}, 3:2 @ 2K) ===`);
  console.log(`Targets (${list.length}): ${list.map((e) => e.id).join(', ') || '(none)'}`);
  if (dryRun || list.length === 0) return;

  const apiKey = getApiKey();
  // Run in parallel (2 batches of 3 to stay well within API rate limits)
  for (let i = 0; i < list.length; i += 3) {
    const chunk = list.slice(i, i + 3);
    console.log(`Generating chunk: ${chunk.map((e) => e.id).join(', ')}...`);
    await Promise.all(chunk.map(async (entry) => {
      const img = await generateOne(apiKey, model, entry);
      const outPath = path.join(SHEETS_DIR, `${entry.id}.jpg`);
      fs.writeFileSync(outPath, img.buffer);
      console.log(`  [OK] ${entry.id}.jpg (${(img.buffer.length / 1024).toFixed(1)} KB, ${img.mimeType})`);
    }));
  }
  console.log('Done! All requested sheets generated.');
}

main().catch((err) => {
  console.error('ERROR:', err.message || err);
  process.exit(1);
});
