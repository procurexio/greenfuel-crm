import { Wizard } from "@/components/ui/wizard";
import { Address, Reach, Shared } from "./contact-fields";
type Option = { id: string; name: string; code: string };
type Save = (data: FormData) => Promise<string>;
const grid = "grid gap-4 sm:grid-cols-2";
export function NewCustomer({
  save,
  plants,
  states,
}: {
  save: Save;
  plants: Option[];
  states: Option[];
}) {
  // Nothing to choose with one plant.
  const [single] = plants.length === 1 ? plants : [];
  return (
    <Wizard
      action={save}
      submit="Create customer"
      hidden={{ action: "save", ...(single && { plants: single.id }) }}
      steps={[
        {
          title: "Who is the customer?",
          content: (
            <>
              <div className={grid}>
                <label>
                  Customer name
                  <input name="name" required maxLength={150} />
                </label>
                <label>
                  Customer type
                  <select name="kind" required defaultValue="">
                    <option value="">Choose type</option>
                    <option value="INDIVIDUAL">Individual</option>
                    <option value="COMPANY">Company</option>
                  </select>
                </label>
                <Reach />
              </div>
              <Shared what="customer" />
            </>
          ),
        },
        {
          title: "Where are they?",
          content: (
            <>
              <div className={grid}>
                <Address states={states} />
              </div>
              {!single && (
                <fieldset className="grid gap-1">
                  <legend className="mb-1 text-sm font-medium">
                    Plants that serve them
                  </legend>
                  <div className="grid max-h-56 overflow-auto rounded-lg border px-3 py-1">
                    {plants.map((p) => (
                      <label key={p.id}>
                        <input
                          type="checkbox"
                          name="plants"
                          value={p.id}
                          data-legend="Plant"
                          data-title={p.name}
                        />
                        {p.name} ({p.code})
                      </label>
                    ))}
                    {!plants.length && (
                      <p className="hint py-2">There is no active plant.</p>
                    )}
                  </div>
                  <p className="hint">
                    Only these plants find the customer when they register a
                    complaint.
                  </p>
                </fieldset>
              )}
            </>
          ),
        },
      ]}
    />
  );
}
export function NewDealer({
  save,
  plants,
  states,
}: {
  save: Save;
  plants: Option[];
  states: Option[];
}) {
  return (
    <Wizard
      action={save}
      submit="Create dealer"
      hidden={{ action: "save" }}
      steps={[
        {
          title: "Who is the dealer?",
          content: (
            <div className={grid}>
              <label>
                Dealer name
                <input name="name" required maxLength={150} />
              </label>
              <label>
                Dealer code
                <input
                  name="code"
                  required
                  maxLength={64}
                  pattern="[A-Za-z0-9][A-Za-z0-9_-]*"
                  title="Letters, numbers, hyphens and underscores"
                />
                <span className="hint">
                  Dealers type it to register complaints. It cannot change
                  later.
                </span>
              </label>
              <label>
                Contact person
                <input name="contact" maxLength={150} />
              </label>
              <label>
                Routing plant
                <select
                  name="plantId"
                  required
                  defaultValue={plants.length === 1 ? plants[0].id : ""}
                >
                  <option value="">Choose plant</option>
                  {plants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code})
                    </option>
                  ))}
                </select>
                <span className="hint">
                  This plant receives the dealer&apos;s complaints.
                </span>
              </label>
            </div>
          ),
        },
        {
          title: "How do we reach them?",
          content: (
            <>
              <div className={grid}>
                <Reach />
                <Address states={states} />
              </div>
              <Shared what="dealer" />
            </>
          ),
        },
      ]}
    />
  );
}
