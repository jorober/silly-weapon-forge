
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Web.Extensions

$cs = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.IO;
using System.Threading.Tasks;

public class AuditCellSpec {
    public string hdr1 { get; set; }
    public string hdr2 { get; set; }
    public string hdr3 { get; set; }
    public string pngPath { get; set; }
}
public class AuditSheetSpec {
    public string outPng { get; set; }
    public string title { get; set; }
    public List<AuditCellSpec> cells { get; set; }
}

public static class FastAuditSheetRenderer {
    public static void RenderAll(List<AuditSheetSpec> sheets) {
        Parallel.ForEach(sheets, new ParallelOptions { MaxDegreeOfParallelism = Environment.ProcessorCount }, sh => {
            if (File.Exists(sh.outPng)) return;
            RenderOne(sh);
        });
    }

    public static void RenderOne(AuditSheetSpec sh) {
        int cols = 6;
        int rows = 6;
        int cellW = 236;
        int cellH = 266;
        int gap = 10;
        int pad = 16;
        int topH = 42;
        int W = pad * 2 + cols * cellW + (cols - 1) * gap;
        int H = topH + pad + rows * cellH + (rows - 1) * gap;

        using (Bitmap bmp = new Bitmap(W, H, PixelFormat.Format32bppArgb))
        using (Graphics g = Graphics.FromImage(bmp))
        using (SolidBrush bg = new SolidBrush(Color.FromArgb(20, 17, 27)))
        using (SolidBrush cardBg = new SolidBrush(Color.FromArgb(36, 31, 49)))
        using (SolidBrush wellBg = new SolidBrush(Color.FromArgb(246, 243, 236)))
        using (SolidBrush bGold = new SolidBrush(Color.FromArgb(255, 202, 58)))
        using (SolidBrush bWhite = new SolidBrush(Color.FromArgb(244, 241, 250)))
        using (SolidBrush bMuted = new SolidBrush(Color.FromArgb(182, 175, 200)))
        using (Pen borderPen = new Pen(Color.FromArgb(74, 65, 96), 1.5f))
        using (Font fTitle = new Font("Segoe UI", 13f, FontStyle.Bold))
        using (Font fIdx = new Font("Consolas", 8.8f, FontStyle.Bold))
        using (Font fName = new Font("Segoe UI", 8.5f, FontStyle.Bold))
        using (Font fIng = new Font("Segoe UI", 7.6f, FontStyle.Regular))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.TextRenderingHint = TextRenderingHint.ClearTypeGridFit;
            g.FillRectangle(bg, 0, 0, W, H);
            g.DrawString(sh.title, fTitle, bGold, pad, 10);

            StringFormat clipFmt = new StringFormat(StringFormatFlags.NoWrap);
            clipFmt.Trimming = StringTrimming.EllipsisCharacter;

            for (int i = 0; i < sh.cells.Count; i++) {
                var c = sh.cells[i];
                int col = i % cols;
                int row = i / cols;
                int cx = pad + col * (cellW + gap);
                int cy = topH + row * (cellH + gap);

                g.FillRectangle(cardBg, cx, cy, cellW, cellH);
                g.DrawRectangle(borderPen, cx, cy, cellW, cellH);

                g.DrawString(c.hdr1, fIdx, bGold, new RectangleF(cx + 6, cy + 4, cellW - 12, 15), clipFmt);
                g.DrawString(c.hdr2, fName, bWhite, new RectangleF(cx + 6, cy + 19, cellW - 12, 15), clipFmt);
                g.DrawString(c.hdr3, fIng, bMuted, new RectangleF(cx + 6, cy + 34, cellW - 12, 14), clipFmt);

                int wx = cx + 10;
                int wy = cy + 52;
                int ww = cellW - 20;
                int wh = cellH - 60;
                g.FillRectangle(wellBg, wx, wy, ww, wh);

                if (!string.IsNullOrEmpty(c.pngPath) && File.Exists(c.pngPath)) {
                    using (Image sp = Image.FromFile(c.pngPath)) {
                        int side = Math.Min(ww, wh) - 8;
                        int dx = wx + (ww - side) / 2;
                        int dy = wy + (wh - side) / 2;
                        g.DrawImage(sp, dx, dy, side, side);
                    }
                }
            }
            bmp.Save(sh.outPng, ImageFormat.Png);
        }
    }
}
"@

Add-Type -TypeDefinition $cs -ReferencedAssemblies System.Drawing
$ser = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$ser.MaxJsonLength = 67108864
$raw = [System.IO.File]::ReadAllText('C:\Users\Josh\.gemini\antigravity\scratch\silly-weapon-forge\playtest\audit_sheets\_batch_render_spec.json', [System.Text.Encoding]::UTF8)
$list = $ser.Deserialize($raw, [System.Collections.Generic.List[AuditSheetSpec]])
[FastAuditSheetRenderer]::RenderAll($list)
