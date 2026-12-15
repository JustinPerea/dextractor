// The final cut (piece 11): both approved lines in one render, and nothing
// else re-timed. It replaces the draft's first segment with the approved
// opening line, keeps the approved body byte for byte from the draft (one
// re-encode, no trims inside), and appends the approved end card.
//
//   tsx scripts/final-cut.ts

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { CARD_CSS, CAPTION_CSS, END_CARD, OPENING } from "./cards.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const RAW = join(root, "footage/raw");
const DRAFT = join(root, "footage/dextractor-draft-cut.mp4");
const OUT = join(root, "footage/dextractor-final-cut.mp4");
const WORK = join(root, "footage/.work-final");
const OLD_FIRST = 3.2; // the draft's first segment, the shot the new line replaces
const OLD_CARD = 5.0; // the draft's placeholder end card

const probe = (args: string[]) => execFileSync("ffprobe", args).toString().trim();
const draftDur = Number(probe(["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", DRAFT]));
const bodyDur = draftDur - OLD_FIRST - OLD_CARD;

rmSync(WORK, { recursive: true, force: true });
mkdirSync(WORK, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });

// 1. The approved opening line, over the same shot, longer so it can be read.
const capPng = join(WORK, "opening.png");
await page.setContent(`<html><head><style>${CAPTION_CSS}</style></head><body><div class="cap"><div class="box">${OPENING.caption}<span class="sub">${OPENING.sub}</span></div></div></body></html>`);
await page.screenshot({ path: capPng, omitBackground: true });
const opening = join(WORK, "opening.mp4");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(OPENING.start), "-t", String(OPENING.dur), "-i", join(RAW, `${OPENING.src}.mp4`), "-i", capPng, "-filter_complex", `[0:v]scale=1920:1080,setsar=1[v];[v][1:v]overlay=0:0,fade=t=in:st=0:d=0.2,fade=t=out:st=${OPENING.dur - 0.2}:d=0.2`, "-r", "30", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an", opening]);

// 2. The approved body, from the draft, frame-accurate.
const body = join(WORK, "body.mp4");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(OLD_FIRST), "-t", String(bodyDur), "-i", DRAFT, "-r", "30", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an", body]);

// 3. The approved end card.
const cardPng = join(WORK, "endcard.png");
await page.setContent(`<html><head><style>${CARD_CSS}</style></head><body>${END_CARD.html}</body></html>`);
await page.screenshot({ path: cardPng });
await browser.close();
const card = join(WORK, "endcard.mp4");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-i", cardPng, "-t", String(END_CARD.dur), "-r", "30", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-vf", `fade=t=in:st=0:d=0.25,fade=t=out:st=${END_CARD.dur - 0.25}:d=0.25`, card]);

const list = join(WORK, "list.txt");
writeFileSync(list, [opening, body, card].map((f) => `file '${f}'`).join("\n") + "\n");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", OUT]);

const dur = Number(probe(["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", OUT]));
console.log(`final cut: ${OUT} · ${dur.toFixed(1)} s (opening ${OPENING.dur} + body ${bodyDur.toFixed(1)} + card ${END_CARD.dur})`);
