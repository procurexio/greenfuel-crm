import { it, expect, vi } from "vitest";
import { randomUUID, randomBytes } from "node:crypto";
import { ownerConnection, bootstrap } from "../../scripts/first-admin.mts";
import {
  authenticate,
  currentEmployee,
  deactivateEmployee,
  logout,
  provisionEmployee,
} from "@/features/auth/server/service";
import { database } from "@/lib/server/database";
import { permits } from "@/features/auth/server/policy";
import { issueSession } from "@/features/auth/server/session";
vi.mock("server-only", () => ({}));

// Opt-in. Deliberately retains synthetic records for inspection and never resets a database.
it("exercises bootstrap, administrator races, rollback and employee sessions on a fresh migrated test database", async () => {
  if (
    process.env.CRM_ENV !== "test" ||
    process.env.CONFIRM_DB_TEST !== "greenfuel_test" ||
    process.env.NODE_ENV !== "test"
  )
    throw new Error("Isolated test confirmation required");
  const owner = ownerConnection("test"),
    app = database();
  const credentials = (loginKey: string) => ({
    loginKey,
    password: randomBytes(32).toString("hex"),
  });
  const admin = credentials("synthetic.admin"),
    worker = credentials("synthetic.worker");
  try {
    for (const [db, user] of [
      [owner, "greenfuel_test_migrator"],
      [app, "greenfuel_test_app"],
    ] as const) {
      const [target] = await db.$queryRaw<
        { safe: boolean }[]
      >`SELECT current_database()='greenfuel_test' AND session_user::text=${user} AS safe`;
      expect(target.safe).toBe(true);
    }
    expect(await owner.appUser.count()).toBe(0);
    expect(await owner.plant.count()).toBe(0);
    expect(await owner.membership.count()).toBe(0);
    expect(await owner.authSession.count()).toBe(0);
    expect(await owner.auditEvent.count()).toBe(0);
    const first = () =>
      bootstrap(owner, { ...admin, displayName: "Synthetic administrator" });
    const attempts = await Promise.allSettled([first(), first()]);
    expect(attempts.filter((a) => a.status === "fulfilled")).toHaveLength(1);
    const root = await owner.appUser.findUniqueOrThrow({
      where: { loginKey: admin.loginKey },
      select: { id: true },
    });
    const [stored] = await owner.$queryRaw<
      { valid: boolean }[]
    >`SELECT password_hash LIKE 'scrypt-v1$%' AS valid FROM app_user WHERE id=${root.id}::uuid`;
    expect(stored.valid).toBe(true);
    await expect(
      app.$executeRaw`UPDATE audit_event SET action='invalid' WHERE false`,
    ).rejects.toThrow();
    await expect(
      app.$executeRaw`DELETE FROM audit_event WHERE false`,
    ).rejects.toThrow();
    expect(
      await owner.auditEvent.count({
        where: { action: "administrator.bootstrap" },
      }),
    ).toBe(1);
    const changes = await Promise.allSettled([
      owner.appUser.update({ where: { id: root.id }, data: { active: false } }),
      owner.membership.updateMany({
        where: { userId: root.id },
        data: { endedBy: root.id, endedAt: new Date() },
      }),
    ]);
    expect(changes.every((c) => c.status === "rejected")).toBe(true);
    const plant = await owner.plant.create({
      data: { code: "TEST", name: "Synthetic", active: true },
    });
    const token = await authenticate(admin);
    if (!token) throw new Error("Administrator sign-in failed");
    const employee = await provisionEmployee(token, {
      ...worker,
      displayName: "Synthetic worker",
      role: "PLANT_ADMIN",
      plantId: plant.id,
    });
    await expect(
      owner.membership.create({
        data: {
          userId: employee.id,
          grantedBy: root.id,
          plantId: plant.id,
          role: "PLANT_ADMIN",
        },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
    await expect(
      app.plant.create({ data: { code: "NO", name: "Denied", active: true } }),
    ).rejects.toThrow();
    await expect(
      app.$transaction(async (tx) => {
        await tx.appUser.update({
          where: { id: employee.id },
          data: { active: false },
          select: { id: true },
        });
        await tx.auditEvent.create({
          data: { action: "test.invalid", subjectId: randomUUID() },
          select: { id: true },
        });
      }),
    ).rejects.toMatchObject({ code: "P2003" });
    expect(
      await authenticate({ ...worker, password: randomUUID() }),
    ).toBeNull();
    const session = await authenticate(worker);
    if (!session) throw new Error("Employee sign-in failed");
    const actor = await currentEmployee(session);
    expect(actor?.id).toBe(employee.id);
    expect((await currentEmployee(session))?.id).toBe(employee.id);
    expect(permits(actor, "rtp.decide", { plantId: plant.id })).toBe(true);
    expect(permits(actor, "rtp.decide", { plantId: randomUUID() })).toBe(false);
    await expect(deactivateEmployee(session, root.id)).rejects.toThrow(
      "Access denied",
    );
    await logout(session);
    expect(await currentEmployee(session)).toBeNull();
    const expired = issueSession();
    await owner.authSession.create({
      data: {
        userId: employee.id,
        tokenDigest: expired.tokenDigest,
        createdAt: new Date(Date.now() - 60000),
        expiresAt: new Date(Date.now() - 10000),
      },
    });
    expect(await currentEmployee(expired.token)).toBeNull();
    const second = await authenticate(worker);
    if (!second) throw new Error("Second sign-in failed");
    await deactivateEmployee(token, employee.id);
    expect(await currentEmployee(second)).toBeNull();
    expect(await authenticate(worker)).toBeNull();
    await owner.appUser.update({
      where: { id: employee.id },
      data: { active: true },
    });
    expect(await currentEmployee(second)).toBeNull();
    await logout(token);
    for (const action of [
      "session.login",
      "session.logout",
      "session.denied",
      "employee.deactivated",
    ])
      expect(
        await owner.auditEvent.count({ where: { action } }),
      ).toBeGreaterThan(0);
    expect(
      await owner.auditEvent.count({ where: { action: "test.invalid" } }),
    ).toBe(0);
  } finally {
    await Promise.all([app.$disconnect(), owner.$disconnect()]);
  }
});
