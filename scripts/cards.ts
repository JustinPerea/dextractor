// Card styling shared by the cut and the end-card swap, so both render the
// same card from one place.

export const CARD_CSS = `
  html,body{margin:0;width:1920px;height:1080px;background:#0e0f12;color:#ececee;font-family:-apple-system,"SF Pro Display",system-ui,sans-serif}
  .wrap{box-sizing:border-box;height:100%;padding:120px 160px;display:flex;flex-direction:column;justify-content:center;gap:28px}
  h1{margin:0;font-size:68px;font-weight:650;letter-spacing:-0.02em;line-height:1.08}
  p{margin:0;font-size:34px;line-height:1.4;color:#b9bbc2;max-width:1500px}
  .row{display:flex;gap:18px;flex-wrap:wrap;align-items:center;margin-top:10px}
  .box{border:1px solid #2e323a;background:#16181c;border-radius:14px;padding:18px 24px;font-size:28px}
  .arrow{color:#6f7380;font-size:30px}
  .muted{color:#9a9ca4}
  .big{font-size:120px;font-weight:700;letter-spacing:-0.03em;font-variant-numeric:tabular-nums}
  .red{color:#ff9c93}.green{color:#7fd99a}
  .placeholder{border:2px dashed #5a5d66;border-radius:18px;padding:56px 64px}
`;

// Caption overlay styling, shared by the cut and the final render.
export const CAPTION_CSS = `
  html,body{margin:0;width:1920px;height:1080px;background:transparent;font-family:-apple-system,"SF Pro Display",system-ui,sans-serif}
  .cap{position:absolute;inset-inline:0;bottom:64px;display:flex;justify-content:center}
  .box{max-width:1500px;background:rgba(8,9,11,0.86);color:#f2f2f4;border-radius:16px;padding:20px 30px;font-size:38px;line-height:1.3;text-align:center}
  .sub{display:block;margin-top:8px;font-size:26px;color:#b9bbc2}
  .corner{position:absolute;top:34px;inset-inline-end:40px;background:rgba(8,9,11,0.86);color:#f2f2f4;border-radius:12px;padding:10px 18px;font-size:26px;font-variant-numeric:tabular-nums}
`;

// Justin's end-card line, from the Auto routing fact and the filmed heal's own
// logs: 70 fixer turns on deepseek-v4p1-flash-1017-ultrafast (film-heal-A-model-mix.json)
// and 32 main-session turns on claude-opus-5-5 in the same window.
export const END_CARD = {
  dur: 6.0,
  html: `<div class="wrap"><h1>“My favorite feature about Fireworks Nexus is…”</h1><p>The routing. In the heal you just saw, all 70 fixer turns went to DeepSeek V4.1 Flash on Ultra-fast. My 32 planning turns stayed on Claude Opus. Same Claude Code session.</p></div>`,
};

// Justin approved this line on Dec 15 ("Yes, both"). It replaces the old opening
// caption on the same shot; the segment runs 5 s so the whole line can be read.
export const OPENING = {
  src: "01-extract",
  start: 0.3,
  dur: 5.0,
  caption: "For design-system teams: one component has to hold at 320 px, 200% zoom, RTL and dark.",
  sub: "Nobody checks all of that by hand after every token change. This does.",
};
