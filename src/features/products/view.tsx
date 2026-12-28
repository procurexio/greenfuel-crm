import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { AdminForm } from "@/features/admin/components/form";
import {
  Directory,
  Status,
  History,
} from "@/features/admin/components/directory";
import { saveModel } from "@/app/administration/models/actions";
import type { productModels } from "./service";
const path = "/administration/models";
export function Catalog({
  model,
  manage,
  filters,
  rows,
  count,
  events,
}: Awaited<ReturnType<typeof productModels>>) {
  if (filters.id && !model) notFound();
  if (!filters.new && !model)
    return (
      <>
        <Directory
          title="Product Model"
          section={manage ? "Master Data" : "Reference catalog"}
          canCreate={manage}
          path={path}
          filters={filters}
          count={count}
          controls={
            <label>
              Sort by
              <select name="sort" defaultValue={filters.sort}>
                <option value="code">Model code</option>
                <option value="name">Name</option>
              </select>
            </label>
          }
        >
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                className="grid items-center gap-2 px-5 py-4 hover:bg-muted sm:grid-cols-[1fr_2fr_auto]"
                href={path + "?id=" + row.id}
              >
                <span className="font-mono text-sm text-muted-foreground">
                  {row.code}
                </span>
                <strong>{row.name}</strong>
                <div>
                  <Status active={row.active} />
                </div>
              </Link>
            </li>
          ))}
        </Directory>
        {!manage && (
          <p className="text-sm text-muted-foreground">
            Missing a model? Send the model code and name to your IT
            Administrator for review.
          </p>
        )}
      </>
    );
  return (
    <>
      <Link href={path} className="text-sm font-medium text-primary">
        ← All product models
      </Link>
      <Card className="min-w-0 px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold">
            {model?.name ?? "Add product model"}
          </h2>
          {model && <Status active={model.active} />}
        </div>
        {model && <p className="font-mono text-sm">{model.code}</p>}
        {model && !model.active && (
          <p>
            Retained for historical reference. Unavailable for new
            registrations.
          </p>
        )}
        {!manage ? (
          <p className="whitespace-pre-wrap">
            {model?.description || "No description provided."}
          </p>
        ) : (
          <>
            <AdminForm
              action={saveModel}
              key={model?.id}
              label={model ? "Save changes" : "Create model"}
            >
              <input
                type="hidden"
                name="kind"
                value={model ? "edit" : "create"}
              />
              {model ? (
                <input type="hidden" name="id" value={model.id} />
              ) : (
                <label>
                  Model code
                  <input name="code" required maxLength={64} />
                  <span className="text-xs text-muted-foreground">
                    Permanent uppercase code. Start with a letter or digit.
                    Periods, underscores, slashes and hyphens are allowed.
                  </span>
                </label>
              )}
              <label>
                Model name
                <input
                  name="name"
                  required
                  maxLength={150}
                  defaultValue={model?.name}
                />
              </label>
              <label>
                Description (optional)
                <textarea
                  className="min-h-28 rounded-lg border p-3 text-base font-normal"
                  name="description"
                  maxLength={1000}
                  defaultValue={model?.description ?? ""}
                />
              </label>
            </AdminForm>
            {model && (
              <AdminForm
                action={saveModel}
                key={String(model.active)}
                label={model.active ? "Deactivate model" : "Activate model"}
                confirm={
                  "Change availability of " + model.code + " across all plants?"
                }
              >
                <input type="hidden" name="id" value={model.id} />
                <input
                  type="hidden"
                  name="kind"
                  value={model.active ? "deactivate" : "activate"}
                />
              </AdminForm>
            )}
          </>
        )}
      </Card>
      {manage && model && (
        <History
          events={events}
          page={filters.log}
          path={path + "?id=" + model.id}
        />
      )}
    </>
  );
}
