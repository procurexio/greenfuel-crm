import { it, expect, vi } from "vitest";
import { loginSchema, employeeSchema } from "@/features/auth/schemas";
import { hashPassword, verifyPassword } from "@/features/auth/server/password";
import {
  resolveIdentity,
  issueSession,
  digestToken,
} from "@/features/auth/server/session";
import { reserveAttempt } from "@/features/auth/server/throttle";
import { cookieOptions } from "@/features/auth/server/config";
vi.mock("server-only", () => ({}));

it.each([
  {},
  null,
  { loginKey: "", password: "p" },
  { loginKey: "x", password: "" },
  { loginKey: "a b", password: "p" },
  { loginKey: "x", password: "p", role: "APPLICATION_ADMIN" },
  { loginKey: "x", password: "x".repeat(257) },
])("rejects invalid login fields", (input) => {
  expect(loginSchema.safeParse(input).success).toBe(false);
});
it("normalizes the login key only", () => {
  expect(
    loginSchema.parse({ loginKey: " Alex.1 ", password: " secret " }),
  ).toEqual({ loginKey: "alex.1", password: " secret " });
  expect(
    loginSchema.parse({ loginKey: " A+B@Example.com ", password: "p" }),
  ).toEqual({ loginKey: "a+b@example.com", password: "p" });
});
it("never accepts global grants or injected actor IDs on provisioning", () => {
  const employee = {
    loginKey: "alex",
    displayName: "Alex",
    plantId: "42ca9e51-3fec-4ce8-81e2-d7894f7fb776",
    role: "BRC",
    password: "synthetic-only-example",
  };
  expect(employeeSchema.safeParse(employee).success).toBe(true);
  expect(
    employeeSchema.safeParse({ ...employee, role: "APPLICATION_ADMIN" })
      .success,
  ).toBe(false);
  expect(
    employeeSchema.safeParse({ ...employee, grantedBy: employee.plantId })
      .success,
  ).toBe(false);
});
it("salts credentials and rejects incorrect or malformed verifiers", async () => {
  const example = "synthetic password";
  const hash = await hashPassword(example);
  expect(hash).not.toBe(await hashPassword(example));
  expect(await verifyPassword(example, hash)).toBe(true);
  expect(await verifyPassword("wrong", hash)).toBe(false);
  expect(await verifyPassword(example, "invalid")).toBe(false);
}, 20000);
it("uses distinct opaque cookies with digest-only lookup", () => {
  const session = issueSession();
  expect(digestToken(session.token)).toBe(session.tokenDigest);
  expect(session.token).not.toBe(issueSession().token);
  expect(digestToken(session.tokenDigest)).toBeNull();
  expect(cookieOptions).toMatchObject({
    httpOnly: true,
    sameSite: "strict",
    path: "/",
  });
});
it("rejects revoked, expired, inactive and grantless sessions", () => {
  const user = {
    id: "alex",
    displayName: "Alex",
    active: true,
    grants: [{ role: "BRC" as const, plantId: "one" }],
  };
  const session = { expiresAt: new Date(200), revokedAt: null, user };
  expect(resolveIdentity(session, 100)).toEqual(user);
  expect(resolveIdentity(null, 100)).toBeNull();
  expect(resolveIdentity(session, 200)).toBeNull();
  expect(
    resolveIdentity({ ...session, revokedAt: new Date(90) }, 100),
  ).toBeNull();
  expect(
    resolveIdentity({ ...session, user: { ...user, active: false } }, 100),
  ).toBeNull();
  expect(
    resolveIdentity({ ...session, user: { ...user, grants: [] } }, 100),
  ).toBeNull();
});
it("limits concurrent hashing and repeated attempts", () => {
  const first = reserveAttempt("test"),
    second = reserveAttempt("test");
  expect(reserveAttempt("other")).toBeNull();
  first?.();
  second?.();
  for (let i = 0; i < 3; i++) reserveAttempt("test")?.();
  expect(reserveAttempt("test")).toBeNull();
});
