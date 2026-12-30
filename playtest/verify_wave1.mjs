import { chromium } from './node_modules/playwright/index.mjs';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}/`;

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

function attachErrorListeners(page, bucket, label) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') bucket.consoleErrors.push(`[${label}] ${msg.text()}`);
  });
  page.on('pageerror', (err) => {
    bucket.pageErrors.push(`[${label}] ${err.message}`);
  });
}

async function sampleAudioRMS(page, durationMs = 300, stepMs = 50) {
  return await page.evaluate(async ({ dur, step }) => {
    const analyser = typeof SFX !== 'undefined' && SFX.getDebugAnalyser ? SFX.getDebugAnalyser() : null;
    if (!analyser) return { ok: false, reason: 'No analyser', rmsSamples: [], maxRms: 0, maxPeak: 0 };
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
    const maxRms = Math.max(...rmsSamples);
    const avgRms = rmsSamples.reduce((a, b) => a + b, 0) / Math.max(1, rmsSamples.length);
    return { ok: true, rmsSamples, maxRms, avgRms, maxPeak };
  }, { dur: durationMs, step: stepMs });
}

async function checkPngCorners(page, dataUrl) {
  return await page.evaluate(async (url) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, w, h).data;
    const corners = [
      d[3],
      d[(w - 1) * 4 + 3],
      d[((h - 1) * w) * 4 + 3],
      d[(w * h - 1) * 4 + 3]
    ];
    return { w, h, corners, maxCornerAlpha: Math.max(...corners) };
  }, dataUrl);
}

async function playBattleUntil(page, opts = {}) {
  const maxSteps = opts.maxSteps || 360;
  let sawCritGauge = null;
  let sawPauseFreeze = null;
  let sawBraceHit5 = null;
  let sawKoPrewarm = null;

  for (let step = 0; step < maxSteps; step++) {
    if (await page.locator('#battleResultBox').isVisible()) break;

    const mg = await page.evaluate(() => BattleSystem.debugGetMinigameState());
    if (mg && mg.phase === 'KO_BEAT') {
      if (!sawKoPrewarm) {
        sawKoPrewarm = await page.evaluate(() => {
          const st = Music.getDebugStats();
          return { phase: BattleSystem.debugGetMinigameState()?.phase, musicState: st.state, activeTrackId: st.activeTrackId };
        });
      }
      await page.waitForTimeout(80);
      continue;
    }

    if (mg && mg.phase === 'READY_STRIKE') {
      if (opts.checkCritGauge && !sawCritGauge) {
        sawCritGauge = await page.evaluate(() => {
          const legacyIds = ['critBarTrack', 'critGreenZone', 'critGoldZone', 'critBarMarker'];
          const missingLegacy = legacyIds.every((id) => !document.getElementById(id));
          const canvas = document.getElementById('critGaugeCanvas');
          if (!canvas) return { ok: false, reason: 'missing #critGaugeCanvas', missingLegacy };
          const ctx = canvas.getContext('2d');
          const d = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
          let nonZero = 0;
          for (let i = 3; i < d.length; i += 4) {
            if (d[i] > 0) nonZero++;
          }
          const rect = canvas.getBoundingClientRect();
          return {
            ok: missingLegacy && canvas.width > 360 && nonZero > 1000 && rect.width > 0 && rect.height > 0,
            missingLegacy,
            canvasWidth: canvas.width,
            canvasHeight: canvas.height,
            cssWidth: Math.round(rect.width),
            cssHeight: Math.round(rect.height),
            nonZeroPixels: nonZero
          };
        });
        assert(sawCritGauge.ok, `Crit gauge HiDPI check failed: ${JSON.stringify(sawCritGauge)}`);
      }

      if (opts.softAttackOnly && sawPauseFreeze) {
        // After pause-freeze check, let rival's ATB fill by tapping only on MISS edges so rival stays alive for QTE
        const aim = await page.evaluate(() => {
          const s = BattleSystem.getSessionSnapshot();
          return { markerPos: s ? s.markerPos : 0.5 };
        });
        if (aim.markerPos < 0.05 || aim.markerPos > 0.95) {
          if (opts.aimCrit) {
        await page.evaluate(() => new Promise((resolve) => {
          let frames = 0;
          function check() {
            const s = BattleSystem.getSessionSnapshot ? BattleSystem.getSessionSnapshot() : null;
            if (!s || s.phase !== 'READY_STRIKE') { resolve(); return; }
            const cz = s.critZone || { center: 0.5, greenWidth: 0.34, goldWidth: 0.1 };
            const tol = Math.max(0.02, (cz.goldWidth || 0.1) * 0.42);
            if (Math.abs((s.markerPos ?? 0.5) - cz.center) <= tol || ++frames > 140) {
              resolve();
              return;
            }
            requestAnimationFrame(check);
          }
          requestAnimationFrame(check);
        }));
      }

      await page.locator('#strikeBtn').tap();
          await page.waitForTimeout(220);
        } else {
          await page.waitForTimeout(25);
        }
        continue;
      }

      if (opts.aimCrit) {
        await page.evaluate(() => new Promise((resolve) => {
          let frames = 0;
          function check() {
            const s = BattleSystem.getSessionSnapshot ? BattleSystem.getSessionSnapshot() : null;
            if (!s || s.phase !== 'READY_STRIKE') { resolve(); return; }
            const cz = s.critZone || { center: 0.5, greenWidth: 0.34, goldWidth: 0.1 };
            const tol = Math.max(0.02, (cz.goldWidth || 0.1) * 0.42);
            if (Math.abs((s.markerPos ?? 0.5) - cz.center) <= tol || ++frames > 140) {
              resolve();
              return;
            }
            requestAnimationFrame(check);
          }
          requestAnimationFrame(check);
        }));
      }

      await page.locator('#strikeBtn').tap();

      if (opts.checkPauseFreeze && !sawPauseFreeze) {
        await page.waitForTimeout(420);
        await page.locator('#bRivalWeaponBtn').tap();
        await page.waitForSelector('#weaponInspectModal.open', { timeout: 3000 });
        await page.waitForTimeout(60);
        const p1 = await page.evaluate(() => {
          const mgNow = BattleSystem.debugGetMinigameState();
          const c = document.getElementById('battleCanvas');
          return {
            paused: !!(mgNow && mgNow.paused),
            snap: c ? c.toDataURL('image/png') : null
          };
        });
        await page.waitForTimeout(300);
        const p2 = await page.evaluate(() => {
          const mgNow = BattleSystem.debugGetMinigameState();
          const c = document.getElementById('battleCanvas');
          return {
            paused: !!(mgNow && mgNow.paused),
            snap: c ? c.toDataURL('image/png') : null
          };
        });
        sawPauseFreeze = {
          pausedDuringInspect: p1.paused && p2.paused,
          pixelsFrozen: !!(p1.snap && p2.snap && p1.snap === p2.snap)
        };
        assert(sawPauseFreeze.pausedDuringInspect && sawPauseFreeze.pixelsFrozen, `Pause freeze failed: ${JSON.stringify(sawPauseFreeze)}`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(150);
        continue;
      }

      await page.waitForTimeout(200);
      continue;
    }

    if (mg && mg.phase === 'BRACE_DIAL') {
      if (opts.checkBraceHit5 && !sawBraceHit5) {
        const braceDeadline = Date.now() + 14000;
        let hit5Measured = null;
        while (Date.now() < braceDeadline) {
          const cur = await page.evaluate(() => BattleSystem.debugGetMinigameState());
          if (!cur || cur.phase !== 'BRACE_DIAL' || cur.ending) break;
          if (cur.hits === 4 && !hit5Measured && cur.phaseGuardSec <= 0) {
            hit5Measured = await page.evaluate(async () => {
              const s1 = BattleSystem.debugGetMinigameState();
              const t1 = performance.now();
              await new Promise((r) => setTimeout(r, 70));
              const s2 = BattleSystem.debugGetMinigameState();
              const t2 = performance.now();
              if (!s1 || !s2 || s2.hits !== 4 || s2.phase !== 'BRACE_DIAL') return null;
              const dt = (t2 - t1) / 1000;
              const dTravel = Math.abs(s2.travel - s1.travel);
              const speed = dt > 0 ? dTravel / dt : 0;
              const sweetSpotMs = speed > 0 ? ((2 * s2.halfArc) / speed) * 1000 : 0;
              return { hits: s2.hits, halfArc: s2.halfArc, speed: +speed.toFixed(3), sweetSpotMs: +sweetSpotMs.toFixed(2) };
            });
            if (hit5Measured) break;
          }
          // Wait inside browser rAF until pointer enters sweet spot so IPC latency doesn't cause a miss
          const readyToTap = await page.evaluate(() => new Promise((resolve) => {
            let frames = 0;
            function check() {
              const st = BattleSystem.debugGetMinigameState();
              if (!st || st.phase !== 'BRACE_DIAL' || st.ending) { resolve(false); return; }
              if (st.phaseGuardSec <= 0 && st.travel >= st.targetDist - st.halfArc * 0.95 && st.travel <= st.targetDist - st.halfArc * 0.05) {
                resolve(true);
                return;
              }
              if (++frames > 180) { resolve(false); return; }
              requestAnimationFrame(check);
            }
            requestAnimationFrame(check);
          }));
          if (!readyToTap) break;
          await page.keyboard.press('Space');
          await page.waitForTimeout(90);
        }
        sawBraceHit5 = hit5Measured;
        assert(sawBraceHit5 && sawBraceHit5.sweetSpotMs >= 42, `Brace Dial Hit 5 sweet spot failed: ${JSON.stringify(sawBraceHit5)}`);
        await page.keyboard.press('Space');
        await page.waitForTimeout(300);
        return { sawCritGauge, sawPauseFreeze, sawBraceHit5, sawKoPrewarm };
      }
      if (!mg.ending && mg.phaseGuardSec <= 0) {
        await page.keyboard.press('Space');
      }
      await page.waitForTimeout(150);
      continue;
    }

    if (mg && (mg.phase === 'PARRY_WATCH' || mg.phase === 'COUNTER_WATCH')) {
      await page.waitForTimeout(40);
      continue;
    }

    if (mg && mg.phase === 'RIVAL_QTE' && await page.locator('#qteDeck').isVisible()) {
      const braceDisabled = await page.locator('#qteBraceBtn').isDisabled();
      if (!braceDisabled) {
        await page.locator('#qteBraceBtn').tap({ timeout: 800 }).catch(() => {});
        await page.waitForTimeout(160);
        continue;
      }
      const thDisabled = await page.locator('#qteTakeHitBtn').isDisabled().catch(() => true);
      if (!thDisabled) {
        await page.locator('#qteTakeHitBtn').tap({ timeout: 800 }).catch(() => {});
        await page.waitForTimeout(160);
        continue;
      }
    }

    await page.waitForTimeout(100);
  }

  return { sawCritGauge, sawPauseFreeze, sawBraceHit5, sawKoPrewarm };
}

async function runSection(report, name, fn) {
  try {
    const data = await fn();
    report.checks[name] = { ...(data || {}), pass: true };
  } catch (err) {
    report.checks[name] = { pass: false, error: err && err.message ? err.message : String(err) };
  }
}

async function run() {
  const report = {
    url: BASE_URL,
    checks: {},
    errors: { consoleErrors: [], pageErrors: [] }
  };

  const serverProc = startDistServer();
  let browserAutoplay = null;
  let browserBlocked = null;

  try {
    await waitForHttp(BASE_URL, 15000);

    // =========================================================================
    // 1. AUTOPLAY BLOCKED TEST (gesture required / suspended context until click)
    // =========================================================================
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
        let gestureUnlocked = false;
        const markGesture = () => { gestureUnlocked = true; };
        ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach((ev) => {
          window.addEventListener(ev, markGesture, { capture: true, passive: true });
        });
        const OrigAC = window.AudioContext || window.webkitAudioContext;
        if (OrigAC && OrigAC.prototype) {
          const stateDesc = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state');
          const origResume = OrigAC.prototype.resume;
          Object.defineProperty(OrigAC.prototype, 'state', {
            configurable: true,
            get() {
              return gestureUnlocked ? stateDesc.get.call(this) : 'suspended';
            }
          });
          OrigAC.prototype.resume = function () {
            if (!gestureUnlocked) return Promise.resolve();
            return origResume.call(this);
          };
        }
      });
      const page = await ctx.newPage();
      attachErrorListeners(page, report.errors, 'autoplay-blocked');
      await page.goto(BASE_URL, { waitUntil: 'load' });
      await page.waitForTimeout(450);

      const beforeTap = await page.evaluate(() => {
        const btn = document.getElementById('menuSoundToggleBtn');
        const st = Music.getDebugStats();
        return {
          btnText: btn ? btn.textContent.trim() : null,
          hasPromptClass: btn ? btn.classList.contains('tap-music-prompt') : false,
          autoplayBlocked: st.autoplayBlocked,
          ctxState: st.ctxState,
          muted: Music.muted
        };
      });
      assert(beforeTap.btnText === '♪ TAP FOR MUSIC', `Expected '♪ TAP FOR MUSIC', got '${beforeTap.btnText}'`);
      assert(beforeTap.hasPromptClass === true, 'Expected .tap-music-prompt on #menuSoundToggleBtn');
      assert(beforeTap.autoplayBlocked === true, 'Expected Music autoplayBlocked === true');

      await page.locator('#menuSoundToggleBtn').click({ force: true });
      await page.waitForTimeout(1500);

      const afterTap = await page.evaluate(() => {
        const btn = document.getElementById('menuSoundToggleBtn');
        const st = Music.getDebugStats();
        return {
          btnText: btn ? btn.textContent.trim() : null,
          hasPromptClass: btn ? btn.classList.contains('tap-music-prompt') : false,
          autoplayBlocked: st.autoplayBlocked,
          ctxState: st.ctxState,
          muted: Music.muted,
          isPlaying: Music.isPlaying,
          activeTrackId: st.activeTrackId
        };
      });
      assert(afterTap.ctxState === 'running', `Expected ctxState running, got ${afterTap.ctxState}`);
      assert(afterTap.muted === false, `Expected Music.muted === false after click unlock, got muted=${afterTap.muted} (label='${afterTap.btnText}')`);
      assert(afterTap.btnText === 'SOUND: ON', `Expected SOUND: ON after unlock, got '${afterTap.btnText}'`);
      assert(!afterTap.hasPromptClass, 'Expected .tap-music-prompt removed after unlock');

      await ctx.close();
      await browserBlocked.close();
      browserBlocked = null;
      return { beforeTap, afterTap };
    });
    if (browserBlocked) {
      await browserBlocked.close().catch(() => {});
      browserBlocked = null;
    }

    // =========================================================================
    // 2. AUTOPLAY ALLOWED + CONTINUITY + FORGE + BATTLE + WAVE 1B CHECKS
    // =========================================================================
    browserAutoplay = await chromium.launch({
      headless: true,
      args: ['--autoplay-policy=no-user-gesture-required']
    });
    const ctx = await browserAutoplay.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true
    });
    const page = await ctx.newPage();
    attachErrorListeners(page, report.errors, 'main');

    await page.goto(BASE_URL, { waitUntil: 'load' });
    await page.waitForFunction(() => {
      const st = Music.getDebugStats();
      return st.ctxState === 'running' && Music.isPlaying && !!st.activeTrackId;
    }, null, { timeout: 6000 });

    let bootAudio = null;
    await runSection(report, 'autoplayAllowed', async () => {
      await page.waitForTimeout(300);
      bootAudio = await page.evaluate(() => {
        const btn = document.getElementById('menuSoundToggleBtn');
        const st = Music.getDebugStats();
        return {
          state: st.state,
          activeTrackId: st.activeTrackId,
          startedAt: st.startedAt,
          transitionCount: st.transitionCount,
          ctxState: st.ctxState,
          btnText: btn ? btn.textContent.trim() : null,
          hasPromptClass: btn ? btn.classList.contains('tap-music-prompt') : false
        };
      });
      const bootRMS = await sampleAudioRMS(page, 350, 50);
      assert(bootAudio.state === 'ambient', `Expected boot music state ambient, got ${bootAudio.state}`);
      assert(bootAudio.btnText === 'SOUND: ON', `Expected SOUND: ON, got '${bootAudio.btnText}'`);
      assert(!bootAudio.hasPromptClass, 'Expected no .tap-music-prompt when autoplay allowed');
      assert(bootRMS.ok && bootRMS.maxRms > 0.0005, `Expected non-zero RMS on boot ambient, got ${JSON.stringify(bootRMS)}`);
      return { bootAudio, maxRms: +bootRMS.maxRms.toFixed(5) };
    });

    await runSection(report, 'continuity', async () => {
      await page.locator('#menuContinueBtn').tap();
      await page.waitForTimeout(250);
      const stWorkshop = await page.evaluate(() => Music.getDebugStats());
      await page.locator('.nav-btn[data-tab="shop"]').tap();
      await page.waitForTimeout(250);
      const stShop = await page.evaluate(() => Music.getDebugStats());
      await page.locator('.nav-btn[data-tab="dex"]').tap();
      await page.waitForTimeout(250);
      const stDex = await page.evaluate(() => Music.getDebugStats());
      await page.locator('.nav-btn[data-tab="arena"]').tap();
      await page.waitForTimeout(180);
      const stArena = await page.evaluate(() => Music.getDebugStats());
      await page.locator('.nav-btn[data-tab="arsenal"]').tap();
      await page.waitForTimeout(250);
      const stCollection = await page.evaluate(() => Music.getDebugStats());

      for (const [label, st] of [['workshop', stWorkshop], ['shop', stShop], ['dex', stDex], ['arena', stArena], ['collection', stCollection]]) {
        assert(st.state === 'ambient', `Continuity ${label}: expected ambient, got ${st.state}`);
        assert(st.activeTrackId === bootAudio.activeTrackId, `Continuity ${label}: track changed from ${bootAudio.activeTrackId} to ${st.activeTrackId}`);
        assert(st.transitionCount === bootAudio.transitionCount, `Continuity ${label}: transitionCount changed ${bootAudio.transitionCount} -> ${st.transitionCount}`);
      }
      return { trackId: bootAudio.activeTrackId, transitionCount: bootAudio.transitionCount };
    });

    const tapItem = async (name) => {
      await page.locator('#itemGrid .item-card', { hasText: name }).first().tap();
      await page.waitForTimeout(80);
    };

    await runSection(report, 'forgePacing', async () => {
      await page.locator('#infoBtn').tap();
      await page.waitForTimeout(200);
      const infoCheck = await page.evaluate(() => {
        const el = document.getElementById('screen-info');
        const txt = el ? el.textContent : '';
        return {
          hasQuickForgeText: /quick\s*forge/i.test(txt),
          hasQuickForgeBtn: !!document.getElementById('settingQuickForgeBtn')
        };
      });
      assert(!infoCheck.hasQuickForgeText && !infoCheck.hasQuickForgeBtn, `Unexpected Quick Forge toggle in #screen-info: ${JSON.stringify(infoCheck)}`);
      await page.locator('#infoBackBtn').tap();
      await page.waitForTimeout(200);
      await page.locator('.nav-btn[data-tab="forge"]').tap();
      await page.waitForTimeout(200);
      await page.evaluate(() => {
        state.rackCapacity = 4;
        saveState();
        renderHUD();
        renderRack();
      });

      await tapItem('Baseball Bat');
      await tapItem('Soggy Sponge');
      const tNormStart = Date.now();
      await page.locator('#forgeBtn').tap();
      await page.waitForSelector('#weaponModal.open', { timeout: 5000 });
      const normalForgeMs = Date.now() - tNormStart;
      assert(normalForgeMs >= 1900 && normalForgeMs <= 2800, `Normal forge duration out of range: ${normalForgeMs}ms`);
      await page.locator('#keepRackBtn').tap();
      await page.waitForTimeout(180);

      await tapItem('Baseball Bat');
      await tapItem('Clicky Pen');
      const tSpecStart = Date.now();
      await page.locator('#forgeBtn').tap();
      await page.waitForSelector('#weaponModal.open', { timeout: 5000 });
      const specialForgeMs = Date.now() - tSpecStart;
      assert(specialForgeMs >= 2500 && specialForgeMs <= 3400, `Special forge duration out of range: ${specialForgeMs}ms`);
      await page.locator('#keepRackBtn').tap();
      await page.waitForTimeout(180);

      await tapItem('Baseball Bat');
      await tapItem('Pocket Rocks');
      await page.locator('#forgeBtn').tap();
      await page.waitForSelector('#forgeStageOverlay.open', { timeout: 1000 });
      await page.waitForTimeout(150);
      await page.locator('#forgeStageOverlay').click();
      await page.waitForTimeout(90);
      const stillOpenAt240ms = await page.locator('#forgeStageOverlay.open').count() === 1;
      assert(stillOpenAt240ms, 'Forge skipped before 380ms guard!');
      await page.waitForTimeout(190);
      const tSkipClick = Date.now();
      await page.locator('#forgeStageOverlay').click();
      await page.waitForSelector('#weaponModal.open', { timeout: 1500 });
      const skipDelayMs = Date.now() - tSkipClick;
      assert(skipDelayMs < 500, `Forge skip took too long: ${skipDelayMs}ms`);
      await page.locator('#keepRackBtn').tap();
      await page.waitForTimeout(180);

      return { normalForgeMs, specialForgeMs, stillOpenAt240ms, skipDelayMs, noQuickForge: true };
    });

    await runSection(report, 'transparencyRuntime', async () => {
      const snapshotCheck = await page.evaluate(() => {
        const wUrl = FusionRenderer.getWeaponSnapshotURL(craftWeapon('bat', 'pen', null));
        const kWin = AvatarRenderer.renderReactionPortraitURL('knight', 'win_gloat', { transparentBg: true });
        const kDef = AvatarRenderer.renderReactionPortraitURL('knight', 'ko_cry', { transparentBg: true });
        const sDef = AvatarRenderer.renderReactionPortraitURL('swimmer', 'ko_cry', { transparentBg: true });
        return { wUrl, kWin, kDef, sDef };
      });
      const cW = await checkPngCorners(page, snapshotCheck.wUrl);
      const cKWin = await checkPngCorners(page, snapshotCheck.kWin);
      const cKDef = await checkPngCorners(page, snapshotCheck.kDef);
      const cSDef = await checkPngCorners(page, snapshotCheck.sDef);
      assert(cW.maxCornerAlpha === 0, `getWeaponSnapshotURL corner alpha != 0: ${JSON.stringify(cW)}`);
      assert(cKWin.w === 320 && cKWin.h === 320 && cKWin.maxCornerAlpha === 0, `knight win portrait failed: ${JSON.stringify(cKWin)}`);
      assert(cKDef.w === 320 && cKDef.h === 320 && cKDef.maxCornerAlpha === 0, `knight defeat portrait failed: ${JSON.stringify(cKDef)}`);
      assert(cSDef.w === 320 && cSDef.h === 320 && cSDef.maxCornerAlpha === 0, `swimmer defeat portrait failed: ${JSON.stringify(cSDef)}`);
      return { weapon: cW, knightWin: cKWin, knightDefeat: cKDef, swimmerDefeat: cSDef };
    });

    await runSection(report, 'battlePauseCritAndBrace', async () => {
      await page.locator('.nav-btn[data-tab="arena"]').tap();
      await page.waitForSelector('#screen-arena.active', { timeout: 3000 });
      await page.waitForTimeout(200);
      await page.evaluate(() => {
        const weak = state.rack.map(hydrateRackWeapon).find((w) => w && w.key === 'bat+sponge');
        if (weak) selectedFighterUid = weak.uid;
        saveState();
        renderBattleScreen();
      });
      await page.waitForTimeout(150);

      await page.locator('#arenaFightCtaBtn').tap();
      await page.waitForSelector('#preBattleModal.open', { timeout: 3000 });
      await page.locator('#pbFightBtn').tap();
      await page.waitForSelector('#battleModal.open', { timeout: 4000 });
      await page.waitForTimeout(700);

      const battleMusicSt = await page.evaluate(() => Music.getDebugStats());
      assert(battleMusicSt.state === 'battle' && battleMusicSt.activeTrackId === 'arena_01', `Expected battle/arena_01, got ${JSON.stringify(battleMusicSt)}`);

      const braceProbe = await playBattleUntil(page, {
        maxSteps: 260,
        softAttackOnly: true,
        checkCritGauge: true,
        checkPauseFreeze: true,
        checkBraceHit5: true
      });
      assert(braceProbe.sawBraceHit5 && braceProbe.sawBraceHit5.sweetSpotMs >= 42, 'Brace Dial Hit 5 check did not trigger/pass');
      return {
        battleMusic: battleMusicSt.activeTrackId,
        critGauge: braceProbe.sawCritGauge,
        pauseFreeze: braceProbe.sawPauseFreeze,
        braceHit5: braceProbe.sawBraceHit5
      };
    });

    await runSection(report, 'battleAndVictory', async () => {
      if (await page.locator('#battleModal.open').count() === 1) {
        if (await page.locator('#battleResultBox').isVisible()) {
          await page.waitForTimeout(850);
          await page.locator('#bDoneBtn').tap();
          await page.waitForTimeout(250);
          for (let u = 0; u < 6; u++) {
            if (!(await page.locator('#unlockStepBox').isVisible())) break;
            const secBtn = page.locator('#unlockSecondaryBtn');
            if (await secBtn.isVisible()) await secBtn.tap();
            else await page.locator('#unlockNextBtn').tap();
            await page.waitForTimeout(200);
          }
        } else {
          await page.waitForFunction(() => {
            const b = document.getElementById('forfeitBattleBtn');
            return b && !b.disabled && b.offsetParent !== null;
          }, null, { timeout: 5000 });
          await page.locator('#forfeitBattleBtn').click();
          await page.waitForTimeout(80);
          await page.locator('#forfeitBattleBtn').click();
        }
        await page.waitForTimeout(350);
      }

      await page.evaluate(() => {
        const idx = state.rack.findIndex((e) => e && Array.isArray(e.items) && e.items.slice().sort().join('+') === 'bat+pen');
        if (idx !== -1) {
          state.rack[idx].paidCraftCost = 20;
          state.rack[idx].isSellable = true;
          selectedFighterUid = state.rack[idx].uid;
        }
        saveState();
        renderRack();
        renderBattleScreen();
      });
      await page.waitForTimeout(150);
      const coinsPreWinHud = parseInt(await page.locator('#coinCount').textContent(), 10);

      await page.locator('#arenaFightCtaBtn').tap();
      await page.waitForSelector('#preBattleModal.open', { timeout: 3000 });
      await page.locator('#pbFightBtn').tap();
      await page.waitForSelector('#battleModal.open', { timeout: 4000 });

      const winProbe = await playBattleUntil(page, { maxSteps: 360, checkCritGauge: true, aimCrit: true });
      await page.waitForSelector('#battleResultBox', { state: 'visible', timeout: 5000 });
      const victoryRevealedAt = Date.now();

      const outcomeTitle = (await page.locator('#bResultTitle').textContent()).trim();
      assert(/VICTORY/i.test(outcomeTitle), `Expected VICTORY outcome, got '${outcomeTitle}'`);

      await page.waitForTimeout(280);
      const earlyVictoryCheck = await page.evaluate(() => {
        const hudZ = getComputedStyle(document.querySelector('.hud')).zIndex;
        const pillZ = getComputedStyle(document.getElementById('coinPill')).zIndex;
        const bmZ = getComputedStyle(document.getElementById('battleModal')).zIndex;
        const hudCoinsNow = parseInt(document.getElementById('coinCount').textContent, 10);
        const stateCoinsNow = state.coins;
        const musicSt = Music.getDebugStats();
        return {
          elevated: document.body.classList.contains('coin-flight-elevate'),
          hudZ,
          pillZ,
          bmZ,
          hudCoinsNow,
          stateCoinsNow,
          musicState: musicSt.state,
          activeTrackId: musicSt.activeTrackId
        };
      });
      assert(earlyVictoryCheck.elevated, 'Expected body.coin-flight-elevate during coin flight');
      assert(Number(earlyVictoryCheck.hudZ) === 97 && Number(earlyVictoryCheck.pillZ) === 97 && Number(earlyVictoryCheck.hudZ) > Number(earlyVictoryCheck.bmZ),
        `Expected .hud/#coinPill z-index 97 > #battleModal (65), got ${JSON.stringify(earlyVictoryCheck)}`);
      assert(earlyVictoryCheck.hudCoinsNow === coinsPreWinHud,
        `Expected #coinCount (${earlyVictoryCheck.hudCoinsNow}) to wait for 1st coin arrival instead of jumping to ${earlyVictoryCheck.stateCoinsNow} at t=0`);
      assert(earlyVictoryCheck.musicState === 'victory' && earlyVictoryCheck.activeTrackId === 'victory_01',
        `Expected victory/victory_01 on victory card, got ${JSON.stringify(earlyVictoryCheck)}`);

      await page.locator('#bDoneBtn').tap({ force: true });
      await page.locator('#bSellAfterWinBtn').tap({ force: true });
      await page.waitForTimeout(100);
      const stillOpenInsideGuard = await page.locator('#battleResultBox').isVisible() && (await page.locator('#battleModal.open').count()) === 1;
      assert(stillOpenInsideGuard, 'Tap guard (<750ms) failed to block early victory CTA clicks!');

      await page.waitForTimeout(1400);
      const postCoinHud = parseInt(await page.locator('#coinCount').textContent(), 10);
      assert(postCoinHud === earlyVictoryCheck.stateCoinsNow, `Expected #coinCount (${postCoinHud}) to roll up to ${earlyVictoryCheck.stateCoinsNow} after coin arrival`);

      const portraitCheck = await page.evaluate(async () => {
        const img = document.getElementById('bResultPortrait');
        const sun = document.getElementById('bResSunburst');
        const cs = getComputedStyle(img);
        const r = img.getBoundingClientRect();
        const sr = sun.getBoundingClientRect();
        return {
          srcPrefixPng: (img.src || '').startsWith('data:image/png;base64,'),
          naturalW: img.naturalWidth,
          naturalH: img.naturalHeight,
          cssW: Math.round(r.width * 10) / 10,
          cssH: Math.round(r.height * 10) / 10,
          backgroundColor: cs.backgroundColor,
          borderTopWidth: cs.borderTopWidth,
          sunburstVisible: sr.width > 0 && sr.height > 0 && getComputedStyle(sun).display !== 'none'
        };
      });
      assert(portraitCheck.srcPrefixPng, 'Victory portrait is not data:image/png;base64,');
      assert(portraitCheck.naturalW === 320 && portraitCheck.naturalH === 320, `Victory portrait natural dims != 320x320: ${JSON.stringify(portraitCheck)}`);
      assert(portraitCheck.cssW >= 148 && portraitCheck.cssW <= 188 && portraitCheck.cssH >= 148 && portraitCheck.cssH <= 188,
        `Victory portrait CSS size out of clamp(148px,42vw,188px): ${JSON.stringify(portraitCheck)}`);
      assert(portraitCheck.backgroundColor === 'rgba(0, 0, 0, 0)' && portraitCheck.borderTopWidth === '0px',
        `Victory portrait must have transparent bg and 0px border: ${JSON.stringify(portraitCheck)}`);
      assert(portraitCheck.sunburstVisible, 'Victory .b-res-sunburst not visible');

      const remainingTo4s = Math.max(0, 4050 - (Date.now() - victoryRevealedAt));
      if (remainingTo4s > 0) await page.waitForTimeout(remainingTo4s);
      const confettiAt4s = await page.locator('#bResConfetti .confetti-piece').count();
      assert(confettiAt4s > 0, `Expected confetti pieces active at t=4000ms, found ${confettiAt4s}`);

      await page.locator('#bSellAfterWinBtn').tap();
      await page.waitForSelector('#weaponModal.open', { timeout: 3000 });
      await page.waitForTimeout(300);
      const sellCarryMusic = await page.evaluate(() => ({
        sellVisible: document.getElementById('phaseSell').style.display !== 'none',
        music: Music.getDebugStats()
      }));
      assert(sellCarryMusic.sellVisible && sellCarryMusic.music.state === 'victory',
        `Expected victory music preserved in Sell after win: ${JSON.stringify(sellCarryMusic)}`);

      await page.locator('#backToTestBtn').tap();
      await page.waitForTimeout(120);
      await page.locator('#keepRackBtn').tap();
      await page.waitForTimeout(400);
      const postSellMusic = await page.evaluate(() => Music.getDebugStats());
      assert(postSellMusic.state === 'ambient', `Expected transition back to ambient after leaving Sell, got ${postSellMusic.state}`);

      return {
        critGauge: winProbe.sawCritGauge,
        koPrewarm: winProbe.sawKoPrewarm,
        earlyVictoryCheck,
        stillOpenInsideGuard,
        postCoinHud,
        portraitCheck,
        confettiAt4s,
        sellCarryState: sellCarryMusic.music.state,
        postSellState: postSellMusic.state
      };
    });

    await runSection(report, 'reducedMotion', async () => {
      if (await page.locator('#weaponModal.open').count() === 1) {
        await page.locator('#keepRackBtn').tap().catch(() => {});
        await page.waitForTimeout(200);
      }
      if (await page.locator('#battleModal.open').count() === 1) {
        if (await page.locator('#battleResultBox').isVisible()) {
          await page.waitForTimeout(850);
          await page.locator('#bDoneBtn').tap();
          await page.waitForTimeout(250);
          for (let u = 0; u < 6; u++) {
            if (!(await page.locator('#unlockStepBox').isVisible())) break;
            const secBtn = page.locator('#unlockSecondaryBtn');
            if (await secBtn.isVisible()) await secBtn.tap();
            else await page.locator('#unlockNextBtn').tap();
            await page.waitForTimeout(200);
          }
        } else {
          await page.locator('#forfeitBattleBtn').click({ force: true });
          await page.waitForTimeout(80);
          await page.locator('#forfeitBattleBtn').click({ force: true });
        }
        await page.waitForTimeout(300);
      }
      await page.locator('#infoBtn').tap();
      await page.waitForTimeout(150);
      await page.locator('#settingMotionBtn').tap();
      await page.waitForTimeout(150);
      const rmActive = await page.evaluate(() => document.body.classList.contains('reduce-motion') && SFX.isReducedMotion());
      assert(rmActive, 'Failed to enable reduce-motion mode');
      await page.locator('#infoBackBtn').tap();
      await page.waitForTimeout(150);
      await page.locator('.nav-btn[data-tab="forge"]').tap();
      await page.waitForTimeout(150);

      await tapItem('Baseball Bat');
      await tapItem('Clicky Pen');
      const tRmForge = Date.now();
      await page.locator('#forgeBtn').tap();
      await page.waitForSelector('#weaponModal.open', { timeout: 3000 });
      const rmForgeMs = Date.now() - tRmForge;
      assert(rmForgeMs < 1100, `Reduced-motion forge took too long: ${rmForgeMs}ms`);
      await page.locator('#goBattleBtn').tap();
      await page.waitForTimeout(200);

      await page.locator('#arenaFightCtaBtn').tap();
      await page.waitForSelector('#preBattleModal.open', { timeout: 3000 });
      await page.locator('#pbFightBtn').tap();
      await page.waitForSelector('#battleModal.open', { timeout: 4000 });

      await playBattleUntil(page, { maxSteps: 360, aimCrit: true });
      await page.waitForSelector('#battleResultBox', { state: 'visible', timeout: 5000 });
      const rmTitle = (await page.locator('#bResultTitle').textContent()).trim();
      await page.waitForTimeout(850);
      await page.locator('#bDoneBtn').tap();
      await page.waitForTimeout(250);
      for (let u = 0; u < 6; u++) {
        if (!(await page.locator('#unlockStepBox').isVisible())) break;
        const secBtn = page.locator('#unlockSecondaryBtn');
        if (await secBtn.isVisible()) await secBtn.tap();
        else await page.locator('#unlockNextBtn').tap();
        await page.waitForTimeout(200);
      }
      const rmDoneClosed = (await page.locator('#battleModal.open').count()) === 0;
      assert(rmDoneClosed, `Reduced-motion battle (${rmTitle}) did not close cleanly`);

      // Verify Wave 1 Momentum Scroll-Snap Carousel (Tier 3 = 9 stages on 390x844 mobile) + Press-and-Hold Opacity
      await page.locator('.nav-btn[data-tab="arena"]').tap();
      await page.waitForSelector('#screen-arena.active', { timeout: 3000 });
      const snapAudit = await page.evaluate(async () => {
        state.unlockedTiers = [0, 1, 2, 3];
        state.selectedArenaTier = 3;
        delete state.tierRivals['3'];
        activeRivals = ensureTierRivals(3);
        UIArena.setFocusedRivalIndex(0, activeRivals.length);
        renderBattleScreen();

        const track = document.getElementById('arenaHeroTrack');
        const cards = Array.from(track.querySelectorAll('.arena-hero-poster'));
        const trackCs = getComputedStyle(track);
        const cardCs = getComputedStyle(cards[0]);
        const docOverflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;

        // Test press-and-hold pointerdown opacity feedback
        cards[0].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        const hasPressClass = cards[0].classList.contains('is-pressing');
        await new Promise((r) => setTimeout(r, 160));
        const pressedOpacity = parseFloat(getComputedStyle(cards[0]).opacity);
        cards[0].dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 160));
        const releasedOpacity = parseFloat(getComputedStyle(cards[0]).opacity);

        // Simulate momentum scroll to final card (Stage 9 / index 8)
        const lastCard = cards[cards.length - 1];
        track.scrollLeft = Math.max(0, Math.round(lastCard.offsetLeft - (track.clientWidth - lastCard.offsetWidth) / 2));
        track.dispatchEvent(new Event('scroll'));
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

        const focusedAfterScroll = UIArena.getFocusedRivalIndex();
        const activeRung = document.querySelector('#arenaRungCarousel .rung-pill.active')?.getAttribute('data-rung-idx');

        return {
          cardCount: cards.length,
          snapType: trackCs.scrollSnapType,
          snapAlign: cardCs.scrollSnapAlign,
          snapStop: cardCs.scrollSnapStop,
          docOverflow,
          hasPressClass,
          pressedOpacity,
          releasedOpacity,
          focusedAfterScroll,
          activeRung
        };
      });
      assert(snapAudit.cardCount === 9, `Expected 9 stages in Tier 3 carousel, got ${snapAudit.cardCount}`);
      assert(snapAudit.snapType.includes('x') && snapAudit.snapType.includes('mandatory'), `Expected scroll-snap-type x mandatory, got ${snapAudit.snapType}`);
      assert(snapAudit.snapAlign.includes('center'), `Expected scroll-snap-align center, got ${snapAudit.snapAlign}`);
      assert(snapAudit.snapStop === 'normal', `Expected scroll-snap-stop normal, got ${snapAudit.snapStop}`);
      assert(snapAudit.docOverflow <= 1, `Horizontal overflow on 9-stage Tier 3 carousel: ${snapAudit.docOverflow}px`);
      assert(snapAudit.hasPressClass && snapAudit.pressedOpacity <= 0.86 && snapAudit.releasedOpacity >= 0.98, `Press-and-hold opacity feedback failed: ${JSON.stringify(snapAudit)}`);
      assert(snapAudit.focusedAfterScroll === 8 && snapAudit.activeRung === '8', `Momentum scroll-snap sync to card 8 failed: ${JSON.stringify(snapAudit)}`);

      return { rmActive, rmForgeMs, rmTitle, rmDoneClosed, snapAudit };
    });

    await ctx.close();

    // =========================================================================
    // 7. AMBIENT -> AMBIENT CROSSFADE & BUS HYGIENE CHECK
    // =========================================================================
    await runSection(report, 'crossfade', async () => {
      const xfCtx = await browserAutoplay.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true
      });
      const xfPage = await xfCtx.newPage();
      attachErrorListeners(xfPage, report.errors, 'crossfade');
      await xfPage.goto(BASE_URL, { waitUntil: 'load' });
      await xfPage.waitForFunction(() => {
        const st = Music.getDebugStats();
        return st.ctxState === 'running' && Music.isPlaying && typeof st.nextSwitchCtxTime === 'number';
      }, null, { timeout: 6000 });

      const xfResult = await xfPage.evaluate(async () => {
        const c = SFX.getContext();
        const analyser = SFX.getDebugAnalyser();
        const buf = new Float32Array(analyser.fftSize);
        const startTrack = Music.getDebugStats().activeTrackId;

        while (true) {
          const st = Music.getDebugStats();
          const rem = (st.nextSwitchCtxTime || 0) - c.currentTime;
          if (rem <= 6.5) break;
          await new Promise((r) => setTimeout(r, 250));
        }

        const samples = [];
        let sawOverlap2 = false;
        let returnedTo1 = false;
        let postOverlapSamples = 0;
        const deadline = performance.now() + 14000;

        while (performance.now() < deadline) {
          const st = Music.getDebugStats();
          analyser.getFloatTimeDomainData(buf);
          let sumSq = 0;
          let peak = 0;
          for (let i = 0; i < buf.length; i++) {
            const s = buf[i];
            sumSq += s * s;
            const a = Math.abs(s);
            if (a > peak) peak = a;
          }
          const rms = Math.sqrt(sumSq / buf.length);
          samples.push({ t: performance.now(), live: st.liveTrackCount, track: st.activeTrackId, rms, peak });
          if (st.liveTrackCount >= 2) sawOverlap2 = true;
          if (sawOverlap2 && st.liveTrackCount === 1) {
            returnedTo1 = true;
            postOverlapSamples++;
            if (postOverlapSamples >= 30) break;
          }
          await new Promise((r) => setTimeout(r, 50));
        }

        const firstOverlapIdx = samples.findIndex((x) => x.live >= 2);
        const pre = (firstOverlapIdx > 0 ? samples.slice(Math.max(0, firstOverlapIdx - 30), firstOverlapIdx) : []);
        const overlap = samples.filter((s) => s.live >= 2);
        const lastOverlapIdx = samples.reduce((acc, x, idx) => (x.live >= 2 ? idx : acc), -1);
        const post = lastOverlapIdx >= 0 ? samples.slice(lastOverlapIdx + 1, lastOverlapIdx + 31) : [];

        const mean = (arr) => arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
        const preRms = mean(pre.map((x) => x.rms));
        const postRms = mean(post.map((x) => x.rms));
        const refRms = Math.min(preRms, postRms);

        // 1.0s (20-frame) moving window RMS across overlap + overall overlap mean
        // (Smooths 300ms musical rests while catching multi-second linear-fade silence troughs)
        const winSize = Math.min(20, overlap.length);
        const winRms = [];
        for (let i = 0; i <= overlap.length - winSize; i++) {
          winRms.push(mean(overlap.slice(i, i + winSize).map((x) => x.rms)));
        }
        const minOverlapRms = winRms.length ? Math.min(...winRms) : mean(overlap.map((x) => x.rms));
        const overlapMeanRms = mean(overlap.map((x) => x.rms));
        const dipDb = (refRms > 0 && minOverlapRms > 0) ? (20 * Math.log10(minOverlapRms / refRms)) : -99;
        const maxPeak = Math.max(...samples.map((x) => x.peak));
        const endSt = Music.getDebugStats();

        return {
          startTrack,
          endTrack: endSt.activeTrackId,
          sawOverlap2,
          returnedTo1,
          finalLiveTrackCount: endSt.liveTrackCount,
          overlapFrames: overlap.length,
          preRms: +preRms.toFixed(5),
          postRms: +postRms.toFixed(5),
          overlapMeanRms: +overlapMeanRms.toFixed(5),
          minOverlapRms: +minOverlapRms.toFixed(5),
          dipDb: +dipDb.toFixed(2),
          maxPeak: +maxPeak.toFixed(4)
        };
      });

      await xfCtx.close();

      assert(xfResult.sawOverlap2, `Did not observe liveTrackCount === 2 during ambient->ambient crossfade: ${JSON.stringify(xfResult)}`);
      assert(xfResult.returnedTo1 && xfResult.finalLiveTrackCount === 1, `liveTrackCount did not return to 1: ${JSON.stringify(xfResult)}`);
      assert(xfResult.startTrack !== xfResult.endTrack, `Expected track change after crossfade, stayed on ${xfResult.startTrack}`);
      assert(xfResult.dipDb >= -4.0, `Crossfade RMS dip exceeded 4 dB: ${xfResult.dipDb} dB (${JSON.stringify(xfResult)})`);
      assert(xfResult.maxPeak <= 0.95, `Peak exceeded 0.95 ceiling: ${xfResult.maxPeak}`);
      return xfResult;
    });

    await browserAutoplay.close();
    browserAutoplay = null;

    const allChecksPass = Object.values(report.checks).every((c) => c.pass === true);
    const noErrors = report.errors.consoleErrors.length === 0 && report.errors.pageErrors.length === 0;
    report.passed = allChecksPass && noErrors;
    console.log(JSON.stringify(report, null, 2));
    if (!report.passed) {
      process.exitCode = 1;
    }
  } finally {
    if (browserBlocked) await browserBlocked.close().catch(() => {});
    if (browserAutoplay) await browserAutoplay.close().catch(() => {});
    if (serverProc && !serverProc.killed) {
      serverProc.kill();
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
