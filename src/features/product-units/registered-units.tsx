import { stamp } from "@/lib/time";
import Link from "next/link";
import { Pager } from "@/components/ui/list";
type Pages = { path: string; page: number; more: boolean };
type Registration = {
  id: string;
  serialCanonical: string;
  createdAt: Date;
  model: { code: string };
  plant: { code: string };
};
export function RegisteredUnits({
  rows,
  path,
  page,
  more,
}: Pages & { rows: Registration[] }) {
  return (
    <section className="grid min-w-0 gap-3 rounded-xl border bg-white p-5">
      <h2 className="font-semibold">Registered units</h2>
      <p className="text-sm text-muted-foreground">
        Initial registration links only. Current ownership has not been
        verified.
      </p>
      {!rows.length ? (
        <p>No visible registrations on this page.</p>
      ) : (
        <ul className="divide-y">
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                className="grid gap-1 rounded-md py-3 hover:bg-muted sm:grid-cols-2"
                href={"/administration/units?id=" + row.id}
              >
                <strong className="whitespace-pre-wrap font-mono text-primary">
                  {row.serialCanonical}
                </strong>
                <span className="text-sm">
                  {row.model.code} · {row.plant.code}
                  <span className="block text-muted-foreground">
                    {stamp(row.createdAt)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pager
        stay
        label="Registered unit pages"
        page={page}
        more={more}
        link={(n) => path + "&page=" + n}
      />
    </section>
  );
}
