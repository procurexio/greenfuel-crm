import "server-only";
import { transaction } from "@/features/auth/server/repository";
import { directoryActor } from "@/features/auth/server/service";
import { history } from "./history";
import { size } from "./schemas";
import { contactFilter } from "./contacts";
export type DirectoryType = "customers" | "dealers";
const summary = { id: true, name: true, code: true, active: true } as const;
const details = {
  ...summary,
  phone: true,
  email: true,
  address: true,
  city: true,
  postalCode: true,
  stateId: true,
  state: { select: { name: true } },
} as const;
export function readContacts(
  token: string,
  type: DirectoryType,
  input: unknown,
) {
  return transaction(async (tx) => {
    const { scope } = await directoryActor(
      token,
      type === "customers" ? "customers.manage" : "dealers.manage",
      tx,
    );
    const filters = contactFilter.parse(input);
    const { id, page, q, status, sort } = filters;
    const manage = scope.global;

    const search = {
      contains: q.replace(/[\\%_]/g, "\\$&"),
      mode: "insensitive" as const,
    };
    const where = {
      active: status === "all" ? undefined : status === "active",
      OR: q ? [{ name: search }, { code: search }] : undefined,
    };
    const customerScope = manage
      ? {}
      : { links: { some: { active: true, plantId: { in: scope.ids } } } };
    const dealerScope = manage ? {} : { plantId: { in: scope.ids } };
    const customerWhere = { ...where, ...customerScope },
      dealerWhere = { ...where, ...dealerScope };
    const list = {
      select: summary,
      orderBy: [
        sort === "name" ? { name: "asc" as const } : { code: "asc" as const },
        { id: "asc" as const },
      ],
      take: size,
      skip: (page - 1) * size,
    };
    const form = !!id || !!filters.new;
    const rows = form
      ? []
      : type === "customers"
        ? await tx.customer.findMany({ ...list, where: customerWhere })
        : await tx.dealer.findMany({ ...list, where: dealerWhere });
    const count = form
      ? 0
      : type === "customers"
        ? await tx.customer.count({ where: customerWhere })
        : await tx.dealer.count({ where: dealerWhere });

    const record = !id
      ? null
      : type === "customers"
        ? await tx.customer.findFirst({
            where: { id, ...customerScope },
            select: {
              ...details,

              kind: true,
              _count: { select: { links: { where: { active: true } } } },
              links: {
                where: {
                  active: true,
                  ...(!manage && { plantId: { in: scope.ids } }),
                },
                select: { plantId: true, plant: { select: { name: true } } },
              },
            },
          })
        : await tx.dealer.findFirst({
            where: { id, ...dealerScope },
            select: {
              ...details,

              publicEnabled: true,
              tokens: {
                orderBy: { issuedAt: "desc" },
                take: 1,
                select: { id: true, issuedAt: true, revokedAt: true },
              },
              _count: {
                select: {
                  complaints: {
                    where: scope.global ? {} : { plantId: { in: scope.ids } },
                  },
                },
              },
              contact: true,
              plantId: true,
              plant: { select: { name: true } },
            },
          });
    const registrations = record
      ? await tx.productUnit.findMany({
          where: {
            ...("links" in record
              ? { customerId: record.id }
              : { dealerId: record.id }),
            ...(!scope.global && {
              plantId: {
                in:
                  "links" in record
                    ? record.links.map((l) => l.plantId)
                    : [record.plantId],
              },
            }),
          },
          select: {
            id: true,
            serialCanonical: true,
            createdAt: true,
            model: { select: { code: true } },
            plant: { select: { code: true } },
          },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          skip: (page - 1) * size,
          take: size + 1,
        })
      : [];
    const events = record
      ? await tx.auditEvent.findMany({
          ...history(filters.log),
          where: {
            ...(type === "customers"
              ? { customerId: record.id }
              : { dealerId: record.id }),
            ...(!manage && { plantId: { in: scope.ids } }),
          },
        })
      : [];
    const options = {
      where: { active: true },
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" as const },
    };
    return {
      type,
      registrations: registrations.slice(0, size),
      moreUnits: registrations.length > size,
      globalAccess: manage,
      manage:
        manage || !record || !("links" in record) || record._count.links === 1,
      filters,
      rows,
      count,
      record,
      events,
      plants: form
        ? await tx.plant.findMany({
            ...options,
            where: { active: true, ...(!manage && { id: { in: scope.ids } }) },
          })
        : [],
      states: form ? await tx.state.findMany(options) : [],
    };
  });
}
