import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [tailwindcss()],
  base: "./",
  build: {
    outDir: "dist",
    assetsInlineLimit: 4096,
    emptyOutDir: true
  },
  server: {
    port: 5173
  }
});
