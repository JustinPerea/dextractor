// Takes (piece 10): two plain views for the film, built from real artifacts.
// ExtractView: the reference's own screenshot beside its tokens with provenance.
// ExportView: the export folder as written by `npm run export`.
import { useEffect, useState } from "react";
import styles from "./takes.module.css";

type Tok = { path: string; value: string; kind: string; evidence: string };

export function ExtractView() {
  const [toks, setToks] = useState<Tok[]>([]);
  const [meta, setMeta] = useState<{ slug: string; label: string; extractMs: number; url: string } | null>(null);
  useEffect(() => {
    fetch("/takes/extract.json", { cache: "no-store" }).then((r) => r.json()).then((j) => { setToks(j.tokens); setMeta(j.meta); }).catch(() => {});
  }, []);
  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.title}>{meta ? `Extracted from ${meta.label}` : "Extraction"}</h1>
        {meta ? <p className={styles.muted}>{meta.url} · robots.txt allowed · {(meta.extractMs / 1000).toFixed(1)} s in Playwright · no model call</p> : null}
      </header>
      <section className={styles.split}>
        <figure className={styles.shot}>
          <img src="/takes/reference.png" alt="The reference site as the extractor saw it" />
          <figcaption className={styles.muted}>The reference site at 1920 px</figcaption>
        </figure>
        <section className={styles.tokens} aria-label="Tokens with provenance">
          <h2 className={styles.h2}>tokens.json · every value has a reason</h2>
          <ul className={styles.list}>
            {toks.map((t, i) => (
              <li key={t.path} className={styles.tok} style={{ animationDelay: `${i * 70}ms` }}>
                {/^#[0-9a-f]{6}$/i.test(t.value) ? <span className={styles.swatch} style={{ background: t.value }} aria-hidden="true" /> : <span className={styles.swatchEmpty} aria-hidden="true" />}
                <span className={styles.path}>{t.path}</span>
                <span className={styles.val}>{t.value}</span>
                <span className={`${styles.chip} ${styles[t.kind] ?? ""}`}>{t.kind}</span>
              </li>
            ))}
          </ul>
        </section>
      </section>
    </main>
  );
}

export function ExportView() {
  const [tree, setTree] = useState<{ slug: string; root: string; files: { path: string; bytes: number }[] } | null>(null);
  useEffect(() => {
    fetch("/takes/export-tree.json", { cache: "no-store" }).then((r) => r.json()).then(setTree).catch(() => {});
  }, []);
  if (!tree) return <main className={styles.page}><p className={styles.muted}>Loading…</p></main>;
  const top = tree.files.filter((f) => f.path.split("/").length === 2);
  const comps = [...new Set(tree.files.filter((f) => f.path.includes("/components/")).map((f) => f.path.split("/")[2]))];
  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <h1 className={styles.title}>What you take away</h1>
        <p className={styles.muted}>{tree.root}/ · written by <code>npm run export</code> · {tree.files.length} files</p>
      </header>
      <section className={styles.tree}>
        <ul className={styles.files}>
          {top.map((f, i) => (
            <li key={f.path} className={styles.file} style={{ animationDelay: `${i * 90}ms` }}><span className={styles.name}>{f.path.split("/")[1]}</span><span className={styles.muted}>{(f.bytes / 1024).toFixed(1)} KB</span></li>
          ))}
          <li className={styles.file} style={{ animationDelay: `${top.length * 90}ms` }}><span className={styles.name}>components/</span><span className={styles.muted}>{comps.length} components</span></li>
          {comps.map((c, i) => (
            <li key={c} className={`${styles.file} ${styles.nested}`} style={{ animationDelay: `${(top.length + 1 + i) * 60}ms` }}><span className={styles.name}>{c}/</span><span className={styles.muted}>component.json · look.module.css · function.tsx</span></li>
          ))}
        </ul>
      </section>
    </main>
  );
}
