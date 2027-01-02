import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/playtest/node_modules/playwright/index.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..", "..");
const ARTIFACT_DIR = "C:\\Users\\Josh\\.gemini\\antigravity\\brain\\f010e87b-e371-450e-ba83-e7631ff3e57b";

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".ogg": "audio/ogg", ".mp3": "audio/mpeg" };
const srv = http.createServer((req, res) => {
  const rel = decodeURIComponent((req.url || "/").split("?")[0]);
  const fp = path.join(ROOT, rel);
  if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    console.error("404:", rel);
    res.writeHead(404); res.end(); return;
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(fp).toLowerCase()] || "application/octet-stream" });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const port = srv.address().port;
const url = `http://127.0.0.1:${port}/playtest/mockups/mockup_v4_fullbody_hud.html`;

const browser = await chromium.launch({ headless: true });
try {
  // Step 1: Extract exact transparent full-body hero sprite using exact battle.js drawArenaBackdrop math (-8 overscan + rgba(16,12,28,0.14) tint)
  const cutPage = await browser.newPage({ viewport: { width: 400, height: 400 } });
  const shotB64 = fs.readFileSync(path.join(ARTIFACT_DIR, "postfix_09_battle_charging_390x844.png")).toString("base64");
  const cleanTopB64 = fs.readFileSync(path.join(ARTIFACT_DIR, "postfix_battle_clean_loud_390x844.png")).toString("base64");
  const bgB64 = fs.readFileSync(path.join(ROOT, "dist", "assets", "webp", "bg", "bg_tier_01.webp")).toString("base64");

  const heroOutB64 = await cutPage.evaluate(async ({ shotB64, cleanTopB64, bgB64 }) => {
    const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    const shot = await load("data:image/png;base64," + shotB64);
    const cleanTop = await load("data:image/png;base64," + cleanTopB64);
    const bgImg = await load("data:image/webp;base64," + bgB64);
    const W = shot.naturalWidth, H = shot.naturalHeight;
    const cShot = document.createElement("canvas"); cShot.width = W; cShot.height = H;
    const ctxS = cShot.getContext("2d"); ctxS.drawImage(shot, 0, 0);

    const cClean = document.createElement("canvas"); cClean.width = W; cClean.height = H;
    const ctxC = cClean.getContext("2d"); ctxC.drawImage(cleanTop, 0, 0);

    const cBgRaw = document.createElement("canvas"); cBgRaw.width = W + 160; cBgRaw.height = H + 200;
    const ctxBR = cBgRaw.getContext("2d");
    // Auto-search exact scale & (ox, oy) across wider [-80..80] range against empty stage strip (x=60..320, y=910..985)
    const shotTop = ctxS.getImageData(60, 910, 260, 75).data;
    let bestErr = Infinity, bestSc = 1, bestOx = 0, bestOy = 0;
    const baseSc = Math.max(W / bgImg.naturalWidth, H / bgImg.naturalHeight);
    for (let ds = -0.08; ds <= 0.12; ds += 0.01) {
      const sc = baseSc * (1 + ds);
      const dw = bgImg.naturalWidth * sc, dh = bgImg.naturalHeight * sc;
      ctxBR.clearRect(0, 0, cBgRaw.width, cBgRaw.height);
      ctxBR.drawImage(bgImg, 80 + (W - dw) / 2, 100 + (H - dh) / 2, dw, dh);
      ctxBR.fillStyle = "rgba(16, 12, 28, 0.14)";
      ctxBR.fillRect(0, 0, cBgRaw.width, cBgRaw.height);
      for (let oy = -80; oy <= 80; oy += 4) {
        for (let ox = -40; ox <= 40; ox += 4) {
          const cand = ctxBR.getImageData(80 + 60 + ox, 100 + 910 + oy, 260, 75).data;
          let err = 0;
          for (let i = 0; i < shotTop.length; i += 24) {
            err += Math.abs(shotTop[i] - cand[i]) + Math.abs(shotTop[i + 1] - cand[i + 1]) + Math.abs(shotTop[i + 2] - cand[i + 2]);
          }
          if (err < bestErr) { bestErr = err; bestSc = sc; bestOx = ox; bestOy = oy; }
        }
      }
    }
    for (let ds = -0.012; ds <= 0.012; ds += 0.002) {
      const sc = bestSc + baseSc * ds;
      const dw = bgImg.naturalWidth * sc, dh = bgImg.naturalHeight * sc;
      ctxBR.clearRect(0, 0, cBgRaw.width, cBgRaw.height);
      ctxBR.drawImage(bgImg, 80 + (W - dw) / 2, 100 + (H - dh) / 2, dw, dh);
      ctxBR.fillStyle = "rgba(16, 12, 28, 0.14)";
      ctxBR.fillRect(0, 0, cBgRaw.width, cBgRaw.height);
      for (let oy = bestOy - 5; oy <= bestOy + 5; oy++) {
        for (let ox = bestOx - 5; ox <= bestOx + 5; ox++) {
          const cand = ctxBR.getImageData(80 + 60 + ox, 100 + 910 + oy, 260, 75).data;
          let err = 0;
          for (let i = 0; i < shotTop.length; i += 8) {
            err += Math.abs(shotTop[i] - cand[i]) + Math.abs(shotTop[i + 1] - cand[i + 1]) + Math.abs(shotTop[i + 2] - cand[i + 2]);
          }
          if (err < bestErr) { bestErr = err; bestSc = sc; bestOx = ox; bestOy = oy; }
        }
      }
    }

    const cBg = document.createElement("canvas"); cBg.width = W; cBg.height = H;
    const ctxB = cBg.getContext("2d");
    const dwFinal = bgImg.naturalWidth * bestSc, dhFinal = bgImg.naturalHeight * bestSc;
    ctxB.drawImage(bgImg, (W - dwFinal) / 2 - bestOx, (H - dhFinal) / 2 - bestOy, dwFinal, dhFinal);
    ctxB.fillStyle = "rgba(16, 12, 28, 0.14)";
    ctxB.fillRect(0, 0, W, H);
    // Overlay exact empty top bench/hopscotch strip ONLY above waist-up hair (y=950..1115) and far right (x=284..355)!
    ctxB.drawImage(cClean, 0, 950, 360, 165, 0, 950, 360, 165);
    ctxB.drawImage(cClean, 284, 1115, 76, 120, 284, 1115, 76, 120);

    // Stop at y = 1368 (cleanly above #qteDeck top border!)
    const x0 = 68, y0 = 995, cw = 256, ch = 373;
    const sd = ctxS.getImageData(x0, y0, cw, ch);
    const bd = ctxB.getImageData(x0, y0, cw, ch);
    const mask = new Uint8Array(cw * ch);
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const i = (y * cw + x) * 4;
        const sr = sd.data[i], sg = sd.data[i + 1], sb = sd.data[i + 2];
        const br = bd.data[i], bgc = bd.data[i + 1], bb = bd.data[i + 2];
        const diff = Math.abs(sr - br) + Math.abs(sg - bgc) + Math.abs(sb - bb);
        const maxC = Math.max(sr, sg, sb), minC = Math.min(sr, sg, sb);
        const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
        const isGroundShadow = (y > 356) && (sr < br) && ((sr - sb) < 12) && sat < 0.22 && sr > 20;
        // Neutral asphalt/hopscotch outside the hero's dark cartoon outline has very low saturation & mid-grey value
        const isNeutralAsphalt = sat < 0.14 && sr > 98 && sr < 156 && Math.abs(sr - sg) < 10 && Math.abs(sg - sb) < 14;
        if (diff > 32 && !isGroundShadow && !isNeutralAsphalt) mask[y * cw + x] = 1;
      }
    }
    const ext = new Uint8Array(cw * ch);
    const q = [];
    for (let x = 0; x < cw; x++) {
      if (!mask[x]) { ext[x] = 1; q.push(x); }
      const bi = (ch - 1) * cw + x;
      if (!mask[bi]) { ext[bi] = 1; q.push(bi); }
    }
    for (let y = 0; y < ch; y++) {
      const li = y * cw, ri = y * cw + (cw - 1);
      if (!mask[li] && !ext[li]) { ext[li] = 1; q.push(li); }
      if (!mask[ri] && !ext[ri]) { ext[ri] = 1; q.push(ri); }
    }
    // Also seed between-the-legs asphalt gap (center X ~ 125, y = 310..365) so closed boot-shadow loop drains cleanly!
    for (let y = 305; y < ch; y++) {
      for (let x = 105; x <= 145; x++) {
        const p = y * cw + x;
        if (!mask[p] && !ext[p]) { ext[p] = 1; q.push(p); }
      }
    }
    while (q.length) {
      const cur = q.pop();
      const cx = cur % cw, cy = (cur - cx) / cw;
      if (cx > 0 && !ext[cur - 1] && !mask[cur - 1]) { ext[cur - 1] = 1; q.push(cur - 1); }
      if (cx < cw - 1 && !ext[cur + 1] && !mask[cur + 1]) { ext[cur + 1] = 1; q.push(cur + 1); }
      if (cy > 0 && !ext[cur - cw] && !mask[cur - cw]) { ext[cur - cw] = 1; q.push(cur - cw); }
      if (cy < ch - 1 && !ext[cur + cw] && !mask[cur + cw]) { ext[cur + cw] = 1; q.push(cur + cw); }
    }
    const comp = new Int32Array(cw * ch).fill(-1);
    let bestId = -1, bestArea = 0, cid = 0;
    for (let p = 0; p < cw * ch; p++) {
      if (!ext[p] && comp[p] === -1) {
        let area = 0;
        const cq = [p]; comp[p] = cid;
        while (cq.length) {
          const u = cq.pop(); area++;
          const ux = u % cw, uy = (u - ux) / cw;
          if (ux > 0 && !ext[u - 1] && comp[u - 1] === -1) { comp[u - 1] = cid; cq.push(u - 1); }
          if (ux < cw - 1 && !ext[u + 1] && comp[u + 1] === -1) { comp[u + 1] = cid; cq.push(u + 1); }
          if (uy > 0 && !ext[u - cw] && comp[u - cw] === -1) { comp[u - cw] = cid; cq.push(u - cw); }
          if (uy < ch - 1 && !ext[u + cw] && comp[u + cw] === -1) { comp[u + cw] = cid; cq.push(u + cw); }
        }
        if (area > bestArea) { bestArea = area; bestId = cid; }
        cid++;
      }
    }
    let minX = cw, minY = ch, maxX = 0, maxY = 0;
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const p = y * cw + x, i = p * 4;
        if (comp[p] !== bestId) {
          sd.data[i + 3] = 0;
        } else {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    const cTmp = document.createElement("canvas"); cTmp.width = cw; cTmp.height = ch;
    cTmp.getContext("2d").putImageData(sd, 0, 0);
    const S = 512;
    const cOut = document.createElement("canvas"); cOut.width = S; cOut.height = S;
    const ctxO = cOut.getContext("2d");
    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    const targetH = 448;
    const sc = targetH / bh;
    const targetW = bw * sc;
    const dx = Math.round(S * (116 / 256) - targetW * 0.48);
    const dy = Math.round(S * (246 / 256) - targetH);
    ctxO.drawImage(cTmp, minX, minY, bw, bh, dx, dy, targetW, targetH);
    return cOut.toDataURL("image/png").split(",")[1];
  }, { shotB64, cleanTopB64, bgB64 });

  fs.writeFileSync(path.join(__dirname, "hero_01_fullbody_mock.png"), Buffer.from(heroOutB64, "base64"));
  await cutPage.close();

  // Step 2: Render Mockup v4 boards
  const page = await browser.newPage({ viewport: { width: 1760, height: 2100 }, deviceScaleFactor: 1.5 });
  page.on("pageerror", (e) => console.error("PAGEERROR:", e));
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__MOCKUP_V4_READY__ === true, null, { timeout: 8000 });
  await page.waitForTimeout(200);

  const out390 = path.join(__dirname, "mockup_v4_fullbody_hud_390x844.png");
  const out375 = path.join(__dirname, "mockup_v4_fullbody_hud_375x667.png");
  await page.locator("#board-390").screenshot({ path: out390 });
  await page.locator("#board-375").screenshot({ path: out375 });

  fs.copyFileSync(out390, path.join(ARTIFACT_DIR, "mockup_v4_fullbody_hud_390x844.png"));
  fs.copyFileSync(out375, path.join(ARTIFACT_DIR, "mockup_v4_fullbody_hud_375x667.png"));
  console.log("Rendered mockup_v4_fullbody_hud_390x844.png & mockup_v4_fullbody_hud_375x667.png");
} finally {
  await browser.close();
  srv.close();
}
