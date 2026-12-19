import { examRegistry } from "./examRegistry.ts";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

export default defineConfig({
  base: "/DevOps/",
  envDir: false,
  publicDir: false,
  envPrefix: "PAGES_NO_ENV_",
  plugins: [examRegistry, react(), tailwind()],
  build: {
    outDir: "static/DevOps",
    sourcemap: false,
    license: { fileName: "licenses.txt" },
  },
});
