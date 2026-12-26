import { it, expect, vi } from "vitest";
import { directoryScope, allowGrant } from "@/features/auth/server/policy";
import { saveEmployee } from "@/app/administration/employees/actions";
import { saveDealer, saveCustomer } from "@/app/administration/contact-actions";
import { saveModel } from "@/app/administration/models/actions";
import { savePlant } from "@/app/administration/plants/actions";
import { viewer } from "@/features/auth/server/viewer";
vi.mock("server-only", () => ({}));
vi.mock("@/features/auth/server/viewer", () => ({ viewer: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (where: string) => {
    throw Error("Redirect " + where);
  },
}));
vi.mock("next/headers", () => ({
  cookies: () => {
    throw Error("Unexpected cookie read");
  },
}));
const lead = {
  id: "lead",
  active: true,
  displayName: "Synthetic",
  grants: [
    { role: "PLANT_ADMIN" as const, plantId: "a" },
    { role: "BRC" as const, plantId: "b" },
  ],
};
it("excludes plants authorized only for repairs", () => {
  for (const key of [
    "staff.manage",
    "customers.manage",
    "dealers.manage",
  ] as const) {
    const scope = directoryScope(lead, key)!;
    expect(scope.ids).toEqual(["a"]);
    expect(allowGrant(scope, "FIELD_ENGINEER", "a")).toBe(true);
    expect(allowGrant(scope, "PLANT_ADMIN", "a")).toBe(false);
    expect(allowGrant(scope, "APPLICATION_ADMIN", "a")).toBe(false);
    expect(allowGrant(scope, "BRC", "b")).toBe(false);
    expect(directoryScope({ ...lead, active: false }, key)).toBeNull();
  }
});
it("rejects direct delegated actions without administrative authority", async () => {
  vi.mocked(viewer).mockResolvedValue({ ...lead, grants: [lead.grants[1]] });
  for (const save of [saveEmployee, saveCustomer, saveDealer])
    await expect(save(new FormData())).rejects.toThrow("Redirect /");
  vi.mocked(viewer).mockResolvedValue(lead);
  await expect(saveModel(new FormData())).rejects.toThrow("Redirect /");
  await expect(savePlant(new FormData())).rejects.toThrow("Redirect /");
});
