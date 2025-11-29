import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.ts"],
    globals: true,
    server: {
      deps: {
        external: ["express", "cors", "morgan", "ethers"],
        inline: ["openai"],
      },
    },
    env: {
      DATABASE_URL: "file:./test.db",
      JWT_SECRET: "test-secret",
    },
  },
  resolve: {
    alias: {
      "~~": path.resolve(__dirname),
    },
  },
});
