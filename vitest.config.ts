import { examRegistry } from "./browser-release/examRegistry.ts";
import { defineConfig } from "vitest/config";
export default defineConfig({
  plugins: [examRegistry],
  test: {
    include: [
      "packages/**/*.test.ts",
      "tests/**/*.test.ts",
      "tests/**/*.test.tsx",
      "apps/lab-agent/**/*.test.ts",
    ],
    exclude: ["tests/e2e/**"],
  },
});
