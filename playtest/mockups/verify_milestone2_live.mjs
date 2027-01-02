import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');
const DIST_DIR = path.join(ROOT, 'dist');
const ARTIFACT_DIR = 'C:\\Users\\Josh\\.gemini\\antigravity\\brain\\b44d0bcb-755c-4aa8-93d3-a92d5c4eac21';

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(ROOT, 'playtest', 'node_modules', 'playwright'));

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2',
  '.mp4': 'video/mp4', '.webm': 'audio/webm', '.m4a': 'audio/mp4'
};

function startServer(baseDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const full = path.join(baseDir, rel);
      if (fs.existsSync(full) && fs.statSync(full).isFile()) {
        const ext = path.extname(full).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        fs.createReadStream(full).pipe(res);
      } else {
        res.writeHead(404); res.end('Not found');
      }
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/` }));
  });
}

async function main() {
  const { server, url } = await startServer(DIST_DIR);
  const browser = await chromium.launch({ headless: true });

  try {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();

    // Seed a rich save with a Veteran Fusion (4 traits + over-cap kits!), a normal weapon, AND Bin Bag & CD Case!
    await page.addInitScript(() => {
      const slotData = {
        schemaVersion: 6,
        savedAt: Date.now(),
        data: {
          coins: 3650,
          shields: 2,
          rackCapacity: 5,
          fusionUnlocked: true,
          kitsMigratedToWeapons: true,
          unlockedTiers: [0, 1, 2, 3, 4, 5, 6, 7, 8],
          unlocked: ['bat', 'plunger', 'firework', 'toaster', 'gardenhose', 'trafficcone', 'banana', 'ducttape', 'pen', 'cushion'],
          discoveredStars: ['bat+plunger', 'firework+toaster', 'gardenhose+trafficcone'],
          battlesWon: 24,
          avatarConfig: { heroId: 'hero_01', skinId: 'skin_chef', aura: 'aura_disco_halo' },
          ownedCosmetics: ['skin_chef', 'aura_disco_halo'],
          rack: [
            {
              uid: 'w_vet_fusion',
              kind: 'fused',
              fusionDepth: 1,
              parents: [
                { kind: 'base', items: ['firework', 'toaster'], bonusTrait: 'BOUNCY', isVeteran: true, veteranTrait: 'STINKY', paidCraftCost: 300 },
                { kind: 'base', items: ['gardenhose', 'trafficcone'], bonusTrait: 'COSMIC', isVeteran: true, veteranTrait: 'ROYAL', paidCraftCost: 260 }
              ],
              items: ['firework', 'toaster', 'gardenhose', 'trafficcone'],
              isVeteran: false,
              veteranTrait: null,
              isVeteranFusion: true,
              kits: { brace: 1, parry: 2, counter: 3 }, // counter 3/2 OVER-CAP from fusion!
              wins: 3,
              insured: false,
              paidCraftCost: 720,
              isSellable: true
            },
            {
              uid: 'w_secret_binbag',
              kind: 'secret',
              secretId: 'binbag_cdcase',
              maxTier: 8,
              items: [],
              isVeteran: false,
              veteranTrait: null,
              isVeteranFusion: false,
              kits: { brace: 0, parry: 0, counter: 0 },
              wins: 0,
              insured: false,
              paidCraftCost: 0,
              isSellable: false
            }
          ]
        }
      };
      const indexData = {
        indexVersion: 1,
        maxSlots: 3,
        lastPlayedSlotId: 'slot1',
        slots: {
          slot1: {
            id: 'slot1', name: 'Slot 1', rank: 'RANK 6: MAD INVENTOR', coins: 3650, maxTier: 8,
            starsFound: 3, battlesWon: 24,
            avatarConfig: { heroId: 'hero_01', skinId: 'skin_chef', aura: 'aura_disco_halo' },
            updatedAt: Date.now(), incompatible: false
          },
          slot2: null, slot3: null
        }
      };
      localStorage.setItem('swf_slot_slot1', JSON.stringify(slotData));
      localStorage.setItem('swf_slots_index_v1', JSON.stringify(indexData));
    });

    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(String(e)));

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.click('#menuContinueBtn');
    await page.waitForTimeout(500);

    // Run programmatic assertions inside the live game context
    const assertions = await page.evaluate(() => {
      const results = {};
      // 1. Mixed-tier crossGap removed
      const costMixed = getWeaponCraftCost('bat', 'firework', null);
      results.crossGapZero = costMixed.crossGap === 0;
      // 2. ITEMS length stays 111
      results.itemsLen = ITEMS.length;
      // 3. Secret weapon matchup vs all 6 elements = 1.5x SUPER EFFECTIVE
      const secW = createSecretWeapon('binbag_cdcase', { maxTier: 8 });
      const allEl = ['WATER', 'FIRE', 'ELECTRIC', 'METAL', 'WOOD', 'NEUTRAL'];
      results.secretSuperAll = allEl.every(el => TypeSystem.getWeaponAttackMatchup(secW, el).mult === 1.5);
      // 4. Veteran Fusion: 4 traits, 1.85x Overclock, 1.0x Ward vs resist, 1.10x incoming Def Ward
      const vf = getRackWeaponByUid('w_vet_fusion');
      results.vfTraitCount = vf && Array.isArray(vf.traits) ? vf.traits.length : 0;
      results.vfOverclockFire = TypeSystem.getWeaponAttackMatchup(vf, 'METAL').mult; // FIRE > METAL -> 1.85
      results.vfOverclockWater = TypeSystem.getWeaponAttackMatchup(vf, 'FIRE').mult; // WATER > FIRE -> 1.85
      const rivalElec = { battleType: 'ELECTRIC' };
      results.vfIncomingDefWard = TypeSystem.getWeaponAttackMatchup(rivalElec, 'WATER', vf).mult; // 1.5 -> 1.10
      // 5. Flattened streak challenge at 10 wins
      const s10 = BattleSystem.getStreakChallenge(10);
      results.streak10RivalBoost = s10.rivalBoost;
      results.streak10GoldWidth = s10.goldWidth;
      // 6. Kit caps
      results.kitCaps = [BattleSystem.MAX_BRACE_STOCK, BattleSystem.MAX_PARRY_STOCK, BattleSystem.MAX_COUNTER_STOCK];
      return results;
    });
    console.log('LIVE M2 ASSERTIONS:', JSON.stringify(assertions));

    // Screenshot 1: Arsenal tab showing Veteran Fusion card + Bin Bag & CD Case + per-weapon kits
    await page.click('[data-tab="arsenal"]');
    await page.waitForTimeout(450);
    const shotArsenal = path.join(__dirname, 'live_m2_arsenal.png');
    await page.screenshot({ path: shotArsenal });

    // Screenshot 2: Open Inspector on Veteran Fusion (375x667) + click +1 Brace to test live 1-tap buy!
    await page.click('.arsenal-card .arsenal-kits-btn');
    await page.waitForTimeout(400);
    const beforeCoins = await page.evaluate(() => state.coins);
    await page.click('[data-kit-buy="brace"]');
    await page.waitForTimeout(300);
    const afterCoins = await page.evaluate(() => state.coins);
    const afterBrace = await page.evaluate(() => getRackEntry('w_vet_fusion').kits.brace);
    console.log(`1-Tap Kit Buy test: coins ${beforeCoins} -> ${afterCoins}, brace -> ${afterBrace}`);
    const shotInspectVF = path.join(__dirname, 'live_m2_inspect_vf.png');
    await page.screenshot({ path: shotInspectVF });
    await page.click('#closeWeaponInspectBtn');
    await page.waitForTimeout(250);

    // Screenshot 3: Open Inspector on Secret Bin Bag & CD Case!
    await page.evaluate(() => {
      const sec = getRackWeaponByUid('w_secret_binbag');
      if (sec) openWeaponInspect(sec);
    });
    await page.waitForTimeout(450);
    const shotInspectSecret = path.join(__dirname, 'live_m2_inspect_secret.png');
    await page.screenshot({ path: shotInspectSecret });
    await page.click('#closeWeaponInspectBtn');
    await page.waitForTimeout(250);

    // Screenshot 4: Shop Option 2 (Global Gear tab)
    await page.click('[data-tab="shop"]');
    await page.waitForTimeout(300);
    await page.click('[data-shop-tab="gear"]');
    await page.waitForTimeout(350);
    const shotShop = path.join(__dirname, 'live_m2_shop_opt2.png');
    await page.screenshot({ path: shotShop });

    console.log('Page errors:', pageErrors.length, pageErrors);

    // Stitch all 4 live 375x667 screenshots into one crisp verification board PNG!
    const stitchPage = await browser.newPage({ viewport: { width: 1700, height: 860 }, deviceScaleFactor: 1.5 });
    const b = (p) => fs.readFileSync(p).toString('base64');
    await stitchPage.setContent(`
      <html><body style="margin:0;padding:22px;background:#0d0a16;font-family:'Trebuchet MS',sans-serif;color:#fff7e6;width:fit-content;">
        <div id="wrap" style="background:#141022;border:2px solid #2e254a;border-radius:20px;padding:18px 22px 22px;">
          <div style="font-size:12px;font-weight:800;color:#4fd1e8;letter-spacing:1.2px;text-transform:uppercase;">LIVE BUILD VERIFICATION · MILESTONE 2 (dist/index.html @ 375×667 iPhone SE)</div>
          <div style="font-size:21px;font-weight:900;color:#ffca3a;margin:4px 0 14px;">Arsenal Kits, 4-Trait Veteran Fusion Inspector (1-Tap Load Kits), Secret Bin Bag &amp; CD Case, &amp; Global-Only Shop</div>
          <div style="display:flex;gap:18px;align-items:flex-start;">
            ${[
              ['1 · Arsenal (T-Badge, Kits, Secret Drop)', shotArsenal],
              ['2 · Inspector: Vet Fusion + LOAD KITS', shotInspectVF],
              ['3 · Inspector: Bin Bag & CD Case', shotInspectSecret],
              ['4 · Shop Option 2 (Global Gear)', shotShop]
            ].map(([lbl, file]) => `
              <div style="display:flex;flex-direction:column;align-items:center;gap:7px;">
                <div style="background:#231b38;border:1.5px solid #ffca3a;border-radius:999px;padding:4px 11px;font-size:11.5px;font-weight:800;color:#ffca3a;">${lbl}</div>
                <img src="data:image/png;base64,${b(file)}" style="width:375px;height:667px;border-radius:22px;border:4px solid #2b2342;display:block;" />
              </div>
            `).join('')}
          </div>
        </div>
      </body></html>
    `);
    const combinedLocal = path.join(__dirname, 'live_m2b_verify.png');
    const combinedArt = path.join(ARTIFACT_DIR, 'live_m2b_verify.png');
    await stitchPage.locator('#wrap').screenshot({ path: combinedLocal });
    fs.copyFileSync(combinedLocal, combinedArt);
    console.log('Saved live_m2b_verify.png');
    await ctx.close();
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(e => { console.error(e); process.exit(1); });
