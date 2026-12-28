import { defineConfig } from "prisma/config";
import { productionTarget } from "./scripts/production-target.mts";
const args = process.argv.slice(2);
const op = args[1];
if (
  args[0] !== "migrate" ||
  (op !== "status" && op !== "deploy") ||
  args.length !== 4 ||
  args[2] !== "--config" ||
  args[3] !== "prisma.production.config.ts"
)
  throw Error("Unexpected migration command");
const url = productionTarget(process.env, op);
url.searchParams.set("sslmode", "require");
url.searchParams.set("sslaccept", "strict");
url.searchParams.set("sslcert", process.env.NODE_EXTRA_CA_CERTS!);
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: url.href },
});
