// Bounded crawl helpers: same-origin links from a page, filtered by robots.txt
// and by file type, in document order, deduplicated.

import { isAllowed } from "./robots.ts";

export const CRAWL_UA = "DextractorBot/0.1 (+design-token research; respects robots.txt)";

export function sameOriginLinks(html: string, base: string, robotsText: string, robotsStatus: number, ua = CRAWL_UA): string[] {
  const origin = new URL(base).origin;
  const seen = new Set<string>();
  const out: string[] = [];
  const robotsBlocked = robotsStatus === 429 || robotsStatus >= 500;
  for (const m of html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"'#]+)["']/gi)) {
    let u: URL;
    try { u = new URL(m[1], base); } catch { continue; }
    if (u.origin !== origin) continue;
    if (/\.(png|jpe?g|gif|svg|webp|pdf|zip|mp4|css|js|ico|woff2?)(\?|$)/i.test(u.pathname)) continue;
    u.hash = "";
    const href = u.href;
    if (seen.has(href)) continue;
    if (robotsBlocked || !isAllowed(robotsText, ua, u.pathname || "/")) continue;
    seen.add(href);
    out.push(href);
  }
  return out;
}
