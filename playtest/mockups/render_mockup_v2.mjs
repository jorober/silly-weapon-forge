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
  for (const c of ['playwright', path.join(ROOT, 'playtest', 'node_modules', 'playwright')]) {
    try { return require(c); } catch {}
  }
  throw new Error('Could not locate playwright.');
}

async function main() {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1400, height: 1200 }, deviceScaleFactor: 1.5 });
  await page.goto(pathToFileURL(path.join(__dirname, 'mockup_v2_tall_stage.html')).href, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__HYPER_READY__ === true, { timeout: 10000 });
  const localOut = path.join(__dirname, 'mockup_v2_tall_stage_and_overlay.png');
  const artOut = path.join(ARTIFACT_DIR, 'mockup_v2_tall_stage_and_overlay.png');
  await page.locator('#board-v2').screenshot({ path: localOut });
  fs.copyFileSync(localOut, artOut);
  console.log('Rendered mockup_v2_tall_stage_and_overlay.png');
  await browser.close();
}

main().catch(e => { console.error(e); process.exit(1); });
