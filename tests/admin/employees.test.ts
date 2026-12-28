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
      (await employees(token, { q, role: "FIELD_ENGINEER", sort: "login" }))
        .count,
    ).toBe(1);
    await expect(
      changeEmployee(token, { ...data, email: "", loginKey: q.toUpperCase() }),
    ).rejects.toMatchObject({ code: "P2002" });
    const grant = { kind: "grant", id, role: "FIELD_ENGINEER", plantId };
    await expect(changeEmployee(token, grant)).rejects.toMatchObject({
      code: "P2002",
    });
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
    const multi = await login();
    expect((await currentEmployee(multi))?.grants).toHaveLength(2);
    const before = await record();
    await changeEmployee(token, {
      kind: "end",
      id,
      membershipId: before.memberships.find((m) => m.plantId === other)!.id,
    });
    expect(await currentEmployee(multi)).toBeNull();
    const last = (await record()).memberships[0];
    await expect(
      changeEmployee(token, { kind: "end", id, membershipId: last.id }),
    ).rejects.toThrow("Keep one");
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
        await page.getByLabel("Display name").waitFor();
        await capture(page, "onboarding");
        await page.getByLabel("Display name").fill("Synthetic engineer");
        await page.getByLabel("Login ID").fill(q + "." + width);
        await page
          .getByLabel("Email address")
          .fill(q + "." + width + "@example.invalid");
        await page.locator("select[name=role]").selectOption("FIELD_ENGINEER");
        await page.locator("select[name=plantId]").selectOption(plantId);
        const secret = randomUUID();
        await page.getByLabel("Initial password").fill(secret);
        await page.getByLabel("Confirm password").fill(secret);
        await page.getByText("Create employee", { exact: true }).click();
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
