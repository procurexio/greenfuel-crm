import { it, expect } from "vitest";
import { plantCommand } from "@/features/plants/schemas";
import { directory } from "@/features/admin/schemas";
it("normalizes codes and refuses unsafe plant requests", () => {
  expect(
    plantCommand.parse({ kind: "create", name: " A ", code: " a1 " }),
  ).toEqual({ kind: "create", code: "A1", name: "A" });
  for (const input of [
    { kind: "create", code: " ", name: "a" },
    { kind: "edit", id: "invalid" },
    { kind: "delete" },
  ])
    expect(plantCommand.safeParse(input).success).toBe(false);
  expect(directory.safeParse({ page: "-2" }).success).toBe(false);
});
