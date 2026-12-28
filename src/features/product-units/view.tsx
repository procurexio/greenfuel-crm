import { NewUnit } from "./new";
import { stamp } from "@/lib/time";
import Link from "next/link";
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
  rows,
  count,
}: Awaited<ReturnType<typeof units>>) {
  if (filters.id && !r) notFound();
  if (!r)
    return (
      <Directory
        title="Product Unit"
        section={manage ? "Plant operations" : "Global registry"}
        canCreate={manage}
        form={{
          title: "Register verified unit",
          intro: "Only after you have seen the serial number on the product.",
          content: <NewUnit plants={plants} models={models} />,
        }}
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
  const purchased = r.purchaseDate?.toISOString().slice(0, 10);
  return (
    <>
      <Link href={path} className="text-sm font-medium text-primary">
        ← All product units
      </Link>
      <Card className="min-w-0 px-6">
        <h2 className="whitespace-pre-wrap text-xl font-semibold">
          {r.serialCanonical}
        </h2>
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
            "Initial dealer": dealer ? dealer.code + " · " + dealer.name : "—",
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
        {manage && (
          <AdminForm action={saveUnit} label="Save changes">
            <input type="hidden" name="kind" value="edit" />
            <input type="hidden" name="id" value={r.id} />
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                SAP invoice reference (optional)
                <input
                  name="invoiceRef"
                  maxLength={128}
                  defaultValue={r.invoiceRef ?? ""}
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
                rows={3}
                maxLength={1000}
                defaultValue={r.remarks ?? ""}
              />
            </label>
          </AdminForm>
        )}
      </Card>
      <History
        title="Registration history"
        page={filters.log}
        path={path + "?id=" + r.id}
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
    </>
  );
}
