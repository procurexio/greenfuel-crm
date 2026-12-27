import { complaints } from "@/features/complaints/repository";
import { deliver, review } from "@/features/complaints/lifecycle";
import { recordShipping } from "@/features/dispatch/service";
import { recordRepair } from "@/features/repairs/service";
import { it, expect, vi } from "vitest";
import { adminFixture } from "./fixture";
import { database } from "@/lib/server/database";
import { saveComplaint } from "@/features/complaints/service";
import { changeRtp } from "@/features/rtp/service";
import { returns } from "@/features/plant-receipts/repository";
import { recordReturn } from "@/features/plant-receipts/service";
import { changePlant } from "@/features/plants/service";
import { changePlace } from "@/features/geography/service";
import { changeEmployee } from "@/features/employees/service";
import { authenticate, logout } from "@/features/auth/server/service";
import { queue } from "@/features/assignments/queue";
import { manageAssignment } from "@/features/assignments/service";
import { saveVisit } from "@/features/field-visits/service";
import { changeModel } from "@/features/products/service";
vi.mock("server-only", () => ({}));
for (const mode of ["pickup", "dropoff"])
  it("protects physical return " + mode, async () => {
    await adminFixture(async (admin, local) => {
      const db = database();
      const key = "QA-" + crypto.randomUUID().slice(0, 8);
      const plant = await db.plant.findUniqueOrThrow({
        where: { code: "TEST" },
      });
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
      async function engineer(plantId: string, role = "FIELD_ENGINEER") {
        const loginKey = crypto.randomUUID();
        const password = crypto.randomUUID();
        const id = await changeEmployee(admin, {
          kind: "create",
          loginKey,
          displayName: loginKey,
          password,
          repeat: password,
          role,
          plantId,
          email: "",
        });
        const token = await authenticate({ loginKey, password });
        if (!token) throw Error("Test login failed");
        tokens.push(token);
        return { id, token, loginKey, displayName: loginKey };
      }
      try {
        const a = await engineer(plant.id),
          team = await engineer(plant.id, "PLANT_TEAM"),
          brc = await engineer(plant.id, "BRC");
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
          role: "PLANT_TEAM",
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
            observedSerial: key,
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

        const cmd = await recommend(a.token);
        const { requestId } = await changeRtp(a.token, cmd);
        let version = cmd.version + 1;
        const actual = async () => {
          const [{ now }] = await db.$queryRaw<
            { now: Date }[]
          >`SELECT clock_timestamp() AS now`;
          return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 16);
        };
        const date = (await actual()).slice(0, 10);
        const plan = {
          kind: "plan",
          mode,
          address: "Test",
          contact: "Test",
          expected: date,
        };
        function save(input: object, token = team.token) {
          return recordReturn(token, { requestId, version, ...input });
        }
        await expect(save(plan)).rejects.toThrow();
        await changeRtp(local, {
          action: "approve",
          requestId,
          id,
          version,
          assignmentId: cmd.assignmentId,
          reviewed: "yes",
        });
        version++;
        for (const t of [admin, remote, local, a.token, brc.token])
          await expect(save(plan, t)).rejects.toThrow();
        expect((await returns(remote, { id: requestId })).rows).toHaveLength(0);
        await save(plan);
        version++;
        const arrival = { person: "Test", condition: "Used", serial: key };
        if (mode === "pickup") {
          await save({
            kind: "failed",
            reason: "Absent",
            actual: await actual(),
          });
          version++;
          await save(plan);
          version++;
          await save({
            ...arrival,
            kind: "pickup",
            employeeId: team.id,
            actual: await actual(),
          });
          version++;
        }
        const gate = {
          ...arrival,
          kind: "gate",
          serial: mode === "pickup" ? key : key + "x",
          confirmed: "yes",
          actual: await actual(),
        };
        const race = await Promise.allSettled([save(gate), save(gate)]);
        if (race[0].status === "rejected" && race[1].status === "rejected")
          throw race[0].reason;
        expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
        version++;
        await expect(save(gate)).rejects.toThrow();
        const hand = {
          kind: "handover",
          employeeId: brc.id,
          condition: "Used",
          actual: await actual(),
        };
        await expect(save(hand)).rejects.toThrow();
        await save({ kind: "grn", date, reference: key });
        version++;
        expect(
          (await returns(brc.token, { id: requestId }, true)).rows,
        ).toHaveLength(0);
        await expect(save({ ...hand, employeeId: team.id })).rejects.toThrow();
        const repair = (kind: string, fields: object = {}, token = brc.token) =>
          recordRepair(token, {
            requestId,
            version,
            kind,
            actual: date,
            performerId: brc.id,
            ...fields,
          });
        await expect(repair("inspect")).rejects.toThrow();
        if (mode === "pickup") {
          const attempts = await Promise.allSettled([save(hand), save(hand)]);
          expect(attempts.filter((r) => r.status === "fulfilled")).toHaveLength(
            1,
          );
          expect(
            (await returns(brc.token, { id: requestId }, true)).rows,
          ).toHaveLength(1);
        } else await expect(save(hand)).rejects.toThrow();
        const row = (await returns(local, { id: requestId })).rows[0];
        expect(row.complaint.status).toBe(
          mode === "pickup" ? "HANDED_OVER" : "RECEIVED",
        );
        expect(row.movements.find((m) => m.kind === "gate")?.serial).toBe(
          gate.serial,
        );
        expect(row.complaint.unit?.serialCanonical).toBe(key);
        expect(
          await db.auditEvent.count({
            where: { complaintId: id, action: { startsWith: "return." } },
          }),
        ).toBe(mode === "pickup" ? 7 : 3);
        if (mode === "pickup") {
          version++;
          const outsider = await engineer(other, "BRC");
          const job = row.movements.find((e) => e.kind === "handover")!;
          const part = { part: "Seal", quantity: "1.5", reason: "Damaged" };
          for (const token of [
            admin,
            local,
            team.token,
            a.token,
            outsider.token,
          ])
            await expect(repair("inspect", {}, token)).rejects.toThrow();
          await expect(
            repair("inspect", { performerId: outsider.id }),
          ).rejects.toThrow();
          const step = async (kind: string, fields: object = {}) => {
            await repair(kind, fields);
            version++;
          };
          await expect(
            repair("inspect", { actual: "2000-01-01" }),
          ).rejects.toThrow();
          await expect(
            repair("inspect", { actual: "2999-01-01" }),
          ).rejects.toThrow();
          // PostgreSQL jsonb rejects a zero byte after the complaint update.
          await expect(
            repair("inspect", { remarks: "invalid\u0000json" }),
          ).rejects.toThrow();
          expect(
            (await db.complaint.findUniqueOrThrow({ where: { id } })).version,
          ).toBe(version);
          await step("inspect");
          await step("diagnose", {
            condition: "Used",
            fault: "Loose",
            cause: "Wear",
            findings: "Leak",
            recommendation: "Seal",
          });
          await step("start");
          await step("wait", part);
          await expect(repair("part", part)).rejects.toThrow();
          await step("resume");
          for (const token of [
            admin,
            local,
            team.token,
            a.token,
            outsider.token,
          ])
            await expect(repair("part", part, token)).rejects.toThrow();
          await expect(
            repair("part", { ...part, quantity: "0" }),
          ).rejects.toThrow();
          await step("part", part);
          const done = {
            work: "Sealed",
            result: "Done",
            remarks: "Test",
            usage: "recorded",
          };
          await step("work", { work: "Cleaned" });
          await expect(
            repair("complete", { ...done, usage: "none" }),
          ).rejects.toThrow();
          const results = await Promise.allSettled([
            repair("complete", done),
            repair("complete", done),
          ]);
          expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(
            1,
          );
          version++;
          const qc = {
            observations: "Test",
            checks: "Seal",
            result: "Checked",
          };
          await expect(repair("fail", qc)).rejects.toThrow();
          await step("fail", { ...qc, reason: "Leak" });
          await expect(repair("pass", qc)).rejects.toThrow();
          for (let i = 0; i < 2; i++) {
            await step("start");
            await step("complete", { ...done, usage: "none" });
            await expect(
              repair("ready", { remarks: "Test" }),
            ).rejects.toThrow();
            await step("pass", qc);
          }
          const dc = {
            kind: "dc",
            number: " " + key + " ",
            issued: date,
            verified: "yes",
            recipient: key,
            address: "Private site",
            phone: "9999999999",
            city: "Test",
            state: (row.complaint.original as { state: string }).state,
            postalCode: "123456",
            reason: "Return",
          };
          const ship = (fields: object, token = brc.token) =>
            recordShipping(token, { requestId, version, ...fields });
          await expect(ship(dc)).rejects.toThrow();
          await step("ready", { remarks: "Test" });
          await expect(repair("start")).rejects.toThrow();
          const history = await db.repairEvent.findMany({
            where: { jobId: job.id },
            orderBy: { version: "asc" },
          });
          expect(history.map((e) => e.kind)).toEqual([
            "inspect",
            "diagnose",
            "start",
            "wait",
            "resume",
            "part",
            "work",
            "complete",
            "fail",
            "start",
            "complete",
            "pass",
            "start",
            "complete",
            "pass",
            "ready",
          ]);
          expect(
            history.filter((e) => e.completionId).map((e) => e.completionId),
          ).toEqual(
            history.filter((e) => e.kind === "complete").map((e) => e.id),
          );
          expect(
            await db.auditEvent.count({
              where: { complaintId: id, action: { startsWith: "repair." } },
            }),
          ).toBe(history.length);
          expect(
            (await returns(local, { id: requestId })).rows[0].complaint.status,
          ).toBe("READY_DISPATCH");
          expect(
            (await returns(brc.token, { id: requestId }, true)).history,
          ).toHaveLength(history.length);
          expect(
            (await returns(admin, { id: requestId })).history,
          ).toHaveLength(history.length);
          expect(
            (await returns(team.token, { id: requestId })).history,
          ).toHaveLength(0);
          expect(
            (await returns(outsider.token, { id: requestId }, true)).rows,
          ).toHaveLength(0);
          for (const token of [
            admin,
            local,
            team.token,
            a.token,
            outsider.token,
          ])
            await expect(ship(dc, token)).rejects.toThrow();
          await expect(ship({ ...dc, address: "Different" })).rejects.toThrow();
          await ship(dc);
          version++;
          await expect(ship(dc)).rejects.toThrow();
          const registered = (await returns(local, { id: requestId }))
            .challans[0];
          expect(registered.number).toBe(key);
          expect(registered.destination).toMatchObject({
            address: "Private site",
            city: "Test",
          });
          const booking = {
            kind: "prepare",
            proposed: date,
            courier: "Test",
            tracking: "AB/12",
            packaging: "Sealed",
          };
          await expect(
            ship({ ...booking, url: "javascript:void(0)" }),
          ).rejects.toThrow();
          await ship(booking);
          version++;
          const prepared = await returns(
            brc.token,
            { id: requestId, stage: "prepared" },
            true,
          );
          expect(prepared.rows[0].complaint.status).toBe("READY_DISPATCH");
          expect(prepared.rows[0].complaint.details).toEqual(
            row.complaint.details,
          );
          const send = {
            kind: "dispatch",
            serial: key,
            actual: await actual(),
            confirmed: "yes",
          };
          await expect(ship({ ...send, serial: key + "X" })).rejects.toThrow();
          for (const token of [
            admin,
            local,
            team.token,
            a.token,
            outsider.token,
          ])
            await expect(ship(send, token)).rejects.toThrow();
          const planId = prepared.challans[0].plan!.id;
          await expect(
            db.$transaction(async (tx) => {
              await tx.dispatch.create({
                data: {
                  planId,
                  actorId: brc.id,
                  dispatchedAt: new Date(send.actual),
                  remarks: "Synthetic",
                },
              });
              throw Error("Rollback dispatch");
            }),
          ).rejects.toThrow("Rollback dispatch");
          expect(await db.dispatch.count({ where: { planId } })).toBe(0);
          const raceShip = await Promise.allSettled([ship(send), ship(send)]);
          if (
            raceShip[0].status === "rejected" &&
            raceShip[1].status === "rejected"
          )
            throw raceShip[0].reason;
          expect(raceShip.filter((x) => x.status === "fulfilled")).toHaveLength(
            1,
          );
          version++;
          await expect(ship(send)).rejects.toThrow();
          const sent = await returns(
            brc.token,
            { stage: "DISPATCHED", q: key },
            true,
          );
          expect(sent.rows[0].complaint.status).toBe("DISPATCHED");
          expect(sent.challans[0].plan?.dispatch?.actorId).toBe(brc.id);
          expect(
            (await returns(team.token, { id: requestId })).challans,
          ).toHaveLength(0);
          expect(
            await db.auditEvent.count({
              where: { complaintId: id, action: { startsWith: "shipping." } },
            }),
          ).toBe(3);
          const close = () => ({
            id,
            version,
            action: "close",
            reason: "Returned",
            remarks: "Checked",
          });
          await expect(review(local, close())).rejects.toThrow();
          const confirmation = {
            id: sent.challans[0].plan!.dispatch!.id,
            version,
            source: "Courier",
            delivered: date,
          };
          for (const token of [
            local,
            admin,
            a.token,
            team.token,
            outsider.token,
          ])
            await expect(deliver(token, confirmation)).rejects.toThrow();
          await expect(
            deliver(brc.token, { ...confirmation, delivered: "2000-01-01" }),
          ).rejects.toThrow();
          const attempt = () => deliver(brc.token, confirmation);
          const resultsDelivery = await Promise.allSettled([
            attempt(),
            attempt(),
          ]);
          if (
            resultsDelivery[0].status === "rejected" &&
            resultsDelivery[1].status === "rejected"
          )
            throw resultsDelivery[0].reason;
          expect(
            resultsDelivery.filter((x) => x.status === "fulfilled"),
          ).toHaveLength(1);
          version++;
          await expect(attempt()).rejects.toThrow();
          for (const token of [
            admin,
            a.token,
            team.token,
            brc.token,
            outsider.token,
          ])
            await expect(review(token, close())).rejects.toThrow();
          await review(local, close());
          version++;
          await expect(review(local, close())).rejects.toThrow();
          await expect(
            manageAssignment(local, {
              id,
              version,
              action: "assign",
              engineerId: a.id,
            }),
          ).rejects.toThrow();
          const reopen = () => ({ ...close(), action: "reopen" });
          await expect(
            review(local, { ...reopen(), reason: " " }),
          ).rejects.toThrow();
          await review(local, reopen());
          version++;
          expect(
            (await db.complaint.findUniqueOrThrow({ where: { id } })).status,
          ).toBe("DELIVERED");
          await review(local, close());
          version++;
          const closed = await db.complaint.findUniqueOrThrow({
            where: { id },
            include: { closures: true },
          });
          expect(closed.status).toBe("CLOSED");
          expect(closed.closures).toHaveLength(3);
          expect(
            (await complaints(local, { status: "CLOSED", q: key })).rows[0]
              .closures[0].band,
          ).toBe("Green");
          expect(
            (await returns(brc.token, { id: requestId }, true)).challans[0].plan
              ?.dispatch?.delivery?.source,
          ).toBe("Courier");
          expect((await queue(a.token, { q: key })).rows).toHaveLength(0);
          const repeatId = await saveComplaint(local, {
            ...input,
            requestId: crypto.randomUUID(),
            mode: "existing",
            previous: closed.reference,
            fromHistory: "yes",
            unitId: closed.unitId,
            customerId: closed.customerId,
            complaintDate: date,
          });
          const repeatRow = await db.complaint.findUniqueOrThrow({
            where: { id: repeatId },
            include: { assignments: true, requests: true, previous: true },
          });
          expect(repeatRow).toMatchObject({
            status: "NEW",
            assignments: [],
            requests: [],
            previous: { id, status: "CLOSED" },
          });
          expect(repeatRow.reference).not.toBe(closed.reference);
          expect(repeatRow.registeredAt.getTime()).toBeGreaterThan(
            closed.registeredAt.getTime(),
          );
          expect(
            await db.auditEvent.count({
              where: {
                complaintId: id,
                action: {
                  in: [
                    "delivery.confirm",
                    "complaint.close",
                    "complaint.reopen",
                  ],
                },
              },
            }),
          ).toBe(4);
        }
      } finally {
        for (const t of tokens) await logout(t);
      }
    });
  });
