// Which rows contain which: derived from the source, not hard-coded. A row is
// contained by every composite and every screen that imports its function.tsx,
// directly or through another row (the orders screen holds a Table, which holds
// a Checkbox and a Badge). G4 scopes a patch to its row and everything that
// contains it, so a patch that improves its row but worsens a screen that
// embeds it is refused.
//
// Read again for every patch: an adapter can mount rows whose imports differ
// from ours.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** Screens, by the row name their tiles carry, and the file that renders them. */
export const SCREEN_FILES: Record<string, string> = { orders: "Orders.tsx", settings: "Settings.tsx" };

const importsOf = (code: string): string[] =>
  [...new Set([...code.matchAll(/from\s+"[^"]*?(?:library\/|\.\.\/)([A-Z][A-Za-z]+)\/function(?:\.tsx)?"/g)].map((m) => m[1]))];

/**
 * containedBy[row] = every row or screen that contains it, transitively.
 * libraryDir holds <Row>/function.tsx; screensDir holds the screen files.
 */
export function deriveContainedBy(libraryDir: string, screensDir: string): Record<string, string[]> {
  const direct: Record<string, string[]> = {};
  const add = (container: string, inner: string) => {
    if (container === inner) return;
    (direct[inner] ??= []).includes(container) || direct[inner].push(container);
  };
  for (const row of readdirSync(libraryDir)) {
    const fn = join(libraryDir, row, "function.tsx");
    if (!existsSync(fn)) continue;
    for (const inner of importsOf(readFileSync(fn, "utf8"))) add(row, inner);
  }
  for (const [screen, file] of Object.entries(SCREEN_FILES)) {
    const p = join(screensDir, file);
    if (!existsSync(p)) continue;
    for (const inner of importsOf(readFileSync(p, "utf8"))) add(screen, inner);
  }
  const out: Record<string, string[]> = {};
  for (const row of Object.keys(direct)) {
    const seen = new Set<string>();
    const stack = [...direct[row]];
    while (stack.length) {
      const c = stack.pop()!;
      if (seen.has(c)) continue;
      seen.add(c);
      stack.push(...(direct[c] ?? []));
    }
    out[row] = [...seen].sort();
  }
  return out;
}
