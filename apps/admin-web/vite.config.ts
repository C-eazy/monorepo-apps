import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    allowedHosts: true,
    port: 5173,
    strictPort: true,
    proxy: {
      "/page-api": {
        target: "http://127.0.0.1:4300",
        rewrite: (path) => path.replace(/^\/page-api/, ""),
      },
      "/api": {
        target: "http://127.0.0.1:4600",
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
});
