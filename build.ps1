# Silly Weapon Forge v4 - Dual Bundler (Single-File Offline + dist/ WebP PWA + optional -Android)
param([switch]$Android)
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
  "native_bridge.js",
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

$webpSrc = [System.IO.Path]::Combine($root, "assets", "webp")
$audioSrc = [System.IO.Path]::Combine($root, "assets", "audio")
$videoBgSrc = [System.IO.Path]::Combine($root, "assets", "video", "bg")
$webpHash = Get-DirectoryContentHash $webpSrc
$audioHash = Get-DirectoryContentHash $audioSrc
$videoBgHash = Get-DirectoryContentHash $videoBgSrc
$shaCombined = [System.Security.Cryptography.SHA256]::Create()
try {
  $combBytes = (New-Object System.Text.UTF8Encoding($false)).GetBytes($webpHash + "|" + $audioHash + "|" + $videoBgHash)
  $assetHash = ([System.BitConverter]::ToString($shaCombined.ComputeHash($combBytes))).Replace("-", "").ToLowerInvariant().Substring(0, 12)
} finally {
  $shaCombined.Dispose()
}
$audioIdsList = @()
if (Test-Path $audioSrc) {
  $audioCandidates = @(
    Get-ChildItem -Path $audioSrc -File |
      Where-Object { $_.Extension -in @(".webm", ".m4a") -and $_.Length -gt 0 } |
      ForEach-Object { [System.IO.Path]::GetFileNameWithoutExtension($_.Name) } |
      Sort-Object -Unique
  )
  foreach ($aid in $audioCandidates) {
    $wFile = Join-Path $audioSrc ($aid + ".webm")
    $mFile = Join-Path $audioSrc ($aid + ".m4a")
    if ((Test-Path -LiteralPath $wFile) -and (Test-Path -LiteralPath $mFile) -and ((Get-Item -LiteralPath $wFile).Length -gt 0) -and ((Get-Item -LiteralPath $mFile).Length -gt 0)) {
      $audioIdsList += $aid
    }
  }
}
$sfxSrc = Join-Path $audioSrc "sfx"
$sfxIdsList = @()
if (Test-Path $sfxSrc) {
  $sfxCandidates = @(
    Get-ChildItem -Path $sfxSrc -File |
      Where-Object { $_.Extension -in @(".webm", ".m4a") -and $_.Length -gt 0 } |
      ForEach-Object { [System.IO.Path]::GetFileNameWithoutExtension($_.Name) } |
      Sort-Object -Unique
  )
  foreach ($sid in $sfxCandidates) {
    $wFile = Join-Path $sfxSrc ($sid + ".webm")
    $mFile = Join-Path $sfxSrc ($sid + ".m4a")
    if ((Test-Path -LiteralPath $wFile) -and (Test-Path -LiteralPath $mFile) -and ((Get-Item -LiteralPath $wFile).Length -gt 0) -and ((Get-Item -LiteralPath $mFile).Length -gt 0)) {
      $sfxIdsList += $sid
    }
  }
}
$bgVideoEntries = @()
if (Test-Path $videoBgSrc) {
  $knownScenes = @("landing", "forge", "battle", "shop", "dex")
  foreach ($sc in $knownScenes) {
    $mp4Path = Join-Path $videoBgSrc ($sc + ".mp4")
    $webmPath = Join-Path $videoBgSrc ($sc + ".webm")
    $hasMp4 = (Test-Path -LiteralPath $mp4Path) -and ((Get-Item -LiteralPath $mp4Path).Length -gt 0)
    $hasWebm = (Test-Path -LiteralPath $webmPath) -and ((Get-Item -LiteralPath $webmPath).Length -gt 0)
    if ($hasMp4 -or $hasWebm) {
      $mp4Rel = if ($hasMp4) { './assets/video/bg/' + $sc + '.mp4?v=' + $assetHash } else { '' }
      $webmRel = if ($hasWebm) { './assets/video/bg/' + $sc + '.webm?v=' + $assetHash } else { '' }
      $bgVideoEntries += '{"scene":"' + $sc + '","mp4":"' + $mp4Rel + '","webm":"' + $webmRel + '"}'
    }
  }
}
$bgVideosJsonDist = "[" + ($bgVideoEntries -join ",") + "]"
$audioFilesJson = "[" + (($audioIdsList | ForEach-Object { '"' + $_ + '"' }) -join ",") + "]"
$sfxFilesJson = "[" + (($sfxIdsList | ForEach-Object { '"' + $_ + '"' }) -join ",") + "]"
$buildMetaJsOffline = 'window.__SWF_BUILD__ = { version: "' + $buildVersion + '", schemaVersion: ' + $schemaVersion + ', minCompatSchema: ' + $minCompatSchema + ', assetHash: "' + $assetHash + '", audioFiles: ' + $audioFilesJson + ', sfxFiles: ' + $sfxFilesJson + ', bgVideos: [], builtAt: "' + $builtAt + '" };'
$buildMetaJsDist = 'window.__SWF_BUILD__ = { version: "' + $buildVersion + '", schemaVersion: ' + $schemaVersion + ', minCompatSchema: ' + $minCompatSchema + ', assetHash: "' + $assetHash + '", audioFiles: ' + $audioFilesJson + ', sfxFiles: ' + $sfxFilesJson + ', bgVideos: ' + $bgVideosJsonDist + ', builtAt: "' + $builtAt + '" };'

$template = [System.IO.File]::ReadAllText((Join-Path $src "template.html"), [System.Text.Encoding]::UTF8)
$css      = [System.IO.File]::ReadAllText((Join-Path $src "styles.css"), [System.Text.Encoding]::UTF8)
$fontPath = [System.IO.Path]::Combine($root, "assets", "fonts", "lilita-one-latin.woff2")
if (Test-Path $fontPath) {
  $fontB64 = [System.Convert]::ToBase64String([System.IO.File]::ReadAllBytes($fontPath))
  $fontFace = "@font-face { font-family: 'SwfDisplay'; font-style: normal; font-weight: 400 900; font-display: swap; src: url('data:font/woff2;base64," + $fontB64 + "') format('woff2'); }"
  $css = $fontFace + "`n" + $css
}
$bodyFontPath = [System.IO.Path]::Combine($root, "assets", "fonts", "nunito-latin.woff2")
if (Test-Path $bodyFontPath) {
  $bodyFontB64 = [System.Convert]::ToBase64String([System.IO.File]::ReadAllBytes($bodyFontPath))
  $bodyFontFace = "@font-face { font-family: 'SwfBody'; font-style: normal; font-weight: 500 900; font-display: swap; src: url('data:font/woff2;base64," + $bodyFontB64 + "') format('woff2'); }"
  $css = $bodyFontFace + "`n" + $css
}
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Write-TextSafe([string]$Path, [string]$Text, $Enc) {
  for ($i = 1; $i -le 8; $i++) {
    try {
      [System.IO.File]::WriteAllText($Path, $Text, $Enc)
      return
    } catch [System.IO.IOException] {
      if ($i -eq 8) { throw }
      Start-Sleep -Milliseconds 250
    }
  }
}

function Copy-FileSafe([string]$Src, [string]$Dst) {
  for ($i = 1; $i -le 8; $i++) {
    try {
      Copy-Item -LiteralPath $Src -Destination $Dst -Force
      return
    } catch [System.IO.IOException] {
      if ($i -eq 8) { throw }
      Start-Sleep -Milliseconds 250
    }
  }
}

$webpItemsDir = Join-Path $webpSrc "items"
$webpWeaponsDir = Join-Path $webpSrc "weapons"
$webpCustDir = Join-Path $webpSrc "customers"
$webpUiDir = Join-Path $webpSrc "ui"
$webpBgDir = Join-Path $webpSrc "bg"
$webpCutinsDir = Join-Path $webpSrc "cutins"
$webpAvatarDir = Join-Path $webpSrc "avatar"
$webpVfxDir = Join-Path $webpSrc "vfx"
$hasWebp = (Test-Path $webpItemsDir) -and (Test-Path $webpWeaponsDir) -and (Test-Path $webpCustDir)
$hasWebpUi = Test-Path $webpUiDir
$hasWebpBg = Test-Path $webpBgDir
$hasWebpCutins = Test-Path $webpCutinsDir
$hasWebpAvatar = Test-Path $webpAvatarDir
$hasWebpVfx = Test-Path $webpVfxDir

function New-WebpMapJs([string]$ConstName, [string]$DirPath, [string]$RelPrefix, [string]$VersionTag = "") {
  $wFiles = Get-ChildItem -Path $DirPath -Filter "*.webp" | Sort-Object Name
  $q = if ($VersionTag) { ".webp?v=" + $VersionTag } else { ".webp" }
  if ($wFiles.Count -gt 200) {
    $keys = New-Object System.Collections.Generic.List[string]
    foreach ($wf in $wFiles) {
      $keys.Add('"' + [System.IO.Path]::GetFileNameWithoutExtension($wf.Name) + '"')
    }
    return "const " + $ConstName + ' = (function(){const p="' + $RelPrefix + '",q="' + $q + '",o={},k=[' + ($keys -join ",") + '];for(let i=0;i<k.length;i++)o[k[i]]=p+k[i]+q;return o;})();' + "`n"
  }
  $lines = New-Object System.Collections.Generic.List[string]
  foreach ($wf in $wFiles) {
    $key = [System.IO.Path]::GetFileNameWithoutExtension($wf.Name)
    $lines.Add('  "' + $key + '": "' + $RelPrefix + $key + $q + '"')
  }
  return "const " + $ConstName + " = {`n" + ($lines -join ",`n") + "`n};`n"
}

function Get-OfflineWeaponAllowSet([string]$SrcDir) {
  $allow = New-Object 'System.Collections.Generic.HashSet[string]'
  $itemsText = [System.IO.File]::ReadAllText((Join-Path $SrcDir "items.js"), [System.Text.Encoding]::UTF8)
  $earlyIds = New-Object 'System.Collections.Generic.List[string]'
  foreach ($m in [regex]::Matches($itemsText, 'id:\s*"([a-z0-9_]+)"[^}]+tier:\s*(\d+)')) {
    if ([int]$m.Groups[2].Value -le 1) {
      $earlyIds.Add($m.Groups[1].Value)
    }
  }
  for ($i = 0; $i -lt $earlyIds.Count; $i++) {
    for ($j = $i + 1; $j -lt $earlyIds.Count; $j++) {
      $a = $earlyIds[$i]; $b = $earlyIds[$j]
      $k = if ([string]::CompareOrdinal($a, $b) -lt 0) { "$a+$b" } else { "$b+$a" }
      [void]$allow.Add($k)
    }
  }
  $recipesText = [System.IO.File]::ReadAllText((Join-Path $SrcDir "recipes.js"), [System.Text.Encoding]::UTF8)
  foreach ($m in [regex]::Matches($recipesText, '"([a-z0-9_]+\+[a-z0-9_]+)"\s*:')) {
    [void]$allow.Add($m.Groups[1].Value)
  }
  return $allow
}

function New-EmbeddedWebpMapJs([string]$ConstName, [string]$DirPath, $AllowSet = $null) {
  $wFiles = Get-ChildItem -Path $DirPath -Filter "*.webp" | Sort-Object Name
  $lines = New-Object System.Collections.Generic.List[string]
  foreach ($wf in $wFiles) {
    $key = [System.IO.Path]::GetFileNameWithoutExtension($wf.Name)
    if ($null -ne $AllowSet -and -not $AllowSet.Contains($key)) { continue }
    $bytes = [System.IO.File]::ReadAllBytes($wf.FullName)
    $b64 = [System.Convert]::ToBase64String($bytes)
    $lines.Add('  "' + $key + '": "data:image/webp;base64,' + $b64 + '"')
  }
  return "const " + $ConstName + " = {`n" + ($lines -join ",`n") + "`n};`n"
}

function Get-OfflineBgAllowSet([string]$BgDir) {
  $allow = New-Object 'System.Collections.Generic.HashSet[string]'
  foreach ($wf in (Get-ChildItem -Path $BgDir -Filter "*.webp")) {
    $key = [System.IO.Path]::GetFileNameWithoutExtension($wf.Name)
    if ($key -notlike "*_anim") {
      [void]$allow.Add($key)
    }
  }
  return $allow
}

function Get-OfflineCustomerAllowSet([string]$CustDir) {
  $allow = New-Object 'System.Collections.Generic.HashSet[string]'
  foreach ($wf in (Get-ChildItem -Path $CustDir -Filter "*.webp")) {
    $key = [System.IO.Path]::GetFileNameWithoutExtension($wf.Name)
    # Keep single-file offline index.html <15MB: embed base + _defeat portraits; serve _duress/_winning externally in dist/
    if ($key -notlike "*_duress" -and $key -notlike "*_winning") {
      [void]$allow.Add($key)
    }
  }
  return $allow
}

function Get-OfflineUiAllowSet([string]$UiDir) {
  $allow = New-Object 'System.Collections.Generic.HashSet[string]'
  foreach ($wf in (Get-ChildItem -Path $UiDir -Filter "*.webp")) {
    $key = [System.IO.Path]::GetFileNameWithoutExtension($wf.Name)
    # Keep single-file offline index.html <15MB: embed base + _battered + wreckage; serve _scuffed/_thread/_obliterated externally in dist/
    if ($key -notmatch '^dummy_[a-z]+_(scuffed|thread|obliterated)$') {
      [void]$allow.Add($key)
    }
  }
  return $allow
}

function Get-OfflineAvatarAllowSet([string]$AvatarDir) {
  $allow = New-Object 'System.Collections.Generic.HashSet[string]'
  foreach ($wf in (Get-ChildItem -Path $AvatarDir -Filter "*.webp")) {
    $key = [System.IO.Path]::GetFileNameWithoutExtension($wf.Name)
    # Keep single-file offline index.html <15MB: embed 5 auras, 6 starter heroes (5 poses), and 11 base skins (_idle/_attack/_hit);
    # serve all 150 hero*trophy combos and skin _duress/_winning externally in dist/
    if ($key -like "aura_*" -or $key -match '^hero_0[1-6]_(idle|attack|hit|duress|winning)$' -or $key -match '^skin_[a-z]+_(idle|attack|hit)$') {
      [void]$allow.Add($key)
    }
  }
  return $allow
}

# Build root single-file offline index.html (WebP base64 diet; weapons capped to Flagship + T0-T1 & static BGs so offline HTML stays <15MB)
$embeddedWebpMaps = $null
if ($hasWebp) {
  $offlineWeaponAllow = Get-OfflineWeaponAllowSet $src
  $offlineCustAllow = Get-OfflineCustomerAllowSet $webpCustDir
  $embeddedWebpMaps = @{
    "hd_items.js"     = (New-EmbeddedWebpMapJs "HD_ITEM_ART"     $webpItemsDir)
    "hd_weapons.js"   = (New-EmbeddedWebpMapJs "HD_WEAPON_ART"   $webpWeaponsDir $offlineWeaponAllow)
    "hd_customers.js" = (New-EmbeddedWebpMapJs "HD_CUSTOMER_ART" $webpCustDir    $offlineCustAllow)
  }
  if ($hasWebpUi) {
    $offlineUiAllow = Get-OfflineUiAllowSet $webpUiDir
    $embeddedWebpMaps["hd_ui.js"] = (New-EmbeddedWebpMapJs "HD_UI_ART" $webpUiDir $offlineUiAllow)
  }
  if ($hasWebpBg) {
    $offlineBgAllow = Get-OfflineBgAllowSet $webpBgDir
    $embeddedWebpMaps["hd_bg.js"] = (New-EmbeddedWebpMapJs "HD_BG_ART" $webpBgDir $offlineBgAllow)
  }
  if ($hasWebpCutins) {
    $embeddedWebpMaps["__cutins__"] = (New-EmbeddedWebpMapJs "HD_CUTIN_ART" $webpCutinsDir)
  }
  if ($hasWebpAvatar) {
    $offlineAvatarAllow = Get-OfflineAvatarAllowSet $webpAvatarDir
    $embeddedWebpMaps["__avatar__"] = (New-EmbeddedWebpMapJs "HD_AVATAR_ART" $webpAvatarDir $offlineAvatarAllow)
  }
}

$jsParts = New-Object System.Collections.Generic.List[string]
if ($embeddedWebpMaps -and $embeddedWebpMaps.ContainsKey("__cutins__")) {
  $jsParts.Add("/* ===== hd_cutins.js (embedded WebP diet) ===== */`n" + $embeddedWebpMaps["__cutins__"])
}
if ($embeddedWebpMaps -and $embeddedWebpMaps.ContainsKey("__avatar__")) {
  $jsParts.Add("/* ===== hd_avatar.js (embedded WebP diet) ===== */`n" + $embeddedWebpMaps["__avatar__"])
}
$jsParts.Add("/* ===== hd_vfx.js (offline fallback empty map - keeps index.html <15MB) ===== */`nconst HD_VFX_ART = {};`n")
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

$outHtml = $template.Replace("/*__CSS__*/", $css).Replace("/*__BUILD_META__*/", $buildMetaJsOffline).Replace("/*__JS__*/", $bundleJs)
$outPath = Join-Path $root "index.html"
Write-TextSafe $outPath $outHtml $utf8NoBom

# Also sync clean static deploy bundle into dist/ for GitHub Pages / drag-and-drop hosting
$distDir = Join-Path $root "dist"
if (-not (Test-Path $distDir)) {
  New-Item -ItemType Directory -Path $distDir | Out-Null
}

$distInfo = ""
if ($hasWebp) {
  $webpMaps = @{
    "hd_items.js"     = (New-WebpMapJs "HD_ITEM_ART"     $webpItemsDir   "./assets/webp/items/"     $assetHash)
    "hd_weapons.js"   = (New-WebpMapJs "HD_WEAPON_ART"   $webpWeaponsDir "./assets/webp/weapons/"   $assetHash)
    "hd_customers.js" = (New-WebpMapJs "HD_CUSTOMER_ART" $webpCustDir    "./assets/webp/customers/" $assetHash)
  }
  if ($hasWebpUi) {
    $webpMaps["hd_ui.js"] = (New-WebpMapJs "HD_UI_ART" $webpUiDir "./assets/webp/ui/" $assetHash)
  }
  if ($hasWebpBg) {
    $webpMaps["hd_bg.js"] = (New-WebpMapJs "HD_BG_ART" $webpBgDir "./assets/webp/bg/" $assetHash)
  }
  if ($hasWebpCutins) {
    $webpMaps["__cutins__"] = (New-WebpMapJs "HD_CUTIN_ART" $webpCutinsDir "./assets/webp/cutins/" $assetHash)
  }
  if ($hasWebpAvatar) {
    $webpMaps["__avatar__"] = (New-WebpMapJs "HD_AVATAR_ART" $webpAvatarDir "./assets/webp/avatar/" $assetHash)
  }
  if ($hasWebpVfx) {
    $webpMaps["__vfx__"] = (New-WebpMapJs "HD_VFX_ART" $webpVfxDir "./assets/webp/vfx/" $assetHash)
  }

  $distJsParts = New-Object System.Collections.Generic.List[string]
  if ($webpMaps.ContainsKey("__cutins__")) {
    $distJsParts.Add("/* ===== hd_cutins.js (external WebP map) ===== */`n" + $webpMaps["__cutins__"])
  }
  if ($webpMaps.ContainsKey("__avatar__")) {
    $distJsParts.Add("/* ===== hd_avatar.js (external WebP map) ===== */`n" + $webpMaps["__avatar__"])
  }
  if ($webpMaps.ContainsKey("__vfx__")) {
    $distJsParts.Add("/* ===== hd_vfx.js (external WebP map) ===== */`n" + $webpMaps["__vfx__"])
  } else {
    $distJsParts.Add("/* ===== hd_vfx.js (empty fallback) ===== */`nconst HD_VFX_ART = {};`n")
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
  $distCssPath = Join-Path $distDir "styles.css"
  $distAppJsPath = Join-Path $distDir "app.js"
  Write-TextSafe $distCssPath $css $utf8NoBom
  Write-TextSafe $distAppJsPath ($buildMetaJsDist + "`n`n" + $distBundleJs) $utf8NoBom

  $distHtml = [regex]::Replace($template, '(?s)<style>\s*/\*__CSS__\*/\s*</style>', '<link rel="stylesheet" href="./styles.css?v=' + $buildVersion + '" />')
  $distHtml = [regex]::Replace($distHtml, '(?s)<script>\s*/\*__BUILD_META__\*/\s*/\*__JS__\*/\s*</script>', '<script src="./app.js?v=' + $buildVersion + '"></script>')
  if ($distHtml.Contains("/*__CSS__*/") -or $distHtml.Contains("/*__BUILD_META__*/") -or $distHtml.Contains("/*__JS__*/")) {
    throw "dist/index.html still contains unreplaced bundle placeholders!"
  }
  $distOutPath = Join-Path $distDir "index.html"
  Write-TextSafe $distOutPath $distHtml $utf8NoBom

  $distWebpDst = [System.IO.Path]::Combine($distDir, "assets", "webp")
  if (Test-Path $distWebpDst) {
    Remove-Item -Path $distWebpDst -Recurse -Force
  }
  New-Item -ItemType Directory -Path $distWebpDst -Force | Out-Null
  Copy-Item -Path (Join-Path $webpSrc "*") -Destination $distWebpDst -Recurse -Force

  $distVideoBgDst = [System.IO.Path]::Combine($distDir, "assets", "video", "bg")
  if (Test-Path $videoBgSrc) {
    if (-not (Test-Path $distVideoBgDst)) {
      New-Item -ItemType Directory -Path $distVideoBgDst -Force | Out-Null
    } else {
      Get-ChildItem -Path $distVideoBgDst -File | Where-Object { $_.Extension -in @(".mp4", ".webm") } | Remove-Item -Force
    }
    Get-ChildItem -Path $videoBgSrc -File | Where-Object { $_.Extension -in @(".mp4", ".webm") } | ForEach-Object {
      Copy-Item -Path $_.FullName -Destination (Join-Path $distVideoBgDst $_.Name) -Force
    }
  } elseif (Test-Path $distVideoBgDst) {
    Remove-Item -Path $distVideoBgDst -Recurse -Force
  }

  $distKb = [Math]::Round((Get-Item $distOutPath).Length / 1024, 1)
  $distCssKb = [Math]::Round((Get-Item $distCssPath).Length / 1024, 1)
  $distJsKb = [Math]::Round((Get-Item $distAppJsPath).Length / 1024, 1)
  $webpBytes = (Get-ChildItem -Path $distWebpDst -Recurse -File | Measure-Object -Property Length -Sum).Sum
  $webpKb = [Math]::Round($webpBytes / 1024, 1)
  $distInfo = " + dist/ WebP build (dist/index.html: $distKb KB, styles.css: $distCssKb KB, app.js: $distJsKb KB, webp assets: $webpKb KB)"
} else {
  Copy-Item -Path $outPath -Destination (Join-Path $distDir "index.html") -Force
  $distInfo = " + synced dist/ (single-file fallback)"
}
Write-TextSafe (Join-Path $distDir ".nojekyll") "" $utf8NoBom

# Stamp manifest.webmanifest & sw.js (replacing __BUILD_VERSION__ and __ASSET_HASH__)
$manifestSrc = Join-Path $root "manifest.webmanifest"
if (Test-Path $manifestSrc) {
  Copy-FileSafe $manifestSrc (Join-Path $distDir "manifest.webmanifest")
}
$swSrc = Join-Path $root "sw.js"
if (Test-Path $swSrc) {
  $swContent = [System.IO.File]::ReadAllText($swSrc, [System.Text.Encoding]::UTF8)
  $swStamped = $swContent.Replace("__BUILD_VERSION__", $buildVersion).Replace("__ASSET_HASH__", $assetHash)
  Write-TextSafe (Join-Path $distDir "sw.js") $swStamped $utf8NoBom
}

# Emit dist/version.json for forced PWA update polling
$versionJson = '{"version":"' + $buildVersion + '","schemaVersion":' + $schemaVersion + ',"minCompatSchema":' + $minCompatSchema + ',"assetHash":"' + $assetHash + '","breaking":false,"builtAt":"' + $builtAt + '"}'
Write-TextSafe (Join-Path $distDir "version.json") $versionJson $utf8NoBom

$iconsSrc = Join-Path $root "icons"
if (Test-Path $iconsSrc) {
  $iconsDst = Join-Path $distDir "icons"
  if (-not (Test-Path $iconsDst)) {
    New-Item -ItemType Directory -Path $iconsDst | Out-Null
  }
  Copy-Item -Path (Join-Path $iconsSrc "*") -Destination $iconsDst -Force
}

$audioSrc = [System.IO.Path]::Combine($root, "assets", "audio")
if (Test-Path $audioSrc) {
  $audioDst = [System.IO.Path]::Combine($distDir, "assets", "audio")
  if (-not (Test-Path $audioDst)) {
    New-Item -ItemType Directory -Path $audioDst | Out-Null
  } else {
    Get-ChildItem -Path $audioDst -File | Where-Object { $_.Extension -in @(".webm", ".m4a") } | Remove-Item -Force
  }
  Get-ChildItem -Path $audioSrc -File | Where-Object { $_.Extension -in @(".webm", ".m4a") } | ForEach-Object {
    Copy-Item -Path $_.FullName -Destination (Join-Path $audioDst $_.Name) -Force
  }
  $sfxSrc = Join-Path $audioSrc "sfx"
  $sfxDst = Join-Path $audioDst "sfx"
  if (Test-Path $sfxSrc) {
    if (-not (Test-Path $sfxDst)) {
      New-Item -ItemType Directory -Path $sfxDst | Out-Null
    } else {
      Get-ChildItem -Path $sfxDst -File | Where-Object { $_.Extension -in @(".webm", ".m4a") } | Remove-Item -Force
    }
    Get-ChildItem -Path $sfxSrc -File | Where-Object { $_.Extension -in @(".webm", ".m4a") } | ForEach-Object {
      Copy-Item -Path $_.FullName -Destination (Join-Path $sfxDst $_.Name) -Force
    }
  } elseif (Test-Path $sfxDst) {
    Remove-Item -Path $sfxDst -Recurse -Force
  }
}

$androidInfo = ""
if ($Android) {
  $androidDir = Join-Path $root "dist-android"
  if (Test-Path $androidDir) {
    Remove-Item -Path $androidDir -Recurse -Force
  }
  New-Item -ItemType Directory -Path $androidDir -Force | Out-Null
  foreach ($fName in @("index.html", "styles.css", "app.js", "manifest.webmanifest")) {
    $srcF = Join-Path $distDir $fName
    if (Test-Path $srcF) {
      Copy-FileSafe $srcF (Join-Path $androidDir $fName)
    }
  }
  $distIcons = Join-Path $distDir "icons"
  if (Test-Path $distIcons) {
    Copy-Item -Path $distIcons -Destination (Join-Path $androidDir "icons") -Recurse -Force
  }
  $andAssets = Join-Path $androidDir "assets"
  New-Item -ItemType Directory -Path $andAssets -Force | Out-Null
  $dWebp = [System.IO.Path]::Combine($distDir, "assets", "webp")
  if (Test-Path $dWebp) {
    Copy-Item -Path $dWebp -Destination (Join-Path $andAssets "webp") -Recurse -Force
  }
  $dVideo = [System.IO.Path]::Combine($distDir, "assets", "video")
  if (Test-Path $dVideo) {
    Copy-Item -Path $dVideo -Destination (Join-Path $andAssets "video") -Recurse -Force
  }
  $dAudio = [System.IO.Path]::Combine($distDir, "assets", "audio")
  if (Test-Path $dAudio) {
    $andAudio = Join-Path $andAssets "audio"
    New-Item -ItemType Directory -Path $andAudio -Force | Out-Null
    Get-ChildItem -Path $dAudio -File | Where-Object { $_.Extension -eq ".webm" } | ForEach-Object {
      Copy-FileSafe $_.FullName (Join-Path $andAudio $_.Name)
    }
    $dSfx = Join-Path $dAudio "sfx"
    if (Test-Path $dSfx) {
      $andSfx = Join-Path $andAudio "sfx"
      New-Item -ItemType Directory -Path $andSfx -Force | Out-Null
      Get-ChildItem -Path $dSfx -File | Where-Object { $_.Extension -eq ".webm" } | ForEach-Object {
        Copy-FileSafe $_.FullName (Join-Path $andSfx $_.Name)
      }
    }
  }
  $andBytes = (Get-ChildItem -Path $androidDir -Recurse -File | Measure-Object -Property Length -Sum).Sum
  $andMb = [Math]::Round($andBytes / 1048576, 1)
  $androidInfo = " + dist-android/ (lean .webm-only bundle: $andMb MB)"
}

$sizeKb = [Math]::Round((Get-Item $outPath).Length / 1024, 1)
Write-Output ("Built index.html cleanly! Version: " + $buildVersion + " | AssetHash: " + $assetHash + " | Size: " + $sizeKb + " KB (" + $jsOrder.Count + " JS modules bundled)" + $distInfo + $androidInfo)
