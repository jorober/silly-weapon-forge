Add-Type -AssemblyName System.Drawing

$keys1 = @('hairbobble+plunger','bat+waterballoon','ducttape+guitaramp','kazoo+yoyo','marbles+rocks','pen+screwdriver','battery+woodenspoon','bikehorn+ruler','chicken+torch')
$keys2 = @('guitaramp+yoyo','marbles+rubberband','bikehorn+torch','frisbee+waterballoon','mop+plasticfork','hammer+spaghettipot','kazoo+plunger','bubblewrap+leafblower','hammock+paintroller')
$allKeys = $keys1 + $keys2

$sh1 = [System.Drawing.Bitmap]::FromFile('assets/hd_weapons_sheets/cleanpilot_001.jpg')
$sh2 = [System.Drawing.Bitmap]::FromFile('assets/hd_weapons_sheets/cleanpilot_002.jpg')
$refImg = [System.Drawing.Bitmap]::FromFile('assets/hd_weapons_cutout/bubblewrap+sponge.png')

$cols = 3
$rows = 6
$pairW = 610
$pairH = 264
$gap = 16
$pad = 22
$topH = 228
$W = $pad * 2 + $cols * $pairW + ($cols - 1) * $gap
$H = $topH + $rows * ($pairH + $gap) + 12

$bmp = New-Object System.Drawing.Bitmap($W, $H, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'
$g.InterpolationMode = 'HighQualityBicubic'
$g.TextRenderingHint = 'ClearTypeGridFit'

function Brush($hex) { New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($hex)) }
function Pen($hex, $w) { New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml($hex), $w) }

$g.FillRectangle((Brush '#131019'), 0, 0, $W, $H)
$fT = New-Object System.Drawing.Font('Segoe UI', 18, [System.Drawing.FontStyle]::Bold)
$fSub = New-Object System.Drawing.Font('Segoe UI', 10.5, [System.Drawing.FontStyle]::Regular)
$fHdr = New-Object System.Drawing.Font('Segoe UI', 10, [System.Drawing.FontStyle]::Bold)
$fTag = New-Object System.Drawing.Font('Segoe UI', 8.5, [System.Drawing.FontStyle]::Bold)

$bGold = Brush '#FFCA3A'
$bWhite = Brush '#F6F3EC'
$bMuted = Brush '#B6AFC4'
$bWell = Brush '#F6F3EC'
$bCard = Brush '#211C2D'
$pOld = Pen '#E04F5F' 2
$pNew = Pen '#3BD686' 2.5

$g.DrawString('Clean Linework Style Lock Pilot - Before (Old 1/5) vs. After (New 3x3 Clean Anchor)', $fT, $bGold, $pad, 14)
$g.DrawString('Target aesthetic: fine material-tinted linework matching Sponge Boxing Glove (bubblewrap+sponge), zero heavy #120D1D black marker borders, zero lazy duct tape.', $fSub, $bMuted, $pad, 48)

$g.FillRectangle((Brush '#1A2825'), $pad, 80, $W - $pad * 2, 132)
$g.DrawRectangle((Pen '#4CE08A' 2), $pad, 80, $W - $pad * 2, 132)
$g.FillRectangle($bWell, $pad + 14, 90, 112, 112)
$g.DrawImage($refImg, $pad + 18, 94, 104, 104)
$g.DrawString('TARGET STYLE REFERENCE: bubblewrap+sponge (Pop-N-Slosh Gauntlet)', $fHdr, (Brush '#7BF1B4'), $pad + 144, 104)
$g.DrawString('Notice: Warm golden-umber lines on yellow sponge + icy slate-blue lines on clear plastic/water (NO thick black sticker border) + unified contraption silhouette.', $fSub, $bWhite, $pad + 144, 132)
$g.DrawString('Pilot below generated 2 x 3x3 @ 2K sheets (18 worst-ranked weapons from audit) using style_anchor_clean_v1.jpg + Carbon redesign gags.', $fSub, $bMuted, $pad + 144, 158)

for ($i = 0; $i -lt 18; $i++) {
  $key = $allKeys[$i]
  $col = $i % $cols
  $row = [Math]::Floor($i / $cols)
  $cx = $pad + $col * ($pairW + $gap)
  $cy = $topH + $row * ($pairH + $gap)

  $g.FillRectangle($bCard, $cx, $cy, $pairW, $pairH)
  $g.DrawString("[#$($i+1)] $key", $fHdr, $bGold, $cx + 12, $cy + 8)

  $ox = $cx + 12; $oy = $cy + 34; $sz = 216
  $g.FillRectangle($bWell, $ox, $oy, $sz, $sz)
  $g.DrawRectangle($pOld, $ox, $oy, $sz, $sz)
  $oldPath = "assets/hd_weapons_cutout/$key.png"
  if (Test-Path $oldPath) {
    $oImg = [System.Drawing.Image]::FromFile($oldPath)
    $g.DrawImage($oImg, $ox + 8, $oy + 8, $sz - 16, $sz - 16)
    $oImg.Dispose()
  }
  $g.FillRectangle((Brush '#E04F5F'), $ox, $oy, 74, 20)
  $g.DrawString('OLD (1/5)', $fTag, (Brush '#14101C'), $ox + 6, $oy + 2)

  $g.DrawString('->', $fT, $bGold, $ox + $sz + 12, $oy + 92)

  $nx = $cx + $pairW - $sz - 12; $ny = $oy
  $g.FillRectangle($bWell, $nx, $ny, $sz, $sz)
  $srcSheet = if ($i -lt 9) { $sh1 } else { $sh2 }
  $ci = $i % 9
  $cw = [int]($srcSheet.Width / 3)
  $ch = [int]($srcSheet.Height / 3)
  $sc = ($ci % 3) * $cw
  $sr = ([Math]::Floor($ci / 3)) * $ch
  $destRect = New-Object System.Drawing.Rectangle(($nx + 2), ($ny + 2), ($sz - 4), ($sz - 4))
  $g.DrawImage($srcSheet, $destRect, $sc, $sr, $cw, $ch, [System.Drawing.GraphicsUnit]::Pixel)
  $g.DrawRectangle($pNew, $nx, $ny, $sz, $sz)
  $g.FillRectangle((Brush '#4CE08A'), $nx, $ny, 88, 20)
  $g.DrawString('NEW PILOT', $fTag, (Brush '#14101C'), $nx + 6, $ny + 2)
}

$sh1.Dispose(); $sh2.Dispose(); $refImg.Dispose()
$bmp.Save('playtest/cleanpilot_before_after_qa.png', [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
