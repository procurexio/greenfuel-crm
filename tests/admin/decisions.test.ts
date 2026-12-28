import { it, expect } from "vitest";
import { adminFixture } from "./fixture";
import { database } from "@/lib/server/database";
import { authenticate } from "@/features/auth/server/service";
import { changeEmployee } from "@/features/employees/service";
import { changeModel } from "@/features/products/service";
import { saveComplaint } from "@/features/complaints/service";
import { review } from "@/features/complaints/lifecycle";
import { manageAssignment } from "@/features/assignments/service";
import { saveVisit } from "@/features/field-visits/service";
import { changeRtp } from "@/features/rtp/service";
import { recordReturn } from "@/features/plant-receipts/service";
import { recordRepair } from "@/features/repairs/service";
import { recordShipping } from "@/features/dispatch/service";
import { decide, deliveryProblem } from "@/features/decisions/service";
import { deliver } from "@/features/complaints/lifecycle";
import { identities } from "@/features/complaints/identity-repository";
import { managePortal } from "@/features/dealer-intake/manage";
import { register } from "@/features/dealer-intake/service";
import { verifyIntake } from "@/features/dealer-intake/review";
import { changeDealer } from "@/features/dealers/service";
import { plantDay, plantMinute } from "@/lib/time";

type Run = Awaited<ReturnType<typeof setup>>;
async function setup(admin: string, local: string) {
  const db = database();
  const tag = "T" + crypto.randomUUID().slice(0, 8).toUpperCase();
  const plantId = (
    await db.plant.findUniqueOrThrow({ where: { code: "TEST" } })
  ).id;
  const state =
    (await db.state.findFirst({ where: { active: true } })) ??
    (await db.state.create({ data: { code: tag, name: tag, active: true } }));
  const modelId = await changeModel(admin, {
    kind: "create",
    code: tag,
    name: tag,
  });
  async function employee(role: string) {
    const password = crypto.randomUUID(),
      loginKey = crypto.randomUUID();
    const id = await changeEmployee(local, {
      kind: "create",
      loginKey,
      displayName: role + tag,
      password,
      repeat: password,
      role,
      plantId,
      email: "",
    });
    return { id, token: (await authenticate({ loginKey, password }))! };
  }
  const engineer = await employee("FIELD_ENGINEER");
  const team = await employee("PLANT_TEAM");
  const brc = await employee("BRC");
  const row = (id: string) =>
    db.complaint.findUniqueOrThrow({
      where: { id },
      include: {
        assignments: { where: { endedAt: null } },
        requests: {
          include: {
            challan: { include: { plan: { include: { dispatch: true } } } },
          },
        },
      },
    });
  const intake = (extra: Record<string, unknown>) =>
    saveComplaint(local, {
      action: "create",
      requestId: crypto.randomUUID(),
      plantId,
      source: "Call",
      complaintDate: plantDay(new Date()),
      customerId: "new",
      name: tag,
      kind: "COMPANY",
      confirmed: "yes",
      stateId: state.id,
      phone: "9999999999",
      address: "Synthetic road",
      city: "Test",
      postalCode: "123456",
      issue: "No power",
      description: "No power",
      ...extra,
    });
  const assign = async (id: string) =>
    manageAssignment(local, {
      action: "assign",
      id,
      version: (await row(id)).version,
      engineerId: engineer.id,
    });
  async function visit(id: string, report: Record<string, unknown>) {
    const today = plantDay(new Date());
    const c = await row(id);
    const base = { id, assignmentId: c.assignments[0].id };
    await saveVisit(engineer.token, {
      ...base,
      version: c.version,
      kind: "schedule",
      plannedDate: today,
    });
    await saveVisit(engineer.token, {
      ...base,
      version: c.version + 1,
      kind: "report",
      actualDate: today,
      available: "yes",
      inspected: "yes",
      condition: "Used",
      problem: "No power",
      findings: "Loose wire",
      ...report,
    });
  }
  const fixed = {
    outcome: "RESOLVED_SITE",
    repair: "Fixed",
    resolution: "Works",
  };
  const further = {
    outcome: "FOLLOW_UP",
    reason: "Check serial",
    followUp: "2099-01-01",
  };
  const act = async (id: string, action: string, extra = {}) =>
    decide(local, {
      id,
      version: (await row(id)).version,
      action,
      reason: "Checked by test",
      ...extra,
    });
  const close = async (id: string, action = "close") =>
    review(local, {
      id,
      version: (await row(id)).version,
      action,
      reason: "Done",
      remarks: "Checked",
    });
  const settled = async (id: string) =>
    (await db.$transaction((tx) => identities(tx, [id]))).get(id)!;
  return {
    db,
    tag,
    plantId,
    modelId,
    engineer,
    team,
    brc,
    row,
    intake,
    assign,
    visit,
    fixed,
    further,
    act,
    close,
    settled,
    local,
    admin,
  };
}
// Takes an assigned complaint to BRC handover.
async function toRepair(t: Run, id: string, serial: string, gate = serial) {
  await t.visit(id, {
    outcome: "RTP_RECOMMENDED",
    reason: "Needs workshop",
    observedSerial: serial,
  });
  const c = await t.row(id);
  const visit = await t.db.fieldVisit.findFirstOrThrow({
    where: { assignment: { complaintId: id } },
    orderBy: { version: "desc" },
  });
  const base = { id, assignmentId: c.assignments[0].id };
  const { requestId } = await changeRtp(t.engineer.token, {
    ...base,
    version: c.version,
    action: "submit",
    visitId: visit.id,
    reason: "Needs workshop",
  });
  await changeRtp(t.local, {
    ...base,
    version: c.version + 1,
    action: "approve",
    requestId,
    reviewed: "yes",
  });
  const now = () => plantMinute(new Date());
  const move = async (data: Record<string, unknown>) =>
    recordReturn(t.team.token, {
      requestId,
      version: (await t.row(id)).version,
      ...data,
    });
  await move({ kind: "plan", mode: "dropoff", address: "Plant", contact: "1" });
  await move({
    kind: "gate",
    actual: now(),
    person: "Customer",
    serial: gate,
    condition: "Used",
    confirmed: "yes",
  });
  await move({
    kind: "grn",
    reference: "GRN-" + crypto.randomUUID(),
    date: plantDay(new Date()),
  });
  const handover = () =>
    move({
      kind: "handover",
      actual: now(),
      condition: "Used",
      employeeId: t.brc.id,
    });
  const repair = async (kind: string, data = {}) =>
    recordRepair(t.brc.token, {
      requestId,
      version: (await t.row(id)).version,
      kind,
      actual: plantDay(new Date()),
      performerId: t.brc.id,
      ...data,
    });
  const ship = async (data: Record<string, unknown>) =>
    recordShipping(t.brc.token, {
      requestId,
      version: (await t.row(id)).version,
      ...data,
    });
  return { requestId, handover, repair, ship };
}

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
