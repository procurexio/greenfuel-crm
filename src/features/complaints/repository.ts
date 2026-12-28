import { evidence } from "./resolution";
import { history as rtpHistory } from "../rtp/repository";
import "server-only";
import { adminVisits } from "../field-visits/repository";
import { pending } from "../field-visits/schemas";
import { assignmentPanel } from "../assignments/repository";
import { transaction } from "../auth/server/repository";
import { directoryActor } from "../auth/server/service";
import { requireAccess } from "../auth/server/policy";
import { serial } from "../product-units/schemas";
import { filters } from "./schemas";
import { size } from "../admin/schemas";
import { identities } from "./identity-repository";
import { journeys } from "../journey/repository";
import { room } from "../cases/service";
import { customerSide } from "../tracking/service";
import { plantDay } from "@/lib/time";
import { z } from "zod";
export function lookup(
  token: string,
  plantId: string,
  kind: "customer" | "unit",
  value: string,
  page = 1,
) {
  const at = z.number().int().min(1).max(1000).parse(page);
  return transaction(async (tx) => {
    const { scope } = await directoryActor(token, "complaints.read", tx);
    requireAccess(!scope.global && scope.ids.includes(plantId));
    if (kind === "unit") {
      const u = await tx.productUnit.findFirst({
        where: { plantId, serialCanonical: serial.parse(value) },
        select: {
          id: true,
          serialCanonical: true,
          model: { select: { name: true, code: true } },
          invoiceRef: true,
          purchaseDate: true,
        },
      });
      return { unit: u, customers: [], more: false };
    }
    requireAccess(kind === "customer");
    const term = z.string().trim().min(1).max(150).parse(value);
    const match = { contains: term, mode: "insensitive" as const };
    const customers = await tx.customer.findMany({
      where: {
        active: true,
        links: { some: { plantId, active: true } },
        OR: [
          { code: match },
          { name: match },
          { phone: match },
          { email: match },
        ],
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      skip: (at - 1) * size,
      take: size + 1,
      select: {
        id: true,
        name: true,
        code: true,
        phone: true,
        email: true,
        address: true,
        city: true,
        postalCode: true,
        stateId: true,
      },
    });
    return {
      unit: null,
      customers: customers.slice(0, size),
      more: customers.length > size,
    };
  });
}
export function complaints(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { actor, scope } = await directoryActor(token, "complaints.read", tx);
    const f = filters.parse(input);
    const global = scope.global;
    requireAccess(!f.new || !global);
    requireAccess(!f.plantId || global || scope.ids.includes(f.plantId));
    const allowed = global ? {} : { plantId: { in: scope.ids } };
    const plant = { select: { name: true } };
    const record = f.id
      ? await tx.complaint.findFirst({
          where: { id: f.id, ...allowed },
          include: {
            customer: { select: { code: true, name: true } },
            ...evidence,
            assignments: {
              orderBy: { assignedAt: "desc" },
              select: { ...evidence.assignments.select, assignedAt: true },
            },
            escalations: {
              orderBy: { version: "desc" },
              include: { actor: { select: { displayName: true } } },
            },
            repeats: { select: { reference: true, id: true } },
            plant,
            model: { select: { name: true, code: true } },
            unit: { select: { serialCanonical: true, plantId: true } },
            previous: { select: { reference: true } },
            history: { orderBy: { occurredAt: "asc" } },
          },
        })
      : null;
    const select = { id: true, name: true, code: true } as const;
    const options = {
      where: { active: true },
      select,
      orderBy: { name: "asc" as const },
    };
    const plants = await tx.plant.findMany({
      ...options,
      where: global ? {} : { active: true, id: { in: scope.ids } },
    });
    const known = record
      ? (await identities(tx, [record.id])).get(record.id)!
      : null;
    const models =
      f.new ||
      (global && record?.identification === "Pending model") ||
      (!global && record && (!record.unitId || !known?.verified))
        ? await tx.productModel.findMany(options)
        : [];
    const form = f.new
      ? {
          plants,
          models,
          states: await tx.state.findMany(options),
          zones: await tx.zone.findMany(options),
          dealers: await tx.dealer.findMany({
            ...options,
            where: { active: true, plantId: { in: scope.ids } },
            select: { ...select, plantId: true },
          }),
        }
      : null;
    const match = { contains: f.q, mode: "insensitive" as const };
    const rows =
      f.id || f.new
        ? []
        : await tx.complaint.findMany({
            where: {
              ...allowed,
              ...(f.portal && { creatorId: null }),
              ...(f.portal === "customer" && { customerId: null }),
              ...(f.portal === "product" && { unitId: null }),
              ...(f.portal === "catalog" && {
                catalogRequest: { not: null },
                modelId: null,
              }),
              ...(f.portal === "unassigned" && { assignments: { none: {} } }),
              ...(f.plantId && { plantId: f.plantId }),
              ...(f.status === "PENDING_CLOSURE"
                ? {
                    status: { in: ["RESOLVED_SITE", "DELIVERED"] },
                  }
                : f.status === "ACTIVE"
                  ? { status: { not: "CLOSED" } }
                  : f.status === "REPEATS"
                    ? { previousId: { not: null } }
                    : f.status === "REOPENED"
                      ? {
                          status: { not: "CLOSED" },
                          closures: { some: { reopened: true } },
                        }
                      : { status: f.status || undefined }),
              source: f.source || undefined,
              ...(f.identification === "Pending verification"
                ? {
                    AND: [
                      {
                        OR: [
                          { identification: f.identification },
                          {
                            decisions: {
                              none: { kind: { startsWith: "serial." } },
                            },
                            assignments: {
                              some: {
                                visits: {
                                  some: { verification: { in: pending } },
                                },
                              },
                            },
                          },
                        ],
                      },
                    ],
                  }
                : f.identification && f.status !== "PENDING_CLOSURE"
                  ? { identification: f.identification }
                  : {}),
              ...(f.q && {
                OR: [
                  { reference: match },
                  { dealerCode: match },
                  { dealer: { name: match } },
                  { customerName: match },
                  { reportedSerial: { contains: f.q } },
                  { reportedModel: match },
                ],
              }),
            },
            select: {
              id: true,
              reference: true,
              customerName: true,
              dealerCode: true,
              creatorId: true,
              customerId: true,
              reportedModel: true,
              reportedSerial: true,
              complaintDate: true,
              ...evidence,
              unitId: true,
              registeredAt: true,
              plant,
              source: true,
              status: true,
              identification: true,
            },
            orderBy: [{ registeredAt: "desc" }, { id: "desc" }],
            skip: (f.page - 1) * size,
            take: size + 1,
          });
    const works = await journeys(tx, [
      ...(record ? [record.id] : []),
      ...rows.map((r) => r.id),
    ]);
    return {
      now: Date.now(),
      today: plantDay(new Date()),
      known,
      works,
      f,
      global,
      plants,
      models,
      form,
      record,
      statesForRepeat:
        record && !record.creatorId ? await tx.state.findMany(options) : [],
      requests: record ? await rtpHistory(tx, record.id) : [],
      visits: record ? await adminVisits(tx, record) : [],
      customer: record ? await customerSide(tx, record) : null,
      room: record ? await room(tx, actor, record.id) : null,
      panel:
        record &&
        record.status !== "CLOSED" &&
        (record.creatorId ||
          (record.customerId && (record.unitId || !record.reportedSerial)))
          ? await assignmentPanel(tx, record, global)
          : null,
      rows: rows.slice(0, size),
      more: rows.length > size,
    };
  });
}
export type Listing = Awaited<ReturnType<typeof complaints>>;
