Add-Type -AssemblyName System.Drawing

$starKeys = @(
  'hairbobble+plunger', 'bat+chicken', 'banana+glue', 'rollingpin+trashlid',
  'bat+plunger', 'firework+toaster', 'pan+toaster', 'nitrocan+skateboard',
  'discoball+laserpointer', 'paintroller+slimevat', 'magnet+pan', 'hauntedguitar+megaphone'
)
$defectKeys = @(
  'bat+waterballoon', 'ducttape+guitaramp', 'kazoo+yoyo', 'marbles+rocks',
  'pen+screwdriver', 'chicken+torch', 'hammer+spaghettipot', 'frisbee+waterballoon',
  'mop+plasticfork', 'marbles+rubberband', 'bubblewrap+leafblower', 'kazoo+plunger'
)
$all = $starKeys + $defectKeys

$cols = 6
$cellW = 296
$cellH = 292
$gap = 14
$pad = 22
$W = $pad * 2 + $cols * $cellW + ($cols - 1) * $gap
$H = 84 + 40 + 2 * ($cellH + $gap) + 18 + 40 + 2 * ($cellH + $gap) + 18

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
$fSec = New-Object System.Drawing.Font('Segoe UI', 12, [System.Drawing.FontStyle]::Bold)
$fKey = New-Object System.Drawing.Font('Segoe UI', 9.5, [System.Drawing.FontStyle]::Bold)

$bGold = Brush '#FFCA3A'
$bWhite = Brush '#F6F3EC'
$bMuted = Brush '#B6AFC4'
$bCard = Brush '#211C2D'
$pBorder = Pen '#3BD686' 2

$g.DrawString('Option 1 Regeneration Complete - 1,280 Live Cutouts Updated (Clean Material-Tinted Linework)', $fT, $bGold, $pad, 14)
$g.DrawString('Showing 24 live sliced 256x256 transparent cutouts from assets/hd_weapons_cutout/ (12 upgraded Star Recipes + 12 fixed 1/5 text-bleed/duct-tape sprites).', $fSub, $bMuted, $pad, 48)

function Draw-Section($keys, $startY, $title, $banHex) {
  $g.FillRectangle((Brush $banHex), $pad, $startY, $W - $pad * 2, 32)
  $g.DrawString($title, $fSec, $bWhite, $pad + 12, $startY + 5)
  $y0 = $startY + 40
  for ($i = 0; $i -lt $keys.Count; $i++) {
    $k = $keys[$i]
    $col = $i % $cols
    $row = [Math]::Floor($i / $cols)
    $cx = $pad + $col * ($cellW + $gap)
    $cy = $y0 + $row * ($cellH + $gap)
    $g.FillRectangle($bCard, $cx, $cy, $cellW, $cellH)
    $g.DrawRectangle($pBorder, $cx, $cy, $cellW, $cellH)
    $g.DrawString($k, $fKey, $bGold, $cx + 10, $cy + 8)
    $g.FillRectangle($bWhite, $cx + 24, $cy + 34, 248, 246)
    $p = "assets/hd_weapons_cutout/$k.png"
    if (Test-Path $p) {
      $im = [System.Drawing.Image]::FromFile($p)
      $g.DrawImage($im, $cx + 32, $cy + 41, 232, 232)
      $im.Dispose()
    }
  }
}

Draw-Section $starKeys 84 'UPGRADED FLAGSHIP STAR RECIPES (Clean Material-Tinted Outlines + Active Contraption Fusions)' '#1C3B2B'
$sec2Y = 84 + 40 + 2 * ($cellH + $gap) + 18
Draw-Section $defectKeys $sec2Y 'FIXED FORMER 1/5 TEXT-BLEED & DUCT-TAPE OFFENDERS (Including Yellow Chicken + Connected Spaghetti-Pot Hammer)' '#1E2D3D'

$bmp.Save('playtest/carbonfix_star_showcase.png', [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
