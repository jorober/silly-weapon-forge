import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');
const ARTIFACT_DIR = 'C:\\Users\\Josh\\.gemini\\antigravity\\brain\\b44d0bcb-755c-4aa8-93d3-a92d5c4eac21';

const require = createRequire(import.meta.url);
const { chromium } = require(path.join(ROOT, 'playtest', 'node_modules', 'playwright'));

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1750, height: 1200 }, deviceScaleFactor: 1.5 });
  await page.goto(pathToFileURL(path.join(__dirname, 'mockup_v3_ergonomics.html')).href, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__V3_READY__ === true, { timeout: 10000 });
  const localOut = path.join(__dirname, 'mockup_v3e_nb_slim_frames.png');
  const artOut = path.join(ARTIFACT_DIR, 'mockup_v3e_nb_slim_frames.png');
  await page.locator('#board-v3').screenshot({ path: localOut });
  fs.copyFileSync(localOut, artOut);
  console.log('Rendered mockup_v3e_nb_slim_frames.png');
  await browser.close();
}

main().catch(e => { console.error(e); process.exit(1); });
