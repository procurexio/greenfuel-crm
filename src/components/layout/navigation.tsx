"use client";
import Link, { useLinkStatus } from "next/link";
import { useState } from "react";
import { pageName } from "./names";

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
const icons: Record<string, string> = {
  Home: "M4 6h2m3 0h11M4 12h2m3 0h11M4 18h2m3 0h11",
  "My Complaints":
    "M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11ZM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  "Plant Operations":
    "M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  "BRC Incoming":
    "M14 6a4 4 0 0 0 5 5l-9 9a2.1 2.1 0 0 1-3-3l9-9M14 6l3-3a4 4 0 0 1 4 4l-3 3",
  Complaints: "M4 5h16v11H9l-5 4zM8 9h8M8 12h5",
  "Pending Complaints": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2",
  "RTP Approvals": "M5 3h14v18H5zM8 12l3 3 5-6",
  Reports: "M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6",
  "Email Notifications": "M3 6h18v12H3zM3 7l9 6 9-6",
  "Product Models": "M12 2l8 4.5v9L12 20l-8-4.5v-9zM4 6.5l8 4.5 8-4.5M12 11v9",
  "Product Units": "M3 5v14M7 5v14M11 5v10M14 5v14M18 5v10M21 5v14",
  Customers:
    "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21a7 7 0 0 1 14 0M17 8h5M17 12h5",
  Dealers: "M3 10l2-6h14l2 6zM5 10v10h14V10M10 20v-6h4v6",
  Employees:
    "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 7M18 14a7 7 0 0 1 4 7",
  Zones: "M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16",
  States: "M4 21V4M4 5h13l-2 4 2 4H4",
  Plants: "M3 21V10l6 3v-3l6 3V4h5v17zM8 17h2M13 17h2",
  Account: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0",
};
const groups: [string, string[]][] = [
  ["", ["Home"]],
  [
    "Cases",
    [
      "My Complaints",
      "Plant Operations",
      "BRC Incoming",
      "Complaints",
      "Pending Complaints",
      "RTP Approvals",
      "Reports",
    ],
  ],
  [
    "Records",
    ["Customers", "Dealers", "Product Units", "Product Models", "Employees"],
  ],
  ["Setup", ["Plants", "Zones", "States", "Email Notifications"]],
  ["", ["Account"]],
];
export function Navigation({
  items,
  current,
  person,
}: {
  items: readonly { title: string; href: string }[];
  current: string;
  person: { name: string; access: string[] };
}) {
  const [open, setOpen] = useState(false);
  return (
    <aside
      className="bg-brand text-white md:sticky md:top-0 md:flex md:h-dvh md:w-64 md:shrink-0 md:flex-col"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setOpen(false);
          document.getElementById("menu")?.focus();
        }
      }}
    >
      <div className="flex h-16 shrink-0 items-center justify-between px-4 md:h-20 md:px-6">
        <span className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
          <svg aria-hidden width="26" height="26" viewBox="0 0 36 36">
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
          className="min-h-11 rounded-lg border border-white/25 px-4 text-sm font-semibold md:hidden"
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>
      <nav
        id="links"
        aria-label="Workspace"
        className={
          (open ? "grid" : "hidden") +
          " quiet-scroll content-start gap-5 px-3 pb-5 md:grid md:min-h-0 md:flex-1 md:overflow-y-auto"
        }
      >
        {groups.map(([heading, titles], index) => {
          const links = titles.flatMap((t) =>
            items.filter((i) => i.title === t),
          );
          if (!links.length) return null;
          return (
            <div key={index} className="grid gap-0.5">
              {heading && (
                <p className="px-3 pb-1 text-xs font-semibold text-white/70">
                  {heading}
                </p>
              )}
              {links.map(({ title, href }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => {
                    if (title === current) setOpen(false);
                  }}
                  aria-current={title === current ? "page" : undefined}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-[0.9375rem] font-medium text-white/90 hover:bg-white/10 aria-[current=page]:bg-leaf aria-[current=page]:font-semibold aria-[current=page]:text-brand"
                >
                  <svg
                    aria-hidden
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    fill="none"
                    strokeWidth="1.75"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    className="shrink-0"
                  >
                    <path d={icons[title]} />
                  </svg>
                  {pageName(title)}
                  <NavigationHint />
                </Link>
              ))}
            </div>
          );
        })}
      </nav>
      <div className="hidden shrink-0 border-t border-white/15 px-6 py-4 text-sm md:block">
        <p className="truncate font-semibold">{person.name}</p>
        {person.access.slice(0, 2).map((a) => (
          <p key={a} className="truncate text-white/75">
            {a}
          </p>
        ))}
        {person.access.length > 2 && (
          <p className="text-white/75">+{person.access.length - 2} more</p>
        )}
      </div>
    </aside>
  );
}
