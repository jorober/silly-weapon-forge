import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const OUT_DIR = path.join(ROOT, 'playtest', 'veo_sprite_pilot', 'out');

const require = createRequire(import.meta.url);
function loadPlaywright() {
  const candidates = [
    'playwright',
    path.join(ROOT, 'playtest', 'node_modules', 'playwright'),
    'C:\\Users\\Josh\\.gemini\\antigravity\\brain\\8e538e50-a76c-4b9d-b7a6-064e3f081bd2\\scratch\\pw\\node_modules\\playwright'
  ];
  for (const candidate of candidates) {
    try {
      return require(candidate);
    } catch {
      // try next
    }
  }
  throw new Error('Could not locate playwright. Install it in playtest/node_modules or repo root.');
}

async function launchVideoBrowser(chromium) {
  // System Edge/Chrome include proprietary H.264/MP4 decoders; fall back to bundled Chromium.
  const launchAttempts = [
    { headless: true, channel: 'msedge' },
    { headless: true, channel: 'chrome' },
    { headless: true }
  ];
  let lastErr = null;
  for (const cfg of launchAttempts) {
    try {
      return await chromium.launch(cfg);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Failed to launch Chromium browser.');
}

function checkFfmpeg() {
  const res = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8', shell: false });
  if (res.error || res.status !== 0) {
    return { available: false, version: null };
  }
  const firstLine = (res.stdout || '').split(/\r?\n/)[0]?.trim() || 'ffmpeg available';
  return { available: true, version: firstLine };
}

function printHelp() {
  const ff = checkFfmpeg();
  console.log(`Usage:
  node tools/pack_veo_sprite_strip.mjs --input <video.mp4> [options]

Options:
  --input <path>        Source MP4 clip (required)
  --frames <n>          Number of evenly spaced frames to extract (default: 6)
  --start <sec>         Start timestamp in seconds (default: 0.2)
  --duration <sec>      Window duration in seconds (default: 1.2)
  --out <name>          Output base name in playtest/veo_sprite_pilot/out/ (default: input basename)
  --similarity <float>  Chroma-key similarity 0.01..1.0 (default: 0.28)
  --blend <float>       Chroma-key blend 0.0..1.0 (default: 0.08)
  --cell <px>           Output cell size in pixels (default: 320)
  --baseline <px>       Bottom feet baseline Y inside each cell (default: 304)
  --quality <0..1>      WebP encoding quality (default: 0.90)
  --keep-temp           Keep intermediate extracted PNG frames
  -h, --help            Show this help message and ffmpeg status

Example:
  node tools/pack_veo_sprite_strip.mjs --input playtest/veo_sprite_pilot/raw/coach_attack.mp4 --frames 6 --start 0.2 --duration 1.2 --out coach_attack

Environment:
  ffmpeg: ${ff.available ? `FOUND (${ff.version})` : 'NOT FOUND on PATH (will use headless Chromium fallback; install ffmpeg with: winget install Gyan.FFmpeg)'}`);
}

function parseArgs(argv) {
  const opts = {
    input: null,
    frames: 6,
    start: 0.2,
    duration: 1.2,
    out: null,
    similarity: 0.28,
    blend: 0.08,
    cell: 320,
    baseline: 304,
    quality: 0.9,
    keepTemp: false,
    help: false
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      opts.help = true;
      continue;
    }
    if (arg === '--keep-temp') {
      opts.keepTemp = true;
      continue;
    }
    const next = argv[i + 1];
    switch (arg) {
      case '--input':
        opts.input = next;
        i++;
        break;
      case '--frames':
        opts.frames = Number.parseInt(next, 10);
        i++;
        break;
      case '--start':
        opts.start = Number.parseFloat(next);
        i++;
        break;
      case '--duration':
        opts.duration = Number.parseFloat(next);
        i++;
        break;
      case '--out':
        opts.out = next;
        i++;
        break;
      case '--similarity':
        opts.similarity = Number.parseFloat(next);
        i++;
        break;
      case '--blend':
        opts.blend = Number.parseFloat(next);
        i++;
        break;
      case '--cell':
        opts.cell = Number.parseInt(next, 10);
        i++;
        break;
      case '--baseline':
        opts.baseline = Number.parseInt(next, 10);
        i++;
        break;
      case '--quality':
        opts.quality = Number.parseFloat(next);
        i++;
        break;
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return opts;
}

function validateOpts(opts) {
  if (!opts.input) {
    throw new Error('Missing required --input <video.mp4> argument. Run with --help for usage.');
  }
  if (!Number.isInteger(opts.frames) || opts.frames < 1 || opts.frames > 64) {
    throw new Error(`Invalid --frames value: ${opts.frames} (expected integer 1..64)`);
  }
  if (!Number.isFinite(opts.start) || opts.start < 0) {
    throw new Error(`Invalid --start value: ${opts.start}`);
  }
  if (!Number.isFinite(opts.duration) || opts.duration <= 0) {
    throw new Error(`Invalid --duration value: ${opts.duration}`);
  }
  if (!Number.isFinite(opts.similarity) || opts.similarity <= 0 || opts.similarity > 1) {
    throw new Error(`Invalid --similarity value: ${opts.similarity} (expected 0.01..1.0)`);
  }
  if (!Number.isFinite(opts.blend) || opts.blend < 0 || opts.blend > 1) {
    throw new Error(`Invalid --blend value: ${opts.blend} (expected 0.0..1.0)`);
  }
  if (!Number.isInteger(opts.cell) || opts.cell < 32) {
    throw new Error(`Invalid --cell value: ${opts.cell}`);
  }
  if (!Number.isInteger(opts.baseline) || opts.baseline < 1 || opts.baseline > opts.cell) {
    throw new Error(`Invalid --baseline value: ${opts.baseline} (expected 1..${opts.cell})`);
  }
  if (!Number.isFinite(opts.quality) || opts.quality <= 0 || opts.quality > 1) {
    throw new Error(`Invalid --quality value: ${opts.quality} (expected 0.01..1.0)`);
  }
}

function extractFramesWithFfmpeg(inputPath, tempDir, opts) {
  const filter = `colorkey=0x00FF00:${opts.similarity}:${opts.blend},despill=green,format=rgba`;
  const framePaths = [];

  for (let i = 0; i < opts.frames; i++) {
    const t =
      opts.frames === 1
        ? opts.start
        : opts.start + (opts.duration * i) / (opts.frames - 1);
    const outPng = path.join(tempDir, `frame_${String(i + 1).padStart(2, '0')}.png`);
    const args = [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      inputPath,
      '-ss',
      t.toFixed(4),
      '-frames:v',
      '1',
      '-vf',
      filter,
      outPng
    ];

    const res = spawnSync('ffmpeg', args, { encoding: 'utf8', shell: false });
    if (res.status !== 0 || !fs.existsSync(outPng)) {
      const stderr = (res.stderr || '').trim();
      throw new Error(
        `ffmpeg failed extracting frame ${i + 1} at t=${t.toFixed(3)}s: ${stderr || 'no output file created'}`
      );
    }
    framePaths.push({ index: i + 1, time: t, filePath: outPng });
  }

  return framePaths;
}

function startVideoServer(videoPath) {
  const stat = fs.statSync(videoPath);
  const total = stat.size;

  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      if (req.url === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<!doctype html><html><body></body></html>');
        return;
      }
      if (req.url !== '/video.mp4') {
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const range = req.headers.range;
      if (range) {
        const m = /^bytes=(\d*)-(\d*)$/.exec(range);
        const start = m && m[1] ? Number.parseInt(m[1], 10) : 0;
        const end = m && m[2] ? Math.min(total - 1, Number.parseInt(m[2], 10)) : total - 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
          'Content-Type': 'video/mp4'
        });
        fs.createReadStream(videoPath, { start, end }).pipe(res);
      } else {
        res.writeHead(200, {
          'Accept-Ranges': 'bytes',
          'Content-Length': total,
          'Content-Type': 'video/mp4'
        });
        fs.createReadStream(videoPath).pipe(res);
      }
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function extractFramesWithChromium(inputPath, tempDir, opts) {
  const { chromium } = loadPlaywright();
  const { server, port } = await startVideoServer(inputPath);
  const browser = await launchVideoBrowser(chromium);

  try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${port}/`);

    const timestamps = [];
    for (let i = 0; i < opts.frames; i++) {
      const t =
        opts.frames === 1
          ? opts.start
          : opts.start + (opts.duration * i) / (opts.frames - 1);
      timestamps.push(t);
    }

    const extracted = await page.evaluate(
      async ({ videoUrl, timestamps, similarity, blend }) => {
        const video = document.createElement('video');
        video.src = videoUrl;
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        document.body.appendChild(video);

        await new Promise((resolve, reject) => {
          const onLoaded = () => {
            cleanup();
            resolve();
          };
          const onError = () => {
            cleanup();
            reject(new Error(`Video decode error (code=${video.error?.code || 'unknown'})`));
          };
          const cleanup = () => {
            video.removeEventListener('loadeddata', onLoaded);
            video.removeEventListener('error', onError);
          };
          video.addEventListener('loadeddata', onLoaded);
          video.addEventListener('error', onError);
        });

        const vw = video.videoWidth;
        const vh = video.videoHeight;
        const vdur = Number.isFinite(video.duration) ? video.duration : 0;
        if (!vw || !vh) {
          throw new Error('Video has zero dimensions after load.');
        }

        const c = document.createElement('canvas');
        c.width = vw;
        c.height = vh;
        const ctx = c.getContext('2d', { willReadFrequently: true });

        // Center-crop 16:9 horizontal green padding to a clean square if wider than tall
        const cropSize = Math.min(vw, vh);
        const cropX = Math.floor((vw - cropSize) / 2);
        const cropY = Math.floor((vh - cropSize) / 2);
        const outCanvas = document.createElement('canvas');
        outCanvas.width = cropSize;
        outCanvas.height = cropSize;
        const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });

        const maxDist = Math.sqrt(3);
        const results = [];

        for (let i = 0; i < timestamps.length; i++) {
          const targetT = vdur > 0 ? Math.min(Math.max(0, timestamps[i]), Math.max(0, vdur - 0.02)) : timestamps[i];
          await new Promise((resolve, reject) => {
            const onSeeked = () => {
              cleanup();
              resolve();
            };
            const onError = () => {
              cleanup();
              reject(new Error(`Seek failed at t=${targetT}`));
            };
            const cleanup = () => {
              video.removeEventListener('seeked', onSeeked);
              video.removeEventListener('error', onError);
            };
            video.addEventListener('seeked', onSeeked);
            video.addEventListener('error', onError);
            video.currentTime = targetT;
          });

          ctx.drawImage(video, 0, 0, vw, vh);
          outCtx.clearRect(0, 0, cropSize, cropSize);
          outCtx.drawImage(c, cropX, cropY, cropSize, cropSize, 0, 0, cropSize, cropSize);

          const imgData = outCtx.getImageData(0, 0, cropSize, cropSize);
          const d = imgData.data;

          // Match ffmpeg colorkey=0x00FF00:similarity:blend + green despill
          for (let p = 0; p < d.length; p += 4) {
            const r = d[p] / 255;
            const g = d[p + 1] / 255;
            const b = d[p + 2] / 255;

            const dist = Math.sqrt(r * r + (g - 1) * (g - 1) + b * b) / maxDist;
            let alpha = 1;
            if (blend > 0) {
              if (dist <= similarity) {
                alpha = 0;
              } else if (dist < similarity + blend) {
                alpha = (dist - similarity) / blend;
              }
            } else {
              alpha = dist <= similarity ? 0 : 1;
            }

            // Green despill (clamp green channel excess above average of R and B)
            const avgRB = (d[p] + d[p + 2]) * 0.5;
            if (d[p + 1] > avgRB) {
              const spill = d[p + 1] - avgRB;
              // Stronger despill on semi-transparent fringe or bright green dominance
              const factor = alpha < 1 ? 1.0 : 0.85;
              d[p + 1] = Math.round(d[p + 1] - spill * factor);
            }

            d[p + 3] = Math.round(alpha * 255);
          }

          outCtx.putImageData(imgData, 0, 0);
          results.push({
            index: i + 1,
            time: targetT,
            dataUrl: outCanvas.toDataURL('image/png')
          });
        }

        return { vw, vh, vdur, cropSize, results };
      },
      {
        videoUrl: `http://127.0.0.1:${port}/video.mp4`,
        timestamps,
        similarity: opts.similarity,
        blend: opts.blend
      }
    );

    console.log(
      `[PACK] Chromium decoder: ${extracted.vw}x${extracted.vh} (${extracted.vdur.toFixed(2)}s) -> center-cropped ${extracted.cropSize}x${extracted.cropSize}`
    );

    const framePaths = [];
    const prefix = 'data:image/png;base64,';
    for (const item of extracted.results) {
      const outPng = path.join(tempDir, `frame_${String(item.index).padStart(2, '0')}.png`);
      const buf = Buffer.from(item.dataUrl.slice(prefix.length), 'base64');
      fs.writeFileSync(outPng, buf);
      framePaths.push({ index: item.index, time: item.time, filePath: outPng });
    }
    return framePaths;
  } finally {
    await browser.close();
    server.close();
  }
}

async function packFrames(frameInfos, opts, outName) {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    const payload = frameInfos.map(info => ({
      index: info.index,
      time: info.time,
      dataUrl: 'data:image/png;base64,' + fs.readFileSync(info.filePath).toString('base64')
    }));

    const result = await page.evaluate(
      async ({ frames, cellSize, baselineY, quality, outName, similarity, blend }) => {
        const loaded = [];
        for (const f of frames) {
          const img = new Image();
          img.src = f.dataUrl;
          await img.decode();

          const c = document.createElement('canvas');
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0);
          const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);

          let minX = width;
          let minY = height;
          let maxX = -1;
          let maxY = -1;
          for (let y = 0; y < height; y++) {
            const row = y * width * 4;
            for (let x = 0; x < width; x++) {
              const a = data[row + x * 4 + 3];
              if (a > 12) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }

          const empty = maxX < minX || maxY < minY;
          const trimW = empty ? 1 : maxX - minX + 1;
          const trimH = empty ? 1 : maxY - minY + 1;
          loaded.push({
            index: f.index,
            time: f.time,
            canvas: c,
            empty,
            minX: empty ? 0 : minX,
            minY: empty ? 0 : minY,
            trimW,
            trimH
          });
        }

        // Shared bounding scale across all frames so character never shrinks/grows
        const maxTrimW = Math.max(...loaded.map(f => f.trimW), 1);
        const maxTrimH = Math.max(...loaded.map(f => f.trimH), 1);
        const pad = Math.round(cellSize * 0.05); // 16px margin on 320px cell
        const maxDrawW = Math.max(1, cellSize - pad * 2);
        const maxDrawH = Math.max(1, baselineY - pad);
        const sharedScale = Math.min(maxDrawW / maxTrimW, maxDrawH / maxTrimH);

        // 1. Horizontal WebP sprite strip
        const stripCanvas = document.createElement('canvas');
        stripCanvas.width = cellSize * loaded.length;
        stripCanvas.height = cellSize;
        const stripCtx = stripCanvas.getContext('2d');
        stripCtx.imageSmoothingEnabled = true;
        stripCtx.imageSmoothingQuality = 'high';

        const frameStats = [];
        for (let i = 0; i < loaded.length; i++) {
          const f = loaded[i];
          const drawW = Math.max(1, Math.round(f.trimW * sharedScale));
          const drawH = Math.max(1, Math.round(f.trimH * sharedScale));
          const cellX = i * cellSize;
          const dx = cellX + Math.round((cellSize - drawW) / 2);
          const dy = baselineY - drawH;

          if (!f.empty) {
            stripCtx.drawImage(
              f.canvas,
              f.minX,
              f.minY,
              f.trimW,
              f.trimH,
              dx,
              dy,
              drawW,
              drawH
            );
          }

          frameStats.push({
            index: f.index,
            time: f.time,
            empty: f.empty,
            trim: [f.trimW, f.trimH],
            drawn: [drawW, drawH]
          });
        }

        // 2. QA contact sheet over checkerboard background with F1..Fn labels
        const headerH = 40;
        const qaCanvas = document.createElement('canvas');
        qaCanvas.width = stripCanvas.width;
        qaCanvas.height = headerH + cellSize;
        const qaCtx = qaCanvas.getContext('2d');

        // Header bar
        qaCtx.fillStyle = '#181a20';
        qaCtx.fillRect(0, 0, qaCanvas.width, headerH);
        qaCtx.fillStyle = '#f4f6fa';
        qaCtx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        qaCtx.textBaseline = 'middle';
        qaCtx.fillText(
          `${outName} | ${loaded.length} frames (${stripCanvas.width}x${cellSize}) | colorkey sim=${similarity} blend=${blend} | baseline y=${baselineY}`,
          12,
          headerH / 2
        );

        // Checkerboard background
        const sq = 16;
        for (let y = 0; y < cellSize; y += sq) {
          for (let x = 0; x < stripCanvas.width; x += sq) {
            const dark = ((x / sq + y / sq) & 1) === 1;
            qaCtx.fillStyle = dark ? '#4b505c' : '#6c7280';
            qaCtx.fillRect(x, headerH + y, sq, sq);
          }
        }

        // Draw sprite strip on top of checkerboard
        qaCtx.drawImage(stripCanvas, 0, headerH);

        // Baseline guide line + cell separators + F1..Fn badges
        qaCtx.strokeStyle = 'rgba(255, 64, 160, 0.75)';
        qaCtx.lineWidth = 1;
        qaCtx.beginPath();
        qaCtx.moveTo(0, headerH + baselineY + 0.5);
        qaCtx.lineTo(qaCanvas.width, headerH + baselineY + 0.5);
        qaCtx.stroke();

        for (let i = 0; i < loaded.length; i++) {
          const x0 = i * cellSize;
          if (i > 0) {
            qaCtx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
            qaCtx.lineWidth = 1;
            qaCtx.beginPath();
            qaCtx.moveTo(x0 + 0.5, headerH);
            qaCtx.lineTo(x0 + 0.5, headerH + cellSize);
            qaCtx.stroke();
          }

          const label = `F${i + 1}`;
          qaCtx.fillStyle = 'rgba(15, 18, 24, 0.85)';
          qaCtx.fillRect(x0 + 8, headerH + 8, 42, 24);
          qaCtx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
          qaCtx.strokeRect(x0 + 8.5, headerH + 8.5, 41, 23);

          qaCtx.fillStyle = '#ffd166';
          qaCtx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
          qaCtx.textBaseline = 'middle';
          qaCtx.fillText(label, x0 + 18, headerH + 20);
        }

        const stripWebp = stripCanvas.toDataURL('image/webp', quality);
        const qaPng = qaCanvas.toDataURL('image/png');

        return {
          stripWebp,
          qaPng,
          stripWidth: stripCanvas.width,
          stripHeight: stripCanvas.height,
          sharedScale,
          frameStats
        };
      },
      {
        frames: payload,
        cellSize: opts.cell,
        baselineY: opts.baseline,
        quality: opts.quality,
        outName,
        similarity: opts.similarity,
        blend: opts.blend
      }
    );

    const webpPrefix = 'data:image/webp;base64,';
    const pngPrefix = 'data:image/png;base64,';
    if (!result.stripWebp.startsWith(webpPrefix)) {
      throw new Error('Browser failed to encode WebP sprite strip.');
    }
    if (!result.qaPng.startsWith(pngPrefix)) {
      throw new Error('Browser failed to encode PNG QA contact sheet.');
    }

    fs.mkdirSync(OUT_DIR, { recursive: true });
    const stripPath = path.join(OUT_DIR, `${outName}_strip.webp`);
    const qaPath = path.join(OUT_DIR, `${outName}_qa.png`);

    const stripBuf = Buffer.from(result.stripWebp.slice(webpPrefix.length), 'base64');
    const qaBuf = Buffer.from(result.qaPng.slice(pngPrefix.length), 'base64');
    fs.writeFileSync(stripPath, stripBuf);
    fs.writeFileSync(qaPath, qaBuf);

    return {
      stripPath,
      qaPath,
      stripBytes: stripBuf.length,
      qaBytes: qaBuf.length,
      ...result
    };
  } finally {
    await browser.close();
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    process.exit(0);
  }

  validateOpts(opts);

  const inputPath = path.resolve(process.cwd(), opts.input);
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Input video not found: ${inputPath}`);
  }

  const outName = opts.out || path.basename(inputPath, path.extname(inputPath));
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'veo-sprite-'));
  const ff = checkFfmpeg();

  try {
    let frameInfos;
    if (ff.available) {
      console.log(`[PACK] ffmpeg: ${ff.version}`);
      console.log(
        `[PACK] Extracting ${opts.frames} frames from ${path.relative(ROOT, inputPath)} ` +
          `(start=${opts.start}s, duration=${opts.duration}s, colorkey sim=${opts.similarity}, blend=${opts.blend})...`
      );
      frameInfos = extractFramesWithFfmpeg(inputPath, tempDir, opts);
    } else {
      console.log(
        `[PACK] ffmpeg not found on PATH — using headless Chromium <video> fallback (install ffmpeg anytime with: winget install Gyan.FFmpeg)`
      );
      console.log(
        `[PACK] Extracting ${opts.frames} frames from ${path.relative(ROOT, inputPath)} ` +
          `(start=${opts.start}s, duration=${opts.duration}s, colorkey sim=${opts.similarity}, blend=${opts.blend})...`
      );
      frameInfos = await extractFramesWithChromium(inputPath, tempDir, opts);
    }

    const packed = await packFrames(frameInfos, opts, outName);

    console.log(
      `[PACK] Strip: ${path.relative(ROOT, packed.stripPath)} (${packed.stripWidth}x${packed.stripHeight}, ${(packed.stripBytes / 1024).toFixed(1)} KB)`
    );
    console.log(
      `[PACK] QA:    ${path.relative(ROOT, packed.qaPath)} (${(packed.qaBytes / 1024).toFixed(1)} KB)`
    );
    console.log(`[PACK] Shared scale: ${packed.sharedScale.toFixed(4)}`);
    for (const s of packed.frameStats) {
      console.log(
        `  F${s.index} @ ${s.time.toFixed(2)}s | trim=${s.trim[0]}x${s.trim[1]} -> cell=${s.drawn[0]}x${s.drawn[1]}${s.empty ? ' [EMPTY]' : ''}`
      );
    }
    if (opts.keepTemp) {
      console.log(`[PACK] Kept temp frames in: ${tempDir}`);
    }
  } finally {
    if (!opts.keepTemp) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  }
}

main().catch(err => {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
});
