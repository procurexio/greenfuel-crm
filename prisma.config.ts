import { defineConfig } from "prisma/config";
// The schema engine needs a datasource for an offline diff. No live target.
export default defineConfig({
  schema: "prisma/schema.prisma",
  ...(process.argv.includes("--from-empty") &&
  process.argv.includes("--to-schema")
    ? { datasource: { url: "postgresql://127.0.0.1:1/offline_diff" } }
    : {}),
});
