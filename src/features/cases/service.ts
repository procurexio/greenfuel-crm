import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { RuleError } from "../admin/schemas";
import type { Identity } from "../auth/identity";
import { hasAccountAccess, requireAccess } from "../auth/server/policy";
import {
  sessionOwner,
  transaction,
  type Transaction,
} from "../auth/server/repository";
import { digestToken } from "../auth/server/session";
import { labels } from "../field-visits/schemas";
import { announce } from "../notifications/server/notices";
import { recipients } from "../notifications/server/routing";
import { caseHref, caseSelect, caseWhere, desks, type Desk } from "./access";
import { cleanJpeg } from "./jpeg";
import { discard, fingerprint, load, store } from "@/lib/server/storage";
import { plantDay } from "@/lib/time";
import {
  maxPhotos,
  note,
  photoKind,
  photoKinds,
  type Hits,
  type PhotoKind,
} from "./schemas";
export async function person(tx: Transaction, token: string) {
  const digest = digestToken(token);
  const actor = digest ? await sessionOwner(digest, tx) : null;
  requireAccess(actor && hasAccountAccess(actor));
  return actor;
}
const kinds: Record<Desk, PhotoKind[]> = {
  Engineer: ["fault", "serial", "other"],
  Team: ["arrival", "serial", "other"],
  BRC: ["fault", "repair", "other"],
  Admin: ["fault", "serial", "arrival", "repair", "other"],
};
// What this person may add. IT follows every case but does not work on them.
function additions(
  actor: Identity,
  c: Prisma.ComplaintGetPayload<{ select: typeof caseSelect }>,
) {
  if (
    c.status === "CLOSED" ||
    actor.grants.some((g) => g.role === "APPLICATION_ADMIN")
  )
    return [];
  const own = new Set(desks(actor, c).flatMap((d) => kinds[d]));
  return (Object.keys(photoKinds) as PhotoKind[]).filter((k) => own.has(k));
}
async function find(tx: Transaction, actor: Identity, id: string) {
  const c = await tx.complaint.findFirst({
    where: { AND: [{ id }, caseWhere(actor)] },
    select: caseSelect,
  });
  requireAccess(c);
  return c;
}
const by = { author: { select: { displayName: true } } } as const;
export async function room(tx: Transaction, actor: Identity, id: string) {
  const c = await find(tx, actor, id);
  const order = {
    where: { complaintId: id },
    orderBy: [{ recordedAt: "asc" as const }, { id: "asc" as const }],
  };
  const notes = await tx.caseNote.findMany({
    ...order,
    select: { id: true, body: true, recordedAt: true, authorId: true, ...by },
  });
  const photos = await tx.casePhoto.findMany({
    ...order,
    select: { id: true, kind: true, recordedAt: true, ...by },
    orderBy: { sequence: "asc" },
  });
  return {
    id,
    kinds: photos.length < maxPhotos ? additions(actor, c) : [],
    canWrite: additions(actor, c).length > 0,
    photos: photos.map(({ author, ...p }) => ({
      ...p,
      by: author.displayName,
    })),
    notes: notes.map(({ author, authorId, ...n }) => ({
      ...n,
      by: author.displayName,
      own: authorId === actor.id,
    })),
  };
}
export type Room = Awaited<ReturnType<typeof room>>;
export function addNote(token: string, input: unknown) {
  return transaction(async (tx) => {
    const actor = await person(tx, token);
    const { id, body } = note.parse(input);
    const c = await find(tx, actor, id);
    if (!additions(actor, c).length)
      throw new RuleError("Notes cannot be added to this case.");
    const saved = await tx.caseNote.create({
      data: { complaintId: id, authorId: actor.id, body },
      select: { id: true },
    });
    // The people working on the case now, plus everyone already in the conversation.
    const active = await recipients(tx, id, "SLA_CRITICAL");
    const earlier = await tx.caseNote.findMany({
      where: { complaintId: id },
      distinct: ["authorId"],
      select: { authorId: true },
    });
    await announce(
      tx,
      { complaintId: id, eventId: saved.id, eventType: "note" },
      [
        ...active.map((r) => r.recipientId),
        ...earlier.map((n) => n.authorId),
        ...c.assignments.map((a) => a.engineerId),
      ],
      actor.id,
    );
  });
}
// Two people adding a photo at once may pick the same number. The second one takes the next.
async function inTurn(work: (tx: Transaction) => Promise<string>) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await transaction(work);
    } catch (error) {
      if (attempt === 4 || (error as { code?: string })?.code !== "P2002")
        throw error;
    }
  }
}
export async function addPhoto(
  token: string,
  input: { complaint: unknown; kind: unknown },
  bytes: Uint8Array,
) {
  const id = z.uuid().parse(input.complaint),
    kind = photoKind.parse(input.kind);
  const content = cleanJpeg(bytes);
  if (!content)
    throw new RuleError("This file is not a photo that can be used.");
  // A retried or failed save must not leave a file that no record points to.
  const written: string[] = [];
  let saved = "";
  try {
    saved = await inTurn(async (tx) => {
      const actor = await person(tx, token);
      const c = await find(tx, actor, id);
      if (!additions(actor, c).includes(kind))
        throw new RuleError("This photo cannot be added to this case.");
      const sequence =
        (await tx.casePhoto.count({ where: { complaintId: id } })) + 1;
      if (sequence > maxPhotos)
        throw new RuleError(
          "This case already has " + maxPhotos + " photos, which is the limit.",
        );
      // cases/2026/GF-0123456789ABCDEF/001-fault.jpg
      const file = [
        "cases",
        plantDay(c.registeredAt).slice(0, 4),
        c.reference,
        String(sequence).padStart(3, "0") + "-" + kind + ".jpg",
      ].join("/");
      await tx.casePhoto.create({
        data: {
          complaintId: id,
          authorId: actor.id,
          kind,
          sequence,
          file,
          size: content.length,
          sha256: fingerprint(content),
        },
        select: { id: true },
      });
      if (!written.includes(file)) {
        await store(file, content);
        written.push(file);
      }
      return file;
    });
  } finally {
    for (const file of written) if (file !== saved) await discard(file);
  }
}
export async function photo(token: string, input: string) {
  const id = z.uuid().parse(input);
  const row = await transaction(async (tx) => {
    const actor = await person(tx, token);
    return tx.casePhoto.findFirst({
      where: { id, complaint: caseWhere(actor) },
      select: { file: true, sha256: true },
    });
  });
  requireAccess(row);
  return load(row.file, row.sha256);
}
const hitsPerPage = 8;
export function searchCases(token: string, input: unknown, at?: unknown) {
  const page = z.coerce.number().int().min(1).max(100).catch(1).parse(at);
  return transaction(async (tx): Promise<Hits> => {
    const actor = await person(tx, token);
    const q = z.string().trim().max(100).catch("").parse(input);
    if (q.length < 2) return { page, more: false, hits: [] };
    const match = { contains: q, mode: "insensitive" as const };
    // The Repair Centre does not see customer phone numbers, so it cannot search by them either.
    const digits = q.replace(/\D/g, "").slice(-10);
    const phones =
      digits.length >= 4 &&
      /^[+\d\s()-]+$/.test(q) &&
      actor.grants.some((g) => g.role !== "BRC");
    const where = {
      AND: [
        caseWhere(actor),
        {
          OR: [
            { reference: match },
            { customerName: match },
            { reportedSerial: match },
            { unit: { serialCanonical: match } },
            { requests: { some: { challan: { number: match } } } },
            ...(phones
              ? [
                  { details: { path: ["phone"], string_contains: digits } },
                  { customer: { phone: { contains: digits } } },
                ]
              : []),
          ],
        },
      ],
    } satisfies Prisma.ComplaintWhereInput;
    // Open cases first, then closed ones, newest first in each part.
    const part = (closed: boolean, skip: number, take: number) =>
      tx.complaint.findMany({
        where: {
          AND: [where, { status: closed ? "CLOSED" : { not: "CLOSED" } }],
        },
        select: caseSelect,
        orderBy: [{ registeredAt: "desc" }, { id: "desc" }],
        skip,
        take,
      });
    const skip = (page - 1) * hitsPerPage;
    const rows = await part(false, skip, hitsPerPage + 1);
    if (rows.length <= hitsPerPage) {
      const open = rows.length
        ? skip + rows.length
        : await tx.complaint.count({
            where: { AND: [where, { status: { not: "CLOSED" } }] },
          });
      rows.push(
        ...(await part(
          true,
          Math.max(0, skip - open),
          hitsPerPage + 1 - rows.length,
        )),
      );
    }
    return {
      page,
      more: rows.length > hitsPerPage,
      hits: rows.slice(0, hitsPerPage).map((c) => ({
        id: c.id,
        href: caseHref(actor, c),
        reference: c.reference,
        customer: c.customerName,
        product: c.model?.name ?? c.reportedModel,
        serial: c.unit?.serialCanonical ?? c.reportedSerial,
        status: labels[c.status] ?? c.status,
        closed: c.status === "CLOSED",
      })),
    };
  });
}
