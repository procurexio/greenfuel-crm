import { localUrl, type LocalStage } from "../src/config/environment.ts";

export function localTarget(
  stage: string | undefined,
  env: Readonly<Record<string, string | undefined>>,
): { stage: LocalStage; url: string } {
  if (
    (stage !== "development" && stage !== "test") ||
    stage !== env.CRM_ENV ||
    env.NODE_ENV === "production" ||
    env.PRODUCTION_DATABASE_URL ||
    env.CRM_DATABASE_HOST ||
    ((env.NODE_ENV === "test" || env.VITEST) && stage !== "test")
  )
    throw new Error("Explicit local target required");
  const url = localUrl(stage, "migrator").parse(env.LOCAL_MIGRATION_URL);
  if (new URL(url).hostname !== "127.0.0.1")
    throw new Error("Local migrator requires IPv4 loopback");
  return { stage, url };
}
