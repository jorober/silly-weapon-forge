# Silly Weapon Forge v3 - HD Cartoon Customer Portrait Cutout, 3x3 Sheet Slicer & Packer
# Windows PowerShell 5.1 + .NET System.Drawing (zero external dependencies)
param(
  [string]$SheetDir = "",
  [string]$RawDir = "",
  [string]$CutoutDir = "",
  [string]$OutJs = "",
  [string]$QaSheetPath = "",
  [int]$TargetSize = 320
)

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $scriptDir
if (-not $SheetDir)    { $SheetDir    = Join-Path $root "assets\hd_customers_sheets" }
if (-not $RawDir)      { $RawDir      = Join-Path $root "assets\hd_customers_raw" }
if (-not $CutoutDir)   { $CutoutDir   = Join-Path $root "assets\hd_customers_cutout" }
if (-not $OutJs)       { $OutJs       = Join-Path $root "src\hd_customers.js" }
if (-not $QaSheetPath) { $QaSheetPath = Join-Path $root "assets\hd_customers_qa.png" }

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

public static class HdCustomerPacker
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

            isBg = new bool[w * h];
            Queue<int> q = new Queue<int>();

            int localW = w, localStride = stride;
            // Portrait-safe matcher: ONLY match the warm off-white backdrop;
            // NO bottom shadow sweep so white lab coats / collars stay intact!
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
                if (dist <= 28.0 && lum > 205.0 && sat < 36) return true;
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

            // Closed-pocket cream flood sweep (connected-component island removal enclosed by dark ink outlines)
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
                    if (dist <= 7.5 && warmSpan >= 4 && warmSpan <= 20 && r >= g - 1 && g >= b && Luma(r, g, b) >= 232.0)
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
                                        for (int oy = -2; oy <= 2 && !nearDark; oy++)
                                        {
                                            for (int ox = -2; ox <= 2; ox++)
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
                            if (pts.Count >= 22 && bdrTotal > 0 && ((double)bdrDark / bdrTotal) >= 0.82)
                            {
                                foreach (int pt in pts) isBg[pt] = true;
                                removedPocketPixels += pts.Count;
                            }
                        }
                    }
                }
            }

            for (int y = 0; y < h; y++)
            {
                for (int x = 0; x < w; x++)
                {
                    if (isBg[y * w + x]) buf[y * stride + x * 4 + 3] = 0;
                }
            }

            // Gentle 1-pass fringe cleanup against warm cream background edges
            List<int> fringeClear = new List<int>();
            // 3. Smooth Alpha Matting + Color Un-Premultiplication on 2px rim adjacent to #F6F3EC bg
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
                                if (dSq < bestDistSq) { bestDistSq = dSq; fgR = nr; fgG = ng; fgB = nb; foundInterior = true; }
                                if (Luma(nr, ng, nb) < 105.0 && dSq < darkDistSq) { darkDistSq = dSq; dkR = nr; dkG = ng; dkB = nb; foundDark = true; }
                            }
                        }

                        if (!foundInterior) { if (distBg <= 52.0 && sat < 36 && lum > 160.0) clearToBg.Add(p); continue; }
                        if (foundDark && darkDistSq <= 4 && sat < 48 && lum > 65.0) { fgR = dkR; fgG = dkG; fgB = dkB; }

                        double vR = fgR - bgR, vG = fgG - bgG, vB = fgB - bgB;
                        double vLenSq = vR * vR + vG * vG + vB * vB;
                        if (vLenSq < 900.0) continue;

                        double dR = r - bgR, dG = g - bgG, dB = b - bgB;
                        double t = (dR * vR + dG * vG + dB * vB) / vLenSq;
                        double projR = bgR + Math.Max(0.0, Math.Min(1.0, t)) * vR;
                        double projG = bgG + Math.Max(0.0, Math.Min(1.0, t)) * vG;
                        double projB = bgB + Math.Max(0.0, Math.Min(1.0, t)) * vB;
                        double resid = ColorDist(r, g, b, (int)Math.Round(projR), (int)Math.Round(projG), (int)Math.Round(projB));

                        if (t < 0.94 && resid <= 42.0)
                        {
                            if (pass == 0 && t > 0.78) continue;
                            if (t <= 0.14) clearToBg.Add(p);
                            else
                            {
                                buf[idx]     = (byte)fgB;
                                buf[idx + 1] = (byte)fgG;
                                buf[idx + 2] = (byte)fgR;
                                buf[idx + 3] = (byte)Math.Round(Math.Max(0.0, Math.Min(1.0, t)) * 255.0);
                            }
                        }
                        else if (pass == 1 && distBg <= 58.0 && sat < 38 && lum > 158.0 && foundDark) clearToBg.Add(p);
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
        comps.Add(null);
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
                if (oBuf[idx + 3] < 40)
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
                if (a == 0 || a > 220) continue;
                int b = copy[idx], g = copy[idx + 1], r = copy[idx + 2];
                if (!IsPaleCreamSpill(r, g, b)) continue;

                int bestDistSq = int.MaxValue;
                int bestR = r, bestG = g, bestB = b;
                bool foundNonCream = false;

                int fallbackDistSq = int.MaxValue;
                int fbR = r, fbG = g, fbB = b;
                bool foundOpaque = false;

                for (int oy = -4; oy <= 4; oy++)
                {
                    int ny = y + oy;
                    if (ny < 0 || ny >= size) continue;
                    for (int ox = -4; ox <= 4; ox++)
                    {
                        int nx = x + ox;
                        if (nx < 0 || nx >= size) continue;
                        int nidx = ny * stride + nx * 4;
                        if (copy[nidx + 3] <= 220) continue;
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

                if (foundNonCream)
                {
                    oBuf[idx]     = (byte)bestB;
                    oBuf[idx + 1] = (byte)bestG;
                    oBuf[idx + 2] = (byte)bestR;
                }
                else if (foundOpaque)
                {
                    oBuf[idx]     = (byte)fbB;
                    oBuf[idx + 1] = (byte)fbG;
                    oBuf[idx + 2] = (byte)fbR;
                }
            }
        }

        for (int y = 0; y < size; y++)
        {
            for (int x = 0; x < size; x++)
            {
                int idx = y * stride + x * 4;
                if (oBuf[idx + 3] >= 210) oBuf[idx + 3] = 255;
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
            int pad = Math.Max(3, (int)Math.Round(maxSide * 0.04));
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

    public static Bitmap ProcessImage(string inputPath, int targetSize, out int removedPocketPixels)
    {
        int w, h, stride;
        bool[] isBg;
        byte[] buf = LoadAndCutBackground(inputPath, out w, out h, out stride, out isBg, out removedPocketPixels);

        int[] labels;
        int mainArea;
        List<CompInfo> comps = LabelComponents(buf, w, h, stride, isBg, out labels, out mainArea);

        bool[] dropLabel = new bool[comps.Count];
        for (int lbl = 1; lbl < comps.Count; lbl++)
        {
            if (comps[lbl].Area <= 10) dropLabel[lbl] = true;
        }

        bool[] keep = new bool[w * h];
        for (int p = 0; p < w * h; p++)
        {
            if (!isBg[p] && !dropLabel[labels[p]]) keep[p] = true;
        }
        return RenderTrimmedSquare(buf, w, h, stride, keep, targetSize, inputPath);
    }

    private static int FindBestGutter(bool[] isBg, int len, int otherLen, bool isHorizontal, int minIdx, int maxIdx, int nominalIdx)
    {
        int best = nominalIdx;
        int bestOcc = int.MaxValue;
        for (int i = minIdx; i <= maxIdx; i++)
        {
            int occ = 0;
            if (isHorizontal)
            {
                for (int x = 0; x < otherLen; x++) if (!isBg[i * otherLen + x]) occ++;
            }
            else
            {
                for (int y = 0; y < otherLen; y++) if (!isBg[y * len + i]) occ++;
            }
            if (occ < bestOcc || (occ == bestOcc && Math.Abs(i - nominalIdx) < Math.Abs(best - nominalIdx)))
            {
                bestOcc = occ;
                best = i;
            }
        }
        return best;
    }

    public static Dictionary<string, Bitmap> ProcessSheet2x2(string inputPath, string[] keys, int targetSize, out int removedDividerPixels, out int removedPocketPixels, out bool usedHardSplit)
    {
        removedDividerPixels = 0;
        usedHardSplit = false;

        int w, h, stride;
        bool[] isBg;
        byte[] buf = LoadAndCutBackground(inputPath, out w, out h, out stride, out isBg, out removedPocketPixels);

        int splitX = FindBestGutter(isBg, w, h, false, (int)(w * 0.42), (int)(w * 0.58), w / 2);
        int splitY = FindBestGutter(isBg, h, w, true,  (int)(h * 0.42), (int)(h * 0.58), h / 2);

        int[] labels;
        int mainArea;
        List<CompInfo> comps = LabelComponents(buf, w, h, stride, isBg, out labels, out mainArea);
        for (int lbl = 1; lbl < comps.Count; lbl++)
        {
            CompInfo c = comps[lbl];
            if ((c.MaxX - c.MinX + 1) > w * 0.60 || (c.MaxY - c.MinY + 1) > h * 0.60)
            {
                usedHardSplit = true;
                break;
            }
        }

        Dictionary<string, Bitmap> results = new Dictionary<string, Bitmap>();
        bool[][] cellMasks = new bool[4][];
        for (int cIdx = 0; cIdx < 4; cIdx++) cellMasks[cIdx] = new bool[w * h];

        if (!usedHardSplit)
        {
            for (int p = 0; p < w * h; p++)
            {
                int lbl = labels[p];
                if (lbl == 0) continue;
                CompInfo c = comps[lbl];
                if (c.Area <= 8) continue;
                double cx = c.SumX / c.Area;
                double cy = c.SumY / c.Area;
                int col = cx < splitX ? 0 : 1;
                int row = cy < splitY ? 0 : 1;
                cellMasks[row * 2 + col][p] = true;
            }
        }
        else
        {
            for (int y = 0; y < h; y++)
            {
                int row = y < splitY ? 0 : 1;
                for (int x = 0; x < w; x++)
                {
                    int p = y * w + x;
                    if (isBg[p]) continue;
                    int col = x < splitX ? 0 : 1;
                    cellMasks[row * 2 + col][p] = true;
                }
            }
        }

        for (int i = 0; i < 4 && i < keys.Length; i++)
        {
            string k = (keys[i] ?? "").Trim();
            if (string.IsNullOrEmpty(k) || k == "_" || k.Equals("skip", StringComparison.OrdinalIgnoreCase)) continue;
            results[k] = RenderTrimmedSquare(buf, w, h, stride, cellMasks[i], targetSize, inputPath + "[" + i + ":" + k + "]");
        }
        return results;
    }

    public static Dictionary<string, Bitmap> ProcessSheet3x3(string inputPath, string[] keys, int targetSize, out int removedDividerPixels, out int removedPocketPixels, out bool usedHardSplit)
    {
        removedDividerPixels = 0;
        usedHardSplit = false;

        int w, h, stride;
        bool[] isBg;
        byte[] buf = LoadAndCutBackground(inputPath, out w, out h, out stride, out isBg, out removedPocketPixels);

        int[][] yBands = new int[][] {
            new int[] { (int)(h * 0.29), (int)(h * 0.38) },
            new int[] { (int)(h * 0.62), (int)(h * 0.71) }
        };
        foreach (var band in yBands)
        {
            List<int> divRows = new List<int>();
            for (int y = band[0]; y <= band[1]; y++)
            {
                int occ = 0;
                for (int x = 0; x < w; x++) if (!isBg[y * w + x]) occ++;
                if (occ > w * 0.65) divRows.Add(y);
            }
            if (divRows.Count > 0 && divRows.Count <= 10)
            {
                foreach (int y in divRows)
                {
                    for (int x = 0; x < w; x++)
                    {
                        int p = y * w + x;
                        if (!isBg[p]) { isBg[p] = true; buf[y * stride + x * 4 + 3] = 0; removedDividerPixels++; }
                    }
                }
            }
        }
        int[][] xBands = new int[][] {
            new int[] { (int)(w * 0.29), (int)(w * 0.38) },
            new int[] { (int)(w * 0.62), (int)(w * 0.71) }
        };
        foreach (var band in xBands)
        {
            List<int> divCols = new List<int>();
            for (int x = band[0]; x <= band[1]; x++)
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

        int splitX1 = FindBestGutter(isBg, w, h, false, (int)(w * 0.26), (int)(w * 0.40), w / 3);
        int splitX2 = FindBestGutter(isBg, w, h, false, (int)(w * 0.60), (int)(w * 0.74), (w * 2) / 3);
        int splitY1 = FindBestGutter(isBg, h, w, true,  (int)(h * 0.26), (int)(h * 0.40), h / 3);
        int splitY2 = FindBestGutter(isBg, h, w, true,  (int)(h * 0.60), (int)(h * 0.74), (h * 2) / 3);

        int[] labels;
        int mainArea;
        List<CompInfo> comps = LabelComponents(buf, w, h, stride, isBg, out labels, out mainArea);
        for (int lbl = 1; lbl < comps.Count; lbl++)
        {
            CompInfo c = comps[lbl];
            if ((c.MaxX - c.MinX + 1) > w * 0.42 || (c.MaxY - c.MinY + 1) > h * 0.42)
            {
                usedHardSplit = true;
                break;
            }
        }

        Dictionary<string, Bitmap> results = new Dictionary<string, Bitmap>();
        bool[][] cellMasks = new bool[9][];
        for (int cIdx = 0; cIdx < 9; cIdx++) cellMasks[cIdx] = new bool[w * h];

        if (!usedHardSplit)
        {
            for (int p = 0; p < w * h; p++)
            {
                int lbl = labels[p];
                if (lbl == 0) continue;
                CompInfo c = comps[lbl];
                if (c.Area <= 8) continue;
                double cx = c.SumX / c.Area;
                double cy = c.SumY / c.Area;
                int col = cx < splitX1 ? 0 : (cx < splitX2 ? 1 : 2);
                int row = cy < splitY1 ? 0 : (cy < splitY2 ? 1 : 2);
                cellMasks[row * 3 + col][p] = true;
            }
        }
        else
        {
            for (int y = 0; y < h; y++)
            {
                int row = y < splitY1 ? 0 : (y < splitY2 ? 1 : 2);
                for (int x = 0; x < w; x++)
                {
                    int p = y * w + x;
                    if (isBg[p]) continue;
                    int col = x < splitX1 ? 0 : (x < splitX2 ? 1 : 2);
                    cellMasks[row * 3 + col][p] = true;
                }
            }
        }

        for (int i = 0; i < 9 && i < keys.Length; i++)
        {
            string k = (keys[i] ?? "").Trim();
            if (string.IsNullOrEmpty(k) || k == "_" || k.Equals("skip", StringComparison.OrdinalIgnoreCase)) continue;
            results[k] = RenderTrimmedSquare(buf, w, h, stride, cellMasks[i], targetSize, inputPath + "[" + i + ":" + k + "]");
        }
        return results;
    }

    public static void BuildQaSheet(List<KeyValuePair<string, Bitmap>> items, string outPath)
    {
        int cols = items.Count > 10 ? 4 : Math.Min(5, Math.Max(1, items.Count));
        int rows = (int)Math.Ceiling(items.Count / (double)cols);
        int cellW = 160;
        int cellH = 180;
        int pad = 14;
        int imgW = pad + cols * (cellW + pad);
        int imgH = 44 + pad + rows * (cellH + pad);

        using (Bitmap sheet = new Bitmap(imgW, imgH, PixelFormat.Format32bppArgb))
        using (Graphics g = Graphics.FromImage(sheet))
        {
            g.Clear(Color.FromArgb(23, 25, 35));
            g.SmoothingMode = SmoothingMode.HighQuality;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;

            using (Font titleFont = new Font("Segoe UI", 13, FontStyle.Bold))
            using (Font labelFont = new Font("Segoe UI", 9, FontStyle.Bold))
            using (SolidBrush goldBrush = new SolidBrush(Color.FromArgb(255, 202, 58)))
            using (SolidBrush cardBrush = new SolidBrush(Color.FromArgb(34, 37, 51)))
            using (SolidBrush slotBrush = new SolidBrush(Color.FromArgb(21, 24, 36)))
            using (Pen borderPen = new Pen(Color.FromArgb(86, 94, 125), 2))
            using (Pen goldPen = new Pen(Color.FromArgb(196, 142, 14), 1))
            {
                string hdr = "HD CHIBI CUSTOMER PORTRAITS - DARK UI CUTOUT QA (" + items.Count + " PORTRAITS)";
                g.DrawString(hdr, titleFont, goldBrush, pad, 12);

                for (int i = 0; i < items.Count; i++)
                {
                    int col = i % cols;
                    int row = i / cols;
                    int cx = pad + col * (cellW + pad);
                    int cy = 44 + pad + row * (cellH + pad);

                    g.FillRectangle(cardBrush, cx, cy, cellW, cellH);
                    g.DrawRectangle(borderPen, cx, cy, cellW, cellH);

                    int sx = cx + (cellW - 136) / 2;
                    int sy = cy + 10;
                    g.FillRectangle(slotBrush, sx, sy, 136, 136);
                    g.DrawRectangle(goldPen, sx, sy, 136, 136);

                    g.DrawImage(items[i].Value, sx + 4, sy + 4, 128, 128);

                    StringFormat sf = new StringFormat();
                    sf.Alignment = StringAlignment.Center;
                    sf.LineAlignment = StringAlignment.Center;
                    g.DrawString(items[i].Key, labelFont, goldBrush, new RectangleF(cx + 4, sy + 138, cellW - 8, 28), sf);
                }
            }

            Directory.CreateDirectory(Path.GetDirectoryName(outPath));
            sheet.Save(outPath, ImageFormat.Png);
        }
    }
}
"@

Add-Type -TypeDefinition $csharp -ReferencedAssemblies System.Drawing

$extensions = @(".jpg", ".jpeg", ".png", ".webp")
$packedBitmaps = @{}

$sheetFiles = [System.IO.Directory]::GetFiles($SheetDir) |
  Where-Object { $extensions -contains ([System.IO.Path]::GetExtension($_).ToLowerInvariant()) } |
  Sort-Object { [System.IO.Path]::GetFileNameWithoutExtension($_) }

foreach ($sf in $sheetFiles) {
  $stem = [System.IO.Path]::GetFileNameWithoutExtension($sf)
  $keys = $stem -split "__"
  $divPx = 0
  $pktPx = 0
  $hardSplit = $false
  if ($keys.Count -eq 4) {
    $dict = [HdCustomerPacker]::ProcessSheet2x2($sf, $keys, $TargetSize, [ref]$divPx, [ref]$pktPx, [ref]$hardSplit)
    foreach ($k in $dict.Keys) {
      if ($packedBitmaps.ContainsKey($k)) { $packedBitmaps[$k].Dispose() }
      $packedBitmaps[$k] = $dict[$k]
    }
    Write-Output ("[SHEET-2x2] {0} -> sliced {1} (divPx={2}, pocketPx={3}, hardSplit={4})" -f $stem, $dict.Count, $divPx, $pktPx, $hardSplit)
  } elseif ($keys.Count -eq 9) {
    $dict = [HdCustomerPacker]::ProcessSheet3x3($sf, $keys, $TargetSize, [ref]$divPx, [ref]$pktPx, [ref]$hardSplit)
    foreach ($k in $dict.Keys) {
      if ($packedBitmaps.ContainsKey($k)) { $packedBitmaps[$k].Dispose() }
      $packedBitmaps[$k] = $dict[$k]
    }
    Write-Output ("[SHEET-3x3] {0} -> sliced {1} (divPx={2}, pocketPx={3}, hardSplit={4})" -f $stem, $dict.Count, $divPx, $pktPx, $hardSplit)
  } else {
    Write-Output ("[SKIP-SHEET] Expected 4 or 9 keys separated by '__': " + $stem)
    continue
  }
}

$rawFiles = [System.IO.Directory]::GetFiles($RawDir) |
  Where-Object { $extensions -contains ([System.IO.Path]::GetExtension($_).ToLowerInvariant()) } |
  Sort-Object { [System.IO.Path]::GetFileNameWithoutExtension($_) }

foreach ($file in $rawFiles) {
  $custKey = [System.IO.Path]::GetFileNameWithoutExtension($file)
  $pocketPx = 0
  $bmp = [HdCustomerPacker]::ProcessImage($file, $TargetSize, [ref]$pocketPx)
  if ($packedBitmaps.ContainsKey($custKey)) {
    $packedBitmaps[$custKey].Dispose()
    Write-Output ("[OVERRIDE] {0} from hd_customers_raw/ (pocketPx={1})" -f $custKey, $pocketPx)
  } else {
    Write-Output ("[SINGLE] {0} (pocketPx={1})" -f $custKey, $pocketPx)
  }
  $packedBitmaps[$custKey] = $bmp
}

if ($packedBitmaps.Count -eq 0) {
  throw "No customer portrait sheets or raw images found!"
}

$sortedKeys = $packedBitmaps.Keys | Sort-Object
$jsEntries = New-Object System.Collections.Generic.List[string]
$qaItems = New-Object 'System.Collections.Generic.List[System.Collections.Generic.KeyValuePair[string, System.Drawing.Bitmap]]'
$totalPngBytes = 0

foreach ($k in $sortedKeys) {
  $bmp = $packedBitmaps[$k]
  $outPng = Join-Path $CutoutDir ($k + ".png")
  $bmp.Save($outPng, [System.Drawing.Imaging.ImageFormat]::Png)

  $pngBytes = [System.IO.File]::ReadAllBytes($outPng)
  $totalPngBytes += $pngBytes.Length
  $b64 = [Convert]::ToBase64String($pngBytes)
  $jsEntries.Add('  "' + $k + '": "data:image/png;base64,' + $b64 + '"')
  $qaItems.Add((New-Object 'System.Collections.Generic.KeyValuePair[string, System.Drawing.Bitmap]' ($k, $bmp)))
}

if ($QaSheetPath) {
  [HdCustomerPacker]::BuildQaSheet($qaItems, $QaSheetPath)
  Write-Output ("[QA] Saved Dark-UI contact sheet -> " + $QaSheetPath)
}

foreach ($kv in $qaItems) { $kv.Value.Dispose() }

$jsHeader = @"
/* ============================================================================
   SILLY WEAPON FORGE v3 - SATURDAY-MORNING HD CARTOON CUSTOMER PORTRAITS
   Auto-generated by tools/pack_hd_customers.ps1 from assets/hd_customers_sheets/ & raw/
   ============================================================================ */

const HD_CUSTOMER_ART = {
"@
$jsBody = $jsEntries -join ",`n"
$jsFull = $jsHeader + "`n" + $jsBody + "`n};`n"
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($OutJs, $jsFull, $utf8NoBom)

$jsKb = [Math]::Round((Get-Item -LiteralPath $OutJs).Length / 1024, 1)
$rawPngKb = [Math]::Round($totalPngBytes / 1024, 1)
Write-Output ("Done! Packed {0} HD customer portraits (raw PNGs: {1} KB, src/hd_customers.js: {2} KB)" -f $sortedKeys.Count, $rawPngKb, $jsKb)
