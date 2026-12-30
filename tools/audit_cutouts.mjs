import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '../playtest/node_modules/playwright/index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

async function scanDir(page, relDir, outLabel) {
  const dir = path.join(ROOT, relDir);
  if (!fs.existsSync(dir)) return { label: outLabel, total: 0, directEdge: [], guillotine: [] };
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.webp')).sort();
  const directEdge = [];
  const guillotine = [];
  const BATCH = 260;

  for (let i = 0; i < files.length; i += BATCH) {
    const slice = files.slice(i, i + BATCH).map((f) => ({
      name: f,
      url: 'data:image/webp;base64,' + fs.readFileSync(path.join(dir, f)).toString('base64')
    }));
    const res = await page.evaluate(async (batch) => {
      const dEdges = [];
      const guills = [];
      for (const item of batch) {
        const img = new Image();
        img.src = item.url;
        await img.decode();
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const d = ctx.getImageData(0, 0, w, h).data;

        let eL = 0, eR = 0, eT = 0, eB = 0;
        for (let y = 0; y < h; y++) {
          if (d[(y * w) * 4 + 3] > 10) eL++;
          if (d[(y * w + w - 1) * 4 + 3] > 10) eR++;
        }
        for (let x = 0; x < w; x++) {
          if (d[x * 4 + 3] > 10) eT++;
          if (d[((h - 1) * w + x) * 4 + 3] > 10) eB++;
        }
        if (eL + eR + eT + eB > 0) {
          dEdges.push({ name: item.name, w, h, edge: [eL, eR, eT, eB] });
        }

        // Post-pad guillotine chop check on trimmed bbox
        let minX = w, minY = h, maxX = -1, maxY = -1;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (d[(y * w + x) * 4 + 3] > 40) {
              if (x < minX) minX = x;
              if (y < minY) minY = y;
              if (x > maxX) maxX = x;
              if (y > maxY) maxY = y;
            }
          }
        }
        if (maxX >= minX) {
          let cL = 0, cR = 0, cT = 0, cB = 0;
          let oL = 0, oR = 0, oT = 0, oB = 0;
          for (let y = minY; y <= maxY; y++) {
            const iL = (y * w + minX) * 4;
            const iL2 = (y * w + Math.min(w - 1, minX + 1)) * 4;
            if (d[iL + 3] > 140 || d[iL2 + 3] > 180) {
              cL++;
              if (0.299 * d[iL2] + 0.587 * d[iL2 + 1] + 0.114 * d[iL2 + 2] > 95) oL++;
            }
            const iR = (y * w + maxX) * 4;
            const iR2 = (y * w + Math.max(0, maxX - 1)) * 4;
            if (d[iR + 3] > 140 || d[iR2 + 3] > 180) {
              cR++;
              if (0.299 * d[iR2] + 0.587 * d[iR2 + 1] + 0.114 * d[iR2 + 2] > 95) oR++;
            }
          }
          for (let x = minX; x <= maxX; x++) {
            const iT = (minY * w + x) * 4;
            const iT2 = (Math.min(h - 1, minY + 1) * w + x) * 4;
            if (d[iT + 3] > 140 || d[iT2 + 3] > 180) {
              cT++;
              if (0.299 * d[iT2] + 0.587 * d[iT2 + 1] + 0.114 * d[iT2 + 2] > 95) oT++;
            }
            const iB = (maxY * w + x) * 4;
            const iB2 = (Math.max(0, maxY - 1) * w + x) * 4;
            if (d[iB + 3] > 140 || d[iB2 + 3] > 180) {
              cB++;
              if (0.299 * d[iB2] + 0.587 * d[iB2 + 1] + 0.114 * d[iB2 + 2] > 95) oB++;
            }
          }
          if ((cL >= 28 && oL >= 14) || (cR >= 28 && oR >= 14) || (cT >= 28 && oT >= 14) || (cB >= 28 && oB >= 14)) {
            guills.push({ name: item.name, bbox: [minX, minY, maxX, maxY], chop: [cL, cR, cT, cB], open: [oL, oR, oT, oB] });
          }
        }
      }
      return { dEdges, guills };
    }, slice);
    directEdge.push(...res.dEdges);
    guillotine.push(...res.guills);
  }
  return { label: outLabel, total: files.length, directEdge, guillotine };
}

async function main() {
  const jsonOut = process.argv.includes('--json');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  try {
    const items = await scanDir(page, 'assets/webp/items', 'items');
    const weapons = await scanDir(page, 'assets/webp/weapons', 'weapons');

    if (jsonOut) {
      fs.writeFileSync(path.join(ROOT, 'tools', 'cutout_audit_results.json'), JSON.stringify({ items, weapons }, null, 2));
    }

    console.log(`[CUTOUT AUDIT] items: scanned=${items.total}, directEdge=${items.directEdge.length}, guillotine=${items.guillotine.length}`);
    console.log(`[CUTOUT AUDIT] weapons: scanned=${weapons.total}, directEdge=${weapons.directEdge.length}, guillotine=${weapons.guillotine.length}`);
    if (items.guillotine.length) {
      console.log('  Items guillotine:', items.guillotine.map((x) => x.name).join(', '));
    }
    if (weapons.directEdge.length) {
      console.log('  Weapons directEdge:', weapons.directEdge.slice(0, 20).map((x) => x.name).join(', '));
    }
    if (weapons.guillotine.length) {
      console.log('  Weapons guillotine (first 25):', weapons.guillotine.slice(0, 25).map((x) => x.name).join(', '));
    }
    const spinny = weapons.directEdge.some((x) => x.name === 'nunchucks+plasticfork.webp') ||
                   weapons.guillotine.some((x) => x.name === 'nunchucks+plasticfork.webp');
    console.log(`[SPINNY FORK CHECK] nunchucks+plasticfork.webp flagged: ${spinny}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
