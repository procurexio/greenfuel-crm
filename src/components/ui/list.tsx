import type { ReactNode } from "react";
import Link from "next/link";
export function SearchBar({
  path,
  q,
  placeholder,
  children,
}: {
  path: string;
  q: string;
  placeholder: string;
  children?: ReactNode;
}) {
  return (
    <form
      action={path}
      className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end"
    >
      <label className="sm:flex-1">
        Search
        <input
          type="search"
          name="q"
          defaultValue={q}
          maxLength={128}
          placeholder={placeholder}
        />
      </label>
      {children}
      <button className="secondary">Search</button>
    </form>
  );
}
export function Pager({
  page,
  more,
  link,
  label = "Pages",
  total,
  stay = false,
}: {
  page: number;
  more: boolean;
  link: (page: number) => string;
  label?: string;
  // Number of pages, where the server counted them.
  total?: number;
  // Keeps the scroll position, for a list in the middle of a page.
  stay?: boolean;
}) {
  if (page === 1 && !more) return null;
  return (
    <nav
      aria-label={label}
      className="flex flex-wrap items-center gap-3 text-sm"
    >
      {page > 1 && (
        <Link className="secondary" scroll={!stay} href={link(page - 1)}>
          Previous
        </Link>
      )}
      <span>
        Page {page}
        {total ? " of " + total : ""}
      </span>
      {more && (
        <Link className="secondary" scroll={!stay} href={link(page + 1)}>
          Next
        </Link>
      )}
    </nav>
  );
}
