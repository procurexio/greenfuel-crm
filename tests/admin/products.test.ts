import { it, vi, expect } from "vitest";
import { adminFixture, browserCheck, capture } from "./fixture";
import { productModels, changeModel } from "@/features/products/service";
import { database } from "@/lib/server/database";
vi.mock("server-only", () => ({}));
it("preserves global catalog authority, history and read-only references", async () => {
  await adminFixture(async (token, plant) => {
    const db = database();
    const code = "QA-" + crypto.randomUUID().slice(0, 8).toUpperCase();
    const entry = {
      code,
      name: "Synthetic model",
      kind: "create",
      description: "Synthetic reference",
    };
    await expect(productModels("", {})).rejects.toThrow("Access denied");
    await expect(productModels(plant, { new: "1" })).rejects.toThrow(
      "Access denied",
    );
    await expect(changeModel(plant, entry)).rejects.toThrow("Access denied");
    const id = await changeModel(token, entry);
    await expect(
      changeModel(token, { ...entry, code: code.toLowerCase() }),
    ).rejects.toMatchObject({ code: "P2002" });
    const edit = { id, kind: "edit", name: "Synthetic revised" };
    for (const input of [
      edit,
      { id, kind: "deactivate" },
      { id, kind: "activate" },
    ])
      await expect(changeModel(plant, input)).rejects.toThrow("Access denied");
    await changeModel(token, edit);
    await changeModel(token, { kind: "deactivate", id });
    const detail = await productModels(plant, { id });
    expect(detail.events).toEqual([]);
    expect(detail.model).toMatchObject({
      active: false,
      code,
      name: edit.name,
    });
    expect(
      (await productModels(plant, { q: code, status: "inactive" })).count,
    ).toBe(1);
    await changeModel(token, { kind: "activate", id });
    expect((await productModels(token, { id })).events).toHaveLength(4);
    for (let n = 0; n < 10; n++)
      await changeModel(token, { ...entry, code: code + "-" + n });
    expect(
      (await productModels(plant, { q: code, page: 2, sort: "name" })).rows,
    ).toHaveLength(1);
    await expect(
      db.productModel.update({ where: { id }, data: { code: "FORBIDDEN" } }),
    ).rejects.toThrow();
    await expect(
      db.productModel.deleteMany({ where: { id: crypto.randomUUID() } }),
    ).rejects.toThrow();
    await expect(
      db.$transaction(async (tx) => {
        await tx.productModel.update({
          where: { id },
          data: { name: "Rollback" },
        });
        await tx.auditEvent.create({
          data: { action: "model.edit", productModelId: crypto.randomUUID() },
        });
      }),
    ).rejects.toMatchObject({ code: "P2003" });
    expect((await productModels(token, { id })).model?.name).toBe(edit.name);
    await browserCheck(
      token,
      plant,
      "/administration/models",
      async (page, width) => {
        await page.getByText("Product Model directory").waitFor();
        await capture(page, "models");
        await page.getByText("+ Add Product Model").click();
        await page
          .getByRole("heading", { name: "Add product model" })
          .waitFor();
        await page.locator('input[name="code"]').fill(code + "-UI-" + width);
        await page.getByLabel("Model name").fill("Synthetic model");
        await page.getByText("Create model", { exact: true }).click();
        await page.getByText("Recent activity").waitFor();
        await capture(page, "model");
        await page.getByText("Deactivate model", { exact: true }).click();
        await page.getByText("Confirm deactivate model").click();
        await page.getByText("Inactive", { exact: true }).waitFor();
      },
    );
  });
});
