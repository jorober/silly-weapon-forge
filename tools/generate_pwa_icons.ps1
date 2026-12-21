# Generates crisp PWA and iOS home-screen icons from existing weapon cutout art.
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$iconsDir = Join-Path $root "icons"
if (-not (Test-Path $iconsDir)) {
  New-Item -ItemType Directory -Path $iconsDir | Out-Null
}

$sourceArt = Join-Path $root "assets\hd_weapons_cutout\lightninghammer+pan.png"
if (-not (Test-Path $sourceArt)) {
  $sourceArt = Join-Path $root "assets\hd_weapons_cutout\bat+pen.png"
}

function New-AppIcon {
  param(
    [Parameter(Mandatory = $true)][int]$Size,
    [Parameter(Mandatory = $true)][string]$OutPath,
    [Parameter(Mandatory = $true)][System.Drawing.Image]$Art
  )

  $bmp = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  try {
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

    # Full-bleed dark workshop background (safe for iOS square & Android maskable crop)
    $bgRect = New-Object System.Drawing.Rectangle(0, 0, $Size, $Size)
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
      $bgRect,
      [System.Drawing.Color]::FromArgb(255, 43, 34, 68),
      [System.Drawing.Color]::FromArgb(255, 19, 15, 31),
      45.0
    )
    $g.FillRectangle($bgBrush, $bgRect)
    $bgBrush.Dispose()

    # Soft central radial glow behind weapon
    $glowPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $glowMargin = [int]([Math]::Round($Size * 0.08))
    $glowPath.AddEllipse($glowMargin, $glowMargin, $Size - 2 * $glowMargin, $Size - 2 * $glowMargin)
    $glowBrush = New-Object System.Drawing.Drawing2D.PathGradientBrush($glowPath)
    $glowBrush.CenterColor = [System.Drawing.Color]::FromArgb(115, 247, 201, 72)
    $glowBrush.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 43, 34, 68))
    $g.FillPath($glowBrush, $glowPath)
    $glowBrush.Dispose()
    $glowPath.Dispose()

    # Subtle gold inner ring inside the safe maskable zone
    $ringMargin = [int]([Math]::Round($Size * 0.12))
    $ringPenWidth = [Math]::Max(2.0, [float]($Size * 0.02))
    $ringPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(95, 247, 201, 72), $ringPenWidth)
    $g.DrawEllipse($ringPen, $ringMargin, $ringMargin, $Size - 2 * $ringMargin, $Size - 2 * $ringMargin)
    $ringPen.Dispose()

    # Draw weapon centered within safe 68% zone
    $targetSpan = [float]($Size * 0.68)
    $scale = [Math]::Min($targetSpan / $Art.Width, $targetSpan / $Art.Height)
    $drawW = $Art.Width * $scale
    $drawH = $Art.Height * $scale
    $drawX = ($Size - $drawW) / 2.0
    $drawY = ($Size - $drawH) / 2.0
    $g.DrawImage($Art, $drawX, $drawY, $drawW, $drawH)

    $bmp.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
  } finally {
    $g.Dispose()
    $bmp.Dispose()
  }
}

$artImg = [System.Drawing.Image]::FromFile($sourceArt)
try {
  $targets = @(
    @{ Size = 512; File = "icon-512.png" },
    @{ Size = 192; File = "icon-192.png" },
    @{ Size = 180; File = "apple-touch-icon.png" }
  )
  foreach ($t in $targets) {
    $dest = Join-Path $iconsDir $t.File
    New-AppIcon -Size $t.Size -OutPath $dest -Art $artImg
    Write-Output "Generated $($t.File) ($($t.Size)x$($t.Size))"
  }
} finally {
  $artImg.Dispose()
}
