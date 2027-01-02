import http from 'http';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(process.cwd(), 'playtest', 'node_modules', 'playwright'));

const DIST = path.join(process.cwd(), 'dist');
const SCRATCH = path.join(process.cwd(), 'scratch', 'cutin_pos_check');
const OUT_SHEET = 'C:/Users/Josh/.gemini/antigravity/brain/b44d0bcb-755c-4aa8-93d3-a92d5c4eac21/cutin_grounded_stage_check_v1.png';
fs.rmSync(SCRATCH, { recursive: true, force: true });
fs.mkdirSync(SCRATCH, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const rel = ((req.url || '/').split('?')[0] === '/') ? 'index.html' : (req.url || '/').split('?')[0].replace(/^\/+/, '');
  const full = path.join(DIST, rel);
  if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
  fs.createReadStream(full).pipe(res);
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

server.listen(0, '127.0.0.1', async () => {
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });

  await page.evaluate(async () => {
    const preload = (u) => new Promise((r) => { const im = new Image(); im.onload = im.onerror = () => r(); im.src = u; });
    for (const k of ['veo_hero_01_idle', 'veo_hero_01_attack', 'veo_hero_01_hit']) {
      if (HD_AVATAR_ART[k]) await preload(HD_AVATAR_ART[k]);
    }
    if (HD_BG_ART.bg_tier_14) await preload(HD_BG_ART.bg_tier_14);
    const b = document.getElementById('landingPlayBtn') || document.querySelector('.landing-play-btn');
    if (b && b.offsetParent !== null) b.click();
  });
  await sleep(300);

  async function launchAndSetup(bossHpScale) {
    await page.evaluate((sc) => {
      const stageCount = BattleSystem.getStageCountForTier(14);
      const boss = BattleSystem.generateSingleRungRival(14, stageCount - 1, { forcedElement: 'ELECTRIC' });
      boss.maxHp = Math.round(boss.maxHp * sc);
      const w = craftWeapon('poolnoodle', 'teslacoil', 'inferno');
      w.uid = 'cutchk'; w.wins = 3;
      BattleSystem.startBattle(w, boss, () => {}, {
        playerAvatarConfig: { heroId: 'hero_01', skinId: null, aura: null },
        braceStock: 3, parryStock: 3, counterStock: 2, wagerAmount: 0
      });
    }, bossHpScale);
  }

  async function waitReady() {
    for (let i = 0; i < 120; i++) {
      const st = await page.evaluate(() => BattleSystem.debugGetMinigameState());
      if (st && st.phase === 'READY_STRIKE') return true;
      await sleep(40);
    }
    return false;
  }

  async function fireGoldCrit() {
    await page.evaluate(() => new Promise((resolve) => {
      function step() {
        const st = BattleSystem.debugGetMinigameState();
        if (!st || st.phase !== 'READY_STRIKE') return resolve();
        const dist = Math.abs((st.markerPos ?? 0.5) - (st.zoneCenter ?? 0.5));
        if (dist <= (st.goldWidth || 0.07) * 0.35) {
          BattleSystem.triggerStrike();
          return resolve();
        }
        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }));
  }

  // 1. Capture Gold Crit Cut-In on grounded stage
  await launchAndSetup(1.0);
  await waitReady();
  await fireGoldCrit();
  await sleep(280);
  await page.screenshot({ path: path.join(SCRATCH, '1_crit.png') });

  // 2. Capture Mutation Blast Cut-In (DRAGON SCORCH)
  await launchAndSetup(1.0);
  await waitReady();
  await page.evaluate(() => BattleSystem.triggerMutation());
  await sleep(340);
  await page.screenshot({ path: path.join(SCRATCH, '2_mut.png') });

  // 3. Capture Hyper K.O. Cut-In (low HP boss finished by Gold Crit)
  await launchAndSetup(0.18);
  await waitReady();
  await fireGoldCrit();
  for (let i = 0; i < 60; i++) {
    const st = await page.evaluate(() => BattleSystem.debugGetMinigameState());
    if (st && st.hyperKoActive) break;
    await sleep(30);
  }
  await sleep(280);
  await page.screenshot({ path: path.join(SCRATCH, '3_hyperko.png') });

  await ctx.close();
  await browser.close();
  server.close();

  execFileSync('ffmpeg', [
    '-y',
    '-i', path.join(SCRATCH, '1_crit.png'),
    '-i', path.join(SCRATCH, '2_mut.png'),
    '-i', path.join(SCRATCH, '3_hyperko.png'),
    '-filter_complex', '[0:v]scale=390:844[a];[1:v]scale=390:844[b];[2:v]scale=390:844[c];[a][b][c]hstack=inputs=3',
    OUT_SHEET
  ], { stdio: 'ignore' });
  console.log('Saved cutin check:', OUT_SHEET);
});
