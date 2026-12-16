// Token-regression gate for a team's token pipeline: load two DTCG token
// files as the reference (base and head), build the library from each, score
// the 85 tiles under each, and report the tiles that turned red (with the
// failed rules and the changed tokens behind them). Exit code 1 on regression.
//
//   npm run check:tokens -- --base tokens.v1.json --head tokens.v2.json [--rows Button,Table]
//
// Two bundled pairs live under spec/fixtures/tokens-source/: design-tokens.json
// to design-tokens-v2.json (one colour changed) passes; design-tokens.json to
// design-tokens-regressed.json (the body size token nudged 16px to 15px) fails.
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:http";
import { closeSync, existsSync, openSync, readFileSync, rmSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { flattenTokens } from "../generator/contract/tokens.ts";
import { cssVarName } from "../generator/tokens-css.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const RESTORE = ["app/src/generated", "app/public/grid-data.json"];
const arg = (name: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : undefined; };
const baseFile = arg("--base"); const headFile = arg("--head");
const rowsFilter = (arg("--rows") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
if (!baseFile || !headFile) {
  console.error("usage: npm run check:tokens -- --base <tokens.v1.json> --head <tokens.v2.json> [--rows Button,Table]");
  process.exit(2);
}
for (const f of [baseFile, headFile]) if (!existsSync(resolve(f))) { console.error(`check:tokens: no such file: ${f}`); process.exit(2); }
const BASE = baseFile as string; const HEAD = headFile as string;

const children: ChildProcess[] = [];
const stop = (code = 0): never => {
  for (const c of children) { if (!c.pid) continue; try { process.kill(-c.pid, "SIGTERM"); } catch { try { c.kill("SIGTERM"); } catch {} } }
  process.exit(code);
};
function freePort(): number { const srv = createServer(); srv.listen(0); const p = (srv.address() as { port: number }).port; srv.close(); return p; }
async function waitFor(url: string, what: string, ms = 180000): Promise<void> {
  const until = Date.now() + ms;
  while (Date.now() < until) { try { const r = await fetch(url); if (r.ok) return; } catch {} await new Promise((r) => setTimeout(r, 250)); }
  throw new Error(`${what} did not answer at ${url} within ${ms / 1000} s`);
}

type Info = { value: string; kind: string; sources: string[] };
function tokenMap(slug: string): Map<string, Info> {
  const doc = JSON.parse(readFileSync(join(root, "extractions", slug, "tokens.json"), "utf8"));
  const out = new Map<string, Info>();
  for (const [path, t] of flattenTokens(doc)) {
    const ext = (t as { $extensions?: Record<string, { reason_kind?: string; provenance?: { source?: string }[] }> }).$extensions?.["com.justinperea.dextractor"];
    const raw = (t as { $value?: unknown }).$value as { value?: unknown; unit?: unknown } | string | undefined;
    const value = typeof raw === "string" ? raw : raw && typeof raw === "object" && "value" in raw && "unit" in raw ? `${raw.value}${raw.unit}` : JSON.stringify(raw);
    out.set(cssVarName(path), { value, kind: ext?.reason_kind ?? "?", sources: [...new Set((ext?.provenance ?? []).map((p) => p.source).filter(Boolean) as string[])] });
  }
  return out;
}

async function main(): Promise<void> {
  const cleanBefore = (() => { try { return execFileSync("git", ["status", "--porcelain", ...RESTORE], { cwd: root }).toString().trim() === ""; } catch { return false; } })();
  const appPort = freePort(); const appUrl = `http://127.0.0.1:${appPort}`;
  const logFile = (name: string) => { const fd = openSync(join(process.env.TMPDIR ?? "/tmp", name), "w"); return [fd, fd] as const; };
  const appLog = logFile("check-tokens-vite.log");
  children.push(spawn("npm", ["run", "dev", "--", "--port", String(appPort), "--strictPort", "--bypass-lock"], { cwd: root, stdio: ["ignore", ...appLog], detached: true }));
  const engLog = logFile("check-tokens-engine.log");
  await waitFor(appUrl, "the app", 120000);
  const enginePort = freePort(); const engineUrl = `http://127.0.0.1:${enginePort}`;
  children.push(spawn("npx", ["tsx", "engine/src/full.ts"], { cwd: root, env: { ...process.env, DEXTRACTOR_ENGINE_PORT: String(enginePort), DEXTRACTOR_APP_URL: appUrl }, stdio: ["ignore", ...engLog], detached: true }));
  await waitFor(`${engineUrl}/health`, "the engine", 120000);
  const tool = async (name: string, input: Record<string, unknown> = {}) => {
    let lastErr: unknown;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const res = await fetch(`${engineUrl}/tool/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
        const j = await res.json();
        if (!j.ok) throw new Error(`${name}: ${j.error}`);
        return j.result;
      } catch (err) { lastErr = err; await new Promise((r) => setTimeout(r, 600)); }
    }
    throw lastErr;
  };
  type Tile = { id: string; score: number; findings: { rule: string; part?: string; message?: string; measured?: string; expected?: string }[] };
  const score = async (file: string, slug: string): Promise<{ tiles: Tile[]; tokens: Map<string, Info> }> => {
    rmSync(join(root, "extractions", slug), { recursive: true, force: true });
    execFileSync("npx", ["tsx", "scripts/extract-tokens.ts", resolve(file), slug, "--label", basename(file)], { cwd: root, stdio: "ignore" });
    await tool("build_system", { sources: [{ sourceId: slug }] });
    await tool("generate_library");
    const g = await tool("run_grid");
    return { tiles: (g.tiles ?? []) as Tile[], tokens: tokenMap(slug) };
  };

  console.log("dextractor check:tokens · a token change scored against the previous tokens\n");
  console.log(`  base  ${baseFile}`);
  const base = await score(BASE, "check-tokens-base");
  console.log(`  head  ${headFile}`);
  const head = await score(HEAD, "check-tokens-head");
  const redOf = (ts: Tile[]) => ts.filter((t) => t.score > 0).length;
  console.log(`  tiles base: ${redOf(base.tiles)} of ${base.tiles.length} red · head: ${redOf(head.tiles)} of ${head.tiles.length} red`);

  const baseBy = new Map(base.tiles.map((t) => [t.id, t]));
  const inScope = (id: string) => !rowsFilter.length || rowsFilter.includes(id.split("@")[0]);
  const regressions = head.tiles.filter((t) => inScope(t.id) && ((baseBy.get(t.id)?.score ?? 0) === 0 && t.score > 0 || t.score > (baseBy.get(t.id)?.score ?? 0)));
  const fixed = head.tiles.filter((t) => inScope(t.id) && (baseBy.get(t.id)?.score ?? 0) > 0 && t.score === 0);

  const allChanged = [...head.tokens.keys()].filter((v) => base.tokens.get(v)?.value !== head.tokens.get(v)?.value);
  const changedTokens = (row: string): { vars: string[]; scope: "row" | "system" } => {
    const file = join(root, "app/src/generated/library", row, "look.module.css");
    const vars = existsSync(file) ? [...new Set([...readFileSync(file, "utf8").matchAll(/var\((--[a-z0-9-]+)\)/g)].map((m) => m[1]))] : [];
    const mine = vars.filter((v) => base.tokens.get(v)?.value !== head.tokens.get(v)?.value);
    // A tile can fail on a token its look file never names (an inherited 16px
    // default is off the scale once the body token moves to 15px), so fall back
    // to every token that changed between the two files.
    return mine.length ? { vars: mine, scope: "row" } : { vars: allChanged, scope: "system" };
  };
  const printTokens = (row: string) => {
    const { vars, scope } = changedTokens(row);
    if (!vars.length) return;
    console.log(`    changed tokens ${scope === "row" ? `referenced by ${row}/look.module.css` : `between the two files (${row}/look.module.css names none of them)`}:`);
    for (const v of vars.slice(0, 8)) {
      const b = base.tokens.get(v); const h = head.tokens.get(v);
      console.log(`      ${v}: ${b?.value} → ${h?.value} · ${h?.kind ?? "?"} · from ${h?.sources?.join(", ") || "?"}`);
    }
  };

  const shownRows = new Set<string>();
  for (const t of regressions) {
    const row = t.id.split("@")[0];
    const before = baseBy.get(t.id)?.score ?? 0;
    console.log(`\n  REGRESSION ${t.id}  ${before} → ${t.score}${before === 0 ? " (newly red)" : " (worse)"}`);
    for (const f of t.findings.slice(0, 4)) console.log(`    ${f.rule} ${f.part ?? ""}: ${f.message ?? ""}${f.measured ? ` (measured ${f.measured}, expected ${f.expected ?? ""})` : ""}`);
    if (!shownRows.has(row)) { shownRows.add(row); printTokens(row); }
  }
  if (fixed.length) console.log(`\n  fixed: ${fixed.map((t) => t.id).join(", ")}`);
  if (regressions.length) {
    const newlyRed = regressions.filter((t) => (baseBy.get(t.id)?.score ?? 0) === 0).length;
    console.log(`\n  FAIL: ${regressions.length} tile(s) regressed against the base tokens (${newlyRed} newly red, ${regressions.length - newlyRed} worse).`);
  } else console.log("\n  PASS: no tile regressed against the base tokens.");

  for (const c of children) { try { if (c.pid) process.kill(-c.pid, "SIGTERM"); } catch {} }
  rmSync(join(root, "extractions", "check-tokens-base"), { recursive: true, force: true });
  rmSync(join(root, "extractions", "check-tokens-head"), { recursive: true, force: true });
  if (cleanBefore) { try { execFileSync("git", ["checkout", "--", ...RESTORE], { cwd: root }); rmSync(join(root, "app/src/generated/library/.adapter.json"), { force: true }); console.log("  restored " + RESTORE.join(", ")); } catch {} }
  stop(regressions.length ? 1 : 0);
}

main().catch((err) => { const e = err as { message?: string; cause?: { code?: string } }; console.error(`${e.message ?? String(err)}${e.cause?.code ? ` (${e.cause.code})` : ""}`); stop(2); });
