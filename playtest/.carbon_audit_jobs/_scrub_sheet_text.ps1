param([string]$Pattern = "cleanearly_*.jpg")
Add-Type -AssemblyName System.Drawing
$cs = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public class CompInfo {
    public int Id;
    public Rectangle Box;
    public List<int> Pixels = new List<int>();
    public double AvgSat;
    public double AvgLuma;
    public double MinLuma;
    public bool IsCandidateLetter;
    public bool Erase;
}

public static class SheetTextScrubber {
    public static int ScrubDirectory(string sheetDir, string pattern) {
        var files = Directory.GetFiles(sheetDir, pattern);
        Array.Sort(files);
        int scrubbedFiles = 0;
        int[] dx = {-1,1,0,0,-1,1,-1,1};
        int[] dy = {0,0,-1,1,-1,-1,1,1};

        var jpegCodec = GetJpegCodec();

        foreach (var f in files) {
            byte[] buf; int w, h, stride;
            using (var src = new Bitmap(f))
            using (var bmp = new Bitmap(src.Width, src.Height, PixelFormat.Format32bppArgb)) {
                using (var g = Graphics.FromImage(bmp)) { g.DrawImage(src, 0, 0, src.Width, src.Height); }
                w = bmp.Width; h = bmp.Height;
                var bd = bmp.LockBits(new Rectangle(0,0,w,h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
                stride = bd.Stride;
                buf = new byte[stride * h];
                Marshal.Copy(bd.Scan0, buf, 0, buf.Length);
                bmp.UnlockBits(bd);
            }

            // Sample median bg from top-left 8x8
            int bgR = 246, bgG = 243, bgB = 236;
            bool[] isFg = new bool[w * h];
            for (int y = 0; y < h; y++) {
                int rowOff = y * stride;
                for (int x = 0; x < w; x++) {
                    int b = buf[rowOff + x * 4], g = buf[rowOff + x * 4 + 1], r = buf[rowOff + x * 4 + 2];
                    int dr = r - bgR, dg = g - bgG, db = b - bgB;
                    if (dr*dr + dg*dg + db*db > 24*24) isFg[y * w + x] = true;
                }
            }

            bool[] vis = new bool[w * h];
            int[] q = new int[w * h];
            var comps = new List<CompInfo>();

            for (int y = 0; y < h; y++) {
                for (int x = 0; x < w; x++) {
                    int idx = y * w + x;
                    if (!isFg[idx] || vis[idx]) continue;
                    int qh = 0, qt = 0; vis[idx] = true; q[qt++] = idx;
                    int minX = x, maxX = x, minY = y, maxY = y;
                    double sumSat = 0, sumLuma = 0, minLuma = 255;

                    while (qh < qt) {
                        int cur = q[qh++];
                        int cx = cur % w, cy = cur / w;
                        if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
                        if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
                        int bi = cy * stride + cx * 4;
                        int b = buf[bi], g = buf[bi+1], r = buf[bi+2];
                        int mx = Math.Max(r, Math.Max(g, b)), mn = Math.Min(r, Math.Min(g, b));
                        sumSat += (mx - mn);
                        double lum = 0.299*r + 0.587*g + 0.114*b;
                        sumLuma += lum;
                        if (lum < minLuma) minLuma = lum;

                        for (int d = 0; d < 8; d++) {
                            int nx = cx + dx[d], ny = cy + dy[d];
                            if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
                                int ni = ny * w + nx;
                                if (isFg[ni] && !vis[ni]) {
                                    vis[ni] = true; q[qt++] = ni;
                                }
                            }
                        }
                    }

                    int cw = maxX - minX + 1, ch = maxY - minY + 1;
                    // Only keep track of small/medium disconnected monochrome dark components (<= 2800 px)
                    if (qt <= 2800 && cw <= 90 && ch <= 75) {
                        var ci = new CompInfo {
                            Id = comps.Count,
                            Box = new Rectangle(minX, minY, cw, ch),
                            AvgSat = sumSat / qt,
                            AvgLuma = sumLuma / qt,
                            MinLuma = minLuma
                        };
                        for (int p = 0; p < qt; p++) ci.Pixels.Add(q[p]);
                        // Candidate letter glyph: dark monochrome neutral ink, glyph-like aspect & dimensions
                        if (qt >= 18 && cw >= 3 && cw <= 64 && ch >= 10 && ch <= 64 && ci.AvgSat < 26 && ci.MinLuma < 90 && ci.AvgLuma < 155) {
                            ci.IsCandidateLetter = true;
                        }
                        comps.Add(ci);
                    }
                }
            }

            // Group candidate letters into horizontal word runs along shared lines (also supports slightly tilted "honk")
            var letters = comps.FindAll(c => c.IsCandidateLetter);
            var adj = new Dictionary<int, List<int>>();
            foreach (var l in letters) adj[l.Id] = new List<int>();

            for (int i = 0; i < letters.Count; i++) {
                for (int j = i + 1; j < letters.Count; j++) {
                    var a = letters[i].Box; var b = letters[j].Box;
                    // Same 3x3 cell check
                    if ((a.X / (w / 3)) != (b.X / (w / 3)) || (a.Y / (h / 3)) != (b.Y / (h / 3))) continue;
                    int hGap = Math.Max(0, Math.Max(a.Left - b.Right, b.Left - a.Right));
                    int ay = a.Top + a.Height / 2, by = b.Top + b.Height / 2;
                    int vDiff = Math.Abs(ay - by);
                    double hRatio = (double)Math.Max(a.Height, b.Height) / Math.Max(1, Math.Min(a.Height, b.Height));
                    if (hGap <= 36 && vDiff <= 22 && hRatio <= 2.4) {
                        adj[letters[i].Id].Add(letters[j].Id);
                        adj[letters[j].Id].Add(letters[i].Id);
                    }
                }
            }

            var compById = new Dictionary<int, CompInfo>();
            foreach (var c in comps) compById[c.Id] = c;

            var seenCluster = new HashSet<int>();
            int erasedClusters = 0;
            foreach (var l in letters) {
                if (seenCluster.Contains(l.Id)) continue;
                var cluster = new List<CompInfo>();
                var bfs = new Queue<int>();
                bfs.Enqueue(l.Id); seenCluster.Add(l.Id);
                while (bfs.Count > 0) {
                    int cid = bfs.Dequeue();
                    cluster.Add(compById[cid]);
                    foreach (int nb in adj[cid]) {
                        if (!seenCluster.Contains(nb)) { seenCluster.Add(nb); bfs.Enqueue(nb); }
                    }
                }
                // A word has >= 3 connected sibling glyphs spanning >= 34px horizontally
                int cMinX = int.MaxValue, cMaxX = 0, cMinY = int.MaxValue, cMaxY = 0;
                foreach (var m in cluster) {
                    if (m.Box.Left < cMinX) cMinX = m.Box.Left;
                    if (m.Box.Right > cMaxX) cMaxX = m.Box.Right;
                    if (m.Box.Top < cMinY) cMinY = m.Box.Top;
                    if (m.Box.Bottom > cMaxY) cMaxY = m.Box.Bottom;
                }
                if (cluster.Count >= 3 && (cMaxX - cMinX) >= 34) {
                    erasedClusters++;
                    foreach (var m in cluster) m.Erase = true;
                    // Also sweep tiny punctuation / i-dots / quotes within 22px of word bbox that are dark monochrome
                    Rectangle expanded = Rectangle.FromLTRB(cMinX - 24, cMinY - 20, cMaxX + 24, cMaxY + 20);
                    foreach (var c in comps) {
                        if (!c.Erase && c.Pixels.Count <= 450 && c.AvgSat < 30 && c.AvgLuma < 165 && expanded.IntersectsWith(c.Box)) {
                            c.Erase = true;
                        }
                    }
                }
            }

            if (erasedClusters > 0) {
                bool[] mask = new bool[w * h];
                foreach (var c in comps) {
                    if (!c.Erase) continue;
                    foreach (int p in c.Pixels) {
                        int px = p % w, py = p / w;
                        for (int oy = -5; oy <= 5; oy++) {
                            int ny = py + oy; if (ny < 0 || ny >= h) continue;
                            for (int ox = -5; ox <= 5; ox++) {
                                int nx = px + ox; if (nx < 0 || nx >= w) continue;
                                mask[ny * w + nx] = true;
                            }
                        }
                    }
                }
                for (int i = 0; i < mask.Length; i++) {
                    if (!mask[i]) continue;
                    int y = i / w, x = i % w;
                    int bi = y * stride + x * 4;
                    buf[bi] = (byte)bgB; buf[bi + 1] = (byte)bgG; buf[bi + 2] = (byte)bgR; buf[bi + 3] = 255;
                }
                using (var outBmp = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
                    var bd = outBmp.LockBits(new Rectangle(0,0,w,h), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
                    Marshal.Copy(buf, 0, bd.Scan0, buf.Length);
                    outBmp.UnlockBits(bd);
                    using (var ep = new EncoderParameters(1)) {
                        ep.Param[0] = new EncoderParameter(Encoder.Quality, 96L);
                        outBmp.Save(f, jpegCodec, ep);
                    }
                }
                scrubbedFiles++;
                Console.WriteLine("[SCRUBBED] " + Path.GetFileName(f) + " -> removed " + erasedClusters + " text label word(s)");
            }
        }
        return scrubbedFiles;
    }

    private static ImageCodecInfo GetJpegCodec() {
        foreach (var c in ImageCodecInfo.GetImageEncoders()) {
            if (c.MimeType == "image/jpeg") return c;
        }
        return null;
    }
}
"@
Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing
$cnt = [SheetTextScrubber]::ScrubDirectory('assets/hd_weapons_sheets', $Pattern)
Write-Output ("Total " + $Pattern + " sheets scrubbed of stray text labels: " + $cnt)
