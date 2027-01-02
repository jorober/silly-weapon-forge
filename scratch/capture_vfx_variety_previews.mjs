#!/usr/bin/env node
// Captures live grounded battle-stage PNG contact sheets showing all 45 new HD VFX + 6 newly wired sprites!
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(process.cwd(), 'playtest', 'node_modules', 'playwright'));

const DIST = path.join(process.cwd(), 'dist');
const ARTIFACT_DIR = 'C:/Users/Josh/.gemini/antigravity/brain/8e332cff-d670-4d52-80cc-9da781da52bb';
fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
  '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json'
};

const server = http.createServer((req, res) => {
  const rel = ((req.url || '/').split('?')[0] === '/') ? 'index.html' : (req.url || '/').split('?')[0].replace(/^\/+/, '');
  const full = path.join(DIST, rel);
  if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
  fs.createReadStream(full).pipe(res);
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ELEMENT_PAIRS = {
  FIRE:     { pair: ['toaster', 'hotsauce'], tier: 8,  rivalEl: 'METAL' },
  WATER:    { pair: ['waterballoon', 'sponge'], tier: 5, rivalEl: 'FIRE' },
  ELECTRIC: { pair: ['teslacoil', 'battery'], tier: 14, rivalEl: 'WATER' },
  METAL:    { pair: ['anvil', 'trashlid'], tier: 11, rivalEl: 'WOOD' },
  WOOD:     { pair: ['bat', 'boomerang'], tier: 6, rivalEl: 'ELECTRIC' },
  NEUTRAL:  { pair: ['plunger', 'chicken'], tier: 3, rivalEl: 'NEUTRAL' },
  ASTRAL:   { pair: ['discoball', 'meteorchunk'], tier: 19, rivalEl: 'CHAOS' },
  CHAOS:    { pair: ['blackholejar', 'cloningjar'], tier: 20, rivalEl: 'ASTRAL' }
};

async function startFixtureBattle(page, { pair, tier, element, motion, rivalEl }) {
  await page.evaluate(({ pair, tier, element, motion, rivalEl }) => {
    const stageCount = BattleSystem.getStageCountForTier(tier);
    const boss = BattleSystem.generateSingleRungRival(tier, stageCount - 1, { forcedElement: rivalEl || 'NEUTRAL' });
    boss.maxHp = 999999;
    boss.taunt = '';
    if (boss.weapon) boss.weapon.speed = 15;
    const a = getItem(pair[0]) ? pair[0] : 'bat';
    const b = getItem(pair[1]) ? pair[1] : 'pen';
    const w = craftWeapon(a, b, null);
    w.uid = 'prev_' + element + '_' + motion;
    w.battleType = element;
    w.motion = motion;
    w.speed = 95;
    w.wins = 0;
    BattleSystem.startBattle(w, boss, () => {}, {
      playerAvatarConfig: { heroId: 'hero_01', skinId: null, aura: null },
      braceStock: 3, parryStock: 3, counterStock: 2, wagerAmount: 0
    });
  }, { pair, tier, element, motion, rivalEl });

  for (let k = 0; k < 100; k++) {
    const st = await page.evaluate(() => BattleSystem.debugGetMinigameState());
    if (st && st.phase === 'READY_STRIKE') break;
    await sleep(25);
  }
  await sleep(80);
}

async function grabCanvasDataUrl(page) {
  return page.evaluate(() => {
    const c = document.getElementById('battleCanvas');
    return c ? c.toDataURL('image/png') : '';
  });
}

async function fireStrikeAndCapture(page, { mode, waitAfterTriggerMs, waitAfterImpactMs }) {
  await page.evaluate((m) => new Promise((resolve) => {
    const t0 = performance.now();
    function step() {
      const st = BattleSystem.debugGetMinigameState();
      if (!st || st.phase !== 'READY_STRIKE') return resolve();
      const dist = Math.abs((st.markerPos ?? 0.5) - (st.zoneCenter ?? 0.5));
      const gHalf = (st.goldWidth || 0.07) * 0.5;
      const grHalf = (st.greenWidth || 0.25) * 0.5;
      const wantCrit = m === 'crit';
      const hit = wantCrit ? (dist <= gHalf * 0.72) : (dist > gHalf * 1.25 && dist <= grHalf * 0.85);
      if (hit || (performance.now() - t0) > 1800) {
        BattleSystem.triggerStrike();
        return resolve();
      }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }), mode || 'good');

  if (waitAfterTriggerMs != null) {
    for (let k = 0; k < 40; k++) {
      const st = await page.evaluate(() => BattleSystem.debugGetMinigameState());
      if (st && st.phase === 'PLAYER_ANIM') break;
      await sleep(15);
    }
    await sleep(waitAfterTriggerMs);
    return grabCanvasDataUrl(page);
  }
  for (let k = 0; k < 80; k++) {
    const st = await page.evaluate(() => BattleSystem.debugGetMinigameState());
    if (st && st.rivalHp < 999999) break;
    await sleep(15);
  }
  await sleep(waitAfterImpactMs != null ? waitAfterImpactMs : 90);
  return grabCanvasDataUrl(page);
}

async function composeSheet(page, tiles, cols, rows, title, outPath) {
  const b64 = await page.evaluate(async ({ tiles, cols, rows, title }) => {
    const tileW = 360;
    const tileH = 340;
    const pad = 12;
    const headerH = 54;
    const totalW = pad + cols * (tileW + pad);
    const totalH = headerH + pad + rows * (tileH + pad);
    const c = document.createElement('canvas');
    c.width = totalW;
    c.height = totalH;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#120d1d';
    ctx.fillRect(0, 0, totalW, totalH);

    ctx.fillStyle = '#ffd447';
    ctx.font = '900 24px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, totalW / 2, headerH / 2 + 2);

    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = pad + col * (tileW + pad);
      const y = headerH + pad + row * (tileH + pad);

      ctx.fillStyle = '#1d1630';
      ctx.fillRect(x, y, tileW, tileH);

      if (t.dataUrl) {
        const img = new Image();
        img.src = t.dataUrl;
        await img.decode();
        // Crop full grounded battle stage (weapons + VFX + standing characters on stage floor!)
        const sy = Math.round(img.naturalHeight * 0.14);
        const sh = Math.round(img.naturalHeight * 0.84);
        const sx = 0;
        const sw = img.naturalWidth;
        const scale = Math.min(tileW / sw, (tileH - 30) / sh);
        const dw = sw * scale;
        const dh = sh * scale;
        const dx = x + (tileW - dw) * 0.5;
        const dy = y + 30 + ((tileH - 30) - dh) * 0.5;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y + 30, tileW, tileH - 30);
        ctx.clip();
        ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
        ctx.restore();
      }

      // Crisp top label bar
      ctx.fillStyle = t.accent || '#2b1e4a';
      ctx.fillRect(x, y, tileW, 30);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 13px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.label, x + tileW / 2, y + 15);

      ctx.strokeStyle = '#ffd447';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, tileW - 2, tileH - 2);
    }
    return c.toDataURL('image/png').slice('data:image/png;base64,'.length);
  }, { tiles, cols, rows, title });

  fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
  console.log('[SAVED]', outPath);
}

server.listen(0, '127.0.0.1', async () => {
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    const preload = (u) => new Promise((r) => { const im = new Image(); im.onload = im.onerror = () => r(); im.src = u; });
    const urls = [];
    if (typeof HD_VFX_ART !== 'undefined') Object.values(HD_VFX_ART).forEach((u) => urls.push(u));
    if (typeof HD_AVATAR_ART !== 'undefined') {
      ['veo_hero_01_idle', 'veo_hero_01_attack', 'veo_hero_01_hit'].forEach((k) => { if (HD_AVATAR_ART[k]) urls.push(HD_AVATAR_ART[k]); });
    }
    if (typeof HD_BG_ART !== 'undefined') {
      ['bg_tier_03', 'bg_tier_05', 'bg_tier_06', 'bg_tier_08', 'bg_tier_11', 'bg_tier_14', 'bg_tier_19', 'bg_tier_20'].forEach((k) => { if (HD_BG_ART[k]) urls.push(HD_BG_ART[k]); });
    }
    await Promise.all(urls.map(preload));
    const b = document.getElementById('landingPlayBtn') || document.querySelector('.landing-play-btn');
    if (b && b.offsetParent !== null) b.click();
  });
  await sleep(250);

  const EL_ACCENTS = {
    FIRE: '#a62c17', WATER: '#116d82', ELECTRIC: '#55329e', METAL: '#995414',
    WOOD: '#2d6b13', NEUTRAL: '#704f2a', ASTRAL: '#8f6f09', CHAOS: '#9c1456'
  };

  // 1 & 2: All 8 Elements x 4 Move Impacts on Live Grounded Stage!
  async function captureElementSheet(elList, title, outFile, rowsOverride) {
    const tiles = [];
    for (const el of elList) {
      const cfg = ELEMENT_PAIRS[el];
      await startFixtureBattle(page, { pair: cfg.pair, tier: cfg.tier, element: el, motion: 'swing', rivalEl: cfg.rivalEl });
      const keys = await page.evaluate((e) => (BattleSystem.ELEMENT_HIT_VFX && BattleSystem.ELEMENT_HIT_VFX[e]) || [], el);
      for (let m = 0; m < 4; m++) {
        const vk = keys[m];
        await page.evaluate(({ k }) => {
          BattleSystem.debugSpawnVfx(k, 'rival', { scale: 1.24, dur: 0.70 });
        }, { k: vk });
        await sleep(165); // peak pop scale!
        const dataUrl = await grabCanvasDataUrl(page);
        tiles.push({ label: `${el} #${m + 1}: ${vk.replace('vfx_', '')}`, accent: EL_ACCENTS[el], dataUrl });
        await sleep(620); // let previous VFX clear completely
      }
    }
    await composeSheet(page, tiles, 4, rowsOverride || 4, title, path.join(ARTIFACT_DIR, outFile));
  }

  await captureElementSheet(['FIRE', 'WATER', 'ELECTRIC', 'METAL'], 'LIVE GROUNDED STAGE — CORE ELEMENTS (4 MOVES EACH)', 'vfx_preview_elements_core.png');
  await captureElementSheet(['WOOD', 'NEUTRAL', 'ASTRAL', 'CHAOS'], 'LIVE GROUNDED STAGE — WOOD, NEUTRAL & APEX ELEMENTS (4 MOVES EACH)', 'vfx_preview_elements_apex.png');
  await captureElementSheet(['FIRE', 'WATER', 'NEUTRAL'], 'UPDATED LIVE STAGE — FIRE, WATER & NEUTRAL (4 MOVES EACH)', 'vfx_preview_replacements_v2.png', 3);

  if (process.argv.includes('--elements-only')) {
    if (pageErrors.length) { console.error('PAGE ERRORS:', pageErrors); process.exitCode = 1; }
    else console.log('ZERO PAGE ERRORS! Updated element sheets captured cleanly.');
    await ctx.close(); await browser.close(); server.close();
    return;
  }

  // 3: All 5 Motions (Element Slashes, Beams, Apex Proj, 5 Drops, Spin Whirl) + Apex Crits + QTE Defense!
  const motionTiles = [];

  // Row 1: 5 Element Slashes (live swing animations!)
  const slashCases = [
    { el: 'FIRE', label: 'SLASH: FIRE', pair: ['toaster', 'hotsauce'], tier: 8 },
    { el: 'WATER', label: 'SLASH: WATER', pair: ['waterballoon', 'sponge'], tier: 5 },
    { el: 'ELECTRIC', label: 'SLASH: ELECTRIC', pair: ['teslacoil', 'battery'], tier: 14 },
    { el: 'ASTRAL', label: 'SLASH: ASTRAL', pair: ['discoball', 'meteorchunk'], tier: 19 },
    { el: 'CHAOS', label: 'SLASH: CHAOS (X-CRIT)', pair: ['blackholejar', 'cloningjar'], tier: 20, crit: true }
  ];
  for (const sc of slashCases) {
    await startFixtureBattle(page, { pair: sc.pair, tier: sc.tier, element: sc.el, motion: 'swing', rivalEl: 'NEUTRAL' });
    const dataUrl = await fireStrikeAndCapture(page, { mode: sc.crit ? 'crit' : 'good', waitAfterTriggerMs: 315 });
    motionTiles.push({ label: sc.label, accent: EL_ACCENTS[sc.el], dataUrl });
  }

  // Row 2: 3 New Beams + 2 New Apex Projectiles (live animations!)
  const beamProjCases = [
    { el: 'FIRE', motion: 'beam', label: 'BEAM: FIRE', pair: ['toaster', 'hotsauce'], tier: 8, wait: 310 },
    { el: 'ASTRAL', motion: 'beam', label: 'BEAM: ASTRAL', pair: ['discoball', 'meteorchunk'], tier: 19, wait: 310 },
    { el: 'CHAOS', motion: 'beam', label: 'BEAM: CHAOS', pair: ['blackholejar', 'cloningjar'], tier: 20, wait: 310 },
    { el: 'ASTRAL', motion: 'shoot', label: 'PROJ: ASTRAL', pair: ['discoball', 'meteorchunk'], tier: 19, wait: 285 },
    { el: 'CHAOS', motion: 'shoot', label: 'PROJ: CHAOS', pair: ['blackholejar', 'cloningjar'], tier: 20, wait: 285 }
  ];
  for (const bp of beamProjCases) {
    await startFixtureBattle(page, { pair: bp.pair, tier: bp.tier, element: bp.el, motion: bp.motion, rivalEl: 'NEUTRAL' });
    const dataUrl = await fireStrikeAndCapture(page, { mode: 'good', waitAfterTriggerMs: bp.wait });
    motionTiles.push({ label: bp.label, accent: EL_ACCENTS[bp.el], dataUrl });
  }

  // Row 3: 5 Distinct Drop Objects (live falling drop animations!)
  const dropCases = [
    { el: 'FIRE', label: 'DROP: BOMB (WIRED!)', pair: ['firework', 'toaster'], tier: 8 },
    { el: 'ASTRAL', label: 'DROP: METEOR', pair: ['meteorchunk', 'portalring'], tier: 19 },
    { el: 'WATER', label: 'DROP: RUBBER DUCK', pair: ['waterballoon', 'chicken'], tier: 5 },
    { el: 'NEUTRAL', label: 'DROP: GRAND PIANO', pair: ['cushion', 'rollingpin'], tier: 6, forceName: 'Grand Piano Dropper' },
    { el: 'ELECTRIC', label: 'DROP: LIGHTNING (WIRED!)', pair: ['teslacoil', 'battery'], tier: 14 }
  ];
  for (const dc of dropCases) {
    await page.evaluate(({ pair, tier, element, forceName }) => {
      const stageCount = BattleSystem.getStageCountForTier(tier);
      const boss = BattleSystem.generateSingleRungRival(tier, stageCount - 1, { forcedElement: 'NEUTRAL' });
      boss.maxHp = 999999; boss.taunt = '';
      if (boss.weapon) boss.weapon.speed = 15;
      const a = getItem(pair[0]) ? pair[0] : 'bat';
      const b = getItem(pair[1]) ? pair[1] : 'pen';
      const w = craftWeapon(a, b, null);
      w.uid = 'drop_' + element; w.battleType = element; w.motion = 'drop'; w.speed = 95; w.wins = 0;
      if (forceName) w.name = forceName;
      BattleSystem.startBattle(w, boss, () => {}, {
        playerAvatarConfig: { heroId: 'hero_01', skinId: null, aura: null },
        braceStock: 3, parryStock: 3, counterStock: 2, wagerAmount: 0
      });
    }, { pair: dc.pair, tier: dc.tier, element: dc.el, forceName: dc.forceName || '' });
    for (let k = 0; k < 100; k++) {
      const st = await page.evaluate(() => BattleSystem.debugGetMinigameState());
      if (st && st.phase === 'READY_STRIKE') break;
      await sleep(25);
    }
    await sleep(80);
    const dataUrl = await fireStrikeAndCapture(page, { mode: 'good', waitAfterTriggerMs: 315 });
    motionTiles.push({ label: dc.label, accent: EL_ACCENTS[dc.el], dataUrl });
  }

  // Row 4: Spin Whirl + Apex Crits + QTE Parry Clang + Godlike Counter Flash!
  // 4.1 Spin Whirl (live spin attack!)
  await startFixtureBattle(page, { pair: ['leafblower', 'discoball'], tier: 11, element: 'WOOD', motion: 'spin', rivalEl: 'ELECTRIC' });
  const spinUrl = await fireStrikeAndCapture(page, { mode: 'good', waitAfterTriggerMs: 285 });
  motionTiles.push({ label: 'SPIN: WIND WHIRL', accent: EL_ACCENTS.WOOD, dataUrl: spinUrl });

  // 4.2 Astral Crit
  await startFixtureBattle(page, { pair: ['discoball', 'meteorchunk'], tier: 19, element: 'ASTRAL', motion: 'swing', rivalEl: 'CHAOS' });
  await page.evaluate(() => BattleSystem.debugSpawnVfx('vfx_crit_astral', 'rival', { scale: 1.38, dur: 0.70 }));
  await sleep(165);
  motionTiles.push({ label: 'CRIT: ASTRAL NOVA', accent: EL_ACCENTS.ASTRAL, dataUrl: await grabCanvasDataUrl(page) });

  // 4.3 Chaos Crit
  await startFixtureBattle(page, { pair: ['blackholejar', 'cloningjar'], tier: 20, element: 'CHAOS', motion: 'swing', rivalEl: 'ASTRAL' });
  await page.evaluate(() => BattleSystem.debugSpawnVfx('vfx_crit_chaos', 'rival', { scale: 1.38, dur: 0.70 }));
  await sleep(165);
  motionTiles.push({ label: 'CRIT: CHAOS RIFT', accent: EL_ACCENTS.CHAOS, dataUrl: await grabCanvasDataUrl(page) });

  // 4.4 Perfect Parry Clang
  await startFixtureBattle(page, { pair: ['trashlid', 'rollingpin'], tier: 11, element: 'METAL', motion: 'swing', rivalEl: 'FIRE' });
  await page.evaluate(() => BattleSystem.debugSpawnVfx('vfx_parry_clang', 'player', { scale: 1.34, dur: 0.70 }));
  await sleep(165);
  motionTiles.push({ label: 'QTE: PERFECT PARRY CLANG', accent: '#8f6f09', dataUrl: await grabCanvasDataUrl(page) });

  // 4.5 Godlike Counter Flash
  await startFixtureBattle(page, { pair: ['teslacoil', 'discoball'], tier: 14, element: 'ELECTRIC', motion: 'swing', rivalEl: 'WATER' });
  await page.evaluate(() => BattleSystem.debugSpawnVfx('vfx_counter_flash', 'rival', { scale: 1.38, dur: 0.70 }));
  await sleep(165);
  motionTiles.push({ label: 'QTE: GODLIKE COUNTER FLASH', accent: '#116d82', dataUrl: await grabCanvasDataUrl(page) });

  await composeSheet(page, motionTiles, 5, 4, 'LIVE GROUNDED STAGE — SLASHES, BEAMS, PROJ, 5 DROPS, SPIN, CRITS & QTE', path.join(ARTIFACT_DIR, 'vfx_preview_motions_drops_qte.png'));

  if (pageErrors.length) {
    console.error('PAGE ERRORS:', pageErrors);
    process.exitCode = 1;
  } else {
    console.log('ZERO PAGE ERRORS! All 3 live grounded battle-stage preview sheets captured cleanly.');
  }

  await ctx.close();
  await browser.close();
  server.close();
});
