import {
  changeMail,
  deliveries,
} from "@/features/notifications/server/management";
import { scan } from "@/features/notifications/server/scheduler";
import { renderEmail } from "@/features/notifications/templates/email";
import { it, expect, vi } from "vitest";
import { adminFixture } from "./fixture";
import { database } from "@/lib/server/database";
import { saveComplaint } from "@/features/complaints/service";
import { complaints } from "@/features/complaints/repository";
import { changePlant } from "@/features/plants/service";
import { changePlace } from "@/features/geography/service";
import { changeEmployee } from "@/features/employees/service";
import { authenticate, logout } from "@/features/auth/server/service";
import { manageAssignment } from "@/features/assignments/service";
import { processOne } from "@/features/notifications/server/processor";
vi.mock("server-only", () => ({}));
it("checks internal policy, scoped history, activation and live fixture isolation", async () => {
  await adminFixture(async (admin, local) => {
    const db = database();
    const key = "QA-MAIL-" + crypto.randomUUID().slice(0, 8);
    const plant = await db.plant.findUniqueOrThrow({ where: { code: "TEST" } });
    await changePlant(admin, {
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
        email: mail ? key + "@example.invalid" : "",
      });
      const token = await authenticate({ loginKey, password });
      if (!token) throw Error("Test login failed");
      tokens.push(token);
      return { id, token, loginKey, displayName: loginKey };
    }
    try {
      const worker = await engineer(plant.id);
      await expect(deliveries(worker.token, {})).rejects.toThrow();
      const enable = { action: "enable", type: "SLA_OVERDUE" };
      await expect(changeMail(local, enable)).rejects.toThrow();
      const c = (await complaints(local, { id })).record!;
      const old = await db.complaint.create({
        data: {
          reference: crypto.randomUUID(),
          requestId: crypto.randomUUID(),
          registeredAt: new Date(Date.now() - 7 * 86400000),
          complaintDate: c.complaintDate,
          creatorId: c.creatorId,
          customerId: c.customerId,
          plantId: c.plantId,
          customerName: key,
          source: "Call",
          reportedModel: key,
          identification: "Pending model",
          original: {},
          details: {},
          status: "NEW",
        },
      });
      await changeMail(admin, enable);
      try {
        await scan(db, old.id);
        expect(
          await db.emailDelivery.count({ where: { eventId: old.id } }),
        ).toBe(0);
        await db.mailPolicy.update({
          where: { eventType: enable.type },
          data: { changedAt: new Date(Date.now() - 2 * 86400000) },
        });
        await scan(db, old.id);
        await scan(db, old.id);
        const out = await db.emailDelivery.findMany({
          where: { eventId: old.id },
        });
        expect(out.length).toBeGreaterThan(0);
        expect(new Set(out.map((d) => d.recipientId)).size).toBe(out.length);
        for (const d of out)
          await processOne(
            db,
            async (_to, _id, message) => {
              expect(
                renderEmail("event", "https://crm.example.invalid", message)
                  .subject,
              ).toContain("overdue");
              return null;
            },
            d.eventId,
          );
        expect(
          await db.emailDelivery.count({
            where: { eventId: old.id, status: "PENDING" },
          }),
        ).toBe(0);
      } finally {
        await changeMail(admin, { ...enable, action: "disable" });
      }
      await manageAssignment(local, {
        id,
        action: "assign",
        engineerId: worker.id,
        version: 1,
      });
      const listing = await deliveries(local, { q: c.reference });
      expect(listing.rows[0].status).toBe("PENDING");
      expect(listing.global).toBe(false);
      const pending = await db.emailDelivery.findUniqueOrThrow({
        where: { id: listing.rows[0].id },
      });
      console.log(
        "Synthetic assignment for approved acceptance",
        pending.eventId,
      );
    } finally {
      for (const token of tokens) await logout(token);
    }
  });
});
