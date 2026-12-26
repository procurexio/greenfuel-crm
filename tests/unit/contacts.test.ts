import { it, expect } from "vitest";
import { customerCommand } from "@/features/customers/schemas";
import { dealerCommand } from "@/features/dealers/schemas";
it("requires explicit dealer routing and normalizes stable codes", () => {
  const data = { name: "Synthetic", code: " qa-1 ", action: "save" };
  expect(dealerCommand.safeParse(data).success).toBe(false);
  expect(
    dealerCommand.parse({ ...data, plantId: crypto.randomUUID() }),
  ).toMatchObject({ code: "QA-1" });
});
it("rejects invalid customer links and malformed contact addresses", () => {
  const data = {
    action: "save",
    kind: "COMPANY",
    name: "Synthetic",
    plants: [],
  };
  expect(customerCommand.safeParse(data).success).toBe(true);
  expect(customerCommand.safeParse({ ...data, email: "invalid" }).success).toBe(
    false,
  );
  expect(customerCommand.safeParse({ ...data, plants: ["bad"] }).success).toBe(
    false,
  );
});
