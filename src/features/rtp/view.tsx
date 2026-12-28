import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminForm } from "../admin/components/form";
import { saveRtp } from "@/app/complaints/rtp/actions";
import { ActionPicker } from "@/components/ui/action-picker";
import { Empty, Facts, Notice, Panel } from "@/components/ui/panel";
import { Pager, SearchBar } from "@/components/ui/list";
import { dateLabel, stamp } from "@/lib/time";
import { Age } from "../complaints/age";
import { CaseRoom } from "../cases/room";
import { CaseHeader } from "../journey/case-header";
import { NextPanel } from "../journey/progress";
import { Badge } from "./history";
import { names, statuses } from "./schemas";
import type { approvals } from "./repository";
const path = "/complaints/rtp";
function Decision({
  context,
  reject = false,
}: {
  context: Record<string, string | number>;
  reject?: boolean;
}) {
  return (
    <AdminForm
      action={saveRtp}
      label={reject ? "Reject request" : "Approve plant repair"}
      tone={reject ? "danger" : "primary"}
    >
      {Object.entries({
        ...context,
        action: reject ? "reject" : "approve",
      }).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <label>
        {reject
          ? "Why not? The engineer will read this."
          : "Note for the Plant Team (optional)"}
        <textarea required={reject} maxLength={2000} name="notes" rows={2} />
      </label>
      <label>
        <input type="checkbox" name="reviewed" required value="yes" />I read the
        visit report and the reason
      </label>
    </AdminForm>
  );
}
type Data = Awaited<ReturnType<typeof approvals>>;
export function Approvals({
  record: r,
  work,
  f,
  canDecide,
  counts,
  more,
  rows,
  review,
  room,
}: Data) {
  if (f.id && (!r || !work)) notFound();
  if (r && work) {
    const c = r.complaint,
      v = r.visit,
      a = c.assignments[0];
    const open = c.status === "RTP_PENDING" && r.status === "PENDING";
    const context = a && {
      id: c.id,
      assignmentId: a.id,
      version: c.version,
      requestId: r.id,
    };
    const evidence = (
      <Facts
        data={{
          "Why plant repair": r.reason,
          "What the engineer found": v.findings,
          "Work already done": v.repair,
          Condition: v.condition,
          "Reported problem": v.problem,
          "Visit remarks": v.remarks,
          "Serial on the product": v.observedSerial || "Not read",
          "Serial on our record":
            c.unit?.plantId === c.plantId
              ? c.unit.serialCanonical
              : "Not linked yet",
          Visit:
            v.actualDate &&
            dateLabel(v.actualDate) +
              " by " +
              v.assignment.engineer.displayName,
          "Request remarks": r.remarks === v.remarks ? null : r.remarks,
        }}
      />
    );
    return (
      <>
        <CaseHeader
          work={work}
          approved={r.status === "APPROVED"}
          back={{ href: path, title: "Repair approvals" }}
          closed={c.closures[0]?.reopened ? undefined : c.closures[0]}
        >
          <Badge status={r.status} />
        </CaseHeader>
        {open ? (
          <NextPanel step={work.step} mine={canDecide && !!context}>
            {evidence}
            {review && (
              <Notice>
                The serial number is not confirmed yet. You can approve now. It
                is checked again when the product reaches the plant.
              </Notice>
            )}
            {context && (
              <ActionPicker
                ask
                label="Your decision"
                options={[
                  {
                    key: "approve",
                    title: "Approve",
                    help: "The Plant Team arranges pickup or drop-off.",
                    content: <Decision context={context} />,
                  },
                  {
                    key: "reject",
                    title: "Reject",
                    help: "The engineer arranges another visit.",
                    content: <Decision context={context} reject />,
                  },
                ]}
              />
            )}
          </NextPanel>
        ) : null}
        {(!open || !canDecide || !context) && (
          <Panel title="Request details">
            {evidence}
            {r.reviewer && (
              <p>
                <strong>{names[r.status]}</strong> by {r.reviewer.displayName}
                {r.decidedAt && ", " + stamp(r.decidedAt)}
                {r.decisionNotes && ". " + r.decisionNotes}
              </p>
            )}
          </Panel>
        )}
        {room && <CaseRoom room={room} />}
        <Link
          className="secondary justify-self-start"
          href={"/complaints?id=" + c.id}
        >
          Open the full complaint
        </Link>
      </>
    );
  }
  const link = (status: string, page = 1) =>
    path + "?" + new URLSearchParams({ q: f.q, status, page: String(page) });
  return (
    <>
      <nav className="flex flex-wrap gap-2" aria-label="Request status">
        {[...statuses, ""].map((s) => (
          <Link
            key={s}
            aria-current={s === f.status ? "true" : undefined}
            className="flex min-h-11 items-center gap-2 rounded-full border bg-card px-4 text-sm font-medium hover:border-primary aria-[current=true]:border-brand aria-[current=true]:bg-brand aria-[current=true]:text-white"
            href={link(s)}
          >
            {names[s] ?? "All"}
            <span className="tabular-nums">
              {counts
                .filter((c) => !s || c.status === s)
                .reduce((n, c) => n + c._count, 0)}
            </span>
          </Link>
        ))}
      </nav>
      <SearchBar
        path={path}
        q={f.q}
        placeholder="Customer, reference, model or serial"
      >
        <input type="hidden" name="status" value={f.status} />
      </SearchBar>
      {rows.length ? (
        <ul className="min-w-0 divide-y rounded-2xl border bg-card">
          {rows.map((r) => (
            <li
              key={r.id}
              className="flex min-w-0 flex-col gap-3 p-4 wrap-anywhere sm:flex-row sm:items-center sm:px-5"
            >
              <div className="grid min-w-0 flex-1 gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <strong>{r.complaint.customerName}</strong>
                  <Badge status={r.status} />
                  <Age
                    at={r.complaint.registeredAt}
                    closed={
                      r.complaint.closures[0]?.reopened
                        ? undefined
                        : r.complaint.closures[0]
                    }
                  />
                </div>
                <p className="line-clamp-2 text-sm">{r.reason}</p>
                <p className="text-sm text-muted-foreground">
                  {r.complaint.reportedModel} ·{" "}
                  {r.complaint.assignments[0]?.engineer.displayName} ·{" "}
                  {stamp(r.requestedAt)}
                </p>
              </div>
              <Link
                className={r.status === "PENDING" ? "primary" : "secondary"}
                href={path + "?id=" + r.id}
              >
                {r.status === "PENDING" ? "Review request" : "View"}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No requests here">
          Requests appear when an engineer recommends plant repair.
        </Empty>
      )}
      <Pager page={f.page} more={more} link={(page) => link(f.status, page)} />
    </>
  );
}
