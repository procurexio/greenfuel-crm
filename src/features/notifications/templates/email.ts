import type { assignmentMessage } from "../server/assignment.ts";
import type { Message } from "../../../lib/server/email/transport.ts";
import { policy, subject } from "../server/registry.ts";
import { span } from "../../passwords/schemas.ts";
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
type Tone = "action" | "info" | "urgent";
const tones: Record<Tone, { label: string; ink: string; fill: string }> = {
  action: { label: "Action needed", ink: "#166534", fill: "#E8F3EC" },
  info: { label: "For your information", ink: "#33463D", fill: "#EEF2EF" },
  urgent: { label: "Urgent", ink: "#991B1B", fill: "#FDE8E8" },
};
type Section = {
  title: string;
  subject: string;
  tone?: Tone;
  greeting?: string;
  copy: string;
  // Short facts under the text, such as the complaint number.
  facts?: [string, string][];
  todo?: string;
  button?: { label: string; link: string };
  // One closing line about this message, for example how long a link works.
  note?: string;
  reason: string;
};
// Tables and inline styles only. Mail programs drop style sheets and often block images.
function layout(m: Section): Message {
  const tone = tones[m.tone ?? "info"];
  const safe = (v: string) => escapeHtml(v).replaceAll("\n", "<br>");
  const facts = m.facts?.filter(([, v]) => v) ?? [];
  const row = (html: string, style = "") =>
    `<tr><td style="padding:0 32px 18px;${style}">${html}</td></tr>`;
  return {
    subject: m.subject,
    text: [
      "GreenFuel CRM",
      m.title,
      m.greeting,
      m.copy,
      facts.map(([k, v]) => k + ": " + v).join("\n"),
      m.todo && "What to do: " + m.todo,
      m.button && m.button.label + ": " + m.button.link,
      m.note,
      m.reason + " This is an automatic message. Please do not reply.",
    ]
      .filter(Boolean)
      .join("\n\n"),
    html: [
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(m.title)}</title></head>`,
      `<body style="margin:0;padding:0;background:#EEF2EF;font-family:'Segoe UI',Arial,sans-serif;font-size:16px;line-height:1.55;color:#16241D">`,
      `<div style="display:none;max-height:0;overflow:hidden">${safe(m.copy)}</div>`,
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#EEF2EF"><tr><td align="center" style="padding:24px 12px">`,
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#FFFFFF" style="max-width:600px;background:#FFFFFF;border:1px solid #DBE5DF;border-radius:12px;overflow:hidden;text-align:left">`,
      `<tr><td bgcolor="#123C2C" style="padding:20px 32px;background:#123C2C;border-bottom:4px solid #BEF08D;color:#FFFFFF;font-size:18px;font-weight:600">GreenFuel CRM<span style="display:block;color:#CFE3D7;font-size:13px;font-weight:400">Customer Service Management</span></td></tr>`,
      `<tr><td style="padding:28px 32px 10px"><span style="display:inline-block;padding:4px 10px;border-radius:6px;background:${tone.fill};color:${tone.ink};font-size:13px;font-weight:600">${tone.label}</span></td></tr>`,
      row(
        `<h1 style="margin:0;font-size:24px;line-height:1.3;font-weight:600;color:#16241D">${safe(m.title)}</h1>`,
      ),
      m.greeting && row(safe(m.greeting), "padding-bottom:8px;"),
      row(safe(m.copy)),
      facts.length &&
        row(
          `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #DBE5DF;border-radius:8px">${facts
            .map(
              ([k, v]) =>
                `<tr><td style="padding:10px 16px;color:#4F635A;font-size:14px;white-space:nowrap;vertical-align:top" width="35%">${safe(k)}</td><td style="padding:10px 16px;font-weight:600;overflow-wrap:anywhere;word-break:break-word">${safe(v)}</td></tr>`,
            )
            .join("")}</table>`,
        ),
      m.todo &&
        row(
          `<strong style="display:block;font-weight:600">What to do</strong>${safe(m.todo)}`,
        ),
      m.button &&
        row(
          `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#166534" style="border-radius:8px;background:#166534"><a href="${escapeHtml(m.button.link)}" style="display:inline-block;padding:13px 24px;color:#FFFFFF;font-weight:600;text-decoration:none">${safe(m.button.label)}</a></td></tr></table>`,
          "padding-top:6px;",
        ),
      m.note && row(safe(m.note), "font-size:14px;color:#4F635A;"),
      m.button &&
        row(
          `If the button does not work, copy this address into your browser:<br><span style="color:#166534;word-break:break-all">${escapeHtml(m.button.link)}</span>`,
          "font-size:13px;color:#4F635A;",
        ),
      `<tr><td style="padding:18px 32px;border-top:1px solid #DBE5DF;background:#F6F8F6;font-size:13px;color:#4F635A">${safe(m.reason)}<br>This is an automatic message. Please do not reply.</td></tr>`,
      `</table></td></tr></table></body></html>`,
    ]
      .filter(Boolean)
      .join(""),
  };
}
const moments: Record<
  string,
  { title: string; subject: string; copy: string; button: string }
> = {
  registered: {
    title: "We have received your complaint",
    subject: "Complaint received",
    copy: "Thank you for contacting GreenFuel. Our service team will review your complaint and arrange the next step.",
    button: "Follow your complaint",
  },
  link: {
    title: "Follow your complaint",
    subject: "Your complaint status",
    copy: "Use this link at any time to see where your complaint stands. You do not need an account.",
    button: "See the status",
  },
  visit: {
    title: "Your engineer visit is booked",
    subject: "Engineer visit booked",
    copy: "Our engineer will visit you on the date below. Please keep the product and its papers ready.",
    button: "See the status",
  },
  repair: {
    title: "Your product will be repaired at our plant",
    subject: "Repair at our plant",
    copy: "Our engineer recommends a repair at our plant. Our team will contact you about the collection or drop-off.",
    button: "See the status",
  },
  dispatched: {
    title: "Your product is on its way",
    subject: "Your product is on its way",
    copy: "Your product has left our plant with the courier.",
    button: "Follow the delivery",
  },
  closed: {
    title: "Your complaint is completed",
    subject: "How did we do?",
    copy: "We have finished working on your complaint. Please take a moment to rate our service. It helps us improve.",
    button: "Rate our service",
  },
};
export function customerMail(m: {
  kind: string;
  dealer: boolean;
  reference: string;
  product: string;
  visit?: string;
  courier?: string;
  tracking?: string;
  expected?: string;
  link: string;
}): Message {
  const text = moments[m.kind];
  return layout({
    title: text.title,
    subject: "GreenFuel: " + text.subject + " (" + m.reference + ")",
    copy: text.copy,
    facts: [
      ["Complaint number", m.reference],
      ["Product", m.product],
      ["Visit", (m.kind === "visit" && m.visit) || ""],
      ["Courier", (m.kind === "dispatched" && m.courier) || ""],
      ["Tracking number", (m.kind === "dispatched" && m.tracking) || ""],
      ["Expected", (m.kind === "dispatched" && m.expected) || ""],
    ],
    button: { label: text.button, link: m.link },
    note: "Anyone with this link can see the status, so share it only with people you trust.",
    reason: m.dealer
      ? "You received this because the complaint was registered through you as a GreenFuel dealer."
      : "You received this because a complaint was registered with your email address.",
  });
}
export function passwordMail(m: {
  name: string;
  loginKey: string;
  purpose: "invite" | "reset";
  hours: number;
  link: string;
}): Message {
  const invite = m.purpose === "invite";
  const life = "This link works once and expires in " + span(m.hours) + ".";
  return layout({
    title: invite ? "Welcome to GreenFuel CRM" : "Choose a new password",
    subject: invite
      ? "Your GreenFuel CRM account is ready"
      : "Reset your GreenFuel CRM password",
    tone: "action",
    greeting: "Hello " + m.name + ",",
    copy: invite
      ? "Your account is ready. Three short steps and you can start working."
      : "We received a request to reset your password. Use the button to choose a new one.",
    facts: [["Your login ID", m.loginKey]],
    todo: invite
      ? "1. Create your password with the button below.\n2. Install the app on your phone if the next page offers it.\n3. Sign in with your login ID or this email address."
      : undefined,
    button: {
      label: invite ? "Create your password" : "Choose a new password",
      link: m.link,
    },
    note: invite
      ? life + " Do not forward this message."
      : life +
        " If you did not ask for this, ignore this message. Your current password keeps working.",
    reason: invite
      ? "You received this because an administrator added you to GreenFuel CRM."
      : "You received this because a password reset was requested for your account.",
  });
}
export function appMail(m: {
  name: string;
  loginKey: string;
  role: string;
  link: string;
  days: number;
  web: string;
  android?: string;
  ios?: string;
}): Message {
  return layout({
    title: "GreenFuel CRM on your phone",
    subject: "Get the GreenFuel CRM app",
    tone: "action",
    greeting: "Hello " + m.name + ",",
    copy: "You can now use GreenFuel CRM as an app on your phone. Open this message on that phone, or scan the code that the page shows on a computer.",
    facts: [
      ["Your role", m.role],
      ["Your login ID", m.loginKey],
      ["Android version", m.android ?? ""],
      ["iPhone version", m.ios ?? ""],
      ["On a computer", m.web],
    ],
    todo: "1. Open the page with the button below.\n2. Follow the steps for Android or iPhone.\n3. Sign in with the same login ID and password as on the web. No password yet? Use the link in your invitation first.",
    button: { label: "Get the app", link: m.link },
    note:
      "This link is personal and works for " +
      m.days +
      " days. Do not forward it. If something does not work, ask your administrator.",
    reason:
      "You received this because an administrator invited you to the app.",
  });
}
export function codeMail(m: {
  name: string;
  code: string;
  minutes: number;
}): Message {
  return layout({
    title: "Your sign-in code",
    subject: "GreenFuel CRM sign-in code",
    tone: "action",
    greeting: "Hello " + m.name + ",",
    copy: "Someone entered your password on the GreenFuel CRM sign-in page. Type this code there to finish signing in.",
    facts: [["Code", m.code]],
    note:
      "The code works once and expires in " +
      m.minutes +
      " minutes. Never give it to anyone, GreenFuel does not ask for it. If this was not you, someone knows your password: have it changed now.",
    reason:
      "You received this because your account needs a code at every sign-in.",
  });
}
export function addressMail(m: { name: string }): Message {
  return layout({
    title: "Your email address was changed",
    subject: "Your GreenFuel CRM email address was changed",
    greeting: "Hello " + m.name + ",",
    copy: "An administrator changed the email address of your GreenFuel CRM account. This address no longer works for signing in or for password links.",
    note: "You were signed out everywhere. If you did not expect this, tell your administrator now.",
    reason: "You received this because this was the address of your account.",
  });
}
export function renderEmail(
  kind: "test" | "assignment" | "event",
  origin: string,
  data?: Content,
): Message {
  if (!data)
    return layout({
      title: "Email is working",
      subject: subject("Email test", "Preview"),
      copy: "This is a delivery check. GreenFuel CRM can send email to this address.",
      button: {
        label: "Open GreenFuel CRM",
        link: new URL("/login", origin).href,
      },
      reason: "You received this because an administrator ran an email test.",
    });
  const event = policy("type" in data ? data.type : "ENGINEER_ASSIGNED");
  if (!event || kind === "test") throw Error("Invalid event");
  const path = "path" in data ? data.path : "/my-complaints?id=" + data.id;
  const link = new URL("/login", origin);
  link.searchParams.set("next", path);
  return layout({
    title: event.title,
    subject: subject(event.title, data.reference),
    tone: event.tone,
    copy: event.copy,
    facts: [["Complaint number", data.reference]],
    todo: event.todo,
    button: { label: "Open the case", link: link.href },
    reason: "You received this because you work on this complaint.",
  });
}
