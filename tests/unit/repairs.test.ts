import { it, expect } from "vitest";
import { command, transitions } from "@/features/repairs/schemas";
it("only consumes positive quantities with at most four decimals", () => {
  const part = {
    requestId: crypto.randomUUID(),
    version: 1,
    actual: "2026-12-26",
    performerId: crypto.randomUUID(),
    kind: "part",
    part: "Seal",
    reason: "Wear",
  };
  for (const quantity of ["0", "-1", "1.00001", "NaN", ""])
    expect(command.safeParse({ ...part, quantity }).success).toBe(false);
  expect(command.safeParse({ ...part, quantity: "0.01" }).success).toBe(true);
});
it("blocks premature work, completion and readiness", () => {
  expect(transitions("RECEIVED", false)).toEqual({});
  expect(transitions("REPAIR", false).complete).toBeUndefined();
  expect(transitions("WAITING_PARTS", true).complete).toBeUndefined();
  expect(transitions("REWORK", false).pass).toBeUndefined();
  expect(transitions("QC_PENDING", false).ready).toBeUndefined();
  expect(transitions("QC_PASSED", false).ready).toBe("READY_DISPATCH");
  expect(transitions("REPAIR_REVIEW", false)).toEqual({});
});
