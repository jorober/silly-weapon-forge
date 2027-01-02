import http from 'http';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(process.cwd(), 'playtest', 'node_modules', 'playwright'));

const DIST = path.join(process.cwd(), 'dist');
const SCRATCH = path.join(process.cwd(), 'scratch', 'grounded_check');
const OUT_SHEET = 'C:/Users/Josh/.gemini/antigravity/brain/b44d0bcb-755c-4aa8-93d3-a92d5c4eac21/sparks_grounded_stage_check_v1.png';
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

  async function capture(vp, tag, openParry) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2 });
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
    await page.evaluate(() => {
      const stageCount = BattleSystem.getStageCountForTier(14);
      const boss = BattleSystem.generateSingleRungRival(14, stageCount - 1, { forcedElement: 'ELECTRIC' });
      const w = craftWeapon('poolnoodle', 'teslacoil', 'inferno');
      w.uid = 'chk1'; w.wins = 3;
      BattleSystem.startBattle(w, boss, () => {}, {
        playerAvatarConfig: { heroId: 'hero_01', skinId: null, aura: null },
        braceStock: 3, parryStock: 3, counterStock: 2, wagerAmount: 0
      });
    });
    // Wait until READY_STRIKE
    for (let i = 0; i < 80; i++) {
      const st = await page.evaluate(() => BattleSystem.debugGetMinigameState());
      if (st && st.phase === 'READY_STRIKE') break;
      await sleep(50);
    }
    await sleep(250);
    const p1 = path.join(SCRATCH, `${tag}.png`);
    await page.screenshot({ path: p1 });

    if (openParry) {
      // Strike once then wait for RIVAL_QTE and press PARRY to verify translucent overlay + zero shift
      await page.evaluate(() => BattleSystem.triggerStrike());
      for (let i = 0; i < 120; i++) {
        const st = await page.evaluate(() => BattleSystem.debugGetMinigameState());
        if (st && st.phase === 'RIVAL_QTE') {
          await page.evaluate(() => BattleSystem.triggerQte('parry'));
          break;
        }
        await sleep(50);
      }
      for (let i = 0; i < 80; i++) {
        const st = await page.evaluate(() => BattleSystem.debugGetMinigameState());
        if (st && st.phase === 'PARRY_SWIPE') break;
        await sleep(50);
      }
      await sleep(200);
      await page.screenshot({ path: path.join(SCRATCH, `parry.png`) });
    }
    await ctx.close();
  }

  await capture({ width: 390, height: 844 }, 'tall_390', true);
  await capture({ width: 375, height: 667 }, 'se_375', false);
  await browser.close();
  server.close();

  execFileSync('ffmpeg', [
    '-y',
    '-i', path.join(SCRATCH, 'tall_390.png'),
    '-i', path.join(SCRATCH, 'parry.png'),
    '-i', path.join(SCRATCH, 'se_375.png'),
    '-filter_complex', '[0:v]scale=390:844[a];[1:v]scale=390:844[b];[2:v]scale=390:-1,pad=390:844:(ow-iw)/2:(oh-ih)/2:0x120d1d[c];[a][b][c]hstack=inputs=3',
    OUT_SHEET
  ], { stdio: 'ignore' });
  console.log('Saved grounded check:', OUT_SHEET);
});
