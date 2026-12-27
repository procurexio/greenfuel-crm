import { monitor } from "@/features/sla/repository";
import { escalate } from "@/features/sla/service";
import { review } from "@/features/complaints/lifecycle";
import { day } from "@/features/sla/clock";
import { expect, it, vi } from "vitest";
import { adminFixture } from "./fixture";
import { database } from "@/lib/server/database";
import { changeModel } from "@/features/products/service";
import { changePlace } from "@/features/geography/service";
import { saveComplaint } from "@/features/complaints/service";
import { complaints } from "@/features/complaints/repository";
vi.mock("server-only", () => ({}));
it("scopes SLA, serializes escalation and retains closure history", async () => {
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

    const q = code;
    const [{ at }] = await db.$queryRaw<
      { at: Date }[]
    >`SELECT CURRENT_TIMESTAMP AS at`;
    async function aged(days: number) {
      const registeredAt = new Date(at.getTime() - day * (days + 0.25));
      return db.complaint.create({
        data: {
          requestId: crypto.randomUUID(),
          reference: crypto.randomUUID(),
          plantId,
          registeredAt,
          complaintDate: registeredAt,
          source: "Call",
          customerName: q,
          customerId: first.customerId,
          creatorId: first.creatorId,
          reportedModel: q,
          reportedSerial: q,
          unitId: first.unitId,
          modelId,
          original: { state: "Synthetic region" },
          details: {},
          identification: "Linked",
          status: days === 9 ? "RESOLVED_SITE" : "NEW",
        },
      });
    }
    for (const age of [3, 6]) await aged(age);
    const critical = await aged(9);
    const engineer = await db.membership.findFirstOrThrow({
      where: { plantId, role: "FIELD_ENGINEER", endedAt: null },
    });
    const assignment = await db.assignment.create({
      data: {
        complaintId: critical.id,
        engineerId: engineer.userId,
        assignedBy: first.creatorId!,
      },
    });
    await db.fieldVisit.create({
      data: {
        assignmentId: assignment.id,
        version: 1,
        kind: "report",
        plannedDate: at,
        actualDate: at,
        available: true,
        inspected: true,
        verification: "Matched",
        observedSerial: q,
        repair: "Adjusted",
        resolution: "Passed",
        findings: "Synthetic",
        outcome: "RESOLVED_SITE",
      },
    });
    await expect(
      monitor(local, { q, plantId: crypto.randomUUID() }),
    ).rejects.toThrow();
    await expect(monitor("", { q })).rejects.toThrow();
    const list = await monitor(local, { q, plantId });
    expect(list.total).toBe(4);
    expect(list.counts).toEqual({
      Green: 1,
      Yellow: 1,
      Red: 1,
      "Critical Red": 1,
    });
    expect(list.rows[0].id).toBe(critical.id);
    expect(
      (await monitor(itToken, { q, band: "Red", state: "Synthetic region" }))
        .total,
    ).toBe(1);
    const raise = {
      id: critical.id,
      version: 1,
      kind: "raise",
      remarks: "Review",
    };
    await expect(escalate(local, { ...raise, id })).rejects.toThrow();
    await expect(escalate(itToken, raise)).rejects.toThrow();
    const race = await Promise.allSettled([
      escalate(local, raise),
      escalate(local, raise),
    ]);
    expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    await expect(escalate(local, { ...raise, version: 2 })).rejects.toThrow();
    await escalate(local, { ...raise, version: 2, kind: "follow" });
    expect((await monitor(local, { q, escalated: "open" })).total).toBe(1);
    await escalate(local, { ...raise, version: 3, kind: "resolve" });
    expect((await monitor(local, { q, escalated: "open" })).total).toBe(0);
    await escalate(local, { ...raise, version: 4 });
    const close = {
      id: critical.id,
      action: "close",
      version: 5,
      reason: "Site",
      remarks: "Reviewed",
    };
    await review(local, close);
    expect((await monitor(local, { q })).total).toBe(3);
    const closed = (await complaints(local, { id: critical.id })).record!;
    expect(closed.closures[0]).toMatchObject({ days: 9, band: "Critical Red" });
    expect(closed.escalations.map((e) => e.kind)).toEqual([
      "closure",
      "raise",
      "resolve",
      "follow",
      "raise",
    ]);
    await review(local, { ...close, action: "reopen", version: 6 });
    await escalate(local, { ...raise, version: 7 });
    expect(
      (await monitor(local, { q, band: "Critical Red", escalated: "open" }))
        .total,
    ).toBe(1);
  });
});
