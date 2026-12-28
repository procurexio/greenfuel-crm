import { it, vi, expect } from "vitest";
import { existsSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { adminFixture } from "./fixture";
import { setup, toRepair } from "./scenario";
import { phonePhoto } from "../photo";
import { alerts, markRead } from "@/features/alerts/service";
import { changeEmployee } from "@/features/employees/service";
import { changePlant } from "@/features/plants/service";
import { authenticate } from "@/features/auth/server/service";
import {
  addNote,
  addPhoto,
  photo,
  room,
  person,
  searchCases,
} from "@/features/cases/service";
import { transaction } from "@/features/auth/server/repository";
import { maxPhotos } from "@/features/cases/schemas";
vi.mock("server-only", () => ({}));
const see = (token: string, id: string) =>
  transaction(async (tx) => room(tx, await person(tx, token), id));
it("shares photos, notes, search and alerts only with the people on a case", async () => {
  const folder = mkdtempSync(join(tmpdir(), "crm-photos-"));
  process.env.CRM_STORAGE_DIR = folder;
  await adminFixture(async (admin, local) => {
    const t = await setup(admin, local);
    const serial = t.tag + "-1";
    const id = await t.intake({
      mode: "register",
      serial,
      modelId: t.modelId,
      phone: "98765" + String(Date.now()).slice(-5),
    });
    const phone = (
      (await t.db.complaint.findUniqueOrThrow({ where: { id } }))
        .details as Record<string, string>
    ).phone;
    // Another plant's administrator and an engineer without this case.
    const plantId = await changePlant(admin, {
      kind: "create",
      code: "Q" + t.tag,
      name: "Other " + t.tag,
    });
    const outsider = async (role: string, plant: string) => {
      const loginKey = crypto.randomUUID(),
        password = crypto.randomUUID();
      await changeEmployee(admin, {
        kind: "create",
        loginKey,
        displayName: loginKey,
        password,
        repeat: password,
        role,
        plantId: plant,
        email: "",
      });
      return (await authenticate({ loginKey, password }))!;
    };
    const far = await outsider("PLANT_ADMIN", plantId),
      idle = await outsider("FIELD_ENGINEER", t.plantId);

    // Nobody but the plant sees it until it is assigned.
    expect((await searchCases(t.engineer.token, serial)).hits).toEqual([]);
    await t.assign(id);
    const first = await alerts(t.engineer.token);
    expect(first.items[0]).toMatchObject({
      title: "New complaint assigned to you",
      href: "/my-complaints?id=" + id,
      read: false,
    });
    await markRead(t.engineer.token, { id: first.items[0].id });
    expect((await alerts(t.engineer.token)).unread).toBe(first.unread - 1);

    // Search finds it by serial, name, phone and number. Each person lands on their own page.
    const { reference } = await t.row(id);
    for (const q of [serial.toLowerCase(), t.tag, phone, reference])
      expect((await searchCases(t.engineer.token, q)).hits[0]).toMatchObject({
        id,
        href: "/my-complaints?id=" + id,
      });
    expect((await searchCases(local, serial)).hits[0].href).toBe(
      "/complaints?id=" + id,
    );
    for (const token of [far, idle, t.team.token, t.brc.token]) {
      expect((await searchCases(token, serial)).hits).toEqual([]);
      await expect(see(token, id)).rejects.toThrow("Access denied");
      await expect(addNote(token, { id, body: "x" })).rejects.toThrow();
      await expect(
        addPhoto(token, { complaint: id, kind: "fault" }, phonePhoto),
      ).rejects.toThrow();
    }
    expect((await searchCases(local, "%")).hits).toEqual([]);

    // Photos become numbered files in the folder of the case, without phone details.
    const add = (token: string, kind: string) =>
      addPhoto(token, { complaint: id, kind }, phonePhoto);
    await add(t.engineer.token, "fault");
    await Promise.all([
      add(t.engineer.token, "serial"),
      add(t.engineer.token, "serial"),
    ]);
    const year = (await t.row(id)).registeredAt.getUTCFullYear();
    const place = join(folder, "cases", String(year), reference);
    expect(readdirSync(place).sort()).toEqual([
      "001-fault.jpg",
      "002-serial.jpg",
      "003-serial.jpg",
    ]);
    await expect(add(t.engineer.token, "repair")).rejects.toThrow("cannot be");
    await expect(
      addPhoto(
        t.engineer.token,
        { complaint: id, kind: "fault" },
        Buffer.from("<script>"),
      ),
    ).rejects.toThrow("not a photo");
    expect(readdirSync(place)).toHaveLength(3);
    const view = await see(t.engineer.token, id);
    expect(view.photos.map((p) => p.kind)).toEqual([
      "fault",
      "serial",
      "serial",
    ]);
    const saved = Buffer.from(await photo(local, view.photos[0].id));
    expect(saved.includes("SECRET")).toBe(false);
    for (const token of [far, idle, "x".repeat(43)])
      await expect(photo(token, view.photos[0].id)).rejects.toThrow(
        "Access denied",
      );
    // A file that was changed on the server is refused.
    writeFileSync(join(place, "001-fault.jpg"), phonePhoto);
    await expect(photo(local, view.photos[0].id)).rejects.toThrow("changed");

    // Cases of other suites may just have become overdue for this administrator. Take those first.
    while ((await alerts(local)).unread) await markRead(local, {});
    // Notes reach the others, not the author.
    await addNote(t.engineer.token, { id, body: " Need a new fan " });
    const before = (await alerts(t.engineer.token)).unread;
    expect((await alerts(local)).items[0]).toMatchObject({
      title: "New note",
      href: "/complaints?id=" + id,
    });
    await addNote(local, { id, body: "Ordered" });
    expect((await alerts(t.engineer.token)).unread).toBe(before + 1);
    expect((await see(local, id)).notes.map((n) => [n.body, n.own])).toEqual([
      ["Need a new fan", false],
      ["Ordered", true],
    ]);
    // IT follows the case without taking part.
    expect(await see(admin, id)).toMatchObject({ kinds: [], canWrite: false });
    await expect(addNote(admin, { id, body: "x" })).rejects.toThrow("Notes");

    // After handover the plant roles see it on their own pages.
    const repair = await toRepair(t, id, serial);
    expect((await searchCases(t.brc.token, serial)).hits).toEqual([]);
    await repair.handover();
    expect((await searchCases(t.brc.token, serial)).hits[0].href).toMatch(
      /^\/incoming\?id=/,
    );
    expect((await searchCases(t.team.token, serial)).hits[0].href).toMatch(
      /^\/returns\?id=/,
    );
    expect((await searchCases(t.brc.token, phone)).hits).toEqual([]);
    expect((await see(t.brc.token, id)).kinds).toContain("repair");
    await add(t.brc.token, "repair");
    const titles = (list: { items: { title: string }[] }) =>
      list.items.map((i) => i.title);
    expect(titles(await alerts(t.brc.token))).toContain(
      "New product for repair",
    );
    expect(titles(await alerts(t.team.token))).toContain("Product to bring in");
    expect(titles(await alerts(local))).toContain(
      "Plant repair needs your approval",
    );

    // The limit holds, and a refused photo leaves no file.
    const next = (await see(local, id)).photos.length;
    for (let n = next; n < maxPhotos; n++) await add(local, "other");
    await expect(add(local, "other")).rejects.toThrow("limit");
    expect(readdirSync(place)).toHaveLength(maxPhotos);
    expect((await see(local, id)).kinds).toEqual([]);

    // Photos and notes cannot be rewritten, not even by the application itself.
    await expect(
      t.db.$executeRaw`UPDATE case_note SET body='x' WHERE false`,
    ).rejects.toThrow();
    await expect(
      t.db.$executeRaw`DELETE FROM case_photo WHERE false`,
    ).rejects.toThrow();
    expect(existsSync(join(folder, "cases"))).toBe(true);
  });
});
