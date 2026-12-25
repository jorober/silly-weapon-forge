# Silly Weapon Forge v3 - Single-File Bundler (Windows PowerShell 5.1)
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
  "hd_customers.js",
  "fusion_renderer.js",
  "sfx.js",
  "music.js",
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
$webpSrc = Join-Path $root "assets\webp"
$webpItemsDir = Join-Path $webpSrc "items"
$webpWeaponsDir = Join-Path $webpSrc "weapons"
$webpCustDir = Join-Path $webpSrc "customers"
$hasWebp = (Test-Path $webpItemsDir) -and (Test-Path $webpWeaponsDir) -and (Test-Path $webpCustDir)

$distInfo = ""
if ($hasWebp) {
  function New-WebpMapJs([string]$ConstName, [string]$DirPath, [string]$RelPrefix) {
    $wFiles = Get-ChildItem -Path $DirPath -Filter "*.webp" | Sort-Object Name
    $lines = New-Object System.Collections.Generic.List[string]
    foreach ($wf in $wFiles) {
      $key = [System.IO.Path]::GetFileNameWithoutExtension($wf.Name)
      $lines.Add('  "' + $key + '": "' + $RelPrefix + $wf.Name + '"')
    }
    return "const " + $ConstName + " = {`n" + ($lines -join ",`n") + "`n};`n"
  }

  $webpMaps = @{
    "hd_items.js"     = (New-WebpMapJs "HD_ITEM_ART"     $webpItemsDir   "./assets/webp/items/")
    "hd_weapons.js"   = (New-WebpMapJs "HD_WEAPON_ART"   $webpWeaponsDir "./assets/webp/weapons/")
    "hd_customers.js" = (New-WebpMapJs "HD_CUSTOMER_ART" $webpCustDir    "./assets/webp/customers/")
  }

  $distJsParts = New-Object System.Collections.Generic.List[string]
  foreach ($file in $jsOrder) {
    if ($webpMaps.ContainsKey($file)) {
      $distJsParts.Add("/* ===== $file (external WebP map) ===== */`n" + $webpMaps[$file])
    } else {
      $path = Join-Path $src $file
      $content = [System.IO.File]::ReadAllText($path, [System.Text.Encoding]::UTF8)
      $distJsParts.Add("/* ===== $file ===== */`n$content")
    }
  }
  $distBundleJs = $distJsParts -join "`n`n"
  $distHtml = $template.Replace("/*__CSS__*/", $css).Replace("/*__JS__*/", $distBundleJs)
  $distOutPath = Join-Path $distDir "index.html"
  [System.IO.File]::WriteAllText($distOutPath, $distHtml, $utf8NoBom)

  $distWebpDst = Join-Path $distDir "assets\webp"
  if (Test-Path $distWebpDst) {
    Remove-Item -Path $distWebpDst -Recurse -Force
  }
  New-Item -ItemType Directory -Path $distWebpDst -Force | Out-Null
  Copy-Item -Path (Join-Path $webpSrc "*") -Destination $distWebpDst -Recurse -Force

  $distKb = [Math]::Round((Get-Item $distOutPath).Length / 1024, 1)
  $webpBytes = (Get-ChildItem -Path $distWebpDst -Recurse -File | Measure-Object -Property Length -Sum).Sum
  $webpKb = [Math]::Round($webpBytes / 1024, 1)
  $distInfo = " + dist/ WebP build (dist/index.html: $distKb KB, webp assets: $webpKb KB)"
} else {
  Copy-Item -Path $outPath -Destination (Join-Path $distDir "index.html") -Force
  $distInfo = " + synced dist/ (single-file fallback)"
}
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

$audioSrc = Join-Path $root "assets\audio"
if (Test-Path $audioSrc) {
  $audioDst = Join-Path $distDir "assets\audio"
  if (-not (Test-Path $audioDst)) {
    New-Item -ItemType Directory -Path $audioDst | Out-Null
  }
  Get-ChildItem -Path $audioSrc -File | Where-Object { $_.Extension -in @(".webm", ".m4a") } | ForEach-Object {
    Copy-Item -Path $_.FullName -Destination (Join-Path $audioDst $_.Name) -Force
  }
}

$sizeKb = [Math]::Round((Get-Item $outPath).Length / 1024, 1)
Write-Output ("Built index.html cleanly! Size: " + $sizeKb + " KB (" + $jsOrder.Count + " JS modules bundled)" + $distInfo)
