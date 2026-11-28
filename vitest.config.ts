import path from "node:path";
import { defineConfig } from "vitest/config";

// Set before workers start so every test runs in a timezone with DST.
process.env.TZ = "America/New_York";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname),
      // `server-only` throws outside Next's server bundle; tests run in plain Node.
      "server-only": path.resolve(__dirname, "tests/server-only-stub.ts"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    // Fixed timezone with DST so date tests are deterministic.
    env: { TZ: "America/New_York" },
  },
});
