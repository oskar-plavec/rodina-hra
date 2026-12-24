import { defineConfig } from "vite";

export default defineConfig({
  base: "./", // relative paths so the build works from any folder / static host
  server: { port: 5173 },
});
