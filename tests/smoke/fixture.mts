import { readFileSync } from "node:fs";
import { hashPassword } from "../../src/features/auth/server/password.ts";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client.ts";
import { connectionOptions, localUrl } from "../../src/config/environment.ts";

async function run() {
  if (process.env.CONFIRM_BROWSER_TEST !== "greenfuel_test") throw Error();
  const loginKey = process.argv[2];
  if (!/^browser\.[a-f0-9-]{36}$/.test(loginKey)) throw Error();
  const url = localUrl("test", "app").parse(process.env.TEST_DATABASE_URL);
  if (
    process.env.CRM_ENV !== "test" ||
    process.env.DATABASE_URL ||
    process.env.LOCAL_MIGRATION_URL ||
    new URL(url).host !== "127.0.0.1:5432"
  )
    throw Error("Isolated test runtime required");
  const db = new PrismaClient({
    adapter: new PrismaPg(connectionOptions(url, false)),
  });
  try {
    if (process.argv[3] === "disable") {
      await db.appUser.update({
        where: { loginKey },
        data: { active: false },
        select: { id: true },
      });
      return;
    }
    const passwordHash = await hashPassword(readFileSync(0, "utf8"));
    const admin = await db.appUser.findUniqueOrThrow({
      where: { loginKey: "synthetic.admin" },
      select: { id: true },
    });
    const plant = await db.plant.findUniqueOrThrow({ where: { code: "TEST" } });
    await db.appUser.create({
      data: {
        loginKey,
        passwordHash,
        active: true,
        displayName: "Browser employee",
        memberships: {
          create: {
            role: "FIELD_ENGINEER",
            plantId: plant.id,
            grantedBy: admin.id,
          },
        },
      },
      select: { id: true },
    });
  } finally {
    await db.$disconnect();
  }
}
run().catch(() => {
  console.error("Test fixture failed");
  process.exitCode = 1;
});
