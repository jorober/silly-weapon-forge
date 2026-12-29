import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from './node_modules/playwright/index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 4174);
const BASE_URL = `http://127.0.0.1:${PORT}/`;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.webm': 'audio/webm',
  '.m4a': 'audio/mp4'
};

function startDistServer() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
      const full = path.resolve(DIST, rel);
      if (!full.startsWith(DIST) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store'
      });
      fs.createReadStream(full).pipe(res);
    });
    srv.on('error', reject);
    srv.listen(PORT, '127.0.0.1', () => resolve(srv));
  });
}

function assert(cond, msg) {
  if (!cond) throw new Error(`REGRESSION FAIL: ${msg}`);
}

async function testHumanTapForMusicDoesNotMute() {
  const browser = await chromium.launch({ headless: true });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(BASE_URL, { waitUntil: 'load' });
    await page.waitForTimeout(400);

    const before = await page.evaluate(() => ({
      btnText: document.getElementById('menuSoundToggleBtn')?.textContent?.trim(),
      autoplayBlocked: Music.isAutoplayBlocked(),
      musicMuted: Music.muted,
      sfxMuted: SFX.muted
    }));
    assert(before.btnText === '♪ TAP FOR MUSIC', `Expected '♪ TAP FOR MUSIC', got '${before.btnText}'`);
    assert(before.autoplayBlocked === true, 'Expected autoplayBlocked === true before tap');

    const box = await page.locator('#menuSoundToggleBtn').boundingBox();
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.waitForTimeout(120);
    await page.mouse.up();
    await page.waitForTimeout(300);

    const after = await page.evaluate(() => ({
      btnText: document.getElementById('menuSoundToggleBtn')?.textContent?.trim(),
      autoplayBlocked: Music.isAutoplayBlocked(),
      musicMuted: Music.muted,
      sfxMuted: SFX.muted,
      ctxState: Music.getDebugStats().ctxState
    }));
    assert(after.musicMuted === false, `Human-paced tap on '♪ TAP FOR MUSIC' muted Music! after=${JSON.stringify(after)}`);
    assert(after.sfxMuted === false, `Human-paced tap on '♪ TAP FOR MUSIC' muted SFX! after=${JSON.stringify(after)}`);
    assert(after.btnText === 'SOUND: ON', `Expected 'SOUND: ON', got '${after.btnText}'`);
    assert(after.ctxState === 'running', `Expected ctxState === 'running', got '${after.ctxState}'`);
    await ctx.close();
    return { before, after };
  } finally {
    await browser.close();
  }
}

async function testSwimmerAndPlayerColdPortraitNeverBlank() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(BASE_URL, { waitUntil: 'load' });
    await page.waitForTimeout(300);

    const result = await page.evaluate(async () => {
      async function inspect(url) {
        const img = new Image();
        img.src = url;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx2 = c.getContext('2d');
        ctx2.drawImage(img, 0, 0);
        const d = ctx2.getImageData(0, 0, c.width, c.height).data;
        let centerOpaque = 0;
        for (let y = Math.floor(c.height * 0.25); y < Math.floor(c.height * 0.75); y++) {
          for (let x = Math.floor(c.width * 0.25); x < Math.floor(c.width * 0.75); x++) {
            if (d[(y * c.width + x) * 4 + 3] > 200) centerOpaque++;
          }
        }
        return { w: c.width, h: c.height, centerOpaque };
      }

      const samples = [];
      for (const [id, mood] of [['swimmer', 'ko_cry'], ['swimmer', 'win_gloat'], ['player', 'ko_cry'], ['player', 'win_gloat']]) {
        const u0 = AvatarRenderer.renderReactionPortraitURL(id, mood, { transparentBg: true });
        await new Promise(r => setTimeout(r, 3));
        const u3ms = AvatarRenderer.renderReactionPortraitURL(id, mood, { transparentBg: true });
        await new Promise(r => setTimeout(r, 250));
        const u250ms = AvatarRenderer.renderReactionPortraitURL(id, mood, { transparentBg: true });
        samples.push({
          id,
          mood,
          t0: await inspect(u0),
          t3ms: await inspect(u3ms),
          t250ms: await inspect(u250ms)
        });
      }
      return samples;
    });

    for (const s of result) {
      for (const phase of ['t0', 't3ms', 't250ms']) {
        assert(s[phase].w === 320 && s[phase].h === 320, `${s.id}/${s.mood}@${phase} bad dims: ${JSON.stringify(s[phase])}`);
        assert(s[phase].centerOpaque >= 1000, `${s.id}/${s.mood}@${phase} rendered blank character (centerOpaque=${s[phase].centerOpaque})`);
      }
    }
    await ctx.close();
    return result;
  } finally {
    await browser.close();
  }
}

async function main() {
  const srv = await startDistServer();
  const failures = [];
  try {
    try {
      await testHumanTapForMusicDoesNotMute();
      console.log('[PASS] testHumanTapForMusicDoesNotMute');
    } catch (e) {
      console.error('[FAIL] testHumanTapForMusicDoesNotMute:', e.message);
      failures.push(e.message);
    }
    try {
      await testSwimmerAndPlayerColdPortraitNeverBlank();
      console.log('[PASS] testSwimmerAndPlayerColdPortraitNeverBlank');
    } catch (e) {
      console.error('[FAIL] testSwimmerAndPlayerColdPortraitNeverBlank:', e.message);
      failures.push(e.message);
    }
  } finally {
    srv.close();
  }
  if (failures.length > 0) {
    process.exit(1);
  }
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
