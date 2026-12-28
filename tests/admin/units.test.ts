import { it, expect, vi } from "vitest";
import { adminFixture, browserCheck, capture } from "./fixture";
import { readContacts } from "@/features/admin/contact-reader";
import { database } from "@/lib/server/database";
import { changeModel } from "@/features/products/service";
import { changeUnit, units } from "@/features/product-units/service";
import { changePlant } from "@/features/plants/service";
import { changeEmployee } from "@/features/employees/service";
import { changeCustomer } from "@/features/customers/service";
import { changeDealer } from "@/features/dealers/service";
import { authenticate, logout } from "@/features/auth/server/service";
vi.mock("server-only", () => ({}));
it("restricts verified units to registration plants and fences duplicate serials", async () => {
  await adminFixture(async (itToken, local) => {
    const db = database();
    const { id: plantId } = await db.plant.findUniqueOrThrow({
      where: { code: "TEST" },
      select: { id: true },
    });
    const key = "QA-" + crypto.randomUUID();
    const modelId = await changeModel(itToken, {
      kind: "create",
      name: "Synthetic unit model",
      code: key,
    });
    const other = await changePlant(itToken, {
      kind: "create",
      code: key,
      name: "Synthetic second site",
    });
    const password = crypto.randomUUID();
    await changeEmployee(itToken, {
      kind: "create",
      role: "PLANT_ADMIN",
      plantId: other,
      loginKey: key,
      displayName: "Synthetic manager",
      password,
      repeat: password,
    });
    const remote = await authenticate({ loginKey: key, password });
    if (!remote) throw Error("Missing test session");
    try {
      const cid = await changeCustomer(local, {
        action: "save",
        name: key,
        kind: "COMPANY",
        plants: [plantId],
      });
      const customerCode = (
        await db.customer.findUniqueOrThrow({
          where: { id: cid },
          select: { code: true },
        })
      ).code;
      const dealerId = await changeDealer(local, {
        action: "save",
        code: key,
        name: key,
        plantId,
      });
      const input = {
        kind: "register",
        modelId,
        plantId,
        serialDisplay: " " + key + " ",
        customerCode,
        dealerCode: key,
      };
      await expect(changeUnit(itToken, input)).rejects.toThrow("Access denied");
      await expect(changeUnit(remote, input)).rejects.toThrow("Access denied");
      await expect(
        changeUnit(remote, { ...input, plantId: other, dealerCode: "" }),
      ).rejects.toThrow("Check");
      await expect(
        changeUnit(remote, { ...input, plantId: other, customerCode: "" }),
      ).rejects.toThrow("Check");
      const race = await Promise.allSettled([
        changeUnit(local, input),
        changeUnit(local, { ...input, serialDisplay: key }),
      ]);
      expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      const id = (await units(local, { q: key })).rows[0].id;
      await expect(
        changeUnit(remote, {
          ...input,
          plantId: other,
          customerCode: "",
          dealerCode: "",
        }),
      ).rejects.toMatchObject({ code: "P2002" });
      expect((await units(remote, { id })).record).toBeNull();
      expect((await units(remote, { q: key })).count).toBe(0);
      const edit = {
        kind: "edit",
        id,
        invoiceRef: "SYNTHETIC",
        purchaseDate: "2025-01-01",
      };
      await expect(changeUnit(local, { ...edit, modelId })).rejects.toThrow();
      await expect(changeUnit(remote, edit)).rejects.toThrow();
      await changeUnit(local, edit);
      const detail = await units(itToken, { id });
      expect(detail.events).toHaveLength(2);
      expect(detail.customer?.code).toBe(customerCode);
      expect(detail.record?.serialCanonical).toBe(key);
      await changeUnit(local, { ...input, serialDisplay: key.toLowerCase() });
      await changeDealer(itToken, {
        action: "save",
        id: dealerId,
        code: key,
        name: key,
        plantId: other,
      });
      expect((await units(local, { id })).dealer).toBeNull();
      expect(
        (await readContacts(remote, "dealers", { id: dealerId })).registrations,
      ).toHaveLength(0);
      expect(
        (await readContacts(itToken, "dealers", { id: dealerId }))
          .registrations,
      ).toHaveLength(2);
      await changeCustomer(itToken, {
        id: cid,
        action: "save",
        kind: "COMPANY",
        name: key,
        plants: [plantId, other],
      });
      expect(
        (await readContacts(remote, "customers", { id: cid })).registrations,
      ).toHaveLength(0);
      expect(
        (await readContacts(local, "customers", { id: cid })).registrations,
      ).toHaveLength(2);
      expect(
        (await units(local, { id })).events.map((e) => e.action),
      ).toContain("unit.register");
      await expect(
        db.productUnit.update({
          where: { id },
          data: { serialCanonical: "Changed" },
        }),
      ).rejects.toThrow();
      await expect(
        db.$transaction(async (tx) => {
          await tx.productUnit.update({
            where: { id },
            data: { remarks: "rollback" },
          });
          await tx.auditEvent.create({
            data: { action: "unit.edit", unitId: crypto.randomUUID() },
          });
        }),
      ).rejects.toMatchObject({ code: "P2003" });
      expect((await units(local, { id })).record?.remarks).toBeNull();
      await changeModel(itToken, { kind: "deactivate", id: modelId });
      await expect(
        changeUnit(local, {
          ...input,
          dealerCode: "",
          serialDisplay: key + "X",
        }),
      ).rejects.toThrow("Check");
      expect((await units(local, { id })).record?.model.active).toBe(false);
      await changeModel(itToken, { kind: "activate", id: modelId });
      await browserCheck(
        itToken,
        local,
        "/administration/units",
        async (page) => {
          await page.getByText("Global registry").waitFor();
          expect(await page.getByText("+ Add Product Unit").count()).toBe(0);
          await capture(page, "units-global");
        },
        async (page, width) => {
          await page.getByText("+ Add Product Unit").click();
          await page
            .getByRole("heading", { name: "Register verified unit" })
            .waitFor();
          await page
            .locator("input[name=serialDisplay]")
            .fill(key + "-" + width);
          await page
            .locator("dialog select[name=plantId]")
            .selectOption(plantId);
          await page.locator("select[name=modelId]").selectOption(modelId);
          await capture(page, "unit-registration");
          for (let step = 0; step < 2; step++)
            await page.getByRole("button", { name: "Continue" }).click();
          await page
            .getByRole("button", { name: "Register unit", exact: true })
            .click();
          await page.getByText("Registration history").waitFor();
          await capture(page, "unit");
          await page.goto(
            new URL("/administration/customers?id=" + cid, page.url()).href,
          );
          await page.getByText("Registered units", { exact: true }).waitFor();
          await capture(page, "linked-units");
          await page
            .locator("a[href='/administration/units?id=" + id + "']")
            .click();
          await page.getByText("Registration details edited").waitFor();
        },
      );
    } finally {
      await logout(remote);
    }
  });
});
