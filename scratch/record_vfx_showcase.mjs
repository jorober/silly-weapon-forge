import http from 'http';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(process.cwd(), 'playtest', 'node_modules', 'playwright'));

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const SCRATCH = path.join(ROOT, 'scratch', 'vfx_showcase');
const OUT_MP4 = path.join(ROOT, 'playtest', 'vfx_showcase_all_motions_mutations.mp4');
const ARTIFACT_DIR = 'C:/Users/Josh/.gemini/antigravity/brain/b44d0bcb-755c-4aa8-93d3-a92d5c4eac21';
const ARTIFACT_MP4 = path.join(ARTIFACT_DIR, 'vfx_showcase_all_motions_mutations.mp4');
const ARTIFACT_SHEET_MOTIONS = path.join(ARTIFACT_DIR, 'vfx_live_motions_5_v1.png');
const ARTIFACT_SHEET_MUTS = path.join(ARTIFACT_DIR, 'vfx_live_mutations_8_v1.png');

fs.rmSync(SCRATCH, { recursive: true, force: true });
fs.mkdirSync(SCRATCH, { recursive: true });
fs.mkdirSync(path.dirname(OUT_MP4), { recursive: true });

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
  { id: 'swing', label: 'MOTION 1/5: SWING (Slash + Veo Impact)', wpn: ['poolnoodle', 'teslacoil'] },
  { id: 'beam',  label: 'MOTION 2/5: BEAM (Beam + Veo Impact)',   wpn: ['freezegun', 'slushie'] },
  { id: 'shoot', label: 'MOTION 3/5: SHOOT (Proj + Veo Impact)',  wpn: ['hotglugun', 'popcorn'] },
  { id: 'spin',  label: 'MOTION 4/5: SPIN (Whirl + Veo Impact)',  wpn: ['leafblower', 'pizza'] },
  { id: 'drop',  label: 'MOTION 5/5: DROP (Anvil + Veo Impact)',  wpn: ['anvil', 'trampoline'] }
];

const MUTS = [
  { id: 'fizzy',   label: 'MUTATION 1/8: FIZZY (Foam Burst)' },
  { id: 'slime',   label: 'MUTATION 2/8: SLIME (Goo Trap)' },
  { id: 'frost',   label: 'MUTATION 3/8: FROST (Deep Freeze)' },
  { id: 'inferno', label: 'MUTATION 4/8: INFERNO (Dragon Scorch)' },
  { id: 'disco',   label: 'MUTATION 5/8: DISCO (Boogie Fever)' },
  { id: 'volt',    label: 'MUTATION 6/8: VOLT (Chain Shock)' },
  { id: 'void',    label: 'MUTATION 7/8: VOID (Null Shield)' },
  { id: 'cosmic',  label: 'MUTATION 8/8: COSMIC (Supernova)' }
];

server.listen(0, '127.0.0.1', async () => {
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    recordVideo: { dir: SCRATCH, size: { width: 390, height: 844 } }
  });
  const page = await ctx.newPage();
  const recStartMs = Date.now();
  await page.goto(url, { waitUntil: 'networkidle' });

  // Preload ALL Veo VFX + Sparks strips + BG so every single effect renders on frame 1!
  await page.evaluate(async () => {
    const preload = (u) => new Promise((r) => { const im = new Image(); im.onload = im.onerror = () => r(); im.src = u; });
    const urls = [];
    if (typeof HD_AVATAR_ART !== 'undefined') {
      for (const k of ['veo_hero_01_idle', 'veo_hero_01_attack', 'veo_hero_01_hit']) {
        if (HD_AVATAR_ART[k]) urls.push(HD_AVATAR_ART[k]);
      }
    }
    if (typeof HD_VFX_ART !== 'undefined') {
      Object.values(HD_VFX_ART).forEach((u) => urls.push(u));
    }
    if (typeof HD_BG_ART !== 'undefined' && HD_BG_ART.bg_tier_14) urls.push(HD_BG_ART.bg_tier_14);
    await Promise.all(urls.map(preload));
    const b = document.getElementById('landingPlayBtn') || document.querySelector('.landing-play-btn');
    if (b && b.offsetParent !== null) b.click();

    // Inject crisp floating showcase label banner (capture-only, non-intrusive)
    const tag = document.createElement('div');
    tag.id = '__vfxShowcaseTag';
    tag.style.cssText = 'position:fixed;top:156px;left:50%;transform:translateX(-50%);z-index:99999;background:rgba(18,13,29,0.92);color:#ffd447;border:2px solid #ffd447;border-radius:999px;padding:5px 14px;font:900 12px/1.1 "SwfBody","Trebuchet MS",sans-serif;letter-spacing:0.4px;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.5);pointer-events:none;';
    document.body.appendChild(tag);
  });
  await sleep(300);

  const trimStartSec = (Date.now() - recStartMs) / 1000;

  async function startCleanShowcaseDuel(motionId, mutId, wpnPair, labelText) {
    await page.evaluate(({ mId, mut, pair, lbl }) => {
      const tag = document.getElementById('__vfxShowcaseTag');
      if (tag) tag.textContent = lbl;
      const stageCount = BattleSystem.getStageCountForTier(14);
      const boss = BattleSystem.generateSingleRungRival(14, stageCount - 1, { forcedElement: 'ELECTRIC' });
      boss.maxHp = 999999;
      boss.taunt = '';
      // Pick valid pair fallback if an item id doesn't exist
      const a = getItem(pair[0]) ? pair[0] : 'poolnoodle';
      const b = getItem(pair[1]) ? pair[1] : 'teslacoil';
      const w = craftWeapon(a, b, mut || null);
      w.uid = 'vfx_show_' + mId + '_' + (mut || 'none');
      w.motion = mId;
      w.wins = 0; // no extra streak clutter
      BattleSystem.startBattle(w, boss, () => {}, {
        playerAvatarConfig: { heroId: 'hero_01', skinId: null, aura: null },
        braceStock: 3, parryStock: 3, counterStock: 2, wagerAmount: 0
      });
    }, { mId: motionId, mut: mutId, pair: wpnPair, lbl: labelText });

    // Wait for READY_STRIKE (keep rival gauge from firing)
    for (let i = 0; i < 100; i++) {
      const st = await page.evaluate(() => BattleSystem.debugGetMinigameState());
      if (st && st.phase === 'READY_STRIKE') break;
      await sleep(30);
    }
    await sleep(220);
  }

  // 1. Record all 5 weapon motions (in-flight + Veo impact!)
  for (let i = 0; i < MOTIONS.length; i++) {
    const m = MOTIONS[i];
    await startCleanShowcaseDuel(m.id, null, m.wpn, m.label);
    // Trigger clean GOOD strike (no crit cut-in hiding the weapon VFX!)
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
    // Capture TWO frames per motion: mid-flight (260ms) AND impact burst (470ms)
    await sleep(260);
    await page.screenshot({ path: path.join(SCRATCH, `m_${i}_fly.png`) });
    await sleep(210);
    await page.screenshot({ path: path.join(SCRATCH, `m_${i}_hit.png`) });
    await sleep(700);
  }

  // 2. Record all 8 Mutation Blasts (Veo 6-frame strips!)
  for (let i = 0; i < MUTS.length; i++) {
    const mu = MUTS[i];
    await startCleanShowcaseDuel('swing', mu.id, ['poolnoodle', 'teslacoil'], mu.label);
    await page.evaluate(() => BattleSystem.triggerMutation());
    // Impact hits at 500ms on PLAYER_MUT_ANIM; capture right at peak of 6-frame Veo blast (~650ms)
    await sleep(660);
    await page.screenshot({ path: path.join(SCRATCH, `mut_${i}.png`) });
    await sleep(750);
  }

  await sleep(400);
  const videoPath = await page.video().path();
  await ctx.close();
  await browser.close();
  server.close();

  // Encode silky-smooth H.264 MP4
  execFileSync('ffmpeg', [
    '-y',
    '-ss', Math.max(0, trimStartSec - 0.1).toFixed(2),
    '-i', videoPath,
    '-c:v', 'libx264',
    '-preset', 'slow',
    '-crf', '17',
    '-r', '30',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    OUT_MP4
  ], { stdio: 'ignore' });
  fs.copyFileSync(OUT_MP4, ARTIFACT_MP4);

  // Build 5x2 Motions Contact Sheet (Top row = Mid-Flight, Bottom row = Peak Veo Impact!)
  const mInputs = [];
  for (let i = 0; i < 5; i++) mInputs.push('-i', path.join(SCRATCH, `m_${i}_fly.png`));
  for (let i = 0; i < 5; i++) mInputs.push('-i', path.join(SCRATCH, `m_${i}_hit.png`));
  execFileSync('ffmpeg', [
    '-y',
    ...mInputs,
    '-filter_complex',
    '[0:v]scale=320:692[a0];[1:v]scale=320:692[a1];[2:v]scale=320:692[a2];[3:v]scale=320:692[a3];[4:v]scale=320:692[a4];' +
    '[5:v]scale=320:692[b0];[6:v]scale=320:692[b1];[7:v]scale=320:692[b2];[8:v]scale=320:692[b3];[9:v]scale=320:692[b4];' +
    '[a0][a1][a2][a3][a4]hstack=inputs=5[top];[b0][b1][b2][b3][b4]hstack=inputs=5[bot];[top][bot]vstack=inputs=2',
    ARTIFACT_SHEET_MOTIONS
  ], { stdio: 'ignore' });

  // Build 4x2 Mutations Contact Sheet (All 8 Veo Mutation Blasts live in arena!)
  const muInputs = [];
  for (let i = 0; i < 8; i++) muInputs.push('-i', path.join(SCRATCH, `mut_${i}.png`));
  execFileSync('ffmpeg', [
    '-y',
    ...muInputs,
    '-filter_complex',
    '[0:v]scale=320:692[a0];[1:v]scale=320:692[a1];[2:v]scale=320:692[a2];[3:v]scale=320:692[a3];' +
    '[4:v]scale=320:692[b0];[5:v]scale=320:692[b1];[6:v]scale=320:692[b2];[7:v]scale=320:692[b3];' +
    '[a0][a1][a2][a3]hstack=inputs=4[top];[b0][b1][b2][b3]hstack=inputs=4[bot];[top][bot]vstack=inputs=2',
    ARTIFACT_SHEET_MUTS
  ], { stdio: 'ignore' });

  const szMB = (fs.statSync(OUT_MP4).size / (1024 * 1024)).toFixed(2);
  console.log('Done! MP4:', OUT_MP4, szMB + 'MB');
  console.log('Motions sheet:', ARTIFACT_SHEET_MOTIONS);
  console.log('Mutations sheet:', ARTIFACT_SHEET_MUTS);
});
