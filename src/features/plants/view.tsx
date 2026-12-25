import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { AdminForm } from "@/features/admin/components/form";
import {
  Directory,
  History,
  Status,
} from "@/features/admin/components/directory";
import { savePlant } from "@/app/administration/plants/actions";
import type { plants } from "./service";
const path = "/administration/plants";
export function PlantView({
  filters,
  rows,
  count,
  plant,
}: Awaited<ReturnType<typeof plants>>) {
  if (filters.id && !plant) notFound();
  if (!plant && !filters.new)
    return (
      <Directory title="Plant" path={path} filters={filters} count={count}>
        {rows.map((p) => (
          <li key={p.id}>
            <Link
              className="flex min-h-18 flex-wrap items-center gap-4 px-5 py-4 hover:bg-muted"
              href={path + "?id=" + p.id}
            >
              <span className="min-w-0 flex-1">
                <strong className="block">{p.name}</strong>
                <span className="text-sm text-muted-foreground">{p.code}</span>
              </span>
              <Status active={p.active} />
              <span aria-hidden>›</span>
            </Link>
          </li>
        ))}
      </Directory>
    );
  return (
    <>
      <Link className="text-sm font-medium text-primary" href={path}>
        ← All plants
      </Link>
      <Card className="px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold">
            {plant?.name ?? "Add plant"}
          </h2>
          {plant && <Status active={plant.active} />}
        </div>
        <AdminForm
          key={plant?.id}
          action={savePlant}
          label={plant ? "Save changes" : "Create plant"}
        >
          <input type="hidden" name="kind" value={plant ? "edit" : "create"} />
          {plant && <input type="hidden" name="id" value={plant.id} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              Plant code
              <input
                required
                name="code"
                maxLength={64}
                defaultValue={plant?.code}
              />
            </label>
            <label>
              Plant name
              <input
                required
                name="name"
                maxLength={150}
                defaultValue={plant?.name}
              />
            </label>
          </div>
        </AdminForm>
        {plant && (
          <AdminForm
            key={String(plant.active)}
            action={savePlant}
            label={plant.active ? "Deactivate plant" : "Activate plant"}
            confirm={"Change the status of " + plant.name + "?"}
          >
            <input
              type="hidden"
              name="kind"
              value={plant.active ? "deactivate" : "activate"}
            />
            <input type="hidden" name="id" value={plant.id} />
          </AdminForm>
        )}
      </Card>
      {plant && <History events={plant.events} />}
    </>
  );
}
