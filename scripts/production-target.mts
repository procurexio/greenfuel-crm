import { isIP } from "node:net";
import type { Operation } from "./accounts.mts";
export function productionTarget(
  env: NodeJS.ProcessEnv,
  operation: Operation | "status" | "deploy",
) {
  const host = env.CRM_DATABASE_HOST;
  const url = URL.parse(env.PRODUCTION_MIGRATION_URL ?? "");
  if (
    !url ||
    !host ||
    !host.includes(".") ||
    isIP(host) ||
    !/^[a-z0-9.-]+$/.test(host) ||
    url.hostname !== host ||
    url.protocol !== "postgresql:" ||
    url.port !== "5432" ||
    url.pathname !== "/greenfuel_prod" ||
    url.username !== "greenfuel_prod_migrator" ||
    !url.password ||
    url.search ||
    url.hash ||
    env.CRM_ENV !== "production" ||
    env.NODE_ENV !== "production" ||
    env.NODE_TLS_REJECT_UNAUTHORIZED === "0" ||
    !env.NODE_EXTRA_CA_CERTS ||
    env.DATABASE_URL ||
    env.TEST_DATABASE_URL ||
    env.LOCAL_MIGRATION_URL ||
    env.PRODUCTION_DATABASE_URL ||
    env.VITEST ||
    env.CRM_APPROVAL !==
      operation + "@" + host + "/greenfuel_prod/0024_account_security"
  )
    throw Error("Production operation not approved or isolated");
  return url;
}
