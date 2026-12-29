import "server-only";
import { stamp, dateLabel } from "@/lib/time";
import type { Work } from "../journey/repository";
import { ownerName } from "../journey/steps";
import { labels } from "../field-visits/schemas";
import { ageBand, thresholds, type Band } from "../sla/clock";
import type { Room as CaseRoom } from "../cases/service";
import { photoKinds } from "../cases/schemas";
import type {
  Age,
  Fact,
  Field,
  FieldType,
  Option,
  Owner,
  Room,
  Target,
  WorkItem,
} from "./contract";
// Everything the mobile app receives is picked by name here. Never spread a database row into an answer.
export { stamp, dateLabel };
export type Json = Record<string, string | null | undefined>;
type Closure = {
  days: number | null;
  band: string | null;
  outcome: string;
  reopened?: boolean;
};
export function age(at: Date, now: number, closed?: Closure | null): Age {
  const { days, band } =
    closed && closed.days !== null && closed.band
      ? { days: closed.days, band: closed.band as Band }
      : ageBand(at, now);
  return { days, band, label: thresholds[band].label };
}
export function statusLabel(status: string, outcome?: string) {
  if (status === "CLOSED" && outcome === "CANCELLED") return "Cancelled";
  if (status === "CLOSED" && outcome === "SETTLED") return "Settled";
  return labels[status] ?? status;
}
export function item(
  work: Work,
  now: number,
  desk: Owner,
  extra: {
    closure?: Closure | null;
    requestId?: string;
    assignedAt?: Date;
  } = {},
): WorkItem {
  const closed = work.status === "CLOSED";
  const closure = closed ? extra.closure : null;
  // The Repair Centre works on the product. It never receives the customer's phone or address.
  const contact = desk !== "BRC";
  return {
    id: work.id,
    requestId: extra.requestId ?? work.requestId,
    reference: work.reference,
    status: work.status,
    statusLabel: statusLabel(work.status, closure?.outcome),
    customer: work.customer,
    product: work.product || "Product not known",
    serial: work.serial,
    issue: work.issue ?? "",
    phone: contact ? work.phone : null,
    place: contact ? work.place || null : null,
    plant: work.plant,
    engineer: work.engineer,
    registeredAt: work.registeredAt.toISOString(),
    ...(extra.assignedAt && { assignedAt: extra.assignedAt.toISOString() }),
    due: work.due,
    time: work.time,
    closed,
    age: age(work.registeredAt, now, closure),
    step: work.step && {
      owner: work.step.owner,
      ownerName: ownerName[work.step.owner],
      title: work.step.title,
      help: work.step.help,
      waiting: work.step.waiting,
    },
  };
}
export function facts(
  data: Record<string, string | number | null | undefined | false>,
): Fact[] {
  return Object.entries(data).flatMap(([label, value]) =>
    value === null || value === undefined || value === false || value === ""
      ? []
      : [{ label, value: String(value) }],
  );
}
export function room(r: CaseRoom): Room {
  return {
    photoKinds: r.kinds.map((value) => ({ value, label: photoKinds[value] })),
    canWrite: r.canWrite,
    photos: r.photos.map((p) => ({
      id: p.id,
      label: photoKinds[p.kind as keyof typeof photoKinds] ?? "Photo",
      by: p.by,
      at: p.recordedAt.toISOString(),
    })),
    notes: r.notes.map((n) => ({
      id: n.id,
      body: n.body,
      by: n.by,
      own: n.own,
      at: n.recordedAt.toISOString(),
    })),
  };
}
const desks: Record<string, Owner> = {
  "/complaints": "Admin",
  "/my-complaints": "Engineer",
  "/returns": "Team",
  "/incoming": "BRC",
};
// The web and the app share one rule for where a case opens. This only reads its answer.
export function target(href: string | null): Target | null {
  const [path, id] = (href ?? "").split("?id=");
  return desks[path] && id ? { desk: desks[path], id } : null;
}
export function field(
  name: string,
  label: string,
  type: FieldType = "text",
  rest: Omit<Field, "name" | "label" | "type" | "value"> & {
    value?: string | null;
  } = {},
): Field {
  const { value, ...more } = rest;
  return { name, label, type, ...more, ...(value && { value }) };
}
export const need = { required: true } as const;
export const more = { advanced: true } as const;
export const pick = <T extends { id: string; name: string; code: string }>(
  rows: T[],
): Option[] =>
  rows.map((r) => ({ value: r.id, label: r.name + " (" + r.code + ")" }));
export const entries = (record: Record<string, string>): Option[] =>
  Object.entries(record).map(([value, label]) => ({ value, label }));
export const list = (values: readonly string[]): Option[] =>
  values.map((v) => ({ value: v, label: v }));
// A path of the web application as a complete address, for sharing from the phone.
export function absolute(path: string) {
  const origin = process.env.APP_URL ?? "";
  return URL.canParse(path, origin) ? new URL(path, origin).href : path;
}
