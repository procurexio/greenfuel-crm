import { AdminForm } from "../admin/components/form";
import { saveMovement } from "@/app/returns/actions";
import { actions } from "./schemas";
type Staff = { id: string; displayName: string }[];
export function MovementForm({
  kind,
  id,
  version,
  mode,
  team,
  brc,
  address,
  contact,
}: {
  kind: keyof typeof actions;
  id: string;
  version: number;
  mode: string;
  team: Staff;
  brc: Staff;
  address: string;
  contact: string;
}) {
  const plan = kind === "plan",
    gate = kind === "gate",
    pickup = kind === "pickup",
    handover = kind === "handover";
  const title = plan
    ? mode === "pickup"
      ? "Schedule pickup"
      : "Schedule customer drop-off"
    : actions[kind];
  return (
    <details className="rounded-lg border p-4">
      <summary className="cursor-pointer py-2 font-semibold text-primary">
        {title}
      </summary>
      <AdminForm
        action={saveMovement}
        label={title}
        confirm="Confirm this permanent record?"
      >
        {Object.entries({ kind, requestId: id, version }).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        {plan ? (
          <>
            <input type="hidden" name="mode" value={mode} />
            <label>
              Expected date
              <input name="expected" type="date" required={mode === "pickup"} />
            </label>
            <label>
              Collection address
              <input name="address" defaultValue={address} required />
            </label>
            <label>
              Contact
              <input name="contact" defaultValue={contact} required />
            </label>
          </>
        ) : kind === "grn" ? (
          <>
            <label>
              External GRN number
              <input required name="reference" />
            </label>
            <label>
              GRN date
              <input required name="date" type="date" />
            </label>
            <p>Quantity 1 · Serial and condition from the gate receipt</p>
          </>
        ) : (
          <label>
            Actual {gate ? "arrival" : kind === "failed" ? "attempt" : kind}{" "}
            date and time (plant local)
            <input type="datetime-local" required name="actual" />
          </label>
        )}
        {(plan || pickup || handover) && (
          <label>
            {handover ? "Receiving BRC employee" : "Responsible employee"}
            <select name="employeeId" required={!plan}>
              <option value="">Select employee</option>
              {(handover ? brc : team).map((e) => (
                <option value={e.id} key={e.id}>
                  {e.displayName}
                </option>
              ))}
            </select>
          </label>
        )}
        {kind === "failed" && (
          <label>
            Reason for failed attempt
            <input required name="reason" />
          </label>
        )}
        {(pickup || gate) && (
          <>
            <label>
              {gate ? "Delivered by" : "Customer handover details"}
              <input required name="person" />
            </label>
            <label>
              Observed serial
              <input name="serial" autoCapitalize="none" spellCheck={false} />
            </label>
            <label>
              Movement or challan reference
              <input name="challan" />
            </label>
          </>
        )}
        {(pickup || gate || handover) && (
          <>
            <label>
              Physical condition
              <input name="condition" required />
            </label>
            <label>
              Accessories
              <input name="accessories" />
            </label>
          </>
        )}
        {gate && (
          <>
            <label>
              Visible damage
              <input name="damage" />
            </label>
            <label>
              <input type="checkbox" required name="confirmed" value="yes" />
              Product physically received at this plant
            </label>
          </>
        )}
        <label>
          Remarks {gate && "· explain any missing serial"}
          <textarea
            className="rounded-lg border p-3 text-base"
            name="remarks"
          />
        </label>
      </AdminForm>
    </details>
  );
}
