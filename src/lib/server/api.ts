import "server-only";
import { createHash } from "node:crypto";
import { z, ZodError } from "zod";
import { RuleError } from "@/features/admin/schemas";
import type { Identity } from "@/features/auth/identity";
import { currentEmployee } from "@/features/auth/server/service";
import type { ApiError, ErrorCode, Saved } from "@/features/mobile/contract";
import { ExportLimit } from "@/features/reports/service";
import { readBody } from "./body";
import { database } from "./database";
import { report } from "./errors";
import { limit } from "./limit";
import { savedId, withReceipt } from "./receipt";
// The entry of every /api/v1 route. It reads the bearer token and shapes the answer. The services
// check session, role, plant and record themselves, exactly as they do for the web pages.
const headers = { "Cache-Control": "private, no-store" };
const status: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 422,
  RULE: 409,
  STALE: 409,
  DUPLICATE: 409,
  KEY_REUSED: 409,
  RATE_LIMITED: 429,
  TOO_LARGE: 413,
  INTERNAL: 500,
};
export class Missing extends Error {}
export function fail(
  code: ErrorCode,
  message: string,
  fields?: Record<string, string>,
) {
  const body: ApiError = {
    error: { code, message, ...(fields && { fields }) },
  };
  return Response.json(body, { status: status[code], headers });
}
const plain = (issue: { message: string; code?: string }) =>
  issue.code === "custom" ? issue.message : "Check this field.";
function explain(error: unknown, place: string, write: boolean) {
  if (error instanceof RuleError)
    return fail(
      error.message.startsWith("Too many requests") ? "RATE_LIMITED" : "RULE",
      error.message,
    );
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues)
      fields[issue.path.join(".") || "form"] ??= plain(issue);
    const custom = error.issues.find((i) => i.code === "custom");
    return fail(
      "VALIDATION",
      custom?.message ?? "Some answers are missing or not valid.",
      fields,
    );
  }
  if (error instanceof ExportLimit)
    return fail("TOO_LARGE", "Too many rows. Narrow the report filters.");
  if (error instanceof Missing)
    return fail(
      "NOT_FOUND",
      "This record was not found, or you cannot open it.",
    );
  const { code, message } = (error ?? {}) as {
    code?: string;
    message?: string;
  };
  if (message === "Access denied")
    return fail(
      "FORBIDDEN",
      write
        ? "This is not possible now. Refresh to see the current state and your access."
        : "You do not have access to this.",
    );
  if (message === "Body missing or too large")
    return fail("TOO_LARGE", "The upload is empty or too large.");
  if (code === "P2025")
    return write
      ? fail(
          "STALE",
          "This record changed in the meantime, or it is no longer yours. Refresh to see the latest.",
        )
      : fail("NOT_FOUND", "This record was not found, or you cannot open it.");
  if (code === "P2002")
    return fail("DUPLICATE", "This number, code or name is already in use.");
  report(error, place);
  return fail(
    "INTERNAL",
    "Something went wrong on the server. Try again later.",
  );
}
export function bearer(request: Request) {
  return (
    /^Bearer ([A-Za-z0-9_-]{43})$/.exec(
      request.headers.get("authorization") ?? "",
    )?.[1] ?? null
  );
}
export type Caller = {
  token: string;
  user: Identity;
  query: Record<string, string>;
};
async function caller(request: Request): Promise<Caller | null> {
  const token = bearer(request);
  const user = token ? await currentEmployee(token) : null;
  return token && user
    ? {
        token,
        user,
        query: Object.fromEntries(new URL(request.url).searchParams),
      }
    : null;
}
const place = (request: Request) =>
  "API " + request.method + " " + new URL(request.url).pathname;
const signedOut = () =>
  fail("UNAUTHENTICATED", "Your session ended. Sign in again.");
export async function read(
  request: Request,
  work: (caller: Caller) => Promise<Response | object>,
) {
  try {
    const who = await caller(request);
    if (!who) return signedOut();
    const result = await work(who);
    return result instanceof Response
      ? result
      : Response.json(result, { headers });
  } catch (error) {
    return explain(error, place(request), false);
  }
}
const parse = (bytes: Uint8Array) => {
  try {
    return z
      .record(z.string(), z.unknown())
      .parse(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    throw new ZodError([
      {
        code: "custom",
        path: [],
        message: "The request is not valid.",
        input: undefined,
      },
    ]);
  }
};
// For sign-in and other requests without a session.
export async function open(
  request: Request,
  work: (body: Record<string, unknown>) => Promise<Response | object>,
) {
  try {
    const result = await work(parse(await readBody(request, 4_000)));
    return result instanceof Response
      ? result
      : Response.json(result, { headers });
  } catch (error) {
    return explain(error, place(request), true);
  }
}
async function repeated(userId: string, key: string, requestHash: string) {
  const receipt = await database().apiReceipt.findUnique({
    where: { userId_key: { userId, key } },
  });
  if (!receipt) return null;
  if (receipt.requestHash !== requestHash)
    return fail(
      "KEY_REUSED",
      "This submission was already used for something else.",
    );
  const answer: Saved = { ...savedId(receipt.response), replayed: true };
  return Response.json(answer, { headers });
}
export async function writeBytes(
  request: Request,
  max: number,
  work: (caller: Caller, bytes: Uint8Array) => Promise<unknown>,
) {
  try {
    const who = await caller(request);
    if (!who) return signedOut();
    await limit("api", who.token, 90);
    const bytes = await readBody(request, max);
    const answer = async () => {
      const result = await work(who, bytes);
      if (result instanceof Response) return result;
      const { message, link } = (result ?? {}) as Saved;
      const saved: Saved = {
        ...savedId(result),
        ...(message && { message }),
        ...(link && { link }),
      };
      return Response.json(saved, { headers });
    };
    const header = request.headers.get("idempotency-key");
    if (!header) return await answer();
    const key = z.uuid().parse(header);
    const { pathname, search } = new URL(request.url);
    const requestHash = createHash("sha256")
      .update(pathname + search + "\n")
      .update(bytes)
      .digest("hex");
    const userId = who.user.id;
    const before = await repeated(userId, key, requestHash);
    if (before) return before;
    try {
      return await withReceipt({ userId, key, requestHash }, answer);
    } catch (error) {
      // The same submission may have been accepted a moment ago by a parallel request.
      const other = await repeated(userId, key, requestHash);
      if (other) return other;
      throw error;
    }
  } catch (error) {
    return explain(error, place(request), true);
  }
}
export function write(
  request: Request,
  work: (caller: Caller, body: Record<string, unknown>) => Promise<unknown>,
) {
  return writeBytes(request, 64_000, (who, bytes) => work(who, parse(bytes)));
}
