import "server-only";
// Process-local protection for this single development instance.
const attempts = new Map<string, number>();
let resetAt = 0;
let running = 0;
export function reserveAttempt(key: string) {
  const now = Date.now();
  if (now >= resetAt) {
    attempts.clear();
    resetAt = now + 60000;
  }
  const count = attempts.get(key) ?? 0;
  if (count >= 5 || running >= 2 || (!count && attempts.size >= 500))
    return null;
  attempts.set(key, count + 1);
  running++;
  return () => {
    running--;
  };
}
