import { it, vi, expect } from "vitest";
import { adminFixture } from "./fixture";
import { setup } from "./scenario";
import { alerts } from "@/features/alerts/service";
import { calendar } from "@/features/calendar/service";
import { addNote, searchCases } from "@/features/cases/service";
import { lookup } from "@/features/complaints/repository";
import { work } from "@/features/journey/repository";
import { changeModel, productModels } from "@/features/products/service";
vi.mock("server-only", () => ({}));
it("reads long lists page by page without losing or repeating a row", async () => {
  await adminFixture(async (admin, local) => {
    const t = await setup(admin, local);
    const ids: string[] = [];
    for (let i = 0; i < 12; i++)
      ids.push(
        await t.intake({
          mode: "register",
          serial: t.tag + "-" + i,
          modelId: t.modelId,
        }),
      );
    // One closed case. It comes after every open one.
    await t.assign(ids[11]);
    await t.visit(ids[11], { ...t.fixed, observedSerial: t.tag + "-11" });
    await t.close(ids[11]);

    const one = await searchCases(local, t.tag);
    const two = await searchCases(local, t.tag, "2");
    expect([one.hits.length, one.more]).toEqual([8, true]);
    expect([two.hits.length, two.more]).toEqual([4, false]);
    const found = [...one.hits, ...two.hits].map((h) => h.id);
    expect(new Set(found).size).toBe(12);
    expect(found.at(-1)).toBe(ids[11]);
    expect((await searchCases(local, t.tag, "3")).hits).toEqual([]);
    expect((await searchCases(local, t.tag, "nonsense")).page).toBe(1);

    // The same customer name twelve times over two pages.
    const first = await lookup(local, t.plantId, "customer", t.tag);
    const second = await lookup(local, t.plantId, "customer", t.tag, 2);
    expect([first.customers.length, first.more]).toEqual([10, true]);
    expect([second.customers.length, second.more]).toEqual([2, false]);
    expect(
      new Set([...first.customers, ...second.customers].map((c) => c.id)).size,
    ).toBe(12);

    for (let i = 0; i < 12; i++)
      await addNote(local, { id: ids[0], body: "Note " + i });
    await t.assign(ids[0]);
    for (let i = 0; i < 12; i++)
      await addNote(local, { id: ids[0], body: "Again " + i });
    const newest = await alerts(t.engineer.token);
    const older = await alerts(t.engineer.token, "2");
    expect([newest.items.length, newest.more]).toEqual([10, true]);
    expect(older.page).toBe(2);
    expect(older.unread).toBe(newest.unread);
    expect(
      older.items.some((o) => newest.items.some((n) => n.id === o.id)),
    ).toBe(false);

    // One created event and eleven edits.
    for (let i = 0; i < 11; i++)
      await changeModel(admin, {
        kind: "edit",
        id: t.modelId,
        name: t.tag + " " + i,
        description: "",
      });
    const recent = await productModels(admin, { id: t.modelId });
    const rest = await productModels(admin, { id: t.modelId, log: "2" });
    // One row more than a page tells the screen that there is a next one.
    expect(recent.events).toHaveLength(11);
    expect(rest.events.map((e) => e.action)).toEqual([
      "model.edit",
      "model.create",
    ]);

    expect((await calendar(local, { page: "999" })).engineers).toEqual([]);
    const all = [];
    for (let page = 1; ; page++) {
      const c = await calendar(local, { page: String(page) });
      all.push(...c.engineers.map((e) => e.id));
      if (!c.more) break;
    }
    expect(all).toContain(t.engineer.id);
    expect(new Set(all).size).toBe(all.length);
    expect((await work(local, "2")).batch).toBe(2);
  });
});
