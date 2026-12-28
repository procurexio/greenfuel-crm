import { Scan } from "@/components/ui/scan";
import type { ReactNode } from "react";
import type { Listing } from "../complaints/repository";
import { save } from "@/app/complaints/actions";
import { AdminForm } from "../admin/components/form";
import { ActionPicker } from "@/components/ui/action-picker";
import { AssignForm } from "../assignments/panel";
type Row = NonNullable<Listing["record"]>;
function Step({
  row: r,
  step,
  label,
  check,
  children,
}: {
  row: Row;
  step: string;
  label: string;
  check: string;
  children: ReactNode;
}) {
  return (
    <AdminForm action={save} label={label}>
      {Object.entries({
        action: "verify",
        step,
        id: r.id,
        version: r.version,
      }).map(([k, v]) => (
        <input type="hidden" name={k} value={v} key={k} />
      ))}
      {children}
      <label>
        <input type="checkbox" name="verified" required value="yes" />
        {check}
      </label>
    </AdminForm>
  );
}
export function VerifyCustomer({ row: r }: { row: Row }) {
  const check = "I checked these details with the customer or dealer";
  return (
    <ActionPicker
      label="Is this customer already in the CRM?"
      options={[
        {
          key: "create",
          title: "No, add a new customer",
          help: "Uses the contact details the dealer sent.",
          content: (
            <Step row={r} step="create" label="Add customer" check={check}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label>
                  Customer name
                  <input required name="name" defaultValue={r.customerName} />
                </label>
                <label>
                  Type
                  <select name="kind" required defaultValue="INDIVIDUAL">
                    <option value="INDIVIDUAL">Individual</option>
                    <option value="COMPANY">Business</option>
                  </select>
                </label>
              </div>
              <label>
                <input type="checkbox" name="confirmed" value="yes" />
                Another customer shares this phone or email, and that is correct
              </label>
            </Step>
          ),
        },
        {
          key: "customer",
          title: "Yes, link an existing customer",
          help: "Find the code under Customers.",
          content: (
            <Step row={r} step="customer" label="Link customer" check={check}>
              <label>
                Customer code
                <input
                  required
                  name="code"
                  placeholder="C-"
                  autoComplete="off"
                />
              </label>
            </Step>
          ),
        },
      ]}
    />
  );
}
export function VerifyProduct({
  row: r,
  observed,
  panel,
}: {
  row: Row;
  observed: string | null;
  panel: Listing["panel"];
}) {
  const serial = (
    <label>
      Serial number
      <input
        name="serial"
        required
        readOnly={!!observed}
        defaultValue={observed ?? r.reportedSerial ?? ""}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
      />
      {!observed && <Scan />}
    </label>
  );
  const check = "I checked that this serial number belongs to the customer";
  return (
    <ActionPicker
      label={
        observed
          ? "The engineer read serial " + observed + ". Is it registered?"
          : "What do you know about the product?"
      }
      options={[
        ...(!observed && !r.reportedSerial && panel
          ? [
              {
                key: "assign",
                title: "The serial is unknown",
                help: "Send an engineer to read it on site.",
                content: (
                  <AssignForm
                    id={r.id}
                    version={r.version}
                    transfer={false}
                    choices={panel.choices}
                  />
                ),
              },
            ]
          : []),
        {
          key: "unit",
          title: "The unit is already registered",
          help: "Link the complaint to it.",
          content: (
            <Step row={r} step="unit" label="Link unit" check={check}>
              {serial}
            </Step>
          ),
        },
        {
          key: "register",
          title: "It is a new unit",
          help: "Register the serial and link it in one step.",
          content: (
            <Step
              row={r}
              step="register"
              label="Register and link"
              check={check}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                {serial}
                <label>
                  Model code
                  <input
                    name="code"
                    required
                    defaultValue={r.model?.code}
                    placeholder={
                      r.reportedModel
                        ? "Dealer wrote: " + r.reportedModel
                        : "See Product models"
                    }
                  />
                </label>
              </div>
            </Step>
          ),
        },
        ...(!r.catalogRequest && !r.modelId
          ? [
              {
                key: "catalog",
                title: "The model is not in our list",
                help: "Ask IT to add it.",
                content: (
                  <Step
                    row={r}
                    step="catalog"
                    label="Send to IT"
                    check="I searched the product models and could not find it"
                  >
                    <label>
                      What do you know about the model?
                      <textarea
                        name="note"
                        required
                        defaultValue={r.reportedModel}
                      />
                    </label>
                  </Step>
                ),
              },
            ]
          : []),
      ]}
    />
  );
}
