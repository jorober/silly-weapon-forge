// Supersampled HD Cartoon Vector-to-PNG/WebP Renderer + Contact Sheet QA + JS Packer
// Renders tools/art_catalog_ui.mjs & tools/art_catalog_items.mjs via Playwright Chromium
// Produces transparent anti-aliased cutouts, WebP assets, src/hd_ui.js, updates src/hd_items.js, and outputs QA contact sheets.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { UI_ICONS_SVG, MAIN_MENU_WORKSHOP_SVG } from './art_catalog_ui.mjs';
import { MISSING_ITEMS_SVG } from './art_catalog_items.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require(path.join(ROOT, 'playtest', 'node_modules', 'playwright'));
} catch {
  playwright = require('playwright');
}
const { chromium } = playwright;

const UI_CUTOUT_DIR = path.join(ROOT, 'assets', 'hd_ui_cutout');
const UI_WEBP_DIR = path.join(ROOT, 'assets', 'webp', 'ui');
const ITEM_CUTOUT_DIR = path.join(ROOT, 'assets', 'hd_items_cutout');
const ITEM_WEBP_DIR = path.join(ROOT, 'assets', 'webp', 'items');
const QA_UI_PATH = path.join(ROOT, 'assets', 'hd_ui_qa.png');
const QA_NEW_ITEMS_PATH = path.join(ROOT, 'assets', 'hd_items_new11_qa.png');

fs.mkdirSync(UI_CUTOUT_DIR, { recursive: true });
fs.mkdirSync(UI_WEBP_DIR, { recursive: true });
fs.mkdirSync(ITEM_CUTOUT_DIR, { recursive: true });
fs.mkdirSync(ITEM_WEBP_DIR, { recursive: true });

async function rasterizeSvg(page, svgMarkup, outW, outH, webpQuality = 0.88) {
  const b64Svg = Buffer.from(svgMarkup, 'utf8').toString('base64');
  const dataUri = 'data:image/svg+xml;base64,' + b64Svg;
  const res = await page.evaluate(async ({ src, w, h, q }) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    // 2x supersample then crisp high-quality bicubic downsample
    const ssW = w * 2;
    const ssH = h * 2;
    const c1 = document.createElement('canvas');
    c1.width = ssW;
    c1.height = ssH;
    const ctx1 = c1.getContext('2d');
    ctx1.imageSmoothingEnabled = true;
    ctx1.imageSmoothingQuality = 'high';
    ctx1.drawImage(img, 0, 0, ssW, ssH);

    const c2 = document.createElement('canvas');
    c2.width = w;
    c2.height = h;
    const ctx2 = c2.getContext('2d');
    ctx2.imageSmoothingEnabled = true;
    ctx2.imageSmoothingQuality = 'high';
    ctx2.drawImage(c1, 0, 0, w, h);

    return {
      png: c2.toDataURL('image/png'),
      webp: c2.toDataURL('image/webp', q)
    };
  }, { src: dataUri, w: outW, h: outH, q: webpQuality });

  return {
    pngBuf: Buffer.from(res.png.slice('data:image/png;base64,'.length), 'base64'),
    webpBuf: Buffer.from(res.webp.slice('data:image/webp;base64,'.length), 'base64')
  };
}

async function buildContactSheet(page, entries, title, outPath) {
  const cols = 4;
  const rows = Math.ceil(entries.length / cols);
  const cellW = 160;
  const cellH = 180;
  const pad = 12;
  const W = pad + cols * (cellW + pad);
  const H = 48 + pad + rows * (cellH + pad);

  const b64Items = entries.map(e => ({
    key: e.key,
    src: 'data:image/png;base64,' + e.pngBuf.toString('base64')
  }));

  const dataUrl = await page.evaluate(async ({ items, title, cols, cellW, cellH, pad, W, H }) => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1d1816';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffca3a';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(title, pad, 30);

    for (let i = 0; i < items.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = pad + col * (cellW + pad);
      const y = 48 + pad + row * (cellH + pad);

      ctx.fillStyle = '#292226';
      ctx.strokeStyle = '#564d5c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, y, cellW, cellH, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#18141a';
      ctx.beginPath();
      ctx.roundRect(x + 14, y + 10, 132, 132, 8);
      ctx.fill();

      const img = new Image();
      img.src = items[i].src;
      await img.decode();
      const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      let dw = 120, dh = 120;
      if (aspect < 1) dw = Math.round(120 * aspect);
      else if (aspect > 1) dh = Math.round(120 / aspect);
      ctx.drawImage(img, x + 14 + (132 - dw) / 2, y + 10 + (132 - dh) / 2, dw, dh);

      ctx.fillStyle = '#faf7f0';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(items[i].key, x + cellW / 2, y + 164);
      ctx.textAlign = 'left';
    }
    return c.toDataURL('image/png');
  }, { items: b64Items, title, cols, cellW, cellH, pad, W, H });

  fs.writeFileSync(outPath, Buffer.from(dataUrl.slice('data:image/png;base64,'.length), 'base64'));
}

function packJsFromPngDir(dir, constName, headerComment, outFile) {
  const files = fs.readdirSync(dir).filter(f => f.toLowerCase().endsWith('.png')).sort();
  const lines = files.map(f => {
    const key = path.basename(f, '.png');
    const b64 = fs.readFileSync(path.join(dir, f)).toString('base64');
    return `  "${key}": "data:image/png;base64,${b64}"`;
  });
  const js = `${headerComment}\nconst ${constName} = {\n${lines.join(',\n')}\n};\n`;
  fs.writeFileSync(outFile, js, 'utf8');
  return { count: files.length, kb: (Buffer.byteLength(js, 'utf8') / 1024).toFixed(1) };
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    // 1. Render all UI icons (Mutations, Gear, Dummies, Avatars) + Main Menu Workshop scene
    const uiEntries = [];
    let uiWebpBytes = 0;

    for (const [key, svg] of Object.entries(UI_ICONS_SVG)) {
      const size = key.startsWith('dummy_') ? 160 : 128;
      const { pngBuf, webpBuf } = await rasterizeSvg(page, svg, size, size, 0.88);
      fs.writeFileSync(path.join(UI_CUTOUT_DIR, `${key}.png`), pngBuf);
      fs.writeFileSync(path.join(UI_WEBP_DIR, `${key}.webp`), webpBuf);
      uiWebpBytes += webpBuf.length;
      uiEntries.push({ key, pngBuf });
    }

    // Main Menu Workshop illustrated backdrop (540x960 @ q=0.82 -> crisp retina mobile bg in ~30-45 KB WebP!)
    const sceneRes = await rasterizeSvg(page, MAIN_MENU_WORKSHOP_SVG, 540, 960, 0.82);
    fs.writeFileSync(path.join(UI_CUTOUT_DIR, 'scene_menu_workshop.png'), sceneRes.pngBuf);
    fs.writeFileSync(path.join(UI_WEBP_DIR, 'scene_menu_workshop.webp'), sceneRes.webpBuf);
    uiWebpBytes += sceneRes.webpBuf.length;
    uiEntries.push({ key: 'scene_menu_workshop', pngBuf: sceneRes.pngBuf });

    console.log(`[UI ART] Rendered ${uiEntries.length} HD UI assets (${(uiWebpBytes / 1024).toFixed(1)} KB total WebP; scene=${(sceneRes.webpBuf.length / 1024).toFixed(1)} KB)`);

    // 2. Render final 11 missing base items (112x112 matching pack_hd_items.ps1 spec!)
    const itemEntries = [];
    let itemWebpBytes = 0;
    for (const [key, svg] of Object.entries(MISSING_ITEMS_SVG)) {
      const { pngBuf, webpBuf } = await rasterizeSvg(page, svg, 112, 112, 0.88);
      fs.writeFileSync(path.join(ITEM_CUTOUT_DIR, `${key}.png`), pngBuf);
      fs.writeFileSync(path.join(ITEM_WEBP_DIR, `${key}.webp`), webpBuf);
      itemWebpBytes += webpBuf.length;
      itemEntries.push({ key, pngBuf });
    }
    console.log(`[ITEMS ART] Rendered ${itemEntries.length} missing HD base items (${(itemWebpBytes / 1024).toFixed(1)} KB WebP)`);

    // 3. Build QA Contact Sheets for immediate visual inspection
    await buildContactSheet(page, uiEntries, `HD CARTOON UI PACK (${uiEntries.length} ASSETS)`, QA_UI_PATH);
    await buildContactSheet(page, itemEntries, `FINAL 11 HD BASE ITEMS (111/111 COVERAGE)`, QA_NEW_ITEMS_PATH);
    console.log(`[QA] Wrote ${QA_UI_PATH} & ${QA_NEW_ITEMS_PATH}`);

    // 4. Pack src/hd_ui.js and refresh src/hd_items.js so verify.ps1 passes 111/111 cleanly
    const uiPack = packJsFromPngDir(
      UI_CUTOUT_DIR,
      'HD_UI_ART',
      '/* ============================================================================\n   SILLY WEAPON FORGE - HD CARTOON UI, MUTATION, GEAR, DUMMY & SCENE ART\n   Auto-generated by tools/render_hd_art.mjs\n   ============================================================================ */',
      path.join(ROOT, 'src', 'hd_ui.js')
    );
    const itemsPack = packJsFromPngDir(
      ITEM_CUTOUT_DIR,
      'HD_ITEM_ART',
      '/* ============================================================================\n   SILLY WEAPON FORGE - SATURDAY-MORNING HD CARTOON BASE ITEM ART (111/111)\n   Auto-generated by tools/pack_hd_items.ps1 + tools/render_hd_art.mjs\n   ============================================================================ */',
      path.join(ROOT, 'src', 'hd_items.js')
    );
    console.log(`[PACK] src/hd_ui.js: ${uiPack.count} entries (${uiPack.kb} KB PNG fallback) | src/hd_items.js: ${itemsPack.count} entries (${itemsPack.kb} KB PNG fallback)`);
  } finally {
    await browser.close();
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
