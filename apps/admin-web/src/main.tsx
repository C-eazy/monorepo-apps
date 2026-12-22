import { ComponentKitProvider } from "@ai-admin/component-kit";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { SessionProvider } from "./session";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ComponentKitProvider>
      <SessionProvider>
        <App />
      </SessionProvider>
    </ComponentKitProvider>
  </StrictMode>,
);
