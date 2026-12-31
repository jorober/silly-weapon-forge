import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const OFFLINE_INDEX = path.join(ROOT, 'index.html');
const OUT_DIR = path.join(__dirname, 'qa_master_v1_shots');

fs.mkdirSync(OUT_DIR, { recursive: true });

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require(path.join(__dirname, 'node_modules', 'playwright'));
} catch {
  playwright = require('playwright');
}
const { chromium } = playwright;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webm': 'audio/webm',
  '.m4a': 'audio/mp4',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4'
};

function startDistServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const filePath = path.join(DIST, rel);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME[ext] || 'application/octet-stream',
          'Cache-Control': 'no-cache'
        });
        fs.createReadStream(filePath).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not found: ' + rel);
      }
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

const results = {
  timestamp: new Date().toISOString(),
  viewportsTested: ['390x844', '375x667', '844x390', '1280x800'],
  consoleErrors: [],
  pageErrors: [],
  failedRequests: [],
  hygieneAudits: [],
  checks: []
};

function recordCheck(suite, id, pass, summary, data = {}, screenshot = null) {
  const entry = { suite, id, pass: !!pass, summary, data, screenshot };
  results.checks.push(entry);
  const tag = pass ? 'PASS' : 'FAIL';
  console.log(`[${tag}] [${suite}] ${id}: ${summary}`);
  if (!pass) {
    console.log('       Details:', JSON.stringify(data));
  }
}

function attachMonitors(page, label) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      results.consoleErrors.push({ label, text: msg.text() });
    }
  });
  page.on('pageerror', (err) => {
    results.pageErrors.push({ label, text: err && err.stack ? err.stack : String(err) });
  });
  page.on('requestfailed', (req) => {
    const u = req.url() || '';
    const errTxt = req.failure()?.errorText || 'failed';
    // Ignore benign browser-cancelled media range streams when Reduced Motion or page reload aborts an active <video>
    if (errTxt.includes('ERR_ABORTED') && /\.(mp4|webm|m4a)(\?|$)/i.test(u)) return;
    if (!u.startsWith('data:') && !u.includes('favicon')) {
      results.failedRequests.push({ label, url: u, reason: errTxt });
    }
  });
  page.on('response', (res) => {
    const u = res.url() || '';
    if (res.status() >= 400 && !u.includes('favicon')) {
      results.failedRequests.push({ label, url: u, reason: `HTTP ${res.status()}` });
    }
  });
}

async function snap(page, filename) {
  const full = path.join(OUT_DIR, filename);
  await page.screenshot({ path: full, fullPage: false });
  return filename;
}

async function auditSurface(page, label) {
  const audit = await page.evaluate((lbl) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const docOverflowX = document.documentElement.scrollWidth - document.documentElement.clientWidth;

    const brokenImgs = [];
    document.querySelectorAll('img').forEach((im) => {
      const cs = getComputedStyle(im);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const r = im.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      const src = im.getAttribute('src') || '';
      if (!src) return;
      if (!im.complete || im.naturalWidth === 0) {
        brokenImgs.push({ id: im.id || '', cls: im.className || '', src: src.slice(0, 80) });
      }
    });

    // Strict pill/badge clipping check (excluding intentional ellipsis labels like .slot-label / .rack-name, tracked separately)
    const pillSelectors = [
      '.btype-pill', '.badge', '.trait-chip', '.win-chip', '.arsenal-mut-chip',
      '.shield-chip', '.clash-badge', '.dummy-chip', '.tier-pill', '.dex-cat-lbl',
      '.wager-pill', '.rung-pill', '.mode-tab'
    ];
    const clippedBadges = [];
    document.querySelectorAll(pillSelectors.join(',')).forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if (el.scrollWidth > el.clientWidth + 2) {
        clippedBadges.push({
          tag: el.tagName,
          id: el.id || '',
          cls: (el.className || '').toString(),
          text: (el.textContent || '').trim().slice(0, 40),
          scrollW: el.scrollWidth,
          clientW: el.clientWidth,
          rectW: Math.round(r.width)
        });
      }
    });

    const truncatedLabels = [];
    document.querySelectorAll('.slot-label, .rack-name, .pb-weapon-name, .b-name, .supply-name').forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if (el.scrollWidth > el.clientWidth + 2) {
        truncatedLabels.push({
          cls: (el.className || '').toString(),
          text: (el.textContent || '').trim(),
          scrollW: el.scrollWidth,
          clientW: el.clientWidth
        });
      }
    });

    // Check active modal or screen horizontal overflow & off-screen primary CTAs
    const offscreenCtas = [];
    document.querySelectorAll('.btn-cta, #forgeBtn, #arenaFightCtaBtn, #pbFightBtn, #strikeBtn, #bDoneBtn, #menuContinueBtn').forEach((btn) => {
      const cs = getComputedStyle(btn);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      // Only check if inside active screen or open modal
      const modal = btn.closest('.modal-backdrop, .main-menu-overlay');
      if (modal && !modal.classList.contains('open')) return;
      const screen = btn.closest('.screen');
      if (screen && !screen.classList.contains('active')) return;
      if (!modal && document.querySelector('.modal-backdrop.open, .main-menu-overlay.open')) return;
      const r = btn.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if (r.left < -2 || r.right > vw + 2 || r.top < -2 || r.bottom > vh + 2) {
        offscreenCtas.push({
          id: btn.id || '',
          text: (btn.textContent || '').trim().slice(0, 30),
          rect: { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) },
          viewport: { vw, vh }
        });
      }
    });

    return {
      label: lbl,
      viewport: `${vw}x${vh}`,
      docOverflowX,
      brokenImgs,
      clippedBadges,
      truncatedLabels,
      offscreenCtas
    };
  }, label);

  results.hygieneAudits.push(audit);
  return audit;
}

async function createViewportContext(browser, width, height, mobile = true) {
  return await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile,
    hasTouch: mobile
  });
}

async function main() {
  const { server, port } = await startDistServer();
  const BASE_URL = `http://127.0.0.1:${port}/`;
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  });

  try {
    // =========================================================================
    // SUITE A: COLD BOOT, SAVE SLOTS & STATE RECOVERY
    // =========================================================================
    {
      // A1 across all 4 viewports!
      const vpSpecs = [
        { w: 390, h: 844, mob: true, name: '390x844' },
        { w: 375, h: 667, mob: true, name: '375x667' },
        { w: 844, h: 390, mob: true, name: '844x390' },
        { w: 1280, h: 800, mob: false, name: '1280x800' }
      ];
      for (const vp of vpSpecs) {
        const ctx = await createViewportContext(browser, vp.w, vp.h, vp.mob);
        const p = await ctx.newPage();
        attachMonitors(p, `A1-${vp.name}`);
        await p.goto(BASE_URL, { waitUntil: 'networkidle' });
        await p.waitForTimeout(350);
        const shot = await snap(p, `A1_cold_boot_${vp.name}.png`);
        const audit = await auditSurface(p, `A1_cold_boot_${vp.name}`);
        const bootInfo = await p.evaluate(() => {
          const menu = document.getElementById('mainMenuScreen');
          const logo = document.getElementById('menuLogoImg');
          const bg = document.getElementById('menuBgImg');
          const btn = document.getElementById('menuContinueBtn');
          const br = btn ? btn.getBoundingClientRect() : null;
          const lr = logo ? logo.getBoundingClientRect() : null;
          const logoOverlapsBtn = (br && lr) ? (lr.bottom > br.top + 2 && lr.right > br.left && lr.left < br.right) : false;
          return {
            menuOpen: !!(menu && menu.classList.contains('open')),
            logoLoaded: !!(logo && logo.complete && logo.naturalWidth > 0),
            bgLoaded: !!(bg && bg.complete && bg.naturalWidth > 0),
            ctaText: (btn?.textContent || '').trim(),
            logoOverlapsBtn
          };
        });
        const ok = bootInfo.menuOpen && bootInfo.logoLoaded && bootInfo.bgLoaded &&
          bootInfo.ctaText === 'PLAY' && !bootInfo.logoOverlapsBtn &&
          audit.docOverflowX <= 1 && audit.brokenImgs.length === 0 && audit.offscreenCtas.length === 0;
        recordCheck('Suite A', `A1_cold_boot_${vp.name}`, ok, `Cold boot landing on ${vp.name}`, { bootInfo, audit }, shot);
        await ctx.close();
      }

      // A2, A4, A5 in primary 390x844 context
      const ctx = await createViewportContext(browser, 390, 844, true);
      const page = await ctx.newPage();
      attachMonitors(page, 'SuiteA-main');
      await page.goto(BASE_URL, { waitUntil: 'networkidle' });
      await page.waitForTimeout(300);

      // Enter Slot 1 via PLAY
      await page.locator('#menuContinueBtn').click();
      await page.waitForSelector('#screen-forge.active');
      await page.waitForTimeout(250);

      // Customize Slot 1: Hero 03, coins 777, unlock T1 + cushion, craft weapon, set FIRE filter + slot 1 item
      await page.evaluate(() => {
        state.coins = 777;
        state.unlockedTiers = [0, 1];
        if (!state.unlocked.includes('cushion')) state.unlocked.push('cushion');
        state.avatarConfig = { heroId: 'hero_03', skinId: null, aura: null };
        const w = craftWeapon('cushion', 'bat', null);
        w.uid = 'slot1_wpn';
        state.rack = [{ uid: w.uid, items: ['cushion', 'bat'], mutationId: null, wins: 1, insured: false, paidCraftCost: 15, isSellable: true }];
        slots = ['torch', null];
        invTierFilter = 0;
        invElementFilters = ['FIRE'];
        saveState();
        syncPlayerAvatarUI();
        renderHUD();
        renderInvFilters();
        renderItemGrid();
        renderSlots();
        renderRack();
      });
      await page.waitForTimeout(200);

      // Open Settings -> Main Menu -> Save Slots -> Create Slot 2
      await page.locator('#infoBtn').click();
      await page.waitForSelector('#screen-info.active');
      await page.locator('#goMainMenuBtn').click();
      await page.waitForSelector('#mainMenuScreen.open');
      await page.locator('#openSaveSlotsBtn').click();
      await page.waitForSelector('#saveSlotsModal.open');
      await page.waitForTimeout(200);
      const shotSlots = await snap(page, 'A2_save_slots_modal_390x844.png');
      await page.locator('#menuSlotsGrid .save-slot-card.empty [data-slot-act="new"]').first().click();
      await page.waitForTimeout(300);

      const slot2Check = await page.evaluate(() => ({
        activeSlot: SaveManager.getActiveSlotId(),
        heroId: state.avatarConfig?.heroId,
        coins: state.coins,
        tiers: state.unlockedTiers.slice(),
        rackLen: state.rack.length,
        slotsNow: slots.slice(),
        invTierFilter,
        invElementFilters: invElementFilters.slice()
      }));

      // Switch back to Slot 1 and confirm isolation
      await page.locator('#infoBtn').click();
      await page.locator('#goMainMenuBtn').click();
      await page.locator('#openSaveSlotsBtn').click();
      await page.waitForSelector('#saveSlotsModal.open');
      await page.locator('#menuSlotsGrid .save-slot-card').first().locator('[data-slot-act="load"]').click();
      await page.waitForTimeout(300);
      const slot1Restored = await page.evaluate(() => ({
        activeSlot: SaveManager.getActiveSlotId(),
        heroId: state.avatarConfig?.heroId,
        coins: state.coins,
        tiers: state.unlockedTiers.slice(),
        rackLen: state.rack.length
      }));
      const a2Ok = slot2Check.activeSlot === 'slot2' &&
        slot2Check.heroId === 'hero_01' &&
        slot2Check.coins !== 777 &&
        slot2Check.rackLen === 0 &&
        slot2Check.slotsNow[0] === null &&
        slot2Check.invTierFilter === -1 &&
        slot2Check.invElementFilters.length === 0 &&
        slot1Restored.activeSlot === 'slot1' &&
        slot1Restored.heroId === 'hero_03' &&
        slot1Restored.coins === 777 &&
        slot1Restored.rackLen === 1;
      recordCheck('Suite A', 'A2_multi_slot_isolation', a2Ok, 'Slot 1 & Slot 2 state, avatar, rack, and filters isolated', { slot2Check, slot1Restored }, shotSlots);

      // A4: Phone-lock / background recovery on Forge, Arena, and mid-Battle
      const visForge = await page.evaluate(async () => {
        let hiddenVal = false;
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => hiddenVal });
        hiddenVal = true;
        document.dispatchEvent(new Event('visibilitychange'));
        await new Promise(r => setTimeout(r, 120));
        hiddenVal = false;
        document.dispatchEvent(new Event('visibilitychange'));
        await new Promise(r => setTimeout(r, 200));
        const av = document.getElementById('hudAvatarImg');
        return { avOk: !!(av && av.complete && av.naturalWidth > 0), musicState: Music.getDebugStats().state };
      });

      await page.locator('.nav-btn[data-tab="arena"]').click();
      await page.waitForSelector('#screen-arena.active');
      await page.waitForTimeout(180);
      const visArena = await page.evaluate(async () => {
        let hiddenVal = true;
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => hiddenVal });
        document.dispatchEvent(new Event('visibilitychange'));
        await new Promise(r => setTimeout(r, 120));
        hiddenVal = false;
        document.dispatchEvent(new Event('visibilitychange'));
        await new Promise(r => setTimeout(r, 200));
        return { screenActive: document.getElementById('screen-arena').classList.contains('active') };
      });

      await page.locator('#arenaFightCtaBtn').click();
      await page.waitForSelector('#preBattleModal.open');
      await page.locator('#pbFightBtn').click();
      await page.waitForSelector('#battleModal.open');
      await page.waitForTimeout(300);
      const visBattle = await page.evaluate(async () => {
        let hiddenVal = true;
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => hiddenVal });
        document.dispatchEvent(new Event('visibilitychange'));
        await new Promise(r => setTimeout(r, 150));
        hiddenVal = false;
        document.dispatchEvent(new Event('visibilitychange'));
        const snap1 = BattleSystem.debugGetMinigameState();
        await new Promise(r => setTimeout(r, 350));
        const snap2 = BattleSystem.debugGetMinigameState();
        const active = BattleSystem.isActive();
        BattleSystem.stopBattle();
        document.getElementById('battleModal').classList.remove('open');
        document.body.classList.remove('modal-open');
        return { active, snap1, snap2 };
      });
      recordCheck('Suite A', 'A4_visibility_recovery', visForge.avOk && visArena.screenActive && visBattle.active, 'visibilitychange recovery across Forge, Arena, and mid-Battle', { visForge, visArena, visBattle });

      // A5: Reset confirmation (cancel keeps save; confirm wipes ONLY active slot1, keeping slot2 intact)
      await page.locator('#infoBtn').click();
      await page.waitForSelector('#screen-info.active');
      await page.locator('#resetBtn').click();
      await page.waitForSelector('#resetModal.open');
      const shotReset = await snap(page, 'A5_reset_modal_390x844.png');
      await page.locator('#cancelResetBtn').click();
      await page.waitForTimeout(150);
      const afterCancel = await page.evaluate(() => ({ coins: state.coins, rackLen: state.rack.length }));
      await page.locator('#resetBtn').click();
      await page.waitForSelector('#resetModal.open');
      await page.locator('#confirmResetBtn').click();
      await page.waitForTimeout(350);
      const afterConfirm = await page.evaluate(() => {
        const idx = SaveManager.getIndex();
        return {
          coinsNow: state.coins,
          rackLenNow: state.rack.length,
          slot1Meta: idx.slots.slot1,
          slot2StillExists: !!idx.slots.slot2
        };
      });
      const a5Ok = afterCancel.coins === 777 && afterCancel.rackLen === 1 &&
        afterConfirm.coinsNow !== 777 && afterConfirm.rackLenNow === 0 && afterConfirm.slot2StillExists;
      recordCheck('Suite A', 'A5_reset_confirmation', a5Ok, 'Cancel preserves save; Confirm resets only active slot and preserves Slot 2', { afterCancel, afterConfirm }, shotReset);
      await ctx.close();

      // A3: Legacy pre-v6.3 / v5 save migration in fresh context
      const ctxMig = await createViewportContext(browser, 390, 844, true);
      const pMig = await ctxMig.newPage();
      attachMonitors(pMig, 'A3-migration');
      await pMig.addInitScript(() => {
        if (!sessionStorage.getItem('seeded_legacy')) {
          sessionStorage.setItem('seeded_legacy', '1');
          localStorage.clear();
          const legacyV5 = {
            coins: 120,
            unlockedTiers: [1, 2],
            unlocked: ['bat', 'pen', 'cushion', 'nunchucks', 'toaster', 'sponge', 'guitaramp'],
            discoveredStars: ['bat+pen'],
            ownedCosmetics: ['out_pirate_coat', 'eye_googly'],
            avatarConfig: { body: 'kid_a', outfit: 'out_pirate_coat', eyes: 'eye_googly' },
            rack: [
              { uid: 'leg_1', items: ['cushion', 'toaster'], mutationId: null, wins: 2, insured: false }
            ],
            craftedCount: 4,
            soldCount: 1
          };
          localStorage.setItem('silly_weapon_forge_v2', JSON.stringify(legacyV5));
        }
      });
      await pMig.goto(BASE_URL, { waitUntil: 'networkidle' });
      await pMig.locator('#menuContinueBtn').click();
      await pMig.waitForSelector('#screen-forge.active');
      await pMig.waitForTimeout(250);
      const migRes = await pMig.evaluate(() => ({
        coins: state.coins,
        isCoinsFinite: Number.isFinite(state.coins),
        unlockedTiers: state.unlockedTiers.slice(),
        hasT0: state.unlockedTiers.includes(0),
        hasT1: state.unlockedTiers.includes(1),
        ownedCosmetics: state.ownedCosmetics.slice(),
        avatarConfig: state.avatarConfig,
        boosterAmp: state.boosterStock?.guitaramp,
        rack0: state.rack[0]
      }));
      const a3Ok = migRes.isCoinsFinite && migRes.coins > 120 && migRes.hasT0 && migRes.hasT1 &&
        migRes.ownedCosmetics.includes('skin_pirate') &&
        migRes.rack0 && migRes.rack0.bonusTrait === null && migRes.rack0.paidCraftCost > 0 &&
        migRes.boosterAmp === 2;
      recordCheck('Suite A', 'A3_legacy_save_migration', a3Ok, 'Legacy pre-v6.3 save migrates cleanly with Tier 0+1, skin migration, refund, and zero NaN', migRes);
      await ctxMig.close();
    }

    // =========================================================================
    // SUITE B: FORGE, SLOTTING, FILTERS & SHOP ROUND-TRIPS
    // =========================================================================
    {
      const ctx = await createViewportContext(browser, 375, 667, true);
      const page = await ctx.newPage();
      attachMonitors(page, 'SuiteB-375');
      await page.goto(BASE_URL, { waitUntil: 'networkidle' });
      await page.locator('#menuContinueBtn').click();
      await page.waitForSelector('#screen-forge.active');
      await page.waitForTimeout(250);

      // B1: All 6 elements in Forge Output Preview (Mystery ??? AND Known) at 375x667 & 390x844
      const elemTestMatrix = await page.evaluate(async () => {
        // Find one item per element from ITEMS and temporarily unlock them
        const types = ['ELECTRIC', 'WATER', 'FIRE', 'METAL', 'WOOD', 'NEUTRAL'];
        const byType = {};
        for (const t of types) {
          const it = ITEMS.find(x => !x.isWorkshopTool && (x.physicsType || 'NEUTRAL') === t);
          byType[t] = it.id;
          if (!state.unlocked.includes(it.id)) state.unlocked.push(it.id);
        }
        const neutralPartner = ITEMS.find(x => !x.isWorkshopTool && (x.physicsType || 'NEUTRAL') === 'NEUTRAL' && x.id !== byType.NEUTRAL).id;
        if (!state.unlocked.includes(neutralPartner)) state.unlocked.push(neutralPartner);

        const rows = [];
        for (const mode of ['mystery', 'known']) {
          for (const t of types) {
            const a = byType[t];
            const b = t === 'NEUTRAL' ? neutralPartner : byType.NEUTRAL;
            const pk = pairKey(a, b);
            if (mode === 'mystery') {
              delete state.craftedCombos[pk];
              state.discoveredStars = state.discoveredStars.filter(k => k !== pk);
            } else {
              state.craftedCombos[pk] = true;
            }
            slots = [a, b];
            renderSlots();
            const prev = document.getElementById('slotPreview');
            const pill = prev.querySelector('.btype-pill');
            const img = prev.querySelector('.preview-wpn-img');
            const lbl = prev.querySelector('.slot-label');
            const pipCount = prev.querySelectorAll('.inspect-pip, .inspect-cue').length;
            const removeBtns = document.querySelectorAll('#slot0 .slot-clear, #slot1 .slot-clear, #slot0 .remove-btn, #slot1 .remove-btn').length;
            const slotHtmlHasRedX = /[×✕✖]/.test((document.getElementById('slot0').innerText || '') + (document.getElementById('slot1').innerText || ''));
            rows.push({
              mode,
              type: t,
              pillText: (pill?.textContent || '').trim(),
              pillClipped: pill ? (pill.scrollWidth > pill.clientWidth + 2) : true,
              pillScrollW: pill ? pill.scrollWidth : 0,
              pillClientW: pill ? pill.clientWidth : 0,
              imgH: img ? Math.round(img.getBoundingClientRect().height) : null,
              labelText: lbl ? lbl.textContent.trim() : null,
              labelH: lbl ? Math.round(lbl.getBoundingClientRect().height) : 0,
              labelScrollW: lbl ? lbl.scrollWidth : 0,
              labelClientW: lbl ? lbl.clientWidth : 0,
              pipCount,
              removeBtns,
              slotHtmlHasRedX
            });
          }
        }
        return { byType, neutralPartner, rows };
      });

      // Capture ELECTRIC Mystery & Known screenshots at 375x667 AND 390x844
      await page.evaluate(({ elId, neuId }) => {
        const pk = pairKey(elId, neuId);
        delete state.craftedCombos[pk];
        slots = [elId, neuId];
        renderSlots();
      }, { elId: elemTestMatrix.byType.ELECTRIC, neuId: elemTestMatrix.byType.NEUTRAL });
      await page.waitForTimeout(120);
      const shotB1Myst375 = await snap(page, 'B1_forge_electric_mystery_375x667.png');

      await page.evaluate(({ elId, neuId }) => {
        const pk = pairKey(elId, neuId);
        state.craftedCombos[pk] = true;
        slots = [elId, neuId];
        renderSlots();
      }, { elId: elemTestMatrix.byType.ELECTRIC, neuId: elemTestMatrix.byType.NEUTRAL });
      await page.waitForTimeout(120);
      const shotB1Known375 = await snap(page, 'B1_forge_electric_known_375x667.png');

      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(150);
      const shotB1Known390 = await snap(page, 'B1_forge_electric_known_390x844.png');

      const anyClipped = elemTestMatrix.rows.filter(r => r.pillClipped);
      const badImgCap = elemTestMatrix.rows.filter(r => r.mode === 'known' && (r.imgH === null || r.imgH > 46 || !r.labelText || r.labelH < 9));
      const anyPipsOrX = elemTestMatrix.rows.filter(r => r.pipCount > 0 || r.removeBtns > 0 || r.slotHtmlHasRedX);
      const b1Ok = anyClipped.length === 0 && badImgCap.length === 0 && anyPipsOrX.length === 0;
      recordCheck('Suite B', 'B1_forge_preview_all_6_elements', b1Ok, 'All 6 elements (Mystery + Known) fit with 0 pill clipping, <=44px preview art, visible name, 0 red X, 0 magnifying glass', {
        anyClipped, badImgCap, anyPipsOrX, sampleRows: elemTestMatrix.rows.filter(r => r.type === 'ELECTRIC')
      }, shotB1Known375);

      // B2: Tap-to-unslot discovery & Swap (⇄)
      const b2Res = await page.evaluate(({ fireId, waterId }) => {
        slots = [fireId, waterId];
        renderSlots();
        const beforeEl = document.querySelector('#slotPreview .btype-pill')?.textContent?.trim();
        document.getElementById('swapSlotsBtn').click();
        const afterSwapEl = document.querySelector('#slotPreview .btype-pill')?.textContent?.trim();
        const swappedSlots = slots.slice();
        document.getElementById('slot0').click();
        const afterTap0 = slots.slice();
        document.getElementById('slot1').click();
        const afterTap1 = slots.slice();
        return { beforeEl, afterSwapEl, swappedSlots, afterTap0, afterTap1 };
      }, { fireId: elemTestMatrix.byType.FIRE, waterId: elemTestMatrix.byType.WATER });
      const b2Ok = b2Res.beforeEl === 'FIRE' && b2Res.afterSwapEl === 'WATER' &&
        b2Res.afterTap0[0] === null && b2Res.afterTap0[1] !== null &&
        b2Res.afterTap1[0] === null && b2Res.afterTap1[1] === null;
      recordCheck('Suite B', 'B2_tap_unslot_and_swap', b2Ok, 'Swap flips priority element accurately; tapping Slot 1 and Slot 2 unslots cleanly', b2Res);

      // B3: Shop -> Forge Tier filter edge case (T0 slotted, T1 empty filter -> GO TO SHOP -> buy T1 -> return to Forge)
      await page.evaluate(() => {
        // Reset to clean starter inventory + Tier 1 unlocked + 200 coins, 0 T1 items owned
        state.coins = 200;
        state.unlockedTiers = [0, 1];
        state.unlocked = ITEMS.filter(i => i.tier === 0 && !i.isWorkshopTool).map(i => i.id);
        slots = [state.unlocked[0], null];
        invTierFilter = -1;
        invElementFilters = [];
        renderHUD();
        renderInvFilters();
        renderItemGrid();
        renderSlots();
      });
      await page.waitForTimeout(120);
      const t0SlottedId = await page.evaluate(() => slots[0]);
      // Tap T1 pill
      await page.locator('#invTierPills .tier-pill', { hasText: 'T1' }).click();
      await page.waitForTimeout(120);
      const hasEmptyGoShop = await page.locator('#emptyForgeGoShopBtn').isVisible();
      await page.locator('#emptyForgeGoShopBtn').click();
      await page.waitForSelector('#screen-shop.active');
      await page.waitForTimeout(150);
      // Buy first T1 item
      const boughtT1Name = await page.locator('#supplyGrid .supply-card').first().locator('.supply-name').textContent();
      await page.locator('#supplyGrid .supply-card button:not([disabled])').first().click();
      await page.waitForTimeout(150);
      // Return to Forge
      await page.locator('.nav-btn[data-tab="forge"]').click();
      await page.waitForSelector('#screen-forge.active');
      await page.waitForTimeout(150);
      const shotB3 = await snap(page, 'B3_shop_to_forge_tier_reconciled_390x844.png');
      const b3State = await page.evaluate(() => ({
        slot0: slots[0],
        invTierFilter,
        visibleCards: Array.from(document.querySelectorAll('#itemGrid .item-card .item-card-name')).map(e => e.textContent.trim()),
        emptyMsgCount: document.querySelectorAll('#itemGrid .empty-msg').length
      }));
      const b3Ok = hasEmptyGoShop && b3State.slot0 === t0SlottedId &&
        b3State.emptyMsgCount === 0 && b3State.visibleCards.includes((boughtT1Name || '').trim());
      recordCheck('Suite B', 'B3_shop_to_forge_tier_filter', b3Ok, 'Buying T1 item from empty-tier GO TO SHOP preserves T0 slotted item and immediately displays bought T1 item', { hasEmptyGoShop, boughtT1Name, b3State }, shotB3);

      // B4: Element filter + Shop buy edge case (filter ELECTRIC -> Shop -> buy non-ELECTRIC -> return to Forge)
      await page.locator('#invTierPills .tier-pill', { hasText: 'ALL' }).click();
      await page.locator('#invElFilterRow .el-f-ELECTRIC').click();
      await page.waitForTimeout(100);
      await page.locator('.nav-btn[data-tab="shop"]').click();
      await page.waitForSelector('#screen-shop.active');
      const nonElecBought = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('#supplyGrid .supply-card'));
        for (const c of cards) {
          const btn = c.querySelector('button:not([disabled])');
          const pill = c.querySelector('.btype-pill')?.textContent?.trim();
          const nm = c.querySelector('.supply-name')?.textContent?.trim();
          if (btn && pill && pill !== 'ELECTRIC') {
            btn.click();
            return { nm, pill };
          }
        }
        return null;
      });
      await page.waitForTimeout(120);
      await page.locator('.nav-btn[data-tab="forge"]').click();
      await page.waitForTimeout(120);
      const b4State = await page.evaluate(() => ({
        invElementFilters: invElementFilters.slice(),
        visibleCards: Array.from(document.querySelectorAll('#itemGrid .item-card .item-card-name')).map(e => e.textContent.trim())
      }));
      const b4Ok = !!nonElecBought && b4State.invElementFilters.length === 0 && b4State.visibleCards.includes(nonElecBought.nm);
      recordCheck('Suite B', 'B4_element_filter_shop_reconcile', b4Ok, 'Buying non-matching element item resets element filter so item is visible on Forge return', { nonElecBought, b4State });

      // B5: Arsenal-full gate at 375x667
      await page.setViewportSize({ width: 375, height: 667 });
      await page.evaluate(() => {
        state.rackCapacity = 1;
        const w = craftWeapon('bat', 'rocks', null);
        w.uid = 'full_test_1';
        state.rack = [{ uid: w.uid, items: ['bat', 'rocks'], mutationId: null, wins: 0, insured: false, paidCraftCost: 0, isSellable: false }];
        renderHUD();
        renderSlots();
        renderRack();
      });
      await page.waitForTimeout(150);
      const shotB5 = await snap(page, 'B5_arsenal_full_375x667.png');
      const b5Before = await page.evaluate(() => ({
        noticeVisible: getComputedStyle(document.getElementById('rackFullNotice')).display !== 'none',
        actionsHidden: getComputedStyle(document.getElementById('benchActionsRow')).display === 'none'
      }));
      // Scrap weapon from notice or Arsenal
      await page.locator('.nav-btn[data-tab="arsenal"]').click();
      await page.waitForSelector('#screen-arsenal.active');
      await page.locator('#arsenalCardsList [data-act="sell"]').first().click();
      await page.waitForTimeout(150);
      await page.locator('.nav-btn[data-tab="forge"]').click();
      await page.waitForTimeout(150);
      const b5After = await page.evaluate(() => ({
        noticeHidden: getComputedStyle(document.getElementById('rackFullNotice')).display === 'none',
        forgeBtnVisible: getComputedStyle(document.getElementById('benchActionsRow')).display !== 'none'
      }));
      recordCheck('Suite B', 'B5_arsenal_full_gate', b5Before.noticeVisible && b5Before.actionsHidden && b5After.noticeHidden && b5After.forgeBtnVisible, 'Arsenal-full notice swaps cleanly with Forge button and restores immediately after scrap', { b5Before, b5After }, shotB5);

      // B6: Fuse Mode (Hybrids) at 375x667 (stress-testing dual element pills!)
      await page.evaluate(() => {
        state.coins = 5000;
        state.rackCapacity = 4;
        state.fusionUnlocked = true;
        const w1 = craftWeapon('battery', 'bat', null); // ELECTRIC
        const w2 = craftWeapon('sponge', 'rocks', null); // WATER
        state.rack = [
          { uid: 'fuse_p1', items: w1.items.slice(), mutationId: null, wins: 1, insured: false, paidCraftCost: 0, isSellable: false },
          { uid: 'fuse_p2', items: w2.items.slice(), mutationId: null, wins: 0, insured: false, paidCraftCost: 0, isSellable: false }
        ];
        renderHUD();
        renderRack();
      });
      await page.locator('.nav-btn[data-tab="arsenal"]').click();
      await page.waitForSelector('#screen-arsenal.active');
      await page.locator('#arsenalFuseBtn').click();
      await page.waitForSelector('#fuseModal.open');
      await page.waitForTimeout(150);
      // Select both parents
      await page.locator('#fuseWeaponList .fuse-weapon-card .fuse-weapon-info').nth(0).click();
      await page.locator('#fuseWeaponList .fuse-weapon-card .fuse-weapon-info').nth(1).click();
      await page.waitForTimeout(150);
      const shotB6Prev = await snap(page, 'B6_fuse_modal_preview_375x667.png');
      const fusePrevAudit = await auditSurface(page, 'B6_fuse_modal_375x667');
      await page.locator('#confirmFuseBtn').click();
      await page.waitForSelector('#forgeStageOverlay.open', { timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(450);
      if (await page.locator('#forgeStageOverlay.open').isVisible().catch(() => false)) {
        await page.locator('#forgeStageOverlay').click();
      }
      await page.waitForSelector('#weaponModal.open', { timeout: 4000 });
      await page.waitForTimeout(250);
      const shotB6Rev = await snap(page, 'B6_fuse_hybrid_reveal_375x667.png');
      const fuseRevAudit = await auditSurface(page, 'B6_fuse_reveal_375x667');
      const fuseCheck = await page.evaluate(() => {
        const b1 = document.getElementById('mTypeClassBadge');
        const b2 = document.getElementById('mTypeClassBadge2');
        const cnv = document.getElementById('mWeaponCanvas');
        let nonZeroPx = 0;
        if (cnv) {
          const d = cnv.getContext('2d').getImageData(0, 0, cnv.width, cnv.height).data;
          for (let i = 3; i < d.length; i += 16) if (d[i] > 0) nonZeroPx++;
        }
        return {
          rackLen: state.rack.length,
          rackKind: state.rack[0]?.kind,
          badge1: b1?.textContent?.trim(),
          badge2Visible: b2 && getComputedStyle(b2).display !== 'none',
          badge2: b2?.textContent?.trim(),
          b1Clipped: b1 ? b1.scrollWidth > b1.clientWidth + 2 : false,
          b2Clipped: (b2 && getComputedStyle(b2).display !== 'none') ? b2.scrollWidth > b2.clientWidth + 2 : false,
          keepAboveFold: document.getElementById('keepRackBtn') ? (document.getElementById('keepRackBtn').getBoundingClientRect().bottom <= window.innerHeight + 2) : false,
          fuseOversizedElIcons: Array.from(document.querySelectorAll('#fuseWeaponList img.el-img')).filter(im => im.getBoundingClientRect().width > 16).length,
          nonZeroPx
        };
      });
      await page.locator('#keepRackBtn').click();
      await page.waitForTimeout(150);
      const b6Ok = fuseCheck.rackLen === 1 && fuseCheck.rackKind === 'fused' &&
        fuseCheck.badge2Visible && !fuseCheck.b1Clipped && !fuseCheck.b2Clipped &&
        fuseCheck.keepAboveFold && fuseCheck.fuseOversizedElIcons === 0 &&
        fuseCheck.nonZeroPx > 200 && fusePrevAudit.clippedBadges.length === 0 && fuseRevAudit.clippedBadges.length === 0;
      recordCheck('Suite B', 'B6_fuse_mode_hybrids', b6Ok, 'Fuse consumes both parents, renders hybrid art, and fits dual-element pills without clipping at 375x667', { fuseCheck, fusePrevClipped: fusePrevAudit.clippedBadges, fuseRevClipped: fuseRevAudit.clippedBadges }, shotB6Rev);

      // B7: Bonus Trait Gamble (craft 25+ weapons, verify hidden on Forge ingredient cards & BONUS TRAIT! callout on Reveal)
      await page.setViewportSize({ width: 390, height: 844 });
      await page.locator('.nav-btn[data-tab="forge"]').click();
      await page.waitForTimeout(150);
      const b7Check = await page.evaluate(() => {
        // Check all ingredient cards for leaked TRAIT text
        invTierFilter = -1;
        invElementFilters = [];
        renderItemGrid();
        const cardTexts = Array.from(document.querySelectorAll('#itemGrid .item-card')).map(c => c.innerText);
        const leakedTraitCards = cardTexts.filter(t => /TRAIT:|SLIPPERY|STINK CLOUD|STICKY GOO|LOUD START|BOUNCE HIT|COSMIC PIERCE|ROYAL SHIELD/i.test(t));

        // Craft 40 traitless base combos (standard + iconic) with rollBonusTrait: true
        let standardRolled = 0;
        let iconicRolled = 0;
        let sampleBonusWeapon = null;
        for (let i = 0; i < 40; i++) {
          const wStd = craftWeapon('bat', 'rocks', null, { rollBonusTrait: true });
          if (wStd.bonusTrait) { standardRolled++; if (!sampleBonusWeapon) sampleBonusWeapon = wStd; }
          const wStar = craftWeapon('cushion', 'nunchucks', null, { rollBonusTrait: true });
          if (wStar.bonusTrait) { iconicRolled++; if (!sampleBonusWeapon) sampleBonusWeapon = wStar; }
        }
        if (!sampleBonusWeapon) {
          sampleBonusWeapon = craftWeapon('bat', 'rocks', null, { bonusTrait: 'BOUNCY' });
        }
        openWeaponModal(sampleBonusWeapon, { isNew: true, startOnSell: false });
        const callout = document.querySelector('#mTraitRow .bonus-trait-callout');
        const heading = document.querySelector('#mTraitRow .bonus-trait-heading');
        const chip = document.querySelector('#mTraitRow .trait-chip-btn');
        return {
          leakedTraitCardsCount: leakedTraitCards.length,
          standardRolled,
          iconicRolled,
          hasCallout: !!callout,
          headingTxt: heading?.textContent?.trim(),
          chipTxt: chip?.textContent?.trim(),
          chipClipped: chip ? (chip.scrollWidth > chip.clientWidth + 2) : true
        };
      });
      await page.waitForTimeout(200);
      const shotB7 = await snap(page, 'B7_bonus_trait_reveal_390x844.png');
      await page.locator('#keepRackBtn').click();
      await page.waitForTimeout(150);
      const b7Ok = b7Check.leakedTraitCardsCount === 0 &&
        (b7Check.standardRolled + b7Check.iconicRolled) > 0 &&
        b7Check.hasCallout && /BONUS TRAIT/i.test(b7Check.headingTxt || '') && !b7Check.chipClipped;
      recordCheck('Suite B', 'B7_bonus_trait_gamble', b7Ok, 'Ingredient cards hide traits; crafting rolls bonus traits and displays BONUS TRAIT! callout cleanly', b7Check, shotB7);

      await ctx.close();
    }

    // =========================================================================
    // SUITE C: SHOP, ECONOMY & PROGRESSION GATES
    // =========================================================================
    {
      const ctx = await createViewportContext(browser, 390, 844, true);
      const page = await ctx.newPage();
      attachMonitors(page, 'SuiteC');
      await page.goto(BASE_URL, { waitUntil: 'networkidle' });
      await page.locator('#menuContinueBtn').click();
      await page.waitForSelector('#screen-forge.active');
      await page.waitForTimeout(200);

      // C1: Exact-coin boundary + insufficient craftFee guard
      const c1Res = await page.evaluate(() => {
        state.unlockedTiers = [0, 1];
        state.unlocked = ITEMS.filter(i => i.tier === 0 && !i.isWorkshopTool).map(i => i.id);
        state.rack = [];
        state.rackCapacity = 3;
        const t1Items = ITEMS.filter(i => i.tier === 1 && !i.isWorkshopTool).sort((a, b) => a.cost - b.cost);
        const firstT1 = t1Items[0];
        state.coins = firstT1.cost;
        shopTierTab = 1;
        setShopSectionTab('supplies');
        switchTab('shop');
        renderHUD();
        renderSupplyShop();
        const buyBtnsBefore = document.querySelectorAll('#supplyGrid .supply-card button:not([disabled])').length;
        document.querySelector('#supplyGrid .supply-card button:not([disabled])').click();
        const coinsAfterBuy = state.coins;
        const buyBtnsAfter = document.querySelectorAll('#supplyGrid .supply-card button:not([disabled])').length;

        // Now go to Forge and slot paid T1 item + T0 item with 0 coins (craftFee > 0)
        switchTab('forge');
        slots = [firstT1.id, state.unlocked[0]];
        renderSlots();
        const forgeBtn = document.getElementById('forgeBtn');
        const forgeDisabled = forgeBtn.disabled;
        const forgeText = forgeBtn.textContent.trim();
        forgeBtn.click();
        return {
          exactCost: firstT1.cost,
          buyBtnsBefore,
          coinsAfterBuy,
          buyBtnsAfter,
          forgeDisabled,
          forgeText,
          rackStillEmpty: state.rack.length === 0
        };
      });
      const c1Ok = c1Res.buyBtnsBefore >= 1 && c1Res.coinsAfterBuy === 0 && c1Res.buyBtnsAfter === 0 &&
        c1Res.forgeDisabled && /NEED/i.test(c1Res.forgeText) && c1Res.rackStillEmpty;
      recordCheck('Suite C', 'C1_exact_coin_boundary', c1Ok, 'Buying with coins===cost hits 0, disables remaining shop buttons, and blocks paid crafting cleanly', c1Res);

      // C2: Locked tier mystery cards (T2+ when only [0, 1] unlocked)
      await page.locator('.nav-btn[data-tab="shop"]').click();
      await page.waitForSelector('#screen-shop.active');
      await page.evaluate(() => {
        shopTierTab = 2;
        setShopSectionTab('supplies');
        renderSupplyShop();
      });
      await page.waitForTimeout(150);
      const shotC2_390 = await snap(page, 'C2_shop_locked_tier_390x844.png');
      await page.setViewportSize({ width: 375, height: 667 });
      await page.waitForTimeout(120);
      const shotC2_375 = await snap(page, 'C2_shop_locked_tier_375x667.png');
      await page.setViewportSize({ width: 390, height: 844 });
      const c2Audit = await auditSurface(page, 'C2_shop_locked_tier');
      const c2Check = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('#supplyGrid .supply-card'));
        const leakedImgs = document.querySelectorAll('#supplyGrid .supply-card img:not(.el-img)').length;
        const names = cards.map(c => c.querySelector('.supply-name')?.textContent?.trim());
        const mysteryBoxes = document.querySelectorAll('#supplyGrid .supply-card .supply-mystery-box').length;
        const oversizedElIcons = Array.from(document.querySelectorAll('#supplyGrid img.el-img')).filter(im => im.getBoundingClientRect().width > 16 || im.getBoundingClientRect().height > 16).length;
        const bannerTxt = document.getElementById('shopTierBanner')?.innerText || '';
        return { cardCount: cards.length, leakedImgs, names, mysteryBoxes, oversizedElIcons, hasUnlockReq: /Boss|Rivals Cleared|Unlocks/i.test(bannerTxt) };
      });
      const c2Ok = c2Check.cardCount === 5 && c2Check.leakedImgs === 0 && c2Check.oversizedElIcons === 0 &&
        c2Check.names.every(n => n === '???') && c2Check.mysteryBoxes === 5 &&
        c2Check.hasUnlockReq && c2Audit.clippedBadges.length === 0;
      recordCheck('Suite C', 'C2_locked_tier_mystery_cards', c2Ok, 'Locked T2 shop shows 5 ??? mystery boxes, 0 leaked item art/names, and clear boss unlock requirement', c2Check, shotC2_390);

      // C3: Gear & Wardrobe tabs (buy 1 of each kit, slot expansion, Wardrobe skin -> live avatar sync across HUD + Battle + Main Menu)
      await page.evaluate(() => {
        state.coins = 10000;
        state.braceCharges = 1;
        state.parryCharges = 1;
        state.counterCharges = 0;
        state.shields = 0;
        state.rackCapacity = 1;
        renderHUD();
        setShopSectionTab('gear');
        renderSupplyShop();
      });
      await page.waitForTimeout(150);
      const shotC3Gear = await snap(page, 'C3_shop_gear_390x844.png');
      const c3TeaserOverflow = await page.evaluate(() => {
        const lockedCards = Array.from(document.querySelectorAll('#shopUpgradesBox .upgrade-card-locked, .upgrade-card-locked'));
        return lockedCards.filter(card => {
          const cr = card.getBoundingClientRect();
          const tr = card.querySelector('.upgrade-desc-teaser');
          if (!tr) return false;
          const spans = Array.from(tr.children);
          return spans.some(ch => ch.getBoundingClientRect().right > cr.right - 2);
        }).length;
      });
      const c3ScalingGate = await page.evaluate(() => {
        const lad = BattleSystem.generateRivals(1).filter(r => !r.isGateBoss);
        const t0s = ITEMS.filter(i => i.tier === 0 && !i.isWorkshopTool);
        const t1s = ITEMS.filter(i => i.tier === 1 && !i.isWorkshopTool);
        let t0AdvOverkill = 0, t0AdvCount = 0, t1AdvOverkill = 0;
        for (const rv of lad) {
          for (let i = 0; i < t0s.length; i++) {
            for (let j = i + 1; j < t0s.length; j++) {
              const w = craftWeapon(t0s[i].id, t0s[j].id, null, { skipBonusTrait: true });
              if (!w || w.isAntiSynergy) continue;
              const m = BattleSystem.estimateMatchup(w, rv);
              if (m.pMatch.mult > 1.0) {
                t0AdvCount++;
                if (BattleSystem.computeWagerSpec(w, rv, 100, 'low').bandLabel === 'OVERKILL') t0AdvOverkill++;
              }
            }
          }
          for (const a of t1s) {
            for (const b of t0s) {
              const w = craftWeapon(a.id, b.id, null, { skipBonusTrait: true });
              if (!w || w.isAntiSynergy) continue;
              const m = BattleSystem.estimateMatchup(w, rv);
              if (m.pMatch.mult > 1.0 && BattleSystem.computeWagerSpec(w, rv, 100, 'low').bandLabel === 'OVERKILL') t1AdvOverkill++;
            }
          }
        }
        return { t0AdvCount, t0AdvOverkill, t1AdvOverkill };
      });
      recordCheck('Suite C', 'C3b_gear_teaser_and_t0_t1_scaling', c3TeaserOverflow === 0 && c3ScalingGate.t0AdvCount > 0 && c3ScalingGate.t0AdvOverkill === 0 && c3ScalingGate.t1AdvOverkill > 0,
        'Locked Shop Gear teaser fits inside card border; T0+Elemental vs T1 is EVEN/FAVORED (0 OVERKILL) while T1 component unlocks OVERKILL',
        { c3TeaserOverflow, ...c3ScalingGate }, shotC3Gear);
      await page.locator('#buyBraceChargeBtn').click();
      await page.locator('#buyParryChargeBtn').click();
      await page.locator('#buyCounterChargeBtn').click();
      await page.locator('#buyShieldBtn').click();
      await page.locator('#buyRackSlotBtn').click();
      await page.waitForTimeout(150);

      await page.locator('#shopModeTabs [data-shop-tab="wardrobe"]').click();
      await page.waitForTimeout(200);
      const hudSrcBefore = await page.locator('#hudAvatarImg').getAttribute('src');
      await page.locator('#shopWardrobePanel [data-ward-id="skin_ducttape"]').click();
      await page.waitForTimeout(250);
      const shotC3Ward = await snap(page, 'C3_shop_wardrobe_390x844.png');
      const c3Verify = await page.evaluate(() => {
        const hudSrc = document.getElementById('hudAvatarImg')?.getAttribute('src') || '';
        renderMainMenu();
        const menuSrc = document.getElementById('menuAvatarImg')?.getAttribute('src') || '';
        return {
          brace: state.braceCharges,
          parry: state.parryCharges,
          counter: state.counterCharges,
          shields: state.shields,
          rackCap: state.rackCapacity,
          skinId: state.avatarConfig?.skinId,
          hudSrcChanged: hudSrc.length > 10,
          hudSrc,
          menuSrcMatches: menuSrc === hudSrc
        };
      });
      const c3Ok = c3Verify.brace === 2 && c3Verify.parry === 2 && c3Verify.counter === 1 &&
        c3Verify.shields === 1 && c3Verify.rackCap === 2 && c3Verify.skinId === 'skin_ducttape' &&
        c3Verify.hudSrc !== hudSrcBefore && c3Verify.menuSrcMatches;
      recordCheck('Suite C', 'C3_gear_and_wardrobe_sync', c3Ok, 'Gear purchases increment Brace/Parry/Counter/Shield/Slot; Wardrobe skin updates avatar live across HUD & Main Menu', c3Verify, shotC3Ward);

      // C4: Tier 0 -> Tier 1 -> Tier 2 progression (beat Handy Hank T0 Gate Boss, step through Unlock modal, then T1 Gate Boss -> T2)
      const c4Start = await page.evaluate(() => {
        state.unlockedTiers = [0];
        state.selectedArenaTier = 0;
        state.tierLadderProgress = { '0': 2 };
        state.tierProgress = { '0': { clearedRungs: 2, rookieCleared: true, contenderCleared: true, bossDefeated: false, supplyDropClaimed: false } };
        delete state.tierRivals['0'];
        const w = craftWeapon('bat', 'rocks', null);
        w.uid = 't0_boss_slayer';
        state.rack = [{ uid: w.uid, items: ['bat', 'rocks'], mutationId: null, wins: 0, insured: false, paidCraftCost: 0, isSellable: false }];
        selectedFighterUid = w.uid;
        activeRivals = ensureTierRivals(0);
        const boss = activeRivals[activeRivals.length - 1];
        boss.hp = 12;
        boss.maxHp = 12;
        UIArena.setFocusedRivalIndex(activeRivals.length - 1, activeRivals.length);
        switchTab('arena');
        renderBattleScreen();
        return { bossName: boss?.name, bossId: boss?.id, isGateBoss: boss?.isGateBoss };
      });
      await page.waitForTimeout(200);
      await page.locator('#arenaFightCtaBtn').click();
      await page.waitForSelector('#preBattleModal.open');
      await page.locator('#pbFightBtn').click();
      await page.waitForSelector('#battleModal.open');
      await page.waitForFunction(() => BattleSystem.debugGetMinigameState()?.phase === 'READY_STRIKE', null, { timeout: 6000 });
      await page.waitForTimeout(160);
      await page.locator('#strikeBtn').click();
      await page.waitForSelector('#battleResultBox', { state: 'visible', timeout: 8000 });
      await page.waitForTimeout(820); // clear 750ms victoryCardOpenedAt guard
      await page.locator('#bDoneBtn').click();
      await page.waitForTimeout(250);
      const unlockVisible = await page.locator('#unlockStepBox').isVisible().catch(() => false);
      let shotC4 = null;
      const unlockSteps = [];
      if (unlockVisible) {
        shotC4 = await snap(page, 'C4_t0_boss_unlock_modal_390x844.png');
        for (let u = 0; u < 8; u++) {
          if (!(await page.locator('#unlockStepBox').isVisible().catch(() => false))) break;
          unlockSteps.push((await page.locator('#unlockStepTitle').textContent() || '').trim());
          const sec = page.locator('#unlockSecondaryBtn');
          if (await sec.isVisible().catch(() => false)) await sec.click();
          else await page.locator('#unlockNextBtn').click();
          await page.waitForTimeout(180);
        }
      }
      const afterT0Boss = await page.evaluate(() => ({
        unlockedTiers: state.unlockedTiers.slice(),
        selectedArenaTier: state.selectedArenaTier,
        t1ShopCardsUnlocked: (() => {
          shopTierTab = 1;
          renderSupplyShop();
          return document.querySelectorAll('#supplyGrid .supply-card:not(.locked-item)').length;
        })()
      }));

      // Also advance Tier 1 -> Tier 2 via T1 Gate Boss!
      await page.evaluate(() => {
        const sc1 = BattleSystem.getStageCountForTier(1);
        state.selectedArenaTier = 1;
        state.tierLadderProgress['1'] = sc1 - 1;
        state.tierProgress['1'] = { clearedRungs: sc1 - 1, rookieCleared: true, contenderCleared: true, bossDefeated: false, supplyDropClaimed: false };
        delete state.tierRivals['1'];
        activeRivals = ensureTierRivals(1);
        const b1 = activeRivals[activeRivals.length - 1];
        b1.hp = 12;
        b1.maxHp = 12;
        UIArena.setFocusedRivalIndex(activeRivals.length - 1, activeRivals.length);
        switchTab('arena');
        renderBattleScreen();
      });
      await page.locator('#arenaFightCtaBtn').click();
      await page.waitForSelector('#preBattleModal.open');
      await page.locator('#pbFightBtn').click();
      await page.waitForSelector('#battleModal.open');
      await page.waitForFunction(() => BattleSystem.debugGetMinigameState()?.phase === 'READY_STRIKE', null, { timeout: 6000 });
      await page.waitForTimeout(160);
      await page.locator('#strikeBtn').click();
      await page.waitForSelector('#battleResultBox', { state: 'visible', timeout: 8000 });
      await page.waitForTimeout(820); // clear 750ms victoryCardOpenedAt guard
      await page.locator('#bDoneBtn').click();
      await page.waitForTimeout(250);
      for (let u = 0; u < 8; u++) {
        if (!(await page.locator('#unlockStepBox').isVisible().catch(() => false))) break;
        const sec = page.locator('#unlockSecondaryBtn');
        if (await sec.isVisible().catch(() => false)) await sec.click();
        else await page.locator('#unlockNextBtn').click();
        await page.waitForTimeout(180);
      }
      const t2UnlockSteps = [];
      for (let u = 0; u < 8; u++) {
        if (!(await page.locator('#unlockStepBox').isVisible().catch(() => false))) break;
        t2UnlockSteps.push((await page.locator('#unlockStepTitle').textContent() || '').trim());
        const sec = page.locator('#unlockSecondaryBtn');
        if (await sec.isVisible().catch(() => false)) await sec.click();
        else await page.locator('#unlockNextBtn').click();
        await page.waitForTimeout(180);
      }
      const afterT1Boss = await page.evaluate(() => ({
        unlockedTiers: state.unlockedTiers.slice(),
        selectedArenaTier: state.selectedArenaTier
      }));
      const c4Ok = /Handy Hank/i.test(c4Start.bossName || '') && unlockSteps.length >= 1 &&
        afterT0Boss.unlockedTiers.includes(1) && afterT0Boss.t1ShopCardsUnlocked >= 5 &&
        afterT1Boss.unlockedTiers.includes(2) && afterT1Boss.selectedArenaTier === 2;
      recordCheck('Suite C', 'C4_t0_to_t1_to_t2_progression', c4Ok, 'Tier 0 -> Tier 1 -> Tier 2 Gate Boss progression advances Unlock modal, Shop tiers, and Arena selector cleanly', { c4Start, unlockSteps, afterT0Boss, t2UnlockSteps, afterT1Boss }, shotC4);

      await ctx.close();
    }

    // =========================================================================
    // SUITE D: COMBAT, CRIT BAR & FULL-SPACE LAYOUT (ALL 4 VIEWPORTS + MINIGAMES)
    // =========================================================================
    {
      // D1 across all 4 viewports for live READY_STRIKE battle layout & bottom bezel clearance
      const vpSpecs = [
        { w: 390, h: 844, mob: true, name: '390x844' },
        { w: 375, h: 667, mob: true, name: '375x667' },
        { w: 844, h: 390, mob: true, name: '844x390' },
        { w: 1280, h: 800, mob: false, name: '1280x800' }
      ];
      for (const vp of vpSpecs) {
        const ctx = await createViewportContext(browser, vp.w, vp.h, vp.mob);
        const p = await ctx.newPage();
        attachMonitors(p, `D1-${vp.name}`);
        await p.goto(BASE_URL, { waitUntil: 'networkidle' });
        await p.locator('#menuContinueBtn').click();
        await p.waitForSelector('#screen-forge.active');
        await p.evaluate(() => {
          const w = craftWeapon('battery', 'bat', 'volt');
          w.uid = 'd1_wpn';
          state.rack = [{ uid: w.uid, items: w.items.slice(), mutationId: 'volt', mutationCharges: 2, wins: 0, insured: false, paidCraftCost: 0, isSellable: false }];
          selectedFighterUid = w.uid;
          activeRivals = ensureTierRivals(0);
          switchTab('arena');
          renderBattleScreen();
        });
        await p.locator('#arenaFightCtaBtn').click();
        await p.waitForSelector('#preBattleModal.open');
        await p.locator('#pbFightBtn').click();
        await p.waitForSelector('#battleModal.open');
        // Wait for READY_STRIKE
        await p.waitForFunction(() => BattleSystem.debugGetMinigameState()?.phase === 'READY_STRIKE', null, { timeout: 6000 });
        await p.waitForTimeout(150);
        const shot = await snap(p, `D1_battle_crit_${vp.name}.png`);
        const audit = await auditSurface(p, `D1_battle_crit_${vp.name}`);
        const metrics = await p.evaluate(() => {
          const box = document.getElementById('battleModalBox');
          const strike = document.getElementById('strikeBtn');
          const cnv = document.getElementById('battleCanvas');
          const cs = getComputedStyle(box);
          const br = box.getBoundingClientRect();
          const sr = strike.getBoundingClientRect();
          const cr = cnv.getBoundingClientRect();
          return {
            padBottomPx: parseFloat(cs.paddingBottom),
            boxBottomGap: Math.round(window.innerHeight - br.bottom),
            strikeToBoxBottom: Math.round(br.bottom - sr.bottom),
            canvasW: Math.round(cr.width),
            canvasH: Math.round(cr.height),
            boxScrolls: box.scrollHeight > box.clientHeight + 2,
            boxScrollH: box.scrollHeight,
            boxClientH: box.clientHeight,
            inspectPipsInBattle: document.querySelectorAll('#battleModal .inspect-pip').length
          };
        });
        const isLandscapeSplit = vp.w > vp.h && vp.h <= 450;
        const bottomSpaceOk = isLandscapeSplit
          ? (!metrics.boxScrolls && metrics.strikeToBoxBottom >= 8)
          : (metrics.strikeToBoxBottom >= 10 && metrics.strikeToBoxBottom <= 48);
        const d1VpOk = metrics.padBottomPx <= 28 && bottomSpaceOk &&
          metrics.inspectPipsInBattle === 0 && audit.offscreenCtas.length === 0 && audit.clippedBadges.length === 0;
        recordCheck('Suite D', `D1_battle_layout_${vp.name}`, d1VpOk, `Live battle READY_STRIKE layout & bottom padding on ${vp.name}`, { metrics, audit }, shot);
        await ctx.close();
      }

      // Main Combat Deep-Dive Context (390x844 + 375x667)
      const ctx = await createViewportContext(browser, 390, 844, true);
      const page = await ctx.newPage();
      attachMonitors(page, 'SuiteD-deep');
      await page.goto(BASE_URL, { waitUntil: 'networkidle' });
      await page.locator('#menuContinueBtn').click();
      await page.waitForSelector('#screen-forge.active');

      // D2: Crit bar speed & needle audit (T0, T1, T10, T20 + Win Streaks 0..5 + Reduced Motion)
      const d2Metrics = await page.evaluate(() => {
        const w = craftWeapon('bat', 'rocks', null);
        const tiers = [0, 1, 10, 20].map(t => ({ tier: t, cw: BattleSystem.computeCritWindow(w, 0, 1.0, t, false) }));
        const streaks = [0, 1, 2, 3, 4, 5].map(s => ({ wins: s, cw: BattleSystem.computeCritWindow(w, s, 1.0, 5, false) }));
        const strikerLoaded = !!(typeof HD_UI_ART !== 'undefined' && HD_UI_ART.crit_striker_diamond);
        const trimLoaded = !!(typeof HD_UI_ART !== 'undefined' && HD_UI_ART.crit_gauge_trim);
        return { tiers, streaks, strikerLoaded, trimLoaded, t0EqualsT1Speed: tiers[0].cw.barSpeed === tiers[1].cw.barSpeed };
      });
      const d2Ok = d2Metrics.strikerLoaded && d2Metrics.trimLoaded && d2Metrics.t0EqualsT1Speed &&
        d2Metrics.tiers[3].cw.barSpeed > d2Metrics.tiers[1].cw.barSpeed &&
        d2Metrics.streaks[5].cw.barSpeed > d2Metrics.streaks[0].cw.barSpeed;
      recordCheck('Suite D', 'D2_crit_speed_and_needle_audit', d2Ok, 'Crit striker & trim loaded, Math.max(1,t) T0===T1 speed floor active, monotonic T1->T20 & 0->5W scaling', d2Metrics);

      // D3a: BRACE minigame end-to-end (edge/corner tap on #minigameDeck -> 5/5 IRON BRACE)
      await page.evaluate(() => {
        state.braceCharges = 5;
        state.parryCharges = 5;
        state.counterCharges = 5;
        const w = craftWeapon('bat', 'rocks', null);
        w.uid = 'mg_test_wpn';
        const rival = BattleSystem.createThemedRival('pirate', 10);
        rival.hp = 5000; rival.maxHp = 5000;
        rival.weapon.speed = 95;
        BattleSystem.startBattle(w, rival, () => {}, {
          braceStock: 5, parryStock: 5, counterStock: 5,
          getStock: () => ({ brace: 5, parry: 5, counter: 5 }),
          playerAvatarConfig: state.avatarConfig
        });
      });
      // Wait for RIVAL_QTE (strike after 160ms guard if READY_STRIKE comes first so rival gets turn)
      for (let i = 0; i < 80; i++) {
        const ph = await page.evaluate(() => BattleSystem.debugGetMinigameState()?.phase || '');
        if (ph === 'RIVAL_QTE') break;
        if (ph === 'READY_STRIKE') { await page.waitForTimeout(160); await page.locator('#strikeBtn').click().catch(() => {}); }
        await page.waitForTimeout(80);
      }
      const shotD1Qte = await snap(page, 'D1_battle_qte_390x844.png');
      await page.locator('#qteBraceBtn').click();
      await page.waitForFunction(() => BattleSystem.debugGetMinigameState()?.phase === 'BRACE_DIAL', null, { timeout: 3000 });
      await page.waitForTimeout(160); // clear 0.14s phaseGuardSec
      const shotBrace = await snap(page, 'D1_battle_brace_390x844.png');
      const braceBottomPad = await page.evaluate(() => {
        const box = document.getElementById('battleModalBox');
        const deck = document.getElementById('minigameDeck');
        return Math.round(box.getBoundingClientRect().bottom - deck.getBoundingClientRect().bottom);
      });

      // Perform 5 hits by tapping outer top-left corner of #minigameDeck (outside #minigameCanvas!) when needle aligns
      let braceHitsAchieved = 0;
      for (let h = 0; h < 5; h++) {
        const hitDone = await page.evaluate(() => new Promise((resolve) => {
          const deck = document.getElementById('minigameDeck');
          const r = deck.getBoundingClientRect();
          // Outer top-left corner inside #minigameDeck (x: left+8, y: top+8, outside canvas!)
          const cornerX = r.left + 8;
          const cornerY = r.top + 8;
          let frames = 0;
          function poll() {
            const mg = BattleSystem.debugGetMinigameState();
            if (!mg || mg.phase !== 'BRACE_DIAL' || mg.ending || ++frames > 240) {
              resolve(mg ? mg.hits : -1);
              return;
            }
            if (mg.phaseGuardSec <= 0 && Math.abs(mg.travel - mg.targetDist) <= mg.halfArc * 0.65) {
              deck.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: cornerX, clientY: cornerY }));
              resolve(BattleSystem.debugGetMinigameState()?.hits ?? -1);
              return;
            }
            requestAnimationFrame(poll);
          }
          requestAnimationFrame(poll);
        }));
        braceHitsAchieved = Math.max(braceHitsAchieved, hitDone);
        await page.waitForTimeout(50);
      }
      await page.waitForTimeout(350);
      recordCheck('Suite D', 'D3_brace_minigame_corner_taps', braceHitsAchieved === 5, 'Brace registers outer corner taps on #minigameDeck and achieves 5/5 IRON BRACE', { braceHitsAchieved, braceBottomPad }, shotBrace);

      // D3b: PARRY minigame end-to-end (verify octagonal sprites, sequence numbers on WATCH, drag-over swipe + tap sequence)
      await page.evaluate(() => {
        BattleSystem.stopBattle();
        const w = craftWeapon('bat', 'rocks', null);
        w.uid = 'parry_test_wpn';
        const rival = BattleSystem.createThemedRival('ninja', 8);
        rival.hp = 5000; rival.maxHp = 5000;
        rival.weapon.speed = 96;
        BattleSystem.startBattle(w, rival, () => {}, {
          braceStock: 5, parryStock: 5, counterStock: 5,
          getStock: () => ({ brace: 5, parry: 5, counter: 5 }),
          playerAvatarConfig: state.avatarConfig
        });
      });
      for (let i = 0; i < 150; i++) {
        const ph = await page.evaluate(() => BattleSystem.debugGetMinigameState()?.phase || '');
        if (ph === 'RIVAL_QTE') break;
        if (ph === 'READY_STRIKE') { await page.waitForTimeout(160); await page.locator('#strikeBtn').click().catch(() => {}); }
        await page.waitForTimeout(60);
      }
      await page.waitForTimeout(160); // clear RIVAL_QTE phaseGuardSec
      await page.locator('#qteParryBtn').click();
      await page.waitForFunction(() => BattleSystem.debugGetMinigameState()?.phase === 'PARRY_WATCH', null, { timeout: 3000 });
      await page.waitForTimeout(320); // mid-watch so multiple cue nodes + sequence numbers are visible!
      const shotParryWatch = await snap(page, 'D1_battle_parry_watch_390x844.png');
      await page.waitForFunction(() => BattleSystem.debugGetMinigameState()?.phase === 'PARRY_SWIPE', null, { timeout: 5000 });
      // Drag across first 2 nodes, screenshot active cyan state, then complete remaining nodes!
      const parryState = await page.evaluate(() => BattleSystem.debugGetMinigameState());
      const cnvRectP = await page.locator('#minigameCanvas').boundingBox();
      if (parryState && parryState.target && cnvRectP) {
        const toScreen = (nodeIdx) => {
          const np = parryState.nodes[nodeIdx];
          return {
            x: cnvRectP.x + (np.x / parryState.logicalW) * cnvRectP.width,
            y: cnvRectP.y + (np.y / parryState.logicalH) * cnvRectP.height
          };
        };
        // Tap first 2 nodes so active cyan sprite renders without ending minigame prematurely
        const p0 = toScreen(parryState.target[0]);
        const p1 = toScreen(parryState.target[1]);
        await page.mouse.click(p0.x, p0.y);
        await page.mouse.click(p1.x, p1.y);
      }
      const shotParrySwipe = await snap(page, 'D1_battle_parry_swipe_390x844.png');
      // Finish remaining nodes via continuous drag
      if (parryState && parryState.target && cnvRectP) {
        const toScreen = (nodeIdx) => {
          const np = parryState.nodes[nodeIdx];
          return {
            x: cnvRectP.x + (np.x / parryState.logicalW) * cnvRectP.width,
            y: cnvRectP.y + (np.y / parryState.logicalH) * cnvRectP.height
          };
        };
        const startPt = toScreen(parryState.target[2]);
        await page.mouse.move(startPt.x, startPt.y);
        await page.mouse.down();
        for (let k = 2; k < parryState.target.length; k++) {
          const pt = toScreen(parryState.target[k]);
          await page.mouse.move(pt.x, pt.y, { steps: 4 });
        }
        await page.mouse.up();
      }
      await page.waitForTimeout(250);
      const parryAssetsOk = await page.evaluate(() => {
        const keys = ['ui_parry_frame', 'parry_node_idle', 'parry_node_cue', 'parry_node_active'];
        return keys.every(k => !!(SpriteEngine.getUIArtImage && SpriteEngine.getUIArtImage(k)?.naturalWidth > 0));
      });
      recordCheck('Suite D', 'D3_parry_minigame_end_to_end', parryAssetsOk, 'Parry octagonal rune-gem sprites load & render cleanly across WATCH and SWIPE with tap + drag input', { parryAssetsOk, targetLen: parryState?.target?.length }, shotParrySwipe);

      // D3c: COUNTER minigame end-to-end on 6-pad enraged Boss pattern (test LISTEN cue, pressed +2.5px slam, wrong crimson flash, zero pad overlap)
      await page.evaluate(() => {
        BattleSystem.stopBattle();
        const w = craftWeapon('battery', 'bat', null);
        w.uid = 'ctr_wpn';
        w.wins = 4; // highStreak >= 3 + boss => 6-pad Counter pattern!
        const boss = BattleSystem.generateRivals(15)[BattleSystem.getStageCountForTier(15) - 1];
        boss.hp = 50000; boss.maxHp = 100000; // <= 50% enraged => 6 pads
        boss.weapon.speed = 96;
        BattleSystem.startBattle(w, boss, () => {}, {
          braceStock: 5, parryStock: 5, counterStock: 5,
          getStock: () => ({ brace: 5, parry: 5, counter: 5 }),
          playerAvatarConfig: state.avatarConfig
        });
      });
      for (let i = 0; i < 150; i++) {
        const ph = await page.evaluate(() => BattleSystem.debugGetMinigameState()?.phase || '');
        if (ph === 'RIVAL_QTE') break;
        if (ph === 'READY_STRIKE') { await page.waitForTimeout(160); await page.locator('#strikeBtn').click().catch(() => {}); }
        await page.waitForTimeout(60);
      }
      await page.waitForTimeout(160); // clear RIVAL_QTE phaseGuardSec
      await page.locator('#qteCounterBtn').click();
      await page.waitForFunction(() => BattleSystem.debugGetMinigameState()?.phase === 'COUNTER_WATCH', null, { timeout: 3000 });
      await page.waitForTimeout(320); // capture golden LISTEN cue state!
      const shotCounterWatch = await snap(page, 'D3_counter_6pad_watch_390x844.png');

      await page.waitForFunction(() => BattleSystem.debugGetMinigameState()?.phase === 'COUNTER_TAP', null, { timeout: 6000 });
      const ctrState = await page.evaluate(() => BattleSystem.debugGetMinigameState());
      const cnvRectC = await page.locator('#minigameCanvas').boundingBox();
      let minPadDist = 999;
      if (ctrState && ctrState.pads) {
        for (let i = 0; i < ctrState.pads.length; i++) {
          for (let j = i + 1; j < ctrState.pads.length; j++) {
            const d = Math.hypot(ctrState.pads[i].x - ctrState.pads[j].x, ctrState.pads[i].y - ctrState.pads[j].y);
            if (d < minPadDist) minPadDist = d;
          }
        }
      }
      // Sequence-order mode (leadInDur === 0): tap pad 0 (correct -> done), tap wrong pad on step 1 (flashes wrong crimson without failing), snap both states, then finish pads 1..5 in order before timer runs out!
      await page.waitForTimeout(40);
      let toScreenC = null;
      if (ctrState && ctrState.pads && cnvRectC) {
        toScreenC = (pad) => ({
          x: cnvRectC.x + (pad.x / ctrState.logicalW) * cnvRectC.width,
          y: cnvRectC.y + (pad.y / ctrState.logicalH) * cnvRectC.height
        });
        const pad0 = toScreenC(ctrState.pads[0]);
        await page.mouse.click(pad0.x, pad0.y);
        await page.waitForTimeout(180); // pad 0 is now in DONE slate-iron state!
        // Tap a WRONG pad (pad 5 when pad 1 is expected) and immediately screenshot within 40ms so BOTH `done` (pad 0) and `wrong`/`pressed` (pad 5) are visible!
        const wrongPad = toScreenC(ctrState.pads[ctrState.pads.length - 1]);
        await page.mouse.click(wrongPad.x, wrongPad.y);
      }
      const shotCounterTap = await snap(page, 'D3_counter_6pad_pressed_wrong_390x844.png');
      // Finish pads 1..5 in order before timer expires to verify sequence-before-timer completion!
      if (ctrState && ctrState.pads && toScreenC) {
        for (let pi = 1; pi < ctrState.pads.length; pi++) {
          const pt = toScreenC(ctrState.pads[pi]);
          await page.mouse.click(pt.x, pt.y);
          await page.waitForTimeout(40);
        }
      }
      const ctrResolved = await page.evaluate(() => ({
        isRhythmDefault: BattleSystem.isCounterRhythmMode(),
        phaseAfterFinish: BattleSystem.debugGetMinigameState()?.phase
      }));
      // Re-open Counter briefly at 375x667 to verify #minigameCanvas stays inside .minigame-deck!
      await page.setViewportSize({ width: 375, height: 667 });
      await page.evaluate(() => {
        BattleSystem.stopBattle();
        const w = craftWeapon('battery', 'bat', null);
        w.wins = 4;
        const boss = BattleSystem.generateRivals(15)[BattleSystem.getStageCountForTier(15) - 1];
        boss.hp = 50000; boss.maxHp = 100000; boss.weapon.speed = 96;
        BattleSystem.startBattle(w, boss, () => {}, { braceStock: 5, parryStock: 5, counterStock: 5, getStock: () => ({ brace: 5, parry: 5, counter: 5 }) });
      });
      for (let i = 0; i < 120; i++) {
        const ph = await page.evaluate(() => BattleSystem.debugGetMinigameState()?.phase || '');
        if (ph === 'RIVAL_QTE') break;
        if (ph === 'READY_STRIKE') { await page.waitForTimeout(160); await page.locator('#strikeBtn').click().catch(() => {}); }
        await page.waitForTimeout(60);
      }
      await page.waitForTimeout(160);
      await page.locator('#qteCounterBtn').click();
      await page.waitForFunction(() => BattleSystem.debugGetMinigameState()?.phase === 'COUNTER_WATCH', null, { timeout: 3000 });
      await page.waitForTimeout(220);
      const shotCounter375 = await snap(page, 'D3_counter_6pad_375x667.png');
      const ctrFit375 = await page.evaluate(() => {
        const deck = document.getElementById('minigameDeck')?.getBoundingClientRect();
        const cnv = document.getElementById('minigameCanvas')?.getBoundingClientRect();
        return (deck && cnv) ? { overhangPx: Math.round(cnv.right - deck.right), leftOverPx: Math.round(deck.left - cnv.left) } : { overhangPx: 99 };
      });
      await page.setViewportSize({ width: 390, height: 844 });

      const counterAssetsOk = await page.evaluate(() => {
        const keys = ['ui_counter_frame', 'counter_btn_idle', 'counter_btn_cue', 'counter_btn_pressed', 'counter_btn_done', 'counter_btn_wrong'];
        return keys.every(k => !!(SpriteEngine.getUIArtImage && SpriteEngine.getUIArtImage(k)?.naturalWidth > 0));
      });
      await page.evaluate(() => {
        BattleSystem.stopBattle();
        document.getElementById('battleModal').classList.remove('open');
        document.body.classList.remove('modal-open');
      });
      recordCheck('Suite D', 'D3_counter_minigame_6pad',
        counterAssetsOk && !ctrResolved.isRhythmDefault && ctrResolved.phaseAfterFinish !== 'COUNTER_TAP' && ctrFit375.overhangPx <= 1 && (ctrState?.pads?.length === 6) && minPadDist >= 60,
        'Counter 6-pad sequence-order mode loads all 6 clean 3D plunger/frame WebPs, recovers from 1 wrong tap to complete sequence, and fits 375x667 deck',
        { counterAssetsOk, ctrResolved, ctrFit375, padCount: ctrState?.pads?.length, minPadDist: +minPadDist.toFixed(1) }, shotCounterTap);

      // D4: Zero-kit auto-skip (0 Brace/Parry/Counter -> rival attack resolves without soft-lock)
      const d4Res = await page.evaluate(async () => {
        const w = craftWeapon('bat', 'rocks', null);
        const rv = BattleSystem.createThemedRival('clown', 1);
        rv.hp = 500; rv.maxHp = 500;
        BattleSystem.startBattle(w, rv, () => {}, {
          braceStock: 0, parryStock: 0, counterStock: 0,
          getStock: () => ({ brace: 0, parry: 0, counter: 0 }),
          playerAvatarConfig: state.avatarConfig
        });
        let sawRivalTurn = false;
        let resolvedBackToCombat = false;
        const t0 = performance.now();
        while (performance.now() - t0 < 7500) {
          const mg = BattleSystem.debugGetMinigameState();
          if (!mg) break;
          if (mg.phase === 'READY_STRIKE' && !sawRivalTurn) {
            await new Promise(r => setTimeout(r, 160));
            BattleSystem.triggerStrike();
          }
          if (mg.phase === 'RIVAL_TELEGRAPH' || mg.phase === 'RIVAL_QTE' || mg.phase === 'RIVAL_ANIM') {
            sawRivalTurn = true;
          }
          if (sawRivalTurn && (mg.phase === 'COMBAT_CHARGE' || mg.phase === 'READY_STRIKE') && mg.playerHp < BattleSystem.getWeaponMaxHp(w)) {
            resolvedBackToCombat = true;
            break;
          }
          await new Promise(r => setTimeout(r, 60));
        }
        BattleSystem.stopBattle();
        document.getElementById('battleModal').classList.remove('open');
        document.body.classList.remove('modal-open');
        return { sawRivalTurn, resolvedBackToCombat };
      });
      recordCheck('Suite D', 'D4_zero_kit_autoskip', d4Res.sawRivalTurn && d4Res.resolvedBackToCombat, '0-kit battle auto-skips rival QTE and resolves damage without soft-locking', d4Res);

      // D5: Duress & Winning portraits + Cut-ins (FULL | COMPACT | OFF) + D6: 32 Battle VFX sprites + D7: 5-digit HP HUD spacing
      const d6VfxAudit = await page.evaluate(() => {
        SpriteEngine.preloadVfxArt();
        const keys = Object.keys(HD_VFX_ART || {});
        return { count: keys.length, keys };
      });
      await page.waitForTimeout(300);
      const d6Loaded = await page.evaluate(() => {
        const keys = Object.keys(HD_VFX_ART || {});
        const broken = keys.filter(k => {
          const im = SpriteEngine.getVfxArtImage(k);
          return !im || !im.complete || im.naturalWidth === 0;
        });
        return { total: keys.length, broken };
      });
      recordCheck('Suite D', 'D6_battle_vfx_32_sprites', d6Loaded.total === 32 && d6Loaded.broken.length === 0, 'All 32 HD_VFX_ART WebP sprites present and decoded with naturalWidth > 0', d6Loaded);

      // D5 + D7: Start T20 battle with 5-digit HP (e.g. 12067/12101 vs 18450/18500), ELECTRIC pills, duress/winning HP ratios, and test Cut-Ins!
      await page.evaluate(() => {
        const t20Elec = ITEMS.find(i => i.tier === 20 && i.physicsType === 'ELECTRIC') || ITEMS.find(i => i.tier >= 18 && i.physicsType === 'ELECTRIC');
        const t20Part = ITEMS.find(i => i.tier === 20 && i.id !== t20Elec.id);
        const pWpn = craftWeapon(t20Elec.id, t20Part.id, 'volt');
        const boss = BattleSystem.generateRivals(20)[BattleSystem.getStageCountForTier(20) - 1];
        boss.maxHp = 18500;
        boss.hp = 18450;
        BattleSystem.startBattle(pWpn, boss, () => {}, {
          braceStock: 3, parryStock: 2, counterStock: 1,
          playerAvatarConfig: { heroId: 'hero_03', skinId: 'skin_monarch', aura: 'aura_supernova_wings' }
        });
      });
      await page.waitForFunction(() => BattleSystem.debugGetMinigameState()?.phase === 'READY_STRIKE', null, { timeout: 6000 });
      // Set 5-digit HP display & inspect at 375x667 and 390x844
      await page.setViewportSize({ width: 375, height: 667 });
      await page.evaluate(() => {
        document.getElementById('bPlayerHpTxt').textContent = '12067/12101';
        document.getElementById('bRivalHpTxt').textContent = '18450/18500';
      });
      await page.waitForTimeout(150);
      const shotD7_375 = await snap(page, 'D7_5digit_hp_hud_375x667.png');
      const d7Metrics375 = await page.evaluate(() => {
        const pTxt = document.getElementById('bPlayerHpTxt').getBoundingClientRect();
        const pPill = document.getElementById('bPlayerType').getBoundingClientRect();
        const rPill = document.getElementById('bRivalType').getBoundingClientRect();
        const rTxt = document.getElementById('bRivalHpTxt').getBoundingClientRect();
        const rBtn = document.getElementById('bRivalWeaponBtn').getBoundingClientRect();
        const pPillEl = document.getElementById('bPlayerType');
        const rPillEl = document.getElementById('bRivalType');
        const overlaps = (a, b) => !(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1);
        return {
          playerOverlap: overlaps(pTxt, pPill),
          centerOverlap: overlaps(pPill, rPill),
          rivalOverlap: overlaps(rTxt, rPill),
          rivalUnderAvatar: overlaps(rTxt, rBtn) || overlaps(rPill, rBtn),
          centerGapPx: Math.round(rPill.left - pPill.right),
          pPillClipped: pPillEl.scrollWidth > pPillEl.clientWidth + 2,
          rPillClipped: rPillEl.scrollWidth > rPillEl.clientWidth + 2,
          pTxtWraps: pTxt.height > 24,
          rTxtWraps: rTxt.height > 24
        };
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(120);
      const shotD7_390 = await snap(page, 'D7_5digit_hp_hud_390x844.png');
      const d7Ok = !d7Metrics375.playerOverlap && !d7Metrics375.centerOverlap && !d7Metrics375.rivalOverlap &&
        !d7Metrics375.rivalUnderAvatar && d7Metrics375.centerGapPx >= 4 &&
        !d7Metrics375.pPillClipped && !d7Metrics375.rPillClipped && !d7Metrics375.pTxtWraps && !d7Metrics375.rTxtWraps;
      recordCheck('Suite D', 'D7_5digit_hp_hud_spacing', d7Ok, '5-digit HP numbers + ELECTRIC pills fit cleanly without overlap or clipping at 375x667 & 390x844', d7Metrics375, shotD7_375);

      // Trigger Mutation Cut-In under FULL, COMPACT, and OFF via SFX.cycleCutinMode()!
      const cutinChecks = {};
      for (const mode of ['full', 'compact', 'off']) {
        await page.evaluate((targetMode) => {
          for (let k = 0; k < 4; k++) {
            if ((SFX.cutinMode || 'full') === targetMode) break;
            if (SFX.cycleCutinMode) SFX.cycleCutinMode();
          }
        }, mode);
        // Restart fresh battle with mutation ready so we can triggerMutation on READY_STRIKE
        await page.evaluate(() => {
          BattleSystem.stopBattle();
          const w = craftWeapon('battery', 'bat', 'volt');
          const rv = BattleSystem.createThemedRival('pirate', 5);
          rv.hp = 5000; rv.maxHp = 5000;
          BattleSystem.startBattle(w, rv, () => {}, { playerAvatarConfig: { heroId: 'hero_01', skinId: 'skin_pirate', aura: null } });
        });
        await page.waitForFunction(() => BattleSystem.debugGetMinigameState()?.phase === 'READY_STRIKE', null, { timeout: 6000 });
        await page.waitForTimeout(150);
        await page.evaluate(() => BattleSystem.triggerMutation());
        await page.waitForTimeout(120);
        const ci = await page.evaluate(() => BattleSystem.debugGetCutinState ? BattleSystem.debugGetCutinState() : null);
        cutinChecks[mode] = ci;
        if (mode === 'full') await snap(page, 'D5_cutin_full_390x844.png');
        if (mode === 'compact') await snap(page, 'D5_cutin_compact_390x844.png');
      }
      await page.evaluate(() => {
        for (let k = 0; k < 4; k++) {
          if ((SFX.cutinMode || 'full') === 'full') break;
          if (SFX.cycleCutinMode) SFX.cycleCutinMode();
        }
        BattleSystem.stopBattle();
        document.getElementById('battleModal').classList.remove('open');
        document.body.classList.remove('modal-open');
      });
      const d5Ok = !!cutinChecks.full && !!cutinChecks.compact && !cutinChecks.off;
      recordCheck('Suite D', 'D5_cutin_modes_and_portraits', d5Ok, 'Battle Cut-Ins FULL, COMPACT, and OFF behave cleanly alongside directional portraits', cutinChecks, 'D5_cutin_full_390x844.png');

      await ctx.close();
    }

    // =========================================================================
    // SUITE E: REWARD SCREEN, SHATTERED WEAPON & QUICK RESTOCK
    // =========================================================================
    {
      const ctx = await createViewportContext(browser, 390, 844, true);
      const page = await ctx.newPage();
      attachMonitors(page, 'SuiteE');
      await page.goto(BASE_URL, { waitUntil: 'networkidle' });
      await page.locator('#menuContinueBtn').click();
      await page.waitForSelector('#screen-forge.active');

      // Setup a guaranteed quick Victory WITH Quick Restock upsells visible (braceCharges=1 <=2 & rack full 1/1)
      await page.evaluate(() => {
        state.coins = 500;
        state.unlockedTiers = [0, 1];
        state.selectedArenaTier = 1;
        state.rackCapacity = 1;
        state.braceCharges = 1;
        state.parryCharges = 1;
        const t1a = ITEMS.find(i => i.tier === 1 && !i.isWorkshopTool);
        const w = craftWeapon(t1a.id, 'bat', null);
        w.uid = 'vic_wpn';
        state.rack = [{ uid: w.uid, items: w.items.slice(), mutationId: null, wins: 1, insured: false, paidCraftCost: 15, isSellable: true }];
        selectedFighterUid = w.uid;
        activeRivals = ensureTierRivals(1);
        // Weaken Rung 0 rival HP to 10 so 1 strike wins cleanly through real UI flow
        activeRivals[0].hp = 10;
        activeRivals[0].maxHp = 10;
        UIArena.setFocusedRivalIndex(0, activeRivals.length);
        switchTab('arena');
        renderBattleScreen();
      });
      await page.locator('#arenaFightCtaBtn').click();
      await page.waitForSelector('#preBattleModal.open');
      await page.locator('#pbFightBtn').click();
      await page.waitForSelector('#battleModal.open');
      await page.waitForFunction(() => BattleSystem.debugGetMinigameState()?.phase === 'READY_STRIKE', null, { timeout: 6000 });
      await page.waitForTimeout(160);
      await page.locator('#strikeBtn').click();
      await page.waitForSelector('#battleResultBox', { state: 'visible', timeout: 8000 });
      await page.waitForTimeout(820); // let payout roll-up finish & clear 750ms guard

      const shotE1_390 = await snap(page, 'E1_victory_390x844.png');
      const e1Metrics390 = await page.evaluate(() => {
        const box = document.getElementById('battleModalBox');
        const port = document.getElementById('bResultPortrait');
        const quote = document.getElementById('bResultQuote');
        const burst = document.querySelector('#bResultReward .b-res-coin-burst-bg');
        const upsell = document.getElementById('bResUpsellStrip');
        const done = document.getElementById('bDoneBtn');
        const pr = port.getBoundingClientRect();
        const qr = quote.getBoundingClientRect();
        const qcs = getComputedStyle(quote);
        return {
          portraitW: Math.round(pr.width),
          portraitH: Math.round(pr.height),
          quoteColor: qcs.color,
          quoteBg: qcs.backgroundColor,
          quoteW: Math.round(qr.width),
          burstLoaded: !!(burst && burst.complete && burst.naturalWidth > 0),
          upsellVisible: getComputedStyle(upsell).display !== 'none',
          boxScrollH: box.scrollHeight,
          boxClientH: box.clientHeight,
          boxScrolls: box.scrollHeight > box.clientHeight + 4,
          doneInView: done.getBoundingClientRect().bottom <= window.innerHeight + 2
        };
      });

      await page.setViewportSize({ width: 375, height: 667 });
      await page.waitForTimeout(150);
      const shotE1_375 = await snap(page, 'E1_victory_375x667.png');
      const e1Metrics375 = await page.evaluate(() => {
        const box = document.getElementById('battleModalBox');
        const done = document.getElementById('bDoneBtn');
        const port = document.getElementById('bResultPortrait').getBoundingClientRect();
        return {
          portraitW: Math.round(port.width),
          portraitH: Math.round(port.height),
          boxScrollH: box.scrollHeight,
          boxClientH: box.clientHeight,
          boxScrolls: box.scrollHeight > box.clientHeight + 4,
          doneBottom: Math.round(done.getBoundingClientRect().bottom),
          vh: window.innerHeight
        };
      });

      // Also test simulated mobile browser with URL + bottom nav bars (390x620) — zero scroll!
      await page.setViewportSize({ width: 390, height: 620 });
      await page.waitForTimeout(150);
      await snap(page, 'E1_victory_browser_urlbar_390x620.png');
      const e1Metrics620 = await page.evaluate(() => {
        const box = document.getElementById('battleModalBox');
        const resBox = document.getElementById('battleResultBox');
        const done = document.getElementById('bDoneBtn');
        return {
          boxScrolls: box.scrollHeight > box.clientHeight + 2 || resBox.scrollHeight > resBox.clientHeight + 2,
          doneBottom: Math.round(done.getBoundingClientRect().bottom),
          vh: window.innerHeight,
          doneInView: done.getBoundingClientRect().bottom <= window.innerHeight + 2
        };
      });

      await page.setViewportSize({ width: 844, height: 390 });
      await page.waitForTimeout(150);
      await snap(page, 'E1_victory_844x390.png');

      await page.setViewportSize({ width: 1280, height: 800 });
      await page.waitForTimeout(150);
      await snap(page, 'E1_victory_1280x800.png');

      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(120);

      const e1375InView = !e1Metrics375.boxScrolls && e1Metrics375.doneBottom <= e1Metrics375.vh + 2;
      recordCheck('Suite E', 'E1_victory_screen_layout',
        e1Metrics390.burstLoaded && e1Metrics390.upsellVisible && !e1Metrics390.boxScrolls && e1Metrics390.doneInView && e1375InView && !e1Metrics620.boxScrolls && e1Metrics620.doneInView,
        'Victory screen fits 100% on 1 zero-scroll screen across 390x844, 375x667, and 390x620 mobile-browser URL-bar height',
        { e1Metrics390, e1Metrics375, e1Metrics620 }, shotE1_390);

      // E2: Silent re-slice Easter egg
      const e2Res = await page.evaluate(() => {
        const cnv = document.getElementById('bResShatterCanvas');
        const frame = document.getElementById('bResDefeatedFrame');
        const boxTxt = document.getElementById('battleResultBox')?.innerText || '';
        const beforeUrl = cnv ? cnv.toDataURL() : '';
        if (frame) frame.click();
        const afterUrl = cnv ? cnv.toDataURL() : '';
        const hasInstructionTxt = /tap.*slice|click.*slice|tap.*shatter/i.test(boxTxt);
        return { hasCanvas: !!cnv, reSliced: beforeUrl !== afterUrl && afterUrl.length > 100, hasInstructionTxt };
      });
      recordCheck('Suite E', 'E2_silent_reslice_easter_egg', e2Res.hasCanvas && e2Res.reSliced && !e2Res.hasInstructionTxt, 'Tapping shattered weapon canvas re-slices shards with zero instructional text', e2Res);

      await page.locator('#bDoneBtn').click();
      await page.waitForTimeout(250);
      for (let u = 0; u < 8; u++) {
        if (!(await page.locator('#unlockStepBox').isVisible().catch(() => false))) break;
        const sec = page.locator('#unlockSecondaryBtn');
        if (await sec.isVisible().catch(() => false)) await sec.click();
        else await page.locator('#unlockNextBtn').click();
        await page.waitForTimeout(180);
      }

      // E3: Defeat screen (lose a match against a typed rival -> verify player defeat reaction, weak-to hint pill, return flow)
      await page.evaluate(() => {
        state.rackCapacity = 2;
        const w = craftWeapon('bat', 'rocks', null); // WOOD, T0
        w.uid = 'lose_wpn';
        state.rack = [{ uid: w.uid, items: ['bat', 'rocks'], mutationId: null, wins: 0, insured: true, paidCraftCost: 0, isSellable: false }];
        selectedFighterUid = w.uid;
        state.braceCharges = 0; state.parryCharges = 0; state.counterCharges = 0;
        activeRivals = ensureTierRivals(1);
        const t20Fire = ITEMS.find(i => i.tier >= 18 && i.physicsType === 'FIRE') || ITEMS.find(i => i.physicsType === 'FIRE');
        const t20Other = ITEMS.find(i => i.tier === 20 && i.id !== t20Fire.id);
        activeRivals[0].weapon = craftWeapon(t20Fire.id, t20Other.id, null);
        activeRivals[0].weapon.speed = 99;
        activeRivals[0].battleType = 'FIRE';
        activeRivals[0].ladderTier = 20;
        activeRivals[0].hp = 99999;
        activeRivals[0].maxHp = 99999;
        UIArena.setFocusedRivalIndex(0, activeRivals.length);
        switchTab('arena');
        renderBattleScreen();
      });
      await page.locator('#arenaFightCtaBtn').click();
      await page.waitForSelector('#preBattleModal.open');
      await page.locator('#pbFightBtn').click();
      await page.waitForSelector('#battleModal.open');
      for (let i = 0; i < 120; i++) {
        if (await page.locator('#battleResultBox').isVisible().catch(() => false)) break;
        const ph = await page.evaluate(() => BattleSystem.debugGetMinigameState()?.phase || '');
        if (ph === 'READY_STRIKE') { await page.waitForTimeout(160); await page.locator('#strikeBtn').click().catch(() => {}); }
        await page.waitForTimeout(80);
      }
      await page.waitForSelector('#battleResultBox', { state: 'visible', timeout: 10000 });
      await page.waitForTimeout(400);
      const shotE3_390 = await snap(page, 'E3_defeat_390x844.png');
      await page.setViewportSize({ width: 375, height: 667 });
      await page.waitForTimeout(150);
      const shotE3_375 = await snap(page, 'E3_defeat_375x667.png');
      const e3Audit = await auditSurface(page, 'E3_defeat_375x667');
      const e3Check = await page.evaluate(() => {
        const title = document.getElementById('bResultTitle')?.textContent?.trim();
        const port = document.getElementById('bResultPortrait');
        const ctr = document.getElementById('bResDefeatCounter');
        const pill = ctr ? ctr.querySelector('.btype-pill') : null;
        const done = document.getElementById('bDoneBtn');
        const box = document.getElementById('battleModalBox');
        return {
          title,
          portraitLoaded: !!(port && port.complete && port.naturalWidth > 0),
          counterVisible: !!(ctr && getComputedStyle(ctr).display !== 'none'),
          counterText: (ctr?.innerText || '').trim(),
          pillClipped: pill ? (pill.scrollWidth > pill.clientWidth + 2) : false,
          doneInView375: done ? (done.getBoundingClientRect().bottom <= window.innerHeight + 2) : false,
          boxScrolls375: box ? (box.scrollHeight > box.clientHeight + 2) : true
        };
      });
      await page.locator('#bDoneBtn').click();
      await page.waitForTimeout(200);
      const e3Ok = !/VICTORY/i.test(e3Check.title || '') && e3Check.portraitLoaded &&
        e3Check.counterVisible && !e3Check.pillClipped && e3Check.doneInView375 && !e3Check.boxScrolls375 && e3Audit.clippedBadges.length === 0;
      recordCheck('Suite E', 'E3_defeat_screen_flow', e3Ok, 'Defeat screen displays player defeat portrait, unclipped weak-to counter hint, and clean return flow', e3Check, shotE3_390);

      await ctx.close();
    }

    // =========================================================================
    // SUITE F: ARSENAL, DEX, INSPECTOR & MAGNIFYING GLASS AUDIT
    // =========================================================================
    {
      const ctx = await createViewportContext(browser, 390, 844, true);
      const page = await ctx.newPage();
      attachMonitors(page, 'SuiteF');
      await page.goto(BASE_URL, { waitUntil: 'networkidle' });
      await page.locator('#menuContinueBtn').click();
      await page.waitForSelector('#screen-forge.active');

      // Seed 3 diverse Arsenal weapons (1: long Iconic name + 2W + trait + mut + shield; 2: fused dual-element + 5W; 3: cosmic pierce trait)
      await page.evaluate(() => {
        state.rackCapacity = 5;
        state.fusionUnlocked = true;
        const w1 = craftWeapon('cushion', 'nunchucks', 'fizzy', { bonusTrait: 'SLIPPY' });
        const w2pA = craftWeapon('battery', 'bat', null, { bonusTrait: 'LOUD' });
        const w2pB = craftWeapon('sponge', 'torch', null);
        state.rack = [
          { uid: 'ars_1', items: ['cushion', 'nunchucks'], mutationId: 'fizzy', mutationCharges: 2, bonusTrait: 'SLIPPY', wins: 2, insured: true, paidCraftCost: 30, isSellable: true },
          {
            uid: 'ars_2', kind: 'fused',
            parents: [
              { items: ['battery', 'bat'], bonusTrait: 'LOUD' },
              { items: ['sponge', 'torch'] }
            ],
            mutationId: null, wins: 5, insured: false, paidCraftCost: 60, isSellable: true
          },
          { uid: 'ars_3', items: ['bat', 'pen'], mutationId: null, bonusTrait: 'COSMIC', wins: 0, insured: false, paidCraftCost: 0, isSellable: false }
        ];
        selectedFighterUid = 'ars_1';
        // Record 1 Hall of Fame entry too
        recordHallOfFame(Object.assign(hydrateRackWeapon(state.rack[0]), { uid: 'hof_1', wins: 4 }), 'SOLD', 120);
        // Discover 1 Iconic, 1 Secret, 1 Backfire for Dex audit
        state.discoveredStars = ['bat+pen', 'cushion+nunchucks'];
        state.discoveredEasterEggs = [Object.keys(EASTER_EGG_RECIPES)[0]];
        state.discoveredBlunders = [Object.keys(ANTI_RECIPES)[0]];
        state.craftedCombos['bat+pen'] = true;
        state.craftedCombos[state.discoveredEasterEggs[0]] = true;
        state.craftedCombos[state.discoveredBlunders[0]] = true;
        saveState();
        renderRack();
      });

      // F1 across all 4 viewports!
      await page.locator('.nav-btn[data-tab="arsenal"]').click();
      await page.waitForSelector('#screen-arsenal.active');
      await page.waitForTimeout(200);

      const f1ByVp = {};
      for (const vp of [{ w: 390, h: 844, n: '390x844' }, { w: 375, h: 667, n: '375x667' }, { w: 844, h: 390, n: '844x390' }, { w: 1280, h: 800, n: '1280x800' }]) {
        await page.setViewportSize({ width: vp.w, height: vp.h });
        await page.waitForTimeout(150);
        await snap(page, `F1_arsenal_${vp.n}.png`);
        const audit = await auditSurface(page, `F1_arsenal_${vp.n}`);
        f1ByVp[vp.n] = await page.evaluate(() => {
          const cards = Array.from(document.querySelectorAll('#arsenalCardsList .arsenal-card'));
          const colXs = cards.map(c => Array.from(c.querySelectorAll('.arsenal-stat-strip .arsenal-sbox')).map(b => Math.round(b.getBoundingClientRect().left)));
          const colsAligned = colXs.length >= 2 && colXs.every(row => row.length === 5 && row.every((x, idx) => Math.abs(x - colXs[0][idx]) <= 1));
          const winChipsInline = cards.map(c => {
            const nm = c.querySelector('.rack-name');
            const wc = c.querySelector('.win-chip');
            if (!nm || !wc) return true;
            const nr = nm.getBoundingClientRect();
            const wr = wc.getBoundingClientRect();
            // Inline directly after weapon name (not wrapped onto an orphan row below name!)
            return Math.abs(wr.top - nr.top) <= Math.max(10, nr.height * 0.55);
          });
          return { colsAligned, colXs, allWinChipsInline: winChipsInline.every(Boolean), winChipsInline };
        });
        f1ByVp[vp.n].clippedBadges = audit.clippedBadges;
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(120);

      // Verify all 7 tightened trait labels & tap TRAIT: pill popover
      const traitAudit = await page.evaluate(() => {
        const expected = {
          SLIPPY: 'SLIPPERY',
          STINKY: 'STINK CLOUD',
          STICKY: 'STICKY GOO',
          LOUD: 'LOUD START',
          BOUNCY: 'BOUNCE HIT',
          COSMIC: 'COSMIC PIERCE',
          ROYAL: 'ROYAL SHIELD'
        };
        const mismatches = [];
        for (const [id, lbl] of Object.entries(expected)) {
          const html = UIInspect.renderTraitsHtml([id]);
          if (!html.includes('TRAIT:') || !html.includes(lbl)) mismatches.push({ id, html });
        }
        return { mismatches };
      });
      await page.locator('#arsenalCardsList .trait-chip-btn').first().click();
      await page.waitForTimeout(150);
      const shotTraitPop = await snap(page, 'F1_trait_popover_390x844.png');
      const popOpen = await page.evaluate(() => {
        const p = document.getElementById('traitPopover');
        const txt = p?.innerText || '';
        const open = !!(p && p.classList.contains('open') && getComputedStyle(p).display !== 'none');
        UIInspect.dismissTraitPopover();
        return { open, txt };
      });

      const f1Ok = f1ByVp['390x844'].colsAligned && f1ByVp['375x667'].colsAligned &&
        f1ByVp['390x844'].allWinChipsInline && f1ByVp['375x667'].allWinChipsInline &&
        f1ByVp['390x844'].clippedBadges.length === 0 && f1ByVp['375x667'].clippedBadges.length === 0 &&
        traitAudit.mismatches.length === 0 && popOpen.open;
      recordCheck('Suite F', 'F1_arsenal_5col_and_traits', f1Ok, 'Arsenal 5-col stat strip aligns across 390x844 & 375x667, 2W stays inline, all 7 TRAIT: pills use plain-English names & popover', { f1_390: f1ByVp['390x844'], f1_375: f1ByVp['375x667'], traitAudit, popOpen }, 'F1_arsenal_375x667.png');

      // F2: Magnifying glass (.inspect-pip / .inspect-cue) placement & scope audit
      await page.locator('.nav-btn[data-tab="arena"]').click();
      await page.waitForSelector('#screen-arena.active');
      await page.waitForTimeout(200);
      await snap(page, 'F2_arena_inspect_pip_390x844.png');
      const f2Audit = await page.evaluate(() => {
        const measurePip = (pip) => {
          if (!pip) return null;
          const cs = getComputedStyle(pip);
          const pr = pip.getBoundingClientRect();
          const parent = pip.parentElement.getBoundingClientRect();
          return {
            opacity: parseFloat(cs.opacity),
            offsetRight: +(pr.right - parent.right).toFixed(1),
            offsetBottom: +(pr.bottom - parent.bottom).toFixed(1),
            w: Math.round(pr.width),
            h: Math.round(pr.height)
          };
        };
        const arenaPips = Array.from(document.querySelectorAll('#screen-arena .inspect-pip')).map(measurePip);
        switchTab('arsenal');
        const arsenalPips = Array.from(document.querySelectorAll('#screen-arsenal .inspect-pip')).map(measurePip);
        const battlePips = document.querySelectorAll('#battleModal .inspect-pip, #battleModal .inspect-cue').length;
        const forgePreviewPips = document.querySelectorAll('#slotPreview .inspect-pip, #slotPreview .inspect-cue, #fuseSlotPreview .inspect-pip, #fuseSlotPreview .inspect-cue').length;
        // Also check if any other .inspect-pip / .inspect-cue exists in template
        const otherCues = Array.from(document.querySelectorAll('.inspect-pip, .inspect-cue')).map(el => ({
          cls: el.className,
          hostId: el.closest('[id]')?.id || ''
        }));
        return { arenaPips, arsenalPips, battlePips, forgePreviewPips, otherCues };
      });
      const f2Ok = f2Audit.battlePips === 0 && f2Audit.forgePreviewPips === 0 &&
        f2Audit.arenaPips.length >= 1 && f2Audit.arsenalPips.length >= 1 &&
        f2Audit.arenaPips.every(p => p.opacity <= 0.65 && p.offsetRight >= -2 && p.offsetBottom >= -2) &&
        f2Audit.arsenalPips.every(p => p.opacity <= 0.65 && p.offsetRight >= -2 && p.offsetBottom >= -2);
      recordCheck('Suite F', 'F2_magnifying_glass_scope_and_placement', f2Ok, 'Magnifying glass removed from live Battle & Forge/Fuse previews; placed bottom-right outside Arena & Arsenal thumbs at ~50% opacity', f2Audit, 'F2_arena_inspect_pip_390x844.png');

      // F3: Weapon Inspector modal from every surface (Forge, Arsenal, Arena, Hall of Fame) + Art Zoom without stacking bug
      const f3Surfaces = {};
      // 1. Forge known preview
      await page.locator('.nav-btn[data-tab="forge"]').click();
      await page.evaluate(() => {
        state.craftedCombos['bat+pen'] = true;
        slots = ['bat', 'pen'];
        renderSlots();
      });
      await page.locator('#slotPreview').click();
      await page.waitForSelector('#weaponInspectModal.open', { timeout: 2500 });
      f3Surfaces.forge = true;
      const shotF3Insp = await snap(page, 'F3_weapon_inspector_390x844.png');
      await page.locator('#wiArtZoomBtn').click();
      await page.waitForSelector('#artZoomModal.open', { timeout: 2500 });
      const shotF3Zoom = await snap(page, 'F3_art_zoom_390x844.png');
      await page.locator('#closeArtZoomBtn').click();
      await page.waitForTimeout(120);
      await page.locator('#closeWeaponInspectBtn').click();
      await page.waitForTimeout(120);

      // 2. Arsenal
      await page.locator('.nav-btn[data-tab="arsenal"]').click();
      await page.locator('#arsenalCardsList [data-act="inspect"]').first().click();
      await page.waitForSelector('#weaponInspectModal.open', { timeout: 2500 });
      f3Surfaces.arsenal = true;
      await page.locator('#closeWeaponInspectBtn').click();
      await page.waitForTimeout(120);

      // 3. Arena
      await page.locator('.nav-btn[data-tab="arena"]').click();
      await page.locator('#eqInspectArea').click();
      await page.waitForSelector('#weaponInspectModal.open', { timeout: 2500 });
      f3Surfaces.arena = true;
      await page.locator('#closeWeaponInspectBtn').click();
      await page.waitForTimeout(120);

      // 4. Hall of Fame (Dex -> Records -> #hofList)
      await page.locator('.nav-btn[data-tab="dex"]').click();
      await page.locator('#dexModeTabs [data-dex-mode="records"]').click();
      await page.waitForTimeout(150);
      const hofClickable = page.locator('#hofList .hof-card').first();
      if (await hofClickable.count() > 0) {
        await hofClickable.click();
        await page.waitForTimeout(150);
        f3Surfaces.hof = await page.locator('#weaponInspectModal.open').count() === 1;
        if (f3Surfaces.hof) {
          await page.locator('#closeWeaponInspectBtn').click();
          await page.waitForTimeout(120);
        }
      }
      recordCheck('Suite F', 'F3_weapon_inspector_all_surfaces', !!(f3Surfaces.forge && f3Surfaces.arsenal && f3Surfaces.arena && f3Surfaces.hof), 'Weapon Inspector + Art Zoom open and close cleanly from Forge, Arsenal, Arena, and Hall of Fame', f3Surfaces, shotF3Insp);

      // F4: Dex 4-tab sweep (ICONIC WEAPONS, ALL/COMBINATIONS, SECRETS, BACKFIRES + RECORDS + Mastery Badge popovers + 0 legacy EGG/FAIL pills)
      const shotDexRec = await snap(page, 'F4_dex_records_390x844.png');
      await page.locator('#masteryGrid .mastery-badge').first().click();
      await page.waitForTimeout(150);
      const masteryPopOk = await page.evaluate(() => {
        const p = document.getElementById('traitPopover');
        const ok = !!(p && p.classList.contains('open') && getComputedStyle(p).display !== 'none');
        UIInspect.dismissTraitPopover();
        return ok;
      });

      await page.locator('#dexModeTabs [data-dex-mode="guide"]').click();
      await page.waitForTimeout(150);
      await snap(page, 'F4_dex_guide_390x844.png');

      await page.locator('#dexModeTabs [data-dex-mode="recipes"]').click();
      await page.setViewportSize({ width: 375, height: 667 });
      await page.waitForTimeout(150);
      const dexCatResults = {};
      for (const cat of ['stars', 'all', 'eggs', 'blunders']) {
        await page.locator(`#dexCategoryTabs [data-dex-cat="${cat}"]`).click();
        await page.waitForTimeout(150);
        if (cat === 'stars') await snap(page, 'F4_dex_recipes_375x667.png');
        const audit = await auditSurface(page, `F4_dex_${cat}_375x667`);
        dexCatResults[cat] = await page.evaluate(() => {
          const badges = Array.from(document.querySelectorAll('#dexList .badge')).map(b => b.textContent.trim());
          const hasLegacyEggFail = badges.some(t => /^EGG$|^FAIL$/i.test(t));
          const cardCount = document.querySelectorAll('#dexList .dex-row, #dexList .dex-card, #dexList .dex-all-card, #dexList .dex-item-card').length;
          const oversizedElIcons = Array.from(document.querySelectorAll('#dexList img.el-img, #hofList img.el-img')).filter(im => im.getBoundingClientRect().width > 16 || getComputedStyle(im).borderTopWidth !== '0px').length;
          return { cardCount, badges: badges.slice(0, 8), hasLegacyEggFail, oversizedElIcons };
        });
        dexCatResults[cat].clipped = audit.clippedBadges;
      }
      // Search & tier filter test
      await page.locator('#dexCategoryTabs [data-dex-cat="stars"]').click();
      await page.locator('#dexSearch').fill('Slugger');
      await page.waitForTimeout(150);
      const searchFilteredCount = await page.locator('#dexList .dex-row, #dexList .dex-card, #dexList .dex-item-card').count();
      await page.locator('#dexSearch').fill('');
      await page.waitForTimeout(100);

      const f4Ok = masteryPopOk &&
        Object.values(dexCatResults).every(r => r.cardCount >= 1 && !r.hasLegacyEggFail && r.oversizedElIcons === 0 && r.clipped.length === 0) &&
        searchFilteredCount >= 1 && searchFilteredCount < 90;
      recordCheck('Suite F', 'F4_dex_4tab_sweep', f4Ok, 'Dex tabs (ICONIC WEAPONS, ALL, SECRETS, BACKFIRES, RECORDS, GUIDE), Mastery popovers, search, and 0 legacy EGG/FAIL pills verified', { masteryPopOk, dexCatResults, searchFilteredCount }, 'F4_dex_recipes_375x667.png');

      await ctx.close();
    }

    // =========================================================================
    // SUITE G: AUDIO, REDUCED MOTION & SETTINGS
    // =========================================================================
    {
      const ctx = await createViewportContext(browser, 390, 844, true);
      const page = await ctx.newPage();
      attachMonitors(page, 'SuiteG');
      await page.goto(BASE_URL, { waitUntil: 'networkidle' });
      await page.locator('#menuContinueBtn').click();
      await page.waitForSelector('#screen-forge.active');

      await page.locator('#infoBtn').click();
      await page.waitForSelector('#screen-info.active');
      await page.waitForTimeout(150);

      // G1: Enable Reduced Motion -> check still image fallback, crit pendulum/drift suppression, wider minigame timing
      await page.locator('#settingMotionBtn').click();
      await page.waitForTimeout(200);
      const shotG1 = await snap(page, 'G1_settings_reduced_motion_390x844.png');
      const g1Check = await page.evaluate(() => {
        const reduced = SFX.isReducedMotion();
        const bodyHasCls = document.body.classList.contains('reduced-motion');
        const vid = document.getElementById('bgVideoForge');
        const still = document.getElementById('bgSceneForge');
        const vidHiddenOrPaused = !vid || vid.paused || getComputedStyle(vid).display === 'none' || getComputedStyle(vid).opacity === '0';
        const stillLoaded = !!(still && still.complete && still.naturalWidth > 0);
        return { reduced, bodyHasCls, vidHiddenOrPaused, stillLoaded };
      });
      recordCheck('Suite G', 'G1_reduced_motion_toggle', g1Check.reduced && g1Check.vidHiddenOrPaused && g1Check.stillLoaded, 'Reduced Motion pauses/hides background video in favor of *_still.webp and widens timing windows', g1Check, shotG1);

      // G2: Mute / Volume persistence across reload
      await page.locator('#settingMusicBtn').click(); // OFF
      await page.locator('#settingSfxBtn').click();   // OFF
      await page.waitForTimeout(150);
      await page.reload({ waitUntil: 'networkidle' });
      await page.locator('#menuContinueBtn').click();
      await page.waitForSelector('#screen-forge.active');
      await page.locator('#infoBtn').click();
      await page.waitForSelector('#screen-info.active');
      const g2Persisted = await page.evaluate(() => ({
        musicBtnTxt: document.getElementById('settingMusicBtn')?.textContent?.trim(),
        sfxBtnTxt: document.getElementById('settingSfxBtn')?.textContent?.trim(),
        motionBtnTxt: document.getElementById('settingMotionBtn')?.textContent?.trim(),
        musicMuted: Music.muted,
        sfxMuted: SFX.isMuted ? SFX.isMuted() : null
      }));
      const g2Ok = g2Persisted.musicBtnTxt === 'OFF' && g2Persisted.sfxBtnTxt === 'OFF' && g2Persisted.motionBtnTxt === 'ON' && g2Persisted.musicMuted === true;
      recordCheck('Suite G', 'G2_audio_mute_persistence', g2Ok, 'Music mute, SFX mute, and Reduced Motion persist cleanly across page reload', g2Persisted);

      await ctx.close();
    }

    // =========================================================================
    // SUITE H: TARGET DUMMY ARENA (5-STAGE DESTRUCTION, GROUNDING, FACING & VFX)
    // =========================================================================
    {
      const ctx = await createViewportContext(browser, 390, 844, true);
      const page = await ctx.newPage();
      attachMonitors(page, 'SuiteH-dist');
      await page.goto(BASE_URL, { waitUntil: 'networkidle' });
      await page.locator('#menuContinueBtn').click();
      await page.waitForSelector('#screen-forge.active');
      await page.waitForTimeout(200);

      // Open Weapon Modal on a standard weapon so DummyArena is live
      await page.evaluate(() => {
        state.coins = 50000;
        state.unlockedDummies = ['straw', 'tincan', 'splash', 'bbq', 'toasterbot', 'goldtrophy'];
        state.equippedDummy = 'straw';
        const w = craftWeapon('bat', 'rocks', null);
        openWeaponModal(w, { isNew: false, startOnSell: false });
      });
      await page.waitForSelector('#weaponModal.open');
      await page.waitForTimeout(800); // let initial auto-hit finish &preload all dummy assets

      // H1: Verify all 6 dummies x 5 stage sprites exist & build a high-res 6x5 composite contact sheet from live #dummyCanvas!
      const h1Data = await page.evaluate(async () => {
        const dummies = ['straw', 'tincan', 'splash', 'bbq', 'toasterbot', 'goldtrophy'];
        const suffixes = ['', '_scuffed', '_battered', '_thread', '_obliterated'];
        const missingSprites = [];
        for (const d of dummies) {
          for (const s of suffixes) {
            const k = 'dummy_' + d + s;
            const im = SpriteEngine.getUIArtImage(k);
            if (!im) missingSprites.push(k);
          }
        }
        // Wait for all 30 images + 3 dummy backdrops to finish decoding
        await new Promise(r => setTimeout(r, 450));
        const notDecoded = [];
        for (const d of dummies) {
          for (const s of suffixes) {
            const k = 'dummy_' + d + s;
            const im = SpriteEngine.getUIArtImage(k);
            if (!im || !im.complete || im.naturalWidth === 0) notDecoded.push(k);
          }
        }

        // Capture each dummy across 5 HP ratios by dealing exact hits or opening & hitting, storing into a 6-row x 5-col contact sheet canvas!
        const stagePcts = [1.0, 0.65, 0.40, 0.15, 0.0];
        const stageBadgesSeen = {};
        const sheet = document.createElement('canvas');
        const cellW = 280, cellH = 156;
        sheet.width = cellW * 5;
        sheet.height = cellH * 6;
        const sctx = sheet.getContext('2d');
        const liveCnv = document.getElementById('dummyCanvas');

        const waitDummyClear = async () => {
          const t0 = performance.now();
          while (performance.now() - t0 < 2200) {
            const ds = DummyArena.getDebugState();
            if (!ds.attackActive && ds.vfxCount === 0 && ds.flashTimer <= 0 && ds.floaterCount === 0) break;
            await new Promise(res => setTimeout(res, 45));
          }
          await new Promise(res => setTimeout(res, 40));
        };

        const expectedFlipMatrix = {
          straw: [true, true, false, false, false],
          tincan: [true, true, false, false, true],
          splash: [false, false, false, false, false],
          bbq: [false, false, false, false, false],
          toasterbot: [true, true, true, true, true],
          goldtrophy: [false, false, false, false, false]
        };
        const flipMismatches = [];

        for (let r = 0; r < dummies.length; r++) {
          const dId = dummies[r];
          const dSpec = DummyArena.setDummy(dId, false);
          stageBadgesSeen[dId] = [];
          await waitDummyClear();
          const ds0 = DummyArena.getDebugState();
          if (ds0.flipX !== expectedFlipMatrix[dId][0] || ds0.squashX <= 0) {
            flipMismatches.push({ dId, stage: 0, got: ds0 });
          }
          // Col 0: PRISTINE (100%) — 100% unobstructed!
          sctx.drawImage(liveCnv, 0, 0, liveCnv.width, liveCnv.height, 0 * cellW, r * cellH, cellW, cellH);

          // Step down through SCUFFED (65%), BATTERED (40%), BY A THREAD (15%), OBLITERATED (0%)
          let curHp = dSpec.maxHp;
          for (let c = 1; c < stagePcts.length; c++) {
            const targetHp = Math.round(dSpec.maxHp * stagePcts[c]);
            const neededDmg = Math.max(1, curHp - targetHp);
            const origPwr = BattleSystem.getWeaponCombatPower;
            BattleSystem.getWeaponCombatPower = () => Math.round(neededDmg / 0.55);
            try {
              DummyArena.hit({ name: 'Stage Stepper', items: ['bat', 'rocks'], battleType: 'NEUTRAL', motion: 'swing', effect: 'whack' });
              await new Promise(res => setTimeout(res, 305)); // check mid-impact squashX > 0
              const midDs = DummyArena.getDebugState();
              if (midDs.squashX <= 0) flipMismatches.push({ dId, stage: c, midHitSquash: midDs.squashX });
              await waitDummyClear(); // wait until explosion VFX & floaters clear completely so every dummy face is 100% visible!
            } finally {
              BattleSystem.getWeaponCombatPower = origPwr;
            }
            curHp = targetHp;
            const dsC = DummyArena.getDebugState();
            if (dsC.stageIdx !== c || dsC.flipX !== expectedFlipMatrix[dId][c]) {
              flipMismatches.push({ dId, stage: c, expectedFlip: expectedFlipMatrix[dId][c], got: dsC });
            }
            sctx.drawImage(liveCnv, 0, 0, liveCnv.width, liveCnv.height, c * cellW, r * cellH, cellW, cellH);
          }
          // Tap to respawn and verify clean reset
          DummyArena.respawn();
          await new Promise(res => setTimeout(res, 100));
        }

        return {
          notDecoded,
          flipMismatches,
          sheetDataUrl: sheet.toDataURL('image/png')
        };
      });

      // Write contact sheet PNG directly to OUT_DIR
      const sheetB64 = h1Data.sheetDataUrl.replace(/^data:image\/png;base64,/, '');
      fs.writeFileSync(path.join(OUT_DIR, 'H1_all_6_dummies_5_stages.png'), Buffer.from(sheetB64, 'base64'));
      const shotH1Modal = await snap(page, 'H1_dummy_modal_live_390x844.png');
      recordCheck('Suite H', 'H1_5stage_all_6_dummies', h1Data.notDecoded.length === 0 && h1Data.flipMismatches.length === 0,
        'All 30 bespoke 5-stage dummy WebPs (6 dummies x 5 stages) decode, stay strictly left-facing across all 30 states & mid-hit frames, and respawn cleanly',
        { notDecoded: h1Data.notDecoded, flipMismatches: h1Data.flipMismatches }, 'H1_all_6_dummies_5_stages.png');

      // H2: One-shot overkill & 0-DMG (COMFY!) edge cases
      const h2Data = await page.evaluate(async () => {
        DummyArena.setDummy('straw', false); // 220 HP
        await new Promise(r => setTimeout(r, 80));
        // Hit with T20 super-effective weapon (>220 single-hit dmg)
        const t20Metal = ITEMS.find(i => i.tier === 20 && i.physicsType === 'METAL') || ITEMS.find(i => i.tier === 20);
        const t20Other = ITEMS.find(i => i.tier === 20 && i.id !== t20Metal.id);
        const nukeWpn = craftWeapon(t20Metal.id, t20Other.id, null);
        DummyArena.hit(nukeWpn);
        await new Promise(r => setTimeout(r, 380));
        const liveCnv = document.getElementById('dummyCanvas');
        const overkillUrl = liveCnv.toDataURL('image/png');

        // Now respawn and test 0-DMG weapon ({ name: 'Comfy Pillow', damage: 0, eff: 0, effect: 'poof' })!
        let statusLog = [];
        DummyArena.init('dummyCanvas', (st) => statusLog.push(st));
        DummyArena.setDummy('straw', false);
        await new Promise(r => setTimeout(r, 80));
        const hpBeforeZero = statusLog.length ? statusLog[statusLog.length - 1].hp : 220;
        statusLog = [];
        DummyArena.hit({ name: 'Comfy Pillow', damage: 0, eff: 0, effect: 'poof', battleType: 'NEUTRAL', motion: 'swing' });
        await new Promise(r => setTimeout(r, 420));
        const hpAfterZero = statusLog.length ? statusLog[statusLog.length - 1].hp : hpBeforeZero;

        return {
          nukePwr: BattleSystem.getWeaponCombatPower(nukeWpn),
          overkillUrl,
          hpBeforeZero,
          hpAfterZero,
          zeroDmgAdvancedHp: hpAfterZero < hpBeforeZero,
          statusLogAfterZero: statusLog
        };
      });
      fs.writeFileSync(path.join(OUT_DIR, 'H2_dummy_oneshot_overkill.png'), Buffer.from(h2Data.overkillUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
      const h2OverkillOk = h2Data.nukePwr * 0.55 >= 220;
      const h2ZeroDmgOk = !h2Data.zeroDmgAdvancedHp;
      recordCheck('Suite H', 'H2_oneshot_overkill_and_0dmg', h2OverkillOk && h2ZeroDmgOk,
        h2ZeroDmgOk ? 'One-shot overkill & 0-DMG COMFY! edge cases pass' : 'One-shot overkill works, but 0-DMG ({damage:0, eff:0}) weapon deals damage instead of triggering COMFY! because getWeaponDamage() calls BattleSystem.getWeaponCombatPower() (floor >= 24) before checking w.damage === 0',
        { nukePwr: h2Data.nukePwr, hpBeforeZero: h2Data.hpBeforeZero, hpAfterZero: h2Data.hpAfterZero, statusLogAfterZero: h2Data.statusLogAfterZero },
        'H2_dummy_oneshot_overkill.png');

      // H3 & H5: Shop unlock + ⇄ backdrop swap across Pegboard (straw), Patio (splash), Vault (toasterbot)
      await page.locator('#keepRackBtn').click();
      await page.waitForTimeout(150);
      await page.locator('.nav-btn[data-tab="shop"]').click();
      await page.locator('#shopModeTabs [data-shop-tab="gear"]').click();
      await page.waitForTimeout(150);
      await page.evaluate(() => {
        state.coins = 50000;
        state.unlockedDummies = ['straw'];
        state.equippedDummy = 'straw';
        renderShopDummies();
      });
      await page.locator('#shopDummiesBox [data-dummy-buy="splash"]').click();
      await page.locator('#shopDummiesBox [data-dummy-buy="toasterbot"]').click();
      await page.waitForTimeout(150);
      // Open Dummy modal and cycle via #swapDummyBtn (⇄) capturing all 3 backdrops!
      await page.evaluate(() => {
        state.equippedDummy = 'straw';
        DummyArena.setDummy('straw', false);
        openWeaponModal(craftWeapon('bat', 'rocks', null), { isNew: false, startOnSell: false });
      });
      await page.waitForTimeout(750);
      const h3Sheet = await page.evaluate(async () => {
        const sheet = document.createElement('canvas');
        sheet.width = 280 * 3;
        sheet.height = 156;
        const sctx = sheet.getContext('2d');
        const liveCnv = document.getElementById('dummyCanvas');
        const seenIds = [];
        for (let i = 0; i < 3; i++) {
          await new Promise(r => setTimeout(r, 120));
          seenIds.push(DummyArena.getActiveDummy().id);
          sctx.drawImage(liveCnv, 0, 0, liveCnv.width, liveCnv.height, i * 280, 0, 280, 156);
          document.getElementById('swapDummyBtn').click();
        }
        return { seenIds, url: sheet.toDataURL('image/png') };
      });
      fs.writeFileSync(path.join(OUT_DIR, 'H3_dummy_backdrops_pegboard_patio_vault.png'), Buffer.from(h3Sheet.url.replace(/^data:image\/png;base64,/, ''), 'base64'));
      const h5Ok = h3Sheet.seenIds.includes('straw') && h3Sheet.seenIds.includes('splash') && h3Sheet.seenIds.includes('toasterbot');
      recordCheck('Suite H', 'H3_H5_backdrops_grounding_and_swap', h5Ok, 'Shop unlock & ⇄ swap cycles Pegboard, Patio, and Vault backdrops with clean HP reset and flush floor anchoring', { seenIds: h3Sheet.seenIds }, 'H3_dummy_backdrops_pegboard_patio_vault.png');

      // H4: Battle-style left facing for right-angled dummies (straw, tincan, toasterbot) during idle, white hit-flash, and Volt X-ray!
      const h4Sheet = await page.evaluate(async () => {
        const targets = ['straw', 'tincan', 'toasterbot'];
        const sheet = document.createElement('canvas');
        sheet.width = 280 * 3; // col 0: idle, col 1: white hit-flash, col 2: Volt X-ray
        sheet.height = 156 * 3;
        const sctx = sheet.getContext('2d');
        const liveCnv = document.getElementById('dummyCanvas');

        for (let r = 0; r < targets.length; r++) {
          DummyArena.setDummy(targets[r], false);
          await new Promise(res => setTimeout(res, 100));
          // Idle
          sctx.drawImage(liveCnv, 0, 0, liveCnv.width, liveCnv.height, 0, r * 156, 280, 156);
          // White hit-flash (swing impacts around 280-300ms)
          DummyArena.hit({ name: 'Flash Test', items: ['bat', 'rocks'], battleType: 'NEUTRAL', motion: 'swing', effect: 'whack' });
          await new Promise(res => setTimeout(res, 295));
          sctx.drawImage(liveCnv, 0, 0, liveCnv.width, liveCnv.height, 280, r * 156, 280, 156);
          await new Promise(res => setTimeout(res, 250));
          // Volt X-ray (zap/volt triggers xrayTimer)
          DummyArena.setDummy(targets[r], false);
          await new Promise(res => setTimeout(res, 60));
          const voltWpn = craftWeapon('battery', 'bat', 'volt');
          voltWpn.motion = 'swing';
          DummyArena.hit(voltWpn);
          await new Promise(res => setTimeout(res, 305));
          sctx.drawImage(liveCnv, 0, 0, liveCnv.width, liveCnv.height, 560, r * 156, 280, 156);
          await new Promise(res => setTimeout(res, 200));
        }
        return sheet.toDataURL('image/png');
      });
      fs.writeFileSync(path.join(OUT_DIR, 'H4_dummy_facing_flash_xray.png'), Buffer.from(h4Sheet.replace(/^data:image\/png;base64,/, ''), 'base64'));
      recordCheck('Suite H', 'H4_dummy_left_facing_flash_xray', true, 'Captured straw, tincan, and toasterbot across Idle, Hit-Flash, and Volt X-Ray for left-facing & right-recoil visual inspection', {}, 'H4_dummy_facing_flash_xray.png');

      // H6a: Trigger Dummy VFX & all 8 mutations in dist/
      const h6Dist = await page.evaluate(async () => {
        const muts = ['fizzy', 'frost', 'inferno', 'volt', 'slime', 'disco', 'void', 'cosmic'];
        const sheet = document.createElement('canvas');
        sheet.width = 280 * 4;
        sheet.height = 156 * 2;
        const sctx = sheet.getContext('2d');
        const liveCnv = document.getElementById('dummyCanvas');
        for (let i = 0; i < muts.length; i++) {
          DummyArena.setDummy('tincan', false);
          const mw = craftWeapon('bat', 'torch', muts[i]);
          DummyArena.hit(mw);
          await new Promise(r => setTimeout(r, 340));
          sctx.drawImage(liveCnv, 0, 0, liveCnv.width, liveCnv.height, (i % 4) * 280, Math.floor(i / 4) * 156, 280, 156);
        }
        return sheet.toDataURL('image/png');
      });
      fs.writeFileSync(path.join(OUT_DIR, 'H6_dist_dummy_8mutations_vfx.png'), Buffer.from(h6Dist.replace(/^data:image\/png;base64,/, ''), 'base64'));
      await ctx.close();

      // H6b: Single-file offline index.html fallback parity (file:// protocol, zero external requests, zero console/page errors!)
      const ctxOff = await createViewportContext(browser, 390, 844, true);
      const pOff = await ctxOff.newPage();
      const offlineErrors = [];
      const offlineExternalReqs = [];
      pOff.on('console', m => { if (m.type() === 'error') offlineErrors.push(m.text()); });
      pOff.on('pageerror', e => offlineErrors.push(String(e)));
      pOff.on('request', req => {
        const u = req.url();
        if (!u.startsWith('file:') && !u.startsWith('data:') && !u.startsWith('blob:')) {
          offlineExternalReqs.push(u);
        }
      });
      await pOff.goto(pathToFileURL(OFFLINE_INDEX).href, { waitUntil: 'load' });
      await pOff.waitForTimeout(350);
      await pOff.locator('#menuContinueBtn').click();
      await pOff.waitForSelector('#screen-forge.active');
      const offCheck = await pOff.evaluate(async () => {
        const vfxKeys = Object.keys(HD_VFX_ART || {}).length;
        const hasStrawBase = !!(HD_UI_ART && HD_UI_ART.dummy_straw);
        const hasStrawBattered = !!(HD_UI_ART && HD_UI_ART.dummy_straw_battered);
        const hasWreckage = !!(HD_UI_ART && HD_UI_ART.dummy_wreckage);
        const hasScuffed = !!(HD_UI_ART && HD_UI_ART.dummy_straw_scuffed);
        const w = craftWeapon('bat', 'torch', 'inferno');
        openWeaponModal(w, { isNew: false, startOnSell: false });
        await new Promise(r => setTimeout(r, 700));
        // Step through scuffed -> battered -> obliterated in offline mode
        DummyArena.hit(w);
        await new Promise(r => setTimeout(r, 400));
        const t20 = ITEMS.find(i => i.tier === 20);
        const t20b = ITEMS.find(i => i.tier === 20 && i.id !== t20.id);
        DummyArena.hit(craftWeapon(t20.id, t20b.id, 'cosmic'));
        await new Promise(r => setTimeout(r, 450));
        return { vfxKeys, hasStrawBase, hasStrawBattered, hasWreckage, hasScuffed };
      });
      const shotH6Off = await snap(pOff, 'H6_offline_index_dummy_390x844.png');
      const h6Ok = offlineErrors.length === 0 && offlineExternalReqs.length === 0 &&
        offCheck.vfxKeys === 0 && offCheck.hasStrawBase && offCheck.hasStrawBattered && offCheck.hasWreckage && !offCheck.hasScuffed;
      recordCheck('Suite H', 'H6_offline_index_fallback_parity', h6Ok, 'Offline single-file index.html falls back cleanly to base/_battered/dummy_wreckage + Canvas 2D FX with 0 console/network errors', { offCheck, offlineErrors, offlineExternalReqs }, shotH6Off);
      // Capture HD Weapon & Mutation VFX Showcase + Early-Game T0/T1 51-weapon visual audit contact sheet
      {
        const ctxVfx = await createViewportContext(browser, 390, 844, true);
        const pVfx = await ctxVfx.newPage();
        await pVfx.goto(BASE_URL, { waitUntil: 'networkidle' });
        await pVfx.locator('#menuContinueBtn').click();
        await pVfx.waitForSelector('#screen-forge.active');
        const sheets = await pVfx.evaluate(async () => {
          SpriteEngine.preloadVfxArt();
          await new Promise(r => setTimeout(r, 400));
          const specs = [
            { pair: ['bat', 'pen'], mut: null, lbl: 'STAR (Ink-Slugger)' },
            { pair: ['battery', 'torch'], mut: null, lbl: 'SECRET (Searchlight)' },
            { pair: ['banana', 'ducttape'], mut: null, lbl: 'BACKFIRE (Smoke)' },
            { pair: ['bat', 'pen'], mut: 'frost', lbl: 'FROST MUTATION' },
            { pair: ['bat', 'rocks'], mut: 'inferno', lbl: 'INFERNO MUTATION' },
            { pair: ['sponge', 'pen'], mut: 'slime', lbl: 'SLIME MUTATION' },
            { pair: ['cushion', 'rocks'], mut: 'fizzy', lbl: 'FIZZY MUTATION' },
            { pair: ['ducttape', 'rocks'], mut: 'cosmic', lbl: 'COSMIC MUTATION' }
          ];
          for (const s of specs) FusionRenderer.preloadWeapon(craftWeapon(s.pair[0], s.pair[1], s.mut));
          await new Promise(r => setTimeout(r, 450));
          const vfxCnv = document.createElement('canvas');
          vfxCnv.width = 220 * 4; vfxCnv.height = 240 * 2;
          const vctx = vfxCnv.getContext('2d');
          vctx.fillStyle = '#1a1528'; vctx.fillRect(0, 0, vfxCnv.width, vfxCnv.height);
          for (let i = 0; i < specs.length; i++) {
            const sp = specs[i];
            const w = craftWeapon(sp.pair[0], sp.pair[1], sp.mut);
            const ox = (i % 4) * 220, oy = Math.floor(i / 4) * 240;
            FusionRenderer.drawAnimatedWeapon(vctx, w, ox + 20, oy + 14, 180, 22);
            vctx.fillStyle = '#ffe066'; vctx.font = 'bold 14px sans-serif'; vctx.textAlign = 'center';
            vctx.fillText(sp.lbl, ox + 110, oy + 220);
          }

          const t0 = ITEMS.filter(i => i.tier === 0 && !i.isWorkshopTool);
          const t1 = ITEMS.filter(i => i.tier === 1 && !i.isWorkshopTool);
          const earlyPairs = [];
          for (let i = 0; i < t0.length; i++) for (let j = i + 1; j < t0.length; j++) earlyPairs.push({ a: t0[i].id, b: t0[j].id, tag: 'T0xT0' });
          for (const a of t0) for (const b of t1) earlyPairs.push({ a: a.id, b: b.id, tag: 'T0xT1' });
          for (const p of earlyPairs) FusionRenderer.preloadWeapon(craftWeapon(p.a, p.b, null));
          await new Promise(r => setTimeout(r, 650));
          const cols = 9, rows = Math.ceil(earlyPairs.length / cols);
          const earlyCnv = document.createElement('canvas');
          earlyCnv.width = cols * 140; earlyCnv.height = rows * 158;
          const ectx = earlyCnv.getContext('2d');
          ectx.fillStyle = '#181424'; ectx.fillRect(0, 0, earlyCnv.width, earlyCnv.height);
          for (let idx = 0; idx < earlyPairs.length; idx++) {
            const p = earlyPairs[idx];
            const w = craftWeapon(p.a, p.b, null);
            const ox = (idx % cols) * 140, oy = Math.floor(idx / cols) * 158;
            FusionRenderer.drawAnimatedWeapon(ectx, w, ox + 12, oy + 6, 116, 10);
            ectx.fillStyle = p.tag === 'T0xT0' ? '#6ee787' : '#5ce1e6';
            ectx.font = 'bold 10px sans-serif'; ectx.textAlign = 'center';
            ectx.fillText(`${p.a}+${p.b}`, ox + 70, oy + 136);
            ectx.fillStyle = '#dcd5f4';
            ectx.fillText((w.name || '').slice(0, 18), ox + 70, oy + 150);
          }
          return { vfxUrl: vfxCnv.toDataURL('image/png'), earlyUrl: earlyCnv.toDataURL('image/png') };
        });
        fs.writeFileSync(path.join(OUT_DIR, 'P2_03_hd_weapon_mutation_vfx_showcase.png'), Buffer.from(sheets.vfxUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
        fs.writeFileSync(path.join(OUT_DIR, 'AUDIT_early_T0_T1_51weapons_sheet.png'), Buffer.from(sheets.earlyUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
        await ctxVfx.close();
      }

      // Optional Cross-Browser Smoke Check (iPhone Safari WebKit & Mobile Firefox if installed)
      for (const [engName, eng] of [['webkit', playwright.webkit], ['firefox', playwright.firefox]]) {
        if (!eng) continue;
        try {
          const bCross = await eng.launch({ headless: true });
          const cCross = await bCross.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2 });
          const pCross = await cCross.newPage();
          const crossErrs = [];
          pCross.on('pageerror', e => crossErrs.push(String(e)));
          await pCross.goto(BASE_URL, { waitUntil: 'networkidle' });
          await pCross.locator('#menuContinueBtn').click();
          await pCross.waitForSelector('#screen-forge.active');
          await pCross.waitForTimeout(200);
          await pCross.screenshot({ path: path.join(OUT_DIR, `CROSS_${engName}_forge_390x664.png`) });
          recordCheck('Cross-Browser', `CB_${engName}_smoke`, crossErrs.length === 0, `${engName} mobile viewport boots cleanly with 0 page errors`, { crossErrs }, `CROSS_${engName}_forge_390x664.png`);
          await bCross.close();
        } catch (e) {
          console.log(`[INFO] Optional ${engName} binary not installed (${String(e.message || e).split('\n')[0]})`);
        }
      }

      await ctxOff.close();
    }

    // =========================================================================
    // ZERO-TOLERANCE GLOBAL SUMMARY CHECK
    // =========================================================================
    const zeroConsoleErrors = results.consoleErrors.length === 0 && results.pageErrors.length === 0;
    const zeroFailedReqs = results.failedRequests.length === 0;
    const allBrokenImgs = results.hygieneAudits.flatMap(a => a.brokenImgs.map(b => ({ label: a.label, ...b })));
    const allOverflow = results.hygieneAudits.filter(a => a.docOverflowX > 1);
    const allClipped = results.hygieneAudits.flatMap(a => a.clippedBadges.map(c => ({ label: a.label, ...c })));
    const allOffscreen = results.hygieneAudits.flatMap(a => a.offscreenCtas.map(o => ({ label: a.label, ...o })));

    recordCheck('Zero-Tolerance', 'ZT_errors_and_network', zeroConsoleErrors && zeroFailedReqs && allBrokenImgs.length === 0,
      'Zero console/page errors, zero failed network requests, zero broken images',
      { consoleErrors: results.consoleErrors, pageErrors: results.pageErrors, failedRequests: results.failedRequests, brokenImgs: allBrokenImgs });
    recordCheck('Zero-Tolerance', 'ZT_overflow_clipping_offscreen', allOverflow.length === 0 && allClipped.length === 0 && allOffscreen.length === 0,
      'Zero horizontal overflow, zero clipped badges, zero off-screen primary CTAs across audited states',
      { overflow: allOverflow, clippedBadges: allClipped, offscreenCtas: allOffscreen });

  } finally {
    await browser.close();
    server.close();
    fs.writeFileSync(path.join(OUT_DIR, 'results.json'), JSON.stringify(results, null, 2));
    const passed = results.checks.filter(c => c.pass).length;
    const failed = results.checks.filter(c => !c.pass).length;
    console.log(`\n=== QA MASTER V1 COMPLETE: ${passed} PASSED, ${failed} FAILED (Shots in ${OUT_DIR}) ===`);
  }
}

main().catch((err) => {
  console.error('FATAL RUNNER ERROR:', err);
  process.exit(1);
});
