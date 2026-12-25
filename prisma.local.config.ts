import { defineConfig } from "prisma/config";
import { localTarget } from "./scripts/local-target.mts";
const { stage, url } = localTarget(process.env.CRM_ENV, process.env);
if (
  process.env.CONFIRM_LOCAL_MIGRATION !==
  (stage === "test" ? "greenfuel_test" : "greenfuel_dev")
)
  throw new Error("Confirm the approved local target");
if (!process.argv.includes("migrate") || !process.argv.includes("deploy"))
  throw new Error("Only migrate deploy is supported");
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url },
});
