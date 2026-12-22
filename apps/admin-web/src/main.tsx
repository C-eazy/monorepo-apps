import { ComponentKitProvider } from "@ai-admin/component-kit";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App.tsx";
import "./index.css";
import { SessionProvider } from "./session";

createRoot(document.getElementById("root")!).render(
  <ComponentKitProvider>
    <BrowserRouter>
      <SessionProvider>
        <App />
      </SessionProvider>
    </BrowserRouter>
  </ComponentKitProvider>,
);
