#!/usr/bin/env node
/* ============================================================================
   SILLY WEAPON FORGE - SEAMLESS ANIMATED WEBP BACKGROUND & LOGO PIPELINE
   - Converts the 5 raw 9:16 GIFs into tightly compressed, seamlessly looping
     Animated WebPs + Frame-0 Static Poster WebPs in assets/webp/bg/.
   - Fixes AI GIF loop flaws:
       * arena.gif  -> 2D rigid (dx,dy,scale) camera stabilization + overlap fade
       * landing    -> 18-frame sign-phase-locked overlap fade (smoke rises!)
       * forge/dex  -> smoothstep overlap fade + fixes dex.gif 34.5s freeze bug
       * shop       -> symmetric pendulum ping-pong between lantern swing apexes
   - Cuts out, defringes, trims & optimizes assets/logo.jpeg -> assets/webp/bg/logo.webp
   Zero external binaries required (uses Playwright Chromium ImageDecoder + VP8).
   ============================================================================ */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'assets', 'webp', 'bg');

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

const QA_DIR = process.argv.includes('--qa-dir')
  ? process.argv[process.argv.indexOf('--qa-dir') + 1]
  : '';
const ONLY_KEY = process.argv.includes('--only')
  ? process.argv[process.argv.indexOf('--only') + 1]
  : '';

function pickAsset(...names) {
  for (const name of names) {
    const p = path.join(ROOT, 'assets', name);
    if (fs.existsSync(p)) return p;
  }
  return path.join(ROOT, 'assets', names[names.length - 1]);
}

const SCENES = [
  {
    key: 'landing',
    src: pickAsset('landing_video.mp4', 'landing page.gif'),
    mode: 'overlap',
    startSec: 0.0,
    baseStart: 0,
    loopLen: 68,
    overlap: 12,
    frameMs: 95,
    qBase: 0.72,
    qDelta: 0.40,
    diffThresh: 16,
    lockThresh: 32
  },
  {
    key: 'forge',
    src: pickAsset('forge_video1.mp4', 'forge_video.mp4', 'forge.gif'),
    mode: 'overlap',
    startSec: 1.0,
    baseStart: 0,
    loopLen: 21,
    overlap: 9,
    frameMs: 100,
    qBase: 0.86,
    qDelta: 0.82,
    diffThresh: 8,
    lockThresh: 18
  },
  {
    key: 'battle',
    src: pickAsset('arena_video.mp4', 'arena.gif'),
    mode: fs.existsSync(path.join(ROOT, 'assets', 'arena_video.mp4')) ? 'overlap' : 'stabilize_overlap',
    startSec: 1.0,
    baseStart: 0,
    loopLen: 21,
    overlap: 9,
    frameMs: 100,
    qBase: 0.84,
    qDelta: 0.80,
    diffThresh: 8,
    lockThresh: 18
  },
  {
    key: 'shop',
    src: pickAsset('shop_video.mp4', 'shop.gif'),
    mode: fs.existsSync(path.join(ROOT, 'assets', 'shop_video.mp4')) ? 'overlap' : 'pendulum',
    startSec: 1.0,
    baseStart: 0,
    loopLen: 21,
    overlap: 9,
    startIdx: 4,
    endIdx: 15,
    frameMs: 100,
    qBase: 0.84,
    qDelta: 0.80,
    diffThresh: 8,
    lockThresh: 18
  },
  {
    key: 'dex',
    src: pickAsset('dex_video.mp4', 'dex.gif'),
    mode: 'overlap',
    startSec: 1.0,
    baseStart: 0,
    loopLen: 21,
    overlap: 9,
    frameMs: 100,
    qBase: 0.84,
    qDelta: 0.80,
    diffThresh: 8,
    lockThresh: 18
  }
];

/* ---------- Spec-Compliant RIFF Animated WebP Muxer ---------- */
function extractWebpImageChunk(webpBuf) {
  if (webpBuf.toString('ascii', 0, 4) !== 'RIFF' || webpBuf.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error('Invalid single-frame WebP buffer');
  }
  let off = 12;
  let alphChunk = null;
  let imgChunk = null;
  while (off + 8 <= webpBuf.length) {
    const fourcc = webpBuf.toString('ascii', off, off + 4);
    const size = webpBuf.readUInt32LE(off + 4);
    const padded = size + (size & 1);
    const slice = webpBuf.subarray(off, off + 8 + padded);
    if (fourcc === 'ALPH') alphChunk = slice;
    if (fourcc === 'VP8 ' || fourcc === 'VP8L') imgChunk = slice;
    off += 8 + padded;
  }
  if (!imgChunk) throw new Error('No VP8/VP8L chunk found in WebP frame');
  return alphChunk ? Buffer.concat([alphChunk, imgChunk]) : imgChunk;
}

function writeU24LE(buf, val, off) {
  buf[off] = val & 0xff;
  buf[off + 1] = (val >> 8) & 0xff;
  buf[off + 2] = (val >> 16) & 0xff;
}

function muxAnimatedWebp(width, height, frames) {
  // frames: [{ x, y, w, h, durationMs, webpBuf }]
  const chunks = [];

  // VP8X chunk (flags: bit 1 = Animation = 0x02, opaque canvas)
  const vp8x = Buffer.alloc(18);
  vp8x.write('VP8X', 0, 'ascii');
  vp8x.writeUInt32LE(10, 4);
  vp8x[8] = 0x02; // Animation only (no alpha needed; opaque dirty-rect overwrite)
  writeU24LE(vp8x, width - 1, 12);
  writeU24LE(vp8x, height - 1, 15);
  chunks.push(vp8x);

  // ANIM chunk (BGRA black + loop count 0 = infinite)
  const anim = Buffer.alloc(14);
  anim.write('ANIM', 0, 'ascii');
  anim.writeUInt32LE(6, 4);
  anim[8] = 0x00; anim[9] = 0x00; anim[10] = 0x00; anim[11] = 0xff;
  anim.writeUInt16LE(0, 12);
  chunks.push(anim);

  // ANMF chunks
  for (const fr of frames) {
    const payload = extractWebpImageChunk(fr.webpBuf);
    const anmfSize = 16 + payload.length;
    const needsPad = (anmfSize & 1) === 1;
    const hdr = Buffer.alloc(24);
    hdr.write('ANMF', 0, 'ascii');
    hdr.writeUInt32LE(anmfSize, 4);
    writeU24LE(hdr, fr.x >> 1, 8);
    writeU24LE(hdr, fr.y >> 1, 11);
    writeU24LE(hdr, fr.w - 1, 14);
    writeU24LE(hdr, fr.h - 1, 17);
    writeU24LE(hdr, fr.durationMs, 20);
    // Byte 23: bit 0 = disposal (0 = keep canvas), bit 1 = blending (1 = overwrite rect, no alpha blend)
    hdr[23] = 0x02;
    chunks.push(hdr, payload);
    if (needsPad) chunks.push(Buffer.from([0x00]));
  }

  const body = Buffer.concat(chunks);
  const riff = Buffer.alloc(12);
  riff.write('RIFF', 0, 'ascii');
  riff.writeUInt32LE(4 + body.length, 4);
  riff.write('WEBP', 8, 'ascii');
  return Buffer.concat([riff, body]);
}

/* ---------- Logo Cutout & Defringe ---------- */
async function processLogo(page) {
  const logoSrc = path.join(ROOT, 'assets', 'logo.jpeg');
  if (!fs.existsSync(logoSrc)) {
    console.log('[SKIP] logo.jpeg not found');
    return null;
  }
  const b64 = fs.readFileSync(logoSrc).toString('base64');
  const out = await page.evaluate(async (b64Str) => {
    const img = new Image();
    img.src = 'data:image/jpeg;base64,' + b64Str;
    await img.decode();
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;

    // Sample corner cream background color
    let bgR = 0, bgG = 0, bgB = 0, cnt = 0;
    for (const [cx, cy] of [[4, 4], [w - 5, 4], [4, h - 5], [w - 5, h - 5]]) {
      const p = (cy * w + cx) * 4;
      bgR += d[p]; bgG += d[p + 1]; bgB += d[p + 2]; cnt++;
    }
    bgR /= cnt; bgG /= cnt; bgB /= cnt;

    function bgDist(p) {
      const dr = d[p] - bgR;
      const dg = d[p + 1] - bgG;
      const db = d[p + 2] - bgB;
      return Math.sqrt(dr * dr + dg * dg + db * db);
    }

    // 1. Flood-fill exterior background from all 4 borders
    const bgMask = new Uint8Array(w * h); // 1 = background
    const queue = new Int32Array(w * h);
    let qh = 0, qt = 0;
    const tryPush = (idx) => {
      if (bgMask[idx]) return;
      if (bgDist(idx * 4) < 34) {
        bgMask[idx] = 1;
        queue[qt++] = idx;
      }
    };
    for (let x = 0; x < w; x++) { tryPush(x); tryPush((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { tryPush(y * w); tryPush(y * w + (w - 1)); }
    while (qh < qt) {
      const idx = queue[qh++];
      const x = idx % w;
      const y = (idx - x) / w;
      if (x > 0) tryPush(idx - 1);
      if (x < w - 1) tryPush(idx + 1);
      if (y > 0) tryPush(idx - w);
      if (y < h - 1) tryPush(idx + w);
    }

    // 2. Detect enclosed cream pockets inside the crossed handles/ribbon/anvil
    //    Exclude the rubber chicken's white eyes region (top-left of anvil: x 0.30..0.41, y 0.20..0.28)
    const visited = new Uint8Array(w * h);
    const compBuf = new Int32Array(w * h);
    const eyeMinX = Math.floor(w * 0.31), eyeMaxX = Math.floor(w * 0.41);
    const eyeMinY = Math.floor(h * 0.20), eyeMaxY = Math.floor(h * 0.28);

    for (let i = 0; i < w * h; i++) {
      if (bgMask[i] || visited[i]) continue;
      if (bgDist(i * 4) >= 22) continue;
      let ch = 0, ct = 0;
      visited[i] = 1;
      compBuf[ct++] = i;
      let sumX = 0, sumY = 0, minDistSum = 0;
      while (ch < ct) {
        const cur = compBuf[ch++];
        const cx = cur % w;
        const cy = (cur - cx) / w;
        sumX += cx; sumY += cy;
        minDistSum += bgDist(cur * 4);
        const nb = [
          cx > 0 ? cur - 1 : -1,
          cx < w - 1 ? cur + 1 : -1,
          cy > 0 ? cur - w : -1,
          cy < h - 1 ? cur + w : -1
        ];
        for (const nIdx of nb) {
          if (nIdx >= 0 && !bgMask[nIdx] && !visited[nIdx] && bgDist(nIdx * 4) < 28) {
            visited[nIdx] = 1;
            compBuf[ct++] = nIdx;
          }
        }
      }
      const meanX = sumX / ct;
      const meanY = sumY / ct;
      const meanDist = minDistSum / ct;
      const inEyeBox = (meanX >= eyeMinX && meanX <= eyeMaxX && meanY >= eyeMinY && meanY <= eyeMaxY);
      // Enclosed cream pockets between handles/banner/anvil/letter counters are >= 25px and closely match bg cream
      if (!inEyeBox && ct >= 25 && meanDist < 16) {
        for (let k = 0; k < ct; k++) bgMask[compBuf[k]] = 1;
      }
    }

    // 3. Soft feathered alpha & cream color decontamination along boundary
    // Compute distance (0, 1, 2, 3 px) from background mask
    const distToBg = new Uint8Array(w * h);
    distToBg.fill(255);
    qh = 0; qt = 0;
    for (let i = 0; i < w * h; i++) {
      if (bgMask[i]) { distToBg[i] = 0; queue[qt++] = i; }
    }
    while (qh < qt) {
      const cur = queue[qh++];
      const cd = distToBg[cur];
      if (cd >= 4) continue;
      const cx = cur % w;
      const cy = (cur - cx) / w;
      const nb = [
        cx > 0 ? cur - 1 : -1,
        cx < w - 1 ? cur + 1 : -1,
        cy > 0 ? cur - w : -1,
        cy < h - 1 ? cur + w : -1
      ];
      for (const nIdx of nb) {
        if (nIdx >= 0 && distToBg[nIdx] > cd + 1) {
          distToBg[nIdx] = cd + 1;
          queue[qt++] = nIdx;
        }
      }
    }

    for (let i = 0; i < w * h; i++) {
      const p = i * 4;
      if (bgMask[i]) {
        d[p + 3] = 0;
        continue;
      }
      const db = distToBg[i];
      if (db <= 3) {
        const cd = bgDist(p);
        // Smooth matte ramp for anti-aliased edge pixels mixed with cream background
        if (cd < 130) {
          const a = Math.max(0, Math.min(1, (cd - 24) / 106));
          d[p + 3] = Math.round(a * 255);
          if (a > 0.05) {
            // Un-premultiply cream background so edges sit cleanly over dark starry sky!
            d[p]     = Math.max(0, Math.min(255, Math.round((d[p]     - (1 - a) * bgR) / a)));
            d[p + 1] = Math.max(0, Math.min(255, Math.round((d[p + 1] - (1 - a) * bgG) / a)));
            d[p + 2] = Math.max(0, Math.min(255, Math.round((d[p + 2] - (1 - a) * bgB) / a)));
          }
        }
      }
    }
    ctx.putImageData(id, 0, 0);

    // 4. Trim to tight alpha bounding box + small pad & scale to 680px crisp retina width
    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] > 20) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    const pad = 8;
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(w - 1, maxX + pad);
    maxY = Math.min(h - 1, maxY + pad);
    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;

    const targetW = 580;
    const targetH = Math.round(cropH * (targetW / cropW));
    const outC = document.createElement('canvas');
    outC.width = targetW;
    outC.height = targetH;
    const outCtx = outC.getContext('2d');
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = 'high';
    outCtx.drawImage(c, minX, minY, cropW, cropH, 0, 0, targetW, targetH);

    return {
      w: targetW,
      h: targetH,
      webpB64: outC.toDataURL('image/webp', 0.88).split(',')[1]
    };
  }, b64);

  const webpBuf = Buffer.from(out.webpB64, 'base64');
  const outPath = path.join(OUT_DIR, 'logo.webp');
  fs.writeFileSync(outPath, webpBuf);
  console.log(`[LOGO] logo.jpeg (${(fs.statSync(logoSrc).size / 1024).toFixed(1)} KB) -> logo.webp (${out.w}x${out.h}, ${(webpBuf.length / 1024).toFixed(1)} KB)`);
  return { outPath, w: out.w, h: out.h, size: webpBuf.length };
}

/* ---------- Clean Cream-BG Cutout & Defringe Helper (Anvil, Hammer, etc.) ---------- */
async function processCreamProp(page, srcName, outName, maxDim, quality = 0.88) {
  const srcPath = path.join(ROOT, 'assets', srcName);
  if (!fs.existsSync(srcPath)) {
    console.log(`[SKIP] ${srcName} not found`);
    return null;
  }
  const b64 = fs.readFileSync(srcPath).toString('base64');
  const out = await page.evaluate(async ({ b64Str, maxDim, quality }) => {
    const img = new Image();
    img.src = 'data:image/jpeg;base64,' + b64Str;
    await img.decode();
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;

    let bgR = 0, bgG = 0, bgB = 0, cnt = 0;
    for (const [cx, cy] of [[4, 4], [w - 5, 4], [4, h - 5], [w - 5, h - 5]]) {
      const p = (cy * w + cx) * 4;
      bgR += d[p]; bgG += d[p + 1]; bgB += d[p + 2]; cnt++;
    }
    bgR /= cnt; bgG /= cnt; bgB /= cnt;

    function bgDist(p) {
      const dr = d[p] - bgR, dg = d[p + 1] - bgG, db = d[p + 2] - bgB;
      return Math.sqrt(dr * dr + dg * dg + db * db);
    }

    const bgMask = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let qh = 0, qt = 0;
    const tryPush = (idx) => {
      if (bgMask[idx]) return;
      if (bgDist(idx * 4) < 34) {
        bgMask[idx] = 1;
        queue[qt++] = idx;
      }
    };
    for (let x = 0; x < w; x++) { tryPush(x); tryPush((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { tryPush(y * w); tryPush(y * w + (w - 1)); }
    while (qh < qt) {
      const idx = queue[qh++];
      const x = idx % w;
      const y = (idx - x) / w;
      if (x > 0) tryPush(idx - 1);
      if (x < w - 1) tryPush(idx + 1);
      if (y > 0) tryPush(idx - w);
      if (y < h - 1) tryPush(idx + w);
    }

    // Distance field for clean anti-aliased edge defringing
    const distToBg = new Uint8Array(w * h);
    distToBg.fill(255);
    qh = 0; qt = 0;
    for (let i = 0; i < w * h; i++) {
      if (bgMask[i]) { distToBg[i] = 0; queue[qt++] = i; }
    }
    while (qh < qt) {
      const cur = queue[qh++];
      const cd = distToBg[cur];
      if (cd >= 4) continue;
      const cx = cur % w, cy = (cur - cx) / w;
      const nb = [
        cx > 0 ? cur - 1 : -1,
        cx < w - 1 ? cur + 1 : -1,
        cy > 0 ? cur - w : -1,
        cy < h - 1 ? cur + w : -1
      ];
      for (const nIdx of nb) {
        if (nIdx >= 0 && distToBg[nIdx] > cd + 1) {
          distToBg[nIdx] = cd + 1;
          queue[qt++] = nIdx;
        }
      }
    }

    for (let i = 0; i < w * h; i++) {
      const p = i * 4;
      if (bgMask[i]) { d[p + 3] = 0; continue; }
      if (distToBg[i] <= 3) {
        const cd = bgDist(p);
        if (cd < 130) {
          const a = Math.max(0, Math.min(1, (cd - 24) / 106));
          d[p + 3] = Math.round(a * 255);
          if (a > 0.05) {
            d[p]     = Math.max(0, Math.min(255, Math.round((d[p]     - (1 - a) * bgR) / a)));
            d[p + 1] = Math.max(0, Math.min(255, Math.round((d[p + 1] - (1 - a) * bgG) / a)));
            d[p + 2] = Math.max(0, Math.min(255, Math.round((d[p + 2] - (1 - a) * bgB) / a)));
          }
        }
      }
    }
    ctx.putImageData(id, 0, 0);

    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] > 20) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    const pad = 6;
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(w - 1, maxX + pad);
    maxY = Math.min(h - 1, maxY + pad);
    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const scale = Math.min(1, maxDim / Math.max(cropW, cropH));
    const targetW = Math.max(1, Math.round(cropW * scale));
    const targetH = Math.max(1, Math.round(cropH * scale));

    const outC = document.createElement('canvas');
    outC.width = targetW; outC.height = targetH;
    const outCtx = outC.getContext('2d');
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = 'high';
    outCtx.drawImage(c, minX, minY, cropW, cropH, 0, 0, targetW, targetH);

    return { w: targetW, h: targetH, webpB64: outC.toDataURL('image/webp', quality).split(',')[1] };
  }, { b64Str: b64, maxDim, quality });

  const webpBuf = Buffer.from(out.webpB64, 'base64');
  const outPath = path.join(OUT_DIR, outName);
  fs.writeFileSync(outPath, webpBuf);
  console.log(`[PROP] ${srcName} (${(fs.statSync(srcPath).size / 1024).toFixed(1)} KB) -> ${outName} (${out.w}x${out.h}, ${(webpBuf.length / 1024).toFixed(1)} KB)`);
  return { outPath, w: out.w, h: out.h, size: webpBuf.length };
}

/* ---------- Per-Scene Seamless Loop & Dirty-Rect Encoding ---------- */
async function processScene(page, cfg) {
  const rawBuf = fs.readFileSync(cfg.src);
  const b64 = rawBuf.toString('base64');
  const isVideo = /\.(mp4|webm|mov)$/i.test(cfg.src);

  const result = await page.evaluate(async ({ b64Str, cfg, wantQa, isVideo }) => {
    const bin = Uint8Array.from(atob(b64Str), c => c.charCodeAt(0));
    const srcFrames = [];
    let w = 0, h = 0;
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d', { willReadFrequently: true });

    if (isVideo) {
      const mime = /\.webm$/i.test(cfg.src) ? 'video/webm' : 'video/mp4';
      const url = URL.createObjectURL(new Blob([bin], { type: mime }));
      const v = document.createElement('video');
      v.muted = true;
      v.playsInline = true;
      v.preload = 'auto';
      v.src = url;
      await new Promise((res, rej) => {
        v.onloadeddata = res;
        v.onerror = () => rej(new Error('Video load failed: ' + (v.error?.message || v.error?.code)));
      });
      const scale = cfg.targetW && v.videoWidth > cfg.targetW ? (cfg.targetW / v.videoWidth) : 1;
      w = Math.round(v.videoWidth * scale) & ~1;
      h = Math.round(v.videoHeight * scale) & ~1;
      c.width = w; c.height = h;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const stepSec = (cfg.frameMs || 100) / 1000;
      const startSec = Math.max(0, Math.min(cfg.startSec || 0, Math.max(0, v.duration - 0.5)));
      const needCount = (cfg.baseStart || 0) + (cfg.loopLen || 21) + (cfg.overlap || 9);
      const maxCount = Math.max(2, Math.floor((v.duration - startSec) / stepSec));
      const frameCount = Math.min(needCount, maxCount);

      for (let i = 0; i < frameCount; i++) {
        const t = Math.min(v.duration - 0.02, startSec + i * stepSec);
        await new Promise((res) => {
          const onSeeked = () => { v.removeEventListener('seeked', onSeeked); res(); };
          v.addEventListener('seeked', onSeeked);
          v.currentTime = t;
        });
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(v, 0, 0, w, h);
        srcFrames.push(new Uint8ClampedArray(ctx.getImageData(0, 0, w, h).data));
      }
      URL.revokeObjectURL(url);
    } else {
      const dec = new ImageDecoder({ data: bin, type: 'image/gif' });
      await dec.tracks.ready;
      const n = dec.tracks.selectedTrack.frameCount;
      for (let i = 0; i < n; i++) {
        const { image } = await dec.decode({ frameIndex: i });
        if (i === 0) { w = image.displayWidth; h = image.displayHeight; c.width = w; c.height = h; }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(image, 0, 0);
        srcFrames.push(new Uint8ClampedArray(ctx.getImageData(0, 0, w, h).data));
        image.close();
      }
      dec.close();
    }
    const n = srcFrames.length;

    function frameMae(a, b) {
      let s = 0;
      const tot = w * h;
      for (let p = 0; p < tot * 4; p += 4) {
        s += (Math.abs(a[p] - b[p]) + Math.abs(a[p + 1] - b[p + 1]) + Math.abs(a[p + 2] - b[p + 2])) / 3;
      }
      return s / tot;
    }

    const rawSeamMae = frameMae(srcFrames[n - 1], srcFrames[0]);

    // Optional 2D rigid (dx, dy, scale) camera stabilization against frame 0 (for arena.gif!)
    let workFrames = srcFrames;
    let stabLog = null;
    if (cfg.mode === 'stabilize_overlap') {
      // Sample rigid stone arch + floor + lower columns (mask out moving torches, pennants, sky, dummy)
      const pts = [];
      for (let y = 12; y < h - 12; y += 6) {
        for (let x = 12; x < w - 12; x += 6) {
          const inArchTop = (y < 110);
          const inFloor = (y > 495);
          const inLeftCol = (x < 42 && (y < 185 || y > 315));
          const inRightCol = (x > w - 42 && (y < 185 || y > 315));
          const inLowWall = (y > 420 && y < 495 && x < 200);
          if (inArchTop || inFloor || inLeftCol || inRightCol || inLowWall) {
            pts.push([x, y]);
          }
        }
      }

      const ref = srcFrames[0];
      const cx = w * 0.5, cy = h * 0.5;
      function sampleErr(fr, dx, dy, sc) {
        let sum = 0;
        for (let k = 0; k < pts.length; k++) {
          const rx = pts[k][0], ry = pts[k][1];
          const sx = (rx - cx) * sc + cx + dx;
          const sy = (ry - cy) * sc + cy + dy;
          const ix = sx | 0, iy = sy | 0;
          if (ix < 0 || ix >= w - 1 || iy < 0 || iy >= h - 1) { sum += 50; continue; }
          const fx = sx - ix, fy = sy - iy;
          const p00 = (iy * w + ix) * 4;
          const p10 = p00 + 4;
          const p01 = p00 + w * 4;
          const p11 = p01 + 4;
          const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
          const rr = fr[p00] * w00 + fr[p10] * w10 + fr[p01] * w01 + fr[p11] * w11;
          const rg = fr[p00 + 1] * w00 + fr[p10 + 1] * w10 + fr[p01 + 1] * w01 + fr[p11 + 1] * w11;
          const rb = fr[p00 + 2] * w00 + fr[p10 + 2] * w10 + fr[p01 + 2] * w01 + fr[p11 + 2] * w11;
          const rp = (ry * w + rx) * 4;
          sum += (Math.abs(rr - ref[rp]) + Math.abs(rg - ref[rp + 1]) + Math.abs(rb - ref[rp + 2]));
        }
        return sum / (pts.length * 3);
      }

      function warpFrame(fr, dx, dy, sc, overscan) {
        const out = new Uint8ClampedArray(w * h * 4);
        const effSc = sc / overscan;
        for (let y = 0; y < h; y++) {
          const ry = (y - cy) / overscan + cy;
          const sy = (ry - cy) * sc + cy + dy;
          const iy = Math.max(0, Math.min(h - 2, Math.floor(sy)));
          const fy = Math.max(0, Math.min(1, sy - iy));
          for (let x = 0; x < w; x++) {
            const rx = (x - cx) / overscan + cx;
            const sx = (rx - cx) * sc + cx + dx;
            const ix = Math.max(0, Math.min(w - 2, Math.floor(sx)));
            const fx = Math.max(0, Math.min(1, sx - ix));
            const p00 = (iy * w + ix) * 4;
            const p10 = p00 + 4;
            const p01 = p00 + w * 4;
            const p11 = p01 + 4;
            const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
            const dp = (y * w + x) * 4;
            out[dp]     = Math.round(fr[p00]     * w00 + fr[p10]     * w10 + fr[p01]     * w01 + fr[p11]     * w11);
            out[dp + 1] = Math.round(fr[p00 + 1] * w00 + fr[p10 + 1] * w10 + fr[p01 + 1] * w01 + fr[p11 + 1] * w11);
            out[dp + 2] = Math.round(fr[p00 + 2] * w00 + fr[p10 + 2] * w10 + fr[p01 + 2] * w01 + fr[p11 + 2] * w11);
            out[dp + 3] = 255;
          }
        }
        return out;
      }

      const params = [{ dx: 0, dy: 0, sc: 1.0 }];
      for (let i = 1; i < n; i++) {
        // Warm-start from previous frame's transform
        let best = { ...params[i - 1], err: 1e9 };
        best.err = sampleErr(srcFrames[i], best.dx, best.dy, best.sc);
        // Coarse-to-fine coordinate refinement
        for (const [stepD, stepS] of [[2.0, 0.010], [0.8, 0.004], [0.25, 0.0015], [0.1, 0.0005]]) {
          let improved = true;
          let iter = 0;
          while (improved && iter++ < 12) {
            improved = false;
            const cands = [
              [best.dx + stepD, best.dy, best.sc],
              [best.dx - stepD, best.dy, best.sc],
              [best.dx, best.dy + stepD, best.sc],
              [best.dx, best.dy - stepD, best.sc],
              [best.dx, best.dy, best.sc + stepS],
              [best.dx, best.dy, best.sc - stepS]
            ];
            for (const [cdx, cdy, csc] of cands) {
              const e = sampleErr(srcFrames[i], cdx, cdy, csc);
              if (e + 0.001 < best.err) {
                best = { dx: cdx, dy: cdy, sc: csc, err: e };
                improved = true;
              }
            }
          }
        }
        params.push(best);
      }

      // Compute safe overscan zoom so warped corners never hit frame edges
      let maxEdgeNeed = 1.0;
      for (const p of params) {
        const needX = (Math.abs(p.dx) + Math.abs(p.sc - 1) * cx) / cx;
        const needY = (Math.abs(p.dy) + Math.abs(p.sc - 1) * cy) / cy;
        maxEdgeNeed = Math.max(maxEdgeNeed, 1 + Math.max(needX, needY) + 0.008);
      }
      const overscan = Math.min(1.06, maxEdgeNeed);
      workFrames = params.map((p, i) => warpFrame(srcFrames[i], p.dx, p.dy, p.sc, overscan));
      const lastP = params[n - 1];
      stabLog = {
        lastDx: +lastP.dx.toFixed(2),
        lastDy: +lastP.dy.toFixed(2),
        lastScale: +lastP.sc.toFixed(4),
        overscan: +overscan.toFixed(4),
        seamAfterStab: +frameMae(workFrames[n - 1], workFrames[0]).toFixed(2)
      };
    }

    // Build seamless loop sequence
    const smoothstep = (t) => t * t * (3 - 2 * t);
    const loopFrames = [];

    if (cfg.mode === 'pendulum') {
      // Forward startIdx -> endIdx, then smooth reverse endIdx-1 -> startIdx+1
      for (let i = cfg.startIdx; i <= cfg.endIdx; i++) loopFrames.push(workFrames[i]);
      for (let i = cfg.endIdx - 1; i >= cfg.startIdx + 1; i--) loopFrames.push(workFrames[i]);
    } else {
      // Temporal overlap crossfade: frames [baseStart .. baseStart + loopLen - 1]
      // Blend tail [baseStart + loopLen .. baseStart + loopLen + overlap - 1] smoothly into head [baseStart .. baseStart + overlap - 1]
      const S = cfg.baseStart;
      const L = cfg.loopLen;
      const K = Math.min(cfg.overlap, n - (S + L));
      for (let i = 0; i < L; i++) {
        if (i < K) {
          // At i = 0, weight of tail is high (~0.90), transitioning smoothly to 0 by i = K-1
          // At i = L-1 -> wraps into i = 0 seamlessly!
          const t = smoothstep((i + 1) / (K + 1)); // t in (0, 1): weight of HEAD frame
          const headF = workFrames[S + i];
          const tailF = workFrames[S + L + i];
          const blended = new Uint8ClampedArray(w * h * 4);
          const inv = 1 - t;
          for (let p = 0; p < blended.length; p += 4) {
            blended[p]     = Math.round(tailF[p]     * inv + headF[p]     * t);
            blended[p + 1] = Math.round(tailF[p + 1] * inv + headF[p + 1] * t);
            blended[p + 2] = Math.round(tailF[p + 2] * inv + headF[p + 2] * t);
            blended[p + 3] = 255;
          }
          loopFrames.push(blended);
        } else {
          loopFrames.push(workFrames[S + i]);
        }
      }
    }

    const L = loopFrames.length;

    // Temporal static-pixel denoiser:
    // Eliminates 256-color GIF dither crawl on genuinely static walls/wood/sky
    // while keeping 100% of active flames, smoke, lanterns, sparks, and nearby glow!
    const pxCount = w * h;
    const rangeMap = new Uint8Array(pxCount);
    const meanRGB = new Uint8ClampedArray(pxCount * 3);
    for (let i = 0; i < pxCount; i++) {
      const p = i * 4;
      let rLo = 255, rHi = 0, gLo = 255, gHi = 0, bLo = 255, bHi = 0;
      let rSum = 0, gSum = 0, bSum = 0;
      for (let f = 0; f < L; f++) {
        const fr = loopFrames[f];
        const r = fr[p], g = fr[p + 1], b = fr[p + 2];
        if (r < rLo) rLo = r; if (r > rHi) rHi = r;
        if (g < gLo) gLo = g; if (g > gHi) gHi = g;
        if (b < bLo) bLo = b; if (b > bHi) bHi = b;
        rSum += r; gSum += g; bSum += b;
      }
      rangeMap[i] = Math.max(rHi - rLo, gHi - gLo, bHi - bLo);
      meanRGB[i * 3]     = Math.round(rSum / L);
      meanRGB[i * 3 + 1] = Math.round(gSum / L);
      meanRGB[i * 3 + 2] = Math.round(bSum / L);
    }

    // 3x3 neighborhood-filtered motion detection + 7x7 spatial dilation
    // Filters out isolated 1-pixel GIF dither specks while protecting all real motion + glow halos!
    const lockThresh = cfg.lockThresh || 20;
    const activeMask = new Uint8Array(pxCount);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const selfR = rangeMap[idx];
        if (selfR <= lockThresh) continue;
        // Require either strong motion (>36) or coherent 3x3 neighborhood motion (>lockThresh*0.75)
        let nbSum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const row = (y + dy) * w;
          nbSum += rangeMap[row + x - 1] + rangeMap[row + x] + rangeMap[row + x + 1];
        }
        if (selfR > 40 || nbSum / 9 > lockThresh * 0.75) {
          const y0 = Math.max(0, y - 4), y1 = Math.min(h - 1, y + 4);
          const x0 = Math.max(0, x - 4), x1 = Math.min(w - 1, x + 4);
          for (let yy = y0; yy <= y1; yy++) {
            const row = yy * w;
            for (let xx = x0; xx <= x1; xx++) activeMask[row + xx] = 1;
          }
        }
      }
    }

    // Clone frames & lock static background pixels to clean denoised temporal mean
    const cleanFrames = loopFrames.map(fr => {
      const out = new Uint8ClampedArray(fr);
      for (let i = 0; i < pxCount; i++) {
        if (!activeMask[i]) {
          const p = i * 4;
          out[p]     = meanRGB[i * 3];
          out[p + 1] = meanRGB[i * 3 + 1];
          out[p + 2] = meanRGB[i * 3 + 2];
        }
      }
      return out;
    });

    const loopSeamMae = frameMae(cleanFrames[L - 1], cleanFrames[0]);
    let stepSum = 0;
    for (let i = 0; i < L - 1; i++) stepSum += frameMae(cleanFrames[i], cleanFrames[i + 1]);
    const avgStepMae = stepSum / (L - 1);

    // Encode Frame 0 full canvas + Frames 1..L-1 dirty-rect deltas against actual decoded canvas
    const encodedFrames = [];
    const curCanvas = document.createElement('canvas');
    curCanvas.width = w; curCanvas.height = h;
    const curCtx = curCanvas.getContext('2d', { willReadFrequently: true });

    const subCanvas = document.createElement('canvas');
    const subCtx = subCanvas.getContext('2d');

    async function decodeWebpOnto(dataUrl, destCtx, dx, dy) {
      const im = new Image();
      im.src = dataUrl;
      await im.decode();
      destCtx.drawImage(im, dx, dy);
    }

    // Frame 0 (full keyframe + still poster)
    const id0 = curCtx.createImageData(w, h);
    id0.data.set(cleanFrames[0]);
    curCtx.putImageData(id0, 0, 0);
    const f0Url = curCanvas.toDataURL('image/webp', cfg.qBase);
    // Re-decode f0 onto curCanvas so subsequent dirty-rect diffs compare against actual VP8 output
    await decodeWebpOnto(f0Url, curCtx, 0, 0);
    let prevPixels = new Uint8ClampedArray(curCtx.getImageData(0, 0, w, h).data);

    encodedFrames.push({
      x: 0, y: 0, w, h, durationMs: cfg.frameMs,
      b64: f0Url.split(',')[1]
    });

    const thresh = cfg.diffThresh;
    let avgAreaPct = 100;
    let areaSum = 100;

    for (let i = 1; i < L; i++) {
      const target = cleanFrames[i];
      let minX = w, minY = h, maxX = -1, maxY = -1;
      for (let y = 0; y < h; y++) {
        const rowOff = y * w;
        for (let x = 0; x < w; x++) {
          if (!activeMask[rowOff + x]) continue;
          const p = (rowOff + x) * 4;
          const diff = Math.max(
            Math.abs(target[p] - prevPixels[p]),
            Math.abs(target[p + 1] - prevPixels[p + 1]),
            Math.abs(target[p + 2] - prevPixels[p + 2])
          );
          if (diff > thresh) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX < 0) {
        // Identical frame: extend previous frame duration!
        encodedFrames[encodedFrames.length - 1].durationMs += cfg.frameMs;
        continue;
      }

      // Pad by 4px and align x, y to EVEN coordinates (WebP ANMF spec requirement!)
      minX = Math.max(0, (minX - 4) & ~1);
      minY = Math.max(0, (minY - 4) & ~1);
      maxX = Math.min(w - 1, maxX + 4);
      maxY = Math.min(h - 1, maxY + 4);
      const rw = maxX - minX + 1;
      const rh = maxY - minY + 1;
      areaSum += (rw * rh * 100) / (w * h);

      subCanvas.width = rw;
      subCanvas.height = rh;
      const subId = subCtx.createImageData(rw, rh);
      for (let y = 0; y < rh; y++) {
        const srcRow = ((minY + y) * w + minX) * 4;
        subId.data.set(target.subarray(srcRow, srcRow + rw * 4), y * rw * 4);
      }
      subCtx.putImageData(subId, 0, 0);
      const subUrl = subCanvas.toDataURL('image/webp', cfg.qDelta);
      await decodeWebpOnto(subUrl, curCtx, minX, minY);
      prevPixels = new Uint8ClampedArray(curCtx.getImageData(0, 0, w, h).data);

      encodedFrames.push({
        x: minX, y: minY, w: rw, h: rh, durationMs: cfg.frameMs,
        b64: subUrl.split(',')[1]
      });
    }
    avgAreaPct = +(areaSum / L).toFixed(1);

    // Optional QA loop-seam strip: last-1 | last | 0 | 1 | 4x diff(last, 0)
    let qaStripB64 = '';
    if (wantQa) {
      const strip = document.createElement('canvas');
      strip.width = w * 5;
      strip.height = h;
      const sctx = strip.getContext('2d');
      const tmp = sctx.createImageData(w, h);
      const put = (arr, ox) => { tmp.data.set(arr); sctx.putImageData(tmp, ox, 0); };
      put(cleanFrames[L - 2], 0);
      put(cleanFrames[L - 1], w);
      put(cleanFrames[0], w * 2);
      put(cleanFrames[1], w * 3);
      const dImg = sctx.createImageData(w, h);
      for (let p = 0; p < w * h * 4; p += 4) {
        dImg.data[p]     = Math.min(255, Math.abs(cleanFrames[L - 1][p]     - cleanFrames[0][p])     * 4);
        dImg.data[p + 1] = Math.min(255, Math.abs(cleanFrames[L - 1][p + 1] - cleanFrames[0][p + 1]) * 4);
        dImg.data[p + 2] = Math.min(255, Math.abs(cleanFrames[L - 1][p + 2] - cleanFrames[0][p + 2]) * 4);
        dImg.data[p + 3] = 255;
      }
      sctx.putImageData(dImg, w * 4, 0);
      qaStripB64 = strip.toDataURL('image/png').split(',')[1];
    }

    return {
      w, h,
      srcCount: n,
      loopCount: L,
      rawSeamMae: +rawSeamMae.toFixed(2),
      loopSeamMae: +loopSeamMae.toFixed(2),
      avgStepMae: +avgStepMae.toFixed(2),
      avgAreaPct,
      stabLog,
      encodedFrames,
      qaStripB64
    };
  }, { b64Str: b64, cfg, wantQa: !!QA_DIR, isVideo });

  // Write static poster WebP (Frame 0)
  const stillBuf = Buffer.from(result.encodedFrames[0].b64, 'base64');
  const stillPath = path.join(OUT_DIR, `${cfg.key}_still.webp`);
  fs.writeFileSync(stillPath, stillBuf);

  // Mux Animated WebP
  const animBuf = muxAnimatedWebp(
    result.w,
    result.h,
    result.encodedFrames.map(fr => ({
      x: fr.x, y: fr.y, w: fr.w, h: fr.h,
      durationMs: fr.durationMs,
      webpBuf: Buffer.from(fr.b64, 'base64')
    }))
  );
  const animPath = path.join(OUT_DIR, `${cfg.key}_anim.webp`);
  fs.writeFileSync(animPath, animBuf);

  // Round-trip decode verification in Chromium ImageDecoder!
  const verify = await page.evaluate(async (animB64) => {
    const bin = Uint8Array.from(atob(animB64), c => c.charCodeAt(0));
    const dec = new ImageDecoder({ data: bin, type: 'image/webp' });
    await dec.tracks.ready;
    const tr = dec.tracks.selectedTrack;
    let totalDurMs = 0;
    for (let i = 0; i < tr.frameCount; i++) {
      const { image } = await dec.decode({ frameIndex: i });
      totalDurMs += Math.round((image.duration || 0) / 1000);
      image.close();
    }
    dec.close();
    return { frameCount: tr.frameCount, totalDurMs };
  }, animBuf.toString('base64'));

  if (QA_DIR && result.qaStripB64) {
    fs.mkdirSync(QA_DIR, { recursive: true });
    fs.writeFileSync(path.join(QA_DIR, `${cfg.key}_loop_qa.png`), Buffer.from(result.qaStripB64, 'base64'));
  }

  const rawKb = (rawBuf.length / 1024).toFixed(1);
  const animKb = (animBuf.length / 1024).toFixed(1);
  const stillKb = (stillBuf.length / 1024).toFixed(1);
  const pctSaved = Math.round((1 - animBuf.length / rawBuf.length) * 100);
  console.log(
    `[BG] ${cfg.key.padEnd(7)} | GIF ${rawKb} KB -> anim ${animKb} KB (-${pctSaved}%) + still ${stillKb} KB | ` +
    `${verify.frameCount}f (${(verify.totalDurMs / 1000).toFixed(1)}s) | ` +
    `seam MAE ${result.rawSeamMae} -> ${result.loopSeamMae} (step ${result.avgStepMae}) | dirtyArea ${result.avgAreaPct}%` +
    (result.stabLog ? ` | stab ${JSON.stringify(result.stabLog)}` : '')
  );

  return { key: cfg.key, rawBytes: rawBuf.length, animBytes: animBuf.length, stillBytes: stillBuf.length };
}

/* ---------- Per-Tier Static 16:9 Battle Backgrounds (bg_tier_01 .. bg_tier_20 -> 720x440 WebP) ---------- */
async function processTierBackgrounds(page) {
  const rawDir = path.join(ROOT, 'assets', 'hd_stages_raw');
  if (!fs.existsSync(rawDir)) {
    console.log('[TIERS] assets/hd_stages_raw/ not found — skipping tier background export');
    return 0;
  }
  const exts = ['.png', '.jpg', '.jpeg', '.webp'];
  let exported = 0;
  for (let t = 1; t <= 20; t++) {
    const key = `bg_tier_${String(t).padStart(2, '0')}`;
    let srcPath = '';
    for (const ext of exts) {
      const cand = path.join(rawDir, key + ext);
      if (fs.existsSync(cand)) { srcPath = cand; break; }
    }
    if (!srcPath) continue;
    const ext = path.extname(srcPath).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : 'image/jpeg');
    const b64 = fs.readFileSync(srcPath).toString('base64');
    const webpB64 = await page.evaluate(async ({ src, targetW, targetH, quality }) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = targetW;
      c.height = targetH;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const scale = Math.max(targetW / img.naturalWidth, targetH / img.naturalHeight);
      const sw = targetW / scale;
      const sh = targetH / scale;
      const sx = (img.naturalWidth - sw) / 2;
      const sy = (img.naturalHeight - sh) / 2;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
      return c.toDataURL('image/webp', quality).split(',')[1];
    }, { src: `data:${mime};base64,${b64}`, targetW: 720, targetH: 440, quality: 0.86 });
    const outPath = path.join(OUT_DIR, `${key}.webp`);
    const buf = Buffer.from(webpB64, 'base64');
    fs.writeFileSync(outPath, buf);
    console.log(`[TIER BG] ${path.basename(srcPath)} -> ${key}.webp (720x440, ${(buf.length / 1024).toFixed(1)} KB)`);
    exported++;
  }
  if (exported === 0) {
    console.log('[TIERS] No bg_tier_01..bg_tier_20 sources found in assets/hd_stages_raw/ yet.');
  }
  return exported;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.route('https://local.encode/**', r => r.fulfill({ body: '<!doctype html>', contentType: 'text/html' }));
  await page.goto('https://local.encode/');

  try {
    if (process.argv.includes('--tiers')) {
      await processTierBackgrounds(page);
      return;
    }
    const logoInfo = await processLogo(page);
    const anvilInfo = await processCreamProp(page, 'anvil.jpeg', 'anvil.webp', 360, 0.88);
    const hammerInfo = await processCreamProp(page, 'hammer.jpeg', 'hammer.webp', 320, 0.88);
    if (process.argv.includes('--props-only')) {
      return;
    }
    await processTierBackgrounds(page);
    let totRaw = 0, totAnim = 0, totStill = 0;
    const scenesToRun = ONLY_KEY ? SCENES.filter(s => s.key === ONLY_KEY) : SCENES;
    for (const cfg of scenesToRun) {
      const r = await processScene(page, cfg);
      totRaw += r.rawBytes;
      totAnim += r.animBytes;
      totStill += r.stillBytes;
    }

    // Optional QA composite: logo floated over landing_still starry sky
    if (QA_DIR && logoInfo) {
      const logoB64 = fs.readFileSync(logoInfo.outPath).toString('base64');
      const bgB64 = fs.readFileSync(path.join(OUT_DIR, 'landing_still.webp')).toString('base64');
      const compB64 = await page.evaluate(async ({ logoB64, bgB64 }) => {
        const bg = new Image(); bg.src = 'data:image/webp;base64,' + bgB64; await bg.decode();
        const lg = new Image(); lg.src = 'data:image/webp;base64,' + logoB64; await lg.decode();
        const c = document.createElement('canvas');
        c.width = 720; c.height = 1280;
        const ctx = c.getContext('2d');
        ctx.drawImage(bg, 0, 0, 720, 1280);
        const lw = 560;
        const lh = Math.round(lg.naturalHeight * (lw / lg.naturalWidth));
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = 22;
        ctx.shadowOffsetY = 8;
        ctx.drawImage(lg, Math.round((720 - lw) / 2), 44, lw, lh);
        ctx.restore();
        return c.toDataURL('image/png').split(',')[1];
      }, { logoB64, bgB64 });
      fs.writeFileSync(path.join(QA_DIR, 'logo_on_sky_qa.png'), Buffer.from(compB64, 'base64'));
    }

    const totalBg = totAnim + totStill + (logoInfo ? logoInfo.size : 0);
    console.log(
      `\nTOTAL: Raw GIFs ${(totRaw / 1024).toFixed(1)} KB -> ` +
      `Anim WebPs ${(totAnim / 1024).toFixed(1)} KB + Stills ${(totStill / 1024).toFixed(1)} KB + Logo ${logoInfo ? (logoInfo.size / 1024).toFixed(1) : 0} KB = ` +
      `${(totalBg / 1024).toFixed(1)} KB (-${Math.round((1 - totAnim / totRaw) * 100)}% vs raw GIFs)`
    );
  } finally {
    await browser.close();
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
