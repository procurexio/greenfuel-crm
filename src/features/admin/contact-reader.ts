import "server-only";
import { transaction, sessionOwner } from "@/features/auth/server/repository";
import { digestToken } from "@/features/auth/server/session";
import { contactScope } from "@/features/auth/server/policy";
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
    const digest = digestToken(token);
    const scope = contactScope(digest ? await sessionOwner(digest, tx) : null);
    if (!scope) throw Error("Access denied");
    const filters = contactFilter.parse(input);
    const { id, page, q, status, sort } = filters;
    const manage = scope.global;
    if (filters.new && !manage) throw Error("Access denied");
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
    const events =
      manage && id
        ? await tx.auditEvent.findMany({
            ...history,
            where: type === "customers" ? { customerId: id } : { dealerId: id },
          })
        : [];
    const record = !id
      ? null
      : type === "customers"
        ? await tx.customer.findFirst({
            where: { id, ...customerScope },
            select: {
              ...details,

              kind: true,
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

              contact: true,
              plantId: true,
              plant: { select: { name: true } },
            },
          });
    const options = {
      where: { active: true },
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" as const },
    };
    return {
      type,
      manage,
      filters,
      rows,
      count,
      record,
      events,
      plants: manage && form ? await tx.plant.findMany(options) : [],
      states: manage && form ? await tx.state.findMany(options) : [],
    };
  });
}
