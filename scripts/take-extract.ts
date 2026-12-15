// Prepare the extraction take: run the real website route on reference A, then
// write the take data (the site screenshot and a short token list with
// provenance) from its actual output.
//
//   tsx scripts/take-extract.ts [slug]

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { flattenTokens, resolveToken, EXT } from "../generator/contract/tokens.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const refs = JSON.parse(readFileSync(join(root, "references.json"), "utf8"));
const slug = process.argv[2] ?? refs.a;
const urls: Record<string, [string, string]> = { justinperea: ["https://justinperea.com/", "justinperea.com"], goodmachines: ["https://goodmachines.ai/", "goodmachines.ai"], govuk: ["https://www.gov.uk/", "GOV.UK"], wikipedia: ["https://www.wikipedia.org/", "Wikipedia"] };
const [url, label] = urls[slug];
execFileSync("node", ["--import", "tsx", "scripts/extract-site.ts", url, slug, "--label", label], { cwd: root, stdio: "inherit" });

const dir = join(root, "extractions", slug);
const meta = JSON.parse(readFileSync(join(dir, "meta.json"), "utf8"));
const doc = JSON.parse(readFileSync(join(dir, "tokens.json"), "utf8"));
const flat = flattenTokens(doc);
const pick = [
  "ref.color.accent.600", "semantic.dark.bg.canvas", "semantic.dark.fg.primary", "semantic.dark.fg.muted",
  "ref.font.family.sans", "ref.font.size.sm", "ref.space.4", "ref.radius.md",
  "component.button.height.md", "component.button.padding-inline.md", "component.button.fill.primary", "component.button.text.primary",
  "component.badge.fill.danger", "ref.motion.spring.quick.stiffness",
];
const tokens = pick.filter((p) => flat.has(p)).map((p) => {
  const t = resolveToken(flat, p).token;
  const v: any = t.$value;
  const value = typeof v === "object" && v && "hex" in v ? v.hex : typeof v === "object" && v && "value" in v ? `${v.value}${v.unit}` : Array.isArray(v) ? v[0] : String(v);
  const ext = (flat.get(p)!.$extensions as any)[EXT];
  return { path: p, value, kind: ext.reason_kind, evidence: ext.provenance[0]?.evidence ?? "" };
});
mkdirSync(join(root, "app/public/takes"), { recursive: true });
copyFileSync(join(dir, "screenshot.png"), join(root, "app/public/takes/reference.png"));
writeFileSync(join(root, "app/public/takes/extract.json"), JSON.stringify({ meta: { slug, label, url, extractMs: meta.extractMs }, tokens }, null, 2));
console.log(`take data for ${slug}: ${tokens.length} tokens, extract ${meta.extractMs} ms`);
