import { workbook } from "@/features/reports/workbook";
import { reports } from "@/features/reports/schemas";
import { report } from "@/features/reports/service";
import { dashboard } from "@/features/dashboards/service";
import { issueSession } from "@/features/auth/server/session";
import { changeEmployee } from "@/features/employees/service";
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
it("checks scoped reports, period attribution, dashboards and export", async () => {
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
      report(local, { plantId: crypto.randomUUID() }, true),
    ).rejects.toThrow();
    await expect(report("", {}, true)).rejects.toThrow();
    const close = {
      id: critical.id,
      action: "close",
      reason: "Site",
      remarks: "Done",
    };
    await review(local, { ...close, version: 1 });
    await review(local, { ...close, version: 2, action: "reopen" });
    await review(local, { ...close, version: 3 });
    const f = { q, state: "Synthetic region", zone: "Unmapped", plantId };
    const admin = await dashboard(itToken, { q });
    expect(admin.admin?.summary).toMatchObject({
      Registered: 4,
      Closed: 1,
      Overdue: 1,
    });
    const scoped = await dashboard(local, f);
    expect(scoped.admin?.org).toBeNull();
    expect(scoped.admin?.summary.Registered).toBe(4);
    const [{ today }] = await db.$queryRaw<
      { today: string }[]
    >`SELECT to_char(registered_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS today
      FROM complaint WHERE id = ${id}::uuid`;
    const dates = { period: "custom", from: today, to: today };
    const result = await report(local, { ...f, ...dates, report: "monthly" });
    expect(result.rows[0]).toMatchObject({
      Registered: 1,
      Closures: 2,
      "Distinct closed": 1,
    });
    const file = await report(
      local,
      { ...f, band: "Critical Red", page: 2 },
      true,
    );
    expect(file.rows).toHaveLength(1);
    expect(file.rows[0]).toMatchObject({
      Complaint: critical.reference,
      SLA: "Critical Delay",
      "Visit reports": 1,
    });
    expect((await workbook(file)).length).toBeGreaterThan(1000);
    for (const key of Object.keys(reports)) {
      const res = await report(local, { ...f, report: key });
      if (key === "closed")
        expect(res.summary).toEqual({ Rows: 2, "Distinct complaints": 1 });
      if (key === "engineers")
        expect(res.rows[0]).toMatchObject({ "Site resolved": 1 });
    }
    // Reconcile with retained synthetic workflow histories, independent of the report joins.
    const part = await db.repairEvent.findFirstOrThrow({
      where: { kind: "part", job: { request: { complaint: { plantId } } } },
      select: {
        jobId: true,
        job: {
          select: {
            request: { select: { complaint: { select: { reference: true } } } },
          },
        },
      },
    });
    const history = await db.repairEvent.findMany({
      where: { jobId: part.jobId, kind: { in: ["part", "wait"] } },
      select: { quantity: true, kind: true },
    });
    const consumed = history.filter((e) => e.kind === "part");
    const totals = await report(local, {
      q: part.job.request.complaint.reference,
      report: "parts",
    });
    expect(totals.rows.reduce((n, r) => n + Number(r.Consumed), 0)).toBeCloseTo(
      consumed.reduce((n, r) => n + Number(r.quantity), 0),
      4,
    );
    const repeat = await db.complaint.findFirstOrThrow({
      where: { plantId, previousId: { not: null } },
      select: { reference: true, previous: { select: { reference: true } } },
    });
    expect(
      (await report(local, { q: repeat.reference, report: "repeat" })).rows[0]
        .Previous,
    ).toBe(repeat.previous?.reference);
    const historical = await db.assignment.findFirstOrThrow({
      where: {
        endedAt: { not: null },
        complaint: { plantId },
        visits: { some: { kind: "report" } },
      },
      select: {
        engineer: { select: { displayName: true } },
        complaint: { select: { reference: true } },
      },
    });
    expect(
      (
        await report(local, {
          q: historical.complaint.reference,
          report: "visits",
        })
      ).rows.some(
        (r) => r["Visit performer"] === historical.engineer.displayName,
      ),
    ).toBe(true);
    for (const role of ["FIELD_ENGINEER", "PLANT_TEAM", "BRC"] as const) {
      const password = crypto.randomUUID();
      const userId = await changeEmployee(itToken, {
        kind: "create",
        loginKey: crypto.randomUUID(),
        displayName: code + role,
        password,
        repeat: password,
        role,
        plantId,
        email: crypto.randomUUID() + "@example.invalid",
      });
      const { token, tokenDigest } = issueSession();
      const session = await db.authSession.create({
        data: { userId, tokenDigest, expiresAt: new Date(Date.now() + 120000) },
      });
      try {
        const home = await dashboard(token, {});
        expect(home.admin).toBeNull();
        expect(home.panels.map((p) => p.role)).toEqual([role]);
        if (role === "FIELD_ENGINEER")
          expect(home.panels[0].summary.Assigned).toBe(0);
        await expect(report(token, {}, true)).rejects.toThrow();
      } finally {
        await db.authSession.update({
          where: { id: session.id },
          data: { revokedAt: new Date() },
        });
      }
    }
  });
}, 60000);
