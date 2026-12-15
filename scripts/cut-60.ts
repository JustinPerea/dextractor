// The 60-second cut, re-cut for the preview (round 16).
//
// It opens on the before and after of one heal (the red grid, then the same
// grid green), names the pipeline, runs the approved opening line, shows the
// heal, then the four other source kinds, the eight-site table, the measured
// Ultra-fast speed and the swap, and closes on the approved end card.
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
const STILLS = join(root, "footage/stills");
const WORK = join(root, "footage/.work-60");
const OUT = join(root, "footage/dextractor-cut-60.mp4");

type Seg =
  | { kind: "take"; src: string; start: number; dur: number; caption?: string; sub?: string; corner?: string }
  | { kind: "card"; dur: number; html: string }
  | { kind: "pair"; dur: number; before: string; after: string; html: string };

const TITLE_CARD = `<div class="wrap"><h1>Dextractor</h1><p>Stress-test a design system until it breaks, then heal it.</p></div>`;

const SITES_CARD = `<div class="wrap"><h1>Eight public sites, one heal round each</h1>
<table style="border-collapse:collapse;width:100%;font-size:26px;margin-top:8px">
<thead><tr style="color:#9a9ca4;font-size:19px;text-transform:uppercase;letter-spacing:.06em"><th style="text-align:left;padding:4px 10px 8px 0">Site</th><th style="text-align:left;padding:4px 10px 8px 0">Pass 1</th><th style="text-align:left;padding:4px 10px 8px 0">After one round</th><th style="text-align:left;padding:4px 0 8px 0">Patches</th></tr></thead>
<tbody>
${[
  ["justinperea.com", "15 red", "85 of 85", "7"],
  ["stripe.com", "14 red", "85 of 85", "7"],
  ["vercel.com", "15 red", "85 of 85", "7"],
  ["github.com", "15 red", "85 of 85", "6"],
  ["linear.app", "16 red", "85 of 85", "7"],
  ["developer.mozilla.org", "15 red", "85 of 85", "8"],
  ["figma.com", "14 red", "85 of 85", "6"],
  ["caniuse.com", "15 red", "85 of 85", "7"],
]
  .map(
    ([a, b, c, d]) =>
      `<tr><td style="padding:5px 10px 5px 0;border-top:1px solid #262930">${a}</td><td style="padding:5px 10px 5px 0;border-top:1px solid #262930;font-family:ui-monospace,monospace">${b}</td><td style="padding:5px 10px 5px 0;border-top:1px solid #262930;color:#7fd99a;font-family:ui-monospace,monospace">${c}</td><td style="padding:5px 0;border-top:1px solid #262930;font-family:ui-monospace,monospace">${d}</td></tr>`,
  )
  .join("\n")}
</tbody></table>
<p style="margin-top:14px">Each site ran its own extraction, pass 1 and heal round; the same defects recur because the recipes are shared, not because anything is planted.</p></div>`;

const SOURCES_CARD = `<div class="wrap"><h1>Six more source kinds, same pipeline</h1>
<table style="border-collapse:collapse;width:100%;font-size:28px;margin-top:10px">
<tbody>
${[
  ["a mood board, as a picture", "15 red"],
  ["the same picture with a vision read", "16 red"],
  ["a clip, as a video", "15 red"],
  ["stripe.com merged with the mood board", "14 red"],
  ["a brand-guide PDF", "15 red"],
  ["a DTCG token export", "0 red"],
]
  .map(
    ([a, b]) =>
      `<tr><td style="padding:8px 10px 8px 0;border-top:1px solid #262930">${a}</td><td style="padding:8px 0;border-top:1px solid #262930;font-family:ui-monospace,monospace;color:#ececee">${b}</td></tr>`,
  )
  .join("\n")}
</tbody></table>
<p style="margin-top:14px">Colours are measured from pixels, PDF and token files; a picture abstains on type and spacing unless a vision pass fills them, marked inferred. The clean token export passes at pass 1, which is the right answer for a clean source.</p></div>`;

const SPEED_CARD = `<div class="wrap"><h1>On Fireworks Ultra-fast, through Nexus Auto</h1>
<p>Fireworks selects Ultra-fast by model ID. Nexus Auto served every fixer turn with the <code>-ultrafast</code> variant. On identical requests through the router, measured:</p>
<div class="row" style="margin-top:14px"><span class="box" style="font-size:44px;font-family:ui-monospace,monospace">283 tok/s</span><span class="arrow">vs</span><span class="box" style="font-size:44px;font-family:ui-monospace,monospace;color:#9a9ca4">143 tok/s</span></div>
<p>Ultra-fast against the standard router, medians of 12 and 6 requests. The heal you just saw: 70 fixer turns in 56 seconds, 7 patches accepted, 8 refused.</p></div>`;

const PIPELINE_CARD = `<div class="wrap"><h1>justinperea.com to 85 of 85 green</h1>
<div class="row" style="margin-top:12px"><span class="box">one website</span><span class="arrow">→</span><span class="box">10 components</span><span class="arrow">→</span><span class="box">85 tiles</span><span class="arrow">→</span><span class="box red">15 red</span><span class="arrow">→</span><span class="box">6 fixers through the gate</span><span class="arrow">→</span><span class="box green">85 green</span></div>
<p style="margin-top:18px">The same pipeline then ran on seven more sites, and on a picture, a clip, a PDF, a token file and a merge.</p></div>`;

const segs: Seg[] = [
  { kind: "card", dur: 3.0, html: TITLE_CARD },
  // Open on the before and after of one heal: the red grid, then the same grid green.
  { kind: "pair", dur: 6.0, before: "justinperea-before-red.png", after: "justinperea-after-green.png", html: `<div class="wrap"><h1>One heal, before and after</h1></div>` },
  { kind: "card", dur: 4.0, html: PIPELINE_CARD },
  { kind: "take", src: "01-extract", start: OPENING.start, dur: 4.0, caption: OPENING.caption, sub: OPENING.sub },
  { kind: "take", src: "03-heal", start: 2.5, dur: 11.0, caption: "Six fixers patch the failing look files in parallel.", sub: "Every patch goes through the gate.", corner: "real time" },
  { kind: "take", src: "03-heal", start: 52.0, dur: 6.0, caption: "85 of 85 green in 56 s. 7 accepted, 8 refused.", sub: "Every fixer turn served by DeepSeek V4.1 Flash on Ultra-fast, via Nexus Auto." },
  { kind: "card", dur: 6.5, html: SITES_CARD },
  { kind: "card", dur: 6.5, html: SOURCES_CARD },
  { kind: "card", dur: 6.0, html: SPEED_CARD },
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
  } else if (s.kind === "pair") {
    // Two stills, red then green, each with its own caption.
    const before = join(STILLS, s.before);
    const after = join(STILLS, s.after);
    const half = s.dur / 2;
    const cap = async (text: string, file: string) => {
      await page.setContent(`<html><head><style>${CAPTION_CSS}</style></head><body><div class="cap"><div class="box">${text}</div></div></body></html>`);
      await page.screenshot({ path: file, omitBackground: true });
    };
    const capA = join(WORK, `pair-${i}-a.png`);
    const capB = join(WORK, `pair-${i}-b.png`);
    await cap("Before: 70 of 85 green, 15 red, no fixers yet", capA);
    await cap("After one heal round: 85 of 85 green", capB);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-t", String(half), "-i", before, "-loop", "1", "-t", String(half), "-i", after, "-loop", "1", "-t", String(half), "-i", capA, "-loop", "1", "-t", String(half), "-i", capB, "-filter_complex", `[0:v]scale=1920:1080,setsar=1[bg0];[bg0][2:v]overlay=0:0,fade=t=in:st=0:d=0.2[a];[1:v]scale=1920:1080,setsar=1[bg1];[bg1][3:v]overlay=0:0,fade=t=out:st=${half - 0.2}:d=0.2[b];[a][b]concat=n=2:v=1:a=0[v]`, "-map", "[v]", "-r", "30", "-c:v", "libx264", "-pix_fmt", "yuv420p", out]);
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
