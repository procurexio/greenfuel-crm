import "server-only";
import { OrderedPg } from "./ordered-adapter";
import { PrismaClient } from "@/generated/prisma/client";
import { runtimeDatabase, connectionOptions } from "@/config/environment";

const local = globalThis as typeof globalThis & {
  greenfuelDb?: { address: string; client: PrismaClient };
};
export function database() {
  const address = runtimeDatabase(process.env);
  if (!address) throw new Error("Database unavailable");
  if (local.greenfuelDb && local.greenfuelDb.address !== address)
    throw new Error("Database configuration changed. Restart required.");
  if (!local.greenfuelDb) {
    const adapter = new OrderedPg(
      connectionOptions(address, process.env.CRM_ENV === "production"),
    );
    local.greenfuelDb = { address, client: new PrismaClient({ adapter }) };
  }
  return local.greenfuelDb.client;
}
