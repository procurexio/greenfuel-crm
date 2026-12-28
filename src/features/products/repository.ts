import "server-only";
import type { z } from "zod";
import type { Transaction } from "@/features/auth/server/repository";
import { size } from "@/features/admin/schemas";
import { history } from "@/features/admin/history";
import type { modelCommand, modelFilters } from "./schemas";
const summary = { id: true, code: true, name: true, active: true } as const;
export async function catalog(
  tx: Transaction,
  filters: z.infer<typeof modelFilters>,
  manage: boolean,
) {
  const { id, q, page, status, sort } = filters;
  const model = id
    ? await tx.productModel.findUnique({
        where: { id },
        select: { ...summary, description: true },
      })
    : null;
  const events =
    manage && model
      ? await tx.auditEvent.findMany({
          ...history(filters.log),
          where: { productModelId: model.id },
        })
      : [];
  if (id || filters.new)
    return { filters, manage, model, events, rows: [], count: 0 };
  const contains = {
    contains: q.replace(/[\\%_]/g, "\\$&"),
    mode: "insensitive" as const,
  };
  const where = {
    active: status === "all" ? undefined : status === "active",
    OR: q ? [{ code: contains }, { name: contains }] : undefined,
  };
  const rows = await tx.productModel.findMany({
    where,
    select: summary,
    orderBy:
      sort === "name" ? [{ name: "asc" }, { id: "asc" }] : { code: "asc" },
    skip: (page - 1) * size,
    take: size,
  });
  return {
    filters,
    manage,
    model,
    events,
    rows,
    count: await tx.productModel.count({ where }),
  };
}
export async function persistModel(
  tx: Transaction,
  command: z.infer<typeof modelCommand>,
  actorId: string,
) {
  const select = { id: true } as const;
  const { id } =
    command.kind === "create"
      ? await tx.productModel.create({
          select,
          data: {
            code: command.code,
            name: command.name,
            description: command.description,
          },
        })
      : await tx.productModel.update({
          select,
          where: {
            id: command.id,
            ...(command.kind !== "edit" && {
              active: command.kind === "deactivate",
            }),
          },
          data:
            command.kind === "edit"
              ? { name: command.name, description: command.description }
              : { active: command.kind === "activate" },
        });
  await tx.auditEvent.create({
    select,
    data: { productModelId: id, actorId, action: "model." + command.kind },
  });
  return id;
}
