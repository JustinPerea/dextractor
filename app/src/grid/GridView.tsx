// Grid viewer (piece 7, polished for filming in piece 10). The compact status
// matrix springs from red to green; the large pane follows the component of the
// latest gate decision; the gate log shows accepts and refusals as they land;
// the Nexus meter reads `nexus claude usage` for the live session; the diff
// drawer shows an accepted patch line by line with its reason. Tile state is the
// only color on the matrix.
import { useEffect, useMemo, useRef, useState } from "react";
import styles from "./grid.module.css";

type Tile = { score: number; hard: number; soft: number; rules: Record<string, number>; accepted?: boolean; acceptedReason?: string };
type PolicyEntry = { component: string; rules: string[]; properties?: string[]; reason: string; decidedBy?: string; decidedOn?: string };
type Hunk = { old: string; new: string; reason: string };
type GateEvent = { at: string; component: string; accepted: boolean; why?: string; hunks: Hunk[]; tilesFixed?: string[]; recheckMs?: number };
type Nexus = { byModel: Record<string, { requests: number; output: number; fireworks: boolean }>; currentTurnModel: string | null; requests: number; fixerRequests: number } | null;
type GridData = {
  rows: string[];
  columns: string[];
  tiles: Record<string, Tile>;
  source?: string;
  summary?: { total: number; green: number; failing: number; medianRecheckMs?: number; deterministic?: boolean; accepted?: number; reverted?: number; derivedFills?: string[]; acceptedByPolicy?: number };
  policy?: { file: string; entries: PolicyEntry[]; error?: string };
  events?: GateEvent[];
  nexus?: Nexus;
  engine?: { url: string };
  run?: { ref: string; sourceId: string; phase: string; startedAt: number; steps: { label: string; ms: number }[]; done: boolean; error?: string; failing?: number } | null;
  replay?: { startedAt: number; done: boolean; total: number; accepted: number; refused: number; library?: string; error?: string } | null;
  adapter?: { library: string; version: string } | null;
  swap?: { startedAt: number; done: boolean; phase: string; ref: string; sourceId: string; carried?: number; newlyFailing?: number; failing?: number; error?: string } | null;
};

const LIBRARIES = [
  { id: "justinperea", label: "Our library (justinperea.com)" },
  { id: "mantine", label: "Mantine 9.9.1" },
  { id: "radix", label: "Radix Themes 3.3.0" },
  { id: "chakra", label: "Chakra UI 3.38.0" },
  { id: "storybook", label: "Storybook sample kit" },
];
const libLabel = (id?: string) => LIBRARIES.find((l) => l.id === id)?.label ?? id ?? "our library";

const GRID_URL = "/grid-data.json";
// The engine daemon. The page can drive a whole run through its tools, so a
// demo is one click instead of a terminal session.
const ENGINE_FALLBACK = "http://127.0.0.1:4317";
const SOURCES = [
  { label: "justinperea.com", ref: "https://justinperea.com", id: "justinperea" },
  { label: "goodmachines.ai", ref: "https://goodmachines.ai", id: "goodmachines" },
];

const FILM = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("film") === "1";

const COLUMN_LABEL: Record<string, string> = { rest: "Rest", w320: "320 px", zoom200: "200%", long: "Long", rtl: "RTL", dark: "Dark", maxdata: "Max data", motion: "Motion" };

// One click starts the whole pipeline on the engine: extract, build, generate,
// score. The engine owns the run, so a page reload cannot lose it, and the feed
// carries each finished step back to this bar.
type Run = { ref: string; sourceId: string; phase: string; startedAt: number; steps: { label: string; ms: number }[]; done: boolean; error?: string; failing?: number };

function RunBar({ run, replay, swap, adapter, source, engine }: { run?: Run | null; replay?: GridData["replay"]; swap?: GridData["swap"]; adapter?: GridData["adapter"]; source?: string; engine?: string }) {
  const refFor = (slug?: string) => SOURCES.find((s) => s.id === slug)?.ref ?? SOURCES[0].ref;
  const [url, setUrl] = useState(refFor(source));
  const [error, setError] = useState("");
  const [replayError, setReplayError] = useState("");
  const [swapError, setSwapError] = useState("");
  const [library, setLibrary] = useState("justinperea");
  const [now, setNow] = useState(Date.now());
  // Only this reference's run belongs in this bar; a swap leaves the old one.
  // A refused run never changes the library, so its sourceId does not match the
  // feed; an error is always shown.
  const mine = run && (!source || run.sourceId === source || run.error) ? run : null;
  const busy = !!mine && !mine.done;
  useEffect(() => {
    if (!busy) setUrl(refFor(source));
  }, [source]);
  useEffect(() => {
    if (!busy) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [busy]);
  const start = async () => {
    setError("");
    try {
      const res = await fetch(`${engine ?? ENGINE_FALLBACK}/run`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ref: url }) });
      const j = await res.json();
      if (!j.ok) setError(String(j.error ?? "the engine refused the run"));
    } catch (e) {
      setError(`engine not reachable: ${String((e as Error).message).slice(0, 80)}`);
    }
  };
  const replayBusy = !!replay && !replay.done;
  const swapBusy = !!swap && !swap.done;
  const onOther = (source ?? "").startsWith("goodmachines");
  const swapTo = onOther ? { ref: refFor("justinperea"), sourceId: "justinperea", label: "Swap to justinperea.com" } : { ref: refFor("goodmachines"), sourceId: "goodmachines", label: "Swap to goodmachines.ai" };
  const startSwap = async () => {
    setSwapError("");
    try {
      const res = await fetch(`${engine ?? ENGINE_FALLBACK}/swap`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ref: swapTo.ref, sourceId: swapTo.sourceId }) });
      const j = await res.json();
      if (!j.ok) setSwapError(String(j.error ?? "the engine refused the swap"));
    } catch (e) {
      setSwapError(`engine not reachable: ${String((e as Error).message).slice(0, 80)}`);
    }
  };
  const startReplay = async () => {
    setReplayError("");
    try {
      const res = await fetch(`${engine ?? ENGINE_FALLBACK}/replay`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ library }) });
      const j = await res.json();
      if (!j.ok) setReplayError(String(j.error ?? "the engine refused the replay"));
    } catch (e) {
      setReplayError(`engine not reachable: ${String((e as Error).message).slice(0, 80)}`);
    }
  };
  const restore = async () => {
    setReplayError("");
    try {
      const res = await fetch(`${engine ?? ENGINE_FALLBACK}/unmount`, { method: "POST" });
      const j = await res.json();
      if (!j.ok) setReplayError(String(j.error ?? "the engine refused to restore our library"));
    } catch (e) {
      setReplayError(`engine not reachable: ${String((e as Error).message).slice(0, 80)}`);
    }
  };
  const secs = busy && mine ? Math.max(0, (now - mine.startedAt) / 1000).toFixed(1) : "";
  const status = error || replayError || swapError || (swapBusy && swap
    ? `Swapping to ${swap.ref} · ${swap.phase}`
    : replayBusy && replay
    ? `Replaying ${libLabel(replay.library)} through the gate · ${replay.accepted + replay.refused} of ${replay.total}`
    : mine ? `${mine.phase}${busy ? ` · ${secs} s` : ""}`
    : swap && swap.done ? (swap.error ? `Swap stopped: ${swap.error.slice(0, 80)}` : `Swapped to ${swap.ref}: ${swap.carried ?? 0} of 97 carried, ${swap.newlyFailing ?? 0} new failures`)
    : replay && replay.done ? (replay.error ? `Replay stopped: ${replay.error.slice(0, 80)}` : `Replayed${replay.library && replay.library !== "justinperea" ? ` ${libLabel(replay.library)}` : ""}: ${replay.accepted} accepted, ${replay.refused} refused`)
    : adapter ? `Adapter mounted: ${adapter.library} ${adapter.version}` : "Type a URL and press Run.");
  return (
    <section className={styles.source} aria-label="Run a source">
      <div className={styles.sourceRow}>
        <label className={styles.sourceLabel} htmlFor="source-url">Source</label>
        <input id="source-url" className={styles.sourceInput} value={url} onChange={(e) => setUrl(e.target.value)} spellCheck={false} />
        <button type="button" className={styles.runBtn} onClick={start} disabled={busy || replayBusy || swapBusy}>{busy ? "Running…" : "Run"}</button>
        <select className={styles.libSelect} aria-label="Library to replay" value={library} onChange={(e) => setLibrary(e.target.value)} disabled={busy || replayBusy || swapBusy}>
          {LIBRARIES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
        </select>
        <button type="button" className={styles.replayBtn} onClick={startReplay} disabled={busy || replayBusy || swapBusy} title="Replay the accepted heal patches for the chosen library through the gate (no model, no session)">{replayBusy ? "Replaying…" : "Replay heal"}</button>
        <button type="button" className={styles.restoreBtn} onClick={restore} disabled={busy || replayBusy || swapBusy || !adapter} title="Put our own generated rows back (unmount the adapter)">Restore</button>
        <button type="button" className={styles.swapBtn} onClick={startSwap} disabled={busy || replayBusy || swapBusy} title="Extract the other reference and swap its tokens onto this library; the healed look files stay">{swapBusy ? "Swapping…" : swapTo.label}</button>
        <span className={styles.phase} aria-live="polite">{status}</span>
      </div>
      {!mine && !error ? (
        <p className={styles.hint}>
          <strong>Try this:</strong> press <strong>Run</strong> with the URL already in the box (justinperea.com, about 30 s) to extract, generate and score 97 tiles from scratch, or pick a library and press <strong>Replay heal</strong> to watch its accepted patches go through the gate (our library turns its 20 red tiles green; Mantine ends at 80 of 97 with the 16 policy-accepted tiles amber) — or type any public site&rsquo;s URL.
        </p>
      ) : null}
      {mine?.error ? (
        <p className={styles.refusal} role="status">
          <strong>Not read.</strong> {mine.error.replace(/^Stopped:s*/, "")}
        </p>
      ) : null}
      {mine?.steps.length ? (
        <ol className={styles.steps}>
          {mine.steps.map((s) => <li key={s.label} className={styles.step}>{s.label} · {(s.ms / 1000).toFixed(1)} s</li>)}
        </ol>
      ) : null}
    </section>
  );
}

function Intro() {
  const [gone, setGone] = useState(() => {
    try { return localStorage.getItem("dex-intro-dismissed") === "1"; } catch { return false; }
  });
  if (gone) return null;
  const dismiss = () => {
    try { localStorage.setItem("dex-intro-dismissed", "1"); } catch {}
    setGone(true);
  };
  return (
    <section className={styles.intro} aria-label="What you are looking at">
      <div className={styles.introText}>
        <strong>What you are looking at.</strong> The matrix is 97 tiles: ten components and two screens under eight conditions. Red carries the rule that failed; amber marks a finding policy.json accepts as an intentional deviation. The pane on the right previews the component a fixer last touched, and the gate log lists every patch with the reason it was accepted or refused.
      </div>
      <button type="button" className={styles.introBtn} onClick={dismiss}>Got it</button>
    </section>
  );
}

function shortModel(m: string): string {
  if (m.includes("deepseek")) return m.includes("ultrafast") ? "DeepSeek V4.1 Flash · Ultra-fast" : "DeepSeek V4.1 Flash";
  if (m.includes("glm")) return "GLM";
  if (m.includes("opus")) return "Claude Opus";
  if (m.includes("sonnet")) return "Claude Sonnet";
  if (m.includes("haiku")) return "Claude Haiku";
  return m;
}

function cleanLine(s: string): string {
  return s.replace(/\s+$/g, "");
}

export function GridView() {
  const [data, setData] = useState<GridData | null>(null);
  const [error, setError] = useState("");
  const [drawer, setDrawer] = useState<GateEvent | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    let stop = false;
    const load = () =>
      fetch(GRID_URL, { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => { if (!stop) { setData(d); setError(""); } })
        .catch((e) => { if (!stop) setError(String(e.message ?? e)); });
    load();
    const id = setInterval(load, 700);
    return () => { stop = true; clearInterval(id); };
  }, []);

  const events = data?.events ?? [];
  // `?diff=<Component>` opens the drawer on that component's latest accepted patch.
  const diffParam = new URLSearchParams(location.search).get("diff");
  useEffect(() => {
    if (!diffParam || drawer) return;
    const e = [...events].reverse().find((x) => x.accepted && x.component === diffParam);
    if (e) setDrawer(e);
  }, [diffParam, events.length]);
  const latest = events[events.length - 1];
  const focusComponent = latest?.component ?? "Button";
  const accepted = events.filter((e) => e.accepted);

  // The preview is a 640x400 page shown at 200%; scale it to whatever width the
  // pane has, so it never overflows a 1280-wide screen.
  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const w = wrapRef.current;
    const f = frameRef.current;
    if (!w || !f) return;
    const fit = () => { f.style.transform = `scale(${Math.max(0.6, w.clientWidth / 640)})`; };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(w);
    return () => ro.disconnect();
  }, [data === null]);

  // Follow the active component in the preview pane.
  useEffect(() => {
    const f = frameRef.current;
    if (!f) return;
    const scroll = () => {
      try {
        const d = f.contentDocument;
        const el = d?.querySelector(`[data-tile][data-component="${focusComponent}"]`);
        if (!d || !el) return;
        const view = d.defaultView;
        if (!view) return;
        view.scrollTo(0, el.getBoundingClientRect().top + view.scrollY - 80);
      } catch {}
    };
    scroll();
    const id = setInterval(scroll, 1500);
    return () => clearInterval(id);
  }, [focusComponent, data !== null]);

  const mix = useMemo(() => {
    const by = data?.nexus?.byModel ?? {};
    const total = Object.values(by).reduce((a, m) => a + m.requests, 0) || 1;
    return Object.entries(by)
      .sort((a, b) => b[1].requests - a[1].requests)
      .map(([model, m]) => ({ model, share: m.requests / total, requests: m.requests, fireworks: m.fireworks }));
  }, [data?.nexus]);

  if (error) return <main className={styles.page}><h1 className={styles.title}>Stress grid</h1><p className={styles.muted}>Grid data not found. Run the engine or <code>npm run grid</code>.</p></main>;
  if (!data) return <main className={styles.page}><h1 className={styles.title}>Stress grid</h1><p className={styles.muted}>Loading…</p></main>;

  const s = data.summary;
  // The policy panel and legend note appear only when the policy is doing
  // something: a tile accepted, or a file that could not be read.
  const policyActive = (s?.acceptedByPolicy ?? 0) > 0 || !!data.policy?.error;
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Stress grid</h1>
          <p className={styles.muted}>Reference {data.source ?? "—"}{data.adapter ? ` · adapter: ${data.adapter.library} ${data.adapter.version}` : ""} · 10 components and 2 screens under {data.columns.length} conditions</p>
        </div>
        <dl className={styles.counters}>
          <div><dt>Green</dt><dd className={styles.num}>{s?.green ?? 0}<span className={styles.of}>/{s?.total ?? 97}</span></dd></div>
          <div><dt>Accepted</dt><dd className={styles.num}>{s?.accepted ?? 0}</dd></div>
          {s?.acceptedByPolicy ? <div><dt>Accepted by policy</dt><dd className={styles.num}>{s.acceptedByPolicy}</dd></div> : null}
          <div><dt>Refused</dt><dd className={styles.num}>{events.filter((e) => !e.accepted).length}</dd></div>
          {s?.medianRecheckMs ? <div><dt>Recheck</dt><dd className={styles.num}>{Math.round(s.medianRecheckMs)}<span className={styles.of}> ms</span></dd></div> : null}
        </dl>
      </header>

      {/* ?film=1 hides the Run bar and the intro panel, so a re-filmed take keeps
          the framing of the takes the video was cut from (they predate both). */}
      {FILM ? null : <RunBar run={data.run} replay={data.replay} swap={data.swap} adapter={data.adapter} source={data.source} engine={data.engine?.url} />}
      {FILM ? null : <Intro />}

      <section className={styles.layout}>
        <div className={styles.left}>
          <table className={styles.matrix} aria-label="Tile status">
            <thead>
              <tr><th className={styles.rowHead} scope="col">Row</th>{data.columns.map((c) => <th key={c} scope="col">{COLUMN_LABEL[c] ?? c}</th>)}</tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row} className={row === focusComponent ? styles.activeRow : undefined}>
                  <th className={styles.rowHead} scope="row">{row}</th>
                  {data.columns.map((col) => {
                    const t = data.tiles[`${row}@${col}`];
                    const state = !t ? "missing" : t.accepted ? "accepted" : t.score === 0 ? "green" : "failing";
                    const rules = t ? Object.keys(t.rules).join(" ") : "";
                    const title = !t ? "not scored" : t.accepted ? `${row} at ${COLUMN_LABEL[col]}: accepted by policy — ${t.acceptedReason ?? ""}` : `${row} at ${COLUMN_LABEL[col]}: ${t.score === 0 ? "passes" : `score ${t.score} (${rules})`}`;
                    return (
                      <td key={col} className={`${styles.cell} ${styles[state]}`} title={title} data-state={state}>
                        <span className={styles.cellInner}>{t ? (t.score === 0 ? "" : rules.split(" ")[0]) : ""}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          <p className={styles.legend}>
            <strong>Rule badges</strong> H1 reflow · H2 text cut off · H3 overlap · H4 text contrast · H5 non-text contrast · H6 focus visible · H7 target size · H8 accessible name · H9 main landmark · T1 off the scale · T2 raw value · RTL physical
            {policyActive ? <> · <strong>Amber</strong> accepted by policy (reason below)</> : null}
          </p>

          {policyActive && data.policy ? (
            <section className={styles.policy} aria-label="Accepted by policy">
              <h2 className={styles.h2}>Accepted by policy <span className={styles.policyFile}>{data.policy.file}</span></h2>
              {data.policy.error ? <p className={styles.refusal}><strong>Policy not read.</strong> {data.policy.error}</p> : null}
              {data.policy.entries.length ? (
                <ul className={styles.policyList}>
                  {data.policy.entries.map((e, i) => (
                    <li key={i}>
                      <span className={styles.policyTag}>Accepted</span>
                      <span><strong>{e.component}</strong> · {e.rules.join(", ")}{e.properties?.length ? ` · ${e.properties.join(", ")}` : ""} — {e.reason}{e.decidedBy ? ` (${e.decidedBy}${e.decidedOn ? `, ${e.decidedOn}` : ""})` : ""}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}

          <section className={styles.nexus} aria-label="Nexus">
            <h2 className={styles.h2}>Nexus routing</h2>
            {mix.length ? (
              <>
                <div className={styles.bar}>
                  {mix.map((m) => <span key={m.model} className={m.fireworks ? styles.barFw : styles.barClaude} style={{ flexGrow: m.share }} />)}
                </div>
                <ul className={styles.mix}>
                  {mix.map((m) => (
                    <li key={m.model}><span className={m.fireworks ? styles.dotFw : styles.dotClaude} aria-hidden="true" />{shortModel(m.model)}<span className={styles.mixNum}>{m.requests} turns</span></li>
                  ))}
                </ul>
                <p className={styles.muted}>Fireworks Nexus Auto picks the model for each fixer turn. This is the split from <code>nexus claude usage</code> for this session, fixers included.</p>
              </>
            ) : <p className={styles.muted}>Waiting for the Nexus meter…</p>}
          </section>
        </div>

        <div className={styles.right}>
          <section className={styles.preview} aria-label="Active component at 200%">
            <h2 className={styles.h2}>{focusComponent} at 200%</h2>
            <div className={styles.frameWrap} ref={wrapRef}>
              <iframe ref={frameRef} className={styles.frame} title={`${focusComponent} preview`} src={`/?page=showcase&fixture=en&mode=light&dir=ltr&column=zoom200`} />
            </div>
          </section>

          <section className={styles.log} aria-label="Gate decisions">
            <h2 className={styles.h2}>Gate</h2>
            <ol className={styles.events}>
              {events.slice(-7).reverse().map((e, i) => (
                <li key={`${e.at}-${i}`} className={styles.event}>
                  <span className={e.accepted ? styles.tagOk : styles.tagNo}>{e.accepted ? "Accepted" : "Refused"}</span>
                  <span className={styles.eventMain}>
                    <strong>{e.component}</strong>{" "}
                    {e.accepted ? `fixed ${e.tilesFixed?.length ?? 0} tile${e.tilesFixed?.length === 1 ? "" : "s"}` : (e.why ?? "").split(":").slice(0, 2).join(":").slice(0, 80)}
                  </span>
                  {e.accepted ? <button type="button" className={styles.link} onClick={() => setDrawer(e)}>Diff</button> : null}
                </li>
              ))}
              {!events.length ? <li className={styles.muted}>No patches yet.</li> : null}
            </ol>
          </section>
        </div>
      </section>

      {drawer ? (
        <aside className={styles.drawer} aria-label="Patch diff">
          <header className={styles.drawerHead}>
            <h2 className={styles.h2}>{drawer.component} · look.module.css</h2>
            <button type="button" className={styles.link} onClick={() => setDrawer(null)}>Close</button>
          </header>
          <p className={styles.muted}>Fixed {drawer.tilesFixed?.join(", ") || "—"}{drawer.recheckMs ? ` · recheck ${drawer.recheckMs} ms` : ""}</p>
          {drawer.hunks.map((h, i) => (
            <div key={i} className={styles.hunk}>
              <p className={styles.reason}>{h.reason}</p>
              <pre className={styles.diff}>
                {h.old.split("\n").filter(Boolean).map((l, j) => <span key={`o${j}`} className={styles.del}>- {cleanLine(l)}{"\n"}</span>)}
                {h.new.split("\n").filter(Boolean).map((l, j) => <span key={`n${j}`} className={styles.add}>+ {cleanLine(l)}{"\n"}</span>)}
              </pre>
            </div>
          ))}
        </aside>
      ) : null}
    </main>
  );
}
