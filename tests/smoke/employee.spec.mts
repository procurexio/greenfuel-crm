import { test, expect } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
test("isolated employee session lifecycle", async ({ page, context }) => {
  test.skip(
    process.env.CONFIRM_BROWSER_TEST !== "greenfuel_test",
    "Requires approved test fixture",
  );
  const loginKey = "browser." + randomUUID(),
    password = randomBytes(24).toString("hex");

  function fixture(mode: string) {
    execFileSync(
      process.execPath,
      ["--conditions=react-server", "tests/smoke/fixture.mts", loginKey, mode],
      {
        input: mode === "create" ? password : "",
        stdio: ["pipe", "ignore", "ignore"],
      },
    );
  }
  fixture("create");
  try {
    const id = page.getByLabel("Login ID"),
      secret = page.getByLabel("Password", { exact: true }),
      submit = page.getByRole("button", { name: "Sign in" });
    await page.goto("/login?next=https://invalid.example");
    await submit.click();
    await expect(id).toBeFocused();
    await id.fill(loginKey);
    await submit.click();
    await expect(secret).toBeFocused();
    async function login(value: string) {
      await id.fill(loginKey);
      await secret.fill(value);
      await submit.click();
    }
    await login("wrong");
    await expect(page.locator("form").getByRole("alert")).toContainText(
      "Sign-in failed",
    );
    await login(password);
    await expect(page).toHaveURL("http://127.0.0.1:3187/");
    // A new employee is greeted once.
    await page.getByRole("button", { name: "Start working" }).click();
    await expect(page.getByRole("heading", { name: /^Hello/ })).toBeVisible();
    await page.reload();

    await expect(page.getByRole("heading", { name: /^Hello/ })).toBeVisible();
    await expect(page.getByText("You are all caught up")).toBeVisible();
    const width = page.viewportSize()!.width;
    for (const w of width < 768 ? [320, 768] : [1280]) {
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto("/my-complaints");
      await expect(
        page
          .getByRole("heading", { name: "My complaints", exact: true })
          .first(),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.goto("/notifications");
      await expect(page).toHaveURL("http://127.0.0.1:3187/");
      await expect(page.getByRole("heading", { name: /^Hello/ })).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({ path: "private/home-" + w + ".png" });
      if (w === 320) {
        const menu = page.getByRole("button", { name: "Menu", exact: true });
        await menu.press("Enter");
        await page.keyboard.press("Escape");
        await expect(menu).toBeFocused();
        await menu.click();
      }
      if (w !== 768) {
        const response = Promise.withResolvers<void>();
        await page.route(
          /\/account(\?|$)/,
          async (route) => {
            await response.promise;
            await route.continue();
          },
          { times: 1 },
        );
        try {
          await page.getByRole("button", { name: /^Profile menu/ }).click();
          await page.getByRole("link", { name: "Profile" }).click();
          await expect(page.getByText("Your access")).toBeVisible();
          await expect(page.getByText(/Loading GreenFuel CRM/i)).toHaveCount(0);
        } finally {
          response.resolve();
        }
        await expect(page).toHaveURL(/\/account$/);
        await expect(
          page.getByRole("heading", { name: "Account" }),
        ).toBeVisible();
        if (w === 320)
          await expect(
            page.getByRole("navigation", { name: "Workspace" }),
          ).toBeHidden();
        await page.goto("/");
      } else await expect(page.getByRole("navigation")).toBeVisible();
    }
    const cookie = (await context.cookies()).find(
      (c) => c.name === "greenfuel_session",
    );
    expect(
      Boolean(
        cookie?.httpOnly && cookie.secure && cookie.sameSite === "Strict",
      ),
    ).toBe(true);
    await page.goto("/login");
    await expect(page).toHaveURL("http://127.0.0.1:3187/");
    await page.getByRole("button", { name: /^Profile menu/ }).click();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    if (cookie) await context.addCookies([cookie]);
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login$/);
    await login(password);
    await expect(page).toHaveURL("http://127.0.0.1:3187/");
    fixture("disable");
    await page.reload();
    await expect(page).toHaveURL(/\/login$/);
    await login(password);
    await expect(page.locator("form").getByRole("alert")).toContainText(
      "Sign-in failed",
    );
  } finally {
    fixture("disable");
  }
});
