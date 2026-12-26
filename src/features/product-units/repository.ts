import "server-only";
import type { Transaction } from "@/features/auth/server/repository";
import type { DirectoryScope } from "@/features/auth/server/policy";
import { history } from "@/features/admin/history";
import { size } from "@/features/admin/schemas";
import type { unitFilters } from "./schemas";
import type { z } from "zod";
const label = { code: true, name: true } as const;
const summary = {
  id: true,
  serialCanonical: true,
  model: { select: { ...label, active: true } },
  plant: { select: label },
} as const;
export async function registry(
  tx: Transaction,
  filters: z.infer<typeof unitFilters>,
  scope: DirectoryScope,
) {
  const { id, page, status, q, sort } = filters;
  const allowed = scope.global ? {} : { plantId: { in: scope.ids } };
  const record = id
    ? await tx.productUnit.findFirst({
        where: { id, ...allowed },
        select: {
          ...summary,
          createdAt: true,
          serialDisplay: true,
          customerId: true,
          dealerId: true,
          plantId: true,
          invoiceRef: true,
          purchaseDate: true,
          remarks: true,
        },
      })
    : null;
  const customer = record?.customerId
    ? await tx.customer.findFirst({
        where: {
          id: record.customerId,
          ...(!scope.global && {
            links: { some: { plantId: record.plantId, active: true } },
          }),
        },
        select: label,
      })
    : null;
  const dealer = record?.dealerId
    ? await tx.dealer.findFirst({
        where: {
          id: record.dealerId,
          ...(!scope.global && { plantId: record.plantId }),
        },
        select: label,
      })
    : null;
  const events = record
    ? await tx.auditEvent.findMany({
        ...history,
        skip: (page - 1) * size,
        take: size + 1,
        where: { unitId: record.id, ...allowed },
      })
    : [];
  const options = {
    select: { id: true, ...label },
    orderBy: { code: "asc" as const },
  };
  const plants = filters.new
    ? await tx.plant.findMany({
        ...options,
        where: { active: true, id: { in: scope.ids } },
      })
    : [];
  const models = filters.new
    ? await tx.productModel.findMany({ ...options, where: { active: true } })
    : [];
  const search = { contains: q.replace(/[\\%_]/g, "\\$&") };
  const where = {
    ...allowed,
    model: { active: status === "all" ? undefined : status === "active" },
    OR: q
      ? [
          { serialCanonical: search },
          { model: { code: search } },
          { model: { name: search } },
        ]
      : undefined,
  };
  const list = !id && !filters.new;
  const rows = list
    ? await tx.productUnit.findMany({
        where,
        select: summary,
        orderBy:
          sort === "serial"
            ? { serialCanonical: "asc" }
            : [{ model: { name: "asc" } }, { serialCanonical: "asc" }],
        skip: (page - 1) * size,
        take: size,
      })
    : [];
  return {
    filters,
    record,
    events: events.slice(0, size),
    moreEvents: events.length > size,
    customer,
    dealer,
    plants,
    models,
    rows,
    count: list ? await tx.productUnit.count({ where }) : 0,
    manage: !scope.global,
  };
}
export async function registrationRefs(
  tx: Transaction,
  plantId: string,
  modelId: string,
  customerCode: string | null,
  dealerCode: string | null,
) {
  const select = { id: true } as const;
  const plant = await tx.plant.findFirst({
    where: { id: plantId, active: true },
    select,
  });
  const model = await tx.productModel.findFirst({
    where: { id: modelId, active: true },
    select,
  });
  const customer = customerCode
    ? await tx.customer.findFirst({
        where: {
          code: customerCode.toUpperCase(),
          active: true,
          links: { some: { plantId, active: true } },
        },
        select,
      })
    : null;
  const dealer = dealerCode
    ? await tx.dealer.findFirst({
        where: { code: dealerCode.toUpperCase(), plantId, active: true },
        select,
      })
    : null;
  if (
    !plant ||
    !model ||
    (customerCode && !customer) ||
    (dealerCode && !dealer)
  )
    return null;
  return { customerId: customer?.id, dealerId: dealer?.id };
}
