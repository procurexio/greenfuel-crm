import { it, expect, vi } from "vitest";
import { permits, mayManage } from "@/features/auth/server/policy";
import type { Grant, Identity } from "@/features/auth/identity";
vi.mock("server-only", () => ({}));
function actor(
  role: Grant["role"],
  plantId: string | null = "north",
): Identity {
  return {
    id: "alex",
    displayName: "Alex",
    active: true,
    grants: [{ role, plantId }],
  };
}
const admin = actor("APPLICATION_ADMIN", null);
it("rejects missing, disabled and malformed identities", () => {
  expect(permits(null, "access.manage")).toBe(false);
  expect(permits({ ...admin, active: false }, "access.manage")).toBe(false);
  expect(permits(actor("APPLICATION_ADMIN"), "access.manage")).toBe(false);
  expect(permits(actor("PLANT_ADMIN", null), "rtp.decide")).toBe(false);
  expect(permits(admin, "unknown" as never)).toBe(false);
});
it("separates global governance from plant writes", () => {
  expect(permits(admin, "audit.read")).toBe(true);
  expect(permits(admin, "rtp.decide", { plantId: "north" })).toBe(false);
  expect(permits(actor("PLANT_ADMIN"), "access.manage")).toBe(false);
  expect(
    permits(actor("PLANT_ADMIN"), "dispatch.record", { plantId: "north" }),
  ).toBe(false);
});
it.each([
  ["PLANT_ADMIN", "rtp.decide"],
  ["PLANT_TEAM", "receipt.record"],
  ["BRC", "dispatch.record"],
] as const)("requires matching scope for %s", (role, permission) => {
  expect(permits(actor(role), permission, { plantId: "north" })).toBe(true);
  expect(permits(actor(role), permission, { plantId: "south" })).toBe(false);
  expect(permits(actor(role), permission)).toBe(false);
});
it("rejects transferred visits and other plants", () => {
  const engineer = actor("FIELD_ENGINEER");
  expect(
    permits(engineer, "visits.record", {
      plantId: "north",
      assignedEngineerId: "alex",
    }),
  ).toBe(true);
  expect(
    permits(engineer, "visits.record", {
      plantId: "north",
      assignedEngineerId: "pat",
    }),
  ).toBe(false);
  expect(
    permits(engineer, "visits.record", {
      plantId: "south",
      assignedEngineerId: "alex",
    }),
  ).toBe(false);
  expect(
    permits(engineer, "spares.record", {
      plantId: "north",
      assignedEngineerId: "alex",
    }),
  ).toBe(false);
});
it("blocks self changes, global administrator removal and escalation", () => {
  expect(mayManage(admin, "alex", false)).toBe(false);
  expect(mayManage(admin, "pat", true)).toBe(false);
  expect(mayManage(actor("PLANT_ADMIN"), "pat", false)).toBe(false);
  expect(mayManage(admin, "pat", false)).toBe(true);
});

import { navigation } from "@/config/navigation";
it("limits navigation to live employee pages", () => {
  for (const u of [
    admin,
    actor("PLANT_ADMIN"),
    actor("FIELD_ENGINEER"),
    actor("PLANT_TEAM"),
    actor("BRC"),
  ])
    expect(navigation(u).map((i) => i.href)).toEqual(
      u === admin
        ? [
            "/",
            "/account",
            "/returns",
            "/complaints",
            "/complaints/pending",
            "/complaints/rtp",
            "/calendar",
            "/reports",
            "/notifications",
            "/activity",
            "/administration/models",
            "/administration/units",
            "/administration/customers",
            "/administration/dealers",
            "/administration/zones",
            "/administration/states",
            "/administration/plants",
            "/administration/employees",
            "/administration/app",
          ]
        : u.grants[0].role === "PLANT_ADMIN"
          ? [
              "/",
              "/account",
              "/returns",
              "/complaints",
              "/complaints/pending",
              "/complaints/rtp",
              "/calendar",
              "/reports",
              "/notifications",
              "/activity",
              "/administration/models",
              "/administration/units",
              "/administration/customers",
              "/administration/dealers",
              "/administration/employees",
            ]
          : u.grants[0].role === "FIELD_ENGINEER"
            ? ["/", "/account", "/my-complaints", "/calendar"]
            : [
                "/",
                "/account",
                u.grants[0].role === "BRC" ? "/incoming" : "/returns",
              ],
    );
  for (const u of [
    null,
    { ...admin, active: false },
    actor("PLANT_ADMIN", null),
    actor("APPLICATION_ADMIN"),
    { ...admin, grants: [] },
  ])
    expect(navigation(u)).toHaveLength(0);
});
