import { vi, it, expect } from "vitest";
import { adminFixture, browserCheck, capture } from "./fixture";
import { changeCustomer } from "@/features/customers/service";
import { changeDealer } from "@/features/dealers/service";
import { changePlant } from "@/features/plants/service";
import { readContacts } from "@/features/admin/contact-reader";
import { database } from "@/lib/server/database";
vi.mock("server-only", () => ({}));
it("limits shared contacts and dealer routing to authorized plants", async () => {
  await adminFixture(async (token, worker) => {
    const db = database();
    const { id: plant } = await db.plant.findUniqueOrThrow({
      where: { code: "TEST" },
      select: { id: true },
    });
    const code = "D-" + crypto.randomUUID().slice(0, 8).toUpperCase();
    const other = await changePlant(token, {
      kind: "create",
      name: "Synthetic route",
      code,
    });
    const customer = {
      action: "save",
      name: "Synthetic " + code,
      email: code + "@example.invalid",
      kind: "COMPANY",
      plants: [other],
    };
    const dealer = {
      action: "save",
      name: "Synthetic " + code,
      code,
      plantId: other,
    };
    await expect(changeCustomer(worker, customer)).rejects.toThrow(
      "Access denied",
    );
    await expect(changeDealer(worker, dealer)).rejects.toThrow("Access denied");
    const cid = await changeCustomer(token, customer);
    const did = await changeDealer(token, dealer);
    await expect(
      changeDealer(token, { ...dealer, code: code.toLowerCase() }),
    ).rejects.toMatchObject({ code: "P2002" });
    await expect(changeCustomer(token, customer)).rejects.toThrow(
      "already uses",
    );
    await changeCustomer(token, { ...customer, confirmed: "yes" });
    for (const [type, id] of [
      ["customers", cid],
      ["dealers", did],
    ] as const) {
      expect((await readContacts(worker, type, { id })).record).toBeNull();
      expect((await readContacts(worker, type, { q: code })).count).toBe(0);
      await expect(readContacts("", type, { id })).rejects.toThrow(
        "Access denied",
      );
    }
    await changeCustomer(token, {
      ...customer,
      id: cid,
      plants: [plant, other],
      confirmed: "yes",
    });
    await changeDealer(token, { ...dealer, id: did, plantId: plant });
    const scoped = await readContacts(worker, "customers", { id: cid });
    expect(scoped.record).toMatchObject({ links: [{ plantId: plant }] });
    expect(scoped.events.map((e) => e.action)).toEqual(["customer.link"]);
    expect(
      (await readContacts(worker, "dealers", { id: did })).record?.id,
    ).toBe(did);
    await expect(
      changePlant(token, { kind: "deactivate", id: other }),
    ).rejects.toThrow("Close open complaints");
    await changeCustomer(token, {
      ...customer,
      id: cid,
      plants: [other],
      confirmed: "yes",
    });
    expect(
      (await readContacts(worker, "customers", { id: cid })).record,
    ).toBeNull();
    expect(
      (await readContacts(token, "customers", { id: cid })).events.some(
        (e) => e.action === "customer.unlink",
      ),
    ).toBe(true);
    await expect(
      db.dealer.update({ where: { id: did }, data: { code: "FORBIDDEN" } }),
    ).rejects.toThrow();
    await expect(
      db.$transaction(async (tx) => {
        await tx.customer.update({
          where: { id: cid },
          data: { name: "Rollback" },
        });
        await tx.auditEvent.create({
          data: { action: "customer.save", customerId: crypto.randomUUID() },
        });
      }),
    ).rejects.toMatchObject({ code: "P2003" });
    expect(
      (await readContacts(token, "customers", { id: cid })).record?.name,
    ).toBe(customer.name);
    for (const type of ["customers", "dealers"] as const) {
      const title = type === "customers" ? "Customer" : "Dealer";
      await browserCheck(
        token,
        worker,
        "/administration/" + type,
        async (page, width) => {
          await page.getByText(title + " directory").waitFor();
          await capture(page, type);
          await page.getByText("+ Add " + title).click();
          await page.getByLabel(title + " name").fill("Synthetic contact");
          if (type === "customers")
            await page.getByLabel("Customer type").selectOption("INDIVIDUAL");
          else {
            await page.getByLabel("Dealer code").fill(code + "-" + width);
            await page.getByLabel("Routing plant").selectOption(plant);
          }
          for (let step = 0; step < 2; step++)
            await page.getByRole("button", { name: "Continue" }).click();
          await page
            .getByRole("button", { name: "Create " + title.toLowerCase() })
            .click();
          await page.getByText("Recent activity").waitFor({ timeout: 10000 });
          await capture(page, type + "-detail");
        },
      );
    }
  });
});
