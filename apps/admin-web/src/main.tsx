import { ComponentKitProvider } from "@ai-admin/component-kit";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ComponentKitProvider>
      <App />
    </ComponentKitProvider>
  </StrictMode>,
);
