// Piece 3 thin slice: the workspace the engine owns. The engine writes it on
// first run from engine/thin-slice/ (the pass-1 Button), keeps a sha256 of
// every file, and is the only writer. workspace/ is gitignored.

import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const repoDir = resolve(here, "../..");
export const workspaceDir = join(repoDir, "workspace");
const thinSliceDir = join(repoDir, "engine/thin-slice");

export const BUTTON_LOOK = "library/Button/look.module.css";
export const BUTTON_FUNCTION = "library/Button/function.tsx";
export const TOKENS_CSS = "tokens.css";
export const SHOWCASE = "button-showcase.html";

const SEED = [TOKENS_CSS, SHOWCASE, BUTTON_LOOK, BUTTON_FUNCTION];

export function ensureWorkspace(): void {
  mkdirSync(workspaceDir, { recursive: true });
  for (const rel of SEED) {
    const dest = join(workspaceDir, rel);
    if (!existsSync(dest)) {
      mkdirSync(dirname(dest), { recursive: true });
      cpSync(join(thinSliceDir, rel), dest);
    }
  }
}

export function resetWorkspace(): void {
  for (const rel of SEED) cpSync(join(thinSliceDir, rel), join(workspaceDir, rel));
}

export const sha = (text: string | Buffer) => createHash("sha256").update(text).digest("hex");

/** Synchronous sha256 of every workspace file (spec gate.outOfBand). */
export function hashWorkspace(): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.set(relative(workspaceDir, p), sha(readFileSync(p)));
    }
  };
  if (existsSync(workspaceDir)) walk(workspaceDir);
  return out;
}

/** Canonicalizes a patch path and refuses anything outside the workspace. */
export function resolveWorkspaceFile(file: string): string {
  const abs = resolve(workspaceDir, file);
  const rel = relative(workspaceDir, abs);
  if (rel.startsWith("..") || rel.includes("..")) throw new Error(`path ${file} escapes the workspace`);
  return abs;
}

export function readWorkspace(file: string): string {
  return readFileSync(resolveWorkspaceFile(file), "utf8");
}
export function writeWorkspace(file: string, text: string): void {
  writeFileSync(resolveWorkspaceFile(file), text);
}

/** Length and color token values from tokens.css, for T2. */
export function tokenValues(): { lengths: Set<number>; colors: Set<string> } {
  const css = readWorkspace(TOKENS_CSS);
  const lengths = new Set<number>();
  const colors = new Set<string>();
  for (const m of css.matchAll(/:\s*([^;]+);/g)) {
    const v = m[1].trim();
    const len = /^(-?\d*\.?\d+)(px|rem)$/.exec(v);
    if (len) lengths.add(Math.round(parseFloat(len[1]) * (len[2] === "rem" ? 16 : 1) * 100) / 100);
    if (/^#[0-9a-fA-F]{6}$/.test(v)) colors.add(v.toLowerCase());
  }
  return { lengths, colors };
}
