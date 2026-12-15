// App entry. Routing by query string so the engine can hold one page per
// column: ?page=showcase|orders|settings|grid&fixture=en|de|ar|max|empty&mode=light|dark&dir=ltr|rtl
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./generated/tokens.css";
import meta from "./generated/meta.json";
import { Showcase } from "./showcase/Showcase.tsx";
import { Orders } from "./screens/Orders.tsx";
import { Settings } from "./screens/Settings.tsx";
import { GridView } from "./grid/GridView.tsx";
import { ExtractView, ExportView } from "./takes/Takes.tsx";
import { getFixture } from "./screens/fixtures.ts";

const params = new URLSearchParams(location.search);
const page = params.get("page") ?? "showcase";
const fixtureName = params.get("fixture") ?? "en";
const mode = params.get("mode") ?? meta.polarity ?? "light";
const dir = params.get("dir") ?? "ltr";
const column = params.get("column") ?? undefined;

document.documentElement.dataset.mode = mode === "dark" ? "dark" : "light";
document.documentElement.dir = dir;
document.body.style.margin = "0";
document.body.style.background = "var(--semantic-bg-canvas)";
document.documentElement.lang = fixtureName === "ar" ? "ar" : fixtureName === "de" ? "de" : "en";

const fixture = getFixture(fixtureName);

// A readiness signal for the engine's G3: count Vite HMR updates so a patch can
// wait for the page to actually apply the change instead of a fixed sleep.
const hot = (import.meta as unknown as { hot?: { on: (event: string, cb: () => void) => void } }).hot;
if (hot) {
  hot.on("vite:afterUpdate", () => {
    (window as unknown as { __dexHmr?: number }).__dexHmr = ((window as unknown as { __dexHmr?: number }).__dexHmr ?? 0) + 1;
  });
}

function App() {
  if (page === "orders") return <Orders data={fixture.orders} />;
  if (page === "settings") return <Settings data={fixture.settings} />;
  if (page === "grid") return <GridView />;
  if (page === "extract") return <ExtractView />;
  if (page === "export") return <ExportView />;
  const locale = fixtureName === "demax" ? "de" : fixtureName === "empty" ? "en" : (fixtureName as "en" | "de" | "ar" | "max");
  return <Showcase locale={locale} column={column} />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
