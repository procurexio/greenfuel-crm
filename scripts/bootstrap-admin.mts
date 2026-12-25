import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { bootstrap, ownerConnection } from "./first-admin.mts";
import { localTarget } from "./local-target.mts";

async function main() {
  if (
    !process.stdin.isTTY ||
    !process.stdout.isTTY ||
    process.argv.length !== 3
  )
    throw new Error();
  const { stage, url } = localTarget(process.argv[2], process.env);
  const target = new URL(url).pathname.slice(1);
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
    const db = ownerConnection(stage);
    try {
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
    "Bootstrap stopped. Check local target, input, privileges and empty installation.",
  );
  process.exitCode = 1;
});
