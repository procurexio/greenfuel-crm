import { expect, it, vi } from "vitest";
import { mailConfig, testRecipient, address } from "@/lib/server/email/config";
import { options, smtp } from "@/lib/server/email/transport";
import {
  renderEmail,
  escapeHtml,
} from "@/features/notifications/templates/email";
import { failure } from "@/features/notifications/server/processor";
import { employeeSchema } from "@/features/auth/schemas";
vi.mock("server-only", () => ({}));
const env = {
  CRM_ENV: "development",
  NODE_ENV: "development",
  SMTP_HOST: "smtp.gmail.com",
  SMTP_PORT: "587",
  SMTP_SECURE: "false",
  SMTP_REQUIRE_TLS: "true",
  SMTP_USER: "test@example.invalid",
  SMTP_PASS: "synthetic",
  SMTP_FROM: "GreenFuel CRM <noreply@greenfuelenergy.in>",
  APP_URL: "http://127.0.0.1:3000",
  EMAIL_NOTIFICATIONS_ENABLED: "true",
  EMAIL_TEST_RECIPIENT: "person@example.invalid",
} as const;
it("defaults off and refuses disabled or misconfigured sending", () => {
  expect(mailConfig({ NODE_ENV: "development" })).toBeNull();
  expect(() =>
    testRecipient({ ...env, EMAIL_NOTIFICATIONS_ENABLED: "false" }),
  ).toThrow();
  for (const patch of [
    { SMTP_PASS: "" },
    { SMTP_REQUIRE_TLS: "false" },
    { SMTP_SECURE: "true" },
    { SMTP_PORT: "465" },
    { SMTP_HOST: "other" },
    { SMTP_FROM: "other" },
    { APP_URL: "javascript:bad" },
    { NODE_TLS_REJECT_UNAUTHORIZED: "0" },
    { CRM_ENV: "test" },
    { EMAIL_NOTIFICATIONS_ENABLED: "yes" },
  ])
    expect(() => mailConfig({ ...env, ...patch })).toThrow();
  expect(options(mailConfig(env)!)).toMatchObject({
    port: 587,
    secure: false,
    requireTLS: true,
    tls: { rejectUnauthorized: true },
  });
});
it("validates notification addresses on employee writes", () => {
  expect(employeeSchema.shape.email.parse(" Worker@Example.invalid ")).toBe(
    "worker@example.invalid",
  );
  expect(testRecipient(env)).toBe(env.EMAIL_TEST_RECIPIENT);
  for (const input of [
    "",
    "one@example.com,two@example.com",
    "a@example.com\r\nBcc: b@example.com",
  ])
    expect(address.safeParse(input).success).toBe(false);
});
it("renders controlled links and escapes dynamic content", () => {
  expect(escapeHtml('<b>&"')).toBe("&lt;b&gt;&amp;&quot;");
  for (const kind of ["assignment", "test"] as const) {
    const msg = renderEmail(kind, env.APP_URL);
    expect(msg.html).toContain(env.APP_URL + "/login");
    expect(msg.text).toContain(env.APP_URL + "/login");
    expect(JSON.stringify(msg)).not.toContain(env.SMTP_PASS);
  }
});
it("bounds retry and discards provider details", () => {
  expect(failure({ responseCode: 550 }, 1).lastError).toBe("PERMANENT");
  expect(failure({}, 5).lastError).toBe("EXHAUSTED");
  const retry = failure({ responseCode: 451, message: "secret" }, 2);
  expect(retry.nextAttemptAt!.getTime() - Date.now()).toBeGreaterThan(110000);
  expect(JSON.stringify(retry)).not.toContain("secret");
});

const transport = vi.hoisted(() => ({ sendMail: vi.fn(), verify: vi.fn() }));
vi.mock("nodemailer", () => ({
  default: { createTransport: () => transport },
}));
it("verifies separately and sends only one normalized recipient with a stable ID", async () => {
  const client = smtp(mailConfig(env)!);
  await client.verify();
  expect(transport.sendMail).not.toHaveBeenCalled();
  const message = renderEmail("test", env.APP_URL);
  await expect(client.send("invalid", "event", message)).rejects.toThrow();
  expect(transport.sendMail).not.toHaveBeenCalled();
  const messageId = "<event@greenfuelenergy.in>";
  transport.sendMail.mockResolvedValueOnce({
    messageId,
    accepted: [env.EMAIL_TEST_RECIPIENT],
  });
  expect(await client.send(env.EMAIL_TEST_RECIPIENT, "event", message)).toBe(
    messageId,
  );
  expect(transport.sendMail).toHaveBeenCalledWith({
    ...message,
    to: env.EMAIL_TEST_RECIPIENT,
    from: env.SMTP_FROM,
    messageId,
  });
});
it("escapes assignment fields and links to protected detail", () => {
  const id = crypto.randomUUID();
  const mail = renderEmail("assignment", env.APP_URL, {
    id,
    reference: "GF-TEST",
  });
  expect(mail.html).not.toContain("<test>");
  expect(mail.text).not.toContain("Check & verify");
  expect(decodeURIComponent(mail.text)).toContain(
    env.APP_URL + "/login?next=/my-complaints?id=" + id,
  );
  expect(mail.text).toContain("GF-TEST");
});
import { events } from "@/features/notifications/server/registry";
import { destination } from "@/features/auth/destination";
it("escapes every template and restricts protected return links", () => {
  const path = "/complaints?id=" + crypto.randomUUID();
  expect(destination(path)).toBe(path);
  for (const value of ["//host", path + "&go=bad", "/login", path + "#extra"])
    expect(destination(value)).toBe("/");
  for (const e of events) {
    const msg = renderEmail("event", env.APP_URL, {
      type: e.type,
      path,
      reference: "<script>\r\nBcc: injected",
    });
    expect(msg.html).toContain("&lt;script&gt;");
    expect(msg.subject).not.toMatch(/[\r\n]/);
    expect(msg.text).toContain(e.title);
  }
});
