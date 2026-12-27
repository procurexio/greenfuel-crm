import "server-only";
import { transaction, type Transaction } from "../auth/server/repository";
import { bands, thresholds, type Band } from "../sla/clock";
import { labels } from "../field-visits/schemas";
import { context, sql, type Context, type Query } from "./scope";
import { statement } from "./queries";
import { pageSize, exportLimit, type Row } from "./schemas";
export class ExportLimit extends Error {}
export function pretty(row: Row) {
  const formatted = { ...row };
  for (const key of ["Status", "Path", "Outcome"])
    if (typeof row[key] === "string" && Object.hasOwn(labels, row[key]))
      formatted[key] = labels[row[key]];
  for (const key of ["SLA"])
    if (bands.some((b) => b === row[key]))
      formatted[key] = thresholds[row[key] as Band].label;
  return formatted;
}
export function plants(tx: Transaction, ctx: Context) {
  return tx.plant.findMany({
    where: ctx.global ? {} : { id: { in: ctx.ids } },
    select: { id: true, name: true, code: true },
    orderBy: { name: "asc" },
  });
}
export async function rows(
  tx: Transaction,
  ctx: Context,
  query: Query,
  limit: number,
  offset = 0,
) {
  return tx.$queryRaw<Row[]>(
    sql`${ctx.base} ${query} LIMIT ${limit} OFFSET ${offset}`,
  );
}
export function report(token: string, input: unknown, download = false) {
  return transaction(async (tx) => {
    const ctx = await context(tx, token, input);
    const query = statement(ctx);
    const [summary] = await tx.$queryRaw<Row[]>(
      sql`${ctx.base} SELECT count(*)::int "Rows" ${ctx.f.report === "closed" ? sql`,count(distinct "Complaint")::int "Distinct complaints"` : ctx.f.report === "qc" ? sql`,count(*) FILTER(WHERE "Result"='pass')::int "Passed", count(*) FILTER(WHERE "Result"='fail')::int "Failed"` : ctx.f.report === "repairs" ? sql`,count(*) FILTER(WHERE "Activity"='complete')::int "Completed" ,count(*) FILTER(WHERE "Activity"='fail')::int "Rework required"` : sql``} FROM (${query}) result`,
    );
    const total = Number(summary.Rows);
    if (download && total > exportLimit) throw new ExportLimit();
    const data = await rows(
      tx,
      ctx,
      query,
      download ? exportLimit : pageSize,
      download ? 0 : (ctx.f.page - 1) * pageSize,
    );
    if (download)
      await tx.auditEvent.create({
        data: {
          actorId: ctx.actorId,
          plantId: ctx.f.plantId || null,
          action: "report.export." + ctx.f.report,
        },
      });
    return {
      summary,
      total,
      rows: data.map((r) =>
        pretty(
          ctx.f.report === "sla"
            ? { ...r, Group: thresholds[r.Group as Band].label }
            : r,
        ),
      ),
      period: ctx.period,
      f: ctx.f,
      now: ctx.now,
      plants: download ? [] : await plants(tx, ctx),
    };
  });
}
