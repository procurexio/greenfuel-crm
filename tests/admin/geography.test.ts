import { it, vi, expect } from "vitest";
import { adminFixture, browserCheck, capture } from "./fixture";
import { changePlace, places } from "@/features/geography/service";
import { database } from "@/lib/server/database";
vi.mock("server-only", () => ({}));
for (const type of ["zone", "state"] as const) {
  it("protects and audits " + type + " administration", async () => {
    await adminFixture(async (token, worker) => {
      const code = "QA-" + crypto.randomUUID().slice(0, 8);
      const data = { kind: "create", code, name: "Synthetic region" };
      await expect(changePlace(worker, type, data)).rejects.toThrow(
        "Access denied",
      );
      const id = await changePlace(token, type, data);
      await expect(places(worker, type, { id })).rejects.toThrow(
        "Access denied",
      );
      await expect(
        changePlace(token, type, { ...data, code: code.toLowerCase() }),
      ).rejects.toMatchObject({ code: "P2002" });
      await changePlace(token, type, {
        kind: "edit",
        id,
        name: "Synthetic revision",
      });
      await changePlace(token, type, { kind: "deactivate", id });
      expect(
        (await places(token, type, { q: code, status: "inactive" })).count,
      ).toBe(1);
      await changePlace(token, type, { kind: "activate", id });
      const record = (await places(token, type, { id })).record;
      expect(record?.events).toHaveLength(4);
      expect(record?.name).toBe("Synthetic revision");
      const db = database();
      await expect(
        db.$transaction(async (tx) => {
          const args = { where: { id }, data: { name: "Rollback" } };
          if (type === "zone") await tx.zone.update(args);
          else await tx.state.update(args);
          await tx.auditEvent.create({
            data: {
              action: type + ".edit",
              [type + "Id"]: crypto.randomUUID(),
            },
          });
        }),
      ).rejects.toMatchObject({ code: "P2003" });
      expect((await places(token, type, { id })).record?.name).toBe(
        record?.name,
      );
      const title = type[0].toUpperCase() + type.slice(1);
      await browserCheck(
        token,
        worker,
        "/administration/" + type + "s",
        async (page, width) => {
          await page.getByText(title + " directory").waitFor();
          await capture(page, type + "s");
          await page.getByText("+ Add " + title).click();
          await page.getByLabel(title + " code").fill(code + "-" + width);
          await page.getByLabel(title + " name").fill("Synthetic region");
          await page.getByRole("button", { name: "Create " + type }).click();
          await page.getByText("Recent activity").waitFor();
          expect(await page.getByLabel(title + " code").isDisabled()).toBe(
            true,
          );
          await capture(page, type);
          await page.getByText("Deactivate " + type, { exact: true }).click();
          await page.getByText("Confirm deactivate " + type).click();
          await page.getByText("Inactive", { exact: true }).waitFor();
        },
      );
    });
  });
}
