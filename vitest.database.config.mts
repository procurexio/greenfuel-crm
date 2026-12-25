import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { localTarget } from "./scripts/local-target.mts";
import { localUrl } from "./src/config/environment";
localTarget("test", process.env);
const runtime = new URL(
  localUrl("test", "app").parse(process.env.TEST_DATABASE_URL),
);
const owner = new URL(process.env.LOCAL_MIGRATION_URL!);
if (
  process.env.CONFIRM_DB_TEST !== "greenfuel_test" ||
  runtime.host !== owner.host ||
  process.env.DATABASE_URL
)
  throw new Error(
    "Requires isolated greenfuel_test credentials and confirmation",
  );
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/database/**/*.test.ts"],
    testTimeout: 30000,
    fileParallelism: false,
  },
});
