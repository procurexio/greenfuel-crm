import { expect, it, vi } from "vitest";
import { database } from "@/lib/server/database";
import { allowance } from "@/lib/server/allowance";
vi.mock("server-only", () => ({}));
it("shares an atomic login budget across independent connections", async () => {
  const db = database();
  try {
    const [target] = await db.$queryRaw<
      { ok: boolean; seconds: number }[]
    >`SELECT current_database()='greenfuel_test' AND session_user='greenfuel_test_app' AS ok,extract(second from clock_timestamp())::float8 AS seconds`;
    expect(target.ok).toBe(true);
    if (target.seconds > 50)
      await new Promise((resolve) => setTimeout(resolve, 11000));
    const bucket = "login-test-" + crypto.randomUUID();
    const results = await Promise.all(
      Array.from({ length: 10 }, () => allowance(bucket, 5)),
    );
    expect(results.filter(Boolean)).toHaveLength(5);
    await db.$disconnect();
    expect(await allowance(bucket, 5)).toBe(false);
  } finally {
    await db.$disconnect();
  }
});
