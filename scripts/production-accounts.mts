// Run through deployment/windows/migrate.ps1 on the server, after authorization.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { connectionOptions } from "../src/config/environment.ts";
import { isOperation, operate, Refused } from "./accounts.mts";
import { productionTarget } from "./production-target.mts";
import { withTerminal } from "./terminal.mts";

async function main() {
  const [, , operation] = process.argv;
  if (process.argv.length !== 3 || !isOperation(operation)) throw new Error();
  const url = productionTarget(process.env, operation);
  const target = url.hostname + "/greenfuel_prod";
  const done = await withTerminal(async (ask) => {
    if (
      (await ask(
        "Type " + target + " to confirm " + operation + ": ",
        true,
      )) !== target
    )
      throw new Refused("Not confirmed. Nothing was changed.");
    const db = new PrismaClient({
      adapter: new PrismaPg(connectionOptions(url.href, true)),
    });
    try {
      const [targetRow] = await db.$queryRaw<
        { ok: boolean }[]
      >`SELECT current_database()='greenfuel_prod' AND current_user='greenfuel_prod_migrator' AND session_user=current_user AND inet_server_addr()='127.0.0.1' AND inet_server_port()=5432 AND EXISTS(SELECT FROM pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl) AND (SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname=current_database())='greenfuel_prod_owner' AND count(*)=24 AND bool_and(finished_at IS NOT NULL AND rolled_back_at IS NULL) AND bool_or(migration_name='0024_account_security') AS ok FROM public._prisma_migrations`;
      if (!targetRow?.ok) throw Error();
      return await operate(db, operation, ask);
    } finally {
      await db.$disconnect();
    }
  });
  console.log(done);
}
main().catch((error) => {
  console.error(
    error instanceof Refused
      ? error.message
      : "Stopped. Check the approved production target, the input and that all migrations are applied.",
  );
  process.exitCode = 1;
});
