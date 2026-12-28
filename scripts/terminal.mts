import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
export type Ask = (prompt: string, visible?: boolean) => Promise<string>;
// Questions in a real terminal. Passwords are not shown, and nothing is kept in a history.
export async function withTerminal<T>(work: (ask: Ask) => Promise<T>) {
  if (!process.stdin.isTTY || !process.stdout.isTTY)
    throw new Error("Terminal required");
  let shown = false;
  const line = createInterface({
    input: process.stdin,
    output: new Writable({
      write(chunk, _encoding, done) {
        if (shown) process.stdout.write(chunk);
        done();
      },
    }),
    terminal: true,
    historySize: 0,
  });
  try {
    return await work(async (prompt, visible = false) => {
      shown = visible;
      if (visible) return line.question(prompt);
      process.stdout.write(prompt);
      const answer = await line.question("");
      process.stdout.write("\n");
      return answer;
    });
  } finally {
    line.close();
  }
}
