import { it, expect } from "vitest";
import { ageBand, bands, range, day, thresholds } from "@/features/sla/clock";
import { stage, teams } from "@/features/sla/stage";
import { labels } from "@/features/field-visits/schemas";
it("aligns database cutoffs and badges down to the millisecond", () => {
  const now = 20 * day;
  for (const [days, key] of [
    "Green",
    "Green",
    "Green",
    "Yellow",
    "Yellow",
    "Yellow",
    "Red",
    "Red",
    "Critical Red",
  ].entries()) {
    for (const extra of [0, day - 1]) {
      const at = new Date(now - days * day - extra);
      expect(ageBand(at, now)).toEqual({ days, band: key });
      expect(
        bands.filter((b) => {
          const { gt, lte } = range(b, now);
          return (!gt || at > gt) && (!lte || at <= lte);
        }),
      ).toEqual([key]);
    }
  }
  expect(bands.map((b) => thresholds[b].label)).toEqual([
    "Within SLA",
    "Approaching Overdue",
    "Overdue",
    "Critical Delay",
  ]);
  expect(Object.values(teams).flat().sort()).toEqual(
    Object.keys(labels)
      .filter((k) => k !== "CLOSED")
      .sort(),
  );
});
it("measures a contiguous stage independently of registration, reassignment and reopening", () => {
  const registeredAt = new Date(0),
    now = 10 * day;
  const current = {
    status: "ASSIGNED",
    registeredAt,
    history: [9, 7].map((d) => ({
      status: "ASSIGNED",
      occurredAt: new Date(d * day),
    })),
    requests: [],
    events: [],
    customerId: null,
    unitId: null,
  };
  expect(stage(current, now).days).toBe(3);
  const history = ["DELIVERED", "CLOSED", "DELIVERED"].map((status, i) => ({
    status,
    occurredAt: new Date((9 - i) * day),
  }));
  expect(stage({ ...current, status: "DELIVERED", history }, now).days).toBe(1);
  expect(ageBand(registeredAt, now).days).toBe(10);
  expect(ageBand(new Date(now), now).days).toBe(0);
});

import { slaMailPolicy } from "@/features/sla/mail-policy";
it("keeps every proposed escalation event disabled", () => {
  expect(Object.values(slaMailPolicy).every((event) => !event.enabled)).toBe(
    true,
  );
  expect(slaMailPolicy.SLA_REMINDER.interval).toBeNull();
});
