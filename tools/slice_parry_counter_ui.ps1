# Silly Weapon Forge v1.0 - Slice & Defringe 3x3 Parry & Counter Tactile Button Sheet
$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $scriptDir
$sheetPath = Join-Path $root "assets\hd_phase3_sheets\ui_parry_counter_buttons_3x3.jpg"
$outDir = Join-Path $root "assets\hd_ui_cutout"
New-Item -ItemType Directory -Path $outDir -Force | Out-Null

$csharp = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class ParryCounterSlicer
{
    private static readonly int[] Dx4 = { -1, 1, 0, 0 };
    private static readonly int[] Dy4 = { 0, 0, -1, 1 };

    private static double ColorDist(int r1, int g1, int b1, int r2, int g2, int b2)
    {
        int dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
        return Math.Sqrt(dr * dr + dg * dg + db * db);
    }
    private static double Luma(int r, int g, int b) { return 0.299 * r + 0.587 * g + 0.114 * b; }
    private static int SatSpan(int r, int g, int b) { return Math.Max(r, Math.Max(g, b)) - Math.Min(r, Math.Min(g, b)); }
    private static int Median(List<int> vals) { vals.Sort(); return vals[vals.Count / 2]; }

    public static void SliceCell(string inputPath, int col, int row, int cols, int rows, string outputPath, int targetSize)
    {
        using (Bitmap srcOrig = new Bitmap(inputPath))
        {
            int cw = srcOrig.Width / cols;
            int ch = srcOrig.Height / rows;
            int x0 = col * cw;
            int y0 = row * ch;

            using (Bitmap cell = new Bitmap(cw, ch, PixelFormat.Format32bppArgb))
            {
                using (Graphics g = Graphics.FromImage(cell))
                {
                    g.DrawImage(srcOrig, new Rectangle(0, 0, cw, ch), new Rectangle(x0, y0, cw, ch), GraphicsUnit.Pixel);
                }

                int w = cell.Width, h = cell.Height;
                BitmapData data = cell.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
                int stride = data.Stride;
                byte[] buf = new byte[stride * h];
                Marshal.Copy(data.Scan0, buf, 0, buf.Length);

                List<int> rs = new List<int>(), gs = new List<int>(), bs = new List<int>();
                int[][] corners = new int[][] {
                    new int[] { 0, 0 }, new int[] { Math.Max(0, w - 6), 0 },
                    new int[] { 0, Math.Max(0, h - 6) }, new int[] { Math.Max(0, w - 6), Math.Max(0, h - 6) }
                };
                foreach (var c in corners)
                    for (int y = c[1]; y < Math.Min(h, c[1] + 6); y++)
                        for (int x = c[0]; x < Math.Min(w, c[0] + 6); x++)
                        {
                            int idx = y * stride + x * 4;
                            bs.Add(buf[idx]); gs.Add(buf[idx + 1]); rs.Add(buf[idx + 2]);
                        }
                int bgR = Median(rs), bgG = Median(gs), bgB = Median(bs);

                bool[] isBg = new bool[w * h];
                Queue<int> q = new Queue<int>();
                Func<int, bool> matchesBg = (pIdx) =>
                {
                    int x = pIdx % w, y = pIdx / w;
                    int idx = y * stride + x * 4;
                    int b = buf[idx], g = buf[idx + 1], r = buf[idx + 2], a = buf[idx + 3];
                    if (a < 20) return true;
                    double dist = ColorDist(r, g, b, bgR, bgG, bgB);
                    double lum = Luma(r, g, b);
                    int sat = SatSpan(r, g, b);
                    return (dist <= 30.0 && lum > 200.0 && sat < 38);
                };

                for (int x = 0; x < w; x++)
                {
                    if (!isBg[x] && matchesBg(x)) { isBg[x] = true; q.Enqueue(x); }
                    int bot = (h - 1) * w + x;
                    if (!isBg[bot] && matchesBg(bot)) { isBg[bot] = true; q.Enqueue(bot); }
                }
                for (int y = 0; y < h; y++)
                {
                    int left = y * w;
                    if (!isBg[left] && matchesBg(left)) { isBg[left] = true; q.Enqueue(left); }
                    int right = y * w + (w - 1);
                    if (!isBg[right] && matchesBg(right)) { isBg[right] = true; q.Enqueue(right); }
                }
                while (q.Count > 0)
                {
                    int cur = q.Dequeue();
                    int cx = cur % w, cy = cur / w;
                    for (int d = 0; d < 4; d++)
                    {
                        int nx = cx + Dx4[d], ny = cy + Dy4[d];
                        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                        int np = ny * w + nx;
                        if (!isBg[np] && matchesBg(np)) { isBg[np] = true; q.Enqueue(np); }
                    }
                }

                // Clear bg and 2-pass soft-defringe halo (eliminates <8% cream fringe cleanly)
                for (int y = 0; y < h; y++)
                    for (int x = 0; x < w; x++)
                        if (isBg[y * w + x])
                        {
                            int idx = y * stride + x * 4;
                            buf[idx] = 0; buf[idx + 1] = 0; buf[idx + 2] = 0; buf[idx + 3] = 0;
                        }

                for (int pass = 0; pass < 3; pass++)
                {
                    bool[] newlyCleared = new bool[w * h];
                    for (int y = 0; y < h; y++)
                    {
                        for (int x = 0; x < w; x++)
                        {
                            int p = y * w + x;
                            if (isBg[p]) continue;
                            bool adjBg = false;
                            for (int d = 0; d < 4; d++)
                            {
                                int nx = x + Dx4[d], ny = y + Dy4[d];
                                if (nx >= 0 && nx < w && ny >= 0 && ny < h && isBg[ny * w + nx]) { adjBg = true; break; }
                            }
                            if (!adjBg) continue;
                            int idx = y * stride + x * 4;
                            int b = buf[idx], g = buf[idx + 1], r = buf[idx + 2];
                            double dist = ColorDist(r, g, b, bgR, bgG, bgB);
                            double lum = Luma(r, g, b);
                            if (dist < 68.0 && lum > 150.0)
                            {
                                buf[idx] = 0; buf[idx + 1] = 0; buf[idx + 2] = 0; buf[idx + 3] = 0;
                                newlyCleared[p] = true;
                            }
                            else if (dist < 105.0 && lum > 125.0)
                            {
                                buf[idx] = (byte)(b * 0.30);
                                buf[idx + 1] = (byte)(g * 0.30);
                                buf[idx + 2] = (byte)(r * 0.30);
                            }
                        }
                    }
                    for (int i = 0; i < isBg.Length; i++) if (newlyCleared[i]) isBg[i] = true;
                }

                // Tight bounding box
                int minX = w, minY = h, maxX = -1, maxY = -1;
                for (int y = 0; y < h; y++)
                    for (int x = 0; x < w; x++)
                    {
                        if (buf[y * stride + x * 4 + 3] > 24)
                        {
                            if (x < minX) minX = x;
                            if (x > maxX) maxX = x;
                            if (y < minY) minY = y;
                            if (y > maxY) maxY = y;
                        }
                    }

                Marshal.Copy(buf, 0, data.Scan0, buf.Length);
                cell.UnlockBits(data);

                int bw = Math.Max(1, maxX - minX + 1);
                int bh = Math.Max(1, maxY - minY + 1);
                int pad = (int)Math.Round(targetSize * 0.06);
                int fit = targetSize - pad * 2;
                double scale = Math.Min((double)fit / bw, (double)fit / bh);
                int dw = Math.Max(1, (int)Math.Round(bw * scale));
                int dh = Math.Max(1, (int)Math.Round(bh * scale));
                int dx = (targetSize - dw) / 2;
                int dy = (targetSize - dh) / 2;

                using (Bitmap outBmp = new Bitmap(targetSize, targetSize, PixelFormat.Format32bppArgb))
                {
                    using (Graphics og = Graphics.FromImage(outBmp))
                    {
                        og.Clear(Color.Transparent);
                        og.InterpolationMode = InterpolationMode.HighQualityBicubic;
                        og.SmoothingMode = SmoothingMode.HighQuality;
                        og.PixelOffsetMode = PixelOffsetMode.HighQuality;
                        og.DrawImage(cell, new Rectangle(dx, dy, dw, dh), new Rectangle(minX, minY, bw, bh), GraphicsUnit.Pixel);
                    }
                    outBmp.Save(outputPath, ImageFormat.Png);
                }
            }
        }
    }
}
"@

Add-Type -TypeDefinition $csharp -ReferencedAssemblies System.Drawing

$cells = @(
  @{ col = 0; row = 0; name = "parry_node_idle" },
  @{ col = 1; row = 0; name = "parry_node_cue" },
  @{ col = 2; row = 0; name = "parry_node_active" },
  @{ col = 0; row = 1; name = "counter_btn_idle" },
  @{ col = 1; row = 1; name = "counter_btn_cue" },
  @{ col = 2; row = 1; name = "counter_btn_pressed" },
  @{ col = 0; row = 2; name = "counter_btn_done" },
  @{ col = 1; row = 2; name = "counter_btn_wrong" },
  @{ col = 2; row = 2; name = "brace_pip_gem" }
)

foreach ($c in $cells) {
  $outFile = Join-Path $outDir ($c.name + ".png")
  [ParryCounterSlicer]::SliceCell($sheetPath, $c.col, $c.row, 3, 3, $outFile, 128)
  Write-Host ("  [OK] " + $c.name + ".png (128x128)")
}
