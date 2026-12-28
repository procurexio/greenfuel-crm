import { Scan } from "@/components/ui/scan";
import type { returns } from "../plant-receipts/repository";
import { source, clearance } from "./schemas";
import { AdminForm } from "../admin/components/form";
import { ActionPicker } from "@/components/ui/action-picker";
import { Facts, Notice } from "@/components/ui/panel";
import { saveShipping } from "@/app/incoming/shipping";
import { dateLabel, stamp } from "@/lib/time";
type Data = Awaited<ReturnType<typeof returns>>;
type Props = {
  row: Data["rows"][number];
  dc?: Data["challans"][number];
};
const labels = {
  recipient: "Customer name",
  phone: "Phone",
  address: "Address",
  city: "City",
  state: "State",
  postalCode: "PIN code",
};
function Remarks() {
  return (
    <label>
      Remarks (optional)
      <textarea name="remarks" maxLength={1000} rows={2} />
    </label>
  );
}
export function ShippingActions({
  row,
  dc,
  now,
}: Props & {
  // Plant local time.
  now: string;
}) {
  const c = row.complaint,
    job = row.movements.find((e) => e.kind === "handover");
  const today = now.slice(0, 10);
  const plan = dc?.plan,
    sent = plan?.dispatch;
  const cleared = job && clearance(job.repairs, c.decisions);
  if (sent)
    return (
      <ActionPicker
        ask
        label="What happened to the delivery?"
        options={[
          {
            key: "deliver",
            title: "It was delivered",
            help: "The Plant Admin reviews and closes the case.",
            content: (
              <AdminForm action={saveShipping} label="Confirm delivery">
                <input type="hidden" name="kind" value="deliver" />
                <input type="hidden" name="id" value={sent.id} />
                <input type="hidden" name="version" value={c.version} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <label>
                    Delivery date
                    <input
                      name="delivered"
                      type="date"
                      required
                      defaultValue={today}
                      max={today}
                    />
                  </label>
                  <label>
                    How do you know?
                    <input
                      name="source"
                      required
                      placeholder="Courier website, customer call"
                    />
                  </label>
                  <label>
                    Received by (optional)
                    <input name="recipient" />
                  </label>
                  <label>
                    Proof or reference (optional)
                    <input name="acknowledgment" />
                  </label>
                </div>
                <Remarks />
              </AdminForm>
            ),
          },
          {
            key: "problem",
            title: "There is a problem",
            help: "Customer away, wrong address or a delay. The shipment stays open.",
            content: (
              <AdminForm action={saveShipping} label="Save problem">
                <input type="hidden" name="kind" value="problem" />
                <input type="hidden" name="id" value={sent.id} />
                <input type="hidden" name="version" value={c.version} />
                <label>
                  What happened, and what is next?
                  <textarea name="reason" required maxLength={2000} />
                </label>
              </AdminForm>
            ),
          },
        ]}
      />
    );
  if (!cleared || (dc && cleared.qcId !== dc.qcId))
    return (
      <Notice tone="bad">
        The latest repair has no passed quality check. Check the repair history.
      </Notice>
    );
  const original = source(c.customerName, c.details, c.original);
  const kind = !dc ? "dc" : !plan ? "prepare" : "dispatch";
  const hidden = Object.entries({
    requestId: row.id,
    version: c.version,
    kind,
  }).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />);
  if (!dc)
    return (
      <AdminForm label="Save challan" action={saveShipping}>
        {hidden}
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            Challan number
            <input name="number" required maxLength={128} autoComplete="off" />
          </label>
          <label>
            Challan date
            <input
              name="issued"
              type="date"
              required
              defaultValue={today}
              max={today}
            />
          </label>
          <label className="sm:col-span-2">
            Reason for sending
            <input
              name="reason"
              required
              defaultValue={
                cleared.qcId
                  ? "Repaired product returned to customer"
                  : "Product returned without repair"
              }
            />
          </label>
          {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
            <label key={k} className={k === "address" ? "sm:col-span-2" : ""}>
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
        <Remarks />
        <label>
          <input type="checkbox" name="verified" value="yes" required />I
          checked the name, phone and address with the customer
        </label>
      </AdminForm>
    );
  if (!plan)
    return (
      <AdminForm label="Save courier details" action={saveShipping}>
        {hidden}
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            Courier company
            <input name="courier" required />
          </label>
          <label>
            Tracking number (AWB)
            <input name="tracking" required autoComplete="off" />
          </label>
          <label>
            Planned dispatch date
            <input name="proposed" type="date" required defaultValue={today} />
          </label>
          <label>
            Expected delivery (optional)
            <input type="date" name="expected" min={today} />
          </label>
          <label>
            Packing
            <input
              name="packaging"
              required
              placeholder="For example: original box, sealed"
            />
          </label>
        </div>
        <details>
          <summary className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">
            Add more detail (optional)
          </summary>
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <label>
              Accessories packed
              <input name="accessories" />
            </label>
            <label>
              Booking number
              <input name="booking" />
            </label>
            <label>
              Courier contact
              <input name="contact" />
            </label>
            <label className="sm:col-span-2">
              Tracking link
              <input name="url" type="url" />
            </label>
          </div>
        </details>
        <Remarks />
      </AdminForm>
    );
  return (
    <AdminForm action={saveShipping} label="Record dispatch">
      {hidden}
      <p className="text-sm">
        {plan.courier}, tracking <strong>{plan.tracking}</strong>, challan{" "}
        <strong>{dc.number}</strong>
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          Type the serial number on the product
          <input required autoComplete="off" name="serial" spellCheck={false} />
          <Scan />
        </label>
        <label>
          When did the courier take it?
          <input
            required
            name="actual"
            type="datetime-local"
            defaultValue={now}
          />
        </label>
      </div>
      <Remarks />
      <label>
        <input type="checkbox" name="confirmed" value="yes" required />
        The courier has the product
      </label>
    </AdminForm>
  );
}
export function ShippingRecord({ row, dc }: Props) {
  if (!dc) return null;
  const { plan } = dc,
    sent = plan?.dispatch;
  const to = dc.destination as Record<keyof typeof labels, string>;
  return (
    <Facts
      data={{
        "Delivery challan": dc.number + ", " + dateLabel(dc.issued),
        Reason: dc.reason,
        "Deliver to": [
          to.recipient,
          to.address,
          to.city,
          to.state,
          to.postalCode,
          to.phone,
        ]
          .filter(Boolean)
          .join(", "),
        Courier: plan && plan.courier + ", " + plan.tracking,
        Tracking: plan?.url && (
          <a
            className="text-primary underline"
            href={plan.url}
            target="_blank"
            rel="noreferrer noopener"
          >
            Open courier page
          </a>
        ),
        "Expected delivery": plan?.expected && dateLabel(plan.expected),
        Dispatched:
          sent && stamp(sent.dispatchedAt) + " by " + sent.actor.displayName,
        "Delivery problems": row.complaint.decisions
          .filter((d) => d.kind === "delivery.problem")
          .map((d) => stamp(d.recordedAt) + ": " + d.reason)
          .join("\n"),
        Delivered:
          sent?.delivery &&
          [
            dateLabel(sent.delivery.delivered),
            sent.delivery.recipient,
            sent.delivery.source,
            sent.delivery.acknowledgment,
          ]
            .filter(Boolean)
            .join(", "),
      }}
    />
  );
}
