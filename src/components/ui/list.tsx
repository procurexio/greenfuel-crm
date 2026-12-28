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
}: {
  page: number;
  more: boolean;
  link: (page: number) => string;
}) {
  if (page === 1 && !more) return null;
  return (
    <nav aria-label="Pages" className="flex items-center gap-3 text-sm">
      {page > 1 && (
        <Link className="secondary" href={link(page - 1)}>
          Previous
        </Link>
      )}
      <span>Page {page}</span>
      {more && (
        <Link className="secondary" href={link(page + 1)}>
          Next
        </Link>
      )}
    </nav>
  );
}
