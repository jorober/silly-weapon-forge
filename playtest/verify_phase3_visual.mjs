import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const OUT_DIR = path.join(__dirname, 'phase3_qa');
fs.mkdirSync(OUT_DIR, { recursive: true });

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch {
  try { playwright = require(path.join(__dirname, 'node_modules', 'playwright')); }
  catch { playwright = require('C:\\Users\\Josh\\.gemini\\antigravity\\brain\\8e538e50-a76c-4b9d-b7a6-064e3f081bd2\\scratch\\pw\\node_modules\\playwright'); }
}
const { chromium } = playwright;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json',
  '.webm': 'audio/webm', '.m4a': 'audio/mp4', '.woff2': 'font/woff2', '.mp4': 'video/mp4'
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const filePath = path.join(DIST, urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, ''));
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        fs.createReadStream(filePath).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

async function main() {
  const { server, port } = await startServer();
  const browser = await chromium.launch({ headless: true });
  const failedReqs = [];
  const pageErrors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    page.on('requestfailed', r => failedReqs.push(r.url()));
    page.on('response', r => { if (r.status() >= 400 && !r.url().includes('favicon')) failedReqs.push(`${r.status()} ${r.url()}`); });
    page.on('pageerror', e => pageErrors.push(String(e)));

    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle' });
    // Enter game cleanly via PLAY / CONTINUE button
    await page.locator('#menuContinueBtn').click();
    await page.waitForTimeout(450);

    // 1. Check HUD ui_coin and ui_settings loaded cleanly
    const hudCheck = await page.evaluate(() => {
      const coin = document.querySelector('img[data-ui-art="ui_coin"]');
      const gear = document.querySelector('img[data-ui-art="ui_settings"]');
      return {
        coinOk: !!(coin && coin.complete && coin.naturalWidth > 0),
        gearOk: !!(gear && gear.complete && gear.naturalWidth > 0),
        coinSrc: coin ? coin.getAttribute('src') : '',
        gearSrc: gear ? gear.getAttribute('src') : ''
      };
    });
    console.log('HUD icons:', JSON.stringify(hudCheck));
    if (!hudCheck.coinOk || !hudCheck.gearOk) throw new Error('HUD HD UI icons failed to load');

    // 2. Unlock all boss trophies & test Option A Persistent Hero Identity (Pip hero_03 + skin_monarch + winning/duress)
    await page.evaluate(() => {
      state.ownedCosmetics = Array.from(new Set([...(state.ownedCosmetics || []), 'skin_principal', 'skin_chef', 'skin_dj', 'skin_tesla', 'skin_monarch', 'aura_supernova_wings']));
      state.avatarConfig = { heroId: 'hero_03', skinId: 'skin_monarch', aura: 'aura_supernova_wings' };
      AvatarComposer.preloadConfig(state.avatarConfig);
      AvatarComposer.clearCache();
      syncPlayerAvatarUI();
      openAvatarModal();
    });
    await page.waitForTimeout(500);
    const avResolve = await page.evaluate(() => ({
      resolvedId: AvatarComposer.resolveCharacterId(state.avatarConfig),
      moodBtns: document.querySelectorAll('#avatarMoodBtns [data-av-mood]').length
    }));
    console.log('Avatar Option A:', JSON.stringify(avResolve));
    if (avResolve.resolvedId !== 'hero_03_monarch' || avResolve.moodBtns !== 5) {
      throw new Error('Option A hero×trophy resolution or 5 mood buttons failed');
    }
    await page.screenshot({ path: path.join(OUT_DIR, 'live_01_avatar_hero03_monarch_idle.png') });
    await page.locator('#avatarMoodBtns [data-av-mood="duress"]').click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, 'live_02_avatar_hero03_monarch_duress.png') });
    await page.locator('#avatarMoodBtns [data-av-mood="winning"]').click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, 'live_03_avatar_hero03_monarch_winning.png') });
    await page.locator('#closeAvatarModalBtn').click();
    await page.waitForTimeout(200);

    // 3. Render live battle states showing crit_striker_diamond + Player duress vs Rival winning, and vice versa
    await page.evaluate(() => {
      // Craft a weapon if rack is empty
      if (!state.rack || !state.rack.length) {
        const w = craftWeapon('pan', 'bat', null);
        state.rack = [w];
      }
      state.equippedWeaponId = state.rack[0].id;
      const w = state.rack[0];
      const rival = {
        id: 'test_rival', customerId: 'pirate', name: 'Capt. Crunchbeard',
        tier: 3, isBoss: false, hp: 100, maxHp: 100, atk: 12, def: 10, spd: 12,
        weapon: craftWeapon('krakententacle', 'plunger', null),
        rewardCoins: 50, battleType: 'WATER'
      };
      AvatarRenderer.preloadPortrait('pirate');
      BattleSystem.startBattle(w, rival, {
        playerAvatarConfig: state.avatarConfig,
        tier: 3,
        onFinish: () => {}
      });
    });
    await page.waitForTimeout(800);

    // Force READY_STRIKE with Player in DURESS (30% HP) vs Rival WINNING (90% HP)
    await page.evaluate(() => {
      const s = BattleSystem._debugSession ? BattleSystem._debugSession() : null;
      if (s) {
        s.phase = 'READY_STRIKE';
        s.markerPos = 0.5;
        s.playerHp = Math.round(s.playerMaxHp * 0.30);
        s.rivalHp = Math.round(s.rivalMaxHp * 0.90);
      }
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(OUT_DIR, 'live_04_battle_striker_and_portraits.png') });

    if (failedReqs.length || pageErrors.length) {
      throw new Error(`Errors: failedReqs=${JSON.stringify(failedReqs)} pageErrors=${JSON.stringify(pageErrors)}`);
    }
    console.log('PHASE 3 VISUAL VERIFICATION PASSED! (0 failed requests, 0 page errors)');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(e => { console.error(e); process.exit(1); });
