import { scan } from "../src/features/notifications/server/scheduler.ts";
import { sendCustomerMail } from "../src/features/tracking/messages.ts";
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import {
  connectionOptions,
  runtimeDatabase,
} from "../src/config/environment.ts";
import { mailConfig, testRecipient } from "../src/lib/server/email/config.ts";
import { smtp } from "../src/lib/server/email/transport.ts";
import { renderEmail } from "../src/features/notifications/templates/email.ts";
import { processOne } from "../src/features/notifications/server/processor.ts";

async function main() {
  const env = process.env,
    mode = process.argv[2];
  const config = mailConfig(env);
  if (!config) {
    console.log("Email disabled. No connection attempted.");
    return;
  }
  const client = smtp(config);
  if (mode === "worker") {
    if (
      env.CRM_ENV !== "production" ||
      env.LOCAL_MIGRATION_URL ||
      env.CONFIRM_EMAIL_WORKER !== "approved"
    )
      throw Error();
    const url = runtimeDatabase(env);
    if (!url) throw Error();
    const db = new PrismaClient({
      adapter: new PrismaPg(connectionOptions(url, true)),
    });
    try {
      await scan(db);
      for (let i = 0; i < 25; i++) {
        const processed = await processOne(db, (to, id, message) =>
          client.send(to, id, renderEmail("event", config.APP_URL, message)),
        );
        if (!processed) break;
      }
      await sendCustomerMail(
        db,
        (to, id, message) => client.send(to, id, message),
        { origin: config.APP_URL, max: 25 },
      );
    } finally {
      await db.$disconnect();
    }
    return;
  }
  if (
    env.CRM_ENV !== "development" ||
    !process.stdin.isTTY ||
    !process.stdout.isTTY ||
    env.PRODUCTION_DATABASE_URL ||
    env.LOCAL_MIGRATION_URL
  )
    throw Error();
  if (mode === "verify") {
    await client.verify();
    console.log("SMTP verified. No message sent.");
    return;
  }
  if (mode !== "test" && mode !== "acceptance") throw Error();
  const to = testRecipient(env);
  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
    historySize: 0,
  });
  try {
    if (
      (await terminal.question(
        "After approval and alias verification, type SEND followed by a space and the approved recipient: ",
      )) !==
      "SEND " + to
    )
      throw Error();
  } finally {
    terminal.close();
  }
  if (mode === "acceptance") {
    const url = runtimeDatabase({
      ...env,
      CRM_ENV: "test",
      DATABASE_URL: undefined,
    });
    const eventId = process.argv[3];
    if (!url || !eventId || env.NODE_ENV === "production") throw Error();
    const db = new PrismaClient({
      adapter: new PrismaPg(connectionOptions(url, false)),
    });
    try {
      const [target] = await db.$queryRaw<
        { ok: boolean }[]
      >`SELECT current_database()='greenfuel_test' AND session_user='greenfuel_test_app' AS ok`;
      if (!target.ok) throw Error();
      const row = await db.emailDelivery.findFirstOrThrow({
        where: {
          eventId,
          eventType: "ENGINEER_ASSIGNED",
          attempts: 0,
          status: "PENDING",
          emailSnapshot: { endsWith: "@example.invalid" },
          complaint: {
            customerName: { startsWith: "QA-MAIL-" },
            plant: { code: "TEST" },
          },
        },
      });
      await client.verify();
      await processOne(
        db,
        async (_ignored, id, message) => {
          if (id !== row.id || !("id" in message)) throw Error();
          return client.send(
            to,
            id,
            renderEmail("assignment", config.APP_URL, message),
          );
        },
        eventId,
      );
      const result = await db.emailDelivery.findUniqueOrThrow({
        where: { id: row.id },
      });
      if (result.status !== "SENT") throw Error();
      console.log(
        "PASS synthetic assignment accepted by SMTP and recorded. Verify From and protected link.",
      );
    } finally {
      await db.$disconnect();
    }
    return;
  }
  await client.send(to, randomUUID(), renderEmail("test", config.APP_URL));
  console.log("SMTP accepted the test. Check the received From header.");
}
// The code only. The server's own message can contain the address.
const reasons: Record<string, string> = {
  EAUTH:
    "The mail server refused the login. SMTP_PASS must be an app password of the account in SMTP_USER.",
  EDNS: "The mail server name was not found. Check the internet connection.",
  ESOCKET:
    "The mail server could not be reached. Check the internet connection and firewall.",
  ECONNECTION:
    "The mail server could not be reached. Check the internet connection and firewall.",
  ETIMEDOUT: "The mail server did not answer. A firewall may block port 587.",
  EENVELOPE: "The mail server refused the sender or recipient address.",
};
main().catch((error: { code?: string } | null) => {
  const code = error?.code ?? "";
  console.error(
    reasons[code] ??
      "Email command stopped. Check authorization, configuration and provider status privately." +
        (code && " Code " + code + "."),
  );
  process.exitCode = 1;
});
