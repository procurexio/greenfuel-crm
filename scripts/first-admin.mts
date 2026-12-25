import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { connectionOptions } from "../src/config/environment.ts";
import { employeeSchema } from "../src/features/auth/schemas.ts";
import { hashPassword } from "../src/features/auth/server/password.ts";
import { localTarget } from "./local-target.mts";

export function ownerConnection(stage: string) {
  const target = localTarget(stage, process.env);
  return new PrismaClient({
    adapter: new PrismaPg(connectionOptions(target.url, false)),
  });
}

export async function bootstrap(db: PrismaClient, input: unknown) {
  const { password, ...employee } = employeeSchema
    .pick({ loginKey: true, displayName: true, password: true })
    .parse(input);
  const passwordHash = await hashPassword(password);
  return db.$transaction(
    async (tx) => {
      // Same lock as the grant and account-state triggers. Recheck after acquisition.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(709,1)`;
      if ((await tx.appUser.count()) !== 0)
        throw new Error(
          "Administrator bootstrap requires an empty installation",
        );
      const first = await tx.appUser.create({
        data: {
          ...employee,
          passwordHash,
          active: true,
          memberships: { create: { role: "APPLICATION_ADMIN" } },
        },
        select: { id: true },
      });
      await tx.auditEvent.create({
        data: { action: "administrator.bootstrap", subjectId: first.id },
      });
      return first;
    },
    { isolationLevel: "ReadCommitted" },
  );
}
