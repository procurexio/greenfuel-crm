import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { environmentSchema } from "@/config/environment";

const local = globalThis as typeof globalThis & { greenfuelDb?: PrismaClient };
export function database() {
  const config = environmentSchema.parse(process.env);
  const address =
    process.env.NODE_ENV === "test"
      ? config.TEST_DATABASE_URL
      : config.DATABASE_URL;
  if (!address) throw new Error("Local database unavailable");
  const url = new URL(address);
  return (local.greenfuelDb ??= new PrismaClient({
    adapter: new PrismaPg({
      host: url.hostname === "[::1]" ? "::1" : url.hostname,
      port: Number(url.port || 5432),
      user: url.username,
      password: decodeURIComponent(url.password),
      database: url.pathname.slice(1),
      max: 5,
      connectionTimeoutMillis: 3000,
    }),
  }));
}
