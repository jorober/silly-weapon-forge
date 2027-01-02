import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const require = createRequire(import.meta.url);
function loadPlaywright() {
  for (const c of ['playwright', path.join(ROOT, 'playtest', 'node_modules', 'playwright')]) {
    try { return require(c); } catch {}
  }
  throw new Error('Could not locate playwright.');
}

const OUT_DIR = path.join(ROOT, 'playtest', 'veo_pack_inputs');
const CANVAS_SIZE = 1024;
const PADDING_RATIO = 0.25;
const FEET_Y_RATIO = 0.78;
const CHROMA_GREEN = '#00FF00';

// Priority Starter Heroes (6) + Shop Skins (6) + Priority Gate Bosses & Rivals (all 20)
const SOURCES = [
  // 6 Starter Heroes
  ...['hero_01', 'hero_02', 'hero_03', 'hero_04', 'hero_05', 'hero_06'].map(id => ({
    id,
    src: path.join(ROOT, 'assets', 'webp', 'avatar', `${id}_idle.webp`),
    out: path.join(OUT_DIR, `${id}_green.png`)
  })),
  // 6 Shop Skins
  ...['skin_ducttape', 'skin_pirate', 'skin_knight', 'skin_ninja', 'skin_hazmat', 'skin_wizard'].map(id => ({
    id,
    src: path.join(ROOT, 'assets', 'webp', 'avatar', `${id}_idle.webp`),
    out: path.join(OUT_DIR, `${id}_green.png`)
  })),
  // Priority Gate Bosses & Rivals
  ...['principal', 'chef', 'dj', 'scientist', 'butterscotch', 'alien', 'coach', 'knight', 'clown', 'ninja', 'grandma', 'pirate', 'collector', 'swimmer', 'goop', 'hank', 'penny', 'ronnie', 'wobble', 'zeke'].map(id => ({
    id,
    src: path.join(ROOT, 'assets', 'webp', 'customers', `${id}.webp`),
    out: path.join(OUT_DIR, `rival_${id}_green.png`)
  }))
];

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const existing = SOURCES.filter(s => fs.existsSync(s.src));
  const missing = SOURCES.filter(s => !fs.existsSync(s.src));
  if (missing.length) {
    console.log('Skipped missing sources:', missing.map(m => m.id).join(', '));
  }

  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    let count = 0;
    for (const ch of existing) {
      const rawBuf = fs.readFileSync(ch.src);
      const dataUrlIn = `data:image/webp;base64,${rawBuf.toString('base64')}`;
      const pngDataUrl = await page.evaluate(
        async ({ srcUrl, canvasSize, paddingRatio, feetYRatio, chromaGreen }) => {
          const img = new Image();
          img.src = srcUrl;
          await img.decode();
          const sc = document.createElement('canvas');
          sc.width = img.naturalWidth;
          sc.height = img.naturalHeight;
          const sctx = sc.getContext('2d', { willReadFrequently: true });
          sctx.drawImage(img, 0, 0);
          const { data, width, height } = sctx.getImageData(0, 0, sc.width, sc.height);
          let minX = width, minY = height, maxX = -1, maxY = -1;
          for (let y = 0; y < height; y++) {
            const row = y * width * 4;
            for (let x = 0; x < width; x++) {
              if (data[row + x * 4 + 3] > 8) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }
          if (maxX < minX || maxY < minY) { minX = 0; minY = 0; maxX = width - 1; maxY = height - 1; }
          const trimW = maxX - minX + 1;
          const trimH = maxY - minY + 1;
          const maxBox = canvasSize * (1 - paddingRatio * 2);
          const scale = Math.min(maxBox / trimW, maxBox / trimH);
          const drawW = Math.round(trimW * scale);
          const drawH = Math.round(trimH * scale);
          const drawX = Math.round((canvasSize - drawW) / 2);
          const targetBottomY = Math.round(canvasSize * feetYRatio);
          const drawY = Math.max(Math.round(canvasSize * 0.12), targetBottomY - drawH);

          const out = document.createElement('canvas');
          out.width = canvasSize;
          out.height = canvasSize;
          const octx = out.getContext('2d');
          octx.fillStyle = chromaGreen;
          octx.fillRect(0, 0, canvasSize, canvasSize);
          octx.imageSmoothingEnabled = true;
          octx.imageSmoothingQuality = 'high';
          octx.drawImage(img, minX, minY, trimW, trimH, drawX, drawY, drawW, drawH);
          return out.toDataURL('image/png');
        },
        { srcUrl: dataUrlIn, canvasSize: CANVAS_SIZE, paddingRatio: PADDING_RATIO, feetYRatio: FEET_Y_RATIO, chromaGreen: CHROMA_GREEN }
      );
      const outBuf = Buffer.from(pngDataUrl.replace(/^data:image\/png;base64,/, ''), 'base64');
      fs.writeFileSync(ch.out, outBuf);
      count++;
    }
    console.log(`Prepped ${count} green-screen input PNGs in ${OUT_DIR}`);
  } finally {
    await browser.close();
  }
}

main().catch(e => { console.error(e); process.exit(1); });
