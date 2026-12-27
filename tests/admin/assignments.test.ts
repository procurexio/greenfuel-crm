import { it, expect, vi } from "vitest";
import { adminFixture } from "./fixture";
import { database } from "@/lib/server/database";
import { saveComplaint } from "@/features/complaints/service";
import { complaints } from "@/features/complaints/repository";
import { changePlant } from "@/features/plants/service";
import { changePlace } from "@/features/geography/service";
import { changeEmployee, employees } from "@/features/employees/service";
import { authenticate, logout } from "@/features/auth/server/service";
import { queue } from "@/features/assignments/queue";
import { manageAssignment } from "@/features/assignments/service";
import { processOne } from "@/features/notifications/server/processor";
vi.mock("server-only", () => ({}));
it("fences assignment races, transfers access, protects offboarding and queues one email per event", async () => {
  await adminFixture(async (admin, local) => {
    const db = database();
    const key = "QA-" + crypto.randomUUID().slice(0, 8);
    const plant = await db.plant.findUniqueOrThrow({ where: { code: "TEST" } });
    const other = await changePlant(admin, {
      kind: "create",
      code: key,
      name: "Synthetic Plant",
    });
    const stateId = await changePlace(admin, "state", {
      kind: "create",
      code: key,
      name: "Synthetic State",
    });
    const id = await saveComplaint(local, {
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
      mode: "pending",
      reportedModel: key,
      complaintDate: "2026-12-26",
      issue: "Test",
      description: "Synthetic",
    });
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
      const a = await engineer(plant.id),
        b = await engineer(plant.id, false),
        remote = await engineer(other);
      const cmd = { id, action: "assign", engineerId: a.id, version: 1 };
      await expect(manageAssignment(admin, cmd)).rejects.toThrow();
      await expect(manageAssignment(a.token, cmd)).rejects.toThrow();
      await expect(
        manageAssignment(local, { ...cmd, engineerId: remote.id }),
      ).rejects.toThrow();
      await changeEmployee(admin, {
        kind: "grant",
        role: "FIELD_ENGINEER",
        plantId: plant.id,
        id: remote.id,
      });
      await changeEmployee(admin, { kind: "deactivate", id: remote.id });
      await expect(
        manageAssignment(local, { ...cmd, engineerId: remote.id }),
      ).rejects.toThrow();
      const attempts = await Promise.allSettled([
        manageAssignment(local, cmd),
        manageAssignment(local, cmd),
      ]);
      expect(attempts.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(
        (await queue(a.token, { status: "ASSIGNED", q: key })).rows[0].id,
      ).toBe(id);
      expect((await queue(b.token, { id })).rows).toHaveLength(0);
      expect(
        (await employees(local, { id: a.id })).employee?.assignedJobs,
      ).toHaveLength(1);
      await expect(
        changeEmployee(admin, { kind: "deactivate", id: a.id }),
      ).rejects.toThrow("Transfer");
      const first = (await complaints(local, { id })).panel!.history[0];
      expect(first.mail?.status).toBe("PENDING");
      const transfer = { ...cmd, engineerId: b.id, version: 2 };
      await expect(manageAssignment(local, transfer)).rejects.toThrow();
      await manageAssignment(local, { ...transfer, reason: "Shift change" });
      await expect(manageAssignment(local, cmd)).rejects.toThrow();
      expect((await queue(a.token, { id })).rows).toHaveLength(0);
      expect((await queue(b.token, { id })).rows[0].detail?.description).toBe(
        "Synthetic",
      );
      const { panel, record } = await complaints(admin, { id });
      expect(record?.history.map((h) => h.status)).toEqual([
        "NEW",
        "ASSIGNED",
        "ASSIGNED",
      ]);
      expect(panel?.history).toHaveLength(2);
      const current = panel!.history.filter((h) => !h.endedAt);
      expect(current).toHaveLength(1);
      expect(current[0].mail?.status).toBe("SKIPPED");
      const send = vi.fn(async () => "mock");
      await processOne(db, send, first.id);
      expect(send).not.toHaveBeenCalled();
      await changeEmployee(local, { kind: "deactivate", id: a.id });
      await expect(queue(a.token, { id })).rejects.toThrow();
      await changeEmployee(admin, {
        id: b.id,
        displayName: b.displayName,
        loginKey: b.loginKey,
        kind: "edit",
        email: key + "@example.invalid",
      });
      const retry = {
        action: "recover",
        id,
        version: 3,
        assignmentId: current[0].id,
      };
      await manageAssignment(local, retry);
      await expect(manageAssignment(local, retry)).rejects.toThrow();
      await processOne(db, send, current[0].id);
      expect(send).toHaveBeenCalledTimes(1);
      expect(
        await db.emailDelivery.count({
          where: { eventId: { in: [current[0].id, first.id] } },
        }),
      ).toBe(2);
    } finally {
      for (const token of tokens) await logout(token);
    }
  });
});
