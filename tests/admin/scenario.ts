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
import { decide } from "@/features/decisions/service";
import { identities } from "@/features/complaints/identity-repository";
import { plantDay, plantMinute } from "@/lib/time";

export type Run = Awaited<ReturnType<typeof setup>>;
export async function setup(admin: string, local: string) {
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
export async function toRepair(
  t: Run,
  id: string,
  serial: string,
  gate = serial,
) {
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
