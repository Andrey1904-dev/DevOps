import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    root: "apps/web",
    plugins: [react(), tailwindcss()],
    build: { outDir: "../../dist", emptyOutDir: true },
    server: {
      allowedHosts: (env.DEV_ALLOWED_HOSTS || "")
        .split(",")
        .map((h) => h.trim())
        .filter(Boolean),
    },
  };
});
