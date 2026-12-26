import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Age } from "../complaints/age";
import type { queue } from "./queue";
export function QueueView({
  rows,
  id,
  q,
  page,
  status,
  more,
}: Awaited<ReturnType<typeof queue>>) {
  if (id && !rows.length) notFound();
  const path = "/my-complaints";
  const link = (page: number) =>
    path + "?" + new URLSearchParams({ q, status, page: String(page) });
  return (
    <>
      {id ? (
        <Link href={path} className="text-primary">
          ← My Complaints
        </Link>
      ) : (
        <form className="grid gap-3 sm:grid-cols-3 sm:items-end">
          <label>
            Search my complaints
            <input
              name="q"
              defaultValue={q}
              placeholder="Reference, customer, serial or model"
            />
          </label>
          <label>
            Status
            <select defaultValue={status} name="status">
              <option value="">All current</option>
              <option value="ASSIGNED">Assigned</option>
            </select>
          </label>
          <button className="secondary">Apply filters</button>
        </form>
      )}
      {!rows.length && <p>No current assignments match this view.</p>}
      {rows.map((r) => (
        <Card key={r.id} className="min-w-0 gap-2 px-4 wrap-anywhere">
          <div className="flex flex-wrap justify-between gap-2">
            <h2 className="font-semibold">{r.reference}</h2>
            <Age at={r.registeredAt} />
          </div>
          <p className="text-sm text-muted-foreground">
            {r.status === "ASSIGNED" ? "Assigned" : r.status} ·{" "}
            {r.assignedAt.toISOString()}
          </p>
          <strong>{r.customer}</strong>
          <p>{r.location}</p>
          <p>
            {r.model} · {r.serial || "Serial unknown"}
          </p>
          <p>{r.issue}</p>
          {r.detail ? (
            <>
              <p>
                {r.detail.phone} {r.detail.email}
              </p>
              <p>
                Reported model · {r.detail.reportedModel} ·{" "}
                {r.detail.identification}
              </p>
              <p className="whitespace-pre-wrap">{r.detail.description}</p>
            </>
          ) : (
            <Link className="primary mt-2" href={path + "?id=" + r.id}>
              View complaint
            </Link>
          )}
        </Card>
      ))}
      {!id && (
        <div className="flex gap-3">
          {page > 1 && (
            <Link className="secondary" href={link(page - 1)}>
              Previous
            </Link>
          )}
          {more && (
            <Link className="secondary" href={link(page + 1)}>
              Next
            </Link>
          )}
        </div>
      )}
    </>
  );
}
