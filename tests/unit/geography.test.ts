import { expect, it } from "vitest";
import { geographicCommand, geography } from "@/features/geography/schemas";
it("normalizes directory codes and names", () => {
  expect(
    geographicCommand.parse({
      kind: "create",
      code: " qa-01 ",
      name: " Synthetic ",
    }),
  ).toEqual({ kind: "create", code: "QA-01", name: "Synthetic" });
});
it("rejects invalid directories, empty names and attempted recoding", () => {
  expect(geography.safeParse("plant").success).toBe(false);
  expect(
    geographicCommand.safeParse({ kind: "create", name: " ", code: "A" })
      .success,
  ).toBe(false);
  expect(
    geographicCommand.safeParse({
      kind: "edit",
      id: crypto.randomUUID(),
      code: "B",
      name: "Synthetic",
    }).success,
  ).toBe(false);
});
