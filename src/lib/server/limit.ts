import "server-only";
import { createHash } from "node:crypto";
import { RuleError } from "@/features/admin/schemas";
import { allowance } from "./allowance";
// Per minute, shared by every process through PostgreSQL. Call it before a transaction starts.
// Four characters keep the number of counters small, whatever a caller sends.
export async function limit(name: string, key: string, max: number) {
  const bucket = createHash("sha256").update(key).digest("hex").slice(0, 4);
  if (!(await allowance(name + "-" + bucket, max)))
    throw new RuleError("Too many requests. Wait a minute and try again.");
}
