import { Scan } from "@/components/ui/scan";
import type { ReactNode } from "react";
import { AdminForm } from "../admin/components/form";
import { save } from "@/app/complaints/actions";
import { ActionPicker } from "@/components/ui/action-picker";
import { Facts } from "@/components/ui/panel";
import type { Listing } from "../complaints/repository";
import { cancellations, settlements } from "./schemas";
type Target = { id: string; version: number };
function Form({
  target,
  action,
  label,
  reason,
  hint,
  tone,
  children,
  hidden,
}: {
  target: Target;
  action: string;
  label: string;
  reason: string;
  hint?: string;
  tone?: "primary" | "danger";
  children?: ReactNode;
  hidden?: Record<string, string>;
}) {
  return (
    <AdminForm action={save} label={label} tone={tone}>
      {Object.entries({ ...target, ...hidden, action }).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {children}
      <label>
        {reason}
        {hint && <span className="hint">{hint}</span>}
        <textarea name="reason" required maxLength={1000} rows={2} />
      </label>
    </AdminForm>
  );
}
export function IdentityForms({
  target,
  known,
  models,
  modelId,
}: {
  target: Target;
  known: NonNullable<Listing["known"]>;
  models: Listing["models"];
  modelId: string | null;
}) {
  const seen = known.observed;
  const serial = (
    <label>
      Serial number
      <input
        name="serial"
        required
        maxLength={256}
        defaultValue={seen ?? ""}
        readOnly={!!seen}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
      />
      {!seen && <Scan />}
    </label>
  );
  const options = [
    ...(known.unit
      ? [
          {
            key: "confirm",
            title: "Our record is right",
            help: seen
              ? "It was a typing or reading mistake. Keep " + known.unit + "."
              : "The serial could not be read, but the product is " +
                known.unit +
                ".",
            content: (
              <Form
                target={target}
                action="confirm"
                label={"Keep " + known.unit}
                reason="How did you confirm it?"
                hint="For example: checked the photo, invoice or purchase record."
              />
            ),
          },
        ]
      : []),
    {
      key: "existing",
      title: known.unit
        ? "It is a different unit"
        : "This unit is already registered",
      help: known.unit
        ? "Link the complaint to the serial that was found."
        : "Link the complaint to the registered serial.",
      content: (
        <Form
          target={target}
          action="link"
          label="Link this unit"
          reason="How did you confirm it?"
          hidden={{ mode: "existing" }}
        >
          {serial}
        </Form>
      ),
    },
    {
      key: "register",
      title: known.unit ? "It is a different, new unit" : "This is a new unit",
      help: "Register the serial and link it in one step.",
      content: (
        <Form
          target={target}
          action="link"
          label="Register and link"
          reason="How did you confirm it?"
          hidden={{ mode: "register" }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {serial}
            <label>
              Product model
              <select name="modelId" required defaultValue={modelId ?? ""}>
                <option value="">Select model</option>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.code})
                  </option>
                ))}
              </select>
            </label>
          </div>
        </Form>
      ),
    },
  ];
  return (
    <>
      <Facts
        data={{
          "Serial on our record": known.unit ?? "Not linked yet",
          "Serial seen on the product": seen ?? "Not read yet",
        }}
      />
      <ActionPicker ask label="Which is right?" options={options} />
    </>
  );
}
export function SettleForm({ target }: { target: Target }) {
  return (
    <Form
      target={target}
      action="settle"
      label="Settle and close"
      reason="Details"
      hint="For example: replacement serial, credit note number or who agreed."
    >
      <label>
        How was it settled?
        <select name="remarks" required defaultValue="">
          <option value="">Select</option>
          {settlements.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
    </Form>
  );
}
export function RepairDecision({ target }: { target: Target }) {
  return (
    <ActionPicker
      ask
      label="What should happen now?"
      options={[
        {
          key: "repair",
          title: "Repair it",
          help: "Send it back to the Repair Centre to continue.",
          content: (
            <Form
              target={target}
              action="repair"
              label="Send back to repair"
              reason="Instructions for the Repair Centre"
            />
          ),
        },
        {
          key: "return",
          title: "Return it without repair",
          help: "The Repair Centre sends the product back as it is.",
          content: (
            <Form
              target={target}
              action="return"
              label="Return without repair"
              reason="Why is it not repaired?"
            />
          ),
        },
        {
          key: "settle",
          title: "Settle and close",
          help: "Replaced, scrapped or refunded. Nothing goes back.",
          content: <SettleForm target={target} />,
        },
      ]}
    />
  );
}
export function CloseForm({ target }: { target: Target }) {
  return (
    <AdminForm action={save} label="Close complaint">
      {Object.entries({ ...target, action: "close" }).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <label>
        What solved the problem?
        <textarea required name="reason" maxLength={1000} rows={2} />
      </label>
      <label>
        How did you confirm it with the customer?
        <textarea name="remarks" required maxLength={1000} rows={2} />
      </label>
    </AdminForm>
  );
}
export function AgainForm({ target }: { target: Target }) {
  return (
    <Form
      target={target}
      action="again"
      label="Send engineer again"
      reason="What still needs to be done?"
    />
  );
}
export function CancelForm({ target }: { target: Target }) {
  return (
    <Form
      target={target}
      action="cancel"
      label="Cancel complaint"
      tone="danger"
      reason="Details"
    >
      <p className="hint">
        The complaint closes and leaves every work list. You can reopen it
        later.
      </p>
      <label>
        Why is it cancelled?
        <select name="remarks" required defaultValue="">
          <option value="">Select</option>
          {cancellations.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
    </Form>
  );
}
export function ReopenForm({ target }: { target: Target }) {
  return (
    <Form
      target={target}
      action="reopen"
      label="Reopen complaint"
      reason="Why was it closed too early?"
      hint="For a new fault, register a repeat complaint instead."
    />
  );
}
