import "server-only";
import { readdir, statfs } from "node:fs/promises";
import { z } from "zod";
import { mailState } from "@/lib/server/email/config";
import { storageRoot } from "@/lib/server/storage";
import { size } from "../admin/schemas";
import { permits, requireAccess } from "../auth/server/policy";
import {
  audit,
  sessionOwner,
  transaction,
  type Transaction,
} from "../auth/server/repository";
import { digestToken } from "../auth/server/session";
import project from "../../../package.json";
async function developer(tx: Transaction, token: string) {
  const digest = digestToken(token);
  const actor = digest ? await sessionOwner(digest, tx) : null;
  requireAccess(actor && permits(actor, "system.read"));
  return actor;
}
async function storage() {
  try {
    const folder = storageRoot();
    // Local work creates the folder with the first photo.
    const entries = await readdir(folder).catch(() => null);
    const disk = await statfs(entries ? folder : process.cwd());
    return {
      ready: !!entries,
      free: disk.bavail * disk.bsize,
      total: disk.blocks * disk.bsize,
    };
  } catch {
    return null;
  }
}
// Which settings exist. Never their values.
function settings() {
  const env = process.env;
  const has = (name: string) => !!env[name]?.trim();
  return [
    {
      name: "Dealer and tracking key",
      ok: /^[a-f0-9]{64}$/i.test(env.DEALER_QR_KEY ?? ""),
    },
    { name: "Address of the CRM", ok: has("APP_URL") },
    { name: "Mail login", ok: has("SMTP_USER") && has("SMTP_PASS") },
    {
      name: "Photo folder",
      ok: has("CRM_STORAGE_DIR") || env.CRM_ENV !== "production",
    },
  ];
}
export async function health(token: string) {
  const started = performance.now();
  const data = await transaction(async (tx) => {
    await developer(tx, token);
    const [db] = await tx.$queryRaw<
      {
        name: string;
        version: string;
        bytes: number;
        connections: number;
        migrations: number;
        newest: string | null;
        broken: number;
      }[]
    >`SELECT current_database() AS name,current_setting('server_version') AS version,
pg_database_size(current_database())::float8 AS bytes,
(SELECT count(*)::int FROM pg_stat_activity WHERE datname=current_database()) AS connections,
(SELECT count(*)::int FROM _prisma_migrations WHERE finished_at IS NOT NULL) AS migrations,
(SELECT max(migration_name) FROM _prisma_migrations WHERE finished_at IS NOT NULL) AS newest,
(SELECT count(*)::int FROM _prisma_migrations WHERE finished_at IS NULL OR rolled_back_at IS NOT NULL) AS broken`;
    const [counts] = await tx.$queryRaw<
      {
        errors: number;
        sessions: number;
        refused: number;
        wrong: number;
        employees: number;
        complaints: number;
        open: number;
        photos: number;
        photoBytes: number;
        lastSent: Date | null;
        lastCustomer: Date | null;
      }[]
    >`SELECT (SELECT count(*)::int FROM app_error WHERE solved_at IS NULL) AS errors,
(SELECT count(*)::int FROM auth_session WHERE revoked_at IS NULL AND expires_at>now()) AS sessions,
(SELECT count(*)::int FROM audit_event WHERE action='session.denied' AND occurred_at>now()-interval '24 hours') AS refused,
(SELECT count(*)::int FROM audit_event WHERE action='session.code.wrong' AND occurred_at>now()-interval '24 hours') AS wrong,
(SELECT count(*)::int FROM app_user WHERE active) AS employees,
(SELECT count(*)::int FROM complaint) AS complaints,
(SELECT count(*)::int FROM complaint WHERE status<>'CLOSED') AS open,
(SELECT count(*)::int FROM case_photo) AS photos,
(SELECT coalesce(sum(size),0)::float8 FROM case_photo) AS "photoBytes",
(SELECT max(sent_at) FROM email_delivery) AS "lastSent",
(SELECT max(sent_at) FROM customer_message) AS "lastCustomer"`;
    const queue = await tx.$queryRaw<
      { queue: string; status: string; count: number; oldest: Date }[]
    >`SELECT 'Employees' AS queue,status,count(*)::int AS count,min(created_at) AS oldest FROM email_delivery GROUP BY status
UNION ALL SELECT 'Customers',status,count(*)::int,min(created_at) FROM customer_message GROUP BY status ORDER BY 1,2`;
    return { db, counts, queue };
  });
  return {
    ...data,
    milliseconds: Math.round(performance.now() - started),
    mail: mailState(),
    storage: await storage(),
    settings: settings(),
    app: {
      version: project.version,
      next: project.dependencies.next,
      node: process.version,
      stage: process.env.CRM_ENV ?? "development",
      seconds: Math.round(process.uptime()),
      memory: process.memoryUsage().rss,
    },
  };
}
export type Health = Awaited<ReturnType<typeof health>>;
export function errors(token: string, input: unknown) {
  return transaction(async (tx) => {
    await developer(tx, token);
    const f = z
      .object({
        page: z.coerce.number().int().min(1).max(10000).catch(1),
        show: z.enum(["open", "solved"]).catch("open"),
      })
      .parse(input);
    const rows = await tx.appError.findMany({
      where: { solvedAt: f.show === "open" ? null : { not: null } },
      orderBy: [{ lastAt: "desc" }, { fingerprint: "asc" }],
      skip: (f.page - 1) * size,
      take: size + 1,
    });
    return { f, more: rows.length > size, rows: rows.slice(0, size) };
  });
}
export type Errors = Awaited<ReturnType<typeof errors>>;
export function solve(token: string, input: unknown) {
  const id = z
    .string()
    .regex(/^[a-f0-9]{32}$/)
    .parse(input);
  return transaction(async (tx) => {
    const actor = await developer(tx, token);
    const { count } = await tx.appError.updateMany({
      where: { fingerprint: id, solvedAt: null },
      data: { solvedAt: new Date() },
    });
    if (count) await audit(tx, "system.error.solved", actor.id);
  });
}
