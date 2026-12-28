import { Paged } from "@/components/ui/paged";
import { FilterForm } from "./filter-form";
import Link from "next/link";
import { dateLabel } from "@/lib/time";
import { bands, thresholds } from "../sla/clock";
import { labels } from "../field-visits/schemas";
import { sources } from "../complaints/schemas";
import {
  dateColumns,
  reports,
  periods,
  type Filters,
  type Row,
} from "./schemas";
import { pretty } from "./service";
type Props = {
  f: Filters;
  plants: { id: string; name: string; code: string }[];
};
export function Controls({
  f,
  plants,
  home = false,
}: Props & { home?: boolean }) {
  return (
    <FilterForm path={home ? "/" : "/reports"} key={JSON.stringify(f)}>
      {!home && (
        <label>
          Report
          <select name="report" defaultValue={f.report}>
            {Object.entries(reports).map(([value, title]) => (
              <option key={value} value={value}>
                {title}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Period
        <select name="period" defaultValue={f.period}>
          {Object.entries(periods).map(([value, title]) => (
            <option key={value} value={value}>
              {title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Plant
        <select name="plantId" defaultValue={f.plantId}>
          <option value="">All accessible plants</option>
          {plants.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {p.code}
            </option>
          ))}
        </select>
      </label>
      <label>
        From · custom only
        <input type="date" name="from" defaultValue={f.from} />
      </label>
      <label>
        Through · custom only
        <input type="date" name="to" defaultValue={f.to} />
      </label>
      <label>
        Current status
        <select name="status" defaultValue={f.status}>
          <option value="">All statuses</option>
          {Object.entries(labels).map(([value, title]) => (
            <option key={value} value={value}>
              {title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Classification
        <select name="band" defaultValue={f.band}>
          <option value="">All SLA bands</option>
          {bands.map((b) => (
            <option key={b} value={b}>
              {thresholds[b].label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Source
        <select name="source" defaultValue={f.source}>
          <option value="">All sources</option>
          {sources.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label>
        State
        <input
          name="state"
          placeholder="Exact name or Unmapped"
          defaultValue={f.state}
        />
      </label>
      <label>
        Zone
        <input
          name="zone"
          placeholder="Exact name or Unmapped"
          defaultValue={f.zone}
        />
      </label>
      <label>
        Search
        <input
          name="q"
          placeholder="Reference, customer, model, serial"
          defaultValue={f.q}
        />
      </label>
      <div className="flex items-end gap-3">
        <button className="primary">Apply</button>
        <Link
          className="secondary"
          href={home ? "/?view=overview" : "/reports"}
        >
          Reset
        </Link>
      </div>
    </FilterForm>
  );
}
export function Table({
  data,
  path,
  title,
  size = 10,
}: {
  data: Row[];
  path?: string;
  title: string;
  size?: number;
}) {
  if (!data.length)
    return (
      <p className="py-5 text-sm text-muted-foreground">No matching records.</p>
    );
  const keys = Object.keys(data[0]).filter((k) => k !== "id");
  return (
    <div
      className="max-h-[60vh] max-w-full overflow-auto rounded-xl border"
      tabIndex={0}
      role="region"
      aria-label={title}
    >
      <Paged
        as="table"
        size={size}
        label={title}
        className="w-full text-left text-sm tabular-nums"
        head={
          <>
            <caption className="sr-only">{title}</caption>
            <thead className="sticky top-0 bg-[#e5f2ea] text-brand">
              <tr>
                {keys.map((k) => (
                  <th
                    scope="col"
                    className="px-4 py-3 whitespace-nowrap"
                    key={k}
                  >
                    {k}
                  </th>
                ))}
              </tr>
            </thead>
          </>
        }
      >
        {data.map((raw, i) => {
          const r = pretty(raw);
          return (
            <tr key={i} className="border-t bg-white even:bg-muted/40">
              {keys.map((k) => {
                const v = r[k];
                return (
                  <td key={k} className="max-w-72 px-4 py-3 align-top">
                    {k === "Complaint" && path && raw.id ? (
                      <Link
                        className="font-semibold whitespace-nowrap text-primary underline"
                        href={path + "?id=" + raw.id}
                      >
                        {String(v)}
                      </Link>
                    ) : (
                      <span className="inline-block w-max max-w-64">
                        {v instanceof Date
                          ? dateLabel(v) +
                            (dateColumns.has(k)
                              ? ""
                              : ", " + v.toISOString().slice(11, 16))
                          : (v ?? "—")}
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </Paged>
    </div>
  );
}
