import type { assignmentMessage } from "../server/assignment.ts";
import type { Message } from "../../../lib/server/email/transport.ts";
export function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
export function renderEmail(
  kind: "test" | "assignment",
  origin: string,
  data?: NonNullable<Awaited<ReturnType<typeof assignmentMessage>>>,
): Message {
  const test = kind === "test";
  const subject = test ? "GreenFuel CRM email test" : "New field assignment";
  const copy = data
    ? [
        "Complaint " + data.reference,
        "Product: " + data.model,
        data.serial && "Serial ending: " + data.serial,
        "Issue: " + data.issue,
        "Service area: " + data.location,
        "Engineer: " + data.engineer,
        "Assigned by: " + data.admin,
        "Assigned at: " + data.date,
      ]
        .filter(Boolean)
        .join("\n")
    : test
      ? "This is a delivery check. No customer information is included."
      : "You have a new assignment. Sign in to review it.";
  const link = new URL(data ? "/my-complaints?id=" + data.id : "/login", origin)
    .href;
  return {
    subject,
    text: "GreenFuel CRM\n\n" + copy + "\n\nSign in: " + link,
    html: `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="background:#f5f7f5;padding:16px;font:16px/1.6 Arial,sans-serif;color:#18251e"><main style="max-width:560px;margin:auto;background:white;padding:24px"><strong style="color:#166534">GreenFuel CRM</strong><h1 style="font-size:24px;color:#123c2c">${escapeHtml(subject)}</h1><p>${escapeHtml(copy).replaceAll("\n", "<br>")}</p><a style="display:inline-block;background:#166534;color:white;padding:12px 20px;border-radius:8px" href="${escapeHtml(link)}">Sign in to GreenFuel CRM</a></main></body></html>`,
  };
}
