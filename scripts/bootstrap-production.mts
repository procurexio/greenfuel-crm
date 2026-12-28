import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { bootstrap } from "./first-admin.mts";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { connectionOptions } from "../src/config/environment.ts";
import { productionTarget } from "./production-target.mts";

async function main() {
  if (
    !process.stdin.isTTY ||
    !process.stdout.isTTY ||
    process.argv.length !== 2
  )
    throw new Error();
  const url = productionTarget(process.env, "bootstrap");
  const target = url.hostname + "/greenfuel_prod";
  const consoleInput = createInterface({
    input: process.stdin,
    output: new Writable({
      write(_chunk, _encoding, done) {
        done();
      },
    }),
    terminal: true,
    historySize: 0,
  });
  try {
    const ask = async (prompt: string) => {
      process.stdout.write(prompt);
      const answer = await consoleInput.question("");
      process.stdout.write("\n");
      return answer;
    };
    if (
      (await ask(
        "Type " +
          target +
          " to confirm first administrator creation (input hidden): ",
      )) !== target
    )
      throw new Error();
    const loginKey = await ask("Employee login (hidden): ");
    const displayName = await ask("Display name (hidden): ");
    const password = await ask("New password (15-256 characters, hidden): ");
    if (password !== (await ask("Repeat password (hidden): ")))
      throw new Error();
    const db = new PrismaClient({
      adapter: new PrismaPg(connectionOptions(url.href, true)),
    });
    try {
      const [targetRow] = await db.$queryRaw<
        { ok: boolean }[]
      >`SELECT current_database()='greenfuel_prod' AND current_user='greenfuel_prod_migrator' AND session_user=current_user AND inet_server_addr()='127.0.0.1' AND inet_server_port()=5432 AND EXISTS(SELECT FROM pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl) AND (SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname=current_database())='greenfuel_prod_owner' AND count(*)=22 AND bool_and(finished_at IS NOT NULL AND rolled_back_at IS NULL) AND bool_or(migration_name='0022_customer_care') AS ok FROM public._prisma_migrations`;
      if (!targetRow?.ok) throw Error();
      await bootstrap(db, { loginKey, displayName, password });
    } finally {
      await db.$disconnect();
    }
    console.log("First administrator created.");
  } finally {
    consoleInput.close();
  }
}
main().catch(() => {
  console.error(
    "Bootstrap stopped. Check approved production target, input, privileges and empty installation.",
  );
  process.exitCode = 1;
});
