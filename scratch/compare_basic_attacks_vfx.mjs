import http from 'http';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(process.cwd(), 'playtest', 'node_modules', 'playwright'));

const DIST = path.join(process.cwd(), 'dist');
const SCRATCH = path.join(process.cwd(), 'scratch', 'vfx_basic_ab');
const OUT_SHEET = 'C:/Users/Josh/.gemini/antigravity/brain/b44d0bcb-755c-4aa8-93d3-a92d5c4eac21/vfx_basic_attacks_compare_v1.png';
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
const MOTIONS = [
  { id: 'swing', pair: ['poolnoodle', 'teslacoil'] },
  { id: 'beam',  pair: ['freezegun', 'slushie'] },
  { id: 'shoot', pair: ['hotglugun', 'popcorn'] },
  { id: 'spin',  pair: ['leafblower', 'pizza'] },
  { id: 'drop',  pair: ['anvil', 'trampoline'] }
];

server.listen(0, '127.0.0.1', async () => {
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await chromium.launch({ headless: true });

  async function shootSet(disableVeoVfx, prefix) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(async (noVeo) => {
      if (noVeo && typeof HD_VFX_ART !== 'undefined') {
        Object.keys(HD_VFX_ART).forEach((k) => { if (k.startsWith('vfx_anim_')) delete HD_VFX_ART[k]; });
      }
      const preload = (u) => new Promise((r) => { const im = new Image(); im.onload = im.onerror = () => r(); im.src = u; });
      const urls = [];
      ['veo_hero_01_idle', 'veo_hero_01_attack', 'veo_hero_01_hit'].forEach((k) => { if (HD_AVATAR_ART[k]) urls.push(HD_AVATAR_ART[k]); });
      if (typeof HD_VFX_ART !== 'undefined') Object.values(HD_VFX_ART).forEach((u) => urls.push(u));
      if (HD_BG_ART.bg_tier_14) urls.push(HD_BG_ART.bg_tier_14);
      await Promise.all(urls.map(preload));
      const b = document.getElementById('landingPlayBtn') || document.querySelector('.landing-play-btn');
      if (b && b.offsetParent !== null) b.click();
      const tag = document.createElement('div');
      tag.id = '__abLbl';
      tag.style.cssText = 'position:fixed;top:156px;left:50%;transform:translateX(-50%);z-index:99999;background:rgba(18,13,29,0.94);color:#ffd447;border:2px solid #ffd447;border-radius:999px;padding:4px 12px;font:900 11px/1.1 "SwfBody",sans-serif;white-space:nowrap;';
      document.body.appendChild(tag);
    }, disableVeoVfx);
    await sleep(250);

    for (let i = 0; i < MOTIONS.length; i++) {
      const m = MOTIONS[i];
      await page.evaluate(({ mId, pair, lbl }) => {
        const t = document.getElementById('__abLbl');
        if (t) t.textContent = lbl;
        const stageCount = BattleSystem.getStageCountForTier(14);
        const boss = BattleSystem.generateSingleRungRival(14, stageCount - 1, { forcedElement: 'ELECTRIC' });
        boss.maxHp = 999999;
        boss.taunt = '';
        const a = getItem(pair[0]) ? pair[0] : 'poolnoodle';
        const b = getItem(pair[1]) ? pair[1] : 'teslacoil';
        const w = craftWeapon(a, b, null);
        w.uid = 'ab_m_' + mId; w.motion = mId; w.wins = 0;
        BattleSystem.startBattle(w, boss, () => {}, {
          playerAvatarConfig: { heroId: 'hero_01', skinId: null, aura: null },
          braceStock: 3, parryStock: 3, counterStock: 2, wagerAmount: 0
        });
      }, { mId: m.id, pair: m.pair, lbl: (disableVeoVfx ? 'ORIGINAL HD: ' : 'VEO VFX: ') + m.id.toUpperCase() });

      for (let k = 0; k < 100; k++) {
        const st = await page.evaluate(() => BattleSystem.debugGetMinigameState());
        if (st && st.phase === 'READY_STRIKE') break;
        await sleep(30);
      }
      await sleep(160);
      // Fire clean GOOD hit (no cut-in banner blocking the impact!) and pause right at impact peak!
      await page.evaluate(() => new Promise((resolve) => {
        const t0 = performance.now();
        function step() {
          const st = BattleSystem.debugGetMinigameState();
          if (!st || st.phase !== 'READY_STRIKE') return resolve();
          const dist = Math.abs((st.markerPos ?? 0.5) - (st.zoneCenter ?? 0.5));
          const gHalf = (st.goldWidth || 0.07) * 0.5;
          const grHalf = (st.greenWidth || 0.25) * 0.5;
          if ((dist > gHalf * 1.3 && dist <= grHalf * 0.85) || (performance.now() - t0) > 2000) {
            BattleSystem.triggerStrike();
            return resolve();
          }
          requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }));
      // Wait for rivalHp to drop (exact impact frame!), then wait 95ms so the VFX burst is right at peak frame 2-3!
      for (let k = 0; k < 80; k++) {
        const st = await page.evaluate(() => BattleSystem.debugGetMinigameState());
        if (st && st.rivalHp < 999999) break;
        await sleep(15);
      }
      await sleep(95);
      await page.screenshot({ path: path.join(SCRATCH, `${prefix}_${i}.png`) });
      await sleep(150);
    }
    await ctx.close();
  }

  await shootSet(true, 'orig');
  await shootSet(false, 'veo');
  await browser.close();
  server.close();

  const args = ['-y'];
  for (let i = 0; i < 5; i++) args.push('-i', path.join(SCRATCH, `orig_${i}.png`));
  for (let i = 0; i < 5; i++) args.push('-i', path.join(SCRATCH, `veo_${i}.png`));
  args.push(
    '-filter_complex',
    '[0:v]scale=320:692[a0];[1:v]scale=320:692[a1];[2:v]scale=320:692[a2];[3:v]scale=320:692[a3];[4:v]scale=320:692[a4];' +
    '[5:v]scale=320:692[b0];[6:v]scale=320:692[b1];[7:v]scale=320:692[b2];[8:v]scale=320:692[b3];[9:v]scale=320:692[b4];' +
    '[a0][a1][a2][a3][a4]hstack=inputs=5[top];[b0][b1][b2][b3][b4]hstack=inputs=5[bot];[top][bot]vstack=inputs=2',
    OUT_SHEET
  );
  execFileSync('ffmpeg', args, { stdio: 'ignore' });
  console.log('Saved basic attack A/B compare:', OUT_SHEET);
});
