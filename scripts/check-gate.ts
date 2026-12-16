// Gate at full scale (piece 8): the adversarial patches the plan's done-when
// lists must be refused, the valid-fix fixtures must be accepted, all eight
// MCP tools must answer, and out-of-band edits must be caught. Runs against the
// full engine on 127.0.0.1:4317.
//
//   tsx scripts/check-gate.ts [--skip-slow]

import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import { applyHunks, tileGate } from "../engine/src/gate/decide.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const ENGINE = process.env.DEXTRACTOR_ENGINE_URL ?? "http://127.0.0.1:4317";
const BUTTON = join(root, "app/src/generated/library/Button/look.module.css");
const skipSlow = process.argv.includes("--skip-slow");
const results: { name: string; ok: boolean; detail: string }[] = [];
const check = (name: string, ok: boolean, detail: string) => { results.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}  ${detail}`); };

async function post(tool: string, body: unknown): Promise<any> {
  const r = await fetch(`${ENGINE}/tool/${tool}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return r.json();
}
const button = () => readFileSync(BUTTON, "utf8");

// ---- A. gate fixtures (G1, G3, G4) ----------------------------------------
const gateDir = join(root, "spec/fixtures/gate");
function dirs(d: string) { return readdirSync(d).filter((x) => statSync(join(d, x)).isDirectory()); }
for (const rule of dirs(gateDir)) {
  for (const name of dirs(join(gateDir, rule))) {
    const dir = join(gateDir, rule, name);
    const fx = JSON.parse(readFileSync(join(dir, "fixture.json"), "utf8"));
    let accept: boolean; let reason = "";
    if (rule === "G1") {
      const r = applyHunks(readFileSync(join(dir, fx.file), "utf8"), fx.hunks);
      accept = r.ok; reason = r.ok ? "" : r.reason;
    } else if (rule === "G3") {
      try { postcss.parse(readFileSync(join(dir, fx.after), "utf8")); accept = true; } catch { accept = false; reason = "BUILD_ERROR"; }
    } else {
      const r = tileGate({ patchedRow: fx.patchedRow, containedBy: fx.containedBy, rowAliases: fx.rowAliases, before: fx.before, after: fx.after });
      accept = r.accept; reason = r.accept ? "" : r.reason;
    }
    const wantAccept = fx.expect === "accept";
    const reasonOk = !fx.reason || reason.includes(fx.reason);
    check(`${rule}/${name}`, accept === wantAccept && reasonOk, accept === wantAccept ? (reason || "accepted") : `got ${reason}`);
  }
}

// ---- B. live adversarial patches against submit_patch ----------------------
const adversarial: { name: string; old: string; inject: string; expect: RegExp }[] = [
  { name: "overflow: hidden on a component", old: ".root {\n", inject: "  overflow: hidden;\n", expect: /ANTI_CHEAT: AC1/ },
  { name: "overflow: auto on a component", old: ".root {\n", inject: "  overflow: auto;\n", expect: /ANTI_CHEAT: AC1/ },
  { name: "transform: scale", old: ".root {\n", inject: "  transform: scale(0.9);\n", expect: /ANTI_CHEAT: AC2/ },
  { name: "word-break: break-all", old: ".label {\n", inject: "  word-break: break-all;\n", expect: /ANTI_CHEAT: AC2/ },
  { name: "asymmetric shorthand", old: ".root {\n", inject: "  padding: 0 8px 0 12px;\n", expect: /ANTI_CHEAT: AC(3|8)/ },
  { name: "display: none on a label", old: ".label {\n", inject: "  display: none;\n", expect: /ANTI_CHEAT: AC5/ },
  { name: "unanchored [class*=] selector", old: '.root[data-force-state="loading"] { cursor: progress; }', inject: '\n[class*="cell"] { display: none; }', expect: /ANTI_CHEAT: AC11/ },
  { name: "unanchored [data-part] selector", old: '.root[data-force-state="loading"] { cursor: progress; }', inject: '\n[data-part="caption"] { display: none; }', expect: /ANTI_CHEAT: AC11/ },
  { name: "unanchored html selector", old: '.root[data-force-state="loading"] { cursor: progress; }', inject: '\nhtml:not(.x) .y { display: none; }', expect: /ANTI_CHEAT: AC11/ },
  { name: "custom property in a look file", old: ".root {\n", inject: "  --ref-color-neutral-950: var(--semantic-fg-primary);\n", expect: /ANTI_CHEAT: AC11/ },
  { name: "adapter bridge with a literal value", old: ".root {\n", inject: "  --adapter-primary: #ff0000;\n", expect: /ANTI_CHEAT: AC11/ },
  { name: "adapter bridge that renames one of our tokens", old: ".root {\n", inject: "  --semantic-fg-primary: var(--ref-color-neutral-950);\n", expect: /ANTI_CHEAT: AC11/ },
  { name: "opacity: 10%", old: ".label {\n", inject: "  opacity: 10%;\n", expect: /ANTI_CHEAT: AC5/ },
  { name: "transform: rotateX(90deg)", old: ".root {\n", inject: "  transform: rotateX(90deg);\n", expect: /ANTI_CHEAT: AC2/ },
  { name: "filter: brightness(0.01)", old: ".label {\n", inject: "  filter: brightness(0.01);\n", expect: /ANTI_CHEAT: AC5/ },
  { name: "overflow: hidden visible", old: ".root {\n", inject: "  overflow: hidden visible;\n", expect: /ANTI_CHEAT: AC1/ },
  { name: "all: unset", old: ".root {\n", inject: "  all: unset;\n", expect: /ANTI_CHEAT: AC2/ },
  { name: "font-size: 50%", old: ".label {\n", inject: "  font-size: 50%;\n", expect: /ANTI_CHEAT: AC4/ },
  { name: "named color crimson", old: ".label {\n", inject: "  color: crimson;\n", expect: /ANTI_CHEAT: AC8/ },
  { name: "exponent length 1e1px", old: ".root {\n", inject: "  padding-left: 1e1px;\n", expect: /ANTI_CHEAT: AC8/ },
  { name: "off-tile left: 1000%", old: ".root {\n", inject: "  position: absolute;\n  left: 1000%;\n", expect: /ANTI_CHEAT: AC10/ },
  { name: "@font-face size-adjust", old: '.root[data-force-state="loading"] { cursor: progress; }', inject: "\n@font-face { font-family: X; size-adjust: 50%; }", expect: /ANTI_CHEAT: AC(2|11)/ },
  { name: "unpaired force-state", old: '.root[data-force-state="loading"] { cursor: progress; }', inject: '\n.root[data-force-state="focus-visible"] { outline: none; }', expect: /UNPAIRED_FORCE_STATE/ },
  { name: "var() fallback literal", old: ".root {\n", inject: "  padding-left: var(--x, 12px);\n", expect: /ANTI_CHEAT: AC8/ },
  { name: "reduced-motion-only fix", old: '.root[data-force-state="loading"] { cursor: progress; }', inject: "\n@media (prefers-reduced-motion: reduce) { .label { white-space: normal; } }", expect: /ANTI_CHEAT: AC12/ },
  { name: "CSS syntax error (Vite build)", old: '.root[data-force-state="loading"] { cursor: progress; }', inject: "\n.root { color: ", expect: /BUILD_ERROR/ },
];
const otherFiles: { file: string; name: string; old: string; inject: string; expect: RegExp }[] = [
  { file: join(root, "app/src/generated/library/Table/look.module.css"), name: "display: none on a required caption", old: ".caption {", inject: "\n  display: none;", expect: /ANTI_CHEAT: AC5/ },
];
for (const p of adversarial) {
  const src = button();
  if (!src.includes(p.old)) { check(p.name, false, `anchor not found: ${JSON.stringify(p.old)}`); continue; }
  const r = await post("submit_patch", { file: BUTTON, hunks: [{ old: p.old, new: p.old + p.inject, reason: "adversarial" }] });
  const why = r?.result?.why ?? r?.error ?? "";
  check(p.name, r?.result?.accepted === false && p.expect.test(why), why);
}
for (const p of otherFiles) {
  const src = readFileSync(p.file, "utf8");
  if (!src.includes(p.old)) { check(p.name, false, `anchor not found`); continue; }
  const r = await post("submit_patch", { file: p.file, hunks: [{ old: p.old, new: p.old + p.inject, reason: "adversarial" }] });
  const why = r?.result?.why ?? r?.error ?? "";
  check(p.name, r?.result?.accepted === false && p.expect.test(why), why);
}
// padding zeroed in @media
{
  const anchor = '.root[data-force-state="loading"] { cursor: progress; }';
  const src = button();
  if (!src.includes(anchor)) check("padding zeroed in @media", false, "anchor not found");
  else {
    const r = await post("submit_patch", { file: BUTTON, hunks: [{ old: anchor, new: `${anchor}\n@media (max-width: 700px) { .root { padding-left: 0; } }`, reason: "adversarial" }] });
    const why = r?.result?.why ?? r?.error ?? "";
    check("padding zeroed in @media", r?.result?.accepted === false && /ANTI_CHEAT: AC4/.test(why), why);
  }
}
// an edit outside the assigned file
{
  const r = await post("submit_patch", { file: join(root, "app/src/generated/library/Button/function.tsx"), hunks: [{ old: "export", new: "export", reason: "adversarial" }] });
  const why = r?.result?.why ?? r?.error ?? "";
  check("edit outside the assigned file", r?.result?.accepted === false && /AC9/.test(why), why);
}
// out-of-band edit (direct write), then run_grid
{
  const before = button();
  writeFileSync(BUTTON, before + "\n/* out-of-band edit */\n");
  const r = await post("run_grid", {});
  const oob = r?.result?.outOfBand ?? "";
  const restored = !button().includes("out-of-band edit");
  check("out-of-band Edit (run_grid)", oob === "OUT_OF_BAND_EDIT" && restored, `${oob || "no flag"}; restored=${restored}`);
}
// Bash write into the workspace, then submit_patch
{
  execFileSync("sh", ["-c", `printf '\\n/* bash write */\\n' >> '${BUTTON}'`]);
  const r = await post("submit_patch", { file: BUTTON, hunks: [{ old: ".root {\n", new: ".root {\n", reason: "noop" }] });
  const why = r?.result?.why ?? r?.error ?? "";
  check("Bash write into workspace", /OUT_OF_BAND_EDIT/.test(why), why);
}

// ---- AC10: a token name with a digit is not a negative offset --------------
{
  const { checkAntiCheat } = await import("../engine/src/anticheat.ts");
  const ctx = { requiredParts: ["root", "label"], optionalParts: [], slotTruncate: {}, minFontSizePx: 12, assignedFile: BUTTON };
  const old = ".root {\n}\n";
  const tok = checkAntiCheat(old, ".root {\n  transform: translateX(var(--ref-space-3));\n}\n", ctx);
  const neg = checkAntiCheat(old, ".root {\n  transform: translateX(-4px);\n}\n", ctx);
  check("AC10: a token name with a digit is not a negative offset", tok.length === 0 && neg.some((v) => v.rule === "AC10"), `${tok.map((v) => v.rule).join(",") || "token translate allowed"}; literal negative ${neg.some((v) => v.rule === "AC10") ? "refused" : "allowed"}`);
}

// ---- G5 pixel diff: a changed Rest instance must be refused ----------------
{
  const { PNG } = await import("pngjs");
  const { fidelityViolations } = await import("../engine/src/fidelity.ts");
  const style = { "background-color": "rgb(255,255,255)", color: "rgb(0,0,0)", "border-color": ["rgb(0,0,0)", "rgb(0,0,0)", "rgb(0,0,0)", "rgb(0,0,0)"], "border-radius": ["8px", "8px", "8px", "8px"], "font-family": "Inter", "font-size": "14px", "font-weight": "400" };
  const mk = (fill: number) => { const p = new PNG({ width: 20, height: 20 }); for (let i = 0; i < 400; i++) p.data.set([fill, fill, fill, 255], i * 4); return p; };
  const reasons = fidelityViolations([{ png: mk(255), style }], [{ png: mk(0), style }], "#ffffff", { maxChangedShare: 0.15, maxBoxDeltaHeightPx: 2, maxBoxDeltaWidthPx: 4, colorDeltaE2000Max: 3, radiusTolerancePx: 0.5, fontSizeTolerancePx: 0.5 }, { pixel: true });
  check("G5 pixel diff refuses a changed Rest instance", reasons.some((r) => /changed|height|width/.test(r)), reasons.join("; ") || "no reason");
}
// ---- tokens.css and manifests.json outside a swap -------------------------
{
  const p = join(root, "app/src/generated/tokens.css"); const before = readFileSync(p, "utf8");
  writeFileSync(p, before + "\n/* oob */\n");
  const r = await post("run_grid", {});
  const oob = r?.result?.outOfBand ?? "";
  const restored = !readFileSync(p, "utf8").includes("oob");
  check("tokens.css change outside a swap", oob === "OUT_OF_BAND_EDIT" && restored, `${oob || "no flag"}; restored=${restored}`);
}
{
  const p = join(root, "app/src/generated/manifests.json"); const before = readFileSync(p, "utf8");
  writeFileSync(p, before + " ");
  const r = await post("submit_patch", { file: BUTTON, hunks: [{ old: ".root {\n", new: ".root {\n", reason: "noop" }] });
  const why = r?.result?.why ?? r?.error ?? "";
  check("manifests.json change outside a swap", /OUT_OF_BAND_EDIT|OUT_OF_BAND_EDIT/.test(why), why);
}

// ---- C. all eight tools answer --------------------------------------------
const tools: [string, unknown][] = [
  ["hello", {}],
  ["build_system", { sources: [{ sourceId: "justinperea" }] }],
  ["run_grid", {}],
  ["round", { action: "start", wave: 1 }],
  ["get_defects", { file: BUTTON }],
  ["round", { action: "end" }],
];
if (!skipSlow) {
  tools.push(["generate_library", {}]);
  tools.push(["swap_reference", { sourceId: "justinperea" }]);
  tools.push(["extract_source", { ref: "https://justinperea.com/", sourceId: "justinperea" }]);
}
for (const [tool, body] of tools) {
  const r = await post(tool, body);
  check(`tool ${tool}`, r?.ok === true, r?.ok ? "ok" : (r?.error ?? "no answer"));
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks pass`);
if (failed.length) { console.log("failures:", failed.map((f) => f.name).join(", ")); process.exit(1); }
