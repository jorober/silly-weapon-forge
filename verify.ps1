# Silly Weapon Forge v2 - Comprehensive Verification Suite (PowerShell 5.1)
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$src  = Join-Path $root "src"
$failures = New-Object System.Collections.Generic.List[string]

function Fail($msg) {
  $failures.Add($msg)
  Write-Output ("[FAIL] " + $msg)
}
function Pass($msg) {
  Write-Output ("[PASS] " + $msg)
}

$validChars = ".kwWsgdDbntTrmRoOyYGeEuiUpPvVlLfFcaz"
function Check-SpriteBlock($filePath, $objName, $expectedDim, $label) {
  $text = [System.IO.File]::ReadAllText($filePath, [System.Text.Encoding]::UTF8)
  # Match entries like:  key: [ ... ]  or  "key+key": [ ... ]
  $pattern = '(?s)(?:"([a-z0-9_+]+)"|([a-z0-9_]+))\s*:\s*\[([^\]]+)\]'
  $matches = [regex]::Matches($text, $pattern)
  $foundKeys = @()
  $dimErrs = 0
  $charErrs = 0

  foreach ($m in $matches) {
    $key = if ($m.Groups[1].Value) { $m.Groups[1].Value } else { $m.Groups[2].Value }
    $body = $m.Groups[3].Value
    $rows = [regex]::Matches($body, '"([^"]*)"') | ForEach-Object { $_.Groups[1].Value }
    if ($rows.Count -eq 0) { continue }
    $foundKeys += $key
    if ($rows.Count -ne $expectedDim) {
      Fail "$label '$key': expected $expectedDim rows, got $($rows.Count)"
      $dimErrs++
    }
    for ($r = 0; $r -lt $rows.Count; $r++) {
      $row = $rows[$r]
      if ($row.Length -ne $expectedDim) {
        Fail "$label '$key' row $r`: expected $expectedDim chars, got $($row.Length) ('$row')"
        $dimErrs++
      }
      for ($c = 0; $c -lt $row.Length; $c++) {
        $ch = $row[$c]
        if ($validChars.IndexOf($ch) -lt 0) {
          Fail "$label '$key' row $r col $c`: invalid PAL char '$ch'"
          $charErrs++
        }
      }
    }
  }
  return @{ Keys = $foundKeys; DimErrs = $dimErrs; CharErrs = $charErrs }
}

# 1. ITEMS
$itemsText = [System.IO.File]::ReadAllText((Join-Path $src "items.js"), [System.Text.Encoding]::UTF8)
$itemMatches = [regex]::Matches($itemsText, 'id:\s*"([a-z0-9_]+)"[^}]*?tier:\s*(\d+)[^}]*?cost:\s*(\d+)')
$itemIds = @()
$tierCounts = @{ 1=0; 2=0; 3=0; 4=0; 5=0 }
$starterCount = 0
foreach ($m in $itemMatches) {
  $id = $m.Groups[1].Value
  $t = [int]$m.Groups[2].Value
  $cost = [int]$m.Groups[3].Value
  $itemIds += $id
  if ($tierCounts.ContainsKey($t)) { $tierCounts[$t]++ }
  if ($cost -eq 0) { $starterCount++ }
}
$uniqueIds = $itemIds | Sort-Object -Unique
if ($uniqueIds.Count -eq 100 -and $itemIds.Count -eq 100) { Pass "ITEMS: 100 unique items" } else { Fail "ITEMS: expected 100 unique, got $($uniqueIds.Count) (total $($itemIds.Count))" }
foreach ($t in 1..5) {
  if ($tierCounts[$t] -eq 20) { Pass "Tier $t count: 20" } else { Fail "Tier $t count: expected 20, got $($tierCounts[$t])" }
}
if ($starterCount -eq 8) { Pass "Starters with cost 0: 8" } else { Fail "Starters with cost 0: expected 8, got $starterCount" }
if ($itemsText -match 'tier:\s*1,\s*name:\s*"Junk Drawer",\s*craftFee:\s*0') { Pass "Anti-softlock: Tier 1 craftFee is 0" } else { Fail "Tier 1 craftFee is NOT 0 or format unexpected" }

$v1Ids = @("bat","pen","cushion","nunchucks","hairbobble","rocks","ducttape","banana","chicken","toaster","glue","duster","pan","bubblegum","plunger","hotsauce","magnet","leafblower","discoball","firework")
$missingV1 = $v1Ids | Where-Object { $uniqueIds -notcontains $_ }
if ($missingV1.Count -eq 0) { Pass "All 20 original v1 item IDs preserved" } else { Fail "Missing v1 IDs: $($missingV1 -join ',')" }

# 2. ITEM SPRITES & CUSTOMER SPRITES
$s1Text = [System.IO.File]::ReadAllText((Join-Path $src "sprites_items_1.js"), [System.Text.Encoding]::UTF8)
$splitIdx = $s1Text.IndexOf("CUSTOMER_SPRITES")
if ($splitIdx -lt 0) { Fail "CUSTOMER_SPRITES block missing in sprites_items_1.js" }
$tmpItems1 = [System.IO.Path]::GetTempFileName()
$tmpCusts  = [System.IO.Path]::GetTempFileName()
[System.IO.File]::WriteAllText($tmpItems1, $s1Text.Substring(0, $splitIdx))
[System.IO.File]::WriteAllText($tmpCusts,  $s1Text.Substring($splitIdx))

$resI1 = Check-SpriteBlock $tmpItems1 "ITEM_SPRITES_1" 16 "ItemSprite1"
$resC  = Check-SpriteBlock $tmpCusts  "CUSTOMER_SPRITES" 16 "CustomerSprite"
Remove-Item $tmpItems1, $tmpCusts -Force

$resI2 = Check-SpriteBlock (Join-Path $src "sprites_items_2.js") "ITEM_SPRITES_2" 16 "ItemSprite2"

$allSpriteIds = ($resI1.Keys + $resI2.Keys) | Sort-Object -Unique
$missingItemSprites = $uniqueIds | Where-Object { $allSpriteIds -notcontains $_ }
if ($missingItemSprites.Count -eq 0 -and $resI1.DimErrs -eq 0 -and $resI2.DimErrs -eq 0 -and $resI1.CharErrs -eq 0 -and $resI2.CharErrs -eq 0) {
  Pass "ITEM_SPRITES: all 100 valid 16x16 sprites ($($allSpriteIds.Count) unique)"
} else {
  Fail "ITEM_SPRITES issues - missing: $($missingItemSprites -join ',')"
}

# 3. CUSTOMERS
$custText = [System.IO.File]::ReadAllText((Join-Path $src "customers.js"), [System.Text.Encoding]::UTF8)
$custIds = [regex]::Matches($custText, 'id:\s*"([a-z0-9_]+)"\s*,\s*name:') | ForEach-Object { $_.Groups[1].Value }
$missingCustSprites = $custIds | Where-Object { $resC.Keys -notcontains $_ }
if ($custIds.Count -eq 10 -and $missingCustSprites.Count -eq 0 -and $resC.DimErrs -eq 0 -and $resC.CharErrs -eq 0) {
  Pass "CUSTOMERS: 10 customers & 10 valid 16x16 portraits"
} else {
  Fail "CUSTOMERS issues - count: $($custIds.Count), missing sprites: $($missingCustSprites -join ',')"
}

# 4. BESPOKE 24x24 STAR WEAPON SPRITES
$resW = Check-SpriteBlock (Join-Path $src "sprites_weapons.js") "STAR_WEAPON_SPRITES" 24 "WeaponSprite"
$coreKeys = @("bat+pen","cushion+nunchucks","hairbobble+rocks")
$badWKeys = @()
foreach ($wk in $resW.Keys) {
  $parts = $wk.Split("+")
  if ($parts.Count -ne 2 -or $uniqueIds -notcontains $parts[0] -or $uniqueIds -notcontains $parts[1]) {
    $badWKeys += $wk
  }
}
$missingCoreW = $coreKeys | Where-Object { $resW.Keys -notcontains $_ }
if ($resW.Keys.Count -ge 60 -and $badWKeys.Count -eq 0 -and $missingCoreW.Count -eq 0 -and $resW.DimErrs -eq 0 -and $resW.CharErrs -eq 0) {
  Pass "STAR_WEAPON_SPRITES: $($resW.Keys.Count) valid 24x24 fused sprites (includes core 3!)"
} else {
  Fail "STAR_WEAPON_SPRITES issues - count: $($resW.Keys.Count), badKeys: $($badWKeys -join ','), missingCore: $($missingCoreW -join ',')"
}

# 5. STAR RECIPES
$recText = [System.IO.File]::ReadAllText((Join-Path $src "recipes.js"), [System.Text.Encoding]::UTF8)
$recKeys = @()
$pairFnMatches = [regex]::Matches($recText, 'pairKey\("([^"]+)",\s*"([^"]+)"\)')
foreach ($m in $pairFnMatches) {
  $arr = @($m.Groups[1].Value, $m.Groups[2].Value) | Sort-Object
  $recKeys += ($arr -join "+")
}
$quotedKeyMatches = [regex]::Matches($recText, '"([a-z0-9_]+\+[a-z0-9_]+)"\s*:\s*\{')
foreach ($m in $quotedKeyMatches) {
  $recKeys += $m.Groups[1].Value
}
$uniqueRecKeys = $recKeys | Sort-Object -Unique
$badRecKeys = @()
foreach ($rk in $uniqueRecKeys) {
  $parts = $rk.Split("+")
  if ($parts.Count -ne 2 -or $uniqueIds -notcontains $parts[0] -or $uniqueIds -notcontains $parts[1]) {
    $badRecKeys += $rk
  }
}
$missingCoreR = $coreKeys | Where-Object { $uniqueRecKeys -notcontains $_ }
if ($uniqueRecKeys.Count -ge 80 -and $badRecKeys.Count -eq 0 -and $missingCoreR.Count -eq 0) {
  Pass "STAR_RECIPES: $($uniqueRecKeys.Count) valid unique Star Recipes (includes core 3!)"
} else {
  Fail "STAR_RECIPES issues - count: $($uniqueRecKeys.Count), bad: $($badRecKeys -join ','), missingCore: $($missingCoreR -join ',')"
}

# Check how many bespoke weapon sprites match Star Recipes
$unmatchedW = $resW.Keys | Where-Object { $uniqueRecKeys -notcontains $_ }
if ($unmatchedW.Count -eq 0) { Pass "100% of bespoke 24x24 sprites map to a Star Recipe" } else { Fail "Bespoke sprites missing from STAR_RECIPES: $($unmatchedW -join ',')" }

# 4b. HD CARTOON WEAPON ART (src/hd_weapons.js)
$hdPath = Join-Path $src "hd_weapons.js"
if (Test-Path -LiteralPath $hdPath) {
  $hdRx = New-Object System.Text.RegularExpressions.Regex '^\s*"([a-z0-9_]+\+[a-z0-9_]+)"\s*:\s*"data:image/png;base64,[A-Za-z0-9+/=]+"'
  $hdKeys = New-Object System.Collections.Generic.List[string]
  $hdKeySet = New-Object 'System.Collections.Generic.HashSet[string]'
  $badHdKeys = New-Object System.Collections.Generic.List[string]
  $dupeHdKeys = New-Object System.Collections.Generic.List[string]
  foreach ($line in [System.IO.File]::ReadLines($hdPath, [System.Text.Encoding]::UTF8)) {
    $hm = $hdRx.Match($line)
    if (-not $hm.Success) { continue }
    $hk = $hm.Groups[1].Value
    $hdKeys.Add($hk)
    if (-not $hdKeySet.Add($hk)) { $dupeHdKeys.Add($hk) }
    $parts = $hk.Split("+")
    if ($parts.Count -ne 2 -or $uniqueIds -notcontains $parts[0] -or $uniqueIds -notcontains $parts[1] -or [string]::CompareOrdinal($parts[0], $parts[1]) -ge 0) {
      $badHdKeys.Add($hk)
    }
  }
  $missingStarHd = @($uniqueRecKeys | Where-Object { -not $hdKeySet.Contains($_) })
  if ($hdKeySet.Count -ge 1 -and $badHdKeys.Count -eq 0 -and $dupeHdKeys.Count -eq 0 -and $missingStarHd.Count -eq 0) {
    $bonusCount = $hdKeySet.Count - $uniqueRecKeys.Count
    Pass "HD_WEAPON_ART: $($hdKeySet.Count) valid HD weapon PNGs ($($uniqueRecKeys.Count)/$($uniqueRecKeys.Count) Star Recipes + $bonusCount bonus combos)"
  } else {
    Fail "HD_WEAPON_ART issues - count: $($hdKeySet.Count), badKeys: $($badHdKeys -join ','), dupes: $($dupeHdKeys -join ','), missingStars: $($missingStarHd -join ',')"
  }
} else {
  Fail "src/hd_weapons.js does not exist!"
}

# 4c. HD CARTOON BASE ITEM ART (src/hd_items.js)
$hdItemPath = Join-Path $src "hd_items.js"
if (Test-Path -LiteralPath $hdItemPath) {
  $hdItemText = [System.IO.File]::ReadAllText($hdItemPath, [System.Text.Encoding]::UTF8)
  $hdItemMatches = [regex]::Matches($hdItemText, '"([a-z0-9_]+)"\s*:\s*"(data:image/png;base64,[A-Za-z0-9+/=]+)"')
  $hdItemKeys = @()
  $badItemKeys = @()
  foreach ($hm in $hdItemMatches) {
    $ik = $hm.Groups[1].Value
    $hdItemKeys += $ik
    if ($uniqueIds -notcontains $ik) { $badItemKeys += $ik }
  }
  $uniqueHdItemKeys = $hdItemKeys | Sort-Object -Unique
  if ($uniqueHdItemKeys.Count -ge 1 -and $badItemKeys.Count -eq 0 -and $uniqueHdItemKeys.Count -eq $hdItemKeys.Count) {
    Pass "HD_ITEM_ART: $($uniqueHdItemKeys.Count) / 100 valid HD Cartoon base item PNGs mapped to ITEMS"
  } else {
    Fail "HD_ITEM_ART issues - count: $($uniqueHdItemKeys.Count), badKeys: $($badItemKeys -join ',')"
  }
} else {
  Fail "src/hd_items.js does not exist!"
}

# 4d. HD CARTOON CUSTOMER PORTRAITS (src/hd_customers.js - 10 main + 10 defeat)
$hdCustPath = Join-Path $src "hd_customers.js"
if (Test-Path -LiteralPath $hdCustPath) {
  $hdCustText = [System.IO.File]::ReadAllText($hdCustPath, [System.Text.Encoding]::UTF8)
  $hdCustMatches = [regex]::Matches($hdCustText, '"([a-z0-9_]+)"\s*:\s*"(data:image/png;base64,[A-Za-z0-9+/=]+)"')
  $allowedCustKeys = @()
  foreach ($cid in $custIds) {
    $allowedCustKeys += $cid
    $allowedCustKeys += ($cid + "_defeat")
  }
  $hdCustKeys = @()
  $badCustKeys = @()
  foreach ($hm in $hdCustMatches) {
    $ck = $hm.Groups[1].Value
    $hdCustKeys += $ck
    if ($allowedCustKeys -notcontains $ck) { $badCustKeys += $ck }
  }
  $uniqueHdCustKeys = $hdCustKeys | Sort-Object -Unique
  $missingHdCust = $allowedCustKeys | Where-Object { $uniqueHdCustKeys -notcontains $_ }
  if ($uniqueHdCustKeys.Count -eq 20 -and $badCustKeys.Count -eq 0 -and $missingHdCust.Count -eq 0) {
    Pass "HD_CUSTOMER_ART: $($uniqueHdCustKeys.Count) / 20 valid HD Chibi customer portraits (10 main + 10 defeat)"
  } else {
    Fail "HD_CUSTOMER_ART issues - count: $($uniqueHdCustKeys.Count), badKeys: $($badCustKeys -join ','), missing: $($missingHdCust -join ',')"
  }
} else {
  Fail "src/hd_customers.js does not exist!"
}

# 6. MUTATIONS
$mutText = [System.IO.File]::ReadAllText((Join-Path $src "mutations.js"), [System.Text.Encoding]::UTF8)
$mutCosts = [regex]::Matches($mutText, 'craftCost:\s*(\d+)') | ForEach-Object { [int]$_.Groups[1].Value }
$ascending = $true
for ($i = 1; $i -lt $mutCosts.Count; $i++) { if ($mutCosts[$i] -le $mutCosts[$i-1]) { $ascending = $false } }
if ($mutCosts.Count -eq 8 -and $ascending) { Pass "MUTATIONS: 8 mutations with ascending craftCost ($($mutCosts -join ' < '))" } else { Fail "MUTATIONS issues - count: $($mutCosts.Count), costs: $($mutCosts -join ',')" }

# 6b. BATTLE SYSTEM (5 Plain-English Types & Progressive Rack Slot Costs)
$battlePath = Join-Path $src "battle.js"
if (Test-Path -LiteralPath $battlePath) {
  $battleText = [System.IO.File]::ReadAllText($battlePath, [System.Text.Encoding]::UTF8)
  $reqTypes = @("WATER", "FIRE", "SILLY", "HEAVY", "ELECTRIC")
  $missingTypes = $reqTypes | Where-Object { $battleText -notmatch ('\b' + $_ + ':\s*\{') }
  $slotMatch = [regex]::Match($battleText, 'RACK_SLOT_COSTS\s*=\s*\[([^\]]+)\]')
  $slotCosts = if ($slotMatch.Success) { $slotMatch.Groups[1].Value.Split(",") | ForEach-Object { [int]$_.Trim() } } else { @() }
  $slotAsc = ($slotCosts.Count -eq 5)
  for ($i = 1; $i -lt $slotCosts.Count; $i++) { if ($slotCosts[$i] -le $slotCosts[$i-1]) { $slotAsc = $false } }
  if ($missingTypes.Count -eq 0 -and $slotAsc) {
    Pass "BATTLE: 5 plain-English types & ascending slot costs ($($slotCosts -join ' < '))"
  } else {
    Fail "BATTLE issues - missingTypes: $($missingTypes -join ','), slotCosts: $($slotCosts -join ',')"
  }
} else {
  Fail "src/battle.js does not exist!"
}

# 7. DOM REFERENCE CHECK (static template.html + dynamically rendered IDs in game.js & battle.js)
$tplText = [System.IO.File]::ReadAllText((Join-Path $src "template.html"), [System.Text.Encoding]::UTF8)
$gameText = [System.IO.File]::ReadAllText((Join-Path $src "game.js"), [System.Text.Encoding]::UTF8)
$arenaText = [System.IO.File]::ReadAllText((Join-Path $src "arena.js"), [System.Text.Encoding]::UTF8)
$battleDomText = if (Test-Path -LiteralPath $battlePath) { [System.IO.File]::ReadAllText($battlePath, [System.Text.Encoding]::UTF8) } else { "" }
$domIds = [regex]::Matches($tplText + "`n" + $gameText + "`n" + $battleDomText, 'id="([^"]+)"') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique
$refs = [regex]::Matches($gameText + "`n" + $arenaText + "`n" + $battleDomText, 'getElementById\("([^"]+)"\)') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique
$missingDom = $refs | Where-Object { $domIds -notcontains $_ }
if ($missingDom.Count -eq 0) { Pass "DOM CHECK: all $($refs.Count) getElementById refs exist (template.html + dynamic game.js + battle.js)" } else { Fail "DOM CHECK missing IDs: $($missingDom -join ',')" }

# 8. SINGLE-FILE BUNDLE CHECK
$outPath = Join-Path $root "index.html"
if (-not (Test-Path $outPath)) {
  Fail "index.html does not exist!"
} else {
  $html = [System.IO.File]::ReadAllText($outPath, [System.Text.Encoding]::UTF8)
  $kb = [Math]::Round((Get-Item $outPath).Length / 1024, 1)
  if ($kb -gt 150) { Pass "Bundle size OK: $kb KB" } else { Fail "Bundle surprisingly small: $kb KB" }
  if ($html -notmatch '/\*__CSS__\*/' -and $html -notmatch '/\*__JS__\*/') { Pass "No leftover build placeholders" } else { Fail "Leftover build placeholders in index.html!" }
  if ($html -notmatch '<script[^>]+src=' -and $html -notmatch '<link[^>]+href="http' -and $html -notmatch '<img[^>]+src="http') { Pass "Zero external HTTP/CDN dependencies (100% offline!)" } else { Fail "External reference detected in index.html!" }
  if ($html -notmatch 'data:audio/') { Pass "Zero inlined data:audio/ blobs in index.html" } else { Fail "Inlined data:audio/ blob detected in index.html!" }
}

# 8b. MUSIC ENGINE & EXTERNAL AUDIO ASSETS CHECK
$musicPath = Join-Path $src "music.js"
$buildText = [System.IO.File]::ReadAllText((Join-Path $root "build.ps1"), [System.Text.Encoding]::UTF8)
if ((Test-Path -LiteralPath $musicPath) -and ($buildText -match '"music\.js"')) {
  $musicText = [System.IO.File]::ReadAllText($musicPath, [System.Text.Encoding]::UTF8)
  $manifestMatch = [regex]::Match($musicText, '(?s)const\s+MANIFEST\s*=\s*\{(.*?)\n\s*\};')
  if ($manifestMatch.Success) {
    $manifestClean = [regex]::Replace($manifestMatch.Groups[1].Value, '//[^\r\n]*', '')
    $trackIds = [regex]::Matches($manifestClean, '"([a-z0-9_]+)"') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique
    $missingAudio = @()
    foreach ($tid in $trackIds) {
      foreach ($ext in @(".webm", ".m4a")) {
        $srcFile = Join-Path $root ("assets\audio\" + $tid + $ext)
        $dstFile = Join-Path $root ("dist\assets\audio\" + $tid + $ext)
        if (-not (Test-Path -LiteralPath $srcFile) -or (Get-Item $srcFile).Length -le 0) {
          $missingAudio += ("assets/audio/" + $tid + $ext)
        }
        if (-not (Test-Path -LiteralPath $dstFile) -or (Get-Item $dstFile).Length -le 0) {
          $missingAudio += ("dist/assets/audio/" + $tid + $ext)
        }
      }
    }
    if ($trackIds.Count -ge 1 -and $missingAudio.Count -eq 0) {
      Pass "MUSIC: $($trackIds.Count) manifest tracks present (.webm + .m4a) in assets/audio & dist/assets/audio"
    } else {
      Fail "MUSIC missing/empty audio files: $($missingAudio -join ', ')"
    }
  } else {
    Fail "MUSIC: Could not parse MANIFEST block in src/music.js"
  }
} else {
  Fail "MUSIC: src/music.js missing or not listed in build.ps1"
}

# 9. FAST BRACE/PAREN BALANCE CHECK ON ALL JS FILES
$jsFiles = Get-ChildItem (Join-Path $src "*.js")
foreach ($f in $jsFiles) {
  $code = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
  $clean = [regex]::Replace($code, '//[^\r\n]*|/\*[\s\S]*?\*/|"(?:\\.|[^"\\]+)*"|''(?:\\.|[^''\\]+)*''', '')
  $b1 = [regex]::Matches($clean, '\{').Count
  $b2 = [regex]::Matches($clean, '\}').Count
  $p1 = [regex]::Matches($clean, '\(').Count
  $p2 = [regex]::Matches($clean, '\)').Count
  $k1 = [regex]::Matches($clean, '\[').Count
  $k2 = [regex]::Matches($clean, '\]').Count
  if ($b1 -ne $b2 -or $p1 -ne $p2 -or $k1 -ne $k2) {
    Fail "Unbalanced delimiters in $($f.Name): {}$b1/$b2 ()$p1/$p2 []$k1/$k2"
  }
}
Pass "Delimiter balance check ran across $($jsFiles.Count) JS modules"

Write-Output ""
if ($failures.Count -eq 0) {
  Write-Output "ALL VERIFICATION CHECKS PASSED!"
  exit 0
} else {
  Write-Output ("VERIFICATION FAILED WITH " + $failures.Count + " ISSUE(S)!")
  exit 1
}
