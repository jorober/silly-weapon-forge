/* ============================================================================
   SILLY WEAPON FORGE v3 - SHARED PALETTE, UTILITIES & SPRITE REGISTRIES
============================================================================ */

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
