"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Alerts } from "@/features/alerts/schemas";
import { stamp } from "@/lib/time";
const every = 60_000;
export function AlertBell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Alerts | null>(null);
  // The page the reader is on. The timer keeps it fresh.
  const page = useRef(1);
  const list = useRef<HTMLUListElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const refresh = useCallback(async () => {
    const asked = page.current;
    // Keep the last list if the connection drops for a moment.
    const answer = await fetch("/alerts?page=" + asked).catch(() => null);
    if (!answer?.ok) return;
    const next = await answer.json();
    // A slow answer for a page that was left does not replace the new one.
    if (asked === page.current) setData(next);
  }, []);
  async function go(to: number) {
    page.current = to;
    await refresh();
    list.current?.scrollTo(0, 0);
  }
  useEffect(() => {
    const look = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const first = setTimeout(look);
    const timer = setInterval(look, every);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [refresh]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  function read(id?: string) {
    setData(
      (d) =>
        d && {
          ...d,
          unread: id
            ? d.unread - Number(d.items.some((i) => i.id === id && !i.read))
            : 0,
          items: d.items.map((i) =>
            !id || i.id === id ? { ...i, read: true } : i,
          ),
        },
    );
    // Finishes even while the page changes.
    void fetch("/alerts", {
      method: "POST",
      keepalive: true,
      body: JSON.stringify(id ? { id } : {}),
    }).catch(() => undefined);
  }
  const unread = data?.unread ?? 0;
  return (
    <div
      ref={box}
      className="sm:relative"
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
        aria-label={
          unread ? "Notifications, " + unread + " new" : "Notifications"
        }
        aria-expanded={open}
        aria-controls="alerts"
        onClick={() => {
          setOpen(!open);
          if (!open) void go(1);
        }}
        className="relative grid size-11 cursor-pointer place-items-center rounded-full hover:bg-muted aria-expanded:bg-muted"
      >
        <svg
          aria-hidden
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" />
        </svg>
        {unread > 0 && (
          <span className="absolute top-1 right-0.5 min-w-5 rounded-full bg-red-700 px-1 text-center text-xs leading-5 font-semibold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div
          id="alerts"
          className="absolute top-full right-4 left-4 z-40 mt-2 grid max-h-[min(32rem,75dvh)] grid-rows-[auto_minmax(0,1fr)_auto] rounded-2xl border bg-white shadow-[0_18px_50px_#123c2c26] sm:right-0 sm:left-auto sm:w-96"
        >
          <div className="flex min-h-14 items-center justify-between gap-3 border-b px-4">
            <p className="font-semibold">Notifications</p>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => read()}
                className="min-h-11 cursor-pointer text-sm font-semibold text-primary hover:underline"
              >
                Mark all as read
              </button>
            )}
          </div>
          {data?.items.length ? (
            <ul ref={list} className="divide-y overflow-y-auto">
              {data.items.map((i) => (
                <li key={i.id}>
                  <Link
                    href={i.href}
                    prefetch={false}
                    onClick={() => {
                      setOpen(false);
                      if (!i.read) read(i.id);
                    }}
                    className={
                      "grid grid-cols-[0.625rem_minmax(0,1fr)] gap-3 px-4 py-3 text-sm hover:bg-muted " +
                      (i.read ? "" : "bg-tint/60")
                    }
                  >
                    <span
                      className={
                        "mt-1.5 size-2.5 rounded-full " +
                        (i.read ? "" : i.urgent ? "bg-red-700" : "bg-primary")
                      }
                    >
                      {!i.read && <span className="sr-only">New</span>}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={
                          "block font-semibold " +
                          (i.urgent ? "text-red-800" : "")
                        }
                      >
                        {i.title}
                      </span>
                      <span className="block truncate">{i.customer}</span>
                      <span className="block text-muted-foreground">
                        {stamp(new Date(i.at))}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-6 text-center text-sm text-muted-foreground">
              {data ? "Nothing new. You are up to date." : "Loading…"}
            </p>
          )}
          {data && (data.more || data.page > 1) && (
            <nav
              aria-label="Notification pages"
              className="flex items-center justify-between gap-3 border-t p-3 text-sm"
            >
              <button
                type="button"
                className="secondary"
                disabled={data.page === 1}
                onClick={() => void go(data.page - 1)}
              >
                Newer
              </button>
              <span aria-live="polite">Page {data.page}</span>
              <button
                type="button"
                className="secondary"
                disabled={!data.more}
                onClick={() => void go(data.page + 1)}
              >
                Older
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
