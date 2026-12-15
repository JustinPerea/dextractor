// Draft cut (piece 10): assemble the takes into a captioned 95-110 s draft.
// Captions only, no voice. Cards and captions are rendered from HTML with
// Playwright; ffmpeg trims, overlays and concatenates. Footage is never sped up;
// the heal take is cut once, with the jump shown on screen.
//
//   tsx scripts/cut.ts

import { mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const RAW = join(root, "footage/raw");
const WORK = join(root, "footage/.work");
const OUT = join(root, "footage/dextractor-draft-cut.mp4");
rmSync(WORK, { recursive: true, force: true });
mkdirSync(WORK, { recursive: true });

type Seg =
  | { kind: "take"; src: string; start: number; dur: number; caption?: string; sub?: string; corner?: string }
  | { kind: "card"; html: string; dur: number };

const CARD_CSS = `
  html,body{margin:0;width:1920px;height:1080px;background:#0e0f12;color:#ececee;font-family:-apple-system,"SF Pro Display",system-ui,sans-serif}
  .wrap{box-sizing:border-box;height:100%;padding:120px 160px;display:flex;flex-direction:column;justify-content:center;gap:28px}
  h1{margin:0;font-size:68px;font-weight:650;letter-spacing:-0.02em;line-height:1.08}
  p{margin:0;font-size:34px;line-height:1.4;color:#b9bbc2;max-width:1500px}
  .row{display:flex;gap:18px;flex-wrap:wrap;align-items:center;margin-top:10px}
  .box{border:1px solid #2e323a;background:#16181c;border-radius:14px;padding:18px 24px;font-size:28px}
  .arrow{color:#6f7380;font-size:30px}
  .muted{color:#9a9ca4}
  .big{font-size:120px;font-weight:700;letter-spacing:-0.03em;font-variant-numeric:tabular-nums}
  .red{color:#ff9c93}.green{color:#7fd99a}
  .placeholder{border:2px dashed #5a5d66;border-radius:18px;padding:56px 64px}
`;
const CAPTION_CSS = `
  html,body{margin:0;width:1920px;height:1080px;background:transparent;font-family:-apple-system,"SF Pro Display",system-ui,sans-serif}
  .cap{position:absolute;inset-inline:0;bottom:64px;display:flex;justify-content:center}
  .box{max-width:1500px;background:rgba(8,9,11,0.86);color:#f2f2f4;border-radius:16px;padding:20px 30px;font-size:38px;line-height:1.3;text-align:center}
  .sub{display:block;margin-top:8px;font-size:26px;color:#b9bbc2}
  .corner{position:absolute;top:34px;inset-inline-end:40px;background:rgba(8,9,11,0.86);color:#f2f2f4;border-radius:12px;padding:10px 18px;font-size:26px;font-variant-numeric:tabular-nums}
`;

const segs: Seg[] = [
  // 1. The problem (0-10 s)
  { kind: "take", src: "01-extract", start: 0.3, dur: 3.2, caption: "This is justinperea.com, a real site.", sub: "Dextractor extracts its design system with dembrandt, no model call." },
  { kind: "take", src: "01-extract", start: 12.2, dur: 3.0, caption: "The library it produces matches the site at desktop width." },
  { kind: "take", src: "02-red-grid", start: 2.5, dur: 4.3, caption: "Under real conditions, 15 of 85 tiles fail.", sub: "320 px, 200% zoom, German at the limit, Arabic RTL, dark, max data." },
  // 2. Walkthrough (10-22 s)
  { kind: "card", dur: 6.5, html: `<div class="wrap"><h1>How it works</h1><div class="row"><span class="box">website</span><span class="arrow">→</span><span class="box">tokens with provenance</span><span class="arrow">→</span><span class="box">10 components + 2 screens</span><span class="arrow">→</span><span class="box">85-tile stress grid</span><span class="arrow">→</span><span class="box">gate</span><span class="arrow">→</span><span class="box">fixer subagents over MCP</span></div><p>Pass 1 copies what the site measured and uses standard defaults elsewhere. Nothing is planted.</p></div>` },
  { kind: "card", dur: 5.5, html: `<div class="wrap"><h1>Built in Claude Code under Fireworks Nexus</h1><p>The repo was written in one Claude Code session on Nexus Auto. The heal loop runs from the same session: each fixer is a Claude Code subagent that Nexus Auto routes, here to DeepSeek V4.1 Flash on Ultra-fast.</p></div>` },
  // 3. Extraction and what broke (22-40 s)
  { kind: "take", src: "01-extract", start: 6.0, dur: 5.5, caption: "Every token says where it came from: measured, derived or default.", sub: "robots.txt checked first · 9.8 s in Playwright" },
  { kind: "take", src: "01-extract", start: 14.2, dur: 4.0, caption: "Ten components, every variant and state, from those tokens." },
  { kind: "take", src: "02-red-grid", start: 0.5, dur: 3.8, caption: "Button at 200%: the label spills out of a fixed 25 px height.", sub: "25 px was measured on the site." },
  { kind: "take", src: "02-red-grid", start: 4.3, dur: 3.4, caption: "Badge in dark mode: label on the measured fill at 1.43:1, needs 4.5:1." },
  // 4. Heal (40-70 s), one cut, shown on screen
  { kind: "take", src: "03-heal", start: 2.5, dur: 19.0, caption: "/heal: six fixers patch the failing look files in parallel.", sub: "Every patch goes through the gate. Red tiles spring to green as patches land.", corner: "real time · not sped up" },
  { kind: "take", src: "03-heal", start: 36.0, dur: 6.0, caption: "The gate refuses what doesn't hold: a TextField fix that grew every Rest instance 18 px.", sub: "FIDELITY_PIXELS · the file is restored byte for byte", corner: "real time · one cut, 14 s skipped" },
  { kind: "take", src: "03-heal", start: 52.0, dur: 6.5, caption: "85 of 85 green in 56 s. 7 patches accepted, 8 refused.", sub: "Every fixer turn served by DeepSeek V4.1 Flash on Ultra-fast, via Nexus Auto.", corner: "real time · one cut, 10 s skipped" },
  // 5. Swap (70-92 s)
  { kind: "take", src: "04a-b-pass1", start: 1.5, dur: 4.5, caption: "Reference B, goodmachines.ai, on a fresh pass-1 library: 14 red." },
  { kind: "take", src: "04b-swap", start: 0.6, dur: 3.0, caption: "Now the healed library, still on A's tokens." },
  { kind: "take", src: "04b-swap", start: 20.4, dur: 2.8, caption: "Swap to B: only the tokens change. B's type, color and spacing." },
  { kind: "take", src: "04b-swap", start: 25.3, dur: 3.6, caption: "With A's fixes carried over, B has 0 red and needs 0 new fixes." },
  { kind: "take", src: "04c-swap-back", start: 17.0, dur: 3.5, caption: "Back to A: 0 red. A's fixes are intact." },
  { kind: "card", dur: 4.5, html: `<div class="wrap"><h1>The soak found something the references didn't</h1><p>On gov.uk and wikipedia.org tokens, Card text at 200% zoom spilled 3 px with their larger type. One fixer healed it, and both sites then ran 85 of 85 green.</p></div>` },
  // 6. What you get, and Nexus (92-105 s)
  { kind: "take", src: "05-diff", start: 3.2, dur: 5.0, caption: "Every accepted patch, line by line, with its reason and the tiles it fixed." },
  { kind: "take", src: "06-export", start: 0.6, dur: 4.0, caption: "What you take away: tokens.json, DESIGN.md, components, lint policy." },
  { kind: "card", dur: 5.0, html: `<div class="wrap"><div class="placeholder"><h1>“My favorite feature about Fireworks Nexus is…”</h1><p class="muted" style="margin-top:20px">Placeholder: Justin records this line.</p></div></div>` },
];

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const files: string[] = [];
  let total = 0;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const out = join(WORK, `seg-${String(i).padStart(2, "0")}.mp4`);
    if (s.kind === "card") {
      await page.setContent(`<html><head><style>${CARD_CSS}</style></head><body>${s.html}</body></html>`);
      const png = join(WORK, `card-${i}.png`);
      await page.screenshot({ path: png });
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-i", png, "-t", String(s.dur), "-r", "30", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-vf", "fade=t=in:st=0:d=0.25,fade=t=out:st=" + (s.dur - 0.25) + ":d=0.25", out]);
    } else {
      const src = join(RAW, `${s.src}.mp4`);
      if (!existsSync(src)) throw new Error(`missing take ${s.src}`);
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
  console.log(`draft cut: ${OUT} · ${dur.toFixed(1)} s (planned ${total.toFixed(1)} s) · ${segs.length} segments`);
}
main();
