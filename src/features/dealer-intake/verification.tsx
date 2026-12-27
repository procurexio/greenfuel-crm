import type { Listing } from "../complaints/repository";
import { save } from "@/app/complaints/actions";
import { AdminForm } from "../admin/components/form";
export function Verification({
  row: r,
  global,
}: {
  row: NonNullable<Listing["record"]>;
  global: boolean;
}) {
  const observed =
    r.status === "FOLLOW_UP"
      ? r.assignments
          .flatMap((a) => a.visits)
          .sort((a, b) => b.version - a.version)[0]?.observedSerial
      : null;
  const steps = {
    customer: "Link authorized customer",
    create: "Register new customer",
    unit: "Link registered unit",
    register: "Register physical unit",
    catalog: "Request IT catalog review",
  };
  return (
    <section className="grid gap-3 rounded-xl border p-4">
      <h3 className="font-semibold">Dealer submission · {r.dealerCode}</h3>
      <p>
        {r.customer
          ? r.customer.code + " · " + r.customer.name
          : "Pending customer verification"}{" "}
        · {r.unit ? "Verified unit" : "Pending product verification"}
      </p>
      {!r.unit && !r.reportedSerial && r.customer && (
        <p>
          {observed
            ? "Verify the exact serial observed by the engineer before further service."
            : "Assignment allows serial inspection only until verification."}
        </p>
      )}
      {r.catalogRequest && <p>Catalog request · {r.catalogRequest}</p>}
      {!global &&
        (r.status === "NEW" || !!observed) &&
        !r.unit &&
        Object.entries(steps)
          .filter(([k]) =>
            k === "catalog"
              ? !r.catalogRequest && !r.modelId
              : r.customer
                ? ["unit", "register"].includes(k)
                : ["customer", "create"].includes(k),
          )
          .map(([step, title]) => (
            <details key={step + r.version}>
              <summary className="cursor-pointer py-2 font-semibold text-primary">
                {title}
              </summary>
              <AdminForm
                action={save}
                label={title}
                confirm="Confirm these verified details?"
              >
                {Object.entries({
                  action: "verify",
                  step,
                  id: r.id,
                  version: r.version,
                }).map(([k, v]) => (
                  <input type="hidden" name={k} value={v} key={k} />
                ))}
                {step === "customer" && (
                  <label>
                    Customer code
                    <input required name="code" />
                  </label>
                )}
                {step === "create" && (
                  <>
                    <label>
                      Verified name
                      <input
                        required
                        name="name"
                        defaultValue={r.customerName}
                      />
                    </label>
                    <label>
                      Type
                      <select name="kind" required defaultValue="">
                        <option value="">Select</option>
                        <option>INDIVIDUAL</option>
                        <option>COMPANY</option>
                      </select>
                    </label>
                    <label>
                      <input type="checkbox" name="confirmed" value="yes" />{" "}
                      Verified separate identity if contact details are shared
                    </label>
                  </>
                )}
                {step === "catalog" && (
                  <label>
                    Model information for IT
                    <textarea
                      name="note"
                      required
                      defaultValue={r.reportedModel}
                    />
                  </label>
                )}
                {step === "register" && (
                  <label>
                    Approved model code
                    <input name="code" required defaultValue={r.model?.code} />
                  </label>
                )}
                {["unit", "register"].includes(step) && (
                  <label>
                    Verified serial number
                    <input
                      name="serial"
                      required
                      readOnly={!!observed}
                      defaultValue={observed ?? r.reportedSerial ?? ""}
                    />
                  </label>
                )}
                <label>
                  <input type="checkbox" name="verified" required value="yes" />{" "}
                  I verified the details
                </label>
              </AdminForm>
            </details>
          ))}
    </section>
  );
}
