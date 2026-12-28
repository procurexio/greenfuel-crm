import { events, policy } from "../notifications/server/registry.ts";
// The registry of the bell and the emails is also the registry of push. Only the case notes, which
// have no email, are added here.
export const note = "note";
export const pushable = [
  ...events
    // Nobody is designated to receive a raised escalation yet, so it has no one to reach.
    .filter((e) => e.type !== "escalation.raise")
    .map((e) => e.type as string),
  note,
];
// Channels a person can silence on the phone one by one.
export type Channel = "assignments" | "urgent" | "updates";
const field = ["ENGINEER_ASSIGNED", "complaint.reopen", "rtp.reject"];
export function pushText(eventType: string, reference: string) {
  const event = policy(eventType);
  if (!event && eventType !== note) return null;
  const channel: Channel =
    event?.tone === "urgent"
      ? "urgent"
      : field.includes(eventType)
        ? "assignments"
        : "updates";
  // Shown on a locked screen. The complaint number only: no name, phone, address or serial number.
  return {
    title: event?.title ?? "New note",
    body:
      reference + ". " + (event?.copy ?? "Someone added a note to this case."),
    channel,
    urgent: channel !== "updates",
  };
}
