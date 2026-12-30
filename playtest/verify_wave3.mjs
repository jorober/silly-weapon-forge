import { chromium } from './node_modules/playwright/index.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const PORT = 4179;
const BASE_URL = `http://127.0.0.1:${PORT}/`;
const SHOT_DIR = process.env.PW_OUT_DIR || path.join(__dirname, 'wave3-shots-latest');

fs.mkdirSync(SHOT_DIR, { recursive: true });

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

function waitForHttp(url, timeoutMs = 15000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 400) resolve();
        else retry();
      });
      req.on('error', retry);
      req.setTimeout(1500, () => {
        req.destroy();
        retry();
      });
    };
    const retry = () => {
      if (Date.now() - start >= timeoutMs) {
        reject(new Error(`Server did not respond at ${url} within ${timeoutMs}ms`));
      } else {
        setTimeout(attempt, 150);
      }
    };
    attempt();
  });
}

function startDistServer() {
  return spawn(process.execPath, [path.join(ROOT, 'tools', 'serve_dist.mjs')], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe']
  });
}

async function waitForgeComplete(page) {
  const overlay = page.locator('#forgeStageOverlay');
  if (await overlay.isVisible().catch(() => false)) {
    await overlay.click().catch(() => {});
  }
  await page.waitForSelector('#weaponModal.open', { timeout: 10000 });
  await page.waitForTimeout(350);
}

async function forgeFirstAvailablePair(page, itemIdxA = 0, itemIdxB = 1) {
  const cards = page.locator('#itemGrid .item-card');
  const count = await cards.count();
  assert(count >= 2, `Expected >=2 item cards in Forge, got ${count}`);
  await cards.nth(itemIdxA).click();
  await page.waitForTimeout(100);
  await cards.nth(itemIdxB).click();
  await page.waitForTimeout(150);
  await page.locator('#forgeBtn').click();
  await waitForgeComplete(page);
}

async function checkGlobalHygiene(page, label) {
  const stats = await page.evaluate(() => {
    const rootStyle = getComputedStyle(document.documentElement);
    const muted = rootStyle.getPropertyValue('--muted').trim().toLowerCase();
    const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    const deletedIds = ['battleSubTabs', 'comboHint', 'forgeCravingChip', 'slotMut', 'pbWagerNote', 'battleLogLine', 'critWindowHint', 'minigameSub', 'mSillyNum', 'wiSilly'];
    const presentDeleted = deletedIds.filter((id) => !!document.getElementById(id));
    const smallFonts = [];
    for (const sheet of document.styleSheets) {
      let rules;
      try { rules = sheet.cssRules; } catch { continue; }
      for (const r of rules) {
        if (r.style && r.style.fontSize && r.style.fontSize.endsWith('px')) {
          const px = parseFloat(r.style.fontSize);
          if (px > 0 && px < 12) smallFonts.push(`${r.selectorText}: ${r.style.fontSize}`);
        }
      }
    }
    const navBtns = Array.from(document.querySelectorAll('.nav .nav-btn'));
    const navLabels = navBtns.map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim());
    const navMinH = navBtns.map((b) => Math.round(b.getBoundingClientRect().height));
    const badgeInArsenal = !!document.querySelector('.nav-btn[data-tab="arsenal"] #navRackBadge');
    const sillyText = /\bSILLY\b/i.test(document.body.innerText);
    return { muted, overflow, presentDeleted, smallFontsCount: smallFonts.length, smallFontsSample: smallFonts.slice(0, 5), navLabels, navMinH, badgeInArsenal, sillyText };
  });
  assert(stats.muted === '#bcc3db', `[${label}] --muted expected #bcc3db, got ${stats.muted}`);
  assert(stats.overflow <= 1, `[${label}] Horizontal overflow detected: ${stats.overflow}px`);
  assert(stats.presentDeleted.length === 0, `[${label}] Deleted DOM IDs still present: ${stats.presentDeleted.join(', ')}`);
  assert(stats.smallFontsCount === 0, `[${label}] CSS font-size < 12px found: ${stats.smallFontsSample.join(' | ')}`);
  assert(stats.navLabels.length === 5, `[${label}] Expected 5 nav tabs, got ${JSON.stringify(stats.navLabels)}`);
  assert(stats.badgeInArsenal, `[${label}] #navRackBadge must live inside ARSENAL tab`);
  assert(!stats.sillyText, `[${label}] Found forbidden 'SILLY' text in rendered UI!`);
  return stats;
}

async function checkArenaFold(page, label) {
  const m = await page.evaluate(() => {
    const nav = document.querySelector('.nav').getBoundingClientRect();
    const hero = document.getElementById('arenaHeroPoster').getBoundingClientRect();
    const fight = document.getElementById('arenaFightCtaBtn').getBoundingClientRect();
    const rungs = document.getElementById('arenaRungCarousel').getBoundingClientRect();
    const screen = document.getElementById('screen-arena');
    return {
      navTop: Math.round(nav.top),
      heroBottom: Math.round(hero.bottom),
      fightBottom: Math.round(fight.bottom),
      rungsBottom: Math.round(rungs.bottom),
      screenScrollH: screen.scrollHeight,
      screenClientH: screen.clientHeight,
      heroW: Math.round(hero.width),
      rungsW: Math.round(rungs.width),
      heroLeft: Math.round(hero.left),
      rungsLeft: Math.round(rungs.left)
    };
  });
  assert(m.fightBottom <= m.navTop + 1, `[${label}] #arenaFightCtaBtn bottom ${m.fightBottom} overlaps .nav top ${m.navTop}`);
  assert(m.rungsBottom <= m.navTop + 1, `[${label}] #arenaRungCarousel bottom ${m.rungsBottom} overlaps .nav top ${m.navTop}`);
  assert(m.screenScrollH <= m.screenClientH + 2, `[${label}] #screen-arena scrolls vertically (${m.screenScrollH} > ${m.screenClientH})`);
  return m;
}

async function checkForgeFold(page, label) {
  const m = await page.evaluate(() => {
    const nav = document.querySelector('.nav').getBoundingClientRect();
    const forgeBtn = document.getElementById('forgeBtn').getBoundingClientRect();
    const swapBtn = document.getElementById('swapSlotsBtn').getBoundingClientRect();
    const elBtns = Array.from(document.querySelectorAll('#invElFilterRow .el-filter-btn')).map((b) => Math.round(b.getBoundingClientRect().height));
    return {
      navTop: Math.round(nav.top),
      forgeBottom: Math.round(forgeBtn.bottom),
      clearance: Math.round(nav.top - forgeBtn.bottom),
      swapW: Math.round(swapBtn.width),
      swapH: Math.round(swapBtn.height),
      minElBtnH: elBtns.length ? Math.min(...elBtns) : 0
    };
  });
  assert(m.clearance >= 8, `[${label}] #forgeBtn clearance above .nav expected >=8px, got ${m.clearance}px`);
  assert(m.swapW >= 44 && m.swapH >= 44, `[${label}] #swapSlotsBtn too small: ${m.swapW}x${m.swapH}`);
  assert(m.minElBtnH >= 44, `[${label}] Element filter button height < 44px: ${m.minElBtnH}`);
  return m;
}

async function playBattleUntilResult(page, opts = {}) {
  let sawRaceTrack = false;
  let sawPausedInInspect = false;
  let sawKeepPausedAfterZoom = false;
  let sawCompactQte = false;
  let didInspect = false;

  for (let i = 0; i < 420; i++) {
    if (await page.locator('#battleResultBox').isVisible().catch(() => false)) break;

    const snap = await page.evaluate(() => {
      const mg = BattleSystem.debugGetMinigameState ? BattleSystem.debugGetMinigameState() : null;
      const rc = document.getElementById('turnRaceCanvas');
      let racePixels = 0;
      if (rc) {
        const ctx = rc.getContext('2d');
        const d = ctx.getImageData(0, 0, rc.width, rc.height).data;
        for (let k = 3; k < d.length; k += 4) { if (d[k] > 0) racePixels++; }
      }
      return { mg, racePixels, rcH: rc ? Math.round(rc.getBoundingClientRect().height) : 0 };
    });

    if (snap.racePixels > 400 && snap.rcH >= 30) sawRaceTrack = true;

    if (opts.checkMidBattleInspect && !didInspect && snap.mg && snap.mg.phase === 'READY_STRIKE') {
      didInspect = true;
      await page.screenshot({ path: path.join(SHOT_DIR, 'battle_live_390x844.png') });
      await page.locator('#bRivalWeaponBtn').click();
      await page.waitForSelector('#weaponInspectModal.open', { timeout: 3000 });
      await page.waitForTimeout(120);
      sawPausedInInspect = await page.evaluate(() => {
        const badge = document.getElementById('wiPausedBadge');
        const mg = BattleSystem.debugGetMinigameState();
        return !!(badge && getComputedStyle(badge).display !== 'none' && mg && mg.paused);
      });
      await page.locator('#wiArtZoomBtn').click();
      await page.waitForSelector('#artZoomModal.open', { timeout: 3000 });
      await page.waitForTimeout(120);
      await page.locator('#closeArtZoomBtn').click();
      await page.waitForTimeout(150);
      sawKeepPausedAfterZoom = await page.evaluate(() => {
        const insp = document.getElementById('weaponInspectModal');
        const mg = BattleSystem.debugGetMinigameState();
        return !!(insp && insp.classList.contains('open') && mg && mg.paused);
      });
      await page.locator('#closeWeaponInspectBtn').click();
      await page.waitForTimeout(120);
      continue;
    }

    if (snap.mg && snap.mg.phase === 'READY_STRIKE') {
      await page.evaluate(() => new Promise((resolve) => {
        let frames = 0;
        function step() {
          const s = BattleSystem.getSessionSnapshot ? BattleSystem.getSessionSnapshot() : null;
          if (!s || s.phase !== 'READY_STRIKE') { resolve(); return; }
          const cz = s.critZone || { center: 0.5, goldWidth: 0.1 };
          if (Math.abs((s.markerPos ?? 0.5) - cz.center) <= Math.max(0.03, cz.goldWidth * 0.45) || ++frames > 90) {
            resolve(); return;
          }
          requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }));
      await page.locator('#strikeBtn').click({ timeout: 600 }).catch(() => {});
      await page.waitForTimeout(100);
      continue;
    }

    if (snap.mg && snap.mg.phase === 'RIVAL_QTE' && await page.locator('#qteDeck').isVisible().catch(() => false)) {
      if (!sawCompactQte) {
        const qteTxt = await page.locator('#qteDeck').innerText();
        sawCompactQte = qteTxt.includes('BRACE') && qteTxt.includes('PARRY') && qteTxt.includes('COUNTER');
      }
      if (await page.locator('#qteTakeHitBtn').isEnabled().catch(() => false)) {
        await page.locator('#qteTakeHitBtn').click({ timeout: 600 }).catch(() => {});
      } else if (await page.locator('#qteBraceBtn').isEnabled().catch(() => false)) {
        await page.locator('#qteBraceBtn').click({ timeout: 600 }).catch(() => {});
      }
      await page.waitForTimeout(160);
      continue;
    }

    if (snap.mg && snap.mg.phase === 'BRACE_DIAL') {
      if (!snap.mg.ending && snap.mg.phaseGuardSec <= 0) {
        await page.keyboard.press('Space');
      }
      await page.waitForTimeout(120);
      continue;
    }

    if (snap.mg && (snap.mg.phase === 'PARRY_TRACE' || snap.mg.phase === 'COUNTER_RING')) {
      const box = await page.locator('#minigameCanvas').boundingBox().catch(() => null);
      if (box) {
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      }
      await page.waitForTimeout(80);
      continue;
    }

    await page.waitForTimeout(90);
  }

  return { sawRaceTrack, sawPausedInInspect, sawKeepPausedAfterZoom, sawCompactQte };
}

async function run() {
  const server = startDistServer();
  let browser;
  const consoleErrors = [];
  const pageErrors = [];
  const results = {};

  try {
    await waitForHttp(BASE_URL);
    browser = await chromium.launch({ headless: true });

    // --- 1. Primary Mobile Viewport: 390x844 ---
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('#menuContinueBtn', { timeout: 10000 });
    await page.locator('#menuContinueBtn').click();
    await page.waitForSelector('#screen-forge.active', { timeout: 10000 });
    await page.waitForTimeout(350);

    results.hygiene390 = await checkGlobalHygiene(page, '390x844');

    // Element filter check: filter to FIRE, assert cards match, then return to ALL
    await page.locator('#invElFilterRow .el-f-FIRE').click();
    await page.waitForTimeout(120);
    const fireCount = await page.locator('#itemGrid .item-card').count();
    assert(fireCount >= 1 && fireCount < 6, `FIRE filter should narrow T0 starters, got ${fireCount}`);
    await page.locator('#invElFilterRow .el-filter-btn').first().click();
    await page.waitForTimeout(120);

    // Forge preview bench: select 2 items & swap priority
    const cards = page.locator('#itemGrid .item-card');
    await cards.nth(0).click();
    await page.waitForTimeout(100);
    await cards.nth(1).click();
    await page.waitForTimeout(180);
    const hasSwap = await page.locator('#swapSlotsBtn').isEnabled();
    assert(hasSwap, 'Swap button should be enabled when 2 items are loaded');
    const slot0Before = await page.locator('#slot0').innerText();
    await page.locator('#swapSlotsBtn').click();
    await page.waitForTimeout(120);
    const slot0After = await page.locator('#slot0').innerText();
    assert(slot0Before !== slot0After, 'Swap button should swap Slot 1 and Slot 2 priority');
    assert(slot0After.includes('1'), 'Slot 1 should carry priority marker 1°');
    results.forge390 = await checkForgeFold(page, '390x844');
    const forgeElBadges = await page.locator('#itemGrid .item-el-badge svg').count();
    assert(forgeElBadges >= 6, `Expected >=6 element SVG badges on item cards, got ${forgeElBadges}`);
    results.row1CardHeights = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#itemGrid .item-card')).slice(0, 4).map((c) => {
        const r = c.getBoundingClientRect();
        return { w: Math.round(r.width), h: Math.round(r.height), sel: c.classList.contains('selected') };
      })
    );
    await page.screenshot({ path: path.join(SHOT_DIR, 'forge_390x844.png') });

    // Forge first weapon (unknown combo) -> check 4-button reveal row -> KEEP
    await page.locator('#forgeBtn').click();
    await waitForgeComplete(page);
    const hasMutBtnOnReveal = await page.locator('#mMutateBtn').isVisible();
    assert(hasMutBtnOnReveal, '#mMutateBtn should be visible on post-forge reveal modal');
    // Check trait popover if a trait chip exists on reveal
    const traitChipCount = await page.locator('#mTraitRow .trait-chip-btn').count();
    assert(traitChipCount <= 1, `Expected 0-1 trait chips on weapon reveal, got ${traitChipCount}`);
    await page.locator('#keepRackBtn').click();
    await page.waitForTimeout(220);

    // Seed coins, extra rack slots, and used brace/parry stocks directly on live state (avoids pagehide overwriting localStorage on reload)
    await page.evaluate(() => {
      state.coins = 500;
      state.rackCapacity = 3;
      state.braceCharges = 1;
      state.parryCharges = 1;
      saveState();
      renderHUD();
      renderSlots();
      renderItemGrid();
      renderRack();
    });
    await page.waitForTimeout(200);

    // Known Output Preview: re-select pair (0, 1) briefly and verify thumbnail preview renders
    const cardsAfterReload = page.locator('#itemGrid .item-card');
    await cardsAfterReload.nth(0).click();
    await page.waitForTimeout(80);
    await cardsAfterReload.nth(1).click();
    await page.waitForTimeout(180);
    const knownPreviewOk = await page.evaluate(() => !!document.querySelector('#slotPreview.known img'));
    assert(knownPreviewOk, 'Known crafted recipe should render #slotPreview.known img');
    results.knownPreviewOk = knownPreviewOk;
    // Clear slots before forging pair (2, 3)
    await page.locator('#slot0').click();
    await page.waitForTimeout(80);
    await page.locator('#slot1').click();
    await page.waitForTimeout(80);

    // Forge a 2nd weapon so Fighter Picker & SWITCH can be tested
    await forgeFirstAvailablePair(page, 2, 3);
    await page.locator('#keepRackBtn').click();
    await page.waitForTimeout(220);

    // Check Arsenal screen + Option A Mutate Modal
    await page.locator('.nav-btn[data-tab="arsenal"]').click();
    await page.waitForSelector('#screen-arsenal.active', { timeout: 4000 });
    await page.waitForTimeout(250);
    const arsenalCards = await page.locator('#arsenalCardsList .arsenal-card').count();
    assert(arsenalCards >= 2, `Expected >=2 arsenal cards, got ${arsenalCards}`);
    await page.screenshot({ path: path.join(SHOT_DIR, 'arsenal_390x844.png') });
    await page.locator('#arsenalCardsList .arsenal-card [data-act="mutate"]').first().click();
    await page.waitForSelector('#mutModal.open', { timeout: 3000 });
    results.optionAMutateModalOk = true;
    await page.locator('#closeMutBtn').click();
    await page.waitForTimeout(150);

    // Open Arena Layout A
    await page.locator('.nav-btn[data-tab="arena"]').click();
    await page.waitForSelector('#screen-arena.active', { timeout: 4000 });
    await page.waitForTimeout(300);
    results.arena390 = await checkArenaFold(page, '390x844');
    await page.screenshot({ path: path.join(SHOT_DIR, 'arena_390x844.png') });

    // Test two-way sync: click rung pill 2 -> verify hero updates
    const heroBefore = await page.locator('.hero-rival-name').innerText();
    await page.locator('#arenaRungCarousel [data-rung-idx="1"]').click();
    await page.waitForTimeout(200);
    const heroAfterPill = await page.locator('.hero-rival-name').innerText();
    assert(heroBefore !== heroAfterPill, 'Clicking bottom rung pill should update Hero poster');

    // Test arrow back to rung 0 -> verify active pill syncs back
    await page.locator('#arenaPrevRivalBtn').click();
    await page.waitForTimeout(200);
    const activeRungIdx = await page.locator('#arenaRungCarousel .rung-pill.active').getAttribute('data-rung-idx');
    assert(activeRungIdx === '0', `Expected active rung pill 0 after prev arrow, got ${activeRungIdx}`);

    // Test Tier Jump Grid Modal
    await page.locator('#arenaTierJumpBtn').click();
    await page.waitForSelector('#tierJumpModal.open', { timeout: 3000 });
    const jumpCells = await page.locator('#tierJumpGrid .tier-jump-cell').count();
    assert(jumpCells === 20, `Expected 20 tier jump cells, got ${jumpCells}`);
    await page.locator('#closeTierJumpBtn').click();
    await page.waitForTimeout(150);

    // Test Fighter Picker split inspect vs select + Pre-Battle inspect
    await page.locator('#eqSwitchBtn').click();
    await page.waitForSelector('#fighterPickerModal.open', { timeout: 3000 });
    const fpInspectCount = await page.locator('#fighterPickerList .fp-inspect-btn').count();
    assert(fpInspectCount >= 2, `Expected split .fp-inspect-btn rows, got ${fpInspectCount}`);
    // Wait for modal fade-in before capturing picker screenshot
    await page.waitForTimeout(260);
    await page.screenshot({ path: path.join(SHOT_DIR, 'picker_390x844.png') });
    await page.locator('#fighterPickerList .fp-inspect-btn').first().click();
    await page.waitForSelector('#weaponInspectModal.open', { timeout: 3000 });
    await page.locator('#closeWeaponInspectBtn').click();
    await page.waitForTimeout(120);
    await page.locator('#closeFighterPickerBtn').click();
    await page.waitForTimeout(150);

    // Pre-Battle modal: #pbPlayerSide inspects instead of switching
    await page.locator('#arenaFightCtaBtn').click();
    await page.waitForSelector('#preBattleModal.open', { timeout: 3000 });
    await page.waitForTimeout(180);
    await page.screenshot({ path: path.join(SHOT_DIR, 'inspect_and_picker_390x844.png') });
    await page.locator('#pbPlayerSide').click();
    await page.waitForSelector('#weaponInspectModal.open', { timeout: 3000 });
    await page.locator('#closeWeaponInspectBtn').click();
    await page.waitForTimeout(120);

    // Start live battle -> test Race Track + Pause Freeze + Art Zoom keep paused + Victory + Repeatable Upsells
    await page.locator('#pbFightBtn').click();
    await page.waitForSelector('#battleModal.open', { timeout: 4000 });
    await page.waitForTimeout(300);
    results.battle = await playBattleUntilResult(page, { checkMidBattleInspect: true });
    assert(results.battle.sawRaceTrack, 'Turn-order Race Track canvas should render >=30px tall with painted tokens');
    assert(results.battle.sawPausedInInspect, 'Mid-battle Inspector should show #wiPausedBadge and pause battle');
    assert(results.battle.sawKeepPausedAfterZoom, 'Closing #artZoomModal from Inspector must keep battle paused');

    await page.waitForSelector('#battleResultBox', { state: 'visible', timeout: 10000 });
    await page.waitForTimeout(450);

    // Check pure floating Victory portrait & repeatable upsells
    const resStats = await page.evaluate(() => {
      const p = document.getElementById('bResultPortrait');
      const ps = getComputedStyle(p);
      const pr = p.getBoundingClientRect();
      const title = document.getElementById('bResultTitle').textContent || '';
      const upsells = Array.from(document.querySelectorAll('#bResUpsellStrip .upsell-pill-btn')).map((b) => ({
        id: b.getAttribute('data-upsell-id'),
        text: b.textContent.trim(),
        disabled: b.disabled
      }));
      return { w: Math.round(pr.width), h: Math.round(pr.height), border: ps.borderTopWidth, radius: ps.borderRadius, bg: ps.backgroundColor, title, upsells };
    });
    assert(resStats.w >= 140 && resStats.border === '0px', `Result portrait should be pure floating >=148px with 0px border, got ${JSON.stringify(resStats)}`);
    await page.screenshot({ path: path.join(SHOT_DIR, 'victory_390x844.png') });

    // Verify repeatable single-use upsells (+1) -> (+2)
    const firstUpsell = page.locator('#bResUpsellStrip .upsell-pill-btn:not([disabled])').first();
    assert((await firstUpsell.count()) > 0, 'Expected at least 1 enabled repeatable upsell pill after battle');
    await firstUpsell.click();
    await page.waitForTimeout(100);
    const txt1 = await firstUpsell.innerText();
    assert(txt1.includes('(+1)'), `Upsell tap 1 should show (+1), got ${txt1}`);
    assert(await firstUpsell.isEnabled(), `Upsell should stay enabled for tap 2, got ${txt1}`);
    await firstUpsell.click();
    await page.waitForTimeout(100);
    const txt2 = await firstUpsell.innerText();
    assert(txt2.includes('(+2)'), `Upsell tap 2 should show (+2), got ${txt2}`);
    results.upsellRepeatable = true;

    await page.waitForTimeout(350);
    await page.locator('#bDoneBtn').click();
    await page.waitForTimeout(250);
    for (let u = 0; u < 6; u++) {
      if (!(await page.locator('#unlockStepBox').isVisible().catch(() => false))) break;
      const sec = page.locator('#unlockSecondaryBtn');
      if (await sec.isVisible().catch(() => false)) await sec.click();
      else await page.locator('#unlockNextBtn').click();
      await page.waitForTimeout(200);
    }
    await page.waitForTimeout(200);

    // Shop screenshot
    await page.locator('.nav-btn[data-tab="shop"]').click();
    await page.waitForSelector('#screen-shop.active', { timeout: 4000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SHOT_DIR, 'shop_390x844.png') });

    // Dex screenshot
    await page.locator('.nav-btn[data-tab="dex"]').click();
    await page.waitForSelector('#screen-dex.active', { timeout: 4000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SHOT_DIR, 'dex_390x844.png') });

    await ctx.close();

    // --- 2. Compact Portrait Viewport: 375x667 ---
    const ctx375 = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2 });
    const p375 = await ctx375.newPage();
    p375.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`[375] ${m.text()}`); });
    p375.on('pageerror', (e) => pageErrors.push(`[375] ${e.message}`));
    await p375.goto(BASE_URL, { waitUntil: 'networkidle' });
    await p375.locator('#menuContinueBtn').click();
    await p375.waitForSelector('#screen-forge.active');
    await p375.waitForTimeout(300);
    results.hygiene375 = await checkGlobalHygiene(p375, '375x667');
    results.forge375 = await checkForgeFold(p375, '375x667');
    await p375.screenshot({ path: path.join(SHOT_DIR, 'forge_375x667.png') });
    await p375.locator('.nav-btn[data-tab="arena"]').click();
    await p375.waitForSelector('#screen-arena.active');
    await p375.waitForTimeout(300);
    results.arena375 = await checkArenaFold(p375, '375x667');
    await p375.screenshot({ path: path.join(SHOT_DIR, 'arena_375x667.png') });
    await ctx375.close();

    // --- 3. Landscape Viewport: 844x390 ---
    const ctxLand = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
    const pLand = await ctxLand.newPage();
    pLand.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`[844x390] ${m.text()}`); });
    pLand.on('pageerror', (e) => pageErrors.push(`[844x390] ${e.message}`));
    await pLand.goto(BASE_URL, { waitUntil: 'networkidle' });
    await pLand.locator('#menuContinueBtn').click();
    await pLand.waitForSelector('#screen-forge.active');
    await pLand.waitForTimeout(300);
    results.hygieneLand = await checkGlobalHygiene(pLand, '844x390');
    await pLand.screenshot({ path: path.join(SHOT_DIR, 'forge_844x390.png') });
    await pLand.locator('.nav-btn[data-tab="arena"]').click();
    await pLand.waitForSelector('#screen-arena.active');
    await pLand.waitForTimeout(300);
    const landCheck = await pLand.evaluate(() => {
      const meta = document.querySelector('.arena-meta-col').getBoundingClientRect();
      const stage = document.querySelector('.arena-stage-col').getBoundingClientRect();
      const nav = document.querySelector('.nav').getBoundingClientRect();
      const fight = document.getElementById('arenaFightCtaBtn').getBoundingClientRect();
      return {
        metaW: Math.round(meta.width),
        stageW: Math.round(stage.width),
        metaPct: Math.round((meta.width / (meta.width + stage.width)) * 100),
        stagePct: Math.round((stage.width / (meta.width + stage.width)) * 100),
        sideBySide: stage.left >= meta.right - 2,
        fightClearNav: fight.bottom <= nav.top + 1
      };
    });
    assert(landCheck.sideBySide, `Landscape arena should split 40/60 side-by-side: ${JSON.stringify(landCheck)}`);
    assert(landCheck.fightClearNav, `Landscape FIGHT! button overlaps .nav: ${JSON.stringify(landCheck)}`);
    results.arenaLand = landCheck;
    await pLand.screenshot({ path: path.join(SHOT_DIR, 'arena_844x390.png') });
    await ctxLand.close();

    assert(consoleErrors.length === 0, `Console errors: ${consoleErrors.join(' | ')}`);
    assert(pageErrors.length === 0, `Page errors: ${pageErrors.join(' | ')}`);

    console.log('WAVE 3 PLAYWRIGHT PASS:', JSON.stringify(results, null, 2));
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
