import { it, vi, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { adminFixture, browserCheck, capture } from "./fixture";
import { employees, changeEmployee } from "@/features/employees/service";
import { changePlant } from "@/features/plants/service";
import { authenticate, currentEmployee } from "@/features/auth/server/service";
import { database } from "@/lib/server/database";
vi.mock("server-only", () => ({}));
it("administers employees with real sessions, protected grants, history and responsive forms", async () => {
  await adminFixture(async (token, worker) => {
    const db = database();
    const q = "qa." + randomUUID().slice(0, 10);
    const password = randomUUID();
    const plantId = (
      await db.plant.findUniqueOrThrow({ where: { code: "TEST" } })
    ).id;
    const data = {
      kind: "create",
      loginKey: q,
      password,
      repeat: password,
      displayName: "Synthetic service technician",
      email: q.toUpperCase() + "@Example.invalid",
      role: "FIELD_ENGINEER",
      plantId,
    };
    await expect(
      changeEmployee(worker, { ...data, role: "PLANT_ADMIN" }),
    ).rejects.toThrow("Access denied");
    await expect(employees("", {})).rejects.toThrow("Access denied");
    await expect(
      changeEmployee(token, { ...data, role: "APPLICATION_ADMIN" }),
    ).rejects.toThrow();
    const admin = await currentEmployee(token);
    if (!admin) throw Error("Missing administrator");
    await expect(
      changeEmployee(token, { kind: "deactivate", id: admin.id }),
    ).rejects.toThrow("Access denied");
    const id = await changeEmployee(token, data);
    const record = async () => (await employees(token, { id })).employee!;
    expect((await record()).email).toBe(q + "@example.invalid");
    expect(
      (await employees(token, { q, role: "FIELD_ENGINEER", plantId })).count,
    ).toBe(1);
    await expect(
      changeEmployee(token, { ...data, email: "", loginKey: q.toUpperCase() }),
    ).rejects.toMatchObject({ code: "P2002" });
    const grant = { kind: "role", id, role: "FIELD_ENGINEER", plantId };
    await expect(changeEmployee(token, grant)).rejects.toThrow("already have");
    await expect(
      changeEmployee(token, { ...grant, role: "APPLICATION_ADMIN" }),
    ).rejects.toThrow();
    const other = await changePlant(token, {
      kind: "create",
      code: q,
      name: "Synthetic service site",
    });
    await changePlant(token, { kind: "deactivate", id: other });
    await expect(
      changeEmployee(token, { ...grant, plantId: other }),
    ).rejects.toThrow("active");
    await changePlant(token, { kind: "activate", id: other });
    const loginKey = q + ".edit";
    await changeEmployee(token, {
      kind: "edit",
      id,
      displayName: "Synthetic operator",
      loginKey,
      email: q + ".New@example.invalid",
    });
    expect((await record()).email).toBe(q + ".new@example.invalid");
    async function login() {
      const result = await authenticate({ loginKey, password });
      if (!result) throw Error("Login failed");
      return result;
    }
    const old = await login();
    await changeEmployee(token, { ...grant, plantId: other, role: "BRC" });
    expect(await currentEmployee(old)).toBeNull();
    // The new role replaced the old one.
    const moved = await login();
    expect((await currentEmployee(moved))?.grants).toEqual([
      { role: "BRC", plantId: other, plantName: "Synthetic service site" },
    ]);
    const actions = (await record()).affected.map((a) => a.action);
    expect(actions).toContain("employee.end.FIELD_ENGINEER");
    expect(actions).toContain("employee.grant.BRC");
    // The database refuses a second open role by itself.
    await expect(
      db.membership.create({
        data: { userId: id, plantId, role: "BRC", grantedBy: admin.id },
        select: { id: true },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
    await changeEmployee(token, grant);
    expect(await currentEmployee(moved)).toBeNull();

    // The administrator's own sign-in data is out of reach, for them as well.
    for (const change of [
      {
        kind: "edit",
        displayName: "x",
        loginKey: "synthetic.admin",
        email: "",
      },
      { ...grant, role: "BRC" },
      { kind: "revoke" },
    ])
      await expect(
        changeEmployee(token, { ...change, id: admin.id }),
      ).rejects.toThrow("Access denied");
    for (const data of [
      { email: q + ".admin@example.invalid" },
      { loginKey: q + ".admin" },
      { active: false },
    ])
      await expect(
        db.appUser.update({
          where: { id: admin.id },
          data,
          select: { id: true },
        }),
      ).rejects.toThrow("managed on the server");
    const shown = await employees(token, {});
    expect(shown.office.map((m) => m.role)).toContain("APPLICATION_ADMIN");
    expect(shown.rows.every((m) => m.plantId)).toBe(true);
    expect((await employees(worker, {})).office).toEqual([]);
    const third = await login();
    await changeEmployee(token, { kind: "revoke", id });
    expect(await currentEmployee(third)).toBeNull();
    const fourth = await login();
    await changeEmployee(token, { kind: "deactivate", id });
    await changeEmployee(token, { kind: "activate", id });
    expect(await currentEmployee(fourth)).toBeNull();
    expect((await record()).affected.map((a) => a.action)).toContain(
      "employee.email.changed",
    );
    await expect(
      db.$executeRaw`UPDATE app_user SET password_hash='denied' WHERE false`,
    ).rejects.toThrow();
    await expect(
      db.$executeRaw`UPDATE membership SET role='APPLICATION_ADMIN' WHERE false`,
    ).rejects.toThrow();
    await browserCheck(
      token,
      worker,
      "/administration/employees",
      async (page, width) => {
        await page.getByText("Employee directory").waitFor();
        await capture(page, "employees");
        await page.getByText("+ Add Employee").click();
        await page.getByLabel("Name", { exact: true }).waitFor();
        await capture(page, "onboarding");
        await page
          .getByLabel("Name", { exact: true })
          .fill("Synthetic engineer");
        await page.getByLabel("Login ID").fill(q + "." + width);
        await page
          .getByLabel("Email address")
          .fill(q + "." + width + "@example.invalid");
        await page.getByRole("button", { name: "Continue" }).click();
        await page
          .locator("dialog select[name=role]")
          .selectOption("FIELD_ENGINEER");
        await page.locator("dialog select[name=plantId]").selectOption(plantId);
        await page.getByRole("button", { name: "Continue" }).click();
        await page
          .getByText("Add employee and invite", { exact: true })
          .click();
        await page.getByText("Recent activity").waitFor({ timeout: 10000 });
        await capture(page, "employee");
        await page.getByText("Deactivate employee", { exact: true }).click();
        await page.getByText("Confirm deactivate employee").click();
        await page
          .getByText("Inactive", { exact: true })
          .waitFor({ timeout: 8000 });
      },
    );
  });
});
