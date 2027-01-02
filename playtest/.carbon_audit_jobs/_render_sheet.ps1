
Add-Type -AssemblyName System.Drawing
$specJson = [System.IO.File]::ReadAllText('C:\Users\Josh\.gemini\antigravity\scratch\silly-weapon-forge\playtest\.carbon_audit_jobs\_render_sheet_spec.json', [System.Text.Encoding]::UTF8)
$spec = $specJson | ConvertFrom-Json

$cols = 5
$cardW = 362
$lowCardH = 442
$highCardH = 386
$gap = 18
$padX = 24
$W = $padX * 2 + $cols * $cardW + ($cols - 1) * $gap

$lowRows = [Math]::Ceiling($spec.lowest.Count / $cols)
$highRows = [Math]::Ceiling($spec.highest.Count / $cols)

$headerH = 92
$secBannerH = 44
$H = $headerH + $secBannerH + $lowRows * ($lowCardH + $gap) + 14 + $secBannerH + $highRows * ($highCardH + $gap) + 20

$bmp = New-Object System.Drawing.Bitmap($W, $H, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit

function New-Brush($hex) {
  return New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($hex))
}
function New-Pen($hex, $w) {
  return New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml($hex), $w)
}
function Fill-RoundRect($gfx, $brush, $x, $y, $w, $h, $r) {
  $gp = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $gp.AddArc($x, $y, $d, $d, 180, 90)
  $gp.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $gp.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $gp.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $gp.CloseFigure()
  $gfx.FillPath($brush, $gp)
  $gp.Dispose()
}
function Draw-RoundRect($gfx, $pen, $x, $y, $w, $h, $r) {
  $gp = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $gp.AddArc($x, $y, $d, $d, 180, 90)
  $gp.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $gp.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $gp.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $gp.CloseFigure()
  $gfx.DrawPath($pen, $gp)
  $gp.Dispose()
}

$bgBrush = New-Brush '#131019'
$g.FillRectangle($bgBrush, 0, 0, $W, $H)

$fTitle = New-Object System.Drawing.Font('Segoe UI', 19, [System.Drawing.FontStyle]::Bold)
$fSub = New-Object System.Drawing.Font('Segoe UI', 10.5, [System.Drawing.FontStyle]::Regular)
$fSec = New-Object System.Drawing.Font('Segoe UI', 13, [System.Drawing.FontStyle]::Bold)
$fBadge = New-Object System.Drawing.Font('Segoe UI', 8.5, [System.Drawing.FontStyle]::Bold)
$fName = New-Object System.Drawing.Font('Segoe UI', 11.5, [System.Drawing.FontStyle]::Bold)
$fIng = New-Object System.Drawing.Font('Segoe UI', 9, [System.Drawing.FontStyle]::Italic)
$fBody = New-Object System.Drawing.Font('Segoe UI', 8.5, [System.Drawing.FontStyle]::Regular)
$fFix = New-Object System.Drawing.Font('Segoe UI', 8.3, [System.Drawing.FontStyle]::Bold)

$bGold = New-Brush '#FFCA3A'
$bWhite = New-Brush '#F6F3EC'
$bMuted = New-Brush '#B6AFC4'
$bDarkText = New-Brush '#14101C'
$bSpriteWell = New-Brush '#F6F3EC'
$bCardLow = New-Brush '#231720'
$bCardHigh = New-Brush '#16231F'
$pLowBorder = New-Pen '#E04F5F' 2
$pHighBorder = New-Pen '#3BD686' 2

$g.DrawString($spec.title, $fTitle, $bGold, $padX, 16)
$g.DrawString($spec.subtitle, $fSub, $bMuted, $padX, 54)

function Score-Brush($val) {
  if ($val -le 2) { return New-Brush '#FF4D5A' }
  if ($val -eq 3) { return New-Brush '#FFB74D' }
  return New-Brush '#4CE08A'
}

function Draw-Group($items, $startY, $bannerText, $bannerBgHex, $bannerFgHex, $cardBrush, $borderPen, $cardH, $isLow) {
  $bBanBg = New-Brush $bannerBgHex
  $bBanFg = New-Brush $bannerFgHex
  Fill-RoundRect $g $bBanBg $padX $startY ($W - $padX * 2) 36 8
  $g.DrawString($bannerText, $fSec, $bBanFg, ($padX + 14), ($startY + 6))
  $bBanBg.Dispose(); $bBanFg.Dispose()

  $y0 = $startY + $secBannerH
  for ($i = 0; $i -lt $items.Count; $i++) {
    $it = $items[$i]
    $col = $i % $cols
    $row = [Math]::Floor($i / $cols)
    $cx = $padX + $col * ($cardW + $gap)
    $cy = $y0 + $row * ($cardH + $gap)

    Fill-RoundRect $g $cardBrush $cx $cy $cardW $cardH 12
    Draw-RoundRect $g $borderPen $cx $cy $cardW $cardH 12

    # Top rank + tier + source sheet row
    $bRank = if ($isLow) { New-Brush '#FF4D5A' } else { New-Brush '#4CE08A' }
    Fill-RoundRect $g $bRank ($cx + 10) ($cy + 10) 84 22 6
    $g.DrawString($it.rankLabel, $fBadge, $bDarkText, ($cx + 16), ($cy + 13))
    $bRank.Dispose()

    $bTier = New-Brush '#352F44'
    Fill-RoundRect $g $bTier ($cx + 100) ($cy + 10) 96 22 6
    $g.DrawString($it.tierLabel, $fBadge, $bGold, ($cx + 106), ($cy + 13))
    $bTier.Dispose()

    $g.DrawString($it.sheetLabel, $fBadge, $bMuted, ($cx + 204), ($cy + 13))

    # Warm #F6F3EC sprite inspection well (188x188) so duct-tape / cut lines pop cleanly
    $wx = $cx + 12
    $wy = $cy + 40
    $ww = 184
    $wh = 184
    Fill-RoundRect $g $bSpriteWell $wx $wy $ww $wh 10

    if ($it.pngPath -and (Test-Path $it.pngPath)) {
      $sp = [System.Drawing.Image]::FromFile($it.pngPath)
      $g.DrawImage($sp, ($wx + 6), ($wy + 6), ($ww - 12), ($wh - 12))
      $sp.Dispose()
    }

    # Right-side score column next to sprite well
    $sx = $wx + $ww + 12
    $sy = $wy + 4
    $bTape = Score-Brush ([int]$it.tape)
    Fill-RoundRect $g $bTape $sx $sy 142 36 8
    $g.DrawString("DUCT-TAPE: $($it.tape) / 5", $fBadge, $bDarkText, ($sx + 10), ($sy + 10))
    $bTape.Dispose()

    $bHum = Score-Brush ([int]$it.humor)
    Fill-RoundRect $g $bHum $sx ($sy + 44) 142 36 8
    $g.DrawString("HUMOR/PHYS: $($it.humor) / 5", $fBadge, $bDarkText, ($sx + 10), ($sy + 54))
    $bHum.Dispose()

    $bAvg = New-Brush '#2F293D'
    Fill-RoundRect $g $bAvg $sx ($sy + 88) 142 36 8
    $g.DrawString("OVERALL AVG: $($it.avg)", $fBadge, $bWhite, ($sx + 10), ($sy + 98))
    $bAvg.Dispose()

    if ($it.tapeFlag) {
      $bFlag = New-Brush '#7A1C28'
      Fill-RoundRect $g $bFlag $sx ($sy + 132) 142 44 8
      $rectFlag = New-Object System.Drawing.RectangleF(($sx + 8), ($sy + 136), 128, 38)
      $bPink = New-Brush '#FFD2D7'
      $g.DrawString("FLAG: Unjustified Tape / Raw Paste", $fBadge, $bPink, $rectFlag)
      $bPink.Dispose(); $bFlag.Dispose()
    }

    # Weapon title & ingredients
    $ty = $wy + $wh + 8
    $rectName = New-Object System.Drawing.RectangleF(($cx + 12), $ty, ($cardW - 24), 22)
    $g.DrawString($it.name, $fName, $bWhite, $rectName)

    $rectIng = New-Object System.Drawing.RectangleF(($cx + 12), ($ty + 21), ($cardW - 24), 18)
    $g.DrawString("($($it.key))  $($it.ingredients)", $fIng, $bGold, $rectIng)

    # 1-sentence reason
    $rectReason = New-Object System.Drawing.RectangleF(($cx + 12), ($ty + 42), ($cardW - 24), 68)
    $g.DrawString("Critique: $($it.reason)", $fBody, $bMuted, $rectReason)

    # Redesign idea for low cards
    if ($isLow -and $it.redesign) {
      $bFixBox = New-Brush '#2D2130'
      Fill-RoundRect $g $bFixBox ($cx + 10) ($ty + 110) ($cardW - 20) 86 8
      $bCyan = New-Brush '#7CEEFF'
      $rectFix = New-Object System.Drawing.RectangleF(($cx + 16), ($ty + 114), ($cardW - 32), 78)
      $g.DrawString("Carbon Fix: $($it.redesign)", $fFix, $bCyan, $rectFix)
      $bCyan.Dispose(); $bFixBox.Dispose()
    }
  }
}

Draw-Group $spec.lowest $headerH $spec.lowestTitle '#3B1822' '#FF9AA5' $bCardLow $pLowBorder $lowCardH $true
$highStartY = $headerH + $secBannerH + $lowRows * ($lowCardH + $gap) + 14
Draw-Group $spec.highest $highStartY $spec.highestTitle '#153828' '#7BF1B4' $bCardHigh $pHighBorder $highCardH $false

$bmp.Save($spec.outPng, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$bmp.Dispose()
