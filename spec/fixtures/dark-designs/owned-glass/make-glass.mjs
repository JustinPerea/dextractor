// Builds the owned dark, glassy sample design used by the image route's tests
// and recorded runs (MIT, drawn by this repository, no third-party image).
// Geometry is known: a dark vertical gradient background with a soft green
// glow blob, a translucent glass card (its fill is a blend over the gradient
// and blob, not a flat colour) with a highlight border and rounded corners, a
// green pill badge and a green primary button with a soft glow around it.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const W = 900, H = 600;
const png = new PNG({ width: W, height: H });
const hex2rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const toHex = (c) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("")}`;
const set = (x, y, rgb) => { const i = (W * y + x) << 2; png.data[i] = rgb[0]; png.data[i + 1] = rgb[1]; png.data[i + 2] = rgb[2]; png.data[i + 3] = 255; };
const inside = (x, y, x0, y0, x1, y1, r) => {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const ox = x < x0 + r ? x0 + r - x : x > x1 - r ? x - (x1 - r) : 0;
  const oy = y < y0 + r ? y0 + r - y : y > y1 - r ? y - (y1 - r) : 0;
  return ox * ox + oy * oy <= r * r;
};
const rounded = (x0, y0, x1, y1, r, paint) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inside(x, y, x0, y0, x1, y1, r)) paint(x, y); };
const band = (x0, y0, x1, y1, rgb) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, rgb); };

const TOP = hex2rgb("#0e1620"), BOTTOM = hex2rgb("#1c2b3c");
const GLOW = hex2rgb("#22c55e");
const bgAt = (x, y) => {
  let c = mix(TOP, BOTTOM, y / (H - 1));
  // soft blurred green glow behind the glass card, lower left
  const d = Math.hypot(x - 210, y - 430) / 260;
  if (d < 1) c = mix(c, GLOW, (1 - d) ** 2 * 0.45);
  return c;
};
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) set(x, y, bgAt(x, y));

// Glass card: translucent blend (white 10% over the background) with a soft
// inner light and a 2 px highlight border; rounded 20 px. Its fill varies with
// the gradient and the glow behind it, so it has no single flat colour.
const CARD = { x0: 60, y0: 70, x1: 480, y1: 370, r: 20 };
const WHITE = [255, 255, 255];
const cardFill = (x, y) => {
  const base = mix(bgAt(x, y), WHITE, 0.10);
  const sheen = Math.max(0, 1 - Math.hypot(x - 150, y - 110) / 260) * 0.10;
  return mix(base, WHITE, sheen);
};
rounded(CARD.x0, CARD.y0, CARD.x1, CARD.y1, CARD.r, (x, y) => set(x, y, cardFill(x, y)));
// 2 px highlight border on the card edge
rounded(CARD.x0, CARD.y0, CARD.x1, CARD.y1, CARD.r, (x, y) => {
  const onEdge = !inside(x, y, CARD.x0 + 2, CARD.y0 + 2, CARD.x1 - 2, CARD.y1 - 2, CARD.r - 2);
  if (onEdge) set(x, y, mix(cardFill(x, y), WHITE, 0.42));
});

// A flat inner panel inside the card (a dark inset list), so the card has a child.
rounded(92, 196, 448, 262, 10, (x, y) => set(x, y, hex2rgb("#141c26")));
band(112, 218, 250, 224, hex2rgb("#c8d3e0"));
band(112, 238, 200, 243, hex2rgb("#7d8a99"));

// Title and label bars inside the card (solid bars, not glyphs: type abstains).
band(96, 104, 260, 116, hex2rgb("#e8eef5"));
band(96, 132, 330, 139, hex2rgb("#9aa7b8"));

// Green pill badge at the top of the card.
rounded(96, 154, 190, 182, 14, (x, y) => set(x, y, hex2rgb("#123524")));
band(112, 165, 174, 170, hex2rgb("#7ee2a8"));

// Green primary button with a soft glow around it.
const BTN = { x0: 96, y0: 292, x1: 276, y1: 340, r: 10 };
const BTN_FILL = hex2rgb("#22c55e");
rounded(BTN.x0, BTN.y0, BTN.x1, BTN.y1, BTN.r, (x, y) => set(x, y, BTN_FILL));
band(132, 312, 240, 320, hex2rgb("#06220f"));
// soft glow outside the button (falls off over 18 px), drawn after the button
for (let y = BTN.y0 - 18; y <= BTN.y1 + 18; y++) for (let x = BTN.x0 - 18; x <= BTN.x1 + 18; x++) {
  if (x < 0 || y < 0 || x >= W || y >= H) continue;
  if (inside(x, y, BTN.x0, BTN.y0, BTN.x1, BTN.y1, BTN.r)) continue;
  const dx = Math.max(BTN.x0 - x, x - BTN.x1, 0), dy = Math.max(BTN.y0 - y, y - BTN.y1, 0);
  const dist = Math.hypot(dx, dy);
  if (dist >= 18) continue;
  const k = (1 - dist / 18) ** 2 * 0.55;
  set(x, y, mix(bgAt(x, y), BTN_FILL, k));
}

const dir = fileURLToPath(new URL(".", import.meta.url));
writeFileSync(join(dir, "glass.png"), PNG.sync.write(png));
console.log("wrote glass.png 900x600");
