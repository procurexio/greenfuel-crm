import { it, vi, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { adminFixture } from "./fixture";
import { changeEmployee } from "@/features/employees/service";
import { authenticate, currentEmployee } from "@/features/auth/server/service";
import { database } from "@/lib/server/database";
vi.mock("server-only", () => ({}));
it("signs employees in by login ID or email and never by a shared email", async () => {
  await adminFixture(async (token) => {
    const db = database();
    const q = "signin." + randomUUID().slice(0, 10);
    const password = randomUUID();
    const plant = await db.plant.findUniqueOrThrow({ where: { code: "TEST" } });
    const create = (loginKey: string, email: string) =>
      changeEmployee(token, {
        kind: "create",
        loginKey,
        email,
        password,
        repeat: password,
        displayName: loginKey,
        role: "BRC",
        plantId: plant.id,
      });
    const email = q + "+work@example.invalid";
    const id = await create(q, email);
    const who = async (loginKey: string, secret: string = password) => {
      const session = await authenticate({ loginKey, password: secret });
      return session && (await currentEmployee(session))?.id;
    };
    expect(await who(q.toUpperCase())).toBe(id);
    expect(await who(" " + email.toUpperCase() + " ")).toBe(id);
    expect(await who(email, "wrong")).toBeNull();
    expect(await who("nobody." + email)).toBeNull();

    // An email in use cannot be taken as an email or as a login ID.
    await expect(create(q + ".b", email)).rejects.toThrow("already uses");
    const at = q + "@example.invalid";
    const second = await create(q + ".b", at);
    await expect(create(at, "")).rejects.toThrow("another employee's email");
    const edit = { kind: "edit", id: second, displayName: "Synthetic" };
    await expect(
      changeEmployee(token, { ...edit, loginKey: q + ".b", email }),
    ).rejects.toThrow("already uses");

    // Records saved before this rule may still share an email. It then opens neither account.
    await db.appUser.update({ where: { id: second }, data: { email } });
    expect(await who(email)).toBeNull();
    expect(await who(q + ".b")).toBe(second);

    // A leaver frees the email, and cannot return while someone else holds it.
    await changeEmployee(token, { kind: "deactivate", id: second });
    expect(await who(q + ".b")).toBeNull();
    await expect(
      changeEmployee(token, { kind: "activate", id: second }),
    ).rejects.toThrow("already uses");
  });
});
