# Silly Weapon Forge v2 - HD Pixel Weapon Cutout, 2x2 Sheet Slicer & Packer
# Windows PowerShell 5.1 + .NET System.Drawing (zero external dependencies)
param(
  [string]$SheetDir = "",
  [string]$RawDir = "",
  [string]$CutoutDir = "",
  [string]$OutJs = "",
  [string]$QaSheetPath = "C:\Users\Josh\.gemini\antigravity\brain\a4192457-0c45-43ac-a9bd-93ebe1e3267e\phase2_hd_cartoon_dark_qa_sheet.png",
  [int]$TargetSize = 160
)

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $scriptDir
if (-not $SheetDir)  { $SheetDir  = Join-Path $root "assets\hd_weapons_sheets" }
if (-not $RawDir)    { $RawDir    = Join-Path $root "assets\hd_weapons_raw" }
if (-not $CutoutDir) { $CutoutDir = Join-Path $root "assets\hd_weapons_cutout" }
if (-not $OutJs)     { $OutJs     = Join-Path $root "src\hd_weapons.js" }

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

            // 2b. Remove closed interior pockets matching warm #F6F3EC backdrop (chain links, handle loops, etc.)
            for (int y = 1; y < h - 1; y++)
            {
                for (int x = 1; x < w - 1; x++)
                {
                    int p = y * w + x;
                    if (isBg[p]) continue;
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
                            isBg[p] = true;
                            pq.Enqueue(p);
                            removedPocketPixels++;
                            while (pq.Count > 0)
                            {
                                int cur = pq.Dequeue();
                                int cx = cur % w, cy = cur / w;
                                for (int d = 0; d < 4; d++)
                                {
                                    int nx = cx + Dx4[d], ny = cy + Dy4[d];
                                    if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                                    int np = ny * w + nx;
                                    if (isBg[np]) continue;
                                    int nidx = ny * stride + nx * 4;
                                    int nb = buf[nidx], ng = buf[nidx + 1], nr = buf[nidx + 2];
                                    double ndist = ColorDist(nr, ng, nb, bgR, bgG, bgB);
                                    int nwarm = nr - nb;
                                    if (ndist <= 11.0 && nwarm >= 4 && nwarm <= 22 && Luma(nr, ng, nb) >= 228.0)
                                    {
                                        isBg[np] = true;
                                        pq.Enqueue(np);
                                        removedPocketPixels++;
                                    }
                                }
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

            // 3. Zero-halo JPEG fringe cleanup (1 pass on pixels 4-adjacent to transparent bg)
            List<int> fringeClear = new List<int>();
            for (int y = 0; y < h; y++)
            {
                for (int x = 0; x < w; x++)
                {
                    int p = y * w + x;
                    if (isBg[p]) continue;
                    bool touchesBg =
                        (x > 0 && isBg[p - 1]) || (x < w - 1 && isBg[p + 1]) ||
                        (y > 0 && isBg[p - w]) || (y < h - 1 && isBg[p + w]);
                    if (!touchesBg) continue;

                    int idx = y * stride + x * 4;
                    int b = buf[idx], g = buf[idx + 1], r = buf[idx + 2];
                    double dist = ColorDist(r, g, b, bgR, bgG, bgB);
                    double lum = Luma(r, g, b);
                    int sat = SatSpan(r, g, b);
                    if (dist <= 60.0 && sat < 38 && lum > 152.0)
                    {
                        bool touchesDark = false;
                        for (int oy = -1; oy <= 1 && !touchesDark; oy++)
                        {
                            for (int ox = -1; ox <= 1; ox++)
                            {
                                int nx = x + ox, ny = y + oy;
                                if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                                int np = ny * w + nx;
                                if (isBg[np]) continue;
                                int nidx = ny * stride + nx * 4;
                                if (Luma(buf[nidx + 2], buf[nidx + 1], buf[nidx]) < 95.0)
                                {
                                    touchesDark = true;
                                    break;
                                }
                            }
                        }
                        if (touchesDark) fringeClear.Add(p);
                    }
                }
            }
            foreach (int p in fringeClear)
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
                    sbuf[dstIdx + 3] = 255;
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
                for (int y = 0; y < targetSize; y++)
                {
                    for (int x = 0; x < targetSize; x++)
                    {
                        int idx = y * oData.Stride + x * 4;
                        byte a = oBuf[idx + 3];
                        if (a < 70)
                        {
                            oBuf[idx] = 0; oBuf[idx + 1] = 0; oBuf[idx + 2] = 0; oBuf[idx + 3] = 0;
                        }
                        else if (a >= 210)
                        {
                            oBuf[idx + 3] = 255;
                        }
                    }
                }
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

    public static Dictionary<string, Bitmap> ProcessSheet2x2(string inputPath, string[] keys, int targetSize, out int removedDividerPixels, out int removedPocketPixels, out bool usedHardSplit)
    {
        removedDividerPixels = 0;
        usedHardSplit = false;

        int w, h, stride;
        bool[] isBg;
        byte[] buf = LoadAndCutBackground(inputPath, out w, out h, out stride, out isBg, out removedPocketPixels);

        // 1. Accidental center divider-line guard (rows in 45..55% height or cols in 45..55% width spanning >65%)
        int rStart = (int)(h * 0.45), rEnd = (int)(h * 0.55);
        int cStart = (int)(w * 0.45), cEnd = (int)(w * 0.55);
        List<int> divRows = new List<int>();
        for (int y = rStart; y <= rEnd; y++)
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

        // 2. Smart gutter finder in [42%..58%] with fewest opaque pixels (tie-break closest to center)
        int gxMin = (int)(w * 0.42), gxMax = (int)(w * 0.58);
        int splitX = w / 2, bestXOcc = int.MaxValue;
        for (int x = gxMin; x <= gxMax; x++)
        {
            int occ = 0;
            for (int y = 0; y < h; y++) if (!isBg[y * w + x]) occ++;
            if (occ < bestXOcc || (occ == bestXOcc && Math.Abs(x - w / 2) < Math.Abs(splitX - w / 2)))
            {
                bestXOcc = occ;
                splitX = x;
            }
        }
        int gyMin = (int)(h * 0.42), gyMax = (int)(h * 0.58);
        int splitY = h / 2, bestYOcc = int.MaxValue;
        for (int y = gyMin; y <= gyMax; y++)
        {
            int occ = 0;
            for (int x = 0; x < w; x++) if (!isBg[y * w + x]) occ++;
            if (occ < bestYOcc || (occ == bestYOcc && Math.Abs(y - h / 2) < Math.Abs(splitY - h / 2)))
            {
                bestYOcc = occ;
                splitY = y;
            }
        }

        // 3. Component-centroid quadrant assignment (with overlap fallback)
        int[] labels;
        int mainArea;
        List<CompInfo> comps = LabelComponents(buf, w, h, stride, isBg, out labels, out mainArea);
        for (int lbl = 1; lbl < comps.Count; lbl++)
        {
            CompInfo c = comps[lbl];
            if ((c.MaxX - c.MinX + 1) > w * 0.62 || (c.MaxY - c.MinY + 1) > h * 0.62)
            {
                usedHardSplit = true;
                break;
            }
        }

        Dictionary<string, Bitmap> results = new Dictionary<string, Bitmap>();
        bool[][] quadMasks = new bool[4][];
        for (int q = 0; q < 4; q++) quadMasks[q] = new bool[w * h];

        if (!usedHardSplit)
        {
            int[] qMainArea = new int[4];
            for (int lbl = 1; lbl < comps.Count; lbl++)
            {
                CompInfo c = comps[lbl];
                if (c.Area <= 10) continue;
                double cx = c.SumX / c.Area;
                double cy = c.SumY / c.Area;
                int q = (cx >= splitX ? 1 : 0) + (cy >= splitY ? 2 : 0);
                if (c.Area > qMainArea[q]) qMainArea[q] = c.Area;
            }
            bool[] dropShadow = new bool[comps.Count];
            for (int lbl = 1; lbl < comps.Count; lbl++)
            {
                CompInfo c = comps[lbl];
                if (c.Area <= 10) { dropShadow[lbl] = true; continue; }
                double cx = c.SumX / c.Area;
                double cy = c.SumY / c.Area;
                int q = (cx >= splitX ? 1 : 0) + (cy >= splitY ? 2 : 0);
                int qBaseY = (q >= 2 ? splitY : 0);
                int qH = (q >= 2 ? (h - splitY) : splitY);
                int cw = c.MaxX - c.MinX + 1;
                int ch = c.MaxY - c.MinY + 1;
                double aspect = (double)cw / Math.Max(1.0, (double)ch);
                double avgLum = c.SumLum / c.Area;
                if (c.MinY > qBaseY + qH * 0.80 && aspect >= 2.3 && avgLum < 90.0 && c.Area < qMainArea[q] * 0.25)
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
                int q = (cx >= splitX ? 1 : 0) + (cy >= splitY ? 2 : 0);
                quadMasks[q][p] = true;
            }
        }
        else
        {
            for (int y = 0; y < h; y++)
            {
                for (int x = 0; x < w; x++)
                {
                    int p = y * w + x;
                    if (isBg[p]) continue;
                    int q = (x >= splitX ? 1 : 0) + (y >= splitY ? 2 : 0);
                    quadMasks[q][p] = true;
                }
            }
        }

        for (int q = 0; q < 4 && q < keys.Length; q++)
        {
            string k = (keys[q] ?? "").Trim();
            if (string.IsNullOrEmpty(k) || k == "_" || k.Equals("skip", StringComparison.OrdinalIgnoreCase)) continue;
            results[k] = RenderTrimmedSquare(buf, w, h, stride, quadMasks[q], targetSize, inputPath + "[" + q + ":" + k + "]");
        }
        return results;
    }

    public static void BuildQaSheet(List<KeyValuePair<string, Bitmap>> items, string outPath)
    {
        int cols = items.Count > 12 ? Math.Min(6, items.Count) : Math.Min(4, Math.Max(1, items.Count));
        int rows = (int)Math.Ceiling(items.Count / (double)cols);
        int cellW = 160;
        int cellH = 180;
        int pad = 14;
        int imgW = pad + cols * (cellW + pad);
        int imgH = 44 + pad + rows * (cellH + pad);

        using (Bitmap sheet = new Bitmap(imgW, imgH, PixelFormat.Format32bppArgb))
        using (Graphics g = Graphics.FromImage(sheet))
        {
            g.Clear(Color.FromArgb(20, 16, 32)); // --bg #141020
            g.SmoothingMode = SmoothingMode.None;
            g.InterpolationMode = InterpolationMode.NearestNeighbor;

            using (Font titleFont = new Font("Courier New", items.Count <= 2 ? 11 : 13, FontStyle.Bold))
            using (Font labelFont = new Font("Courier New", 7.5f, FontStyle.Bold))
            using (SolidBrush goldBrush = new SolidBrush(Color.FromArgb(255, 212, 71)))
            using (SolidBrush cardBrush = new SolidBrush(Color.FromArgb(34, 28, 53))) // #221c35
            using (SolidBrush slotBrush = new SolidBrush(Color.FromArgb(20, 15, 36))) // #140f24
            using (Pen borderPen = new Pen(Color.FromArgb(76, 63, 115), 2))
            using (Pen goldPen = new Pen(Color.FromArgb(201, 146, 18), 1))
            {
                string hdr = items.Count <= 2
                    ? "HD CARTOON QA (" + items.Count + " WEAPONS)"
                    : "HD CARTOON - DARK UI CUTOUT QA (" + items.Count + " WEAPONS)";
                g.DrawString(hdr, titleFont, goldBrush, pad, 14);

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
$packedSources = @{}

# 1. Process 2x2 sheets first (assets/hd_weapons_sheets/<TL>__<TR>__<BL>__<BR>.jpg)
$sheetFiles = [System.IO.Directory]::GetFiles($SheetDir) |
  Where-Object { $extensions -contains ([System.IO.Path]::GetExtension($_).ToLowerInvariant()) } |
  Sort-Object { [System.IO.Path]::GetFileNameWithoutExtension($_) }

foreach ($sf in $sheetFiles) {
  $stem = [System.IO.Path]::GetFileNameWithoutExtension($sf)
  $keys = $stem -split "__"
  if ($keys.Count -ne 4) {
    Write-Output ("[SKIP-SHEET] Expected 4 keys separated by '__': " + $stem)
    continue
  }
  $divPx = 0
  $pktPx = 0
  $hardSplit = $false
  $dict = [HdWeaponPacker]::ProcessSheet2x2($sf, $keys, $TargetSize, [ref]$divPx, [ref]$pktPx, [ref]$hardSplit)
  foreach ($k in $dict.Keys) {
    if ($packedBitmaps.ContainsKey($k)) { $packedBitmaps[$k].Dispose() }
    $packedBitmaps[$k] = $dict[$k]
    $packedSources[$k] = "sheet"
  }
  Write-Output ("[SHEET] {0} -> sliced {1} (divPx={2}, pocketPx={3}, hardSplit={4})" -f $stem, $dict.Count, $divPx, $pktPx, $hardSplit)
}

# 2. Process single-weapon overrides second (assets/hd_weapons_raw/<pairKey>.jpg overrides any sheet cell)
$rawFiles = [System.IO.Directory]::GetFiles($RawDir) |
  Where-Object { $extensions -contains ([System.IO.Path]::GetExtension($_).ToLowerInvariant()) } |
  Sort-Object { [System.IO.Path]::GetFileNameWithoutExtension($_) }

foreach ($file in $rawFiles) {
  $pairKey = [System.IO.Path]::GetFileNameWithoutExtension($file)
  $shadowPx = 0
  $pocketPx = 0
  $bmp = [HdWeaponPacker]::ProcessImage($file, $TargetSize, [ref]$shadowPx, [ref]$pocketPx)
  if ($packedBitmaps.ContainsKey($pairKey)) {
    $packedBitmaps[$pairKey].Dispose()
    Write-Output ("[OVERRIDE] {0} from hd_weapons_raw/ (shadowPx={1}, pocketPx={2})" -f $pairKey, $shadowPx, $pocketPx)
  } else {
    Write-Output ("[SINGLE] {0} (shadowPx={1}, pocketPx={2})" -f $pairKey, $shadowPx, $pocketPx)
  }
  $packedBitmaps[$pairKey] = $bmp
  $packedSources[$pairKey] = "raw"
}

if ($packedBitmaps.Count -eq 0) {
  throw "No weapon sheets or single raw images found!"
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
  [HdWeaponPacker]::BuildQaSheet($qaItems, $QaSheetPath)
  Write-Output ("[QA] Saved Dark-UI contact sheet -> " + $QaSheetPath)
}

foreach ($kv in $qaItems) { $kv.Value.Dispose() }

$jsHeader = @"
/* ============================================================================
   SILLY WEAPON FORGE v2 - LUSH 64-BIT NEO-ARCADE HD WEAPON ART (PHASE 2)
   Auto-generated by tools/pack_hd_weapons.ps1 from assets/hd_weapons_sheets/ & raw/
   ============================================================================ */

const HD_WEAPON_ART = {
"@
$jsBody = $jsEntries -join ",`n"
$jsFull = $jsHeader + "`n" + $jsBody + "`n};`n"
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($OutJs, $jsFull, $utf8NoBom)

$jsKb = [Math]::Round((Get-Item -LiteralPath $OutJs).Length / 1024, 1)
$rawPngKb = [Math]::Round($totalPngBytes / 1024, 1)
Write-Output ("Done! Packed {0} HD weapons (raw PNGs: {1} KB, src/hd_weapons.js: {2} KB)" -f $sortedKeys.Count, $rawPngKb, $jsKb)
