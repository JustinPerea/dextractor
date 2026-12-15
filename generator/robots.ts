// robots.txt gate for the website route (piece 4).
//
// The plan requires that only pages whose robots.txt allows the fetch are
// extracted. This is a small, strict parser: longest-match Allow/Disallow per
// group, the group chosen by the longest matching user-agent token, falling back
// to `*`. It is advisory in the same sense as dembrandt's own check, but here it
// is a hard gate: the extractor refuses a disallowed URL.

export type RobotsGroup = { agents: string[]; rules: { allow: boolean; path: string }[] };

export function parseRobots(text: string): RobotsGroup[] {
  const groups: RobotsGroup[] = [];
  let current: RobotsGroup | null = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (key === "allow" || key === "disallow") {
      if (value === "" && key === "disallow") continue; // an empty Disallow allows all
      current.rules.push({ allow: key === "allow", path: value });
    }
  }
  return groups;
}

/** The group that applies to `ua`: the longest user-agent token that is a prefix of it, else `*`. */
export function groupFor(groups: RobotsGroup[], ua: string): RobotsGroup | null {
  const u = ua.toLowerCase();
  let best: { group: RobotsGroup; len: number } | null = null;
  let star: RobotsGroup | null = null;
  for (const g of groups) {
    for (const a of g.agents) {
      if (a === "*") star = g;
      else if (u.startsWith(a) && (!best || a.length > best.len)) best = { group: g, len: a.length };
    }
  }
  return best?.group ?? star;
}

/** Whether `path` is allowed for `ua`. Longest matching rule wins; Allow wins a tie. */
export function isAllowed(robotsTxt: string, ua: string, path: string): boolean {
  const group = groupFor(parseRobots(robotsTxt), ua);
  if (!group) return true;
  const p = path || "/";
  let winner: { allow: boolean; len: number } | null = null;
  for (const rule of group.rules) {
    if (!rule.path) continue;
    const matches = p.startsWith(rule.path) || wildcardMatch(rule.path, p);
    if (!matches) continue;
    const len = rule.path.replace(/[*$]/g, "").length;
    if (!winner || len > winner.len || (len === winner.len && rule.allow)) winner = { allow: rule.allow, len };
  }
  return winner ? winner.allow : true;
}

function wildcardMatch(pattern: string, path: string): boolean {
  if (!pattern.includes("*") && !pattern.endsWith("$")) return false;
  const anchored = pattern.endsWith("$");
  const body = (anchored ? pattern.slice(0, -1) : pattern).split("*").map(escapeRe).join(".*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`).test(path);
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
