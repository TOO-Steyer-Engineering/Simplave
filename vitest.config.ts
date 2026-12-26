import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "scripts/qa/**/*.test.mjs"],
    globals: true,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // Das echte server-only-Paket wirft außerhalb von React-Server-Umgebungen;
      // in vitest genügt der Marker als No-op.
      "server-only": path.resolve(__dirname, "./src/lib/test-stubs/server-only.ts"),
    },
  },
});
