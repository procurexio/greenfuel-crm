import { it, vi, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { adminFixture } from "./fixture";
import { changeEmployee } from "@/features/employees/service";
import {
  authenticate,
  beginSignIn,
  currentEmployee,
  logout,
} from "@/features/auth/server/service";
import {
  confirmCode,
  resendCode,
  sendCode,
  waiting,
} from "@/features/auth/server/second-step";
import { forgot } from "@/features/passwords/service";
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

    // The database refuses it as well, whatever the application does.
    for (const data of [{ email }, { email: q }, { loginKey: email }])
      await expect(
        db.appUser.update({
          where: { id: second },
          data,
          select: { id: true },
        }),
      ).rejects.toThrow();

    // The email of someone who left stays theirs, so nobody can take over their account.
    await changeEmployee(token, { kind: "deactivate", id: second });
    expect(await who(q + ".b")).toBeNull();
    expect(await who(at)).toBeNull();
    await expect(create(q + ".c", at)).rejects.toThrow("already uses");
    await expect(
      changeEmployee(token, {
        kind: "edit",
        id,
        displayName: q,
        loginKey: q,
        email: at,
      }),
    ).rejects.toThrow("already uses");
    await changeEmployee(token, { kind: "activate", id: second });
    expect(await who(at)).toBe(second);

    // A new address signs the person out and ends open password links.
    const session = (await authenticate({ loginKey: q, password }))!;
    await db.passwordLink.create({
      data: {
        userId: id,
        purpose: "reset",
        tokenDigest: "ab".repeat(16) + randomUUID().replaceAll("-", ""),
        expiresAt: new Date(Date.now() + 60_000),
      },
      select: { id: true },
    });
    await changeEmployee(token, {
      kind: "edit",
      id,
      displayName: q,
      loginKey: q,
      email: "new." + email,
    });
    expect(await currentEmployee(session)).toBeNull();
    expect(
      await db.passwordLink.count({
        where: { userId: id, usedAt: null, voidedAt: null },
      }),
    ).toBe(0);
  });
});
it("signs in the administrator only with the code from their mailbox", async () => {
  const db = database();
  const admin = await db.appUser.findFirstOrThrow({
    where: { memberships: { some: { role: "APPLICATION_ADMIN" } } },
    select: { id: true, loginKey: true, email: true, passwordHash: true },
  });
  const { id } = admin;
  if (!admin.email)
    throw Error(
      "Run scripts/local-access.ps1 -Stage test -Operation AdminEmail first",
    );
  let code = "",
    to = "";
  const deliver = async (person: { email: string }, value: string) => {
    code = value;
    to = person.email;
  };
  const wrong = () => String((Number(code) + 1) % 1_000_000).padStart(6, "0");
  // Codes of a run in the last 15 minutes count towards the limit. Wait before repeating.
  const since = new Date(Date.now() - 15 * 60_000);
  const used = () =>
    db.signInCode.count({ where: { userId: id, createdAt: { gt: since } } });
  expect(await used()).toBe(0);

  const first = await sendCode(admin, deliver);
  expect(to).toBe(admin.email);
  expect(code).toMatch(/^[0-9]{6}$/);
  expect((await waiting(first))?.sentTo).toBe(
    admin.email[0] + "•••" + admin.email.slice(admin.email.indexOf("@")),
  );
  const [row] = await db.signInCode.findMany({
    where: { userId: id },
    orderBy: { createdAt: "desc" },
    take: 1,
  });
  expect(JSON.stringify(row)).not.toContain(code);
  await expect(confirmCode(first, "12")).rejects.toThrow("6 numbers");
  await expect(confirmCode("x".repeat(43), code)).rejects.toThrow("no longer");
  await expect(resendCode(first, deliver)).rejects.toThrow("a moment ago");

  // Five guesses, also when they arrive together. After that the right code is refused too.
  const guesses = await Promise.allSettled(
    Array.from({ length: 8 }, () => confirmCode(first, wrong())),
  );
  expect(guesses.every((g) => g.status === "rejected")).toBe(true);
  await expect(confirmCode(first, code)).rejects.toThrow("no longer");

  // A newer code ends the earlier one, and each works once.
  const second = await sendCode(admin, deliver);
  const old = code;
  const third = await sendCode(admin, deliver);
  await expect(confirmCode(second, old)).rejects.toThrow("no longer");
  const both = await Promise.allSettled([
    confirmCode(third, code),
    confirmCode(third, code),
  ]);
  const [won] = both.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  expect(both.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect((await currentEmployee(won))?.id).toBe(id);

  // The password changed between the two steps.
  const fourth = await sendCode({ id, passwordHash: "earlier" }, deliver);
  await expect(confirmCode(fourth, code)).rejects.toThrow("no longer");
  await sendCode(admin, deliver);
  await expect(sendCode(admin, deliver)).rejects.toThrow("Too many codes");

  // Nobody gets a code, a session or a password link without the password.
  expect(
    await beginSignIn(
      { loginKey: admin.loginKey, password: randomUUID() },
      deliver,
    ),
  ).toBeNull();
  const links = () => db.passwordLink.count({ where: { userId: id } });
  const before = await links();
  await forgot(admin.loginKey);
  expect(await links()).toBe(before);
  await logout(won);
});
