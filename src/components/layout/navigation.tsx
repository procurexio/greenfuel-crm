"use client";
import { Fragment } from "react";
import Link, { useLinkStatus } from "next/link";
import { useState } from "react";

function NavigationHint() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span
      role="status"
      className="ml-auto size-4 rounded-full border-2 border-current border-r-transparent transition-opacity delay-200 duration-150 motion-safe:animate-spin starting:opacity-0"
    >
      <span className="sr-only">Opening page</span>
    </span>
  );
}

export function Navigation({
  items,
  current,
}: {
  items: readonly { title: string; href: string }[];
  current: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <aside
      className="bg-brand text-white md:w-60 md:shrink-0"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setOpen(false);
          document.getElementById("menu")?.focus();
        }
      }}
    >
      <div className="flex h-18 items-center justify-between px-4 md:px-6">
        <span className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          <svg aria-hidden width="29" height="29" viewBox="0 0 36 36">
            <path
              fill="#bef08d"
              d="M2 29C-1 12 10 4 33 3C32 23 22 36 7 31L25 11Z"
            />
          </svg>
          GreenFuel CRM
        </span>
        <button
          id="menu"
          aria-expanded={open}
          aria-controls="links"
          onClick={() => setOpen(!open)}
          className="min-h-11 rounded-lg px-3 text-sm font-semibold md:hidden"
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>
      <nav
        id="links"
        aria-label="Workspace"
        className={(open ? "grid" : "hidden") + " gap-2 p-4 md:mt-6 md:grid"}
      >
        {items.map(({ title, href }) => (
          <Fragment key={href}>
            {title === "Complaints" && (
              <span className="px-4 pt-2 text-xs font-semibold uppercase tracking-wide text-white/75">
                Complaints
              </span>
            )}
            <Link
              href={href}
              onClick={() => {
                if (title === current) setOpen(false);
              }}
              aria-current={title === current ? "page" : undefined}
              className="flex items-center gap-3 rounded-lg px-4 py-3 font-medium hover:bg-white/10 aria-[current=page]:bg-[#d9f5bc] aria-[current=page]:text-brand"
            >
              <svg
                aria-hidden
                width="20"
                height="20"
                viewBox="0 0 24 24"
                stroke="currentColor"
                fill="none"
                strokeWidth="1.8"
                strokeLinejoin="round"
              >
                {title === "RTP Approvals" ? (
                  <path d="M5 3h14v18H5z M8 12l3 3 5-6" />
                ) : title === "Complaints" ? (
                  <path d="M3 4h18v13H8l-5 4 0-17 M7 9h10m-10 4h7" />
                ) : title === "Product Units" ? (
                  <path d="M2 5v14M6 5v10M10 5v14M13 5v10M17 5v14M22 5v14" />
                ) : title === "Product Models" ? (
                  <path d="M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7 5l9 5" />
                ) : title === "Customers" ? (
                  <path d="M3 20v-3q0-5 6-5t6 5v3H3ZM9 10a4 4 0 1 0 0-8 4 4 0 1 0 0 8ZM16 7h6m-6 4h6m-4 4h4" />
                ) : title === "Dealers" ? (
                  <path d="M3 10l2-7h14l2 7H3Zm2 0v11h14V10M9 21v-7h6v7" />
                ) : title === "Employees" ? (
                  <path d="M3 21a7 7 0 0 1 14 0M10 4a4 4 0 1 0 0 8a4 4 0 1 0 0 -8M17 5q6 4 0 7M18 15q4 1 4 6" />
                ) : title === "Plants" ? (
                  <path d="M3 21V10l6 3V9l6 3V3h5v18H3ZM7 17h2m4 0h2" />
                ) : title === "Zones" ? (
                  <path d="M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17" />
                ) : title === "States" ? (
                  <path d="M12 22S4 14 4 10a8 8 0 1 1 16 0c0 4-8 12-8 12ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0" />
                ) : href === "/" ? (
                  <path d="M3 10L12 3L21 10V21H15V14H9V21H3Z" />
                ) : (
                  <>
                    <circle cx="12" cy="7" r="4" />
                    <path d="M4 21a8 8 0 0 1 16 0Z" />
                  </>
                )}
              </svg>
              {title === "Complaints" ? "All Complaints" : title}
              <NavigationHint />
            </Link>
          </Fragment>
        ))}
      </nav>
    </aside>
  );
}
