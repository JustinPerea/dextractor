// The voice cut (Dec 18): ten beats for Justin's own voice over the picture.
// A new script and a new output; scripts/cut-97.ts and the 97-tile preview it
// renders are the fallback and stay untouched.
//
// Picture: takes from footage/raw (gitignored), trimmed and cropped only. No
// speed change anywhere: a close-up is an animated crop (ffmpeg zoompan, one
// output frame per input frame), and a beat that needs more time than its
// takes holds a frame. Hard cuts, no fades. Captions are burned in so the film
// reads with the sound off.
//
// Sound: optional footage/voice/01.m4a ... 10.m4a (.m4a, .wav or .mp3). With a
// file, that beat lasts 0.3 s + the audio + 0.4 s; without one it runs at its
// nominal length in silence. Each voice file is levelled with loudnorm to about
// -16 LUFS so the beats match. No music. The output always has an AAC track.
//
//   tsx scripts/cut-voice.ts   -> footage/dextractor-voice-cut.mp4 and .json beside it

import { mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { CARD_CSS, CAPTION_CSS } from "./cards.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const RAW = join(root, "footage/raw");
// VOICE_DIR and CUT_OUT let a test render run elsewhere; the defaults are the real paths.
const VOICE = process.env.VOICE_DIR ?? join(root, "footage/voice");
const WORK = process.env.CUT_OUT ? `${process.env.CUT_OUT}.work` : join(root, "footage/.work-voice");
const OUT = process.env.CUT_OUT ?? join(root, "footage/dextractor-voice-cut.mp4");
const MANIFEST = OUT.replace(/\.mp4$/, ".json");
const FPS = 30;
const LEAD = 0.3;
const TAIL = 0.4;

// A close-up key: at shot time t the frame shows a 16:9 crop centred on
// (cx, cy) in 1920x1080 take pixels, zoomed z times. Keys ease between each other.
type Key = { t: number; z: number; cx: number; cy: number };
type Take = { kind: "take"; src: string; start: number; dur: number; caption?: string; sub?: string; corner?: string; keys?: Key[]; hold?: number; top?: boolean };
type Card = { kind: "card"; html: string; dur: number };
type Shot = Take | Card;
// fill: the shot that absorbs a voiced beat's extra time. "extend" plays more of
// the take and then holds its last frame; "holdStart" holds the shot's first
// frame (used where playing on would repeat the next beat's real-time footage).
// keep: the beat never runs shorter than nominal (real-time heal footage is not trimmed).
type Beat = { id: string; title: string; shots: Shot[]; fill?: { shot: number; mode: "extend" | "holdStart" }; keep?: boolean; needs?: string[] };

const FULL = (t: number): Key => ({ t, z: 1, cx: 960, cy: 540 });
const GRID = (t: number, z = 1.6): Key => ({ t, z, cx: 520, cy: 410 });
const GATE = (t: number): Key => ({ t, z: 2, cx: 1428, cy: 860 });
const NEXUS = (t: number): Key => ({ t, z: 1.9, cx: 492, cy: 920 });
const REAL = "real time · not sped up";

const BEATS: Beat[] = [
  {
    id: "01", title: "Cold open: the grid goes green (live heal, Dec 16)", keep: true,
    shots: [
      { kind: "take", src: "03-heal-97", start: 37.5, dur: 2.5, keys: [{ t: 0, z: 1.5, cx: 560, cy: 400 }] },
      { kind: "take", src: "03-heal-97", start: 40.0, dur: 3.5, caption: "20 of 97 tiles red → 97 of 97 green", sub: "the live heal, December 16", corner: REAL, keys: [{ t: 0, z: 1.5, cx: 560, cy: 400 }, FULL(2.4)] },
    ],
  },
  {
    id: "02", title: "The problem: Button at 200%, Badge in dark mode",
    shots: [
      { kind: "take", src: "02-red-grid-97", start: 0, dur: 3.0, caption: "For design-system teams: every component has to hold under real conditions.", sub: "justinperea.com, pass 1: 20 of 97 tiles red · 320 px, 200% zoom, long German, Arabic RTL, dark, max data, motion" },
      { kind: "take", src: "02-red-grid-97", start: 3.0, dur: 5.0, caption: "Button at 200%: the label spills out of a fixed 25 px height.", sub: "25 px was measured on the site.", keys: [FULL(0), { t: 0.8, z: 2.2, cx: 560, cy: 250 }, { t: 2.2, z: 2.2, cx: 560, cy: 250 }, { t: 3.2, z: 2, cx: 1345, cy: 370 }] },
      { kind: "take", src: "02-red-grid-97", start: 5.0, dur: 4.95, hold: 1.0, caption: "Badge in dark mode: label on its fill at 1.43:1. Text needs 4.5:1.", keys: [FULL(0), { t: 1.0, z: 1.9, cx: 520, cy: 380 }] },
    ],
  },
  {
    id: "03", title: "Extraction: tokens with provenance, ten components",
    shots: [
      { kind: "take", src: "01-extract", start: 0.3, dur: 4.0, caption: "justinperea.com, a real site. Extraction makes no model call.", sub: "site → tokens → components → 97-tile stress grid → gate → fixer subagents" },
      { kind: "take", src: "01-extract", start: 6.0, dur: 5.5, caption: "Every token says where it came from: measured, derived or default.", keys: [FULL(0), { t: 1.2, z: 2, cx: 1440, cy: 300 }] },
      { kind: "take", src: "01-extract", start: 12.0, dur: 6.2, caption: "Ten components and two screens, built from those tokens.", sub: "97 tiles: 12 rows under 8 conditions, plus the empty-orders case", keys: [FULL(0), { t: 1.2, z: 1.5, cx: 960, cy: 400 }] },
    ],
  },
  {
    id: "04", title: "The image route: npm run demo:image", needs: ["04-image"],
    shots: [
      { kind: "take", src: "04-image", start: 0.3, dur: 3.0, caption: "A design image works too: npm run demo:image. No key, no model call.", sub: "137 tokens from the mockup's pixels, 29 of them measured", keys: [{ t: 0, z: 1.7, cx: 560, cy: 300 }] },
      { kind: "take", src: "04-image", start: 10.0, dur: 3.0, caption: "The design sheet: the source, its rebuild from tokens.json, the difference heatmap." },
      { kind: "take", src: "04-image", start: 14.0, dur: 2.0, caption: "The fidelity view: each component beside the crop it came from." },
      { kind: "take", src: "04-image", start: 18.5, dur: 2.0, caption: "Pass 1 on the 97-tile grid: 78 green, 19 red.", keys: [{ t: 0, z: 1.6, cx: 600, cy: 462 }] },
    ],
  },
  {
    id: "05", title: "How Nexus was used", keep: true, fill: { shot: 0, mode: "holdStart" },
    shots: [
      { kind: "take", src: "03-heal-97", start: 0, dur: 6.5, caption: "Built in one Claude Code session under nexus claude, on Nexus Auto.", sub: "Nexus picks the model for every turn. The panel is this session's split from nexus claude usage.", top: true, keys: [NEXUS(0)] },
      { kind: "take", src: "03-heal-97", start: 6.5, dur: 6.5, caption: "/heal starts seven fixers: Claude Code subagents with two MCP tools.", sub: "get_defects and submit_patch · the build was planned first in 224 messages, all on Claude Opus", corner: REAL, keys: [NEXUS(0), FULL(1.6)] },
    ],
  },
  {
    id: "06", title: "The live heal, real time (Dec 16 take)", keep: true,
    shots: [
      { kind: "take", src: "03-heal-97", start: 13.0, dur: 11.0, caption: "Every patch goes through the gate. Red tiles turn green as patches land.", sub: "five checks and twelve anti-cheat rules", corner: REAL, keys: [FULL(0), FULL(3.5), GRID(5.5)] },
      { kind: "take", src: "03-heal-97", start: 24.0, dur: 13.5, caption: "The gate refuses what doesn't hold: a Checkbox fix with an unpaired disabled state.", sub: "UNPAIRED_FORCE_STATE · the file is restored byte for byte", corner: REAL, top: true, keys: [GRID(0), FULL(2.5), FULL(5.5), GATE(7.0), GATE(12.3), FULL(13.5)] },
      { kind: "take", src: "03-heal-97", start: 37.5, dur: 6.5, caption: "97 of 97 green, 30 s after the first accepted patch.", sub: "7 patches accepted, 4 refused · every fixer turn on Claude Opus, chosen by Nexus Auto", corner: REAL, keys: [FULL(0), { t: 1.5, z: 1.5, cx: 560, cy: 400 }, { t: 5.0, z: 1.5, cx: 560, cy: 400 }, FULL(6.2)] },
    ],
  },
  {
    id: "07", title: "Swap to goodmachines.ai and back",
    shots: [
      { kind: "take", src: "04a-b-pass1-97", start: 1.5, dur: 4.0, caption: "goodmachines.ai on a fresh pass-1 library: 19 red." },
      { kind: "take", src: "04b-swap-97", start: 6.8, dur: 2.8, caption: "The healed library, swapped to goodmachines.ai: only the tokens change." },
      { kind: "take", src: "04b-swap-97", start: 10.0, dur: 3.6, caption: "0 red, 0 new fixes: the fixes carry over." },
      { kind: "take", src: "04c-swap-back-97", start: 12.0, dur: 3.5, caption: "Back to justinperea.com: 0 red." },
    ],
  },
  {
    id: "08", title: "Mantine replay; a public URL in the grid's Run", needs: ["08-mantine", "08-url"],
    shots: [
      { kind: "take", src: "08-mantine", start: 1.0, dur: 2.6, caption: "Mantine 9.9.1, unmodified: pick it in the Library menu, press Replay heal.", corner: "replay of recorded patches · real gate", keys: [{ t: 0, z: 2.2, cx: 700, cy: 250 }] },
      { kind: "take", src: "08-mantine", start: 20.2, dur: 2.0, caption: "Mounted as it ships: 97 of 97 tiles red.", corner: "replay · 16.6 s skipped" },
      { kind: "take", src: "08-mantine", start: 42.2, dur: 2.6, caption: "After 10 accepted patches: 80 of 97 green.", sub: "16 tiles amber: Mantine's Badge type, accepted by policy · Button@motion red", corner: "replay · 20 s skipped" },
      { kind: "take", src: "08-url", start: 0.9, dur: 2.6, caption: "Any public URL: www.gov.uk, from the soak list.", corner: "real time", keys: [{ t: 0, z: 2.2, cx: 500, cy: 250 }] },
      { kind: "take", src: "08-url", start: 29.8, dur: 2.2, caption: "Extracted, generated and scored from scratch in 26 s: 20 of 97 red.", sub: "no model call", corner: "real time · 26.3 s skipped" },
    ],
  },
  {
    id: "09", title: "Diff drawer and export folder",
    shots: [
      { kind: "take", src: "05-diff-97", start: 4.0, dur: 4.5, caption: "Every accepted patch, with its reason and the tiles it fixed." },
      { kind: "take", src: "06-export", start: 0.6, dur: 3.5, caption: "What you take away: tokens.json, DESIGN.md, components, lint policy." },
    ],
  },
  {
    id: "10", title: "End card",
    shots: [
      { kind: "card", dur: 12, html: `<div class="wrap"><h1>“My favorite feature about Fireworks Nexus is…”</h1><p>The routing. In the heal you just saw, Nexus Auto sent all 25 fixer turns to Claude Opus. In the December 15 heal, all 29 fixer messages went to DeepSeek V4.1 Flash on Ultra-fast. Same Claude Code session.</p></div>` },
    ],
  },
];

const frames = (s: number) => Math.round(s * FPS);
const probe = (f: string) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim());
const voiceFor = (id: string) => ["m4a", "wav", "mp3"].map((e) => join(VOICE, `${id}.${e}`)).find(existsSync);

// Eased piecewise value of one key field at output time T (seconds), as an ffmpeg expression.
function keyExpr(keys: Key[], field: "z" | "cx" | "cy"): string {
  if (keys.length === 1) return String(keys[0][field]);
  let expr = String(keys[keys.length - 1][field]);
  for (let i = keys.length - 2; i >= 0; i--) {
    const a = keys[i], b = keys[i + 1];
    const span = Math.max(b.t - a.t, 1 / FPS);
    const u = `clip((T-${a.t})/${span},0,1)`;
    const e = `(${u}*${u}*(3-2*${u}))`;
    expr = `if(lt(T,${b.t}),${a[field]}+(${b[field] - a[field]})*${e},${expr})`;
  }
  return expr;
}

// The picture filter for a take: scale, optional holds, optional animated crop, caption on top.
function takeFilter(s: Take, holdStart: number, holdEnd: number): string {
  const parts = ["scale=1920:1080", "setsar=1"];
  if (holdStart > 0 || holdEnd > 0) parts.push(`tpad=start_mode=clone:start_duration=${holdStart.toFixed(3)}:stop_mode=clone:stop_duration=${holdEnd.toFixed(3)}`);
  if (s.keys?.length) {
    // Key times are shot times; a start hold shifts them so the crop waits on the held frame.
    const keys = s.keys.map((k) => ({ ...k, t: k.t + holdStart }));
    const T = `(on/${FPS})`;
    const z = keyExpr(keys, "z").replaceAll("T", T);
    const cx = keyExpr(keys, "cx").replaceAll("T", T);
    const cy = keyExpr(keys, "cy").replaceAll("T", T);
    // Work at 2x so the crop moves in half-pixel steps.
    parts.push("scale=3840:2160", `zoompan=z='${z}':x='max(0,min(iw-iw/zoom,(${cx})*2-iw/zoom/2))':y='max(0,min(ih-ih/zoom,(${cy})*2-ih/zoom/2))':d=1:s=1920x1080:fps=${FPS}`);
  }
  return `[0:v]${parts.join(",")}[v];[v][1:v]overlay=0:0[out]`;
}

async function main() {
  rmSync(WORK, { recursive: true, force: true });
  mkdirSync(WORK, { recursive: true });
  const beats = BEATS.filter((b) => {
    const missing = (b.needs ?? []).filter((n) => !existsSync(join(RAW, `${n}.mp4`)));
    if (missing.length) console.log(`beat ${b.id} left out: take ${missing.join(", ")} not filmed yet`);
    return missing.length === 0;
  });

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const videoFiles: string[] = [];
  const audioFiles: string[] = [];
  const manifest: any[] = [];
  let atFrames = 0;

  for (const b of beats) {
    const nominalFrames = b.shots.reduce((n, s) => n + frames(s.dur + (s.kind === "take" ? s.hold ?? 0 : 0)), 0);
    const voice = voiceFor(b.id);
    const voiceDur = voice ? probe(voice) : undefined;
    let beatFrames = voice ? frames(LEAD + voiceDur! + TAIL) : nominalFrames;
    if (b.keep) beatFrames = Math.max(beatFrames, nominalFrames);

    // Shot lengths in frames; the fill shot takes the difference.
    const lens = b.shots.map((s) => frames(s.dur + (s.kind === "take" ? s.hold ?? 0 : 0)));
    const fill = b.fill ?? { shot: b.shots.length - 1, mode: "extend" as const };
    let delta = beatFrames - nominalFrames;
    const extraStart = b.shots.map(() => 0);
    if (delta > 0) {
      lens[fill.shot] += delta;
      if (fill.mode === "holdStart") extraStart[fill.shot] = delta;
    } else {
      // Shorter voice: trim from the last shot backwards, keeping each shot at least 1 s.
      for (let i = lens.length - 1; i >= 0 && delta < 0; i--) {
        const cut = Math.min(-delta, Math.max(0, lens[i] - FPS));
        lens[i] -= cut; delta += cut;
      }
      beatFrames = lens.reduce((a, n) => a + n, 0);
    }

    const shotsOut: any[] = [];
    for (let i = 0; i < b.shots.length; i++) {
      const s = b.shots[i];
      const n = lens[i];
      const dur = n / FPS;
      const out = join(WORK, `b${b.id}-s${i}.mp4`);
      if (s.kind === "card") {
        await page.setContent(`<html><head><style>${CARD_CSS}</style></head><body>${s.html}</body></html>`);
        const png = join(WORK, `b${b.id}-card-${i}.png`);
        await page.screenshot({ path: png });
        execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-framerate", String(FPS), "-i", png, "-frames:v", String(n), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", out]);
        shotsOut.push({ kind: "card", dur, text: s.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() });
      } else {
        const src = join(RAW, `${s.src}.mp4`);
        if (!existsSync(src)) throw new Error(`missing take ${s.src}`);
        const takeLen = probe(src);
        const holdStart = extraStart[i] / FPS;
        // Play as much of the take as the shot needs and the take has; hold the last frame for the rest.
        const playable = Math.max(0, takeLen - s.start - 0.04);
        const play = Math.min(dur - holdStart, playable);
        const holdEnd = Math.max(0, dur - holdStart - play);
        const cap = join(WORK, `b${b.id}-cap-${i}.png`);
        // The corner label sits top centre here: top right would cover the grid's Green/Accepted/Refused counters.
        const capHtml = `<style>.corner{inset-inline-end:auto;left:50%;transform:translateX(-50%)}${s.top ? ".cap{top:120px;bottom:auto}" : ""}</style>${s.caption ? `<div class="cap"><div class="box">${s.caption}${s.sub ? `<span class="sub">${s.sub}</span>` : ""}</div></div>` : ""}${s.corner ? `<div class="corner">${s.corner}</div>` : ""}`;
        await page.setContent(`<html><head><style>${CAPTION_CSS}</style></head><body>${capHtml}</body></html>`);
        await page.screenshot({ path: cap, omitBackground: true });
        execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(s.start), "-t", play.toFixed(3), "-i", src, "-i", cap, "-filter_complex", takeFilter(s, holdStart, holdEnd + 0.1), "-map", "[out]", "-r", String(FPS), "-frames:v", String(n), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-an", out]);
        shotsOut.push({ kind: "take", src: s.src, start: s.start, played: +play.toFixed(3), holdStart: +holdStart.toFixed(3), holdEnd: +holdEnd.toFixed(3), dur: +dur.toFixed(3), caption: s.caption, sub: s.sub, corner: s.corner, captionTop: s.top, closeUp: s.keys });
      }
      videoFiles.push(out);
    }

    // The beat's sound: the levelled voice after LEAD seconds, or silence.
    const wav = join(WORK, `b${b.id}.wav`);
    // Exact sample count per beat (1600 samples a frame at 48 kHz) so the sound never drifts from the picture.
    const samples = beatFrames * (48000 / FPS);
    if (voice) {
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", voice, "-af", `loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,aformat=channel_layouts=stereo,adelay=${LEAD * 1000}:all=1,apad,atrim=end_sample=${samples}`, "-ar", "48000", "-ac", "2", wav]);
    } else {
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-af", `atrim=end_sample=${samples}`, wav]);
    }
    audioFiles.push(wav);

    manifest.push({ beat: b.id, title: b.title, start: +(atFrames / FPS).toFixed(3), dur: +(beatFrames / FPS).toFixed(3), nominal: +(nominalFrames / FPS).toFixed(3), voice: voice ? { file: voice.startsWith(root) ? voice.slice(root.length) : voice, seconds: +voiceDur!.toFixed(3) } : null, shots: shotsOut });
    atFrames += beatFrames;
  }
  await browser.close();

  const vlist = join(WORK, "video.txt");
  const alist = join(WORK, "audio.txt");
  writeFileSync(vlist, videoFiles.map((f) => `file '${f}'`).join("\n") + "\n");
  writeFileSync(alist, audioFiles.map((f) => `file '${f}'`).join("\n") + "\n");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", vlist, "-f", "concat", "-safe", "0", "-i", alist, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-r", String(FPS), "-c:a", "aac", "-b:a", "192k", "-af", "apad", "-t", (atFrames / FPS).toFixed(3), "-movflags", "+faststart", OUT]);
  const dur = probe(OUT);
  const voiced = manifest.filter((m) => m.voice).length;
  writeFileSync(MANIFEST, JSON.stringify({ out: OUT.startsWith(root) ? OUT.slice(root.length) : OUT, seconds: +dur.toFixed(2), planned: +(atFrames / FPS).toFixed(2), voicedBeats: voiced, rules: "trims, crops and held frames only; no speed change; hard cuts; captions burned in; voice levelled to about -16 LUFS; no music", beats: manifest }, null, 2) + "\n");
  console.log(`voice cut: ${OUT} · ${dur.toFixed(1)} s (planned ${(atFrames / FPS).toFixed(1)} s) · ${manifest.length} beats, ${voiced} voiced`);
  for (const m of manifest) console.log(`  ${m.beat}  ${m.start.toFixed(1).padStart(6)} s  ${m.dur.toFixed(1).padStart(5)} s  ${m.title}`);
}
main();
