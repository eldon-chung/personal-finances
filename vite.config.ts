import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const api = process.env.API_PORT ?? "3102";

export default defineConfig({
  root: "web",
  plugins: [react()],
  server: {
    host: process.env.WEB_HOST ?? "127.0.0.1",
    port: Number(process.env.WEB_PORT ?? 5181),
    strictPort: true,
    allowedHosts: ["eldon-optiplex5060"],
    // Keep the Host header, so the API's same-origin check sees the page's own host.
    proxy: { "/api": { target: `http://127.0.0.1:${api}`, changeOrigin: false } },
  },
  build: { outDir: "dist", emptyOutDir: true },
});
