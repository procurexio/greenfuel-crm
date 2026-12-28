import { it, expect } from "vitest";
import { adminFixture } from "./fixture";
import { database } from "@/lib/server/database";
import { decide, deliveryProblem } from "@/features/decisions/service";
import { deliver } from "@/features/complaints/lifecycle";
import { managePortal } from "@/features/dealer-intake/manage";
import { register } from "@/features/dealer-intake/service";
import { verifyIntake } from "@/features/dealer-intake/review";
import { changeDealer } from "@/features/dealers/service";
import { plantDay, plantMinute } from "@/lib/time";
import { setup, toRepair } from "./scenario";

it("reads the database clock as the real time", async () => {
  await adminFixture(async () => {
    const [{ now }] = await database().$queryRaw<
      { now: Date }[]
    >`SELECT clock_timestamp() AS now`;
    expect(Math.abs(now.getTime() - Date.now())).toBeLessThan(60000);
  });
});
it("finishes a dealer complaint whose serial was unknown at intake", async () => {
  await adminFixture(async (admin, local) => {
    const t = await setup(admin, local);
    const dealerId = await changeDealer(local, {
      action: "save",
      name: t.tag,
      code: "D-" + t.tag,
      plantId: t.plantId,
    });
    await managePortal(local, {
      action: "enable",
      current: "",
      id: dealerId,
      plantId: t.plantId,
    });
    const { reference } = await register({
      requestId: crypto.randomUUID(),
      credential: "D-" + t.tag,
      website: "",
      name: t.tag,
      phone: "9999999999",
      alternate: "",
      email: "",
      address: "Synthetic",
      city: "Test",
      state: "Test",
      postalCode: "123456",
      model: "",
      serial: "",
      purchaseDate: "",
      invoiceRef: "",
      description: "No power",
      remarks: "",
    });
    const { id } = await t.db.complaint.findUniqueOrThrow({
      where: { reference },
    });
    const verify = { id, verified: "yes", confirmed: "yes" };
    await verifyIntake(local, {
      ...verify,
      version: 1,
      step: "create",
      name: t.tag,
      kind: "COMPANY",
    });
    await t.assign(id);
    await t.visit(id, { ...t.further, observedSerial: t.tag });
    await verifyIntake(local, {
      ...verify,
      version: (await t.row(id)).version,
      step: "register",
      serial: t.tag,
      code: t.tag,
    });
    // The first inspection stays on record as unknown, and no longer blocks the case.
    expect((await t.settled(id)).seen[0].verification).toBe(
      "Previously unknown",
    );
    expect((await t.settled(id)).verified).toBe(true);
    await t.visit(id, { ...t.fixed, observedSerial: t.tag });
    await t.close(id);
    expect((await t.row(id)).status).toBe("CLOSED");
  });
});
it("links a manual complaint registered without a serial, then closes it", async () => {
  await adminFixture(async (admin, local) => {
    const t = await setup(admin, local);
    const id = await t.intake({ mode: "pending", modelId: t.modelId });
    await t.assign(id);
    await t.visit(id, { ...t.fixed, observedSerial: t.tag });
    await expect(t.close(id)).rejects.toThrow();
    // The inspected serial cannot be replaced by an unrelated one.
    await expect(
      t.act(id, "link", {
        mode: "register",
        serial: "OTHER",
        modelId: t.modelId,
      }),
    ).rejects.toThrow("inspected shows serial");
    await expect(
      t.act(id, "link", { mode: "existing", serial: t.tag }),
    ).rejects.toThrow("not registered");
    await expect(
      decide(admin, {
        id,
        version: (await t.row(id)).version,
        action: "link",
        mode: "register",
        serial: t.tag,
        modelId: t.modelId,
        reason: "x",
      }),
    ).rejects.toThrow("Access denied");
    await t.act(id, "link", {
      mode: "register",
      serial: t.tag,
      modelId: t.modelId,
    });
    expect(await t.row(id)).toMatchObject({
      identification: "Linked",
      reportedSerial: t.tag,
      status: "RESOLVED_SITE",
    });
    await expect(
      t.db
        .$executeRaw`UPDATE complaint SET reported_serial='X' WHERE id=${id}::uuid`,
    ).rejects.toThrow();
    await t.close(id);
    await t.close(id, "reopen");
    // A reopened site repair can go back for another visit.
    await t.act(id, "again");
    expect((await t.row(id)).status).toBe("FOLLOW_UP");
    await t.visit(id, { ...t.fixed, observedSerial: t.tag });
    await t.close(id);
  });
});
it("settles a serial mismatch by confirming or correcting the unit", async () => {
  await adminFixture(async (admin, local) => {
    const t = await setup(admin, local);
    const register = (serial: string) =>
      t.intake({ mode: "register", modelId: t.modelId, serial });
    const misread = await register(t.tag + "A");
    await t.assign(misread);
    await t.visit(misread, { ...t.fixed, observedSerial: t.tag + "4" });
    await expect(t.close(misread)).rejects.toThrow();
    await t.act(misread, "confirm");
    await expect(t.act(misread, "confirm")).rejects.toThrow("no open serial");
    await t.close(misread);
    const wrong = await register(t.tag + "B");
    await t.assign(wrong);
    await t.visit(wrong, { ...t.fixed, observedSerial: t.tag + "C" });
    await t.act(wrong, "link", {
      mode: "register",
      serial: t.tag + "C",
      modelId: t.modelId,
    });
    const history = await t.db.complaintDecision.findMany({
      where: { complaintId: wrong },
    });
    expect(history[0]).toMatchObject({
      kind: "serial.link",
      previousSerial: t.tag + "B",
    });
    await expect(
      t.db.complaintDecision.updateMany({ data: { reason: "x" } }),
    ).rejects.toThrow();
    await t.close(wrong);
  });
});
it("clears a gate mismatch, repairs after review and returns a product unrepaired", async () => {
  await adminFixture(async (admin, local) => {
    const t = await setup(admin, local);
    const id = await t.intake({
      mode: "register",
      modelId: t.modelId,
      serial: t.tag,
    });
    await t.assign(id);
    const r = await toRepair(t, id, t.tag, t.tag + "X");
    await expect(r.handover()).rejects.toThrow();
    await t.act(id, "confirm");
    await r.handover();
    await r.repair("inspect");
    await r.repair("review", { findings: "Burnt", reason: "Beyond repair?" });
    await t.act(id, "repair");
    expect((await t.row(id)).status).toBe("DIAGNOSIS");
    await r.repair("review", { findings: "Burnt", reason: "Beyond repair" });
    const address = {
      recipient: t.tag,
      address: "Synthetic road",
      city: "Test",
      state: ((await t.row(id)).original as Record<string, string>).state,
      postalCode: "123456",
      phone: "9999999999",
    };
    const today = plantDay(new Date());
    const dc = {
      kind: "dc",
      number: t.tag,
      issued: today,
      reason: "Return without repair",
      verified: "yes",
      ...address,
    };
    await expect(r.ship(dc)).rejects.toThrow();
    await t.act(id, "return");
    await r.ship(dc);
    await r.ship({
      kind: "prepare",
      proposed: today,
      packaging: "Box",
      courier: "Test",
      tracking: t.tag,
    });
    await r.ship({
      kind: "dispatch",
      serial: t.tag,
      actual: plantMinute(new Date(Date.now())),
      confirmed: "yes",
    });
    const sent = (await t.row(id)).requests[0].challan!.plan!.dispatch!;
    expect((await t.row(id)).requests[0].challan!.qcId).toBeNull();
    const shipment = async () => ({
      id: sent.id,
      version: (await t.row(id)).version,
    });
    await deliveryProblem(t.brc.token, {
      ...(await shipment()),
      reason: "Customer away",
    });
    expect((await t.row(id)).status).toBe("DISPATCHED");
    await deliver(t.brc.token, {
      ...(await shipment()),
      delivered: today,
      source: "Courier",
    });
    await t.close(id);
    expect((await t.row(id)).status).toBe("CLOSED");
  });
});
it("cancels early, settles beyond repair and refuses both at the wrong stage", async () => {
  await adminFixture(async (admin, local) => {
    const t = await setup(admin, local);
    const id = await t.intake({
      mode: "register",
      modelId: t.modelId,
      serial: t.tag,
    });
    await expect(t.close(id, "settle")).rejects.toThrow();
    await t.close(id, "cancel");
    expect(
      await t.db.closureEvent.findFirstOrThrow({ where: { complaintId: id } }),
    ).toMatchObject({ outcome: "CANCELLED", stage: "NEW" });
    await t.close(id, "reopen");
    expect((await t.row(id)).status).toBe("NEW");
    await t.assign(id);
    const r = await toRepair(t, id, t.tag);
    await expect(t.close(id, "cancel")).rejects.toThrow("no longer");
    await r.handover();
    await r.repair("inspect");
    await r.repair("review", { findings: "Burnt", reason: "Beyond repair" });
    await t.close(id, "settle");
    expect((await t.row(id)).status).toBe("CLOSED");
  });
});
