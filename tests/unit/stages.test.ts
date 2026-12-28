import { it, expect } from "vitest";
import { runtimeDatabase, connectionOptions } from "@/config/environment";
import { localTarget } from "../../scripts/local-target.mts";
const live = {
  CRM_ENV: "production",
  NODE_ENV: "production",
  CRM_DATABASE_HOST: "db.invalid",
  PRODUCTION_DATABASE_URL:
    "postgresql://example_app:synthetic@db.invalid/example",
};
const dev = "postgresql://greenfuel_dev_app:synthetic@127.0.0.1/greenfuel_dev";
const test =
  "postgresql://greenfuel_test_app:synthetic@127.0.0.1/greenfuel_test";
it("requires an explicit production stage and certificate verification", () => {
  expect(runtimeDatabase(live)).toBe(live.PRODUCTION_DATABASE_URL);
  expect(connectionOptions(live.PRODUCTION_DATABASE_URL, true).ssl).toEqual({
    rejectUnauthorized: true,
  });
  // The PostgreSQL driver ignores offsets, so sessions must always be UTC.
  expect(connectionOptions(live.PRODUCTION_DATABASE_URL, true).options).toBe(
    "-c TimeZone=UTC",
  );
  expect(runtimeDatabase({ NODE_ENV: "production" })).toBeUndefined();
});
it.each([
  { CRM_ENV: "test" },
  { NODE_TLS_REJECT_UNAUTHORIZED: "0" },
  { PRODUCTION_MIGRATION_URL: "unexpected" },
  { NODE_ENV: "test" },
  { VITEST: "true" },
  { DATABASE_URL: dev },
  { TEST_DATABASE_URL: test },
  { CRM_DATABASE_HOST: "other.invalid" },
  { PRODUCTION_DATABASE_URL: dev },
  {
    PRODUCTION_DATABASE_URL: live.PRODUCTION_DATABASE_URL + "?sslmode=disable",
  },
])("rejects mixed or unsafe production settings", (override) => {
  expect(() => runtimeDatabase({ ...live, ...override })).toThrow();
});
it("never falls back to development in a test", () => {
  expect(
    runtimeDatabase({ DATABASE_URL: dev, NODE_ENV: "test" }),
  ).toBeUndefined();
  expect(
    runtimeDatabase({
      DATABASE_URL: dev,
      TEST_DATABASE_URL: test,
      CRM_ENV: "test",
      NODE_ENV: "production",
    }),
  ).toBe(test);
});
it("rejects missing, cross-environment and runtime credentials for privileged tools", () => {
  const env = {
    CRM_ENV: "test",
    LOCAL_MIGRATION_URL:
      "postgresql://greenfuel_test_migrator:synthetic@127.0.0.1/greenfuel_test",
  };
  expect(localTarget("test", env).stage).toBe("test");
  expect(() => localTarget("development", env)).toThrow();
  expect(() => localTarget("production", live)).toThrow();
  expect(() =>
    localTarget("test", { ...env, LOCAL_MIGRATION_URL: test }),
  ).toThrow();
  expect(() =>
    localTarget("test", { ...env, NODE_ENV: "production" }),
  ).toThrow();
});
