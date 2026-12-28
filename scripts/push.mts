// Sends waiting push messages. See docs/MOBILE_API.md.
//   worker  one run. In production the supervisor starts it every minute.
//   test    one sample of an event, or of all, to the phones of one approved test employee.
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import {
  connectionOptions,
  runtimeDatabase,
} from "../src/config/environment.ts";
import { pushable, pushText } from "../src/features/push/events.ts";
import { runPush } from "../src/features/push/processor.ts";
import { pushProvider } from "../src/features/push/provider.ts";
async function main() {
  const { env } = process;
  const [, , mode, wanted = "ENGINEER_ASSIGNED"] = process.argv;
  const provider = pushProvider(env);
  if (!provider) {
    console.log("Push is switched off. Nothing was sent.");
    return;
  }
  const live = env.CRM_ENV === "production";
  if (
    env.LOCAL_MIGRATION_URL ||
    (live && env.CONFIRM_PUSH_WORKER !== "approved")
  )
    throw Error("Not authorized");
  const url = runtimeDatabase(env);
  if (!url) throw Error("Database unavailable");
  const db = new PrismaClient({
    adapter: new PrismaPg(connectionOptions(url, live)),
  });
  try {
    // Outside production only one named test employee can receive anything.
    const tester =
      live && mode === "worker"
        ? null
        : await db.appUser.findFirst({
            where: {
              loginKey: (env.PUSH_TEST_LOGIN ?? "").trim().toLowerCase() || "-",
              active: true,
            },
            select: { id: true },
          });
    if (!(live && mode === "worker") && !tester)
      throw Error("Set PUSH_TEST_LOGIN to the login ID of the test employee");
    if (mode === "worker") {
      console.log(JSON.stringify(await runPush(db, provider, tester?.id)));
      return;
    }
    if (mode !== "test") throw Error("Use worker or test");
    const types = wanted === "all" ? pushable : [wanted];
    if (!types.every((t) => pushable.includes(t)))
      throw Error("Unknown event. Known: " + pushable.join(", "));
    const phones = await db.pushDevice.findMany({
      where: {
        userId: tester!.id,
        revokedAt: null,
        session: { revokedAt: null },
      },
      select: { token: true },
    });
    if (!phones.length)
      throw Error("The test employee has no registered phone");
    for (const type of types) {
      const text = pushText(type, "GF-TEST")!;
      const outcomes = await provider.send(
        phones.map(({ token }) => ({
          ...text,
          id: randomUUID(),
          token,
          title: "[Test] " + text.title,
          badge: 1,
          data: { test: "1" },
        })),
      );
      console.log(type, outcomes.map((o) => o.state).join(", "));
    }
  } finally {
    await db.$disconnect();
  }
}
main().catch((error: { message?: string; code?: string }) => {
  console.error("Push stopped. " + (error.code ?? error.message ?? ""));
  process.exitCode = 1;
});
