import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium, type Page } from "@playwright/test";
import { expect, vi } from "vitest";
import { issueSession } from "@/features/auth/server/session";
import { cookieName } from "@/features/auth/server/config";
import { database } from "@/lib/server/database";
vi.mock("server-only", () => ({}));
export async function adminFixture(
  work: (token: string, worker: string) => Promise<void>,
) {
  if (
    process.env.CONFIRM_ADMIN_TEST !== "greenfuel_test" ||
    process.env.CRM_ENV !== "test"
  )
    throw Error("Test only");
  const db = database();
  const [target] = await db.$queryRaw<
    { ok: boolean }[]
  >`SELECT current_database()='greenfuel_test' AND session_user='greenfuel_test_app' AS ok`;
  expect(target.ok).toBe(true);
  const ids: string[] = [];
  async function fixture(loginKey: string) {
    const user = await db.appUser.findUniqueOrThrow({
      where: { loginKey, active: true },
      select: { id: true },
    });
    const { token, tokenDigest } = issueSession();
    const s = await db.authSession.create({
      data: {
        userId: user.id,
        tokenDigest,
        expiresAt: new Date(Date.now() + 180000),
      },
      select: { id: true },
    });
    ids.push(s.id);
    return token;
  }
  try {
    await work(
      await fixture("synthetic.admin"),
      await fixture("synthetic.worker"),
    );
  } finally {
    await db.authSession.updateMany({
      where: { id: { in: ids }, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await db.$disconnect();
  }
}
export async function browserCheck(
  token: string,
  worker: string,
  path: string,
  run: (page: Page, width: number) => Promise<void>,
  scopedRun?: (page: Page, width: number) => Promise<void>,
) {
  const origin = "http://127.0.0.1:3196";
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3196",
    ],
    {
      windowsHide: true,
      env: {
        ...process.env,
        NODE_ENV: "production",
        EMAIL_NOTIFICATIONS_ENABLED: "false",
      },
    },
  );
  try {
    await Promise.race([
      new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(
          () => reject(Error("Server timeout")),
          20000,
        );
        server.stdout.on("data", (chunk) => {
          if (String(chunk).includes("Ready")) {
            clearTimeout(timeout);
            resolve();
          }
        });
      }),
      once(server, "exit").then(() => {
        throw Error("Server unavailable");
      }),
    ]);
    const browser = await chromium.launch({ channel: "msedge" });
    try {
      for (const width of [1280, 768, 320]) {
        const page = await browser.newPage({
          viewport: { width, height: 860 },
        });
        const identity = async (value: string) =>
          page.context().addCookies([
            {
              name: cookieName,
              value,
              url: origin,
              httpOnly: true,
              secure: true,
              sameSite: "Strict",
            },
          ]);
        await page.goto(origin + path);
        await page.waitForURL(origin + "/login");
        await identity(worker);
        await page.goto(origin + path);
        if (scopedRun) await scopedRun(page, width);
        else if (path === "/administration/models") {
          await page.getByText("Reference catalog").waitFor();
          expect(await page.getByText("+ Add Product Model").count()).toBe(0);
          await capture(page, "catalog-reference");
          await page.locator("main li a").first().click();
          await page.getByText("← All product models").waitFor();
          expect(await page.locator("main form").count()).toBe(0);
          await page.goto(origin + path + "?new=1");
          await page.waitForURL(origin + "/");
        } else if (
          [
            "/administration/customers",
            "/administration/dealers",
            "/administration/employees",
          ].includes(path)
        ) {
          await page.waitForURL(origin + path);
          await page.getByText("Plant administration · Operations").waitFor();
          const name = path.split("/").pop();
          await capture(page, "plant-admin-" + name);
          await page.getByText(/^\+ Add /).click();
          await page.getByRole("heading", { name: /Add / }).waitFor();
          if (name === "employees")
            expect(
              await page
                .locator(
                  "option[value=PLANT_ADMIN],option[value=APPLICATION_ADMIN]",
                )
                .count(),
            ).toBe(0);
          await capture(page, "plant-admin-new-" + name);
          await page.goto(origin + path);
        } else {
          await page.waitForURL(origin + "/");
          expect(await page.locator("nav a[href='" + path + "']").count()).toBe(
            0,
          );
        }
        await identity(token);
        await page.goto(origin + path);
        await run(page, width);
        await page.close();
      }
    } finally {
      await browser.close();
    }
  } finally {
    server.kill();
  }
}
export async function capture(page: Page, name: string) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "private/" + name + "-" + page.viewportSize()!.width + ".png",
    fullPage: true,
  });
}
