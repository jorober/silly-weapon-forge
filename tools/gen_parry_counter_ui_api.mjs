#!/usr/bin/env node
// Silly Weapon Forge v1.0 - Parry & Counter Tactile Button 3x3 Sheet Generator (Nano Banana 3)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const MODEL = 'gemini-nano-banana-3';
const OUT_PATH = path.join(ROOT, 'assets', 'hd_phase3_sheets', 'ui_parry_counter_buttons_3x3.jpg');

function getApiKey() {
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) return process.env.GEMINI_API_KEY.trim();
  if (process.env.GOOGLE_API_KEY && process.env.GOOGLE_API_KEY.trim()) return process.env.GOOGLE_API_KEY.trim();
  if (process.platform === 'win32') {
    try {
      const val = execFileSync(
        'powershell.exe',
        ['-NoProfile', '-Command', "[Environment]::GetEnvironmentVariable('GEMINI_API_KEY','User')"],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
      ).trim();
      if (val) return val;
    } catch {}
  }
  throw new Error('GEMINI_API_KEY not found in environment or Windows User env vars.');
}

function extractImageFromInteraction(data) {
  const steps = Array.isArray(data?.steps) ? data.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    if (step?.type !== 'model_output') continue;
    const content = Array.isArray(step.content) ? step.content : [];
    for (const item of content) {
      if (item?.type === 'image' && item?.data) {
        return { mimeType: item.mime_type || item.mimeType || 'image/jpeg', buffer: Buffer.from(item.data, 'base64') };
      }
    }
  }
  const outputs = Array.isArray(data?.outputs) ? data.outputs : [];
  for (const item of outputs) {
    if (item?.type === 'image' && item?.data) {
      return { mimeType: item.mime_type || item.mimeType || 'image/jpeg', buffer: Buffer.from(item.data, 'base64') };
    }
  }
  return null;
}

const prompt = `Generate ONE single 1:1 square high-resolution 3x3 sprite sheet containing EXACTLY NINE (9) completely separate floating game UI button sprites arranged cleanly in a 3-column by 3-row grid:
ROW 1 (Left, Center, Right) | ROW 2 (Left, Center, Right) | ROW 3 (Left, Center, Right).

STYLE MATCH (MANDATORY):
Match the attached forged gunmetal-iron and chunky riveted brass frame images 100% — Saturday-Morning HD Cartoon (Bold Ink & Cel-Shaded, Brawl Stars / Cuphead 2D icon craft, crisp smooth vector-inked cartoon art, NOT pixel art). Bold dark plum-black (#120D1D) outer ink outlines, vibrant saturated colors, crisp two-tone cel-shading, glossy white comic specular highlights.

EXACT 9 SPRITES (3x3 GRID):
- ROW 1 LEFT (parry_node_idle): Forged gunmetal-iron octagonal bezel button with 4 tiny brass corner rivets housing a raised dark indigo crystal dome at rest, tactile fantasy rune-button feel.
- ROW 1 CENTER (parry_node_cue): Same exact octagonal forged iron-and-brass bezel button, but the central crystal dome is blazing molten amber-gold with bright white cartoon sparkle glints (watch/cue state).
- ROW 1 RIGHT (parry_node_active): Same exact octagonal forged iron-and-brass bezel button, visibly pressed/recessed inward into its collar and glowing bright electric cyan-turquoise with crisp white specular crescent (swiped/activated state).
- ROW 2 LEFT (counter_btn_idle): Chunky tactile round-beveled medieval arcade plunger button viewed slightly from above so it has a thick raised 3D underside lip — hammered brass outer collar with rivets and a plump glossy deep crimson-plum domed button cap ready to be clicked/pushed.
- ROW 2 CENTER (counter_btn_cue): Same chunky raised brass-collared arcade-fantasy plunger button, but the domed cap is lit up bright fiery amber-gold with glossy white specular pop (listen cue state).
- ROW 2 RIGHT (counter_btn_pressed): Same brass-collared arcade-fantasy button, physically slammed/pressed all the way down so the raised 3D lip is gone and the glowing golden-white cap sits flush inside the brass collar (active click state).
- ROW 3 LEFT (counter_btn_done): Same brass-collared button in a cooled, spent dark slate-iron state, slightly recessed and muted so active buttons stand out.
- ROW 3 CENTER (counter_btn_wrong): Same brass-collared button in a brief slapstick error state — cracked crimson-red cap with cartoon jagged crack lines and bright red-orange spark ticks.
- ROW 3 RIGHT (brace_pip_gem): Small faceted hexagonal forged-gold and glowing cyan shield-gem emblem with bold #120D1D ink outline and comic specular shine.

LAYOUT & TECHNICAL SPEC (STRICT):
- Aspect ratio: 1:1 square (2048x2048).
- Generous wide empty #F6F3EC outer margin AND wide clean #F6F3EC gutters separating all 9 cells so NO parts, sparks, or glows ever touch or cross into another cell.
- Backdrop: 100% uniform, flat, solid warm off-white (#F6F3EC) across the entire canvas.
- STRICTLY FORBIDDEN: NO grid lines, NO dividing lines, NO boxes, NO frames, NO ground/cast shadows underneath, NO readable text, NO letters, NO numbers, NO watermarks.`;

async function main() {
  const apiKey = getApiKey();
  const ref1 = path.join(ROOT, 'assets', 'webp', 'ui', 'ui_parry_frame.webp');
  const ref2 = path.join(ROOT, 'assets', 'webp', 'ui', 'ui_counter_frame.webp');

  const input = [];
  if (fs.existsSync(ref1)) input.push({ type: 'image', mime_type: 'image/webp', data: fs.readFileSync(ref1).toString('base64') });
  if (fs.existsSync(ref2)) input.push({ type: 'image', mime_type: 'image/webp', data: fs.readFileSync(ref2).toString('base64') });
  input.push({ type: 'text', text: prompt });

  const body = {
    model: MODEL,
    input,
    response_modalities: ['image'],
    generation_config: { thinking_level: 'medium' },
    response_format: { type: 'image', aspect_ratio: '1:1', image_size: '2K', mime_type: 'image/jpeg' },
    store: false,
  };

  console.log('Generating 3x3 Parry & Counter tactile button sheet via Nano Banana 3...');
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey,
      'Content-Type': 'application/json',
      'Api-Revision': '2026-05-20',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`HTTP ${res.status}: ${txt.slice(0, 600)}`);
  }
  const data = await res.json();
  const img = extractImageFromInteraction(data);
  if (!img) throw new Error('No image in API response: ' + JSON.stringify(data).slice(0, 400));
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, img.buffer);
  console.log(`Saved ${OUT_PATH} (${(img.buffer.length / 1024).toFixed(1)} KB, ${img.mimeType})`);
}

main().catch(err => {
  console.error('ERROR:', err.message || err);
  process.exit(1);
});
