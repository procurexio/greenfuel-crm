import { it, expect } from "vitest";
import { courier, latestPass } from "@/features/dispatch/schemas";
it("requires the latest completion and pass immediately before readiness", () => {
  const events = ["ready", "pass", "complete"].map((kind) => ({
    kind,
    id: kind,
    completionId: kind === "pass" ? "complete" : null,
  }));
  expect(latestPass(events)).toBe(true);
  for (const kind of ["start", "fail", "review", "part"])
    expect(latestPass([{ ...events[0], kind }, ...events])).toBe(false);
  expect(
    latestPass([events[0], { ...events[1], kind: "fail" }, events[2]]),
  ).toBe(false);
  expect(
    latestPass([events[0], events[1], { ...events[2], id: "later" }]),
  ).toBe(false);
});
it("accepts varied AWBs and rejects blank tracking and unsafe URLs", () => {
  const data = { courier: "Test", tracking: "AB-01 / 05" };
  expect(courier.safeParse(data).success).toBe(true);
  for (const extra of [
    { tracking: " " },
    { url: "file:///x" },
    { url: "https://user@example.org" },
  ])
    expect(courier.safeParse({ ...data, ...extra }).success).toBe(false);
});
