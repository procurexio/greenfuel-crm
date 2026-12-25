import { z } from "zod";

const localDatabase = z.string().refine((value) => {
  const url = URL.parse(value);
  if (!url) return false;
  return (
    ["postgresql:", "postgres:"].includes(url.protocol) &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
    url.pathname === "/greenfuel_dev" &&
    !url.search &&
    !url.hash
  );
}, "Expected a loopback PostgreSQL URL for greenfuel_dev without connection overrides");

export const environmentSchema = z.object({
  DATABASE_URL: localDatabase.optional(),
});
