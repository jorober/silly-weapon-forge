import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');
const DIST_DIR = path.join(ROOT, 'dist');
const ARTIFACT_DIR = 'C:\\Users\\Josh\\.gemini\\antigravity\\brain\\b44d0bcb-755c-4aa8-93d3-a92d5c4eac21';

const require = createRequire(import.meta.url);
function loadPlaywright() {
  for (const c of ['playwright', path.join(ROOT, 'playtest', 'node_modules', 'playwright')]) {
    try { return require(c); } catch {}
  }
  throw new Error('Could not locate playwright.');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'audio/webm',
  '.m4a': 'audio/mp4'
};

function startServer(baseDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const full = path.join(baseDir, rel);
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        const ext = path.extname(full).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        fs.createReadStream(full).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

async function captureViewport(browser, url, width, height, tag) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();

  // Seed a realistic customized save slot BEFORE first boot (and intentionally omit avatarConfig from index to test peekSlotAvatarConfig backfill!)
  await page.addInitScript(() => {
    const slotKey = 'swf_slot_slot1';
    const idxKey = 'swf_slots_index_v1';
    const slotData = {
      schemaVersion: 6,
      savedAt: Date.now(),
      data: {
        coins: 2480,
        unlockedTiers: [0, 1, 2, 3, 4, 5, 6, 7, 8],
        discoveredStars: ['bat+pen', 'bat+plunger', 'pan+toaster', 'firework+toaster', 'banana+bat', 'chicken+firework'],
        battlesWon: 14,
        avatarConfig: { heroId: 'hero_01', skinId: 'skin_chef', aura: 'aura_disco_halo' },
        ownedCosmetics: ['skin_chef', 'aura_disco_halo']
      }
    };
    const indexData = {
      indexVersion: 1,
      maxSlots: 3,
      lastPlayedSlotId: 'slot1',
      slots: {
        slot1: {
          id: 'slot1',
          name: 'Slot 1',
          rank: 'RANK 6: MAD INVENTOR',
          coins: 2480,
          maxTier: 8,
          starsFound: 6,
          battlesWon: 14,
          avatarConfig: null, // Intentionally missing in index to prove backfill from slot JSON works!
          updatedAt: Date.now(),
          incompatible: false
        },
        slot2: null,
        slot3: null
      }
    };
    localStorage.setItem(slotKey, JSON.stringify(slotData));
    localStorage.setItem(idxKey, JSON.stringify(indexData));
  });

  await page.goto(url, { waitUntil: 'networkidle' });
  // Wait briefly for AvatarComposer async preload to finish & sync
  await page.waitForTimeout(900);

  const metrics = await page.evaluate(() => {
    const htmlCs = getComputedStyle(document.documentElement);
    const bodyCs = getComputedStyle(document.body);
    const dock = document.querySelector('.px-box.menu-dock');
    const logo = document.querySelector('.menu-logo-img');
    const avImg = document.getElementById('menuAvatarImg');
    const sumEl = document.getElementById('menuActiveSummary');
    const dockRect = dock ? dock.getBoundingClientRect() : null;
    const logoRect = logo ? logo.getBoundingClientRect() : null;
    const openWindowPx = (dockRect && logoRect) ? Math.max(0, dockRect.top - logoRect.bottom) : 0;
    const openWindowPct = Math.round(((window.innerHeight - (dockRect ? dockRect.height : 0)) / window.innerHeight) * 100);
    const idxRaw = JSON.parse(localStorage.getItem('swf_slots_index_v1') || '{}');
    return {
      htmlPos: htmlCs.position,
      bodyOverscroll: bodyCs.overscrollBehavior,
      dockHeight: dockRect ? Math.round(dockRect.height) : 0,
      gapBetweenLogoAndDock: Math.round(openWindowPx),
      nonDockVisiblePct: openWindowPct,
      summaryText: sumEl ? sumEl.innerText.replace(/\n/g, ' | ') : '',
      avatarSrcLen: avImg && avImg.src ? avImg.src.length : 0,
      indexBackfilledAvatar: idxRaw.slots && idxRaw.slots.slot1 ? idxRaw.slots.slot1.avatarConfig : null
    };
  });

  const outFile = path.join(__dirname, `live_m1_landing_${tag}.png`);
  await page.screenshot({ path: outFile });
  console.log(`[${tag}]`, JSON.stringify(metrics));
  await ctx.close();
  return outFile;
}

async function main() {
  const { server, url } = await startServer(DIST_DIR);
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ headless: true });

  try {
    const p390 = await captureViewport(browser, url, 390, 844, '390x844');
    const p375 = await captureViewport(browser, url, 375, 667, '375x667');

    // Stitch both live screenshots side-by-side into one clean verification PNG
    const stitchPage = await browser.newPage({ viewport: { width: 1000, height: 1050 }, deviceScaleFactor: 1.5 });
    const b64_390 = fs.readFileSync(p390).toString('base64');
    const b64_375 = fs.readFileSync(p375).toString('base64');
    await stitchPage.setContent(`
      <html><body style="margin:0;padding:24px;background:#0d0a16;font-family:'Trebuchet MS',sans-serif;color:#fff7e6;width:fit-content;">
        <div id="wrap" style="background:#141022;border:2px solid #2e254a;border-radius:20px;padding:20px 24px 24px;">
          <div style="font-size:12px;font-weight:800;color:#4fd1e8;letter-spacing:1.2px;text-transform:uppercase;">LIVE BUILD VERIFICATION · MILESTONE 1 (dist/index.html)</div>
          <div style="font-size:22px;font-weight:900;color:#ffca3a;margin:4px 0 14px;">Option 2 Compact Inline Glass Dock + Active Save Avatar Sync (Flame Sous-Chef + Disco Halo)</div>
          <div style="display:flex;gap:24px;align-items:flex-start;">
            <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
              <div style="background:#231b38;border:1.5px solid #ffca3a;border-radius:999px;padding:4px 12px;font-size:12px;font-weight:800;color:#ffca3a;">390×844 (iPhone 14/15)</div>
              <img src="data:image/png;base64,${b64_390}" style="width:390px;height:844px;border-radius:28px;border:4px solid #2b2342;display:block;" />
            </div>
            <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
              <div style="background:#231b38;border:1.5px solid #4fd1e8;border-radius:999px;padding:4px 12px;font-size:12px;font-weight:800;color:#4fd1e8;">375×667 (iPhone SE)</div>
              <img src="data:image/png;base64,${b64_375}" style="width:375px;height:667px;border-radius:24px;border:4px solid #2b2342;display:block;" />
            </div>
          </div>
        </div>
      </body></html>
    `);
    const combinedLocal = path.join(__dirname, 'live_m1_landing_verify.png');
    const combinedArt = path.join(ARTIFACT_DIR, 'live_m1_landing_verify.png');
    await stitchPage.locator('#wrap').screenshot({ path: combinedLocal });
    fs.copyFileSync(combinedLocal, combinedArt);
    console.log('Saved live_m1_landing_verify.png');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(e => { console.error(e); process.exit(1); });
