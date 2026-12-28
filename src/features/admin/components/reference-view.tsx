import { Wizard } from "@/components/ui/wizard";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { AdminForm } from "@/features/admin/components/form";
import {
  Directory,
  History,
  Status,
} from "@/features/admin/components/directory";
type Reference = { id: string; name: string; code: string; active: boolean };
export function ReferenceView({
  filters,
  rows,
  count,
  record,
  title,
  save,
}: {
  filters: import("zod").infer<typeof import("../schemas").directory>;
  rows: Reference[];
  count: number;
  record:
    | (Reference & { events: React.ComponentProps<typeof History>["events"] })
    | null;
  title: "Plant" | "Zone" | "State";
  save: (data: FormData) => Promise<string>;
}) {
  const label = title.toLowerCase();
  const path = "/administration/" + label + "s";
  if (filters.id && !record) notFound();
  const fields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <label>
        {title} code
        <input
          required
          name="code"
          disabled={!!record && title !== "Plant"}
          maxLength={64}
          defaultValue={record?.code}
        />
        {!record && title !== "Plant" && (
          <span className="hint">It cannot change later.</span>
        )}
      </label>
      <label>
        {title} name
        <input
          required
          name="name"
          maxLength={150}
          defaultValue={record?.name}
        />
      </label>
    </div>
  );
  if (!record)
    return (
      <Directory
        title={title}
        path={path}
        filters={filters}
        count={count}
        form={{
          title: "Add " + label,
          content: (
            <Wizard
              action={save}
              submit={"Create " + label}
              hidden={{ kind: "create" }}
              steps={[{ title, content: fields }]}
            />
          ),
        }}
      >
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
        ← All {label}s
      </Link>
      <Card className="px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold">{record.name}</h2>
          <Status active={record.active} />
        </div>
        <AdminForm key={record.id} action={save} label="Save changes">
          <input type="hidden" name="kind" value="edit" />
          <input type="hidden" name="id" value={record.id} />
          {fields}
        </AdminForm>
        <AdminForm
          key={String(record.active)}
          action={save}
          label={record.active ? "Deactivate " + label : "Activate " + label}
          tone="secondary"
          confirm={"Change the status of " + record.name + "?"}
        >
          <input
            type="hidden"
            name="kind"
            value={record.active ? "deactivate" : "activate"}
          />
          <input type="hidden" name="id" value={record.id} />
        </AdminForm>
      </Card>
      <History
        events={record.events}
        page={filters.log}
        path={path + "?id=" + record.id}
      />
    </>
  );
}
