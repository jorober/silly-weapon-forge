/* ============================================================================
   SILLY WEAPON FORGE v3 - RETRO ARCADE TARGET DUMMY ARENA
   ============================================================================ */

const DummyArena = (() => {
  const CW = 280;
  const CH = 156;
  const FLOOR_Y = 122;
  const DUMMY_X = 204;
  const DUMMY_BASE_Y = 138;
  const WEAP_HOME_X = 52;
  const WEAP_HOME_Y = 86;
  const WEAP_SIZE = 44;

  // Compact 3x5 / 4x5 uppercase bitmap pixel font (plain ASCII)
  const FONT = {
    "0": ["111", "101", "101", "101", "111"],
    "1": ["010", "110", "010", "010", "111"],
    "2": ["111", "001", "111", "100", "111"],
    "3": ["111", "001", "111", "001", "111"],
    "4": ["101", "101", "111", "001", "001"],
    "5": ["111", "100", "111", "001", "111"],
    "6": ["111", "100", "111", "101", "111"],
    "7": ["111", "001", "010", "010", "010"],
    "8": ["111", "101", "111", "101", "111"],
    "9": ["111", "101", "111", "001", "111"],
    "A": ["010", "101", "111", "101", "101"],
    "B": ["110", "101", "110", "101", "110"],
    "C": ["111", "100", "100", "100", "111"],
    "D": ["110", "101", "101", "101", "110"],
    "E": ["111", "100", "110", "100", "111"],
    "F": ["111", "100", "110", "100", "100"],
    "G": ["111", "100", "101", "101", "111"],
    "H": ["101", "101", "111", "101", "101"],
    "I": ["111", "010", "010", "010", "111"],
    "J": ["001", "001", "001", "101", "111"],
    "K": ["101", "101", "110", "101", "101"],
    "L": ["100", "100", "100", "100", "111"],
    "M": ["10001", "11011", "10101", "10001", "10001"],
    "N": ["1001", "1101", "1011", "1001", "1001"],
    "O": ["111", "101", "101", "101", "111"],
    "P": ["111", "101", "111", "100", "100"],
    "Q": ["111", "101", "101", "111", "001"],
    "R": ["110", "101", "110", "101", "101"],
    "S": ["111", "100", "111", "001", "111"],
    "T": ["111", "010", "010", "010", "010"],
    "U": ["101", "101", "101", "101", "111"],
    "V": ["101", "101", "101", "101", "010"],
    "W": ["10001", "10001", "10101", "11011", "10001"],
    "X": ["101", "101", "010", "101", "101"],
    "Y": ["101", "101", "010", "010", "010"],
    "Z": ["111", "001", "010", "100", "111"],
    "!": ["1", "1", "1", "0", "1"],
    "?": ["111", "001", "010", "000", "010"],
    "/": ["001", "001", "010", "100", "100"],
    "-": ["000", "000", "111", "000", "000"],
    "+": ["000", "010", "111", "010", "000"],
    ":": ["0", "1", "0", "1", "0"],
    ".": ["0", "0", "0", "0", "1"],
    "%": ["101", "001", "010", "100", "101"],
    " ": ["00", "00", "00", "00", "00"]
  };

  function col(key, fallback) {
    if (typeof PAL !== "undefined" && PAL && PAL[key]) return PAL[key];
    return fallback || "#ffffff";
  }

  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function measurePixelText(text, scale) {
    const s = scale || 1;
    const up = String(text || "").toUpperCase();
    let w = 0;
    for (let i = 0; i < up.length; i++) {
      const g = FONT[up[i]] || FONT[" "];
      w += g[0].length * s + (i < up.length - 1 ? s : 0);
    }
    return w;
  }

  function drawPixelText(ctx, text, x, y, scale, color, shadowColor, align) {
    const s = scale || 1;
    const up = String(text || "").toUpperCase();
    let startX = Math.round(x);
    if (align === "center") {
      startX = Math.round(x - measurePixelText(up, s) / 2);
    } else if (align === "right") {
      startX = Math.round(x - measurePixelText(up, s));
    }
    const startY = Math.round(y);
    let cx = startX;
    for (let i = 0; i < up.length; i++) {
      const g = FONT[up[i]] || FONT[" "];
      for (let r = 0; r < g.length; r++) {
        const row = g[r];
        for (let c = 0; c < row.length; c++) {
          if (row[c] === "1") {
            if (shadowColor) {
              ctx.fillStyle = shadowColor;
              ctx.fillRect(cx + c * s + s, startY + r * s + s, s, s);
            }
            ctx.fillStyle = color;
            ctx.fillRect(cx + c * s, startY + r * s, s, s);
          }
        }
      }
      cx += g[0].length * s + s;
    }
  }

  function drawOutlinedText(ctx, text, x, y, scale, color, outlineColor, align) {
    const s = scale || 1;
    const up = String(text || "").toUpperCase();
    let startX = Math.round(x);
    if (align === "center") {
      startX = Math.round(x - measurePixelText(up, s) / 2);
    } else if (align === "right") {
      startX = Math.round(x - measurePixelText(up, s));
    }
    const startY = Math.round(y);
    // Outline pass
    ctx.fillStyle = outlineColor || col("k", "#120d1d");
    let cx = startX;
    for (let i = 0; i < up.length; i++) {
      const g = FONT[up[i]] || FONT[" "];
      for (let r = 0; r < g.length; r++) {
        for (let c = 0; c < g[r].length; c++) {
          if (g[r][c] === "1") {
            ctx.fillRect(cx + c * s - 1, startY + r * s, s + 2, s);
            ctx.fillRect(cx + c * s, startY + r * s - 1, s, s + 2);
          }
        }
      }
      cx += g[0].length * s + s;
    }
    // Foreground pass
    drawPixelText(ctx, up, startX, startY, s, color, null, "left");
  }

  function drawEllipse(ctx, cx, cy, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(Math.round(cx), Math.round(cy), Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function getWeaponDamage(w) {
    if (!w) return 25;
    if (typeof w.damage === "number" && !isNaN(w.damage) && w.damage <= 0) return 0;
    if (typeof w.eff === "number" && !isNaN(w.eff) && w.eff <= 0 && (w.damage == null || w.damage <= 0)) return 0;
    if (typeof BattleSystem !== "undefined" && BattleSystem && typeof BattleSystem.getWeaponCombatPower === "function") {
      const pwr = BattleSystem.getWeaponCombatPower(w);
      if (typeof pwr === "number" && !isNaN(pwr) && pwr > 0) return Math.max(0, Math.round(pwr * 0.55));
    }
    if (typeof w.damage === "number" && !isNaN(w.damage)) return Math.max(0, Math.round(w.damage));
    if (typeof w.eff === "number" && !isNaN(w.eff)) return Math.max(0, Math.round(w.eff));
    return 25;
  }

  function getMutId(w) {
    if (!w || !w.mutation) return null;
    if (typeof w.mutation === "string") return w.mutation;
    if (typeof w.mutation === "object" && w.mutation.id) return w.mutation.id;
    return null;
  }

  function getEffectKind(w) {
    if (!w || !w.effect) return "whack";
    return String(w.effect);
  }

  function getAttackAnim(w) {
    const valid = { swing: 1, shoot: 1, spin: 1, beam: 1, drop: 1 };
    const explicit = w && (w.motion || w.attackAnim || w.anim || w.attackType || w.style);
    if (explicit && valid[explicit]) return explicit;
    const mut = getMutId(w);
    const eff = getEffectKind(w);
    if (mut === "cosmic" || mut === "void") return "drop";
    if (eff === "laser" || eff === "sonic" || eff === "water") return "beam";
    if (eff === "void" || eff === "boom") return "drop";
    if (eff === "ink" || eff === "twang" || eff === "sticky" || eff === "freeze" || eff === "slime") return "shoot";
    if (eff === "slip" || eff === "glitter") return "spin";
    return "swing";
  }

  function getBeamColors(eff, mut) {
    if (mut === "inferno") return [col("r"), col("o"), col("Y")];
    if (mut === "frost") return [col("u"), col("e"), col("w")];
    if (mut === "volt") return [col("u"), col("E"), col("y")];
    if (mut === "slime") return [col("f"), col("l"), col("L")];
    if (mut === "void") return [col("V"), col("v"), col("p")];
    if (mut === "disco") return [col("z"), col("y"), col("e")];
    if (mut === "cosmic") return [col("v"), col("y"), col("w")];
    if (mut === "fizzy") return [col("a"), col("E"), col("w")];
    switch (eff) {
      case "laser": return [col("z"), col("r"), col("w")];
      case "sonic": return [col("u"), col("e"), col("w")];
      case "water": return [col("i"), col("u"), col("E")];
      case "ink": return [col("k"), col("i"), col("u")];
      case "slime": return [col("f"), col("l"), col("L")];
      case "freeze": return [col("u"), col("e"), col("w")];
      case "zap": return [col("u"), col("y"), col("w")];
      default: return [col("o"), col("y"), col("w")];
    }
  }

  function getProjectileKind(w) {
    const nm = w && w.name ? String(w.name).toLowerCase() : "";
    const eff = getEffectKind(w);
    const mut = getMutId(w);
    if (nm.indexOf("banana") >= 0 || eff === "slip") return "banana";
    if (nm.indexOf("plunger") >= 0) return "plunger";
    if (nm.indexOf("rock") >= 0 || nm.indexOf("pebble") >= 0) return "rock";
    if (nm.indexOf("firework") >= 0 || nm.indexOf("rocket") >= 0 || eff === "boom") return "rocket";
    if (eff === "ink") return "ink";
    if (eff === "laser") return "laser";
    if (eff === "freeze" || mut === "frost") return "ice";
    if (eff === "slime" || mut === "slime") return "slime";
    if (eff === "sticky") return "sticky";
    if (eff === "glitter") return "star";
    if (eff === "honk") return "honk";
    if (eff === "water") return "water";
    if (eff === "sonic") return "sonic";
    if (eff === "void" || mut === "void") return "void";
    if (eff === "poof") return "feather";
    if (eff === "zap" || mut === "volt") return "bolt";
    return "rock";
  }

  function getPayloadKind(w) {
    const mut = getMutId(w);
    const eff = getEffectKind(w);
    if (mut === "cosmic") return "comet";
    if (mut === "void" || eff === "void") return "vortex";
    if (mut === "inferno") return "meteor";
    if (mut === "frost" || eff === "freeze") return "glacier";
    if (mut === "disco" || eff === "glitter") return "disco";
    if (mut === "slime" || eff === "slime") return "jelly";
    if (eff === "boom") return "bomb";
    if (eff === "poof") return "pillow";
    return "anvil";
  }

  // ---- Stage helper ----
  function computeStage(hpVal, maxHpVal) {
    if (hpVal <= 0) return { name: "OBLITERATED!", badge: "OBLITERATED!", idx: 4 };
    const pct = (hpVal / maxHpVal) * 100;
    if (pct >= 76) return { name: "PRISTINE", badge: "PRISTINE", idx: 0 };
    if (pct >= 51) return { name: "SCUFFED", badge: "SCUFFED", idx: 1 };
    if (pct >= 26) return { name: "BATTERED", badge: "BATTERED", idx: 2 };
    return { name: "HANGING BY A THREAD", badge: "BY A THREAD", idx: 3 };
  }

  // ---- 6 Purchasable & Swappable Typed Target Dummies (Plan 3 v6 Sinks: ★13,590 total) ----
  const TARGET_DUMMIES = [
    { id: "straw", name: "Straw Scarecrow", cost: 0, maxHp: 220, physicsType: "WOOD", desc: "Classic burlap target. Weak to METAL." },
    { id: "tincan", name: "Tin Can Knight", cost: 160, maxHp: 320, physicsType: "METAL", desc: "Clangs loudly. Weak to FIRE." },
    { id: "splash", name: "Splash Barrel", cost: 480, maxHp: 480, physicsType: "WATER", desc: "Sloshes on impact. Weak to ELECTRIC." },
    { id: "bbq", name: "Backyard BBQ", cost: 1150, maxHp: 720, physicsType: "FIRE", desc: "Sizzles hot coals. Weak to WATER." },
    { id: "toasterbot", name: "Toaster-Bot 5000", cost: 3300, maxHp: 1100, physicsType: "ELECTRIC", desc: "Sparks wildly. Weak to WOOD." },
    { id: "goldtrophy", name: "Solid Gold Trophy", cost: 8500, maxHp: 1800, physicsType: "NEUTRAL", desc: "Luxury flex. +4% salvage tip on KO." }
  ];

  function getDummy(id) {
    for (let i = 0; i < TARGET_DUMMIES.length; i++) {
      if (TARGET_DUMMIES[i].id === id) return TARGET_DUMMIES[i];
    }
    return TARGET_DUMMIES[0];
  }

  // ---- Internal Arena State ----
  let canvas = null;
  let ctx = null;
  let onStatus = null;
  let matchupObserver = null;
  let activeDummy = TARGET_DUMMIES[0];
  let weapon = null;
  let running = false;
  let rafId = null;
  let autoHitTimer = null;
  let tick = 0;

  let maxHp = activeDummy.maxHp;
  let hp = activeDummy.maxHp;
  let displayHp = activeDummy.maxHp;
  let hits = 0;
  let combo = 0;
  let destroyed = false;
  let overkill = false;
  let lastDmg = 0;

  let respawnBounce = 0;
  let hitstop = 0;
  let shakeTimer = 0;
  let shakeMax = 1;
  let shakeMag = 0;
  let lastDrawTime = 0;
  let lastFrameTs = 0;
  let accumMs = 0;
  let flashTimer = 0;
  let xrayTimer = 0;
  let comfyTimer = 0;
  let discoTimer = 0;
  let comboPop = 0;
  let destroyFlash = 0;

  // Dummy spring physics
  let dummyAngle = 0;
  let dummyAngVel = 0;
  let dummyPushX = 0;
  let dummySquashX = 1;
  let dummySquashY = 1;

  // Persistent marks & elemental states
  let frozen = false;
  let scorched = false;
  let inked = false;
  let slimed = false;
  let stickyBlobs = [];
  let activeFx = {
    fizzy: 0,
    slime: 0,
    inferno: 0,
    void: 0
  };
  let decals = [];       // floor stains/puddles
  let stumpDebris = [];  // broken wood/bullseye pieces on ground
  let particles = [];
  let rings = [];
  let floaters = [];
  let vfxAnims = [];
  let lightning = null;
  let comet = null;
  let attack = null;     // active attack state machine
  let dummyFlashCanvas = null;
  let dummyFlashCtx = null;

  function getVfxImg(key) {
    return (typeof SpriteEngine !== "undefined" && SpriteEngine.getVfxArtImage)
      ? SpriteEngine.getVfxArtImage(key)
      : null;
  }

  function resolveDummyStageSprite(skin, stageIdx) {
    if (typeof SpriteEngine === "undefined" || !SpriteEngine.getUIArtImage) return { key: "", img: null };
    const candidates = stageIdx >= 4
      ? ["dummy_" + skin + "_obliterated", "dummy_wreckage"]
      : (stageIdx === 3
        ? ["dummy_" + skin + "_thread", "dummy_" + skin + "_battered", "dummy_" + skin]
        : (stageIdx === 2
          ? ["dummy_" + skin + "_battered", "dummy_" + skin]
          : (stageIdx === 1
            ? ["dummy_" + skin + "_scuffed", "dummy_" + skin]
            : ["dummy_" + skin])));
    for (let i = 0; i < candidates.length; i++) {
      const img = SpriteEngine.getUIArtImage(candidates[i]);
      if (img) return { key: candidates[i], img: img };
    }
    return { key: "", img: null };
  }

  function getDummyStageImage(skin, stageIdx) {
    return resolveDummyStageSprite(skin, stageIdx).img;
  }

  function preloadDummyAssets(skin) {
    if (typeof SpriteEngine === "undefined") return;
    if (SpriteEngine.getUIArtImage && skin) {
      ["", "_scuffed", "_battered", "_thread", "_obliterated"].forEach(suf => {
        SpriteEngine.getUIArtImage("dummy_" + skin + suf);
      });
    }
    if (SpriteEngine.preloadVfxArt) {
      SpriteEngine.preloadVfxArt();
    }
  }

  function spawnVfxAnim(key, x, y, opts) {
    if (!key) return;
    const o = opts || {};
    if (vfxAnims.length > 24) vfxAnims.shift();
    vfxAnims.push({
      key: key,
      x: x,
      y: y,
      vx: o.vx || 0,
      vy: o.vy || 0,
      t: 0,
      dur: o.dur || 22,
      scale: o.scale || 1.0,
      rot: o.rot || 0,
      spin: o.spin || 0,
      flipX: !!o.flipX,
      alpha: o.alpha == null ? 0.96 : o.alpha
    });
  }

  function notifyStatus() {
    if (typeof onStatus !== "function") return;
    const st = computeStage(hp, maxHp);
    try {
      onStatus({
        dummyId: activeDummy.id,
        hp: hp,
        maxHp: maxHp,
        stageName: st.name,
        destroyed: destroyed,
        overkill: overkill,
        combo: combo,
        hits: hits
      });
    } catch (_) {}
  }

  function clearTimers() {
    if (autoHitTimer) {
      clearTimeout(autoHitTimer);
      autoHitTimer = null;
    }
    if (rafId != null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function resetDummyState(withBounce, playSound) {
    hp = maxHp;
    displayHp = maxHp;
    hits = 0;
    combo = 0;
    destroyed = false;
    overkill = false;
    lastDmg = 0;
    respawnBounce = withBounce ? 1.0 : 0;
    hitstop = 0;
    shakeTimer = 0;
    shakeMag = 0;
    flashTimer = 0;
    xrayTimer = 0;
    comfyTimer = 0;
    discoTimer = 0;
    comboPop = 0;
    destroyFlash = 0;
    dummyAngle = 0;
    dummyAngVel = 0;
    dummyPushX = 0;
    dummySquashX = 1;
    dummySquashY = 1;
    frozen = false;
    scorched = false;
    inked = false;
    slimed = false;
    stickyBlobs = [];
    activeFx = { fizzy: 0, slime: 0, inferno: 0, void: 0 };
    decals = [];
    stumpDebris = [];
    particles = [];
    rings = [];
    floaters = [];
    vfxAnims = [];
    lightning = null;
    comet = null;
    attack = null;

    if (withBounce) {
      for (let i = 0; i < 12; i++) {
        spawnParticle({
          x: DUMMY_X + rand(-18, 18),
          y: DUMMY_BASE_Y - 2,
          vx: rand(-1.8, 1.8),
          vy: rand(-2.2, -0.5),
          size: rand(2, 4),
          color: i % 2 === 0 ? col("W") : col("y"),
          life: rand(16, 28),
          gravity: 0.08,
          shape: "square"
        });
      }
      spawnFloater("FRESH!", DUMMY_X, 54, col("L"), 1, 34);
    }
    if (playSound && typeof SFX !== "undefined" && SFX.respawn) {
      SFX.respawn();
    }
    notifyStatus();
  }

  function spawnParticle(p) {
    if (particles.length > 220) particles.shift();
    particles.push({
      x: p.x,
      y: p.y,
      vx: p.vx || 0,
      vy: p.vy || 0,
      size: p.size || 3,
      color: p.color || col("w"),
      color2: p.color2 || null,
      life: p.life || 24,
      maxLife: p.life || 24,
      gravity: p.gravity == null ? 0.14 : p.gravity,
      drag: p.drag == null ? 0.98 : p.drag,
      rot: p.rot || 0,
      vrot: p.vrot || 0,
      shape: p.shape || "square", // square, star, bubble, heart, z, note, feather, banana, wood, shard, ringdot, pull
      tx: p.tx || DUMMY_X,
      ty: p.ty || 82
    });
  }

  function spawnRing(x, y, maxR, color, speed, thick) {
    rings.push({
      x: x,
      y: y,
      r: 3,
      maxR: maxR || 36,
      color: color || col("w"),
      speed: speed || 2.8,
      thick: thick || 2,
      life: 1
    });
  }

  function spawnFloater(text, x, y, color, scale, life) {
    let fy = y;
    let fx = x;
    for (let i = 0; i < floaters.length; i++) {
      const o = floaters[i];
      if (o.life > o.maxLife * 0.55 && Math.abs(o.x - fx) < 48 && Math.abs(o.y - fy) < 15) {
        fy -= 15;
        if (fy < 24) {
          fy = y + 15;
          fx = clamp(fx - 26, 62, CW - 36);
        }
      }
    }
    floaters.push({
      text: String(text),
      x: fx,
      y: fy,
      vy: -0.78,
      color: color || col("y"),
      scale: scale || 1,
      life: life || 69,
      maxLife: life || 69
    });
  }

  function addDecal(x, w, h, color, hiColor) {
    if (decals.length > 18) decals.shift();
    decals.push({
      x: clamp(x, 120, CW - 14),
      y: FLOOR_Y + rand(2, 16),
      w: w,
      h: h,
      color: color,
      hi: hiColor || null
    });
  }

  function addStickyBlob(kind) {
    if (stickyBlobs.length > 16) stickyBlobs.shift();
    stickyBlobs.push({
      ox: rand(-10, 10),
      oy: rand(-54, -18),
      r: rand(2, 4),
      drip: rand(1, 5),
      color: kind === "slime" ? col("l") : kind === "ink" ? col("i") : col("p"),
      hi: kind === "slime" ? col("L") : kind === "ink" ? col("u") : col("P")
    });
  }

  function addShake(mag, frames) {
    if (typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion()) return;
    if (mag > shakeMag) shakeMag = mag;
    if (frames > shakeTimer) {
      shakeTimer = frames;
      shakeMax = frames;
    }
  }

  // ---- Shatter Frozen Ice Cube ----
  function shatterIce() {
    frozen = false;
    if (typeof SFX !== "undefined" && SFX.shatter) SFX.shatter();
    spawnRing(DUMMY_X, 82, 44, col("E"), 4.2, 2);
    spawnVfxAnim("vfx_mut_frost", DUMMY_X, 82, { scale: 1.05, dur: 24, spin: 0.06 });
    spawnFloater("SHATTER!", DUMMY_X, 44, col("E"), 1, 69);
    addShake(4, 10);
    hitstop = Math.max(hitstop, 5);
    for (let i = 0; i < 20; i++) {
      const a = rand(0, Math.PI * 2);
      const spd = rand(1.6, 5.2);
      spawnParticle({
        x: DUMMY_X + rand(-14, 14),
        y: 82 + rand(-24, 20),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 2.0,
        size: rand(3, 6),
        color: i % 3 === 0 ? col("w") : i % 3 === 1 ? col("E") : col("e"),
        life: rand(26, 46),
        gravity: 0.22,
        rot: rand(0, 6.28),
        vrot: rand(-0.35, 0.35),
        shape: "shard"
      });
    }
  }

  // ---- Destruction Explosion ----
  function triggerDestruction(isOverkill) {
    destroyed = true;
    overkill = !!isOverkill;
    destroyFlash = 14;
    addShake(isOverkill ? 8 : 6, isOverkill ? 24 : 16);
    hitstop = Math.max(hitstop, isOverkill ? 9 : 7);

    if (typeof SFX !== "undefined") {
      if (isOverkill && SFX.overkill) SFX.overkill();
      else if (SFX.destroy) SFX.destroy();
    }

    spawnRing(DUMMY_X, 86, isOverkill ? 82 : 62, isOverkill ? col("y") : col("o"), 4.5, 3);
    spawnRing(DUMMY_X, 86, isOverkill ? 58 : 42, col("w"), 3.2, 2);
    spawnVfxAnim("vfx_crit_burst", DUMMY_X, 84, { scale: isOverkill ? 1.55 : 1.25, dur: isOverkill ? 32 : 26, spin: 0.04 });
    spawnVfxAnim("vfx_smoke_puff", DUMMY_X - 10, 74, { scale: 0.92, dur: 38, vy: -0.45, alpha: 0.82 });
    spawnVfxAnim("vfx_smoke_puff", DUMMY_X + 14, 78, { scale: 0.82, dur: 34, vy: -0.38, flipX: true, alpha: 0.78 });

    // Big burst of wood splinters, straw clouds, burlap scraps, bullseye bits
    for (let i = 0; i < 58; i++) {
      const a = rand(-Math.PI * 0.95, -Math.PI * 0.05) + rand(-0.35, 0.35);
      const spd = rand(1.5, isOverkill ? 7.2 : 5.6);
      let color = col("b");
      let shape = "wood";
      let size = rand(3, 6);
      if (i < 16) {
        color = pick([col("b"), col("n"), col("c")]);
        shape = "wood";
      } else if (i < 30) {
        color = pick([col("t"), col("T")]);
        shape = "square";
        size = rand(3, 5);
      } else if (i < 42) {
        color = pick([col("y"), col("Y"), col("G")]);
        shape = "feather";
        size = rand(3, 5);
      } else if (i < 50) {
        color = pick([col("r"), col("m"), col("w")]);
        shape = "square";
        size = rand(3, 5);
      } else {
        color = pick([col("W"), col("s"), col("g")]);
        shape = "bubble";
        size = rand(5, 8);
      }
      spawnParticle({
        x: DUMMY_X + rand(-14, 14),
        y: rand(60, 112),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - rand(1.0, 3.0),
        size: size,
        color: color,
        life: rand(34, 66),
        gravity: shape === "bubble" ? -0.02 : 0.22,
        drag: shape === "bubble" ? 0.94 : 0.985,
        rot: rand(0, 6.28),
        vrot: rand(-0.35, 0.35),
        shape: shape
      });
    }

    // Overkill confetti/star shower
    if (isOverkill) {
      const starCols = [col("y"), col("Y"), col("z"), col("e"), col("l"), col("w")];
      for (let i = 0; i < 24; i++) {
        spawnParticle({
          x: DUMMY_X + rand(-24, 24),
          y: rand(56, 98),
          vx: rand(-5.5, 5.5),
          vy: rand(-6.0, -1.8),
          size: rand(3, 5),
          color: pick(starCols),
          life: rand(44, 76),
          gravity: 0.14,
          shape: "star"
        });
      }
    }

    // Persistent fallen wreckage around the smoking stump
    stumpDebris = [
      { kind: "arm", x: DUMMY_X - 30, y: DUMMY_BASE_Y - 1, rot: -0.25 },
      { kind: "bullseye", x: DUMMY_X + 20, y: DUMMY_BASE_Y + 1, rot: 0.2 },
      { kind: "head", x: DUMMY_X - 18, y: DUMMY_BASE_Y + 3, rot: -0.5 },
      { kind: "splinter", x: DUMMY_X + 34, y: DUMMY_BASE_Y - 2, rot: 0.4 },
      { kind: "splinter", x: DUMMY_X - 42, y: DUMMY_BASE_Y + 2, rot: -0.15 },
      { kind: "straw", x: DUMMY_X + 10, y: DUMMY_BASE_Y + 3, rot: 0 },
      { kind: "straw", x: DUMMY_X - 8, y: DUMMY_BASE_Y + 4, rot: 0 }
    ];
  }

  // ---- Effect Bursts (all 16 weapon effects) ----
  function triggerEffectBurst(eff, impactX, impactY) {
    switch (eff) {
      case "ink":
        inked = true;
        spawnVfxAnim("vfx_ink_splat", impactX, impactY, { scale: 0.92, dur: 24, rot: rand(-0.4, 0.4) });
        addDecal(impactX + rand(-18, 22), rand(16, 26), 4, col("i"), col("u"));
        addStickyBlob("ink");
        addStickyBlob("ink");
        spawnFloater("SPLORCH!", impactX - 6, 44, col("u"), 1, 36);
        for (let i = 0; i < 18; i++) {
          spawnParticle({
            x: impactX, y: impactY,
            vx: rand(-3.6, 3.8), vy: rand(-3.8, 0.8),
            size: rand(2, 5), color: i % 3 === 0 ? col("u") : i % 3 === 1 ? col("i") : col("k"),
            life: rand(20, 38), gravity: 0.22, shape: "bubble"
          });
        }
        break;
      case "poof":
        spawnVfxAnim("vfx_smoke_puff", impactX, impactY - 4, { scale: 0.96, dur: 26, vy: -0.35 });
        spawnFloater("POOF!", impactX, 46, col("W"), 1, 34);
        for (let i = 0; i < 16; i++) {
          spawnParticle({
            x: impactX + rand(-8, 8), y: impactY + rand(-10, 10),
            vx: rand(-2.2, 2.6), vy: rand(-2.4, 0.4),
            size: rand(4, 7), color: i % 2 === 0 ? col("w") : col("W"),
            life: rand(22, 42), gravity: 0.03, drag: 0.94, shape: "bubble"
          });
        }
        for (let i = 0; i < 6; i++) {
          spawnParticle({
            x: impactX + rand(-10, 10), y: impactY - 6,
            vx: rand(-1.6, 1.8), vy: rand(-2.2, -0.6),
            size: 4, color: col("w"),
            life: rand(34, 52), gravity: 0.04, shape: "feather"
          });
        }
        break;
      case "twang":
        spawnRing(impactX, impactY, 34, col("p"), 3.2, 2);
        spawnFloater("TWANG!", impactX, 44, col("P"), 1, 34);
        for (let i = 0; i < 12; i++) {
          spawnParticle({
            x: impactX, y: impactY,
            vx: rand(-3.8, 3.8), vy: rand(-3.4, 0.6),
            size: rand(2, 4), color: i % 2 === 0 ? col("p") : col("y"),
            life: rand(18, 32), gravity: 0.16, shape: "square"
          });
        }
        break;
      case "honk":
        spawnRing(impactX, impactY, 38, col("r"), 3.0, 2);
        spawnRing(impactX, impactY, 26, col("y"), 2.4, 2);
        spawnVfxAnim("vfx_sonic_wave", impactX - 6, impactY - 2, { scale: 0.98, dur: 24, vx: 0.85 });
        spawnFloater("HONK!", impactX, 38, col("y"), 2, 40);
        for (let i = 0; i < 12; i++) {
          spawnParticle({
            x: impactX, y: impactY - 12,
            vx: rand(-3.2, 3.2), vy: rand(-3.2, -0.4),
            size: 4, color: i % 2 === 0 ? col("y") : col("r"),
            life: rand(20, 36), gravity: 0.12, shape: "feather"
          });
        }
        break;
      case "boom":
        addShake(7, 16);
        scorched = true;
        addDecal(impactX + rand(-10, 10), 28, 5, col("k"), col("D"));
        spawnRing(impactX, impactY, 54, col("o"), 4.2, 3);
        spawnRing(impactX, impactY, 36, col("Y"), 3.0, 2);
        spawnVfxAnim("vfx_crit_burst", impactX, impactY, { scale: 1.15, dur: 26, spin: 0.05 });
        spawnVfxAnim("vfx_smoke_puff", impactX + 6, impactY - 12, { scale: 0.85, dur: 30, vy: -0.45, alpha: 0.8 });
        spawnFloater("KABOOM!", impactX, 40, col("y"), 1, 42);
        for (let i = 0; i < 28; i++) {
          const a = rand(0, Math.PI * 2);
          const s = rand(1.4, 4.8);
          spawnParticle({
            x: impactX, y: impactY,
            vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.2,
            size: rand(4, 7),
            color: pick([col("Y"), col("y"), col("o"), col("r"), col("D")]),
            life: rand(18, 38), gravity: 0.06, drag: 0.93, shape: "bubble"
          });
        }
        break;
      case "zap":
        xrayTimer = Math.max(xrayTimer, 4);
        addShake(4, 8);
        spawnFloater("ZAP!", impactX, 42, col("E"), 1, 34);
        spawnVfxAnim("vfx_spark_burst", impactX, impactY, { scale: 0.96, dur: 20, spin: 0.12 });
        lightning = { x: DUMMY_X, life: 10, seed: Math.random() * 100 };
        for (let i = 0; i < 16; i++) {
          spawnParticle({
            x: impactX + rand(-10, 10), y: impactY + rand(-14, 14),
            vx: rand(-4.2, 4.2), vy: rand(-4.0, 2.0),
            size: rand(2, 4), color: i % 2 === 0 ? col("y") : col("E"),
            life: rand(12, 22), gravity: 0.08, shape: "star"
          });
        }
        break;
      case "slip":
        spawnFloater("WHOA!", impactX, 42, col("y"), 1, 36);
        spawnVfxAnim("vfx_banana_peel", DUMMY_X - 4, DUMMY_BASE_Y - 6, { scale: 0.72, dur: 30, rot: rand(-0.25, 0.25) });
        dummyAngVel += 0.24;
        for (let i = 0; i < 6; i++) {
          spawnParticle({
            x: impactX + rand(-8, 8), y: impactY - 6,
            vx: rand(-3.5, 3.8), vy: rand(-4.2, -1.6),
            size: 5, color: col("y"), life: rand(28, 46),
            gravity: 0.2, rot: rand(0, 6.28), vrot: rand(-0.4, 0.4), shape: "banana"
          });
        }
        for (let i = 0; i < 8; i++) {
          spawnParticle({
            x: impactX, y: impactY - 12,
            vx: rand(-2.8, 2.8), vy: rand(-3.0, -0.5),
            size: 2, color: col("E"), life: rand(16, 26), gravity: 0.16, shape: "square"
          });
        }
        break;
      case "glitter":
        spawnFloater("FAB!", impactX, 42, col("P"), 1, 38);
        spawnVfxAnim("vfx_mut_disco", impactX, impactY - 4, { scale: 0.95, dur: 26, spin: 0.06 });
        addDecal(impactX + rand(-16, 16), 20, 3, col("p"), col("Y"));
        for (let i = 0; i < 22; i++) {
          spawnParticle({
            x: impactX + rand(-12, 12), y: impactY + rand(-16, 12),
            vx: rand(-3.6, 3.6), vy: rand(-4.0, 0.8),
            size: rand(3, 5),
            color: pick([col("p"), col("P"), col("y"), col("Y"), col("E"), col("w")]),
            life: rand(24, 48), gravity: 0.08, shape: "star"
          });
        }
        break;
      case "sticky":
        addStickyBlob("sticky");
        addStickyBlob("sticky");
        spawnVfxAnim("vfx_goo_splat", impactX, impactY, { scale: 0.86, dur: 24, rot: rand(-0.3, 0.3) });
        addDecal(impactX + rand(-10, 14), 18, 4, col("p"), col("P"));
        spawnFloater("SPLAT!", impactX, 44, col("P"), 1, 34);
        for (let i = 0; i < 14; i++) {
          spawnParticle({
            x: impactX, y: impactY,
            vx: rand(-3.0, 3.0), vy: rand(-2.8, 1.0),
            size: rand(2, 5), color: i % 2 === 0 ? col("p") : col("P"),
            life: rand(20, 36), gravity: 0.2, shape: "bubble"
          });
        }
        break;
      case "freeze":
        if (!destroyed) frozen = true;
        spawnRing(DUMMY_X, 82, 34, col("E"), 2.8, 2);
        spawnVfxAnim("vfx_mut_frost", DUMMY_X, 82, { scale: 0.95, dur: 24, spin: 0.05 });
        spawnFloater("BRRR!", impactX, 42, col("E"), 1, 38);
        for (let i = 0; i < 18; i++) {
          spawnParticle({
            x: DUMMY_X + rand(-14, 14), y: 82 + rand(-22, 16),
            vx: rand(-2.6, 2.6), vy: rand(-2.8, 0.6),
            size: rand(2, 4), color: pick([col("w"), col("E"), col("e")]),
            life: rand(22, 40), gravity: 0.1, shape: "shard"
          });
        }
        break;
      case "slime":
        slimed = true;
        activeFx.slime = 220;
        spawnVfxAnim("vfx_mut_slime", impactX, impactY, { scale: 0.94, dur: 24, rot: rand(-0.3, 0.3) });
        addStickyBlob("slime");
        addStickyBlob("slime");
        addDecal(impactX + rand(-14, 18), 22, 4, col("f"), col("L"));
        spawnFloater("GLORP!", impactX, 44, col("L"), 1, 36);
        for (let i = 0; i < 16; i++) {
          spawnParticle({
            x: impactX, y: impactY,
            vx: rand(-3.0, 3.0), vy: rand(-3.2, 0.6),
            size: rand(3, 5), color: pick([col("l"), col("L"), col("f")]),
            life: rand(22, 40), gravity: 0.2, shape: "bubble"
          });
        }
        break;
      case "laser":
        spawnFloater("PEW!", impactX, 42, col("z"), 1, 34);
        spawnVfxAnim("vfx_spark_burst", impactX, impactY, { scale: 0.9, dur: 18, spin: 0.14 });
        scorched = true;
        for (let i = 0; i < 16; i++) {
          spawnParticle({
            x: impactX, y: impactY + rand(-6, 6),
            vx: rand(-4.0, 4.0), vy: rand(-3.0, 2.2),
            size: rand(2, 4), color: pick([col("z"), col("r"), col("w"), col("E")]),
            life: rand(14, 26), gravity: 0.05, shape: "star"
          });
        }
        break;
      case "sonic":
        spawnRing(impactX, impactY, 56, col("E"), 4.2, 2);
        spawnRing(impactX, impactY, 38, col("u"), 3.2, 2);
        spawnVfxAnim("vfx_sonic_wave", impactX - 8, impactY, { scale: 1.08, dur: 24, vx: 0.95 });
        spawnFloater("BWOOM!", impactX, 40, col("E"), 1, 38);
        addShake(4, 10);
        for (let i = 0; i < 14; i++) {
          spawnParticle({
            x: impactX, y: impactY,
            vx: rand(-4.4, 4.4), vy: rand(-2.2, 2.2),
            size: rand(2, 3), color: i % 2 === 0 ? col("E") : col("w"),
            life: rand(16, 26), gravity: 0, shape: "square"
          });
        }
        break;
      case "void":
        activeFx.void = 160;
        spawnRing(DUMMY_X, 82, 48, col("v"), 2.8, 2);
        spawnVfxAnim("vfx_mut_void", DUMMY_X, 82, { scale: 1.05, dur: 28, spin: -0.09 });
        spawnFloater("WARP!", impactX, 40, col("p"), 1, 38);
        for (let i = 0; i < 20; i++) {
          const a = rand(0, Math.PI * 2);
          const dist = rand(24, 52);
          spawnParticle({
            x: DUMMY_X + Math.cos(a) * dist,
            y: 82 + Math.sin(a) * dist,
            vx: 0, vy: 0, size: rand(2, 4),
            color: pick([col("v"), col("V"), col("p"), col("k")]),
            life: rand(20, 36), gravity: 0, shape: "pull",
            tx: DUMMY_X, ty: 82
          });
        }
        break;
      case "water":
        addDecal(impactX + rand(-14, 16), 28, 4, col("u"), col("E"));
        spawnVfxAnim("vfx_proj_water", impactX, impactY, { scale: 0.95, dur: 20, rot: rand(-0.3, 0.3) });
        spawnFloater("SPLASH!", impactX, 42, col("E"), 1, 36);
        for (let i = 0; i < 20; i++) {
          spawnParticle({
            x: impactX, y: impactY,
            vx: rand(-3.6, 3.6), vy: rand(-4.2, -0.5),
            size: rand(2, 4), color: pick([col("u"), col("e"), col("E"), col("w")]),
            life: rand(20, 38), gravity: 0.24, shape: "bubble"
          });
        }
        break;
      case "whack":
      default:
        spawnRing(impactX, impactY, 28, col("y"), 3.4, 2);
        spawnVfxAnim("vfx_hit_star", impactX, impactY, { scale: 0.92, dur: 18, rot: rand(-0.35, 0.35) });
        spawnFloater("WHACK!", impactX, 44, col("Y"), 1, 32);
        for (let i = 0; i < 14; i++) {
          spawnParticle({
            x: impactX, y: impactY,
            vx: rand(-3.8, 3.8), vy: rand(-3.8, 1.0),
            size: rand(2, 4), color: pick([col("w"), col("y"), col("Y"), col("b")]),
            life: rand(14, 26), gravity: 0.16, shape: i % 3 === 0 ? "star" : "square"
          });
        }
        break;
    }
  }

  // ---- Elemental Mutation FX (all 8 mutations) ----
  function triggerMutationFx(mutId) {
    if (!mutId) return;
    if (typeof SFX !== "undefined" && SFX.mutation) {
      SFX.mutation(mutId);
    }
    spawnVfxAnim("vfx_mut_" + mutId, DUMMY_X, 80, {
      scale: mutId === "cosmic" || mutId === "inferno" ? 1.16 : 1.04,
      dur: 28,
      spin: mutId === "void" ? -0.10 : (mutId === "disco" || mutId === "cosmic" ? 0.08 : 0.04)
    });
    switch (mutId) {
      case "fizzy":
        activeFx.fizzy = 220;
        for (let i = 0; i < 18; i++) {
          spawnParticle({
            x: DUMMY_X + rand(-20, 20), y: rand(68, 120),
            vx: rand(-1.4, 1.4), vy: rand(-2.8, -1.0),
            size: rand(3, 6), color: i % 2 === 0 ? col("E") : col("w"),
            life: rand(24, 48), gravity: -0.05, drag: 0.96, shape: "ringdot"
          });
        }
        break;
      case "slime":
        slimed = true;
        activeFx.slime = 260;
        addStickyBlob("slime");
        addStickyBlob("slime");
        addDecal(DUMMY_X + rand(-16, 16), 24, 4, col("f"), col("L"));
        break;
      case "frost":
        if (!destroyed) frozen = true;
        for (let i = 0; i < 12; i++) {
          spawnParticle({
            x: DUMMY_X + rand(-16, 16), y: rand(56, 114),
            vx: rand(-2.0, 2.0), vy: rand(-2.0, 0.5),
            size: rand(2, 4), color: i % 2 === 0 ? col("E") : col("w"),
            life: rand(20, 36), gravity: 0.08, shape: "shard"
          });
        }
        break;
      case "inferno":
        scorched = true;
        activeFx.inferno = 240;
        addDecal(DUMMY_X + rand(-14, 14), 30, 5, col("k"), col("n"));
        for (let i = 0; i < 16; i++) {
          spawnParticle({
            x: DUMMY_X + rand(-16, 16), y: rand(64, 116),
            vx: rand(-1.6, 1.6), vy: rand(-3.0, -1.2),
            size: rand(3, 5), color: pick([col("r"), col("o"), col("y"), col("Y")]),
            life: rand(18, 34), gravity: -0.08, shape: "square"
          });
        }
        break;
      case "volt":
        xrayTimer = 6; // Exact 6-frame pixel X-ray skeleton flash!
        lightning = { x: DUMMY_X, life: 12, seed: Math.random() * 100 };
        addShake(5, 10);
        for (let i = 0; i < 14; i++) {
          spawnParticle({
            x: DUMMY_X + rand(-12, 12), y: rand(54, 106),
            vx: rand(-4.0, 4.0), vy: rand(-3.5, 2.0),
            size: rand(2, 4), color: pick([col("E"), col("y"), col("w")]),
            life: rand(12, 22), gravity: 0.06, shape: "star"
          });
        }
        break;
      case "void":
        activeFx.void = 220;
        spawnRing(DUMMY_X, 82, 54, col("v"), 2.4, 2);
        for (let i = 0; i < 18; i++) {
          const a = rand(0, Math.PI * 2);
          const dist = rand(26, 54);
          spawnParticle({
            x: DUMMY_X + Math.cos(a) * dist,
            y: 82 + Math.sin(a) * dist,
            size: rand(2, 4),
            color: pick([col("V"), col("v"), col("p"), col("k")]),
            life: rand(22, 40), gravity: 0, shape: "pull",
            tx: DUMMY_X, ty: 82
          });
        }
        break;
      case "disco":
        discoTimer = 150;
        for (let i = 0; i < 8; i++) {
          spawnParticle({
            x: DUMMY_X + rand(-18, 18), y: rand(48, 86),
            vx: rand(-1.2, 1.2), vy: rand(-2.0, -0.8),
            size: 4, color: pick([col("z"), col("y"), col("e"), col("L"), col("p")]),
            life: rand(34, 58), gravity: -0.02, shape: "note"
          });
        }
        break;
      case "cosmic":
        comet = {
          x: 68, y: -12,
          tx: DUMMY_X, ty: 78,
          t: 0, dur: 12,
          hitDone: false
        };
        break;
      default:
        break;
    }
  }

  // ---- Zero-Damage Comedy Hit ----
  function triggerComfyHit() {
    comfyTimer = 115;
    dummyPushX = 4;
    dummyAngVel = 0.06;
    dummySquashX = 1.08;
    dummySquashY = 0.93;
    if (typeof SFX !== "undefined" && SFX.comfy) SFX.comfy();
    spawnFloater("COMFY!", DUMMY_X, 38, col("P"), 1, 46);
    spawnFloater("0 DMG", DUMMY_X, 50, col("w"), 1, 44);
    for (let i = 0; i < 7; i++) {
      spawnParticle({
        x: DUMMY_X + rand(-16, 16), y: rand(56, 86),
        vx: rand(-0.9, 0.9), vy: rand(-1.3, -0.5),
        size: rand(3, 5), color: i % 2 === 0 ? col("p") : col("P"),
        life: rand(38, 62), gravity: -0.015, drag: 0.98, shape: "heart"
      });
    }
    for (let i = 0; i < 3; i++) {
      spawnParticle({
        x: DUMMY_X + rand(6, 18), y: rand(44, 62) - i * 8,
        vx: rand(0.15, 0.4), vy: rand(-0.6, -0.35),
        size: i === 0 ? 1 : 2, color: col("E"),
        life: rand(46, 72), gravity: -0.005, drag: 0.99, shape: "z"
      });
    }
    // Soft pillow feathers
    for (let i = 0; i < 6; i++) {
      spawnParticle({
        x: DUMMY_X - 10 + rand(-4, 6), y: 78 + rand(-8, 8),
        vx: rand(-1.4, 1.0), vy: rand(-1.6, -0.3),
        size: 4, color: col("w"),
        life: rand(26, 44), gravity: 0.03, shape: "feather"
      });
    }
    notifyStatus();
  }

  function spawnDummyHitParticles(ix, iy) {
    const did = activeDummy.id;
    if (did === "tincan") {
      for (let i = 0; i < 10; i++) {
        spawnParticle({ x: ix, y: iy, vx: rand(-4.2, 4.2), vy: rand(-3.5, 0.5), size: rand(2, 4), color: i % 2 === 0 ? col("w") : col("s"), life: rand(14, 24), gravity: 0.22, shape: "star" });
      }
    } else if (did === "splash") {
      for (let i = 0; i < 12; i++) {
        spawnParticle({ x: ix, y: iy - 4, vx: rand(-3.5, 3.5), vy: rand(-4.0, -0.4), size: rand(2, 5), color: i % 2 === 0 ? col("E") : col("u"), life: rand(20, 34), gravity: 0.24, shape: "bubble" });
      }
    } else if (did === "bbq") {
      for (let i = 0; i < 12; i++) {
        spawnParticle({ x: ix, y: iy, vx: rand(-3.2, 3.2), vy: rand(-4.2, -0.6), size: rand(2, 4), color: pick([col("r"), col("o"), col("Y"), col("D")]), life: rand(18, 34), gravity: -0.05, shape: "square" });
      }
    } else if (did === "toasterbot") {
      for (let i = 0; i < 8; i++) {
        spawnParticle({ x: ix, y: iy - 6, vx: rand(-3.8, 3.8), vy: rand(-4.6, -1.0), size: rand(2, 4), color: i % 2 === 0 ? col("y") : col("E"), life: rand(16, 28), gravity: 0.14, shape: "star" });
      }
      spawnParticle({ x: DUMMY_X + rand(-6, 6), y: 42, vx: rand(-1.5, 1.5), vy: -4.2, size: 5, color: col("t"), life: 36, gravity: 0.22, shape: "wood" });
    } else if (did === "goldtrophy") {
      for (let i = 0; i < 14; i++) {
        spawnParticle({ x: ix, y: iy - 4, vx: rand(-4.0, 4.0), vy: rand(-4.2, 0.2), size: rand(2, 4), color: pick([col("Y"), col("y"), col("w")]), life: rand(20, 36), gravity: 0.16, shape: "star" });
      }
    }
  }

  // ---- Resolve Impact ----
  function resolveImpact(atk) {
    if (!atk || atk.impacted) return;
    atk.impacted = true;
    const w = atk.weapon || weapon;
    const rawDmg = getWeaponDamage(w);
    const matchup = (typeof TypeSystem !== "undefined" && TypeSystem.getWeaponAttackMatchup)
      ? TypeSystem.getWeaponAttackMatchup(w, activeDummy.physicsType)
      : { mult: 1.0, cls: "neutral", tag: "NEUTRAL", usedType: (w && w.battleType) || "NEUTRAL" };
    const dmg = rawDmg === 0 ? 0 : Math.max(1, Math.round(rawDmg * matchup.mult));
    const eff = getEffectKind(w);
    const mut = getMutId(w);
    const ix = DUMMY_X - 6;
    const iy = 80;

    if (matchupObserver && matchup.cls !== "neutral") {
      try { matchupObserver(matchup.usedType || (w && w.battleType) || "NEUTRAL", activeDummy.physicsType, matchup); } catch (_) {}
    }

    if (dmg === 0) {
      hits += 1;
      triggerComfyHit();
      return;
    }

    // Shatter existing ice cube BEFORE applying new effect/frost!
    const wasFrozen = frozen;
    if (wasFrozen) {
      shatterIce();
    }

    hits += 1;
    combo += 1;
    comboPop = 14;
    lastDmg = dmg;
    const prevHp = hp;
    hp = Math.max(0, hp - dmg);

    flashTimer = 3;
    dummyPushX = clamp(5 + dmg * 0.14, 5, 18);
    dummyAngVel = clamp(0.12 + dmg * 0.004, 0.12, 0.48);
    dummySquashX = 0.84;
    dummySquashY = 1.15;
    addShake(clamp(2 + dmg * 0.05, 2, 7), clamp(6 + Math.floor(dmg * 0.08), 6, 14));
    hitstop = Math.max(hitstop, dmg >= 60 ? 7 : 5);

    if (typeof SFX !== "undefined") {
      if (SFX.effect) {
        SFX.effect(eff, { pitchMult: Math.min(1.26, 1 + Math.min(8, combo - 1) * 0.03), pan: 0.12 });
      }
      if (SFX.dummyMaterial) {
        SFX.dummyMaterial(activeDummy.id, dmg, { isKill: prevHp > 0 && hp === 0 });
      }
    }
    triggerEffectBurst(eff, ix, iy);
    spawnDummyHitParticles(ix, iy);
    if (mut && !(w && w.mutationDepleted)) {
      // Avoid instantly re-freezing on the exact shatter frame unless it didn't destroy
      if (mut === "frost" && wasFrozen && hp > 0) {
        triggerMutationFx("frost");
      } else if (mut !== "frost") {
        triggerMutationFx(mut);
      } else if (hp > 0) {
        triggerMutationFx("frost");
      }
    }

    if (matchup.cls === "super") {
      if (typeof SFX !== "undefined" && SFX.matchup) SFX.matchup("super", 0.045);
      spawnFloater(matchup.tag || "SUPER EFFECTIVE!", DUMMY_X, 26, col("L"), 1, 70);
    } else if (matchup.cls === "weak") {
      if (typeof SFX !== "undefined" && SFX.matchup) SFX.matchup("weak", 0.045);
      spawnFloater("RESISTED!", DUMMY_X, 26, col("s"), 1, 66);
    }

    const dmgColor = dmg >= 80 ? col("y") : dmg >= 40 ? col("o") : col("w");
    spawnFloater("-" + dmg + (dmg >= 100 ? "!" : ""), DUMMY_X + rand(-8, 8), 58, dmgColor, dmg >= 70 ? 2 : 1, 69);

    if (prevHp > 0 && hp === 0) {
      const isOverkill = (hits === 1 && lastDmg >= maxHp);
      triggerDestruction(isOverkill);
    } else {
      // Stage transition callout!
      const stPrev = computeStage(prevHp, maxHp);
      const stNow = computeStage(hp, maxHp);
      if (stNow.idx > stPrev.idx) {
        if (typeof SFX !== "undefined" && SFX.dummyCrack) SFX.dummyCrack(stNow.idx);
        dummySquashX = 1.24;
        dummySquashY = 0.78;
        spawnVfxAnim(stNow.idx >= 3 ? "vfx_spark_burst" : "vfx_hit_star", DUMMY_X, 78, {
          scale: stNow.idx >= 3 ? 1.08 : 0.88,
          dur: 22,
          spin: 0.08
        });
        if (stNow.idx >= 2) {
          spawnVfxAnim("vfx_smoke_puff", DUMMY_X + rand(-8, 8), 64, {
            scale: 0.74,
            dur: 28,
            vy: -0.42,
            alpha: 0.78
          });
        }
        const stagePop = stNow.idx === 3 ? "BY A THREAD!" : stNow.idx === 2 ? "CRUNCH!" : "BONK!";
        spawnFloater(stagePop, DUMMY_X, 42, stNow.idx === 3 ? col("r") : col("y"), 1, 44);
        // Scatter a couple straw tufts
        for (let i = 0; i < 8; i++) {
          spawnParticle({
            x: DUMMY_X + rand(-10, 10), y: rand(68, 96),
            vx: rand(-3.0, 3.0), vy: rand(-3.2, -0.5),
            size: 3, color: i % 2 === 0 ? col("y") : col("b"),
            life: rand(22, 38), gravity: 0.16, shape: "wood"
          });
        }
      }
    }
    notifyStatus();
  }

  // ---- Start Choreographed Attack ----
  function startAttack(wOverride) {
    if (wOverride) weapon = wOverride;
    if (!weapon) return;

    if (autoHitTimer) {
      clearTimeout(autoHitTimer);
      autoHitTimer = null;
    }

    // If previous attack hasn't landed yet, resolve it cleanly first!
    if (attack && !attack.impacted) {
      resolveImpact(attack);
    }

    // Auto-respawn fresh dummy if obliterated!
    if (destroyed) {
      resetDummyState(true, true);
    }

    const type = getAttackAnim(weapon);
    attack = {
      type: type,
      weapon: weapon,
      t: 0,
      dur: type === "beam" ? 48 : type === "drop" ? 48 : type === "spin" ? 46 : type === "shoot" ? 38 : 38,
      impacted: false,
      projX: WEAP_HOME_X + 20,
      projY: WEAP_HOME_Y - 2,
      projKind: getProjectileKind(weapon),
      payloadKind: getPayloadKind(weapon),
      payloadY: -34,
      beamTick: 0
    };
  }

  // ---- Update Simulation ----
  function update() {
    tick++;
    if (comboPop > 0) comboPop--;
    if (destroyFlash > 0) destroyFlash--;
    if (shakeTimer > 0) {
      shakeTimer--;
      if (shakeTimer === 0) shakeMag = 0;
    }

    // Smooth HP drain bar
    if (displayHp > hp) {
      displayHp = Math.max(hp, displayHp - Math.max(0.8, (displayHp - hp) * 0.14));
    } else if (displayHp < hp) {
      displayHp = hp;
    }

    // Hitstop freeze frame (keeps flash/shake readable while pausing motion!)
    if (hitstop > 0) {
      hitstop--;
      if (flashTimer > 0 && hitstop % 2 === 0) flashTimer--;
      return;
    }

    if (flashTimer > 0) flashTimer--;
    if (xrayTimer > 0) xrayTimer--;
    if (comfyTimer > 0) comfyTimer--;
    if (discoTimer > 0) discoTimer--;
    if (respawnBounce > 0) {
      respawnBounce = Math.max(0, respawnBounce - 0.045);
    }

    // Dummy spring physics
    dummyAngVel += (-dummyAngle * 0.22);
    dummyAngVel *= 0.78;
    dummyAngle += dummyAngVel;
    dummyPushX *= 0.80;
    dummySquashX += (1 - dummySquashX) * 0.22;
    dummySquashY += (1 - dummySquashY) * 0.22;

    // Active elemental ambient effects
    if (activeFx.fizzy > 0) {
      activeFx.fizzy--;
      if (tick % 4 === 0 && !destroyed) {
        spawnParticle({
          x: DUMMY_X + rand(-18, 18), y: rand(70, 120),
          vx: rand(-0.4, 0.4), vy: rand(-1.5, -0.7),
          size: rand(2, 5), color: Math.random() < 0.5 ? col("E") : col("w"),
          life: rand(18, 34), gravity: -0.02, drag: 0.99, shape: "ringdot"
        });
      }
    }
    if (activeFx.slime > 0) {
      activeFx.slime--;
      if (tick % 10 === 0 && !destroyed) {
        spawnParticle({
          x: DUMMY_X + rand(-12, 12), y: rand(68, 102),
          vx: 0, vy: rand(0.3, 0.8),
          size: rand(2, 3), color: Math.random() < 0.5 ? col("l") : col("L"),
          life: rand(20, 32), gravity: 0.14, shape: "bubble"
        });
      }
    }
    if (activeFx.inferno > 0) {
      activeFx.inferno--;
      if (tick % 2 === 0 && !destroyed) {
        spawnParticle({
          x: DUMMY_X + rand(-14, 14), y: rand(62, 114),
          vx: rand(-0.6, 0.6), vy: rand(-2.1, -0.9),
          size: rand(3, 5), color: pick([col("r"), col("o"), col("y"), col("Y")]),
          life: rand(12, 22), gravity: -0.05, shape: "square"
        });
      }
    }
    if (activeFx.void > 0) {
      activeFx.void--;
      if (tick % 3 === 0) {
        const a = rand(0, Math.PI * 2);
        const dist = rand(26, 46);
        spawnParticle({
          x: DUMMY_X + Math.cos(a) * dist,
          y: 84 + Math.sin(a) * dist,
          size: rand(2, 3), color: pick([col("v"), col("V"), col("p")]),
          life: 18, gravity: 0, shape: "pull", tx: DUMMY_X, ty: 84
        });
      }
    }

    // Persistent smoking stump wisps when destroyed
    if (destroyed && tick % 6 === 0) {
      spawnParticle({
        x: DUMMY_X + rand(-4, 4), y: DUMMY_BASE_Y - 14,
        vx: rand(-0.25, 0.35), vy: rand(-0.9, -0.45),
        size: rand(3, 6), color: Math.random() < 0.5 ? col("g") : col("s"),
        life: rand(28, 48), gravity: -0.015, drag: 0.99, shape: "bubble"
      });
    }

    // Disco floating notes
    if (discoTimer > 0 && tick % 12 === 0 && !destroyed) {
      spawnParticle({
        x: DUMMY_X + rand(-20, 20), y: rand(44, 72),
        vx: rand(-0.5, 0.5), vy: rand(-1.1, -0.5),
        size: 4, color: pick([col("z"), col("y"), col("e"), col("L")]),
        life: rand(32, 48), gravity: -0.01, shape: "note"
      });
    }

    // Lightning decay
    if (lightning) {
      lightning.life--;
      if (lightning.life <= 0) lightning = null;
    }

    // Falling Cosmic Comet
    if (comet) {
      comet.t++;
      const p = clamp(comet.t / comet.dur, 0, 1);
      const curX = 68 + (comet.tx - 68) * p;
      const curY = -14 + (comet.ty + 14) * p;
      comet.x = curX;
      comet.y = curY;
      for (let i = 0; i < 2; i++) {
        spawnParticle({
          x: curX + rand(-4, 4), y: curY + rand(-4, 4),
          vx: rand(-1.4, -0.3), vy: rand(-1.4, -0.3),
          size: rand(3, 5), color: pick([col("y"), col("Y"), col("z"), col("E")]),
          life: rand(12, 22), gravity: 0, shape: i === 0 ? "star" : "square"
        });
      }
      if (p >= 1 && !comet.hitDone) {
        comet.hitDone = true;
        if (typeof SFX !== "undefined" && SFX.cometImpact) SFX.cometImpact();
        spawnRing(comet.tx, comet.ty, 66, col("y"), 5.0, 3);
        spawnRing(comet.tx, comet.ty, 46, col("w"), 3.6, 2);
        addShake(6, 14);
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const sp = rand(2.2, 5.2);
          spawnParticle({
            x: comet.tx, y: comet.ty,
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            size: rand(3, 5), color: pick([col("Y"), col("y"), col("z"), col("E"), col("w")]),
            life: rand(22, 38), gravity: 0.04, shape: "star"
          });
        }
        comet = null;
      }
    }

    // Active attack choreography (633-800ms at 60Hz)
    if (attack) {
      attack.t++;
      if (attack.type === "swing") {
        if (attack.t === 18) resolveImpact(attack);
      } else if (attack.type === "shoot") {
        if (attack.t >= 7 && attack.t <= 21) {
          const p = (attack.t - 7) / 14;
          attack.projX = (WEAP_HOME_X + 18) + (DUMMY_X - 10 - (WEAP_HOME_X + 18)) * p;
          attack.projY = (WEAP_HOME_Y - 2) + Math.sin(p * Math.PI) * (attack.projKind === "banana" || attack.projKind === "rock" ? -16 : -3);
          if (attack.t % 2 === 0) {
            spawnParticle({
              x: attack.projX - 4, y: attack.projY,
              vx: rand(-0.6, 0.2), vy: rand(-0.5, 0.5),
              size: 2, color: attack.projKind === "laser" ? col("z") : attack.projKind === "slime" ? col("l") : col("W"),
              life: 12, gravity: 0, shape: "square"
            });
          }
        }
        if (attack.t === 21) resolveImpact(attack);
      } else if (attack.type === "spin") {
        if (attack.t === 26) resolveImpact(attack);
      } else if (attack.type === "beam") {
        if (attack.t === 14) resolveImpact(attack);
        if (attack.t >= 14 && attack.t <= 36) {
          // Sustained beam keeps pushing & vibrating the dummy!
          dummyPushX = Math.max(dummyPushX, 8 + Math.sin(attack.t * 1.9) * 3);
          dummyAngle = Math.max(dummyAngle, 0.14 + Math.sin(attack.t * 2.4) * 0.05);
          if (attack.t % 2 === 0) {
            const bCols = getBeamColors(getEffectKind(attack.weapon), getMutId(attack.weapon));
            spawnParticle({
              x: DUMMY_X - 8, y: 80 + rand(-10, 10),
              vx: rand(-2.5, 3.2), vy: rand(-2.6, 2.2),
              size: rand(2, 4), color: pick(bCols),
              life: rand(12, 20), gravity: 0.06, shape: "square"
            });
          }
        }
      } else if (attack.type === "drop") {
        if (attack.t >= 15 && attack.t <= 28) {
          const p = (attack.t - 15) / 13;
          const eased = p * p;
          attack.payloadY = -36 + (96 + 36) * eased;
        }
        if (attack.t === 28) {
          resolveImpact(attack);
          dummySquashX = 1.24;
          dummySquashY = 0.72;
          addShake(6, 12);
          spawnRing(DUMMY_X, 114, 48, col("y"), 3.8, 2);
        }
      }

      if (attack.t >= attack.dur) {
        attack = null;
      }
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life--;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      if (p.shape === "pull") {
        p.x += (p.tx - p.x) * 0.18;
        p.y += (p.ty - p.y) * 0.18;
      } else {
        p.vy += p.gravity;
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        if (p.y > FLOOR_Y + 14 && p.gravity > 0.1 && (p.shape === "wood" || p.shape === "square" || p.shape === "shard")) {
          p.y = FLOOR_Y + 14;
          p.vy = -p.vy * 0.35;
          p.vx *= 0.65;
        }
      }
    }

    // Update expanding rings
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.r += r.speed;
      r.life = 1 - r.r / r.maxR;
      if (r.r >= r.maxR) rings.splice(i, 1);
    }

    // Update transient HD VFX sprite animations
    for (let i = vfxAnims.length - 1; i >= 0; i--) {
      const va = vfxAnims[i];
      va.t++;
      va.x += va.vx;
      va.y += va.vy;
      if (va.t >= va.dur) vfxAnims.splice(i, 1);
    }

    // Update floating text
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.life--;
      f.y += f.vy;
      f.vy *= 0.94;
      if (f.life <= 0) floaters.splice(i, 1);
    }
  }

  // ---- Drawing: Dojo Background ----
  const dummyBgImgCache = {};
  function getDummyWorkshopBgImg(dummyId) {
    if (typeof HD_BG_ART === "undefined" || !HD_BG_ART || typeof Image === "undefined") return null;
    const key = (dummyId === "splash" || dummyId === "bbq")
      ? "bg_dummy_patio"
      : (dummyId === "toasterbot" || dummyId === "goldtrophy")
        ? "bg_dummy_vault"
        : "bg_dummy_pegboard";
    if (!HD_BG_ART[key]) return null;
    let img = dummyBgImgCache[key];
    if (!img) {
      img = new Image();
      img.src = HD_BG_ART[key];
      dummyBgImgCache[key] = img;
    }
    return (img && img.complete && img.naturalWidth > 0) ? img : null;
  }

  function drawBackground() {
    const bgImg = getDummyWorkshopBgImg(activeDummy && activeDummy.id);
    if (bgImg) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const scale = Math.max(CW / bgImg.naturalWidth, CH / bgImg.naturalHeight);
      const sw = CW / scale;
      const sh = CH / scale;
      const sx = (bgImg.naturalWidth - sw) / 2;
      const sy = (bgImg.naturalHeight - sh) / 2;
      ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, CW, CH);
      ctx.fillStyle = "rgba(18, 13, 29, 0.14)";
      ctx.fillRect(0, 0, CW, CH);
      ctx.restore();
    } else {
    // Warm Saturday-Morning HD Cartoon Workshop Target Wall (replaces 8-bit dark-purple bricks!)
    const wallG = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    wallG.addColorStop(0, "#2c2224");
    wallG.addColorStop(0.55, "#3d2c28");
    wallG.addColorStop(1, "#2f211e");
    ctx.fillStyle = wallG;
    ctx.fillRect(0, 0, CW, FLOOR_Y);

    // Subtle Warm Recessed Pegboard Panel
    ctx.fillStyle = "#352622";
    ctx.strokeStyle = "#181118";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(18, 26, CW - 36, FLOOR_Y - 30, 8);
    ctx.fill();
    ctx.stroke();

    // Soft Pegboard Holes
    ctx.fillStyle = "rgba(18, 12, 16, 0.42)";
    for (let py = 36; py < FLOOR_Y - 12; py += 14) {
      for (let px0 = 28; px0 < CW - 24; px0 += 16) {
        ctx.beginPath();
        ctx.arc(px0, py, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Warm Timber Side Pillars
    const pilG = ctx.createLinearGradient(0, 0, 12, 0);
    pilG.addColorStop(0, "#8f5634");
    pilG.addColorStop(1, "#57321d");
    ctx.fillStyle = pilG;
    ctx.fillRect(6, 22, 11, FLOOR_Y - 22);
    ctx.fillRect(CW - 17, 22, 11, FLOOR_Y - 22);
    ctx.strokeStyle = "#161020";
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 22, 11, FLOOR_Y - 22);
    ctx.strokeRect(CW - 17, 22, 11, FLOOR_Y - 22);

    // Hanging Cartoon Workshop Banner Crest
    ctx.save();
    ctx.fillStyle = "#c92a3e";
    ctx.strokeStyle = "#161020";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(114, 28, 52, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffca3a";
    ctx.beginPath();
    ctx.moveTo(140, 33); ctx.lineTo(143, 39); ctx.lineTo(149, 40); ctx.lineTo(144.5, 44);
    ctx.lineTo(146, 50); ctx.lineTo(140, 47); ctx.lineTo(134, 50); ctx.lineTo(135.5, 44);
    ctx.lineTo(131, 40); ctx.lineTo(137, 39); ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Warm Glowing Cartoon Workshop Lantern Globes
    const pulse = 0.85 + Math.sin(tick * 0.08) * 0.15;
    [32, CW - 32].forEach(lx => {
      const lg = ctx.createRadialGradient(lx, 36, 2, lx, 36, 24);
      lg.addColorStop(0, "rgba(255, 240, 150, " + (0.55 * pulse).toFixed(2) + ")");
      lg.addColorStop(1, "rgba(255, 180, 60, 0)");
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(lx, 36, 24, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#161020"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(lx, 22); ctx.lineTo(lx, 31); ctx.stroke();
      ctx.fillStyle = "#ffca3a";
      ctx.beginPath(); ctx.arc(lx, 36, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff9cc";
      ctx.beginPath(); ctx.arc(lx - 1.5, 34.5, 2, 0, Math.PI * 2); ctx.fill();
    });

    // Warm Varnished Oak Floorboards
    const flG = ctx.createLinearGradient(0, FLOOR_Y, 0, CH);
    flG.addColorStop(0, "#754b32");
    flG.addColorStop(0.35, "#593825");
    flG.addColorStop(1, "#362116");
    ctx.fillStyle = flG;
    ctx.fillRect(0, FLOOR_Y, CW, CH - FLOOR_Y);
    ctx.fillStyle = "#161020";
    ctx.fillRect(0, FLOOR_Y - 2, CW, 3);
    ctx.fillStyle = "rgba(255, 220, 160, 0.28)";
    ctx.fillRect(0, FLOOR_Y + 1, CW, 2);

    ctx.strokeStyle = "rgba(28, 16, 12, 0.42)";
    ctx.lineWidth = 1.2;
    for (let i = -2; i <= 7; i++) {
      const topX = i * 40 + 10;
      ctx.beginPath();
      ctx.moveTo(topX, FLOOR_Y + 1);
      ctx.lineTo(topX + (topX - CW / 2) * 0.35, CH);
      ctx.stroke();
    }
    }

    // Disco sweeping laser beams!
    if (discoTimer > 0) {
      const dCols = [col("z"), col("y"), col("e"), col("L"), col("p"), col("o")];
      ctx.save();
      ctx.globalAlpha = 0.28;
      for (let i = 0; i < 4; i++) {
        const bx = 40 + i * 68;
        const sweep = Math.sin(tick * 0.14 + i * 1.4) * 75;
        ctx.fillStyle = dCols[(i + Math.floor(tick / 6)) % dCols.length];
        ctx.beginPath();
        ctx.moveTo(bx - 5, 22);
        ctx.lineTo(bx + 5, 22);
        ctx.lineTo(bx + sweep + 26, CH);
        ctx.lineTo(bx + sweep - 26, CH);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      // Disco ball drop from ceiling
      const dbx = 140;
      px(ctx, dbx, 22, 1, 10, col("s"));
      px(ctx, dbx - 7, 32, 15, 13, col("k"));
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          px(ctx, dbx - 6 + c * 3, 33 + r * 4, 3, 3, (r + c + Math.floor(tick / 4)) % 2 === 0 ? col("w") : col("E"));
        }
      }
    }

    // Void gravity background swirl
    if (activeFx.void > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.45, activeFx.void / 200);
      drawEllipse(ctx, DUMMY_X, 84, 52 + Math.sin(tick * 0.16) * 5, 42 + Math.cos(tick * 0.16) * 4, col("V"));
      drawEllipse(ctx, DUMMY_X, 84, 32 + Math.cos(tick * 0.2) * 4, 26, col("k"));
      ctx.restore();
      // Rotating void arcs
      ctx.strokeStyle = col("v");
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const a0 = tick * 0.1 + i * 2.09;
        ctx.beginPath();
        ctx.arc(DUMMY_X, 84, 28 + i * 9, a0, a0 + 1.4);
        ctx.stroke();
      }
    }

    // Persistent ground decals (scorch, ink, slime, water, glitter)
    for (let i = 0; i < decals.length; i++) {
      const d = decals[i];
      drawEllipse(ctx, d.x, d.y, d.w / 2, d.h / 2, d.color);
      if (d.hi) {
        drawEllipse(ctx, d.x - 2, d.y - 1, Math.max(2, d.w / 5), Math.max(1, d.h / 4), d.hi);
      }
    }
  }

  // Exact per-sprite horizontal mirror map: mirrors ONLY raw dummy WebPs whose source art faces right,
  // ensuring every dummy in every stage (Pristine, Scuffed, Battered, By a Thread, Obliterated) always faces left!
  const DUMMY_SPRITE_FLIP_X = {
    dummy_straw: true,
    dummy_straw_scuffed: true,
    dummy_tincan: true,
    dummy_tincan_scuffed: true,
    dummy_tincan_obliterated: true,
    dummy_toasterbot: true,
    dummy_toasterbot_scuffed: true,
    dummy_toasterbot_battered: true,
    dummy_toasterbot_thread: true,
    dummy_toasterbot_obliterated: true
  };

  function shouldFlipDummySprite(spriteKey) {
    return !!(spriteKey && DUMMY_SPRITE_FLIP_X[spriteKey]);
  }

  // Per-dummy bottom transparent padding ratios for obliterated wreckage (so every pile sits flush on DUMMY_BASE_Y)
  const WRECK_BOTTOM_PAD = {
    straw: 42 / 256,
    tincan: 25 / 256,
    splash: 53 / 256,
    bbq: 34 / 256,
    toasterbot: 29 / 256,
    goldtrophy: 46 / 256
  };

  // ---- Drawing: Smoking Broken Stump + Wreckage ----
  function drawObliteratedStump() {
    const skin = activeDummy && activeDummy.id;
    const resolvedWreck = resolveDummyStageSprite(skin, 4);
    const wreckImg = resolvedWreck.img;
    if (wreckImg) {
      const ww = 92;
      const wh = 84;
      const padRatio = (skin && WRECK_BOTTOM_PAD[skin] != null) ? WRECK_BOTTOM_PAD[skin] : (28 / 256);
      const drawY = Math.round(DUMMY_BASE_Y - wh * (1 - padRatio) + 2);
      const flipWreckX = shouldFlipDummySprite(resolvedWreck.key);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.save();
      ctx.translate(DUMMY_X, drawY);
      if (flipWreckX) ctx.scale(-1, 1);
      ctx.drawImage(wreckImg, -ww * 0.5, 0, ww, wh);
      ctx.restore();
      const smokeImg = getVfxImg("vfx_smoke_puff");
      if (smokeImg) {
        for (let wi = 0; wi < 2; wi++) {
          const p = ((tick * 0.018 + wi * 0.5) % 1);
          const wx = DUMMY_X + (wi === 0 ? -8 : 10) + Math.sin(tick * 0.07 + wi * 2.3) * 5;
          const wy = DUMMY_BASE_Y - 26 - p * 34;
          const ws = 14 + p * 18;
          ctx.save();
          ctx.globalAlpha = (1 - p) * 0.65;
          ctx.drawImage(smokeImg, wx - ws * 0.5, wy - ws * 0.5, ws, ws);
          ctx.restore();
        }
      }
      ctx.restore();
      if (tick % 10 < 5) {
        px(ctx, DUMMY_X - 1, DUMMY_BASE_Y - 12, 2, 2, col("o"));
      }
      return;
    }

    // Fallen debris around stump
    for (let i = 0; i < stumpDebris.length; i++) {
      const d = stumpDebris[i];
      ctx.save();
      ctx.translate(Math.round(d.x), Math.round(d.y));
      ctx.rotate(d.rot);
      if (d.kind === "arm") {
        px(ctx, -12, -3, 24, 6, col("k"));
        px(ctx, -11, -2, 22, 4, col("b"));
        px(ctx, -11, -2, 22, 1, col("t"));
      } else if (d.kind === "bullseye") {
        px(ctx, -6, -5, 12, 10, col("k"));
        px(ctx, -5, -4, 10, 8, col("w"));
        px(ctx, -3, -2, 6, 4, col("r"));
        px(ctx, -1, -1, 2, 2, col("w"));
      } else if (d.kind === "head") {
        px(ctx, -7, -6, 14, 12, col("k"));
        px(ctx, -6, -5, 12, 10, col("t"));
        px(ctx, -5, -1, 4, 4, col("T"));
        // Tiny knocked-out X_X eyes on fallen head
        px(ctx, -4, -3, 1, 1, col("k"));
        px(ctx, -2, -1, 1, 1, col("k"));
        px(ctx, -4, -1, 1, 1, col("k"));
        px(ctx, -2, -3, 1, 1, col("k"));
        px(ctx, 2, -2, 2, 2, col("k"));
      } else if (d.kind === "splinter") {
        px(ctx, -5, -1, 10, 3, col("n"));
        px(ctx, -4, 0, 8, 1, col("b"));
      } else if (d.kind === "straw") {
        px(ctx, -4, 0, 8, 2, col("y"));
        px(ctx, -2, -1, 4, 2, col("Y"));
      }
      ctx.restore();
    }

    // Wooden cross stand base
    px(ctx, DUMMY_X - 20, DUMMY_BASE_Y - 2, 40, 7, col("k"));
    px(ctx, DUMMY_X - 19, DUMMY_BASE_Y - 1, 38, 5, col("n"));
    px(ctx, DUMMY_X - 18, DUMMY_BASE_Y - 1, 36, 2, col("b"));

    // Jagged broken smoking wooden stump
    px(ctx, DUMMY_X - 6, DUMMY_BASE_Y - 15, 12, 16, col("k"));
    px(ctx, DUMMY_X - 5, DUMMY_BASE_Y - 14, 10, 14, col("n"));
    px(ctx, DUMMY_X - 4, DUMMY_BASE_Y - 14, 4, 13, col("b"));
    // Jagged teeth on top of stump
    px(ctx, DUMMY_X - 5, DUMMY_BASE_Y - 17, 3, 4, col("k"));
    px(ctx, DUMMY_X - 4, DUMMY_BASE_Y - 16, 2, 3, col("t"));
    px(ctx, DUMMY_X + 2, DUMMY_BASE_Y - 18, 3, 5, col("k"));
    px(ctx, DUMMY_X + 2, DUMMY_BASE_Y - 17, 2, 4, col("b"));
    // Charred scorch tip
    px(ctx, DUMMY_X - 4, DUMMY_BASE_Y - 14, 8, 3, col("D"));
    // Tiny ember flicker
    if (tick % 10 < 5) {
      px(ctx, DUMMY_X - 1, DUMMY_BASE_Y - 14, 2, 2, col("o"));
    }
  }

  // ---- Drawing: Target Dummy (4 living stages + X-ray + comfy + frost) ----
  function drawDummy() {
    if (destroyed) {
      drawObliteratedStump();
      return;
    }

    const st = computeStage(hp, maxHp).idx;
    const isXray = xrayTimer > 0;
    const isFlash = flashTimer > 0 && !isXray;
    const isComfy = comfyTimer > 0;
    const isDisco = discoTimer > 0;

    // Respawn elastic pop-up bounce
    let bScaleX = 1;
    let bScaleY = 1;
    let bOffsetY = 0;
    if (respawnBounce > 0) {
      const p = 1 - respawnBounce;
      const spring = Math.sin(p * Math.PI * 3.5) * respawnBounce;
      bScaleY = Math.max(0.35, 1 + spring * 0.42);
      bScaleX = Math.max(0.35, 1 - spring * 0.25);
      bOffsetY = -Math.max(0, Math.sin(p * Math.PI) * 18 * respawnBounce);
    }

    // Idle sway / Disco groove / Stage 3 frantic wobble!
    let sway = Math.sin(tick * 0.06) * 0.03;
    let grooveX = 0;
    if (isDisco) {
      grooveX = Math.sin(tick * 0.25) * 6;
      sway = Math.sin(tick * 0.25) * 0.14;
    } else if (st === 3) {
      // Leaning heavily & trembling anxiously!
      sway = 0.24 + Math.sin(tick * 0.36) * 0.045;
    } else if (st === 2) {
      sway = 0.09 + Math.sin(tick * 0.12) * 0.042;
    } else if (st === 1) {
      sway = 0.035 + Math.sin(tick * 0.08) * 0.032;
    }

    const baseX = Math.round(DUMMY_X + dummyPushX + grooveX);
    const baseY = Math.round(DUMMY_BASE_Y + bOffsetY);
    const skin = activeDummy.id;
    const resolvedDummy = resolveDummyStageSprite(skin, st);
    const hdDummyImg = resolvedDummy.img;

    // Draw legacy wooden stand base & snapped pixel arm only for procedural fallback
    if (!hdDummyImg) {
      px(ctx, baseX - 20, DUMMY_BASE_Y - 2, 40, 7, col("k"));
      px(ctx, baseX - 19, DUMMY_BASE_Y - 1, 38, 5, isXray ? col("D") : col("n"));
      px(ctx, baseX - 18, DUMMY_BASE_Y - 1, 36, 2, isXray ? col("d") : col("b"));

      if (st >= 2) {
        ctx.save();
        ctx.translate(baseX + 26, DUMMY_BASE_Y + 2);
        ctx.rotate(0.18);
        px(ctx, -9, -3, 18, 6, col("k"));
        px(ctx, -8, -2, 16, 4, col("b"));
        px(ctx, -8, -2, 16, 1, col("t"));
        ctx.restore();
      }
    }

    // Drop target warning shadow & reticle for "drop" attack before plunge
    if (attack && attack.type === "drop" && attack.t < 20) {
      const warnScale = clamp(attack.t / 18, 0.2, 1.0);
      ctx.save();
      ctx.globalAlpha = 0.45 + warnScale * 0.35;
      drawEllipse(ctx, DUMMY_X, DUMMY_BASE_Y + 2, 24 * warnScale, 6 * warnScale, col("k"));
      ctx.restore();
      if (attack.t % 4 < 2) {
        drawOutlinedText(ctx, "!", DUMMY_X, 28, 2, col("r"), col("k"), "center");
      }
    }

    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.scale(Math.max(0.35, dummySquashX * bScaleX), Math.max(0.35, dummySquashY * bScaleY));
    ctx.rotate(sway + dummyAngle);

    const outline = isXray ? col("E") : col("k");

    if (hdDummyImg) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const dw = 84;
      const dh = 84;
      const drawTopY = -dh + 5; // Compensates for 13px/256 transparent bottom pad so wooden stand sits flush on DUMMY_BASE_Y
      const flipDummyX = shouldFlipDummySprite(resolvedDummy.key);
      if (isFlash || isXray) {
        // Offscreen silhouette tint so flash ONLY fills opaque dummy pixels, never the backdrop!
        if (!dummyFlashCanvas && typeof document !== "undefined") {
          dummyFlashCanvas = document.createElement("canvas");
          dummyFlashCanvas.width = 128;
          dummyFlashCanvas.height = 128;
          dummyFlashCtx = dummyFlashCanvas.getContext("2d");
        }
        ctx.save();
        if (flipDummyX) ctx.scale(-1, 1);
        if (dummyFlashCtx) {
          dummyFlashCtx.clearRect(0, 0, 128, 128);
          dummyFlashCtx.globalCompositeOperation = "source-over";
          dummyFlashCtx.imageSmoothingEnabled = true;
          dummyFlashCtx.drawImage(hdDummyImg, 0, 0, 128, 128);
          dummyFlashCtx.globalCompositeOperation = "source-atop";
          dummyFlashCtx.fillStyle = isXray ? "rgba(79, 209, 232, 0.78)" : "rgba(255, 255, 255, 0.82)";
          dummyFlashCtx.fillRect(0, 0, 128, 128);
          dummyFlashCtx.globalCompositeOperation = "source-over";
          ctx.drawImage(dummyFlashCanvas, -dw / 2, drawTopY, dw, dh);
        } else {
          ctx.drawImage(hdDummyImg, -dw / 2, drawTopY, dw, dh);
        }
        ctx.restore();
      } else {
        ctx.save();
        if (flipDummyX) ctx.scale(-1, 1);
        ctx.drawImage(hdDummyImg, -dw / 2, drawTopY, dw, dh);
        ctx.restore();
        if (scorched) {
          const scImg = getVfxImg("vfx_scorch_mark");
          if (scImg) {
            ctx.save();
            ctx.globalAlpha = 0.72;
            ctx.drawImage(scImg, -22, -52, 44, 34);
            ctx.restore();
          } else {
            ctx.fillStyle = "rgba(20, 14, 18, 0.32)";
            ctx.beginPath(); ctx.arc(0, -34, 18, 0, Math.PI * 2); ctx.fill();
          }
        }
        if (slimed) {
          const gooImg = getVfxImg("vfx_goo_splat");
          if (gooImg) {
            ctx.save();
            ctx.globalAlpha = 0.78;
            ctx.drawImage(gooImg, -22, -58, 44, 36);
            ctx.restore();
          } else {
            ctx.fillStyle = "rgba(150, 242, 61, 0.55)";
            ctx.beginPath(); ctx.ellipse(0, -48, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
          }
        }
        if (inked) {
          const inkImg = getVfxImg("vfx_ink_splat");
          if (inkImg) {
            ctx.save();
            ctx.globalAlpha = 0.76;
            ctx.drawImage(inkImg, -20, -50, 38, 38);
            ctx.restore();
          } else {
            ctx.fillStyle = "rgba(25, 65, 180, 0.45)";
            ctx.beginPath(); ctx.arc(-6, -34, 10, 0, Math.PI * 2); ctx.fill();
          }
        }
        if (frozen) {
          const iceImg = getVfxImg("vfx_ice_block");
          if (iceImg) {
            ctx.save();
            ctx.globalAlpha = 0.68;
            ctx.drawImage(iceImg, -42, -84, 84, 86);
            ctx.restore();
          } else {
            ctx.fillStyle = "rgba(168, 249, 255, 0.42)";
            ctx.strokeStyle = "#e3fdff";
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.roundRect(-34, -80, 68, 82, 10); ctx.fill(); ctx.stroke();
          }
        }
        if (st >= 2) {
          // Rising cartoon smoke wisps for BATTERED & BY A THREAD
          const smokeImg = getVfxImg("vfx_smoke_puff");
          const wispCount = st === 3 ? 3 : 2;
          for (let wi = 0; wi < wispCount; wi++) {
            const p = ((tick * 0.022 + wi * 0.37) % 1);
            const wx = (wi - 1) * 11 + Math.sin(tick * 0.08 + wi * 2.1) * 4;
            const wy = -56 - p * 26;
            ctx.save();
            if (smokeImg) {
              const ws = 12 + p * 16;
              ctx.globalAlpha = (1 - p) * (st === 3 ? 0.72 : 0.50);
              ctx.drawImage(smokeImg, wx - ws * 0.5, wy - ws * 0.5, ws, ws);
            } else {
              const wr = 3.5 + p * 5.5;
              ctx.fillStyle = st === 3
                ? ("rgba(56, 48, 66, " + ((1 - p) * 0.62).toFixed(2) + ")")
                : ("rgba(155, 148, 172, " + ((1 - p) * 0.42).toFixed(2) + ")");
              ctx.beginPath();
              ctx.arc(wx, wy, wr, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        }
        if (st === 3) {
          // Flickering cartoon danger sparks when hanging BY A THREAD (<=25% HP)
          const sparkImg = getVfxImg("vfx_spark_burst");
          for (let si = 0; si < 3; si++) {
            const spPhase = (tick + si * 7) % 18;
            if (spPhase < 9) {
              const ang = (si * 2.1 + tick * 0.06);
              const rad = 18 + spPhase * 1.6;
              const sx = Math.cos(ang) * rad;
              const sy = -42 + Math.sin(ang) * (rad * 0.65);
              ctx.save();
              if (sparkImg) {
                const spSz = 14 + (spPhase < 4 ? spPhase * 1.5 : (9 - spPhase) * 1.2);
                ctx.globalAlpha = Math.max(0.2, 1 - spPhase / 10);
                ctx.translate(sx, sy);
                ctx.rotate(ang);
                ctx.drawImage(sparkImg, -spSz * 0.5, -spSz * 0.5, spSz, spSz);
              } else {
                ctx.fillStyle = spPhase % 2 === 0 ? "#ffd447" : "#ff6b35";
                ctx.beginPath();
                ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.restore();
            }
          }
        }
      }
      ctx.restore();
      ctx.restore();
      return;
    }

    if (skin !== "straw") {
      if (skin === "tincan") {
        // Tin Can Knight (METAL)
        const steel = isFlash ? col("w") : isXray ? col("k") : scorched ? col("D") : col("g");
        const hi = isFlash ? col("w") : isXray ? col("i") : col("s");
        px(ctx, -4, -30, 8, 30, outline); px(ctx, -3, -29, 6, 28, col("D"));
        // Steel shield arms
        px(ctx, -23, -49, 10, 14, outline); px(ctx, -22, -48, 8, 12, steel); px(ctx, -21, -47, 3, 10, hi);
        if (st < 2) { px(ctx, 13, -49, 10, 14, outline); px(ctx, 14, -48, 8, 12, steel); px(ctx, 15, -47, 3, 10, hi); }
        // Riveted barrel torso
        px(ctx, -15, -56, 30, 34, outline); px(ctx, -14, -55, 28, 32, steel); px(ctx, -12, -55, 8, 32, hi);
        px(ctx, -14, -47, 28, 2, col("d")); px(ctx, -14, -32, 28, 2, col("d"));
        if (!isXray && !isFlash) {
          px(ctx, -12, -52, 2, 2, col("w")); px(ctx, 10, -52, 2, 2, col("w"));
          px(ctx, -12, -26, 2, 2, col("w")); px(ctx, 10, -26, 2, 2, col("w"));
          drawEllipse(ctx, 0, -40, 7, 7, col("k")); drawEllipse(ctx, 0, -40, 5, 5, col("r")); drawEllipse(ctx, 0, -40, 2, 2, col("w"));
          if (st >= 1) { px(ctx, -6, -44, 4, 2, col("k")); px(ctx, 4, -33, 5, 2, col("k")); }
        }
        // Bucket helmet head + visor + plume
        px(ctx, -11, -78, 22, 22, outline); px(ctx, -10, -77, 20, 20, steel); px(ctx, -8, -77, 6, 20, hi);
        px(ctx, -3, -84, 6, 6, outline); px(ctx, -2, -83, 4, 5, col("r"));
        if (!isFlash) {
          px(ctx, -8, -69, 16, 4, col("k"));
          px(ctx, -5, -68, 3, 2, st >= 3 ? col("r") : col("E"));
          px(ctx, 2, -68, 3, 2, st >= 3 ? col("r") : col("E"));
        }
      } else if (skin === "splash") {
        // Splash Barrel (WATER)
        const blue = isFlash ? col("w") : isXray ? col("k") : col("i");
        const hi = isFlash ? col("w") : isXray ? col("e") : col("u");
        px(ctx, -16, -54, 32, 50, outline); px(ctx, -15, -53, 30, 48, blue); px(ctx, -13, -53, 10, 48, hi);
        px(ctx, -16, -44, 32, 3, outline); px(ctx, -15, -43, 30, 1, col("s"));
        px(ctx, -16, -20, 32, 3, outline); px(ctx, -15, -19, 30, 1, col("s"));
        // Sloshing water top + bubbly duck face
        const wave = Math.sin(tick * 0.16) * 2;
        drawEllipse(ctx, 0, -56, 15, 5, outline);
        drawEllipse(ctx, 0, -56, 13, 3, col("E"));
        px(ctx, -6, -64 + wave, 4, 8, col("E")); px(ctx, 2, -62 - wave, 5, 6, col("u"));
        px(ctx, -5, -65 + wave, 2, 2, col("w"));
        if (!isFlash && !isXray) {
          px(ctx, -6, -36, 3, 3, col("k")); px(ctx, 3, -36, 3, 3, col("k"));
          px(ctx, -3, -30, 6, 2, col("k"));
          if (st >= 1) { px(ctx, -10, -28, 3, 8, col("E")); px(ctx, 9, -39, 4, 6, col("E")); }
          if (st >= 2) { px(ctx, -14, -40, 5, 3, col("k")); px(ctx, 10, -25, 5, 3, col("k")); }
        }
      } else if (skin === "bbq") {
        // Backyard BBQ (FIRE)
        const red = isFlash ? col("w") : isXray ? col("k") : col("r");
        const hi = isFlash ? col("w") : isXray ? col("i") : col("R");
        // Tripod legs + wheels
        px(ctx, -13, -30, 4, 30, outline); px(ctx, 9, -30, 4, 30, outline);
        px(ctx, -15, -8, 8, 8, col("D")); px(ctx, 7, -8, 8, 8, col("D"));
        // Kettle body
        drawEllipse(ctx, 0, -44, 18, 16, outline);
        drawEllipse(ctx, 0, -44, 16, 14, red);
        drawEllipse(ctx, -5, -47, 7, 6, hi);
        // Sizzling grill band & coals
        px(ctx, -18, -48, 36, 5, outline);
        px(ctx, -16, -47, 32, 3, col("D"));
        px(ctx, -12, -48, 6, 2, tick % 8 < 4 ? col("o") : col("y"));
        px(ctx, 2, -48, 8, 2, tick % 8 < 4 ? col("y") : col("o"));
        // Lid bouncing slightly
        const lidLift = st >= 2 ? -10 : Math.abs(Math.sin(tick * 0.12)) * -3;
        drawEllipse(ctx, 0, -56 + lidLift, 16, 8, outline);
        drawEllipse(ctx, 0, -56 + lidLift, 14, 6, red);
        px(ctx, -4, -67 + lidLift, 8, 4, outline); px(ctx, -3, -66 + lidLift, 6, 2, col("w"));
        if (!isFlash && !isXray) {
          px(ctx, -5, -39, 3, 3, col("k")); px(ctx, 3, -39, 3, 3, col("k"));
          px(ctx, -2, -34, 5, 2, col("k"));
        }
      } else if (skin === "toasterbot") {
        // Toaster-Bot 5000 (ELECTRIC)
        const chrome = isFlash ? col("w") : isXray ? col("k") : col("s");
        const shade = isFlash ? col("w") : isXray ? col("i") : col("g");
        // Legs & antenna
        px(ctx, -10, -24, 6, 24, outline); px(ctx, -9, -23, 4, 22, shade);
        px(ctx, 4, -24, 6, 24, outline); px(ctx, 5, -23, 4, 22, shade);
        px(ctx, -1, -76, 2, 14, outline);
        drawEllipse(ctx, 0, -78, 4, 4, tick % 10 < 5 ? col("E") : col("y"));
        // Dual toast popping from top!
        const popY = st >= 2 ? -68 : (-64 + Math.sin(tick * 0.12) * 3);
        px(ctx, -12, popY, 9, 10, outline); px(ctx, -11, popY + 1, 7, 8, col("t"));
        px(ctx, 3, popY, 9, 10, outline); px(ctx, 4, popY + 1, 7, 8, col("t"));
        // Boxy chrome toaster head/torso
        px(ctx, -18, -58, 36, 36, outline); px(ctx, -17, -57, 34, 34, chrome); px(ctx, -15, -57, 10, 34, col("w"));
        px(ctx, 18, -44, 5, 10, outline); px(ctx, 19, -43, 3, 8, col("r"));
        if (!isFlash && !isXray) {
          px(ctx, -12, -48, 24, 16, col("k"));
          const led = st >= 3 ? col("r") : col("E");
          px(ctx, -8, -43, 5, 4, led); px(ctx, 3, -43, 5, 4, led);
          px(ctx, -5, -36, 10, 2, tick % 6 < 3 ? led : col("y"));
        }
      } else if (skin === "goldtrophy") {
        // Solid Gold Trophy (NEUTRAL - 300 HP luxury flex!)
        const gold = isFlash ? col("w") : isXray ? col("k") : col("y");
        const hi = isFlash ? col("w") : isXray ? col("i") : col("Y");
        const dark = isFlash ? col("w") : isXray ? col("k") : col("G");
        // Marble pedestal base
        px(ctx, -16, -16, 32, 16, outline); px(ctx, -15, -15, 30, 14, col("D"));
        px(ctx, -10, -10, 20, 5, gold);
        // Stem
        px(ctx, -6, -34, 12, 18, outline); px(ctx, -5, -33, 10, 16, dark); px(ctx, -3, -33, 5, 16, gold);
        // Handles
        px(ctx, -24, -64, 9, 18, outline); px(ctx, -22, -62, 5, 14, gold);
        px(ctx, 15, -64, 9, 18, outline); px(ctx, 17, -62, 5, 14, gold);
        // Cup
        px(ctx, -16, -70, 32, 38, outline); px(ctx, -15, -69, 30, 36, gold);
        px(ctx, -13, -69, 9, 36, hi); px(ctx, 8, -69, 7, 36, dark);
        px(ctx, -18, -72, 36, 5, outline); px(ctx, -17, -71, 34, 3, hi);
        if (!isFlash && !isXray) {
          drawOutlinedText(ctx, "1", 0, -56, 2, col("w"), col("k"), "center");
          if (tick % 16 < 8) { px(ctx, -14, -76, 3, 3, col("w")); px(ctx, 14, -46, 3, 3, col("Y")); }
          if (st >= 1) { px(ctx, -9, -40, 4, 2, col("k")); px(ctx, 5, -60, 4, 2, col("k")); }
          if (st >= 2) { px(ctx, -12, -50, 5, 4, col("n")); }
        }
      }
      if (!isFlash && !isXray) {
        if (inked) { drawEllipse(ctx, -5, -38, 4, 3, col("i")); px(ctx, -6, -35, 2, 5, col("i")); }
        if (slimed) { drawEllipse(ctx, 5, -48, 5, 3, col("l")); px(ctx, 4, -45, 2, 5, col("L")); }
        if (scorched) { drawEllipse(ctx, -6, -46, 4, 3, "rgba(18,13,29,0.5)"); }
        for (let i = 0; i < stickyBlobs.length; i++) {
          const b = stickyBlobs[i];
          drawEllipse(ctx, b.ox, b.oy, b.r, b.r, b.color);
        }
      }
      if (frozen) {
        ctx.save();
        ctx.globalAlpha = 0.45;
        px(ctx, -22, -82, 44, 82, col("e"));
        ctx.restore();
        ctx.strokeStyle = col("w");
        ctx.lineWidth = 1;
        ctx.strokeRect(-21.5, -81.5, 43, 81);
        drawEllipse(ctx, 0, 1, 22, 4, col("E"));
      }
      ctx.restore();
      return;
    }

    // Colors (normal vs white flash vs volt X-ray!)
    const woodDark = isFlash ? col("w") : isXray ? col("k") : col("n");
    const woodMid = isFlash ? col("w") : isXray ? col("i") : col("b");
    const burlap = isFlash ? col("w") : isXray ? col("k") : scorched ? col("c") : col("t");
    const burlapShade = isFlash ? col("w") : isXray ? col("k") : scorched ? col("n") : col("T");

    // 1. Vertical wooden post (cracked at st=1, half-snapped at st=3)
    px(ctx, -4, -36, 8, 36, outline);
    px(ctx, -3, -35, 6, 35, woodDark);
    px(ctx, -2, -35, 3, 34, woodMid);
    if (st >= 1 && !isFlash && !isXray) {
      // Hairline crack on post
      px(ctx, -2, -16, 2, 1, col("k"));
      px(ctx, 0, -15, 2, 1, col("k"));
      px(ctx, -1, -14, 2, 1, col("k"));
      px(ctx, 1, -13, 1, 2, col("k"));
    }
    if (st === 3 && !isFlash && !isXray) {
      // Huge jagged notch where post is almost snapped in half!
      px(ctx, 0, -18, 4, 5, "#302740");
      px(ctx, -2, -16, 3, 3, col("t")); // splinter fiber holding on
    }

    // 2. Crossbar arms
    // Left arm always attached
    px(ctx, -24, -49, 20, 7, outline);
    px(ctx, -23, -48, 19, 5, woodDark);
    px(ctx, -23, -48, 19, 2, woodMid);
    // Left burlap hand cuff
    px(ctx, -27, -51, 5, 11, outline);
    px(ctx, -26, -50, 3, 9, burlap);

    // Right arm attached only on PRISTINE & SCUFFED; snapped stub on BATTERED & THREAD!
    if (st < 2) {
      px(ctx, 4, -49, 20, 7, outline);
      px(ctx, 4, -48, 19, 5, woodDark);
      px(ctx, 4, -48, 19, 2, woodMid);
      px(ctx, 22, -51, 5, 11, outline);
      px(ctx, 23, -50, 3, 9, burlap);
    } else {
      // Splintered stub!
      px(ctx, 10, -49, 9, 7, outline);
      px(ctx, 10, -48, 7, 5, woodDark);
      px(ctx, 16, -48, 3, 2, isXray ? col("E") : col("t"));
      px(ctx, 15, -45, 2, 2, isXray ? col("E") : col("b"));
    }

    // 3. Burlap torso sack
    px(ctx, -14, -56, 28, 34, outline);
    px(ctx, -13, -55, 26, 32, burlap);
    px(ctx, 6, -55, 7, 32, burlapShade);
    // Waist rope tie
    px(ctx, -14, -29, 28, 3, isFlash ? col("w") : isXray ? col("E") : col("n"));
    px(ctx, -13, -28, 26, 1, isFlash ? col("w") : isXray ? col("w") : col("y"));

    // X-Ray skeleton inside torso!
    if (isXray) {
      // Glowing spine & ribs
      px(ctx, -1, -55, 2, 31, col("w"));
      for (let r = 0; r < 4; r++) {
        const ry = -50 + r * 5;
        px(ctx, -8, ry, 16, 2, col("w"));
        px(ctx, -9, ry + 1, 2, 2, col("E"));
        px(ctx, 7, ry + 1, 2, 2, col("E"));
      }
      // Wooden post core inside lower half
      px(ctx, -2, -22, 4, 20, col("E"));
    } else if (!isFlash) {
      // Iconic Red & White concentric Bullseye on chest!
      const bullOffY = st === 3 ? 3 : 0;
      ctx.save();
      if (st === 3) ctx.rotate(0.14);
      drawEllipse(ctx, -1, -41 + bullOffY, 9, 9, col("k"));
      drawEllipse(ctx, -1, -41 + bullOffY, 8, 8, col("r"));
      drawEllipse(ctx, -1, -41 + bullOffY, 5, 5, col("w"));
      drawEllipse(ctx, -1, -41 + bullOffY, 2, 2, col("r"));
      ctx.restore();

      // Frayed stitches on SCUFFED+
      if (st >= 1) {
        px(ctx, -13, -44, 3, 1, col("k"));
        px(ctx, -12, -41, 3, 1, col("k"));
        px(ctx, -13, -38, 3, 1, col("k"));
        // Straw tufts poking from shoulders!
        px(ctx, -16, -54, 4, 2, col("y"));
        px(ctx, -17, -56, 3, 2, col("Y"));
        px(ctx, 13, -53, 4, 2, col("y"));
        px(ctx, 15, -55, 3, 2, col("Y"));
      }
      // Torn chest hole spilling stuffing & straw on BATTERED+!
      if (st >= 2) {
        drawEllipse(ctx, 1, -40, 5, 4, col("k"));
        drawEllipse(ctx, 1, -40, 3, 2, col("D"));
        // Spilling white fluff & yellow straw
        px(ctx, 1, -39, 3, 3, col("W"));
        px(ctx, 4, -37, 2, 3, col("y"));
        px(ctx, -2, -37, 2, 2, col("Y"));
        px(ctx, 3, -42, 2, 2, col("y"));
      }
      // Shredded extra tears on THREAD stage
      if (st === 3) {
        px(ctx, -9, -34, 4, 3, col("k"));
        px(ctx, -8, -33, 2, 2, col("y"));
        px(ctx, 7, -50, 3, 4, col("k"));
        px(ctx, 8, -48, 2, 2, col("W"));
      }

      // Ink / Slime stains on torso
      if (inked) {
        drawEllipse(ctx, -5, -36, 4, 3, col("i"));
        px(ctx, -7, -33, 2, 5, col("i"));
        px(ctx, -4, -33, 1, 3, col("u"));
      }
      if (slimed) {
        drawEllipse(ctx, 4, -50, 5, 3, col("l"));
        px(ctx, 2, -47, 2, 6, col("l"));
        px(ctx, 6, -47, 2, 4, col("L"));
        px(ctx, 2, -41, 2, 2, col("L"));
      }
      if (scorched) {
        drawEllipse(ctx, -7, -48, 4, 3, "rgba(18,13,29,0.55)");
        drawEllipse(ctx, 6, -34, 4, 4, "rgba(18,13,29,0.5)");
      }
      // Attached sticky blobs
      for (let i = 0; i < stickyBlobs.length; i++) {
        const b = stickyBlobs[i];
        drawEllipse(ctx, b.ox, b.oy, b.r, b.r, b.color);
        px(ctx, b.ox - 1, b.oy - 1, 2, 2, b.hi);
        px(ctx, b.ox, b.oy + b.r, 2, b.drip, b.color);
      }
    }

    // 4. Head (tilted crooked on BATTERED, dangling sideways on THREAD!)
    ctx.save();
    let headOffX = 0;
    let headOffY = -66;
    let headRot = 0;
    if (st === 2) {
      headOffX = 2;
      headRot = 0.22;
    } else if (st === 3) {
      headOffX = 11;
      headOffY = -58;
      headRot = 0.72 + Math.sin(tick * 0.28) * 0.1;
    } else if (isComfy) {
      headRot = Math.sin(tick * 0.08) * 0.08;
    }
    ctx.translate(headOffX, headOffY);
    ctx.rotate(headRot);

    // Burlap head sack + top knot
    px(ctx, -10, -11, 20, 21, outline);
    px(ctx, -9, -10, 18, 19, burlap);
    px(ctx, 4, -10, 5, 19, burlapShade);
    // Top knot tuft
    px(ctx, -4, -16, 8, 6, outline);
    px(ctx, -3, -15, 6, 4, burlap);
    px(ctx, -2, -13, 4, 2, isFlash ? col("w") : isXray ? col("E") : col("y"));
    // Neck tie rope
    px(ctx, -8, 8, 16, 3, isFlash ? col("w") : isXray ? col("E") : col("n"));

    if (isXray) {
      // Glowing pixel SKULL!
      px(ctx, -6, -8, 12, 12, col("w"));
      px(ctx, -4, 4, 8, 3, col("w"));
      // Dark eye sockets
      px(ctx, -4, -5, 3, 4, col("k"));
      px(ctx, 1, -5, 3, 4, col("k"));
      // Nose
      px(ctx, -1, 0, 2, 2, col("k"));
      // Teeth slits
      px(ctx, -2, 4, 1, 3, col("k"));
      px(ctx, 0, 4, 1, 3, col("k"));
      px(ctx, 2, 4, 1, 3, col("k"));
    } else if (!isFlash) {
      // Expressive face by state!
      if (isComfy) {
        // Cozy happy ^ ^ eyes + rosy cheeks + gentle smile
        px(ctx, -5, -3, 1, 2, col("k"));
        px(ctx, -4, -4, 2, 1, col("k"));
        px(ctx, -2, -3, 1, 2, col("k"));
        px(ctx, 2, -3, 1, 2, col("k"));
        px(ctx, 3, -4, 2, 1, col("k"));
        px(ctx, 5, -3, 1, 2, col("k"));
        // Rosy blush
        px(ctx, -7, 0, 3, 2, col("p"));
        px(ctx, 5, 0, 3, 2, col("p"));
        // Smile
        px(ctx, -3, 2, 6, 1, col("k"));
        px(ctx, -2, 3, 4, 1, col("k"));
      } else if (st === 0) {
        // Calm dot eyes + neutral stitch mouth
        px(ctx, -4, -3, 2, 2, col("k"));
        px(ctx, 2, -3, 2, 2, col("k"));
        px(ctx, -3, 2, 6, 1, col("k"));
      } else if (st === 1) {
        // SCUFFED: wide nervous eyes + band-aid on cheek + blue sweat drop!
        px(ctx, -5, -4, 3, 3, col("w"));
        px(ctx, -4, -3, 1, 2, col("k"));
        px(ctx, 2, -4, 3, 3, col("w"));
        px(ctx, 3, -3, 1, 2, col("k"));
        // Wavy nervous mouth
        px(ctx, -4, 2, 2, 1, col("k"));
        px(ctx, -2, 3, 2, 1, col("k"));
        px(ctx, 0, 2, 2, 1, col("k"));
        px(ctx, 2, 3, 2, 1, col("k"));
        // Tan band-aid patch on cheek
        px(ctx, 3, -1, 5, 3, col("k"));
        px(ctx, 4, 0, 3, 1, col("Y"));
        // Sliding nervous blue sweat drop
        const sdY = -7 + ((tick >> 2) % 6);
        px(ctx, -7, sdY, 2, 3, col("e"));
        px(ctx, -7, sdY + 2, 2, 1, col("u"));
      } else if (st === 2) {
        // BATTERED: dizzy swirling/unsteady mismatched eyes!
        const sw = (tick >> 2) % 4;
        px(ctx, -6, -5, 4, 4, col("w"));
        px(ctx, -5 + (sw < 2 ? 0 : 1), -4 + (sw % 2), 2, 2, col("k"));
        px(ctx, 1, -4, 4, 4, col("w"));
        px(ctx, 2 + (sw % 2), -3 + (sw < 2 ? 0 : 1), 2, 2, col("k"));
        // Bruise + band-aid
        px(ctx, 3, 2, 4, 3, col("V"));
        px(ctx, -7, 1, 4, 3, col("Y"));
        // Open O mouth
        px(ctx, -2, 2, 4, 3, col("k"));
        px(ctx, -1, 3, 2, 1, col("m"));
      } else {
        // HANGING BY A THREAD: frantic X_X eyes + grimace tongue!
        px(ctx, -6, -5, 1, 1, col("k"));
        px(ctx, -4, -3, 1, 1, col("k"));
        px(ctx, -5, -4, 1, 1, col("k"));
        px(ctx, -4, -5, 1, 1, col("k"));
        px(ctx, -6, -3, 1, 1, col("k"));
        px(ctx, 2, -5, 1, 1, col("k"));
        px(ctx, 4, -3, 1, 1, col("k"));
        px(ctx, 3, -4, 1, 1, col("k"));
        px(ctx, 4, -5, 1, 1, col("k"));
        px(ctx, 2, -3, 1, 1, col("k"));
        // Grimace + sticking tongue
        px(ctx, -4, 2, 8, 2, col("k"));
        px(ctx, 1, 4, 3, 2, col("r"));
        // Sweat drops flying!
        if (tick % 8 < 4) {
          px(ctx, -11, -8, 2, 3, col("E"));
        }
      }
    }
    ctx.restore(); // end head

    // 5. Frost Ice Cube encasement!
    if (frozen) {
      ctx.save();
      ctx.globalAlpha = 0.48;
      px(ctx, -20, -82, 40, 82, col("e"));
      ctx.globalAlpha = 0.34;
      px(ctx, -18, -80, 36, 78, col("E"));
      ctx.restore();
      // Crisp pixel rim & diagonal sheen stripes
      ctx.strokeStyle = col("w");
      ctx.lineWidth = 1;
      ctx.strokeRect(-19.5, -81.5, 39, 81);
      px(ctx, -16, -78, 3, 16, col("w"));
      px(ctx, -12, -76, 2, 10, col("E"));
      px(ctx, 10, -24, 3, 16, col("w"));
      // Cute hanging icicles along top rim
      px(ctx, -14, -84, 3, 6, col("E"));
      px(ctx, -2, -85, 4, 8, col("w"));
      px(ctx, 11, -83, 3, 5, col("E"));
      // Frost base snow ring
      drawEllipse(ctx, 0, 1, 22, 4, col("E"));
    }

    ctx.restore(); // end dummy
  }

  // ---- Drawing: Weapon + Active Attack FX ----
  function drawWeaponSprite(w, cx, cy, size, rot, sx, sy) {
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    if (rot) ctx.rotate(rot);
    if (sx != null && sy != null) ctx.scale(sx, sy);
    if (typeof FusionRenderer !== "undefined" && FusionRenderer.drawAnimatedWeapon) {
      const drawSz = (FusionRenderer.hasHDVisual && w && FusionRenderer.hasHDVisual(w))
        ? Math.round(size * 1.42)
        : (FusionRenderer.hasHDArt && w && FusionRenderer.hasHDArt(w.key))
          ? Math.round(size * 1.42) : size;
      FusionRenderer.drawAnimatedWeapon(ctx, w, -drawSz / 2, -drawSz / 2, drawSz, tick);
    } else {
      // Simple retro fallback bat/sword icon
      px(ctx, -4, -14, 8, 22, col("k"));
      px(ctx, -3, -13, 6, 20, col("s"));
      px(ctx, -2, 8, 4, 8, col("b"));
    }
    ctx.restore();
  }

  function drawProjectile(kind, x, y, t) {
    const projSpriteMap = {
      banana: { key: "vfx_banana_peel", spin: 0.38, sz: 24 },
      rocket: { key: "vfx_proj_fire", spin: 0, sz: 28 },
      ink: { key: "vfx_ink_splat", spin: 0.2, sz: 22 },
      laser: { key: "vfx_proj_electric", spin: 0, sz: 28 },
      ice: { key: "vfx_mut_frost", spin: 0.32, sz: 24 },
      slime: { key: "vfx_mut_slime", spin: 0.18, sz: 24 },
      sticky: { key: "vfx_goo_splat", spin: 0.22, sz: 22 },
      star: { key: "vfx_proj_neutral", spin: 0.35, sz: 26 },
      honk: { key: "vfx_sonic_wave", spin: 0, sz: 26 },
      water: { key: "vfx_proj_water", spin: 0, sz: 26 },
      sonic: { key: "vfx_sonic_wave", spin: 0, sz: 28 },
      void: { key: "vfx_mut_void", spin: -0.35, sz: 24 },
      feather: { key: "vfx_proj_wood", spin: 0.25, sz: 24 },
      bolt: { key: "vfx_proj_electric", spin: 0, sz: 26 },
      plunger: { key: "vfx_proj_metal", spin: 0.28, sz: 24 },
      rock: { key: "vfx_proj_metal", spin: 0.36, sz: 24 }
    };
    const spDef = projSpriteMap[kind] || projSpriteMap.rock;
    const spImg = getVfxImg(spDef.key) || getVfxImg("vfx_proj_neutral");
    if (spImg) {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      if (spDef.spin) ctx.rotate(t * spDef.spin);
      const sz = spDef.sz + Math.sin(t * 0.8) * 2;
      ctx.drawImage(spImg, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (kind === "banana") {
      ctx.rotate(t * 0.55);
      px(ctx, -6, -3, 12, 5, col("k"));
      px(ctx, -5, -2, 10, 3, col("y"));
      px(ctx, -5, -2, 4, 2, col("Y"));
      px(ctx, 4, -2, 2, 2, col("n"));
    } else if (kind === "plunger") {
      ctx.rotate(0.2);
      px(ctx, -8, -1, 12, 3, col("b"));
      px(ctx, 3, -5, 5, 10, col("k"));
      px(ctx, 4, -4, 4, 8, col("r"));
      px(ctx, 4, -4, 2, 3, col("R"));
    } else if (kind === "rocket") {
      px(ctx, -9, -3, 16, 6, col("k"));
      px(ctx, -7, -2, 12, 4, col("w"));
      px(ctx, 2, -2, 4, 4, col("r"));
      px(ctx, -5, -2, 2, 4, col("r"));
      // Exhaust flame
      px(ctx, -14, -2 + (t % 2), 6, 4, col("o"));
      px(ctx, -12, -1, 4, 2, col("Y"));
    } else if (kind === "ink") {
      drawEllipse(ctx, 0, 0, 6, 5, col("k"));
      drawEllipse(ctx, 0, 0, 4, 3, col("i"));
      px(ctx, -2, -2, 2, 2, col("u"));
    } else if (kind === "laser") {
      px(ctx, -10, -2, 20, 4, col("z"));
      px(ctx, -8, -1, 16, 2, col("w"));
    } else if (kind === "ice") {
      ctx.rotate(t * 0.4);
      px(ctx, -5, -3, 10, 6, col("e"));
      px(ctx, -2, -5, 4, 10, col("E"));
      px(ctx, -1, -2, 2, 4, col("w"));
    } else if (kind === "slime") {
      drawEllipse(ctx, 0, 0, 6, 4 + Math.sin(t) * 1.5, col("f"));
      drawEllipse(ctx, 0, 0, 5, 3, col("l"));
      px(ctx, -2, -2, 2, 1, col("L"));
    } else if (kind === "sticky") {
      drawEllipse(ctx, 0, 0, 5, 5, col("p"));
      px(ctx, -2, -2, 2, 2, col("P"));
    } else if (kind === "star") {
      ctx.rotate(t * 0.45);
      px(ctx, -6, -1, 12, 2, col("y"));
      px(ctx, -1, -6, 2, 12, col("y"));
      px(ctx, -2, -2, 4, 4, col("w"));
    } else if (kind === "honk") {
      ctx.strokeStyle = col("y");
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 5 + (t % 4), -0.9, 0.9);
      ctx.stroke();
      drawOutlinedText(ctx, "!", 0, -4, 1, col("r"), col("k"), "center");
    } else if (kind === "water") {
      drawEllipse(ctx, 0, 0, 6, 4, col("u"));
      drawEllipse(ctx, 0, -1, 4, 2, col("E"));
    } else if (kind === "sonic") {
      ctx.strokeStyle = col("E");
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-4, 0, 8, -1.1, 1.1);
      ctx.stroke();
      ctx.strokeStyle = col("w");
      ctx.beginPath();
      ctx.arc(-1, 0, 6, -1.0, 1.0);
      ctx.stroke();
    } else if (kind === "void") {
      drawEllipse(ctx, 0, 0, 6, 6, col("v"));
      drawEllipse(ctx, 0, 0, 3, 3, col("k"));
    } else if (kind === "feather") {
      ctx.rotate(Math.sin(t * 0.6) * 0.5);
      px(ctx, -5, -2, 10, 4, col("w"));
      px(ctx, -3, -3, 6, 2, col("W"));
    } else if (kind === "bolt") {
      px(ctx, -6, -2, 5, 3, col("y"));
      px(ctx, -2, -1, 5, 3, col("E"));
      px(ctx, 2, -2, 5, 3, col("w"));
    } else {
      // Rock pebble
      ctx.rotate(t * 0.45);
      px(ctx, -5, -4, 10, 8, col("k"));
      px(ctx, -4, -3, 8, 6, col("g"));
      px(ctx, -3, -2, 3, 2, col("s"));
    }
    ctx.restore();
  }

  function drawPayload(kind, x, y, t) {
    const payloadSpriteMap = {
      comet: { key: "vfx_mut_cosmic", sz: 46, spin: 0.14 },
      vortex: { key: "vfx_mut_void", sz: 48, spin: -0.18 },
      meteor: { key: "vfx_mut_inferno", sz: 46, spin: 0.12 },
      glacier: { key: "vfx_ice_block", sz: 46, spin: 0 },
      disco: { key: "vfx_mut_disco", sz: 46, spin: 0.16 },
      jelly: { key: "vfx_mut_slime", sz: 46, spin: 0.06 },
      bomb: { key: "vfx_drop_bomb", sz: 44, spin: 0.05 },
      anvil: { key: "vfx_drop_anvil", sz: 48, spin: 0 }
    };
    const pDef = payloadSpriteMap[kind];
    const pImg = pDef ? getVfxImg(pDef.key) : null;
    if (pImg) {
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      if (pDef.spin) ctx.rotate(t * pDef.spin);
      ctx.drawImage(pImg, -pDef.sz * 0.5, -pDef.sz * 0.5, pDef.sz, pDef.sz);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (kind === "comet") {
      // Fiery upward tail
      for (let i = 0; i < 4; i++) {
        px(ctx, -10 + i * 2, -32 + i * 6, 20 - i * 4, 8, i % 2 === 0 ? col("z") : col("o"));
      }
      drawEllipse(ctx, 0, 0, 14, 14, col("y"));
      drawEllipse(ctx, 0, 0, 9, 9, col("w"));
    } else if (kind === "vortex") {
      drawEllipse(ctx, 0, 0, 18, 18, col("V"));
      drawEllipse(ctx, 0, 0, 12, 12, col("v"));
      drawEllipse(ctx, 0, 0, 7, 7, col("k"));
      ctx.strokeStyle = col("p");
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, t * 0.3, t * 0.3 + 2.2);
      ctx.stroke();
    } else if (kind === "meteor") {
      px(ctx, -12, -24, 24, 16, col("o"));
      drawEllipse(ctx, 0, 0, 15, 13, col("r"));
      drawEllipse(ctx, 0, 0, 11, 10, col("n"));
      px(ctx, -5, -4, 6, 5, col("o"));
      px(ctx, 3, 2, 4, 4, col("y"));
    } else if (kind === "glacier") {
      px(ctx, -17, -15, 34, 30, col("k"));
      px(ctx, -16, -14, 32, 28, col("e"));
      px(ctx, -14, -12, 14, 18, col("E"));
      px(ctx, -12, -10, 6, 12, col("w"));
    } else if (kind === "disco") {
      drawEllipse(ctx, 0, 0, 15, 15, col("k"));
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          if (r * r + c * c <= 5) {
            px(ctx, c * 5 - 2, r * 5 - 2, 4, 4, (r + c + t) % 2 === 0 ? col("w") : pick([col("z"), col("e"), col("y")]));
          }
        }
      }
    } else if (kind === "jelly") {
      px(ctx, -16, -12, 32, 26, col("k"));
      px(ctx, -15, -11, 30, 24, col("f"));
      px(ctx, -13, -9, 26, 20, col("l"));
      px(ctx, -10, -7, 8, 6, col("L"));
    } else if (kind === "bomb") {
      drawEllipse(ctx, 0, 2, 14, 14, col("k"));
      drawEllipse(ctx, 0, 2, 12, 12, col("D"));
      px(ctx, -6, -4, 5, 4, col("s"));
      px(ctx, -3, -15, 6, 5, col("d"));
      px(ctx, 0, -21, 3, 6, col("t"));
      px(ctx, -1, -24 + (t % 2), 5, 5, col("Y"));
    } else if (kind === "pillow") {
      px(ctx, -20, -10, 40, 22, col("k"));
      px(ctx, -19, -9, 38, 20, col("W"));
      px(ctx, -17, -7, 34, 10, col("w"));
      px(ctx, -14, 0, 28, 1, col("s"));
    } else {
      // Classic heavy iron pixel ANVIL!
      px(ctx, -20, -10, 40, 9, col("k"));
      px(ctx, -19, -9, 38, 7, col("d"));
      px(ctx, -18, -9, 36, 2, col("s"));
      px(ctx, -11, -1, 22, 10, col("k"));
      px(ctx, -10, -1, 20, 9, col("D"));
      px(ctx, -17, 8, 34, 7, col("k"));
      px(ctx, -16, 9, 32, 5, col("d"));
      drawPixelText(ctx, "16T", 0, -7, 1, col("y"), col("k"), "center");
    }
    ctx.restore();
  }

  function drawWeaponAndAttack() {
    if (!weapon) return;
    const idleBob = Math.sin(tick * 0.08) * 3;
    let wx = WEAP_HOME_X;
    let wy = WEAP_HOME_Y + idleBob;
    let rot = 0;
    let sx = 1;
    let sy = 1;

    if (!attack) {
      drawEllipse(ctx, wx, DUMMY_BASE_Y + 2, 14, 3, "rgba(18,13,29,0.4)");
      drawWeaponSprite(weapon, wx, wy, WEAP_SIZE, rot, sx, sy);
      return;
    }

    const t = attack.t;
    if (attack.type === "swing") {
      if (t <= 10) {
        // Cock back anticipation
        const p = t / 10;
        wx = WEAP_HOME_X - 18 * p;
        wy = WEAP_HOME_Y - 12 * p;
        rot = -1.15 * p;
        sx = 1 + p * 0.08;
        sy = 1 - p * 0.06;
      } else if (t <= 18) {
        // Explosive swing forward into dummy!
        const p = (t - 10) / 8;
        wx = (WEAP_HOME_X - 18) + (DUMMY_X - 30 - (WEAP_HOME_X - 18)) * p;
        wy = (WEAP_HOME_Y - 12) + 12 * p - Math.sin(p * Math.PI) * 14;
        rot = -1.15 + 2.1 * p;
        // Curved HD slash arc sprite (with vector fallback)
        const slashImg = getVfxImg("vfx_slash_arc");
        ctx.save();
        if (slashImg) {
          ctx.translate(wx - 4, wy + 2);
          ctx.rotate((p - 0.5) * 0.5);
          ctx.globalAlpha = 0.92;
          ctx.drawImage(slashImg, -36, -36, 72, 72);
        } else {
          ctx.strokeStyle = t % 2 === 0 ? col("w") : col("E");
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(wx - 22, wy + 12, 34, -1.2, 0.35);
          ctx.stroke();
          ctx.strokeStyle = col("y");
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(wx - 18, wy + 14, 28, -1.0, 0.2);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        // Snappy rebound back home
        const p = (t - 18) / (attack.dur - 18);
        const eased = 1 - Math.pow(1 - p, 2);
        wx = (DUMMY_X - 30) + (WEAP_HOME_X - (DUMMY_X - 30)) * eased;
        wy = WEAP_HOME_Y - Math.sin(p * Math.PI) * 20;
        rot = 0.95 * (1 - eased);
      }
      drawEllipse(ctx, wx, DUMMY_BASE_Y + 2, 14, 3, "rgba(18,13,29,0.4)");
      drawWeaponSprite(weapon, wx, wy, WEAP_SIZE, rot, sx, sy);
    } else if (attack.type === "shoot") {
      if (t <= 6) {
        rot = -0.08 * (t / 6);
      } else if (t <= 20) {
        const rec = 1 - (t - 7) / 14;
        wx = WEAP_HOME_X - 12 * Math.max(0, rec);
        rot = -0.25 * Math.max(0, rec);
        if (t <= 10) {
          // Muzzle flash burst!
          drawEllipse(ctx, wx + 22, wy - 2, 10, 7, col("Y"));
          drawEllipse(ctx, wx + 24, wy - 2, 6, 4, col("w"));
        }
      }
      drawEllipse(ctx, wx, DUMMY_BASE_Y + 2, 14, 3, "rgba(18,13,29,0.4)");
      drawWeaponSprite(weapon, wx, wy, WEAP_SIZE, rot, sx, sy);
      if (t >= 7 && t <= 21) {
        drawProjectile(attack.projKind, attack.projX, attack.projY, t);
      }
    } else if (attack.type === "spin") {
      if (t <= 7) {
        const p = t / 7;
        wx = WEAP_HOME_X - 10 * p;
        wy = WEAP_HOME_Y + 6 * p;
        rot = -0.5 * p;
      } else if (t <= 26) {
        // Outbound spinning launch!
        const p = (t - 7) / 19;
        wx = (WEAP_HOME_X - 10) + (DUMMY_X - 14 - (WEAP_HOME_X - 10)) * p;
        wy = WEAP_HOME_Y - Math.sin(p * Math.PI) * 18;
        rot = p * Math.PI * 6;
        // Speed ring around spinner
        ctx.strokeStyle = t % 2 === 0 ? col("w") : col("E");
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(wx, wy, 20, 0, Math.PI * 1.4);
        ctx.stroke();
      } else {
        // Boomerang return arc!
        const p = (t - 26) / (attack.dur - 26);
        wx = (DUMMY_X - 14) + (WEAP_HOME_X - (DUMMY_X - 14)) * p;
        wy = WEAP_HOME_Y - Math.sin(p * Math.PI) * 36;
        rot = (1 - p) * Math.PI * 5;
      }
      drawEllipse(ctx, wx, DUMMY_BASE_Y + 2, 14, 3, "rgba(18,13,29,0.38)");
      drawWeaponSprite(weapon, wx, wy, WEAP_SIZE, rot, sx, sy);
    } else if (attack.type === "beam") {
      const bCols = getBeamColors(getEffectKind(weapon), getMutId(weapon));
      if (t <= 10) {
        // Charge trembling!
        const p = t / 10;
        wx = WEAP_HOME_X - 6 * p + (Math.random() - 0.5) * 2;
        wy = WEAP_HOME_Y + (Math.random() - 0.5) * 2;
        drawEllipse(ctx, wx + 22, wy - 2, 3 + p * 8, 3 + p * 8, bCols[1]);
        drawEllipse(ctx, wx + 22, wy - 2, 1 + p * 4, 1 + p * 4, col("w"));
      } else if (t <= 36) {
        // Sustained continuous ray stream!
        wx = WEAP_HOME_X - 5 + (Math.random() - 0.5) * 2;
        wy = WEAP_HOME_Y + (Math.random() - 0.5) * 2;
        const bx0 = wx + 20;
        const bx1 = DUMMY_X + dummyPushX - 4;
        const by = wy - 2;
        const bw = Math.max(8, bx1 - bx0);
        const pulse = Math.sin(t * 2.1) * 2.5;
        const beamImg = getVfxImg("vfx_beam_stream");
        if (beamImg) {
          const bh = 32 + pulse * 1.4;
          ctx.save();
          ctx.drawImage(beamImg, bx0 - 4, by - bh * 0.5, bw + 10, bh);
          const sparkImg = getVfxImg("vfx_spark_burst");
          if (sparkImg) {
            const spS = 26 + pulse * 2;
            ctx.translate(bx1, by);
            ctx.rotate(t * 0.25);
            ctx.drawImage(sparkImg, -spS * 0.5, -spS * 0.5, spS, spS);
          }
          ctx.restore();
        } else {
          px(ctx, bx0, by - 9 - pulse * 0.5, bw, 18 + pulse, bCols[0]);
          px(ctx, bx0, by - 5 - pulse * 0.3, bw, 10 + pulse * 0.6, bCols[1]);
          px(ctx, bx0, by - 2, bw, 4, bCols[2]);
          // Scrolling bright dash bolts along beam
          for (let d = 0; d < bw; d += 22) {
            const dx = bx0 + ((d + t * 9) % bw);
            px(ctx, dx, by - 3, 10, 6, col("w"));
          }
          // Muzzle flare & impact burst
          drawEllipse(ctx, bx0, by, 8 + pulse * 0.5, 11 + pulse * 0.5, col("w"));
          drawEllipse(ctx, bx1, by, 10 + pulse, 14 + pulse, bCols[1]);
          drawEllipse(ctx, bx1, by, 6, 8, col("w"));
        }
      } else {
        // Beam fade out
        const p = 1 - (t - 36) / (attack.dur - 36);
        const bx0 = WEAP_HOME_X + 20;
        const bw = Math.max(8, DUMMY_X - bx0);
        px(ctx, bx0, WEAP_HOME_Y - 2 - p * 4, bw, Math.max(1, p * 8), bCols[1]);
      }
      drawEllipse(ctx, wx, DUMMY_BASE_Y + 2, 14, 3, "rgba(18,13,29,0.4)");
      drawWeaponSprite(weapon, wx, wy, WEAP_SIZE, rot, sx, sy);
    } else if (attack.type === "drop") {
      // Weapon flashes brightly on left pointing skyward!
      if (t <= 15) {
        const pulse = (t % 3 === 0) ? 1.12 : 1.0;
        wx = WEAP_HOME_X;
        wy = WEAP_HOME_Y - 6 * Math.sin((t / 15) * Math.PI);
        rot = -0.35;
        sx = pulse;
        sy = pulse;
        drawEllipse(ctx, wx, wy, 26, 26, t % 2 === 0 ? "rgba(255,212,71,0.4)" : "rgba(255,255,255,0.45)");
      }
      drawEllipse(ctx, wx, DUMMY_BASE_Y + 2, 14, 3, "rgba(18,13,29,0.4)");
      drawWeaponSprite(weapon, wx, wy, WEAP_SIZE, rot, sx, sy);

      // Massive falling payload plunging straight onto the dummy!
      if (t >= 15 && t <= 28) {
        // Vertical speed lines
        for (let i = 0; i < 4; i++) {
          const lx = DUMMY_X - 18 + i * 12;
          px(ctx, lx, Math.max(24, attack.payloadY - 48), 2, 40, col("W"));
        }
        drawPayload(attack.payloadKind, DUMMY_X, attack.payloadY, t);
      } else if (t > 28 && t <= 40) {
        // Brief bounce/fade after impact
        const bp = (t - 28) / 12;
        ctx.save();
        ctx.globalAlpha = 1 - bp;
        drawPayload(attack.payloadKind, DUMMY_X, 96 - Math.sin(bp * Math.PI) * 14, t);
        ctx.restore();
      }
    }
  }

  // ---- Drawing: Lightning Bolt ----
  function drawLightning() {
    if (!lightning) return;
    const boltImg = getVfxImg("vfx_lightning_bolt");
    if (boltImg) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, lightning.life / 4);
      const jitterX = Math.sin(tick * 2.7 + lightning.seed) * 3;
      const flip = (tick % 4 < 2) ? -1 : 1;
      ctx.translate(Math.round(lightning.x + jitterX), 52);
      ctx.scale(flip, 1);
      ctx.drawImage(boltImg, -28, -56, 56, 104);
      ctx.restore();
      return;
    }
    ctx.save();
    const x0 = lightning.x;
    let cx = x0;
    ctx.strokeStyle = col("E");
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    for (let y = 12; y <= 92; y += 12) {
      cx = x0 + Math.sin(y * 0.4 + lightning.seed + tick) * 11;
      ctx.lineTo(cx, y);
    }
    ctx.stroke();
    ctx.strokeStyle = col("w");
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // ---- Drawing: Particles, Rings, Comet, Floaters ----
  function drawEffects() {
    // Expanding shockwave rings
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      ctx.save();
      ctx.globalAlpha = Math.max(0, r.life);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.thick;
      ctx.beginPath();
      ctx.arc(Math.round(r.x), Math.round(r.y), Math.round(r.r), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Cosmic falling comet
    if (comet) {
      drawPayload("comet", comet.x, comet.y, tick);
    }

    // Particles
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const alpha = clamp(p.life / Math.min(12, p.maxLife), 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(Math.round(p.x), Math.round(p.y));
      if (p.rot) ctx.rotate(p.rot);
      const sz = Math.max(1, Math.round(p.size));
      if (p.shape === "star") {
        px(ctx, -sz, -1, sz * 2 + 1, 2, p.color);
        px(ctx, -1, -sz, 2, sz * 2 + 1, p.color);
        px(ctx, -1, -1, 2, 2, col("w"));
      } else if (p.shape === "heart") {
        px(ctx, -3, -2, 2, 2, p.color);
        px(ctx, 1, -2, 2, 2, p.color);
        px(ctx, -4, -1, 8, 2, p.color);
        px(ctx, -3, 1, 6, 2, p.color);
        px(ctx, -1, 3, 2, 1, p.color);
      } else if (p.shape === "z") {
        drawOutlinedText(ctx, "Z", 0, 0, 1, p.color, col("k"), "center");
      } else if (p.shape === "note") {
        px(ctx, -2, 0, 3, 3, p.color);
        px(ctx, 0, -5, 1, 6, p.color);
        px(ctx, 0, -5, 4, 2, p.color);
      } else if (p.shape === "ringdot") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1;
        ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);
        px(ctx, -sz / 2 + 1, -sz / 2 + 1, 1, 1, col("w"));
      } else if (p.shape === "wood") {
        px(ctx, -sz, -1, sz * 2, 3, col("k"));
        px(ctx, -sz + 1, 0, sz * 2 - 2, 1, p.color);
      } else if (p.shape === "shard") {
        px(ctx, -sz / 2, -sz / 2, sz, sz, p.color);
        px(ctx, -1, -sz / 2, 2, sz, col("w"));
      } else if (p.shape === "banana") {
        px(ctx, -4, -1, 8, 3, col("k"));
        px(ctx, -3, 0, 6, 2, col("y"));
      } else if (p.shape === "feather") {
        px(ctx, -3, -1, 6, 2, p.color);
        px(ctx, -2, -2, 4, 1, col("W"));
      } else if (p.shape === "bubble") {
        drawEllipse(ctx, 0, 0, sz / 2, sz / 2, p.color);
      } else {
        px(ctx, -sz / 2, -sz / 2, sz, sz, p.color);
      }
      ctx.restore();
    }

    // Transient HD VFX sprite animations (impacts, mutations, sparks, smoke, sonic waves)
    for (let i = 0; i < vfxAnims.length; i++) {
      const va = vfxAnims[i];
      const vImg = getVfxImg(va.key);
      if (!vImg) continue;
      const p = clamp(va.t / va.dur, 0, 1);
      const popScale = 0.55 + 0.52 * Math.min(1, p * 3.4) + p * 0.14;
      const fade = p > 0.60 ? Math.max(0, (1 - p) / 0.40) : 1;
      const sz = 58 * va.scale * popScale;
      ctx.save();
      ctx.globalAlpha = va.alpha * fade;
      ctx.translate(Math.round(va.x), Math.round(va.y));
      if (va.rot || va.spin) ctx.rotate(va.rot + va.spin * va.t);
      if (va.flipX) ctx.scale(-1, 1);
      ctx.drawImage(vImg, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
    }

    // Floating Bold Comic Text Popups (SwfDisplay!)
    for (let i = 0; i < floaters.length; i++) {
      const f = floaters[i];
      const age = f.maxLife - f.life;
      const pop = age < 5 ? (0.65 + (age / 5) * 0.55) : (age < 10 ? (1.20 - ((age - 5) / 5) * 0.20) : 1.0);
      ctx.save();
      ctx.globalAlpha = clamp(f.life / 12, 0, 1);
      ctx.translate(Math.round(f.x), Math.round(f.y));
      ctx.scale(pop, pop);
      ctx.font = "400 " + Math.round(13 * (f.scale || 1)) + "px 'SwfDisplay', 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = 3.6;
      ctx.strokeStyle = "#161020";
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
  }

  // ---- Drawing: Sleek HD Cartoon Top HUD & Destruction Banner ----
  function drawHUD() {
    // Sleek dark-oak translucent header strip
    ctx.fillStyle = "rgba(22, 16, 26, 0.88)";
    ctx.fillRect(0, 0, CW, 24);
    ctx.fillStyle = "rgba(255, 220, 160, 0.14)";
    ctx.fillRect(0, 23, CW, 1);

    // Rounded HP Bar container
    const bx = 6, by = 5, bw = 142, bh = 14;
    ctx.fillStyle = "#110d17";
    ctx.strokeStyle = "#08060c";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 7); ctx.fill(); ctx.stroke();

    // Delayed drain trail bar
    const ghostW = Math.round((displayHp / maxHp) * (bw - 2));
    if (ghostW > 2) {
      ctx.fillStyle = "#ffca3a";
      ctx.beginPath(); ctx.roundRect(bx + 1, by + 1, ghostW, bh - 2, 6); ctx.fill();
    }

    // Actual HP bar fill colored by HP%
    const pct = (hp / maxHp) * 100;
    const fillW = Math.round((hp / maxHp) * (bw - 2));
    if (fillW > 2) {
      const hpG = ctx.createLinearGradient(0, by, 0, by + bh);
      if (pct <= 15) {
        hpG.addColorStop(0, "#ff858d"); hpG.addColorStop(1, "#d92336");
      } else if (pct <= 35) {
        hpG.addColorStop(0, "#ffb866"); hpG.addColorStop(1, "#e66f19");
      } else if (pct <= 65) {
        hpG.addColorStop(0, "#ffe885"); hpG.addColorStop(1, "#f0a500");
      } else {
        hpG.addColorStop(0, "#76f2a8"); hpG.addColorStop(1, "#26bf64");
      }
      ctx.fillStyle = hpG;
      ctx.beginPath(); ctx.roundRect(bx + 1, by + 1, fillW, bh - 2, 6); ctx.fill();
    }

    // Crisp Comic HP Text
    ctx.font = "400 10.5px 'SwfDisplay', 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = "#140e1a";
    ctx.strokeText("HP " + hp + "/" + maxHp, bx + bw / 2, by + bh / 2 + 0.5);
    ctx.fillStyle = "#ffffff";
    ctx.fillText("HP " + hp + "/" + maxHp, bx + bw / 2, by + bh / 2 + 0.5);

    // Rounded Stage Status Pill on Right
    const st = computeStage(hp, maxHp);
    const pillX = 154, pillW = 120;
    let pBg = "#277d46";
    if (st.idx === 1) pBg = "#9e7312";
    else if (st.idx === 2) pBg = "#c75914";
    else if (st.idx === 3) pBg = "#c92a3e";
    else if (st.idx === 4) pBg = "#701730";
    ctx.fillStyle = pBg;
    ctx.strokeStyle = "#140e1a";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(pillX, 5, pillW, 14, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fff8dc";
    ctx.strokeText(st.badge, pillX + pillW / 2, 12.5);
    ctx.fillText(st.badge, pillX + pillW / 2, 12.5);

    // Compact Active Dummy Tag Pill
    const dTypeInfo = (typeof TypeSystem !== "undefined" && TypeSystem.getTypeInfo)
      ? TypeSystem.getTypeInfo(activeDummy.physicsType)
      : { color: "#faf7f0" };
    const dTagTxt = activeDummy.name + " · " + activeDummy.physicsType;
    ctx.font = "700 9.5px 'Segoe UI', sans-serif";
    const dTagW = Math.min(182, Math.ceil(ctx.measureText(dTagTxt).width) + 14);
    ctx.fillStyle = "rgba(22, 16, 26, 0.82)";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(6, 28, dTagW, 15, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = dTypeInfo.color || "#faf7f0";
    ctx.textAlign = "left";
    ctx.fillText(dTagTxt, 13, 35.8);

    // Bouncing COMBO Pill when combo >= 2!
    if (combo >= 2 && !destroyed) {
      const bounce = comboPop > 0 ? Math.sin(comboPop * 0.55) * 2.5 : 0;
      const cx = 196, cy = 28 + bounce, cw = 78;
      ctx.fillStyle = "#ff5964";
      ctx.strokeStyle = "#161020";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(cx, cy, cw, 16, 8); ctx.fill(); ctx.stroke();
      ctx.font = "400 10.5px 'SwfDisplay', 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.strokeText(combo + "X COMBO!", cx + cw / 2, cy + 8.5);
      ctx.fillStyle = "#fff7b2";
      ctx.fillText(combo + "X COMBO!", cx + cw / 2, cy + 8.5);
    }

    // Comic Destruction / Overkill Banner
    if (destroyed) {
      const txt = overkill ? "ONE-SHOT OVERKILL!!" : "DUMMY SMASHED!";
      const bY = 48 + Math.sin(tick * 0.14) * 2;
      const bannerW = overkill ? 206 : 176;
      const bannerX = Math.round(CW / 2 - bannerW / 2);
      ctx.fillStyle = overkill ? "#7a23b8" : "#c92232";
      ctx.strokeStyle = "#161020";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(bannerX, bY - 12, bannerW, 24, 10); ctx.fill(); ctx.stroke();
      ctx.font = "400 14px 'SwfDisplay', 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.strokeText(txt, CW / 2, bY + 0.5);
      ctx.fillStyle = "#fff7b2";
      ctx.fillText(txt, CW / 2, bY + 0.5);
      ctx.font = "700 9.5px 'Segoe UI', sans-serif";
      ctx.strokeText("Tap to respawn dummy", CW / 2, bY + 21);
      ctx.fillStyle = "#faf7f0";
      ctx.fillText("Tap to respawn dummy", CW / 2, bY + 21);
    }
  }

  let dprScale = 2;

  function syncArenaCanvasDpr() {
    if (!canvas || !ctx) return;
    const raw = (typeof window !== "undefined" && window.devicePixelRatio) ? window.devicePixelRatio : 2;
    dprScale = Math.min(3, Math.max(2, Math.ceil(raw)));
    const bw = CW * dprScale;
    const bh = CH * dprScale;
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    ctx.setTransform(dprScale, 0, 0, dprScale, 0, 0);
  }

  // ---- Main Render ----
  function render() {
    if (!ctx) return;
    syncArenaCanvasDpr();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, CW, CH);

    const tNorm = shakeTimer > 0 && shakeMax > 0 ? (shakeTimer / shakeMax) : 0;
    const traumaSq = tNorm * tNorm * shakeMag;
    const sx = shakeTimer > 0 ? Math.round((0.6 * Math.sin(tick * 1.9) + 0.4 * Math.sin(tick * 3.1)) * traumaSq) : 0;
    const sy = shakeTimer > 0 ? Math.round((0.6 * Math.sin(tick * 2.3) + 0.4 * Math.sin(tick * 3.7)) * traumaSq) : 0;

    ctx.save();
    ctx.translate(sx, sy);
    drawBackground();
    drawDummy();
    drawWeaponAndAttack();
    drawLightning();
    drawEffects();
    ctx.restore();

    // Subtle dramatic flash on big destruction moment
    if (destroyFlash > 0) {
      const reduced = typeof SFX !== "undefined" && SFX.isReducedMotion && SFX.isReducedMotion();
      ctx.save();
      ctx.globalAlpha = (destroyFlash / 14) * (reduced ? 0.10 : (overkill ? 0.55 : 0.35));
      px(ctx, 0, 0, CW, CH, overkill ? col("Y") : col("w"));
      ctx.restore();
    }

    drawHUD();
  }

  function isIdle() {
    return !attack && !particles.length && !rings.length && !floaters.length && !vfxAnims.length &&
      !lightning && !comet && hitstop <= 0 && shakeTimer <= 0 && respawnBounce <= 0 &&
      destroyFlash <= 0 && Math.abs(dummyAngle) < 0.005 && Math.abs(dummyAngVel) < 0.005 &&
      Math.abs(dummyPushX) < 0.2 && activeFx.fizzy <= 0 && activeFx.slime <= 0 &&
      activeFx.inferno <= 0 && activeFx.void <= 0 && Math.abs(displayHp - hp) < 0.5;
  }

  function loop(now) {
    if (!running) return;
    if (typeof document !== "undefined" && document.hidden) {
      lastFrameTs = 0;
      accumMs = 0;
      rafId = requestAnimationFrame(loop);
      return;
    }
    const ts = now || performance.now();
    if (isIdle() && ts - lastDrawTime < 45) {
      lastFrameTs = ts;
      accumMs = 0;
      rafId = requestAnimationFrame(loop);
      return;
    }
    if (!lastFrameTs) lastFrameTs = ts;
    let deltaMs = ts - lastFrameTs;
    lastFrameTs = ts;
    if (deltaMs > 100) deltaMs = 100;
    if (isIdle()) {
      accumMs = 0;
      lastDrawTime = ts;
      update();
      render();
    } else {
      accumMs += deltaMs;
      let stepped = false;
      while (accumMs >= 16.6667) {
        update();
        accumMs -= 16.6667;
        stepped = true;
      }
      if (stepped || lastDrawTime === 0) {
        lastDrawTime = ts;
        render();
      }
    }
    rafId = requestAnimationFrame(loop);
  }

  // ---- Public API ----
  function init(canvasId, onStatusChange) {
    const id = canvasId || "dummyCanvas";
    canvas = typeof id === "string" ? document.getElementById(id) : id;
    if (canvas && canvas.getContext) {
      ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
    }
    onStatus = typeof onStatusChange === "function" ? onStatusChange : null;
  }

  function open(nextWeapon, opts) {
    if (!canvas) init("dummyCanvas", onStatus);
    preloadDummyAssets(activeDummy && activeDummy.id);
    weapon = nextWeapon || weapon;
    const o = opts || {};
    const delayMs = typeof o.delayAutoHitMs === "number" ? Math.max(120, o.delayAutoHitMs) : 560;
    clearTimers();
    resetDummyState(false, false);
    respawnBounce = 0.55;
    tick = 0;
    lastFrameTs = 0;
    accumMs = 0;
    lastDrawTime = 0;
    running = true;
    render();
    rafId = requestAnimationFrame(loop);
    // Auto-fire one choreographed hit (delayed on new Star/Egg discovery so reveal lands cleanly!)
    autoHitTimer = setTimeout(() => {
      autoHitTimer = null;
      if (running && weapon) {
        startAttack(weapon);
      }
    }, delayMs);
  }

  function hit(weaponOverride) {
    if (!running && canvas) {
      running = true;
      rafId = requestAnimationFrame(loop);
    }
    startAttack(weaponOverride || weapon);
  }

  function respawn() {
    resetDummyState(true, true);
  }

  function setDummy(id, withBounce) {
    activeDummy = getDummy(id);
    preloadDummyAssets(activeDummy && activeDummy.id);
    maxHp = activeDummy.maxHp;
    resetDummyState(!!withBounce, !!withBounce);
    return activeDummy;
  }

  function getActiveDummy() {
    return activeDummy;
  }

  function setMatchupObserver(fn) {
    matchupObserver = typeof fn === "function" ? fn : null;
  }

  function getDebugState() {
    const skin = activeDummy && activeDummy.id;
    const stObj = computeStage(hp, maxHp);
    const stIdx = destroyed ? 4 : stObj.idx;
    const resolved = resolveDummyStageSprite(skin, stIdx);
    return {
      dummyId: skin,
      hp: hp,
      maxHp: maxHp,
      destroyed: destroyed,
      overkill: overkill,
      stageIdx: stIdx,
      stageName: destroyed ? "OBLITERATED!" : stObj.name,
      spriteKey: resolved.key,
      spriteLoaded: !!resolved.img,
      flipX: shouldFlipDummySprite(resolved.key),
      squashX: dummySquashX,
      flashTimer: flashTimer,
      xrayTimer: xrayTimer,
      vfxCount: vfxAnims.length,
      floaterCount: floaters.length,
      attackActive: !!attack
    };
  }

  function close() {
    running = false;
    clearTimers();
  }

  return {
    TARGET_DUMMIES,
    DUMMY_SPRITE_FLIP_X,
    getDummy,
    getActiveDummy,
    getWeaponDamage,
    getDebugState,
    setDummy,
    setMatchupObserver,
    init,
    open,
    hit,
    respawn,
    respawnDummy: respawn,
    close
  };
})();
