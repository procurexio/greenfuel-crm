"use client";
import { Children, useRef, useState, type ReactNode } from "react";
// Pages through a list that is already on the page. Use Pager when the server reads each page.
// Never put form fields in it: a field on another page is not sent.
export function Paged({
  label,
  as: List = "ul",
  size = 10,
  latest = false,
  className,
  head,
  children,
}: {
  label: string;
  as?: "ul" | "ol" | "div" | "table";
  size?: number;
  // Opens on the last page, for conversations that read from top to bottom.
  latest?: boolean;
  className?: string;
  // Caption and header row of a table.
  head?: ReactNode;
  children: ReactNode;
}) {
  const items = Children.toArray(children);
  const pages = Math.max(1, Math.ceil(items.length / size));
  const [chosen, setChosen] = useState<number | null>(null);
  const top = useRef<HTMLDivElement>(null);
  // The list can shrink or grow after a save.
  const page = Math.min(chosen ?? (latest ? pages : 1), pages);
  // A conversation counts from its end, so its last page is always full.
  const end = latest
    ? items.length - (pages - page) * size
    : Math.min(page * size, items.length);
  const start = latest ? Math.max(0, end - size) : (page - 1) * size;
  const shown = items.slice(start, end);
  function go(next: number) {
    setChosen(latest && next === pages ? null : next);
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0)
      top.current?.scrollIntoView();
  }
  return (
    <div ref={top} className="grid min-w-0 scroll-mt-4 gap-3">
      <List className={className}>
        {head}
        {List === "table" ? <tbody>{shown}</tbody> : shown}
      </List>
      {pages > 1 && (
        <nav
          aria-label={label + " pages"}
          className="flex flex-wrap items-center gap-3 text-sm"
        >
          <button
            type="button"
            className="secondary"
            disabled={page === 1}
            onClick={() => go(page - 1)}
          >
            Previous
          </button>
          <span aria-live="polite" className="tabular-nums">
            {start + 1} to {end} of {items.length}
          </span>
          <button
            type="button"
            className="secondary"
            disabled={page === pages}
            onClick={() => go(page + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
