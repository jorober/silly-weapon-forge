import http from 'http';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(process.cwd(), 'playtest', 'node_modules', 'playwright'));

const DIST = path.join(process.cwd(), 'dist');
const SCRATCH = path.join(process.cwd(), 'scratch', 'vfx_ab_compare');
const OUT_SHEET = 'C:/Users/Josh/.gemini/antigravity/brain/b44d0bcb-755c-4aa8-93d3-a92d5c4eac21/vfx_original_vs_veo_compare_v1.png';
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
const SAMPLE_MUTS = ['fizzy', 'slime', 'frost', 'inferno'];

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

    for (let i = 0; i < SAMPLE_MUTS.length; i++) {
      const mId = SAMPLE_MUTS[i];
      await page.evaluate(({ m, lbl }) => {
        const t = document.getElementById('__abLbl');
        if (t) t.textContent = lbl;
        const stageCount = BattleSystem.getStageCountForTier(14);
        const boss = BattleSystem.generateSingleRungRival(14, stageCount - 1, { forcedElement: 'ELECTRIC' });
        boss.maxHp = 999999;
        const w = craftWeapon('poolnoodle', 'teslacoil', m);
        w.uid = 'ab_' + m; w.wins = 0;
        BattleSystem.startBattle(w, boss, () => {}, {
          playerAvatarConfig: { heroId: 'hero_01', skinId: null, aura: null },
          braceStock: 3, parryStock: 3, counterStock: 2, wagerAmount: 0
        });
      }, { m: mId, lbl: (disableVeoVfx ? 'ORIGINAL HD VFX: ' : 'VEO VIDEO VFX: ') + mId.toUpperCase() });
      for (let k = 0; k < 100; k++) {
        const st = await page.evaluate(() => BattleSystem.debugGetMinigameState());
        if (st && st.phase === 'READY_STRIKE') break;
        await sleep(30);
      }
      await sleep(180);
      await page.evaluate(() => BattleSystem.triggerMutation());
      await sleep(640);
      await page.screenshot({ path: path.join(SCRATCH, `${prefix}_${i}.png`) });
      await sleep(200);
    }
    await ctx.close();
  }

  await shootSet(true, 'orig');
  await shootSet(false, 'veo');
  await browser.close();
  server.close();

  const args = ['-y'];
  for (let i = 0; i < 4; i++) args.push('-i', path.join(SCRATCH, `orig_${i}.png`));
  for (let i = 0; i < 4; i++) args.push('-i', path.join(SCRATCH, `veo_${i}.png`));
  args.push(
    '-filter_complex',
    '[0:v]scale=320:692[a0];[1:v]scale=320:692[a1];[2:v]scale=320:692[a2];[3:v]scale=320:692[a3];' +
    '[4:v]scale=320:692[b0];[5:v]scale=320:692[b1];[6:v]scale=320:692[b2];[7:v]scale=320:692[b3];' +
    '[a0][a1][a2][a3]hstack=inputs=4[top];[b0][b1][b2][b3]hstack=inputs=4[bot];[top][bot]vstack=inputs=2',
    OUT_SHEET
  );
  execFileSync('ffmpeg', args, { stdio: 'ignore' });
  console.log('Saved A/B compare:', OUT_SHEET);
});
