import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The MiniBank backend sends no CORS headers, so a browser page on a
// different origin cannot call it directly. For local development, the dev
// and preview servers proxy the API paths to a backend on :8080 and the app
// is built with an empty VITE_API_BASE_URL (same origin). Production builds
// on GitHub Pages use demo mode by default; live mode needs a same-origin
// deployment or CORS at the API host (see README).
const apiProxy = {
  "/accounts": "http://localhost:8080",
  "/transfers": "http://localhost:8080",
  "/healthz": "http://localhost:8080",
  "/readyz": "http://localhost:8080",
  "/metrics": "http://localhost:8080",
};

// The app is published as a GitHub Pages project site under /MiniBank/,
// so every asset must resolve from that subpath (dev server included).
export default defineConfig({
  base: "/MiniBank/",
  plugins: [react(), tailwindcss()],
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 700,
  },
});