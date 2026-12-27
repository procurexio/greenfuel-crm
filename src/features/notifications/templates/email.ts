import type { assignmentMessage } from "../server/assignment.ts";
import type { Message } from "../../../lib/server/email/transport.ts";
import { policy, subject } from "../server/registry.ts";
export type Content =
  | NonNullable<Awaited<ReturnType<typeof assignmentMessage>>>
  | { type: string; reference: string; path: string };
export function escapeHtml(v: string) {
  return v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
function layout(
  title: string,
  copy: string,
  reference: string,
  link?: string,
): Message {
  const alert = /delay|overdue|failed|mismatch/i.test(title);
  const body = reference ? "Complaint " + reference + "\n\n" + copy : copy;
  return {
    subject: subject(title, reference || "Preview"),
    text: [
      "GreenFuel CRM",
      title,
      body,
      link && "View complaint in CRM: " + link,
      "Automated notification · Please do not reply.",
    ]
      .filter(Boolean)
      .join("\n\n"),
    html: `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#F3F5F4;padding:16px;font:16px/1.6 Arial,sans-serif;color:#192d25"><table role="presentation" width="100%" align="center" cellspacing="0" style="max-width:580px;margin:auto;background:white"><tr><td style="background:#123C2C;color:white;padding:20px;font-weight:bold">GreenFuel CRM</td></tr><tr><td style="padding:24px;overflow-wrap:anywhere"><h1 style="font-size:23px;color:${alert ? "#991b1b" : "#166534"}">${escapeHtml(title)}</h1><p>${escapeHtml(body).replaceAll("\n", "<br>")}</p>${link ? '<a style="display:inline-block;padding:12px 18px;color:white;background:#166534;border-radius:7px" href="' + escapeHtml(link) + '">View complaint in CRM</a>' : ""}</td></tr><tr><td style="padding:18px;background:#e5f2ea;font-size:13px">Automated notification · Please do not reply.</td></tr></table></body></html>`,
  };
}
export function acknowledgment(kind: "Customer" | "Dealer", reference: string) {
  return layout(
    kind + " acknowledgment",
    "Your service request has been registered. Keep this reference for follow-up.",
    reference,
  );
}
export function renderEmail(
  kind: "test" | "assignment" | "event",
  origin: string,
  data?: Content,
): Message {
  if (!data)
    return layout(
      "Email test",
      "This is a delivery check.",
      "",
      new URL("/login", origin).href,
    );
  const event = policy("type" in data ? data.type : "ENGINEER_ASSIGNED");
  if (!event || kind === "test") throw Error("Invalid event");
  const path = "path" in data ? data.path : "/my-complaints?id=" + data.id;
  const link = new URL("/login", origin);
  link.searchParams.set("next", path);
  return layout(event.title, event.copy, data.reference, link.href);
}
