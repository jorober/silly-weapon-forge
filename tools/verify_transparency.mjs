#!/usr/bin/env node
/* ============================================================================
   SILLY WEAPON FORGE - TRANSPARENCY & CUTOUT QA VERIFIER
   Uses Playwright Chromium <canvas> getImageData (zero native image deps) to
   audit all cutout PNGs + logo.webp and guard getWeaponSnapshotURL() source.
   ============================================================================ */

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
  { name: 'items', dir: path.join(ROOT, 'assets', 'hd_items_cutout'), ext: '.png', mime: 'image/png' },
  { name: 'weapons', dir: path.join(ROOT, 'assets', 'hd_weapons_cutout'), ext: '.png', mime: 'image/png' },
  { name: 'customers', dir: path.join(ROOT, 'assets', 'hd_customers_cutout'), ext: '.png', mime: 'image/png' },
  { name: 'ui', dir: path.join(ROOT, 'assets', 'hd_ui_cutout'), ext: '.png', mime: 'image/png' },
  { name: 'cutins', dir: path.join(ROOT, 'assets', 'hd_cutins_cutout'), ext: '.png', mime: 'image/png' },
  { name: 'avatar', dir: path.join(ROOT, 'assets', 'hd_avatar_cutout'), ext: '.png', mime: 'image/png' },
  { name: 'vfx', dir: path.join(ROOT, 'assets', 'hd_vfx_cutout'), ext: '.png', mime: 'image/png' }
];

const VFX_GLOW_RELAXED = new Set([
  'vfx_beam_stream.png',
  'vfx_shield_bubble.png',
  'vfx_stink_cloud.png',
  'vfx_ice_block.png'
]);

const LOGO_PATH = path.join(ROOT, 'assets', 'webp', 'bg', 'logo.webp');

function checkSourceGuards() {
  const failures = [];
  const fusionPath = path.join(ROOT, 'src', 'fusion_renderer.js');
  const fusionSrc = fs.readFileSync(fusionPath, 'utf8');
  const fnMatch = fusionSrc.match(/function\s+getWeaponSnapshotURL\s*\([^)]*\)\s*\{([\s\S]*?)\n\s{2}\}/);
  if (!fnMatch) {
    failures.push('SOURCE GUARD: Could not locate getWeaponSnapshotURL() in src/fusion_renderer.js');
  } else {
    const body = fnMatch[1];
    if (/#272c42|#1a1d2b|#131622/i.test(body)) {
      failures.push('SOURCE GUARD: Opaque dark baseGrad hex (#272c42/#1a1d2b/#131622) still present in getWeaponSnapshotURL()');
    }
    if (/\bbaseGrad\b/.test(body)) {
      failures.push('SOURCE GUARD: Opaque baseGrad reference still present in getWeaponSnapshotURL()');
    }
    if (/ctx\.fillRect\s*\(\s*0\s*,\s*0\s*,\s*dim\s*,\s*dim\s*\)/.test(body)) {
      failures.push('SOURCE GUARD: Full-canvas fillRect(0, 0, dim, dim) still present in getWeaponSnapshotURL()');
    }
    if (!/ctx\.clearRect\s*\(\s*0\s*,\s*0\s*,\s*dim\s*,\s*dim\s*\)/.test(body)) {
      failures.push('SOURCE GUARD: Expected ctx.clearRect(0, 0, dim, dim) in getWeaponSnapshotURL()');
    }
    if (!/glowGrad/.test(body) || !/rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)/.test(body)) {
      failures.push('SOURCE GUARD: Expected translucent radial glowGrad fading to rgba(0, 0, 0, 0) in getWeaponSnapshotURL()');
    }
  }

  // Ensure dead scene_menu_workshop asset is removed
  const deadPaths = [
    path.join(ROOT, 'assets', 'hd_ui_cutout', 'scene_menu_workshop.png'),
    path.join(ROOT, 'assets', 'webp', 'ui', 'scene_menu_workshop.webp')
  ];
  for (const dp of deadPaths) {
    if (fs.existsSync(dp)) {
      failures.push(`DEAD ASSET: ${path.relative(ROOT, dp)} should be deleted`);
    }
  }

  return failures;
}

async function auditImages(files) {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const failures = [];
  const counts = {};

  try {
    const BATCH = 24;
    for (let start = 0; start < files.length; start += BATCH) {
      const slice = files.slice(start, start + BATCH);
      const payload = slice.map(f => ({
        group: f.group,
        rel: f.rel,
        src: `data:${f.mime};base64,${fs.readFileSync(f.abs).toString('base64')}`
      }));

      const results = await page.evaluate(async (items) => {
        const out = [];
        for (const it of items) {
          const img = new Image();
          img.src = it.src;
          await img.decode();
          const w = img.naturalWidth;
          const h = img.naturalHeight;
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0);
          const d = ctx.getImageData(0, 0, w, h).data;

          // 1. Corner alpha <= 10
          const cornerAlphas = [
            d[3],
            d[(w - 1) * 4 + 3],
            d[((h - 1) * w) * 4 + 3],
            d[(w * h - 1) * 4 + 3]
          ];
          const maxCornerAlpha = Math.max(...cornerAlphas);

          // 2. Transparent area >= 10% & 3. Perimeter cream halo < 8%
          const totalPx = w * h;
          let transPx = 0;
          let semiPx = 0;
          let creamSemiPx = 0;
          for (let i = 0; i < totalPx; i++) {
            const p = i * 4;
            const r = d[p], g = d[p + 1], b = d[p + 2], a = d[p + 3];
            if (a <= 10) transPx++;
            if (a > 0 && a < 220) {
              semiPx++;
              const mx = Math.max(r, g, b);
              const mn = Math.min(r, g, b);
              if (r >= 224 && g >= 218 && b >= 200 && (r - b) <= 32 && (mx - mn) <= 35) {
                creamSemiPx++;
              }
            }
          }
          const transPct = (transPx / totalPx) * 100;
          const creamHaloPct = semiPx > 0 ? (creamSemiPx / semiPx) * 100 : 0;

          // 4. Enclosed #F6F3EC cream pockets <= 20 px
          // Narrow warm off-white band matching sheet #F6F3EC (246, 243, 236),
          // distinct from pure crisp #FFFFFF eyes/highlights, and enclosed by ink.
          const isTrans = new Uint8Array(totalPx);
          for (let i = 0; i < totalPx; i++) {
            if (d[i * 4 + 3] <= 20) isTrans[i] = 1;
          }
          const vis = new Uint8Array(totalPx);
          const q = new Int32Array(totalPx);
          const pockets = [];

          const inCreamBand = (r, g, b) => {
            const dist = Math.hypot(r - 246, g - 243, b - 236);
            return dist <= 6.5 && (r - b) >= 6 && (r - b) <= 16 && r >= g && g >= b;
          };

          for (let i = 0; i < totalPx; i++) {
            if (isTrans[i] || vis[i]) continue;
            const p = i * 4;
            if (!inCreamBand(d[p], d[p + 1], d[p + 2])) continue;

            let qh = 0, qt = 0;
            vis[i] = 1;
            q[qt++] = i;
            let touchesTrans = false;
            const bdr = new Set();

            while (qh < qt) {
              const cur = q[qh++];
              const cx = cur % w;
              const cy = (cur - cx) / w;
              const nb = [
                cx > 0 ? cur - 1 : -1,
                cx < w - 1 ? cur + 1 : -1,
                cy > 0 ? cur - w : -1,
                cy < h - 1 ? cur + w : -1
              ];
              for (const ni of nb) {
                if (ni < 0 || isTrans[ni]) {
                  touchesTrans = true;
                  continue;
                }
                if (!vis[ni]) {
                  const np = ni * 4;
                  if (inCreamBand(d[np], d[np + 1], d[np + 2])) {
                    vis[ni] = 1;
                    q[qt++] = ni;
                  } else {
                    bdr.add(ni);
                  }
                }
              }
            }

            if (qt > 20 && !touchesTrans && bdr.size > 0) {
              let nearInk = 0;
              for (const bi of bdr) {
                const bx = bi % w;
                const by = (bi - bx) / w;
                let hasInk = false;
                for (let oy = -1; oy <= 1 && !hasInk; oy++) {
                  for (let ox = -1; ox <= 1; ox++) {
                    const nx = bx + ox;
                    const ny = by + oy;
                    if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                    const bp = (ny * w + nx) * 4;
                    if (d[bp + 3] > 100 && (0.299 * d[bp] + 0.587 * d[bp + 1] + 0.114 * d[bp + 2]) < 120) {
                      hasInk = true;
                      break;
                    }
                  }
                }
                if (hasInk) nearInk++;
              }
              if ((nearInk / bdr.size) >= 0.82) {
                pockets.push(qt);
              }
            }
          }

          out.push({
            group: it.group,
            rel: it.rel,
            w,
            h,
            maxCornerAlpha,
            transPct: +transPct.toFixed(1),
            creamHaloPct: +creamHaloPct.toFixed(1),
            maxPocketPx: pockets.length ? Math.max(...pockets) : 0,
            pocketCount: pockets.length
          });
        }
        return out;
      }, payload);

      for (const r of results) {
        counts[r.group] = (counts[r.group] || 0) + 1;
        const errs = [];
        const baseName = path.basename(r.rel);
        const maxHalo = (r.group === 'vfx' && VFX_GLOW_RELAXED.has(baseName)) ? 25 : 8;
        if (r.maxCornerAlpha > 10) errs.push(`cornerAlpha=${r.maxCornerAlpha} (>10)`);
        if (r.transPct < 10) errs.push(`transArea=${r.transPct}% (<10%)`);
        if (r.creamHaloPct >= maxHalo) errs.push(`creamHalo=${r.creamHaloPct}% (>=${maxHalo}%)`);
        if (r.maxPocketPx > 20) errs.push(`enclosedCreamPocket=${r.maxPocketPx}px (>20px)`);
        if (r.group === 'customers' && (r.w !== 320 || r.h !== 320)) {
          errs.push(`dim=${r.w}x${r.h} (expected 320x320)`);
        }
        if (errs.length > 0) {
          failures.push(`${r.rel}: ${errs.join(', ')}`);
        }
      }
    }
  } finally {
    await browser.close();
  }

  return { counts, failures };
}

async function main() {
  const files = [];
  for (const g of GROUPS) {
    if (!fs.existsSync(g.dir)) {
      console.error(`[FAIL] Missing cutout directory: ${path.relative(ROOT, g.dir)}`);
      process.exit(1);
    }
    const entries = fs.readdirSync(g.dir).filter(f => f.toLowerCase().endsWith(g.ext)).sort();
    if (entries.length === 0) {
      console.error(`[FAIL] Empty cutout directory (${g.name}): ${path.relative(ROOT, g.dir)} contains 0 ${g.ext} files`);
      process.exit(1);
    }
    for (const f of entries) {
      const abs = path.join(g.dir, f);
      files.push({ group: g.name, rel: path.relative(ROOT, abs).replace(/\\/g, '/'), abs, mime: g.mime });
    }
  }

  if (!fs.existsSync(LOGO_PATH)) {
    console.error(`[FAIL] Missing logo: ${path.relative(ROOT, LOGO_PATH)}`);
    process.exit(1);
  }
  files.push({ group: 'bg', rel: 'assets/webp/bg/logo.webp', abs: LOGO_PATH, mime: 'image/webp' });

  const guardFailures = checkSourceGuards();
  const { counts, failures: imageFailures } = await auditImages(files);
  const allFailures = [...guardFailures, ...imageFailures];

  if (allFailures.length > 0) {
    console.error(`[TRANSPARENCY FAIL] ${allFailures.length} issue(s) found across ${files.length} assets:`);
    for (const msg of allFailures) console.error('  - ' + msg);
    process.exit(1);
  }

  const summaryParts = Object.entries(counts).map(([k, v]) => `${k}=${v}`);
  console.log(`[TRANSPARENCY PASS] ${files.length} assets verified (${summaryParts.join(', ')}) | corners<=10, trans>=10%, halo<8%, pockets<=20px, customers=320x320, getWeaponSnapshotURL clean`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
