import { Pager } from "@/components/ui/list";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { dateLabel } from "@/lib/time";
import { Empty, Notice } from "@/components/ui/panel";
import type { Calendar, Entry } from "./service";
const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const states = {
  booked: ["Booked", "border-l-primary bg-tint"],
  planned: ["Visit to arrange", "border-l-amber-500 bg-amber-50"],
  done: ["Done", "border-l-[#9fb3a8] bg-muted"],
} as const;
function Visit({ entry: e }: { entry: Entry }) {
  const [state, look] = states[e.state];
  const style =
    "block rounded-lg border-l-4 px-3 py-2 text-sm wrap-anywhere " + look;
  const body = (
    <>
      <strong className="block">{e.customer}</strong>
      <span className="block">
        {[e.time, e.city].filter(Boolean).join(", ")}
      </span>
      <span className="block text-xs text-muted-foreground">{state}</span>
    </>
  );
  return e.href ? (
    <Link
      href={e.href}
      prefetch={false}
      className={cn(style, "hover:ring-1 hover:ring-primary")}
    >
      {body}
    </Link>
  ) : (
    <div className={style}>{body}</div>
  );
}
export function CalendarView({ data: d }: { data: Calendar }) {
  const link = (week: string, page = d.page) =>
    "/calendar?" +
    new URLSearchParams({
      week,
      ...(page > 1 && { page: String(page) }),
      ...(d.oversees && d.plantId && { plantId: d.plantId }),
    });
  const on = (engineer: string, date: string) =>
    d.entries.filter((e) => e.engineerId === engineer && e.date === date);
  // Finished visits do not take up a day that is still to come.
  const free = (list: Entry[], date: string) =>
    d.oversees && !list.length && date >= d.today;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-xl font-semibold">
          {dateLabel(d.days[0])} to {dateLabel(d.days[6])}
        </h2>
        <nav aria-label="Weeks" className="flex flex-wrap gap-2">
          <Link className="secondary" href={link(d.previous)}>
            Previous week
          </Link>
          <Link className="secondary" href={link(d.today)}>
            This week
          </Link>
          <Link className="secondary" href={link(d.next)}>
            Next week
          </Link>
        </nav>
      </div>
      {d.oversees && d.plants.length > 1 && (
        <form action="/calendar" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="week" value={d.days[0]} />
          <label>
            Plant
            <select name="plantId" defaultValue={d.plantId}>
              {d.plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <button className="secondary">Show</button>
        </form>
      )}
      {d.full && (
        <Notice>
          This week has more visits than fit here. Some are not shown.
        </Notice>
      )}
      {!d.engineers.length ? (
        <Empty title="This plant has no engineers">
          Add one under Employees and give them the Field Engineer role.
        </Empty>
      ) : d.oversees ? (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border bg-card lg:block">
            <table className="w-full min-w-[60rem] table-fixed border-collapse text-left text-sm">
              <thead>
                <tr className="border-b">
                  <th className="w-36 p-3 font-semibold">Engineer</th>
                  {d.days.map((day, i) => (
                    <th
                      key={day}
                      className={
                        "p-3 font-semibold " +
                        (day === d.today ? "bg-tint" : "")
                      }
                    >
                      {names[i]}
                      <span className="block font-normal text-muted-foreground">
                        {day === d.today
                          ? "Today"
                          : dateLabel(day).replace(/ \d{4}$/, "")}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {d.engineers.map((e) => (
                  <tr key={e.id}>
                    <th className="p-3 align-top font-semibold">
                      {e.displayName}
                    </th>
                    {d.days.map((day) => {
                      const list = on(e.id, day);
                      return (
                        <td
                          key={day}
                          className={
                            "p-2 align-top " +
                            (day === d.today ? "bg-tint/40" : "")
                          }
                        >
                          <div className="grid gap-2">
                            {list.map((v) => (
                              <Visit key={v.key} entry={v} />
                            ))}
                            {free(list, day) && (
                              <span className="px-1 py-2 font-medium text-primary">
                                Free
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-4 lg:hidden">
            {d.days.map((day, i) => (
              <section key={day} className="rounded-2xl border bg-card p-4">
                <h3 className="font-semibold">
                  {names[i]}, {dateLabel(day)}
                  {day === d.today && " (today)"}
                </h3>
                <ul className="mt-2 divide-y">
                  {d.engineers.map((e) => {
                    const list = on(e.id, day);
                    return (
                      <li
                        key={e.id}
                        className="grid grid-cols-[7rem_minmax(0,1fr)] items-start gap-3 py-2 text-sm"
                      >
                        <span className="py-1 font-medium">
                          {e.displayName}
                        </span>
                        <span className="grid gap-2">
                          {list.map((v) => (
                            <Visit key={v.key} entry={v} />
                          ))}
                          {!list.length && (
                            <span
                              className={
                                "py-1 " +
                                (free(list, day)
                                  ? "font-medium text-primary"
                                  : "text-muted-foreground")
                              }
                            >
                              {free(list, day) ? "Free" : "No visits"}
                            </span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
          <Pager
            label="Engineer pages"
            page={d.page}
            more={d.more}
            link={(n) => link(d.days[0], n)}
          />
          <p className="hint">
            “Free” means no visit is booked in this CRM. It does not know about
            leave or other work.
          </p>
        </>
      ) : (
        <ol className="grid gap-3 lg:grid-cols-7">
          {d.days.map((day, i) => {
            const list = d.entries.filter((e) => e.date === day);
            return (
              <li
                key={day}
                className={
                  "min-w-0 rounded-2xl border p-4 lg:min-h-56 lg:p-3 " +
                  (day === d.today ? "border-primary bg-white" : "bg-card")
                }
              >
                <h3 className="font-semibold">
                  {names[i]}
                  <span className="ml-2 font-normal text-muted-foreground lg:ml-0 lg:block">
                    {day === d.today
                      ? "Today"
                      : dateLabel(day).replace(/ \d{4}$/, "")}
                  </span>
                </h3>
                <div className="mt-2 grid gap-2">
                  {list.map((v) => (
                    <Visit key={v.key} entry={v} />
                  ))}
                  {!list.length && <p className="hint">No visits</p>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
