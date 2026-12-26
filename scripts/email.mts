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
      for (let i = 0; i < 25; i++) {
        const processed = await processOne(db, (to, id, message) =>
          client.send(
            to,
            id,
            renderEmail("assignment", config.APP_URL, message),
          ),
        );
        if (!processed) break;
      }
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
  if (mode !== "test") throw Error();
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
  await client.send(to, randomUUID(), renderEmail("test", config.APP_URL));
  console.log("SMTP accepted the test. Check the received From header.");
}
main().catch(() => {
  console.error(
    "Email command stopped. Check authorization, configuration and provider status privately.",
  );
  process.exitCode = 1;
});
