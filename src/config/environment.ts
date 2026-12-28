import { z } from "zod";

export type LocalStage = "development" | "test";
const localNames = {
  development: "greenfuel_dev",
  test: "greenfuel_test",
} as const;
const hosts = ["127.0.0.1", "localhost", "[::1]"];
function validAddress(value: string) {
  const url = URL.parse(value);
  if (
    !url ||
    !["postgresql:", "postgres:"].includes(url.protocol) ||
    !url.username ||
    !url.password ||
    url.password === "PASSWORD" ||
    url.search ||
    url.hash ||
    url.port === "0"
  )
    return null;
  try {
    decodeURIComponent(url.password);
  } catch {
    return null;
  }
  return url;
}
export function localUrl(stage: LocalStage, purpose: "app" | "migrator") {
  const name = localNames[stage];
  return z.string().refine((value) => {
    const url = validAddress(value);
    return (
      !!url &&
      hosts.includes(url.hostname) &&
      url.pathname === "/" + name &&
      url.username === name + "_" + purpose
    );
  }, "Expected an isolated local database and matching role");
}

const productionUrl = z.string().refine((value) => {
  const url = validAddress(value);
  return (
    !!url &&
    /^[a-zA-Z0-9.-]+$/.test(url.hostname) &&
    /^\/[a-z][a-z0-9_]*$/.test(url.pathname) &&
    !Object.values(localNames).some(
      (name) =>
        url.pathname === "/" + name || url.username.startsWith(name + "_"),
    ) &&
    !hosts.includes(url.hostname) &&
    !/^[0-9.]+$/.test(url.hostname) &&
    /^[a-z][a-z0-9_]*_app$/.test(url.username)
  );
}, "Expected a dedicated production database and runtime role");

export const environmentSchema = z
  .object({
    CRM_ENV: z.enum(["development", "test", "production"]).optional(),
    DATABASE_URL: localUrl("development", "app").optional(),
    TEST_DATABASE_URL: localUrl("test", "app").optional(),
    PRODUCTION_DATABASE_URL: productionUrl.optional(),
    CRM_DATABASE_HOST: z.string().min(1).optional(),
    NODE_ENV: z.string().optional(),
    VITEST: z.string().optional(),
    NODE_TLS_REJECT_UNAUTHORIZED: z.string().optional(),
    PRODUCTION_MIGRATION_URL: z.string().optional(),
    LOCAL_MIGRATION_URL: z.string().optional(),
  })
  .refine((env) => {
    const live = env.CRM_ENV === "production";
    if (!live) return !env.PRODUCTION_DATABASE_URL && !env.CRM_DATABASE_HOST;
    return (
      env.NODE_ENV === "production" &&
      !env.VITEST &&
      env.NODE_TLS_REJECT_UNAUTHORIZED !== "0" &&
      !env.PRODUCTION_MIGRATION_URL &&
      !env.LOCAL_MIGRATION_URL &&
      !env.DATABASE_URL &&
      !env.TEST_DATABASE_URL &&
      !!env.PRODUCTION_DATABASE_URL &&
      URL.parse(env.PRODUCTION_DATABASE_URL)?.hostname === env.CRM_DATABASE_HOST
    );
  }, "Production requires an explicit production process, approved host and isolated credentials");

export function runtimeDatabase(
  input: Readonly<Record<string, string | undefined>>,
) {
  const env = environmentSchema.parse(input);
  if (env.NODE_ENV === "test" || env.VITEST || env.CRM_ENV === "test")
    return env.TEST_DATABASE_URL;
  return env.CRM_ENV === "production"
    ? env.PRODUCTION_DATABASE_URL
    : env.DATABASE_URL;
}

export function connectionOptions(address: string, production: boolean) {
  const url = new URL(address);
  return {
    host:
      url.hostname === "[::1]"
        ? "::1"
        : url.hostname === "localhost"
          ? "127.0.0.1"
          : url.hostname,
    port: Number(url.port || 5432),
    user: url.username,
    password: decodeURIComponent(url.password),
    database: url.pathname.slice(1),
    ssl: production ? { rejectUnauthorized: true } : false,
    max: 5,
    connectionTimeoutMillis: 3000,
    // The driver discards the offset when it reads timestamptz, so every session must run in UTC.
    // Without this, a server set to Asia/Calcutta returns each moment 5 hours 30 minutes ahead.
    options: "-c TimeZone=UTC",
  };
}
