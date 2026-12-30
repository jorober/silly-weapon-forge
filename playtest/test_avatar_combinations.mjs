import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from './node_modules/playwright/index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(__dirname, 'screenshots');
const OUT_PNG = path.join(OUT_DIR, 'avatar_qa_matrix.png');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
  '.webm': 'audio/webm',
  '.m4a': 'audio/mp4',
  '.woff2': 'font/woff2'
};

function startServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const filePath = path.join(rootDir, reqPath === '/' ? 'index.html' : reqPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        fs.createReadStream(filePath).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const serveRoot = fs.existsSync(path.join(ROOT, 'dist', 'index.html')) ? path.join(ROOT, 'dist') : ROOT;
  const { server, port } = await startServer(serveRoot);
  const browser = await chromium.launch({ headless: true });
  const consoleErrors = [];
  const pageErrors = [];

  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => pageErrors.push(String(e)));

    await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof AvatarComposer !== 'undefined' && AvatarComposer.getComposedCanvas, { timeout: 15000 });
    await page.waitForTimeout(800);

    const report = await page.evaluate(async () => {
      const skins = (AvatarComposer.SKIN_TONES || []).map((x) => x.id);
      const hairs = (AvatarComposer.HAIR_STYLES || []).map((x) => x.id);
      const hairColors = (AvatarComposer.HAIR_COLORS || []).map((x) => x.id);
      const faces = (AvatarComposer.FACE_STYLES || []).map((x) => x.id);
      const cat = AvatarComposer.WARDROBE_CATALOG || [];
      const hats = [null].concat(cat.filter((c) => c.slot === 'hat' || c.slot === 'hat_outfit').map((c) => c.id));
      const eyes = [null].concat(cat.filter((c) => c.slot === 'eyewear').map((c) => c.id));
      const outfits = cat.filter((c) => c.slot === 'outfit' || c.slot === 'hat_outfit').map((c) => c.id);
      const auras = [null].concat(cat.filter((c) => c.slot === 'aura').map((c) => c.id));
      const moods = ['idle', 'attack', 'hit'];
      const weaponPairs = [
        ['bat', 'pen'],
        ['cushion', 'nunchucks'],
        ['leafblower', 'toaster'],
        ['banana', 'ducttape']
      ];

      // Build sample weapon objects for held-weapon grip overlap verification
      const sampleWeapons = {};
      const weaponKeys = [null];
      if (typeof craftWeapon === 'function') {
        weaponPairs.forEach(([a, b]) => {
          try {
            const w = craftWeapon(a, b, null);
            if (w && w.key) {
              sampleWeapons[w.key] = w;
              weaponKeys.push(w.key);
            }
          } catch (_) {}
        });
      }

      // Row 1-2 (first 12): Explicit high-risk stress-test combinations!
      const stressCombos = [
        // 1. Mohawk + Bucket Helm (tuck verification)
        { mood: 'idle', weaponKey: null, tag: 'STRESS:mohawk+bucket', cfg: { skin: 'peach', hairStyle: 'puff', hairColor: 'crimson', faceStyle: 'determined', hat: 'hat_bucket', eyewear: null, outfit: 'forge_apron', aura: null } },
        // 2. Goofy Face + Monocle (aspect ratio & right-eye alignment)
        { mood: 'idle', weaponKey: null, tag: 'STRESS:goofy+monocle', cfg: { skin: 'honey', hairStyle: 'parted', hairColor: 'gold', faceStyle: 'cheeky', hat: null, eyewear: 'eye_monocle', outfit: 'out_pirate_coat', aura: null } },
        // 3. Headphones + Curly Hair (earcup snap + no hair tuck)
        { mood: 'idle', weaponKey: null, tag: 'STRESS:phones+curly', cfg: { skin: 'caramel', hairStyle: 'curly', hairColor: 'teal', faceStyle: 'classic', hat: 'hat_arcade_phones', eyewear: null, outfit: 'cozy_hoodie', aura: 'aura_disco_halo' } },
        // 4. Gold Armor + Held Weapon (cuff grip & front-finger overlap)
        { mood: 'attack', weaponKey: weaponKeys[1] || null, tag: 'STRESS:gold+weapon', cfg: { skin: 'apricot', hairStyle: 'spiky', hairColor: 'chestnut', faceStyle: 'determined', hat: 'set_golden_monarch', eyewear: 'brass_goggles', outfit: 'set_golden_monarch', aura: 'aura_supernova_wings' } },
        // 5. Espresso Skin + Silver Hair (ink-outline preservation check)
        { mood: 'idle', weaponKey: null, tag: 'STRESS:espr+silver', cfg: { skin: 'espresso', hairStyle: 'spiky', hairColor: 'silver', faceStyle: 'classic', hat: null, eyewear: null, outfit: 'out_duct_jacket', aura: null } },
        // 6. Knight Helm + Ponytail (hairMode: "hide" verification)
        { mood: 'idle', weaponKey: weaponKeys[2] || null, tag: 'STRESS:knight+hide', cfg: { skin: 'chestnut', hairStyle: 'ponytail', hairColor: 'plum', faceStyle: 'wide', hat: 'hat_knight_plume', eyewear: 'eye_pool_goggles', outfit: 'out_ninja_gi', aura: null } },
        // 7-9. Idle / Attack / Hit moods side-by-side on identical character + held weapon
        { mood: 'idle', weaponKey: weaponKeys[3] || null, tag: 'MOOD:idle', cfg: { skin: 'peach', hairStyle: 'bob', hairColor: 'gold', faceStyle: 'classic', hat: 'hat_wizard_star', eyewear: 'eye_pixel', outfit: 'out_battle_sweater', aura: 'aura_towel_cape' } },
        { mood: 'attack', weaponKey: weaponKeys[3] || null, tag: 'MOOD:attack', cfg: { skin: 'peach', hairStyle: 'bob', hairColor: 'gold', faceStyle: 'classic', hat: 'hat_wizard_star', eyewear: 'eye_pixel', outfit: 'out_battle_sweater', aura: 'aura_towel_cape' } },
        { mood: 'hit', weaponKey: weaponKeys[3] || null, tag: 'MOOD:hit', cfg: { skin: 'peach', hairStyle: 'bob', hairColor: 'gold', faceStyle: 'classic', hat: 'hat_wizard_star', eyewear: 'eye_pixel', outfit: 'out_battle_sweater', aura: 'aura_towel_cape' } },
        // 10. Pompadour + Chef Toque (tall hair tuck + flame clearance)
        { mood: 'idle', weaponKey: null, tag: 'STRESS:pomp+toque', cfg: { skin: 'honey', hairStyle: 'parted', hairColor: 'espresso', faceStyle: 'cheeky', hat: 'hat_chef_toque', eyewear: 'eye_monocle', outfit: 'out_hazmat_coat', aura: 'aura_void_mantle' } },
        // 11. Tesla Crown + Chaotic Face + Cyber Visor
        { mood: 'idle', weaponKey: weaponKeys[4] || null, tag: 'STRESS:tesla+cyber', cfg: { skin: 'caramel', hairStyle: 'curly', hairColor: 'crimson', faceStyle: 'wide', hat: 'hat_tesla_crown', eyewear: 'eye_cyber_visor', outfit: 'out_hazmat_coat', aura: 'aura_bubble_stream' } },
        // 12. Bob Back-Split + Pirate Tricorne + Googly Glasses
        { mood: 'idle', weaponKey: null, tag: 'STRESS:bob+tricorne', cfg: { skin: 'apricot', hairStyle: 'bob', hairColor: 'raven', faceStyle: 'classic', hat: 'hat_tricorne', eyewear: 'eye_googly', outfit: 'out_pirate_coat', aura: null } }
      ];

      // Build remaining 24 deterministic diverse test combinations covering EVERY skin, hair, face, mood, eyewear, hat, outfit, aura
      const combos = stressCombos.map((sc, idx) => ({ idx, ...sc }));
      for (let i = combos.length; i < 36; i++) {
        combos.push({
          idx: i,
          mood: moods[i % moods.length],
          weaponKey: weaponKeys[i % weaponKeys.length],
          cfg: {
            skin: skins[i % Math.max(1, skins.length)] || 'peach',
            hairStyle: hairs[i % Math.max(1, hairs.length)] || 'spiky',
            hairColor: hairColors[i % Math.max(1, hairColors.length)] || 'espresso',
            faceStyle: faces[i % Math.max(1, faces.length)] || 'classic',
            hat: hats[i % hats.length] || null,
            eyewear: eyes[i % eyes.length] || null,
            outfit: outfits[i % Math.max(1, outfits.length)] || 'forge_apron',
            aura: auras[i % auras.length] || null
          }
        });
      }

      // Warm all layer images AND held-weapon snapshots first
      if (AvatarComposer.preloadAll) {
        await new Promise((resolve) => {
          let settled = false;
          const finish = () => { if (!settled) { settled = true; resolve(); } };
          AvatarComposer.preloadAll(() => setTimeout(finish, 180));
          setTimeout(finish, 1400);
        });
      }
      // Trigger one dry pass with each sample weapon so async weapon snapshot Images decode before final render
      for (const wk of Object.keys(sampleWeapons)) {
        AvatarComposer.getComposedCanvas(combos[0].cfg, 'idle', sampleWeapons[wk]);
      }
      await new Promise((r) => setTimeout(r, 350));
      if (AvatarComposer.clearCache) AvatarComposer.clearCache();

      const cols = 6, rows = 6;
      const cellW = 196, cellH = 224, pad = 12, hdr = 44;
      const sheet = document.createElement('canvas');
      sheet.width = pad + cols * (cellW + pad);
      sheet.height = hdr + pad + rows * (cellH + pad);
      const sctx = sheet.getContext('2d');
      sctx.fillStyle = '#141020';
      sctx.fillRect(0, 0, sheet.width, sheet.height);
      sctx.fillStyle = '#ffd447';
      sctx.font = 'bold 18px monospace';
      sctx.fillText('AVATAR COMBINATION QA MATRIX (36 COMBOS — SKIN / HAIR / FACE / EYEWEAR / HAT / OUTFIT / AURA / MOOD)', pad, 28);

      const issues = [];
      let rendered = 0;

      for (let i = 0; i < combos.length; i++) {
        const c = combos[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = pad + col * (cellW + pad);
        const cy = hdr + pad + row * (cellH + pad);

        // Card backdrop
        sctx.fillStyle = '#221c35';
        sctx.strokeStyle = '#4c3f73';
        sctx.lineWidth = 2;
        sctx.fillRect(cx, cy, cellW, cellH);
        sctx.strokeRect(cx, cy, cellW, cellH);

        // Faint registration crosshair guides (center x, eye-line y=108/320, shoulder y=172/320)
        const stageX = cx + 18, stageY = cy + 6, stageSz = 160;
        sctx.strokeStyle = 'rgba(255,212,71,0.18)';
        sctx.lineWidth = 1;
        sctx.beginPath();
        sctx.moveTo(stageX + stageSz * 0.5, stageY);
        sctx.lineTo(stageX + stageSz * 0.5, stageY + stageSz);
        sctx.moveTo(stageX, stageY + stageSz * (108 / 320));
        sctx.lineTo(stageX + stageSz, stageY + stageSz * (108 / 320));
        sctx.moveTo(stageX, stageY + stageSz * (172 / 320));
        sctx.lineTo(stageX + stageSz, stageY + stageSz * (172 / 320));
        sctx.stroke();

        const wObj = c.weaponKey ? (sampleWeapons[c.weaponKey] || null) : null;
        const avCanvas = AvatarComposer.getComposedCanvas(c.cfg, c.mood, wObj);
        if (!avCanvas) {
          issues.push({ idx: i, err: 'null canvas' });
          continue;
        }
        const actx = avCanvas.getContext('2d');
        const ad = actx.getImageData(0, 0, avCanvas.width, avCanvas.height).data;
        let nonEmpty = 0, edgeTop = 0, edgeL = 0, edgeR = 0;
        for (let y = 0; y < avCanvas.height; y++) {
          for (let x = 0; x < avCanvas.width; x++) {
            const a = ad[(y * avCanvas.width + x) * 4 + 3];
            if (a > 20) {
              nonEmpty++;
              if (y === 0) edgeTop++;
              if (x === 0) edgeL++;
              if (x === avCanvas.width - 1) edgeR++;
            }
          }
        }
        if (nonEmpty < 400) issues.push({ idx: i, err: `nearly empty (${nonEmpty} px)`, cfg: c.cfg });
        if (edgeTop > 12 || edgeL > 12 || edgeR > 12) {
          issues.push({ idx: i, warn: 'edge contact', edgeTop, edgeL, edgeR, hat: c.cfg.hat, aura: c.cfg.aura });
        }

        sctx.drawImage(avCanvas, stageX, stageY, stageSz, stageSz);
        rendered++;

        // Compact annotation lines
        sctx.fillStyle = c.tag ? '#ffd447' : '#e8eefc';
        sctx.font = 'bold 10px monospace';
        const l1 = c.tag ? `#${i + 1} ${c.tag}` : `#${i + 1} ${c.cfg.skin}/${c.cfg.hairStyle}/${c.mood}`;
        const l2 = `${c.cfg.faceStyle} | ${c.cfg.eyewear ? c.cfg.eyewear.replace(/^eye_/, '') : 'noeye'}`;
        const l3 = `${c.cfg.hat ? c.cfg.hat.replace(/^(hat|set)_/, '') : 'nohat'} | ${c.cfg.outfit.replace(/^(out|set)_/, '')}`;
        sctx.fillText(l1.slice(0, 28), cx + 6, cy + 180);
        sctx.fillStyle = '#9fb0d4';
        sctx.fillText(l2.slice(0, 28), cx + 6, cy + 195);
        sctx.fillText(l3.slice(0, 28), cx + 6, cy + 210);
      }

      return {
        dataUrl: sheet.toDataURL('image/png'),
        rendered,
        total: combos.length,
        issues
      };
    });

    fs.writeFileSync(OUT_PNG, Buffer.from(report.dataUrl.split(',')[1], 'base64'));
    console.log(`[AVATAR QA MATRIX] Rendered ${report.rendered}/${report.total} combos -> ${path.relative(ROOT, OUT_PNG)}`);
    const hardErrors = report.issues.filter((x) => x.err);
    const clipWarns = report.issues.filter((x) => x.warn);
    console.log(`[AVATAR QA MATRIX] hardErrors=${hardErrors.length}, edgeContactWarnings=${clipWarns.length}`);
    if (clipWarns.length) {
      for (const w of clipWarns.slice(0, 12)) console.log('  WARN:', JSON.stringify(w));
    }
    if (hardErrors.length || consoleErrors.length || pageErrors.length) {
      console.error('FAIL:', { hardErrors, consoleErrors, pageErrors });
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
