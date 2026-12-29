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

  const portraitMenuMetrics = await measureViewport(page, 'portrait-390x844-menu');
  await snap(page, '00-main-menu');
  await page.locator('#menuContinueBtn').tap();
  await page.waitForTimeout(250);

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
    const forgeDisabled = await page.locator('#forgeBtn').isDisabled();
    const forgeLabel = await getText(page, '#forgeBtn');
    const costText = forgeLabel;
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
    if (opts.captureForgeAnim) {
      await page.waitForTimeout(420);
      await snap(page, opts.captureForgeAnim);
    }
    await page.waitForSelector('#weaponModal.open', { timeout: 5000 });
    await page.waitForTimeout(opts.isStarExpect ? 860 : 520); // let star banner + auto-hit play!
    if (opts.captureTest) await snap(page, opts.captureTest);
    const wName = await getText(page, '#mWeaponName');
    const wRarity = await getText(page, '#mRarityBadge');
    const wType = await getText(page, '#mTypeClassBadge');
    const wDmg = await getText(page, '#mPowerNum');
    const wCombo = await getText(page, '#mWeaponCombo');

    if (opts.whackExtra) {
      await page.locator('#dummyCanvas').tap();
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
    captureForgeAnim: '01b-forge-anvil',
    isStarExpect: true,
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
  // Forge 1 more with Fizzy Soda mutation (2x permanent burn!) to keep for Battle
  cycles.push(await forgeAndObserve('Baseball Bat', 'Clicky Pen', { mutName: 'Fizzy Soda', action: 'keep' }));

  // Test the free buyer/craving reroll exploit via real UI taps in BATTLE -> ARSENAL sub-tab!
  await page.locator('.nav-btn[data-tab="battle"]').tap();
  await page.waitForTimeout(200);
  await page.locator('#battleSubTabs [data-battle-tab="arsenal"]').tap();
  await page.waitForTimeout(250);
  await snap(page, '08-rack-screen');
  const rackMetrics = await measureViewport(page, 'portrait-battle-arsenal');

  const rerollTest = [];
  for (let i = 0; i < 3; i++) {
    await page.locator('#arsenalSpotlight [data-act="sell"]').first().tap();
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

  // Test SHOP & Tier 2 Gate Boss redirect!
  await page.locator('.nav-btn[data-tab="shop"]').tap();
  await page.waitForTimeout(250);
  const shopCoinsBefore = parseInt(await getText(page, '#coinCount'), 10);
  await snap(page, '09-shop-t1');
  await page.locator('#shopTierTabs .tier-pill', { hasText: 'T2' }).tap();
  await page.waitForTimeout(220);
  await snap(page, '10-shop-t2-gate');
  const gateBtnVisible = (await page.locator('#challengeGateBossBtn').count()) === 1;
  const gateBtnLabel = gateBtnVisible ? await getText(page, '#challengeGateBossBtn') : null;
  const shopCoinsAfter = parseInt(await getText(page, '#coinCount'), 10);
  if (gateBtnVisible) {
    await page.locator('#challengeGateBossBtn').tap();
    await page.waitForTimeout(280);
  } else {
    await page.locator('.nav-btn[data-tab="battle"]').tap();
    await page.waitForTimeout(300);
  }

  // Test BATTLE ARENA screen + V6 checks (Arena sub-tab default, Gate Boss at bottom, Pre-Battle Wager modal, weapon inspect!)
  await page.locator('#battleSubTabs [data-battle-tab="arena"]').tap();
  await page.waitForTimeout(180);
  await snap(page, '12-battle-arena');
  const battleMetrics = await measureViewport(page, 'portrait-battle');
  const arenaAudit = await page.evaluate(() => {
    const boardTxt = document.getElementById('rivalBoard')?.textContent || '';
    const hasWinPct = /\d+%\s*win/i.test(boardTxt);
    const gateRival = activeRivals.find(r => r.isGateBoss);
    const rookieRival = activeRivals.find(r => r.ladderStage === 0);
    const gateBossIsLast = activeRivals.length > 0 && !!activeRivals[activeRivals.length - 1].isGateBoss;
    const regularRivals = activeRivals.filter(r => !r.isGateBoss && !r.isRoamingBoss && r.tierId !== 'boss');
    const regularNonStarCount = regularRivals.filter(r => !r.weapon.isStar).length;
    const rookieLowWager = rookieRival ? BattleSystem.computeWagerSpec(null, rookieRival, 500, 'low').wagerAmount : -1;
    const rookieMaxWager = rookieRival ? BattleSystem.computeWagerSpec(null, rookieRival, 500, 'max').wagerAmount : -1;
    const contenderLowWager = activeRivals[1] ? BattleSystem.computeWagerSpec(null, activeRivals[1], 500, 'low').wagerAmount : -1;
    const gateBossLowWager = gateRival ? BattleSystem.computeWagerSpec(null, gateRival, 500, 'low').wagerAmount : -1;
    return {
      hasWinPct,
      hasLadderBar: !!document.getElementById('battleLadderProgress'),
      ladderCount: activeRivals.length,
      rookieLowWager,
      rookieMaxWager,
      contenderLowWager,
      gateBossLowWager,
      rookieUnlocked: rookieRival ? getRivalLockStatus(rookieRival).unlocked : false,
      gateBossLockedInitially: gateRival ? !getRivalLockStatus(gateRival).unlocked : null,
      hasGateBoss: !!gateRival,
      gateBossIsLast,
      gateBossNoShatter: gateRival ? !!gateRival.noShatter : null,
      regularCount: regularRivals.length,
      regularNonStarCount,
      hasPreBattleModal: !!document.getElementById('preBattleModal'),
      noFieldNotesModal: !document.getElementById('fieldNotesModal')
    };
  });
  // Test Pre-Battle Wager modal toggle
  await page.locator('.rival-card .rival-fight-btn:not(:disabled)').first().tap();
  await page.waitForSelector('#preBattleModal.open', { timeout: 3000 });
  await page.waitForTimeout(150);
  arenaAudit.wagerSafeLabel = await getText(page, '#pbWagerBar [data-wager="low"]');
  await page.locator('#pbWagerBar [data-wager="mid"]').tap();
  await page.waitForTimeout(120);
  const wagerMidActive = await page.locator('#pbWagerBar [data-wager="mid"].active').count() === 1;
  await page.locator('#pbWagerBar [data-wager="low"]').tap();
  await page.waitForTimeout(120);
  await page.locator('#closePreBattleBtn').tap();
  await page.waitForTimeout(150);
  // Test rival weapon inspect modal
  await page.locator('.rival-weapon-img').first().tap();
  await page.waitForTimeout(180);
  const rivalInspectOpen = await page.locator('#weaponInspectModal.open').count() === 1;
  const rivalInspectMatchup = await getText(page, '#wiMatchup');
  await snap(page, '12b-weapon-inspect');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);

  // Select our Fizzy-mutated fighter via Fighter Picker modal
  await page.locator('#eqSwitchBtn').tap();
  await page.waitForSelector('#fighterPickerModal.open', { timeout: 3000 });
  await page.waitForTimeout(150);
  const fizzyRow = page.locator('#fighterPickerList .fp-row', { hasText: 'Fizzy' }).first();
  if ((await fizzyRow.count()) > 0) {
    await fizzyRow.tap();
    await page.waitForTimeout(150);
  } else {
    await page.locator('#closeFighterPickerBtn').tap();
    await page.waitForTimeout(120);
  }
  const mutChargesPre = await page.evaluate(() => {
    const e = state.rack.find(x => x.mutationId === 'fizzy');
    return e ? e.mutationCharges : null;
  });

  // Advance ladder to Gate Boss slot so this full playtest verifies both ladder unlock metadata & Tier 2 Gate Boss win!
  await page.evaluate(() => {
    state.tierLadderProgress = state.tierLadderProgress || {};
    state.tierLadderProgress['1'] = 3;
    saveState();
    renderBattleScreen();
  });
  await page.waitForTimeout(150);

  // Fight Tier 2 Gate Boss (or first available rival) using live ATB + Mutation Burn + QTE!
  const gateFightBtn = page.locator('.rival-card.rival-gate-boss .rival-fight-btn:not(:disabled)').first();
  const fightBtn = (await gateFightBtn.count()) > 0 ? gateFightBtn : page.locator('.rival-card .rival-fight-btn:not(:disabled)').first();
  let battleResult = null;
  let firedMutation = false;
  let sawQteDeck = false;
  let liveSnapped = false;
  let qteSnapped = false;
  let parryTested = false;
  let counterTested = false;
  let braceTested = false;
  let midBattleInspectPaused = false;
  if ((await fightBtn.count()) > 0) {
    const coinsPreFight = parseInt(await getText(page, '#coinCount'), 10);
    await fightBtn.tap();
    await page.waitForSelector('#preBattleModal.open', { timeout: 3000 });
    await page.waitForTimeout(150);
    await page.locator('#pbFightBtn').tap();
    await page.waitForSelector('#battleModal.open', { timeout: 4000 });
    await page.waitForTimeout(300);

    // Mid-battle weapon inspect pauses battle
    await page.locator('#bRivalWeaponBtn').tap();
    await page.waitForTimeout(160);
    midBattleInspectPaused = await page.evaluate(() => !!(BattleSystem.debugGetMinigameState() && BattleSystem.debugGetMinigameState().paused));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);

    for (let step = 0; step < 320; step++) {
      const done = await page.locator('#battleResultBox').isVisible();
      if (done) break;

      const mgState = await page.evaluate(() => BattleSystem.debugGetMinigameState());
      if (mgState && mgState.phase === 'PARRY_SWIPE' && mgState.target && mgState.nodes) {
        if (!parryTested) { parryTested = true; await snap(page, '13c-parry-minigame'); }
        const box = await page.locator('#minigameCanvas').boundingBox();
        if (box) {
          const sx = box.width / mgState.logicalW;
          const sy = box.height / mgState.logicalH;
          const pts = mgState.target.map(id => {
            const n = mgState.nodes[id];
            return { x: box.x + n.x * sx, y: box.y + n.y * sy };
          });
          await page.mouse.move(pts[0].x, pts[0].y);
          await page.mouse.down();
          for (let i = 1; i < pts.length; i++) {
            await page.mouse.move(pts[i].x, pts[i].y, { steps: 4 });
            await page.waitForTimeout(45);
          }
          await page.mouse.up();
        }
        await page.waitForTimeout(220);
        continue;
      }
      if (mgState && (mgState.phase === 'PARRY_WATCH' || mgState.phase === 'COUNTER_WATCH')) {
        await page.waitForTimeout(35);
        continue;
      }
      if (mgState && mgState.phase === 'COUNTER_TAP' && mgState.pads) {
        if (!counterTested) { counterTested = true; await snap(page, '13d-counter-minigame'); }
        const elapsedReplay = mgState.phaseTime - (mgState.leadInDur || 0);
        const targetRel = (mgState.cueTimes && mgState.cueTimes.length > mgState.tapIndex)
          ? (mgState.cueTimes[mgState.tapIndex] - mgState.cueTimes[0])
          : 0;
        if (elapsedReplay < targetRel - 0.04) {
          await page.waitForTimeout(35);
          continue;
        }
        const box = await page.locator('#minigameCanvas').boundingBox();
        if (box && mgState.tapIndex < mgState.pads.length) {
          const p = mgState.pads[mgState.tapIndex];
          const sx = box.width / mgState.logicalW;
          const sy = box.height / mgState.logicalH;
          await page.mouse.click(box.x + p.x * sx, box.y + p.y * sy);
        }
        await page.waitForTimeout(35);
        continue;
      }
      if (mgState && mgState.phase === 'BRACE_DIAL') {
        if (!braceTested) { braceTested = true; await snap(page, '13e-brace-minigame'); }
        if (mgState.ending || mgState.phaseGuardSec > 0) {
          await page.waitForTimeout(35);
          continue;
        }
        await page.keyboard.press('Space');
        await page.waitForTimeout(180);
        continue;
      }

      const qteVis = await page.locator('#qteDeck').isVisible();
      if (qteVis) {
        sawQteDeck = true;
        const bDis = await page.locator('#qteBraceBtn').isDisabled();
        if (!bDis) {
          if (!qteSnapped) { qteSnapped = true; await snap(page, '13b-live-qte'); }
          if (!parryTested && !(await page.locator('#qteParryBtn').isDisabled())) {
            await page.locator('#qteParryBtn').tap();
          } else if (!counterTested && !(await page.locator('#qteCounterBtn').isDisabled())) {
            await page.locator('#qteCounterBtn').tap();
          } else {
            await page.locator('#qteBraceBtn').tap();
          }
          await page.waitForTimeout(220);
          continue;
        }
      }

      const mutBtn = page.locator('#mutBlastBtn');
      if (!firedMutation && (await mutBtn.isVisible()) && !(await mutBtn.isDisabled())) {
        if (!liveSnapped) { liveSnapped = true; await snap(page, '13-live-battle'); }
        await mutBtn.tap();
        firedMutation = true;
        await page.waitForTimeout(260);
        continue;
      }

      const sVis = await page.locator('#strikeBtn').isVisible();
      const sDis = sVis ? await page.locator('#strikeBtn').isDisabled() : true;
      if (sVis && !sDis) {
        if (!liveSnapped) { liveSnapped = true; await snap(page, '13-live-battle'); }
        await page.locator('#strikeBtn').tap();
        await page.waitForTimeout(260);
        continue;
      }
      await page.waitForTimeout(160);
    }

    await page.waitForTimeout(900);
    const resTitle = await getText(page, '#bResultTitle');
    const resSub = await getText(page, '#bResultSub');
    const resRew = await getText(page, '#bResultReward');
    await snap(page, '14-battle-result');
    await page.locator('#bDoneBtn').tap();
    await page.waitForTimeout(250);
    // Step through 1-at-a-time stepped unlock reveal modal if queued
    const steppedUnlocks = [];
    for (let u = 0; u < 6; u++) {
      if (!(await page.locator('#unlockStepBox').isVisible())) break;
      const badge = await getText(page, '#unlockStepBadge');
      const title = await getText(page, '#unlockStepTitle');
      steppedUnlocks.push({ badge, title });
      const backBtn = page.locator('#unlockSecondaryBtn');
      if (await backBtn.isVisible()) {
        await backBtn.tap();
      } else {
        await page.locator('#unlockNextBtn').tap();
      }
      await page.waitForTimeout(200);
    }
    const coinsPostFight = parseInt(await getText(page, '#coinCount'), 10);
    battleResult = { resTitle, resSub, resRew, steppedUnlocks, firedMutation, sawQteDeck, parryTested, counterTested, braceTested, midBattleInspectPaused, coinsPreFight, coinsPostFight };
  }
  const mutChargesPost = await page.evaluate(() => {
    const e = state.rack.find(x => x.mutationId === 'fizzy');
    return e ? e.mutationCharges : null;
  });
  const unlockStatePost = await page.evaluate(() => ({
    unlockedTiers: state.unlockedTiers,
    unlockedMutations: state.unlockedMutations
  }));
  const t2Unlocked = unlockStatePost.unlockedTiers.includes(2);

  // Milestone 5C deep crafting & swappable dummy checks!
  await page.locator('.nav-btn[data-tab="forge"]').tap();
  await page.waitForTimeout(200);
  const c5Catalog = await page.evaluate(() => ({
    itemsCount: ITEMS.length,
    antiCount: Object.keys(ANTI_RECIPES).length,
    eggCount: Object.keys(EASTER_EGG_RECIPES).length,
    dummyCount: DummyArena.TARGET_DUMMIES.length
  }));
  // Grant test items & coins in-memory via game state so we can exercise T1/T2/T3 combos cleanly
  await page.evaluate(() => {
    ['glue', 'pan', 'guitaramp', 'battery', 'hammer'].forEach(id => {
      if (!state.unlocked.includes(id)) state.unlocked.push(id);
    });
    state.coins = Math.max(state.coins, 500);
    saveState(); renderHUD(); renderItemGrid(); renderSupplyShop();
  });

  // 1) Anti-Synergy: glue + pan -> Non-Stick Glue + Science Fail Grant
  const preBlunderCoins = parseInt(await getText(page, '#coinCount'), 10);
  await page.evaluate(() => {
    const w = craftWeapon('glue', 'pan', null);
    openWeaponModal(w, { isNew: true, startOnSell: false });
  });
  await page.waitForSelector('#weaponModal.open', { timeout: 3000 });
  await page.waitForTimeout(300);
  const blunderBadge = await getText(page, '#mSpecialBadge');
  const postBlunderCoins = parseInt(await getText(page, '#coinCount'), 10);
  const blunderState = await page.evaluate(() => ({
    isAnti: currentWeapon && currentWeapon.isAntiSynergy,
    blunders: state.discoveredBlunders
  }));
  await page.locator('#keepRackBtn').tap();
  await page.waitForTimeout(180);

  // 2) Booster: guitaramp + bat -> Amped Baseball Bat (WOOD type preserved!)
  const boostCheck = await page.evaluate(() => {
    const w = craftWeapon('guitaramp', 'bat', null);
    return { name: w.name, isBoosted: w.isBoosted, battleType: w.battleType, boostTier: w.boostTier };
  });

  // 3) Easter Egg: battery + hammer -> Auto Hammer
  await page.evaluate(() => {
    const w = craftWeapon('battery', 'hammer', null);
    openWeaponModal(w, { isNew: true, startOnSell: false });
  });
  await page.waitForSelector('#weaponModal.open', { timeout: 3000 });
  await page.waitForTimeout(300);
  const eggCheck = await page.evaluate(() => ({
    name: currentWeapon && currentWeapon.name,
    isEgg: currentWeapon && currentWeapon.isEasterEgg,
    eggs: state.discoveredEasterEggs
  }));
  await page.locator('#keepRackBtn').tap();
  await page.waitForTimeout(180);

  // 4) Fill Rack to capacity (5/5), test Fuse Mode bypasses Rack-full lock & fuses 5 -> 4!
  await page.evaluate(() => {
    while (state.rack.length < state.rackCapacity) {
      const w = craftWeapon('bat', 'pen', null);
      state.rack.push({ uid: 'w_fill_' + state.rack.length + '_' + Date.now(), items: w.items.slice(), mutationId: null, wins: 0, insured: false, bestUpsetOdds: 100 });
    }
    saveState(); renderHUD(); renderSlots(); renderRack();
  });
  const rackCountBeforeFuse = await page.evaluate(() => state.rack.length);
  await page.locator('#modeFuseBtn').tap();
  await page.waitForTimeout(220);
  await snap(page, '15-forge-fuse-mode');
  await page.locator('#itemGrid .fuse-weapon-card').nth(0).tap();
  await page.waitForTimeout(120);
  await page.locator('#itemGrid .fuse-weapon-card').nth(1).tap();
  await page.waitForTimeout(150);
  const fuseBtnDisabled = await page.locator('#forgeBtn').isDisabled();
  let hybridCheck = null;
  if (!fuseBtnDisabled) {
    await page.locator('#forgeBtn').tap();
    await page.waitForSelector('#weaponModal.open', { timeout: 4000 });
    await page.waitForTimeout(650);
    await snap(page, '16-hybrid-modal');
    hybridCheck = await page.evaluate(() => ({
      rackAfter: state.rack.length,
      name: currentWeapon && currentWeapon.name,
      fusionDepth: currentWeapon && currentWeapon.fusionDepth,
      secondaryType: currentWeapon && currentWeapon.secondaryType,
      badge: document.getElementById('mSpecialBadge')?.textContent,
      snapOk: (FusionRenderer.getWeaponSnapshotURL(currentWeapon) || '').startsWith('data:image/png')
    }));
    await page.locator('#keepRackBtn').tap();
    await page.waitForTimeout(180);
  }
  await page.locator('#modeItemsBtn').tap();
  await page.waitForTimeout(150);

  // 5) Shop GEAR & DUMMIES tab: buy Parry/Counter kit + Tin Can Knight (METAL)
  await page.locator('.nav-btn[data-tab="shop"]').tap();
  await page.waitForTimeout(220);
  await page.locator('#shopModeTabs [data-shop-tab="gear"]').tap();
  await page.waitForTimeout(200);
  const hasParryBuy = (await page.locator('#buyParryChargeBtn').count()) === 1;
  const hasCounterBuy = (await page.locator('#buyCounterChargeBtn').count()) === 1;
  if (hasParryBuy && !(await page.locator('#buyParryChargeBtn').isDisabled())) {
    await page.locator('#buyParryChargeBtn').tap();
    await page.waitForTimeout(120);
  }
  await page.locator('[data-dummy-buy="tincan"]').tap();
  await page.waitForTimeout(200);
  await snap(page, '17-shop-dummies');
  await page.locator('#shopModeTabs [data-shop-tab="supplies"]').tap();
  await page.waitForTimeout(120);
  const dummyCheck = await page.evaluate(() => {
    const w = craftWeapon('battery', 'hammer', null);
    openWeaponModal(w, { isNew: false, startOnSell: false });
    return { equipped: state.equippedDummy, unlocked: state.unlockedDummies };
  });
  await page.waitForSelector('#weaponModal.open', { timeout: 3000 });
  await page.waitForTimeout(650);
  const electricVsMetalLogged = await page.evaluate(() => !!(state.discoveredMatchups && state.discoveredMatchups['ELECTRIC>METAL']));
  await page.locator('#swapDummyBtn').tap();
  await page.waitForTimeout(250);
  const swappedDummyId = await page.evaluate(() => state.equippedDummy);
  await page.locator('#keepRackBtn').tap();
  await page.waitForTimeout(180);

  // Test DEX screen (Stars, Eggs, Blunders)
  await page.locator('.nav-btn[data-tab="dex"]').tap();
  await page.waitForTimeout(250);
  const dexSub = await getText(page, '#dexCategoryTabs .dex-cat-tab.active');
  await page.locator('#dexCategoryTabs [data-dex-cat="eggs"]').tap();
  await page.waitForTimeout(200);
  const dexEggsSub = await getText(page, '#dexCategoryTabs .dex-cat-tab.active');
  await snap(page, '18-dex-eggs-blunders');
  await page.locator('#dexCategoryTabs [data-dex-cat="blunders"]').tap();
  await page.waitForTimeout(200);
  const dexBlundersSub = await getText(page, '#dexCategoryTabs .dex-cat-tab.active');
  const milestone5C = {
    c5Catalog,
    blunderCheck: { badge: blunderBadge, ...blunderState, grantReceived: postBlunderCoins >= preBlunderCoins + 25, preBlunderCoins, postBlunderCoins },
    boostCheck,
    eggCheck,
    fusionCheck: { rackCountBeforeFuse, fuseBtnDisabled, hybridCheck },
    dummyCheck: { ...dummyCheck, electricVsMetalLogged, swappedDummyId },
    dexEggsSub,
    dexBlundersSub
  };
  await page.locator('#dexCategoryTabs [data-dex-cat="stars"]').tap();
  await page.waitForTimeout(120);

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

  // Milestone 5D: Personas, Booster Glow, Swimmer Battle Spectacle & Reaction Portrait!
  await page.locator('.nav-btn[data-tab="forge"]').tap();
  await page.waitForTimeout(180);
  const personaCheck = await page.evaluate(() => ({
    count: RivalPersonas.ALL_IDS.length,
    swimmerHasSpeedo: RivalPersonas.getPersona('swimmer').signatureCombos.some(p => p[0] === 'banana' && p[1] === 'hammock'),
    swimmerUrlOk: /^data:image\/(png|webp)/.test(AvatarRenderer.getPortraitURL('swimmer') || ''),
    playerUrlOk: /^data:image\/(png|webp)/.test(AvatarRenderer.getPortraitURL('player') || '')
  }));
  // Check Booster Bench glow organic signifier
  await page.evaluate(() => {
    slots = ['guitaramp', null];
    selectedMutationId = null;
    setForgeMode('items');
  });
  await page.waitForTimeout(140);
  const boosterGlowCheck = await page.evaluate(() => ({
    hasGlow: !!document.querySelector('.bench.booster-glow'),
    hint: document.getElementById('comboHint')?.textContent || ''
  }));
  await page.evaluate(() => { slots = [null, null]; renderSlots(); });

  // Spawn Splashy Stan (Swimmer wielding The Swimmer's Speedo!) with strongest Rack fighter (Auto Hammer ELECTRIC > WATER!)
  await page.evaluate(() => {
    const rackList = state.rack.map(hydrateRackWeapon).filter(Boolean);
    const f = rackList.find(w => w.battleType === 'ELECTRIC') || rackList.sort((a, b) => BattleSystem.getWeaponCombatPower(b) - BattleSystem.getWeaponCombatPower(a))[0] || craftWeapon('battery', 'hammer', null);
    if (!f.uid) {
      f.uid = 'w_5d_' + Date.now();
      state.rack.push({ uid: f.uid, items: f.items.slice(), mutationId: null, wins: 0, insured: false, bestUpsetOdds: 100 });
    }
    const stan = BattleSystem.createThemedRival('swimmer', 2);
    activeRivals.push(stan);
    beginBattle(f, stan, null);
  });
  await page.waitForSelector('#battleModal.open', { timeout: 4000 });
  await page.waitForTimeout(380);
  await snap(page, '19-battle-spectacle-5d');
  let battle5DResult = null;
  for (let step = 0; step < 320; step++) {
    if (await page.locator('#battleResultBox').isVisible()) break;
    const mgState = await page.evaluate(() => BattleSystem.debugGetMinigameState());
    if (mgState && (mgState.phase === 'PARRY_WATCH' || mgState.phase === 'COUNTER_WATCH')) {
      await page.waitForTimeout(35);
      continue;
    }
    if (mgState && mgState.phase === 'COUNTER_TAP' && mgState.pads) {
      if (!counterTested) { counterTested = true; await snap(page, '13d-counter-minigame'); }
      const elapsedReplay = mgState.phaseTime - (mgState.leadInDur || 0);
      const targetRel = (mgState.cueTimes && mgState.cueTimes.length > mgState.tapIndex)
        ? (mgState.cueTimes[mgState.tapIndex] - mgState.cueTimes[0])
        : 0;
      if (elapsedReplay < targetRel - 0.04) {
        await page.waitForTimeout(35);
        continue;
      }
      const box = await page.locator('#minigameCanvas').boundingBox();
      if (box && mgState.tapIndex < mgState.pads.length) {
        const p = mgState.pads[mgState.tapIndex];
        const sx = box.width / mgState.logicalW;
        const sy = box.height / mgState.logicalH;
        await page.mouse.click(box.x + p.x * sx, box.y + p.y * sy);
      }
      await page.waitForTimeout(35);
      continue;
    }
    if (mgState && mgState.phase === 'BRACE_DIAL') {
      if (!braceTested) { braceTested = true; await snap(page, '13e-brace-minigame'); }
      if (mgState.ending || mgState.phaseGuardSec > 0) {
        await page.waitForTimeout(35);
        continue;
      }
      await page.keyboard.press('Space');
      await page.waitForTimeout(180);
      continue;
    }
    if (await page.locator('#qteDeck').isVisible()) {
      if (!(await page.locator('#qteBraceBtn').isDisabled())) {
        if (!counterTested && !(await page.locator('#qteCounterBtn').isDisabled())) {
          await page.locator('#qteCounterBtn').tap();
        } else {
          await page.locator('#qteBraceBtn').tap();
        }
        await page.waitForTimeout(200);
        continue;
      }
    }
    if ((await page.locator('#strikeBtn').isVisible()) && !(await page.locator('#strikeBtn').isDisabled())) {
      await page.locator('#strikeBtn').tap();
      await page.waitForTimeout(220);
      continue;
    }
    await page.waitForTimeout(140);
  }
  await page.waitForTimeout(900);
  await snap(page, '20-battle-result-5d');
  battle5DResult = await page.evaluate(() => ({
    title: document.getElementById('bResultTitle')?.textContent?.trim(),
    quote: document.getElementById('bResultQuote')?.textContent?.trim(),
    portraitOk: (document.getElementById('bResultPortrait')?.src || '').startsWith('data:image/png')
  }));
  await page.locator('#bDoneBtn').tap();
  await page.waitForTimeout(220);
  const milestone5D = { personaCheck, boosterGlowCheck, battle5DResult, counterTestedAfter5D: counterTested };

  // Test reload persistence + POPULATED Start Screen & Save Slots modal bounds check (portrait & landscape!)
  const coinsPreReload = await getText(page, '#coinCount');
  const rankPreReload = await getText(page, '#rankLabel');
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(300);
  await page.locator('#openSaveSlotsBtn').tap();
  await page.waitForSelector('#saveSlotsModal.open', { timeout: 3000 });
  await page.waitForTimeout(150);
  const slotBoundsPortrait = await page.evaluate(() => {
    const card = document.querySelector('#menuSlotsGrid .save-slot-card:not(.empty)');
    if (!card) return { ok: false };
    const cr = card.getBoundingClientRect();
    const btns = Array.from(card.querySelectorAll('button')).map(b => {
      const r = b.getBoundingClientRect();
      return { txt: (b.textContent || '').trim(), left: Math.round(r.left), right: Math.round(r.right), inside: r.left >= cr.left - 1 && r.right <= cr.right + 1 };
    });
    return { cardW: Math.round(cr.width), btns, ok: btns.length >= 2 && btns.every(b => b.inside) };
  });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(220);
  await snap(page, '00b-main-menu-landscape');
  const slotBoundsLandscape = await page.evaluate(() => {
    const card = document.querySelector('#menuSlotsGrid .save-slot-card:not(.empty)');
    if (!card) return { ok: false };
    const cr = card.getBoundingClientRect();
    const btns = Array.from(card.querySelectorAll('button')).map(b => {
      const r = b.getBoundingClientRect();
      return { txt: (b.textContent || '').trim(), inside: r.left >= cr.left - 1 && r.right <= cr.right + 1 };
    });
    return { cardW: Math.round(cr.width), btns, ok: btns.length >= 2 && btns.every(b => b.inside) };
  });
  await page.locator('#closeSaveSlotsBtn').tap();
  await page.waitForTimeout(150);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  await page.locator('#menuContinueBtn').tap();
  await page.waitForTimeout(700);
  const coinsPostReload = await getText(page, '#coinCount');
  const rankPostReload = await getText(page, '#rankLabel');

  // Rotate to Landscape 844x390
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(250);
  const landscapeMetrics = await measureViewport(page, 'landscape-844x390-forge');
  await snap(page, '17-landscape-forge');

  // v5 Trait & Direct Matchup checks (per-weapon, NO Field Notes modal)
  const traitCheck = await page.evaluate(() => {
    const batBanana = craftWeapon('bat', 'banana', null);
    const highPrec = BattleSystem.computeCritWindow(craftWeapon('bat', 'pen', null), 0);
    const lowPrec = BattleSystem.computeCritWindow(craftWeapon('banana', 'rocks', null), 0);
    const dSum = TypeSystem.getDirectMatchupSummary('WATER', null);
    return {
      batBananaType: batBanana.battleType,
      batBananaTraits: batBanana.traits,
      highPrecGold: highPrec.goldWidth,
      lowPrecGold: lowPrec.goldWidth,
      highPrecWider: highPrec.goldWidth > lowPrec.goldWidth,
      directRingOk: dSum.strongVs === 'FIRE' && dSum.weakTo === 'ELECTRIC'
    };
  });
  // Dex row inspect check
  await page.locator('.nav-btn[data-tab="dex"]').tap();
  await page.waitForTimeout(200);
  const dexRowInspectBtn = page.locator('#dexList .dex-row.inspectable-row').first();
  let dexInspectOk = false;
  if ((await dexRowInspectBtn.count()) > 0) {
    await dexRowInspectBtn.tap();
    await page.waitForTimeout(160);
    dexInspectOk = await page.locator('#weaponInspectModal.open').count() === 1;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(140);
  }

  // Desktop 1280x720
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.locator('.nav-btn[data-tab="forge"]').tap();
  await page.waitForTimeout(250);
  const desktopMetrics = await measureViewport(page, 'desktop-1280x720-forge');
  await snap(page, '18-desktop-forge');

  // Isolated v3 -> v4 save migration check!
  const migCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const migPage = await migCtx.newPage();
  migPage.on('console', msg => { if (msg.type() === 'error') errors.consoleErrors.push('[mig] ' + msg.text()); });
  migPage.on('pageerror', err => errors.pageErrors.push('[mig] ' + err.message));
  await migPage.goto(GAME_URL, { waitUntil: 'load' });
  await migPage.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('silly_weapon_forge_v2', JSON.stringify({
      coins: 333,
      unlockedTiers: [1, 2],
      discoveredStars: ['bat+pen'],
      rack: [{ uid: 'w_v3', items: ['bat', 'banana'], mutationId: null, wins: 1, insured: false }]
    }));
  });
  await migPage.reload({ waitUntil: 'load' });
  await migPage.waitForTimeout(250);
  const migContinueTxt = await getText(migPage, '#menuContinueBtn');
  await migPage.locator('#openSaveSlotsBtn').tap();
  await migPage.waitForSelector('#saveSlotsModal.open', { timeout: 3000 });
  await migPage.waitForTimeout(150);
  const migMenuBadge = await getText(migPage, '#menuSlotsGrid .save-slot-badge');
  await migPage.locator('#closeSaveSlotsBtn').tap();
  await migPage.waitForTimeout(150);
  await migPage.locator('#menuContinueBtn').tap();
  await migPage.waitForTimeout(700);
  const migCoins = await getText(migPage, '#coinCount');
  const migRackBadge = await getText(migPage, '#navRackBadge');
  const migLadder = await migPage.evaluate(() => state.tierLadderProgress);
  await migCtx.close();
  const migrationCheck = { migMenuBadge, migContinueTxt, migCoins, migRackBadge, migLadder, ok: migCoins === '333' && migRackBadge === '1/5' && migLadder && migLadder['1'] === 4 && migLadder['2'] === 0 };

  // Cold-start Organic Onboarding QA (zero blocking tutorials, no Field Notes modal)
  const coldCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const coldPage = await coldCtx.newPage();
  coldPage.on('console', msg => { if (msg.type() === 'error') errors.consoleErrors.push('[cold] ' + msg.text()); });
  coldPage.on('pageerror', err => errors.pageErrors.push('[cold] ' + err.message));
  await coldPage.goto(GAME_URL, { waitUntil: 'load' });
  await coldPage.evaluate(() => localStorage.clear());
  await coldPage.reload({ waitUntil: 'load' });
  await coldPage.waitForTimeout(250);
  await coldPage.locator('#menuContinueBtn').tap();
  await coldPage.waitForTimeout(220);
  const noBlockingModals = await coldPage.evaluate(() => !document.querySelector('.modal-backdrop.open'));
  const noFieldNotes = await coldPage.evaluate(() => !document.getElementById('fieldNotesModal'));
  await coldCtx.close();
  const coldStartCheck = { noBlockingModals, noFieldNotes, ok: noBlockingModals && noFieldNotes };

  await browser.close();

  const report = {
    url: GAME_URL,
    loadMs,
    initial: { initialCoins, initialRank, initialInv, initialItemCount },
    cycles,
    rerollTest,
    shop: { shopCoinsBefore, gateBtnVisible, gateBtnLabel, t2Unlocked, shopCoinsAfter, hasParryBuy, hasCounterBuy },
    arenaAudit: { ...arenaAudit, wagerMidActive, rivalInspectOpen, rivalInspectMatchup },
    slotBounds: { slotBoundsPortrait, slotBoundsLandscape },
    mutationBurnCheck: { mutChargesPre, mutChargesPost, burned: mutChargesPre === 2 && mutChargesPost === 1 },
    unlockStatePost,
    battleResult,
    dexSub,
    settingsCheck: { ...settingsCheck, resetModalOpened, resetModalClosedByEsc },
    persistence: { coinsPreReload, coinsPostReload, rankPreReload, rankPostReload, persisted: coinsPreReload === coinsPostReload && rankPreReload === rankPostReload },
    milestone5A: { traitCheck, dexInspectOk, migrationCheck },
    milestone5C,
    milestone5D,
    coldStartCheck,
    viewports: { portraitMenuMetrics, portraitMetrics, rackMetrics, battleMetrics, landscapeMetrics, desktopMetrics },
    errors
  };
  fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

run().catch(e => { console.error(e); process.exit(1); });
