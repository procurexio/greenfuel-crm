import { it, expect } from "vitest";
import {
  visitCommand,
  verification,
  canSchedule,
} from "@/features/field-visits/schemas";
const base = {
  id: crypto.randomUUID(),
  assignmentId: crypto.randomUUID(),
  version: 2,
};
const report = {
  ...base,
  kind: "report",
  actualDate: "2026-12-22",
  available: "yes",
  inspected: "yes",
  condition: "Used",
  problem: "Test",
  findings: "Loose",
  outcome: "RESOLVED_SITE",
  repair: "Adjusted",
  resolution: "Passed",
  remarks: "Label damaged",
};
it("requires unavailable-customer notes without requiring inspection", () => {
  const absent = {
    ...base,
    kind: "report",
    actualDate: "2026-12-22",
    available: "no",
    inspected: "no",
    outcome: "CUSTOMER_UNAVAILABLE",
  };
  expect(visitCommand.safeParse(absent).success).toBe(false);
  expect(
    visitCommand.safeParse({ ...absent, remarks: "No answer" }).success,
  ).toBe(true);
  expect(
    visitCommand.safeParse({
      ...absent,
      remarks: "No answer",
      observedSerial: "1",
    }).success,
  ).toBe(false);
});
it("validates schedule revisions and report exceptions", () => {
  const schedule = {
    ...base,
    kind: "reschedule",
    plannedDate: "2026-12-22",
    plannedTime: "13:20",
  };
  expect(visitCommand.safeParse(schedule).success).toBe(false);
  expect(
    visitCommand.safeParse({ ...schedule, reason: "Requested" }).success,
  ).toBe(true);
  expect(visitCommand.safeParse(report).success).toBe(true);
  for (const patch of [
    { remarks: "" },
    { repair: "" },
    { resolution: "" },
    { findings: "" },
    { outcome: "FOLLOW_UP", reason: "Test", followUp: report.actualDate },
    { outcome: "RTP_RECOMMENDED" },
    { outcome: "CLOSED" },
  ])
    expect(visitCommand.safeParse({ ...report, ...patch }).success).toBe(false);
  expect(
    visitCommand.safeParse({
      ...report,
      outcome: "RTP_RECOMMENDED",
      reason: "Bench diagnosis",
    }).success,
  ).toBe(true);
  expect(canSchedule("RESOLVED_SITE")).toBe(false);
  expect(canSchedule("CUSTOMER_UNAVAILABLE")).toBe(true);
});
it("compares exact serial identity and preserves uncertainty", () => {
  expect(verification(" 00A ", "00A", "00A")).toBe("Matched");
  expect(verification("00a", "00A", "00A")).toBe("Mismatch");
  expect(verification("00A", "00A", null)).toBe("Reported match");
  expect(verification("00A", null, null)).toBe("Previously unknown");
  expect(verification(null, null, null)).toBe("Unavailable");
});
