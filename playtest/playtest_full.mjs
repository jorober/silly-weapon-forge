import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const GAME_FILE = 'C:\\Users\\Josh\\.gemini\\antigravity\\scratch\\silly-weapon-forge\\index.html';
const GAME_URL = 'file:///' + GAME_FILE.replace(/\\/g, '/');
const OUT_DIR = process.env.PW_OUT_DIR || 'C:\\Users\\Josh\\.gemini\\antigravity\\scratch\\silly-weapon-forge\\playtest\\playtest-run-latest';

fs.mkdirSync(OUT_DIR, { recursive: true });

const errors = { consoleErrors: [], pageErrors: [], failedRequests: [] };
const log = [];
const snap = async (page, name) => {
  const p = path.join(OUT_DIR, name + '.png');
  await page.screenshot({ path: p, fullPage: false });
  return p;
};

const getText = async (page, sel) => {
  const el = page.locator(sel).first();
  if ((await el.count()) === 0) return null;
  return (await el.textContent())?.trim() ?? null;
};

const measureViewport = async (page, label) => {
  return await page.evaluate((lbl) => {
    const vw = window.innerWidth, vh = window.innerHeight;
    const hOverflow = document.documentElement.scrollWidth > vw + 1;
    const hud = document.querySelector('.hud')?.getBoundingClientRect();
    const benchEl = document.querySelector('.bench-dock');
    const bench = benchEl?.getBoundingClientRect();
    const itemsRect = document.querySelector('.forge-items-section')?.getBoundingClientRect();
    const nav = document.querySelector('.nav')?.getBoundingClientRect();
    const forgeVisible = !!(benchEl && bench && getComputedStyle(benchEl.closest('.screen') || benchEl).display !== 'none');
    const benchSideBySide = !!(forgeVisible && itemsRect && bench.left >= itemsRect.right - 4);
    const chromeHeight = (hud?.height || 0) + (forgeVisible && !benchSideBySide ? bench.height : 0) + (nav?.height || 0);
    const benchFitsInViewport = forgeVisible ? (bench.top >= (hud?.bottom || 0) - 2 && bench.bottom <= (nav?.top || vh) + 2) : null;
    const smallTargets = [];
    document.querySelectorAll('button, [role="button"], .item-card, .slot, .tier-pill, .nav-btn, .mut-card').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if (r.width < 44 || r.height < 44) {
        const name = (el.id || el.className || el.tagName).toString().slice(0, 40);
        const txt = (el.textContent || '').trim().slice(0, 24);
        smallTargets.push({ name, txt, w: Math.round(r.width), h: Math.round(r.height) });
      }
    });
    const tinyTexts = [];
    const seen = new Set();
    document.querySelectorAll('*').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const directText = Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim().length > 0);
      if (!directText) return;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < 11) {
        const key = `${el.className}|${Math.round(fs * 10) / 10}`;
        if (!seen.has(key)) {
          seen.add(key);
          tinyTexts.push({ cls: (el.className || el.tagName).toString().slice(0, 40), fs: Math.round(fs * 10) / 10, sample: el.textContent.trim().slice(0, 32) });
        }
      }
    });
    const clipped = [];
    document.querySelectorAll('.hud *, .nav *, .bench-dock *, .rival-card *').forEach(el => {
      if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) {
        const cs = getComputedStyle(el);
        if (cs.overflowX === 'hidden' || cs.textOverflow === 'ellipsis') {
          const t = (el.textContent || '').trim();
          if (t) clipped.push({ cls: el.className.toString().slice(0, 30), text: t.slice(0, 40), cw: el.clientWidth, sw: el.scrollWidth });
        }
      }
    });
    return {
      label: lbl, vw, vh,
      scrollWidth: document.documentElement.scrollWidth,
      hOverflow,
      hudH: Math.round(hud?.height || 0),
      benchH: Math.round(bench?.height || 0),
      navH: Math.round(nav?.height || 0),
      freePlayH: Math.round(vh - chromeHeight),
      benchSideBySide,
      benchFitsInViewport,
      smallTargetsCount: smallTargets.length,
      smallTargets: smallTargets.slice(0, 15),
      tinyTextsCount: tinyTexts.length,
      tinyTexts: tinyTexts.slice(0, 20),
      clipped: clipped.slice(0, 10)
    };
  }, label);
};

async function run() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const page = await context.newPage();

  page.on('console', msg => {
    if (msg.type() === 'error') errors.consoleErrors.push(msg.text());
  });
  page.on('pageerror', err => errors.pageErrors.push(err.message));
  page.on('requestfailed', req => errors.failedRequests.push({ url: req.url(), reason: req.failure()?.errorText }));

  // 1. Fresh load timing
  const t0 = Date.now();
  await page.goto(GAME_URL, { waitUntil: 'load' });
  const loadMs = Date.now() - t0;
  await page.waitForTimeout(300);

  const initialCoins = await getText(page, '#coinCount');
  const initialRank = await getText(page, '#rankLabel');
  const initialInv = await getText(page, '#invCount');
  const initialItemCount = await page.locator('#itemGrid .item-card').count();
  log.push({ step: 'load', loadMs, initialCoins, initialRank, initialInv, initialItemCount });

  await snap(page, '01-load-portrait');
  const portraitMetrics = await measureViewport(page, 'portrait-390x844-forge');

  // Helper to tap an item by visible name
  const tapItem = async (name) => {
    await page.locator('#itemGrid .item-card', { hasText: name }).first().tap();
    await page.waitForTimeout(100);
  };

  // Helper to run a full forge -> dummy -> sell cycle
  const forgeAndObserve = async (itemA, itemB, opts = {}) => {
    const coinsBefore = parseInt(await getText(page, '#coinCount'), 10);
    await tapItem(itemA);
    await tapItem(itemB);
    if (opts.mutName) {
      await page.locator('#slotMut').tap();
      await page.waitForTimeout(180);
      if (opts.captureMutModal) await snap(page, opts.captureMutModal);
      await page.locator('#mutList .mut-card', { hasText: opts.mutName }).first().tap();
      await page.waitForTimeout(180);
    }
    const hint = await getText(page, '#comboHint');
    const costText = await getText(page, '#costTotal');
    const forgeDisabled = await page.locator('#forgeBtn').isDisabled();
    const forgeLabel = await getText(page, '#forgeBtn');
    if (forgeDisabled) {
      // unslot to clean up
      if (await page.locator('#slot0.filled').count()) await page.locator('#slot0').tap();
      if (await page.locator('#slot1.filled').count()) await page.locator('#slot1').tap();
      if (opts.mutName) {
        await page.locator('#slotMut').tap();
        await page.locator('#mutList .mut-card', { hasText: 'No Mutation' }).tap();
      }
      return { itemA, itemB, mut: opts.mutName || null, blocked: true, forgeLabel, costText, coinsBefore };
    }
    if (opts.doubleTapForge) {
      await page.locator('#forgeBtn').tap();
      await page.waitForTimeout(40);
      try { await page.locator('#forgeBtn').tap({ timeout: 300 }); } catch {}
    } else {
      await page.locator('#forgeBtn').tap();
    }
    await page.waitForSelector('#weaponModal.open', { timeout: 5000 });
    await page.waitForTimeout(700); // let auto-hit play!
    if (opts.captureTest) await snap(page, opts.captureTest);
    const wName = await getText(page, '#mWeaponName');
    const wRarity = await getText(page, '#mRarityBadge');
    const wType = await getText(page, '#mTypeClassBadge');
    const wDmg = await getText(page, '#mDmgNum');
    const wCombo = await getText(page, '#mWeaponCombo');

    if (opts.whackExtra) {
      await page.locator('#testDummyBtn').tap();
      await page.waitForTimeout(550);
    }
    if (opts.captureZoom) {
      await page.locator('#weaponPreviewWrap').tap();
      await page.waitForTimeout(250);
      await snap(page, opts.captureZoom);
      await page.locator('#closeArtZoomBtn').tap();
      await page.waitForTimeout(180);
    }

    if (opts.action === 'keep') {
      await page.locator('#keepRackBtn').tap();
      await page.waitForTimeout(250);
      const coinsAfter = parseInt(await getText(page, '#coinCount'), 10);
      return { itemA, itemB, mut: opts.mutName || null, wName, wRarity, wType, wDmg, wCombo, costText, hint, action: 'keep', coinsBefore, coinsAfter };
    }

    if (opts.action === 'battle') {
      await page.locator('#goBattleBtn').tap();
      await page.waitForTimeout(300);
      return { itemA, itemB, mut: opts.mutName || null, wName, wRarity, wType, wDmg, wCombo, costText, hint, action: 'battle', coinsBefore };
    }

    // Sell flow
    await page.locator('#goShopBtn').tap();
    await page.waitForTimeout(220);
    const cName = await getText(page, '#cName');
    const cOffer1 = await getText(page, '#cOffer');
    const cNote1 = await getText(page, '#cNote');
    const cProfit1 = await getText(page, '#cProfitLine');
    const craving1 = (await page.locator('#cravingBanner').isVisible()) ? await getText(page, '#cravingText') + ' | ' + await getText(page, '#cravingStatus') : null;
    if (opts.captureSell) await snap(page, opts.captureSell);

    if (opts.passBuyer) {
      await page.locator('#nextBuyerBtn').tap();
      await page.waitForTimeout(180);
    }
    const finalBuyer = await getText(page, '#cName');
    const finalOfferTxt = await getText(page, '#cOffer');
    const finalProfit = await getText(page, '#cProfitLine');

    if (opts.doubleTapSell) {
      await page.locator('#acceptOfferBtn').tap();
      await page.waitForTimeout(40);
      try { await page.locator('#acceptOfferBtn').tap({ timeout: 250 }); } catch {}
    } else {
      await page.locator('#acceptOfferBtn').tap();
    }
    await page.waitForTimeout(400);
    const coinsAfter = parseInt(await getText(page, '#coinCount'), 10);
    const rackBadge = await getText(page, '#navRackBadge');
    return {
      itemA, itemB, mut: opts.mutName || null, hint, costText, wName, wRarity, wType, wDmg, wCombo,
      cName, cOffer1, cNote1, cProfit1, craving1,
      finalBuyer, finalOfferTxt, finalProfit,
      coinsBefore, coinsAfter, delta: coinsAfter - coinsBefore, rackBadge
    };
  };

  // Cycle 1: First ever forge (Star Recipe: Ink-Slugger Bat) + art zoom + double-tap sell test
  const cycles = [];
  cycles.push(await forgeAndObserve('Baseball Bat', 'Clicky Pen', {
    captureTest: '02-first-weapon-dummy',
    captureZoom: '03-art-zoom',
    captureSell: '04-customer-sell',
    whackExtra: true,
    doubleTapSell: true
  }));

  // Cycle 2: Star Recipe Pillow-Chucks (0 DMG cozy test!)
  cycles.push(await forgeAndObserve('Couch Cushion', 'Nunchucks', { captureTest: '05-pillow-chucks-0dmg' }));

  // Cycle 3: Generic combo (non-star) + pass buyer
  cycles.push(await forgeAndObserve('Baseball Bat', 'Couch Cushion', { passBuyer: true }));

  // Cycle 4: Star Recipe (DIY Meteor Mace) + double-tap forge test
  cycles.push(await forgeAndObserve('Duct Tape', 'Pocket Rocks', { doubleTapForge: true }));

  // Cycle 5: Star Recipe (Potassium Grand-Slam)
  cycles.push(await forgeAndObserve('Slippery Banana', 'Baseball Bat'));

  // Cycle 6: Star Recipe (Silver-Armored Slugger)
  cycles.push(await forgeAndObserve('Baseball Bat', 'Duct Tape'));

  // Cycle 7: Star Recipe (Suspiciously Heavy Pillow)
  cycles.push(await forgeAndObserve('Couch Cushion', 'Pocket Rocks'));

  // Cycle 8: Star Recipe (Pebble Popper Slingshot)
  cycles.push(await forgeAndObserve('Hair Bobble', 'Pocket Rocks'));

  // Cycle 9: Repeat bat+pen to observe market saturation!
  cycles.push(await forgeAndObserve('Baseball Bat', 'Clicky Pen', { captureSell: '06-repeat-saturation' }));

  // Cycle 10: Try Fizzy Soda mutation trap on bat+pen (capture mutation modal too)
  cycles.push(await forgeAndObserve('Baseball Bat', 'Clicky Pen', { mutName: 'Fizzy Soda', captureMutModal: '07-mutation-modal' }));

  // Cycle 11: Forge & KEEP a weapon for Rack + free reroll exploit test!
  cycles.push(await forgeAndObserve('Duct Tape', 'Pocket Rocks', { action: 'keep' }));
  // Forge 1 more to keep for Battle
  cycles.push(await forgeAndObserve('Baseball Bat', 'Clicky Pen', { action: 'keep' }));

  // Test the free buyer/craving reroll exploit via real UI taps!
  await page.locator('.nav-btn[data-tab="rack"]').tap();
  await page.waitForTimeout(250);
  await snap(page, '08-rack-screen');
  const rackMetrics = await measureViewport(page, 'portrait-rack');

  const rerollTest = [];
  for (let i = 0; i < 3; i++) {
    await page.locator('.rack-card [data-act="sell"]').first().tap();
    await page.waitForTimeout(200);
    const buyer = await getText(page, '#cName');
    const offer = await getText(page, '#cOffer');
    const crav = (await page.locator('#cravingBanner').isVisible()) ? await getText(page, '#cravingText') : 'NONE';
    rerollTest.push({ attempt: i + 1, buyer, offer, crav });
    await page.locator('#backToTestBtn').tap();
    await page.waitForTimeout(120);
    await page.locator('#keepRackBtn').tap();
    await page.waitForTimeout(180);
  }

  // Test SHOP & try unlocking Tier 2!
  await page.locator('.nav-btn[data-tab="shop"]').tap();
  await page.waitForTimeout(250);
  const shopCoinsBefore = parseInt(await getText(page, '#coinCount'), 10);
  await snap(page, '09-shop-t1');
  await page.locator('#shopTierTabs .tier-pill', { hasText: 'T2' }).tap();
  await page.waitForTimeout(220);
  await snap(page, '10-shop-t2-gate');
  const t2BtnDisabled = await page.locator('#buyTierLicenseBtn').isDisabled();
  const t2BtnLabel = await getText(page, '#buyTierLicenseBtn');
  let t2Unlocked = false;
  if (!t2BtnDisabled) {
    await page.locator('#buyTierLicenseBtn').tap();
    await page.waitForTimeout(350);
    t2Unlocked = true;
    await snap(page, '11-shop-t2-unlocked');
  }
  const shopCoinsAfter = parseInt(await getText(page, '#coinCount'), 10);

  // Test BATTLE ARENA screen + live fight!
  await page.locator('.nav-btn[data-tab="battle"]').tap();
  await page.waitForTimeout(300);
  await snap(page, '12-battle-arena');
  const battleMetrics = await measureViewport(page, 'portrait-battle');
  const fightBtn = page.locator('.rival-card .rival-fight-btn:not(:disabled)').first();
  let battleResult = null;
  if ((await fightBtn.count()) > 0) {
    const coinsPreFight = parseInt(await getText(page, '#coinCount'), 10);
    await fightBtn.tap();
    await page.waitForSelector('#battleModal.open', { timeout: 4000 });
    await page.waitForTimeout(250);
    await snap(page, '13-live-battle');
    for (let turn = 0; turn < 12; turn++) {
      const done = await page.locator('#battleResultBox').isVisible();
      if (done) break;
      const dis = await page.locator('#strikeBtn').isDisabled();
      if (!dis) {
        await page.locator('#strikeBtn').tap();
        await page.waitForTimeout(950);
      } else {
        await page.waitForTimeout(250);
      }
    }
    await page.waitForTimeout(250);
    const resTitle = await getText(page, '#bResultTitle');
    const resSub = await getText(page, '#bResultSub');
    const resRew = await getText(page, '#bResultReward');
    await snap(page, '14-battle-result');
    await page.locator('#bDoneBtn').tap();
    await page.waitForTimeout(250);
    const coinsPostFight = parseInt(await getText(page, '#coinCount'), 10);
    battleResult = { resTitle, resSub, resRew, coinsPreFight, coinsPostFight };
  }

  // Test DEX screen
  await page.locator('.nav-btn[data-tab="dex"]').tap();
  await page.waitForTimeout(250);
  const dexSub = await getText(page, '#dexSub');
  await snap(page, '15-dex-screen');

  // Test INFO / Settings screen & Reset Confirmation Modal (Escape dismiss)
  await page.locator('#infoBtn').tap();
  await page.waitForTimeout(200);
  await snap(page, '16-info-screen');
  const settingsCheck = {
    hasBack: (await page.locator('#infoBackBtn').count()) === 1,
    hasSfx: (await page.locator('#settingSfxBtn').count()) === 1,
    hasHaptics: (await page.locator('#settingHapticsBtn').count()) === 1,
    hasMotion: (await page.locator('#settingMotionBtn').count()) === 1
  };
  await page.locator('#resetBtn').tap();
  await page.waitForTimeout(200);
  const resetModalOpened = await page.locator('#resetModal.open').count() === 1;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(180);
  const resetModalClosedByEsc = await page.locator('#resetModal.open').count() === 0;
  await page.locator('#infoBackBtn').tap();
  await page.waitForTimeout(200);
  await page.locator('.nav-btn[data-tab="forge"]').tap();
  await page.waitForTimeout(200);

  // Test reload persistence
  const coinsPreReload = await getText(page, '#coinCount');
  const rankPreReload = await getText(page, '#rankLabel');
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(300);
  const coinsPostReload = await getText(page, '#coinCount');
  const rankPostReload = await getText(page, '#rankLabel');

  // Rotate to Landscape 844x390
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(250);
  const landscapeMetrics = await measureViewport(page, 'landscape-844x390-forge');
  await snap(page, '17-landscape-forge');

  // Desktop 1280x720
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(250);
  const desktopMetrics = await measureViewport(page, 'desktop-1280x720-forge');
  await snap(page, '18-desktop-forge');

  await browser.close();

  const report = {
    url: GAME_URL,
    loadMs,
    initial: { initialCoins, initialRank, initialInv, initialItemCount },
    cycles,
    rerollTest,
    shop: { shopCoinsBefore, t2BtnDisabled, t2BtnLabel, t2Unlocked, shopCoinsAfter },
    battleResult,
    dexSub,
    settingsCheck: { ...settingsCheck, resetModalOpened, resetModalClosedByEsc },
    persistence: { coinsPreReload, coinsPostReload, rankPreReload, rankPostReload, persisted: coinsPreReload === coinsPostReload && rankPreReload === rankPostReload },
    viewports: { portraitMetrics, rackMetrics, battleMetrics, landscapeMetrics, desktopMetrics },
    errors
  };
  fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

run().catch(e => { console.error(e); process.exit(1); });
