// Motion check: every transition and animation in the generated library must
// name the motion tokens, and the tokens must exist in tokens.css. A literal
// duration or easing is what a measured motion is meant to replace.
//
//   npm run check:motion

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkMotionCss } from "../generator/motion.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const LIB = join(root, "app/src/generated/library");
const CSS = join(root, "app/src/generated/tokens.css");

const css = readFileSync(CSS, "utf8");
const missing: string[] = [];
for (const name of ["--ref-motion-duration-fast", "--ref-motion-duration-normal", "--ref-motion-easing-standard"]) {
  if (!css.includes(`${name}:`)) missing.push(`tokens.css does not define ${name}`);
}

const problems: string[] = [...missing];
let declarations = 0;
for (const dir of readdirSync(LIB)) {
  const file = join(LIB, dir, "look.module.css");
  let text: string;
  try { text = readFileSync(file, "utf8"); } catch { continue; }
  declarations += (text.match(/(?:transition|animation)(?:-[a-z]+)?\s*:/g) ?? []).length;
  problems.push(...checkMotionCss(text, `${dir}/look.module.css`));
}

if (problems.length) {
  console.error(`motion: ${problems.length} problem(s)`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`motion: ${declarations} transition declaration(s) across the library all name the motion tokens`);
