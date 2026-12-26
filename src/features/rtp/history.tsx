import type { history } from "./repository";
import type { Timeline } from "../field-visits/repository";
import { names } from "./schemas";
import { AdminForm } from "../admin/components/form";
import { saveRtp } from "@/app/complaints/rtp/actions";
import Link from "next/link";
type Requests = Awaited<ReturnType<typeof history>>;
export function Badge({ status }: { status: string }) {
  return (
    <span
      className={
        "rounded-full px-3 py-1 text-sm font-semibold " +
        (status === "PENDING"
          ? "bg-amber-100 text-amber-900"
          : status === "APPROVED"
            ? "bg-green-100 text-green-900"
            : "bg-red-100 text-red-900")
      }
    >
      {names[status]}
    </span>
  );
}
export function History({
  requests,
  admin = false,
}: {
  requests: Requests;
  admin?: boolean;
}) {
  if (!requests.length) return null;
  return (
    <section className="grid gap-4 border-t pt-4">
      <h3 className="font-semibold">RTP history</h3>
      {requests.map((r) => (
        <article
          key={r.id}
          className="space-y-2 rounded-lg border p-4 whitespace-pre-wrap"
        >
          <Badge status={r.status} />
          <p>
            {r.requester.displayName} · {r.requestedAt.toISOString()}
          </p>
          <p>
            Visit · {r.visit.actualDate?.toISOString().slice(0, 10)} ·{" "}
            {r.visit.observedSerial || "No observed serial"}
          </p>
          <p>{r.reason}</p>
          {r.remarks && <p>{r.remarks}</p>}
          {r.reviewer && (
            <p>
              {names[r.status]} by {r.reviewer.displayName} ·{" "}
              {r.decidedAt?.toISOString()}
            </p>
          )}
          {r.decisionNotes && (
            <p>
              <strong>
                {r.status === "REJECTED"
                  ? "Rejection reason"
                  : "Decision remarks"}
              </strong>{" "}
              · {r.decisionNotes}
            </p>
          )}
          {admin && (
            <Link className="secondary" href={"/complaints/rtp?id=" + r.id}>
              View request
            </Link>
          )}
        </article>
      ))}
    </section>
  );
}
export function EngineerRtp({
  context,
  requests,
  visit,
  status,
}: {
  context: { id: string; version: number; assignmentId: string };
  requests: Requests;
  visit?: Timeline[number];
  status: string;
}) {
  return (
    <>
      {status === "RTP_RECOMMENDED" && visit?.outcome === "RTP_RECOMMENDED" && (
        <section className="rounded-lg border p-4">
          <h3 className="mb-3 font-semibold">Refer to plant</h3>
          <AdminForm
            action={saveRtp}
            label="Submit RTP Request"
            confirm="Send this visit and reason for Plant Admin review?"
          >
            {Object.entries({
              ...context,
              action: "submit",
              visitId: visit.id,
            }).map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
            <p>Visit · {visit.actualDate?.toISOString().slice(0, 10)}</p>
            <p>{visit.findings}</p>
            <p>{visit.repair}</p>
            <label>
              Reason for plant repair
              <textarea
                name="reason"
                required
                defaultValue={visit.reason ?? ""}
                maxLength={2000}
                className="rounded-lg border p-3 text-base"
              />
            </label>
            <label>
              Additional remarks
              <textarea
                name="remarks"
                maxLength={2000}
                className="rounded-lg border p-3 text-base"
              />
            </label>
          </AdminForm>
        </section>
      )}
      {status === "RTP_PENDING" && <p>Awaiting Plant Admin review.</p>}
      {status === "RTP_APPROVED" && (
        <p>RTP approved. Collection and receipt remain separate steps.</p>
      )}
      {status === "FOLLOW_UP" && requests[0]?.status === "REJECTED" && (
        <p>Schedule another visit. A new request needs a new recommendation.</p>
      )}
      <History requests={requests} />
    </>
  );
}
