import { vi, it, expect } from "vitest";
import { randomBytes } from "node:crypto";
import { adminFixture } from "./fixture";
import { database } from "@/lib/server/database";
import { saveVisit } from "@/features/field-visits/service";
import { authenticate, logout } from "@/features/auth/server/service";
import { changeEmployee } from "@/features/employees/service";
import { changeDealer } from "@/features/dealers/service";
import { changePlant } from "@/features/plants/service";
import { changeModel } from "@/features/products/service";
import { managePortal } from "@/features/dealer-intake/manage";
import { allowance, register } from "@/features/dealer-intake/service";
import { track } from "@/features/tracking/service";
import { verifyIntake } from "@/features/dealer-intake/review";
import { complaints, lookup } from "@/features/complaints/repository";
import { POST } from "@/app/dealer/complaint/submit/route";
import { manageAssignment } from "@/features/assignments/service";
vi.mock("server-only", () => ({}));
it("routes public submissions and restricts credential and master verification", async () => {
  vi.stubEnv("DEALER_QR_KEY", randomBytes(32).toString("hex"));
  vi.stubEnv("APP_URL", "https://portal.example.invalid");
  try {
    await adminFixture(async (admin, local) => {
      const db = database(),
        plantId = (
          await db.plant.findUniqueOrThrow({ where: { code: "TEST" } })
        ).id;
      const code = "D-" + crypto.randomUUID().slice(0, 8).toUpperCase();
      const other = await changePlant(admin, {
        kind: "create",
        name: code,
        code,
      });
      const dealer = { action: "save", name: code, plantId, code };
      const id = await changeDealer(local, dealer);
      const change = (action: string, current = "") =>
        managePortal(local, { action, current, id, plantId });
      const input = {
        requestId: crypto.randomUUID(),
        credential: code,
        website: "",
        name: code,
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
      };
      await expect(register(input)).rejects.toThrow();
      await change("enable");
      await expect(register({ ...input, plantId: other })).rejects.toThrow();
      await expect(
        register({ ...input, credential: code + "X" }),
      ).rejects.toThrow();
      const response = await POST(
        new Request("https://portal.example.invalid/dealer/complaint/submit", {
          method: "POST",
          headers: {
            origin: "https://portal.example.invalid",
            "content-type": "application/json",
          },
          body: JSON.stringify(input),
        }),
      );
      expect(response.status).toBe(200);
      const ack = await response.json();
      expect(Object.keys(ack).sort()).toEqual([
        "reference",
        "registeredAt",
        "tracking",
      ]);
      expect(await track(ack.tracking.slice(7))).toMatchObject({
        reference: ack.reference,
        title: "We have received your complaint",
      });
      expect((await register(input)).reference).toBe(ack.reference);
      await expect(register({ ...input, name: "Other" })).rejects.toThrow();
      const row = await db.complaint.findUniqueOrThrow({
        where: { reference: ack.reference },
      });
      expect(row).toMatchObject({
        plantId,
        customerId: null,
        unitId: null,
        creatorId: null,
        status: "NEW",
        dealerId: id,
      });
      await expect(lookup("", plantId, "customer", code)).rejects.toThrow();
      await expect(lookup("", plantId, "unit", code)).rejects.toThrow();
      const password = crypto.randomUUID();
      const loginKey = crypto.randomUUID();
      const engineerId = await changeEmployee(local, {
        kind: "create",
        loginKey,
        displayName: "Synthetic Engineer",
        password,
        repeat: password,
        role: "FIELD_ENGINEER",
        plantId,
        email: code + "@example.invalid",
      });
      await expect(
        manageAssignment(local, {
          action: "assign",
          id: row.id,
          version: 1,
          engineerId,
        }),
      ).rejects.toThrow();
      expect(
        (await complaints(local, { portal: "customer", q: code })).rows[0].id,
      ).toBe(row.id);
      const token = async () =>
        (
          await db.dealerToken.findFirstOrThrow({
            where: { dealerId: id, revokedAt: null },
          })
        ).id;
      await change("generate");
      const first = await token();
      const qr = async (key: string) => ({
        ...input,
        requestId: crypto.randomUUID(),
        credential: "qr:" + new URL(await change("view", key)).hash.slice(1),
      });
      const scan = await qr(first);
      expect((await register(scan)).reference).not.toBe(row.reference);
      await change("rotate", first);
      await expect(register(scan)).rejects.toThrow();
      const second = await token(),
        renewed = await qr(second);
      await change("revoke", second);
      await expect(register(renewed)).rejects.toThrow();
      await changeDealer(local, { id, action: "deactivate" });
      await expect(register(input)).rejects.toThrow();
      await changeDealer(local, { id, action: "activate" });
      const verify = {
        id: row.id,
        version: 1,
        step: "create",
        name: code,
        kind: "COMPANY",
        verified: "yes",
        confirmed: "yes",
      };
      await expect(verifyIntake(admin, verify)).rejects.toThrow();
      await verifyIntake(local, verify);
      await changeModel(admin, { kind: "create", code, name: code });
      await manageAssignment(local, {
        action: "assign",
        id: row.id,
        version: 2,
        engineerId,
      });
      const employee = await authenticate({ loginKey, password });
      if (!employee) throw Error("Synthetic session unavailable");
      try {
        const assignment = await db.assignment.findFirstOrThrow({
          where: { complaintId: row.id },
        });
        const plan = {
          id: row.id,
          assignmentId: assignment.id,
          version: 3,
          kind: "schedule",
          plannedDate: "2026-12-26",
        };
        await saveVisit(employee, plan);
        const observation = {
          ...plan,
          version: 4,
          kind: "report",
          actualDate: plan.plannedDate,
          available: "yes",
          inspected: "yes",
          observedSerial: code,
          condition: "Intact",
          problem: "No power",
          findings: "Check serial",
          outcome: "FOLLOW_UP",
          reason: "Verify identity",
          followUp: "2026-12-27",
        };
        await expect(
          saveVisit(employee, { ...observation, repair: "Changed" }),
        ).rejects.toThrow();
        await expect(
          saveVisit(employee, {
            ...observation,
            outcome: "RTP_RECOMMENDED",
            followUp: "",
          }),
        ).rejects.toThrow();
        await saveVisit(employee, observation);
        await expect(
          saveVisit(employee, { ...plan, version: 5 }),
        ).rejects.toThrow();
        const link = {
          ...verify,
          version: 5,
          step: "register",
          serial: code,
          code,
        };
        await expect(
          verifyIntake(local, { ...link, serial: code.toLowerCase() }),
        ).rejects.toThrow();
        await verifyIntake(local, link);
        await saveVisit(employee, {
          ...plan,
          version: 6,
          plannedDate: observation.followUp,
        });
      } finally {
        await logout(employee);
      }
      const verified = await db.complaint.findUniqueOrThrow({
        where: { id: row.id },
      });
      expect(verified.identification).toBe("Linked");
      expect(verified.original).toEqual(row.original);
      expect(verified.status).toBe("VISIT_SCHEDULED");
      expect(
        await db.assignment.count({
          where: { complaintId: row.id, engineerId, endedAt: null },
        }),
      ).toBe(1);
      await change("generate");
      const last = await token();
      await changeDealer(admin, { ...dealer, id, plantId: other });
      await expect(change("view", last)).rejects.toThrow();
      expect(
        (await db.dealer.findUniqueOrThrow({ where: { id } })).publicEnabled,
      ).toBe(false);
      expect(
        (await db.complaint.findUniqueOrThrow({ where: { id: row.id } }))
          .plantId,
      ).toBe(plantId);
      await managePortal(admin, {
        id,
        plantId: other,
        action: "enable",
        current: "",
      });
      await db.plant.update({ where: { id: other }, data: { active: false } });
      try {
        await expect(
          register({ ...input, requestId: crypto.randomUUID() }),
        ).rejects.toThrow();
      } finally {
        await db.plant.update({ where: { id: other }, data: { active: true } });
      }
      const bucket = crypto.randomUUID();
      expect(await allowance(bucket, 1)).toBe(true);
      expect(await allowance(bucket, 1)).toBe(false);
    });
  } finally {
    vi.unstubAllEnvs();
  }
});
