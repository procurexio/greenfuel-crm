import { review } from "@/features/complaints/lifecycle";
import { it, expect, vi } from "vitest";
import { adminFixture } from "./fixture";
import { database } from "@/lib/server/database";
import { saveComplaint } from "@/features/complaints/service";
import { complaints } from "@/features/complaints/repository";
import { changePlace } from "@/features/geography/service";
import { changeEmployee } from "@/features/employees/service";
import { authenticate, logout } from "@/features/auth/server/service";
import { queue } from "@/features/assignments/queue";
import { manageAssignment } from "@/features/assignments/service";
import { saveVisit } from "@/features/field-visits/service";
import { changeModel } from "@/features/products/service";
vi.mock("server-only", () => ({}));
it("preserves attempts, serial review, service history and transfer boundaries", async () => {
  await adminFixture(async (admin, local) => {
    const db = database();
    const key = "QA-" + crypto.randomUUID().slice(0, 8);
    const plant = await db.plant.findUniqueOrThrow({ where: { code: "TEST" } });
    const stateId = await changePlace(admin, "state", {
      kind: "create",
      code: key,
      name: "Synthetic State",
    });
    const modelId = await changeModel(admin, {
      kind: "create",
      code: key,
      name: key,
    });
    const input = {
      action: "create",
      requestId: crypto.randomUUID(),
      source: "Call",
      plantId: plant.id,
      customerId: "new",
      kind: "COMPANY",
      name: key,
      email: key + "@example.invalid",
      address: "Private site",
      stateId,
      mode: "register",
      serial: key,
      modelId,
      reportedModel: key,
      complaintDate: "2026-12-19",
      issue: "Test",
      description: "Synthetic",
    };
    const id = await saveComplaint(local, input);
    const tokens: string[] = [];
    async function engineer(plantId: string, mail = true) {
      const loginKey = crypto.randomUUID();
      const password = crypto.randomUUID();
      const id = await changeEmployee(admin, {
        kind: "create",
        loginKey,
        displayName: loginKey,
        password,
        repeat: password,
        role: "FIELD_ENGINEER",
        plantId,
        email: mail ? loginKey + "@example.invalid" : "",
      });
      const token = await authenticate({ loginKey, password });
      if (!token) throw Error("Test login failed");
      tokens.push(token);
      return { id, token, loginKey, displayName: loginKey };
    }
    try {
      const a = await engineer(plant.id, false),
        b = await engineer(plant.id, false);
      await manageAssignment(local, {
        id,
        version: 1,
        action: "assign",
        engineerId: a.id,
      });
      const first = (await queue(a.token, { id })).visits!;
      const plan = {
        id,
        assignmentId: first.assignmentId,
        version: 2,
        kind: "schedule",
        plannedDate: "2026-12-20",
      };
      for (const token of [admin, local, b.token])
        await expect(saveVisit(token, plan)).rejects.toThrow();
      await saveVisit(a.token, plan);
      await expect(saveVisit(a.token, plan)).rejects.toThrow();
      await saveVisit(a.token, {
        ...plan,
        kind: "reschedule",
        version: 3,
        plannedTime: "11:30",
        reason: "Customer request",
      });
      const attempt = {
        id,
        assignmentId: first.assignmentId,
        kind: "report",
        version: 4,
        actualDate: plan.plannedDate,
        outcome: "CUSTOMER_UNAVAILABLE",
        available: "no",
        inspected: "no",
        remarks: "No answer",
      };
      await saveVisit(a.token, attempt);
      await saveVisit(a.token, {
        ...plan,
        version: 5,
        plannedDate: "2026-12-21",
      });
      await manageAssignment(local, {
        id,
        action: "assign",
        version: 6,
        engineerId: b.id,
        reason: "Transfer",
      });
      await expect(
        saveVisit(a.token, { ...attempt, version: 7 }),
      ).rejects.toThrow();
      const next = (await queue(b.token, { id })).visits!;
      expect(next.history).toHaveLength(4);
      expect(next.history[1]).toMatchObject({
        outcome: "CUSTOMER_UNAVAILABLE",
        plannedTime: "11:30",
        assignmentId: first.assignmentId,
      });
      const report = {
        id,
        assignmentId: next.assignmentId,
        kind: "report",
        actualDate: "2026-12-21",
        available: "yes",
        inspected: "yes",
        observedSerial: key.toLowerCase(),
        condition: "Used",
        problem: "Test",
        findings: "Loose",
      };
      await saveVisit(b.token, {
        ...report,
        version: 7,
        outcome: "FOLLOW_UP",
        reason: "Return",
        followUp: "2026-12-22",
      });
      expect(
        (
          await complaints(local, {
            identification: "Pending verification",
            q: key,
          })
        ).rows.some((r) => r.id === id),
      ).toBe(true);
      await saveVisit(b.token, {
        ...plan,
        assignmentId: next.assignmentId,
        version: 8,
        plannedDate: "2026-12-22",
      });
      await saveVisit(b.token, {
        ...report,
        version: 9,
        actualDate: "2026-12-22",
        observedSerial: key,
        outcome: "RESOLVED_SITE",
        repair: "Adjusted",
        resolution: "Passed",
        remarks: "Clip replaced",
      });
      const { record, visits } = await complaints(admin, { id });
      expect(record).toMatchObject({
        reportedSerial: key,
        status: "RESOLVED_SITE",
      });
      expect(
        visits.filter((v) => v.kind === "report").map((v) => v.verification),
      ).toEqual(["Matched", "Mismatch", null]);
      expect(visits[0].remarks).toBe("Clip replaced");
      expect(visits[2].registry).toBe("No registration found in this plant");
      expect(
        await db.auditEvent.count({
          where: { complaintId: id, action: { startsWith: "visit." } },
        }),
      ).toBe(7);
      await expect(
        saveVisit(b.token, {
          ...plan,
          assignmentId: next.assignmentId,
          version: 10,
        }),
      ).rejects.toThrow();
      await expect(
        review(local, {
          id,
          version: 10,
          action: "close",
          reason: "Site",
          remarks: "Checked",
        }),
      ).rejects.toThrow();
      const repeat = await saveComplaint(local, {
        ...input,
        customerId: record!.customerId,
        mode: "existing",
        unitId: record!.unitId,
        requestId: crypto.randomUUID(),
      });
      await manageAssignment(local, {
        id: repeat,
        action: "assign",
        version: 1,
        engineerId: b.id,
      });
      expect(
        (await queue(b.token, { id: repeat })).visits?.previous[0].visits[0]
          .repair,
      ).toBe("Adjusted");
      const assignmentId = (await queue(b.token, { id: repeat })).visits!
        .assignmentId;
      await saveVisit(b.token, { ...plan, id: repeat, assignmentId });
      await saveVisit(b.token, {
        ...report,
        id: repeat,
        assignmentId,
        version: 3,
        observedSerial: key,
        outcome: "RESOLVED_SITE",
        repair: "Adjusted",
        resolution: "Passed",
        remarks: "Done",
      });
      expect(
        (
          await complaints(local, { q: key, status: "PENDING_CLOSURE" })
        ).rows.map((r) => r.id),
      ).toEqual([repeat, id]);
      await review(local, {
        id: repeat,
        version: 4,
        action: "close",
        reason: "Site",
        remarks: "Verified",
      });
      expect((await complaints(local, { id: repeat })).record?.status).toBe(
        "CLOSED",
      );
    } finally {
      for (const token of tokens) await logout(token);
    }
  });
});
