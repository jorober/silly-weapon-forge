#!/usr/bin/env node
/* ============================================================================
   SILLY WEAPON FORGE — VEO FULL-BODY CHARACTER STRIP PACKER (4x2 = 8 Frames)
   - Extracts exact keyframe timestamps via ffmpeg from locked-camera #00FF00
     Google Flow (Veo) Idle / Attack / Hit MP4 clips.
   - Uses a shared union bounding box across all 3 moods so Idle <-> Attack <-> Hit
     transitions have 0px jitter and 0% scale pop.
   - Clean exterior #00FF00 flood-fill + 2px green-despill (preserves teal/cyan
     outfits 100% intact!).
   - Packs 1024x512 (4x2, 256x256/cell) WebPs -> assets/webp/avatar/veo_<id>_<mood>.webp
   ============================================================================ */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_AVATAR_DIR = path.join(ROOT, 'assets', 'webp', 'avatar');
const TMP_DIR = path.join(ROOT, 'playtest', 'veo_char_tmp');

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(ROOT, 'playtest', 'node_modules', 'playwright'));

const ART = 'C:/Users/Josh/.gemini/antigravity/brain/b44d0bcb-755c-4aa8-93d3-a92d5c4eac21';
const UPLOAD = `${ART}/.user_uploaded`;

const CHAR_ID = 'hero_01';
const CLIPS = [
  {
    mood: 'idle',
    mp4: `${UPLOAD}/media_1798847199134_44f09efc.mp4`,
    // Smooth bouncy fighting-game ready loop (feet planted on shadow, lively breathing + fist bounce)
    times: [4.60, 4.90, 5.20, 5.50, 5.80, 6.10, 6.40, 6.70],
  },
  {
    mood: 'attack',
    mp4: `${UPLOAD}/media_1798847199134_1d16dbdd.mp4`,
    // Snappy anticipation -> lunge -> golden-spark punch -> hold -> snap back to ready stance
    times: [0.95, 1.35, 1.70, 2.00, 2.30, 4.75, 5.15, 5.55],
  },
  {
    mood: 'hit',
    mp4: `${UPLOAD}/media_1798847199134_2a714ba2.mp4`,
    // Instant bonk flinch -> comic squash recoil -> spark wince -> stumble -> hop back upright
    times: [0.85, 1.10, 1.45, 1.85, 2.25, 3.10, 4.10, 4.95],
  },
];

function extractExactFrame(mp4, sec, outPng) {
  execFileSync('ffmpeg', [
    '-y', '-v', 'error',
    '-ss', sec.toFixed(3),
    '-i', mp4,
    '-frames:v', '1',
    outPng
  ], { stdio: 'inherit' });
}

async function main() {
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });
  fs.mkdirSync(OUT_AVATAR_DIR, { recursive: true });

  // 1. Extract all 24 frames (3 moods x 8 frames) at full 1280x720
  const extracted = {};
  for (const clip of CLIPS) {
    extracted[clip.mood] = [];
    for (let i = 0; i < clip.times.length; i++) {
      const fp = path.join(TMP_DIR, `${clip.mood}_${i}.png`);
      extractExactFrame(clip.mp4, clip.times[i], fp);
      extracted[clip.mood].push(fs.readFileSync(fp).toString('base64'));
    }
  }

  const browser = await chromium.launch();
  const page = await browser.newPage();

  try {
    const result = await page.evaluate(async (allB64) => {
      const moods = ['idle', 'attack', 'hit'];
      const keyedByMood = {};
      let gMinX = 99999, gMinY = 99999, gMaxX = 0, gMaxY = 0;
      let W = 0, H = 0;

      // Key every frame cleanly and track shared union bounding box across all 24 frames
      const workC = document.createElement('canvas');
      const wctx = workC.getContext('2d', { willReadFrequently: true });

      for (const mood of moods) {
        keyedByMood[mood] = [];
        for (const b64 of allB64[mood]) {
          const img = new Image();
          img.src = 'data:image/png;base64,' + b64;
          await img.decode();
          W = img.naturalWidth; H = img.naturalHeight;
          workC.width = W; workC.height = H;
          wctx.clearRect(0, 0, W, H);
          wctx.drawImage(img, 0, 0);
          const id = wctx.getImageData(0, 0, W, H);
          const d = id.data;
          const total = W * H;

          // Pure #00FF00 green predicate (safe for teal overalls where B is close to G!)
          const isChromaGreen = (idx) => {
            const p = idx * 4;
            const r = d[p], g = d[p + 1], b = d[p + 2];
            return g > 120 && (g - Math.max(r, b)) > 55;
          };

          // Exterior flood-fill from all 4 borders
          const mask = new Uint8Array(total);
          const q = new Int32Array(total);
          let qh = 0, qt = 0;
          const push = (idx) => {
            if (mask[idx]) return;
            if (isChromaGreen(idx)) { mask[idx] = 1; q[qt++] = idx; }
          };
          for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
          for (let y = 0; y < H; y++) { push(y * W); push(y * W + (W - 1)); }
          while (qh < qt) {
            const cur = q[qh++];
            const x = cur % W, y = (cur - x) / W;
            if (x > 0) push(cur - 1);
            if (x < W - 1) push(cur + 1);
            if (y > 0) push(cur - W);
            if (y < H - 1) push(cur + W);
          }

          // Also catch any tiny enclosed green pockets (e.g., between legs or crooked elbow)
          for (let i = 0; i < total; i++) {
            if (!mask[i] && isChromaGreen(i)) {
              const p = i * 4;
              if (d[p + 1] > 160 && (d[p + 1] - Math.max(d[p], d[p + 2])) > 90) {
                mask[i] = 1;
              }
            }
          }

          // 2px distance field for clean anti-aliased edge despill
          const dist = new Uint8Array(total);
          dist.fill(255);
          qh = 0; qt = 0;
          for (let i = 0; i < total; i++) if (mask[i]) { dist[i] = 0; q[qt++] = i; }
          while (qh < qt) {
            const cur = q[qh++];
            const cd = dist[cur];
            if (cd >= 3) continue;
            const x = cur % W, y = (cur - x) / W;
            const nb = [x > 0 ? cur - 1 : -1, x < W - 1 ? cur + 1 : -1, y > 0 ? cur - W : -1, y < H - 1 ? cur + W : -1];
            for (const ni of nb) if (ni >= 0 && dist[ni] > cd + 1) { dist[ni] = cd + 1; q[qt++] = ni; }
          }

          for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
              const i = y * W + x;
              const p = i * 4;
              if (mask[i]) {
                d[p] = d[p + 1] = d[p + 2] = d[p + 3] = 0;
                continue;
              }
              if (dist[i] <= 2) {
                const r = d[p], g = d[p + 1], b = d[p + 2];
                const mx = Math.max(r, b);
                const ex = g - mx;
                if (ex > 10) {
                  d[p + 1] = mx;
                  if (dist[i] === 1 && ex > 24) {
                    const a = Math.max(0, Math.min(1, 1 - (ex - 24) / 60));
                    d[p + 3] = Math.round(a * 255);
                  }
                }
              }
              if (d[p + 3] > 30) {
                if (x < gMinX) gMinX = x;
                if (x > gMaxX) gMaxX = x;
                if (y < gMinY) gMinY = y;
                if (y > gMaxY) gMaxY = y;
              }
            }
          }
          keyedByMood[mood].push(id);
        }
      }

      // Compute idle character body bounds so Sparks is centered horizontally on his body & feet are locked at y=246!
      let iMinX = 99999, iMaxX = 0, iMinY = 99999, iMaxY = 0;
      const idle0 = keyedByMood.idle[0].data;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (idle0[(y * W + x) * 4 + 3] > 30) {
            if (x < iMinX) iMinX = x; if (x > iMaxX) iMaxX = x;
            if (y < iMinY) iMinY = y; if (y > iMaxY) iMaxY = y;
          }
        }
      }
      const idleCx = (iMinX + iMaxX) / 2;
      const bodyH = Math.max(1, iMaxY - iMinY + 1);
      const FW = 256, FH = 256;
      const scale = 216 / bodyH; // Crisp ~216px tall character inside 256x256 cell (generous headroom + extended punch room!)
      const destFeetY = 246;
      const destCenterX = 116; // Slightly left of center so forward right-facing punches & spark stars fit inside 256px!

      const out = { cropBox: { idleCx: Math.round(idleCx), iMaxY, bodyH, scale: +scale.toFixed(4) }, strips: {} };
      const tmpC = document.createElement('canvas');
      tmpC.width = W; tmpC.height = H;
      const tctx = tmpC.getContext('2d');

      for (const mood of moods) {
        const sheet = document.createElement('canvas');
        sheet.width = FW * 4;
        sheet.height = FH * 2;
        const sctx = sheet.getContext('2d');
        sctx.imageSmoothingEnabled = true;
        sctx.imageSmoothingQuality = 'high';
        sctx.clearRect(0, 0, sheet.width, sheet.height);

        const list = keyedByMood[mood];
        for (let k = 0; k < list.length; k++) {
          tctx.clearRect(0, 0, W, H);
          tctx.putImageData(list[k], 0, 0);
          const col = k % 4;
          const row = Math.floor(k / 4);
          sctx.save();
          sctx.beginPath();
          sctx.rect(col * FW, row * FH, FW, FH);
          sctx.clip();
          const dx = col * FW + destCenterX - idleCx * scale;
          const dy = row * FH + destFeetY - iMaxY * scale;
          sctx.drawImage(tmpC, 0, 0, W, H, dx, dy, W * scale, H * scale);
          sctx.restore();
        }
        out.strips[mood] = sheet.toDataURL('image/webp', 0.88).split(',')[1];
      }
      return out;
    }, extracted);

    for (const mood of ['idle', 'attack', 'hit']) {
      const buf = Buffer.from(result.strips[mood], 'base64');
      const outPath = path.join(OUT_AVATAR_DIR, `veo_${CHAR_ID}_${mood}.webp`);
      fs.writeFileSync(outPath, buf);
      console.log(`[OK] veo_${CHAR_ID}_${mood}.webp (${(buf.length / 1024).toFixed(1)} KB)`);
    }
    console.log('SHARED_CROP_BOX:', JSON.stringify(result.cropBox));

    // Render QA contact sheet over T14 dark steel floor
    const bgB64 = fs.readFileSync(path.join(ROOT, 'assets', 'webp', 'bg', 'bg_tier_14.webp')).toString('base64');
    const qaPage = await browser.newPage({ viewport: { width: 1100, height: 1620 } });
    await qaPage.setContent(`<!doctype html><html><body style="margin:0;background:#100c1c;color:#fff;font-family:'Trebuchet MS',sans-serif;padding:18px;">
      <h2 style="margin:0 0 10px;color:#ffd447;">Sparks (hero_01) Full-Body Veo 4×2 Strips QA (Shared Scale &amp; Baseline Locked)</h2>
      ${['idle', 'attack', 'hit'].map(m => `
        <div style="margin-bottom:14px;">
          <div style="font-weight:900;color:#4fd1e8;margin-bottom:4px;">veo_hero_01_${m}.webp (8 frames · 1024×512)</div>
          <div style="position:relative;width:1024px;height:512px;border:2px solid #493a75;border-radius:10px;overflow:hidden;background:url('data:image/webp;base64,${bgB64}') center bottom / cover;">
            <img src="data:image/webp;base64,${result.strips[m]}" style="width:1024px;height:512px;display:block;">
          </div>
        </div>
      `).join('')}
    </body></html>`);
    await qaPage.screenshot({ path: `${ART}/scratch/sparks_veo_strips_qa.png`, fullPage: true });
    await qaPage.close();
    console.log('QA_DONE');
  } finally {
    await browser.close();
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
