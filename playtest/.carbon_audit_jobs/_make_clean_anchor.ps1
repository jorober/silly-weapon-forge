Add-Type -AssemblyName System.Drawing

$W = 2048
$H = 2048
$bgR = 246; $bgG = 243; $bgB = 236
$outPath = 'assets/hd_weapons_sheets/style_anchor_clean_v1.jpg'

$bmp = New-Object System.Drawing.Bitmap($W, $H, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'HighQuality'
$g.InterpolationMode = 'HighQualityBicubic'
$g.PixelOffsetMode = 'HighQuality'
$g.Clear([System.Drawing.Color]::FromArgb($bgR, $bgG, $bgB))

function Paste-GridCell($srcFile, [int]$grid, [int]$col, [int]$row, [int]$dx, [int]$dy, [int]$dw, [int]$dh) {
  $srcImg = [System.Drawing.Bitmap]::FromFile($srcFile)
  $sw = [int][Math]::Floor($srcImg.Width / $grid)
  $sh = [int][Math]::Floor($srcImg.Height / $grid)
  $sx = $col * $sw
  $sy = $row * $sh

  $crop = New-Object System.Drawing.Bitmap($sw, $sh, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $cg = [System.Drawing.Graphics]::FromImage($crop)
  $cg.DrawImage($srcImg, (New-Object System.Drawing.Rectangle(0, 0, $sw, $sh)), $sx, $sy, $sw, $sh, [System.Drawing.GraphicsUnit]::Pixel)
  $cg.Dispose()
  $srcImg.Dispose()

  $c0 = $crop.GetPixel(6, 6)
  $dR = $bgR - $c0.R; $dG = $bgG - $c0.G; $dB = $bgB - $c0.B
  $rect = New-Object System.Drawing.Rectangle(0, 0, $sw, $sh)
  $bd = $crop.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadWrite, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $bytes = New-Object byte[] ($bd.Stride * $sh)
  [System.Runtime.InteropServices.Marshal]::Copy($bd.Scan0, $bytes, 0, $bytes.Length)
  for ($y = 0; $y -lt $sh; $y++) {
    for ($x = 0; $x -lt $sw; $x++) {
      $idx = $y * $bd.Stride + $x * 4
      $b = $bytes[$idx]; $gg = $bytes[$idx + 1]; $r = $bytes[$idx + 2]
      $dr = $r - $c0.R; $dg = $gg - $c0.G; $db = $b - $c0.B
      $dist = [Math]::Sqrt($dr*$dr + $dg*$dg + $db*$db)
      if ($dist -lt 18) {
        $bytes[$idx] = $bgB; $bytes[$idx + 1] = $bgG; $bytes[$idx + 2] = $bgR
      } elseif ($dist -lt 36) {
        # Smooth white-balance shift so anti-aliased edges blend with zero seam
        $t = (36.0 - $dist) / 18.0
        $bytes[$idx] = [byte][Math]::Max(0, [Math]::Min(255, [Math]::Round($b + $dB * $t)))
        $bytes[$idx + 1] = [byte][Math]::Max(0, [Math]::Min(255, [Math]::Round($gg + $dG * $t)))
        $bytes[$idx + 2] = [byte][Math]::Max(0, [Math]::Min(255, [Math]::Round($r + $dR * $t)))
      }
    }
  }
  [System.Runtime.InteropServices.Marshal]::Copy($bytes, 0, $bd.Scan0, $bytes.Length)
  $crop.UnlockBits($bd)

  $g.DrawImage($crop, (New-Object System.Drawing.Rectangle($dx, $dy, $dw, $dh)))
  $crop.Dispose()
}

Paste-GridCell 'assets/hd_weapons_sheets/banana+nunchucks__bat+ducttape__bubblewrap+sponge__cushion+ducttape.jpg' 2 0 1 60 60 900 900
Paste-GridCell 'assets/hd_weapons_sheets/drive_05_rev1_c.jpg' 3 0 0 1080 60 900 900
Paste-GridCell 'assets/hd_weapons_sheets/drive_03_rev1_a.jpg' 3 1 2 60 1080 900 900
# BR: chicken+kazoo (grid=3, col=2, row=0 of drive_04_rev1_b.jpg — classic yellow rubber chicken so anchor doesn't tint chickens blue!)
Paste-GridCell 'assets/hd_weapons_sheets/drive_04_rev1_b.jpg' 3 2 0 1080 1080 900 900

$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]96)
$bmp.Save($outPath, $codec, $ep)
$g.Dispose()
$bmp.Dispose()