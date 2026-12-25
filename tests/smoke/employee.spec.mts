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
    await page.goto("/login?returnUrl=https://invalid.example");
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
    await expect(page).toHaveURL("http://127.0.0.1:3187/account");
    await page.reload();
    await expect(page.getByText("Field Engineer · Synthetic")).toBeVisible();
    const cookie = (await context.cookies()).find(
      (c) => c.name === "greenfuel_session",
    );
    expect(
      Boolean(
        cookie?.httpOnly && cookie.secure && cookie.sameSite === "Strict",
      ),
    ).toBe(true);
    await page.goto("/login");
    await expect(page).toHaveURL(/\/account$/);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    if (cookie) await context.addCookies([cookie]);
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login$/);
    await login(password);
    await expect(page).toHaveURL(/\/account$/);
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
