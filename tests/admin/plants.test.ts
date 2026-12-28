import { it, vi, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { adminFixture, browserCheck, capture } from "./fixture";
import { changePlant, plants } from "@/features/plants/service";
import { database } from "@/lib/server/database";
vi.mock("server-only", () => ({}));
it("protects plant reads and mutations, lifecycle, audits and responsive UI", async () => {
  await adminFixture(async (token, worker) => {
    const db = database();
    const data = {
      kind: "create",
      name: "Synthetic assembly",
      code: "QA-" + randomUUID().slice(0, 8),
    };
    await expect(changePlant(worker, data)).rejects.toThrow("Access denied");
    await expect(plants("", {})).rejects.toThrow("Access denied");
    const id = await changePlant(token, data);
    await expect(changePlant(token, data)).rejects.toMatchObject({
      code: "P2002",
    });
    await changePlant(token, {
      ...data,
      id,
      kind: "edit",
      name: "Synthetic operations",
    });
    await changePlant(token, { id, kind: "deactivate" });
    expect(
      (await plants(token, { q: data.code, status: "inactive" })).count,
    ).toBe(1);
    await changePlant(token, { id, kind: "activate" });
    const record = (await plants(token, { id })).plant;
    expect(record?.events).toHaveLength(4);
    expect(record?.name).toBe("Synthetic operations");
    const linked = await db.plant.findUniqueOrThrow({
      where: { code: "TEST" },
    });
    await expect(
      changePlant(token, { id: linked.id, kind: "deactivate" }),
    ).rejects.toThrow("Close open complaints");
    await expect(
      db.plant.deleteMany({ where: { id: randomUUID() } }),
    ).rejects.toThrow();
    await expect(
      db.$transaction(async (tx) => {
        await tx.plant.update({ where: { id }, data: { name: "rollback" } });
        await tx.auditEvent.create({
          data: { action: "plant.edit", plantId: randomUUID() },
        });
      }),
    ).rejects.toMatchObject({ code: "P2003" });
    expect((await plants(token, { id })).plant?.name).toBe(record?.name);
    await browserCheck(
      token,
      worker,
      "/administration/plants",
      async (page, width) => {
        await page.getByText("Plant directory").waitFor();
        await capture(page, "plants");
        await page.getByText("+ Add Plant").click();
        await page.getByLabel("Plant code").fill(data.code + "-" + width);
        await page.getByLabel("Plant name").fill("Synthetic workshop");
        await page.getByRole("button", { name: "Create plant" }).click();
        await page.getByText("Recent activity").waitFor({ timeout: 8000 });
        await capture(page, "plant");
        await page.getByText("Deactivate plant", { exact: true }).click();
        await page.getByText("Confirm deactivate plant").click();
        await page
          .getByText("Inactive", { exact: true })
          .waitFor({ timeout: 8000 });
      },
    );
  });
});
