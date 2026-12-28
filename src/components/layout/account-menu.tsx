"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/app/login/actions";
import {
  accountTabs,
  tabHref,
  type AccountTab,
} from "@/features/account/options";
import { initials } from "./names";
const icons: Record<AccountTab, string> = {
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0",
  security: "M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4M12 15v2",
  settings:
    "M4 7h9M19 7h1M4 17h1M11 17h9M16 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM8 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
};
function Icon({ path, size = 20 }: { path: string; size?: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      stroke="currentColor"
      fill="none"
      strokeWidth="1.75"
      strokeLinejoin="round"
      strokeLinecap="round"
      className="shrink-0"
    >
      <path d={path} />
    </svg>
  );
}
const row =
  "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left text-[0.9375rem] font-medium hover:bg-tint";
export function AccountMenu({
  name,
  access,
}: {
  name: string;
  access: string[];
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div
      ref={box}
      className="relative shrink-0"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        setOpen(false);
        button.current?.focus();
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
          setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-label={"Profile menu for " + name}
        aria-expanded={open}
        aria-controls="profile-menu"
        onClick={() => setOpen(!open)}
        className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full py-0.5 pr-2 pl-0.5 hover:bg-muted aria-expanded:bg-muted"
      >
        <span className="grid size-10 place-items-center rounded-full bg-tint text-sm font-semibold text-primary">
          {initials(name)}
        </span>
        <span className="hidden max-w-40 truncate text-sm font-semibold sm:block">
          {name}
        </span>
        <Icon path="M7 10l5 5 5-5" size={18} />
      </button>
      {open && (
        <div
          id="profile-menu"
          className="absolute top-full right-0 z-40 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border bg-white p-2 shadow-[0_18px_50px_#123c2c26]"
        >
          <div className="px-3 pt-2 pb-3">
            <p className="font-semibold">{name}</p>
            {access.slice(0, 3).map((a) => (
              <p key={a} className="text-sm text-muted-foreground">
                {a}
              </p>
            ))}
            {access.length > 3 && (
              <p className="text-sm text-muted-foreground">
                +{access.length - 3} more
              </p>
            )}
          </div>
          <ul className="border-y py-2">
            {(Object.keys(accountTabs) as AccountTab[]).map((tab) => (
              <li key={tab}>
                <Link
                  className={row}
                  href={tabHref(tab)}
                  onClick={() => setOpen(false)}
                >
                  <Icon path={icons[tab]} />
                  {accountTabs[tab]}
                </Link>
              </li>
            ))}
          </ul>
          <form action={signOut} className="pt-2">
            <button className={row + " text-red-800 hover:bg-red-50"}>
              <Icon path="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" />
              Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
