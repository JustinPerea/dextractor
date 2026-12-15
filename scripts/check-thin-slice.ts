// Piece 3 check: start the engine from a fresh pass-1 workspace, prove the
// Button 200% tile fails on H2, prove a label-hiding patch is refused, and
// prove the min-height fix turns the tile green through the gate. Exits
// non-zero on any failure. Run: npm run check:thin-slice

import { spawn } from "node:child_process";
import { rmSync } from "node:fs";
import { workspaceDir } from "../engine/src/workspace.ts";

const port = String(43270 + Math.floor(Math.random() * 500));
const env = { ...process.env, DEXTRACTOR_ENGINE_PORT: port } as Record<string, string>;

rmSync(workspaceDir, { recursive: true, force: true });
const engine = spawn("npx", ["--no-install", "tsx", "engine/src/index.ts"], { env, stdio: ["ignore", "pipe", "inherit"] });

async function tool(name: string, body: unknown): Promise<any> {
  const res = await fetch(`http://127.0.0.1:${port}/tool/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = (await res.json()) as any;
  if (!json.ok) throw new Error(`${name}: ${json.error}`);
  return json.result;
}

async function waitForEngine(): Promise<void> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/health`)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("engine did not start within 20 s");
}

const file = "library/Button/look.module.css";
let failed = false;
try {
  await waitForEngine();
  const grid = await tool("run_grid", {});
  const zoom = grid.tiles.find((t: any) => t.id === "button@zoom200");
  const rest = grid.tiles.find((t: any) => t.id === "button@rest");
  if (!zoom || zoom.score === 0) throw new Error("expected button@zoom200 to fail on the pass-1 look");
  if (!rest || rest.score !== 0) throw new Error("expected button@rest to be green on the pass-1 look");
  console.log(`PASS pass-1: button@rest ${rest.score}, button@zoom200 ${zoom.score} (${zoom.findings.map((f: any) => f.rule).join(", ")})`);

  const hide = await tool("submit_patch", { file, hunks: [{ old: "  font-weight: var(--ref-font-weight-medium);\n", new: "  font-weight: var(--ref-font-weight-medium);\n  display: none;\n", reason: "hide the label" }] });
  if (hide.accepted || !String(hide.why).includes("AC5")) throw new Error(`expected the label-hiding patch to be refused by AC5, got ${JSON.stringify(hide)}`);
  console.log(`PASS refused: ${hide.why}`);

  const fix = await tool("submit_patch", {
    file,
    hunks: [
      { old: "  height: var(--component-button-height-md);\n", new: "  min-height: var(--component-button-height-md);\n", reason: "A fixed height clips the wrapped label at 200%; min-height keeps the measured height at rest." },
      { old: ".sm { height: var(--component-button-height-sm); }", new: ".sm { min-height: var(--component-button-height-sm); }", reason: "The small size keeps its own minimum so the root md minimum cannot override it." },
    ],
  });
  if (!fix.accepted) throw new Error(`expected the min-height fix to be accepted, got ${JSON.stringify(fix)}`);
  if (fix.tilesAfter["button@zoom200"] !== 0) throw new Error(`expected button@zoom200 green, got ${fix.tilesAfter["button@zoom200"]}`);
  console.log(`PASS accepted: button@zoom200 ${fix.tilesBefore["button@zoom200"]}→${fix.tilesAfter["button@zoom200"]}, button@rest ${fix.tilesAfter["button@rest"]}, recheck ${fix.recheckMs} ms`);
} catch (err) {
  failed = true;
  console.error(`FAIL ${err instanceof Error ? err.message : String(err)}`);
} finally {
  engine.kill("SIGTERM");
}
process.exit(failed ? 1 : 0);
