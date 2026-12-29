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
if ($uniqueIds.Count -ge 110 -and $itemIds.Count -eq $uniqueIds.Count) { Pass "ITEMS: $($uniqueIds.Count) unique items" } else { Fail "ITEMS: expected >= 110 unique with no dupes, got $($uniqueIds.Count) (total $($itemIds.Count))" }
foreach ($t in 1..5) {
  if ($tierCounts[$t] -ge 20) { Pass "Tier $t count: $($tierCounts[$t])" } else { Fail "Tier $t count: expected >= 20, got $($tierCounts[$t])" }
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
  Pass "ITEM_SPRITES: all $($uniqueIds.Count) valid 16x16 sprites ($($allSpriteIds.Count) unique)"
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

# 5. STAR RECIPES (scoped strictly to STAR_RECIPES block so 5C tables do not break 90/90 HD art gate)
$recText = [System.IO.File]::ReadAllText((Join-Path $src "recipes.js"), [System.Text.Encoding]::UTF8)
$starBlockMatch = [regex]::Match($recText, '(?s)const\s+STAR_RECIPES\s*=\s*\{(.*?)\n\};')
$starBlock = if ($starBlockMatch.Success) { $starBlockMatch.Groups[1].Value } else { "" }
$recKeys = @()
$pairFnMatches = [regex]::Matches($starBlock, 'pairKey\("([^"]+)",\s*"([^"]+)"\)')
foreach ($m in $pairFnMatches) {
  $arr = @($m.Groups[1].Value, $m.Groups[2].Value) | Sort-Object
  $recKeys += ($arr -join "+")
}
$quotedKeyMatches = [regex]::Matches($starBlock, '"([a-z0-9_]+\+[a-z0-9_]+)"\s*:\s*\{')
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

# 5b. PHASE 5C: ANTI_RECIPES, EASTER_EGG_RECIPES, fuseWeapons & MAX_FUSION_GEN
$antiBlockMatch = [regex]::Match($recText, '(?s)const\s+ANTI_RECIPES\s*=\s*\{(.*?)\n\};')
$antiKeys = if ($antiBlockMatch.Success) { [regex]::Matches($antiBlockMatch.Groups[1].Value, '"([a-z0-9_]+\+[a-z0-9_]+)"\s*:\s*\{') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique } else { @() }
$badAnti = @($antiKeys | Where-Object { $p = $_.Split("+"); $p.Count -ne 2 -or $uniqueIds -notcontains $p[0] -or $uniqueIds -notcontains $p[1] -or $uniqueRecKeys -contains $_ })
if ($antiKeys.Count -ge 12 -and $badAnti.Count -eq 0) {
  Pass "ANTI_RECIPES: $($antiKeys.Count) valid blunder combos (zero overlap with STAR_RECIPES)"
} else {
  Fail "ANTI_RECIPES issues - count: $($antiKeys.Count), bad/overlap: $($badAnti -join ',')"
}

$eggBlockMatch = [regex]::Match($recText, '(?s)const\s+EASTER_EGG_RECIPES\s*=\s*\{(.*?)\n\};')
$eggKeys = if ($eggBlockMatch.Success) { [regex]::Matches($eggBlockMatch.Groups[1].Value, '"([a-z0-9_]+\+[a-z0-9_]+)"\s*:\s*\{') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique } else { @() }
$badEgg = @($eggKeys | Where-Object { $p = $_.Split("+"); $p.Count -ne 2 -or $uniqueIds -notcontains $p[0] -or $uniqueIds -notcontains $p[1] -or $uniqueRecKeys -contains $_ -or $antiKeys -contains $_ })
if ($eggKeys.Count -ge 10 -and $badEgg.Count -eq 0) {
  Pass "EASTER_EGG_RECIPES: $($eggKeys.Count) valid secret combos (zero overlap)"
} else {
  Fail "EASTER_EGG_RECIPES issues - count: $($eggKeys.Count), bad/overlap: $($badEgg -join ',')"
}

if (($recText -match 'MAX_FUSION_GEN\s*=\s*2') -and ($recText -match 'function\s+fuseWeapons')) {
  Pass "WEAPON FUSION: MAX_FUSION_GEN=2 & fuseWeapons() present"
} else {
  Fail "WEAPON FUSION missing MAX_FUSION_GEN or fuseWeapons()"
}

# 5b2. BESPOKE COMBINATION HUMOR (src/combo_descs.js)
$comboDescPath = Join-Path $src "combo_descs.js"
$buildTextForCD = [System.IO.File]::ReadAllText((Join-Path $root "build.ps1"), [System.Text.Encoding]::UTF8)
if ((Test-Path -LiteralPath $comboDescPath) -and ($buildTextForCD -match '"combo_descs\.js"')) {
  $cdText = [System.IO.File]::ReadAllText($comboDescPath, [System.Text.Encoding]::UTF8)
  $cdRx = New-Object System.Text.RegularExpressions.Regex '^\s*"([a-z0-9_]+\+[a-z0-9_]+)"\s*:\s*"((?:\\.|[^"\\])+)"'
  $cdKeys = New-Object System.Collections.Generic.List[string]
  $cdKeySet = New-Object 'System.Collections.Generic.HashSet[string]'
  $badCdKeys = New-Object System.Collections.Generic.List[string]
  $dupeCdKeys = New-Object System.Collections.Generic.List[string]
  $overlapCdKeys = New-Object System.Collections.Generic.List[string]
  foreach ($line in [System.IO.File]::ReadLines($comboDescPath, [System.Text.Encoding]::UTF8)) {
    $cm = $cdRx.Match($line)
    if (-not $cm.Success) { continue }
    $ck = $cm.Groups[1].Value
    $cdKeys.Add($ck)
    if (-not $cdKeySet.Add($ck)) { $dupeCdKeys.Add($ck) }
    $parts = $ck.Split("+")
    if ($parts.Count -ne 2 -or $uniqueIds -notcontains $parts[0] -or $uniqueIds -notcontains $parts[1] -or [string]::CompareOrdinal($parts[0], $parts[1]) -ge 0) {
      $badCdKeys.Add($ck)
    }
    if ($uniqueRecKeys -contains $ck -or $antiKeys -contains $ck -or $eggKeys -contains $ck) {
      $overlapCdKeys.Add($ck)
    }
  }
  if ($cdKeySet.Count -ge 1 -and $badCdKeys.Count -eq 0 -and $dupeCdKeys.Count -eq 0 -and $overlapCdKeys.Count -eq 0) {
    Pass "COMBO_DESCS: $($cdKeySet.Count) valid bespoke combo descriptions (zero dupes, zero overlap)"
  } else {
    Fail "COMBO_DESCS issues - count: $($cdKeySet.Count), badKeys: $($badCdKeys -join ','), dupes: $($dupeCdKeys -join ','), overlap: $($overlapCdKeys -join ',')"
  }
} else {
  Fail "src/combo_descs.js missing or not listed in build.ps1!"
}

# 5c. TARGET DUMMIES (REQ-DUMMY-01)
$arenaText = [System.IO.File]::ReadAllText((Join-Path $src "arena.js"), [System.Text.Encoding]::UTF8)
$dummyBlockMatch = [regex]::Match($arenaText, '(?s)const\s+TARGET_DUMMIES\s*=\s*\[(.*?)\];')
$dummyIds = if ($dummyBlockMatch.Success) { [regex]::Matches($dummyBlockMatch.Groups[1].Value, 'id:\s*"([a-z0-9_]+)"') | ForEach-Object { $_.Groups[1].Value } } else { @() }
if ($dummyIds.Count -eq 6) {
  Pass "TARGET_DUMMIES: 6 typed purchasable dummies ($($dummyIds -join ', '))"
} else {
  Fail "TARGET_DUMMIES expected 6, got $($dummyIds.Count)"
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
  if ($uniqueHdItemKeys.Count -ge 100 -and $badItemKeys.Count -eq 0 -and $uniqueHdItemKeys.Count -eq $hdItemKeys.Count) {
    Pass "HD_ITEM_ART: $($uniqueHdItemKeys.Count) / $($uniqueIds.Count) valid HD Cartoon base item PNGs mapped to ITEMS"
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
$mutCharges = [regex]::Matches($mutText, 'maxCharges:\s*(\d+)').Count
$mutAbilities = [regex]::Matches($mutText, 'abilityName:\s*"[^"]+"').Count
$ascending = $true
for ($i = 1; $i -lt $mutCosts.Count; $i++) { if ($mutCosts[$i] -le $mutCosts[$i-1]) { $ascending = $false } }
if ($mutCosts.Count -eq 8 -and $ascending -and $mutCharges -eq 8 -and $mutAbilities -eq 8) { Pass "MUTATIONS: 8 mutations with ascending craftCost, maxCharges & abilityName ($($mutCosts -join ' < '))" } else { Fail "MUTATIONS issues - count: $($mutCosts.Count), charges: $mutCharges, abilities: $mutAbilities, costs: $($mutCosts -join ',')" }

# 6b. PHYSICS TYPE SYSTEM & BATTLE SYSTEM (6 Real-World Physics Types + Progressive Rack Slot Costs)
$typesPath = Join-Path $src "types.js"
if (Test-Path -LiteralPath $typesPath) {
  $typesText = [System.IO.File]::ReadAllText($typesPath, [System.Text.Encoding]::UTF8)
  $reqTypes = @("WATER", "FIRE", "ELECTRIC", "METAL", "WOOD", "NEUTRAL")
  $missingTypes = $reqTypes | Where-Object { $typesText -notmatch ('\b' + $_ + ':\s*\{') }
  if ($missingTypes.Count -eq 0) {
    Pass "TYPES: all 6 real-world physics types present in src/types.js"
  } else {
    Fail "TYPES missing in src/types.js: $($missingTypes -join ',')"
  }
} else {
  Fail "src/types.js does not exist!"
}

$physMetaCount = [regex]::Matches($itemsText, 'physicsType:\s*"(WATER|FIRE|ELECTRIC|METAL|WOOD|NEUTRAL)"[^\r\n]*precision:\s*(\d+)[^\r\n]*speed:\s*(\d+)').Count
if ($physMetaCount -eq $uniqueIds.Count) {
  Pass "ITEMS metadata: all $($uniqueIds.Count) items have physicsType, precision & speed"
} else {
  Fail "ITEMS metadata: expected $($uniqueIds.Count) items with physicsType/precision/speed, got $physMetaCount"
}

$battlePath = Join-Path $src "battle.js"
if (Test-Path -LiteralPath $battlePath) {
  $battleText = [System.IO.File]::ReadAllText($battlePath, [System.Text.Encoding]::UTF8)
  $slotMatch = [regex]::Match($battleText, 'RACK_SLOT_COSTS\s*=\s*\[([^\]]+)\]')
  $slotCosts = if ($slotMatch.Success) { $slotMatch.Groups[1].Value.Split(",") | ForEach-Object { [int]$_.Trim() } } else { @() }
  $slotAsc = ($slotCosts.Count -eq 5)
  for ($i = 1; $i -lt $slotCosts.Count; $i++) { if ($slotCosts[$i] -le $slotCosts[$i-1]) { $slotAsc = $false } }
  if ($slotAsc -and ($battleText -match 'computeCritWindow') -and ($battleText -match 'isActive:') -and ($battleText -match 'TIER_GATE_BOSSES') -and ($battleText -match 'triggerMutation') -and ($battleText -match 'triggerQte')) {
    Pass "BATTLE: ATB/QTE, finite mutations, gate bosses, precision crit window & ascending slot costs ($($slotCosts -join ' < '))"
  } else {
    Fail "BATTLE issues - slotAsc: $slotAsc, slotCosts: $($slotCosts -join ',')"
  }
} else {
  Fail "src/battle.js does not exist!"
}

# 6c. PERSONAS & HYBRID AVATAR RENDERER (Milestone 5D)
$personasPath = Join-Path $src "personas.js"
$buildTextForP = [System.IO.File]::ReadAllText((Join-Path $root "build.ps1"), [System.Text.Encoding]::UTF8)
if ((Test-Path -LiteralPath $personasPath) -and ($buildTextForP -match '"personas\.js"')) {
  $pText = [System.IO.File]::ReadAllText($personasPath, [System.Text.Encoding]::UTF8)
  $reqPersonas = @("knight","clown","ninja","grandma","alien","collector","scientist","dj","pirate","principal","swimmer")
  $missingP = @($reqPersonas | Where-Object { $pText -notmatch ('\b' + $_ + ':\s*\{') })
  $hasBanter = ($pText -match 'preTaunts') -and ($pText -match 'hurtLines') -and ($pText -match 'winLines') -and ($pText -match 'loseLines') -and ($pText -match 'signatureCombos')
  $hasSwimmerSpeedo = ($pText -match '\["banana",\s*"hammock"\]')
  $hasAvatarApi = ($pText -match 'const\s+AvatarRenderer') -and ($pText -match 'drawBattleAvatar') -and ($pText -match 'renderReactionPortraitURL')
  if ($missingP.Count -eq 0 -and $hasBanter -and $hasSwimmerSpeedo -and $hasAvatarApi) {
    Pass "PERSONAS & AVATARS: 11 rival personas (incl. Swimmer Speedo), banter buckets & AvatarRenderer ready"
  } else {
    Fail "PERSONAS issues - missing: $($missingP -join ','), banter: $hasBanter, swimmerSpeedo: $hasSwimmerSpeedo, avatarApi: $hasAvatarApi"
  }
} else {
  Fail "src/personas.js missing or not listed in build.ps1!"
}

# 7. DOM REFERENCE CHECK (template.html + ALL src/*.js)
$tplText = [System.IO.File]::ReadAllText((Join-Path $src "template.html"), [System.Text.Encoding]::UTF8)
$allJsFiles = Get-ChildItem (Join-Path $src "*.js")
$allJsText = ($allJsFiles | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName, [System.Text.Encoding]::UTF8) }) -join "`n"
$domIds = [regex]::Matches($tplText + "`n" + $allJsText, 'id="([^"]+)"') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique
$refs = [regex]::Matches($allJsText, 'getElementById\("([^"]+)"\)') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique
$missingDom = $refs | Where-Object { $domIds -notcontains $_ }
if ($missingDom.Count -eq 0) { Pass "DOM CHECK: all $($refs.Count) getElementById refs exist across template.html + $($allJsFiles.Count) JS modules" } else { Fail "DOM CHECK missing IDs: $($missingDom -join ',')" }

# 8. SINGLE-FILE BUNDLE CHECK (WebP Diet!)
$outPath = Join-Path $root "index.html"
if (-not (Test-Path $outPath)) {
  Fail "index.html does not exist!"
} else {
  $html = [System.IO.File]::ReadAllText($outPath, [System.Text.Encoding]::UTF8)
  $kb = [Math]::Round((Get-Item $outPath).Length / 1024, 1)
  if ($kb -gt 150 -and $kb -lt 15000) { Pass "Bundle size OK (WebP diet + HD animated BGs): $kb KB" } else { Fail "Bundle size out of expected range (150-15000 KB): $kb KB" }
  if ($html -notmatch '/\*__CSS__\*/' -and $html -notmatch '/\*__JS__\*/' -and $html -notmatch '/\*__BUILD_META__\*/') { Pass "No leftover build placeholders" } else { Fail "Leftover build placeholders in index.html!" }
  if ($html -notmatch '<script[^>]+src=' -and $html -notmatch '<link[^>]+href="http' -and $html -notmatch '<img[^>]+src="http') { Pass "Zero external HTTP/CDN dependencies (100% offline!)" } else { Fail "External reference detected in index.html!" }
  if ($html -notmatch 'data:audio/') { Pass "Zero inlined data:audio/ blobs in index.html" } else { Fail "Inlined data:audio/ blob detected in index.html!" }
}

# 8c. DIST VERSION.JSON & SW STAMP CHECK
$verJsonPath = Join-Path $root "dist\version.json"
$distSwPath = Join-Path $root "dist\sw.js"
$distIndexPath = Join-Path $root "dist\index.html"
if ((Test-Path -LiteralPath $verJsonPath) -and (Test-Path -LiteralPath $distSwPath) -and (Test-Path -LiteralPath $distIndexPath)) {
  $verObj = [System.IO.File]::ReadAllText($verJsonPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
  $distSwText = [System.IO.File]::ReadAllText($distSwPath, [System.Text.Encoding]::UTF8)
  $distIndexText = [System.IO.File]::ReadAllText($distIndexPath, [System.Text.Encoding]::UTF8)
  $vStr = $verObj.version
  if ($vStr -and ($distSwText -match [regex]::Escape("swf-shell-" + $vStr)) -and ($distIndexText -match [regex]::Escape($vStr)) -and ($distSwText -notmatch "__BUILD_VERSION__")) {
    Pass "PWA UPDATE STAMP: version.json, dist/sw.js & dist/index.html match ($vStr)"
  } else {
    Fail "PWA UPDATE STAMP mismatch! version.json=$vStr"
  }
} else {
  Fail "Missing dist/version.json, dist/sw.js, or dist/index.html"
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

# 8d. ANIMATED SCENE BACKGROUNDS & LOGO CHECK
$reqBgFiles = @(
  "logo.webp",
  "anvil.webp", "hammer.webp",
  "landing_anim.webp", "landing_still.webp",
  "forge_anim.webp",   "forge_still.webp",
  "battle_anim.webp",  "battle_still.webp",
  "shop_anim.webp",    "shop_still.webp",
  "dex_anim.webp",     "dex_still.webp"
)
$missingBg = @()
foreach ($bf in $reqBgFiles) {
  $sBg = Join-Path $root ("assets\webp\bg\" + $bf)
  $dBg = Join-Path $root ("dist\assets\webp\bg\" + $bf)
  if (-not (Test-Path -LiteralPath $sBg) -or (Get-Item $sBg).Length -le 0) { $missingBg += ("assets/webp/bg/" + $bf) }
  if (-not (Test-Path -LiteralPath $dBg) -or (Get-Item $dBg).Length -le 0) { $missingBg += ("dist/assets/webp/bg/" + $bf) }
}
if ($missingBg.Count -eq 0 -and ($buildText -match '"hd_bg\.js"')) {
  Pass "ANIMATED BACKGROUNDS: all $($reqBgFiles.Count) WebP scene/logo assets present in assets/webp/bg & dist/assets/webp/bg"
} else {
  Fail "ANIMATED BACKGROUNDS issues - missing: $($missingBg -join ', ')"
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
