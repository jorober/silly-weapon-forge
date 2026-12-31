/* ============================================================================
   SILLY WEAPON FORGE v3 - SHARED PALETTE, UTILITIES & SPRITE REGISTRIES
============================================================================ */

// Spec-compliant roundRect polyfill for iOS < 16 Safari & older Android WebViews
if (
  typeof CanvasRenderingContext2D !== "undefined" &&
  CanvasRenderingContext2D.prototype &&
  typeof CanvasRenderingContext2D.prototype.roundRect !== "function"
) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, radii) {
    if (typeof w !== "number" || typeof h !== "number") return;
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    const norm = (r) => {
      const rx = (r && typeof r === "object") ? Math.max(0, Number(r.x) || 0) : Math.max(0, Number(r) || 0);
      const ry = (r && typeof r === "object") ? Math.max(0, Number(r.y) || 0) : rx;
      return [rx, ry];
    };
    const arr = Array.isArray(radii) ? radii : (radii == null ? [0] : [radii]);
    let tl, tr, br, bl;
    if (arr.length === 1) { tl = tr = br = bl = norm(arr[0]); }
    else if (arr.length === 2) { tl = br = norm(arr[0]); tr = bl = norm(arr[1]); }
    else if (arr.length === 3) { tl = norm(arr[0]); tr = bl = norm(arr[1]); br = norm(arr[2]); }
    else { tl = norm(arr[0]); tr = norm(arr[1]); br = norm(arr[2]); bl = norm(arr[3]); }
    const s = Math.min(1,
      w / Math.max(1e-6, tl[0] + tr[0]),
      w / Math.max(1e-6, br[0] + bl[0]),
      h / Math.max(1e-6, tl[1] + bl[1]),
      h / Math.max(1e-6, tr[1] + br[1])
    );
    const sc = (p) => [p[0] * s, p[1] * s];
    tl = sc(tl); tr = sc(tr); br = sc(br); bl = sc(bl);
    this.moveTo(x + tl[0], y);
    this.lineTo(x + w - tr[0], y);
    if (tr[0] > 0 || tr[1] > 0) this.ellipse(x + w - tr[0], y + tr[1], tr[0], tr[1], 0, -Math.PI / 2, 0);
    this.lineTo(x + w, y + h - br[1]);
    if (br[0] > 0 || br[1] > 0) this.ellipse(x + w - br[0], y + h - br[1], br[0], br[1], 0, 0, Math.PI / 2);
    this.lineTo(x + bl[0], y + h);
    if (bl[0] > 0 || bl[1] > 0) this.ellipse(x + bl[0], y + h - bl[1], bl[0], bl[1], 0, Math.PI / 2, Math.PI);
    this.lineTo(x, y + tl[1]);
    if (tl[0] > 0 || tl[1] > 0) this.ellipse(x + tl[0], y + tl[1], tl[0], tl[1], 0, Math.PI, Math.PI * 1.5);
    this.closePath();
  };
}

function pairKey(a, b) {
  return [a, b].sort().join("+");
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

// Exact 36-color single-char retro arcade palette ("." = transparent)
const PAL = {
  ".": null,
  "k": "#120d1d", "w": "#ffffff", "W": "#e8e4f5", "s": "#cfd6e6",
  "g": "#7f8fa6", "d": "#464d63", "D": "#262938", "b": "#a86432",
  "n": "#6e3d1c", "t": "#e6b87d", "T": "#c48e54", "r": "#ff4d5a",
  "m": "#a81d2c", "R": "#ff858d", "o": "#ff9f43", "O": "#d96b14",
  "y": "#ffd447", "Y": "#fff3a1", "G": "#c99212", "e": "#5ce1e6",
  "E": "#a8f9ff", "u": "#3b82f6", "i": "#1d3b8b", "U": "#7db2ff",
  "p": "#ff79c6", "P": "#ffb8e2", "v": "#9b5de5", "V": "#5c2d91",
  "l": "#6ee787", "L": "#b4ff6b", "f": "#259944", "F": "#155729",
  "c": "#8f563b", "a": "#00c49a", "z": "#ff2a85"
};

const ITEM_SPRITES = {};
const CUSTOMER_SPRITES = {};
const STAR_WEAPON_SPRITES = {};
