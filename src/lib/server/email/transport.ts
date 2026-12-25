import "server-only";
import nodemailer from "nodemailer";
import { address, type MailConfig } from "./config.ts";
export type Message = { subject: string; html: string; text: string };
export function options(c: MailConfig) {
  return {
    host: c.SMTP_HOST,
    port: 587,
    secure: false,
    requireTLS: true,
    tls: { rejectUnauthorized: true, minVersion: "TLSv1.2" as const },
    auth: { user: c.SMTP_USER, pass: c.SMTP_PASS },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 30000,
    disableFileAccess: true,
    disableUrlAccess: true,
  };
}
export function smtp(c: MailConfig) {
  const client = nodemailer.createTransport(options(c));
  return {
    verify: () => client.verify(),
    async send(to: string, id: string, body: Message) {
      const messageId = "<" + id + "@greenfuelenergy.in>";
      const info = await client.sendMail({
        ...body,
        from: c.SMTP_FROM,
        to: address.parse(to),
        messageId,
      });
      if (!info.accepted.length) throw Error("Delivery rejected");
      return info.messageId === messageId ? messageId : null;
    },
  };
}
