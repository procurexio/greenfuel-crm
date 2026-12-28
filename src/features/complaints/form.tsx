"use client";
import { Scan } from "@/components/ui/scan";
import { useState, useTransition } from "react";
import { Choice } from "@/components/ui/choice";
import { Wizard } from "@/components/ui/wizard";
import { Notice } from "@/components/ui/panel";
import { search, save } from "@/app/complaints/actions";
import type { Listing } from "./repository";
import { sources } from "./schemas";
import { dateLabel } from "@/lib/time";
type Options = NonNullable<Listing["form"]>;
type Result = NonNullable<Awaited<ReturnType<typeof search>>>;
type Defaults = Record<string, string | null | undefined>;
export function Choices({ items }: { items: Options["plants"] }) {
  return items.map((o) => (
    <option key={o.id} value={o.id}>
      {o.name} ({o.code})
    </option>
  ));
}
type Field = {
  name: string;
  label: string;
  required?: boolean;
  type?: string;
  wide?: boolean;
};
const contact: Field[] = [
  { name: "phone", label: "Phone", type: "tel" },
  { name: "email", label: "Email", type: "email" },
  { name: "address", label: "Service address", required: true, wide: true },
  { name: "city", label: "City" },
  { name: "postalCode", label: "PIN code" },
];
const billing: Field[] = [
  { name: "invoiceRef", label: "SAP invoice number" },
  { name: "purchaseDate", label: "Purchase date", type: "date" },
];
const problem: Field[] = [
  {
    name: "issue",
    label: "Problem in a few words",
    required: true,
    wide: true,
  },
  {
    name: "description",
    label: "What did the customer say?",
    required: true,
    type: "area",
    wide: true,
  },
  { name: "remarks", label: "Remarks", type: "area", wide: true },
];
function Inputs({
  fields,
  data = {},
  owner,
}: {
  fields: Field[];
  data?: Defaults;
  owner?: string;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map(({ name, label, required, type, wide }) => {
        const props = { name, required, defaultValue: data[name] ?? "" };
        return (
          <label key={name + owner} className={wide ? "sm:col-span-2" : ""}>
            {label}
            {!required && !["phone", "email"].includes(name) && " (optional)"}
            {type === "area" ? (
              <textarea rows={3} {...props} />
            ) : (
              <input type={type ?? "text"} {...props} />
            )}
          </label>
        );
      })}
    </div>
  );
}
export function Fields({ data = {} }: { data?: Defaults }) {
  return (
    <div className="grid gap-4">
      <Inputs fields={problem} data={data} />
      <Inputs fields={contact} data={data} />
      <p className="hint">Give at least a phone number or an email.</p>
      <Inputs fields={billing} data={data} />
    </div>
  );
}
type Mode = "existing" | "register" | "pending";
export function Register({
  options,
  requestId,
  today,
}: {
  options: Options;
  requestId: string;
  today: string;
}) {
  const [plant, setPlant] = useState(options.plants[0]?.id ?? "");
  const [source, setSource] = useState<(typeof sources)[number] | "">("");
  const [term, setTerm] = useState("");
  const [customers, setCustomers] = useState<Result["customers"]>();
  // The words that were searched, so paging ignores later typing.
  const [listed, setListed] = useState({ term: "", page: 1, more: false });
  const [customer, setCustomer] = useState("");
  const [mode, setMode] = useState<Mode | "">("");
  const [serial, setSerial] = useState("");
  const [unit, setUnit] = useState<Result["unit"]>();
  const [busy, start] = useTransition();
  const chosen = customers?.find((c) => c.id === customer);
  const dealers = options.dealers.filter((d) => d.plantId === plant);
  function move(id: string) {
    // Customers, dealers and units belong to a plant.
    setPlant(id);
    setCustomers(undefined);
    setCustomer("");
    setUnit(undefined);
  }
  const findCustomer = (words: string, page: number) =>
    start(async () => {
      const result = await search(plant, "customer", words, page);
      setCustomers(result?.customers ?? []);
      setListed({ term: words, page, more: result?.more ?? false });
      setCustomer("");
    });
  const findUnit = () =>
    start(async () =>
      setUnit((await search(plant, "unit", serial))?.unit ?? null),
    );
  const steps = [
    {
      title: "How did it reach you?",
      content: (
        <>
          <Choice
            name="source"
            legend="Source"
            value={source}
            onChange={setSource}
            options={sources.map((s) => ({ value: s, title: s }))}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              Complaint date
              <input
                required
                type="date"
                name="complaintDate"
                defaultValue={today}
                max={today}
              />
            </label>
            <label>
              Plant
              <select
                required
                name="plantId"
                value={plant}
                onChange={(e) => move(e.target.value)}
              >
                <Choices items={options.plants} />
              </select>
            </label>
            {source === "Dealer" && (
              <label>
                Dealer
                <select name="dealerId" required defaultValue="">
                  <option value="">Select dealer</option>
                  <Choices items={dealers} />
                </select>
              </label>
            )}
          </div>
        </>
      ),
    },
    {
      title: "Who is the customer?",
      content: (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="sm:flex-1">
              Find the customer
              <input
                type="search"
                value={term}
                placeholder="Name, phone, email or code"
                onChange={(e) => setTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  if (term.trim()) findCustomer(term, 1);
                }}
              />
            </label>
            <button
              type="button"
              className="secondary"
              disabled={!term.trim() || busy}
              onClick={() => findCustomer(term, 1)}
            >
              {busy ? "Searching…" : "Search"}
            </button>
          </div>
          {customers?.length === 0 && (
            <Notice tone="info">
              No customer found. Check the spelling or add a new customer.
            </Notice>
          )}
          <Choice
            name="customerId"
            legend="Customer"
            value={customer}
            onChange={setCustomer}
            options={[
              ...(customers ?? []).map((c) => ({
                value: c.id,
                title: c.name,
                help: [c.phone, c.city, c.code].filter(Boolean).join(", "),
              })),
              {
                value: "new",
                title: "Add a new customer",
                help: "They are not in the CRM yet.",
              },
            ]}
          />
          {customers && (listed.page > 1 || listed.more) && (
            <nav
              aria-label="Customer pages"
              className="flex flex-wrap items-center gap-3 text-sm"
            >
              <button
                type="button"
                className="secondary"
                disabled={busy || listed.page === 1}
                onClick={() => findCustomer(listed.term, listed.page - 1)}
              >
                Previous
              </button>
              <span aria-live="polite">Page {listed.page}</span>
              <button
                type="button"
                className="secondary"
                disabled={busy || !listed.more}
                onClick={() => findCustomer(listed.term, listed.page + 1)}
              >
                Next
              </button>
            </nav>
          )}
          {customer === "new" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <label>
                  Customer name
                  <input required name="name" maxLength={150} />
                </label>
                <label>
                  Type
                  <select name="kind">
                    <option value="INDIVIDUAL">Individual</option>
                    <option value="COMPANY">Business</option>
                  </select>
                </label>
              </div>
              <label>
                <input type="checkbox" name="confirmed" value="yes" />
                Another customer shares this phone or email, and that is correct
              </label>
            </>
          )}
          {customer && (
            <>
              <Inputs fields={contact} data={chosen ?? {}} owner={customer} />
              <p className="hint">Give at least a phone number or an email.</p>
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
                  Zone (optional)
                  <select name="zoneId">
                    <option value="">Not set</option>
                    <Choices items={options.zones} />
                  </select>
                </label>
              </div>
            </>
          )}
        </>
      ),
    },
    {
      title: "Which product?",
      content: (
        <>
          <Choice<Mode>
            name="mode"
            legend="Product"
            value={mode}
            onChange={(m) => {
              setMode(m);
              setUnit(undefined);
            }}
            options={[
              {
                value: "existing",
                title: "I have the serial and it is registered",
              },
              {
                value: "register",
                title: "I have the serial but it is a new unit",
              },
              {
                value: "pending",
                title: "The serial or model is not known",
                help: "Register now. The product is identified later.",
              },
            ]}
          />
          {mode && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="sm:flex-1">
                {"Serial number" + (mode === "pending" ? " (optional)" : "")}
                <input
                  required={mode !== "pending"}
                  name="serial"
                  ref={(input) =>
                    input?.setCustomValidity(
                      mode === "existing" && serial.trim() && !unit
                        ? "Press Find to look up this serial number."
                        : "",
                    )
                  }
                  readOnly={busy}
                  value={serial}
                  autoCapitalize="none"
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => {
                    setSerial(e.target.value);
                    setUnit(undefined);
                  }}
                />
                <Scan />
              </label>
              {mode === "existing" && (
                <button
                  type="button"
                  className="secondary"
                  disabled={busy || !serial.trim()}
                  onClick={findUnit}
                >
                  {busy ? "Searching…" : "Find"}
                </button>
              )}
            </div>
          )}
          {mode === "existing" && unit && (
            <Notice tone="info">
              <strong>{unit.model.name}</strong>, serial {unit.serialCanonical}
              {unit.purchaseDate && ", bought " + dateLabel(unit.purchaseDate)}
            </Notice>
          )}
          {mode === "existing" && unit === null && (
            <Notice>
              This serial is not registered at this plant. Check it, or choose
              “it is a new unit”.
            </Notice>
          )}
          {mode === "existing" && (
            <input type="hidden" name="unitId" value={unit?.id ?? ""} />
          )}
          {(mode === "register" || mode === "pending") && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                Model
                <select
                  required={mode === "register"}
                  name="modelId"
                  defaultValue=""
                >
                  <option value="">
                    {mode === "register" ? "Select model" : "Not in the list"}
                  </option>
                  <Choices items={options.models} />
                </select>
              </label>
              {mode === "pending" && (
                <label>
                  What does the customer call it?
                  <input name="reportedModel" maxLength={180} />
                </label>
              )}
            </div>
          )}
          {mode && <Inputs fields={billing} />}
          <label>
            Earlier complaint reference (optional)
            <input name="previous" placeholder="GF-" />
          </label>
        </>
      ),
    },
    { title: "What is the problem?", content: <Inputs fields={problem} /> },
  ];
  return (
    <Wizard
      action={save}
      submit="Register complaint"
      steps={steps}
      hidden={{ action: "create", requestId }}
    />
  );
}
