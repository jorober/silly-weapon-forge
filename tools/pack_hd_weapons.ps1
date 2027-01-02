# Silly Weapon Forge v3 - HD Cartoon Weapon Cutout, 2x2/3x3/4x4 Sheet Slicer & Incremental Packer
# Windows PowerShell 5.1 + .NET System.Drawing (zero external dependencies)
param(
  [string]$SheetDir = "",
  [string]$RawDir = "",
  [string]$CutoutDir = "",
  [string]$OutJs = "",
  [string]$QaSheetPath = "",
  [int]$TargetSize = 256,
  [switch]$Force,
  [switch]$FullQa,
  [switch]$NoQa,
  [switch]$SkipJs,
  [switch]$WriteJs
)

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $scriptDir
if (-not $SheetDir)    { $SheetDir    = Join-Path $root "assets\hd_weapons_sheets" }
if (-not $RawDir)      { $RawDir      = Join-Path $root "assets\hd_weapons_raw" }
if (-not $CutoutDir)   { $CutoutDir   = Join-Path $root "assets\hd_weapons_cutout" }
if (-not $OutJs)       { $OutJs       = Join-Path $root "src\hd_weapons.js" }
if (-not $QaSheetPath) { $QaSheetPath = Join-Path $root "assets\hd_weapons_qa" }

New-Item -ItemType Directory -Path $SheetDir -Force | Out-Null
New-Item -ItemType Directory -Path $RawDir -Force | Out-Null
New-Item -ItemType Directory -Path $CutoutDir -Force | Out-Null

$csharp = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public static class HdWeaponPacker
{
    private static readonly int[] Dx4 = { -1, 1, 0, 0 };
    private static readonly int[] Dy4 = { 0, 0, -1, 1 };

    private static double ColorDist(int r1, int g1, int b1, int r2, int g2, int b2)
    {
        int dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
        return Math.Sqrt(dr * dr + dg * dg + db * db);
    }

    private static double Luma(int r, int g, int b)
    {
        return 0.299 * r + 0.587 * g + 0.114 * b;
    }

    private static int SatSpan(int r, int g, int b)
    {
        int mx = Math.Max(r, Math.Max(g, b));
        int mn = Math.Min(r, Math.Min(g, b));
        return mx - mn;
    }

    private static int Median(List<int> vals)
    {
        vals.Sort();
        return vals[vals.Count / 2];
    }

    private static byte[] LoadAndCutBackground(string inputPath, out int w, out int h, out int stride, out bool[] isBg, out int removedPocketPixels)
    {
        removedPocketPixels = 0;
        using (Bitmap srcOrig = new Bitmap(inputPath))
        using (Bitmap bmp = new Bitmap(srcOrig.Width, srcOrig.Height, PixelFormat.Format32bppArgb))
        {
            using (Graphics g = Graphics.FromImage(bmp))
            {
                g.DrawImage(srcOrig, 0, 0, srcOrig.Width, srcOrig.Height);
            }

            w = bmp.Width;
            h = bmp.Height;
            Rectangle rect = new Rectangle(0, 0, w, h);
            BitmapData data = bmp.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
            stride = data.Stride;
            byte[] buf = new byte[stride * h];
            Marshal.Copy(data.Scan0, buf, 0, buf.Length);
            bmp.UnlockBits(data);

            // 1. Sample 4 corners (5x5 block each) for median background RGB
            List<int> rs = new List<int>();
            List<int> gs = new List<int>();
            List<int> bs = new List<int>();
            int[][] corners = new int[][] {
                new int[] { 0, 0 },
                new int[] { Math.Max(0, w - 5), 0 },
                new int[] { 0, Math.Max(0, h - 5) },
                new int[] { Math.Max(0, w - 5), Math.Max(0, h - 5) }
            };
            foreach (var c in corners)
            {
                for (int y = c[1]; y < Math.Min(h, c[1] + 5); y++)
                {
                    for (int x = c[0]; x < Math.Min(w, c[0] + 5); x++)
                    {
                        int idx = y * stride + x * 4;
                        bs.Add(buf[idx]);
                        gs.Add(buf[idx + 1]);
                        rs.Add(buf[idx + 2]);
                    }
                }
            }
            int bgR = Median(rs), bgG = Median(gs), bgB = Median(bs);

            // 2. Border 4-connected BFS flood-fill for background & soft floating shadow removal
            isBg = new bool[w * h];
            Queue<int> q = new Queue<int>();

            int localW = w, localH = h, localStride = stride;
            Func<int, bool> matchesBgBorder = (pIdx) =>
            {
                int x = pIdx % localW;
                int y = pIdx / localW;
                int idx = y * localStride + x * 4;
                int b = buf[idx], g = buf[idx + 1], r = buf[idx + 2], a = buf[idx + 3];
                if (a < 20) return true;
                double dist = ColorDist(r, g, b, bgR, bgG, bgB);
                double lum = Luma(r, g, b);
                int sat = SatSpan(r, g, b);
                if (dist <= 32.0 && lum > 195.0 && sat < 42) return true;
                // Also sweep soft blurry warm-grey ground shadows near the bottom of 1x1 renders
                if (y > localH * 0.78 && dist <= 72.0 && lum > 175.0 && sat < 22) return true;
                return false;
            };

            for (int x = 0; x < w; x++)
            {
                int top = x;
                if (!isBg[top] && matchesBgBorder(top)) { isBg[top] = true; q.Enqueue(top); }
                int bot = (h - 1) * w + x;
                if (!isBg[bot] && matchesBgBorder(bot)) { isBg[bot] = true; q.Enqueue(bot); }
            }
            for (int y = 0; y < h; y++)
            {
                int left = y * w;
                if (!isBg[left] && matchesBgBorder(left)) { isBg[left] = true; q.Enqueue(left); }
                int right = y * w + (w - 1);
                if (!isBg[right] && matchesBgBorder(right)) { isBg[right] = true; q.Enqueue(right); }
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
                    if (!isBg[np] && matchesBgBorder(np))
                    {
                        isBg[np] = true;
                        q.Enqueue(np);
                    }
                }
            }

            // 2b. Remove closed interior pockets matching warm #F6F3EC backdrop (only when enclosed by dark ink outlines)
            bool[] pocketVis = new bool[w * h];
            for (int y = 1; y < h - 1; y++)
            {
                for (int x = 1; x < w - 1; x++)
                {
                    int p = y * w + x;
                    if (isBg[p] || pocketVis[p]) continue;
                    int idx = y * stride + x * 4;
                    int b = buf[idx], g = buf[idx + 1], r = buf[idx + 2];
                    double dist = ColorDist(r, g, b, bgR, bgG, bgB);
                    int warmSpan = r - b;
                    if (dist <= 7.5 && warmSpan >= 5 && warmSpan <= 20 && r >= g - 1 && g >= b && Luma(r, g, b) >= 232.0)
                    {
                        int nearBg = 0;
                        for (int oy = -1; oy <= 1; oy++)
                        {
                            for (int ox = -1; ox <= 1; ox++)
                            {
                                if (ox == 0 && oy == 0) continue;
                                int nidx = (y + oy) * stride + (x + ox) * 4;
                                if (ColorDist(buf[nidx + 2], buf[nidx + 1], buf[nidx], bgR, bgG, bgB) <= 10.0) nearBg++;
                            }
                        }
                        if (nearBg >= 7)
                        {
                            Queue<int> pq = new Queue<int>();
                            List<int> pts = new List<int>();
                            HashSet<int> bdrSeen = new HashSet<int>();
                            int bdrTotal = 0;
                            int bdrDark = 0;
                            pocketVis[p] = true;
                            pq.Enqueue(p);
                            while (pq.Count > 0)
                            {
                                int cur = pq.Dequeue();
                                pts.Add(cur);
                                int cx = cur % w, cy = cur / w;
                                for (int d = 0; d < 4; d++)
                                {
                                    int nx = cx + Dx4[d], ny = cy + Dy4[d];
                                    if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                                    int np = ny * w + nx;
                                    if (isBg[np] || pocketVis[np]) continue;
                                    int nidx = ny * stride + nx * 4;
                                    int nb = buf[nidx], ng = buf[nidx + 1], nr = buf[nidx + 2];
                                    double ndist = ColorDist(nr, ng, nb, bgR, bgG, bgB);
                                    int nwarm = nr - nb;
                                    if (ndist <= 11.0 && nwarm >= 4 && nwarm <= 22 && Luma(nr, ng, nb) >= 228.0)
                                    {
                                        pocketVis[np] = true;
                                        pq.Enqueue(np);
                                    }
                                    else if (bdrSeen.Add(np))
                                    {
                                        bdrTotal++;
                                        bool nearDark = Luma(nr, ng, nb) < 135.0;
                                        for (int oy = -3; oy <= 3 && !nearDark; oy++)
                                        {
                                            for (int ox = -3; ox <= 3; ox++)
                                            {
                                                int tx = nx + ox, ty = ny + oy;
                                                if (tx < 0 || tx >= w || ty < 0 || ty >= h) continue;
                                                int tidx = ty * stride + tx * 4;
                                                if (Luma(buf[tidx + 2], buf[tidx + 1], buf[tidx]) < 120.0)
                                                {
                                                    nearDark = true;
                                                    break;
                                                }
                                            }
                                        }
                                        if (nearDark) bdrDark++;
                                    }
                                }
                            }
                            if (bdrTotal > 0 && ((double)bdrDark / bdrTotal) >= 0.82)
                            {
                                foreach (int pt in pts) isBg[pt] = true;
                                removedPocketPixels += pts.Count;
                            }
                        }
                    }
                }
            }

            // Apply initial alpha cutout
            for (int y = 0; y < h; y++)
            {
                for (int x = 0; x < w; x++)
                {
                    if (isBg[y * w + x]) buf[y * stride + x * 4 + 3] = 0;
                }
            }

            // 3. Smooth Alpha Matting + Color Un-Premultiplication on 2px rim adjacent to #F6F3EC bg
            // Eliminates pale/greyish JPEG anti-aliasing crust around dark #120D1D outlines on dark UI.
            bool[] ring1 = new bool[w * h];
            for (int y = 0; y < h; y++)
            {
                for (int x = 0; x < w; x++)
                {
                    int p = y * w + x;
                    if (isBg[p]) continue;
                    if ((x > 0 && isBg[p - 1]) || (x < w - 1 && isBg[p + 1]) ||
                        (y > 0 && isBg[p - w]) || (y < h - 1 && isBg[p + w]))
                    {
                        ring1[p] = true;
                    }
                }
            }
            bool[] ring2 = new bool[w * h];
            for (int y = 0; y < h; y++)
            {
                for (int x = 0; x < w; x++)
                {
                    int p = y * w + x;
                    if (isBg[p] || ring1[p]) continue;
                    if ((x > 0 && ring1[p - 1]) || (x < w - 1 && ring1[p + 1]) ||
                        (y > 0 && ring1[p - w]) || (y < h - 1 && ring1[p + w]))
                    {
                        ring2[p] = true;
                    }
                }
            }

            // Snapshot original RGB so interior color lookups are clean
            byte[] origBuf = (byte[])buf.Clone();
            List<int> clearToBg = new List<int>();

            for (int pass = 0; pass < 2; pass++)
            {
                bool[] targetRing = (pass == 0) ? ring2 : ring1;
                for (int y = 0; y < h; y++)
                {
                    for (int x = 0; x < w; x++)
                    {
                        int p = y * w + x;
                        if (!targetRing[p] || isBg[p]) continue;

                        int idx = y * stride + x * 4;
                        int b = origBuf[idx], g = origBuf[idx + 1], r = origBuf[idx + 2];
                        double distBg = ColorDist(r, g, b, bgR, bgG, bgB);
                        double lum = Luma(r, g, b);
                        int sat = SatSpan(r, g, b);

                        // Find nearest interior pixel (preferring dark ink outline if adjacent)
                        int bestDistSq = int.MaxValue;
                        int fgR = r, fgG = g, fgB = b;
                        bool foundInterior = false;
                        int darkDistSq = int.MaxValue;
                        int dkR = r, dkG = g, dkB = b;
                        bool foundDark = false;

                        for (int oy = -2; oy <= 2; oy++)
                        {
                            int ny = y + oy;
                            if (ny < 0 || ny >= h) continue;
                            for (int ox = -2; ox <= 2; ox++)
                            {
                                int nx = x + ox;
                                if (nx < 0 || nx >= w) continue;
                                int np = ny * w + nx;
                                if (isBg[np] || ring1[np]) continue;
                                if (pass == 0 && ring2[np]) continue;
                                int dSq = ox * ox + oy * oy;
                                int nidx = ny * stride + nx * 4;
                                int nb = origBuf[nidx], ng = origBuf[nidx + 1], nr = origBuf[nidx + 2];
                                if (dSq < bestDistSq)
                                {
                                    bestDistSq = dSq;
                                    fgR = nr; fgG = ng; fgB = nb;
                                    foundInterior = true;
                                }
                                if (Luma(nr, ng, nb) < 105.0 && dSq < darkDistSq)
                                {
                                    darkDistSq = dSq;
                                    dkR = nr; dkG = ng; dkB = nb;
                                    foundDark = true;
                                }
                            }
                        }

                        if (!foundInterior)
                        {
                            if (distBg <= 55.0 && sat < 40 && lum > 155.0) clearToBg.Add(p);
                            continue;
                        }

                        if (foundDark && darkDistSq <= 4 && sat < 48 && lum > 65.0)
                        {
                            fgR = dkR; fgG = dkG; fgB = dkB;
                        }

                        double vR = fgR - bgR, vG = fgG - bgG, vB = fgB - bgB;
                        double vLenSq = vR * vR + vG * vG + vB * vB;
                        if (vLenSq < 900.0) continue; // Interior itself is nearly same color as bg (e.g. white specular)

                        double dR = r - bgR, dG = g - bgG, dB = b - bgB;
                        double t = (dR * vR + dG * vG + dB * vB) / vLenSq;

                        // Measure perpendicular residual from the bg -> fg blend segment
                        double projR = bgR + Math.Max(0.0, Math.Min(1.0, t)) * vR;
                        double projG = bgG + Math.Max(0.0, Math.Min(1.0, t)) * vG;
                        double projB = bgB + Math.Max(0.0, Math.Min(1.0, t)) * vB;
                        double resid = ColorDist(r, g, b, (int)Math.Round(projR), (int)Math.Round(projG), (int)Math.Round(projB));

                        if (t < 0.94 && resid <= 42.0)
                        {
                            if (pass == 0 && t > 0.78) continue; // Keep ring2 mostly opaque unless clearly bg-blended
                            if (t <= 0.14)
                            {
                                clearToBg.Add(p);
                            }
                            else
                            {
                                int newA = (int)Math.Round(Math.Max(0.0, Math.Min(1.0, t)) * 255.0);
                                buf[idx]     = (byte)fgB;
                                buf[idx + 1] = (byte)fgG;
                                buf[idx + 2] = (byte)fgR;
                                buf[idx + 3] = (byte)newA;
                            }
                        }
                        else if (pass == 1 && distBg <= 65.0 && sat < 42 && lum > 148.0 && foundDark)
                        {
                            clearToBg.Add(p);
                        }
                    }
                }
            }
            foreach (int p in clearToBg)
            {
                isBg[p] = true;
                int idx = (p / w) * stride + (p % w) * 4;
                buf[idx + 3] = 0;
            }

            return buf;
        }
    }

    private class CompInfo
    {
        public int Area;
        public int MinX, MaxX, MinY, MaxY;
        public double SumX, SumY, SumLum;
    }

    private static List<CompInfo> LabelComponents(byte[] buf, int w, int h, int stride, bool[] isBg, out int[] labels, out int mainArea)
    {
        labels = new int[w * h];
        List<CompInfo> comps = new List<CompInfo>();
        comps.Add(null); // 1-indexed
        mainArea = 0;

        for (int y = 0; y < h; y++)
        {
            for (int x = 0; x < w; x++)
            {
                int start = y * w + x;
                if (isBg[start] || labels[start] != 0) continue;

                int lbl = comps.Count;
                CompInfo info = new CompInfo { Area = 0, MinX = x, MaxX = x, MinY = y, MaxY = y, SumX = 0, SumY = 0, SumLum = 0 };
                Queue<int> cq = new Queue<int>();
                labels[start] = lbl;
                cq.Enqueue(start);

                while (cq.Count > 0)
                {
                    int cur = cq.Dequeue();
                    int cx = cur % w, cy = cur / w;
                    int idx = cy * stride + cx * 4;
                    info.Area++;
                    info.SumX += cx;
                    info.SumY += cy;
                    info.SumLum += Luma(buf[idx + 2], buf[idx + 1], buf[idx]);
                    if (cx < info.MinX) info.MinX = cx;
                    if (cx > info.MaxX) info.MaxX = cx;
                    if (cy < info.MinY) info.MinY = cy;
                    if (cy > info.MaxY) info.MaxY = cy;

                    for (int d = 0; d < 4; d++)
                    {
                        int nx = cx + Dx4[d], ny = cy + Dy4[d];
                        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                        int np = ny * w + nx;
                        if (!isBg[np] && labels[np] == 0)
                        {
                            labels[np] = lbl;
                            cq.Enqueue(np);
                        }
                    }
                }

                comps.Add(info);
                if (info.Area > mainArea) mainArea = info.Area;
            }
        }
        return comps;
    }

    private static bool IsPaleCreamSpill(int r, int g, int b)
    {
        int sat = SatSpan(r, g, b);
        return (r >= 220 && g >= 214 && b >= 196 && (r - b) <= 36 && sat <= 40);
    }

    private static void DeFringeColorBleed(byte[] oBuf, int size, int stride)
    {
        for (int y = 0; y < size; y++)
        {
            for (int x = 0; x < size; x++)
            {
                int idx = y * stride + x * 4;
                if (oBuf[idx + 3] < 18)
                {
                    oBuf[idx] = 0; oBuf[idx + 1] = 0; oBuf[idx + 2] = 0; oBuf[idx + 3] = 0;
                }
            }
        }

        byte[] copy = (byte[])oBuf.Clone();
        for (int y = 0; y < size; y++)
        {
            for (int x = 0; x < size; x++)
            {
                int idx = y * stride + x * 4;
                byte a = copy[idx + 3];
                if (a == 0 || a >= 245) continue;
                int b = copy[idx], g = copy[idx + 1], r = copy[idx + 2];
                double curLum = Luma(r, g, b);
                bool isCream = IsPaleCreamSpill(r, g, b);

                int bestDistSq = int.MaxValue;
                int bestR = r, bestG = g, bestB = b;
                bool foundNonCream = false;

                int fallbackDistSq = int.MaxValue;
                int fbR = r, fbG = g, fbB = b;
                bool foundOpaque = false;

                for (int oy = -3; oy <= 3; oy++)
                {
                    int ny = y + oy;
                    if (ny < 0 || ny >= size) continue;
                    for (int ox = -3; ox <= 3; ox++)
                    {
                        int nx = x + ox;
                        if (nx < 0 || nx >= size) continue;
                        int nidx = ny * stride + nx * 4;
                        if (copy[nidx + 3] < 240) continue;
                        int dSq = ox * ox + oy * oy;
                        int nb = copy[nidx], ng = copy[nidx + 1], nr = copy[nidx + 2];
                        if (dSq < fallbackDistSq)
                        {
                            fallbackDistSq = dSq;
                            fbR = nr; fbG = ng; fbB = nb;
                            foundOpaque = true;
                        }
                        if (!IsPaleCreamSpill(nr, ng, nb) && dSq < bestDistSq)
                        {
                            bestDistSq = dSq;
                            bestR = nr; bestG = ng; bestB = nb;
                            foundNonCream = true;
                        }
                    }
                }

                // Replace RGB on any cream-contaminated or lighter-than-outline semi-transparent edge pixel
                if (foundNonCream && (isCream || Luma(bestR, bestG, bestB) + 18.0 < curLum))
                {
                    oBuf[idx]     = (byte)bestB;
                    oBuf[idx + 1] = (byte)bestG;
                    oBuf[idx + 2] = (byte)bestR;
                }
                else if (isCream && foundOpaque)
                {
                    oBuf[idx]     = (byte)fbB;
                    oBuf[idx + 1] = (byte)fbG;
                    oBuf[idx + 2] = (byte)fbR;
                }
            }
        }
    }

    private static Bitmap RenderTrimmedSquare(byte[] buf, int w, int h, int stride, bool[] keepMask, int targetSize, string debugName)
    {
        int bbMinX = w, bbMaxX = -1, bbMinY = h, bbMaxY = -1;
        for (int y = 0; y < h; y++)
        {
            for (int x = 0; x < w; x++)
            {
                if (!keepMask[y * w + x]) continue;
                if (x < bbMinX) bbMinX = x;
                if (x > bbMaxX) bbMaxX = x;
                if (y < bbMinY) bbMinY = y;
                if (y > bbMaxY) bbMaxY = y;
            }
        }
        if (bbMaxX < bbMinX || bbMaxY < bbMinY)
        {
            throw new Exception("No foreground pixels remained after cutout for: " + debugName);
        }

        int cropW = bbMaxX - bbMinX + 1;
        int cropH = bbMaxY - bbMinY + 1;
        using (Bitmap sub = new Bitmap(cropW, cropH, PixelFormat.Format32bppArgb))
        {
            BitmapData sd = sub.LockBits(new Rectangle(0, 0, cropW, cropH), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
            byte[] sbuf = new byte[sd.Stride * cropH];
            for (int sy = 0; sy < cropH; sy++)
            {
                int srcY = bbMinY + sy;
                for (int sx = 0; sx < cropW; sx++)
                {
                    int srcX = bbMinX + sx;
                    int p = srcY * w + srcX;
                    if (!keepMask[p]) continue;
                    int srcIdx = srcY * stride + srcX * 4;
                    int dstIdx = sy * sd.Stride + sx * 4;
                    sbuf[dstIdx]     = buf[srcIdx];
                    sbuf[dstIdx + 1] = buf[srcIdx + 1];
                    sbuf[dstIdx + 2] = buf[srcIdx + 2];
                    sbuf[dstIdx + 3] = buf[srcIdx + 3];
                }
            }
            Marshal.Copy(sbuf, 0, sd.Scan0, sbuf.Length);
            sub.UnlockBits(sd);

            int maxSide = Math.Max(cropW, cropH);
            int pad = Math.Max(4, (int)Math.Round(maxSide * 0.055));
            int sqSize = maxSide + pad * 2;
            int drawX = (sqSize - cropW) / 2;
            int drawY = (sqSize - cropH) / 2;

            using (Bitmap square = new Bitmap(sqSize, sqSize, PixelFormat.Format32bppArgb))
            {
                using (Graphics sg = Graphics.FromImage(square))
                {
                    sg.Clear(Color.Transparent);
                    sg.InterpolationMode = InterpolationMode.NearestNeighbor;
                    sg.PixelOffsetMode = PixelOffsetMode.Half;
                    sg.DrawImage(sub, new Rectangle(drawX, drawY, cropW, cropH), new Rectangle(0, 0, cropW, cropH), GraphicsUnit.Pixel);
                }

                // 6. Crisp high-quality HD Cartoon resize to targetSize x targetSize with zero-halo alpha cleanup
                Bitmap outBmp = new Bitmap(targetSize, targetSize, PixelFormat.Format32bppArgb);
                using (Graphics og = Graphics.FromImage(outBmp))
                {
                    og.Clear(Color.Transparent);
                    og.CompositingQuality = CompositingQuality.HighQuality;
                    og.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    og.SmoothingMode = SmoothingMode.HighQuality;
                    og.PixelOffsetMode = PixelOffsetMode.HighQuality;
                    og.DrawImage(square, new Rectangle(0, 0, targetSize, targetSize));
                }

                BitmapData oData = outBmp.LockBits(new Rectangle(0, 0, targetSize, targetSize), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
                byte[] oBuf = new byte[oData.Stride * targetSize];
                Marshal.Copy(oData.Scan0, oBuf, 0, oBuf.Length);
                DeFringeColorBleed(oBuf, targetSize, oData.Stride);
                Marshal.Copy(oBuf, 0, oData.Scan0, oBuf.Length);
                outBmp.UnlockBits(oData);
                return outBmp;
            }
        }
    }

    public static Bitmap ProcessImage(string inputPath, int targetSize, out int removedShadowPixels, out int removedPocketPixels)
    {
        removedShadowPixels = 0;
        int w, h, stride;
        bool[] isBg;
        byte[] buf = LoadAndCutBackground(inputPath, out w, out h, out stride, out isBg, out removedPocketPixels);

        int[] labels;
        int mainArea;
        List<CompInfo> comps = LabelComponents(buf, w, h, stride, isBg, out labels, out mainArea);

        bool[] dropLabel = new bool[comps.Count];
        for (int lbl = 1; lbl < comps.Count; lbl++)
        {
            CompInfo c = comps[lbl];
            if (c.Area <= 10) { dropLabel[lbl] = true; continue; }
            int cw = c.MaxX - c.MinX + 1;
            int ch = c.MaxY - c.MinY + 1;
            double aspect = (double)cw / Math.Max(1.0, (double)ch);
            double avgLum = c.SumLum / c.Area;
            if (c.MinY > h * 0.76 && aspect >= 2.2 && (avgLum < 95.0 || (avgLum > 175.0 && c.Area < mainArea * 0.25)) && c.Area < mainArea * 0.25)
            {
                dropLabel[lbl] = true;
                removedShadowPixels += c.Area;
            }
        }

        bool[] keep = new bool[w * h];
        for (int p = 0; p < w * h; p++)
        {
            if (!isBg[p] && !dropLabel[labels[p]]) keep[p] = true;
        }
        return RenderTrimmedSquare(buf, w, h, stride, keep, targetSize, inputPath);
    }

    private static int FindBestGutter(bool[] isBg, int w, int h, bool horizontal, int minPos, int maxPos, int nominal)
    {
        int bestPos = nominal;
        int bestOcc = int.MaxValue;
        int lo = Math.Max(1, minPos);
        int hi = horizontal ? Math.Min(h - 2, maxPos) : Math.Min(w - 2, maxPos);
        if (lo > hi) return nominal;
        for (int pos = lo; pos <= hi; pos++)
        {
            int occ = 0;
            if (horizontal)
            {
                int rowOff = pos * w;
                for (int x = 0; x < w; x++) if (!isBg[rowOff + x]) occ++;
            }
            else
            {
                for (int y = 0; y < h; y++) if (!isBg[y * w + pos]) occ++;
            }
            if (occ < bestOcc || (occ == bestOcc && Math.Abs(pos - nominal) < Math.Abs(bestPos - nominal)))
            {
                bestOcc = occ;
                bestPos = pos;
            }
        }
        return bestPos;
    }

    private static int FindBand(double val, int[] splits)
    {
        for (int i = 0; i < splits.Length; i++)
        {
            if (val < splits[i]) return i;
        }
        return splits.Length;
    }

    public static Dictionary<string, Bitmap> ProcessSheetGrid(string inputPath, string[] keys, int gridSize, int targetSize, out int removedDividerPixels, out int removedPocketPixels, out bool usedHardSplit)
    {
        if (gridSize < 2 || gridSize > 4)
        {
            throw new ArgumentException("Unsupported gridSize: " + gridSize + " (expected 2, 3, or 4)");
        }
        removedDividerPixels = 0;
        usedHardSplit = false;

        int w, h, stride;
        bool[] isBg;
        byte[] buf = LoadAndCutBackground(inputPath, out w, out h, out stride, out isBg, out removedPocketPixels);

        // 1. Accidental interior divider-line guard
        for (int i = 1; i < gridSize; i++)
        {
            int nomY = (h * i) / gridSize;
            int rStart = Math.Max(0, nomY - (int)(h * 0.045));
            int rEnd = Math.Min(h - 1, nomY + (int)(h * 0.045));
            List<int> divRows = new List<int>();
            for (int y = rStart; y <= rEnd; y++)
            {
                int occ = 0;
                int rowOff = y * w;
                for (int x = 0; x < w; x++) if (!isBg[rowOff + x]) occ++;
                if (occ > w * 0.65) divRows.Add(y);
            }
            if (divRows.Count > 0 && divRows.Count <= 10)
            {
                foreach (int y in divRows)
                {
                    int rowOff = y * w;
                    for (int x = 0; x < w; x++)
                    {
                        int p = rowOff + x;
                        if (!isBg[p]) { isBg[p] = true; buf[y * stride + x * 4 + 3] = 0; removedDividerPixels++; }
                    }
                }
            }

            int nomX = (w * i) / gridSize;
            int cStart = Math.Max(0, nomX - (int)(w * 0.045));
            int cEnd = Math.Min(w - 1, nomX + (int)(w * 0.045));
            List<int> divCols = new List<int>();
            for (int x = cStart; x <= cEnd; x++)
            {
                int occ = 0;
                for (int y = 0; y < h; y++) if (!isBg[y * w + x]) occ++;
                if (occ > h * 0.65) divCols.Add(x);
            }
            if (divCols.Count > 0 && divCols.Count <= 10)
            {
                foreach (int x in divCols)
                {
                    for (int y = 0; y < h; y++)
                    {
                        int p = y * w + x;
                        if (!isBg[p]) { isBg[p] = true; buf[y * stride + x * 4 + 3] = 0; removedDividerPixels++; }
                    }
                }
            }
        }

        // 2. Smart gutter finder around each nominal interior split
        int[] splitX = new int[gridSize - 1];
        int[] splitY = new int[gridSize - 1];
        int halfSearchX = (int)(w * (0.22 / gridSize));
        int halfSearchY = (int)(h * (0.22 / gridSize));
        for (int i = 1; i < gridSize; i++)
        {
            int nomX = (w * i) / gridSize;
            int nomY = (h * i) / gridSize;
            splitX[i - 1] = FindBestGutter(isBg, w, h, false, nomX - halfSearchX, nomX + halfSearchX, nomX);
            splitY[i - 1] = FindBestGutter(isBg, w, h, true, nomY - halfSearchY, nomY + halfSearchY, nomY);
        }

        // 3. Component-centroid cell assignment (with overlap fallback)
        int[] labels;
        int mainArea;
        List<CompInfo> comps = LabelComponents(buf, w, h, stride, isBg, out labels, out mainArea);
        double maxSpanFactor = 1.26 / gridSize;
        for (int lbl = 1; lbl < comps.Count; lbl++)
        {
            CompInfo c = comps[lbl];
            if ((c.MaxX - c.MinX + 1) > w * maxSpanFactor || (c.MaxY - c.MinY + 1) > h * maxSpanFactor)
            {
                usedHardSplit = true;
                break;
            }
        }

        int cellCount = gridSize * gridSize;
        Dictionary<string, Bitmap> results = new Dictionary<string, Bitmap>();
        bool[][] cellMasks = new bool[cellCount][];
        for (int i = 0; i < cellCount; i++) cellMasks[i] = new bool[w * h];

        if (!usedHardSplit)
        {
            int[] cellMainArea = new int[cellCount];
            for (int lbl = 1; lbl < comps.Count; lbl++)
            {
                CompInfo c = comps[lbl];
                if (c.Area <= 10) continue;
                double cx = c.SumX / c.Area;
                double cy = c.SumY / c.Area;
                int col = FindBand(cx, splitX);
                int row = FindBand(cy, splitY);
                int idx = row * gridSize + col;
                if (c.Area > cellMainArea[idx]) cellMainArea[idx] = c.Area;
            }
            bool[] dropShadow = new bool[comps.Count];
            for (int lbl = 1; lbl < comps.Count; lbl++)
            {
                CompInfo c = comps[lbl];
                if (c.Area <= 10) { dropShadow[lbl] = true; continue; }
                double cx = c.SumX / c.Area;
                double cy = c.SumY / c.Area;
                int col = FindBand(cx, splitX);
                int row = FindBand(cy, splitY);
                int idx = row * gridSize + col;
                int cellBaseY = row == 0 ? 0 : splitY[row - 1];
                int cellEndY = row == gridSize - 1 ? h : splitY[row];
                int cellH = Math.Max(1, cellEndY - cellBaseY);
                int cw = c.MaxX - c.MinX + 1;
                int ch = c.MaxY - c.MinY + 1;
                double aspect = (double)cw / Math.Max(1.0, (double)ch);
                double avgLum = c.SumLum / c.Area;
                if (c.MinY > cellBaseY + cellH * 0.80 && aspect >= 2.3 && avgLum < 90.0 && c.Area < cellMainArea[idx] * 0.25)
                {
                    dropShadow[lbl] = true;
                }
            }
            for (int p = 0; p < w * h; p++)
            {
                int lbl = labels[p];
                if (lbl == 0 || dropShadow[lbl]) continue;
                CompInfo c = comps[lbl];
                double cx = c.SumX / c.Area;
                double cy = c.SumY / c.Area;
                int col = FindBand(cx, splitX);
                int row = FindBand(cy, splitY);
                cellMasks[row * gridSize + col][p] = true;
            }
        }
        else
        {
            for (int y = 0; y < h; y++)
            {
                int row = FindBand(y, splitY);
                int rowOff = y * w;
                for (int x = 0; x < w; x++)
                {
                    int p = rowOff + x;
                    if (isBg[p]) continue;
                    int col = FindBand(x, splitX);
                    cellMasks[row * gridSize + col][p] = true;
                }
            }
        }

        for (int i = 0; i < cellCount && i < keys.Length; i++)
        {
            string k = (keys[i] ?? "").Trim();
            if (string.IsNullOrEmpty(k) || k == "_" || k.Equals("skip", StringComparison.OrdinalIgnoreCase)) continue;
            results[k] = RenderTrimmedSquare(buf, w, h, stride, cellMasks[i], targetSize, inputPath + "[" + i + ":" + k + "]");
        }
        return results;
    }

    public static Dictionary<string, Bitmap> ProcessSheet2x2(string inputPath, string[] keys, int targetSize, out int removedDividerPixels, out int removedPocketPixels, out bool usedHardSplit)
    {
        return ProcessSheetGrid(inputPath, keys, 2, targetSize, out removedDividerPixels, out removedPocketPixels, out usedHardSplit);
    }

    public static void BuildQaSheet(List<KeyValuePair<string, Bitmap>> items, string outPath)
    {
        string hdr = items.Count <= 2
            ? "HD CARTOON QA (" + items.Count + " WEAPONS)"
            : "HD CARTOON - DARK UI CUTOUT QA (" + items.Count + " WEAPONS)";
        BuildQaSheet(items, outPath, hdr);
    }

    public static void BuildQaSheet(List<KeyValuePair<string, Bitmap>> items, string outPath, string headerTitle)
    {
        int cols = items.Count > 24 ? 6 : (items.Count > 12 ? Math.Min(5, items.Count) : Math.Min(4, Math.Max(1, items.Count)));
        int rows = (int)Math.Ceiling(items.Count / (double)cols);
        int cellW = 216;
        int cellH = 240;
        int pad = 16;
        int imgW = pad + cols * (cellW + pad);
        int imgH = 48 + pad + rows * (cellH + pad);

        using (Bitmap sheet = new Bitmap(imgW, imgH, PixelFormat.Format32bppArgb))
        using (Graphics g = Graphics.FromImage(sheet))
        {
            g.Clear(Color.FromArgb(20, 16, 32)); // --bg #141020
            g.CompositingQuality = CompositingQuality.HighQuality;
            g.SmoothingMode = SmoothingMode.HighQuality;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;

            using (Font titleFont = new Font("Courier New", items.Count <= 2 ? 12 : 14, FontStyle.Bold))
            using (Font labelFont = new Font("Courier New", 8.5f, FontStyle.Bold))
            using (SolidBrush goldBrush = new SolidBrush(Color.FromArgb(255, 212, 71)))
            using (SolidBrush cardBrush = new SolidBrush(Color.FromArgb(34, 28, 53))) // #221c35
            using (SolidBrush slotBrush = new SolidBrush(Color.FromArgb(20, 15, 36))) // #140f24
            using (Pen borderPen = new Pen(Color.FromArgb(76, 63, 115), 2))
            using (Pen goldPen = new Pen(Color.FromArgb(201, 146, 18), 1))
            {
                g.DrawString(headerTitle, titleFont, goldBrush, pad, 14);

                for (int i = 0; i < items.Count; i++)
                {
                    int col = i % cols;
                    int row = i / cols;
                    int cx = pad + col * (cellW + pad);
                    int cy = 48 + pad + row * (cellH + pad);

                    g.FillRectangle(cardBrush, cx, cy, cellW, cellH);
                    g.DrawRectangle(borderPen, cx, cy, cellW, cellH);

                    int sx = cx + (cellW - 200) / 2;
                    int sy = cy + 10;
                    g.FillRectangle(slotBrush, sx, sy, 200, 200);
                    g.DrawRectangle(goldPen, sx, sy, 200, 200);

                    g.DrawImage(items[i].Value, sx + 4, sy + 4, 192, 192);

                    StringFormat sf = new StringFormat();
                    sf.Alignment = StringAlignment.Center;
                    sf.LineAlignment = StringAlignment.Center;
                    g.DrawString(items[i].Key, labelFont, goldBrush, new RectangleF(cx + 4, sy + 202, cellW - 8, 26), sf);
                }
            }

            Directory.CreateDirectory(Path.GetDirectoryName(outPath));
            sheet.Save(outPath, ImageFormat.Png);
        }
    }
}
"@

Add-Type -TypeDefinition $csharp -ReferencedAssemblies System.Drawing

# Load valid item IDs from src/items.js
$itemsJsPath = Join-Path $root "src\items.js"
if (-not (Test-Path -LiteralPath $itemsJsPath)) {
  throw "Missing src/items.js at: $itemsJsPath"
}
$itemsText = [System.IO.File]::ReadAllText($itemsJsPath, [System.Text.Encoding]::UTF8)
$validItemIds = New-Object 'System.Collections.Generic.HashSet[string]'
foreach ($m in [regex]::Matches($itemsText, 'id:\s*"([a-z0-9_]+)"')) {
  [void]$validItemIds.Add($m.Groups[1].Value)
}
Write-Output ("Loaded {0} valid item IDs from src/items.js" -f $validItemIds.Count)

function Normalize-WeaponKey([string]$rawKey, [string]$contextLabel) {
  $trimmed = ""
  if ($null -ne $rawKey) { $trimmed = $rawKey.Trim() }
  if ([string]::IsNullOrEmpty($trimmed) -or $trimmed -eq "_" -or $trimmed.Equals("skip", [System.StringComparison]::OrdinalIgnoreCase)) {
    return $null
  }
  $parts = $trimmed.Split("+")
  if ($parts.Count -ne 2) {
    [Console]::WriteLine(("[WARN-INVALID] '{0}' in {1} (expected a+b) -> skipped" -f $trimmed, $contextLabel))
    return $null
  }
  $a = $parts[0].Trim()
  $b = $parts[1].Trim()
  if (-not $validItemIds.Contains($a) -or -not $validItemIds.Contains($b) -or $a -eq $b) {
    [Console]::WriteLine(("[WARN-INVALID] '{0}' in {1} -> skipped" -f $trimmed, $contextLabel))
    return $null
  }
  if ([string]::CompareOrdinal($a, $b) -gt 0) {
    $canon = $b + "+" + $a
    [Console]::WriteLine(("[NORM-KEY] {0} -> {1} in {2}" -f $trimmed, $canon, $contextLabel))
    return $canon
  }
  return ($a + "+" + $b)
}

function Register-Winner([hashtable]$winnerMap, [string]$canonKey, [hashtable]$entry, [string]$contextLabel) {
  if ($winnerMap.ContainsKey($canonKey)) {
    $prev = $winnerMap[$canonKey]
    [Console]::WriteLine(("[OVERRIDE-PLAN] {0}: {1} -> {2}" -f $canonKey, $prev.SourceRel, $contextLabel))
  }
  $winnerMap[$canonKey] = $entry
}

$extensions = @(".jpg", ".jpeg", ".png", ".webp")
$winnerMap = @{}
$manifestFileNames = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)

$manifestSheets = @()
$sheetsManifestPath = Join-Path $SheetDir "sheets_manifest.json"
if (Test-Path -LiteralPath $sheetsManifestPath) {
  $manifestRaw = [System.IO.File]::ReadAllText($sheetsManifestPath, [System.Text.Encoding]::UTF8)
  $manifestObj = $manifestRaw | ConvertFrom-Json
  if ($null -ne $manifestObj -and $null -ne $manifestObj.sheets) {
    $manifestSheets = @($manifestObj.sheets)
    foreach ($ms in $manifestSheets) {
      if ($ms.file) { [void]$manifestFileNames.Add([string]$ms.file) }
    }
  }
}

# 1. Legacy self-named sheets in assets/hd_weapons_sheets/ (not listed in sheets_manifest.json)
$sheetFiles = [System.IO.Directory]::GetFiles($SheetDir) |
  Where-Object {
    $ext = [System.IO.Path]::GetExtension($_).ToLowerInvariant()
    $name = [System.IO.Path]::GetFileName($_)
    ($extensions -contains $ext) -and (-not $manifestFileNames.Contains($name))
  } |
  Sort-Object { [System.IO.Path]::GetFileNameWithoutExtension($_) }

foreach ($sf in $sheetFiles) {
  $fileName = [System.IO.Path]::GetFileName($sf)
  $stem = [System.IO.Path]::GetFileNameWithoutExtension($sf)
  $cleanStem = $stem -replace '^z_rev\d+_', ''
  $rawKeys = $cleanStem -split "__"
  $gridSize = 0
  if ($rawKeys.Count -eq 4) { $gridSize = 2 }
  elseif ($rawKeys.Count -eq 9) { $gridSize = 3 }
  elseif ($rawKeys.Count -eq 16) { $gridSize = 4 }
  else {
    Write-Output ("[SKIP-SHEET] Expected 4, 9, or 16 keys separated by '__': " + $fileName)
    continue
  }
  $mtime = [System.IO.File]::GetLastWriteTimeUtc($sf).Ticks
  $rel = "sheets/" + $fileName
  for ($i = 0; $i -lt $rawKeys.Count; $i++) {
    $canon = Normalize-WeaponKey $rawKeys[$i] ($rel + "[" + $i + "]")
    if ($null -eq $canon) { continue }
    Register-Winner $winnerMap $canon @{
      SourcePath = $sf
      SourceRel  = $rel
      Kind       = "sheet"
      Grid       = $gridSize
      CellIndex  = $i
      MtimeTicks = $mtime
    } $rel
  }
}

# 2. Manifest sheets from assets/hd_weapons_sheets/sheets_manifest.json (in array order)
foreach ($ms in $manifestSheets) {
  $fileName = [string]$ms.file
  $gridSize = [int]$ms.grid
  $rawKeys = @($ms.keys)
  $rel = "sheets/" + $fileName
  if ($gridSize -notin @(2, 3, 4)) {
    Write-Output ("[SKIP-MANIFEST] Invalid grid {0} for {1}" -f $gridSize, $fileName)
    continue
  }
  if ($rawKeys.Count -ne ($gridSize * $gridSize)) {
    Write-Output ("[SKIP-MANIFEST] Expected {0} keys for {1}, got {2}" -f ($gridSize * $gridSize), $fileName, $rawKeys.Count)
    continue
  }
  $sf = Join-Path $SheetDir $fileName
  if (-not (Test-Path -LiteralPath $sf)) {
    Write-Output ("[PENDING] {0} (not downloaded yet)" -f $fileName)
    continue
  }
  $mtime = [System.IO.File]::GetLastWriteTimeUtc($sf).Ticks
  for ($i = 0; $i -lt $rawKeys.Count; $i++) {
    $canon = Normalize-WeaponKey ([string]$rawKeys[$i]) ($rel + "[" + $i + "]")
    if ($null -eq $canon) { continue }
    Register-Winner $winnerMap $canon @{
      SourcePath = $sf
      SourceRel  = $rel
      Kind       = "sheet"
      Grid       = $gridSize
      CellIndex  = $i
      MtimeTicks = $mtime
    } $rel
  }
}

# 3. Single-weapon overrides in assets/hd_weapons_raw/ (always win over sheets)
$rawFiles = [System.IO.Directory]::GetFiles($RawDir) |
  Where-Object { $extensions -contains ([System.IO.Path]::GetExtension($_).ToLowerInvariant()) } |
  Sort-Object { [System.IO.Path]::GetFileNameWithoutExtension($_) }

foreach ($rf in $rawFiles) {
  $fileName = [System.IO.Path]::GetFileName($rf)
  $stem = [System.IO.Path]::GetFileNameWithoutExtension($rf)
  $rel = "raw/" + $fileName
  $canon = Normalize-WeaponKey $stem $rel
  if ($null -eq $canon) { continue }
  $mtime = [System.IO.File]::GetLastWriteTimeUtc($rf).Ticks
  Register-Winner $winnerMap $canon @{
    SourcePath = $rf
    SourceRel  = $rel
    Kind       = "raw"
    Grid       = 1
    CellIndex  = 0
    MtimeTicks = $mtime
  } $rel
}

if ($winnerMap.Count -eq 0) {
  throw "No valid weapon sheets or single raw images found!"
}

# 4. Incremental cache check via assets/hd_weapons_cutout/.pack_manifest.json
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$cachePath = Join-Path $CutoutDir ".pack_manifest.json"
$prevCache = @{}
if ((Test-Path -LiteralPath $cachePath) -and (-not $Force)) {
  try {
    $cacheObj = [System.IO.File]::ReadAllText($cachePath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
    if ($null -ne $cacheObj) {
      foreach ($prop in $cacheObj.PSObject.Properties) {
        $prevCache[$prop.Name] = $prop.Value
      }
    }
  } catch {
    Write-Output "[WARN] Failed to parse .pack_manifest.json; rebuilding all cutouts."
    $prevCache = @{}
  }
}

# Remove orphaned cutout PNGs
$existingPngs = [System.IO.Directory]::GetFiles($CutoutDir, "*.png")
$removedOrphans = 0
foreach ($ep in $existingPngs) {
  $stem = [System.IO.Path]::GetFileNameWithoutExtension($ep)
  if (-not $winnerMap.ContainsKey($stem) -and (-not $stem.StartsWith("secret_"))) {
    Remove-Item -LiteralPath $ep -Force
    $removedOrphans++
    Write-Output ("[PRUNE] Removed orphan cutout: " + $stem + ".png")
  }
}

# Identify dirty keys grouped by source path
$dirtyBySource = @{}
$dirtyKeys = New-Object System.Collections.Generic.List[string]
$sortedKeys = @($winnerMap.Keys | Sort-Object)

foreach ($k in $sortedKeys) {
  $w = $winnerMap[$k]
  $outPng = Join-Path $CutoutDir ($k + ".png")
  $isDirty = $true
  if ((-not $Force) -and (Test-Path -LiteralPath $outPng) -and $prevCache.ContainsKey($k)) {
    $pc = $prevCache[$k]
    if ([string]$pc.source -eq [string]$w.SourceRel -and
        [int64]$pc.mtimeTicks -eq [int64]$w.MtimeTicks -and
        [int]$pc.cell -eq [int]$w.CellIndex -and
        [int]$pc.targetSize -eq [int]$TargetSize) {
      $isDirty = $false
    }
  }
  if ($isDirty) {
    $dirtyKeys.Add($k)
    if (-not $dirtyBySource.ContainsKey($w.SourcePath)) {
      $dirtyBySource[$w.SourcePath] = New-Object System.Collections.Generic.List[string]
    }
    $dirtyBySource[$w.SourcePath].Add($k)
  }
}

$slicedSources = 0
$totalDirtyWritten = 0
$sortedDirtySources = @($dirtyBySource.Keys | Sort-Object)
foreach ($srcPath in $sortedDirtySources) {
  $keysForSource = $dirtyBySource[$srcPath]
  $firstEntry = $winnerMap[$keysForSource[0]]
  if ($firstEntry.Kind -eq "sheet") {
    $grid = [int]$firstEntry.Grid
    $cellCount = $grid * $grid
    $effectiveKeys = New-Object string[] $cellCount
    for ($i = 0; $i -lt $cellCount; $i++) { $effectiveKeys[$i] = "skip" }
    foreach ($dk in $keysForSource) {
      $cellIdx = [int]$winnerMap[$dk].CellIndex
      $effectiveKeys[$cellIdx] = $dk
    }
    $divPx = 0
    $pktPx = 0
    $hardSplit = $false
    $dict = [HdWeaponPacker]::ProcessSheetGrid($srcPath, $effectiveKeys, $grid, $TargetSize, [ref]$divPx, [ref]$pktPx, [ref]$hardSplit)
    foreach ($dk in $dict.Keys) {
      $outPng = Join-Path $CutoutDir ($dk + ".png")
      $dict[$dk].Save($outPng, [System.Drawing.Imaging.ImageFormat]::Png)
      $dict[$dk].Dispose()
      $totalDirtyWritten++
    }
    Write-Output ("[SHEET-{0}x{0}] {1} -> sliced {2} dirty (divPx={3}, pocketPx={4}, hardSplit={5})" -f $grid, $firstEntry.SourceRel, $dict.Count, $divPx, $pktPx, $hardSplit)
  } else {
    $dk = $keysForSource[0]
    $shadowPx = 0
    $pktPx = 0
    $bmp = [HdWeaponPacker]::ProcessImage($srcPath, $TargetSize, [ref]$shadowPx, [ref]$pktPx)
    $outPng = Join-Path $CutoutDir ($dk + ".png")
    $bmp.Save($outPng, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    $totalDirtyWritten++
    Write-Output ("[RAW] {0} -> {1} (shadowPx={2}, pocketPx={3})" -f $firstEntry.SourceRel, $dk, $shadowPx, $pktPx)
  }
  $slicedSources++
}

# Persist updated .pack_manifest.json (sorted keys, PS 5.1 safe)
$manifestLines = New-Object System.Collections.Generic.List[string]
foreach ($k in $sortedKeys) {
  $w = $winnerMap[$k]
  $escKey = $k.Replace('\', '\\').Replace('"', '\"')
  $escSrc = ([string]$w.SourceRel).Replace('\', '\\').Replace('"', '\"')
  $manifestLines.Add('  "' + $escKey + '": {"source":"' + $escSrc + '","mtimeTicks":' + $w.MtimeTicks + ',"cell":' + $w.CellIndex + ',"targetSize":' + $TargetSize + '}')
}
$cacheJson = "{`n" + ($manifestLines -join ",`n") + "`n}`n"
[System.IO.File]::WriteAllText($cachePath, $cacheJson, $utf8NoBom)

# Assemble src/hd_weapons.js only when -WriteJs is explicitly passed (build.ps1 uses assets/webp/weapons/; default skips writing 650MB base64 JS)
$shouldWriteJs = $WriteJs.IsPresent -and (-not $SkipJs.IsPresent)
$jsEntries = New-Object System.Collections.Generic.List[string]
$totalPngBytes = 0
if ($shouldWriteJs) {
  foreach ($k in $sortedKeys) {
    $outPng = Join-Path $CutoutDir ($k + ".png")
    $pngBytes = [System.IO.File]::ReadAllBytes($outPng)
    $totalPngBytes += $pngBytes.Length
    $b64 = [Convert]::ToBase64String($pngBytes)
    $jsEntries.Add('  "' + $k + '": "data:image/png;base64,' + $b64 + '"')
  }
}

# Paginated QA contact sheets (72 items/page, 8 cols x 9 rows)
if (-not $NoQa -and $QaSheetPath) {
  $qaKeys = if ($FullQa) { $sortedKeys } else { @($dirtyKeys | Sort-Object) }
  if ($qaKeys.Count -gt 0) {
    $qaPrefix = $QaSheetPath
    if ($qaPrefix.ToLowerInvariant().EndsWith(".png")) {
      $qaPrefix = $qaPrefix.Substring(0, $qaPrefix.Length - 4)
    }
    $qaDir = Split-Path -Parent $qaPrefix
    $qaBase = Split-Path -Leaf $qaPrefix
    if ($qaDir -and -not (Test-Path -LiteralPath $qaDir)) {
      New-Item -ItemType Directory -Path $qaDir -Force | Out-Null
    }
    $oldQa = Get-ChildItem -LiteralPath $qaDir -Filter ($qaBase + "_page*.png") -ErrorAction SilentlyContinue
    foreach ($oq in $oldQa) { Remove-Item -LiteralPath $oq.FullName -Force }

    $perPage = 72
    $totalPages = [int][Math]::Ceiling($qaKeys.Count / [double]$perPage)
    $labelMode = if ($FullQa) { "FULL" } else { "UPDATED" }
    for ($p = 0; $p -lt $totalPages; $p++) {
      $start = $p * $perPage
      $end = [Math]::Min($qaKeys.Count - 1, $start + $perPage - 1)
      $qaItems = New-Object 'System.Collections.Generic.List[System.Collections.Generic.KeyValuePair[string, System.Drawing.Bitmap]]'
      for ($idx = $start; $idx -le $end; $idx++) {
        $qk = $qaKeys[$idx]
        $qp = Join-Path $CutoutDir ($qk + ".png")
        $qbmp = New-Object System.Drawing.Bitmap($qp)
        $qaItems.Add((New-Object 'System.Collections.Generic.KeyValuePair[string, System.Drawing.Bitmap]' ($qk, $qbmp)))
      }
      $pageNum = $p + 1
      $pageOut = "{0}_page{1}.png" -f $qaPrefix, $pageNum
      $hdr = "HD WEAPONS QA ({0}) - PAGE {1}/{2} ({3} ITEMS)" -f $labelMode, $pageNum, $totalPages, $qaItems.Count
      [HdWeaponPacker]::BuildQaSheet($qaItems, $pageOut, $hdr)
      foreach ($kv in $qaItems) { $kv.Value.Dispose() }
      Write-Output ("[QA] Saved -> " + $pageOut)
    }
  } else {
    Write-Output "[QA] Skipped (0 dirty cutouts; pass -FullQa to regenerate all pages)."
  }
}

if ($shouldWriteJs) {
  $jsHeader = @"
/* ============================================================================
   SILLY WEAPON FORGE v3 - SATURDAY-MORNING HD CARTOON WEAPON ART
   Auto-generated by tools/pack_hd_weapons.ps1 from assets/hd_weapons_sheets/ & raw/
   ============================================================================ */

const HD_WEAPON_ART = {
"@
  $jsBody = $jsEntries -join ",`n"
  $jsFull = $jsHeader + "`n" + $jsBody + "`n};`n"
  [System.IO.File]::WriteAllText($OutJs, $jsFull, $utf8NoBom)

  $jsKb = [Math]::Round((Get-Item -LiteralPath $OutJs).Length / 1024, 1)
  $rawPngKb = [Math]::Round($totalPngBytes / 1024, 1)
  Write-Output ("Done! Packed {0} HD weapons ({1} sources sliced, {2} cutouts updated, {3} orphans pruned | raw PNGs: {4} KB, src/hd_weapons.js: {5} KB)" -f $sortedKeys.Count, $slicedSources, $totalDirtyWritten, $removedOrphans, $rawPngKb, $jsKb)
} else {
  Write-Output ("Done! Sliced {0} HD weapons ({1} sources sliced, {2} cutouts updated, {3} orphans pruned | src/hd_weapons.js untouched)" -f $sortedKeys.Count, $slicedSources, $totalDirtyWritten, $removedOrphans)
}
