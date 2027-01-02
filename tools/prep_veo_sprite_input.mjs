import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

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

const PILOT_DIR = path.join(ROOT, 'playtest', 'veo_sprite_pilot');
const INPUTS_DIR = path.join(PILOT_DIR, 'inputs');
const RAW_DIR = path.join(PILOT_DIR, 'raw');
const OUT_DIR = path.join(PILOT_DIR, 'out');

const CANVAS_SIZE = 1024;
const PADDING_RATIO = 0.25; // ~25% padding on all sides => 50% max box
const FEET_Y_RATIO = 0.78;  // feet aligned at ~78% height
const CHROMA_GREEN = '#00FF00';

const CHARACTERS = [
  {
    id: 'coach',
    label: 'Coach',
    src: path.join(ROOT, 'assets', 'webp', 'customers', 'coach.webp'),
    out: path.join(INPUTS_DIR, 'coach_green.png')
  },
  {
    id: 'hero_01',
    label: 'Hero 01',
    src: path.join(ROOT, 'assets', 'webp', 'avatar', 'hero_01_idle.webp'),
    out: path.join(INPUTS_DIR, 'hero_01_green.png')
  }
];

const VEO_PROMPT =
  '2D Saturday-morning cartoon game sprite animation of this exact character on a completely flat, solid unlit #00FF00 green screen background. Static locked-off orthographic camera, zero camera movement, zero zoom, zero floor shadow, zero lighting gradients. The character performs one snappy arcade fighting-game attack: brief anticipation crouch, explosive forward strike lunge, brief impact hold, then quick recoil back to the starting idle stance. Bold dark-ink outlines, flat cel shading, crisp frame-by-frame limited animation style, preserve exact costume and proportions.';

async function main() {
  fs.mkdirSync(INPUTS_DIR, { recursive: true });
  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  for (const ch of CHARACTERS) {
    if (!fs.existsSync(ch.src)) {
      throw new Error(`Missing source cutout: ${ch.src}`);
    }
  }

  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    for (const ch of CHARACTERS) {
      const rawBuf = fs.readFileSync(ch.src);
      const ext = path.extname(ch.src).toLowerCase().replace('.', '') || 'webp';
      const mime = ext === 'png' ? 'image/png' : 'image/webp';
      const dataUrlIn = `data:${mime};base64,${rawBuf.toString('base64')}`;

      const result = await page.evaluate(
        async ({ srcUrl, canvasSize, paddingRatio, feetYRatio, chromaGreen }) => {
          const img = new Image();
          img.src = srcUrl;
          await img.decode();

          // Measure non-transparent bounding box
          const srcCanvas = document.createElement('canvas');
          srcCanvas.width = img.naturalWidth;
          srcCanvas.height = img.naturalHeight;
          const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
          srcCtx.drawImage(img, 0, 0);
          const { data, width, height } = srcCtx.getImageData(0, 0, widthOrZero(img.naturalWidth), widthOrZero(img.naturalHeight));

          function widthOrZero(n) {
            return n > 0 ? n : 1;
          }

          let minX = width;
          let minY = height;
          let maxX = -1;
          let maxY = -1;
          for (let y = 0; y < height; y++) {
            const row = y * width * 4;
            for (let x = 0; x < width; x++) {
              const a = data[row + x * 4 + 3];
              if (a > 8) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }

          if (maxX < minX || maxY < minY) {
            minX = 0;
            minY = 0;
            maxX = width - 1;
            maxY = height - 1;
          }

          const trimW = maxX - minX + 1;
          const trimH = maxY - minY + 1;

          // ~25% padding on all sides => 50% usable box, feet locked to ~78% height
          const maxBox = Math.round(canvasSize * (1 - paddingRatio * 2));
          const scale = Math.min(maxBox / trimW, maxBox / trimH);
          const drawW = Math.round(trimW * scale);
          const drawH = Math.round(trimH * scale);
          const feetY = Math.round(canvasSize * feetYRatio);
          const dx = Math.round((canvasSize - drawW) / 2);
          const dy = Math.max(0, feetY - drawH);

          const outCanvas = document.createElement('canvas');
          outCanvas.width = canvasSize;
          outCanvas.height = canvasSize;
          const outCtx = outCanvas.getContext('2d');
          outCtx.fillStyle = chromaGreen;
          outCtx.fillRect(0, 0, canvasSize, canvasSize);
          outCtx.imageSmoothingEnabled = true;
          outCtx.imageSmoothingQuality = 'high';
          outCtx.drawImage(srcCanvas, minX, minY, trimW, trimH, dx, dy, drawW, drawH);

          return {
            pngDataUrl: outCanvas.toDataURL('image/png'),
            srcSize: [width, height],
            trimBox: [minX, minY, trimW, trimH],
            drawRect: [dx, dy, drawW, drawH],
            feetY
          };
        },
        {
          srcUrl: dataUrlIn,
          canvasSize: CANVAS_SIZE,
          paddingRatio: PADDING_RATIO,
          feetYRatio: FEET_Y_RATIO,
          chromaGreen: CHROMA_GREEN
        }
      );

      const prefix = 'data:image/png;base64,';
      if (!result.pngDataUrl.startsWith(prefix)) {
        throw new Error(`Failed to encode PNG for ${ch.id}`);
      }
      const pngBuf = Buffer.from(result.pngDataUrl.slice(prefix.length), 'base64');
      fs.writeFileSync(ch.out, pngBuf);

      const [dx, dy, drawW, drawH] = result.drawRect;
      console.log(
        `[PREP] ${ch.id}: ${path.relative(ROOT, ch.out)} (${CANVAS_SIZE}x${CANVAS_SIZE}, ${(pngBuf.length / 1024).toFixed(1)} KB) | ` +
          `drawn ${drawW}x${drawH} at (${dx}, ${dy}), feetY=${result.feetY}`
      );
    }
  } finally {
    await browser.close();
  }

  // Generate prompts.txt
  const promptLines = [
    '# Veo Image-to-Video Sprite Pilot Prompts',
    '# Generated by tools/prep_veo_sprite_input.mjs',
    '#',
    '# Usage:',
    '#   1. Upload the corresponding *_green.png from inputs/ as the Veo first-frame reference.',
    '#   2. Paste the prompt below verbatim.',
    '#   3. Save the resulting MP4 into playtest/veo_sprite_pilot/raw/<id>_attack.mp4',
    '#   4. Pack with: node tools/pack_veo_sprite_strip.mjs --input playtest/veo_sprite_pilot/raw/<id>_attack.mp4 --frames 6 --start 0.2 --duration 1.2 --out <id>_attack',
    ''
  ];

  for (const ch of CHARACTERS) {
    promptLines.push(`=== ${ch.id} (${ch.label}) ===`);
    promptLines.push(`Input image: playtest/veo_sprite_pilot/inputs/${ch.id}_green.png`);
    promptLines.push('Prompt:');
    promptLines.push(VEO_PROMPT);
    promptLines.push('');
  }

  const promptsPath = path.join(PILOT_DIR, 'prompts.txt');
  fs.writeFileSync(promptsPath, promptLines.join('\n'), 'utf8');
  console.log(`[PREP] prompts: ${path.relative(ROOT, promptsPath)}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
