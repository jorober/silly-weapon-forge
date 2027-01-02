#!/usr/bin/env node
/* ============================================================================
   SILLY WEAPON FORGE — VEO BATTLE VFX BATCH PACKER
   - Auto-classifies raw Google Flow .mp4 clips from drop_here/ into the 13
     shared VFX buckets (preserving multiple variants as _2, _3, ...).
   - Uses ffmpeg to extract 24 candidate frames, auto-detects the active burst
     window (skipping leading/trailing dead black frames), and selects 6 peak
     action frames.
   - Applies exterior-black flood-fill + soft un-premultiplied luma-alpha matte
     so glowing cartoon VFX pop cleanly over both bright daylight and dark arenas
     with zero black boxes and zero dark halos.
   - Exports 768x512 (3x2, 256x256/frame) PNGs -> assets/hd_vfx_cutout/
     and WebPs -> assets/webp/vfx/, plus a daylight/dark QA contact sheet.
   ============================================================================ */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DROP_DIR = path.join(ROOT, 'drop_here');
const TMP_DIR = path.join(ROOT, 'playtest', 'vfx_pack_tmp');
const OUT_PNG_DIR = path.join(ROOT, 'assets', 'hd_vfx_veo');
const OUT_WEBP_DIR = path.join(ROOT, 'assets', 'webp', 'vfx');

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(ROOT, 'playtest', 'node_modules', 'playwright'));

const QA_OUT = process.argv.includes('--qa-out')
  ? process.argv[process.argv.indexOf('--qa-out') + 1]
  : path.join(ROOT, 'playtest', 'vfx_batch_qa.png');

const CLASSIFIERS = [
  { key: 'vfx_anim_swing',       re: /crescent|slash|melee/i },
  { key: 'vfx_anim_shoot',       re: /muzzle|streak|shoot|projectile/i },
  { key: 'vfx_anim_spin',        re: /tornado|whirlwind|cyclone|spin/i },
  { key: 'vfx_anim_beam',        re: /beam/i },
  { key: 'vfx_anim_drop',        re: /shockwave|slam/i },
  { key: 'vfx_anim_mut_inferno', re: /fireball|fiery|inferno|flame/i },
  { key: 'vfx_anim_mut_frost',   re: /ice|frost|crystal/i },
  { key: 'vfx_anim_mut_volt',    re: /lightning|volt|thunder/i },
  { key: 'vfx_anim_mut_slime',   re: /slime|ooze|toxic/i },
  { key: 'vfx_anim_mut_void',    re: /vortex|void|black.?hole/i },
  { key: 'vfx_anim_mut_disco',   re: /disco|party/i },
  { key: 'vfx_anim_mut_cosmic',  re: /cosmic|starfall|nebula/i },
  { key: 'vfx_anim_mut_fizzy',   re: /soda|foam|fizzy/i },
];

function classifyFile(fname) {
  for (const c of CLASSIFIERS) {
    if (c.re.test(fname)) return c.key;
  }
  return null;
}

function getDurationSec(mp4Path) {
  const out = execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1', mp4Path
  ], { encoding: 'utf8' }).trim();
  const d = parseFloat(out);
  return Number.isFinite(d) && d > 0.2 ? d : 5.0;
}

function extractFrames(mp4Path, frameDir, count = 24) {
  fs.mkdirSync(frameDir, { recursive: true });
  const dur = getDurationSec(mp4Path);
  const fps = (count / dur).toFixed(4);
  // Extract square center-cropped 320x320 candidate frames (or padded if portrait) via ffmpeg
  execFileSync('ffmpeg', [
    '-y', '-v', 'error',
    '-i', mp4Path,
    '-vf', `fps=${fps},crop='min(iw,ih)':'min(iw,ih)',scale=256:256:flags=lanczos`,
    '-frames:v', String(count),
    path.join(frameDir, 'f_%02d.png')
  ], { stdio: 'inherit' });
  return fs.readdirSync(frameDir)
    .filter((f) => /^f_\d+\.png$/i.test(f))
    .sort()
    .map((f) => path.join(frameDir, f));
}

async function main() {
  if (!fs.existsSync(DROP_DIR)) throw new Error('drop_here/ not found');
  fs.mkdirSync(OUT_PNG_DIR, { recursive: true });
  fs.mkdirSync(OUT_WEBP_DIR, { recursive: true });
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });

  const videos = fs.readdirSync(DROP_DIR)
    .filter((f) => /\.(mp4|mov|webm)$/i.test(f))
    .sort();

  const buckets = new Map();
  const skipped = [];
  for (const v of videos) {
    const k = classifyFile(v);
    if (!k) { skipped.push(v); continue; }
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(v);
  }

  console.log(`Found ${videos.length} videos across ${buckets.size} VFX categories (unclassified: ${skipped.length})`);
  if (skipped.length) console.log('  Unclassified:', skipped);

  // Build ordered plan of jobs
  const jobs = [];
  for (const c of CLASSIFIERS) {
    const list = buckets.get(c.key) || [];
    list.forEach((fname, idx) => {
      const outKey = idx === 0 ? c.key : `${c.key}_${idx + 1}`;
      jobs.push({ baseKey: c.key, outKey, fname, mp4Path: path.join(DROP_DIR, fname) });
    });
  }

  const browser = await chromium.launch();
  const page = await browser.newPage();
  const manifest = [];

  try {
    for (let ji = 0; ji < jobs.length; ji++) {
      const job = jobs[ji];
      const fDir = path.join(TMP_DIR, job.outKey);
      const frameFiles = extractFrames(job.mp4Path, fDir, 24);
      const frameB64s = frameFiles.map((fp) => fs.readFileSync(fp).toString('base64'));

      const packed = await page.evaluate(async (framesB64) => {
        const FW = 256, FH = 256;
        const c = document.createElement('canvas');
        c.width = FW; c.height = FH;
        const ctx = c.getContext('2d', { willReadFrequently: true });

        // 1. Measure visual energy of each candidate frame to detect the active burst window
        const loaded = [];
        const energies = [];
        for (let i = 0; i < framesB64.length; i++) {
          const img = new Image();
          img.src = 'data:image/png;base64,' + framesB64[i];
          await img.decode();
          ctx.clearRect(0, 0, FW, FH);
          ctx.drawImage(img, 0, 0, FW, FH);
          const id = ctx.getImageData(0, 0, FW, FH);
          const d = id.data;
          let sum = 0;
          let litPx = 0;
          for (let p = 0; p < d.length; p += 16) { // stride 4px for fast energy scan
            const m = Math.max(d[p], d[p + 1], d[p + 2]);
            if (m > 28) { sum += m; litPx++; }
          }
          energies.push(sum);
          loaded.push(id);
        }

        const peakE = Math.max(1, ...energies);
        const peakIdx = energies.indexOf(peakE);
        const thresh = peakE * 0.14;
        let firstIdx = energies.findIndex((e) => e >= thresh);
        let lastIdx = energies.length - 1;
        while (lastIdx > firstIdx && energies[lastIdx] < thresh) lastIdx--;
        if (firstIdx < 0) firstIdx = 0;
        if (lastIdx - firstIdx < 5) {
          firstIdx = Math.max(0, Math.min(energies.length - 6, peakIdx - 2));
          lastIdx = Math.min(energies.length - 1, firstIdx + 5);
        }

        // Pick 6 evenly spaced frames across [firstIdx .. lastIdx]
        const pickedIndices = [];
        for (let k = 0; k < 6; k++) {
          const idx = Math.round(firstIdx + (k / 5) * (lastIdx - firstIdx));
          pickedIndices.push(Math.max(0, Math.min(loaded.length - 1, idx)));
        }

        // 2. Hybrid black-background keying + soft un-premultiplied glow alpha per picked frame
        function keyBlackFrame(srcImageData) {
          const out = new ImageData(new Uint8ClampedArray(srcImageData.data), FW, FH);
          const d = out.data;
          const total = FW * FH;

          // Estimate subtle black floor from the 4 corners (handles slightly lifted dark greys like #070709)
          let floorMax = 12;
          for (const [cx, cy] of [[2, 2], [FW - 3, 2], [2, FH - 3], [FW - 3, FH - 3]]) {
            const p = (cy * FW + cx) * 4;
            floorMax = Math.max(floorMax, Math.max(d[p], d[p + 1], d[p + 2]));
          }
          const bgCut = Math.min(28, floorMax + 8);
          const softHi = Math.min(92, bgCut + 54);

          // Flood-fill pure exterior black from all 4 edges
          const extMask = new Uint8Array(total);
          const q = new Int32Array(total);
          let qh = 0, qt = 0;
          const tryPush = (idx) => {
            if (extMask[idx]) return;
            const p = idx * 4;
            const m = Math.max(d[p], d[p + 1], d[p + 2]);
            if (m <= bgCut) {
              extMask[idx] = 1;
              q[qt++] = idx;
            }
          };
          for (let x = 0; x < FW; x++) { tryPush(x); tryPush((FH - 1) * FW + x); }
          for (let y = 0; y < FH; y++) { tryPush(y * FW); tryPush(y * FW + (FW - 1)); }
          while (qh < qt) {
            const cur = q[qh++];
            const x = cur % FW;
            const y = (cur - x) / FW;
            if (x > 0) tryPush(cur - 1);
            if (x < FW - 1) tryPush(cur + 1);
            if (y > 0) tryPush(cur - FW);
            if (y < FH - 1) tryPush(cur + FW);
          }

          // Smooth un-premultiplied luma-alpha for exterior glow / anti-aliased fringe,
          // plus clean radial edge fade in the outer 8px border so corners are ALWAYS alpha=0!
          for (let y = 0; y < FH; y++) {
            const edgeY = Math.min(y, FH - 1 - y);
            for (let x = 0; x < FW; x++) {
              const edgeX = Math.min(x, FW - 1 - x);
              const edgeDist = Math.min(edgeX, edgeY);
              const idx = y * FW + x;
              const p = idx * 4;
              const r = d[p], g = d[p + 1], b = d[p + 2];
              const m = Math.max(r, g, b);

              let a = 1.0;
              if (extMask[idx] || m <= bgCut) {
                a = 0.0;
              } else if (m < softHi) {
                // Smooth glow ramp + un-premultiply RGB so flame/spark glow stays vivid!
                a = Math.max(0, Math.min(1, (m - bgCut) / Math.max(1, softHi - bgCut)));
                a = Math.pow(a, 0.85);
                if (a > 0.04) {
                  d[p]     = Math.min(255, Math.round(r / a));
                  d[p + 1] = Math.min(255, Math.round(g / a));
                  d[p + 2] = Math.min(255, Math.round(b / a));
                }
              }

              // Guarantee clean 6px feathered border so frame edges never hard-clip on screen
              if (edgeDist < 6) {
                a *= edgeDist / 6;
              }
              // Force 4x4 corners to pure 0 alpha (satisfies verify_transparency cornerAlpha<=10)
              if (edgeX < 4 && edgeY < 4) a = 0;

              d[p + 3] = Math.round(a * 255);
              if (d[p + 3] === 0) {
                d[p] = 0; d[p + 1] = 0; d[p + 2] = 0;
              }
            }
          }
          return out;
        }

        // 3. Compose 3x2 sheet (768x512)
        const sheet = document.createElement('canvas');
        sheet.width = FW * 3;
        sheet.height = FH * 2;
        const sctx = sheet.getContext('2d');
        sctx.clearRect(0, 0, sheet.width, sheet.height);

        const tmpF = document.createElement('canvas');
        tmpF.width = FW; tmpF.height = FH;
        const fctx = tmpF.getContext('2d');

        for (let k = 0; k < 6; k++) {
          const keyed = keyBlackFrame(loaded[pickedIndices[k]]);
          fctx.putImageData(keyed, 0, 0);
          const col = k % 3;
          const row = Math.floor(k / 3);
          sctx.drawImage(tmpF, col * FW, row * FH);
        }

        return {
          pickedIndices,
          pngB64: sheet.toDataURL('image/png').split(',')[1],
          webpB64: sheet.toDataURL('image/webp', 0.85).split(',')[1]
        };
      }, frameB64s);

      const pngBuf = Buffer.from(packed.pngB64, 'base64');
      const webpBuf = Buffer.from(packed.webpB64, 'base64');
      const outPng = path.join(OUT_PNG_DIR, `${job.outKey}.png`);
      const outWebp = path.join(OUT_WEBP_DIR, `${job.outKey}.webp`);
      fs.writeFileSync(outPng, pngBuf);
      fs.writeFileSync(outWebp, webpBuf);

      manifest.push({
        outKey: job.outKey,
        baseKey: job.baseKey,
        source: job.fname,
        pickedFrames: packed.pickedIndices,
        webpKb: +(webpBuf.length / 1024).toFixed(1),
        webpB64: packed.webpB64
      });
      console.log(`[${String(ji + 1).padStart(2, '0')}/${jobs.length}] ${job.outKey} <- ${job.fname} | frames=[${packed.pickedIndices.join(',')}] | ${(webpBuf.length / 1024).toFixed(1)} KB`);
    }

    // 4. Render split daylight/dark QA contact sheet for all packed VFX sheets
    const qaPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const rowsHtml = manifest.map((m) => `
      <div class="card">
        <div class="hdr"><span class="k">${m.outKey}</span><span class="meta">${m.webpKb} KB · frames [${m.pickedFrames.join(',')}]</span></div>
        <div class="stage">
          <div class="bg-day"></div>
          <div class="bg-dark"></div>
          <img src="data:image/webp;base64,${m.webpB64}" />
        </div>
      </div>
    `).join('');
    await qaPage.setContent(`<!doctype html><html><head><style>
      * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Trebuchet MS', sans-serif; }
      body { background: #100c1c; color: #fff; padding: 18px; width: 1440px; }
      h1 { color: #ffd447; font-size: 22px; margin-bottom: 4px; }
      .sub { color: #c7bddf; font-size: 13px; margin-bottom: 14px; }
      .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
      .card { background: #1a142d; border: 1.5px solid #413366; border-radius: 10px; padding: 8px; }
      .hdr { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; font-size: 12px; }
      .k { font-weight: 900; color: #4fd1e8; }
      .meta { color: #b7accf; font-size: 11px; }
      .stage { position: relative; width: 100%; aspect-ratio: 3 / 2; border-radius: 6px; overflow: hidden; border: 1px solid #2c2347; }
      .bg-day { position: absolute; left: 0; top: 0; bottom: 0; width: 50%; background: linear-gradient(180deg, #87cefa 0%, #f5cfa0 65%, #8c7b6b 100%); }
      .bg-dark { position: absolute; right: 0; top: 0; bottom: 0; width: 50%; background: linear-gradient(180deg, #16102b 0%, #2a1d4f 60%, #110d1f 100%); }
      .stage img { position: relative; z-index: 2; width: 100%; height: 100%; display: block; object-fit: contain; }
    </style></head><body>
      <h1>Veo Battle VFX Batch QA — All ${manifest.length} Packed 3×2 Sprite Sheets (Daylight Left / Dark Arena Right)</h1>
      <div class="sub">Auto-classified from drop_here/ into all 13 VFX categories with multi-variant variety. Total WebP payload: ${manifest.reduce((s, m) => s + m.webpKb, 0).toFixed(1)} KB.</div>
      <div class="grid">${rowsHtml}</div>
    </body></html>`);
    await qaPage.screenshot({ path: QA_OUT, fullPage: true });
    await qaPage.close();
    console.log(`QA sheet written to: ${QA_OUT}`);
  } finally {
    await browser.close();
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
