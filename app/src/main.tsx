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
import { getFixture } from "./screens/fixtures.ts";

const params = new URLSearchParams(location.search);
const page = params.get("page") ?? "showcase";
const fixtureName = params.get("fixture") ?? "en";
const mode = params.get("mode") ?? meta.polarity ?? "light";
const dir = params.get("dir") ?? "ltr";
const column = params.get("column") ?? undefined;

document.documentElement.dataset.mode = mode === "dark" ? "dark" : "light";
document.documentElement.dir = dir;
document.documentElement.lang = fixtureName === "ar" ? "ar" : fixtureName === "de" ? "de" : "en";

const fixture = getFixture(fixtureName);

function App() {
  if (page === "orders") return <Orders data={fixture.orders} />;
  if (page === "settings") return <Settings data={fixture.settings} />;
  if (page === "grid") return <GridView />;
  const locale = fixtureName === "demax" ? "de" : fixtureName === "empty" ? "en" : (fixtureName as "en" | "de" | "ar" | "max");
  return <Showcase locale={locale} column={column} />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
