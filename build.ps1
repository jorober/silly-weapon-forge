# Silly Weapon Forge v4 - Dual Bundler (Single-File Offline + dist/ WebP PWA) (Windows PowerShell 5.1)
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$src  = Join-Path $root "src"

$jsOrder = @(
  "palette.js",
  "types.js",
  "items.js",
  "mutations.js",
  "combo_descs.js",
  "recipes.js",
  "customers.js",
  "sprites_items_1.js",
  "sprites_items_2.js",
  "sprites_weapons.js",
  "hd_weapons.js",
  "hd_items.js",
  "hd_customers.js",
  "hd_ui.js",
  "hd_bg.js",
  "fusion_renderer.js",
  "sfx.js",
  "music.js",
  "storage.js",
  "updater.js",
  "arena.js",
  "personas.js",
  "avatar.js",
  "battle.js",
  "ui_inspect.js",
  "ui_arena.js",
  "ui_dex_shop.js",
  "game.js"
)

# Stamp deterministic build metadata
$gitSha = "local"
try {
  $shaOut = (& git -C $root rev-parse --short HEAD 2>$null)
  if ($LASTEXITCODE -eq 0 -and $shaOut) {
    $gitSha = ($shaOut | Select-Object -First 1).Trim()
  }
} catch {}
$utcNow = (Get-Date).ToUniversalTime()
$builtAt = $utcNow.ToString("yyyy-MM-ddTHH:mm:ssZ")
$buildVersion = "v6." + $utcNow.ToString("yyyyMMddHHmmss") + "-" + $gitSha
$schemaVersion = 6
$minCompatSchema = 1
function Get-DirectoryContentHash([string]$DirPath) {
  if (-not (Test-Path -LiteralPath $DirPath)) { return "none" }
  $rootResolved = (Resolve-Path -LiteralPath $DirPath).Path.TrimEnd('\', '/')
  $files = Get-ChildItem -LiteralPath $DirPath -Recurse -File | Sort-Object { $_.FullName.ToLowerInvariant() }
  if (-not $files -or $files.Count -eq 0) { return "none" }
  $sha = [System.Security.Cryptography.SHA256]::Create()
  try {
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    $manifestSb = New-Object System.Text.StringBuilder
    foreach ($f in $files) {
      $rel = $f.FullName.Substring($rootResolved.Length).TrimStart('\', '/').Replace('\', '/')
      $fileBytes = [System.IO.File]::ReadAllBytes($f.FullName)
      $fileHashHex = ([System.BitConverter]::ToString($sha.ComputeHash($fileBytes))).Replace("-", "").ToLowerInvariant()
      [void]$manifestSb.Append($rel).Append('|').Append($fileHashHex).Append("`n")
    }
    $manifestBytes = $utf8.GetBytes($manifestSb.ToString())
    $finalHashHex = ([System.BitConverter]::ToString($sha.ComputeHash($manifestBytes))).Replace("-", "").ToLowerInvariant()
    return $finalHashHex.Substring(0, 12)
  } finally {
    $sha.Dispose()
  }
}

$webpSrc = Join-Path $root "assets\webp"
$assetHash = Get-DirectoryContentHash $webpSrc
$buildMetaJs = 'window.__SWF_BUILD__ = { version: "' + $buildVersion + '", schemaVersion: ' + $schemaVersion + ', minCompatSchema: ' + $minCompatSchema + ', assetHash: "' + $assetHash + '", builtAt: "' + $builtAt + '" };'

$template = [System.IO.File]::ReadAllText((Join-Path $src "template.html"), [System.Text.Encoding]::UTF8)
$css      = [System.IO.File]::ReadAllText((Join-Path $src "styles.css"), [System.Text.Encoding]::UTF8)
$fontPath = Join-Path $root "assets\fonts\lilita-one-latin.woff2"
if (Test-Path $fontPath) {
  $fontB64 = [System.Convert]::ToBase64String([System.IO.File]::ReadAllBytes($fontPath))
  $fontFace = "@font-face { font-family: 'SwfDisplay'; font-style: normal; font-weight: 400 900; font-display: swap; src: url('data:font/woff2;base64," + $fontB64 + "') format('woff2'); }"
  $css = $fontFace + "`n" + $css
}
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

$webpItemsDir = Join-Path $webpSrc "items"
$webpWeaponsDir = Join-Path $webpSrc "weapons"
$webpCustDir = Join-Path $webpSrc "customers"
$webpUiDir = Join-Path $webpSrc "ui"
$webpBgDir = Join-Path $webpSrc "bg"
$webpCutinsDir = Join-Path $webpSrc "cutins"
$webpAvatarDir = Join-Path $webpSrc "avatar"
$hasWebp = (Test-Path $webpItemsDir) -and (Test-Path $webpWeaponsDir) -and (Test-Path $webpCustDir)
$hasWebpUi = Test-Path $webpUiDir
$hasWebpBg = Test-Path $webpBgDir
$hasWebpCutins = Test-Path $webpCutinsDir
$hasWebpAvatar = Test-Path $webpAvatarDir

function New-WebpMapJs([string]$ConstName, [string]$DirPath, [string]$RelPrefix) {
  $wFiles = Get-ChildItem -Path $DirPath -Filter "*.webp" | Sort-Object Name
  $lines = New-Object System.Collections.Generic.List[string]
  foreach ($wf in $wFiles) {
    $key = [System.IO.Path]::GetFileNameWithoutExtension($wf.Name)
    $lines.Add('  "' + $key + '": "' + $RelPrefix + $wf.Name + '"')
  }
  return "const " + $ConstName + " = {`n" + ($lines -join ",`n") + "`n};`n"
}

function New-EmbeddedWebpMapJs([string]$ConstName, [string]$DirPath) {
  $wFiles = Get-ChildItem -Path $DirPath -Filter "*.webp" | Sort-Object Name
  $lines = New-Object System.Collections.Generic.List[string]
  foreach ($wf in $wFiles) {
    $key = [System.IO.Path]::GetFileNameWithoutExtension($wf.Name)
    $bytes = [System.IO.File]::ReadAllBytes($wf.FullName)
    $b64 = [System.Convert]::ToBase64String($bytes)
    $lines.Add('  "' + $key + '": "data:image/webp;base64,' + $b64 + '"')
  }
  return "const " + $ConstName + " = {`n" + ($lines -join ",`n") + "`n};`n"
}

# Build root single-file offline index.html (WebP base64 diet when assets/webp/ exists!)
$embeddedWebpMaps = $null
if ($hasWebp) {
  $embeddedWebpMaps = @{
    "hd_items.js"     = (New-EmbeddedWebpMapJs "HD_ITEM_ART"     $webpItemsDir)
    "hd_weapons.js"   = (New-EmbeddedWebpMapJs "HD_WEAPON_ART"   $webpWeaponsDir)
    "hd_customers.js" = (New-EmbeddedWebpMapJs "HD_CUSTOMER_ART" $webpCustDir)
  }
  if ($hasWebpUi) {
    $embeddedWebpMaps["hd_ui.js"] = (New-EmbeddedWebpMapJs "HD_UI_ART" $webpUiDir)
  }
  if ($hasWebpBg) {
    $embeddedWebpMaps["hd_bg.js"] = (New-EmbeddedWebpMapJs "HD_BG_ART" $webpBgDir)
  }
  if ($hasWebpCutins) {
    $embeddedWebpMaps["__cutins__"] = (New-EmbeddedWebpMapJs "HD_CUTIN_ART" $webpCutinsDir)
  }
  if ($hasWebpAvatar) {
    $embeddedWebpMaps["__avatar__"] = (New-EmbeddedWebpMapJs "HD_AVATAR_ART" $webpAvatarDir)
  }
}

$jsParts = New-Object System.Collections.Generic.List[string]
if ($embeddedWebpMaps -and $embeddedWebpMaps.ContainsKey("__cutins__")) {
  $jsParts.Add("/* ===== hd_cutins.js (embedded WebP diet) ===== */`n" + $embeddedWebpMaps["__cutins__"])
}
if ($embeddedWebpMaps -and $embeddedWebpMaps.ContainsKey("__avatar__")) {
  $jsParts.Add("/* ===== hd_avatar.js (embedded WebP diet) ===== */`n" + $embeddedWebpMaps["__avatar__"])
}
foreach ($file in $jsOrder) {
  if ($embeddedWebpMaps -and $embeddedWebpMaps.ContainsKey($file)) {
    $jsParts.Add("/* ===== $file (embedded WebP diet) ===== */`n" + $embeddedWebpMaps[$file])
  } else {
    $path = Join-Path $src $file
    if (-not (Test-Path $path)) {
      throw "Missing source file: $path"
    }
    $content = [System.IO.File]::ReadAllText($path, [System.Text.Encoding]::UTF8)
    $jsParts.Add("/* ===== $file ===== */`n$content")
  }
}
$bundleJs = $jsParts -join "`n`n"

$outHtml = $template.Replace("/*__CSS__*/", $css).Replace("/*__BUILD_META__*/", $buildMetaJs).Replace("/*__JS__*/", $bundleJs)
$outPath = Join-Path $root "index.html"
[System.IO.File]::WriteAllText($outPath, $outHtml, $utf8NoBom)

# Also sync clean static deploy bundle into dist/ for GitHub Pages / drag-and-drop hosting
$distDir = Join-Path $root "dist"
if (-not (Test-Path $distDir)) {
  New-Item -ItemType Directory -Path $distDir | Out-Null
}

$distInfo = ""
if ($hasWebp) {
  $webpMaps = @{
    "hd_items.js"     = (New-WebpMapJs "HD_ITEM_ART"     $webpItemsDir   "./assets/webp/items/")
    "hd_weapons.js"   = (New-WebpMapJs "HD_WEAPON_ART"   $webpWeaponsDir "./assets/webp/weapons/")
    "hd_customers.js" = (New-WebpMapJs "HD_CUSTOMER_ART" $webpCustDir    "./assets/webp/customers/")
  }
  if ($hasWebpUi) {
    $webpMaps["hd_ui.js"] = (New-WebpMapJs "HD_UI_ART" $webpUiDir "./assets/webp/ui/")
  }
  if ($hasWebpBg) {
    $webpMaps["hd_bg.js"] = (New-WebpMapJs "HD_BG_ART" $webpBgDir "./assets/webp/bg/")
  }
  if ($hasWebpCutins) {
    $webpMaps["__cutins__"] = (New-WebpMapJs "HD_CUTIN_ART" $webpCutinsDir "./assets/webp/cutins/")
  }
  if ($hasWebpAvatar) {
    $webpMaps["__avatar__"] = (New-WebpMapJs "HD_AVATAR_ART" $webpAvatarDir "./assets/webp/avatar/")
  }

  $distJsParts = New-Object System.Collections.Generic.List[string]
  if ($webpMaps.ContainsKey("__cutins__")) {
    $distJsParts.Add("/* ===== hd_cutins.js (external WebP map) ===== */`n" + $webpMaps["__cutins__"])
  }
  if ($webpMaps.ContainsKey("__avatar__")) {
    $distJsParts.Add("/* ===== hd_avatar.js (external WebP map) ===== */`n" + $webpMaps["__avatar__"])
  }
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
  $distHtml = $template.Replace("/*__CSS__*/", $css).Replace("/*__BUILD_META__*/", $buildMetaJs).Replace("/*__JS__*/", $distBundleJs)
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

# Stamp manifest.webmanifest & sw.js (replacing __BUILD_VERSION__ and __ASSET_HASH__)
$manifestSrc = Join-Path $root "manifest.webmanifest"
if (Test-Path $manifestSrc) {
  Copy-Item -Path $manifestSrc -Destination (Join-Path $distDir "manifest.webmanifest") -Force
}
$swSrc = Join-Path $root "sw.js"
if (Test-Path $swSrc) {
  $swContent = [System.IO.File]::ReadAllText($swSrc, [System.Text.Encoding]::UTF8)
  $swStamped = $swContent.Replace("__BUILD_VERSION__", $buildVersion).Replace("__ASSET_HASH__", $assetHash)
  [System.IO.File]::WriteAllText((Join-Path $distDir "sw.js"), $swStamped, $utf8NoBom)
}

# Emit dist/version.json for forced PWA update polling
$versionJson = '{"version":"' + $buildVersion + '","schemaVersion":' + $schemaVersion + ',"minCompatSchema":' + $minCompatSchema + ',"assetHash":"' + $assetHash + '","breaking":false,"builtAt":"' + $builtAt + '"}'
[System.IO.File]::WriteAllText((Join-Path $distDir "version.json"), $versionJson, $utf8NoBom)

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
Write-Output ("Built index.html cleanly! Version: " + $buildVersion + " | AssetHash: " + $assetHash + " | Size: " + $sizeKb + " KB (" + $jsOrder.Count + " JS modules bundled)" + $distInfo)
