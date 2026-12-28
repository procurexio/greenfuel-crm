import { Scan } from "@/components/ui/scan";
import { stamp } from "@/lib/time";
import Link from "next/link";
import { HistoryPages } from "./registered-units";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { AdminForm } from "@/features/admin/components/form";
import { Directory, History } from "@/features/admin/components/directory";
import { saveUnit } from "@/app/administration/units/actions";
import type { units } from "./service";
const path = "/administration/units";
export function Registry({
  filters,
  manage,
  record: r,
  customer,
  dealer,
  plants,
  models,
  events,
  moreEvents,
  rows,
  count,
}: Awaited<ReturnType<typeof units>>) {
  if (filters.id && !r) notFound();
  if (!r && !filters.new)
    return (
      <Directory
        title="Product Unit"
        section={manage ? "Plant operations" : "Global registry"}
        canCreate={manage}
        path={path}
        filters={filters}
        count={count}
        searchMax={128}
        statusLabel="Model status"
        controls={
          <label>
            Sort by
            <select name="sort" defaultValue={filters.sort}>
              <option value="serial">Serial</option>
              <option value="model">Model</option>
            </select>
          </label>
        }
      >
        {rows.map((row) => (
          <li key={row.id}>
            <Link
              href={path + "?id=" + row.id}
              className="grid gap-2 px-5 py-4 hover:bg-muted sm:grid-cols-3"
            >
              <strong className="whitespace-pre-wrap font-mono">
                {row.serialCanonical}
              </strong>
              <span>
                {row.model.code} · {row.model.name}
                {!row.model.active && " (inactive)"}
              </span>
              <span>{row.plant.name}</span>
            </Link>
          </li>
        ))}
      </Directory>
    );
  const purchased = r?.purchaseDate?.toISOString().slice(0, 10);
  return (
    <>
      <Link href={path} className="text-sm font-medium text-primary">
        ← All product units
      </Link>
      <Card className="min-w-0 px-6">
        <h2 className="whitespace-pre-wrap text-xl font-semibold">
          {r?.serialCanonical ?? "Register verified unit"}
        </h2>
        {r && (
          <dl className="grid gap-4 sm:grid-cols-2">
            {Object.entries({
              Model:
                r.model.code +
                " · " +
                r.model.name +
                (r.model.active ? "" : " (inactive)"),
              Registered: stamp(r.createdAt),
              "Registering plant": r.plant.name,
              "Initial customer": customer
                ? customer.code + " · " + customer.name
                : "—",
              "Initial dealer": dealer
                ? dealer.code + " · " + dealer.name
                : "—",
              ...(!manage && {
                "SAP invoice reference": r.invoiceRef,
                "Purchase date": purchased,
                Remarks: r.remarks,
              }),
            }).map(([key, value]) => (
              <div key={key}>
                <dt className="text-sm text-muted-foreground">{key}</dt>
                <dd>{value || "—"}</dd>
              </div>
            ))}
          </dl>
        )}
        {manage &&
          (!r && !models.length ? (
            <p>No active models. Contact IT to verify the catalog.</p>
          ) : (
            <AdminForm
              action={saveUnit}
              label={r ? "Save changes" : "Register unit"}
              confirm={
                r
                  ? undefined
                  : "Verify the serial, model, plant and initial associations. These cannot be edited after registration."
              }
            >
              <input
                type="hidden"
                name="kind"
                value={r ? "edit" : "register"}
              />
              {r ? (
                <input type="hidden" name="id" value={r.id} />
              ) : (
                <>
                  <label>
                    Verified serial number
                    <input
                      required
                      name="serialDisplay"
                      autoCapitalize="none"
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <Scan />
                    <span className="text-xs text-muted-foreground">
                      Case-sensitive. Keep leading zeros and internal spaces. Up
                      to 128 printable ASCII characters.
                    </span>
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label>
                      Registering plant
                      <select required name="plantId" defaultValue="">
                        <option value="">Choose plant</option>
                        {plants.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} · {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Product model
                      <select required name="modelId" defaultValue="">
                        <option value="">Choose active model</option>
                        {models.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.code} · {m.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Customer reference (optional)
                      <input name="customerCode" maxLength={64} />
                    </label>
                    <label>
                      Dealer code (optional)
                      <input name="dealerCode" maxLength={64} />
                    </label>
                  </div>
                </>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <label>
                  SAP invoice reference (optional)
                  <input
                    name="invoiceRef"
                    maxLength={128}
                    defaultValue={r?.invoiceRef ?? ""}
                  />
                </label>
                <label>
                  Purchase date (optional)
                  <input
                    name="purchaseDate"
                    type="date"
                    defaultValue={purchased}
                  />
                </label>
              </div>
              <label>
                Remarks (optional)
                <textarea
                  name="remarks"
                  maxLength={1000}
                  defaultValue={r?.remarks ?? ""}
                  className="min-h-24 rounded-lg border p-3 text-base font-normal"
                />
              </label>
            </AdminForm>
          ))}
      </Card>
      {r && (
        <>
          <History
            title="Registration history"
            events={events.map((e) => ({
              ...e,
              action:
                e.action === "unit.register"
                  ? "Unit registered"
                  : e.action === "unit.edit"
                    ? "Registration details edited"
                    : e.action,
            }))}
          />
          <HistoryPages
            page={filters.page}
            more={moreEvents}
            path={path + "?id=" + r.id}
          />
        </>
      )}
    </>
  );
}
