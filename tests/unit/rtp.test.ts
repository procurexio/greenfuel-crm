import { rtpMailPolicy } from "@/features/notifications/schemas";
import { it, expect } from "vitest";
import { command } from "@/features/rtp/schemas";
import { canSchedule } from "@/features/field-visits/schemas";
it("requires referral justification, review confirmation and rejection notes", () => {
  const ctx = {
    id: crypto.randomUUID(),
    assignmentId: crypto.randomUUID(),
    version: 4,
  };
  const submit = {
    ...ctx,
    visitId: crypto.randomUUID(),
    action: "submit",
    reason: "Repair",
  };
  const decision = {
    ...ctx,
    requestId: crypto.randomUUID(),
    action: "approve",
    reviewed: "yes",
  };
  expect(command.safeParse(submit).success).toBe(true);
  expect(command.safeParse(decision).success).toBe(true);
  for (const input of [
    { ...submit, reason: " " },
    { ...decision, reviewed: "" },
    { ...decision, action: "reject", notes: " " },
    { ...decision, action: "receive" },
  ])
    expect(command.safeParse(input).success).toBe(false);
});
it("only rejection restores scheduling", () => {
  expect(canSchedule("RTP_PENDING")).toBe(false);
  expect(canSchedule("RTP_APPROVED")).toBe(false);
  expect(canSchedule("FOLLOW_UP")).toBe(true);
});
it("keeps all proposed RTP delivery routes disabled", () => {
  expect(Object.values(rtpMailPolicy).every((route) => !route.enabled)).toBe(
    true,
  );
});
