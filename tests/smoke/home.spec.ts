import { expect, test } from "@playwright/test";
test("serves the local application shell", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { name: "GreenFuel CRM" }),
  ).toBeVisible();
  await expect(
    page.getByText("Local development", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
  await page.getByRole("link", { name: "Employee sign-in" }).click();
  await expect(
    page.getByRole("heading", { name: "Employee sign-in" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /register|sign up/i }),
  ).toHaveCount(0);
});
