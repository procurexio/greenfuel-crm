import "server-only";
import { database } from "@/lib/server/database";
// Bound cardinality even when callers supply arbitrary codes. Never trust forwarded IP headers.
export async function allowance(bucket: string, limit: number) {
  const [row] = await database().$queryRaw<
    { attempts: number }[]
  >`INSERT INTO intake_limit(bucket,window_start,attempts) VALUES(${bucket},date_trunc('minute',now()),1)
 ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN intake_limit.window_start<excluded.window_start THEN 1 ELSE intake_limit.attempts+1 END,window_start=excluded.window_start
 WHERE intake_limit.window_start<excluded.window_start OR intake_limit.attempts<${limit}
 RETURNING attempts`;
  return !!row;
}
