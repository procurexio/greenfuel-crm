// Run through scripts/local-access.ps1, which asks for the database password.
import { isOperation, operate, ownerConnection, Refused } from "./accounts.mts";
import { localTarget } from "./local-target.mts";
import { withTerminal } from "./terminal.mts";

async function main() {
  const [, , stage, operation] = process.argv;
  if (process.argv.length !== 4 || !isOperation(operation)) throw new Error();
  const { url } = localTarget(stage, process.env);
  const target = new URL(url).pathname.slice(1);
  const done = await withTerminal(async (ask) => {
    if (
      (await ask(
        "Type " + target + " to confirm " + operation + ": ",
        true,
      )) !== target
    )
      throw new Refused("Not confirmed. Nothing was changed.");
    const db = ownerConnection(stage);
    try {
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
      : "Stopped. Check the local target, the input and that all migrations are applied.",
  );
  process.exitCode = 1;
});
