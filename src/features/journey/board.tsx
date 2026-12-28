import { Pager } from "@/components/ui/list";
import { Paged } from "@/components/ui/paged";
import Link from "next/link";
import { Empty, Fold, Notice } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { dateLabel } from "@/lib/time";
import { Age } from "../complaints/age";
import type { work, Work, Desk } from "./repository";
import { batchSize, type Owner } from "./steps";
type Data = Awaited<ReturnType<typeof work>>;
// The order people should work through their queue.
const groups: Record<Owner, [string, string[]][]> = {
  Admin: [
    ["Verify new dealer complaints", ["customer", "product"]],
    ["Assign an engineer", ["assign"]],
    ["Approve plant repair", ["approve"]],
    ["Identify the product", ["identify", "serial"]],
    ["Decide on a repair", ["repair-decision"]],
    ["Review and close", ["close"]],
  ],
  Engineer: [
    ["Visits to record", ["report"]],
    ["Visits to arrange", ["schedule"]],
    ["Requests to send", ["request"]],
  ],
  Team: [
    ["Arrange returns", ["plan"]],
    ["Collect products", ["pickup"]],
    ["Receive at the gate", ["gate"]],
    ["Enter GRN", ["grn"]],
    ["Hand over to Repair Centre", ["handover"]],
  ],
  BRC: [
    ["Start diagnosis", ["inspect", "diagnose"]],
    ["Repairs in progress", ["start", "complete"]],
    ["Waiting for parts", ["resume"]],
    ["Quality check", ["pass"]],
    ["Get ready to send", ["ready", "dc", "prepare", "dispatch"]],
    ["Confirm delivery", ["deliver"]],
  ],
};
export function href(owner: Owner, item: Work) {
  switch (owner) {
    case "Engineer":
      return "/my-complaints?id=" + item.id;
    case "Team":
      return "/returns?id=" + item.requestId;
    case "BRC":
      return "/incoming?id=" + item.requestId;
    case "Admin":
      return item.step?.key === "approve"
        ? "/complaints/rtp?id=" + item.requestId
        : "/complaints?id=" + item.id;
  }
}
export function Due({ item, today }: { item: Work; today: string }) {
  if (!item.due) return null;
  const late = item.due < today;
  return (
    <Badge tone={late ? "bad" : item.due === today ? "warn" : "neutral"}>
      {late
        ? "Was due " + dateLabel(item.due)
        : item.due === today
          ? "Today"
          : dateLabel(item.due)}
      {item.time ? ", " + item.time : ""}
    </Badge>
  );
}
export function Task({
  item,
  owner,
  now,
  today,
  mine = true,
}: {
  item: Work;
  owner: Owner;
  now: number;
  today: string;
  mine?: boolean;
}) {
  return (
    <li className="flex min-w-0 flex-col gap-3 p-4 wrap-anywhere sm:flex-row sm:items-center sm:gap-5 sm:px-5">
      <div className="grid min-w-0 flex-1 gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={href(owner, item)}
            className="text-base font-semibold hover:text-primary hover:underline"
          >
            {item.customer}
          </Link>
          <Due item={item} today={today} />
          <Age at={item.registeredAt} now={now} />
        </div>
        <p className="text-sm">
          {item.issue}
          <span className="text-muted-foreground">
            {" "}
            · {item.product || "Product not known"}
          </span>
        </p>
        <p className="text-sm text-muted-foreground">
          {owner === "Engineer" || owner === "Team"
            ? item.place
            : [item.reference, item.engineer].filter(Boolean).join(" · ")}
        </p>
        {!mine && <p className="text-sm font-medium">{item.step?.waiting}</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        {mine && item.phone && (owner === "Engineer" || owner === "Team") && (
          <a
            className="secondary flex-1 sm:flex-none"
            href={"tel:" + item.phone.replace(/[^\d+]/g, "")}
          >
            Call
          </a>
        )}
        <Link
          className={(mine ? "primary" : "secondary") + " flex-1 sm:flex-none"}
          href={href(owner, item)}
        >
          {mine ? item.step?.button : "View"}
        </Link>
      </div>
    </li>
  );
}
// Someone with very many open cases goes through them in batches.
function Batches({ more, batch }: { more: boolean; batch: number }) {
  if (!more && batch === 1) return null;
  return (
    <Notice tone="info">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>
          You have many open cases. This is group {batch}, oldest first, with up
          to {batchSize} cases.
        </span>
        <Pager
          label="Case groups"
          page={batch}
          more={more}
          link={(n) => "/?batch=" + n}
        />
      </div>
    </Notice>
  );
}
function DeskView({ desk, data }: { desk: Desk; data: Data }) {
  const { owner, mine, waiting } = desk;
  const { now, today } = data;
  const sections = groups[owner]
    .map(([title, keys]) => ({
      title,
      items: mine
        .filter((i) => keys.includes(i.step!.key))
        // Dated work first, earliest date on top. Everything else stays oldest first.
        .sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999")),
    }))
    .filter((s) => s.items.length);
  return (
    <div className="grid min-w-0 gap-6">
      <Batches more={desk.more} batch={data.batch} />
      {!sections.length && (
        <Empty title="You are all caught up">
          New work appears here as soon as it is your turn.
        </Empty>
      )}
      {sections.length > 1 && (
        <nav aria-label="Work groups" className="flex flex-wrap gap-2">
          {sections.map((s) => (
            <a
              key={s.title}
              href={"#" + owner + s.title.replaceAll(" ", "-")}
              className="flex min-h-11 items-center gap-2 rounded-full border bg-card px-4 text-sm font-medium hover:border-primary"
            >
              {s.title}
              <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-semibold text-white tabular-nums">
                {s.items.length}
              </span>
            </a>
          ))}
        </nav>
      )}
      {sections.map((s) => (
        <section
          key={s.title}
          id={owner + s.title.replaceAll(" ", "-")}
          className="grid min-w-0 scroll-mt-4 gap-3"
        >
          <h3 className="text-lg font-semibold">
            {s.title}{" "}
            <span className="font-normal text-muted-foreground tabular-nums">
              {s.items.length}
            </span>
          </h3>
          <Paged
            label={s.title}
            className="min-w-0 divide-y rounded-2xl border bg-card"
          >
            {s.items.map((item) => (
              <Task
                key={item.id}
                item={item}
                owner={owner}
                now={now}
                today={today}
              />
            ))}
          </Paged>
        </section>
      ))}
      {waiting.length > 0 && (
        <Fold
          title="Waiting for someone else"
          note={waiting.length + (waiting.length === 1 ? " case" : " cases")}
        >
          <Paged
            label="Waiting cases"
            className="-mx-4 min-w-0 divide-y border-t sm:-mx-6"
          >
            {waiting.map((item) => (
              <Task
                key={item.id}
                item={item}
                owner={owner}
                now={now}
                today={today}
                mine={false}
              />
            ))}
          </Paged>
        </Fold>
      )}
    </div>
  );
}
const places: Record<Owner, string> = {
  Admin: "Plant Admin",
  Engineer: "Field visits",
  Team: "Plant operations",
  BRC: "Repair Centre",
};
export function Board({ data }: { data: Data }) {
  const total =
    data.desks.reduce((n, d) => n + d.mine.length, 0) +
    (data.catalog?.length ?? 0);
  return (
    <div className="grid min-w-0 gap-8">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Hello, {data.name}
        </h2>
        <p className="mt-1 text-muted-foreground">
          {total
            ? total +
              (total === 1 ? " case needs" : " cases need") +
              " your action."
            : "No case needs your action right now."}
        </p>
      </div>
      {data.catalog &&
        (data.catalog.length ? (
          <section className="grid min-w-0 gap-3">
            <h3 className="text-lg font-semibold">
              Match product models{" "}
              <span className="font-normal text-muted-foreground">
                {data.catalog.length}
              </span>
            </h3>
            <Paged
              label="Product models to match"
              className="min-w-0 divide-y rounded-2xl border bg-card"
            >
              {data.catalog.map((c) => (
                <li
                  key={c.id}
                  className="flex flex-col gap-3 p-4 wrap-anywhere sm:flex-row sm:items-center sm:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <strong>{c.reportedModel || "Model not reported"}</strong>
                    <p className="text-sm text-muted-foreground">
                      {[c.reference, c.plant.name, c.catalogRequest]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <Link className="primary" href={"/complaints?id=" + c.id}>
                    Choose model
                  </Link>
                </li>
              ))}
            </Paged>
            <Batches more={data.moreCatalog} batch={data.batch} />
          </section>
        ) : (
          <Empty title="You are all caught up">
            Requests to match a product model appear here.
          </Empty>
        ))}
      {data.desks.map((desk) => (
        <section key={desk.owner} className="grid min-w-0 gap-4">
          {data.desks.length > 1 && (
            <h2 className="border-b pb-2 text-xl font-semibold">
              {places[desk.owner]}
            </h2>
          )}
          <DeskView desk={desk} data={data} />
        </section>
      ))}
    </div>
  );
}
