// Swap the end card into the draft cut (piece 11): render Justin's line from
// scripts/cards.ts, keep the approved cut up to its old end card, and append
// the new one. Nothing else in the cut is re-timed or re-encoded twice.
//
//   tsx scripts/end-card.ts [draft] [out]

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { CARD_CSS, END_CARD } from "./cards.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const draft = process.argv[2] ?? join(root, "footage/dextractor-draft-cut.mp4");
const out = process.argv[3] ?? join(root, "footage/dextractor-cut.mp4");
const WORK = join(root, "footage/.work-endcard");
const OLD_CARD = 5.0; // the placeholder card's length in the draft

const probe = (args: string[]) => execFileSync("ffprobe", args).toString().trim();
const draftDur = Number(probe(["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", draft]));
const body = draftDur - OLD_CARD;
if (!(body > 0)) throw new Error(`draft is ${draftDur} s; no body before the ${OLD_CARD} s card`);

rmSync(WORK, { recursive: true, force: true });
mkdirSync(WORK, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.setContent(`<html><head><style>${CARD_CSS}</style></head><body>${END_CARD.html}</body></html>`);
const png = join(WORK, "card.png");
await page.screenshot({ path: png });
await browser.close();

const card = join(WORK, "card.mp4");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-i", png, "-t", String(END_CARD.dur), "-r", "30", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-vf", `fade=t=in:st=0:d=0.25,fade=t=out:st=${END_CARD.dur - 0.25}:d=0.25`, card]);

const part = join(WORK, "body.mp4");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", draft, "-t", String(body), "-r", "30", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an", part]);

const list = join(WORK, "list.txt");
writeFileSync(list, `file '${part}'\nfile '${card}'\n`);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", out]);

const dur = Number(probe(["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out]));
console.log(`end card swapped: ${out} · ${dur.toFixed(1)} s (body ${body.toFixed(1)} s + card ${END_CARD.dur} s)`);
