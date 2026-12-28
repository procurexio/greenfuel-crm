import { expect, it, vi } from "vitest";
import { clean, frames } from "@/lib/server/errors";
import {
  permits,
  hasAccountAccess,
  directoryScope,
} from "@/features/auth/server/policy";
import { navigation } from "@/config/navigation";
vi.mock("server-only", () => ({}));
it("keeps no personal data or secrets in a recorded error", () => {
  const text = clean(
    'Unique "Ravi Kumar" at postgresql://app:pass@host/db for ravi@example.invalid, 9811122233, ' +
      "0e4a33f8-c8cb-4bbe-8370-4bfc9673e775 " +
      "x".repeat(43),
    500,
  );
  for (const secret of ["Ravi", "pass", "ravi@", "98111", "0e4a", "xxxx"])
    expect(text).not.toContain(secret);
  expect(text).toContain("Unique <value>");
});
it("shows places in the code without folders of the server", () => {
  const trace = frames(
    "Error: secret 123\n    at save (C:\\Users\\Someone\\crm\\src\\a.ts:3:4)\n    at file:///srv/crm/b.js:1:2",
  );
  expect(trace).toBe("save a.ts:3:4\nb.js:1:2");
});
it("gives a developer the system pages and nothing about cases", () => {
  const developer = {
    id: "dev",
    active: true,
    displayName: "Developer",
    grants: [{ role: "DEVELOPER" as const, plantId: null }],
  };
  expect(hasAccountAccess(developer)).toBe(true);
  expect(permits(developer, "system.read")).toBe(true);
  expect(permits(developer, "access.manage")).toBe(false);
  for (const right of [
    "complaints.read",
    "staff.manage",
    "units.read",
  ] as const)
    expect(directoryScope(developer, right)).toBeNull();
  expect(navigation(developer).map((i) => i.href)).toEqual([
    "/system",
    "/activity",
    "/account",
  ]);
  // A developer tied to a plant, or a plant role without one, is not a valid account.
  expect(
    hasAccountAccess({
      ...developer,
      grants: [{ role: "DEVELOPER", plantId: "a" }],
    }),
  ).toBe(false);
});
