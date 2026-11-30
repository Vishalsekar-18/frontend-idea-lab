import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "github-pages-fallback",
      closeBundle() {
        const distDir = path.resolve("dist");
        fs.copyFileSync(path.join(distDir, "index.html"), path.join(distDir, "404.html"));
      }
    }
  ],
  base: "./",
  server: { host: "0.0.0.0", port: 5174, strictPort: true, proxy: { "/api": process.env.BACKEND_URL || "http://127.0.0.1:8000" } }
});
