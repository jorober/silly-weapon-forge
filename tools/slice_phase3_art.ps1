# Silly Weapon Forge v6.3 - Phase 3 Art Sheet Slicer, Cutout & QA Contact Sheet Builder
# Slices assets/hd_phase3_sheets/*.jpg into:
#   assets/hd_ui_cutout/        (crit_striker_diamond, ui_coin, ui_settings)
#   assets/hd_customers_cutout/ (20 rivals x _duress, _winning = 40 PNGs @ 320x320)
#   assets/hd_avatar_cutout/    (6 heroes + 6 shop skins x _duress/_winning + 30 hero*trophy x 5 poses = 174 PNGs @ 320x320)
param(
  [string]$OnlySheet = "",
  [switch]$MakeContactSheets
)

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $scriptDir
$sheetsDir   = Join-Path $root "assets\hd_phase3_sheets"
$uiCutDir    = Join-Path $root "assets\hd_ui_cutout"
$custCutDir  = Join-Path $root "assets\hd_customers_cutout"
$avCutDir    = Join-Path $root "assets\hd_avatar_cutout"
$qaDir       = Join-Path $root "playtest\phase3_qa"

New-Item -ItemType Directory -Path $uiCutDir   -Force | Out-Null
New-Item -ItemType Directory -Path $custCutDir -Force | Out-Null
New-Item -ItemType Directory -Path $avCutDir   -Force | Out-Null
if ($MakeContactSheets) { New-Item -ItemType Directory -Path $qaDir -Force | Out-Null }

$csharp = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class Phase3Slicer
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
    private static bool IsPaleCreamSpill(int r, int g, int b)
    {
        int sat = SatSpan(r, g, b);
        return (r >= 220 && g >= 214 && b >= 196 && (r - b) <= 36 && sat <= 40);
    }

    private static byte[] LoadAndCutBackground(string inputPath, out int w, out int h, out int stride, out bool[] isBg)
    {
        using (Bitmap srcOrig = new Bitmap(inputPath))
        using (Bitmap bmp = new Bitmap(srcOrig.Width, srcOrig.Height, PixelFormat.Format32bppArgb))
        {
            using (Graphics g = Graphics.FromImage(bmp)) g.DrawImage(srcOrig, 0, 0, srcOrig.Width, srcOrig.Height);
            w = bmp.Width; h = bmp.Height;
            BitmapData data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
            stride = data.Stride;
            byte[] buf = new byte[stride * h];
            Marshal.Copy(data.Scan0, buf, 0, buf.Length);
            bmp.UnlockBits(data);

            List<int> rs = new List<int>(), gs = new List<int>(), bs = new List<int>();
            int[][] corners = new int[][] {
                new int[] { 0, 0 }, new int[] { Math.Max(0, w - 5), 0 },
                new int[] { 0, Math.Max(0, h - 5) }, new int[] { Math.Max(0, w - 5), Math.Max(0, h - 5) }
            };
            foreach (var c in corners)
                for (int y = c[1]; y < Math.Min(h, c[1] + 5); y++)
                    for (int x = c[0]; x < Math.Min(w, c[0] + 5); x++)
                    {
                        int idx = y * stride + x * 4;
                        bs.Add(buf[idx]); gs.Add(buf[idx + 1]); rs.Add(buf[idx + 2]);
                    }
            int bgR = Median(rs), bgG = Median(gs), bgB = Median(bs);

            isBg = new bool[w * h];
            Queue<int> q = new Queue<int>();
            int localW = w, localStride = stride;
            Func<int, bool> matchesBg = (pIdx) =>
            {
                int x = pIdx % localW, y = pIdx / localW;
                int idx = y * localStride + x * 4;
                int b = buf[idx], g = buf[idx + 1], r = buf[idx + 2], a = buf[idx + 3];
                if (a < 20) return true;
                double dist = ColorDist(r, g, b, bgR, bgG, bgB);
                double lum = Luma(r, g, b);
                int sat = SatSpan(r, g, b);
                return (dist <= 28.0 && lum > 205.0 && sat < 36);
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

            // Closed-pocket cream flood sweep (islands of #F6F3EC enclosed by ink)
            bool[] pVis = new bool[w * h];
            for (int y = 1; y < h - 1; y++)
            for (int x = 1; x < w - 1; x++)
            {
                int p = y * w + x;
                if (isBg[p] || pVis[p]) continue;
                int idx = y * stride + x * 4;
                int b = buf[idx], g = buf[idx + 1], r = buf[idx + 2];
                double dist = ColorDist(r, g, b, bgR, bgG, bgB);
                int warmSpan = r - b;
                if (dist <= 7.5 && warmSpan >= 4 && warmSpan <= 20 && r >= g - 1 && g >= b && Luma(r, g, b) >= 232.0)
                {
                    int nearBg = 0;
                    for (int oy = -1; oy <= 1; oy++)
                    for (int ox = -1; ox <= 1; ox++)
                    {
                        if (ox == 0 && oy == 0) continue;
                        int nidx = (y + oy) * stride + (x + ox) * 4;
                        if (ColorDist(buf[nidx + 2], buf[nidx + 1], buf[nidx], bgR, bgG, bgB) <= 10.0) nearBg++;
                    }
                    if (nearBg >= 7)
                    {
                        Queue<int> pq = new Queue<int>();
                        List<int> pts = new List<int>();
                        HashSet<int> bdrSeen = new HashSet<int>();
                        int bdrTotal = 0, bdrDark = 0;
                        pVis[p] = true; pq.Enqueue(p);
                        while (pq.Count > 0)
                        {
                            int cur = pq.Dequeue(); pts.Add(cur);
                            int cx = cur % w, cy = cur / w;
                            for (int d = 0; d < 4; d++)
                            {
                                int nx = cx + Dx4[d], ny = cy + Dy4[d];
                                if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                                int np = ny * w + nx;
                                if (isBg[np] || pVis[np]) continue;
                                int nidx = ny * stride + nx * 4;
                                int nb = buf[nidx], ng = buf[nidx + 1], nr = buf[nidx + 2];
                                double ndist = ColorDist(nr, ng, nb, bgR, bgG, bgB);
                                int nwarm = nr - nb;
                                if (ndist <= 11.0 && nwarm >= 4 && nwarm <= 22 && Luma(nr, ng, nb) >= 228.0)
                                { pVis[np] = true; pq.Enqueue(np); }
                                else if (bdrSeen.Add(np))
                                {
                                    bdrTotal++;
                                    bool nearDark = Luma(nr, ng, nb) < 135.0;
                                    for (int oy = -2; oy <= 2 && !nearDark; oy++)
                                    for (int ox = -2; ox <= 2; ox++)
                                    {
                                        int tx = nx + ox, ty = ny + oy;
                                        if (tx < 0 || tx >= w || ty < 0 || ty >= h) continue;
                                        int tidx = ty * stride + tx * 4;
                                        if (Luma(buf[tidx + 2], buf[tidx + 1], buf[tidx]) < 120.0) { nearDark = true; break; }
                                    }
                                    if (nearDark) bdrDark++;
                                }
                            }
                        }
                        if (pts.Count >= 22 && bdrTotal > 0 && ((double)bdrDark / bdrTotal) >= 0.80)
                        {
                            foreach (int pt in pts) isBg[pt] = true;
                        }
                    }
                }
            }

            for (int y = 0; y < h; y++)
                for (int x = 0; x < w; x++)
                    if (isBg[y * w + x]) buf[y * stride + x * 4 + 3] = 0;

            // 2px rim alpha matting & un-premultiplication
            bool[] ring1 = new bool[w * h];
            for (int y = 0; y < h; y++)
                for (int x = 0; x < w; x++)
                {
                    int p = y * w + x; if (isBg[p]) continue;
                    if ((x > 0 && isBg[p - 1]) || (x < w - 1 && isBg[p + 1]) || (y > 0 && isBg[p - w]) || (y < h - 1 && isBg[p + w])) ring1[p] = true;
                }
            bool[] ring2 = new bool[w * h];
            for (int y = 0; y < h; y++)
                for (int x = 0; x < w; x++)
                {
                    int p = y * w + x; if (isBg[p] || ring1[p]) continue;
                    if ((x > 0 && ring1[p - 1]) || (x < w - 1 && ring1[p + 1]) || (y > 0 && ring1[p - w]) || (y < h - 1 && ring1[p + w])) ring2[p] = true;
                }
            byte[] origBuf = (byte[])buf.Clone();
            List<int> clearToBg = new List<int>();
            for (int pass = 0; pass < 2; pass++)
            {
                bool[] targetRing = (pass == 0) ? ring2 : ring1;
                for (int y = 0; y < h; y++)
                for (int x = 0; x < w; x++)
                {
                    int p = y * w + x; if (!targetRing[p] || isBg[p]) continue;
                    int idx = y * stride + x * 4;
                    int b = origBuf[idx], g = origBuf[idx + 1], r = origBuf[idx + 2];
                    double distBg = ColorDist(r, g, b, bgR, bgG, bgB);
                    double lum = Luma(r, g, b);
                    int sat = SatSpan(r, g, b);
                    int bestDistSq = int.MaxValue, fgR = r, fgG = g, fgB = b; bool foundInterior = false;
                    int darkDistSq = int.MaxValue, dkR = r, dkG = g, dkB = b; bool foundDark = false;
                    for (int oy = -2; oy <= 2; oy++)
                    {
                        int ny = y + oy; if (ny < 0 || ny >= h) continue;
                        for (int ox = -2; ox <= 2; ox++)
                        {
                            int nx = x + ox; if (nx < 0 || nx >= w) continue;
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
                        else { buf[idx] = (byte)fgB; buf[idx + 1] = (byte)fgG; buf[idx + 2] = (byte)fgR; buf[idx + 3] = (byte)Math.Round(Math.Max(0.0, Math.Min(1.0, t)) * 255.0); }
                    }
                    else if (pass == 1 && distBg <= 58.0 && sat < 38 && lum > 158.0 && foundDark) clearToBg.Add(p);
                }
            }
            foreach (int p in clearToBg) { isBg[p] = true; buf[(p / w) * stride + (p % w) * 4 + 3] = 0; }
            return buf;
        }
    }

    private class CompInfo { public int Area, MinX, MaxX, MinY, MaxY; public double SumX, SumY; }

    private static List<CompInfo> LabelComponents(int w, int h, bool[] isBg, out int[] labels)
    {
        labels = new int[w * h];
        List<CompInfo> comps = new List<CompInfo>();
        comps.Add(null);
        for (int y = 0; y < h; y++)
        for (int x = 0; x < w; x++)
        {
            int start = y * w + x;
            if (isBg[start] || labels[start] != 0) continue;
            int lbl = comps.Count;
            CompInfo info = new CompInfo { Area = 0, MinX = x, MaxX = x, MinY = y, MaxY = y };
            Queue<int> cq = new Queue<int>();
            labels[start] = lbl; cq.Enqueue(start);
            while (cq.Count > 0)
            {
                int cur = cq.Dequeue();
                int cx = cur % w, cy = cur / w;
                info.Area++; info.SumX += cx; info.SumY += cy;
                if (cx < info.MinX) info.MinX = cx; if (cx > info.MaxX) info.MaxX = cx;
                if (cy < info.MinY) info.MinY = cy; if (cy > info.MaxY) info.MaxY = cy;
                for (int d = 0; d < 4; d++)
                {
                    int nx = cx + Dx4[d], ny = cy + Dy4[d];
                    if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                    int np = ny * w + nx;
                    if (!isBg[np] && labels[np] == 0) { labels[np] = lbl; cq.Enqueue(np); }
                }
            }
            comps.Add(info);
        }
        return comps;
    }

    private static void DeFringe(byte[] oBuf, int w, int h, int stride)
    {
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
            {
                int idx = y * stride + x * 4;
                if (oBuf[idx + 3] < 40) { oBuf[idx] = 0; oBuf[idx + 1] = 0; oBuf[idx + 2] = 0; oBuf[idx + 3] = 0; }
            }
        byte[] copy = (byte[])oBuf.Clone();
        for (int y = 0; y < h; y++)
        for (int x = 0; x < w; x++)
        {
            int idx = y * stride + x * 4;
            byte a = copy[idx + 3];
            if (a == 0 || a > 220) continue;
            int b = copy[idx], g = copy[idx + 1], r = copy[idx + 2];
            if (!IsPaleCreamSpill(r, g, b)) continue;
            int bestDistSq = int.MaxValue, bestR = r, bestG = g, bestB = b; bool found = false;
            for (int oy = -4; oy <= 4; oy++)
            {
                int ny = y + oy; if (ny < 0 || ny >= h) continue;
                for (int ox = -4; ox <= 4; ox++)
                {
                    int nx = x + ox; if (nx < 0 || nx >= w) continue;
                    int nidx = ny * stride + nx * 4;
                    if (copy[nidx + 3] <= 220) continue;
                    int nb = copy[nidx], ng = copy[nidx + 1], nr = copy[nidx + 2];
                    int dSq = ox * ox + oy * oy;
                    if (!IsPaleCreamSpill(nr, ng, nb) && dSq < bestDistSq) { bestDistSq = dSq; bestR = nr; bestG = ng; bestB = nb; found = true; }
                }
            }
            if (found) { oBuf[idx] = (byte)bestB; oBuf[idx + 1] = (byte)bestG; oBuf[idx + 2] = (byte)bestR; }
        }
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
            {
                int idx = y * stride + x * 4;
                if (oBuf[idx + 3] >= 210) oBuf[idx + 3] = 255;
            }
    }

    private static int FindBestGutter(bool[] isBg, int len, int otherLen, bool isHorizontal, int minIdx, int maxIdx, int nominalIdx)
    {
        int best = nominalIdx, bestOcc = int.MaxValue;
        for (int i = minIdx; i <= maxIdx; i++)
        {
            int occ = 0;
            if (isHorizontal) { for (int x = 0; x < otherLen; x++) if (!isBg[i * otherLen + x]) occ++; }
            else { for (int y = 0; y < otherLen; y++) if (!isBg[y * len + i]) occ++; }
            if (occ < bestOcc || (occ == bestOcc && Math.Abs(i - nominalIdx) < Math.Abs(best - nominalIdx)))
            { bestOcc = occ; best = i; }
        }
        return best;
    }

    private static Bitmap RenderTrimmed(byte[] buf, int w, int h, int stride, bool[] keepMask, int targetW, int targetH, double padRatio, bool flipX, string debugName)
    {
        int x0 = w, x1 = -1, y0 = h, y1 = -1;
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
                if (keepMask[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < x0 || y1 < y0) throw new Exception("No foreground pixels in cell: " + debugName);

        int cw = x1 - x0 + 1, ch = y1 - y0 + 1;
        using (Bitmap sub = new Bitmap(cw, ch, PixelFormat.Format32bppArgb))
        {
            BitmapData sd = sub.LockBits(new Rectangle(0, 0, cw, ch), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
            byte[] sbuf = new byte[sd.Stride * ch];
            for (int sy = 0; sy < ch; sy++)
                for (int sx = 0; sx < cw; sx++)
                {
                    int srcY = y0 + sy, srcX = x0 + sx;
                    if (!keepMask[srcY * w + srcX]) continue;
                    int si = srcY * stride + srcX * 4, di = sy * sd.Stride + sx * 4;
                    sbuf[di] = buf[si]; sbuf[di + 1] = buf[si + 1]; sbuf[di + 2] = buf[si + 2]; sbuf[di + 3] = buf[si + 3];
                }
            Marshal.Copy(sbuf, 0, sd.Scan0, sbuf.Length);
            sub.UnlockBits(sd);
            if (flipX) sub.RotateFlip(RotateFlipType.RotateNoneFlipX);

            int padX = Math.Max(4, (int)Math.Round(targetW * padRatio));
            int padY = Math.Max(4, (int)Math.Round(targetH * padRatio));
            int availW = targetW - padX * 2;
            int availH = targetH - padY * 2;
            double scale = Math.Min((double)availW / cw, (double)availH / ch);
            int dw = Math.Max(1, (int)Math.Round(cw * scale));
            int dh = Math.Max(1, (int)Math.Round(ch * scale));
            int dx = (targetW - dw) / 2;
            int dy = (targetH - dh) / 2;

            Bitmap outBmp = new Bitmap(targetW, targetH, PixelFormat.Format32bppArgb);
            using (Graphics og = Graphics.FromImage(outBmp))
            {
                og.Clear(Color.Transparent);
                og.CompositingQuality = CompositingQuality.HighQuality;
                og.InterpolationMode = InterpolationMode.HighQualityBicubic;
                og.SmoothingMode = SmoothingMode.HighQuality;
                og.PixelOffsetMode = PixelOffsetMode.HighQuality;
                og.DrawImage(sub, new Rectangle(dx, dy, dw, dh), new Rectangle(0, 0, cw, ch), GraphicsUnit.Pixel);
            }
            BitmapData od = outBmp.LockBits(new Rectangle(0, 0, targetW, targetH), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
            byte[] ob = new byte[od.Stride * targetH];
            Marshal.Copy(od.Scan0, ob, 0, ob.Length);
            DeFringe(ob, targetW, targetH, od.Stride);
            Marshal.Copy(ob, 0, od.Scan0, ob.Length);
            outBmp.UnlockBits(od);
            return outBmp;
        }
    }

    public static int SliceSheet(string inputPath, int gridCols, int gridRows, string[] keys, int[] targetWs, int[] targetHs, double padRatio, string[] flipKeys, string outDir)
    {
        HashSet<string> flipSet = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if (flipKeys != null) foreach (string fk in flipKeys) if (!string.IsNullOrEmpty(fk)) flipSet.Add(fk);

        int w, h, stride;
        bool[] isBg;
        byte[] buf = LoadAndCutBackground(inputPath, out w, out h, out stride, out isBg);

        int[] splitXs = new int[Math.Max(0, gridCols - 1)];
        int[] splitYs = new int[Math.Max(0, gridRows - 1)];
        for (int i = 1; i < gridCols; i++)
        {
            int nomX = (w * i) / gridCols;
            int bandX = (int)(w * 0.08);
            splitXs[i - 1] = FindBestGutter(isBg, w, h, false, Math.Max(0, nomX - bandX), Math.Min(w - 1, nomX + bandX), nomX);
        }
        for (int i = 1; i < gridRows; i++)
        {
            int nomY = (h * i) / gridRows;
            int bandY = (int)(h * 0.10);
            splitYs[i - 1] = FindBestGutter(isBg, h, w, true, Math.Max(0, nomY - bandY), Math.Min(h - 1, nomY + bandY), nomY);
        }

        int[] labels;
        List<CompInfo> comps = LabelComponents(w, h, isBg, out labels);
        bool usedHardSplit = false;
        double maxFracX = (gridCols == 1) ? 1.1 : ((gridCols == 2) ? 0.60 : 0.42);
        double maxFracY = (gridRows == 1) ? 1.1 : ((gridRows == 2) ? 0.60 : 0.42);
        for (int lbl = 1; lbl < comps.Count; lbl++)
        {
            CompInfo c = comps[lbl];
            if ((c.MaxX - c.MinX + 1) > w * maxFracX || (c.MaxY - c.MinY + 1) > h * maxFracY)
            { usedHardSplit = true; break; }
        }

        int cellCount = gridCols * gridRows;
        bool[][] cellMasks = new bool[cellCount][];
        for (int cIdx = 0; cIdx < cellCount; cIdx++) cellMasks[cIdx] = new bool[w * h];

        Func<double, int[], int> getBin = (val, splits) =>
        {
            int b = 0;
            for (int i = 0; i < splits.Length; i++) if (val >= splits[i]) b++;
            return b;
        };

        if (!usedHardSplit)
        {
            for (int p = 0; p < w * h; p++)
            {
                int lbl = labels[p];
                if (lbl == 0) continue;
                CompInfo c = comps[lbl];
                if (c.Area <= 8) continue;
                int col = getBin(c.SumX / c.Area, splitXs);
                int row = getBin(c.SumY / c.Area, splitYs);
                cellMasks[row * gridCols + col][p] = true;
            }
        }
        else
        {
            for (int y = 0; y < h; y++)
            {
                int row = getBin(y, splitYs);
                for (int x = 0; x < w; x++)
                {
                    int p = y * w + x;
                    if (isBg[p]) continue;
                    int col = getBin(x, splitXs);
                    cellMasks[row * gridCols + col][p] = true;
                }
            }
        }

        int written = 0;
        for (int i = 0; i < cellCount && i < keys.Length; i++)
        {
            string k = (keys[i] ?? "").Trim();
            if (string.IsNullOrEmpty(k) || k == "_" || k.Equals("skip", StringComparison.OrdinalIgnoreCase)) continue;
            int tw = targetWs[i];
            int th = targetHs[i];
            bool doFlip = flipSet.Contains(k);
            using (Bitmap outBmp = RenderTrimmed(buf, w, h, stride, cellMasks[i], tw, th, padRatio, doFlip, inputPath + "[" + i + ":" + k + "]"))
            {
                string outPath = System.IO.Path.Combine(outDir, k + ".png");
                outBmp.Save(outPath, ImageFormat.Png);
                written++;
            }
        }
        return written;
    }

    public static void BuildContactSheet(string[] paths, string[] labels, int cols, int thumbW, int thumbH, string outPath)
    {
        if (paths == null || paths.Length == 0) return;
        int rows = (int)Math.Ceiling((double)paths.Length / cols);
        int cellW = thumbW + 16;
        int cellH = thumbH + 28;
        using (Bitmap bmp = new Bitmap(cols * cellW, rows * cellH, PixelFormat.Format32bppArgb))
        using (Graphics g = Graphics.FromImage(bmp))
        using (Font f = new Font("Segoe UI", 9, FontStyle.Bold))
        using (Brush bg1 = new SolidBrush(Color.FromArgb(28, 31, 46)))
        using (Brush bg2 = new SolidBrush(Color.FromArgb(40, 44, 64)))
        using (Brush txt = new SolidBrush(Color.White))
        {
            g.Clear(Color.FromArgb(18, 20, 30));
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            for (int i = 0; i < paths.Length; i++)
            {
                int c = i % cols, r = i / cols;
                int x = c * cellW, y = r * cellH;
                g.FillRectangle(((c + r) % 2 == 0) ? bg1 : bg2, x + 4, y + 4, cellW - 8, cellH - 8);
                if (System.IO.File.Exists(paths[i]))
                {
                    using (Bitmap img = new Bitmap(paths[i]))
                    {
                        double sc = Math.Min((double)thumbW / img.Width, (double)thumbH / img.Height);
                        int dw = (int)Math.Round(img.Width * sc), dh = (int)Math.Round(img.Height * sc);
                        g.DrawImage(img, x + 8 + (thumbW - dw) / 2, y + 6 + (thumbH - dh) / 2, dw, dh);
                    }
                }
                g.DrawString(labels[i], f, txt, x + 8, y + thumbH + 8);
            }
            bmp.Save(outPath, ImageFormat.Png);
        }
    }
}
"@

Add-Type -TypeDefinition $csharp -ReferencedAssemblies System.Drawing

# Known cells that need horizontal flip to guarantee canonical facing (Rivals -> left, Player -> right)
$flipKeys = @("dj_winning", "penny_winning", "coach_winning")

$jobs = New-Object System.Collections.Generic.List[object]

# 1. Remaining 3 UI Icons (1x1)
$jobs.Add(@{ file="ui_crit_striker_diamond.jpg"; cols=1; rows=1; keys=@("crit_striker_diamond"); ws=@(128); hs=@(256); pad=0.04; out=$uiCutDir; cat="ui" })
$jobs.Add(@{ file="ui_coin.jpg";                 cols=1; rows=1; keys=@("ui_coin");              ws=@(128); hs=@(128); pad=0.05; out=$uiCutDir; cat="ui" })
$jobs.Add(@{ file="ui_settings.jpg";             cols=1; rows=1; keys=@("ui_settings");          ws=@(128); hs=@(128); pad=0.05; out=$uiCutDir; cat="ui" })

# 2. All 20 Rivals (_duress, _winning)
$rivals = @("knight","clown","ninja","grandma","alien","collector","scientist","dj","pirate","principal","swimmer","coach","chef","hank","zeke","penny","goop","ronnie","butterscotch","wobble")
foreach ($rv in $rivals) {
  $jobs.Add(@{
    file="rival_${rv}_moods.jpg"; cols=2; rows=1;
    keys=@("${rv}_duress","${rv}_winning"); ws=@(320,320); hs=@(320,320);
    pad=0.06; out=$custCutDir; cat="rival"
  })
}

# 3. 6 Starter Heroes (_duress, _winning)
$heroes = @("hero_01","hero_02","hero_03","hero_04","hero_05","hero_06")
foreach ($h in $heroes) {
  $jobs.Add(@{
    file="${h}_moods.jpg"; cols=2; rows=1;
    keys=@("${h}_duress","${h}_winning"); ws=@(320,320); hs=@(320,320);
    pad=0.08; out=$avCutDir; cat="hero_mood"
  })
}

# 4. 6 Shop Skins (_duress, _winning)
$skins = @("skin_ducttape","skin_pirate","skin_knight","skin_ninja","skin_hazmat","skin_wizard")
foreach ($sk in $skins) {
  $jobs.Add(@{
    file="${sk}_moods.jpg"; cols=2; rows=1;
    keys=@("${sk}_duress","${sk}_winning"); ws=@(320,320); hs=@(320,320);
    pad=0.08; out=$avCutDir; cat="skin_mood"
  })
}

# 5. 30 Hero x Boss Trophy 5-pose sheets (3x2 grid: idle, attack, hit, duress, winning, skip)
$trophies = @("principal","chef","dj","tesla","monarch")
foreach ($h in $heroes) {
  foreach ($tr in $trophies) {
    $p = "${h}_${tr}"
    $jobs.Add(@{
      file="${p}.jpg"; cols=3; rows=2;
      keys=@("${p}_idle","${p}_attack","${p}_hit","${p}_duress","${p}_winning","skip");
      ws=@(320,320,320,320,320,320); hs=@(320,320,320,320,320,320);
      pad=0.08; out=$avCutDir; cat="trophy"
    })
  }
}

# 6. Surgical 1x1 overrides (applied after sheet slicing)
$jobs.Add(@{ file="fix_hero_03_monarch_duress.jpg"; cols=1; rows=1; keys=@("hero_03_monarch_duress"); ws=@(320); hs=@(320); pad=0.08; out=$avCutDir; cat="trophy" })
$jobs.Add(@{ file="fix_hero_05_monarch_hit.jpg";    cols=1; rows=1; keys=@("hero_05_monarch_hit");    ws=@(320); hs=@(320); pad=0.08; out=$avCutDir; cat="trophy" })

$counts = @{ ui=0; rival=0; hero_mood=0; skin_mood=0; trophy=0; missing=0 }
$rivalPaths = New-Object System.Collections.Generic.List[string]
$rivalLabels = New-Object System.Collections.Generic.List[string]
$moodPaths = New-Object System.Collections.Generic.List[string]
$moodLabels = New-Object System.Collections.Generic.List[string]
$trophyPaths = New-Object System.Collections.Generic.List[string]
$trophyLabels = New-Object System.Collections.Generic.List[string]

foreach ($j in $jobs) {
  if ($OnlySheet -and $j.file -ne $OnlySheet -and ($j.file -replace '\.jpg$','') -ne $OnlySheet) { continue }
  $inPath = Join-Path $sheetsDir $j.file
  if (-not (Test-Path -LiteralPath $inPath)) {
    Write-Output "[MISS] $($j.file)"
    $counts.missing++
    continue
  }
  $n = [Phase3Slicer]::SliceSheet($inPath, [int]$j.cols, [int]$j.rows, [string[]]$j.keys, [int[]]$j.ws, [int[]]$j.hs, [double]$j.pad, [string[]]$flipKeys, $j.out)
  $counts[$j.cat] += $n
  foreach ($k in $j.keys) {
    if ($k -eq "skip") { continue }
    $pOut = Join-Path $j.out ($k + ".png")
    if ($j.cat -eq "rival") { $rivalPaths.Add($pOut); $rivalLabels.Add($k) }
    elseif ($j.cat -eq "hero_mood" -or $j.cat -eq "skin_mood") { $moodPaths.Add($pOut); $moodLabels.Add($k) }
    elseif ($j.cat -eq "trophy" -and $k.EndsWith("_idle")) { $trophyPaths.Add($pOut); $trophyLabels.Add($k) }
  }
}

if ($MakeContactSheets) {
  if ($rivalPaths.Count -gt 0) { [Phase3Slicer]::BuildContactSheet($rivalPaths.ToArray(), $rivalLabels.ToArray(), 8, 128, 128, (Join-Path $qaDir "qa_rivals_40.png")) }
  if ($moodPaths.Count -gt 0) { [Phase3Slicer]::BuildContactSheet($moodPaths.ToArray(), $moodLabels.ToArray(), 6, 128, 128, (Join-Path $qaDir "qa_player_moods_24.png")) }
  if ($trophyPaths.Count -gt 0) { [Phase3Slicer]::BuildContactSheet($trophyPaths.ToArray(), $trophyLabels.ToArray(), 6, 128, 128, (Join-Path $qaDir "qa_hero_trophies_30.png")) }
}

$total = $counts.ui + $counts.rival + $counts.hero_mood + $counts.skin_mood + $counts.trophy
Write-Output "Sliced Phase 3 cutouts: UI=$($counts.ui), Rivals=$($counts.rival), HeroMoods=$($counts.hero_mood), SkinMoods=$($counts.skin_mood), Trophies=$($counts.trophy) | Total=$total PNGs | MissingSheets=$($counts.missing)"
