import { it, expect } from "vitest";
import { environmentSchema } from "../../src/config/environment";
it("works without a database and strips unrelated secrets", () => {
  expect(environmentSchema.parse({ AUTH_SECRET: "synthetic" })).toEqual({});
});
it("accepts the local development database", () => {
  expect(
    environmentSchema.safeParse({
      DATABASE_URL:
        "postgresql://greenfuel_dev_app:sample@127.0.0.1:5432/greenfuel_dev",
      TEST_DATABASE_URL:
        "postgresql://greenfuel_test_app:sample@127.0.0.1:5432/greenfuel_test",
    }).success,
  ).toBe(true);
});
it.each([
  "invalid",
  "postgres://greenfuel_test_app:sample@localhost/greenfuel_test",
  "postgres://greenfuel_dev_app:sample@localhost/greenfuel_dev?host=remote.invalid",
  "postgres://greenfuel_test_app:sample@localhost/greenfuel_dev",
  "postgres://remote.invalid/greenfuel_dev",
  "postgres://localhost/greenfuel_prod",
  "postgres://localhost/greenfuel_dev?host=remote.invalid",
  "https://localhost/greenfuel_dev",
])("rejects an unsafe local configuration (%s)", (DATABASE_URL) => {
  expect(environmentSchema.safeParse({ DATABASE_URL }).success).toBe(false);
});
it("rejects the development database in test configuration", () => {
  expect(
    environmentSchema.safeParse({
      TEST_DATABASE_URL:
        "postgres://greenfuel_dev_app:sample@localhost/greenfuel_dev",
    }).success,
  ).toBe(false);
});
