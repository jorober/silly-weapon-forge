#!/usr/bin/env node
// Silly Weapon Forge v6.4 - 5-Stage Dummy Destruction + VFX Sheet 04 Generator (Nano Banana 3 Interactions API)
// Zero external dependencies (Node built-in fetch). Uses v1beta/interactions with gemini-nano-banana-3.
// Usage:
//   node tools/gen_dummy_destruction_api.mjs --dry-run
//   node tools/gen_dummy_destruction_api.mjs [--only straw,tincan,vfx_sheet_04] [--force] [--model gemini-nano-banana-3]

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const DEFAULT_MODEL = 'gemini-nano-banana-3';
const SHEETS_DIR = path.join(ROOT, 'assets', 'hd_dummy_destruction_sheets');
const UI_CUT_DIR = path.join(ROOT, 'assets', 'hd_ui_cutout');
const VFX_CUT_DIR = path.join(ROOT, 'assets', 'hd_vfx_cutout');

const DUMMY_SPECS = [
  {
    id: 'straw',
    name: 'Straw Scarecrow',
    identity: 'classic burlap straw scarecrow training dummy with straw sunhat, stitched button eyes, red-and-green plaid neck bandana, burlap sack torso with straw stuffing and cross-shaped wooden stand base',
    scuffed: 'STAGE 1 SCUFFED (mild funny early damage — strictly LESS damaged than Image 2): straw hat slightly crooked with a small dent, one button eye slightly loose with a wide nervous startled look, a cute beige X-shaped band-aid slapped on its cheek, a tiny blue cartoon sweat drop, and just a couple stray straw wisps poking out of the shoulder seam while standing upright on its intact wooden cross stand',
    thread: 'STAGE 3 HANGING BY A THREAD (extreme comedic catastrophic damage — strictly MORE wrecked than Image 2): wooden stand post nearly snapped in half and leaning wildly sideways, one burlap arm completely dangling by a single stitch thread, straw hat shredded with a huge hole, head lolling sideways with frantic dizzy X_X eyes and tongue sticking out, big ripped belly spilling huge tufts of golden straw, held together by a single desperate strip of silver duct tape',
    obliterated: 'STAGE 4 OBLITERATED (completely smashed funny wreckage pile): jagged smoking splintered wooden stump in the center of the broken wooden cross stand, surrounded by a hilarious flat heap of loose golden straw, the squashed flattened straw hat, a single popped button eye, shredded red plaid bandana, and burlap scraps scattered on the ground',
  },
  {
    id: 'tincan',
    name: 'Tin Can Knight',
    identity: 'goofy silver corrugated tin-can knight dummy with bent spoon antenna on head, brass-rimmed round eyes, slotted visor grille, red-and-white bullseye painted on chest can, riveted tin armor arms, and wooden cross stand base',
    scuffed: 'STAGE 1 SCUFFED (mild funny early damage — strictly LESS damaged than Image 2): small cartoon dent on the forehead can, bent spoon antenna tilted slightly sideways, one rivet popping loose with a tiny metallic ping line, one cheek scuff and a small silver duct-tape patch over the bullseye edge, nervous squinting brass eyes, standing upright on its intact wooden cross stand',
    thread: 'STAGE 3 HANGING BY A THREAD (extreme comedic catastrophic damage — strictly MORE wrecked than Image 2): torso tin can crushed half-accordion-style and leaning crookedly on a splintered wooden post, tin lid head completely blown open on a hinge with coiled springs and loose bolts bursting out, one brass eye dangling on a tiny spring, one tin arm hanging upside down by a wire, cracked dented bullseye, comical puff of white steam',
    obliterated: 'STAGE 4 OBLITERATED (completely smashed funny wreckage pile): broken wooden cross stand stump buried under a hilarious crushed accordion-flat silver tin can pancake, the bent metal spoon sticking straight up like a tiny flag, scattered loose rivets, coiled metal springs, a popped tin can lid, and a dented mini shield',
  },
  {
    id: 'splash',
    name: 'Splash Barrel',
    identity: 'cute wooden water-barrel training dummy with riveted iron hoops, painted wavy blue water stripes, round cork nose plug, big dark cartoon eyes, bubbling blue water dome splashing on top, and wooden cross stand base',
    scuffed: 'STAGE 1 SCUFFED (mild funny early damage — strictly LESS damaged than Image 2): one tiny hairline crack in a wooden stave squirting a thin comical pinpoint water jet, cork nose slightly pushed askew, wide nervous cartoon eyes, a single strip of silver duct tape slapped over one side, water sloshing slightly higher on top, standing upright on its intact wooden cross stand',
    thread: 'STAGE 3 HANGING BY A THREAD (extreme comedic catastrophic damage — strictly MORE wrecked than Image 2): wooden barrel staves bulging wildly outward and splintered apart, barely held together by one twisted iron hoop and desperate crisscrossing duct tape, cork nose completely blown off with a huge pressurized water geyser blasting out of the front and sides, dizzy >< panicking eyes, wooden cross stand cracking and wobbling',
    obliterated: 'STAGE 4 OBLITERATED (completely smashed funny wreckage pile): shattered wooden cross stand surrounded by exploded wooden barrel staves splayed flat outward like a peeled banana around a big glossy sparkling cyan water puddle, the round cork floating happily on top, and bent broken iron barrel hoops',
  },
  {
    id: 'bbq',
    name: 'Backyard BBQ',
    identity: 'glossy bright-red round charcoal kettle barbecue grill dummy with top wood handle, mini chimney vent, two round silver dial eyes, slotted grille grin, glowing orange coal vents on lower bowl, side wood handles, three metal tripod legs, and wooden cross stand base',
    scuffed: 'STAGE 1 SCUFFED (mild funny early damage — strictly LESS damaged than Image 2): small cartoon dent on the glossy red lid, mini chimney puffing a surprised dark smoke ring, lid slightly askew by a crack showing a peek of glowing orange coals, one silver dial eye slightly crooked with a startled look, small soot smudge on the bowl, standing upright on straight tripod legs',
    thread: 'STAGE 3 HANGING BY A THREAD (extreme comedic catastrophic damage — strictly MORE wrecked than Image 2): red kettle lid blown almost completely off and hanging crooked by one bent lip, lower bowl cracked wide open glowing cherry-red hot with cartoon flames and glowing briquettes tumbling out, tripod legs wildly bent and bowed like wobbly spaghetti, panicking crooked dial eyes and billowing smoke cloud',
    obliterated: 'STAGE 4 OBLITERATED (completely smashed funny wreckage pile): the dented red kettle lid flipped upside down on the ground atop a smoking heap of glowing orange-and-black charcoal briquettes, three bent metal legs splayed out around the broken wooden cross stand, and a tiny floating ash puff',
  },
  {
    id: 'toasterbot',
    name: 'Toaster-Bot 5000',
    identity: 'retro shiny chrome boxy toaster robot dummy with golden brass trim base, glowing cyan pixelated LED eyes on dark screen, tiny red-tipped brass antenna on top, accordion-tube robot claw arms, and wooden cross stand base',
    scuffed: 'STAGE 1 SCUFFED (mild funny early damage — strictly LESS damaged than Image 2): small cartoon dent on the shiny chrome corner, red-tipped antenna bent slightly at a goofy angle, LED screen displaying wide startled pixel eyes (O_O) with a tiny glitch line, one light golden piece of toast peeking slightly out of the top slot, tiny blue static spark, standing upright on intact wooden stand',
    thread: 'STAGE 3 HANGING BY A THREAD (extreme comedic catastrophic damage — strictly MORE wrecked than Image 2): chrome chassis heavily crumpled and smoking with one side panel popping open showing tangled colorful wires, LED screen cracked with frantic glowing red/cyan X_X glitch eyes, two wildly burnt black charred slices of toast skyrocketing out of the top slots on stretched orange coils, one robot claw arm hanging limply by a wire, wooden post nearly snapped',
    obliterated: 'STAGE 4 OBLITERATED (completely smashed funny wreckage pile): smoking broken wooden stand stump covered in busted crumpled chrome toaster panels, popped brass feet, coiled copper springs, the detached cracked black screen still weakly glowing X_X, and two completely burnt black charred slices of toast sticking out of the rubble',
  },
  {
    id: 'goldtrophy',
    name: 'Solid Gold Trophy',
    identity: 'luxurious gleaming solid gold championship cup trophy dummy with ornate winged handles, beaded golden rim, sparkling highlights, jewel-studded gold stem base, green marble pedestal with gold plaque, and wooden cross stand base',
    scuffed: 'STAGE 1 SCUFFED (mild funny early damage — strictly LESS damaged than Image 2): one conspicuous cartoon hammer-dent on the shiny golden cup front, one small scratch across the gold nameplate plaque, a single tiny sparkle glint looking slightly dulled, one wing handle slightly bent inward, standing upright on intact green marble pedestal and wooden cross stand',
    thread: 'STAGE 3 HANGING BY A THREAD (extreme comedic catastrophic damage — strictly MORE wrecked than Image 2): luxury gold cup hilariously crumpled and bent sideways like a crushed soda can, one ornate winged handle completely snapped off and dangling, rim cracked and jagged, green marble pedestal split cleanly down the middle and tilting off the nearly-snapped wooden post, loose red and blue jewels popping out with comedic sweat/stress lines',
    obliterated: 'STAGE 4 OBLITERATED (completely smashed funny wreckage pile): shattered wooden cross stand stump buried under a comically flattened crumpled golden trophy pancake, cracked green marble chunks, the detached winged handle lying beside it, scattered loose red and blue gems, and tiny golden star sparkles',
  },
];

const VFX_SHEET_04 = {
  id: 'vfx_sheet_04',
  items: [
    { key: 'vfx_banana_peel',    desc: 'classic hilarious cartoon bright-yellow peeled banana skin splayed flat on the ground, glossy yellow curved peel flaps with dark brown tips and bold plum-black (#120D1D) ink outline' },
    { key: 'vfx_sonic_wave',     desc: 'punchy comic megaphone soundwave blast arcs shooting right, three bold concentric curved golden-yellow and electric-cyan cartoon shockwave crescents with crisp white highlight edges and dark ink outline' },
    { key: 'vfx_spring_coil',    desc: 'bouncy cartoon coiled steel spring popping upward, gleaming sky-cyan and chrome-silver spiral loops with crisp comic boing motion lines and dark ink outline' },
    { key: 'vfx_lightning_bolt', desc: 'tall vertical jagged cartoon thunderbolt lightning strike (vertical orientation top-to-bottom), dazzling electric-yellow and bright white core with cyan outer glow spikes and bold dark ink outline' },
    { key: 'vfx_smoke_puff',     desc: 'chunky stylized cartoon puff of grey-white comic smoke cloud, billowy overlapping rounded cloud lobes with warm cream highlights, cool slate-grey cel shadows, and bold dark ink outline' },
    { key: 'vfx_scorch_mark',    desc: 'comical charred cartoon explosion scorch smudge splat, jagged radial soot-black and dark charcoal blast star with glowing orange-amber tiny ember flecks and crisp dark ink edges' },
    { key: 'vfx_ink_splat',      desc: 'glossy cartoon royal-blue and midnight-indigo squid ink splatter blotch, chunky splattered ink droplets radiating outward with bright specular white shine dots and bold dark ink outline' },
    { key: 'vfx_drop_bomb',      desc: 'classic chunky round cartoon black iron bomb plunging downward, glossy gunmetal-charcoal sphere with bright white specular highlight, brass fuse cap, and a wildly fizzing bright yellow-orange star spark at the tip of its curved fuse' },
    { key: 'vfx_spark_burst',    desc: 'snappy cluster of jagged cartoon danger sparks and electric crackles, bright lemon-yellow, tangerine-orange, and hot-white spiky lightning chips bursting outward with bold dark ink outlines' },
  ],
};

function buildDummyPrompt(spec) {
  return [
    `Generate ONE single 1:1 square 2048x2048 Saturday-morning HD cartoon sprite sheet arranged in a clean 2x2 grid (Top-Left, Top-Right, Bottom-Left, Bottom-Right) showing 3 NEW progressive destruction stages of the EXACT SAME target dummy: ${spec.name}, plus 1 completely empty cell.`,
    ``,
    `STYLE & DESIGN CONTINUITY (CRITICAL):`,
    `- Image 1 is Stage 0 (PRISTINE intact dummy). Image 2 is Stage 2 (BATTERED mid-damage dummy).`,
    `- Match the EXACT character design, colors, materials, proportions, wooden cross stand base, crisp dark plum-black (#161020) ink line weight, and vibrant warm cel-shading of Images 1 & 2 100%!`,
    `- Keep the exact same front-facing/slight-3/4 view and framing scale as Images 1 & 2 so swapping sprites in-game looks like seamless hilarious cartoon destruction.`,
    `- Dummy identity: ${spec.identity}.`,
    ``,
    `CELL ASSIGNMENTS (STRICT 2x2 GRID):`,
    `- Top-Left (Stage 1 — SCUFFED): ${spec.scuffed}.`,
    `- Top-Right (Stage 3 — HANGING BY A THREAD): ${spec.thread}.`,
    `- Bottom-Left (Stage 4 — OBLITERATED): ${spec.obliterated}.`,
    `- Bottom-Right: Leave 100% COMPLETELY BLANK flat solid #F6F3EC warm off-white! Nothing drawn in Bottom-Right.`,
    ``,
    `LAYOUT & TECHNICAL SPEC (STRICT):`,
    `- Generous wide empty #F6F3EC outer margins AND wide empty #F6F3EC center horizontal and vertical gutters separating all 4 quadrants so NO smoke, splashes, toast, handles, or debris ever touch or cross into another cell.`,
    `- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) across the entire canvas.`,
    `- STRICTLY FORBIDDEN: no grid lines, no dividing lines, no boxes, no frames, no floor shadows on background, no text, no letters, no labels, no numbers, no comic sound words.`,
  ].join('\n');
}

function buildVfxPrompt(sheet) {
  const labels = [
    'Row 1 Left', 'Row 1 Center', 'Row 1 Right',
    'Row 2 Left', 'Row 2 Center', 'Row 2 Right',
    'Row 3 Left', 'Row 3 Center', 'Row 3 Right',
  ];
  const lines = [
    `Generate ONE single 1:1 square 2048x2048 Saturday-morning HD cartoon VFX sprite sheet containing EXACTLY 9 completely separate floating 2D game effect sprites arranged cleanly in a 3x3 grid.`,
    ``,
    `STYLE MATCH (CRITICAL):`,
    `- Match the exact dark plum-black (#120D1D) comic ink outline weight, saturated two-tone cel shading, and glossy white cartoon highlights of the attached reference VFX sprites (Image 1 & Image 2).`,
    `- Smooth crisp 2D cartoon game art (Cuphead / Brawl Stars energy — NOT pixel art, NOT photorealistic, NOT blurry airbrush). Every sprite must have a bold, clean silhouette that reads vividly over dark arenas.`,
    ``,
    `CELL ASSIGNMENTS (STRICT 3x3 GRID):`,
  ];
  for (let i = 0; i < sheet.items.length; i++) {
    lines.push(`- ${labels[i]} (${sheet.items[i].key}): ${sheet.items[i].desc}.`);
  }
  lines.push(
    ``,
    `LAYOUT & TECHNICAL SPEC (STRICT):`,
    `- Generous wide empty #F6F3EC outer margins AND wide empty #F6F3EC horizontal and vertical gutters separating all 9 cells so NO sparks, drips, or waves ever touch or cross into an adjacent cell.`,
    `- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) across the entire canvas.`,
    `- STRICTLY FORBIDDEN: no grid lines, no dividing lines, no boxes, no frames, no drop shadows on background, no text, no letters, no labels, no numbers, no comic words.`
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

  const jobs = DUMMY_SPECS.map((spec) => ({
    id: `dummy_${spec.id}_stages`,
    shortId: spec.id,
    outPath: path.join(SHEETS_DIR, `dummy_${spec.id}_stages.jpg`),
    refs: [
      path.join(UI_CUT_DIR, `dummy_${spec.id}.png`),
      path.join(UI_CUT_DIR, `dummy_${spec.id}_battered.png`),
    ],
    prompt: buildDummyPrompt(spec),
  }));

  jobs.push({
    id: 'vfx_sheet_04',
    shortId: 'vfx_sheet_04',
    outPath: path.join(SHEETS_DIR, 'vfx_sheet_04.jpg'),
    refs: [
      path.join(VFX_CUT_DIR, 'vfx_hit_star.png'),
      path.join(VFX_CUT_DIR, 'vfx_goo_splat.png'),
    ],
    prompt: buildVfxPrompt(VFX_SHEET_04),
  });

  let list = jobs;
  if (only) list = list.filter((j) => only.has(j.id) || only.has(j.shortId));
  if (!force) list = list.filter((j) => !fs.existsSync(j.outPath));

  console.log(`=== Dummy Destruction (5-Stage) + VFX Sheet 04 (${model}, 1:1 @ 2K) ===`);
  console.log(`Targets (${list.length}): ${list.map((j) => j.id).join(', ') || '(none)'}`);
  if (dryRun || list.length === 0) return;

  const apiKey = getApiKey();
  // Generate in batches of 4 to stay fast and within rate limits
  for (let i = 0; i < list.length; i += 4) {
    const chunk = list.slice(i, i + 4);
    console.log(`Generating chunk: ${chunk.map((j) => j.id).join(', ')}...`);
    await Promise.all(chunk.map(async (job) => {
      const img = await callInteractionsImage(apiKey, model, job.id, job.refs, job.prompt);
      fs.writeFileSync(job.outPath, img.buffer);
      console.log(`  [OK] ${job.id}.jpg (${(img.buffer.length / 1024).toFixed(1)} KB, ${img.mimeType})`);
    }));
  }
  console.log('Done! All requested sheets generated.');
}

main().catch((err) => {
  console.error('ERROR:', err.message || err);
  process.exit(1);
});
