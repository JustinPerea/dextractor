// App shell stub. The showcase, the two screens and /grid arrive in pieces 5 to 7.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

function App() {
  return (
    <main>
      <h1>Dextractor</h1>
      <p>Stress-test a design system until it breaks, then heal it.</p>
      <p>Scaffold only: the showcase, the screens and the grid are not built yet.</p>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
