import { it, expect } from "vitest";
import {
  everyStatus,
  nextStep,
  phases,
  type Facts,
} from "@/features/journey/steps";
import { assignedStates } from "@/features/field-visits/schemas";
import {
  openObservations,
  verified,
  cancellable,
} from "@/features/complaints/identity";
import { clearance } from "@/features/dispatch/schemas";
import { dateLabel, plantDay, plantInstant, stamp } from "@/lib/time";
const facts: Facts = {
  status: "NEW",
  portal: false,
  customer: true,
  unit: true,
  verified: true,
  reported: true,
  observed: null,
  grn: false,
  dc: false,
  plan: false,
};
const step = (change: Partial<Facts>) => nextStep({ ...facts, ...change });
it("gives every open stage one owner and one action", () => {
  const open = ["NEW", ...assignedStates].filter((s) => s !== "CLOSED");
  expect([...new Set(open)].sort()).toEqual([...new Set(everyStatus)].sort());
  for (const status of open)
    for (const unit of [true, false])
      for (const grn of [true, false]) {
        const next = step({ status, unit, verified: unit, grn });
        expect(next?.owner).toBeTruthy();
        expect(next?.button).toBeTruthy();
      }
  expect(step({ status: "CLOSED" })).toBeNull();
});
it("routes the exceptions to the person who can solve them", () => {
  expect(step({ portal: true, customer: false })?.key).toBe("customer");
  expect(step({ portal: true, unit: false, reported: false })?.key).toBe(
    "product",
  );
  expect(
    step({ status: "FOLLOW_UP", portal: true, unit: false, observed: "A1" })
      ?.owner,
  ).toBe("Admin");
  expect(step({ status: "FOLLOW_UP" })?.owner).toBe("Engineer");
  expect(step({ status: "RESOLVED_SITE", unit: false })?.key).toBe("identify");
  expect(step({ status: "RESOLVED_SITE", verified: false })?.key).toBe(
    "serial",
  );
  expect(step({ status: "RECEIVED", grn: true, verified: false })?.owner).toBe(
    "Admin",
  );
  expect(step({ status: "RECEIVED", grn: true })?.key).toBe("handover");
  expect(step({ status: "READY_DISPATCH", dc: true })?.key).toBe("prepare");
});
it("settles serial observations by match, later reading or decision", () => {
  const seen = (
    version: number,
    verification: string,
    serial: string | null,
  ) => ({ version, verification, serial });
  expect(verified("A1", [seen(4, "Previously unknown", "A1")], [])).toBe(true);
  expect(verified(null, [seen(4, "Previously unknown", "A1")], [])).toBe(false);
  expect(verified("A1", [seen(4, "Unavailable", null)], [])).toBe(false);
  expect(
    verified(
      "A1",
      [seen(4, "Unavailable", null), seen(6, "Matched", "A1")],
      [],
    ),
  ).toBe(true);
  // A real mismatch stays open until somebody decides, even after a later match.
  const mismatch = [seen(4, "Mismatch", "a1"), seen(6, "Matched", "A1")];
  expect(openObservations("A1", mismatch, [])).toHaveLength(1);
  expect(
    verified("A1", mismatch, [{ kind: "serial.confirm", version: 7 }]),
  ).toBe(true);
  expect(
    verified(
      "A1",
      [seen(9, "Mismatch", "B2")],
      [{ kind: "serial.confirm", version: 7 }],
    ),
  ).toBe(false);
});
it("clears dispatch only after quality control or a return decision", () => {
  const event = (kind: string, completionId: string | null = null) => ({
    kind,
    id: kind,
    completionId,
    actual: new Date(0),
  });
  expect(
    clearance(
      [event("ready"), event("pass", "complete"), event("complete")],
      [],
    )?.qcId,
  ).toBe("pass");
  expect(clearance([event("review")], [])).toBeNull();
  expect(
    clearance([event("review")], [{ kind: "review.return" }]),
  ).toMatchObject({ qcId: null });
  expect(
    clearance(
      [event("review")],
      [{ kind: "review.return" }, { kind: "review.repair" }],
    ),
  ).toBeNull();
});
it("shows the short route for site repairs and the full route for plant repairs", () => {
  expect(phases("VISIT_SCHEDULED", false)).toHaveLength(4);
  expect(phases("REPAIR", true).find((p) => p.state === "current")?.title).toBe(
    "Repair",
  );
  expect(phases("CLOSED", false, "CANCELLED").at(-1)?.title).toBe("Cancelled");
  expect(cancellable.includes("RECEIVED")).toBe(false);
});
it("uses India time whatever the server timezone", () => {
  const late = new Date("2026-12-28T18:45:00Z");
  expect(plantDay(late)).toBe("2026-12-29");
  expect(plantInstant("2026-12-29T00:15").getTime()).toBe(late.getTime());
  expect(stamp(late)).toBe("29 Dec 2026, 12:15 am");
  expect(dateLabel("2026-01-05")).toBe("5 Jan 2026");
});
