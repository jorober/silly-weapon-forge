import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  try {
    playwright = require(path.join(ROOT, 'playtest', 'node_modules', 'playwright'));
  } catch {
    playwright = require('C:\\Users\\Josh\\.gemini\\antigravity\\brain\\8e538e50-a76c-4b9d-b7a6-064e3f081bd2\\scratch\\pw\\node_modules\\playwright');
  }
}
const { chromium } = playwright;

const GROUPS = [
  { name: 'items',     src: path.join(ROOT, 'assets', 'hd_items_cutout'),     dst: path.join(ROOT, 'assets', 'webp', 'items') },
  { name: 'weapons',   src: path.join(ROOT, 'assets', 'hd_weapons_cutout'),   dst: path.join(ROOT, 'assets', 'webp', 'weapons') },
  { name: 'customers', src: path.join(ROOT, 'assets', 'hd_customers_cutout'), dst: path.join(ROOT, 'assets', 'webp', 'customers') },
  { name: 'ui',        src: path.join(ROOT, 'assets', 'hd_ui_cutout'),        dst: path.join(ROOT, 'assets', 'webp', 'ui') },
  { name: 'cutins',    src: path.join(ROOT, 'assets', 'hd_cutins_cutout'),    dst: path.join(ROOT, 'assets', 'webp', 'cutins') },
  { name: 'avatar',    src: path.join(ROOT, 'assets', 'hd_avatar_cutout'),    dst: path.join(ROOT, 'assets', 'webp', 'avatar') },
  { name: 'vfx',       src: path.join(ROOT, 'assets', 'hd_vfx_cutout'),       dst: path.join(ROOT, 'assets', 'webp', 'vfx') }
];

const QUALITY = 0.88;
const FORCE = process.argv.includes('--force');

async function main() {
  const plan = [];
  let grandPng = 0;
  let grandWebp = 0;
  let grandCount = 0;
  let grandQueued = 0;
  let grandPruned = 0;

  for (const g of GROUPS) {
    if (!fs.existsSync(g.src)) {
      console.log(`[SKIP] ${g.name}: missing ${g.src}`);
      continue;
    }
    fs.mkdirSync(g.dst, { recursive: true });
    const files = fs.readdirSync(g.src).filter(f => f.toLowerCase().endsWith('.png')).sort();
    const validWebpNames = new Set(files.map(f => f.replace(/\.png$/i, '.webp')));

    let pruned = 0;
    for (const wf of fs.readdirSync(g.dst)) {
      if (wf.toLowerCase().endsWith('.webp') && !validWebpNames.has(wf)) {
        fs.unlinkSync(path.join(g.dst, wf));
        pruned++;
      }
    }
    grandPruned += pruned;

    const todo = [];
    let pngBytes = 0;
    let existingWebpBytes = 0;
    for (const file of files) {
      const inPath = path.join(g.src, file);
      const outPath = path.join(g.dst, file.replace(/\.png$/i, '.webp'));
      const pngStat = fs.statSync(inPath);
      pngBytes += pngStat.size;
      let needsEncode = FORCE;
      if (!needsEncode) {
        if (!fs.existsSync(outPath)) {
          needsEncode = true;
        } else {
          const webpStat = fs.statSync(outPath);
          if (pngStat.mtimeMs > webpStat.mtimeMs) {
            needsEncode = true;
          } else {
            existingWebpBytes += webpStat.size;
          }
        }
      }
      if (needsEncode) {
        todo.push({ file, inPath, outPath });
      }
    }

    plan.push({ g, totalFiles: files.length, pngBytes, existingWebpBytes, todo, pruned });
    grandQueued += todo.length;
    grandCount += files.length;
  }

  let browser = null;
  let page = null;
  if (grandQueued > 0) {
    browser = await chromium.launch({ headless: true });
    page = await browser.newPage();
  }

  try {
    for (const entry of plan) {
      const { g, totalFiles, pngBytes, existingWebpBytes, todo, pruned } = entry;
      let newWebpBytes = 0;

      for (const item of todo) {
        const raw = fs.readFileSync(item.inPath);
        const b64In = 'data:image/png;base64,' + raw.toString('base64');

        const dataUrl = await page.evaluate(async ({ src, q }) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          const c = document.createElement('canvas');
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0);
          return c.toDataURL('image/webp', q);
        }, { src: b64In, q: QUALITY });

        if (!dataUrl.startsWith('data:image/webp;base64,')) {
          throw new Error(`Browser failed to encode WebP for ${item.file}`);
        }
        const outBuf = Buffer.from(dataUrl.slice('data:image/webp;base64,'.length), 'base64');
        let written = false;
        for (let attempt = 0; attempt < 5; attempt++) {
          try {
            fs.writeFileSync(item.outPath, outBuf);
            written = true;
            break;
          } catch (wErr) {
            if (attempt === 4) throw wErr;
            await new Promise(r => setTimeout(r, 80 * (attempt + 1)));
          }
        }
        if (written) newWebpBytes += outBuf.length;
      }

      const webpBytes = existingWebpBytes + newWebpBytes;
      grandPng += pngBytes;
      grandWebp += webpBytes;
      const saved = pngBytes > 0 ? Math.round((1 - webpBytes / pngBytes) * 100) : 0;
      console.log(`[WEBP] ${g.name}: ${totalFiles} total (${todo.length} encoded, ${pruned} pruned) | PNG ${(pngBytes / 1024).toFixed(1)} KB -> WebP ${(webpBytes / 1024).toFixed(1)} KB (${saved}% smaller)`);
    }
  } finally {
    if (browser) await browser.close();
  }

  const grandSaved = grandPng > 0 ? Math.round((1 - grandWebp / grandPng) * 100) : 0;
  console.log(`Done! ${grandCount} total WebP files (${grandQueued} newly encoded, ${grandPruned} pruned) | Total PNG ${(grandPng / 1024).toFixed(1)} KB -> WebP ${(grandWebp / 1024).toFixed(1)} KB (${grandSaved}% smaller)`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
