import { it, expect } from "vitest";
import { command } from "@/features/employees/schemas";
import { randomUUID } from "node:crypto";
it("normalizes employee contacts and rejects malformed access commands", () => {
  const id = randomUUID();
  const edit = {
    id,
    kind: "edit",
    loginKey: " NAME ",
    email: " QA@Example.invalid ",
    displayName: " Name ",
  };
  expect(command.parse(edit)).toMatchObject({
    email: "qa@example.invalid",
    loginKey: "name",
    displayName: "Name",
  });
  for (const input of [
    { ...edit, email: "bad" },
    { ...edit, loginKey: "bad user" },
    { kind: "role", id, plantId: id, role: "APPLICATION_ADMIN" },
    { kind: "role", id, plantId: id, role: "DEVELOPER" },
    { kind: "grant", id, plantId: id, role: "BRC" },
    { kind: "reset", id },
  ])
    expect(command.safeParse(input).success).toBe(false);
});
