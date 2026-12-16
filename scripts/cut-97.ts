// The Sunday re-render, as a preview (round 59): the final cut's structure with
// the grid scenes re-filmed on the 97-tile grid and the three approved text
// changes (Dec 16): the tile count shown as 97, the planning line as 224
// messages, and the end card's fixer count as 29 turns. Every other segment and
// caption is read from scripts/cut.ts and scripts/cards.ts unchanged; the only
// other text edits are the ones the new footage forces, listed in FORCED below
// and in the report, for Justin to approve or reject before Sunday.
//
//   tsx scripts/cut-97.ts            -> footage/dextractor-preview-97.mp4 (local only; footage/ is gitignored)

import { mkdirSync, writeFileSync, rmSync, existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { CARD_CSS, CAPTION_CSS, END_CARD, OPENING } from "./cards.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const RAW = join(root, "footage/raw");
const WORK = join(root, "footage/.work-97");
const OUT = join(root, "footage/dextractor-preview-97.mp4");

type Seg =
  | { kind: "take"; src: string; start: number; dur: number; caption?: string; sub?: string; corner?: string }
  | { kind: "card"; html: string; dur: number };

// The draft's segment list, read from cut.ts so its text stays byte for byte.
const cutSrc = readFileSync(join(root, "scripts/cut.ts"), "utf8");
const listSrc = cutSrc.slice(cutSrc.indexOf("const segs: Seg[] = [") + "const segs: Seg[] = ".length, cutSrc.indexOf("\n];", cutSrc.indexOf("const segs: Seg[] = [")) + 3);
const draft = new Function("END_CARD", `return ${listSrc};`)(END_CARD) as Seg[];

// Approved text changes (Justin, Dec 16).
const APPROVED_END_CARD_HTML = END_CARD.html
  // Justin, Dec 16: keep the live 97-tile take and reword the DeepSeek lines to
  // what it shows (Nexus Auto routed all 25 fixer turns, this run to Claude Opus).
  .replace("In the heal you just saw, all 70 fixer turns went to DeepSeek V4.1 Flash on Ultra-fast.", "In the heal you just saw, Nexus Auto routed all 25 fixer turns, this run to Claude Opus.")
  .replace("My 32 planning turns stayed on Claude Opus", "My 224 planning messages stayed on Claude Opus");

// Re-filmed takes on the 97-tile grid (film mode: the same framing as the
// originals), with the start time in the new take for each original start.
const RETAKE: Record<string, Record<string, { src: string; start: number }>> = {
  "02-red-grid": { "2.5": { src: "02-red-grid-97", start: 2.5 }, "0.5": { src: "02-red-grid-97", start: 0.8 }, "4.3": { src: "02-red-grid-97", start: 5.0 } },
  // The live heal re-filmed on Dec 16 at 16:20 UTC: seven fixer subagents, first
  // accepted patch at about 13.5 s of the take, 97 of 97 at about 43.5 s.
  "03-heal": { "2.5": { src: "03-heal-97", start: 12.0 }, "36": { src: "03-heal-97", start: 31.0 }, "52": { src: "03-heal-97", start: 41.0 } },
  "04a-b-pass1": { "1.5": { src: "04a-b-pass1-97", start: 1.5 } },
  "04b-swap": { "0.6": { src: "04b-swap-97", start: 0.6 }, "20.4": { src: "04b-swap-97", start: 6.8 }, "25.3": { src: "04b-swap-97", start: 10.0 } },
  "04c-swap-back": { "17": { src: "04c-swap-back-97", start: 12.0 } },
  "05-diff": { "3.2": { src: "05-diff-97", start: 4.0 } },
};

// Text edits the new footage forces (not yet approved): each maps the exact
// original string to its replacement. The tile count change is the approved one.
// The heal scene is live (re-filmed after the usage cap reset), so the corner
// labels say real time as in the original; segments 1 and 2 are contiguous and
// 4 s are skipped before segment 3.
const HEAL_CORNER: Record<string, string> = { "12": "real time · not sped up", "31": "real time · not sped up", "41": "real time · one cut, 4 s skipped" };
const FORCED: [string, string][] = [
  ["Under real conditions, 15 of 85 tiles fail.", "Under real conditions, 20 of 97 tiles fail."],
  ["85-tile stress grid", "97-tile stress grid"],
  ["each fixer is a Claude Code subagent that Nexus Auto routes, here to DeepSeek V4.1 Flash on Ultra-fast.", "each fixer is a Claude Code subagent that Nexus Auto routes; in this run it routed every fixer turn to Claude Opus."],
  ["Reference B, goodmachines.ai, on a fresh pass-1 library: 14 red.", "Reference B, goodmachines.ai, on a fresh pass-1 library: 19 red."],
  ["/heal: six fixers patch the failing look files in parallel.", "/heal: seven fixers patch the failing look files in parallel."],
  ["The gate refuses what doesn't hold: a TextField fix that grew every Rest instance 18 px.", "The gate refuses what doesn't hold: a Checkbox fix with an unpaired disabled state."],
  ["FIDELITY_PIXELS · the file is restored byte for byte", "UNPAIRED_FORCE_STATE · the file is restored byte for byte"],
  ["85 of 85 green in 56 s. 7 patches accepted, 8 refused.", "97 of 97 green in 30 s. 7 patches accepted, 4 refused."],
  ["Every fixer turn served by DeepSeek V4.1 Flash on Ultra-fast, via Nexus Auto.", "Every fixer turn routed by Nexus Auto; this run it chose Claude Opus."],
];
const forced = (s?: string) => { if (!s) return s; let out = s; for (const [a, b] of FORCED) out = out.split(a).join(b); return out; };

const segs: Seg[] = draft.map((s, i): Seg => {
  if (i === 0 && s.kind === "take") return { kind: "take", src: OPENING.src, start: OPENING.start, dur: OPENING.dur, caption: OPENING.caption, sub: OPENING.sub };
  if (s.kind === "card") return s.html === END_CARD.html ? { kind: "card", dur: END_CARD.dur, html: APPROVED_END_CARD_HTML } : { ...s, html: forced(s.html)! };
  const r = RETAKE[s.src]?.[String(s.start)];
  if (!r) return s;
  const isHeal = s.src === "03-heal";
  return { ...s, src: r.src, start: r.start, caption: forced(s.caption), sub: forced(s.sub), corner: isHeal ? HEAL_CORNER[String(r.start)] : s.corner };
});

async function main() {
  rmSync(WORK, { recursive: true, force: true });
  mkdirSync(WORK, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const files: string[] = [];
  const manifest: { i: number; kind: string; src?: string; start?: number; dur: number; caption?: string; sub?: string; corner?: string }[] = [];
  let total = 0;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const out = join(WORK, `seg-${String(i).padStart(2, "0")}.mp4`);
    if (s.kind === "card") {
      await page.setContent(`<html><head><style>${CARD_CSS}</style></head><body>${s.html}</body></html>`);
      const png = join(WORK, `card-${i}.png`);
      await page.screenshot({ path: png });
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-i", png, "-t", String(s.dur), "-r", "30", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-vf", "fade=t=in:st=0:d=0.25,fade=t=out:st=" + (s.dur - 0.25) + ":d=0.25", out]);
      manifest.push({ i, kind: "card", dur: s.dur, caption: s.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() });
    } else {
      const src = join(RAW, `${s.src}.mp4`);
      if (!existsSync(src)) throw new Error(`missing take ${s.src}`);
      const cap = join(WORK, `cap-${i}.png`);
      const capHtml = `${s.caption ? `<div class="cap"><div class="box">${s.caption}${s.sub ? `<span class="sub">${s.sub}</span>` : ""}</div></div>` : ""}${s.corner ? `<div class="corner">${s.corner}</div>` : ""}`;
      await page.setContent(`<html><head><style>${CAPTION_CSS}</style></head><body>${capHtml}</body></html>`);
      await page.screenshot({ path: cap, omitBackground: true });
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(s.start), "-t", String(s.dur), "-i", src, "-i", cap, "-filter_complex", `[0:v]scale=1920:1080,setsar=1[v];[v][1:v]overlay=0:0,fade=t=in:st=0:d=0.2,fade=t=out:st=${s.dur - 0.2}:d=0.2`, "-r", "30", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an", out]);
      manifest.push({ i, kind: "take", src: s.src, start: s.start, dur: s.dur, caption: s.caption, sub: s.sub, corner: s.corner });
    }
    files.push(out);
    total += s.dur;
  }
  await browser.close();
  const list = join(WORK, "list.txt");
  writeFileSync(list, files.map((f) => `file '${f}'`).join("\n") + "\n");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", OUT]);
  writeFileSync(join(root, "footage/dextractor-preview-97.json"), JSON.stringify({ out: OUT, segments: manifest, approved: ["tile count 97", "224 planning messages", "end card and routing card reworded to the live take (Justin, Dec 16)", "heal captions for the live take"], forced: FORCED, healCorner: HEAL_CORNER }, null, 2) + "\n");
  const dur = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", OUT]).toString().trim());
  console.log(`preview cut: ${OUT} · ${dur.toFixed(1)} s (planned ${total.toFixed(1)} s) · ${segs.length} segments`);
}
main();
