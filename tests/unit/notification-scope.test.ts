import { expect, it, vi } from "vitest";
import {
  deliveries,
  changeMail,
} from "@/features/notifications/server/management";
import { recipients } from "@/features/notifications/server/routing";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  findMany: vi.fn(async () => []),
  users: vi.fn(async () => [
    { id: "a", email: "one@example.invalid" },
    { id: "b", email: "ONE@example.invalid" },
    { id: "c", email: null },
  ]),
}));
vi.mock("@/features/auth/server/service", () => ({
  directoryActor: async () => ({
    actor: { id: "admin" },
    scope: { global: false, ids: ["north"] },
  }),
}));
vi.mock("@/features/auth/server/repository", () => ({
  transaction: (work: (tx: unknown) => Promise<unknown>) =>
    work({
      emailDelivery: { findMany: mocks.findMany },
      mailPolicy: { findMany: async () => [] },
    }),
}));
it("keeps search and event filters inside the plant and complaint boundary", async () => {
  await deliveries("session", { q: "other", type: "catalog" });
  expect(mocks.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: expect.objectContaining({
        plantId: { in: ["north"] },
        complaint: { plantId: { in: ["north"] } },
        eventType: { not: "catalog" },
      }),
    }),
  );
  await expect(
    changeMail("session", { action: "retry", id: crypto.randomUUID() }),
  ).rejects.toThrow();
  const invalid = await deliveries("session", {
    page: "-1",
    status: ["SENT", "FAILED"],
  });
  expect(invalid.invalidFilters).toBe(true);
  expect(invalid.f.page).toBe(1);
  expect(invalid.global).toBe(false);
});
it("deduplicates mailboxes, retains missing addresses and requires named ownership", async () => {
  const db = {
    complaint: {
      findFirst: async () => ({
        plantId: "north",
        assignments: [],
        requests: [],
      }),
    },
    appUser: { findMany: mocks.users },
  } as unknown as Parameters<typeof recipients>[0];
  expect(await recipients(db, "case", "pickup")).toEqual([]);
  expect(await recipients(db, "case", "return.handover")).toEqual([]);
  const list = await recipients(db, "case", "dealer.submit");
  expect(list.map((r) => r.emailSnapshot)).toEqual([
    "one@example.invalid",
    null,
  ]);
  expect(mocks.users).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        active: true,
        OR: [
          {
            memberships: {
              some: { plantId: "north", role: "PLANT_ADMIN", endedAt: null },
            },
          },
        ],
      },
    }),
  );
});
