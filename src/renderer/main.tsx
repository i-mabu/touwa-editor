// 🚪 Renderer entry point.
//
// 💡 Monaco is self-hosted (see monaco-setup) before the app mounts,
// so the packaged editor works fully offline.

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./monaco-setup.ts";
import App from "./App.tsx";
import "./styles.css";

const container = document.getElementById("root");
if (container === null) {
  throw new Error("Root element not found.");
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
