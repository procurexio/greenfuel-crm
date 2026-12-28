import { it, expect, vi, beforeEach } from "vitest";
import {
  currentEmployee,
  logout,
  provisionEmployee,
  deactivateEmployee,
  authenticate,
} from "@/features/auth/server/service";
import { issueSession } from "@/features/auth/server/session";
import * as repo from "@/features/auth/server/repository";

import { allowance } from "@/lib/server/allowance";
vi.mock("@/lib/server/allowance", () => ({
  allowance: vi.fn(async () => true),
}));
it("denies exhausted shared login buckets before querying credentials", async () => {
  vi.mocked(allowance).mockResolvedValueOnce(false);
  expect(
    await authenticate({ loginKey: "Demo.User", password: "synthetic" }),
  ).toBeNull();
  expect(allowance).toHaveBeenCalledWith(
    expect.stringMatching(/^login-[a-f0-9]{5}$/),
    5,
  );
  expect(repo.credentials).not.toHaveBeenCalled();
});
vi.mock("server-only", () => ({}));
vi.mock("@/features/auth/server/repository", () => ({
  transaction: vi.fn((fn) => fn({})),
  credentials: vi.fn(),
  persistSession: vi.fn(),
  sessionOwner: vi.fn(),
  revokeSession: vi.fn(),
  audit: vi.fn(),
  newEmployee: vi.fn(),
  disableAccount: vi.fn(),
  isGlobal: vi.fn(),
}));
vi.mock("@/features/auth/server/password", () => ({
  verifyPassword: vi.fn(async () => true),
}));
const session = issueSession();
const id = "42ca9e51-3fec-4ce8-81e2-d7894f7fb776";
beforeEach(() => vi.clearAllMocks());
it("does not query storage for a malformed or absent cookie", async () => {
  expect(await currentEmployee()).toBeNull();
  expect(await currentEmployee("bad")).toBeNull();
  expect(repo.sessionOwner).not.toHaveBeenCalled();
});
it("checks storage again after logout and passes only the digest", async () => {
  vi.mocked(repo.sessionOwner)
    .mockResolvedValueOnce({
      id,
      displayName: "Test",
      active: true,
      grants: [{ role: "BRC", plantId: "one" }],
    })
    .mockResolvedValueOnce(null);
  expect((await currentEmployee(session.token))?.id).toBe(id);
  await logout(session.token);
  expect(repo.revokeSession).toHaveBeenCalledWith(session.tokenDigest);
  expect(await currentEmployee(session.token)).toBeNull();
  expect(repo.sessionOwner).toHaveBeenCalledTimes(2);
});
it("denies an account disabled between password verification and session creation", async () => {
  vi.mocked(repo.credentials).mockResolvedValueOnce({
    id,
    active: true,
    loginKey: "operator",
    passwordHash: "test-verifier",
  });
  vi.mocked(repo.persistSession).mockResolvedValueOnce(false);
  expect(
    await authenticate({ loginKey: "operator", password: "synthetic" }),
  ).toBeNull();
  expect(repo.persistSession).toHaveBeenCalledWith(
    {},
    id,
    "operator",
    "test-verifier",
    expect.any(String),
    expect.any(Date),
  );
  expect(repo.audit).toHaveBeenCalledWith({}, "session.denied", undefined, id);
});
it("shares one login budget between an email and its login ID", async () => {
  const account = {
    id,
    active: true,
    loginKey: "operator",
    passwordHash: "test-verifier",
  };
  vi.mocked(repo.credentials).mockResolvedValue(account);
  vi.mocked(repo.persistSession).mockResolvedValue(true);
  const input = { loginKey: "Operator@Example.com", password: "synthetic" };
  expect(await authenticate(input)).toEqual(expect.any(String));
  expect(repo.credentials).toHaveBeenCalledWith("operator@example.com");
  expect(allowance).toHaveBeenCalledTimes(2);
  vi.mocked(allowance).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  expect(await authenticate(input)).toBeNull();
});
it("refuses privilege escalation by a Plant Admin", async () => {
  vi.mocked(repo.sessionOwner).mockResolvedValueOnce({
    id,
    displayName: "Test",
    active: true,
    grants: [{ role: "PLANT_ADMIN", plantId: "one" }],
  });
  await expect(
    provisionEmployee(session.token, {
      role: "PLANT_ADMIN",
      plantId: crypto.randomUUID(),
      loginKey: "test.admin",
      displayName: "Synthetic",
      password: crypto.randomUUID(),
    }),
  ).rejects.toThrow("Access denied");
  expect(repo.newEmployee).not.toHaveBeenCalled();
});
it("refuses deactivation of the administrator from the service", async () => {
  vi.mocked(repo.sessionOwner).mockResolvedValueOnce({
    id,
    displayName: "Test",
    active: true,
    grants: [{ role: "APPLICATION_ADMIN", plantId: null }],
  });
  vi.mocked(repo.isGlobal).mockResolvedValueOnce({ id });
  await expect(deactivateEmployee(session.token, id)).rejects.toThrow(
    "Access denied",
  );
  expect(repo.disableAccount).not.toHaveBeenCalled();
});
it("never gives the administrator a session for the password alone", async () => {
  vi.mocked(repo.credentials).mockResolvedValueOnce({
    id,
    active: true,
    loginKey: "it.admin",
    passwordHash: "test-verifier",
  });
  vi.mocked(repo.isGlobal).mockResolvedValueOnce({ id });
  expect(
    await authenticate({ loginKey: "it.admin", password: "synthetic" }),
  ).toBeNull();
  expect(repo.persistSession).not.toHaveBeenCalled();
});
