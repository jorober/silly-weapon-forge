# Silly Weapon Forge - Standalone Offline HD Art Review Gallery Builder
$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $scriptDir
$src  = Join-Path $root "src"

$jsFiles = @("palette.js", "items.js", "recipes.js", "hd_weapons.js", "hd_items.js", "fusion_renderer.js")
$jsParts = New-Object System.Collections.Generic.List[string]
foreach ($f in $jsFiles) {
  $p = Join-Path $src $f
  $jsParts.Add([System.IO.File]::ReadAllText($p, [System.Text.Encoding]::UTF8))
}
$dataJs = $jsParts -join "`n`n"

$html = @'
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Silly Weapon Forge — HD Art Review Gallery (117 Assets + Contraption Preview)</title>
<style>
  :root {
    --bg: #120e1e;
    --panel: #1f1933;
    --card: #161128;
    --border: #44376b;
    --gold: #ffd447;
    --cyan: #5ce1e6;
    --pink: #ff79c6;
    --green: #6ee787;
    --text: #f3effc;
    --muted: #a69cc4;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; font-family: system-ui, -apple-system, Segoe UI, sans-serif;
    background: var(--bg); color: var(--text); line-height: 1.4;
  }
  header {
    position: sticky; top: 0; z-index: 20;
    background: rgba(18, 14, 30, 0.96); backdrop-filter: blur(8px);
    border-bottom: 2px solid var(--border); padding: 12px 18px;
    display: flex; flex-wrap: wrap; align-items: center; gap: 10px; justify-content: space-between;
  }
  .title-wrap h1 { margin: 0; font-size: 18px; color: var(--gold); }
  .title-wrap p { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
  .controls { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .tab-btn, .filter-btn, .action-btn {
    border: 2px solid var(--border); background: var(--panel); color: var(--text);
    padding: 6px 11px; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 12px;
  }
  .tab-btn.active { border-color: var(--gold); color: var(--gold); background: #2c2349; }
  .filter-btn.active { border-color: var(--cyan); color: var(--cyan); background: #1e2d45; }
  .action-btn.primary { border-color: var(--green); color: #05240d; background: var(--green); }
  input[type="search"] {
    background: var(--card); color: var(--text); border: 2px solid var(--border);
    border-radius: 6px; padding: 6px 10px; font-size: 13px; min-width: 210px;
  }
  main { max-width: 1400px; margin: 0 auto; padding: 16px; }
  .tier-bar { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; align-items: center; }
  .count-pill { font-size: 12px; color: var(--muted); margin-left: auto; }
  .grid {
    display: grid; grid-template-columns: repeat(auto-fill, minmax(215px, 1fr)); gap: 12px;
  }
  .card {
    background: var(--panel); border: 2px solid var(--border); border-radius: 10px;
    padding: 10px; display: flex; flex-direction: column; gap: 7px; transition: transform 0.1s;
  }
  .card.flagged { border-color: var(--pink); box-shadow: 0 0 0 1px var(--pink); }
  .art-box {
    background: #140f24; border: 2px solid #2e244c; border-radius: 8px;
    height: 168px; display: flex; align-items: center; justify-content: center;
    cursor: zoom-in; position: relative; overflow: hidden;
  }
  body.light-bg .art-box { background: #f6f3ec; border-color: #d6cfc2; }
  body.checker-bg .art-box {
    background-color: #201a36;
    background-image: linear-gradient(45deg, #2a2346 25%, transparent 25%),
      linear-gradient(-45deg, #2a2346 25%, transparent 25%),
      linear-gradient(45deg, transparent 75%, #2a2346 75%),
      linear-gradient(-45deg, transparent 75%, #2a2346 75%);
    background-size: 20px 20px;
    background-position: 0 0, 0 10px, 10px -10px, -10px 0;
  }
  .art-box img { max-width: 148px; max-height: 148px; object-fit: contain; image-rendering: auto; }
  .tier-tag {
    position: absolute; top: 6px; left: 6px; font-size: 10px; font-weight: 800;
    padding: 2px 6px; border-radius: 4px; color: #120d1d; background: var(--gold);
  }
  .arch-tag {
    position: absolute; top: 6px; right: 6px; font-size: 10px; font-weight: 700;
    padding: 2px 6px; border-radius: 4px; color: var(--cyan); background: rgba(18,14,30,0.85);
    border: 1px solid var(--cyan);
  }
  .card-title { font-weight: 700; font-size: 14px; color: var(--gold); }
  .card-key { font-family: ui-monospace, Consolas, monospace; font-size: 11px; color: var(--cyan); word-break: break-all; }
  .card-sub { font-size: 11px; color: var(--muted); flex: 1; }
  .note-row { display: flex; gap: 6px; margin-top: 2px; }
  .note-row input {
    flex: 1; min-width: 0; background: var(--card); color: var(--text);
    border: 1px solid var(--border); border-radius: 5px; padding: 4px 7px; font-size: 11px;
  }
  .flag-btn {
    border: 1px solid var(--border); background: var(--card); color: var(--muted);
    border-radius: 5px; padding: 4px 8px; cursor: pointer; font-size: 11px; font-weight: 700;
  }
  .card.flagged .flag-btn { background: var(--pink); color: #240519; border-color: var(--pink); }

  /* Feedback Drawer */
  #feedbackBar {
    position: fixed; bottom: 14px; right: 14px; z-index: 30;
    background: var(--panel); border: 2px solid var(--pink); border-radius: 10px;
    padding: 10px 14px; display: none; align-items: center; gap: 10px;
    box-shadow: 0 10px 28px rgba(0,0,0,0.6);
  }
  #feedbackBar.show { display: flex; }

  /* Zoom Modal */
  #zoomModal {
    position: fixed; inset: 0; background: rgba(10, 8, 18, 0.88);
    display: none; align-items: center; justify-content: center; z-index: 50; padding: 20px;
  }
  #zoomModal.open { display: flex; }
  .zoom-card {
    background: var(--panel); border: 2px solid var(--gold); border-radius: 12px;
    max-width: 480px; width: 100%; padding: 18px; text-align: center;
  }
  .zoom-stage {
    background: #140f24; border: 2px solid var(--border); border-radius: 10px;
    padding: 20px; margin: 10px 0; display: flex; justify-content: center; align-items: center; min-height: 270px;
  }
  body.light-bg .zoom-stage { background: #f6f3ec; }
  body.checker-bg .zoom-stage {
    background-color: #201a36;
    background-image: linear-gradient(45deg, #2a2346 25%, transparent 25%),
      linear-gradient(-45deg, #2a2346 25%, transparent 25%),
      linear-gradient(45deg, transparent 75%, #2a2346 75%),
      linear-gradient(-45deg, transparent 75%, #2a2346 75%);
    background-size: 20px 20px;
    background-position: 0 0, 0 10px, 10px -10px, -10px 0;
  }
  .zoom-stage img { width: 224px; height: 224px; object-fit: contain; image-rendering: auto; }
</style>
</head>
<body>
<header>
  <div class="title-wrap">
    <h1>Silly Weapon Forge — HD Art Review Gallery</h1>
    <p id="subStats">Loading...</p>
  </div>
  <div class="controls">
    <button class="tab-btn active" data-tab="weapons">Star Weapons</button>
    <button class="tab-btn" data-tab="items">Base Items</button>
    <button class="tab-btn" data-tab="contraptions">HD Contraption Samples</button>
    <input type="search" id="searchBox" placeholder="Search name, key, tier..." />
    <button class="action-btn" id="bgCycleBtn" title="Cycle dark / checker / off-white backdrop">BG: Dark UI</button>
  </div>
</header>

<main>
  <div class="tier-bar">
    <button class="filter-btn active" data-tier="0">All Tiers</button>
    <button class="filter-btn" data-tier="1">T1 Junk</button>
    <button class="filter-btn" data-tier="2">T2 Kitchen</button>
    <button class="filter-btn" data-tier="3">T3 Arcade</button>
    <button class="filter-btn" data-tier="4">T4 Lab</button>
    <button class="filter-btn" data-tier="5">T5 Chaos</button>
    <span class="count-pill" id="countPill"></span>
  </div>
  <div class="grid" id="galleryGrid"></div>
</main>

<div id="feedbackBar">
  <span id="flagCountTxt">0 flagged</span>
  <button class="action-btn primary" id="copyFeedbackBtn">Copy Feedback for Chat</button>
  <button class="action-btn" id="clearFlagsBtn">Clear</button>
</div>

<div id="zoomModal">
  <div class="zoom-card">
    <div id="zTitle" class="card-title" style="font-size:18px;"></div>
    <div id="zKey" class="card-key" style="margin-top:2px;"></div>
    <div class="zoom-stage"><img id="zImg" alt="" /></div>
    <div id="zDesc" class="card-sub" style="font-size:13px;margin-bottom:12px;"></div>
    <button class="action-btn" id="zCloseBtn">Close</button>
  </div>
</div>

<script>
__DATA_JS__
</script>
<script>
(function () {
  const feedback = JSON.parse(localStorage.getItem("swf_art_feedback_v1") || "{}");
  let activeTab = "weapons";
  let activeTier = 0;
  let bgMode = 0; // 0 dark, 1 checker, 2 offwhite

  function saveFeedback() {
    localStorage.setItem("swf_art_feedback_v1", JSON.stringify(feedback));
    updateFeedbackBar();
  }

  function updateFeedbackBar() {
    const keys = Object.keys(feedback).filter(k => feedback[k] && (feedback[k].flagged || feedback[k].note));
    const bar = document.getElementById("feedbackBar");
    document.getElementById("flagCountTxt").textContent = keys.length + " item(s) noted";
    bar.className = keys.length ? "show" : "";
  }

  function getWeaponEntries() {
    return Object.keys(HD_WEAPON_ART).sort().map(key => {
      const r = STAR_RECIPES[key] || { name: key, desc: "" };
      const parts = key.split("+");
      const a = getItem(parts[0]);
      const b = getItem(parts[1]);
      const tier = Math.max(a ? a.tier : 1, b ? b.tier : 1);
      return {
        uid: "weapon:" + key,
        key: key,
        title: r.name,
        tier: tier,
        sub: (a ? a.name : parts[0]) + " + " + (b ? b.name : parts[1]) + " — " + (r.desc || ""),
        src: HD_WEAPON_ART[key]
      };
    });
  }

  function getItemEntries() {
    return Object.keys(HD_ITEM_ART).sort().map(id => {
      const it = getItem(id) || { name: id, tier: 1, flavor: "" };
      return {
        uid: "item:" + id,
        key: id,
        title: it.name,
        tier: it.tier,
        sub: "Tier " + it.tier + " (" + (it.tag || "") + ") — " + (it.flavor || ""),
        src: HD_ITEM_ART[id]
      };
    });
  }

  function getContraptionSamples() {
    const hdIds = Object.keys(HD_ITEM_ART).sort();
    const out = [];
    for (let i = 0; i < hdIds.length && out.length < 24; i++) {
      for (let j = i + 1; j < hdIds.length && out.length < 24; j += 3) {
        const pair = hdIds[i] + "+" + hdIds[j];
        if (STAR_RECIPES[pair]) continue;
        const w = craftWeapon(hdIds[i], hdIds[j], null);
        if (!w || !FusionRenderer.hasHDContraption(w.key)) continue;
        const url = FusionRenderer.getHDArtURL(w.key);
        if (!url) continue;
        out.push({
          uid: "contraption:" + w.key,
          key: w.key,
          title: w.name,
          tier: w.maxTier,
          sub: w.itemNames.join(" + ") + " (Non-Star HD Contraption)",
          src: url
        });
      }
    }
    return out;
  }

  function render() {
    const q = (document.getElementById("searchBox").value || "").trim().toLowerCase();
    let list = activeTab === "weapons" ? getWeaponEntries()
      : activeTab === "items" ? getItemEntries()
      : getContraptionSamples();

    if (activeTier > 0) list = list.filter(e => e.tier === activeTier);
    if (q) {
      list = list.filter(e =>
        e.key.toLowerCase().includes(q) ||
        e.title.toLowerCase().includes(q) ||
        e.sub.toLowerCase().includes(q) ||
        ("t" + e.tier) === q
      );
    }

    const wCount = Object.keys(HD_WEAPON_ART).length;
    const iCount = Object.keys(HD_ITEM_ART).length;
    document.querySelector('[data-tab="weapons"]').textContent = "Star Weapons (" + wCount + ")";
    document.querySelector('[data-tab="items"]').textContent = "Base Items (" + iCount + ")";
    document.getElementById("countPill").textContent = "Showing " + list.length + " asset(s)";
    document.getElementById("subStats").textContent =
      wCount + " Star Weapons + " +
      iCount + " Base Items live (click any sprite to zoom)";

    const grid = document.getElementById("galleryGrid");
    grid.innerHTML = "";
    list.forEach(entry => {
      const fb = feedback[entry.uid] || { flagged: false, note: "" };
      const card = document.createElement("div");
      card.className = "card" + (fb.flagged ? " flagged" : "");
      card.innerHTML =
        '<div class="art-box" title="Click to zoom">' +
          '<span class="tier-tag">T' + entry.tier + '</span>' +
          '<img src="' + entry.src + '" alt="' + entry.title + '" />' +
        '</div>' +
        '<div class="card-title">' + entry.title + '</div>' +
        '<div class="card-key">' + entry.key + '</div>' +
        '<div class="card-sub">' + entry.sub + '</div>' +
        '<div class="note-row">' +
          '<input type="text" placeholder="Feedback note..." value="' + (fb.note || "").replace(/"/g, "&quot;") + '" />' +
          '<button class="flag-btn">' + (fb.flagged ? "Flagged" : "Flag") + '</button>' +
        '</div>';

      card.querySelector(".art-box").addEventListener("click", () => {
        document.getElementById("zTitle").textContent = entry.title + " [T" + entry.tier + "]";
        document.getElementById("zKey").textContent = entry.key;
        document.getElementById("zImg").src = entry.src;
        document.getElementById("zDesc").textContent = entry.sub;
        document.getElementById("zoomModal").classList.add("open");
      });

      const inp = card.querySelector("input");
      inp.addEventListener("input", () => {
        feedback[entry.uid] = { flagged: !!(feedback[entry.uid] && feedback[entry.uid].flagged) || inp.value.trim().length > 0, note: inp.value };
        card.className = "card" + (feedback[entry.uid].flagged ? " flagged" : "");
        card.querySelector(".flag-btn").textContent = feedback[entry.uid].flagged ? "Flagged" : "Flag";
        saveFeedback();
      });

      card.querySelector(".flag-btn").addEventListener("click", () => {
        const cur = feedback[entry.uid] || { flagged: false, note: "" };
        cur.flagged = !cur.flagged;
        feedback[entry.uid] = cur;
        card.className = "card" + (cur.flagged ? " flagged" : "");
        card.querySelector(".flag-btn").textContent = cur.flagged ? "Flagged" : "Flag";
        saveFeedback();
      });

      grid.appendChild(card);
    });
  }

  document.querySelectorAll(".tab-btn").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(x => x.classList.remove("active"));
    b.classList.add("active");
    activeTab = b.dataset.tab;
    render();
  }));
  document.querySelectorAll(".filter-btn").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach(x => x.classList.remove("active"));
    b.classList.add("active");
    activeTier = parseInt(b.dataset.tier, 10) || 0;
    render();
  }));
  document.getElementById("searchBox").addEventListener("input", render);
  document.getElementById("bgCycleBtn").addEventListener("click", () => {
    bgMode = (bgMode + 1) % 3;
    document.body.className = bgMode === 1 ? "checker-bg" : (bgMode === 2 ? "light-bg" : "");
    document.getElementById("bgCycleBtn").textContent =
      bgMode === 0 ? "BG: Dark UI" : (bgMode === 1 ? "BG: Checker" : "BG: Off-White");
  });
  document.getElementById("zCloseBtn").addEventListener("click", () => document.getElementById("zoomModal").classList.remove("open"));
  document.getElementById("zoomModal").addEventListener("click", e => {
    if (e.target.id === "zoomModal") document.getElementById("zoomModal").classList.remove("open");
  });

  document.getElementById("copyFeedbackBtn").addEventListener("click", async () => {
    const lines = Object.keys(feedback)
      .filter(k => feedback[k] && (feedback[k].flagged || feedback[k].note))
      .map(k => "- `" + k + "`: " + (feedback[k].note || "(flagged)"));
    const txt = "HD Art Feedback:\n" + lines.join("\n");
    try { await navigator.clipboard.writeText(txt); } catch (e) {}
    alert("Copied " + lines.length + " item(s) to clipboard:\n\n" + txt);
  });
  document.getElementById("clearFlagsBtn").addEventListener("click", () => {
    for (const k in feedback) delete feedback[k];
    saveFeedback();
    render();
  });

  window.addEventListener("load", () => {
    updateFeedbackBar();
    render();
  });
})();
</script>
</body>
</html>
'@

$outHtml = $html.Replace("__DATA_JS__", $dataJs)
$outPath = Join-Path $root "art_gallery.html"
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($outPath, $outHtml, $utf8NoBom)

$kb = [Math]::Round((Get-Item $outPath).Length / 1024, 1)
Write-Output ("Built art_gallery.html cleanly! Size: " + $kb + " KB")
