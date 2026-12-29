import { it, vi, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { adminFixture } from "./fixture";
import { changeEmployee, employees } from "@/features/employees/service";
import {
  finishWelcome,
  progress,
  usedApp,
  welcomeFor,
} from "@/features/onboarding/service";
import { changePlant } from "@/features/plants/service";
import {
  choosePassword,
  forgot,
  invite,
  linkOwner,
  passwordMails,
  sendPasswordLink,
} from "@/features/passwords/service";
import { authenticate, currentEmployee } from "@/features/auth/server/service";
import { database } from "@/lib/server/database";
vi.mock("server-only", () => ({}));
it("lets only the employee choose the password, through a link that works once", async () => {
  await adminFixture(async (it, plantAdmin) => {
    const db = database();
    const plant = await db.plant.findUniqueOrThrow({ where: { code: "TEST" } });
    const add = async (token: string, role: string, plantId = plant.id) => {
      const loginKey = randomUUID();
      const id = await changeEmployee(token, {
        kind: "create",
        loginKey,
        email: "",
        displayName: "Synthetic employee",
        role,
        plantId,
      });
      return { id, loginKey };
    };
    const get = async (token: string, id: string) => {
      const result = await sendPasswordLink(token, { id, share: true });
      return "path" in result ? result.path.split("token=")[1] : "";
    };
    const password = randomUUID(),
      next = randomUUID();
    const staff = await add(plantAdmin, "BRC");
    const steps = async () => {
      const { employee } = await employees(plantAdmin, { id: staff.id });
      return progress(employee!).map((x) => x.state);
    };
    expect(await invite(plantAdmin, staff.id)).toBe("none");

    // A newer link replaces the older one. The record says that they are still waiting.
    const old = await get(plantAdmin, staff.id),
      link = await get(plantAdmin, staff.id);
    expect(await linkOwner(old)).toBeNull();
    expect(await linkOwner(link)).toMatchObject({
      loginKey: staff.loginKey,
      invited: true,
    });
    expect(await steps()).toEqual(["done", "current", "open", "open"]);
    const form = { token: link, password, repeat: password };
    await expect(choosePassword({ ...form, repeat: next })).rejects.toThrow(
      "do not match",
    );
    await expect(
      choosePassword({ ...form, password: "short", repeat: "short" }),
    ).rejects.toThrow();
    expect(await choosePassword(form)).toEqual({ id: staff.id, invited: true });
    expect(await steps()).toEqual(["done", "done", "current", "open"]);
    await expect(choosePassword(form)).rejects.toThrow("already used");
    const session = await authenticate({ loginKey: staff.loginKey, password });
    const user = await currentEmployee(session!);
    expect(user?.id).toBe(staff.id);
    // Greeted until confirmed once. The app leaves its mark on its first sign-in only.
    expect((await welcomeFor(user!))?.steps).toHaveLength(3);
    await finishWelcome(session!);
    expect(await welcomeFor(user!)).toBeNull();
    expect(await steps()).toEqual(["done", "done", "done", "current"]);
    await usedApp(staff.id);
    const at = await db.onboarding.findUnique({ where: { userId: staff.id } });
    await usedApp(staff.id);
    expect(
      await db.onboarding.findUnique({ where: { userId: staff.id } }),
    ).toEqual(at);
    expect(await steps()).toEqual(["done", "done", "done", "done"]);

    // A reset leaves the current password alone until the link is used, then ends every session.
    const reset = await get(it, staff.id);
    expect((await linkOwner(reset))?.invited).toBe(false);
    expect(await currentEmployee(session!)).not.toBeNull();
    await choosePassword({ token: reset, password: next, repeat: next });
    expect(await currentEmployee(session!)).toBeNull();
    expect(
      await authenticate({ loginKey: staff.loginKey, password }),
    ).toBeNull();

    // Nobody can make a link for themselves, upward, or for another plant.
    const self = (await currentEmployee(plantAdmin))!.id,
      top = (await currentEmployee(it))!.id;
    for (const id of [self, top])
      await expect(sendPasswordLink(plantAdmin, { id })).rejects.toThrow();
    await expect(sendPasswordLink(it, { id: top })).rejects.toThrow();
    const code = "P" + randomUUID().slice(0, 8);
    const elsewhere = await changePlant(it, {
      kind: "create",
      code,
      name: "Synthetic " + code,
    });
    const remote = await add(it, "BRC", elsewhere);
    await expect(
      sendPasswordLink(plantAdmin, { id: remote.id }),
    ).rejects.toThrow("Access denied");
    const login = (await authenticate({
      loginKey: staff.loginKey,
      password: next,
    }))!;
    await expect(sendPasswordLink(login, { id: remote.id })).rejects.toThrow();

    // Expired links and links of people who left do nothing.
    const late = await get(it, remote.id);
    await changeEmployee(it, { kind: "deactivate", id: remote.id });
    expect(await linkOwner(late)).toBeNull();
    await expect(
      choosePassword({ token: late, password, repeat: password }),
    ).rejects.toThrow("expired");

    // The page and the database never hold the secret itself.
    const saved = await db.passwordLink.findMany({
      where: { userId: staff.id },
    });
    expect(JSON.stringify(saved)).not.toContain(link);
    expect(
      JSON.stringify(await employees(plantAdmin, { id: staff.id })),
    ).not.toMatch(/tokenDigest|scrypt/);
    await expect(
      db.$executeRaw`UPDATE password_link SET used_at=NULL WHERE false`,
    ).rejects.toThrow();
    // With an address, the attempt is recorded where the plant can see it.
    await changeEmployee(plantAdmin, {
      kind: "edit",
      id: staff.id,
      loginKey: staff.loginKey,
      displayName: "Synthetic employee",
      email: staff.loginKey + "@example.invalid",
    });
    expect(await sendPasswordLink(plantAdmin, { id: staff.id })).toMatchObject({
      reason: expect.stringContaining("switched off"),
    });
    expect((await passwordMails(plantAdmin)).rows[0]).toMatchObject({
      to: "Synthetic employee",
      outcome: "off",
    });
    await expect(passwordMails(login)).rejects.toThrow("Access denied");
    // Unknown names and switched-off email give the same silent answer.
    await expect(forgot("nobody@example.invalid")).resolves.toBeUndefined();
    await expect(forgot("<bad name>")).resolves.toBeUndefined();
  });
});
