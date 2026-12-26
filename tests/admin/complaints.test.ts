import { expect, it, vi } from "vitest";
import { adminFixture } from "./fixture";
import { database } from "@/lib/server/database";
import { changeModel } from "@/features/products/service";
import { changePlace } from "@/features/geography/service";
import { saveComplaint } from "@/features/complaints/service";
import { complaints, lookup } from "@/features/complaints/repository";
vi.mock("server-only", () => ({}));
it("registers scoped cases atomically and preserves initial reports", async () => {
  await adminFixture(async (itToken, local) => {
    const db = database();
    const { id: plantId } = await db.plant.findUniqueOrThrow({
      where: { code: "TEST" },
    });
    const code = "QA-" + crypto.randomUUID().slice(0, 8);
    const modelId = await changeModel(itToken, {
      kind: "create",
      name: "Synthetic model",
      code,
    });
    const stateId = await changePlace(itToken, "state", {
      kind: "create",
      name: "Synthetic region",
      code,
    });
    const input = {
      action: "create",
      requestId: crypto.randomUUID(),
      source: "Call",
      plantId,
      customerId: "new",
      kind: "COMPANY",
      name: code,
      email: code + "@example.invalid",
      address: "Test site",
      stateId,
      mode: "register",
      serial: code,
      modelId,
      complaintDate: "2026-12-26",
      issue: "Test",
      description: "Synthetic",
    };
    await expect(saveComplaint(itToken, input)).rejects.toThrow();
    await expect(
      saveComplaint(local, { ...input, plantId: crypto.randomUUID() }),
    ).rejects.toThrow();
    const id = await saveComplaint(local, input);
    expect(await saveComplaint(local, input)).toBe(id);
    const first = (await complaints(itToken, { id })).record!;
    expect(first.history.map((e) => e.status)).toEqual(["NEW"]);
    expect(first.unitId).toBeTruthy();
    expect((await lookup(local, plantId, "unit", code)).unit?.id).toEqual(
      first.unitId,
    );
    expect(
      (await lookup(local, plantId, "customer", code)).customers[0].id,
    ).toEqual(first.customerId);
    await expect(
      lookup(local, crypto.randomUUID(), "unit", code),
    ).rejects.toThrow();
    await expect(
      saveComplaint(local, {
        ...input,
        requestId: crypto.randomUUID(),
        confirmed: "yes",
        name: code + "rollback",
      }),
    ).rejects.toMatchObject({ code: "P2002" });
    expect(
      await db.customer.count({ where: { name: code + "rollback" } }),
    ).toBe(0);
    const next = {
      ...input,
      customerId: first.customerId,
      requestId: crypto.randomUUID(),
      mode: "existing",
      unitId: first.unitId,
      previous: first.reference,
    };
    const repeat = (
      await complaints(local, { id: await saveComplaint(local, next) })
    ).record!;
    expect(repeat.previousId).toBe(id);
    expect(repeat.reference).not.toBe(first.reference);
    const pending = await saveComplaint(local, {
      ...next,
      requestId: crypto.randomUUID(),
      mode: "pending",
      serial: "",
      modelId: "",
      reportedModel: "Unlisted",
    });
    const review = { action: "identify", id: pending, version: 1, modelId };
    await expect(saveComplaint(local, review)).rejects.toThrow();
    await saveComplaint(itToken, review);
    expect((await complaints(local, { id: pending })).record).toMatchObject({
      identification: "Pending serial",
      unitId: null,
      reportedSerial: null,
      reportedModel: "Unlisted",
      modelId,
    });
    const edit = {
      ...input,
      action: "edit",
      id,
      version: 1,
      address: "Updated",
    };
    await expect(saveComplaint(itToken, edit)).rejects.toThrow();
    await saveComplaint(local, edit);
    await expect(saveComplaint(local, edit)).rejects.toThrow();
    expect((await complaints(local, { id })).record).toMatchObject({
      original: { address: "Test site" },
      details: { address: "Updated" },
    });
    expect(await db.auditEvent.count({ where: { complaintId: id } })).toBe(2);
  });
});
