import http from 'http';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(process.cwd(), 'playtest', 'node_modules', 'playwright'));

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const SCRATCH = path.join(ROOT, 'scratch', 'battle_demo_vid');
const OUT_MP4 = path.join(ROOT, 'playtest', 'sparks_full_battle_demo.mp4');
const ARTIFACT_DIR = 'C:/Users/Josh/.gemini/antigravity/brain/b44d0bcb-755c-4aa8-93d3-a92d5c4eac21';
const ARTIFACT_MP4 = path.join(ARTIFACT_DIR, 'sparks_full_battle_demo.mp4');
const ARTIFACT_SHEET = path.join(ARTIFACT_DIR, 'sparks_battle_demo_keyframes_v4.png');

fs.rmSync(SCRATCH, { recursive: true, force: true });
fs.mkdirSync(SCRATCH, { recursive: true });
fs.mkdirSync(path.dirname(OUT_MP4), { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.webm': 'audio/webm',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4'
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
      const full = path.join(DIST, rel);
      if (!full.startsWith(DIST) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const { server, port } = await startServer();
  const baseUrl = `http://127.0.0.1:${port}/index.html`;
  console.log('Serving dist on', baseUrl);

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    recordVideo: {
      dir: SCRATCH,
      size: { width: 390, height: 844 }
    }
  });

  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  const recStartMs = Date.now();
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await sleep(500);

  // Preload Sparks Veo strips, Dr. Fizz, & Tier 14 background before launching battle
  const setupInfo = await page.evaluate(async () => {
    const preload = (url) => new Promise((res) => {
      if (!url) return res(false);
      const im = new Image();
      im.onload = () => res(true);
      im.onerror = () => res(false);
      im.src = url;
    });
    const keys = ['veo_hero_01_idle', 'veo_hero_01_attack', 'veo_hero_01_hit'];
    const loaded = {};
    for (const k of keys) {
      loaded[k] = await preload(typeof HD_AVATAR_ART !== 'undefined' ? HD_AVATAR_ART[k] : null);
    }
    if (typeof HD_BG_ART !== 'undefined' && HD_BG_ART.bg_tier_14) {
      loaded.bg_tier_14 = await preload(HD_BG_ART.bg_tier_14);
    }
    const playBtn = document.getElementById('landingPlayBtn') || document.querySelector('.landing-play-btn');
    if (playBtn && playBtn.offsetParent !== null) playBtn.click();
    return loaded;
  });
  console.log('Preloaded assets:', setupInfo);
  await sleep(450);

  const battleStartOffsetSec = (Date.now() - recStartMs) / 1000;
  const launchMeta = await page.evaluate(() => {
    if (typeof state !== 'undefined' && state) {
      state.avatarConfig = { heroId: 'hero_01', skinId: null, aura: null };
      state.coins = Math.max(state.coins || 0, 25000);
      state.arenaTier = 14;
      state.maxArenaTier = Math.max(state.maxArenaTier || 1, 14);
    }

    // Generate Tier 14 Gate Boss (Dr. Fizz — ELECTRIC) and tune HP slightly up for a full ~35s showcase of every mechanic!
    const stageCount = BattleSystem.getStageCountForTier(14);
    const bossRival = BattleSystem.generateSingleRungRival(14, stageCount - 1, { forcedElement: 'ELECTRIC' });
    bossRival.maxHp = Math.round(bossRival.maxHp * 1.42);

    // Pick a crisp Tier 14 WOOD Star Recipe weapon (WOOD beats ELECTRIC Dr. Fizz!) with Inferno mutation!
    const byId = {};
    ITEMS.forEach(it => { byId[it.id] = it; });
    let bestWeapon = null;
    for (const k of Object.keys(STAR_RECIPES)) {
      const [a, b] = k.split('+');
      const ia = byId[a], ib = byId[b];
      if (!ia || !ib) continue;
      const maxT = Math.max(ia.tier || 0, ib.tier || 0);
      if (maxT < 13 || maxT > 15) continue;
      if (typeof HD_WEAPON_ART === 'undefined' || !HD_WEAPON_ART[k]) continue;
      const cand = craftWeapon(a, b, 'inferno');
      if (!cand) continue;
      const wType = BattleSystem.getWeaponBattleType(cand);
      if (wType === 'WOOD') { bestWeapon = cand; break; }
      if (!bestWeapon && (wType === 'FIRE' || wType === 'METAL')) bestWeapon = cand;
    }
    if (!bestWeapon) {
      const woods = ITEMS.filter(it => !it.isBooster && (it.tier || 0) >= 13 && (it.tier || 0) <= 15 && it.physicsType === 'WOOD');
      const a = woods[0] || ITEMS.find(it => (it.tier || 0) === 14 && !it.isBooster);
      const b = woods[1] || ITEMS.find(it => (it.tier || 0) === 14 && !it.isBooster && it.id !== a.id);
      bestWeapon = craftWeapon(a.id, b.id, 'inferno');
    }

    bestWeapon.uid = 'demo_sparks_wpn_1';
    bestWeapon.wins = 3;
    bestWeapon.kits = { brace: 3, parry: 3, counter: 2 };
    if (typeof state !== 'undefined' && state) {
      state.rack = state.rack || [];
      state.rack.unshift({ weapon: bestWeapon, kits: { brace: 3, parry: 3, counter: 2 } });
    }

    const matchup = BattleSystem.estimateMatchup(bestWeapon, bossRival);
    BattleSystem.startBattle(bestWeapon, bossRival, (result) => {
      if (typeof onBattleComplete === 'function') {
        try { onBattleComplete(result); } catch (e) { console.error(e); }
      }
    }, {
      playerAvatarConfig: { heroId: 'hero_01', skinId: null, aura: null },
      playerCoins: 25000,
      braceStock: 3,
      parryStock: 3,
      counterStock: 2,
      wagerMode: 'low',
      wagerAmount: 0,
      ladderClearedBefore: stageCount - 1,
      nextStageLabel: 'TIER 15',
      nextStageUnlocked: true
    });

    return {
      fighterName: bestWeapon.name,
      fighterKey: bestWeapon.key,
      fighterType: matchup.pType,
      fighterMaxHp: BattleSystem.getWeaponMaxHp(bestWeapon),
      fighterMut: bestWeapon.mutation ? bestWeapon.mutation.id : null,
      rivalName: bossRival.name,
      rivalType: matchup.rType,
      rivalMaxHp: bossRival.maxHp,
      pMult: matchup.pMatch ? matchup.pMatch.mult : 1
    };
  });
  console.log('Launched battle:', launchMeta, 'at offset', battleStartOffsetSec.toFixed(2) + 's');

  async function mapMinigamePt(lx, ly, lw, lh) {
    const box = await page.locator('#minigameCanvas').boundingBox();
    if (!box) return null;
    return {
      x: box.x + (lx / lw) * box.width,
      y: box.y + (ly / lh) * box.height
    };
  }

  // Exact in-page rAF timing for Strike (zero IPC lag -> crisp real Gold Crits!)
  async function waitAndClickStrike(wantGold) {
    return await page.evaluate((gold) => new Promise((resolve) => {
      const start = performance.now();
      function step() {
        const st = BattleSystem.debugGetMinigameState();
        if (!st || st.phase !== 'READY_STRIKE') return resolve({ clicked: false, reason: 'phase_changed' });
        const dist = Math.abs((st.markerPos ?? 0.5) - (st.zoneCenter ?? 0.5));
        const goldHalf = (st.goldWidth || 0.07) * 0.5;
        const greenHalf = (st.greenWidth || 0.25) * 0.5;
        const elapsed = performance.now() - start;
        // Let the needle sweep at least 350ms so the player sees the gauge moving cleanly!
        if (elapsed >= 350) {
          const hitGold = gold && dist <= goldHalf * 0.62;
          const hitGood = !gold && dist > goldHalf * 1.25 && dist <= greenHalf * 0.80;
          if (hitGold || hitGood || elapsed > 4200) {
            const btn = document.getElementById('strikeBtn');
            if (btn) btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch' }));
            return resolve({ clicked: true, dist: +dist.toFixed(4), gold: hitGold });
          }
        }
        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }), wantGold);
  }

  // Exact in-page rAF timing for Brace dial (hits 4/5 or 5/5 clean arcs!)
  async function playBraceDialInPage() {
    return await page.evaluate(() => new Promise((resolve) => {
      const start = performance.now();
      let taps = 0;
      let lastTapTs = 0;
      function step() {
        const st = BattleSystem.debugGetMinigameState();
        if (!st || st.phase !== 'BRACE_DIAL' || st.ending || (performance.now() - start) > 7500) {
          return resolve(taps);
        }
        const now = performance.now();
        if (st.phaseGuardSec <= 0 && (now - lastTapTs) > 170) {
          if (Math.abs(st.travel - st.targetDist) <= st.halfArc * 0.62) {
            const c = document.getElementById('minigameCanvas');
            if (c) {
              const r = c.getBoundingClientRect();
              const ev = new PointerEvent('pointerdown', {
                bubbles: true, cancelable: true,
                clientX: r.left + r.width * 0.5,
                clientY: r.top + r.height * 0.5,
                pointerId: 1, pointerType: 'touch'
              });
              c.dispatchEvent(ev);
              taps++;
              lastTapTs = now;
            }
          }
        }
        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }));
  }

  const keyMoments = {
    opening: 0.8,
    hitRecoil: null,
    parryOverlay: null,
    counterOverlay: null,
    mutBlast: null,
    superSaiyan: null,
    hyperKo: null,
    victory: null
  };
  const relSec = () => Math.max(0.2, ((Date.now() - recStartMs) / 1000) - battleStartOffsetSec);

  let playerTurns = 0;
  let rivalTurns = 0;
  let lastHandledQteId = 0;
  let qteSeqCounter = 0;
  let inQteBefore = false;
  let sawHitRecoil = false;
  let sawParry = false;
  let sawCounter = false;
  let sawBrace = false;
  let sawMut = false;
  let sawHyperKo = false;
  let maxCritStreak = 0;
  let lastLoggedPhase = '';
  const battleLoopStart = Date.now();
  const MAX_BATTLE_MS = 75000;

  while (Date.now() - battleLoopStart < MAX_BATTLE_MS) {
    const st = await page.evaluate(() => BattleSystem.debugGetMinigameState());
    if (!st) break;
    if ((st.critStreak || 0) > maxCritStreak) maxCritStreak = st.critStreak;
    if ((st.critStreak || 0) >= 2 && !keyMoments.superSaiyan && st.phase === 'READY_STRIKE') {
      keyMoments.superSaiyan = relSec() + 0.25;
    }
    if (st.hyperKoActive && !sawHyperKo) {
      sawHyperKo = true;
      keyMoments.hyperKo = relSec() + 0.22;
      console.log(`  >>> HYPER K.O. TRIGGERED at ${relSec().toFixed(2)}s! <<<`);
    }
    if (st.phase !== lastLoggedPhase) {
      lastLoggedPhase = st.phase;
      console.log(`[${relSec().toFixed(1)}s] phase=${st.phase} pHP=${st.playerHp}/${st.playerMaxHp} rHP=${st.rivalHp}/${st.rivalMaxHp} streak=${st.critStreak || 0}`);
    }
    if (st.phase === 'DONE') {
      keyMoments.victory = relSec() + 1.4;
      break;
    }

    if (st.phase !== 'RIVAL_QTE') {
      inQteBefore = false;
    }

    if (st.phase === 'READY_STRIKE') {
      playerTurns++;
      // Fire Inferno Mutation Blast on Turn 4 while boss still has enough HP that our Gold Crit #3+ finishes with HYPER KO!
      if (!sawMut && playerTurns >= 4 && st.playerMutCharges > 0 && st.rivalHp > st.rivalMaxHp * 0.18) {
        await sleep(420);
        const fired = await page.evaluate(() => {
          const btn = document.getElementById('mutBlastBtn');
          if (btn && !btn.disabled && btn.style.display !== 'none') {
            btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch' }));
            return true;
          }
          return false;
        });
        if (fired) {
          sawMut = true;
          keyMoments.mutBlast = relSec() + 0.56;
          console.log('  -> Fired INFERNO MUTATION BLAST!');
          await sleep(500);
          continue;
        }
      }

      // Turn 1: GOOD hit (standard attack punch); Turn 2+: GOLD CRIT (builds Super Saiyan streak & guarantees HYPER K.O. finisher!)
      const wantGold = playerTurns >= 2;
      const res = await waitAndClickStrike(wantGold);
      console.log(`  -> Turn ${playerTurns}: ${wantGold ? 'GOLD CRIT' : 'GOOD'} strike`, res);
      await sleep(300);
      continue;
    }

    if (st.phase === 'RIVAL_QTE' && !inQteBefore) {
      inQteBefore = true;
      qteSeqCounter++;
      rivalTurns++;
      const tapFast = async (id) => {
        await page.evaluate((elId) => {
          const el = document.getElementById(elId);
          if (el && !el.disabled) el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch' }));
        }, id);
      };
      // Brief 180ms pause so the viewer can read the QTE defense deck cleanly before pressing!
      await sleep(180);
      if (rivalTurns === 1) {
        console.log('  -> Rival Turn 1: Clicking TAKE HIT to showcase Sparks full-body Veo Hit Recoil!');
        await tapFast('qteTakeHitBtn');
        sawHitRecoil = true;
        keyMoments.hitRecoil = relSec() + 0.52;
        await sleep(450);
        continue;
      } else if (rivalTurns === 2 && st.parryUsesLeft > 0) {
        console.log('  -> Rival Turn 2: Choosing PARRY!');
        await tapFast('qteParryBtn');
        sawParry = true;
        await sleep(150);
        continue;
      } else if (rivalTurns === 3 && st.counterUsesLeft > 0) {
        console.log('  -> Rival Turn 3: Choosing COUNTER!');
        await tapFast('qteCounterBtn');
        sawCounter = true;
        await sleep(150);
        continue;
      } else if (!sawBrace && st.braceUsesLeft > 0) {
        console.log(`  -> Rival Turn ${rivalTurns}: Choosing BRACE!`);
        await tapFast('qteBraceBtn');
        sawBrace = true;
        await sleep(150);
        continue;
      } else if (st.parryUsesLeft > 0) {
        await tapFast('qteParryBtn');
        await sleep(150);
        continue;
      } else if (st.counterUsesLeft > 0) {
        await tapFast('qteCounterBtn');
        await sleep(150);
        continue;
      } else {
        await tapFast('qteTakeHitBtn');
        await sleep(450);
        continue;
      }
    }

    if (st.phase === 'PARRY_SWIPE' && st.target && st.nodes) {
      if (!keyMoments.parryOverlay) keyMoments.parryOverlay = relSec() + 0.35;
      await sleep(140);
      let isDown = false;
      for (let i = 0; i < st.target.length; i++) {
        const curId = st.target[i];
        const prevId = i > 0 ? st.target[i - 1] : -1;
        const nd = st.nodes[curId];
        const pt = await mapMinigamePt(nd.x, nd.y, st.logicalW, st.logicalH);
        if (!pt) continue;
        // Handle Tier 14 non-adjacent jumps cleanly by lifting pointer between jump nodes!
        const isJump = prevId >= 0 && (
          Math.abs(Math.floor(curId / 3) - Math.floor(prevId / 3)) > 1 ||
          Math.abs((curId % 3) - (prevId % 3)) > 1
        );
        if (i === 0) {
          await page.mouse.move(pt.x, pt.y);
          await page.mouse.down();
          isDown = true;
        } else if (isJump) {
          if (isDown) { await page.mouse.up(); isDown = false; }
          await sleep(45);
          await page.mouse.move(pt.x, pt.y);
          await page.mouse.down();
          isDown = true;
        } else {
          await page.mouse.move(pt.x, pt.y, { steps: 6 });
        }
        await sleep(45);
      }
      if (isDown) await page.mouse.up();
      console.log('  -> Traced PERFECT PARRY path:', st.target.join('-'));
      await sleep(300);
      continue;
    }

    if (st.phase === 'COUNTER_TAP' && st.pads) {
      if (!keyMoments.counterOverlay) keyMoments.counterOverlay = relSec() + 0.25;
      await sleep(140);
      for (let i = st.tapIndex || 0; i < st.pads.length; i++) {
        const cur = await page.evaluate(() => BattleSystem.debugGetMinigameState());
        if (!cur || cur.phase !== 'COUNTER_TAP') break;
        const pad = st.pads[i];
        const pt = await mapMinigamePt(pad.x, pad.y, st.logicalW, st.logicalH);
        if (pt) {
          await page.mouse.click(pt.x, pt.y);
          await sleep(130);
        }
      }
      console.log('  -> Tapped GODLIKE COUNTER sequence!');
      await sleep(300);
      continue;
    }

    if (st.phase === 'BRACE_DIAL') {
      const taps = await playBraceDialInPage();
      console.log('  -> Completed BRACE dial! hits=' + taps);
      await sleep(250);
      continue;
    }

    await sleep(30);
  }

  // Hold 3.0s on the Victory Screen
  await sleep(3000);
  const totalBattleSec = relSec();
  console.log('Battle complete!', {
    totalBattleSec: +totalBattleSec.toFixed(2),
    playerTurns,
    rivalTurns,
    maxCritStreak,
    sawHitRecoil,
    sawParry,
    sawCounter,
    sawBrace,
    sawMut,
    sawHyperKo,
    keyMoments,
    pageErrors
  });

  const videoPath = await page.video().path();
  await context.close();
  await browser.close();
  server.close();

  const trimStart = Math.max(0, battleStartOffsetSec - 0.15).toFixed(2);
  execFileSync('ffmpeg', [
    '-y',
    '-ss', trimStart,
    '-i', videoPath,
    '-c:v', 'libx264',
    '-preset', 'slow',
    '-crf', '17',
    '-r', '30',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    OUT_MP4
  ], { stdio: 'inherit' });

  fs.copyFileSync(OUT_MP4, ARTIFACT_MP4);

  const durStr = execFileSync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    OUT_MP4
  ]).toString().trim();
  const dur = parseFloat(durStr) || 30;
  const szMB = (fs.statSync(OUT_MP4).size / (1024 * 1024)).toFixed(2);
  console.log(`Encoded MP4: ${OUT_MP4} (${dur.toFixed(2)}s, ${szMB} MB)`);

  // Extract 8 curated highlight frames into a 4x2 contact sheet for visual verification!
  const sampleTimes = [
    keyMoments.opening,
    keyMoments.hitRecoil ?? dur * 0.18,
    keyMoments.parryOverlay ?? dur * 0.30,
    keyMoments.counterOverlay ?? dur * 0.44,
    keyMoments.mutBlast ?? dur * 0.58,
    keyMoments.superSaiyan ?? dur * 0.72,
    keyMoments.hyperKo ?? dur * 0.86,
    keyMoments.victory ?? dur * 0.96
  ];
  for (let i = 0; i < sampleTimes.length; i++) {
    const t = Math.max(0.15, Math.min(dur - 0.15, sampleTimes[i])).toFixed(2);
    const fp = path.join(SCRATCH, `kf_${i}.png`);
    execFileSync('ffmpeg', ['-y', '-ss', t, '-i', OUT_MP4, '-frames:v', '1', '-q:v', '2', fp], { stdio: 'ignore' });
  }
  execFileSync('ffmpeg', [
    '-y',
    '-i', path.join(SCRATCH, 'kf_%d.png'),
    '-filter_complex', 'tile=4x2:padding=8:margin=8:color=0x120d1d',
    ARTIFACT_SHEET
  ], { stdio: 'ignore' });
  console.log('Contact sheet saved:', ARTIFACT_SHEET, 'sampleTimes:', sampleTimes.map(v => +v.toFixed(2)));
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
