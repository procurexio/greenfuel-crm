import { it, expect, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { database } from "@/lib/server/database";
import { hashPassword } from "@/features/auth/server/password";
import { enqueueAssignment } from "@/features/notifications/server/service";
import { claim, finish } from "@/features/notifications/server/repository";
import { processOne } from "@/features/notifications/server/processor";
vi.mock("server-only", () => ({}));
// These synthetic lease tests do not create complaints. Assignment eligibility is tested in the assignment suite.
vi.mock("@/features/notifications/server/assignment", () => ({
  assignmentMessage: async () => ({}),
}));
it("retains isolated delivery history with rollback, deduplication, fenced claims, retries and deactivation", async () => {
  if (
    process.env.CONFIRM_EMAIL_TEST !== "greenfuel_test" ||
    process.env.CRM_ENV !== "test"
  )
    throw Error("Target");
  const db = database();
  try {
    const [target] = await db.$queryRaw<
      { ok: boolean }[]
    >`SELECT current_database()='greenfuel_test' AND session_user='greenfuel_test_app' AS ok`;
    expect(target.ok).toBe(true);

    const plant = await db.plant.findUniqueOrThrow({ where: { code: "TEST" } });
    const admin = await db.appUser.findUniqueOrThrow({
      where: { loginKey: "synthetic.admin" },
    });
    const user = await db.appUser.create({
      data: {
        loginKey: "mail." + randomUUID(),
        displayName: "Synthetic recipient",
        active: true,
        email: "worker@example.invalid",
        passwordHash: await hashPassword(randomUUID()),
        memberships: {
          create: {
            role: "FIELD_ENGINEER",
            plantId: plant.id,
            grantedBy: admin.id,
          },
        },
      },
      select: { id: true },
    });
    const event = { id: randomUUID(), engineerId: user.id, plantId: plant.id };
    const send = vi.fn(async () => "synthetic-id");
    await expect(
      db.$transaction(async (tx) => {
        await enqueueAssignment(tx, event);
        throw Error("rollback");
      }),
    ).rejects.toThrow("rollback");
    expect(await db.emailDelivery.count({ where: { eventId: event.id } })).toBe(
      0,
    );
    const results = await Promise.all(
      [1, 2].map(() => db.$transaction((tx) => enqueueAssignment(tx, event))),
    );
    expect(results.reduce((n, r) => n + r.count, 0)).toBe(1);
    await Promise.all([
      processOne(db, send, event.id),
      processOne(db, send, event.id),
    ]);
    expect(send).toHaveBeenCalledTimes(1);
    const read = () =>
      db.emailDelivery.findFirstOrThrow({ where: { eventId: event.id } });
    expect((await read()).status).toBe("SENT");
    event.id = randomUUID();
    await enqueueAssignment(db, event);
    const stale = await claim(db, event.id);
    await db.emailDelivery.update({
      where: { id: stale.id },
      data: { leaseUntil: new Date(0) },
    });
    await processOne(
      db,
      async () => {
        throw Error("private");
      },
      event.id,
    );
    expect(
      (await finish(db, stale, { status: "FAILED", lastError: "PERMANENT" }))
        .count,
    ).toBe(0);
    expect(await read()).toMatchObject({
      attempts: 2,
      status: "PENDING",
      lastError: "TEMPORARY",
    });
    await db.emailDelivery.update({
      where: { id: stale.id },
      data: { nextAttemptAt: new Date(0) },
    });
    await processOne(
      db,
      async () => {
        throw { responseCode: 550 };
      },
      event.id,
    );
    expect((await read()).status).toBe("FAILED");
    event.id = randomUUID();
    await enqueueAssignment(db, event);
    await db.appUser.update({
      where: { id: user.id },
      data: { active: false },
      select: { id: true },
    });
    await processOne(db, send, event.id);
    expect((await read()).status).toBe("SKIPPED");
    expect(send).toHaveBeenCalledTimes(1);
    await expect(
      db.emailDelivery.deleteMany({ where: { id: randomUUID() } }),
    ).rejects.toThrow();
  } finally {
    await db.$disconnect();
  }
});
