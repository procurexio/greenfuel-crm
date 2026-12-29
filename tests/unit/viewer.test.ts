import { expect, it, vi } from "vitest";
const cookies = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies }));
vi.mock("@/features/auth/server/service", () => ({ currentEmployee: vi.fn() }));
import { viewer } from "@/features/auth/server/viewer";
// Reading the cookie is what keeps the pages of employees out of the build. When it was skipped
// without a database address, a build stored "go to login" as the page for everyone.
it("marks a page as personal even when a build has no database address", async () => {
  vi.stubEnv("DATABASE_URL", "");
  cookies.mockResolvedValue({ get: () => undefined });
  expect(await viewer()).toBeFalsy();
  expect(cookies).toHaveBeenCalledOnce();
  const bail = new Error("dynamic");
  cookies.mockRejectedValue(bail);
  await expect(viewer()).rejects.toBe(bail);
  vi.unstubAllEnvs();
});
