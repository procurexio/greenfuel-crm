import { it, expect, vi } from "vitest";
import { modelCommand } from "@/features/products/schemas";
import { directoryScope, permits } from "@/features/auth/server/policy";
vi.mock("server-only", () => ({}));
it("keeps catalog codes stable", () => {
  const data = { kind: "create", name: "Synthetic", code: " qa-1 " };
  expect(modelCommand.parse(data)).toMatchObject({ code: "QA-1" });
  expect(modelCommand.safeParse({ ...data, code: " " }).success).toBe(false);
  expect(
    modelCommand.safeParse({ ...data, kind: "edit", id: crypto.randomUUID() })
      .success,
  ).toBe(false);
});
it.each(["FIELD_ENGINEER", "PLANT_TEAM", "BRC"] as const)(
  "denies standalone catalog access for %s",
  (role) => {
    const actor = {
      active: true,
      id: "user",
      displayName: "Synthetic",
      grants: [{ role, plantId: "test" }],
    };
    expect(directoryScope(actor, "models.read")).toBeNull();
    expect(permits(actor, "models.manage")).toBe(false);
  },
);
