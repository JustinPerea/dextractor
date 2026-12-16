// Builds the owned sample design mockup used by the image route's tests and
// recorded runs (MIT, drawn by this repo, no third-party image).
// Geometry is known: a rounded card, a pill and a primary button on a canvas,
// with text bands inside each, so the pixel measurements can be checked.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const W = 640, H = 420;
const png = new PNG({ width: W, height: H });
const set = (x, y, hex) => {
  const i = (W * y + x) << 2;
  const [r, g, b] = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
  png.data[i] = r; png.data[i + 1] = g; png.data[i + 2] = b; png.data[i + 3] = 255;
};
const inside = (x, y, x0, y0, x1, y1, r) => {
  const cx = Math.max(x0 + r, Math.min(x, x1 - r));
  const cy = Math.max(y0 + r, Math.min(y, y1 - r));
  const dx = Math.max(x0 - x, x - x1, 0) || 1;
  const dy = Math.max(y0 - y, y - y1, 0) || 1;
  if (x >= x0 && x <= x1 && y >= y0 && y <= y1) {
    const ox = x < x0 + r ? x0 + r - x : x > x1 - r ? x - (x1 - r) : 0;
    const oy = y < y0 + r ? y0 + r - y : y > y1 - r ? y - (y1 - r) : 0;
    return ox * ox + oy * oy <= r * r;
  }
  return false;
};
const rounded = (x0, y0, x1, y1, r, hex) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inside(x, y, x0, y0, x1, y1, r)) set(x, y, hex);
};
const band = (x0, y0, x1, y1, hex) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, hex); };

const BG = "#f4f5f8", CARD = "#ffffff", INK = "#1c2230", MUTED = "#5c6270", ACCENT = "#2456d6", PILL = "#e6efff", PILLINK = "#1f4fc4";
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) set(x, y, BG);

// Card at (40,40)..(360,240), radius 12, with a title band and two body lines.
rounded(40, 40, 360, 240, 12, CARD);
band(64, 64, 200, 70, INK);            // title text, 7 px tall
band(64, 96, 300, 100, MUTED);         // body line 1, 5 px tall
band(64, 116, 260, 120, MUTED);        // body line 2, 5 px tall
// Pill at (40,280)..(160,312), radius 16 (pill), with its label.
rounded(40, 280, 160, 312, 16, PILL);
band(56, 293, 104, 297, PILLINK);      // pill label, 5 px tall
// Primary button at (40,340)..(240,388), radius 8, with its label.
rounded(40, 340, 240, 388, 8, ACCENT);
band(64, 360, 156, 366, "#ffffff");    // button label, 7 px tall
// A soft shadow band under the card (a few rows of darkened background).
for (let y = 241; y < 246; y++) for (let x = 52; x < 348; x++) set(x, y, "#e2e5ec");

const dir = fileURLToPath(new URL(".", import.meta.url));
writeFileSync(join(dir, "mockup.png"), PNG.sync.write(png));
console.log("wrote mockup.png 640x420");
