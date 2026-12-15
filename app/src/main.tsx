// App entry: the showcase (piece 5). The two demo screens arrive in piece 6 and
// the grid in piece 7.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./generated/tokens.css";
import meta from "./generated/meta.json";
import { Showcase } from "./showcase/Showcase.tsx";

// Render in the source site's own polarity so the showcase shows the design as
// it was extracted, not a guessed mode.
if (meta.polarity === "dark") document.documentElement.dataset.mode = "dark";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Showcase />
  </StrictMode>,
);
