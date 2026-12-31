#!/usr/bin/env node
// Silly Weapon Forge v6.2 - Sub-Plan C Art Pack Generator (Cohesive Avatars & Battle VFX)
// Modeled on tools/gen_weapon_batch_api.mjs. Zero external dependencies (Node built-in fetch).
// Supports:
//   --dry-run            : Preview exact sheets, sprite counts, and estimated USD cost ($0 spent)
//   --sync               : Generate selected sheets synchronously
//   --submit [--wait]    : Submit 50%-off Gemini Batch API job (~$0.027/sheet @ 2K)
//   --poll <id|latest>   : Poll batch job & download completed sheets into assets/hd_art_pack_sheets/
//   --list-jobs          : List saved batch jobs
//   --pack all|avatars|vfx : Filter which pack(s) to include (default: all)
//   --only <id1,id2,...> : Optional comma-separated sheet IDs for surgical reruns
//   --max-usd <N>        : Hard spend cap in USD (default: 1.50)

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { Readable } from 'node:stream';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT = path.resolve(__dirname, '..');

const API_BASE = 'https://generativelanguage.googleapis.com';
const DEFAULT_MODEL = 'gemini-nano-banana-2.1';

export const SHEETS_DIR = path.join(ROOT, 'assets', 'hd_art_pack_sheets');
const JOBS_DIR = path.join(SHEETS_DIR, '.batch_jobs');
const ANCHOR_CACHE_PATH = path.join(JOBS_DIR, 'anchor_cache.json');
export const MANIFEST_PATH = path.join(SHEETS_DIR, 'art_pack_manifest.json');

const AVATAR_STYLE_ANCHOR = path.join(
  ROOT, 'assets', 'hd_customers_sheets', 'knight__knight_defeat__grandma__principal.jpg'
);
const VFX_STYLE_ANCHOR = path.join(
  ROOT, 'assets', 'hd_weapons_sheets',
  'blackholejar+goldenduck__boomerang+ninjastarfish__discoball+rainbowcrystal__dragonchili+spaghettipot.jpg'
);

const COST_PER_SHEET_USD = {
  batch: { '1K': 0.018, '2K': 0.027, '4K': 0.059 },
  sync:  { '1K': 0.036, '2K': 0.053, '4K': 0.116 },
};

// ============================================================================
// 17 COHESIVE CHARACTERS x 3 POSES (_idle, _attack, _hit) = 51 AVATAR SPRITES
// ============================================================================
export const AVATAR_CHARACTERS = [
  // 6 Free Starter Heroes
  {
    id: 'hero_01',
    group: 'starter',
    name: 'Sparks (Forge Kid)',
    visual: 'energetic young chibi blacksmith tinkerer with warm peach skin, spiky chestnut-brown hair, oversized brass-and-cyan forge goggles resting on forehead, bright teal workshop apron with leather straps and brass rivets over a navy tee',
  },
  {
    id: 'hero_02',
    group: 'starter',
    name: 'Bolt (Garage Ace)',
    visual: 'cool confident young chibi garage mechanic with caramel tan skin, sleek dark-brown bob haircut with a bright cyan streak, sunny yellow tool overalls over a charcoal shirt, small wrench tucked in chest pocket and a playful band-aid across nose',
  },
  {
    id: 'hero_03',
    group: 'starter',
    name: 'Pip (Patchwork Inventor)',
    visual: 'joyful expressive young chibi inventor with rich deep-brown skin, big bouncy fluffy dark curls, cozy coral-red zip hoodie with a chunky silver duct-tape utility shoulder strap and bright gold safety pin badge',
  },
  {
    id: 'hero_04',
    group: 'starter',
    name: 'Sunny (Scout Crafter)',
    visual: 'clever cheerful young chibi gadgeteer with light honey skin, high sunny-blonde ponytail tied with a red bandana, emerald-green utility vest with brass pockets and a tiny magnifying loupe clipped to collar',
  },
  {
    id: 'hero_05',
    group: 'starter',
    name: 'Rocco (Scrap Punk)',
    visual: 'bold mischievous young chibi scrapsmith with warm apricot skin, flamboyant swept crimson-auburn pompadour hairstyle, quilted indigo-and-orange mechanic bomber jacket with rolled collar and tiny lightning-bolt lapel pin',
  },
  {
    id: 'hero_06',
    group: 'starter',
    name: 'Nova (Cloud Tinkerer)',
    visual: 'chill quirky young chibi crafter with chestnut-brown skin, fluffy cloud-like lavender-silver curls, purple-and-gold apprentice workshop smock with a yellow pencil tucked behind ear and round wire-frame glasses pushed up on forehead',
  },

  // 6 Shop Costume Skins
  {
    id: 'skin_ducttape',
    group: 'shop',
    name: 'Duct-Tape Defender',
    visual: 'heroic goofy chibi tinkerer clad in shiny quilted silver duct-tape armor vest with crinkly tape shoulder pads, DIY silver duct-tape headband with folded cardboard crest, and big confident grin',
  },
  {
    id: 'skin_pirate',
    group: 'shop',
    name: 'Captain Tinkers',
    visual: 'plucky chibi backyard pirate wearing an oversized navy captain tricorne hat with a silly gold rubber-duck emblem, navy galley coat with shiny brass buttons, striped red-white shirt underneath, and a playful cardboard eyepatch',
  },
  {
    id: 'skin_knight',
    group: 'shop',
    name: 'Backyard Knight',
    visual: 'brave chibi toy-armor knight wearing a slightly dented shiny steel tin-can helmet with open visor showing expressive eyes, a tall bouncy red feather plume on top, and chunky riveted tin shoulder pauldrons with a piece of silver tape on the helmet',
  },
  {
    id: 'skin_ninja',
    group: 'shop',
    name: 'Sneaker Ninja',
    visual: 'nimble chibi backyard ninja wearing a dark indigo dojo stealth gi with a flowing crimson scarf, forehead steel-plate headband with a silly star doodle, dark ninja hood framing only fierce expressive cartoon eyes',
  },
  {
    id: 'skin_hazmat',
    group: 'shop',
    name: 'Cafeteria Hazmat',
    visual: 'enthusiastic chibi science tinkerer wearing a bright hazard-yellow heavy lab coat with black-and-yellow caution stripes on collar, chunky oversized glowing-cyan wraparound safety goggles over eyes, and puffy teal rubber lab gloves',
  },
  {
    id: 'skin_wizard',
    group: 'shop',
    name: 'Backyard Wizard',
    visual: 'whimsical chibi apprentice wizard wearing a tall floppy indigo wizard hat covered in painted gold stars and crooked brim, matching starry violet robe with golden trim and glowing cyan gem clasp at the collar',
  },

  // 5 Boss Trophy Skins (preserves all 6 Boss Trophies alongside aura_supernova_wings)
  {
    id: 'skin_principal',
    group: 'trophy',
    name: 'Detention Monarch',
    visual: 'smug victorious chibi hero wearing Principal Strict trophy gear: a slightly bent corrugated cardboard crown with gold marker stars, sharp navy-and-red school blazer with crimson tie, thick black horn-rimmed glasses, and a gleaming gold brass whistle on a lanyard',
  },
  {
    id: 'skin_chef',
    group: 'trophy',
    name: 'Flame Sous-Chef',
    visual: 'fiery cheerful chibi hero wearing Chef Sizzle trophy gear: a tall puffy pleated white chef toque hat with slightly toasted golden-flame tips, crisp double-breasted white chef jacket with red flame trim, and a bright crimson neckerchief',
  },
  {
    id: 'skin_dj',
    group: 'trophy',
    name: 'Neon Turntablist',
    visual: 'hype chibi hero wearing DJ Sparkles trophy gear: oversized glowing cyan-and-magenta arcade neon headphones around head, retro star-shaped sunglasses, and an iridescent purple-and-gold holographic bomber jacket',
  },
  {
    id: 'skin_tesla',
    group: 'trophy',
    name: 'Mad Coil Inventor',
    visual: 'electrified manic-happy chibi hero wearing Dr. Fizz trophy gear: a brass headband topped with twin miniature copper Tesla coils crackling with cyan electric sparks, crisp white mad-scientist lab coat, and glowing round cyan lab goggles',
  },
  {
    id: 'skin_monarch',
    group: 'trophy',
    name: 'Golden Duck Monarch',
    visual: 'regal hilarious chibi hero wearing Queen Butterscotch trophy gear: a gleaming jeweled royal golden crown topped with a tiny majestic rubber duck figurine, gilded gold-and-crimson royal armor tunic with fluffy white ermine collar',
  },
];

// ============================================================================
// 23 BATTLE VFX SPRITES (3 SHEETS OF 3x3)
// ============================================================================
export const VFX_SHEETS = [
  {
    id: 'vfx_sheet_01',
    file: 'vfx_sheet_01.jpg',
    grid: 3,
    kind: 'vfx',
    items: [
      { key: 'vfx_slash_arc',     size: [256, 256], desc: 'sweeping curved golden-yellow and crisp white comic sword/bat slash crescent arc motion trail facing right, sharp tapered tips, dark plum-black (#120D1D) ink accent lines and tiny flying spark chips' },
      { key: 'vfx_beam_stream',   size: [320, 160], desc: 'horizontal high-energy comic laser/plasma beam ribbon shooting cleanly left-to-right (wide horizontal aspect), glowing bright cyan-white core surrounded by crackling golden-cyan energy zigzags and crisp dark ink outline' },
      { key: 'vfx_proj_fire',     size: [256, 256], desc: 'chunky cartoon fireball comet flying right, vibrant yellow-white hot core, layered orange and crimson cel-shaded flames with trailing ember sparks and bold dark ink outline' },
      { key: 'vfx_proj_water',    size: [256, 256], desc: 'pressurized cartoon hydro-splash bolt flying right, glossy aqua-cyan and deep turquoise water teardrop wave with crisp white foam crests and tiny trailing water droplets' },
      { key: 'vfx_proj_electric', size: [256, 256], desc: 'crackling jagged cartoon lightning-bolt energy orb flying right, dazzling bright lemon-yellow and electric-blue spiky voltage arcs with crisp dark ink outline' },
      { key: 'vfx_proj_metal',    size: [256, 256], desc: 'spinning heavy cartoon steel gear-and-rivet projectile flying right, gleaming chrome-silver and gunmetal cel-shading with crisp white motion swoosh rings and tiny orange friction sparks' },
      { key: 'vfx_proj_wood',     size: [256, 256], desc: 'spinning cartoonish wooden plank-and-acorn dart projectile flying right, warm oak woodgrain with flying wood chips and two fluttering green leaf accents' },
      { key: 'vfx_proj_neutral',  size: [256, 256], desc: 'goofy high-speed cartoon comic star-puff projectile flying right, bold creamy-gold five-point star surrounded by punchy comic speed-streaks and dust puffs' },
      { key: 'vfx_drop_anvil',    size: [256, 256], desc: 'heavy classic cartoon iron blacksmith anvil plunging straight downward, bold gunmetal steel cel-shading with dramatic white vertical downward speed lines above it' },
    ],
  },
  {
    id: 'vfx_sheet_02',
    file: 'vfx_sheet_02.jpg',
    grid: 3,
    kind: 'vfx',
    items: [
      { key: 'vfx_hit_star',     size: [256, 256], desc: 'punchy jagged comic-book impact flash starburst, bright white center with vivid yellow and tangerine spiky rays and bold dark ink outline (NO text, NO letters)' },
      { key: 'vfx_crit_burst',   size: [256, 256], desc: 'massive dramatic supernova critical-hit comic explosion burst, layered gold, hot orange, and crimson jagged shockwave spikes with radiating white action lines and dark ink outline (NO text)' },
      { key: 'vfx_mut_fizzy',    size: [256, 256], desc: 'explosive fizzy soda-foam blast ring, frothy sparkling white-and-cyan soda bubbles erupting outward in a punchy circular cartoon splash' },
      { key: 'vfx_mut_slime',    size: [256, 256], desc: 'splattering toxic neon-green cartoon slime explosion, glossy lime-green gooey splash tendrils and popping slime bubbles with dark ink outline' },
      { key: 'vfx_mut_frost',    size: [256, 256], desc: 'shattering icy frostbite nova burst, razor-sharp faceted glacial cyan-white ice crystal shards and chunky cartoon snowflake burst radiating outward' },
      { key: 'vfx_mut_inferno',  size: [256, 256], desc: 'roaring cartoon inferno firestorm vortex explosion, swirling spiral of blazing yellow-orange-red comic flames and glowing hot embers' },
      { key: 'vfx_mut_volt',     size: [256, 256], desc: 'explosive high-voltage lightning storm burst, radial ring of jagged electric-yellow and sky-blue thunderbolts crackling from a bright white spark core' },
      { key: 'vfx_mut_void',     size: [256, 256], desc: 'swirling cartoon shadow-void rift explosion, deep midnight-violet spiral vortex rimmed with neon-magenta and glowing lavender arcane sparks' },
      { key: 'vfx_mut_disco',    size: [256, 256], desc: 'dazzling cartoon disco party lightburst, rainbow pink-gold-cyan prism beams and sparkling four-point mirror-ball glints exploding outward' },
    ],
  },
  {
    id: 'vfx_sheet_03',
    file: 'vfx_sheet_03.jpg',
    grid: 3,
    kind: 'vfx',
    items: [
      { key: 'vfx_mut_cosmic',    size: [256, 256], desc: 'radiant cosmic supernova galaxy blast, golden-yellow shooting stars, swirling purple-teal nebula ring, and sparkling starlight flares radiating outward' },
      { key: 'vfx_ice_block',     size: [256, 256], desc: 'faceted translucent-style cartoon ice cube prison block overlay, glossy sky-blue and pale-cyan beveled crystal faces with bright white diagonal shine streaks and tiny frost flakes (hollow-feeling crystal rim so a weapon behind it still reads)' },
      { key: 'vfx_goo_splat',     size: [256, 256], desc: 'sticky dripping hot-pink bubblegum goo splat overlay, glossy magenta-pink cartoon globules with stretching drips and shiny white highlight bubbles' },
      { key: 'vfx_stink_cloud',   size: [256, 256], desc: 'comical cartoon stink cloud puffs, wavy puffy lime-green and chartreuse fume swirls with tiny goofy floating stink squiggles and bold dark ink outline' },
      { key: 'vfx_shield_bubble', size: [256, 256], desc: 'protective cartoon energy dome shield ring, luminous glowing cyan-and-gold circular barrier halo with thick glossy specular crescent highlights and dark-teal outer rim' },
    ],
  },
];

function buildAvatarSheetPrompt(charDef) {
  return [
    `Generate ONE single 1:1 square 2048x2048 character pose sheet arranged in a clean 2x2 grid (Top-Left, Top-Right, Bottom-Left, Bottom-Right) showing the EXACT SAME chibi character in 3 distinct expressive battle poses plus 1 blank cell.`,
    ``,
    `ART STYLE — Saturday-Morning HD Chibi Cartoon (Strict Style Match):`,
    `Match the exact chibi proportions, head-to-shoulders bust framing, crisp dark plum-black (#161020) ink line weight, vibrant two-tone cel-shading, warm rosy cheeks, and glossy eye highlights of the attached reference character sheet (knight__knight_defeat__grandma__principal).`,
    `All 3 poses MUST depict the exact same character with 100% consistent face, hair, skin tone, outfit colors, and accessories!`,
    `Upper-body bust framing (head + shoulders + expressive raised cartoon hands/fists in pose, clean curved bust base at lower chest — NO legs, NO pedestal, NO weapon held in hands, facing slightly 3/4 to the right).`,
    ``,
    `CHARACTER DESIGN (${charDef.name}):`,
    charDef.visual + '.',
    ``,
    `CELL ASSIGNMENTS (2x2 GRID — STRICT POSITIONS):`,
    `- Top-Left (${charDef.id}_idle): IDLE pose — cheerful, confident, battle-ready chibi grin facing slightly right, determined sparkling eyes, shoulders squared ready for action.`,
    `- Top-Right (${charDef.id}_attack): ATTACK pose — fierce, hyped-up action battle-cry expression (wide shouting grin or focused brows, dynamic forward lean, fist pumped forward with tiny comic motion energy) facing right.`,
    `- Bottom-Left (${charDef.id}_hit): HIT / BONKED pose — hilarious Saturday-morning cartoon wincing/dizzy expression (squeezed-shut >< or swirly dizzy eyes, comical open grimace, tiny cartoon sweat drop or bump) recoiling slightly back.`,
    `- Bottom-Right: Leave 100% COMPLETELY BLANK flat solid #F6F3EC warm off-white! Nothing drawn in Bottom-Right.`,
    ``,
    `LAYOUT & TECHNICAL SPEC (STRICT):`,
    `- Aspect ratio: 1:1 square, clean 2x2 grid with generous wide empty #F6F3EC outer margins AND wide empty #F6F3EC center gutters so NO hair, hats, feathers, sweat drops, or hands ever touch or cross into another quadrant.`,
    `- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) background across the entire canvas.`,
    `- STRICTLY FORBIDDEN: NO grid lines, NO dividing lines, NO boxes, NO frames, NO circular badges, NO shadows on the background, NO weapons, NO text, NO letters, NO labels, NO numbers, NO comic sound words.`,
  ].join('\n');
}

function buildVfxSheetPrompt(sheetDef) {
  const labels = [
    'Row 1 Left', 'Row 1 Center', 'Row 1 Right',
    'Row 2 Left', 'Row 2 Center', 'Row 2 Right',
    'Row 3 Left', 'Row 3 Center', 'Row 3 Right',
  ];
  const lines = [
    `Generate ONE single 1:1 square 2048x2048 image containing EXACTLY ${sheetDef.items.length} completely separate floating 2D battle VFX sprites arranged cleanly in a 3x3 grid (Row 1 Left/Center/Right, Row 2 Left/Center/Right, Row 3 Left/Center/Right).`,
    ``,
    `ART STYLE — Saturday-Morning HD Cartoon Battle VFX (Bold Ink & Cel-Shaded):`,
    `High-craft 2D animated-comedy game visual effects matching the exact dark plum-black (#120D1D) comic ink weight, vibrant saturated cel-shading, and crisp glossy white highlights of the attached reference style sheet (Cuphead / Brawl Stars / modern Cartoon Network energy — crisp smooth cartoon art, NOT pixel art, NOT realistic photoreal smoke, NOT muddy airbrush blur).`,
    `Every VFX sprite must have bold, clean readable silhouettes that pop vividly against dark battle arenas.`,
    ``,
    `CELL ASSIGNMENTS (3x3 GRID — STRICT POSITIONS):`,
  ];
  for (let i = 0; i < 9; i++) {
    if (i < sheetDef.items.length) {
      const it = sheetDef.items[i];
      lines.push(`- ${labels[i]} (${it.key}): ${it.desc}.`);
    } else {
      lines.push(`- ${labels[i]}: Leave 100% COMPLETELY BLANK flat solid #F6F3EC warm off-white.`);
    }
  }
  lines.push(
    ``,
    `LAYOUT & TECHNICAL SPEC (STRICT):`,
    `- Aspect ratio: 1:1 square, clean 3x3 grid with generous wide empty #F6F3EC outer margins AND wide empty #F6F3EC gutters separating every row and column so NO sparks, rays, flames, droplets, or trails ever touch or cross into another cell!`,
    `- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) background across the entire canvas.`,
    `- STRICTLY FORBIDDEN: NO grid lines, NO dividing lines, NO boxes, NO frames, NO dark/black background boxes, NO ground shadows, NO characters or weapons, NO text, NO comic words ("POW", "ZAP", "BOOM", "CRIT"), NO letters, NO numbers, NO watermarks.`
  );
  return lines.join('\n');
}

export function buildAllSheetsPlan(pack = 'all', onlyList = null) {
  const plan = [];
  if (pack === 'all' || pack === 'avatars') {
    for (const ch of AVATAR_CHARACTERS) {
      plan.push({
        id: `avatar_${ch.id}`,
        file: `avatar_${ch.id}.jpg`,
        kind: 'avatar',
        grid: 2,
        anchorKind: 'avatar',
        keys: [`${ch.id}_idle`, `${ch.id}_attack`, `${ch.id}_hit`, 'skip'],
        sizes: {
          [`${ch.id}_idle`]: [320, 320],
          [`${ch.id}_attack`]: [320, 320],
          [`${ch.id}_hit`]: [320, 320],
        },
        prompt: buildAvatarSheetPrompt(ch),
        spriteCount: 3,
      });
    }
  }
  if (pack === 'all' || pack === 'vfx') {
    for (const vs of VFX_SHEETS) {
      const paddedKeys = vs.items.map((x) => x.key);
      while (paddedKeys.length < 9) paddedKeys.push('skip');
      const sizes = {};
      for (const it of vs.items) sizes[it.key] = it.size;
      plan.push({
        id: vs.id,
        file: vs.file,
        kind: 'vfx',
        grid: vs.grid,
        anchorKind: 'vfx',
        keys: paddedKeys,
        sizes,
        prompt: buildVfxSheetPrompt(vs),
        spriteCount: vs.items.length,
      });
    }
  }
  if (onlyList && onlyList.length > 0) {
    const onlySet = new Set(onlyList.map((s) => s.trim().toLowerCase()).filter(Boolean));
    return plan.filter((sh) => onlySet.has(sh.id.toLowerCase()) || onlySet.has(sh.file.toLowerCase()));
  }
  return plan;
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

function parseArgs(argv) {
  const opts = {
    mode: 'dry-run', // dry-run | sync | submit | poll | list-jobs
    pack: 'all',     // all | avatars | vfx
    only: null,
    imageSize: '2K',
    model: DEFAULT_MODEL,
    maxUsd: 1.50,
    wait: false,
    pollTarget: null,
    force: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') opts.mode = 'dry-run';
    else if (a === '--sync') opts.mode = 'sync';
    else if (a === '--submit') opts.mode = 'submit';
    else if (a === '--poll') { opts.mode = 'poll'; opts.pollTarget = argv[++i]; }
    else if (a === '--poll-latest') { opts.mode = 'poll'; opts.pollTarget = 'latest'; }
    else if (a === '--list-jobs') opts.mode = 'list-jobs';
    else if (a === '--pack') opts.pack = String(argv[++i] || 'all').toLowerCase();
    else if (a === '--only') opts.only = String(argv[++i] || '').split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--image-size') opts.imageSize = String(argv[++i] || '2K').toUpperCase();
    else if (a === '--model') opts.model = String(argv[++i] || DEFAULT_MODEL).trim();
    else if (a === '--max-usd') opts.maxUsd = Number(argv[++i]);
    else if (a === '--wait') opts.wait = true;
    else if (a === '--force') opts.force = true;
    else if (a === '--help' || a === '-h') {
      console.log([
        'Usage: node tools/gen_art_pack_api.mjs [mode] [options]',
        'Modes:',
        '  --dry-run            Preview sheets, sprite counts & estimated USD cost ($0 spent)',
        '  --sync               Generate sheets synchronously',
        '  --submit [--wait]    Submit 50%-off Gemini Batch API job',
        '  --poll <tag|latest>  Poll batch job and download completed sheets',
        '  --list-jobs          List saved batch jobs',
        'Options:',
        '  --pack all|avatars|vfx   Which pack to include (default: all)',
        '  --only <id1,id2,...>     Comma-separated sheet IDs for surgical regen',
        '  --image-size 1K|2K|4K    Resolution per sheet (default: 2K)',
        '  --max-usd N              Hard spend cap in USD (default: 1.50)',
        '  --force                  Regenerate sheets even if already on disk',
      ].join('\n'));
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  if (!['all', 'avatars', 'vfx'].includes(opts.pack)) throw new Error(`Invalid --pack: ${opts.pack}`);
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

async function getOrUploadAnchor(apiKey, anchorKind) {
  const filePath = anchorKind === 'avatar' ? AVATAR_STYLE_ANCHOR : VFX_STYLE_ANCHOR;
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing verified ${anchorKind} style anchor at ${filePath}`);
  }
  fs.mkdirSync(JOBS_DIR, { recursive: true });
  const now = Date.now();
  let cache = {};
  if (fs.existsSync(ANCHOR_CACHE_PATH)) {
    try { cache = JSON.parse(fs.readFileSync(ANCHOR_CACHE_PATH, 'utf8')); } catch { cache = {}; }
  }
  const cached = cache[anchorKind];
  if (cached && cached.uri && cached.uploadedAt && now - cached.uploadedAt < 36 * 3600 * 1000) {
    return cached;
  }
  console.log(`Uploading ${anchorKind} style anchor to Gemini Files API (48h TTL)...`);
  const uploaded = await uploadFileResumable(apiKey, filePath, 'image/jpeg', `swf-v62-${anchorKind}-anchor`);
  const record = {
    name: uploaded.name,
    uri: uploaded.uri,
    mimeType: uploaded.mimeType || 'image/jpeg',
    uploadedAt: now,
  };
  cache[anchorKind] = record;
  fs.writeFileSync(ANCHOR_CACHE_PATH, JSON.stringify(cache, null, 2) + '\n', 'utf8');
  console.log(`Style anchor (${anchorKind}) uploaded: ${record.name}`);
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

function updateManifest(entries) {
  fs.mkdirSync(SHEETS_DIR, { recursive: true });
  let manifestData = { sheets: [] };
  if (fs.existsSync(MANIFEST_PATH)) {
    try { manifestData = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')); } catch { manifestData = { sheets: [] }; }
  }
  const byFile = new Map((manifestData.sheets || []).map((s) => [s.file, s]));
  for (const ent of entries) {
    byFile.set(ent.file, {
      id: ent.id,
      file: ent.file,
      kind: ent.kind,
      grid: ent.grid,
      keys: ent.keys,
      sizes: ent.sizes,
    });
  }
  manifestData.sheets = Array.from(byFile.values()).sort((a, b) => a.file.localeCompare(b.file));
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifestData, null, 2) + '\n', 'utf8');
}

async function runSync(apiKey, sheetsPlan, opts) {
  fs.mkdirSync(SHEETS_DIR, { recursive: true });
  const anchors = {};
  const completed = [];
  for (let i = 0; i < sheetsPlan.length; i++) {
    const sh = sheetsPlan[i];
    const outPath = path.join(SHEETS_DIR, sh.file);
    if (!opts.force && fs.existsSync(outPath)) {
      console.log(`[SKIP] ${sh.file} already exists on disk.`);
      completed.push(sh);
      continue;
    }
    if (!anchors[sh.anchorKind]) {
      anchors[sh.anchorKind] = await getOrUploadAnchor(apiKey, sh.anchorKind);
    }
    console.log(`[SYNC ${i + 1}/${sheetsPlan.length}] Generating ${sh.file} (${sh.grid}x${sh.grid} @ ${opts.imageSize}, ${sh.spriteCount} sprites)...`);
    const reqBody = buildGenerateContentRequest(sh.prompt, anchors[sh.anchorKind], opts.imageSize);
    const res = await fetch(`${API_BASE}/v1beta/models/${opts.model}:generateContent`, {
      method: 'POST',
      headers: {
        'x-goog-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(reqBody),
    });
    if (!res.ok) throw new Error(`generateContent failed (${res.status}): ${await res.text()}`);
    const data = await res.json();
    const img = extractImageFromResponse(data);
    if (!img) throw new Error(`No image returned for ${sh.file}: ${JSON.stringify(data).slice(0, 400)}`);
    fs.writeFileSync(outPath, img.buffer);
    console.log(`  Saved ${sh.file} (${(img.buffer.length / 1024).toFixed(1)} KB, ${img.mimeType})`);
    completed.push(sh);
  }
  updateManifest(completed);
  console.log(`Done! Saved ${completed.length} sheet(s) & updated ${path.relative(ROOT, MANIFEST_PATH)}.`);
}

async function submitBatch(apiKey, sheetsPlan, opts, estUsd) {
  fs.mkdirSync(SHEETS_DIR, { recursive: true });
  fs.mkdirSync(JOBS_DIR, { recursive: true });
  const anchors = {};
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const jobTag = `artpack_${opts.pack}_${sheetsPlan.length}sh_${stamp}`;
  const jsonlPath = path.join(JOBS_DIR, `${jobTag}.jsonl`);

  const lines = [];
  for (const sh of sheetsPlan) {
    if (!anchors[sh.anchorKind]) {
      anchors[sh.anchorKind] = await getOrUploadAnchor(apiKey, sh.anchorKind);
    }
    const reqBody = buildGenerateContentRequest(sh.prompt, anchors[sh.anchorKind], opts.imageSize);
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
    pack: opts.pack,
    imageSize: opts.imageSize,
    estUsd: Number(estUsd.toFixed(4)),
    createdAt: new Date().toISOString(),
    state: jobResp.metadata?.state || 'JOB_STATE_PENDING',
    sheets: sheetsPlan.map((s) => ({
      id: s.id, file: s.file, kind: s.kind, grid: s.grid, keys: s.keys, sizes: s.sizes,
    })),
  };
  const metaPath = path.join(JOBS_DIR, `${jobTag}.meta.json`);
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n', 'utf8');
  console.log(`Saved job metadata: ${path.relative(ROOT, metaPath)}`);

  if (opts.wait) {
    await pollBatch(apiKey, jobTag, true);
  } else {
    console.log(`To check status and download results later, run:\n  node tools/gen_art_pack_api.mjs --poll ${jobTag}`);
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

  fs.mkdirSync(SHEETS_DIR, { recursive: true });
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

  updateManifest(succeededEntries);
  console.log(`Downloaded ${succeededEntries.length}/${meta.sheets.length} sheets (${failCount} failed). Updated ${path.relative(ROOT, MANIFEST_PATH)}.`);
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
    console.log(`${m.jobTag} | ${m.state} | ${m.sheets.length} sheets (${m.pack} @ ${m.imageSize}) | est $${m.estUsd} | ${m.batchName}`);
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

  let sheetsPlan = buildAllSheetsPlan(opts.pack, opts.only);
  if (!opts.force && opts.mode !== 'dry-run') {
    sheetsPlan = sheetsPlan.filter((sh) => !fs.existsSync(path.join(SHEETS_DIR, sh.file)));
  }

  if (sheetsPlan.length === 0) {
    console.log('All requested art pack sheets already exist on disk (use --force to regenerate).');
    return;
  }

  const avatarSheets = sheetsPlan.filter((s) => s.kind === 'avatar');
  const vfxSheets = sheetsPlan.filter((s) => s.kind === 'vfx');
  const avatarSprites = avatarSheets.reduce((acc, s) => acc + s.spriteCount, 0);
  const vfxSprites = vfxSheets.reduce((acc, s) => acc + s.spriteCount, 0);
  const totalSprites = avatarSprites + vfxSprites;

  const priceKey = opts.mode === 'sync' ? 'sync' : 'batch';
  const unitUsd = COST_PER_SHEET_USD[priceKey][opts.imageSize];
  const estUsd = sheetsPlan.length * unitUsd;

  console.log(`=== Gemini Sub-Plan C Art Pack Plan (${opts.mode.toUpperCase()}) ===`);
  console.log(`Model:          ${opts.model} (${opts.imageSize})`);
  console.log(`Pack:           ${opts.pack}`);
  console.log(`Avatar Sheets:  ${avatarSheets.length} (2x2 sheets -> ${avatarSprites} pose sprites: 6 starters + 6 shop skins + 5 boss trophy skins x 3 poses)`);
  console.log(`VFX Sheets:     ${vfxSheets.length} (3x3 sheets -> ${vfxSprites} battle VFX sprites)`);
  console.log(`Total Sheets:   ${sheetsPlan.length} (${totalSprites} sprites total)`);
  console.log(`Est. Cost:      $${estUsd.toFixed(3)} USD (~$${unitUsd.toFixed(3)}/sheet) | Cap: $${opts.maxUsd.toFixed(2)} USD`);
  for (const sh of sheetsPlan) {
    const activeKeys = sh.keys.filter((k) => k !== 'skip');
    console.log(`  - ${sh.file} (${sh.grid}x${sh.grid}, ${sh.kind}): ${activeKeys.join(', ')}`);
  }

  if (estUsd > opts.maxUsd) {
    throw new Error(`ABORTED: Estimated cost $${estUsd.toFixed(3)} exceeds --max-usd $${opts.maxUsd.toFixed(2)} cap!`);
  }

  if (opts.mode === 'dry-run') {
    console.log('[DRY RUN] $0 spent. Re-run with --submit --wait (50%-off Batch API) or --sync.');
    return;
  }

  const apiKey = getApiKey();
  if (opts.mode === 'sync') {
    await runSync(apiKey, sheetsPlan, opts);
  } else if (opts.mode === 'submit') {
    await submitBatch(apiKey, sheetsPlan, opts, estUsd);
  }
}

main().catch((err) => {
  console.error('ERROR:', err.message || err);
  process.exit(1);
});
