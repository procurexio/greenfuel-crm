import { expect, it } from "vitest";
import { describe as say, filters } from "@/features/activity/schemas";
import { publicStage } from "@/features/tracking/schemas";
import { everyStatus } from "@/features/journey/steps";
it("explains recorded actions in plain words", () => {
  for (const [action, text] of [
    ["complaint.assigned", "Assigned an engineer"],
    ["employee.grant.BRC", "Gave the role Repair Centre"],
    ["rating.2", "Customer gave 2 of 5 stars"],
    ["zone.edit", "Changed a zone"],
    ["report.export.pending", "Downloaded a report: pending"],
    ["mail.disable.customer.updates", "Switched off email: customer updates"],
    ["something.new_kind", "Something new kind"],
  ])
    expect(say(action)).toBe(text);
});
it("ignores filters it does not know", () => {
  expect(
    filters.parse({ area: "secrets", from: "yesterday", page: "-4" }),
  ).toEqual({ q: "", area: "", from: "", to: "", page: 1 });
});
it("gives the customer a sentence for every status, without internal words", () => {
  for (const status of [...everyStatus, "CLOSED"]) {
    const text = publicStage(status, "RESOLVED").join(" ");
    expect(/RTP|BRC|QC|GRN|_/.test(text)).toBe(false);
    expect(text.length > 10).toBe(true);
  }
});
