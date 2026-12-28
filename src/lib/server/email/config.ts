import "server-only";
import { z } from "zod";
import { address } from "../../../features/notifications/schemas.ts";
export { address };
const schema = z.object({
  SMTP_HOST: z.literal("smtp.gmail.com"),
  SMTP_PORT: z.literal("587"),
  SMTP_SECURE: z.literal("false"),
  SMTP_REQUIRE_TLS: z.literal("true"),
  SMTP_USER: address,
  SMTP_PASS: z.string().trim().min(1),
  SMTP_FROM: z.literal("GreenFuel CRM <noreply@greenfuelenergy.in>"),
  APP_URL: z
    .string()
    .refine(
      (v) =>
        (/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(v) && URL.canParse(v)) ||
        v === "http://127.0.0.1:3000",
    ),
  CRM_ENV: z.enum(["development", "production"]),
});
export function mailConfig(env: NodeJS.ProcessEnv) {
  if (
    env.EMAIL_NOTIFICATIONS_ENABLED === undefined ||
    env.EMAIL_NOTIFICATIONS_ENABLED === "false"
  )
    return null;
  const result = schema.safeParse(env);
  if (
    env.EMAIL_NOTIFICATIONS_ENABLED !== "true" ||
    !result.success ||
    env.NODE_ENV === "test" ||
    env.VITEST ||
    env.NODE_TLS_REJECT_UNAUTHORIZED === "0" ||
    (result.data.CRM_ENV === "production" &&
      !result.data.APP_URL.startsWith("https://"))
  )
    throw Error("Invalid SMTP configuration");
  return result.data;
}
export type MailConfig = NonNullable<ReturnType<typeof mailConfig>>;
export function testRecipient(env: NodeJS.ProcessEnv) {
  if (env.CRM_ENV !== "development" || !mailConfig(env))
    throw Error("Local email test disabled");
  return address.parse(env.EMAIL_TEST_RECIPIENT);
}
export function mailState(): "ready" | "off" | "wrong" {
  try {
    return mailConfig(process.env) ? "ready" : "off";
  } catch {
    return "wrong";
  }
}
