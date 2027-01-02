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

# 1. ITEMS (v6: 6 free T0 + 20x5 Supplies + 2 Precision Tools + 3 Consumable Boosters = 111)
$itemsText = [System.IO.File]::ReadAllText((Join-Path $src "items.js"), [System.Text.Encoding]::UTF8)
$itemMatches = [regex]::Matches($itemsText, 'id:\s*"([a-z0-9_]+)"[^}]*?tier:\s*(\d+)[^}]*?cost:\s*(\d+)')
$itemIds = @()
$t0Count = 0
$supplyCount = 0
$toolCount = 0
$starterCount = 0
foreach ($m in $itemMatches) {
  $id = $m.Groups[1].Value
  $t = [int]$m.Groups[2].Value
  $cost = [int]$m.Groups[3].Value
  $itemIds += $id
  if ($t -eq 0) { $t0Count++ }
  if ($cost -eq 0) { $starterCount++ }
}
$toolCount = [regex]::Matches($itemsText, 'isWorkshopTool:\s*true').Count
$supplyCount = $itemIds.Count - $t0Count - $toolCount
$defCount = [regex]::Matches($itemsText, 'defense:\s*(?:1[0-9]|[2-8][0-9]|9[0-5])\b').Count
$uniqueIds = $itemIds | Sort-Object -Unique
if ($uniqueIds.Count -eq 111 -and $itemIds.Count -eq 111) { Pass "ITEMS: 111 unique items" } else { Fail "ITEMS: expected 111 unique with no dupes, got $($uniqueIds.Count) (total $($itemIds.Count))" }
if ($t0Count -eq 6 -and $starterCount -eq 6) { Pass "T0 free starters: 6 (cost 0)" } else { Fail "T0 free starters: expected 6 with cost 0, got t0=$t0Count free=$starterCount" }
if ($toolCount -eq 3 -and $supplyCount -eq 102) { Pass "Catalog split: 102 weapons + 3 consumable boosters + 6 T0 = 111" } else { Fail "Catalog split mismatch: weapons=$supplyCount boosters=$toolCount t0=$t0Count" }
if ($defCount -eq 111) { Pass "DEFENSE: all 111 items have defense in [10..95]" } else { Fail "DEFENSE: expected 111 items with defense 10..95, got $defCount" }
if ($itemsText -match 'tier:\s*0,\s*name:\s*"[^"]+",\s*craftFee:\s*0') { Pass "Anti-softlock: Tier 0 craftFee is 0" } else { Fail "Tier 0 craftFee is NOT 0 or format unexpected" }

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

# 4d. HD CARTOON CUSTOMER PORTRAITS (src/hd_customers.js - 20 main + 20 defeat)
$hdCustPath = Join-Path $src "hd_customers.js"
if (Test-Path -LiteralPath $hdCustPath) {
  $hdCustText = [System.IO.File]::ReadAllText($hdCustPath, [System.Text.Encoding]::UTF8)
  $hdCustMatches = [regex]::Matches($hdCustText, '"([a-z0-9_]+)"\s*:\s*"(data:image/png;base64,[A-Za-z0-9+/=]+)"')
  $v6NewPersonas = @("swimmer", "coach", "chef", "hank", "zeke", "penny", "goop", "ronnie", "butterscotch", "wobble")
  $allowedCustKeys = @()
  foreach ($cid in ($custIds + $v6NewPersonas)) {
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
  if ($uniqueHdCustKeys.Count -eq 40 -and $badCustKeys.Count -eq 0 -and $missingHdCust.Count -eq 0) {
    Pass "HD_CUSTOMER_ART: $($uniqueHdCustKeys.Count) / 40 valid HD Chibi customer portraits (20 main + 20 defeat)"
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
  $reqTypes = @("WATER", "FIRE", "ELECTRIC", "METAL", "WOOD", "NEUTRAL", "ASTRAL", "CHAOS")
  $missingTypes = $reqTypes | Where-Object { $typesText -notmatch ('\b' + $_ + ':\s*\{') }
  if ($missingTypes.Count -eq 0) {
    Pass "TYPES: all 8 physics + apex types present in src/types.js"
  } else {
    Fail "TYPES missing in src/types.js: $($missingTypes -join ',')"
  }
} else {
  Fail "src/types.js does not exist!"
}

$physMetaCount = [regex]::Matches($itemsText, 'physicsType:\s*"(WATER|FIRE|ELECTRIC|METAL|WOOD|NEUTRAL|ASTRAL|CHAOS)"[^\r\n]*precision:\s*(\d+)[^\r\n]*speed:\s*(\d+)').Count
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
  $slotAsc = ($slotCosts.Count -eq 9)
  for ($i = 1; $i -lt $slotCosts.Count; $i++) { if ($slotCosts[$i] -le $slotCosts[$i-1]) { $slotAsc = $false } }
  $bossCount = [regex]::Matches($battleText, 'id:\s*"gate_t\d+"').Count
  if ($slotAsc -and ($bossCount -eq 21) -and ($battleText -match 'computeCritWindow') -and ($battleText -match 'isActive:') -and ($battleText -match 'TIER_GATE_BOSSES') -and ($battleText -match 'triggerMutation') -and ($battleText -match 'triggerQte') -and ($battleText -match 'braceCharges|localBraceStock')) {
    Pass "BATTLE: ATB/RaceTrack/QTE, 21 Gate Bosses (T0-T20), Brace Kit, & 9 ascending slot costs ($($slotCosts -join ' < '))"
  } else {
    Fail "BATTLE issues - slotAsc: $slotAsc, bossCount: $bossCount, slotCosts: $($slotCosts -join ',')"
  }
} else {
  Fail "src/battle.js does not exist!"
}

# 6c. PERSONAS & HYBRID AVATAR RENDERER (20 v6 Personas)
$personasPath = Join-Path $src "personas.js"
$buildTextForP = [System.IO.File]::ReadAllText((Join-Path $root "build.ps1"), [System.Text.Encoding]::UTF8)
if ((Test-Path -LiteralPath $personasPath) -and ($buildTextForP -match '"personas\.js"')) {
  $pText = [System.IO.File]::ReadAllText($personasPath, [System.Text.Encoding]::UTF8)
  $reqPersonas = @("knight","clown","ninja","grandma","alien","collector","scientist","dj","pirate","principal","swimmer","coach","chef","hank","zeke","penny","goop","ronnie","butterscotch","wobble")
  $missingP = @($reqPersonas | Where-Object { $pText -notmatch ('\b' + $_ + ':\s*\{') })
  $hasBanter = ($pText -match 'preTaunts') -and ($pText -match 'hurtLines') -and ($pText -match 'winLines') -and ($pText -match 'loseLines') -and ($pText -match 'signatureCombos')
  $hasSwimmerSpeedo = ($pText -match '\["banana",\s*"hammock"\]')
  $hasAvatarApi = ($pText -match 'const\s+AvatarRenderer') -and ($pText -match 'drawBattleAvatar') -and ($pText -match 'renderReactionPortraitURL')
  if ($missingP.Count -eq 0 -and $hasBanter -and $hasSwimmerSpeedo -and $hasAvatarApi) {
    Pass "PERSONAS & AVATARS: 20 rival personas (incl. 9 new v6 procedural portraits), banter buckets & AvatarRenderer ready"
  } else {
    Fail "PERSONAS issues - missing: $($missingP -join ','), banter: $hasBanter, swimmerSpeedo: $hasSwimmerSpeedo, avatarApi: $hasAvatarApi"
  }
} else {
  Fail "src/personas.js missing or not listed in build.ps1!"
}

# 6d. v6 SCHEMA & SILLY UI RETIREMENT CHECK
$tplCheck = [System.IO.File]::ReadAllText((Join-Path $src "template.html"), [System.Text.Encoding]::UTF8)
if (($buildTextForP -match '\$schemaVersion\s*=\s*6') -and ($tplCheck -notmatch 'id="mSillyNum"') -and ($tplCheck -notmatch 'id="wiSilly"') -and ($tplCheck -match 'id="turnRaceCanvas"') -and ($tplCheck -match 'id="qteTakeHitBtn"') -and ($tplCheck -match 'id="bResUpsellStrip"') -and ($tplCheck -match 'id="traitPopover"')) {
  Pass "v6 UI & SCHEMA: schemaVersion=6, SILLY retired from template.html, race track + Brace skip + upsell + popover wired"
} else {
  Fail "v6 UI & SCHEMA mismatch in build.ps1 / template.html"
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
  $aHash = $verObj.assetHash
  if ($vStr -and $aHash -and ($distSwText -match [regex]::Escape("swf-shell-" + $vStr)) -and ($distSwText -match [regex]::Escape("swf-assets-" + $aHash)) -and ($distIndexText -match [regex]::Escape($vStr)) -and ($distSwText -notmatch "__BUILD_VERSION__") -and ($distSwText -notmatch "__ASSET_HASH__")) {
    Pass "PWA UPDATE STAMP: version.json, dist/sw.js & dist/index.html match ($vStr, assets=$aHash)"
  } else {
    Fail "PWA UPDATE STAMP mismatch! version.json=$vStr assetHash=$aHash"
  }
} else {
  Fail "Missing dist/version.json, dist/sw.js, or dist/index.html"
}

# 8b. MUSIC ENGINE, STINGERS & SAMPLED FOLEY SFX ASSETS CHECK
$musicPath = Join-Path $src "music.js"
$sfxJsPath = Join-Path $src "sfx.js"
$buildText = [System.IO.File]::ReadAllText((Join-Path $root "build.ps1"), [System.Text.Encoding]::UTF8)
if ((Test-Path -LiteralPath $musicPath) -and ($buildText -match '"music\.js"')) {
  $musicText = [System.IO.File]::ReadAllText($musicPath, [System.Text.Encoding]::UTF8)
  $manifestMatch = [regex]::Match($musicText, '(?s)const\s+MANIFEST\s*=\s*\{(.*?)\n\s*\};')
  if ($manifestMatch.Success) {
    $manifestClean = [regex]::Replace($manifestMatch.Groups[1].Value, '//[^\r\n]*', '')
    $manifestIds = @([regex]::Matches($manifestClean, '"([a-z0-9_]+)"') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique)
    $diskAudioIds = @()
    $audioDirCheck = Join-Path $root "assets\audio"
    if (Test-Path -LiteralPath $audioDirCheck) {
      $diskAudioIds = @(
        Get-ChildItem -Path $audioDirCheck -File |
          Where-Object { $_.Extension -in @(".webm", ".m4a") } |
          ForEach-Object { [System.IO.Path]::GetFileNameWithoutExtension($_.Name) } |
          Sort-Object -Unique
      )
    }
    $allMusicIds = @(($manifestIds + $diskAudioIds) | Sort-Object -Unique)
    $missingAudio = @()
    foreach ($tid in $allMusicIds) {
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
    $hasBossLoopFix = ($musicText -match 'targetState\s*===\s*"boss"')
    $hasPruneAll = ($musicText -match 'function\s+pruneBufferCache')
    $hasOptStingers = ($musicText -match 'const\s+OPTIONAL_STINGERS\s*=')
    $hasSeekHelper = ($musicText -match 'function\s+debugSeekNearEnd')
    $rawForge01 = @(Get-ChildItem -Path (Join-Path $root "raw_music") -Filter "forge_01.*" -File -ErrorAction SilentlyContinue)
    $forge01Webm = Join-Path $root "assets\audio\forge_01.webm"
    $forge01RemasteredOk = $true
    if ($rawForge01.Count -gt 0 -and (Test-Path -LiteralPath $forge01Webm)) {
      # Full-length >= 140s 96k Opus .webm is > 1.2 MB (old 41.30s file is ~536 KB)
      if ((Get-Item -LiteralPath $forge01Webm).Length -lt 1100000) {
        $forge01RemasteredOk = $false
      }
    }
    if ($allMusicIds.Count -ge 1 -and $missingAudio.Count -eq 0 -and $hasBossLoopFix -and $hasPruneAll -and $hasOptStingers -and $hasSeekHelper -and $forge01RemasteredOk) {
      Pass "MUSIC: $($allMusicIds.Count) audio tracks/stingers paired (.webm + .m4a) & synced to dist/assets/audio (boss loop + PCM pruning + optional stingers OK)"
    } else {
      Fail "MUSIC issues - missing/unpaired: [$($missingAudio -join ', ')], bossLoop=$hasBossLoopFix, pruneAll=$hasPruneAll, optStingers=$hasOptStingers, seekHelper=$hasSeekHelper, forge01Remastered=$forge01RemasteredOk"
    }
  } else {
    Fail "MUSIC: Could not parse MANIFEST block in src/music.js"
  }
} else {
  Fail "MUSIC: src/music.js missing or not listed in build.ps1"
}

# 8b2. SAMPLED FOLEY SFX SYNC & BUILD METADATA CHECK
$sfxText = if (Test-Path -LiteralPath $sfxJsPath) { [System.IO.File]::ReadAllText($sfxJsPath, [System.Text.Encoding]::UTF8) } else { "" }
$distHtmlForSfx = if (Test-Path -LiteralPath (Join-Path $root "dist\app.js")) { [System.IO.File]::ReadAllText((Join-Path $root "dist\app.js"), [System.Text.Encoding]::UTF8) } elseif (Test-Path -LiteralPath (Join-Path $root "dist\index.html")) { [System.IO.File]::ReadAllText((Join-Path $root "dist\index.html"), [System.Text.Encoding]::UTF8) } else { "" }
$sfxDirSrc = Join-Path $root "assets\audio\sfx"
$sfxDirDst = Join-Path $root "dist\assets\audio\sfx"
$sfxIssues = @()
$sfxBaseIds = @()
if (Test-Path -LiteralPath $sfxDirSrc) {
  $sfxAllFiles = @(Get-ChildItem -Path $sfxDirSrc -File)
  foreach ($sf in $sfxAllFiles) {
    if ($sf.Extension -notin @(".webm", ".m4a")) { continue }
    $sfxBaseIds += [System.IO.Path]::GetFileNameWithoutExtension($sf.Name)
  }
  $sfxBaseIds = @($sfxBaseIds | Sort-Object -Unique)
  foreach ($sid in $sfxBaseIds) {
    foreach ($ext in @(".webm", ".m4a")) {
      $sFile = Join-Path $sfxDirSrc ($sid + $ext)
      $dFile = Join-Path $sfxDirDst ($sid + $ext)
      if (-not (Test-Path -LiteralPath $sFile) -or (Get-Item -LiteralPath $sFile).Length -le 0) {
        $sfxIssues += ("missing/empty assets/audio/sfx/" + $sid + $ext)
      }
      if (-not (Test-Path -LiteralPath $dFile) -or (Get-Item -LiteralPath $dFile).Length -le 0) {
        $sfxIssues += ("missing/empty dist/assets/audio/sfx/" + $sid + $ext)
      }
    }
    if ($distHtmlForSfx -notmatch ('"' + [regex]::Escape($sid) + '"')) {
      $sfxIssues += ("sfxFiles missing '" + $sid + "' in dist/index.html")
    }
  }
}
$hasSfxMeta = ($distHtmlForSfx -match 'sfxFiles:\s*\[')
$hasSfxEngine = ($sfxText -match 'function\s+playSample') -and ($sfxText -match 'function\s+hasSample')
if ($sfxIssues.Count -eq 0 -and $hasSfxMeta -and $hasSfxEngine) {
  Pass "SFX FOLEY ENGINE: $($sfxBaseIds.Count) sampled SFX paired (.webm + .m4a) & synced to dist/assets/audio/sfx (sfxFiles metadata + synth fallback ready)"
} else {
  Fail "SFX FOLEY issues - [$($sfxIssues -join ', ')], sfxFilesMeta=$hasSfxMeta, playSampleEngine=$hasSfxEngine"
}

# 8d. ANIMATED SCENE BACKGROUNDS & LOGO CHECK
$reqBgFiles = @(
  "logo.webp",
  "anvil.webp", "hammer.webp",
  "landing_anim.webp", "landing_still.webp",
  "forge_anim.webp",   "forge_still.webp",
  "battle_anim.webp",  "battle_still.webp",
  "shop_anim.webp",    "shop_still.webp",
  "dex_anim.webp",     "dex_still.webp",
  "bg_biome_1_scrapyard.webp", "bg_biome_2_poolside.webp", "bg_biome_3_arcade.webp", "bg_biome_4_reactor.webp", "bg_biome_5_vault.webp",
  "bg_dummy_pegboard.webp", "bg_dummy_patio.webp", "bg_dummy_vault.webp"
)
$missingBg = @()
foreach ($bf in $reqBgFiles) {
  $sBg = Join-Path $root ("assets\webp\bg\" + $bf)
  $dBg = Join-Path $root ("dist\assets\webp\bg\" + $bf)
  if (-not (Test-Path -LiteralPath $sBg) -or (Get-Item $sBg).Length -le 0) { $missingBg += ("assets/webp/bg/" + $bf) }
  if (-not (Test-Path -LiteralPath $dBg) -or (Get-Item $dBg).Length -le 0) { $missingBg += ("dist/assets/webp/bg/" + $bf) }
}
if ($missingBg.Count -eq 0 -and ($buildText -match '"hd_bg\.js"')) {
  Pass "ANIMATED BACKGROUNDS & BIOMES: all $($reqBgFiles.Count) WebP scene/logo/biome assets present in assets/webp/bg & dist/assets/webp/bg"
} else {
  Fail "ANIMATED BACKGROUNDS issues - missing: $($missingBg -join ', ')"
}

# 8e. WAVE 4A/4B + SUB-PLAN C + v6.3 PHASE 3 UI, CUT-INS, COHESIVE AVATARS, RIVAL MOODS & VFX CHECKS
$reqUiFiles = @(
  "crit_gauge_trim.webp", "crit_striker_diamond.webp", "ui_coin.webp", "ui_settings.webp",
  "dummy_wreckage.webp", "gear_brace.webp",
  "weapon_shatter_overlay.webp", "victory_coin_burst.webp",
  "nav_forge.webp", "nav_arena.webp", "nav_arsenal.webp", "nav_shop.webp", "nav_dex.webp",
  "ui_race_track_frame.webp",
  "dummy_straw_battered.webp", "dummy_tincan_battered.webp", "dummy_splash_battered.webp",
  "dummy_bbq_battered.webp", "dummy_toasterbot_battered.webp", "dummy_goldtrophy_battered.webp",
  "dummy_straw_scuffed.webp", "dummy_straw_thread.webp", "dummy_straw_obliterated.webp",
  "dummy_tincan_scuffed.webp", "dummy_tincan_thread.webp", "dummy_tincan_obliterated.webp",
  "dummy_splash_scuffed.webp", "dummy_splash_thread.webp", "dummy_splash_obliterated.webp",
  "dummy_bbq_scuffed.webp", "dummy_bbq_thread.webp", "dummy_bbq_obliterated.webp",
  "dummy_toasterbot_scuffed.webp", "dummy_toasterbot_thread.webp", "dummy_toasterbot_obliterated.webp",
  "dummy_goldtrophy_scuffed.webp", "dummy_goldtrophy_thread.webp", "dummy_goldtrophy_obliterated.webp"
)
$missingUi = @()
foreach ($uf in $reqUiFiles) {
  foreach ($base in @("assets\webp\ui", "dist\assets\webp\ui")) {
    $fp = Join-Path $root ($base + "\" + $uf)
    if (-not (Test-Path -LiteralPath $fp) -or (Get-Item $fp).Length -le 0) { $missingUi += ($base + "/" + $uf) }
  }
}
$cutinSrcCnt = (Get-ChildItem (Join-Path $root "assets\webp\cutins") -Filter "*.webp" -ErrorAction SilentlyContinue).Count
$cutinDstCnt = (Get-ChildItem (Join-Path $root "dist\assets\webp\cutins") -Filter "*.webp" -ErrorAction SilentlyContinue).Count
$custSrcCnt = (Get-ChildItem (Join-Path $root "assets\webp\customers") -Filter "*.webp" -ErrorAction SilentlyContinue).Count
$custDstCnt = (Get-ChildItem (Join-Path $root "dist\assets\webp\customers") -Filter "*.webp" -ErrorAction SilentlyContinue).Count
$avSrcCnt = (Get-ChildItem (Join-Path $root "assets\webp\avatar") -Filter "*.webp" -ErrorAction SilentlyContinue).Count
$avDstCnt = (Get-ChildItem (Join-Path $root "dist\assets\webp\avatar") -Filter "*.webp" -ErrorAction SilentlyContinue).Count
$vfxSrcCnt = (Get-ChildItem (Join-Path $root "assets\webp\vfx") -Filter "*.webp" -ErrorAction SilentlyContinue).Count
$vfxDstCnt = (Get-ChildItem (Join-Path $root "dist\assets\webp\vfx") -Filter "*.webp" -ErrorAction SilentlyContinue).Count
$hasHero01Idle = (Test-Path (Join-Path $root "assets\webp\avatar\hero_01_idle.webp")) -and (Test-Path (Join-Path $root "dist\assets\webp\avatar\hero_01_idle.webp"))
$hasHeroTrophy = (Test-Path (Join-Path $root "assets\webp\avatar\hero_06_monarch_winning.webp")) -and (Test-Path (Join-Path $root "dist\assets\webp\avatar\hero_06_monarch_winning.webp"))
if ($missingUi.Count -eq 0 -and $cutinSrcCnt -eq 40 -and $cutinDstCnt -eq 40 -and $custSrcCnt -eq 80 -and $custDstCnt -eq 80 -and $avSrcCnt -ge 230 -and $avDstCnt -ge 230 -and $hasHero01Idle -and $hasHeroTrophy -and $vfxSrcCnt -ge 32 -and $vfxDstCnt -ge 32 -and $vfxSrcCnt -eq $vfxDstCnt) {
  Pass "HD ART PACK ASSETS: $($reqUiFiles.Count) UI WebPs (incl. 5-stage dummies), 40 cut-ins, $custSrcCnt rival portraits (incl. duress/winning), $avSrcCnt avatars+trophies+auras, $vfxSrcCnt VFX synced"
} else {
  Fail "HD ART PACK ASSETS mismatch - missingUi=$($missingUi -join ','), cutins=$cutinSrcCnt/$cutinDstCnt, customers=$custSrcCnt/$custDstCnt, avatar=$avSrcCnt/$avDstCnt, hero01Idle=$hasHero01Idle, heroTrophy=$hasHeroTrophy, vfx=$vfxSrcCnt/$vfxDstCnt"
}

$navTabs = [regex]::Matches($tplCheck, 'class="nav-btn[^"]*"\s+data-tab="([^"]+)"') | ForEach-Object { $_.Groups[1].Value }
$expectedNav = "forge,arena,arsenal,shop,dex"
if (($navTabs -join ",") -eq $expectedNav) {
  Pass "5-TAB NAV: $expectedNav verified in template.html"
} else {
  Fail "5-TAB NAV mismatch: expected $expectedNav, got $($navTabs -join ',')"
}

$cssText = [System.IO.File]::ReadAllText((Join-Path $src "styles.css"), [System.Text.Encoding]::UTF8)
$smallFonts = @()
foreach ($fm in [regex]::Matches($cssText, 'font-size:\s*([0-9.]+)px')) {
  $val = [double]$fm.Groups[1].Value
  if ($val -gt 0 -and $val -lt 12) { $smallFonts += $fm.Value }
}
if ($smallFonts.Count -eq 0) {
  Pass "TYPOGRAPHY FLOOR: 0 CSS font-size declarations below 12px"
} else {
  Fail "TYPOGRAPHY FLOOR violation: $($smallFonts -join ', ')"
}

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if ($nodeCmd) {
  $prevEap2 = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  $pCheckJs = "const fs=require('fs');const rp=(new Function(fs.readFileSync('src/personas.js','utf8')+';return RivalPersonas;'))();const lim={preTaunts:48,hurtLines:42,bigHitLines:38,winLines:52,loseLines:54};const errs=[];if(rp.ALL_IDS.length!==20)errs.push('count='+rp.ALL_IDS.length);for(const id of rp.ALL_IDS){const p=rp.getPersona(id);for(const k of Object.keys(lim)){(p[k]||[]).forEach((l,i)=>{if(l.length>lim[k])errs.push(id+'.'+k+'['+i+']='+l.length+'>'+lim[k]);});}if(!p.dexBio||p.dexBio.length<70||p.dexBio.length>150)errs.push(id+'.dexBio='+(p.dexBio?p.dexBio.length:0));}if(errs.length){console.error(errs.join('; '));process.exit(1);}console.log('20 personas OK');"
  $pCheckOut = & $nodeCmd.Source -e $pCheckJs 2>&1
  $pCheckExit = $LASTEXITCODE
  $ErrorActionPreference = $prevEap2
  if ($pCheckExit -eq 0) {
    Pass "PERSONA COPY & BIOS: 20 personas pass dexBio & banter length caps"
  } else {
    Fail "PERSONA COPY & BIOS issues: $($pCheckOut -join ' ')"
  }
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

# 10. TRANSPARENCY & CUTOUT PIXEL AUDIT (tools/verify_transparency.mjs)
$vtPath = Join-Path $root "tools\verify_transparency.mjs"
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not (Test-Path -LiteralPath $vtPath)) {
  Fail "TRANSPARENCY: tools/verify_transparency.mjs is missing"
} elseif (-not $nodeCmd) {
  Fail "TRANSPARENCY: node executable not found on PATH"
} else {
  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  $vtOut = & $nodeCmd.Source $vtPath 2>&1
  $vtExit = $LASTEXITCODE
  $ErrorActionPreference = $prevEap
  foreach ($line in $vtOut) {
    Write-Output ("  " + $line.ToString())
  }
  if ($vtExit -eq 0) {
    Pass "TRANSPARENCY: tools/verify_transparency.mjs passed"
  } else {
    Fail "TRANSPARENCY: tools/verify_transparency.mjs exited with code $vtExit"
  }
}

# 11. HEADLESS v6 COMBAT, SALVAGE & MIGRATION HARNESS (tools/sim_combat.mjs)
$simPath = Join-Path $root "tools\sim_combat.mjs"
if (-not (Test-Path -LiteralPath $simPath)) {
  Fail "SIM_COMBAT: tools/sim_combat.mjs is missing"
} elseif (-not $nodeCmd) {
  Fail "SIM_COMBAT: node executable not found on PATH"
} else {
  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  $simOut = & $nodeCmd.Source $simPath 2>&1
  $simExit = $LASTEXITCODE
  $ErrorActionPreference = $prevEap
  foreach ($line in $simOut) {
    Write-Output ("  " + $line.ToString())
  }
  if ($simExit -eq 0) {
    Pass "SIM_COMBAT: tools/sim_combat.mjs passed"
  } else {
    Fail "SIM_COMBAT: tools/sim_combat.mjs exited with code $simExit"
  }
}

# 12. AUTOMATED SFX DSP, HEADROOM & ANTI-MASH VERIFICATION (tools/verify_sfx.mjs)
$sfxVerPath = Join-Path $root "tools\verify_sfx.mjs"
if (-not (Test-Path -LiteralPath $sfxVerPath)) {
  Fail "SFX_VERIFY: tools/verify_sfx.mjs is missing"
} elseif (-not $nodeCmd) {
  Fail "SFX_VERIFY: node executable not found on PATH"
} else {
  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  $sfxOut = & $nodeCmd.Source $sfxVerPath 2>&1
  $sfxExit = $LASTEXITCODE
  $ErrorActionPreference = $prevEap
  foreach ($line in $sfxOut) {
    Write-Output ("  " + $line.ToString())
  }
  if ($sfxExit -eq 0) {
    Pass "SFX_VERIFY: tools/verify_sfx.mjs passed"
  } else {
    Fail "SFX_VERIFY: tools/verify_sfx.mjs exited with code $sfxExit"
  }
}

Write-Output ""
if ($failures.Count -eq 0) {
  Write-Output "ALL VERIFICATION CHECKS PASSED!"
  exit 0
} else {
  Write-Output ("VERIFICATION FAILED WITH " + $failures.Count + " ISSUE(S)!")
  exit 1
}
