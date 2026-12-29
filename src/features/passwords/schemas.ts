import { z } from "zod";
import { employeeSchema } from "../auth/schemas.ts";
export const choice = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  password: employeeSchema.shape.password,
  repeat: z.string().max(256),
});
export type LinkResult =
  | { error: string }
  | { sentTo: string; hours: number }
  | { path: string; hours: number; reason?: string };
// What became of a password email. Everything except "sent" has a sentence for the administrator.
export type MailOutcome =
  "sent" | "none" | "off" | "wrong" | "login" | "failed";
export const mailReasons: Record<Exclude<MailOutcome, "sent">, string> = {
  none: "This employee has no email address.",
  off: "No email was sent, because email is switched off in this CRM.",
  wrong:
    "No email was sent, because the mail settings of this CRM are incomplete.",
  login: "No email was sent. The mail server refused the CRM's mail login.",
  failed:
    "No email was sent. The mail server could not be reached or refused the message.",
};
export const mailAudit = "employee.password.mail.";
export const hours = { invite: 72, reset: 24, self: 1 } as const;
export const span = (h: number) =>
  h === 1 ? "1 hour" : h < 48 ? h + " hours" : h / 24 + " days";
// Where an invitation stands, for the list and the record of an employee.
export function invitation(
  links: {
    purpose: string;
    usedAt: Date | null;
    voidedAt: Date | null;
    expiresAt: Date;
  }[],
): "open" | "expired" | "done" {
  if (!awaitingFirstPassword(links)) return "done";
  return links.some((l) => !l.voidedAt && l.expiresAt > new Date())
    ? "open"
    : "expired";
}
// Invited, and no link was ever used.
export const awaitingFirstPassword = (
  links: { purpose: string; usedAt: Date | null }[],
) => links.some((l) => l.purpose === "invite") && links.every((l) => !l.usedAt);
