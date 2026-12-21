# Silly Weapon Forge v2 - Single-File Bundler (Windows PowerShell 5.1)
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$src  = Join-Path $root "src"

$jsOrder = @(
  "palette.js",
  "items.js",
  "mutations.js",
  "recipes.js",
  "customers.js",
  "sprites_items_1.js",
  "sprites_items_2.js",
  "sprites_weapons.js",
  "hd_weapons.js",
  "hd_items.js",
  "fusion_renderer.js",
  "sfx.js",
  "arena.js",
  "battle.js",
  "game.js"
)

$template = [System.IO.File]::ReadAllText((Join-Path $src "template.html"), [System.Text.Encoding]::UTF8)
$css      = [System.IO.File]::ReadAllText((Join-Path $src "styles.css"), [System.Text.Encoding]::UTF8)

$jsParts = New-Object System.Collections.Generic.List[string]
foreach ($file in $jsOrder) {
  $path = Join-Path $src $file
  if (-not (Test-Path $path)) {
    throw "Missing source file: $path"
  }
  $content = [System.IO.File]::ReadAllText($path, [System.Text.Encoding]::UTF8)
  $jsParts.Add("/* ===== $file ===== */`n$content")
}
$bundleJs = $jsParts -join "`n`n"

$outHtml = $template.Replace("/*__CSS__*/", $css).Replace("/*__JS__*/", $bundleJs)
$outPath = Join-Path $root "index.html"
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($outPath, $outHtml, $utf8NoBom)

# Also sync clean static deploy bundle into dist/ for GitHub Pages / drag-and-drop hosting
$distDir = Join-Path $root "dist"
if (-not (Test-Path $distDir)) {
  New-Item -ItemType Directory -Path $distDir | Out-Null
}
Copy-Item -Path $outPath -Destination (Join-Path $distDir "index.html") -Force
[System.IO.File]::WriteAllText((Join-Path $distDir ".nojekyll"), "", $utf8NoBom)

foreach ($pwaFile in @("manifest.webmanifest", "sw.js")) {
  $srcPwa = Join-Path $root $pwaFile
  if (Test-Path $srcPwa) {
    Copy-Item -Path $srcPwa -Destination (Join-Path $distDir $pwaFile) -Force
  }
}

$iconsSrc = Join-Path $root "icons"
if (Test-Path $iconsSrc) {
  $iconsDst = Join-Path $distDir "icons"
  if (-not (Test-Path $iconsDst)) {
    New-Item -ItemType Directory -Path $iconsDst | Out-Null
  }
  Copy-Item -Path (Join-Path $iconsSrc "*") -Destination $iconsDst -Force
}

$sizeKb = [Math]::Round((Get-Item $outPath).Length / 1024, 1)
Write-Output ("Built index.html cleanly! Size: " + $sizeKb + " KB (" + $jsOrder.Count + " JS modules bundled) + synced dist/")
