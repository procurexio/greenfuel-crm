import type { ReactNode } from "react";
import { Paged } from "./paged";
import { cn } from "@/lib/utils";
export function Panel({
  title,
  aside,
  className,
  children,
}: {
  title?: ReactNode;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        "grid min-w-0 content-start gap-4 rounded-2xl border bg-card p-4 wrap-anywhere sm:p-6",
        className,
      )}
    >
      {(title || aside) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {title && <h3 className="text-base font-semibold">{title}</h3>}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}
// Secondary information stays one tap away and never competes with the next step.
export function Fold({
  title,
  note,
  open,
  children,
}: {
  title: ReactNode;
  note?: ReactNode;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details
      open={open}
      className="group min-w-0 rounded-2xl border bg-card wrap-anywhere"
    >
      <summary className="flex min-h-14 list-none items-center gap-3 rounded-2xl px-4 py-3 font-semibold hover:bg-muted sm:px-6 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">{title}</span>
        {note && (
          <span className="text-sm font-normal text-muted-foreground">
            {note}
          </span>
        )}
        <svg
          aria-hidden
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="shrink-0 transition-transform group-open:rotate-180"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </summary>
      <div className="grid min-w-0 gap-4 px-4 pt-1 pb-5 sm:px-6">
        {children}
      </div>
    </details>
  );
}
export function Facts({
  data,
  columns = 2,
}: {
  data: Record<string, ReactNode>;
  columns?: 1 | 2;
}) {
  const rows = Object.entries(data).filter(
    ([, v]) => v !== null && v !== undefined && v !== "" && v !== false,
  );
  if (!rows.length) return null;
  return (
    <dl
      className={cn(
        "grid gap-x-6 gap-y-4 text-sm",
        columns === 2 && "sm:grid-cols-2",
      )}
    >
      {rows.map(([key, value]) => (
        <div key={key} className="min-w-0">
          <dt className="text-muted-foreground">{key}</dt>
          <dd className="mt-0.5 text-base whitespace-pre-wrap">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Notice({
  tone = "warn",
  children,
}: {
  tone?: "warn" | "info" | "bad";
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border p-4 text-sm",
        tone === "warn" && "border-amber-300 bg-amber-50 text-amber-950",
        tone === "bad" && "border-red-300 bg-red-50 text-red-950",
        tone === "info" && "bg-tint text-brand",
      )}
    >
      {children}
    </div>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="grid justify-items-center gap-2 rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
      <strong className="text-lg">{title}</strong>
      {children && (
        <div className="max-w-md text-sm text-muted-foreground">{children}</div>
      )}
    </div>
  );
}
export type Event = {
  key: string;
  at: Date;
  when: string;
  title: ReactNode;
  by?: string | null;
  body?: ReactNode;
};
export function Timeline({ events }: { events: Event[] }) {
  if (!events.length) return <p className="hint">Nothing recorded yet.</p>;
  return (
    <Paged as="ol" label="History" className="grid min-w-0">
      {[...events]
        .sort((a, b) => b.at.getTime() - a.at.getTime())
        .map((e) => (
          <li
            key={e.key}
            className="relative grid min-w-0 gap-1 border-l-2 pb-6 pl-5 text-sm last:pb-0"
          >
            <span
              aria-hidden
              className="absolute top-1 -left-[7px] size-3 rounded-full border-2 border-white bg-primary"
            />
            <strong className="text-base leading-tight">{e.title}</strong>
            <span className="text-muted-foreground">
              {[e.when, e.by].filter(Boolean).join(" · ")}
            </span>
            {e.body}
          </li>
        ))}
    </Paged>
  );
}
