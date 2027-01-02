#!/usr/bin/env node
// Silly Weapon Forge v6.5 - Cohesive HD Battle VFX Variety Pack Generator (45 Sprites across 5 3x3 Sheets)
// Uses Gemini Interactions API with gemini-nano-banana-3 (zero external deps, Node built-in fetch).
// Usage:
//   node tools/gen_vfx_variety_api.mjs --dry-run
//   node tools/gen_vfx_variety_api.mjs [--only vfx_sheet_05,vfx_sheet_06] [--force] [--model gemini-nano-banana-3]

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const DEFAULT_MODEL = 'gemini-nano-banana-3';
const SHEETS_DIR = path.join(ROOT, 'assets', 'hd_art_pack_sheets');
const VFX_CUT_DIR = path.join(ROOT, 'assets', 'hd_vfx_cutout');
const MANIFEST_PATH = path.join(SHEETS_DIR, 'vfx_variety_manifest.json');

const SHEETS = [
  {
    id: 'vfx_sheet_05',
    file: 'vfx_sheet_05.jpg',
    refs: ['vfx_hit_star.png', 'vfx_mut_inferno.png'],
    items: [
      { key: 'vfx_hit_fire_burst', desc: 'fiery orange-red comic flame and ember impact burst starburst, hot bright yellow-white core, snapping cartoon flame tongues and flying ember chips, bold #120D1D dark ink outline' },
      { key: 'vfx_hit_fire_flare', desc: 'blazing upward-erupting cartoon flame pillar burst, curling tangerine-orange and crimson fire tongues around a bright lemon-yellow flame core with tiny floating sparks, bold dark ink outline' },
      { key: 'vfx_hit_fire_ring', desc: 'explosive radial ring of stylized cartoon fireballs and golden sparks bursting outward in a fiery circular shock-halo with crisp hollow-ish bright center sparks, bold dark ink outline' },
      { key: 'vfx_hit_water_splash', desc: 'punchy bubbly cyan-aqua cartoon water splash impact burst, curved turquoise liquid ribbons, crisp white sea-foam crests, and flying water droplets radiating outward, bold dark ink outline' },
      { key: 'vfx_hit_water_wave', desc: 'dynamic curling Saturday-morning cartoon ocean tidal wave crest crashing forward to the right, glossy turquoise-blue wave body with frothy curling white foam crown and splash drops, bold dark ink outline' },
      { key: 'vfx_hit_water_bubbles', desc: 'lively bursting cluster of glossy sky-blue and aqua cartoon water bubbles popping outward with crisp white specular shine dots and mini splash rings, bold dark ink outline' },
      { key: 'vfx_hit_electric_zap', desc: 'spiky electric-violet (#B388FF) and dazzling lemon-yellow zig-zag cartoon zap-pop starburst impact with hot white center flash and sharp jagged lightning spikes, bold dark ink outline' },
      { key: 'vfx_hit_electric_arc', desc: 'crackling circular ring of electric-violet and bright yellow-cyan cartoon lightning arcs snapping around a crisp bright white-gold static flash core, bold dark ink outline' },
      { key: 'vfx_hit_metal_clang', desc: 'gleaming chrome-silver and warm amber-orange (#FF9F43) metallic clang starburst flash, sharp faceted polished steel impact shards and bright white glint spikes, bold dark ink outline' },
    ],
  },
  {
    id: 'vfx_sheet_06',
    file: 'vfx_sheet_06.jpg',
    refs: ['vfx_hit_star.png', 'vfx_proj_wood.png'],
    items: [
      { key: 'vfx_hit_metal_shrapnel', desc: 'snappy cartoon impact burst of flying gleaming silver metal rivets, hex bolts, washers, and fiery amber-gold ricochet sparks blasting outward around a bright metallic core flash, bold dark ink outline' },
      { key: 'vfx_hit_metal_cross', desc: 'heavy gleaming four-point steel cross-flash metallic impact gleam, razor-crisp polished silver and warm orange-gold cross rays with white center diamond flash and shock ticks, bold dark ink outline' },
      { key: 'vfx_hit_metal_shock', desc: 'heavy concentric hammered-iron kinetic shockwave rings expanding outward in glossy gunmetal-silver and bright amber-orange highlights with comic impact hash lines, bold dark ink outline' },
      { key: 'vfx_hit_wood_bonk', desc: 'bouncy cartoon woodland bonk impact burst featuring crisp bright-green leaves (#8CE84B), flying tan wooden splinters, and chunky golden impact stars around a bright comic flash, bold dark ink outline' },
      { key: 'vfx_hit_wood_gust', desc: 'snappy cel-shaded emerald-green and mint-white cartoon whirlwind wind-gust ribbons curling dynamically outward with crisp tumbling green leaves, bold dark ink outline' },
      { key: 'vfx_hit_wood_splinter', desc: 'jagged comic wooden-plank crack-burst impact with snapping tan-brown wood chips, crisp lime-green motion shards, and bright butter-yellow center flash, bold dark ink outline' },
      { key: 'vfx_hit_wood_thwack', desc: 'hilarious slapstick cartoon woodland thwack burst featuring two cute bouncing brown acorns, bright green leaves, chunky tan dust puffs, and crisp impact flash lines, bold dark ink outline' },
      { key: 'vfx_hit_neutral_pow', desc: 'chunky slapstick Saturday-morning cartoon comic impact cloud burst in warm cream-tan, butter-yellow, and crisp bright white jagged cloud spikes with bold dark ink outline (STRICTLY NO TEXT OR LETTERS)' },
      { key: 'vfx_hit_neutral_stars', desc: 'dizzy slapstick cartoon burst of chunky golden-yellow and warm-amber 5-point comic stars popping outward with zippy dark-inked motion swirl arcs (STRICTLY NO TEXT)' },
    ],
  },
  {
    id: 'vfx_sheet_07',
    file: 'vfx_sheet_07.jpg',
    refs: ['vfx_hit_star.png', 'vfx_mut_cosmic.png'],
    items: [
      { key: 'vfx_hit_neutral_wham', desc: 'high-energy radial comic slapstick action impact burst with alternating butter-gold, tangerine-coral, and cream sharp speed-spikes and flying tiny star chips, bold dark ink outline (STRICTLY NO TEXT OR WORDS)' },
      { key: 'vfx_hit_astral_nova', desc: 'radiant golden-yellow (#FFE066), electric-cyan, and deep royal-indigo 8-point celestial starlight nova burst with sharp sparkling rays and bright white star core, bold dark ink outline' },
      { key: 'vfx_hit_astral_crescent', desc: 'mystical twin golden-yellow and sky-cyan cartoon crescent moon shockwave arcs bursting outward back-to-back with tiny gleaming 4-point star sparkles and indigo accents, bold dark ink outline' },
      { key: 'vfx_hit_astral_prism', desc: 'sparkling geometric impact shatter of luminous golden, sky-cyan, and royal-indigo faceted crystal prism diamonds bursting outward from a bright white star flash, bold dark ink outline' },
      { key: 'vfx_hit_astral_comet', desc: 'swooping golden-yellow and deep indigo cartoon shooting-comet impact flash curving dynamically with sparkling stardust ribbon tail and glowing bright star head, bold dark ink outline' },
      { key: 'vfx_hit_chaos_splat', desc: 'wild neon hot-magenta (#FF3B9A) and toxic-lime (#A3FF33) cartoon chaos splat-pop impact burst with jagged comic lightning-splashes and bright white core, bold dark ink outline' },
      { key: 'vfx_hit_chaos_rift', desc: 'jagged cartoon reality-tear portal crack bursting open with vivid hot-magenta, electric-purple, and neon-lime zigzag shock spikes and dark void fissure center, bold dark ink outline' },
      { key: 'vfx_hit_chaos_swirl', desc: 'zany chaotic hot-magenta, toxic-lime, and bright-cyan cartoon spiral-vortex impact pop with crooked jagged comic stars and wild flying confetti shards, bold dark ink outline' },
      { key: 'vfx_hit_chaos_zigzag', desc: 'erratic cartoon hot-magenta and acid-lime zig-zag chaos shock-kaboom with jagged neon lightning bolts and crisp floating cartoon glitch squares, bold dark ink outline' },
    ],
  },
  {
    id: 'vfx_sheet_08',
    file: 'vfx_sheet_08.jpg',
    refs: ['vfx_slash_arc.png', 'vfx_proj_neutral.png'],
    items: [
      { key: 'vfx_proj_astral', desc: 'radiant shooting golden star-orb projectile flying horizontally to the RIGHT (same flying-right orientation as Image 2): gleaming golden-white 4-point celestial star orb leading on the right, deep indigo and sky-cyan stardust comet tail streaming left, bold dark ink outline' },
      { key: 'vfx_proj_chaos', desc: 'wild hot-magenta (#FF3B9A) and toxic-lime spinning chaos glitch-orb projectile flying horizontally to the RIGHT (same flying-right orientation as Image 2): crackling neon spiral core on the right, jagged comic zigzag energy trail and floating glitch squares streaming left, bold dark ink outline' },
      { key: 'vfx_slash_fire', desc: 'bold sweeping cartoon crescent sword-slash arc (matching the exact C-curve sweep shape and orientation of Image 1) made of blazing orange-red flames with bright yellow inner edge and tiny snapping flame embers, bold dark ink outline' },
      { key: 'vfx_slash_water', desc: 'bold sweeping cartoon crescent slash arc (matching the exact C-curve sweep shape and orientation of Image 1) made of glossy turquoise-cyan ocean wave water with crisp white foam crest edge and flying droplets, bold dark ink outline' },
      { key: 'vfx_slash_electric', desc: 'bold sweeping jagged cartoon crescent slash arc (matching the exact C-curve sweep shape and orientation of Image 1) made of electric-violet (#B388FF) and dazzling yellow crackling lightning energy with sharp zap forks, bold dark ink outline' },
      { key: 'vfx_slash_astral', desc: 'bold sweeping celestial crescent slash arc (matching the exact C-curve sweep shape and orientation of Image 1) made of radiant golden starlight (#FFE066) and deep indigo cosmic ribbon with crisp tiny 4-point stars along the sweep, bold dark ink outline' },
      { key: 'vfx_slash_chaos', desc: 'bold sweeping jagged cartoon chaos crescent slash arc (matching the exact C-curve sweep shape and orientation of Image 1) in hot-magenta (#FF3B9A) and neon-lime with jagged comic glitch crackles along the edge, bold dark ink outline' },
      { key: 'vfx_spin_whirl', desc: 'clean circular 360-degree cel-shaded cartoon wind-whirlwind motion ring made of crisp curving white, sky-cyan, and pale-gold speed ribbons swirling clockwise around an open empty center ring with bold dark ink motion lines' },
      { key: 'vfx_parry_clang', desc: 'crisp iconic golden-yellow and brilliant-white cartoon sword-parry deflect cross-flare burst: tall razor-sharp golden four-point diamond gleam with bright cyan-gold metallic clash sparks shooting diagonally, bold dark ink outline' },
    ],
  },
  {
    id: 'vfx_sheet_09',
    file: 'vfx_sheet_09.jpg',
    refs: ['vfx_beam_stream.png', 'vfx_drop_anvil.png', 'vfx_crit_burst.png'],
    sizes: {
      vfx_beam_fire: [320, 160],
      vfx_beam_astral: [320, 160],
      vfx_beam_chaos: [320, 160],
    },
    items: [
      { key: 'vfx_beam_fire', desc: 'horizontal blazing cartoon fire plasma energy beam shooting LEFT-TO-RIGHT (same horizontal orientation as Image 1): bright fiery yellow-white origin flare ball on the LEFT blasting a solid roaring orange-crimson flame jet horizontally to the RIGHT with crisp dark-inked licking fire ribbons (sharp cel edges, NO blurry haze)' },
      { key: 'vfx_beam_astral', desc: 'horizontal radiant celestial starlight prism laser beam shooting LEFT-TO-RIGHT (same horizontal orientation as Image 1): gleaming golden-white star origin orb on the LEFT firing a crisp golden-yellow, cyan, and royal-indigo laser beam horizontally to the RIGHT with tiny 4-point star sparkles and crisp dark-inked energy contours' },
      { key: 'vfx_beam_chaos', desc: 'horizontal wild cartoon chaos magic ray shooting LEFT-TO-RIGHT (same horizontal orientation as Image 1): crackling hot-magenta (#FF3B9A) origin orb on the LEFT blasting a jagged neon-magenta and acid-lime zigzag beam horizontally to the RIGHT with crisp dark-inked glitch sparks' },
      { key: 'vfx_drop_meteor', desc: 'chunky flaming cartoon cosmic meteor boulder plunging straight downward (same falling-downward composition with vertical wind speed-lines above as Image 2): cratered deep-indigo space rock glowing with fiery golden-orange re-entry flames trailing upward, bold dark ink outline' },
      { key: 'vfx_drop_rubberduck', desc: 'hilarious oversized plump glossy bright-yellow cartoon rubber ducky plummeting straight downward (same falling-downward composition with vertical comic wind speed-lines above as Image 2): cute orange bill, startled wide cartoon eyes, tiny splashing aqua drops, bold dark ink outline' },
      { key: 'vfx_drop_piano', desc: 'classic slapstick glossy black cartoon grand piano plummeting straight downward (same falling-downward composition with vertical comic wind speed-lines above as Image 2): slightly tilted perspective showing crisp black-and-white piano keys, brass pedals, and comical motion lines, bold dark ink outline' },
      { key: 'vfx_crit_astral', desc: 'massive dazzling multi-layered Apex celestial critical-hit supernova starburst (matching the dramatic epic multi-spike scale of Image 3): layered brilliant gold (#FFE066), royal-indigo, and electric-cyan jagged star spikes with crisp orbiting mini stars and white hot core, bold dark ink outline' },
      { key: 'vfx_crit_chaos', desc: 'massive explosive multi-layered Apex chaos critical-hit reality-crack starburst (matching the dramatic epic multi-spike scale of Image 3): jagged hot-magenta (#FF3B9A), acid-lime, and deep-violet zigzag shock spikes with floating comic glitch diamonds and white hot core, bold dark ink outline' },
      { key: 'vfx_counter_flash', desc: 'vibrant kinetic cyan-aqua and blazing golden-yellow cartoon counter-attack clash starburst: dramatic directional X-cross shock flash with razor-sharp electric-cyan and gold action spikes radiating from a brilliant white center, bold dark ink outline' },
    ],
  },
  {
    id: 'vfx_sheet_10',
    file: 'vfx_sheet_10.jpg',
    grid: 2,
    refs: ['vfx_hit_fire_flare.png', 'vfx_hit_water_splash.png'],
    items: [
      { key: 'vfx_hit_fire_cross', desc: 'blazing cartoon X-cross inferno flame slash explosion: two dramatic intersecting fiery tangerine-orange and crimson flame ribbons forming a bold glowing X-flare with hot lemon-yellow core and bright golden ember flecks (vivid bright fire, NO black soot or dark scorch), bold #120D1D dark ink outline' },
      { key: 'vfx_hit_water_geyser', desc: 'pressurized vertical Saturday-morning cartoon hydro water-spout geyser bursting upward: glossy turquoise-aqua vertical splash column erupting into a frothy curling white foam crown with twin splashing water arcs and crisp flying droplets fanning left and right, bold #120D1D dark ink outline' },
      { key: 'vfx_hit_neutral_wham', desc: 'hilarious slapstick Saturday-morning cartoon comedy confetti and party-streamer pop burst: bright coral-red, butter-yellow, sky-cyan, and mint curling paper ribbons, chunky diamond confetti pieces, and bold comic impact motion lines bursting outward around a clean hollow comic pop-ring (STRICTLY NO spiky central star, NO text or letters), bold #120D1D dark ink outline' },
      { key: 'skip', desc: 'LEAVE 100% COMPLETELY BLANK flat solid #F6F3EC warm off-white! Draw NOTHING in this cell' },
    ],
  },
];

function buildSheetPrompt(sheet) {
  const is2x2 = sheet.grid === 2;
  const labels = is2x2
    ? ['Top-Left', 'Top-Right', 'Bottom-Left', 'Bottom-Right']
    : [
        'Row 1 Left', 'Row 1 Center', 'Row 1 Right',
        'Row 2 Left', 'Row 2 Center', 'Row 2 Right',
        'Row 3 Left', 'Row 3 Center', 'Row 3 Right',
      ];
  const activeCount = sheet.items.filter((it) => it.key !== 'skip').length;
  const lines = [
    is2x2
      ? `Generate ONE single 1:1 square 2048x2048 Saturday-morning HD cartoon battle VFX sprite sheet arranged cleanly in a 2x2 grid containing EXACTLY ${activeCount} completely separate floating 2D game effect sprites and 1 completely blank cell.`
      : `Generate ONE single 1:1 square 2048x2048 Saturday-morning HD cartoon battle VFX sprite sheet containing EXACTLY 9 completely separate floating 2D game effect sprites arranged cleanly in a 3x3 grid.`,
    ``,
    `STYLE MATCH (CRITICAL):`,
    `- Match the EXACT bold dark plum-black (#120D1D) comic ink outline weight, saturated two-tone cel shading, and glossy white cartoon highlights of the attached reference VFX sprites.`,
    `- Smooth crisp 2D cartoon game art (Cuphead / Brawl Stars / modern Saturday-morning cartoon energy — NOT pixel art, NOT photorealistic, NOT soft blurry airbrush).`,
    `- Every sprite MUST have crisp solid inked outer edges with NO soft faded outer glow/haze bleeding onto the off-white background (so alpha cutout extraction is razor-clean with zero cream halo).`,
    `- Every sprite must have a bold, high-contrast silhouette that reads vividly over dark and colorful battle arenas.`,
    ``,
    `CELL ASSIGNMENTS (STRICT ${is2x2 ? '2x2' : '3x3'} GRID):`,
  ];
  for (let i = 0; i < sheet.items.length; i++) {
    lines.push(`- ${labels[i]} (${sheet.items[i].key}): ${sheet.items[i].desc}.`);
  }
  lines.push(
    ``,
    `LAYOUT & TECHNICAL SPEC (STRICT):`,
    `- Generous wide empty #F6F3EC outer margins AND wide empty #F6F3EC horizontal and vertical gutters separating all ${is2x2 ? '4' : '9'} cells so NO sparks, drips, flames, ribbons, or speed-lines ever touch or cross into an adjacent cell.`,
    `- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) across the entire canvas.`,
    `- STRICTLY FORBIDDEN: no grid lines, no dividing lines, no boxes, no frames, no drop shadows on background, no text, no letters, no labels, no numbers, no comic sound words (NO "POW", "BAM", "WHAM", "ZAP", "BOOM").`
  );
  return lines.join('\n');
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

async function callInteractionsImage(apiKey, model, id, refPaths, prompt) {
  const input = [];
  for (const rp of refPaths) {
    if (!fs.existsSync(rp)) throw new Error(`Missing reference image: ${rp}`);
    input.push({
      type: 'image',
      mime_type: 'image/png',
      data: fs.readFileSync(rp).toString('base64'),
    });
  }
  input.push({ type: 'text', text: prompt });

  const body = {
    model,
    input,
    response_modalities: ['image'],
    generation_config: {
      thinking_level: 'medium',
    },
    response_format: {
      type: 'image',
      aspect_ratio: '1:1',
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
      throw new Error(`HTTP ${res.status} for ${id}: ${txt.slice(0, 600)}`);
    }
    const data = await res.json();
    const img = extractImageFromInteraction(data);
    if (!img) {
      throw new Error(`No image in response for ${id}: ${JSON.stringify(data).slice(0, 500)}`);
    }
    return img;
  } finally {
    clearTimeout(timeout);
  }
}

function writeManifest() {
  const manifest = {
    generatedBy: 'tools/gen_vfx_variety_api.mjs',
    sheets: SHEETS.map((s) => ({
      id: s.id,
      file: s.file,
      kind: 'vfx',
      grid: s.grid || 3,
      keys: s.items.map((it) => it.key),
      ...(s.sizes ? { sizes: s.sizes } : {}),
    })),
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`Wrote manifest: ${path.relative(ROOT, MANIFEST_PATH)} (${SHEETS.length} sheets, ${SHEETS.reduce((a, s) => a + s.items.length, 0)} VFX)`);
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
  writeManifest();

  const jobs = SHEETS.map((s) => ({
    id: s.id,
    outPath: path.join(SHEETS_DIR, s.file),
    refs: s.refs.map((r) => path.join(VFX_CUT_DIR, r)),
    prompt: buildSheetPrompt(s),
  }));

  let list = jobs;
  if (only) list = list.filter((j) => only.has(j.id));
  if (!force) list = list.filter((j) => !fs.existsSync(j.outPath));

  console.log(`=== HD Battle VFX Variety Pack (${model}, 1:1 @ 2K) ===`);
  console.log(`Targets (${list.length}): ${list.map((j) => j.id).join(', ') || '(none)'}`);
  if (dryRun || list.length === 0) return;

  const apiKey = getApiKey();
  // Generate in batches of 3 to stay fast and safe on rate limits
  for (let i = 0; i < list.length; i += 3) {
    const chunk = list.slice(i, i + 3);
    console.log(`Generating chunk: ${chunk.map((j) => j.id).join(', ')}...`);
    await Promise.all(chunk.map(async (job) => {
      const img = await callInteractionsImage(apiKey, model, job.id, job.refs, job.prompt);
      fs.writeFileSync(job.outPath, img.buffer);
      console.log(`  [OK] ${job.id}.jpg (${(img.buffer.length / 1024).toFixed(1)} KB, ${img.mimeType})`);
    }));
  }
  console.log('Done! All requested VFX variety sheets generated.');
}

main().catch((err) => {
  console.error('ERROR:', err.message || err);
  process.exit(1);
});
