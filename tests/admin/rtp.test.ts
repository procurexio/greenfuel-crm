import { it, expect, vi } from "vitest";
import { adminFixture } from "./fixture";
import { database } from "@/lib/server/database";
import { saveComplaint } from "@/features/complaints/service";
import { changeRtp } from "@/features/rtp/service";
import { approvals } from "@/features/rtp/repository";
import { changePlant } from "@/features/plants/service";
import { changePlace } from "@/features/geography/service";
import { changeEmployee } from "@/features/employees/service";
import { authenticate, logout } from "@/features/auth/server/service";
import { queue } from "@/features/assignments/queue";
import { manageAssignment } from "@/features/assignments/service";
import { saveVisit } from "@/features/field-visits/service";
import { changeModel } from "@/features/products/service";
vi.mock("server-only", () => ({}));
it("protects RTP review, transfer, retry and concurrent decisions", async () => {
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

      const other = await changePlant(admin, {
        kind: "create",
        name: key,
        code: key,
      });
      const loginKey = crypto.randomUUID(),
        password = crypto.randomUUID();
      await changeEmployee(admin, {
        kind: "create",
        role: "PLANT_ADMIN",
        plantId: other,
        loginKey,
        displayName: "Remote",
        password,
        repeat: password,
      });
      const remote = await authenticate({ loginKey, password });
      if (!remote) throw Error("Test session");
      tokens.push(remote);
      async function recommend(token: string) {
        const visits = (await queue(token, { id })).visits!;
        const { assignmentId, version } = visits;
        await saveVisit(token, {
          id,
          assignmentId,
          version,
          kind: "schedule",
          plannedDate: "2026-12-21",
        });
        await saveVisit(token, {
          id,
          assignmentId,
          version: version + 1,
          kind: "report",
          actualDate: "2026-12-21",
          available: "yes",
          inspected: "yes",
          observedSerial: key + "x",
          condition: "Used",
          problem: "Test",
          findings: "Fault",
          outcome: "RTP_RECOMMENDED",
          reason: "Bench work",
        });
        return {
          id,
          assignmentId,
          version: version + 2,
          action: "submit",
          visitId: (await queue(token, { id })).visits!.history[0].id,
          reason: "Bench work",
        };
      }
      const before = await recommend(a.token);
      await manageAssignment(local, {
        action: "assign",
        id,
        version: before.version,
        engineerId: b.id,
        reason: "Transfer",
      });
      const transferred = (await queue(b.token, { id })).visits!;
      const submit = {
        ...before,
        version: transferred.version,
        assignmentId: transferred.assignmentId,
      };
      await expect(changeRtp(a.token, submit)).rejects.toThrow();
      await expect(changeRtp(local, submit)).rejects.toThrow();
      const attempts = await Promise.allSettled([
        changeRtp(b.token, submit),
        changeRtp(b.token, submit),
      ]);
      expect(attempts.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      const first = (await approvals(local, { q: key })).rows[0];
      expect(first.status).toBe("PENDING");
      expect((await approvals(remote, { id: first.id })).record).toBeNull();
      expect((await approvals(admin, { id: first.id })).review).toBe(true);
      const reject = {
        id,
        requestId: first.id,
        action: "reject",
        version: submit.version + 1,
        assignmentId: submit.assignmentId,
        reviewed: "yes",
        notes: "Inspect again",
      };
      for (const t of [remote, b.token, admin])
        await expect(changeRtp(t, reject)).rejects.toThrow();
      await expect(
        changeRtp(local, { ...reject, notes: " " }),
      ).rejects.toThrow();
      await changeRtp(local, reject);
      const rejected = await queue(b.token, { id });
      expect(rejected.rows[0].status).toBe("FOLLOW_UP");
      expect(rejected.visits!.requests[0].decisionNotes).toBe("Inspect again");
      await expect(
        changeRtp(b.token, { ...submit, version: rejected.visits!.version }),
      ).rejects.toThrow();
      const second = await recommend(b.token);
      const { requestId } = await changeRtp(b.token, second);
      const approve = {
        ...reject,
        requestId,
        version: second.version + 1,
        action: "approve",
        notes: "",
      };
      const decisions = await Promise.allSettled([
        changeRtp(local, approve),
        changeRtp(local, approve),
      ]);
      expect(decisions.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      await expect(
        changeRtp(local, { ...approve, action: "reject", notes: "Late" }),
      ).rejects.toThrow();
      const final = await queue(b.token, { id });
      expect(final.rows[0].status).toBe("RTP_APPROVED");
      expect(final.visits!.requests.map((r) => r.status)).toEqual([
        "APPROVED",
        "REJECTED",
      ]);
      expect(final.visits!.registered).toBe(key);
      await expect(
        saveVisit(b.token, {
          id,
          assignmentId: submit.assignmentId,
          version: final.visits!.version,
          kind: "schedule",
          plannedDate: "2026-12-23",
        }),
      ).rejects.toThrow();
      expect(
        await db.auditEvent.count({
          where: { complaintId: id, action: { startsWith: "rtp." } },
        }),
      ).toBe(4);
      expect(
        await db.complaintStatusEvent.count({
          where: { complaintId: id, status: "RTP_PENDING" },
        }),
      ).toBe(2);
    } finally {
      for (const token of tokens) await logout(token);
    }
  });
});
