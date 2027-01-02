import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');
const ARTIFACT_DIR = 'C:\\Users\\Josh\\.gemini\\antigravity\\brain\\b44d0bcb-755c-4aa8-93d3-a92d5c4eac21';

const require = createRequire(import.meta.url);
function loadPlaywright() {
  const candidates = [
    'playwright',
    path.join(ROOT, 'playtest', 'node_modules', 'playwright'),
    'C:\\Users\\Josh\\.gemini\\antigravity\\brain\\8e538e50-a76c-4b9d-b7a6-064e3f081bd2\\scratch\\pw\\node_modules\\playwright'
  ];
  for (const c of candidates) {
    try { return require(c); } catch {}
  }
  throw new Error('Could not locate playwright.');
}

const TARGETS = [
  { id: '#board-combat',    file: 'mockup_1_combat_stage.png' },
  { id: '#board-landing',   file: 'mockup_2_landing_dock.png' },
  { id: '#board-minigames', file: 'mockup_3_minigames.png' },
  { id: '#board-kits',      file: 'mockup_4_kits_veteran_ui.png' }
];

async function main() {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1500, height: 1400 }, deviceScaleFactor: 1.5 });

  const htmlUrl = pathToFileURL(path.join(__dirname, 'all_mockups.html')).href;
  await page.goto(htmlUrl, { waitUntil: 'networkidle' });

  // Wait for every image to load and report any broken ones
  const imgReport = await page.evaluate(async () => {
    const imgs = Array.from(document.querySelectorAll('img'));
    await Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(res => { img.onload = res; img.onerror = res; })));
    const broken = imgs.filter(img => !img.complete || img.naturalWidth === 0).map(img => img.getAttribute('src'));
    return { total: imgs.length, broken };
  });

  console.log(`Loaded ${imgReport.total} images. Broken: ${imgReport.broken.length}`);
  if (imgReport.broken.length) {
    console.error('Broken images:', imgReport.broken);
  }

  for (const t of TARGETS) {
    const el = page.locator(t.id);
    const localOut = path.join(__dirname, t.file);
    const artOut = path.join(ARTIFACT_DIR, t.file);
    await el.screenshot({ path: localOut });
    fs.copyFileSync(localOut, artOut);
    console.log(`Rendered ${t.file} -> ${localOut} & ${artOut}`);
  }

  await browser.close();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
