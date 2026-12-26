import { it, expect } from "vitest";
import { serial, unitCommand } from "@/features/product-units/schemas";
it("preserves case, leading zeros, punctuation and internal spaces", () => {
  expect(serial.parse("  00a  B_/%  ")).toBe("00a  B_/%");
  expect(serial.parse("a")).not.toBe(serial.parse("A"));
  expect(serial.parse("A".repeat(128))).toHaveLength(128);
});
it.each(["", " ", "é", "AB\t", "\nX", "a".repeat(129)])(
  "rejects invalid serial %j",
  (s) => expect(serial.safeParse(s).success).toBe(false),
);
it("rejects identity fields on edit", () =>
  expect(
    unitCommand.safeParse({
      kind: "edit",
      id: crypto.randomUUID(),
      serialDisplay: "changed",
    }).success,
  ).toBe(false));
