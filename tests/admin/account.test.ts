import { it, vi, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { adminFixture } from "./fixture";
import { changeEmployee } from "@/features/employees/service";
import { account, endOtherSessions } from "@/features/account/service";
import {
  authenticate,
  changeOwnPassword,
  currentEmployee,
} from "@/features/auth/server/service";
import { digestToken } from "@/features/auth/server/session";
import { hashPassword } from "@/features/auth/server/password";
import { database } from "@/lib/server/database";
vi.mock("server-only", () => ({}));
it("lets employees manage only their own password and sign-ins", async () => {
  await adminFixture(async (token) => {
    const db = database();
    const plant = await db.plant.findUniqueOrThrow({ where: { code: "TEST" } });
    const password = randomUUID(),
      next = randomUUID();
    const add = async () => {
      const loginKey = randomUUID();
      const id = await changeEmployee(token, {
        kind: "create",
        loginKey,
        email: "",
        password,
        repeat: password,
        displayName: "Synthetic employee",
        role: "BRC",
        plantId: plant.id,
      });
      const login = async (secret = password as string) =>
        (await authenticate({ loginKey, password: secret })) ?? "";
      return { id, login };
    };
    const [a, b] = [await add(), await add()];
    const first = await a.login(),
      second = await a.login(),
      other = await b.login();

    const view = await account(first);
    expect(view.sessions).toHaveLength(2);
    expect(view.sessions.filter((s) => s.current)).toHaveLength(1);
    expect(JSON.stringify(view)).not.toMatch(/scrypt|tokenDigest/);
    await expect(account("")).rejects.toThrow("Access denied");

    // Another person's session cannot be ended, and the current one stays.
    const foreign = (await account(other)).sessions[0].id;
    await endOtherSessions(first, { id: foreign });
    expect(await currentEmployee(other)).not.toBeNull();
    await endOtherSessions(first, {});
    expect(await currentEmployee(second)).toBeNull();
    expect(await currentEmployee(first)).not.toBeNull();

    const form = { current: password, password: next, repeat: next };
    await expect(
      changeOwnPassword(first, { ...form, current: "wrong" }),
    ).rejects.toThrow("not correct");
    await expect(
      changeOwnPassword(first, { ...form, repeat: "other" }),
    ).rejects.toThrow("do not match");
    await expect(
      changeOwnPassword(first, { ...form, password: "short", repeat: "short" }),
    ).rejects.toThrow();
    const fresh = await changeOwnPassword(first, form);
    expect(await currentEmployee(first)).toBeNull();
    expect((await currentEmployee(fresh))?.id).toBe(a.id);
    expect(await currentEmployee(other)).not.toBeNull();
    expect(await a.login(next)).not.toBe("");

    // The database refuses a direct write and a stale or foreign verifier.
    const { passwordHash } = await db.appUser.findUniqueOrThrow({
      where: { id: a.id },
    });
    const verifier = await hashPassword(randomUUID());
    const [row] = await db.$queryRaw<
      { changed: boolean }[]
    >`SELECT change_own_password(${digestToken(other)},${passwordHash},${verifier}) AS changed`;
    expect(row.changed).toBe(false);
    await expect(
      db.$executeRaw`UPDATE app_user SET password_hash=${verifier} WHERE false`,
    ).rejects.toThrow();
  });
});
