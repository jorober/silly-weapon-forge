import { chromium } from './node_modules/playwright/index.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PW_PORT || 4185);
const BASE_URL = `http://127.0.0.1:${PORT}/`;
const OUT_DIR = process.env.PW_OUT_DIR || path.join(__dirname, 'playtest-run-latest');

fs.mkdirSync(OUT_DIR, { recursive: true });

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

function attachListeners(page, bucket, label) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') bucket.consoleErrors.push(`[${label}] ${msg.text()}`);
  });
  page.on('pageerror', (err) => {
    bucket.pageErrors.push(`[${label}] ${err.message}`);
  });
  page.on('requestfailed', (req) => {
    const u = req.url() || '';
    if (!u.startsWith('data:')) {
      bucket.failedRequests.push({ label, url: u, reason: req.failure()?.errorText || 'failed' });
    }
  });
}

async function snap(page, name) {
  const p = path.join(OUT_DIR, `${name}.png`);
  await page.screenshot({ path: p, fullPage: false });
  return p;
}

async function sampleAudioRMS(page, durationMs = 300, stepMs = 50) {
  return await page.evaluate(async ({ dur, step }) => {
    const analyser = typeof SFX !== 'undefined' && SFX.getDebugAnalyser ? SFX.getDebugAnalyser() : null;
    if (!analyser) return { ok: false, reason: 'No analyser', maxRms: 0, maxPeak: 0 };
    const buf = new Float32Array(analyser.fftSize);
    const rmsSamples = [];
    let maxPeak = 0;
    const end = performance.now() + dur;
    while (performance.now() < end) {
      analyser.getFloatTimeDomainData(buf);
      let sumSq = 0;
      for (let i = 0; i < buf.length; i++) {
        const s = buf[i];
        sumSq += s * s;
        const a = Math.abs(s);
        if (a > maxPeak) maxPeak = a;
      }
      rmsSamples.push(Math.sqrt(sumSq / buf.length));
      await new Promise((r) => setTimeout(r, step));
    }
    return {
      ok: true,
      maxRms: Math.max(...rmsSamples),
      avgRms: rmsSamples.reduce((a, b) => a + b, 0) / Math.max(1, rmsSamples.length),
      maxPeak
    };
  }, { dur: durationMs, step: stepMs });
}

async function checkGlobalHygiene(page, label, opts = {}) {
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
    const navTabs = navBtns.map((b) => b.getAttribute('data-tab'));
    const badgeInArsenal = !!document.querySelector('.nav-btn[data-tab="arsenal"] #navRackBadge');
    const sillyText = /\bSILLY\b/i.test(document.body.innerText);

    const smallTargets = [];
    document.querySelectorAll('button, [role="button"], .item-card, .slot, .nav-btn, .av-swatch').forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.pointerEvents === 'none') return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if (r.width < 43.5 || r.height < 43.5) {
        smallTargets.push({
          id: el.id || '',
          cls: (el.className || '').toString().slice(0, 32),
          w: Math.round(r.width),
          h: Math.round(r.height),
          txt: (el.textContent || '').trim().slice(0, 20)
        });
      }
    });
    return {
      muted,
      overflow,
      presentDeleted,
      smallFontsCount: smallFonts.length,
      smallFontsSample: smallFonts.slice(0, 5),
      navTabs,
      badgeInArsenal,
      sillyText,
      smallTargetsCount: smallTargets.length,
      smallTargetsSample: smallTargets.slice(0, 12)
    };
  });
  assert(stats.muted === '#bcc3db', `[${label}] --muted expected #bcc3db, got ${stats.muted}`);
  assert(stats.overflow <= 1, `[${label}] Horizontal overflow detected: ${stats.overflow}px`);
  assert(stats.presentDeleted.length === 0, `[${label}] Deleted IDs present: ${stats.presentDeleted.join(', ')}`);
  assert(stats.smallFontsCount === 0, `[${label}] CSS font-size < 12px: ${stats.smallFontsSample.join(' | ')}`);
  assert(stats.navTabs.join(',') === 'forge,arena,arsenal,shop,dex', `[${label}] Unexpected nav tabs: ${stats.navTabs.join(',')}`);
  assert(stats.badgeInArsenal, `[${label}] #navRackBadge must live inside ARSENAL tab`);
  assert(!stats.sillyText, `[${label}] Forbidden 'SILLY' text found in rendered UI`);
  if (!opts.allowSmallTargets) {
    assert(stats.smallTargetsCount === 0, `[${label}] Touch targets <44px: ${JSON.stringify(stats.smallTargetsSample)}`);
  }
  return stats;
}

async function checkForgeFold(page, label) {
  const m = await page.evaluate(() => {
    const nav = document.querySelector('.nav').getBoundingClientRect();
    const forgeBtn = document.getElementById('forgeBtn').getBoundingClientRect();
    const swapBtn = document.getElementById('swapSlotsBtn').getBoundingClientRect();
    const elBtns = Array.from(document.querySelectorAll('#invElFilterRow .el-filter-btn')).map((b) => Math.round(b.getBoundingClientRect().height));
    return {
      clearance: Math.round(nav.top - forgeBtn.bottom),
      swapW: Math.round(swapBtn.width),
      swapH: Math.round(swapBtn.height),
      minElBtnH: elBtns.length ? Math.min(...elBtns) : 0
    };
  });
  assert(m.clearance >= 8, `[${label}] #forgeBtn clearance above .nav expected >=8px, got ${m.clearance}px`);
  assert(m.swapW >= 44 && m.swapH >= 44, `[${label}] #swapSlotsBtn too small: ${m.swapW}x${m.swapH}`);
  assert(m.minElBtnH >= 44, `[${label}] Element filter height < 44px: ${m.minElBtnH}`);
  return m;
}

async function checkArenaFold(page, label) {
  const m = await page.evaluate(() => {
    const nav = document.querySelector('.nav').getBoundingClientRect();
    const fight = document.getElementById('arenaFightCtaBtn').getBoundingClientRect();
    const rungs = document.getElementById('arenaRungCarousel').getBoundingClientRect();
    const screen = document.getElementById('screen-arena');
    return {
      navTop: Math.round(nav.top),
      fightBottom: Math.round(fight.bottom),
      rungsBottom: Math.round(rungs.bottom),
      screenScrollH: screen.scrollHeight,
      screenClientH: screen.clientHeight
    };
  });
  assert(m.fightBottom <= m.navTop + 1, `[${label}] FIGHT! (${m.fightBottom}) overlaps .nav (${m.navTop})`);
  assert(m.rungsBottom <= m.navTop + 1, `[${label}] Rung carousel (${m.rungsBottom}) overlaps .nav (${m.navTop})`);
  assert(m.screenScrollH <= m.screenClientH + 2, `[${label}] #screen-arena scrolls (${m.screenScrollH} > ${m.screenClientH})`);
  return m;
}

async function playBattleUntilResult(page, opts = {}) {
  let sawRaceTrack = false;
  let sawCritGauge = false;
  let sawPausedInInspect = false;
  let sawKeepPausedAfterZoom = false;
  let sawPixelsFrozen = false;
  let sawCutin = false;
  let snappedLive = false;
  let didInspect = false;
  const maxSteps = opts.maxSteps || 450;

  for (let i = 0; i < maxSteps; i++) {
    if (await page.locator('#battleResultBox').isVisible().catch(() => false)) break;

    const probe = await page.evaluate(() => {
      const mg = BattleSystem.debugGetMinigameState ? BattleSystem.debugGetMinigameState() : null;
      const ci = BattleSystem.debugGetCutinState ? BattleSystem.debugGetCutinState() : null;
      const rc = document.getElementById('turnRaceCanvas');
      let racePixels = 0;
      if (rc) {
        const d = rc.getContext('2d').getImageData(0, 0, rc.width, rc.height).data;
        for (let k = 3; k < d.length; k += 4) { if (d[k] > 0) racePixels++; }
      }
      const cg = document.getElementById('critGaugeCanvas');
      let critOk = false;
      if (cg && cg.width > 360) {
        const d2 = cg.getContext('2d').getImageData(0, 0, cg.width, cg.height).data;
        let nz = 0;
        for (let k = 3; k < d2.length; k += 4) { if (d2[k] > 0) nz++; }
        critOk = nz > 1000;
      }
      return { mg, ci, racePixels, rcH: rc ? Math.round(rc.getBoundingClientRect().height) : 0, critOk };
    });

    if (probe.racePixels > 400 && probe.rcH >= 28) sawRaceTrack = true;
    if (probe.critOk) sawCritGauge = true;
    if (probe.ci) sawCutin = true;

    if (opts.checkMidBattleInspect && !didInspect && probe.mg && probe.mg.phase === 'READY_STRIKE') {
      didInspect = true;
      await snap(page, opts.liveShotName || '06-battle-live-390');
      snappedLive = true;
      await page.locator('#bRivalWeaponBtn').click();
      await page.waitForSelector('#weaponInspectModal.open', { timeout: 3000 });
      await page.waitForTimeout(80);
      const p1 = await page.evaluate(() => {
        const badge = document.getElementById('wiPausedBadge');
        const mg = BattleSystem.debugGetMinigameState();
        const c = document.getElementById('battleCanvas');
        return {
          pausedBadge: !!(badge && getComputedStyle(badge).display !== 'none' && mg && mg.paused),
          snap: c ? c.toDataURL('image/png') : null
        };
      });
      await page.waitForTimeout(260);
      const p2 = await page.evaluate(() => {
        const c = document.getElementById('battleCanvas');
        return { snap: c ? c.toDataURL('image/png') : null };
      });
      sawPausedInInspect = p1.pausedBadge;
      sawPixelsFrozen = !!(p1.snap && p2.snap && p1.snap === p2.snap);

      await page.locator('#wiArtZoomBtn').click();
      await page.waitForSelector('#artZoomModal.open', { timeout: 3000 });
      await page.waitForTimeout(100);
      await page.locator('#closeArtZoomBtn').click();
      await page.waitForTimeout(120);
      sawKeepPausedAfterZoom = await page.evaluate(() => {
        const insp = document.getElementById('weaponInspectModal');
        const mg = BattleSystem.debugGetMinigameState();
        return !!(insp && insp.classList.contains('open') && mg && mg.paused);
      });
      await page.locator('#closeWeaponInspectBtn').click();
      await page.waitForTimeout(100);
      continue;
    }

    if (probe.mg && probe.mg.phase === 'READY_STRIKE') {
      if (!snappedLive && opts.liveShotName) {
        await snap(page, opts.liveShotName);
        snappedLive = true;
      }
      await page.evaluate(() => new Promise((resolve) => {
        let frames = 0;
        function check() {
          const s = BattleSystem.debugGetMinigameState ? BattleSystem.debugGetMinigameState() : null;
          if (!s || s.phase !== 'READY_STRIKE') { resolve(); return; }
          const center = typeof s.zoneCenter === 'number' ? s.zoneCenter : 0.5;
          const gw = typeof s.goldWidth === 'number' ? s.goldWidth : 0.08;
          if (Math.abs((s.markerPos ?? 0.5) - center) <= Math.max(0.03, gw * 0.45) || ++frames > 100) {
            if (BattleSystem.triggerStrike) BattleSystem.triggerStrike();
            resolve();
            return;
          }
          requestAnimationFrame(check);
        }
        requestAnimationFrame(check);
      }));
      await page.waitForTimeout(120);
      continue;
    }

    if (probe.mg && probe.mg.phase === 'RIVAL_QTE' && await page.locator('#qteDeck').isVisible().catch(() => false)) {
      if (await page.locator('#qteTakeHitBtn').isEnabled().catch(() => false)) {
        await page.locator('#qteTakeHitBtn').click({ timeout: 600 }).catch(() => {});
      } else if (await page.locator('#qteBraceBtn').isEnabled().catch(() => false)) {
        await page.locator('#qteBraceBtn').click({ timeout: 600 }).catch(() => {});
      }
      await page.waitForTimeout(120);
      continue;
    }

    if (probe.mg && probe.mg.phase === 'BRACE_DIAL') {
      if (!probe.mg.ending && probe.mg.phaseGuardSec <= 0) {
        await page.keyboard.press('Space');
      }
      await page.waitForTimeout(100);
      continue;
    }

    await page.waitForTimeout(80);
  }

  return { sawRaceTrack, sawCritGauge, sawPausedInInspect, sawPixelsFrozen, sawKeepPausedAfterZoom, sawCutin };
}

async function dismissSteppedUnlocks(page) {
  const list = [];
  for (let u = 0; u < 8; u++) {
    if (!(await page.locator('#unlockStepBox').isVisible().catch(() => false))) break;
    const badge = (await page.locator('#unlockStepBadge').textContent().catch(() => ''))?.trim();
    const title = (await page.locator('#unlockStepTitle').textContent().catch(() => ''))?.trim();
    list.push({ badge, title });
    const sec = page.locator('#unlockSecondaryBtn');
    if (await sec.isVisible().catch(() => false)) {
      await sec.click();
    } else {
      await page.locator('#unlockNextBtn').click();
    }
    await page.waitForTimeout(180);
  }
  return list;
}

async function runSection(report, name, fn) {
  try {
    const data = await fn();
    report.checks[name] = { ...(data || {}), pass: true };
    console.log(`[PASS] ${name}`);
  } catch (err) {
    report.checks[name] = { pass: false, error: err && err.message ? err.message : String(err) };
    console.error(`[FAIL] ${name}: ${err && err.message ? err.message : err}`);
  }
}

async function run() {
  const report = {
    url: BASE_URL,
    outDir: OUT_DIR,
    checks: {},
    errors: { consoleErrors: [], pageErrors: [], failedRequests: [] }
  };

  const serverProc = startDistServer();
  let browserBlocked = null;
  let browserMain = null;

  try {
    await waitForHttp(BASE_URL, 15000);

    // 1. AUTOPLAY-BLOCKED BOOT CHECK
    await runSection(report, 'autoplayBlocked', async () => {
      browserBlocked = await chromium.launch({
        headless: true,
        args: ['--autoplay-policy=user-gesture-required']
      });
      const ctx = await browserBlocked.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true
      });
      await ctx.addInitScript(() => {
        let unlocked = false;
        const mark = () => { unlocked = true; };
        ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach((ev) => {
          window.addEventListener(ev, mark, { capture: true, passive: true });
        });
        const OrigAC = window.AudioContext || window.webkitAudioContext;
        if (OrigAC && OrigAC.prototype) {
          const stateDesc = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state');
          const origResume = OrigAC.prototype.resume;
          Object.defineProperty(OrigAC.prototype, 'state', {
            configurable: true,
            get() { return unlocked ? stateDesc.get.call(this) : 'suspended'; }
          });
          OrigAC.prototype.resume = function () {
            if (!unlocked) return Promise.resolve();
            return origResume.call(this);
          };
        }
      });
      const page = await ctx.newPage();
      attachListeners(page, report.errors, 'autoplay-blocked');
      await page.goto(BASE_URL, { waitUntil: 'load' });
      await page.waitForTimeout(450);

      const before = await page.evaluate(() => {
        const b = document.getElementById('menuSoundToggleBtn');
        const st = Music.getDebugStats();
        return { text: b?.textContent.trim(), prompt: b?.classList.contains('tap-music-prompt'), blocked: st.autoplayBlocked, muted: Music.muted };
      });
      assert(before.text === '♪ TAP FOR MUSIC' && before.prompt && before.blocked, `Expected tap-for-music prompt, got ${JSON.stringify(before)}`);
      await page.locator('#menuSoundToggleBtn').click({ force: true });
      await page.waitForTimeout(1400);
      const after = await page.evaluate(() => {
        const b = document.getElementById('menuSoundToggleBtn');
        const st = Music.getDebugStats();
        return { text: b?.textContent.trim(), prompt: b?.classList.contains('tap-music-prompt'), ctxState: st.ctxState, muted: Music.muted, track: st.activeTrackId };
      });
      assert(after.ctxState === 'running' && after.muted === false && after.text === 'SOUND: ON' && !after.prompt, `Autoplay unlock failed: ${JSON.stringify(after)}`);
      await ctx.close();
      await browserBlocked.close();
      browserBlocked = null;
      return { before, after };
    });

    // 2. MAIN BROWSER (AUTOPLAY ALLOWED)
    browserMain = await chromium.launch({
      headless: true,
      args: ['--autoplay-policy=no-user-gesture-required']
    });

    const ctx = await browserMain.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true
    });
    const page = await ctx.newPage();
    attachListeners(page, report.errors, '390x844');

    await page.goto(BASE_URL, { waitUntil: 'load' });
    await page.waitForFunction(() => {
      const st = Music.getDebugStats();
      return st.ctxState === 'running' && Music.isPlaying && !!st.activeTrackId;
    }, null, { timeout: 8000 });
    await page.waitForTimeout(350);
    await snap(page, '00-main-menu');

    // 2a. Audio autoplay + continuous playback across all 5 tabs
    let bootAudio = null;
    await runSection(report, 'audioContinuity390', async () => {
      bootAudio = await page.evaluate(() => Music.getDebugStats());
      const rms = await sampleAudioRMS(page, 300, 50);
      assert(bootAudio.state === 'ambient' && rms.ok && rms.maxRms > 0.0004, `Landing ambient audio check failed: ${JSON.stringify({ bootAudio, rms })}`);
      await page.locator('#menuContinueBtn').tap();
      await page.waitForSelector('#screen-forge.active', { timeout: 8000 });
      await page.waitForTimeout(250);
      const states = {};
      for (const tab of ['forge', 'arena', 'arsenal', 'shop', 'dex', 'forge']) {
        await page.locator(`.nav-btn[data-tab="${tab}"]`).tap();
        await page.waitForTimeout(180);
        const st = await page.evaluate(() => Music.getDebugStats());
        states[tab] = { state: st.state, track: st.activeTrackId, transitions: st.transitionCount };
        assert(st.state === 'ambient', `Tab ${tab} left ambient: ${st.state}`);
        assert(st.activeTrackId === bootAudio.activeTrackId, `Tab ${tab} switched track`);
        assert(st.transitionCount === bootAudio.transitionCount, `Tab ${tab} increased transitionCount`);
      }
      const manifestInfo = await page.evaluate(() => ({
        ambient: (Music.manifest?.ambient || []).slice(),
        battle: (Music.manifest?.battle || []).slice(),
        boss: (Music.manifest?.boss || []).slice(),
        victory: (Music.manifest?.victory || []).slice(),
        stingers: Object.assign({}, Music.manifest?.stingers || {})
      }));
      return { bootTrack: bootAudio.activeTrackId, maxRms: +rms.maxRms.toFixed(5), transitionCount: bootAudio.transitionCount, manifestInfo };
    });

    // 2b. Forge UI, preview, swap, element filter, pacing, trait popover, Option A Mutate
    await runSection(report, 'forgeAndPacing390', async () => {
      await page.locator('.nav-btn[data-tab="forge"]').tap();
      await page.waitForTimeout(250);
      const hygiene = await checkGlobalHygiene(page, '390x844-forge');
      const fold = await checkForgeFold(page, '390x844-forge');
      const elBadgeInfo = await page.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll('#itemGrid .item-el-badge img.el-img'));
        return {
          count: imgs.length,
          loaded: imgs.filter((im) => im.complete && im.naturalWidth > 0).length
        };
      });
      assert(elBadgeInfo.count >= 6 && elBadgeInfo.loaded === elBadgeInfo.count, `Expected >=6 loaded HD element img badges, got ${JSON.stringify(elBadgeInfo)}`);

      // Multi-select OR element filters + toggle deselect
      await page.locator('#invElFilterRow .el-f-FIRE').tap();
      await page.waitForTimeout(100);
      const fireCnt = await page.locator('#itemGrid .item-card').count();
      assert(fireCnt >= 1 && fireCnt < 6, `FIRE filter failed: ${fireCnt}`);
      await page.locator('#invElFilterRow .el-f-WATER').tap();
      await page.waitForTimeout(100);
      const fireWaterCnt = await page.locator('#itemGrid .item-card').count();
      assert(fireWaterCnt >= fireCnt, `Multi-select OR filter (FIRE+WATER) failed: ${fireWaterCnt} vs ${fireCnt}`);
      // Toggle FIRE off (leaving WATER), then tap ALL to clear
      await page.locator('#invElFilterRow .el-f-FIRE').tap();
      await page.waitForTimeout(80);
      const onlyWaterCnt = await page.locator('#itemGrid .item-card').count();
      assert(onlyWaterCnt >= 1 && onlyWaterCnt < fireWaterCnt, `Toggle-off FIRE failed: ${onlyWaterCnt} vs ${fireWaterCnt}`);
      await page.locator('#invElFilterRow .el-filter-btn').first().tap();
      await page.waitForTimeout(100);

      // Verify #forgeModeToggle was removed from Forge
      const hasLegacyToggle = await page.locator('#forgeModeToggle').count();
      assert(hasLegacyToggle === 0, 'Expected #forgeModeToggle to be removed from #screen-forge');

      // Select bat & rocks (undiscovered -> ??? preview)
      await page.locator('#itemGrid .item-card', { hasText: 'Baseball Bat' }).first().tap();
      await page.locator('#itemGrid .item-card', { hasText: 'Pocket Rocks' }).first().tap();
      await page.waitForTimeout(160);
      const previewBefore = (await page.locator('#slotPreview').textContent())?.trim();
      assert(previewBefore && previewBefore.includes('???'), `Expected ??? output preview, got '${previewBefore}'`);
      const s0Before = await page.locator('#slot0').innerText();
      await page.locator('#swapSlotsBtn').tap();
      await page.waitForTimeout(120);
      const s0After = await page.locator('#slot0').innerText();
      assert(s0Before !== s0After && s0After.includes('1'), 'Swap button failed to flip Slot 1 priority');
      await snap(page, '01-forge-390');

      // Unskipped normal forge >= 1900ms
      const tNorm = Date.now();
      await page.locator('#forgeBtn').tap();
      await page.waitForSelector('#weaponModal.open', { timeout: 6000 });
      const normalForgeMs = Date.now() - tNorm;
      assert(normalForgeMs >= 1900 && normalForgeMs <= 3600, `Normal forge duration out of range: ${normalForgeMs}ms`);

      // Reveal modal checks: no SILLY, 0-1 trait chip, Option A Mutate button
      const revealInfo = await page.evaluate(() => ({
        hasMutBtn: !!document.getElementById('mMutateBtn') && getComputedStyle(document.getElementById('mMutateBtn')).display !== 'none',
        traitCount: document.querySelectorAll('#mTraitRow .trait-chip-btn').length,
        hasSilly: /\bSILLY\b/i.test(document.getElementById('weaponModal')?.innerText || '')
      }));
      assert(revealInfo.hasMutBtn && revealInfo.traitCount <= 1 && !revealInfo.hasSilly, `Reveal checks failed: ${JSON.stringify(revealInfo)}`);

      // v6.1 regression suite (trait popover, boss shatter, T20 trophy gate, dex flatten, SCRAPPED HoF, Arsenal Fuse CTA, empty-tier Shop CTA)
      const v61Check = await page.evaluate(() => {
        const errors = [];
        const assertEq = (cond, msg) => { if (!cond) errors.push(msg); };

        // 1. Trait popover (no infinite recursion + concise trait description)
        const popBtn = document.getElementById('mMutateBtn') || document.body;
        try {
          UIInspect.showTraitPopover(popBtn, 'BOUNCY');
          const pop = document.getElementById('traitPopover');
          assertEq(!!pop && pop.classList.contains('open'), 'traitPopover did not open');
          assertEq(/BOUNC(?:Y|E HIT)/i.test(pop?.innerText || '') && /bounce/i.test(pop?.innerText || ''), 'traitPopover missing BOUNCY description: ' + (pop?.innerText || ''));
          UIInspect.dismissTraitPopover();
        } catch (err) {
          errors.push('traitPopover threw: ' + (err && err.message ? err.message : String(err)));
        }

        // 2. Boss shatter rules
        const g1Un = BattleSystem.generateRivals(1, [1], [], { bossDefeated: false });
        const g1Cl = BattleSystem.generateRivals(1, [1], [], { bossDefeated: true });
        const b1Un = g1Un[g1Un.length - 1];
        const b1Cl = g1Cl[g1Cl.length - 1];
        assertEq(b1Un && b1Un.isGateBoss && b1Un.noShatter === false, 'Tier 1 boss (first) must have noShatter === false');
        assertEq(b1Cl && b1Cl.isGateBoss && b1Cl.noShatter === false, 'Tier 1 boss (cleared) must have noShatter === false');

        // 3. Dex flatten + Vault renames
        renderOpponentDex();
        const dexCards = document.querySelectorAll('#screen-dex .opp-dex-card').length;
        const dexGrids = document.querySelectorAll('#screen-dex .opp-dex-grid').length;
        const eraTitles = document.querySelectorAll('#screen-dex .opp-era-title').length;
        assertEq(dexCards === 20 && dexGrids === 1 && eraTitles === 0, `Expected 20 cards / 1 grid / 0 era headers, got ${dexCards}/${dexGrids}/${eraTitles}`);
        const dexText = document.getElementById('screen-dex')?.innerText || '';
        assertEq(!/Cosmic Vault|Chaos Vault/i.test(dexText), 'Dex still contains Cosmic/Chaos Vault text');
        if (typeof renderMasteryBadges === 'function') renderMasteryBadges();
        const masteryText = document.getElementById('masteryBadges')?.innerText || document.getElementById('screen-dex')?.innerText || '';
        assertEq(!/Cosmic Vault|Chaos Vault/i.test(masteryText), 'Mastery still contains Cosmic/Chaos Vault text');
        const allAvatarTags = (AvatarComposer.ITEMS || []).map(x => x.tag || '').join(' | ');
        assertEq(!/Cosmic Vault|Chaos Vault/i.test(allAvatarTags), 'AvatarComposer tags still contain Cosmic/Chaos Vault');

        // 4. Non-destructive state checks (T20 trophy gate, SCRAPPED HoF, Arsenal Fuse CTA, empty-tier Shop CTA)
        const snapState = JSON.parse(JSON.stringify(state));
        const qLenBefore = Array.isArray(pendingRewardQueue) ? pendingRewardQueue.length : 0;
        try {
          // 4a. T20 trophy gate
          const ownedBefore = ensureOwnedCosmetics().slice();
          state.ownedCosmetics = ownedBefore.filter(id => id !== 'aura_supernova_wings');
          if (!state.opponentDex) state.opponentDex = {};
          state.opponentDex.alien = { seen: true, wins: 1, losses: 0, defeated: true };
          checkWardrobeTrophies({ outcome: 'WIN', rival: { id: 'alien', tier: 2 } });
          assertEq(!ensureOwnedCosmetics().includes('aura_supernova_wings'), 'aura_supernova_wings unlocked prematurely on alien win');
          checkWardrobeTrophies({ outcome: 'WIN', rival: { id: 'gate_t20', isFinalBoss: true, tier: 20 } });
          assertEq(ensureOwnedCosmetics().includes('aura_supernova_wings'), 'aura_supernova_wings failed to unlock on gate_t20 win');
          if (Array.isArray(pendingRewardQueue)) pendingRewardQueue.length = qLenBefore;

          // 4b. SCRAPPED Hall of Fame status
          const tmpW = state.rack && state.rack[0] ? Object.assign(hydrateRackWeapon(state.rack[0]), { wins: 2, uid: 'v61_scrap_test' }) : null;
          if (tmpW) {
            recordHallOfFame(tmpW, 'SCRAPPED', 0);
            renderHallOfFame();
            const hofHtml = document.getElementById('hofList')?.innerHTML || '';
            assertEq(hofHtml.includes('fate-SCRAPPED') && hofHtml.includes('SCRAPPED'), 'Hall of Fame missing SCRAPPED badge');
          }

          // 4c. Arsenal Fuse CTA locked vs unlocked
          state.fusionUnlocked = false;
          renderRack();
          const fuseBtn = document.getElementById('arsenalFuseBtn');
          assertEq(!!fuseBtn, 'Missing #arsenalFuseBtn in Arsenal');
          assertEq(/FUSE.*T14/i.test(fuseBtn?.textContent || ''), 'Expected locked FUSE T14 text, got: ' + (fuseBtn?.textContent || ''));
          state.fusionUnlocked = true;
          renderRack();
          fuseBtn.click();
          const fuseModal = document.getElementById('fuseModal');
          assertEq(!!fuseModal && fuseModal.classList.contains('open'), '#fuseModal did not open when unlocked');
          const closeFuse = document.getElementById('closeFuseModalBtn');
          if (closeFuse) closeFuse.click();

          // 4d. Forge tier pill click-to-deselect + empty-tier GO TO SHOP CTA
          state.unlockedTiers = [0, 1, 19];
          invTierFilter = 19;
          invElementFilters = [];
          renderInvFilters();
          renderItemGrid();
          const shopCta = document.getElementById('emptyForgeGoShopBtn');
          assertEq(!!shopCta && /GO TO SHOP/i.test(shopCta.textContent || ''), 'Missing #emptyForgeGoShopBtn for empty T19 tier');
          const activeTierPill = document.querySelector('#invTierPills .tier-pill.active');
          assertEq(!!activeTierPill, 'Missing active tier pill for T19');
          if (activeTierPill) {
            activeTierPill.click();
            assertEq(invTierFilter === -1, 'Clicking active tier pill did not deselect to -1 (got ' + invTierFilter + ')');
          }
        } finally {
          Object.keys(state).forEach(k => delete state[k]);
          Object.assign(state, snapState);
          if (Array.isArray(pendingRewardQueue)) pendingRewardQueue.length = qLenBefore;
          invTierFilter = -1;
          invElementFilters = [];
          renderHUD();
          renderInvFilters();
          renderItemGrid();
          renderRack();
          renderHallOfFame();
          renderOpponentDex();
          renderMasteryBadges();
          if (document.getElementById('weaponModal')?.classList.contains('open')) {
            document.body.classList.add('modal-open');
          }
        }
        return errors;
      });
      assert(v61Check.length === 0, `v6.1 regression checks failed: ${v61Check.join(' | ')}`);

      // Damage HD Dummy past 50% and KO (capture battered + wreckage + workshop BG)
      await page.locator('#dummyCanvas').tap();
      await page.waitForTimeout(600);
      await page.evaluate(() => {
        if (typeof DummyArena !== 'undefined' && DummyArena.debugSetHp) DummyArena.debugSetHp(35);
      });
      await page.waitForTimeout(150);
      await snap(page, '03-dummy-modal-390');
      await page.locator('#keepRackBtn').tap();
      await page.waitForTimeout(200);

      // Verify T0 free craft is unsellable & SCRAP (FREE) prevents 1/1 softlock
      await page.locator('.nav-btn[data-tab="arsenal"]').tap();
      await page.waitForTimeout(250);
      await snap(page, '02-arsenal-390');
      const scrapCheck = await page.evaluate(() => {
        const e = state.rack[0];
        const w = e ? hydrateRackWeapon(e) : null;
        return { cap: state.rackCapacity, len: state.rack.length, isSellable: w ? w.isSellable : null, paidCraftCost: w ? w.paidCraftCost : null };
      });
      assert(scrapCheck.cap === 1 && scrapCheck.len === 1 && scrapCheck.isSellable === false && scrapCheck.paidCraftCost === 0, `Expected unsellable T0 on 1/1 slot: ${JSON.stringify(scrapCheck)}`);
      const scrapBtn = page.locator('#arsenalCardsList [data-act="sell"], #arsenalCardsList [data-act="scrap"]').first();
      const scrapTxt = (await scrapBtn.textContent())?.trim() || '';
      assert(/SCRAP/i.test(scrapTxt), `Expected SCRAP (FREE) button on T0 weapon, got '${scrapTxt}'`);
      const coinsBeforeScrap = await page.evaluate(() => state.coins);
      await scrapBtn.tap();
      await page.waitForTimeout(200);
      const afterScrap = await page.evaluate(() => ({ len: state.rack.length, coins: state.coins }));
      assert(afterScrap.len === 0 && afterScrap.coins === coinsBeforeScrap, `SCRAP (FREE) failed: ${JSON.stringify(afterScrap)}`);

      // Verify 380ms skip guard on forge overlay + known output preview
      await page.locator('.nav-btn[data-tab="forge"]').tap();
      await page.waitForTimeout(200);
      await page.locator('#itemGrid .item-card', { hasText: 'Pocket Rocks' }).first().tap();
      await page.locator('#itemGrid .item-card', { hasText: 'Baseball Bat' }).first().tap();
      await page.waitForTimeout(150);
      const knownPrev = await page.evaluate(() => !!document.querySelector('#slotPreview.known img'));
      assert(knownPrev, 'Expected known thumbnail preview for previously crafted combo');
      await page.locator('#forgeBtn').tap();
      await page.waitForSelector('#forgeStageOverlay.open', { timeout: 1500 });
      await page.waitForTimeout(150);
      await page.locator('#forgeStageOverlay').click();
      await page.waitForTimeout(90);
      const stillOpenAt240 = (await page.locator('#forgeStageOverlay.open').count()) === 1;
      assert(stillOpenAt240, 'Forge skipped before 380ms guard!');
      await page.waitForTimeout(190);
      const tSkip = Date.now();
      await page.locator('#forgeStageOverlay').click();
      await page.waitForSelector('#weaponModal.open', { timeout: 1500 });
      const skipDelayMs = Date.now() - tSkip;
      assert(skipDelayMs < 500, `Skip took too long: ${skipDelayMs}ms`);
      await page.locator('#keepRackBtn').tap();
      await page.waitForTimeout(180);

      // Verify trait popover opens on a trait weapon (glue/banana/etc.)
      const traitOk = await page.evaluate(() => {
        const w = craftWeapon('bat', 'pen', null);
        openWeaponInspect(w);
        return true;
      });
      await page.waitForSelector('#weaponInspectModal.open', { timeout: 2000 });
      const wiHasSilly = await page.evaluate(() => /\bSILLY\b/i.test(document.getElementById('weaponInspectModal')?.innerText || ''));
      assert(!wiHasSilly, 'Inspector contains forbidden SILLY text');
      await page.locator('#closeWeaponInspectBtn').tap();
      await page.waitForTimeout(150);

      const sfxSampleStats = await page.evaluate(() => (typeof SFX !== 'undefined' && SFX.getSampleStats ? SFX.getSampleStats() : null));
      assert(sfxSampleStats && sfxSampleStats.loadedCount >= sfxSampleStats.configuredCount, `Expected all configured SFX samples decoded, got ${JSON.stringify(sfxSampleStats)}`);

      return { hygiene: hygiene.smallTargetsCount, fold, normalForgeMs, skipDelayMs, knownPrev, revealInfo, traitOk, sfxSamplesLoaded: sfxSampleStats.loadedCount };
    });

    // 2c. Economy invariants: <=50% salvage cap, booster decrement, tier step-back shop anchor & exhibition guard
    await runSection(report, 'economyInvariants', async () => {
      const econ = await page.evaluate(() => {
        // Seed T1 paid item & booster stock & T5 unlock
        if (!state.unlocked.includes('cushion')) state.unlocked.push('cushion');
        if (!state.unlocked.includes('guitaramp')) state.unlocked.push('guitaramp');
        state.boosterStock = { guitaramp: 2, carturbo: 0, nitrokit: 0 };
        state.unlockedTiers = [0, 1, 2, 3, 4, 5];
        state.selectedArenaTier = 1;
        state.coins = 5000;
        saveState();

        // Paid weapon <= 50% salvage cap
        const paidW = craftWeapon('cushion', 'bat', null);
        const capMax = Math.floor(paidW.paidCraftCost * 0.5);
        const maxOfferSeen = CUSTOMERS.reduce((mx, c) => {
          const ev = calcOffer(c, paidW, null, 1.0);
          return Math.max(mx, ev.price);
        }, 0);

        // Shop prices anchored to maxUnlockedTier (T5), never discounted when Arena stepped back to T1
        const gearCostT5 = BattleSystem.getBraceCost(5);
        const gearCostT1 = BattleSystem.getBraceCost(1);

        // Exhibition flag for T5 weapon vs T1 rival
        const t5Item = ITEMS.find((it) => it.tier === 5 && !it.isWorkshopTool);
        const t5Weapon = craftWeapon(t5Item.id, 'bat', null);
        const t1Rival = BattleSystem.generateRivals(1)[0];
        const wsEx = BattleSystem.computeWagerSpec(t5Weapon, t1Rival, 5000, 'low');

        // Restore unlockedTiers to [0,1] after test
        state.unlockedTiers = [0, 1];
        state.selectedArenaTier = 1;
        saveState();

        return {
          paidCraftCost: paidW.paidCraftCost,
          capMax,
          maxOfferSeen,
          gearCostT5,
          gearCostT1,
          isExhibition: wsEx.isExhibition
        };
      });

      assert(econ.paidCraftCost > 0 && econ.maxOfferSeen <= econ.capMax, `Paid salvage cap violated: ${JSON.stringify(econ)}`);
      assert(econ.gearCostT5 > econ.gearCostT1, `Expected T5 gear anchor > T1: ${JSON.stringify(econ)}`);
      assert(econ.isExhibition === true, `Expected Exhibition flag true when T5 fights T1: ${JSON.stringify(econ)}`);

      // Live booster decrement through real Forge UI (ensure open rack slot)
      await page.evaluate(() => {
        state.rack = [];
        slots = ['guitaramp', 'bat'];
        renderHUD();
        renderSlots();
      });
      await page.waitForTimeout(150);
      await page.locator('#forgeBtn').tap();
      await page.waitForSelector('#forgeStageOverlay.open', { timeout: 1500 });
      await page.waitForTimeout(450);
      await page.locator('#forgeStageOverlay').click();
      await page.waitForSelector('#weaponModal.open', { timeout: 2500 });
      const boosterAfter = await page.evaluate(() => state.boosterStock.guitaramp);
      await page.locator('#keepRackBtn').tap();
      await page.waitForTimeout(160);
      assert(boosterAfter === 1, `Expected guitaramp stock 2 -> 1 after forge, got ${boosterAfter}`);

      return { ...econ, boosterAfter };
    });

    // 2d. Arena Layout A, Persisted Rival Regression, Universal Tap-to-Inspect, Battle, Cut-In, Victory & Audio Carry-over
    await runSection(report, 'arenaBattleVictory390', async () => {
      // Seed coins & 2nd weapon so Fighter Picker + upsells + Switch work
      await page.evaluate(() => {
        state.coins = 800;
        state.rackCapacity = 3;
        state.braceCharges = 2;
        state.parryCharges = 2;
        state.counterCharges = 1;
        if (!state.unlocked.includes('ducttape')) state.unlocked.push('ducttape');
        if (!state.unlocked.includes('ruler')) state.unlocked.push('ruler');
        const w = craftWeapon('ducttape', 'ruler', 'fizzy');
        w.uid = 'w_qa_fizzy';
        state.rack = [{ uid: w.uid, items: w.items.slice(), mutationId: 'fizzy', mutationCharges: 2, wins: 0, insured: false, kits: { brace: 2, parry: 2, counter: 1 }, paidCraftCost: 20, isSellable: true }];
        const w2 = craftWeapon('battery', 'torch', null);
        w2.uid = 'w_qa_2';
        state.rack.push({ uid: w2.uid, items: w2.items.slice(), mutationId: null, wins: 0, insured: false, kits: { brace: 1, parry: 1, counter: 0 }, paidCraftCost: 0, isSellable: false });
        selectedFighterUid = w.uid;
        state.tierLadderProgress = { '1': 0 };
        state.tierProgress = { '1': { clearedRungs: 0, bossDefeated: false, supplyDropClaimed: false } };
        delete state.tierRivals['1'];
        activeRivals = ensureTierRivals(1);
        saveState();
        renderHUD();
        renderRack();
      });

      await page.locator('.nav-btn[data-tab="arena"]').tap();
      await page.waitForSelector('#screen-arena.active', { timeout: 4000 });
      await page.waitForTimeout(300);
      const arenaFold = await checkArenaFold(page, '390x844-arena');
      await snap(page, '04-arena-390');

      // Record exact promised Rung 2 rival BEFORE beating Rung 1
      const promisedRung2 = await page.evaluate(() => {
        const r2 = activeRivals[1];
        return r2 ? { name: r2.name, customerId: r2.customerId, weaponKey: r2.weapon.key } : null;
      });
      assert(promisedRung2, 'Missing Rung 2 rival before battle');

      // Two-way sync + Tier Jump Grid (20 cells)
      await page.locator('#arenaRungCarousel [data-rung-idx="1"]').tap();
      await page.waitForTimeout(160);
      const activeAfterPill = await page.locator('#arenaRungCarousel .rung-pill.active').getAttribute('data-rung-idx');
      assert(activeAfterPill === '1', 'Rung pill sync failed');
      await page.locator('#arenaPrevRivalBtn').tap();
      await page.waitForTimeout(160);
      await page.locator('#arenaTierJumpBtn').tap();
      await page.waitForSelector('#tierJumpModal.open', { timeout: 2500 });
      const jumpCells = await page.locator('#tierJumpGrid .tier-jump-cell').count();
      assert(jumpCells === 21, `Expected 21 tier jump cells (T0-T20), got ${jumpCells}`);
      await page.locator('#closeTierJumpBtn').tap();
      await page.waitForTimeout(120);

      // Universal Tap-to-Inspect checks: Equipped Bar, Fighter Picker, Pre-Battle
      await page.locator('#eqInspectArea').tap();
      await page.waitForSelector('#weaponInspectModal.open', { timeout: 2500 });
      await page.locator('#closeWeaponInspectBtn').tap();
      await page.waitForTimeout(120);

      await page.locator('#eqSwitchBtn').tap();
      await page.waitForSelector('#fighterPickerModal.open', { timeout: 2500 });
      await page.locator('#fighterPickerList .fp-inspect-btn').first().tap();
      await page.waitForSelector('#weaponInspectModal.open', { timeout: 2500 });
      await page.locator('#closeWeaponInspectBtn').tap();
      await page.waitForTimeout(120);
      await page.locator('#closeFighterPickerBtn').tap();
      await page.waitForTimeout(120);

      await page.locator('#arenaFightCtaBtn').tap();
      await page.waitForSelector('#preBattleModal.open', { timeout: 3000 });
      await page.waitForTimeout(160);
      await snap(page, '05-prebattle-390');
      await page.locator('#pbPlayerSide').tap();
      await page.waitForSelector('#weaponInspectModal.open', { timeout: 2500 });
      await page.locator('#closeWeaponInspectBtn').tap();
      await page.waitForTimeout(100);
      await page.locator('#pbRivalSide').tap();
      await page.waitForSelector('#weaponInspectModal.open', { timeout: 2500 });
      await page.locator('#closeWeaponInspectBtn').tap();
      await page.waitForTimeout(100);

      // Start live battle
      const coinsPreWin = await page.evaluate(() => parseInt(document.getElementById('coinCount').textContent, 10));
      await page.locator('#pbFightBtn').tap();
      await page.waitForSelector('#battleModal.open', { timeout: 4000 });
      await page.waitForTimeout(250);

      const battleChecks = await playBattleUntilResult(page, { checkMidBattleInspect: true, liveShotName: '06-battle-live-390' });
      assert(battleChecks.sawRaceTrack, 'Turn-Order Race Track did not paint');
      assert(battleChecks.sawCritGauge, 'HiDPI Crit Gauge did not paint');
      assert(battleChecks.sawPausedInInspect && battleChecks.sawPixelsFrozen && battleChecks.sawKeepPausedAfterZoom, `Mid-battle inspect pause check failed: ${JSON.stringify(battleChecks)}`);

      await page.waitForSelector('#battleResultBox', { state: 'visible', timeout: 10000 });
      const victoryAt = Date.now();
      await page.waitForTimeout(260);
      await snap(page, '07-victory-390');

      const earlyVic = await page.evaluate(() => {
        const ms = Music.getDebugStats();
        return {
          title: document.getElementById('bResultTitle')?.textContent?.trim(),
          hudCoinsNow: parseInt(document.getElementById('coinCount')?.textContent || '0', 10),
          stateCoinsNow: state.coins,
          elevated: document.body.classList.contains('coin-flight-elevate'),
          musicState: ms.state,
          musicTrack: ms.activeTrackId
        };
      });
      assert(/VICTORY/i.test(earlyVic.title || ''), `Expected VICTORY, got ${earlyVic.title}`);
      assert(earlyVic.musicState === 'victory' && /^victory_0[12]$/.test(earlyVic.musicTrack || ''), `Expected victory_01/victory_02 music, got ${JSON.stringify(earlyVic)}`);
      assert(earlyVic.elevated && earlyVic.hudCoinsNow === coinsPreWin, `Expected coin HUD roll-up delayed until arrival: ${JSON.stringify({ coinsPreWin, earlyVic })}`);

      // Verify transparent rival reaction portrait over sunburst (compact rival strip or hero stage)
      const portStats = await page.evaluate(() => {
        const img = document.getElementById('bResultPortrait');
        const sun = document.getElementById('bResSunburst');
        const r = img.getBoundingClientRect();
        const cs = getComputedStyle(img);
        return {
          w: Math.round(r.width), h: Math.round(r.height),
          natW: img.naturalWidth, natH: img.naturalHeight,
          border: cs.borderTopWidth, bg: cs.backgroundColor,
          sunVisible: sun.getBoundingClientRect().width > 0
        };
      });
      assert(portStats.w >= 48 && portStats.w <= 188 && portStats.border === '0px' && portStats.bg === 'rgba(0, 0, 0, 0)' && portStats.sunVisible, `Victory portrait check failed: ${JSON.stringify(portStats)}`);

      // Wait until 4.05s to verify confetti stays alive at 4s
      const rem = Math.max(0, 4050 - (Date.now() - victoryAt));
      if (rem > 0) await page.waitForTimeout(rem);
      const confettiAt4s = await page.locator('#bResConfetti .confetti-piece').count();
      assert(confettiAt4s > 0, `Expected active confetti at 4s, found ${confettiAt4s}`);

      // Verify victory_01 carries into Sell after Victory
      await page.locator('#bSellAfterWinBtn').tap();
      await page.waitForSelector('#weaponModal.open', { timeout: 3000 });
      await page.waitForTimeout(250);
      const sellMusic = await page.evaluate(() => Music.getDebugStats().state);
      assert(sellMusic === 'victory', `Expected victory music carried into Sell, got ${sellMusic}`);
      await page.locator('#backToTestBtn').tap();
      await page.waitForTimeout(100);
      await page.locator('#keepRackBtn').tap();
      await page.waitForTimeout(250);
      await dismissSteppedUnlocks(page);

      // Verify Persisted Rival Fix: auto-focused on Rung 2 AND exact same rival!
      const afterRung2 = await page.evaluate(() => {
        const idx = UIArena.getFocusedRivalIndex();
        const r2 = activeRivals[1];
        return { idx, name: r2?.name, customerId: r2?.customerId, weaponKey: r2?.weapon?.key };
      });
      assert(afterRung2.idx === 1 && afterRung2.name === promisedRung2.name && afterRung2.customerId === promisedRung2.customerId && afterRung2.weaponKey === promisedRung2.weaponKey,
        `Persisted Rung 2 mismatch! promised=${JSON.stringify(promisedRung2)} after=${JSON.stringify(afterRung2)}`);

      return { arenaFold, battleChecks, portStats, confettiAt4s, sellMusic, promisedRung2, afterRung2 };
    });

    // 2e. Wave 4B: Opponent Dex, Shop Wardrobe, Avatar Creator & Cut-In Settings
    await runSection(report, 'wave4bDexWardrobeAvatar', async () => {
      // Opponent Dex
      await page.locator('.nav-btn[data-tab="dex"]').tap();
      await page.waitForSelector('#screen-dex.active', { timeout: 3000 });
      await page.locator('#dexModeTabs [data-dex-mode="opponents"]').tap();
      await page.waitForTimeout(250);
      const oppCards = await page.locator('#oppDexGrid .opp-dex-card').count();
      assert(oppCards === 20, `Expected 20 Opponent Dex cards, got ${oppCards}`);
      const koStamps = await page.locator('#oppDexGrid .opp-ko-stamp').count();
      assert(koStamps >= 1, 'Expected at least 1 KO\'d stamp after beating Rung 1');
      await snap(page, '08-dex-opponents-390');

      await page.locator('#oppDexGrid .opp-dex-card.defeated').first().tap();
      await page.waitForSelector('#opponentDetailModal.open', { timeout: 2500 });
      await page.waitForTimeout(200);
      await page.locator('#oppPoseDefeatBtn').tap();
      await page.waitForTimeout(150);
      await snap(page, '09-opp-detail-390');
      await page.locator('#oppDetailWeaponBtn').tap();
      await page.waitForSelector('#weaponInspectModal.open', { timeout: 2500 });
      await page.locator('#closeWeaponInspectBtn').tap();
      await page.waitForTimeout(100);
      await page.locator('#closeOppDetailBtn').tap();
      await page.waitForTimeout(120);

      // Sub-Plan C: Verify all 5 bottom nav HD WebP icons & 23 VFX art map loaded cleanly
      const navAndVfxCheck = await page.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll('nav.nav img.nav-icon-img'));
        const loaded = imgs.filter(im => im.complete && im.naturalWidth > 0).length;
        const vfxCount = (typeof HD_VFX_ART !== 'undefined' && HD_VFX_ART) ? Object.keys(HD_VFX_ART).length : 0;
        const hasRaceFrame = !!(typeof SpriteEngine !== 'undefined' && SpriteEngine.hasUIArt && SpriteEngine.hasUIArt('ui_race_track_frame'));
        return { navCount: imgs.length, navLoaded: loaded, vfxCount, hasRaceFrame };
      });
      assert(navAndVfxCheck.navCount === 5 && navAndVfxCheck.navLoaded === 5,
        `Expected 5 loaded bottom nav HD icons, got ${JSON.stringify(navAndVfxCheck)}`);
      assert(navAndVfxCheck.vfxCount >= 23 && navAndVfxCheck.hasRaceFrame,
        `Expected >=23 HD_VFX_ART entries + ui_race_track_frame, got ${JSON.stringify(navAndVfxCheck)}`);

      // Shop Wardrobe (16 cohesive items: 6 shop skins + 4 shop auras + 6 prestige trophies)
      await page.locator('.nav-btn[data-tab="shop"]').tap();
      await page.waitForSelector('#screen-shop.active', { timeout: 3000 });
      await page.locator('#shopModeTabs [data-shop-tab="wardrobe"]').tap();
      await page.waitForTimeout(250);
      const wardCards = await page.locator('#shopWardrobePanel .wardrobe-card').count();
      assert(wardCards === 16, `Expected 16 wardrobe cards (6 shop skins + 4 shop auras + 6 trophies), got ${wardCards}`);
      await page.locator('#shopWardrobePanel [data-ward-id="skin_ducttape"]').tap();
      await page.waitForTimeout(200);
      const boughtSkin = await page.evaluate(() => state.ownedCosmetics.includes('skin_ducttape') && state.avatarConfig.skinId === 'skin_ducttape');
      assert(boughtSkin, 'Buying & equipping Duct-Tape Defender skin failed');
      await snap(page, '10-shop-wardrobe-390');

      // Avatar Creator via HUD Avatar button
      await page.locator('#hudAvatarBtn').tap();
      await page.waitForSelector('#avatarModal.open', { timeout: 2500 });
      await page.waitForTimeout(250);
      await page.locator('#avatarControls .av-tile[data-av-field="heroId"]').nth(2).tap();
      await page.locator('#avatarMoodBtns [data-av-mood="attack"]').tap();
      await page.waitForTimeout(200);
      await snap(page, '11-avatar-creator-390');
      await page.locator('#closeAvatarModalBtn').tap();
      await page.waitForTimeout(150);

      // Settings: Cut-In cycle + Reduced Motion toggle
      await page.locator('#infoBtn').tap();
      await page.waitForSelector('#screen-info.active', { timeout: 2500 });
      await page.waitForTimeout(200);
      const c1 = (await page.locator('#settingCutinBtn').textContent())?.trim();
      await page.locator('#settingCutinBtn').tap();
      const c2 = (await page.locator('#settingCutinBtn').textContent())?.trim();
      await page.locator('#settingCutinBtn').tap();
      const c3 = (await page.locator('#settingCutinBtn').textContent())?.trim();
      await page.locator('#settingCutinBtn').tap();
      const c4 = (await page.locator('#settingCutinBtn').textContent())?.trim();
      assert(c1 === 'FULL' && c2 === 'COMPACT' && c3 === 'OFF' && c4 === 'FULL', `Cut-In toggle cycle broken: ${[c1, c2, c3, c4]}`);
      await snap(page, '12-settings-390');
      await page.locator('#infoBackBtn').tap();
      await page.waitForTimeout(150);

      return { oppCards, koStamps, wardCards, boughtSkin, navAndVfxCheck, cutinCycle: [c1, c2, c3, c4] };
    });

    await ctx.close();

    // 3. CROSSFADE RMS CHECK
    await runSection(report, 'ambientCrossfadeRMS', async () => {
      const xfCtx = await browserMain.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
      const xfPage = await xfCtx.newPage();
      attachListeners(xfPage, report.errors, 'crossfade');
      await xfPage.goto(BASE_URL, { waitUntil: 'load' });
      await xfPage.waitForFunction(() => {
        const st = Music.getDebugStats();
        return st.ctxState === 'running' && Music.isPlaying && typeof st.nextSwitchCtxTime === 'number';
      }, null, { timeout: 8000 });
      const xf = await xfPage.evaluate(async () => {
        const c = SFX.getContext();
        const analyser = SFX.getDebugAnalyser();
        const buf = new Float32Array(analyser.fftSize);
        const initSt = Music.getDebugStats();
        const startTrack = initSt.activeTrackId;
        if (((initSt.nextSwitchCtxTime || 0) - c.currentTime) > 20 && typeof Music.debugSeekNearEnd === 'function') {
          Music.debugSeekNearEnd(6.5);
        }
        while (true) {
          const st = Music.getDebugStats();
          if ((st.nextSwitchCtxTime || 0) - c.currentTime <= 6.5) break;
          await new Promise((r) => setTimeout(r, 250));
        }
        const samples = [];
        let sawOverlap2 = false;
        let returnedTo1 = false;
        let postCnt = 0;
        const deadline = performance.now() + 14000;
        while (performance.now() < deadline) {
          const st = Music.getDebugStats();
          analyser.getFloatTimeDomainData(buf);
          let sumSq = 0; let peak = 0;
          for (let i = 0; i < buf.length; i++) { sumSq += buf[i] * buf[i]; const a = Math.abs(buf[i]); if (a > peak) peak = a; }
          samples.push({ live: st.liveTrackCount, rms: Math.sqrt(sumSq / buf.length), peak });
          if (st.liveTrackCount >= 2) sawOverlap2 = true;
          if (sawOverlap2 && st.liveTrackCount === 1) { returnedTo1 = true; if (++postCnt >= 30) break; }
          await new Promise((r) => setTimeout(r, 50));
        }
        const firstOv = samples.findIndex((x) => x.live >= 2);
        const pre = firstOv > 0 ? samples.slice(Math.max(0, firstOv - 30), firstOv) : [];
        const ov = samples.filter((x) => x.live >= 2);
        const lastOv = samples.reduce((acc, x, i) => (x.live >= 2 ? i : acc), -1);
        const post = lastOv >= 0 ? samples.slice(lastOv + 1, lastOv + 31) : [];
        const mean = (arr) => arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
        const refRms = Math.min(mean(pre.map((x) => x.rms)), mean(post.map((x) => x.rms)));
        const winSize = Math.min(20, ov.length);
        const winRms = [];
        for (let i = 0; i <= ov.length - winSize; i++) winRms.push(mean(ov.slice(i, i + winSize).map((x) => x.rms)));
        const minOvRms = winRms.length ? Math.min(...winRms) : mean(ov.map((x) => x.rms));
        const dipDb = (refRms > 0 && minOvRms > 0) ? 20 * Math.log10(minOvRms / refRms) : -99;
        return { startTrack, endTrack: Music.getDebugStats().activeTrackId, sawOverlap2, returnedTo1, dipDb: +dipDb.toFixed(2), maxPeak: +Math.max(...samples.map((x) => x.peak)).toFixed(4) };
      });
      const bossLoop = await xfPage.evaluate(async () => {
        Music.setState('boss');
        const t0 = performance.now();
        while (performance.now() - t0 < 4500) {
          const st = Music.getDebugStats();
          if (st.state === 'boss' && /^boss_0\d+$/.test(st.activeTrackId || '') && st.activeTrackLoop === true) {
            return { ok: true, track: st.activeTrackId, loop: st.activeTrackLoop };
          }
          await new Promise((r) => setTimeout(r, 80));
        }
        const st = Music.getDebugStats();
        return { ok: false, state: st.state, track: st.activeTrackId, loop: st.activeTrackLoop };
      });
      await xfCtx.close();
      assert(xf.sawOverlap2 && xf.returnedTo1 && xf.startTrack !== xf.endTrack && xf.dipDb >= -4.0 && xf.maxPeak <= 0.95, `Crossfade failed: ${JSON.stringify(xf)}`);
      assert(bossLoop.ok, `Boss loop verification failed: ${JSON.stringify(bossLoop)}`);
      return { ...xf, bossLoop };
    });

    // 4. VIEWPORT MATRIX: 375x667, 844x390, 1280x720
    await runSection(report, 'viewport375x667', async () => {
      const c = await browserMain.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      const p = await c.newPage();
      attachListeners(p, report.errors, '375x667');
      await p.goto(BASE_URL, { waitUntil: 'load' });
      await p.locator('#menuContinueBtn').tap();
      await p.waitForSelector('#screen-forge.active');
      await p.waitForTimeout(250);
      const h = await checkGlobalHygiene(p, '375x667');
      const ff = await checkForgeFold(p, '375x667');
      await snap(p, '13-forge-375');
      await p.locator('.nav-btn[data-tab="arena"]').tap();
      await p.waitForSelector('#screen-arena.active');
      await p.waitForTimeout(250);
      const af = await checkArenaFold(p, '375x667');
      await snap(p, '14-arena-375');
      await c.close();
      return { overflow: h.overflow, forgeFold: ff, arenaFold: af };
    });

    await runSection(report, 'viewport844x390', async () => {
      const c = await browserMain.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      const p = await c.newPage();
      attachListeners(p, report.errors, '844x390');
      await p.goto(BASE_URL, { waitUntil: 'load' });
      await p.locator('#menuContinueBtn').tap();
      await p.waitForSelector('#screen-forge.active');
      await p.waitForTimeout(250);
      const h = await checkGlobalHygiene(p, '844x390');
      await p.locator('.nav-btn[data-tab="arena"]').tap();
      await p.waitForSelector('#screen-arena.active');
      await p.waitForTimeout(250);
      const land = await p.evaluate(() => {
        const meta = document.querySelector('.arena-meta-col').getBoundingClientRect();
        const stage = document.querySelector('.arena-stage-col').getBoundingClientRect();
        const nav = document.querySelector('.nav').getBoundingClientRect();
        const fight = document.getElementById('arenaFightCtaBtn').getBoundingClientRect();
        return { sideBySide: stage.left >= meta.right - 2, fightClearNav: fight.bottom <= nav.top + 1 };
      });
      assert(land.sideBySide && land.fightClearNav, `Landscape layout broken: ${JSON.stringify(land)}`);
      await snap(p, '15-arena-844x390');
      await c.close();
      return { overflow: h.overflow, land };
    });

    await runSection(report, 'viewport1280x720', async () => {
      const c = await browserMain.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
      const p = await c.newPage();
      attachListeners(p, report.errors, '1280x720');
      await p.goto(BASE_URL, { waitUntil: 'load' });
      await p.locator('#menuContinueBtn').click();
      await p.waitForSelector('#screen-forge.active');
      await p.waitForTimeout(250);
      const h = await checkGlobalHygiene(p, '1280x720');
      await snap(p, '17-forge-1280x720');
      await p.locator('.nav-btn[data-tab="arena"]').click();
      await p.waitForSelector('#screen-arena.active');
      await p.waitForTimeout(250);
      await snap(p, '16-arena-1280x720');
      await c.close();
      return { overflow: h.overflow };
    });

    await browserMain.close();
    browserMain = null;

    const allPass = Object.values(report.checks).every((c) => c.pass === true);
    const noErrs = report.errors.consoleErrors.length === 0 && report.errors.pageErrors.length === 0 && report.errors.failedRequests.length === 0;
    report.passed = allPass && noErrs;
    fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
    console.log('\n=== WAVE 5 PLAYWRIGHT REPORT ===');
    console.log(`Passed: ${report.passed} | ConsoleErrs: ${report.errors.consoleErrors.length} | PageErrs: ${report.errors.pageErrors.length} | FailedReqs: ${report.errors.failedRequests.length}`);
    if (!noErrs) console.log(JSON.stringify(report.errors, null, 2));
    if (!report.passed) process.exitCode = 1;
  } finally {
    if (browserBlocked) await browserBlocked.close().catch(() => {});
    if (browserMain) await browserMain.close().catch(() => {});
    if (serverProc && !serverProc.killed) serverProc.kill();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
