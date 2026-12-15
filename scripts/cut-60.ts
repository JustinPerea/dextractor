// The 60-second cut (round 2): the same product in under a minute, with the
// four known sites, the PDF source and the motion measurement that the long cut
// does not carry. Captions only, no voice; the approved opening and end lines
// are reused from cards.ts.
//
//   tsx scripts/cut-60.ts

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { CARD_CSS, CAPTION_CSS, END_CARD, OPENING } from "./cards.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const RAW = join(root, "footage/raw");
const WORK = join(root, "footage/.work-60");
const OUT = join(root, "footage/dextractor-cut-60.mp4");

type Seg =
  | { kind: "take"; src: string; start: number; dur: number; caption?: string; sub?: string; corner?: string }
  | { kind: "card"; dur: number; html: string };

const SITES_CARD = `<div class="wrap"><h1>Then four public sites, one heal round each</h1>
<table style="border-collapse:collapse;width:100%;font-size:30px;margin-top:8px">
<thead><tr style="color:#9a9ca4;font-size:22px;text-transform:uppercase;letter-spacing:.06em"><th style="text-align:left;padding:6px 12px 10px 0">Site</th><th style="text-align:left;padding:6px 12px 10px 0">Pass 1</th><th style="text-align:left;padding:6px 12px 10px 0">After one round</th><th style="text-align:left;padding:6px 0 10px 0">Accepted</th></tr></thead>
<tbody>
<tr><td style="padding:8px 12px 8px 0;border-top:1px solid #262930">linear.app</td><td style="padding:8px 12px 8px 0;border-top:1px solid #262930;font-family:ui-monospace,monospace">16 red</td><td style="padding:8px 12px 8px 0;border-top:1px solid #262930;color:#7fd99a;font-family:ui-monospace,monospace">85 of 85</td><td style="padding:8px 0;border-top:1px solid #262930;font-family:ui-monospace,monospace">7</td></tr>
<tr><td style="padding:8px 12px 8px 0;border-top:1px solid #262930">stripe.com</td><td style="padding:8px 12px 8px 0;border-top:1px solid #262930;font-family:ui-monospace,monospace">14 red</td><td style="padding:8px 12px 8px 0;border-top:1px solid #262930;color:#7fd99a;font-family:ui-monospace,monospace">85 of 85</td><td style="padding:8px 0;border-top:1px solid #262930;font-family:ui-monospace,monospace">7</td></tr>
<tr><td style="padding:8px 12px 8px 0;border-top:1px solid #262930">vercel.com</td><td style="padding:8px 12px 8px 0;border-top:1px solid #262930;font-family:ui-monospace,monospace">15 red</td><td style="padding:8px 12px 8px 0;border-top:1px solid #262930;color:#7fd99a;font-family:ui-monospace,monospace">85 of 85</td><td style="padding:8px 0;border-top:1px solid #262930;font-family:ui-monospace,monospace">7</td></tr>
<tr><td style="padding:8px 12px 8px 0;border-top:1px solid #262930">github.com</td><td style="padding:8px 12px 8px 0;border-top:1px solid #262930;font-family:ui-monospace,monospace">15 red</td><td style="padding:8px 12px 8px 0;border-top:1px solid #262930;color:#7fd99a;font-family:ui-monospace,monospace">85 of 85</td><td style="padding:8px 0;border-top:1px solid #262930;font-family:ui-monospace,monospace">6</td></tr>
</tbody></table>
<p style="margin-top:18px">A second heal round on stripe.com and github.com found nothing left to fix.</p></div>`;

const PDF_CARD = `<div class="wrap"><h1>A brand-guide PDF is a source too</h1>
<p>pdf.js reads the fills by painted area and the type sizes from the text runs. The bundled guide gives 136 tokens with its brand blue as the accent, and the grid scores it at 15 red of 85, the same range as the websites.</p>
<p>Spacing and radii are not in a PDF, so those stay derived and the token says so.</p></div>`;

const TITLE_CARD = `<div class="wrap"><h1>Dextractor</h1><p>Stress-test a design system until it breaks, then heal it.</p></div>`;

const segs: Seg[] = [
  { kind: "card", dur: 3.5, html: TITLE_CARD },
  { kind: "take", src: "01-extract", start: OPENING.start, dur: 4.0, caption: OPENING.caption, sub: OPENING.sub },
  { kind: "take", src: "02-red-grid", start: 2.5, dur: 3.0, caption: "Under real conditions, 15 of 85 tiles fail.", sub: "320 px, 200% zoom, long copy, RTL, dark, max data." },
  { kind: "take", src: "03-heal", start: 2.5, dur: 12.0, caption: "Six fixers patch the failing look files in parallel.", sub: "Every patch goes through the gate.", corner: "real time" },
  { kind: "take", src: "03-heal", start: 36.0, dur: 6.0, caption: "The gate refuses what does not hold.", sub: "FIDELITY_PIXELS · the file is restored byte for byte", corner: "real time · one cut" },
  { kind: "take", src: "03-heal", start: 52.0, dur: 6.5, caption: "85 of 85 green in 56 s. 7 accepted, 8 refused." },
  { kind: "card", dur: 7.5, html: SITES_CARD },
  { kind: "card", dur: 5.5, html: PDF_CARD },
  { kind: "take", src: "motion-harness", start: 0.5, dur: 2.5, caption: "Motion measured from a recording: 233 ms, easing fitted from the curve." },
  { kind: "take", src: "04b-swap", start: 25.3, dur: 3.6, caption: "Swap the tokens and the healed library runs on another brand: 0 red, 0 new fixes." },
  { kind: "card", dur: END_CARD.dur, html: END_CARD.html },
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
rmSync(WORK, { recursive: true, force: true });
mkdirSync(WORK, { recursive: true });

const files: string[] = [];
let total = 0;
for (let i = 0; i < segs.length; i++) {
  const s = segs[i];
  const out = join(WORK, `seg-${String(i).padStart(2, "0")}.mp4`);
  if (s.kind === "card") {
    await page.setContent(`<html><head><style>${CARD_CSS}</style></head><body>${s.html}</body></html>`);
    const png = join(WORK, `card-${i}.png`);
    await page.screenshot({ path: png });
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-i", png, "-t", String(s.dur), "-r", "30", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-vf", `fade=t=in:st=0:d=0.25,fade=t=out:st=${s.dur - 0.25}:d=0.25`, out]);
  } else {
    const src = join(RAW, `${s.src}.mp4`);
    const cap = join(WORK, `cap-${i}.png`);
    const capHtml = `${s.caption ? `<div class="cap"><div class="box">${s.caption}${s.sub ? `<span class="sub">${s.sub}</span>` : ""}</div></div>` : ""}${s.corner ? `<div class="corner">${s.corner}</div>` : ""}`;
    await page.setContent(`<html><head><style>${CAPTION_CSS}</style></head><body>${capHtml}</body></html>`);
    await page.screenshot({ path: cap, omitBackground: true });
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(s.start), "-t", String(s.dur), "-i", src, "-i", cap, "-filter_complex", `[0:v]scale=1920:1080,setsar=1[v];[v][1:v]overlay=0:0,fade=t=in:st=0:d=0.2,fade=t=out:st=${s.dur - 0.2}:d=0.2`, "-r", "30", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an", out]);
  }
  files.push(out);
  total += s.dur;
}
await browser.close();

const list = join(WORK, "list.txt");
writeFileSync(list, files.map((f) => `file '${f}'`).join("\n") + "\n");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", OUT]);
const dur = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", OUT]).toString().trim());
console.log(`60-second cut: ${OUT} · ${dur.toFixed(1)} s (planned ${total.toFixed(1)} s) · ${segs.length} segments`);
