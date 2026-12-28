import { Scan } from "@/components/ui/scan";
import { AdminForm } from "../admin/components/form";
import { saveMovement } from "@/app/returns/actions";
import { actions } from "./schemas";
type Staff = { id: string; displayName: string }[];
const buttons: Record<keyof typeof actions, string> = {
  plan: "Save plan",
  failed: "Save failed attempt",
  pickup: "Save pickup",
  gate: "Save receipt",
  grn: "Save GRN",
  handover: "Save handover",
};
const when: Partial<Record<keyof typeof actions, string>> = {
  gate: "When did it arrive?",
  failed: "When did you try?",
  pickup: "When did you collect it?",
  handover: "When did you hand it over?",
};
export function MovementForm({
  kind,
  id,
  version,
  mode,
  team,
  brc,
  address,
  contact,
  now,
  me,
  expected,
}: {
  kind: keyof typeof actions;
  id: string;
  version: number;
  mode: string;
  team: Staff;
  brc: Staff;
  address: string;
  contact: string;
  // Plant local time, used as the starting value.
  now: string;
  me: string;
  expected?: string | null;
}) {
  const plan = kind === "plan",
    gate = kind === "gate",
    pickup = kind === "pickup",
    handover = kind === "handover";
  const today = now.slice(0, 10);
  return (
    <AdminForm action={saveMovement} label={buttons[kind]}>
      {Object.entries({ kind, requestId: id, version }).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {plan && (
        <>
          <input type="hidden" name="mode" value={mode} />
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              {mode === "pickup" ? "Pickup date" : "Expected date, if agreed"}
              <input
                name="expected"
                type="date"
                required={mode === "pickup"}
                defaultValue={mode === "pickup" ? today : ""}
              />
            </label>
            <label>
              Customer contact
              <input name="contact" defaultValue={contact} required />
            </label>
          </div>
          <label>
            {mode === "pickup" ? "Pickup address" : "Customer address"}
            <input name="address" defaultValue={address} required />
          </label>
          <label>
            Who is responsible? (optional)
            <select name="employeeId" defaultValue={me}>
              <option value="">Decide later</option>
              {team.map((e) => (
                <option value={e.id} key={e.id}>
                  {e.displayName}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {kind === "grn" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            GRN number
            <input required name="reference" autoComplete="off" />
          </label>
          <label>
            GRN date
            <input
              required
              name="date"
              type="date"
              defaultValue={today}
              max={today}
            />
          </label>
        </div>
      )}
      {when[kind] && (
        <label>
          {when[kind]}
          <input
            type="datetime-local"
            required
            name="actual"
            defaultValue={now}
          />
        </label>
      )}
      {pickup && (
        <label>
          Who collected it?
          <select name="employeeId" required defaultValue={me}>
            <option value="">Select employee</option>
            {team.map((e) => (
              <option value={e.id} key={e.id}>
                {e.displayName}
              </option>
            ))}
          </select>
        </label>
      )}
      {handover && (
        <label>
          Who received it at the Repair Centre?
          <select
            name="employeeId"
            required
            defaultValue={brc.length === 1 ? brc[0].id : ""}
          >
            <option value="">Select employee</option>
            {brc.map((e) => (
              <option value={e.id} key={e.id}>
                {e.displayName}
              </option>
            ))}
          </select>
        </label>
      )}
      {kind === "failed" && (
        <label>
          Why did the pickup fail?
          <input required name="reason" />
        </label>
      )}
      {(pickup || gate) && (
        <>
          <label>
            {gate ? "Who brought it?" : "Who gave it to you?"}
            <input required name="person" />
          </label>
          <label>
            Serial number on the product
            <span className="hint">
              {expected ? "Our record says " + expected + ". " : ""}
              Type what you see. Leave blank only if you cannot read it.
            </span>
            <input
              name="serial"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
            />
            <Scan />
          </label>
        </>
      )}
      {(pickup || gate || handover) && (
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            Condition
            <input
              name="condition"
              required
              placeholder="For example: used, no damage"
            />
          </label>
          <label>
            Accessories received (optional)
            <input name="accessories" />
          </label>
        </div>
      )}
      {gate && (
        <label>
          Visible damage (optional)
          <input name="damage" />
        </label>
      )}
      {(pickup || gate) && (
        <label>
          Challan or movement number (optional)
          <input name="challan" />
        </label>
      )}
      <label>
        Remarks {gate ? "(needed if there is no serial number)" : "(optional)"}
        <textarea name="remarks" rows={2} />
      </label>
      {gate && (
        <label>
          <input type="checkbox" required name="confirmed" value="yes" />
          The product is physically at this plant
        </label>
      )}
    </AdminForm>
  );
}
