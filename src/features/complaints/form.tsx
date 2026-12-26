"use client";
import { useState, useTransition } from "react";
import { AdminForm } from "../admin/components/form";
import { search, save } from "@/app/complaints/actions";
import type { Listing } from "./repository";
import { sources } from "./schemas";
type Options = NonNullable<Listing["form"]>;
type Result = NonNullable<Awaited<ReturnType<typeof search>>>;
type Defaults = Record<string, string | null | undefined>;
export function Choices({ items }: { items: Options["plants"] }) {
  return items.map((o) => (
    <option key={o.id} value={o.id}>
      {o.name} · {o.code}
    </option>
  ));
}
export function Fields({
  data = {},
  customer,
}: {
  data?: Defaults;
  customer?: string;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {Object.entries({
        phone: "Phone",
        email: "Email",
        address: "Service address",
        city: "City",
        postalCode: "Postal code",
        invoiceRef: "SAP invoice reference",
        purchaseDate: "Purchase date",
        issue: "Reported issue",
        description: "Description",
        remarks: "Remarks",
      }).map(([name, label]) => (
        <label
          key={
            ["phone", "email", "address", "city", "postalCode"].includes(name)
              ? name + customer
              : name
          }
          className={
            ["description", "address", "remarks"].includes(name)
              ? "sm:col-span-2"
              : ""
          }
        >
          {label}
          {["address", "issue", "description"].includes(name) ? " *" : ""}
          {["description", "remarks", "address"].includes(name) ? (
            <textarea
              className="rounded-lg border p-3"
              name={name}
              rows={3}
              defaultValue={data[name] ?? ""}
              required={name !== "remarks"}
            />
          ) : (
            <input
              name={name}
              type={
                name === "purchaseDate"
                  ? "date"
                  : name === "email"
                    ? "email"
                    : "text"
              }
              defaultValue={data[name] ?? ""}
              required={name === "issue"}
            />
          )}
        </label>
      ))}
    </div>
  );
}
export function Register({
  options,
  requestId,
}: {
  options: Options;
  requestId: string;
}) {
  const [plant, setPlant] = useState(options.plants[0]?.id ?? "");
  return (
    <AdminForm action={save} label="Register complaint">
      <input type="hidden" name="action" value="create" />
      <input type="hidden" name="requestId" value={requestId} />
      <div className="grid gap-4 sm:grid-cols-3">
        <label>
          Owning plant
          <select
            required
            name="plantId"
            value={plant}
            onChange={(e) => setPlant(e.target.value)}
          >
            <Choices items={options.plants} />
          </select>
        </label>
        <label>
          Complaint date
          <input required type="date" name="complaintDate" />
        </label>
        <label>
          Source
          <select required name="source" defaultValue="">
            <option value="">Select source</option>
            {sources.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <PlantFields key={plant} plant={plant} options={options} />
    </AdminForm>
  );
}
function PlantFields({ plant, options }: { plant: string; options: Options }) {
  const [term, setTerm] = useState("");
  const [customers, setCustomers] = useState<Result["customers"]>();
  const [customer, setCustomer] = useState("");
  const chosen = customers?.find((c) => c.id === customer);
  const [mode, setMode] = useState("existing");
  const [serial, setSerial] = useState("");
  const [unit, setUnit] = useState<Result["unit"]>();
  const [busy, start] = useTransition();
  return (
    <>
      <h3 className="border-t pt-5 font-semibold">Customer and location</h3>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grow">
          Name, code, phone or email
          <input
            disabled={busy}
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="secondary"
          disabled={!term.trim() || busy}
          onClick={() =>
            start(async () => {
              const result = await search(plant, "customer", term);
              setCustomers(result?.customers ?? []);
              setCustomer("");
            })
          }
        >
          Find customer
        </button>
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={() => setCustomer("new")}
        >
          + Add customer
        </button>
      </div>
      {customers?.length === 0 && (
        <p role="status">
          No results available. Check the search or add a customer.
        </p>
      )}
      <label>
        Customer
        <select
          name="customerId"
          required
          value={customer}
          onChange={(e) => setCustomer(e.target.value)}
        >
          <option value="">Select a search result or add a customer</option>
          {customers?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {c.code}
            </option>
          ))}
          <option value="new">New customer</option>
        </select>
      </label>
      {customer === "new" && (
        <>
          <label>
            Customer type
            <select name="kind">
              <option value="INDIVIDUAL">Individual</option>
              <option value="COMPANY">Business</option>
            </select>
          </label>
          <label>
            Customer name
            <input required name="name" />
          </label>
          <label>
            <input type="checkbox" name="confirmed" value="yes" />
            Shared contact confirmed. Save as a separate customer.
          </label>
          <p>
            The contact and service address below will also populate the new
            customer profile.
          </p>
        </>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          State
          <select
            key={customer}
            required
            name="stateId"
            defaultValue={chosen?.stateId ?? ""}
          >
            <option value="">Select state</option>
            <Choices items={options.states} />
          </select>
        </label>
        <label>
          Zone
          <select name="zoneId">
            <option value="">Unspecified</option>
            <Choices items={options.zones} />
          </select>
        </label>
        <label>
          Dealer
          <select name="dealerId">
            <option value="">None</option>
            <Choices
              items={options.dealers.filter((d) => d.plantId === plant)}
            />
          </select>
        </label>
        <label>
          Previous complaint reference
          <input name="previous" />
        </label>
      </div>
      <h3 className="border-t pt-5 font-semibold">Product identification</h3>
      <label>
        Product status
        <select
          name="mode"
          value={mode}
          onChange={(e) => {
            setMode(e.target.value);
            setUnit(undefined);
          }}
          disabled={busy}
        >
          <option value="existing">Find registered unit</option>
          <option value="register">
            Register new unit with this complaint
          </option>
          <option value="pending">
            Pending identification or missing model
          </option>
        </select>
      </label>
      <label>
        Reported serial number
        <input
          required={mode !== "pending"}
          name="serial"
          readOnly={busy}
          value={serial}
          onChange={(e) => {
            setSerial(e.target.value);
            setUnit(undefined);
          }}
        />
      </label>
      {mode === "existing" ? (
        <>
          <button
            type="button"
            className="secondary"
            disabled={busy || !serial.trim()}
            onClick={() =>
              start(async () =>
                setUnit((await search(plant, "unit", serial))?.unit ?? null),
              )
            }
          >
            Find serial
          </button>
          {unit === null && (
            <p role="status">
              No selectable unit found. Check the serial, register a new unit or
              use pending identification.
            </p>
          )}
          <label>
            Registered unit
            <select name="unitId" required key={unit?.id ?? ""} defaultValue="">
              <option value="">Select verified match</option>
              {unit && (
                <option value={unit.id}>
                  {unit.serialCanonical} · {unit.model.name} ({unit.model.code})
                </option>
              )}
            </select>
          </label>
          {unit && (
            <p>
              Invoice {unit.invoiceRef || "unavailable"} · Purchased{" "}
              {unit.purchaseDate?.toISOString().slice(0, 10) || "unknown"}.
              Leave billing fields blank to use these values.
            </p>
          )}
        </>
      ) : (
        <label>
          Catalog model
          <select required={mode === "register"} name="modelId">
            <option value="">
              {mode === "register"
                ? "Select model"
                : "Unlisted · report model below"}
            </option>
            <Choices items={options.models} />
          </select>
        </label>
      )}
      <label>
        Reported model if different or unlisted
        <input name="reportedModel" />
      </label>
      {mode === "pending" && (
        <p>
          Leave an unknown serial blank. Unlisted models go to IT for review.
          This option creates no unit.
        </p>
      )}
      <h3 className="border-t pt-5 font-semibold">Contact and issue</h3>
      <p>Provide a phone number or email. Fields marked * are required.</p>
      <Fields customer={customer} data={chosen ?? {}} />
      {busy && <p role="status">Searching…</p>}
    </>
  );
}
