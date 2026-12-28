import { it, expect } from "vitest";
import { productionTarget } from "../../scripts/production-target.mts";
const env = {
  NODE_ENV: "production" as const,
  CRM_ENV: "production",
  CRM_DATABASE_HOST: "db.invalid",
  NODE_EXTRA_CA_CERTS: "test.pem",
  CRM_APPROVAL: "status@db.invalid/greenfuel_prod/0024_account_security",
  PRODUCTION_MIGRATION_URL:
    "postgresql://greenfuel_prod_migrator:synthetic@db.invalid:5432/greenfuel_prod",
};
it("binds privileged operations to a single verified target and purpose", () => {
  expect(productionTarget(env, "status").hostname).toBe("db.invalid");
  expect(() => productionTarget(env, "deploy")).toThrow();
  expect(() => productionTarget(env, "bootstrap")).toThrow();
  for (const override of [
    { DATABASE_URL: "mixed" },
    { CRM_DATABASE_HOST: "other.invalid" },
    { NODE_TLS_REJECT_UNAUTHORIZED: "0" },
    {
      PRODUCTION_MIGRATION_URL:
        env.PRODUCTION_MIGRATION_URL + "?sslmode=disable",
    },
    { NODE_EXTRA_CA_CERTS: "" },
  ])
    expect(() => productionTarget({ ...env, ...override }, "status")).toThrow();
});
