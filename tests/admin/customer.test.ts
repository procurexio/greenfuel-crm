import { it, vi, expect } from "vitest";
import { randomBytes } from "node:crypto";
import { adminFixture } from "./fixture";
import { setup, toRepair } from "./scenario";
import { activity } from "@/features/activity/service";
import { alerts } from "@/features/alerts/service";
import { calendar, monday, shift } from "@/features/calendar/service";
import { complaints } from "@/features/complaints/repository";
import { paper } from "@/features/print/service";
import { sendCustomerMail } from "@/features/tracking/messages";
import {
  rate,
  rateable,
  sendTracking,
  track,
} from "@/features/tracking/service";
import { publicPath } from "@/features/tracking/token";
import type { Message } from "@/lib/server/email/transport";
import { plantDay } from "@/lib/time";
vi.mock("server-only", () => ({}));
const origin = "https://crm.example.invalid";
it("keeps the customer informed without showing private details", async () => {
  vi.stubEnv("DEALER_QR_KEY", randomBytes(32).toString("hex"));
  try {
    await adminFixture(async (admin, local) => {
      const t = await setup(admin, local);
      const email = t.tag.toLowerCase() + "@example.invalid";
      const id = await t.intake({
        mode: "register",
        serial: t.tag + "-1",
        modelId: t.modelId,
        email,
      });
      const token = publicPath("track", await t.row(id))!.slice(7);
      const rating = publicPath("rate", await t.row(id))!.slice(6);
      const messages = () =>
        t.db.customerMessage.findMany({
          where: { complaintId: id },
          orderBy: { createdAt: "asc" },
        });
      const sent: { to: string; message: Message }[] = [];
      const send = (only?: string | null) =>
        sendCustomerMail(
          t.db,
          async (to, _id, message) => sent.push({ to, message }),
          { origin, complaintId: id, only },
        );

      // The link shows the stage and nothing personal.
      const first = await track(token);
      expect(first).toMatchObject({
        title: "We have received your complaint",
      });
      // The shared link reads and nothing else. Neither link works in place of the other.
      expect(await track(rating)).toBeNull();
      expect(await rateable(token)).toBeNull();
      expect(JSON.stringify(first)).not.toContain("9999999999");
      expect(JSON.stringify(first)).not.toContain("Synthetic road");
      expect(JSON.stringify(first)).not.toContain(t.tag + "-1");
      const other = token.slice(0, -1) + (token.endsWith("A") ? "B" : "A");
      for (const bad of ["", "x", other, token.split(".")[0]])
        expect(await track(bad)).toBeNull();

      // Outside production nobody but the approved address receives anything.
      await send(null);
      expect(sent).toEqual([]);
      expect((await messages())[0]).toMatchObject({
        kind: "registered",
        address: email,
        status: "SKIPPED",
        lastError: "TEST_MODE",
      });

      await t.assign(id);
      await t.visit(id, { ...t.fixed, observedSerial: t.tag + "-1" });
      // The visit is over, so its announcement is out of date.
      await send();
      expect((await messages()).map((m) => [m.kind, m.status])).toEqual([
        ["registered", "SKIPPED"],
        ["visit", "SKIPPED"],
      ]);
      await expect(rate({ token: rating, score: 5 })).rejects.toThrow(
        "completed",
      );
      await t.close(id);
      await send();
      await send();
      expect(sent).toHaveLength(1);
      expect(sent[0].to).toBe(email);
      expect(sent[0].message.text).toContain(origin + "/rate/" + rating);
      await expect(rate({ token, score: 5 })).rejects.toThrow("no longer");

      // One rating per complaint. A poor one tells the Plant Admin.
      await expect(rate({ token: rating, score: 9 })).rejects.toThrow();
      await expect(rate({ token: other, score: 1 })).rejects.toThrow();
      const answers = await Promise.allSettled([
        rate({ token: rating, score: 1, comment: "Late" }),
        rate({ token: rating, score: 5 }),
      ]);
      expect(answers.filter((a) => a.status === "fulfilled")).toHaveLength(1);
      await expect(rate({ token: rating, score: 2 })).rejects.toThrow(
        "already",
      );
      expect(await rateable(rating)).toMatchObject({ open: false });
      const seen = (await complaints(local, { id })).customer!;
      expect([1, 5]).toContain(seen.rating!.score);
      if (seen.rating!.score === 1)
        expect((await alerts(local)).items.map((a) => a.title)).toContain(
          "Unhappy customer",
        );

      // Only the plant sends the link, and only with an address on the case.
      await expect(sendTracking(t.engineer.token, id)).rejects.toThrow();
      await expect(sendTracking(admin, id)).rejects.toThrow();
      await expect(sendTracking(local, id)).rejects.toThrow("switched off");
      expect((await messages()).at(-1)).toMatchObject({
        kind: "link",
        status: "PENDING",
      });
      const quiet = await t.intake({
        mode: "register",
        serial: t.tag + "-3",
        modelId: t.modelId,
      });
      await expect(sendTracking(local, quiet)).rejects.toThrow("no email");

      // Links stop some time after the case is finished.
      const clock = Date.now;
      Date.now = () => clock() + 61 * 86_400_000;
      try {
        expect(await track(token)).toBeNull();
        expect(await rateable(rating)).toBeNull();
      } finally {
        Date.now = clock;
      }
    });
  } finally {
    vi.unstubAllEnvs();
  }
});
it("prints papers, plans visits and shows who changed what", async () => {
  await adminFixture(async (admin, local) => {
    const t = await setup(admin, local);
    const serial = t.tag + "-1";
    const id = await t.intake({
      mode: "register",
      serial,
      modelId: t.modelId,
    });
    await expect(paper(t.engineer.token, "job", id)).rejects.toThrow();
    await t.assign(id);
    const today = plantDay(new Date());
    const c = await t.row(id);
    const { saveVisit } = await import("@/features/field-visits/service");
    await saveVisit(t.engineer.token, {
      id,
      assignmentId: c.assignments[0].id,
      version: c.version,
      kind: "schedule",
      plannedDate: today,
      plannedTime: "11:00",
    });

    // The engineer sees the visit, the plant sees it among all engineers, others see nothing.
    const own = await calendar(t.engineer.token, {});
    expect(own.oversees).toBe(false);
    expect(own.entries).toMatchObject([
      { date: today, time: "11:00", state: "booked", customer: t.tag },
    ]);
    // The retained test plant has engineers from earlier runs, so look for the right page.
    const week = { week: today, plantId: t.plantId };
    let all = await calendar(local, week);
    while (all.more && !all.engineers.some((e) => e.id === t.engineer.id))
      all = await calendar(local, { ...week, page: all.page + 1 });
    expect(all.engineers.map((e) => e.id)).toContain(t.engineer.id);
    expect(
      all.entries.filter((e) => e.engineerId === t.engineer.id),
    ).toHaveLength(1);
    expect(all.days[0]).toBe(monday(today));
    expect((await calendar(local, { week: all.next })).days[0]).toBe(
      shift(all.days[0], 7),
    );
    for (const token of [t.team.token, t.brc.token])
      await expect(calendar(token, {})).rejects.toThrow("Access denied");
    await expect(
      calendar(local, { plantId: crypto.randomUUID() }),
    ).rejects.toThrow("Access denied");

    // Papers follow the access to the case.
    expect((await paper(t.engineer.token, "job", id)).contact).toBe(true);
    await expect(paper(t.engineer.token, "grn", id)).rejects.toThrow();
    await expect(paper(local, "grn", id)).rejects.toThrow();
    await expect(paper(t.brc.token, "job", id)).rejects.toThrow();

    const second = await t.intake({
      mode: "register",
      serial: t.tag + "-2",
      modelId: t.modelId,
    });
    await t.assign(second);
    const job = await toRepair(t, second, t.tag + "-2");
    await expect(paper(t.brc.token, "job", second)).rejects.toThrow();
    await job.handover();
    expect((await paper(t.team.token, "grn", second)).c.id).toBe(second);
    expect((await paper(t.brc.token, "job", second)).contact).toBe(false);
    await expect(paper(t.engineer.token, "grn", second)).rejects.toThrow();
    await expect(paper(local, "challan", second)).rejects.toThrow();

    // The log is complete for IT and limited to the plant for its administrator.
    const reference = (await t.row(id)).reference;
    const log = await activity(admin, { q: reference });
    expect(log.global).toBe(true);
    expect(log.rows.map((r) => r.action)).toEqual([
      "visit.schedule",
      "complaint.assigned",
      "complaint.create",
    ]);
    expect((await activity(local, { q: reference })).rows).toHaveLength(3);
    expect((await activity(local, { area: "setup" })).global).toBe(false);
    expect(
      (await activity(admin, { q: reference, to: "2020-01-01" })).rows,
    ).toEqual([]);
    const page = await activity(admin, { area: "cases", page: "1" });
    expect(page.rows.length <= 30).toBe(true);
    for (const token of [t.engineer.token, t.team.token, t.brc.token])
      await expect(activity(token, {})).rejects.toThrow("Access denied");
  });
});
