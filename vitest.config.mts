import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => ({
  plugins: [tsconfigPaths()],
  test: {
    projects: [
      { extends: true, test: { name: "unit", environment: "node", include: ["lib/**/*.test.{ts,tsx}", "app/**/*.test.{ts,tsx}", "components/**/*.test.{ts,tsx}"] } },
      { extends: true, test: { name: "integrasi", environment: "node", include: ["tests/integrasi/**/*.test.ts"], env: loadEnv(mode, process.cwd(), ""), setupFiles: ["./tests/setup-integrasi.ts"], fileParallelism: false } },
    ],
    coverage: { provider: "v8", include: ["lib/**/*.ts", "app/**/aksi.ts"], exclude: ["lib/prisma.ts", "lib/auth.ts"], reporter: ["text", "html"], thresholds: { lines: 70, branches: 60 } },
  },
}));
