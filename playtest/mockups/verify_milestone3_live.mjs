import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/node_modules/playwright');

const ROOT = 'c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge';
const DIST = path.join(ROOT, 'dist');
const ART = 'C:/Users/Josh/.gemini/antigravity/brain/b44d0bcb-755c-4aa8-93d3-a92d5c4eac21';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.webm': 'audio/webm',
  '.m4a': 'audio/mp4',
};

function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const full = path.join(DIST, rel);
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        const ext = path.extname(full).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        fs.createReadStream(full).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

const { srv, port } = await startServer();
const browser = await chromium.launch();
const pageErrors = [];

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(String(e)));

  await page.addInitScript(() => {
    const slotData = {
      schemaVersion: 6,
      savedAt: Date.now(),
      data: {
        coins: 4200,
        shields: 2,
        rackCapacity: 5,
        fusionUnlocked: true,
        kitsMigratedToWeapons: true,
        unlockedTiers: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
        selectedArenaTier: 14,
        unlocked: ['bat', 'rocks', 'toaster', 'coil', 'firework', 'plunger', 'acidflask', 'alienraygun'],
        discoveredStars: ['firework+toaster'],
        battlesWon: 42,
        avatarConfig: { heroId: 'hero_01', skinId: 'skin_chef', aura: 'aura_disco_halo' },
        ownedCosmetics: ['skin_chef', 'aura_disco_halo'],
        rack: [{
          uid: 'wpn_m3_hero',
          kind: 'base',
          items: ['firework', 'toaster'],
          isVeteran: true,
          veteranTrait: 'SHOCKING',
          isVeteranFusion: false,
          kits: { brace: 3, parry: 3, counter: 2 },
          wins: 10,
          insured: false,
          paidCraftCost: 420,
          isSellable: true,
          mutation: 'volt',
          mutationCharges: 2,
          mutationMaxCharges: 2
        }]
      }
    };
    const idx = {
      indexVersion: 1,
      maxSlots: 3,
      lastPlayedSlotId: 'slot1',
      slots: {
        slot1: {
          id: 'slot1', name: 'Slot 1', rank: 'RANK 14: HIGH VOLTAGE', updatedAt: Date.now(),
          coins: 4200, maxTier: 14, starsFound: 12, battlesWon: 42, incompatible: false,
          avatarConfig: slotData.data.avatarConfig
        },
        slot2: null,
        slot3: null
      }
    };
    localStorage.setItem('swf_slots_index_v1', JSON.stringify(idx));
    localStorage.setItem('swf_slot_slot1', JSON.stringify(slotData));
  });

  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle' });
  await page.click('#menuContinueBtn');
  await page.waitForTimeout(450);

  await page.click('[data-tab="arena"]');
  await page.waitForTimeout(450);

  // Click Fight on active arena hero card -> Pre-battle -> FIGHT!
  const fightCardBtn = page.locator('#arenaHeroCarousel button.btn-red, #arenaHeroCarousel .arena-fight-cta, #arenaHeroCarousel button:has-text("FIGHT")').first();
  await fightCardBtn.waitFor({ state: 'visible', timeout: 8000 });
  await fightCardBtn.click();
  await page.waitForTimeout(350);
  const pbFight = page.locator('#pbFightBtn');
  if (await pbFight.isVisible()) {
    await pbFight.click();
    await page.waitForTimeout(600);
  }

  // Wait until READY_STRIKE (or force READY_STRIKE nicely via battle canvas render)
  await page.waitForTimeout(1600);

  // Check canvas rect during Strike phase
  const strikeMetrics = await page.evaluate(() => {
    const bc = document.getElementById('battleCanvas');
    const r = bc ? bc.getBoundingClientRect() : null;
    const cs = document.getElementById('critBarSection');
    const csr = cs ? cs.getBoundingClientRect() : null;
    return {
      canvasRect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null,
      critRect: csr ? { x: Math.round(csr.x), y: Math.round(csr.y), w: Math.round(csr.width), h: Math.round(csr.height) } : null,
      musicApi: typeof Music !== 'undefined' && typeof Music.setBattleTension === 'function',
      musicGraceResult: (typeof Music !== 'undefined' && Music.setBattleTension) ? Music.setBattleTension('winning') : null
    };
  });
  const shotStrike = await page.screenshot();

  // Trigger Parry Minigame overlay live via BattleSystem or clicking QTE!
  // Let's trigger Parry directly via DOM/QTE button if visible, or invoke a clean Parry preview through clicking strike -> wait for rival QTE -> click Parry!
  await page.locator('#strikeBtn').click({ force: true });
  // Wait for Rival QTE to appear (up to 4.5s)
  let qteVisible = false;
  for (let i = 0; i < 30; i++) {
    qteVisible = await page.locator('#qteParryBtn').isVisible();
    if (qteVisible) break;
    await page.waitForTimeout(150);
  }

  let parryMetrics = null;
  let shotParry = null;
  if (qteVisible) {
    await page.locator('#qteParryBtn').click();
    await page.waitForTimeout(380);
    parryMetrics = await page.evaluate(() => {
      const bc = document.getElementById('battleCanvas');
      const r = bc ? bc.getBoundingClientRect() : null;
      const mg = document.getElementById('minigameDeck');
      const mgr = mg ? mg.getBoundingClientRect() : null;
      return {
        canvasRect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null,
        mgRect: mgr ? { x: Math.round(mgr.x), y: Math.round(mgr.y), w: Math.round(mgr.width), h: Math.round(mgr.height) } : null
      };
    });
    shotParry = await page.screenshot();
  }

  // Also test on compact 375x667 iPhone SE viewport!
  await page.setViewportSize({ width: 375, height: 667 });
  await page.waitForTimeout(350);
  const seShot = await page.screenshot();

  // Compose side-by-side verification PNG
  const p2 = await browser.newPage({ viewport: { width: 1240, height: 860 } });
  const b64Strike = shotStrike.toString('base64');
  const b64Parry = shotParry ? shotParry.toString('base64') : b64Strike;
  const b64Se = seShot.toString('base64');
  const canvasShiftPx = (strikeMetrics.canvasRect && parryMetrics && parryMetrics.canvasRect)
    ? Math.abs(strikeMetrics.canvasRect.y - parryMetrics.canvasRect.y) + Math.abs(strikeMetrics.canvasRect.h - parryMetrics.canvasRect.h)
    : -1;

  await p2.setContent(`<!doctype html><html><body style="margin:0;background:#100c1c;color:#fff;font-family:'Trebuchet MS',sans-serif;padding:20px;">
    <h2 style="margin:0 0 6px;color:#ffd447;">Milestone 3 Live Verification (dist/index.html)</h2>
    <div style="font-size:13px;color:#c7bddf;margin-bottom:14px;">
      Canvas Shift Strike→Parry: <b style="color:${canvasShiftPx === 0 ? '#4ce08a' : '#ff5964'}">${canvasShiftPx}px</b> ·
      Strike Canvas: ${JSON.stringify(strikeMetrics.canvasRect)} ·
      Parry Overlay: ${JSON.stringify(parryMetrics && parryMetrics.mgRect)} ·
      Music Grace Check: <b>${strikeMetrics.musicGraceResult}</b> ·
      Page Errors: <b>${pageErrors.length}</b>
    </div>
    <div style="display:flex;gap:18px;align-items:flex-start;">
      <div><div style="font-weight:900;color:#4ce08a;margin-bottom:6px;">1. Tall 9:16 Stage (390×844 · T14 High Voltage)</div><img src="data:image/png;base64,${b64Strike}" style="width:360px;border:2px solid #493a75;border-radius:16px;display:block;"></div>
      <div><div style="font-weight:900;color:#4fd1e8;margin-bottom:6px;">2. Zero-Shift Slim-Framed Parry Overlay (390×844)</div><img src="data:image/png;base64,${b64Parry}" style="width:360px;border:2px solid #493a75;border-radius:16px;display:block;"></div>
      <div><div style="font-weight:900;color:#ff9f43;margin-bottom:6px;">3. Compact Phone Fit (375×667)</div><img src="data:image/png;base64,${b64Se}" style="width:360px;border:2px solid #493a75;border-radius:16px;display:block;"></div>
    </div>
  </body></html>`);
  await p2.screenshot({ path: `${ART}/live_m3_verify_v1.png`, fullPage: true });
  await p2.close();

  console.log('STRIKE_METRICS:', JSON.stringify(strikeMetrics));
  console.log('PARRY_METRICS:', JSON.stringify(parryMetrics));
  console.log('CANVAS_SHIFT_PX:', canvasShiftPx);
  console.log('PAGE_ERRORS:', pageErrors.length, pageErrors);

  if (pageErrors.length > 0) process.exitCode = 1;
  if (canvasShiftPx !== 0) {
    console.error('Expected 0px canvas shift between Strike and Parry, got:', canvasShiftPx);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  srv.close();
}
