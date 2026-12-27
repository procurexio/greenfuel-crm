import type { returns } from "../plant-receipts/repository";
import { source, latestPass } from "./schemas";
import { AdminForm } from "../admin/components/form";
import { saveShipping } from "@/app/incoming/shipping";
import { DispatchDialog } from "./confirm";
import { day } from "../field-visits/history";
type Data = Awaited<ReturnType<typeof returns>>;
const labels = {
  recipient: "Recipient",
  phone: "Phone",
  address: "Address",
  city: "City",
  state: "State",
  postalCode: "PIN code",
};
export function Shipping({
  row,
  dc,
  detail,
  write,
  now,
}: {
  row: Data["rows"][number];
  dc?: Data["challans"][number];
  detail: boolean;
  write: boolean;
  now: Date;
}) {
  const c = row.complaint,
    job = row.movements.find((e) => e.kind === "handover");
  const plan = dc?.plan,
    sent = plan?.dispatch;
  const original = source(c.customerName, c.details, c.original);
  const address = dc ? (dc.destination as typeof original) : original;
  const kind = !dc ? "dc" : !plan ? "prepare" : "dispatch";
  const hidden = (
    <>
      <input type="hidden" name="requestId" value={row.id} />
      <input type="hidden" name="version" value={c.version} />
      <input type="hidden" name="kind" value={kind} />
    </>
  );
  const notes = (
    <label>
      Remarks (optional)
      <textarea name="remarks" maxLength={1000} />
    </label>
  );
  const eligible =
    job && latestPass(job.repairs) && (!dc || job.repairs[1].id === dc.qcId);
  return (
    <section className="grid min-w-0 gap-3 rounded-xl border bg-muted/30 p-4 text-sm">
      <h3 className="text-base font-semibold">
        {sent?.delivery
          ? "Delivered"
          : sent
            ? "Pending delivery"
            : plan
              ? "Prepared for dispatch"
              : dc
                ? "Delivery Challan registered"
                : "Awaiting Delivery Challan"}
      </h3>
      {job && eligible ? (
        <p>
          Job {job.reference} · Completed {day(job.repairs[2].actual)} · QC
          passed {day(job.repairs[1].actual)} · Ready{" "}
          {day(job.repairs[0].actual)}
        </p>
      ) : (
        <p role="alert">Check the latest repair and QC records.</p>
      )}
      <p>
        {[
          address.recipient,
          address.phone,
          address.address,
          address.city,
          address.state,
          address.postalCode,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {dc && (
        <>
          <p>
            DC {dc.number} · {day(dc.issued)} · {dc.plantName} · 1 × {dc.model}{" "}
            · {dc.serial}
          </p>
          {detail && (
            <p>
              {dc.reason} · {dc.actor.displayName} · QC {dc.qcId} {dc.remarks}
            </p>
          )}
        </>
      )}
      {plan && (
        <>
          <p>
            {plan.courier} · AWB {plan.tracking} · Expected{" "}
            {plan.expected ? day(plan.expected) : "Unknown"}
          </p>
          {detail && (
            <p>
              {[
                "Proposed " + day(plan.proposed),
                plan.actor.displayName,
                plan.packaging,
                plan.accessories,
                plan.booking,
                plan.contact,
                plan.url,
                plan.remarks,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
        </>
      )}
      {sent?.delivery && (
        <p>
          Delivered {day(sent.delivery.delivered)} · {sent.delivery.source} ·{" "}
          {sent.delivery.recipient} · {sent.delivery.acknowledgment} ·{" "}
          {sent.delivery.remarks} · Confirmed by{" "}
          {sent.delivery.actor.displayName} at{" "}
          {sent.delivery.recordedAt.toISOString()}
        </p>
      )}
      {sent &&
        !sent.delivery &&
        detail &&
        write &&
        c.status === "DISPATCHED" && (
          <AdminForm
            action={saveShipping}
            label="Confirm delivery"
            confirm="Record actual delivery permanently?"
          >
            <input type="hidden" name="kind" value="deliver" />
            <input type="hidden" name="id" value={sent.id} />
            <input type="hidden" name="version" value={c.version} />
            <label>
              Actual delivery date
              <input name="delivered" type="date" required />
            </label>
            <label>
              Confirmation source
              <input name="source" required />
            </label>
            <label>
              Acknowledgment or reference
              <input name="acknowledgment" />
            </label>
            <label>
              Recipient
              <input name="recipient" />
            </label>
            <label>
              Delivery remarks
              <textarea name="remarks" />
            </label>
          </AdminForm>
        )}
      {sent && (
        <>
          <p>
            Dispatched {sent.dispatchedAt.toISOString()} ·{" "}
            {!sent.delivery && (
              <>
                {" "}
                {Math.floor(
                  (now.getTime() - sent.dispatchedAt.getTime()) / 3600000,
                )}{" "}
                hours in transit
              </>
            )}
          </p>
          {detail && (
            <p>
              Dispatch {sent.id} · {sent.actor.displayName} {sent.remarks}
            </p>
          )}
        </>
      )}
      {detail &&
        write &&
        eligible &&
        !sent &&
        c.status === "READY_DISPATCH" &&
        (!dc ? (
          <AdminForm
            label="Register external DC"
            action={saveShipping}
            confirm="Save the verified destination and external challan permanently?"
          >
            {hidden}
            <label>
              Delivery Challan number
              <input name="number" required maxLength={128} />
            </label>
            <label>
              Challan date
              <input name="issued" type="date" required />
            </label>
            <label>
              Reason for dispatch
              <input name="reason" required />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
                <label key={k}>
                  {labels[k]}
                  <input
                    required
                    name={k}
                    defaultValue={original[k]}
                    readOnly={!!original[k]}
                  />
                </label>
              ))}
            </div>
            {notes}
            <label>
              <input type="checkbox" name="verified" value="yes" required /> I
              verified the recipient, phone and delivery address.
            </label>
          </AdminForm>
        ) : !plan ? (
          <AdminForm
            label="Prepare dispatch"
            action={saveShipping}
            confirm="Save these courier details permanently? Physical dispatch requires a separate confirmation."
          >
            {hidden}
            <label>
              Proposed dispatch date
              <input name="proposed" type="date" required />
            </label>
            <label>
              Packaging condition
              <input name="packaging" required />
            </label>
            <label>
              Accessories (optional)
              <input name="accessories" />
            </label>
            <label>
              Courier provider
              <input name="courier" required />
            </label>
            <label>
              Tracking / AWB number
              <input name="tracking" required />
            </label>
            <label>
              Booking reference (optional)
              <input name="booking" />
            </label>
            <label>
              Courier contact (optional)
              <input name="contact" />
            </label>
            <label>
              Tracking URL (optional)
              <input name="url" type="url" />
            </label>
            <label>
              Expected delivery (optional)
              <input type="date" name="expected" />
            </label>
            {notes}
          </AdminForm>
        ) : (
          <DispatchDialog>
            <p className="mb-4 wrap-anywhere">
              {c.reference} · DC {dc.number} · {plan.courier} · {plan.tracking}{" "}
              · {address.recipient}
            </p>
            <AdminForm action={saveShipping} label="Record dispatch">
              {hidden}
              <label>
                Enter the physical serial number
                <input required autoComplete="off" name="serial" />
              </label>
              <label>
                Actual dispatch time (plant local)
                <input required name="actual" type="datetime-local" />
              </label>
              {notes}
              <label>
                <input type="checkbox" name="confirmed" value="yes" required />{" "}
                I confirm physical handoff to the courier. This entry is
                permanent.
              </label>
            </AdminForm>
          </DispatchDialog>
        ))}
    </section>
  );
}
