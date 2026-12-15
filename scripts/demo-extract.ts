// Judge path, zero keys and zero accounts (plan section 3, "Judge
// reproducibility"). When finished it runs extraction, library generation,
// stress scoring and a token swap with no model call. Piece 1 is a stub that
// says what is coming and exits cleanly, so the command exists from the first
// commit.

const steps = [
  ["extract", "piece 4: website route through dembrandt"],
  ["normalize", "piece 4: tokens.json (DTCG 2025.10), DESIGN.md, tokens.css"],
  ["generate", "piece 5: ten components from fixed recipes"],
  ["score", "piece 7: the 85-tile stress grid"],
  ["swap", "piece 9: reference A to B, tokens only"],
] as const;

console.log("dextractor demo:extract (scaffold stub)");
for (const [step, when] of steps) console.log(`  - ${step.padEnd(10)} not built yet (${when})`);
console.log("Nothing ran. This command needs no keys or accounts, now or later.");
