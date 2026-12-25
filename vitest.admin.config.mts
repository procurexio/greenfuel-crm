import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { localUrl } from "./src/config/environment.ts";
const env = process.env;
if (
  env.CRM_ENV !== "test" ||
  env.CONFIRM_ADMIN_TEST !== "greenfuel_test" ||
  env.LOCAL_MIGRATION_URL ||
  env.DATABASE_URL ||
  env.PRODUCTION_DATABASE_URL ||
  new URL(localUrl("test", "app").parse(env.TEST_DATABASE_URL)).host !==
    "127.0.0.1:5432"
)
  throw Error("Isolated test runtime required");
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/admin/*.test.ts"],
    fileParallelism: false,
    testTimeout: 120000,
  },
});
