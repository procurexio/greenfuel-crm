import { vi, it, expect } from "vitest";
import { adminFixture } from "./fixture";
import { employees, changeEmployee } from "@/features/employees/service";
import { authenticate, currentEmployee } from "@/features/auth/server/service";
import { changePlant } from "@/features/plants/service";
import { changeCustomer } from "@/features/customers/service";
import { changeDealer } from "@/features/dealers/service";
import { readContacts } from "@/features/admin/contact-reader";
import { database } from "@/lib/server/database";
vi.mock("server-only", () => ({}));
it("separates IT governance from delegated operations and shared identity", async () => {
  await adminFixture(async (itToken, local) => {
    const key = crypto.randomUUID();
    const { id: plantId } = await database().plant.findUniqueOrThrow({
      where: { code: "TEST" },
      select: { id: true },
    });
    const other = await changePlant(itToken, {
      kind: "create",
      code: key,
      name: "Synthetic second site",
    });
    const password = crypto.randomUUID();
    const create = {
      kind: "create",
      role: "FIELD_ENGINEER",
      displayName: "Synthetic technician",
      loginKey: key,
      plantId,
      password,
      repeat: password,
    };
    const manager = await changeEmployee(itToken, {
      ...create,
      role: "PLANT_ADMIN",
      loginKey: key + ".admin",
    });
    const employee = await changeEmployee(local, create);
    const grant = { kind: "grant", plantId, role: "PLANT_TEAM", id: employee };
    const worker = await currentEmployee(local);
    for (const denied of [
      { ...create, role: "PLANT_ADMIN" },
      { ...create, plantId: other },
      { ...grant, role: "PLANT_ADMIN" },
      { ...grant, role: "APPLICATION_ADMIN" },
      { ...grant, id: manager },
      { ...grant, id: worker!.id },
      { ...grant, plantId: other },
    ]) {
      await expect(changeEmployee(local, denied)).rejects.toThrow();
    }
    expect((await employees(local, { id: manager })).employee).toBeNull();
    await changeEmployee(itToken, {
      ...grant,
      id: manager,
      role: "PLANT_ADMIN",
      plantId: other,
    });
    const managerToken = await authenticate({
      loginKey: key + ".admin",
      password,
    });
    if (!managerToken) throw Error("Synthetic manager unavailable");
    const edit = {
      id: employee,
      kind: "edit",
      loginKey: key,
      displayName: "Synthetic revision",
      email: key + "@example.invalid",
    };
    await changeEmployee(local, edit);
    expect((await employees(local, { id: employee })).employee?.email).toBe(
      edit.email,
    );
    await expect(
      changeEmployee(local, { ...edit, loginKey: key + "x" }),
    ).rejects.toThrow();
    const session = await authenticate({ loginKey: key, password });
    if (!session) throw Error("Synthetic technician unavailable");
    await expect(employees(session, {})).rejects.toThrow("Access denied");
    await changeEmployee(local, grant);
    expect(await currentEmployee(session)).toBeNull();
    const roles = async () =>
      (await employees(itToken, { id: employee })).employee!.memberships;
    await changeEmployee(local, {
      kind: "end",
      id: employee,
      membershipId: (await roles()).find((m) => m.role === "PLANT_TEAM")!.id,
    });
    await changeEmployee(local, { kind: "deactivate", id: employee });
    await changeEmployee(local, { kind: "activate", id: employee });
    await changeEmployee(itToken, { ...grant, plantId: other, role: "BRC" });
    expect(
      (await employees(local, { id: employee })).employee?.memberships,
    ).toHaveLength(1);
    for (const denied of [
      edit,
      { kind: "deactivate", id: employee },
      { kind: "revoke", id: employee },
      {
        kind: "end",
        id: employee,
        membershipId: (await roles()).find((m) => m.plantId === other)!.id,
      },
    ]) {
      await expect(changeEmployee(local, denied)).rejects.toThrow(
        "Access denied",
      );
    }
    await expect(changeEmployee(managerToken, edit)).rejects.toThrow(
      "Access denied",
    );
    await changeEmployee(local, {
      kind: "end",
      id: employee,
      membershipId: (await roles()).find((m) => m.plantId === plantId)!.id,
    });
    expect((await employees(local, { id: employee })).employee).toBeNull();
    await expect(changeEmployee(local, edit)).rejects.toThrow("Access denied");
    const customer = {
      action: "save",
      kind: "COMPANY",
      name: key,
      plants: [plantId],
    };
    const cid = await changeCustomer(local, customer);
    await changeCustomer(local, {
      ...customer,
      id: cid,
      name: "Synthetic update",
    });
    await changeCustomer(local, { action: "deactivate", id: cid });
    await changeCustomer(local, { action: "activate", id: cid });
    await changeCustomer(itToken, {
      ...customer,
      id: cid,
      plants: [other, plantId],
    });
    await expect(
      changeCustomer(local, { ...customer, id: cid }),
    ).rejects.toThrow("Access denied");
    await expect(
      changeCustomer(local, { action: "deactivate", id: cid }),
    ).rejects.toThrow("Access denied");
    await changeCustomer(local, { action: "links", id: cid, plants: [] });
    expect(
      (await readContacts(local, "customers", { id: cid })).record,
    ).toBeNull();
    await expect(
      changeCustomer(local, { ...customer, id: cid }),
    ).rejects.toThrow("Access denied");
    const dealer = { action: "save", name: key, code: key, plantId };
    const did = await changeDealer(local, dealer);
    await changeDealer(local, {
      ...dealer,
      id: did,
      contact: "Synthetic contact",
    });
    await expect(
      changeDealer(managerToken, { ...dealer, id: did, plantId: other }),
    ).rejects.toThrow("Access denied");
    await changeDealer(local, { action: "deactivate", id: did });
    await changeDealer(local, { action: "activate", id: did });
    expect(
      (await readContacts(local, "dealers", { id: did })).events,
    ).toHaveLength(4);
    await changeDealer(itToken, { ...dealer, id: did, plantId: other });
    await expect(changeDealer(local, { ...dealer, id: did })).rejects.toThrow(
      "Access denied",
    );
    await changeEmployee(itToken, { kind: "deactivate", id: manager });
    expect(await currentEmployee(managerToken)).toBeNull();
  });
});
