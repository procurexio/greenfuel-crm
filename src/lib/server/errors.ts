import "server-only";
import { createHash } from "node:crypto";
import { ZodError } from "zod";
import { RuleError } from "@/features/admin/schemas";
import { database } from "./database";
// Keeps the shape of a message and drops what a person typed or a record contains.
export function clean(text: string, max: number) {
  return text
    .replace(/postgres(ql)?:\/\/\S+/gi, "<address>")
    .replace(/[^\s"'`<>()]+@[^\s"'`<>()]+/g, "<email>")
    .replace(/(["'`])(?:(?!\1).){1,300}\1/gs, "<value>")
    .replace(/\b[a-f0-9]{8}-[a-f0-9-]{27}\b/gi, "<id>")
    .replace(/[A-Za-z0-9_-]{32,}/g, "<secret>")
    .replace(/\d{3,}/g, "<number>")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}
// Where it happened inside this project, without folders of the server.
export function frames(stack: string) {
  return stack
    .split("\n")
    .filter((l) => /^\s*at /.test(l))
    .map((l) =>
      l
        .trim()
        .replace(/^at /, "")
        .replace(
          /\(?(?:file:\/\/\/?|webpack-internal:\/\/\/?)?[^\s()]*[\\/]/g,
          "",
        )
        .replace(/[()]/g, ""),
    )
    .slice(0, 12)
    .join("\n")
    .slice(0, 2000);
}
// Answers people are meant to get, and requests from someone without access.
const expected = (error: unknown) =>
  error instanceof RuleError ||
  error instanceof ZodError ||
  (error instanceof Error &&
    (error.message === "Access denied" ||
      ("digest" in error && String(error.digest).startsWith("NEXT_"))));
// Never throws and never delays the answer. The developer reads these under System.
export function report(error: unknown, place: string) {
  if (expected(error)) return;
  void save(error, place).catch(() =>
    console.error("An error could not be recorded"),
  );
}
export async function save(error: unknown, where: string) {
  const e = (error ?? {}) as {
    name?: string;
    code?: string;
    message?: string;
    stack?: string;
  };
  const place = clean(where, 200) || "unknown";
  const name = clean(String(e.name ?? "Error"), 100) || "Error";
  const code = e.code ? clean(String(e.code), 50) : null;
  const message = clean(String(e.message ?? error), 500);
  const trace = frames(String(e.stack ?? ""));
  const fingerprint = createHash("sha256")
    .update([place, name, code, message, trace.split("\n")[0]].join("\n"))
    .digest("hex")
    .slice(0, 32);
  // An error that comes back is open again.
  await database()
    .$executeRaw`INSERT INTO app_error(fingerprint,place,name,code,message,trace) VALUES(${fingerprint},${place},${name},${code},${message},${trace})
ON CONFLICT(fingerprint) DO UPDATE SET count=app_error.count+1,last_at=now(),solved_at=NULL,trace=excluded.trace`;
}
