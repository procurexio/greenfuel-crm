import { DealerPortal } from "@/features/dealer-intake/management";
import Link from "next/link";
import { RegisteredUnits } from "@/features/product-units/registered-units";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Workspace } from "@/components/layout/workspace";
import { Card } from "@/components/ui/card";
import { cookieName } from "@/features/auth/server/config";
import { viewer } from "@/features/auth/server/viewer";
import { directoryScope } from "@/features/auth/server/policy";
import { saveCustomer, saveDealer } from "@/app/administration/contact-actions";
import type { Params } from "../schemas";
import { readContacts, type DirectoryType } from "../contact-reader";
import { Directory, History, Status } from "./directory";
import { AdminForm } from "./form";
export async function ContactPage({
  type,
  params,
}: {
  type: DirectoryType;
  params: Params;
}) {
  const actor = await viewer();
  if (!actor) redirect("/login");
  const scope = directoryScope(
    actor,
    type === "customers" ? "customers.manage" : "dealers.manage",
  );
  if (!scope) redirect("/");
  const data = await readContacts(
    (await cookies()).get(cookieName)!.value,
    type,
    params,
  );
  const { record: r, filters, manage, count, rows, plants, states } = data;
  if (filters.id && !r) notFound();
  const customer = type === "customers";
  const title = customer ? "Customer" : "Dealer";
  const path = "/administration/" + type;
  const save = customer ? saveCustomer : saveDealer;
  const linked = r && "links" in r ? r.links.map((l) => l.plantId) : [];
  return (
    <Workspace page={customer ? "Customers" : "Dealers"}>
      {!r && !filters.new ? (
        <Directory
          canCreate
          title={title}
          path={path}
          filters={filters}
          count={count}
          controls={
            <label>
              Sort by
              <select name="sort" defaultValue={filters.sort}>
                <option value="name">Name</option>
                <option value="code">Reference</option>
              </select>
            </label>
          }
        >
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                href={path + "?id=" + row.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-muted"
              >
                <span className="min-w-0 flex-1">
                  <strong className="block">{row.name}</strong>
                  <span className="text-sm text-muted-foreground">
                    {row.code}
                  </span>
                </span>
                <Status active={row.active} />
              </Link>
            </li>
          ))}
        </Directory>
      ) : (
        <>
          <Link href={path} className="text-sm font-medium text-primary">
            ← All {type}
          </Link>
          <Card className="px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-semibold">
                {r?.name ?? "Add " + title.toLowerCase()}
              </h2>
              {r && <Status active={r.active} />}
            </div>
            {r && <p className="text-sm text-muted-foreground">{r.code}</p>}
            {!manage && r ? (
              <>
                <p>
                  Shared customer. Contact IT for identity corrections or a
                  match outside your plants.
                </p>
                <AdminForm
                  action={saveCustomer}
                  label="Update plant links"
                  confirm="Change access for the selected plants?"
                >
                  <input type="hidden" name="action" value="links" />
                  <input type="hidden" name="id" value={r.id} />
                  {plants.map((p) => (
                    <label key={p.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        name="plants"
                        value={p.id}
                        defaultChecked={linked.includes(p.id)}
                      />
                      {p.code} · {p.name}
                    </label>
                  ))}
                </AdminForm>
                <dl className="grid gap-4 sm:grid-cols-2">
                  {Object.entries({
                    ...("kind" in r
                      ? {
                          Type: r.kind,
                          Plants: r.links.map((l) => l.plant.name).join(", "),
                        }
                      : { Contact: r.contact, Plant: r.plant.name }),
                    Phone: r.phone,
                    Email: r.email,
                    Address: r.address,
                    City: r.city,
                    State: r.state?.name,
                    "Postal code": r.postalCode,
                  }).map(([key, value]) => (
                    <div key={key}>
                      <dt className="text-sm text-muted-foreground">{key}</dt>
                      <dd>{value || "—"}</dd>
                    </div>
                  ))}
                </dl>
              </>
            ) : (
              <>
                <AdminForm
                  key={r?.id}
                  action={save}
                  label={r ? "Save changes" : "Create " + title.toLowerCase()}
                >
                  <input type="hidden" name="action" value="save" />
                  {r && <input type="hidden" name="id" value={r.id} />}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label>
                      {title} name
                      <input
                        name="name"
                        required
                        maxLength={150}
                        defaultValue={r?.name}
                      />
                    </label>
                    {customer ? (
                      <label>
                        Customer type
                        <select
                          name="kind"
                          required
                          defaultValue={r && "kind" in r ? r.kind : ""}
                        >
                          <option value="">Choose type</option>
                          <option value="INDIVIDUAL">Individual</option>
                          <option value="COMPANY">Company</option>
                        </select>
                      </label>
                    ) : (
                      <>
                        <label>
                          Dealer code
                          <input
                            required
                            name="code"
                            readOnly={!!r}
                            defaultValue={r?.code}
                            maxLength={64}
                          />
                        </label>
                        <label>
                          Contact person
                          <input
                            name="contact"
                            defaultValue={
                              r && "contact" in r ? (r.contact ?? "") : ""
                            }
                          />
                        </label>
                        <label>
                          Routing plant
                          <select
                            required
                            name="plantId"
                            defaultValue={r && "plantId" in r ? r.plantId : ""}
                          >
                            <option value="">Choose plant</option>
                            {plants
                              .filter(
                                (p) =>
                                  data.globalAccess ||
                                  !r ||
                                  ("plantId" in r && r.plantId === p.id),
                              )
                              .map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.code} · {p.name}
                                </option>
                              ))}
                          </select>
                        </label>
                      </>
                    )}
                    <label>
                      Primary phone
                      <input
                        type="tel"
                        name="phone"
                        defaultValue={r?.phone ?? ""}
                      />
                    </label>
                    <label>
                      Email
                      <input
                        type="email"
                        name="email"
                        defaultValue={r?.email ?? ""}
                      />
                    </label>
                    <label>
                      Address
                      <input name="address" defaultValue={r?.address ?? ""} />
                    </label>
                    <label>
                      City
                      <input name="city" defaultValue={r?.city ?? ""} />
                    </label>
                    <label>
                      State
                      <select name="stateId" defaultValue={r?.stateId ?? ""}>
                        <option value="">Unspecified</option>
                        {states.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} · {s.code}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Postal code
                      <input
                        name="postalCode"
                        defaultValue={r?.postalCode ?? ""}
                      />
                    </label>
                  </div>
                  {customer && (
                    <>
                      <fieldset className="grid max-h-56 gap-2 overflow-auto rounded-lg border p-3">
                        <legend>Linked plants</legend>
                        {!data.globalAccess && (
                          <p>
                            Keep the current plant selected. Ask IT to match an
                            existing customer outside your plants.
                          </p>
                        )}
                        {plants.map((p) => (
                          <label key={p.id} className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              name="plants"
                              value={p.id}
                              defaultChecked={linked.includes(p.id)}
                            />
                            {p.code} · {p.name}
                          </label>
                        ))}
                        {!plants.length && "No active plants"}
                      </fieldset>
                      <label className="flex items-center gap-2">
                        <input type="checkbox" name="confirmed" value="yes" />I
                        verified this shared contact belongs to a separate
                        customer
                      </label>
                    </>
                  )}
                </AdminForm>
                {r && (
                  <AdminForm
                    action={save}
                    label={
                      (r.active ? "Deactivate " : "Activate ") +
                      title.toLowerCase()
                    }
                    tone="secondary"
                    confirm={"Change the status of " + r.name + "?"}
                  >
                    <input type="hidden" name="id" value={r.id} />
                    <input
                      type="hidden"
                      name="action"
                      value={r.active ? "deactivate" : "activate"}
                    />
                  </AdminForm>
                )}
              </>
            )}
          </Card>
          {r && (
            <RegisteredUnits
              rows={data.registrations}
              more={data.moreUnits}
              page={filters.page}
              path={path + "?id=" + r.id + "&log=" + filters.log}
            />
          )}
          {r && "tokens" in r && <DealerPortal dealer={r} />}
          {r && (
            <History
              events={data.events}
              page={filters.log}
              path={path + "?id=" + r.id + "&page=" + filters.page}
            />
          )}
        </>
      )}
    </Workspace>
  );
}
