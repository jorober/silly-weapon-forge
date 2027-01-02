/* ============================================================================
   SILLY WEAPON FORGE v3 - SPRITE ENGINE & PROCEDURAL FUSION RENDERER
   Plain ES6 browser script (no imports/exports, relies on palette.js globals).
   ============================================================================ */

/* ----------------------------------------------------------------------------
   SPRITE ENGINE (Caches crisp offscreen canvases & scaled PNG data URLs)
   ---------------------------------------------------------------------------- */
const SpriteEngine = (function () {
  const itemCanvasCache = {};
  const itemURLCache = {};
  const hdItemImgCache = {};
  const hdUiImgCache = {};
  const hdVfxImgCache = {};
  const customerCanvasCache = {};
  const customerURLCache = {};

  function isDataURI(u) {
    return typeof u === "string" && u.indexOf("data:") === 0;
  }

  function hasUIArt(key) {
    return !!(key && typeof HD_UI_ART !== "undefined" && HD_UI_ART && HD_UI_ART[key]);
  }

  function getUIArtURL(key) {
    return hasUIArt(key) ? HD_UI_ART[key] : "";
  }

  function getUIArtImage(key) {
    if (!hasUIArt(key)) return null;
    let img = hdUiImgCache[key];
    if (!img && typeof Image !== "undefined") {
      img = new Image();
      img.src = HD_UI_ART[key];
      hdUiImgCache[key] = img;
    }
    return (img && img.complete && img.naturalWidth > 0) ? img : null;
  }

  function hasVfxArt(key) {
    return !!(key && typeof HD_VFX_ART !== "undefined" && HD_VFX_ART && HD_VFX_ART[key]);
  }

  function getVfxArtImage(key) {
    if (!hasVfxArt(key)) return null;
    let img = hdVfxImgCache[key];
    if (!img && typeof Image !== "undefined") {
      img = new Image();
      img.onload = function () {
        if (typeof FusionRenderer !== "undefined" && FusionRenderer.invalidateVfxSnapshots) {
          FusionRenderer.invalidateVfxSnapshots();
        }
      };
      img.src = HD_VFX_ART[key];
      hdVfxImgCache[key] = img;
    }
    return (img && img.complete && img.naturalWidth > 0) ? img : null;
  }

  function preloadVfxArt() {
    if (typeof HD_VFX_ART === "undefined" || !HD_VFX_ART || typeof Image === "undefined") return;
    for (const vKey in HD_VFX_ART) {
      if (!Object.prototype.hasOwnProperty.call(HD_VFX_ART, vKey)) continue;
      if (!hdVfxImgCache[vKey]) {
        const img = new Image();
        img.src = HD_VFX_ART[vKey];
        hdVfxImgCache[vKey] = img;
      }
    }
  }

  const _idleImgQueue = [];
  let _idleImgTimer = null;
  let _idleImgLoadBound = false;
  function pumpIdleImgQueue() {
    _idleImgTimer = null;
    if (!_idleImgQueue.length || typeof Image === "undefined") return;
    const batch = _idleImgQueue.splice(0, 8);
    for (let i = 0; i < batch.length; i++) {
      const job = batch[i];
      if (!job.cache[job.key]) {
        const img = new Image();
        if (job.onload) img.onload = job.onload;
        img.src = job.url;
        job.cache[job.key] = img;
      }
    }
    if (_idleImgQueue.length) {
      if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
        _idleImgTimer = window.requestIdleCallback(pumpIdleImgQueue, { timeout: 250 });
      } else {
        _idleImgTimer = setTimeout(pumpIdleImgQueue, 45);
      }
    }
  }
  function queueIdleImage(cache, key, url, onload) {
    if (!url || cache[key] || typeof Image === "undefined") return;
    if (isDataURI(url)) {
      const pre = new Image();
      if (onload) pre.onload = onload;
      pre.src = url;
      cache[key] = pre;
      return;
    }
    _idleImgQueue.push({ cache, key, url, onload });
    if (!_idleImgLoadBound && typeof window !== "undefined" && typeof window.addEventListener === "function") {
      _idleImgLoadBound = true;
      const kick = () => {
        if (!_idleImgTimer && _idleImgQueue.length) {
          _idleImgTimer = setTimeout(pumpIdleImgQueue, 180);
        }
      };
      if (typeof document !== "undefined" && document.readyState === "complete") kick();
      else window.addEventListener("load", kick, { once: true });
    } else if (!_idleImgTimer && (typeof document === "undefined" || document.readyState === "complete")) {
      _idleImgTimer = setTimeout(pumpIdleImgQueue, 45);
    }
  }

  if (typeof HD_UI_ART !== "undefined" && HD_UI_ART && typeof Image !== "undefined") {
    const DUMMY_STAGE_RE = /^dummy_[a-z]+_(scuffed|battered|thread|obliterated|wreckage)$/;
    const CORE_CHROME_RE = /^(ui_game_logo|ui_coin|ui_settings|nav_|el_|mut_)/;
    for (const uiKey in HD_UI_ART) {
      if (!Object.prototype.hasOwnProperty.call(HD_UI_ART, uiKey)) continue;
      const uiUrl = HD_UI_ART[uiKey];
      if (!isDataURI(uiUrl) && DUMMY_STAGE_RE.test(uiKey)) continue; // DummyArena.setDummy preloads active dummy stages
      if (isDataURI(uiUrl) || CORE_CHROME_RE.test(uiKey)) {
        const preUi = new Image();
        preUi.src = uiUrl;
        hdUiImgCache[uiKey] = preUi;
      } else {
        queueIdleImage(hdUiImgCache, uiKey, uiUrl, null);
      }
    }
  }

  function hasHDItem(id) {
    return !!(id && typeof HD_ITEM_ART !== "undefined" && HD_ITEM_ART && HD_ITEM_ART[id]);
  }

  function hasHDCustomer(id) {
    return !!(id && typeof HD_CUSTOMER_ART !== "undefined" && HD_CUSTOMER_ART && HD_CUSTOMER_ART[id]);
  }

  function getHDCustomerURL(id) {
    return hasHDCustomer(id) ? HD_CUSTOMER_ART[id] : "";
  }

  function getHDItemURL(id) {
    return hasHDItem(id) ? HD_ITEM_ART[id] : "";
  }

  function getHDItemImage(id) {
    if (!hasHDItem(id)) return null;
    let img = hdItemImgCache[id];
    if (!img && typeof Image !== "undefined") {
      img = new Image();
      img.onload = function () {
        for (const ck in itemCanvasCache) {
          if (ck.indexOf(id + "@") === 0) delete itemCanvasCache[ck];
        }
        if (typeof FusionRenderer !== "undefined" && FusionRenderer.invalidateItemCaches) {
          FusionRenderer.invalidateItemCaches(id);
        }
      };
      img.src = HD_ITEM_ART[id];
      hdItemImgCache[id] = img;
    }
    return (img && img.complete && img.naturalWidth > 0) ? img : null;
  }

  if (typeof HD_ITEM_ART !== "undefined" && HD_ITEM_ART && typeof Image !== "undefined") {
    for (const hiKey in HD_ITEM_ART) {
      if (!Object.prototype.hasOwnProperty.call(HD_ITEM_ART, hiKey)) continue;
      const hiUrl = HD_ITEM_ART[hiKey];
      if (!isDataURI(hiUrl) && typeof ITEMS !== "undefined" && Array.isArray(ITEMS)) {
        const meta = ITEMS.find(function (it) { return it.id === hiKey; });
        if (meta && meta.tier > 2) continue; // Lazy-load T3-T5 WebP items on demand
      }
      queueIdleImage(hdItemImgCache, hiKey, hiUrl, null);
    }
  }

  function createCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function renderGrid(grid, scale) {
    const s = Math.max(1, Math.floor(scale || 1));
    if (!grid || !grid.length || !grid[0]) {
      return createCanvas(16 * s, 16 * s);
    }
    const rows = grid.length;
    const cols = grid[0].length;
    const canvas = createCanvas(cols * s, rows * s);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < rows; y++) {
      const row = grid[y];
      if (!row) continue;
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === ".") continue;
        const hex = (typeof PAL !== "undefined" && PAL[ch]) ? PAL[ch] : null;
        if (!hex) continue;
        ctx.fillStyle = hex;
        ctx.fillRect(x * s, y * s, s, s);
      }
    }
    return canvas;
  }

  function getItemCanvas(id, scale) {
    const s = Math.max(1, Math.floor(scale || 1));
    const hdImg = getHDItemImage(id);
    if (hdImg) {
      const ck = id + "@hd@" + s;
      if (itemCanvasCache[ck]) return itemCanvasCache[ck];
      const dim = Math.max(48, 16 * s);
      const canvas = createCanvas(dim, dim);
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(hdImg, 0, 0, dim, dim);
      itemCanvasCache[ck] = canvas;
      return canvas;
    }
    const ck = id + "@" + s;
    if (itemCanvasCache[ck]) return itemCanvasCache[ck];
    const grid = (typeof ITEM_SPRITES !== "undefined") ? ITEM_SPRITES[id] : null;
    const canvas = renderGrid(grid, s);
    itemCanvasCache[ck] = canvas;
    return canvas;
  }

  function getItemURL(id, scale) {
    if (hasHDItem(id)) return HD_ITEM_ART[id];
    const s = Math.max(1, Math.floor(scale || 4));
    const ck = id + "@" + s;
    if (itemURLCache[ck]) return itemURLCache[ck];
    const url = getItemCanvas(id, s).toDataURL("image/png");
    itemURLCache[ck] = url;
    return url;
  }

  function getCustomerCanvas(id, scale) {
    const s = Math.max(1, Math.floor(scale || 1));
    const ck = id + "@" + s;
    if (customerCanvasCache[ck]) return customerCanvasCache[ck];
    const grid = (typeof CUSTOMER_SPRITES !== "undefined") ? CUSTOMER_SPRITES[id] : null;
    const canvas = renderGrid(grid, s);
    customerCanvasCache[ck] = canvas;
    return canvas;
  }

  function getCustomerURL(id, scale, mood) {
    if ((mood === "defeat" || mood === "ko_cry") && hasHDCustomer(id + "_defeat")) return HD_CUSTOMER_ART[id + "_defeat"];
    if ((mood === "duress" || mood === "battered") && hasHDCustomer(id + "_duress")) return HD_CUSTOMER_ART[id + "_duress"];
    if ((mood === "winning" || mood === "win_gloat") && hasHDCustomer(id + "_winning")) return HD_CUSTOMER_ART[id + "_winning"];
    if (hasHDCustomer(id)) return HD_CUSTOMER_ART[id];
    const s = Math.max(1, Math.floor(scale || 4));
    const ck = id + "@" + s;
    if (customerURLCache[ck]) return customerURLCache[ck];
    const url = getCustomerCanvas(id, s).toDataURL("image/png");
    customerURLCache[ck] = url;
    return url;
  }

  function getCustomerDefeatURL(id) {
    return getCustomerURL(id, 4, "defeat");
  }

  function clearCaches() {
    [itemCanvasCache, itemURLCache, customerCanvasCache, customerURLCache].forEach(function (map) {
      for (const k in map) {
        if (Object.prototype.hasOwnProperty.call(map, k)) delete map[k];
      }
    });
  }

  return {
    renderGrid: renderGrid,
    hasUIArt: hasUIArt,
    getUIArtURL: getUIArtURL,
    getUIArtImage: getUIArtImage,
    hasVfxArt: hasVfxArt,
    getVfxArtImage: getVfxArtImage,
    preloadVfxArt: preloadVfxArt,
    queueIdleImage: queueIdleImage,
    hasHDItem: hasHDItem,
    hasHDCustomer: hasHDCustomer,
    getHDCustomerURL: getHDCustomerURL,
    getHDItemURL: getHDItemURL,
    getHDItemImage: getHDItemImage,
    getItemCanvas: getItemCanvas,
    getItemURL: getItemURL,
    getCustomerCanvas: getCustomerCanvas,
    getCustomerURL: getCustomerURL,
    getCustomerDefeatURL: getCustomerDefeatURL,
    clearCaches: clearCaches
  };
})();

/* ----------------------------------------------------------------------------
   FUSION RENDERER (10 Chassis x 16 Motifs x 10 Textures + Unified 1px Outline)
   ---------------------------------------------------------------------------- */
const FusionRenderer = (function () {
  const OUTLINE_COLOR = "#120d1d";
  const baseCanvasCache = {};
  const snapshotURLCache = {};
  const hdImgCache = {};
  const contraptionCanvasCache = {};
  const contraptionCanvasOrder = [];
  const contraptionURLCache = {};
  const contraptionURLOrder = [];
  const hybridCanvasCache = {};
  const hybridCanvasOrder = [];
  const snapshotURLOrder = [];

  function lruGet(map, order, key) {
    if (!Object.prototype.hasOwnProperty.call(map, key)) return undefined;
    const idx = order.indexOf(key);
    if (idx !== -1) { order.splice(idx, 1); order.push(key); }
    return map[key];
  }

  function lruPut(map, order, maxSize, key, val) {
    if (Object.prototype.hasOwnProperty.call(map, key)) {
      const idx = order.indexOf(key);
      if (idx !== -1) order.splice(idx, 1);
    } else if (order.length >= maxSize) {
      const oldest = order.shift();
      if (oldest != null) delete map[oldest];
    }
    map[key] = val;
    order.push(key);
    return val;
  }

  function hasHDArt(key) {
    return !!(key && typeof HD_WEAPON_ART !== "undefined" && HD_WEAPON_ART && HD_WEAPON_ART[key]);
  }

  function parsePairIds(key) {
    if (!key || typeof key !== "string") return null;
    if (key.indexOf("f1:") === 0 || key.indexOf("f2:") === 0) return null;
    const plus = key.indexOf("+");
    if (plus <= 0) return null;
    return [key.slice(0, plus), key.slice(plus + 1)];
  }

  function hasHDContraption(key) {
    if (!key || hasHDArt(key)) return false;
    const pair = parsePairIds(key);
    if (!pair) return false;
    return SpriteEngine.hasHDItem(pair[0]) || SpriteEngine.hasHDItem(pair[1]);
  }

  function hasHDVisual(keyOrWeapon) {
    if (keyOrWeapon && typeof keyOrWeapon === "object") {
      if (keyOrWeapon.fusionDepth >= 1 && keyOrWeapon.parents) return true;
      return hasHDArt(keyOrWeapon.key) || hasHDContraption(keyOrWeapon.key);
    }
    return hasHDArt(keyOrWeapon) || hasHDContraption(keyOrWeapon);
  }

  function getHDArtURL(key) {
    if (hasHDArt(key)) return HD_WEAPON_ART[key];
    if (hasHDContraption(key)) return getContraptionURL(key);
    return "";
  }

  function isStarterPair(key) {
    const pair = parsePairIds(key);
    if (!pair || typeof ITEMS === "undefined" || !Array.isArray(ITEMS)) return false;
    const itA = ITEMS.find(function (it) { return it.id === pair[0]; });
    const itB = ITEMS.find(function (it) { return it.id === pair[1]; });
    return !!(itA && itA.starter && itB && itB.starter);
  }

  function getHDImage(key) {
    if (!hasHDArt(key)) return null;
    let img = hdImgCache[key];
    if (!img) {
      img = new Image();
      img.onload = function () {
        for (const k in snapshotURLCache) {
          if (k.indexOf(key) !== -1) delete snapshotURLCache[k];
        }
        for (const hk in hybridCanvasCache) {
          if (hk.indexOf(key) !== -1) delete hybridCanvasCache[hk];
        }
      };
      img.src = HD_WEAPON_ART[key];
      hdImgCache[key] = img;
    }
    return (img.complete && img.naturalWidth > 0) ? img : null;
  }

  function invalidateItemCaches(itemId) {
    if (!itemId) return;
    for (const k in contraptionCanvasCache) {
      if (k.indexOf(itemId) !== -1) delete contraptionCanvasCache[k];
    }
    for (const u in contraptionURLCache) {
      if (u.indexOf(itemId) !== -1) delete contraptionURLCache[u];
    }
    for (const s in snapshotURLCache) {
      if (s.indexOf(itemId) !== -1) delete snapshotURLCache[s];
    }
    for (const h in hybridCanvasCache) {
      if (h.indexOf(itemId) !== -1) delete hybridCanvasCache[h];
    }
  }

  function isWeaponArtReady(w) {
    if (!w) return true;
    if (w.fusionDepth >= 1 && Array.isArray(w.parents) && w.parents.length >= 2) {
      const p0 = typeof hydrateWeaponSpec === "function" ? hydrateWeaponSpec(w.parents[0]) : w.parents[0];
      const p1 = typeof hydrateWeaponSpec === "function" ? hydrateWeaponSpec(w.parents[1]) : w.parents[1];
      return isWeaponArtReady(p0) && isWeaponArtReady(p1);
    }
    if (w.key && hasHDArt(w.key)) return !!getHDImage(w.key);
    if (w.key && hasHDContraption(w.key)) {
      const pair = parsePairIds(w.key);
      if (!pair) return true;
      const r0 = !pair[0] || !SpriteEngine.hasHDItem(pair[0]) || !!SpriteEngine.getHDItemImage(pair[0]);
      const r1 = !pair[1] || !SpriteEngine.hasHDItem(pair[1]) || !!SpriteEngine.getHDItemImage(pair[1]);
      return !!(r0 && r1);
    }
    return true;
  }

  function preloadWeapon(weapon, onReady) {
    if (!weapon) return;
    const pendingImgs = [];
    function collect(w) {
      if (!w) return;
      if (w.key && hasHDArt(w.key)) {
        getHDImage(w.key);
        const im = hdImgCache[w.key];
        if (im && !im.complete) pendingImgs.push(im);
      }
      if (Array.isArray(w.items)) {
        for (let i = 0; i < w.items.length; i++) {
          if (SpriteEngine.getHDItemImage) SpriteEngine.getHDItemImage(w.items[i]);
        }
      }
      if (Array.isArray(w.parents)) {
        for (let p = 0; p < w.parents.length; p++) {
          collect(typeof hydrateWeaponSpec === "function" ? hydrateWeaponSpec(w.parents[p]) : w.parents[p]);
        }
      }
    }
    collect(weapon);
    if (typeof onReady === "function" && pendingImgs.length > 0) {
      let rem = pendingImgs.length;
      const done = () => {
        rem--;
        if (rem <= 0) {
          try { onReady(); } catch (_) {}
        }
      };
      for (let i = 0; i < pendingImgs.length; i++) {
        pendingImgs[i].addEventListener("load", done, { once: true });
        pendingImgs[i].addEventListener("error", done, { once: true });
      }
    }
  }

  // ---- 6-Archetype HD Contraption Composer (Non-Star Fusions of HD Base Items) ----
  function hashPairStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function pickContraptionSpec(key) {
    const pair = parsePairIds(key);
    if (!pair) return null;
    const item0 = lookupItem(pair[0]);
    const item1 = lookupItem(pair[1]);
    if (!item0 || !item1) return null;
    const has0 = SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(item0.id);
    const has1 = SpriteEngine.hasHDItem && SpriteEngine.hasHDItem(item1.id);
    if (!has0 && !has1) return null;
    const img0 = has0 ? SpriteEngine.getHDItemImage(item0.id) : SpriteEngine.getItemCanvas(item0.id, 7);
    const img1 = has1 ? SpriteEngine.getHDItemImage(item1.id) : SpriteEngine.getItemCanvas(item1.id, 7);
    if (!img0 || !img1) return null;

    const h = hashPairStr(key);
    const swap = (item1.power || 0) > (item0.power || 0) || ((item1.power || 0) === (item0.power || 0) && (h & 1) === 1);
    const primary = swap ? item1 : item0;
    const secondary = swap ? item0 : item1;
    const pImg = swap ? img1 : img0;
    const sImg = swap ? img0 : img1;

    const c = primary.chassis || "";
    const sc = secondary.chassis || "";
    let arch = "pod_bundle";
    if (c === "chucks" || sc === "chucks" || primary.motion === "spin") arch = "chain_pair";
    else if (c === "sling" || sc === "sling") arch = "sling_pouch";
    else if (c === "launcher" || c === "blaster") arch = "barrel_ammo";
    else if (c === "shield") arch = "shield_strap";
    else if (c === "bat" || c === "staff" || c === "blade") arch = "swing_mount";

    return { primary: primary, secondary: secondary, pImg: pImg, sImg: sImg, arch: arch, h: h };
  }

  function drawDuctTapeStrip(ctx, cx, cy, len, thick, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const hw = len / 2;
    const hh = thick / 2;
    ctx.fillStyle = OUTLINE_COLOR;
    ctx.fillRect(-hw - 2, -hh - 2, len + 4, thick + 4);
    ctx.fillStyle = "#9aa6b5";
    ctx.fillRect(-hw, -hh, len, thick);
    ctx.fillStyle = "#d9e2ec";
    ctx.fillRect(-hw + 2, -hh + 1, len - 4, Math.max(2, thick * 0.42));
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-hw + 4, -hh + 2, Math.max(4, len * 0.35), 2);
    ctx.restore();
  }

  function drawDuctTapeX(ctx, cx, cy, len, thick, tilt) {
    drawDuctTapeStrip(ctx, cx, cy, len, thick, (tilt || 0) + 0.52);
    drawDuctTapeStrip(ctx, cx, cy, len, thick, (tilt || 0) - 0.52);
  }

  function drawRotatedItem(ctx, img, cx, cy, size, angle, flipX) {
    ctx.save();
    ctx.translate(cx, cy);
    if (angle) ctx.rotate(angle);
    if (flipX) ctx.scale(-1, 1);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  function drawCartoonChainArc(ctx, x0, y0, x1, y1, sag) {
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const mx = x0 + (x1 - x0) * t;
      const my = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * sag;
      const ang = Math.atan2((y1 - y0) - Math.cos(t * Math.PI) * sag * 2, x1 - x0);
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(ang);
      ctx.fillStyle = OUTLINE_COLOR;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = (i % 2 === 0) ? "#adb9c7" : "#7c8899";
      ctx.beginPath();
      ctx.ellipse(0, 0, 9.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = OUTLINE_COLOR;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.5, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function getHDContraptionCanvas(key) {
    if (!hasHDContraption(key)) return null;
    const cached = lruGet(contraptionCanvasCache, contraptionCanvasOrder, key);
    if (cached) return cached;
    const spec = pickContraptionSpec(key);
    if (!spec) return null;

    const dim = 256;
    const c = document.createElement("canvas");
    c.width = dim;
    c.height = dim;
    const ctx = c.getContext("2d");
    const u = dim / 192;
    const jitter = ((spec.h % 9) - 4) * 0.025;

    if (spec.arch === "swing_mount") {
      drawRotatedItem(ctx, spec.pImg, 90 * u, 102 * u, 134 * u, -0.06 + jitter, false);
      drawRotatedItem(ctx, spec.sImg, 130 * u, 58 * u, 82 * u, 0.34 + jitter, false);
      drawDuctTapeX(ctx, 114 * u, 74 * u, 42 * u, 11 * u, 0.12);
    } else if (spec.arch === "chain_pair") {
      drawCartoonChainArc(ctx, 64 * u, 50 * u, 128 * u, 50 * u, 24 * u);
      drawRotatedItem(ctx, spec.pImg, 64 * u, 112 * u, 88 * u, -0.32 + jitter, false);
      drawRotatedItem(ctx, spec.sImg, 128 * u, 112 * u, 88 * u, 0.32 - jitter, true);
      drawDuctTapeStrip(ctx, 65 * u, 70 * u, 24 * u, 8 * u, -0.25);
      drawDuctTapeStrip(ctx, 127 * u, 70 * u, 24 * u, 8 * u, 0.25);
    } else if (spec.arch === "sling_pouch") {
      // Elastic tension bands behind & across the payload
      ctx.save();
      ctx.strokeStyle = OUTLINE_COLOR;
      ctx.lineWidth = 10 * u;
      ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(46 * u, 64 * u); ctx.lineTo(132 * u, 54 * u); ctx.lineTo(74 * u, 136 * u); ctx.stroke();
      ctx.strokeStyle = "#ff79c6";
      ctx.lineWidth = 5 * u;
      ctx.beginPath(); ctx.moveTo(46 * u, 64 * u); ctx.lineTo(132 * u, 54 * u); ctx.lineTo(74 * u, 136 * u); ctx.stroke();
      ctx.restore();
      drawRotatedItem(ctx, spec.pImg, 84 * u, 106 * u, 128 * u, jitter, false);
      drawRotatedItem(ctx, spec.sImg, 130 * u, 56 * u, 82 * u, 0.18, false);
      drawDuctTapeStrip(ctx, 106 * u, 80 * u, 36 * u, 10 * u, -0.65);
    } else if (spec.arch === "barrel_ammo") {
      drawRotatedItem(ctx, spec.pImg, 84 * u, 104 * u, 134 * u, -0.05 + jitter, false);
      drawRotatedItem(ctx, spec.sImg, 138 * u, 56 * u, 78 * u, 0.25, false);
      drawDuctTapeX(ctx, 114 * u, 78 * u, 38 * u, 10 * u, -0.15);
    } else if (spec.arch === "shield_strap") {
      drawRotatedItem(ctx, spec.pImg, 96 * u, 98 * u, 144 * u, jitter * 0.6, false);
      drawRotatedItem(ctx, spec.sImg, 110 * u, 88 * u, 92 * u, 0.22 - jitter, false);
      drawDuctTapeX(ctx, 104 * u, 96 * u, 56 * u, 11 * u, 0.08);
    } else {
      drawRotatedItem(ctx, spec.pImg, 82 * u, 106 * u, 126 * u, -0.12 + jitter, false);
      drawRotatedItem(ctx, spec.sImg, 120 * u, 72 * u, 100 * u, 0.26 - jitter, false);
      drawDuctTapeX(ctx, 102 * u, 90 * u, 50 * u, 11 * u, 0.05);
    }

    return lruPut(contraptionCanvasCache, contraptionCanvasOrder, 32, key, c);
  }

  function getContraptionURL(key) {
    const cached = lruGet(contraptionURLCache, contraptionURLOrder, key);
    if (cached) return cached;
    const c = getHDContraptionCanvas(key);
    if (!c) return "";
    const url = c.toDataURL("image/png");
    return lruPut(contraptionURLCache, contraptionURLOrder, 32, key, url);
  }

  function renderParentCanvas(wSpec, targetDim) {
    const out = document.createElement("canvas");
    out.width = targetDim;
    out.height = targetDim;
    const octx = out.getContext("2d");
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = "high";
    if (!wSpec) return out;
    if (wSpec.fusionDepth >= 1 && wSpec.parents) {
      const sub = getHybridWeaponCanvas(wSpec);
      if (sub) octx.drawImage(sub, 0, 0, targetDim, targetDim);
      return out;
    }
    const hdImg = getHDImage(wSpec.key) || getHDContraptionCanvas(wSpec.key);
    if (hdImg) {
      octx.drawImage(hdImg, 0, 0, targetDim, targetDim);
    } else {
      const base = getBaseWeaponCanvas(wSpec);
      octx.imageSmoothingEnabled = false;
      octx.drawImage(base, 0, 0, targetDim, targetDim);
    }
    return out;
  }

  function getHybridWeaponCanvas(weapon) {
    if (!weapon || !Array.isArray(weapon.parents) || weapon.parents.length < 2) return null;
    const gen = weapon.fusionDepth || 1;
    const cKey = weapon.key + "@g" + gen;
    const cached = lruGet(hybridCanvasCache, hybridCanvasOrder, cKey);
    if (cached) return cached;

    let pA = null;
    let pB = null;
    if (typeof hydrateWeaponSpec === "function") {
      pA = hydrateWeaponSpec(weapon.parents[0]);
      pB = hydrateWeaponSpec(weapon.parents[1]);
    }
    if (!pA || !pB) return null;

    const dim = 256;
    const sc = dim / 160;
    const raw = document.createElement("canvas");
    raw.width = dim;
    raw.height = dim;
    const rctx = raw.getContext("2d");
    const cA = renderParentCanvas(pA, 192);
    const cB = renderParentCanvas(pB, 176);
    const layout = hashPairStr(weapon.key || "hyb") % 5;

    function drawPart(src, cx, cy, sz, ang, flipX) {
      rctx.save();
      rctx.translate(cx * sc, cy * sc);
      if (ang) rctx.rotate(ang);
      if (flipX) rctx.scale(-1, 1);
      rctx.imageSmoothingEnabled = true;
      rctx.imageSmoothingQuality = "high";
      rctx.drawImage(src, (-sz * sc) / 2, (-sz * sc) / 2, sz * sc, sz * sc);
      rctx.restore();
    }

    if (layout === 0) {
      // Twin-Grip Stack
      drawPart(cA, 68, 92, 108, -0.30, false);
      drawPart(cB, 98, 66, 92, 0.25, false);
      rctx.save();
      rctx.translate(82 * sc, 80 * sc);
      rctx.rotate(0.45);
      rctx.fillStyle = "#9aa6b5";
      rctx.fillRect(-18 * sc, -7 * sc, 36 * sc, 14 * sc);
      rctx.fillStyle = "#d9e2ec";
      rctx.fillRect(-16 * sc, -5 * sc, 32 * sc, 4 * sc);
      rctx.restore();
    } else if (layout === 1) {
      // Barrel-Mount
      drawPart(cA, 66, 90, 106, -0.08, false);
      drawPart(cB, 112, 54, 78, 0.32, false);
      rctx.fillStyle = "#ffd447";
      rctx.beginPath(); rctx.arc(96 * sc, 68 * sc, 7 * sc, 0, Math.PI * 2); rctx.fill();
      rctx.fillStyle = "#ffffff";
      rctx.beginPath(); rctx.arc(96 * sc, 68 * sc, 3.5 * sc, 0, Math.PI * 2); rctx.fill();
    } else if (layout === 2) {
      // Back-to-Back Twin
      drawPart(cB, 102, 80, 94, 0.42, true);
      drawPart(cA, 58, 80, 98, -0.42, false);
      rctx.fillStyle = "#5ce1e6";
      rctx.beginPath(); rctx.arc(80 * sc, 82 * sc, 10 * sc, 0, Math.PI * 2); rctx.fill();
      rctx.fillStyle = "#120d1d";
      rctx.beginPath(); rctx.arc(80 * sc, 82 * sc, 4 * sc, 0, Math.PI * 2); rctx.fill();
    } else if (layout === 3) {
      // Over-Under Cannon
      drawPart(cA, 78, 100, 108, -0.05, false);
      drawPart(cB, 86, 54, 88, 0.08, false);
      rctx.fillStyle = "#ff9f43";
      rctx.fillRect(62 * sc, 70 * sc, 36 * sc, 9 * sc);
      rctx.fillStyle = "#fff3a1";
      rctx.fillRect(64 * sc, 72 * sc, 32 * sc, 3 * sc);
    } else {
      // Apex Chimera Core
      rctx.strokeStyle = gen >= 2 ? "#ff79c6" : "#5ce1e6";
      rctx.lineWidth = 6 * sc;
      rctx.beginPath(); rctx.arc(80 * sc, 80 * sc, 50 * sc, 0, Math.PI * 2); rctx.stroke();
      drawPart(cB, 46, 58, 66, -0.35, false);
      drawPart(cB, 114, 58, 66, 0.35, true);
      drawPart(cA, 80, 90, 106, 0, false);
    }

    // Unified #120d1d ink silhouette pass
    const sil = document.createElement("canvas");
    sil.width = dim;
    sil.height = dim;
    const sctx = sil.getContext("2d");
    sctx.drawImage(raw, 0, 0);
    sctx.globalCompositeOperation = "source-in";
    sctx.fillStyle = OUTLINE_COLOR;
    sctx.fillRect(0, 0, dim, dim);

    const out = document.createElement("canvas");
    out.width = dim;
    out.height = dim;
    const octx = out.getContext("2d");
    const offsets = [[-4.5,0],[4.5,0],[0,-4.5],[0,4.5],[-3.2,-3.2],[3.2,-3.2],[-3.2,3.2],[3.2,3.2]];
    for (let i = 0; i < offsets.length; i++) {
      octx.drawImage(sil, offsets[i][0], offsets[i][1]);
    }
    octx.drawImage(raw, 0, 0);

    // Compact F1 / F2 crest in top-left corner (avoids bottom-right inspect-cue overlap)
    const badgeColor = gen >= 2 ? "#ff79c6" : "#5ce1e6";
    octx.fillStyle = OUTLINE_COLOR;
    octx.fillRect(6 * sc, 6 * sc, 40 * sc, 26 * sc);
    octx.fillStyle = badgeColor;
    octx.fillRect(9 * sc, 9 * sc, 34 * sc, 20 * sc);
    octx.fillStyle = OUTLINE_COLOR;
    octx.font = "900 " + Math.round(16 * sc) + "px sans-serif";
    octx.textAlign = "center";
    octx.textBaseline = "middle";
    octx.fillText("F" + gen, 26 * sc, 20 * sc);

    // Only cache once parent HD images & contraptions are loaded so we never freeze a pixel fallback
    if (isWeaponArtReady(pA) && isWeaponArtReady(pB)) {
      return lruPut(hybridCanvasCache, hybridCanvasOrder, 24, cKey, out);
    }
    return out;
  }

  // Eagerly preload embedded HD weapon data URIs; for external WebP builds (dist/), queue starter pairs gently on idle
  if (typeof HD_WEAPON_ART !== "undefined" && HD_WEAPON_ART && typeof Image !== "undefined") {
    for (const hdKey in HD_WEAPON_ART) {
      if (!Object.prototype.hasOwnProperty.call(HD_WEAPON_ART, hdKey)) continue;
      const hdUrl = HD_WEAPON_ART[hdKey];
      if (typeof hdUrl === "string" && hdUrl.indexOf("data:") !== 0 && !isStarterPair(hdKey)) continue;
      if (typeof SpriteEngine !== "undefined" && SpriteEngine.queueIdleImage) {
        SpriteEngine.queueIdleImage(hdImgCache, hdKey, hdUrl, null);
      } else {
        const pre = new Image();
        pre.src = hdUrl;
        hdImgCache[hdKey] = pre;
      }
    }
  }

  // ---- Color helpers ----
  function resolveColor(c, fallback) {
    if (typeof c === "string") {
      if (c.length === 1 && typeof PAL !== "undefined" && PAL[c]) return PAL[c];
      if (c.charAt(0) === "#" && (c.length === 7 || c.length === 4)) {
        if (c.length === 4) {
          return "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
        }
        return c;
      }
    }
    return fallback || "#7f8fa6";
  }

  function hexToRgb(hex) {
    const h = resolveColor(hex, "#7f8fa6").slice(1);
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function clamp255(v) {
    return v < 0 ? 0 : (v > 255 ? 255 : Math.round(v));
  }

  function rgbToHex(r, g, b) {
    const to2 = function (x) {
      const s = clamp255(x).toString(16);
      return s.length === 1 ? "0" + s : s;
    };
    return "#" + to2(r) + to2(g) + to2(b);
  }

  function shadeHex(hex, amt) {
    const rgb = hexToRgb(hex);
    if (amt >= 0) {
      return rgbToHex(
        rgb[0] + (255 - rgb[0]) * amt,
        rgb[1] + (255 - rgb[1]) * amt,
        rgb[2] + (255 - rgb[2]) * amt
      );
    }
    const f = 1 + amt;
    // Slight cool plum shadow shift for richer retro arcade shading
    return rgbToHex(rgb[0] * f, rgb[1] * (f * 0.94), rgb[2] * Math.min(1, f * 1.06));
  }

  function mixHex(h1, h2, t) {
    const a = hexToRgb(h1);
    const b = hexToRgb(h2);
    return rgbToHex(
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t
    );
  }

  function lookupItem(ref) {
    if (!ref) return null;
    if (typeof ref === "object" && ref.id) return ref;
    if (typeof ITEMS === "undefined" || !ITEMS) return null;
    if (Array.isArray(ITEMS)) {
      for (let i = 0; i < ITEMS.length; i++) {
        if (ITEMS[i] && ITEMS[i].id === ref) return ITEMS[i];
      }
      return null;
    }
    return ITEMS[ref] || null;
  }

  function seededRand(seed) {
    let s = (Math.abs(seed | 0) || 1337) % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 48271) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  // ---- 10 DISTINCT 24x24 STRUCTURAL CHASSIS TEMPLATES ----
  // Slots: 1=primary, 2=secondary, 3=accent, H=handle, J=joint/tape/chain, M=single mount anchor
  const CHASSIS = {
    bat: [
      "........................",
      "........................",
      "........................",
      "..................33....",
      ".................1113...",
      "................11111...",
      "...............111M12...",
      "..............111122....",
      ".............111122.....",
      "............111122......",
      "...........111222.......",
      "..........112222........",
      ".........JJJJ22.........",
      "........JJJJ2...........",
      ".......HHHH.............",
      "......HHHH..............",
      ".....HHHH...............",
      "....HHHH................",
      "...HHH3.................",
      "..33H3..................",
      "...33...................",
      "........................",
      "........................",
      "........................"
    ],

    blaster: [
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      ".......33333............",
      ".....22211111JJ.........",
      "....211111111JJJJM......",
      "...2113331111JJJJJ......",
      "...2111111111JJ.........",
      "....22222222223.........",
      ".....222JJJ222..........",
      ".....HHH..33............",
      "....HHHH................",
      "....HHH3................",
      "...HHHH.................",
      "...333..................",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................"
    ],

    chucks: [
      "........................",
      "........................",
      ".........JJJJJJ.........",
      "........JJ....JJ........",
      ".......JJ......JJ.......",
      "......JJ........JJ......",
      ".....JJJ........JJJ.....",
      "....3333........3333....",
      "....1112........211M....",
      "....1112........2111....",
      "....1112........2111....",
      "....JJJJ........JJJJ....",
      "....HHHH........HHHH....",
      "....HHHH........HHHH....",
      "....HHHH........HHHH....",
      "....HHHH........HHHH....",
      "....HHHH........HHHH....",
      "....3333........3333....",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................"
    ],

    sling: [
      "........................",
      "........................",
      "........................",
      ".....222........222.....",
      "....2211........1122....",
      "....1111........1111....",
      "....J311........113J....",
      ".....J311......113J.....",
      "......J311.33.113J......",
      ".......J313M3313J.......",
      "........J311113J........",
      ".........211112.........",
      "..........JJJJ..........",
      "..........HHHH..........",
      "..........HHHH..........",
      "..........HHHH..........",
      "..........HHHH..........",
      "..........HHHH..........",
      "..........2222..........",
      "...........33...........",
      "........................",
      "........................",
      "........................",
      "........................"
    ],

    staff: [
      "........................",
      "........................",
      "........................",
      "...............3..3.....",
      "..............32..23....",
      ".............322..223...",
      ".............22.M.22....",
      "..............23332.....",
      "..............JJJJJ.....",
      ".............112321.....",
      "............11111.......",
      "...........11121........",
      "..........11211.........",
      ".........11111..........",
      "........HHH21...........",
      ".......HHHHH............",
      "......HHHHH.............",
      ".....HHH2H..............",
      "....HHH21...............",
      "...23322................",
      "...3333.................",
      "........................",
      "........................",
      "........................"
    ],

    shield: [
      "........................",
      "........................",
      "........................",
      "........22222222........",
      "......221113311122......",
      ".....21111133111112.....",
      "....21J1111331111J12....",
      "....2111111331111112....",
      "....2111111M31111112....",
      "....2111333333331112....",
      "....2111111331111112....",
      "....2111111331111112....",
      ".....21111133111112.....",
      ".....21J11133111J12.....",
      "......211113311112......",
      ".......2111331112.......",
      "........21133112........",
      ".........213312.........",
      "..........2222..........",
      "...........22...........",
      "........................",
      "........................",
      "........................",
      "........................"
    ],

    bomb: [
      "........................",
      "........................",
      "........................",
      "........................",
      "...........JJ...........",
      "..........JJJJ..........",
      "..........JMJJ..........",
      ".........333333.........",
      ".......1111111111.......",
      "......111111111111......",
      ".....11111111111111.....",
      ".....11111133111111.....",
      "....1111113333111111....",
      "....1111111331111111....",
      "....2222111111112222....",
      ".....22222111122222.....",
      ".....22222222222222.....",
      "......222222222222......",
      ".......2222222222.......",
      ".........HHHHHH.........",
      "..........HHHH..........",
      "........................",
      "........................",
      "........................"
    ],

    glove: [
      "........................",
      "........................",
      "........................",
      "........................",
      "..........111111........",
      "........1111111111......",
      ".......11111M111111.....",
      ".......111111111111.....",
      ".......111111111111.....",
      "......2211111111111.....",
      ".....22211111111111.....",
      ".....22221111111122.....",
      "......222222111222......",
      ".......JJJJ33JJJJ.......",
      ".......JJJJ33JJJJ.......",
      "......HHHHH33HHHHH......",
      "......HHHHHHHHHHHH......",
      "......HHHHHHHHHHHH......",
      ".......2222222222.......",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................"
    ],

    launcher: [
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "...............JJJ......",
      ".............11JJJ3.....",
      "...........1111JJJJ3....",
      ".........111111JJJJM....",
      ".......22111111JJJ3.....",
      ".....2222111122JJJ......",
      "....22332112222.........",
      "...22332222222..........",
      "...22222HHH22...........",
      "....222HHHH.............",
      "......HHH.HH............",
      ".....HHH..HH............",
      ".....HH...33............",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................",
      "........................"
    ],

    blade: [
      "........................",
      "........................",
      "........................",
      "....................1...",
      "...................11...",
      ".................1111...",
      "................11311...",
      "...............113M1....",
      "..............11311.....",
      ".............11311......",
      "............11311.......",
      "...........11311........",
      "......2...11311.........",
      "......22.11311..........",
      ".......2JJJ11...........",
      ".......2JJJ2............",
      "......HHHH222...........",
      ".....HHHH..22...........",
      "....HHHH................",
      "...33HH.................",
      "...333..................",
      "........................",
      "........................",
      "........................"
    ]
  };

  // ---- 16 CRISP PIXEL-ART MOTIF ATTACHMENTS (7x7 to 9x9, interior PAL keys) ----
  // Outer outline is intentionally omitted so FusionRenderer draws one unified silhouette.
  const MOTIFS = {
    nib: [
      "......wwU",
      ".....wwuU",
      "....wsukU",
      "...wsukiU",
      "..wsugii.",
      ".ssgdui..",
      "sggdii...",
      ".gddk..u.",
      ".......U."
    ],
    pillow: [
      ".y.....y.",
      ".rRrrrRr.",
      "RrrwrrRrr",
      "RrrrmrRrr",
      "RrrRrRrrr",
      "rmrrrrrmr",
      "mmrRrmmmG",
      ".yyGGyyy."
    ],
    rock: [
      "..wwsgg..",
      ".wsgsgdd.",
      "wwsggddDd",
      "wsgggddDD",
      "sggddgDDd",
      ".ggddDDd.",
      "..gdDDd..",
      "...ddd..."
    ],
    banana: [
      ".......nn",
      "......YYy",
      ".....YYyG",
      "....WwyGG",
      "...tWyyGG",
      "..YYyyGG.",
      ".YYyyGG..",
      "YYyyGG...",
      "nGGyk...."
    ],
    chicken: [
      "...rrm...",
      "..rmrrm..",
      ".YYyyyy..",
      "YYkwwyyo.",
      "YykkyooO.",
      "YYyyyooO.",
      ".YyyGGy..",
      "..yyGG...",
      "..GGy...."
    ],
    toast: [
      ".bbbbbb.",
      "bttTTttb",
      "btTTTTtb",
      "btTyytTb",
      "btTTttTb",
      "bTTttTTb",
      "bTTTTTTb",
      ".nnbbnn."
    ],
    plunger: [
      "...rrR...",
      "..Rrrwr..",
      ".RrrRrrR.",
      "RrrRrrrmR",
      "RrrrrrmmR",
      "rmmmmRmmm",
      ".ssggdss.",
      "...sss..."
    ],
    flame: [
      "....Y....",
      "...yY....",
      "..oYyY.r.",
      ".rOoYyYo.",
      "rOOyyYoo.",
      "mOoyYYoO.",
      "mmoYYOOm.",
      ".mmOOmm..",
      "..mmmm..."
    ],
    magnet: [
      ".rr...ss.",
      "Rrw..sgW.",
      "Rrr..sgg.",
      "Rrm..Rmm.",
      "RrmmmRmm.",
      ".mmRmmm..",
      "..mRmm...",
      "...mm...."
    ],
    disco: [
      "..wWsee..",
      ".wsWgpyW.",
      "WgswWsegy",
      "sywgWsewp",
      "WswWgsyeW",
      "wseWgWsWw",
      ".sgWwsWs.",
      "..ssgss..",
      "....W...."
    ],
    rocket: [
      "......rR.",
      ".....Rrw.",
      "....rwrr.",
      "...rwwrr.",
      "..rrwwrr.",
      ".rsrrwwr.",
      "Ysgrrrm..",
      "yOo.m....",
      "o........"
    ],
    slime: [
      "..LLllf..",
      ".LLlLllf.",
      "LLwllfLlf",
      "LllfLllfL",
      "lflLlfllf",
      ".fLllfLf.",
      "..f.ff.l.",
      "....L..l."
    ],
    ice: [
      "....w....",
      "...wEe...",
      "..wEEeu..",
      ".eEwEeuu.",
      "wEEueeUui",
      ".eeuUUui.",
      "..eUUui..",
      "...uii...",
      "....u...."
    ],
    lightning: [
      "....wYY..",
      "...wYY...",
      "..wYEy...",
      ".wYYEwwY.",
      "wEEYYyY..",
      "...wYY...",
      "..wYy....",
      ".EYy.....",
      ".Y......."
    ],
    tentacle: [
      "..ppPpp..",
      ".pPzzPpp.",
      "pPzvVvPpp",
      ".zzVvVVp.",
      "...VvVvp.",
      "..vVvVVp.",
      "..vVpVP..",
      "...vVp...",
      "....v...."
    ],
    crown: [
      "Y..yY..Y.",
      "Yy.YY.yY.",
      "YYyYYyYY.",
      "YryeypYY.",
      "YYYYYYYY.",
      "GyyGGyyG.",
      ".GGGGGG.."
    ]
  };

  // ---- 10 PROCEDURAL SURFACE TEXTURES ----
  // Receives (x, y, slot, baseHex, secHex, accHex, rngVal, isLightEdge, isDarkEdge) -> hex color
  const TEXTURES = {
    plain: function (x, y, slot, base, sec, acc, rv, hi, lo) {
      let col = slot === "1" ? base : sec;
      if (hi) col = shadeHex(col, 0.25);
      else if (lo) col = shadeHex(col, -0.26);
      return col;
    },

    striped: function (x, y, slot, base, sec, acc, rv, hi, lo) {
      const band = ((x + y) % 4) < 2;
      let col = slot === "1"
        ? (band ? base : mixHex(base, acc, 0.55))
        : (band ? sec : shadeHex(sec, -0.22));
      if (hi) col = shadeHex(col, 0.22);
      else if (lo) col = shadeHex(col, -0.25);
      return col;
    },

    dots: function (x, y, slot, base, sec, acc, rv, hi, lo) {
      let col = slot === "1" ? base : sec;
      const dot = ((x + ((y & 2) ? 1 : 0)) % 3 === 0) && (y % 3 === 0);
      if (dot) col = shadeHex(mixHex(col, acc, 0.72), 0.14);
      if (hi) col = shadeHex(col, 0.22);
      else if (lo) col = shadeHex(col, -0.25);
      return col;
    },

    plush: function (x, y, slot, base, sec, acc, rv, hi, lo) {
      let col = slot === "1" ? base : sec;
      const d = (x + y) % 4;
      const e = Math.abs((x - y) % 4);
      if (d === 0 && e === 0) col = shadeHex(col, -0.34);
      else if (d === 0 || e === 0) col = shadeHex(col, -0.14);
      else if (d === 2 && e === 2) col = shadeHex(col, 0.20);
      if (hi) col = shadeHex(col, 0.18);
      else if (lo) col = shadeHex(col, -0.20);
      return col;
    },

    chrome: function (x, y, slot, base, sec, acc, rv, hi, lo) {
      const steel = mixHex(slot === "1" ? base : sec, "#cfd6e6", 0.52);
      const band = (x + y) % 6;
      let col = steel;
      if (band === 1) col = shadeHex(steel, 0.58);
      else if (band === 2) col = "#ffffff";
      else if (band === 4) col = shadeHex(steel, -0.32);
      else if (band === 5) col = mixHex(steel, "#464d63", 0.5);
      if (hi) col = shadeHex(col, 0.22);
      else if (lo) col = shadeHex(col, -0.22);
      return col;
    },

    slime: function (x, y, slot, base, sec, acc, rv, hi, lo) {
      const ooze = mixHex(slot === "1" ? base : sec, "#6ee787", 0.35);
      let col = ooze;
      if (rv > 0.84) col = "#b4ff6b";
      else if (rv > 0.72) col = shadeHex(ooze, 0.28);
      else if (rv < 0.20) col = mixHex(ooze, "#155729", 0.55);
      else if ((x + y * 2) % 5 === 0) col = mixHex(ooze, "#259944", 0.38);
      if (hi) col = shadeHex(col, 0.20);
      else if (lo) col = shadeHex(col, -0.24);
      return col;
    },

    glitter: function (x, y, slot, base, sec, acc, rv, hi, lo) {
      let col = slot === "1" ? base : sec;
      if (rv > 0.90) col = "#ffffff";
      else if (rv > 0.78) col = mixHex(acc, "#fff3a1", 0.65);
      else if (rv > 0.65) col = shadeHex(col, 0.28);
      else if (rv < 0.16) col = shadeHex(col, -0.26);
      if (hi) col = shadeHex(col, 0.16);
      else if (lo) col = shadeHex(col, -0.20);
      return col;
    },

    wood: function (x, y, slot, base, sec, acc, rv, hi, lo) {
      const grainBase = mixHex(slot === "1" ? base : sec, "#a86432", 0.45);
      const wave = ((y + Math.floor(x / 3)) % 3);
      let col = grainBase;
      if (wave === 0) col = shadeHex(grainBase, -0.22);
      else if (wave === 2) col = shadeHex(grainBase, 0.14);
      if (rv > 0.90) col = mixHex(grainBase, "#6e3d1c", 0.65);
      if (hi) col = shadeHex(col, 0.20);
      else if (lo) col = shadeHex(col, -0.26);
      return col;
    },

    scorch: function (x, y, slot, base, sec, acc, rv, hi, lo) {
      let col = slot === "1" ? base : sec;
      const heat = (x + (23 - y)) / 42;
      if (heat > 0.62 && rv > 0.68) col = rv > 0.85 ? "#ffd447" : "#ff9f43";
      else if (heat > 0.56) col = mixHex(col, "#262938", 0.55);
      else if (rv < 0.22) col = mixHex(col, "#464d63", 0.55);
      if (hi && heat <= 0.62) col = shadeHex(col, 0.18);
      else if (lo) col = shadeHex(col, -0.28);
      return col;
    },

    cosmic: function (x, y, slot, base, sec, acc, rv, hi, lo) {
      const deep = mixHex(slot === "1" ? base : sec, "#262938", 0.48);
      const swirl = (x * 2 + y) % 7;
      let col = deep;
      if (rv > 0.91) col = "#ffffff";
      else if (rv > 0.84) col = "#fff3a1";
      else if (rv > 0.78) col = "#5ce1e6";
      else if (swirl === 0 || swirl === 1) col = mixHex(deep, "#9b5de5", 0.58);
      else if (swirl === 3) col = mixHex(deep, "#ff2a85", 0.32);
      if (hi) col = shadeHex(col, 0.18);
      else if (lo) col = shadeHex(col, -0.20);
      return col;
    }
  };

  function getChassisAnchor(template) {
    for (let y = 0; y < 24; y++) {
      const row = template[y];
      for (let x = 0; x < 24; x++) {
        if (row[x] === "M") return { x: x, y: y };
      }
    }
    return { x: 14, y: 8 };
  }

  function buildProceduralWeapon(weapon) {
    const itemsArr = (weapon && weapon.items) ? weapon.items : [];
    const itemA = lookupItem(itemsArr[0]);
    const itemB = lookupItem(itemsArr[1]);
    const seed = (weapon && typeof weapon.seed === "number")
      ? weapon.seed
      : (typeof hashString === "function" ? hashString((weapon && weapon.key) || "x") : 12345);

    const pA = (itemA && typeof itemA.power === "number") ? itemA.power : 0;
    const pB = (itemB && typeof itemB.power === "number") ? itemB.power : 0;
    let primary = itemA;
    let secondary = itemB;
    if (pB > pA || (pB === pA && (seed & 1) === 1)) {
      primary = itemB || itemA;
      secondary = itemA || itemB;
    }

    const chassisId = (primary && primary.chassis && CHASSIS[primary.chassis]) ? primary.chassis : "bat";
    const motifId = (secondary && secondary.motif && MOTIFS[secondary.motif]) ? secondary.motif : "rock";
    const texId = (secondary && secondary.texture && TEXTURES[secondary.texture]) ? secondary.texture : "plain";

    const pPalRaw = (primary && Array.isArray(primary.palette) && primary.palette.length >= 3)
      ? primary.palette : ["#a86432", "#cfd6e6", "#ffd447"];
    const sPalRaw = (secondary && Array.isArray(secondary.palette) && secondary.palette.length >= 3)
      ? secondary.palette : ["#ff4d5a", "#5ce1e6", "#ffd447"];

    const p0 = resolveColor(pPalRaw[0], "#a86432");
    const p1 = resolveColor(pPalRaw[1], "#cfd6e6");
    const p2 = resolveColor(pPalRaw[2], "#ffd447");
    const s0 = resolveColor(sPalRaw[0], "#ff4d5a");
    const s1 = resolveColor(sPalRaw[1], "#5ce1e6");
    const s2 = resolveColor(sPalRaw[2], "#ffd447");

    // Harmonized fused palette
    const cPrimary = mixHex(p0, s0, 0.20);
    const cSecondary = mixHex(p1, s1, 0.45);
    const cAccent = mixHex(p2, s2, 0.55);
    const cHandleBase = shadeHex(mixHex(p0, "#6e3d1c", 0.55), -0.08);
    const cJointBase = "#7f8fa6";

    const template = CHASSIS[chassisId];
    const texFn = TEXTURES[texId] || TEXTURES.plain;
    const rng = seededRand(seed);

    // 24x24 pixel matrix of hex colors (or null)
    const buf = [];
    for (let y = 0; y < 24; y++) {
      buf.push(new Array(24).fill(null));
    }

    // 1. Render chassis with procedural texture + directional bevel shading
    for (let y = 0; y < 24; y++) {
      for (let x = 0; x < 24; x++) {
        const ch = template[y][x];
        if (ch === ".") continue;

        const isUpEmpty = y === 0 || template[y - 1][x] === ".";
        const isLtEmpty = x === 0 || template[y][x - 1] === ".";
        const isDnEmpty = y === 23 || template[y + 1][x] === ".";
        const isRtEmpty = x === 23 || template[y][x + 1] === ".";
        const hi = isUpEmpty || isLtEmpty;
        const lo = !hi && (isDnEmpty || isRtEmpty);
        const rv = rng();

        if (ch === "1" || ch === "2" || ch === "M") {
          buf[y][x] = texFn(x, y, ch === "2" ? "2" : "1", cPrimary, cSecondary, cAccent, rv, hi, lo);
        } else if (ch === "3") {
          let ac = cAccent;
          if (hi) ac = shadeHex(ac, 0.30);
          else if (lo) ac = shadeHex(ac, -0.25);
          buf[y][x] = ac;
        } else if (ch === "H") {
          let hc = cHandleBase;
          const wrap = ((x + y) % 3 === 0);
          if (wrap) hc = shadeHex(hc, -0.24);
          if (hi) hc = shadeHex(hc, 0.20);
          else if (lo) hc = shadeHex(hc, -0.22);
          buf[y][x] = hc;
        } else if (ch === "J") {
          let jc = cJointBase;
          if (hi) jc = "#cfd6e6";
          else if ((x + y) % 2 === 0 && lo) jc = "#464d63";
          else if (x % 3 === 0 && y % 2 === 0) jc = "#e8e4f5";
          buf[y][x] = jc;
        }
      }
    }

    // 2. Locate single mount anchor M & draw metallic duct-tape collar underneath joint
    const anchor = getChassisAnchor(template);
    const motif = MOTIFS[motifId];
    const mh = motif.length;
    const mw = motif[0].length;
    const ox = Math.max(1, Math.min(23 - mw, Math.round(anchor.x - mw / 2)));
    const oy = Math.max(1, Math.min(23 - mh, Math.round(anchor.y - mh / 2)));

    // Duct-tape & bolt joint band hugging the fusion seam
    const tapeColors = ["#ffffff", "#cfd6e6", "#7f8fa6", "#464d63"];
    for (let dy = -1; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = anchor.x + dx;
        const ty = anchor.y + dy;
        if (tx < 1 || tx > 22 || ty < 1 || ty > 22) continue;
        if (Math.abs(dx + dy) <= 1) {
          buf[ty][tx] = (dx < 0 && dy < 0) ? tapeColors[0]
            : (dx + dy === -1 ? tapeColors[1] : (dx + dy === 0 ? tapeColors[2] : tapeColors[3]));
        }
      }
    }

    // 3. Stamp motif centered on M (clamped safely inside [1..22] for outline margin)
    for (let my = 0; my < mh; my++) {
      const mrow = motif[my];
      for (let mx = 0; mx < mrow.length; mx++) {
        const ch = mrow[mx];
        if (ch === ".") continue;
        const tx = ox + mx;
        const ty = oy + my;
        if (tx < 1 || tx > 22 || ty < 1 || ty > 22) continue;
        const hex = (typeof PAL !== "undefined" && PAL[ch]) ? PAL[ch] : null;
        if (hex) buf[ty][tx] = hex;
      }
    }

    // 4. Tiny foreground tape/bolt lock-strap pixel pair right at the seam bottom edge
    const bx = anchor.x - 1;
    const by = Math.min(22, oy + mh - 1);
    if (bx >= 1 && bx <= 20 && by >= 1 && by <= 22) {
      if (buf[by][bx] || buf[by][bx + 1] || buf[by][bx + 2]) {
        buf[by][bx] = "#cfd6e6";
        buf[by][bx + 1] = "#7f8fa6";
        buf[by][bx + 2] = "#464d63";
      }
    }

    // 5. Unified 1px #120d1d outer silhouette outline pass (4-connected)
    const outCanvas = document.createElement("canvas");
    outCanvas.width = 24;
    outCanvas.height = 24;
    const ctx = outCanvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    for (let y = 0; y < 24; y++) {
      for (let x = 0; x < 24; x++) {
        if (buf[y][x]) {
          ctx.fillStyle = buf[y][x];
          ctx.fillRect(x, y, 1, 1);
        } else {
          const touches =
            (y > 0 && buf[y - 1][x] !== null) ||
            (y < 23 && buf[y + 1][x] !== null) ||
            (x > 0 && buf[y][x - 1] !== null) ||
            (x < 23 && buf[y][x + 1] !== null);
          if (touches) {
            ctx.fillStyle = OUTLINE_COLOR;
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    }

    return outCanvas;
  }

  function getBaseWeaponCanvas(weapon) {
    const key = (weapon && weapon.key)
      ? weapon.key
      : ((weapon && weapon.items && weapon.items.length === 2 && typeof pairKey === "function")
          ? pairKey(weapon.items[0], weapon.items[1])
          : "unknown");

    if (baseCanvasCache[key]) return baseCanvasCache[key];

    let canvas;
    if (typeof STAR_WEAPON_SPRITES !== "undefined" && STAR_WEAPON_SPRITES[key]) {
      canvas = SpriteEngine.renderGrid(STAR_WEAPON_SPRITES[key], 1);
    } else {
      canvas = buildProceduralWeapon(weapon || { key: key, items: [] });
    }

    baseCanvasCache[key] = canvas;
    return canvas;
  }

  // ---- Pixel-crisp helper for live elemental mutation FX ----
  function drawPixel(ctx, ox, oy, unit, gx, gy, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(
      Math.round(ox + gx * unit),
      Math.round(oy + gy * unit),
      Math.max(1, Math.round(w * unit)),
      Math.max(1, Math.round(h * unit))
    );
  }

  function drawSparkCross(ctx, ox, oy, unit, gx, gy, bright, core) {
    drawPixel(ctx, ox, oy, unit, gx, gy - 1, 1, 3, bright);
    drawPixel(ctx, ox, oy, unit, gx - 1, gy, 3, 1, bright);
    drawPixel(ctx, ox, oy, unit, gx, gy, 1, 1, core || "#ffffff");
  }

  // ---- Crisp Saturday-Morning HD Cartoon Star Glints, Orbs & Mutation Accents ----
  function drawHDStarGlint(ctx, cx, cy, r, fillCol, coreCol, rot) {
    if (r <= 1) return;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.translate(cx, cy);
    if (rot) ctx.rotate(rot);
    const k = r * 0.22;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(k, -k, r * 0.88, 0);
    ctx.quadraticCurveTo(k, k, 0, r);
    ctx.quadraticCurveTo(-k, k, -r * 0.88, 0);
    ctx.quadraticCurveTo(-k, -k, 0, -r);
    ctx.closePath();
    ctx.fillStyle = fillCol || "#ffd447";
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, r * 0.18);
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#120d1d";
    ctx.stroke();

    const ir = r * 0.42;
    const ik = ir * 0.24;
    ctx.beginPath();
    ctx.moveTo(0, -ir);
    ctx.quadraticCurveTo(ik, -ik, ir * 0.88, 0);
    ctx.quadraticCurveTo(ik, ik, 0, ir);
    ctx.quadraticCurveTo(-ik, ik, -ir * 0.88, 0);
    ctx.quadraticCurveTo(-ik, -ik, 0, -ir);
    ctx.closePath();
    ctx.fillStyle = coreCol || "#ffffff";
    ctx.fill();
    ctx.restore();
  }

  function drawHDCartoonOrb(ctx, cx, cy, r, fillCol) {
    if (r <= 1) return;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = fillCol || "#5ce1e6";
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, r * 0.24);
    ctx.strokeStyle = "#120d1d";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - r * 0.30, cy - r * 0.30, Math.max(0.9, r * 0.28), 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();
  }

  function drawHDMutationAccents(ctx, mutId, mutColor, x, y, size, tick) {
    const t = tick || 0;
    const cx = x + size * 0.5;
    const cy = y + size * 0.5;
    const baseR = Math.max(4, size * 0.052);

    if (mutId === "fizzy" || mutId === "slime") {
      const colA = mutId === "slime" ? "#6ee787" : "#a8f9ff";
      const colB = mutId === "slime" ? "#b4ff6b" : "#5ce1e6";
      for (let i = 0; i < 4; i++) {
        const phase = (t * 0.032 + i * 0.27) % 1;
        const ang = i * 1.57 + Math.sin(t * 0.05 + i) * 0.35;
        const rad = size * (0.30 + phase * 0.14);
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad * (mutId === "slime" ? 1.05 : 0.92);
        drawHDCartoonOrb(ctx, px, py, baseR * (0.62 + (1 - phase) * 0.40), i % 2 === 0 ? colA : colB);
      }
      return;
    }

    if (mutId === "volt") {
      const boltImg = SpriteEngine.getVfxArtImage && SpriteEngine.getVfxArtImage("vfx_lightning_bolt");
      for (let i = 0; i < 3; i++) {
        const ang = t * 0.055 + i * (Math.PI * 2 / 3);
        const rad = size * 0.39;
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (boltImg) {
          const bSz = Math.max(10, size * 0.13);
          ctx.save();
          ctx.imageSmoothingEnabled = true;
          ctx.translate(px, py);
          ctx.rotate(ang + 0.6);
          ctx.drawImage(boltImg, -bSz * 0.5, -bSz * 0.5, bSz, bSz);
          ctx.restore();
        } else {
          drawHDStarGlint(ctx, px, py, baseR * 1.1, "#ffd447", "#ffffff", ang);
        }
      }
      return;
    }

    const palette = mutId === "disco"
      ? ["#ff4d5a", "#ff9f43", "#ffd447", "#6ee787", "#5ce1e6", "#ff79c6"]
      : (mutId === "cosmic"
        ? ["#ffd447", "#5ce1e6", "#ff79c6"]
        : (mutId === "frost"
          ? ["#a8f9ff", "#5ce1e6"]
          : (mutId === "inferno"
            ? ["#ffd447", "#ff9f43", "#ff4d5a"]
            : (mutId === "void"
              ? ["#9b5de5", "#ff2a85"]
              : [mutColor || "#ffd447"]))));
    for (let i = 0; i < 3; i++) {
      const ang = t * 0.036 + i * (Math.PI * 2 / 3);
      const pulse = 0.78 + Math.sin(t * 0.09 + i * 2.1) * 0.25;
      const rad = size * 0.40;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad * 0.94;
      const col = palette[(Math.floor(t / 8) + i) % palette.length];
      drawHDStarGlint(ctx, px, py, baseR * pulse, col, "#ffffff", Math.sin(t * 0.04 + i) * 0.18);
    }
  }

  function drawMutationFX(ctx, mutId, mutColor, x, y, size, tick) {
    const u = Math.max(1, size / 24);
    const t = tick || 0;

    if (mutId === "fizzy") {
      // Rising crisp soda bubbles + pop flecks
      for (let i = 0; i < 6; i++) {
        const phase = (t * 0.045 + i * 0.37) % 1;
        const bx = 3 + ((i * 3.7 + Math.sin(t * 0.08 + i) * 1.4 + 20) % 18);
        const by = 21 - phase * 20;
        const col = (i % 2 === 0) ? "#a8f9ff" : "#5ce1e6";
        if (phase > 0.88) {
          drawPixel(ctx, x, y, u, bx - 1, by, 1, 1, "#ffffff");
          drawPixel(ctx, x, y, u, bx + 1, by, 1, 1, "#a8f9ff");
          drawPixel(ctx, x, y, u, bx, by - 1, 1, 1, "#ffffff");
        } else {
          drawPixel(ctx, x, y, u, bx, by, 2, 2, col);
          drawPixel(ctx, x, y, u, bx, by, 1, 1, "#ffffff");
        }
      }
      return;
    }

    if (mutId === "slime") {
      // Dripping neon-lime globs falling off the weapon
      for (let i = 0; i < 5; i++) {
        const phase = (t * 0.025 + i * 0.23) % 1;
        const sx = 4 + i * 4;
        const dropLen = phase < 0.45 ? Math.floor(phase * 7) : 0;
        if (dropLen > 0) {
          drawPixel(ctx, x, y, u, sx, 13, 1, dropLen, "#6ee787");
          drawPixel(ctx, x, y, u, sx, 13 + dropLen, 1, 1, "#b4ff6b");
        } else {
          const dy = 13 + (phase - 0.45) * 18;
          drawPixel(ctx, x, y, u, sx, dy, 1.5, 2, "#6ee787");
          drawPixel(ctx, x, y, u, sx, dy, 1, 1, "#b4ff6b");
        }
        if (i % 2 === 0) {
          drawPixel(ctx, x, y, u, sx + 1, 8 + Math.sin(t * 0.05 + i) * 2, 1, 1, "#b4ff6b");
        }
      }
      return;
    }

    if (mutId === "frost") {
      // Subtle cyan chill glow + rotating pixel ice crystals
      ctx.globalAlpha = 0.20 + Math.sin(t * 0.07) * 0.06;
      drawPixel(ctx, x, y, u, 3, 3, 18, 18, "#5ce1e6");
      ctx.globalAlpha = 1;
      for (let i = 0; i < 4; i++) {
        const ang = t * 0.032 + i * (Math.PI / 2);
        const cx = 12 + Math.cos(ang) * 9.5;
        const cy = 12 + Math.sin(ang) * 9.5;
        drawSparkCross(ctx, x, y, u, Math.round(cx), Math.round(cy), "#5ce1e6", "#ffffff");
      }
      // Corner drifting frost specks
      for (let j = 0; j < 4; j++) {
        const fy = (j * 6 + t * 0.14) % 23;
        const fx = 2 + ((j * 7.3) % 19);
        drawPixel(ctx, x, y, u, fx, fy, 1, 1, j % 2 === 0 ? "#a8f9ff" : "#ffffff");
      }
      return;
    }

    if (mutId === "inferno") {
      // Flickering layered pixel fire tongues + rising embers
      for (let i = 0; i < 6; i++) {
        const baseX = 3 + i * 3.3;
        const flicker = Math.abs(Math.sin(t * 0.18 + i * 1.9));
        const h = 2 + flicker * 4;
        const baseY = 20 - (i % 3) * 4;
        drawPixel(ctx, x, y, u, baseX, baseY - h, 2, h, "#ff4d5a");
        drawPixel(ctx, x, y, u, baseX, baseY - h * 0.65, 2, h * 0.65, "#ff9f43");
        drawPixel(ctx, x, y, u, baseX + 0.5, baseY - h * 0.35, 1, h * 0.35, "#fff3a1");
      }
      for (let k = 0; k < 5; k++) {
        const ep = (t * 0.05 + k * 0.21) % 1;
        const ex = 4 + ((k * 5 + Math.sin(t * 0.11 + k) * 2) % 17);
        const ey = 18 - ep * 17;
        drawPixel(ctx, x, y, u, ex, ey, 1, 1, ep > 0.5 ? "#ffd447" : "#ff9f43");
      }
      return;
    }

    if (mutId === "volt") {
      // Crackling jagged electric bolts snapping across perimeter
      const step = Math.floor(t / 3);
      for (let b = 0; b < 3; b++) {
        const r1 = seededRand(step * 97 + b * 31 + 7);
        const sx = Math.floor(3 + r1() * 16);
        const sy = Math.floor(3 + r1() * 14);
        let cx = sx;
        let cy = sy;
        const col = b === 0 ? "#ffffff" : (b === 1 ? "#fff3a1" : "#5ce1e6");
        for (let seg = 0; seg < 4; seg++) {
          drawPixel(ctx, x, y, u, cx, cy, 1, 1, col);
          const dx = r1() > 0.5 ? 1 : -1;
          const dy = r1() > 0.45 ? 1 : -1;
          drawPixel(ctx, x, y, u, cx + dx, cy, 1, 1, b === 0 ? "#5ce1e6" : "#ffd447");
          cx = Math.max(1, Math.min(22, cx + dx * 2));
          cy = Math.max(1, Math.min(22, cy + dy));
        }
      }
      return;
    }

    if (mutId === "void") {
      // Dark violet ring aura + orbiting shadow/magenta motes
      ctx.globalAlpha = 0.24 + Math.sin(t * 0.06) * 0.07;
      drawPixel(ctx, x, y, u, 2, 2, 20, 20, "#5c2d91");
      ctx.globalAlpha = 1;
      for (let i = 0; i < 6; i++) {
        const ang = t * 0.045 + i * (Math.PI / 3);
        const rad = 8.5 + Math.sin(t * 0.08 + i) * 1.6;
        const vx = Math.round(12 + Math.cos(ang) * rad);
        const vy = Math.round(12 + Math.sin(ang) * rad);
        drawPixel(ctx, x, y, u, vx, vy, 2, 2, i % 3 === 0 ? "#120d1d" : (i % 2 === 0 ? "#9b5de5" : "#ff2a85"));
        if (i % 2 === 0) drawPixel(ctx, x, y, u, vx, vy, 1, 1, "#ffb8e2");
      }
      return;
    }

    if (mutId === "disco") {
      const prism = ["#ff4d5a", "#ff9f43", "#ffd447", "#6ee787", "#5ce1e6", "#9b5de5", "#ff79c6"];
      for (let i = 0; i < 5; i++) {
        const ang = t * 0.05 + i * (Math.PI * 2 / 5);
        const rad = 9 + Math.sin(t * 0.09 + i) * 1.2;
        const px = Math.round(12 + Math.cos(ang) * rad);
        const py = Math.round(12 + Math.sin(ang) * rad);
        const col = prism[(Math.floor(t / 5) + i) % prism.length];
        drawSparkCross(ctx, x, y, u, px, py, col, "#ffffff");
      }
      return;
    }

    if (mutId === "cosmic") {
      // Nebula shimmer pixels + orbiting golden star crosses
      const shimmer = ["#9b5de5", "#5ce1e6", "#ff79c6", "#fff3a1"];
      for (let s = 0; s < 6; s++) {
        const sx = (s * 4.3 + Math.sin(t * 0.03 + s) * 2 + 24) % 22 + 1;
        const sy = (s * 3.9 + Math.cos(t * 0.04 + s) * 2 + 24) % 22 + 1;
        const pulse = Math.sin(t * 0.1 + s * 1.5);
        if (pulse > 0.1) {
          drawPixel(ctx, x, y, u, Math.round(sx), Math.round(sy), 1, 1, shimmer[s % shimmer.length]);
        }
      }
      for (let i = 0; i < 3; i++) {
        const ang = t * 0.038 + i * (Math.PI * 2 / 3);
        const ox = Math.round(12 + Math.cos(ang) * 9.8);
        const oy = Math.round(12 + Math.sin(ang) * 8.4);
        drawSparkCross(ctx, x, y, u, ox, oy, "#ffd447", "#ffffff");
      }
      return;
    }

    // Generic fallback sparkle using mutation.color
    const fallbackCol = mutColor || "#ffd447";
    for (let i = 0; i < 4; i++) {
      const ang = t * 0.04 + i * (Math.PI / 2);
      const px = Math.round(12 + Math.cos(ang) * 9);
      const py = Math.round(12 + Math.sin(ang) * 9);
      drawSparkCross(ctx, x, y, u, px, py, fallbackCol, "#ffffff");
    }
  }

  function drawAnimatedWeapon(ctx, weapon, x, y, size, tick, opts) {
    if (!ctx || !weapon) return;
    const smoothQ = (opts && opts.fastMotion) ? "medium" : "high";
    const hybridCanvas = (weapon.fusionDepth >= 1 && weapon.parents) ? getHybridWeaponCanvas(weapon) : null;
    const hdImg = hybridCanvas || getHDImage(weapon.key) || getHDContraptionCanvas(weapon.key);
    const base = hdImg ? null : getBaseWeaponCanvas(weapon);
    const t = tick || 0;
    const dx = Math.round(x);
    const dy = Math.round(y);
    const s = Math.round(size);
    const u = Math.max(1, s / 24);

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // Optional soft behind-weapon halo for active (non-depleted) mutations
    if (weapon.mutation && weapon.mutation.id && !weapon.mutationDepleted) {
      const mId = weapon.mutation.id;
      const haloColor = mId === "void" ? "#5c2d91"
        : mId === "frost" ? "#5ce1e6"
        : mId === "inferno" ? "#ff4d5a"
        : mId === "slime" ? "#6ee787"
        : mId === "volt" ? "#ffd447"
        : mId === "cosmic" ? "#9b5de5"
        : mId === "disco" ? "#ff79c6"
        : (weapon.mutation.color || "#a8f9ff");
      if (hdImg) {
        ctx.save();
        ctx.globalAlpha = 0.24 + Math.sin(t * 0.08) * 0.06;
        const hGrad = ctx.createRadialGradient(dx + s / 2, dy + s / 2, s * 0.08, dx + s / 2, dy + s / 2, s * 0.48);
        hGrad.addColorStop(0, haloColor);
        hGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = hGrad;
        ctx.beginPath();
        ctx.arc(dx + s / 2, dy + s / 2, s * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const mutVfxImg = SpriteEngine.getVfxArtImage && SpriteEngine.getVfxArtImage("vfx_mut_" + mId);
        if (mutVfxImg) {
          const auraSz = s * (0.98 + Math.sin(t * 0.06) * 0.035);
          ctx.save();
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = smoothQ;
          ctx.globalAlpha = 0.62 + Math.sin(t * 0.08) * 0.08;
          ctx.translate(dx + s * 0.5, dy + s * 0.5);
          ctx.rotate(t * 0.015);
          ctx.drawImage(mutVfxImg, -auraSz * 0.5, -auraSz * 0.5, auraSz, auraSz);
          ctx.restore();
        }
      } else {
        ctx.globalAlpha = 0.16 + Math.sin(t * 0.08) * 0.05;
        drawPixel(ctx, dx, dy, u, 4, 4, 16, 16, haloColor);
        ctx.globalAlpha = 1;
      }
    }

    // Crisp HD Cartoon weapon PNG (high-quality smooth scaling) or 24x24 retro fallback sprite
    if (hdImg) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = smoothQ;
      ctx.drawImage(hdImg, dx, dy, s, s);
      ctx.imageSmoothingEnabled = false;
    } else {
      ctx.drawImage(base, dx, dy, s, s);
    }

    // Subtle twinkling golden corner sparkles for Star weapons
    if (weapon.isStar) {
      const corners = [
        [2.6, 3.2],
        [21.4, 3.2],
        [3.2, 20.4],
        [20.4, 20.4]
      ];
      for (let i = 0; i < corners.length; i++) {
        const wave = Math.sin(t * 0.09 + i * 1.7);
        if (hdImg) {
          if (wave > -0.15) {
            const sc = 0.55 + Math.max(0, wave) * 0.55;
            drawHDStarGlint(ctx, dx + (corners[i][0] / 24) * s, dy + (corners[i][1] / 24) * s, Math.max(3.5, s * 0.056 * sc), "#ffd447", "#ffffff", 0);
          }
        } else if (wave > 0.25) {
          drawSparkCross(ctx, dx, dy, u, Math.round(corners[i][0]), Math.round(corners[i][1]), "#ffd447", "#ffffff");
        } else if (wave > -0.2) {
          drawPixel(ctx, dx, dy, u, Math.round(corners[i][0]), Math.round(corners[i][1]), 1, 1, "#fff3a1");
        }
      }
    }

    // Easter-Egg twin cyan/gold sparkles
    if (weapon.isEasterEgg) {
      const pulseA = Math.sin(t * 0.11);
      if (hdImg) {
        if (pulseA > -0.15) drawHDStarGlint(ctx, dx + (3.2 / 24) * s, dy + (5.0 / 24) * s, Math.max(4, s * 0.062), "#5ce1e6", "#ffffff", 0);
        if (pulseA < 0.45) drawHDStarGlint(ctx, dx + (20.4 / 24) * s, dy + (18.4 / 24) * s, Math.max(4, s * 0.062), "#ffd447", "#ffffff", 0);
      } else {
        if (pulseA > 0.05) drawSparkCross(ctx, dx, dx ? dy : dy, u, 3, 5, "#5ce1e6", "#ffffff");
        if (pulseA < 0.25) drawSparkCross(ctx, dx, dy, u, 20, 18, "#ffd447", "#ffffff");
      }
    }

    // Booster overdrive rising sparks
    if (weapon.isBoosted) {
      const bt = weapon.boostTier || 1;
      const bCol = bt >= 3 ? "#4da6ff" : (bt === 2 ? "#ff9f43" : "#5ce1e6");
      const bHi = bt >= 3 ? "#ffd447" : "#ffffff";
      for (let i = 0; i < 4; i++) {
        const px = 4 + ((i * 5 + Math.floor(t * 0.3)) % 16);
        const py = 21 - ((Math.floor(t * 0.9) + i * 6) % 18);
        if (hdImg) {
          drawHDStarGlint(ctx, dx + (px / 24) * s, dy + (py / 24) * s, Math.max(3, s * 0.045), bCol, bHi, 0);
        } else {
          drawPixel(ctx, dx, dy, u, px, py, 1, 3, bCol);
          drawPixel(ctx, dx, dy, u, px, py, 1, 1, bHi);
        }
      }
    }

    // Anti-Synergy backfire smoke puffs
    if (weapon.isAntiSynergy) {
      const smokeImg = hdImg && SpriteEngine.getVfxArtImage && SpriteEngine.getVfxArtImage("vfx_smoke_puff");
      for (let i = 0; i < 3; i++) {
        const phase = (t * 0.4 + i * 7) % 18;
        const sx = 9 + i * 3 + Math.sin(t * 0.1 + i) * 2;
        const sy = 14 - phase * 0.65;
        ctx.save();
        ctx.globalAlpha = Math.max(0.15, 0.72 - phase / 24);
        if (hdImg) {
          const px = dx + (sx / 24) * s;
          const py = dy + (sy / 24) * s;
          const pSz = Math.max(8, s * (0.13 + (phase / 18) * 0.08));
          if (smokeImg) {
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(smokeImg, px - pSz * 0.5, py - pSz * 0.5, pSz, pSz);
          } else {
            drawHDCartoonOrb(ctx, px, py, pSz * 0.42, "#c8bede");
          }
        } else {
          drawPixel(ctx, dx, dy, u, Math.round(sx), Math.round(sy), 3, 2, "#b0a4d4");
        }
        ctx.restore();
      }
    }

    // Live animated elemental mutation FX (dimmed/skipped once permanent charges are burned out)
    if (weapon.mutation && weapon.mutation.id && !weapon.mutationDepleted) {
      if (hdImg) {
        drawHDMutationAccents(ctx, weapon.mutation.id, weapon.mutation.color, dx, dy, s, t);
      } else {
        drawMutationFX(ctx, weapon.mutation.id, weapon.mutation.color, dx, dy, s, t);
      }
    }

    ctx.restore();
  }

  function getWeaponSnapshotURL(weapon) {
    if (!weapon) return "";
    const isHybrid = !!(weapon.fusionDepth >= 1 && weapon.parents);
    const isBespokeHD = !isHybrid && hasHDArt(weapon.key);
    if (isBespokeHD && !getHDImage(weapon.key)) {
      // Avoid caching a blank offscreen canvas before the base64 PNG decodes
      return getHDArtURL(weapon.key);
    }
    const isHDContraption = !isHybrid && !isBespokeHD && hasHDContraption(weapon.key);
    let contraptionReady = false;
    if (isHDContraption) {
      const pair = parsePairIds(weapon.key);
      const r0 = !pair[0] || !SpriteEngine.hasHDItem(pair[0]) || !!SpriteEngine.getHDItemImage(pair[0]);
      const r1 = !pair[1] || !SpriteEngine.hasHDItem(pair[1]) || !!SpriteEngine.getHDItemImage(pair[1]);
      contraptionReady = !!(pair && r0 && r1);
    }
    const isHD = isHybrid || isBespokeHD || contraptionReady;
    const mutId = (weapon.mutation && weapon.mutation.id) ? weapon.mutation.id : "none";
    const flags = (weapon.mutationDepleted ? "D" : "") + (weapon.isBoosted ? ("B" + (weapon.boostTier || 1)) : "") + (weapon.isAntiSynergy ? "X" : "") + (weapon.isEasterEgg ? "E" : "");
    const cacheKey = weapon.key + "_g" + (weapon.fusionDepth || 0) + "_" + mutId + "_" + flags;
    const cachedSnap = lruGet(snapshotURLCache, snapshotURLOrder, cacheKey);
    if (cachedSnap) return cachedSnap;

    const dim = isHD ? 272 : 96;
    const c = document.createElement("canvas");
    c.width = dim;
    c.height = dim;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = isHD;
    if (isHD) ctx.imageSmoothingQuality = "high";

    // Determine backdrop glow color from mutation -> hybrid -> special -> Star -> fused item power
    let glowA = "#464d63";
    let glowB = "#7f8fa6";
    if (weapon.mutation && weapon.mutation.color && !weapon.mutationDepleted) {
      glowA = shadeHex(weapon.mutation.color, -0.35);
      glowB = resolveColor(weapon.mutation.color, "#ffd447");
    } else if (isHybrid) {
      glowA = weapon.fusionDepth >= 2 ? "#7a236b" : "#155770";
      glowB = weapon.fusionDepth >= 2 ? "#ff79c6" : "#5ce1e6";
    } else if (weapon.isAntiSynergy) {
      glowA = "#5a221d";
      glowB = "#ff9f43";
    } else if (weapon.isEasterEgg) {
      glowA = "#125c54";
      glowB = "#5ce1e6";
    } else if (weapon.isStar) {
      glowA = "#c99212";
      glowB = "#ffd447";
    } else if (weapon.items && weapon.items.length >= 1) {
      const it0 = lookupItem(weapon.items[0]);
      const it1 = lookupItem(weapon.items[1]);
      const maxP = Math.max(
        it0 && it0.power ? it0.power : 0,
        it1 && it1.power ? it1.power : 0
      );
      if (maxP >= 70) { glowA = "#5c2d91"; glowB = "#ff79c6"; }
      else if (maxP >= 40) { glowA = "#1d3b8b"; glowB = "#5ce1e6"; }
      else if (maxP >= 18) { glowA = "#155729"; glowB = "#6ee787"; }
      else { glowA = "#464d63"; glowB = "#a86432"; }
    }

    // Transparent canvas with only a soft translucent radial rarity aura fading cleanly to alpha 0 before edges
    const cx = dim / 2;
    const cy = dim / 2;
    ctx.clearRect(0, 0, dim, dim);

    // Subtle soft rarity / mutation halo glow (fades cleanly to rgba(0, 0, 0, 0) before canvas edges)
    ctx.save();
    ctx.globalAlpha = (weapon.mutation && weapon.mutation.id) ? 0.28 : (weapon.isStar ? 0.22 : 0.16);
    const glowRadius = dim * 0.44;
    const glowGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, glowRadius);
    glowGrad.addColorStop(0, glowB);
    glowGrad.addColorStop(0.55, glowA);
    glowGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;

    // Draw native 256x256 HD weapon (centered at 8,8) OR 24x24 sprite scaled 3x (72x72 at 12,12)
    if (isHD) {
      drawAnimatedWeapon(ctx, weapon, 8, 8, 256, 22);
    } else {
      drawAnimatedWeapon(ctx, weapon, 12, 12, 72, 22);
    }

    const url = c.toDataURL("image/png");
    if ((!isHDContraption || contraptionReady) && (!isHybrid || isWeaponArtReady(weapon))) {
      lruPut(snapshotURLCache, snapshotURLOrder, 128, cacheKey, url);
    }
    return url;
  }

  function clearCaches() {
    for (const k in baseCanvasCache) {
      if (Object.prototype.hasOwnProperty.call(baseCanvasCache, k)) delete baseCanvasCache[k];
    }
    for (const k in snapshotURLCache) {
      if (Object.prototype.hasOwnProperty.call(snapshotURLCache, k)) delete snapshotURLCache[k];
    }
    snapshotURLOrder.length = 0;
    for (const k in contraptionCanvasCache) {
      if (Object.prototype.hasOwnProperty.call(contraptionCanvasCache, k)) delete contraptionCanvasCache[k];
    }
    contraptionCanvasOrder.length = 0;
    for (const k in contraptionURLCache) {
      if (Object.prototype.hasOwnProperty.call(contraptionURLCache, k)) delete contraptionURLCache[k];
    }
    contraptionURLOrder.length = 0;
    for (const k in hybridCanvasCache) {
      if (Object.prototype.hasOwnProperty.call(hybridCanvasCache, k)) delete hybridCanvasCache[k];
    }
    hybridCanvasOrder.length = 0;
  }

  function invalidateVfxSnapshots() {
    for (const k in snapshotURLCache) {
      if (k.indexOf("_none_") === -1 || k.indexOf("X") !== -1) {
        delete snapshotURLCache[k];
      }
    }
  }

  return {
    CHASSIS: CHASSIS,
    MOTIFS: MOTIFS,
    TEXTURES: TEXTURES,
    hasHDArt: hasHDArt,
    invalidateVfxSnapshots: invalidateVfxSnapshots,
    hasHDContraption: hasHDContraption,
    hasHDVisual: hasHDVisual,
    getHDArtURL: getHDArtURL,
    getHybridWeaponCanvas: getHybridWeaponCanvas,
    getBaseWeaponCanvas: getBaseWeaponCanvas,
    drawAnimatedWeapon: drawAnimatedWeapon,
    getWeaponSnapshotURL: getWeaponSnapshotURL,
    preloadWeapon: preloadWeapon,
    invalidateItemCaches: invalidateItemCaches,
    clearCaches: clearCaches
  };
})();
