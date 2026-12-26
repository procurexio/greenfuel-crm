import { expect, it } from "vitest";
import { ageBand, intake } from "@/features/complaints/schemas";
it("uses completed days at SLA boundaries", () => {
  expect(
    [0, 2, 3, 5, 6, 7, 8].map((d) => ageBand(new Date(0), d * 86400000).band),
  ).toEqual([
    "Green",
    "Green",
    "Yellow",
    "Yellow",
    "Red",
    "Red",
    "Critical Red",
  ]);
});
it("requires valid identity for registration but allows pending reports", () => {
  const c = {
    requestId: crypto.randomUUID(),
    plantId: crypto.randomUUID(),
    stateId: crypto.randomUUID(),
    customerId: crypto.randomUUID(),
    source: "Email",
    complaintDate: "2026-12-26",
    reportedModel: "Unlisted",
    mode: "pending",
  };
  expect(intake.safeParse(c).success).toBe(true);
  for (const fields of [
    { mode: "existing" },
    { mode: "register", modelId: crypto.randomUUID(), serial: "  " },
    { source: "Dealer" },
    { reportedModel: " " },
  ])
    expect(intake.safeParse({ ...c, ...fields }).success).toBe(false);
});
