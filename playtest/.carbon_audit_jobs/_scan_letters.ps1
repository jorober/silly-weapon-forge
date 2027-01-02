Add-Type -AssemblyName System.Drawing
$cs = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

public static class LetterScanner {
    public static List<string> Scan(string dir, string[] keys) {
        var res = new List<string>();
        int[] dx = {-1,1,0,0,-1,1,-1,1};
        int[] dy = {0,0,-1,1,-1,-1,1,1};
        foreach (var k in keys) {
            string p = Path.Combine(dir, k + ".png");
            if (!File.Exists(p)) continue;
            byte[] buf; int w, h, stride;
            using (var bmp = new Bitmap(p)) {
                w = bmp.Width; h = bmp.Height;
                var bd = bmp.LockBits(new Rectangle(0,0,w,h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
                stride = bd.Stride;
                buf = new byte[stride * h];
                Marshal.Copy(bd.Scan0, buf, 0, buf.Length);
                bmp.UnlockBits(bd);
            }
            bool[] vis = new bool[w * h];
            int[] q = new int[w * h];
            var boxes = new List<Rectangle>();
            for (int y = 0; y < h; y++) {
                for (int x = 0; x < w; x++) {
                    int idx = y * w + x;
                    if (vis[idx]) continue;
                    if (buf[y * stride + x * 4 + 3] <= 25) { vis[idx] = true; continue; }
                    int qh = 0, qt = 0; vis[idx] = true; q[qt++] = idx;
                    int minX = x, maxX = x, minY = y, maxY = y;
                    double sumSat = 0, sumLuma = 0;
                    while (qh < qt) {
                        int cur = q[qh++];
                        int cx = cur % w, cy = cur / w;
                        if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
                        if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
                        int bi = cy * stride + cx * 4;
                        int b = buf[bi], g = buf[bi+1], r = buf[bi+2];
                        int mx = Math.Max(r, Math.Max(g, b)), mn = Math.Min(r, Math.Min(g, b));
                        sumSat += (mx - mn);
                        sumLuma += (0.299*r + 0.587*g + 0.114*b);
                        for (int d = 0; d < 8; d++) {
                            int nx = cx + dx[d], ny = cy + dy[d];
                            if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
                                int ni = ny * w + nx;
                                if (!vis[ni] && buf[ny * stride + nx * 4 + 3] > 25) {
                                    vis[ni] = true; q[qt++] = ni;
                                }
                            }
                        }
                    }
                    int cw = maxX - minX + 1, ch = maxY - minY + 1;
                    if (qt >= 5 && qt <= 160 && cw >= 2 && cw <= 16 && ch >= 5 && ch <= 18 && (sumSat / qt) < 20 && (sumLuma / qt) < 95) {
                        boxes.Add(new Rectangle(minX, minY, cw, ch));
                    }
                }
            }
            // Count horizontally aligned baseline groups (>= 4 letters on similar Y baseline within +/- 4px)
            int maxRow = 0;
            for (int i = 0; i < boxes.Count; i++) {
                int cnt = 0;
                int yMid = boxes[i].Y + boxes[i].Height / 2;
                for (int j = 0; j < boxes.Count; j++) {
                    int y2 = boxes[j].Y + boxes[j].Height / 2;
                    if (Math.Abs(yMid - y2) <= 4) cnt++;
                }
                if (cnt > maxRow) maxRow = cnt;
            }
            if (maxRow >= 5) res.Add(k + " (alignedLetters=" + maxRow + ", totalSmallDark=" + boxes.Count + ")");
        }
        return res;
    }
}
"@
Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing
$keys = [string[]]((Get-Content 'playtest/carbon_regen_option1_keys.json' -Raw | ConvertFrom-Json).keys)
$hits = [LetterScanner]::Scan('assets/hd_weapons_cutout', $keys)
Write-Output ("Baseline-aligned text hits: " + $hits.Count)
$hits
