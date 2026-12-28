"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Hits } from "@/features/cases/schemas";
import { Badge } from "@/components/ui/badge";
import { Scan } from "@/components/ui/scan";
export function CaseSearch() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [page, setPage] = useState(1);
  const [found, setFound] = useState<{ key: string; result: Hits | null }>({
    key: "",
    result: null,
  });
  const term = q.trim();
  const key = term + "\n" + page;
  const ready = found.key === key;
  const hits = (ready && found.result?.hits) || [];
  function show() {
    dialog.current?.showModal();
    field.current?.select();
  }
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show();
      }
    };
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  }, []);
  useEffect(() => {
    if (term.length < 2) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const answer = await fetch(
          "/search?" + new URLSearchParams({ q: term, page: String(page) }),
          {
            signal: stop.signal,
          },
        );
        setFound({ key, result: answer.ok ? await answer.json() : null });
        setActive(0);
      } catch {
        if (!stop.signal.aborted) setFound({ key, result: null });
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [term, page, key]);
  const close = () => dialog.current?.close();
  return (
    <>
      <button
        type="button"
        aria-label="Find a case"
        onClick={show}
        className="flex size-11 shrink-0 cursor-pointer items-center justify-center gap-2.5 rounded-full text-sm text-muted-foreground hover:bg-muted lg:w-72 lg:justify-start lg:rounded-lg lg:border lg:border-[#9fb3a8] lg:bg-white lg:px-3"
      >
        <svg
          aria-hidden
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          className="shrink-0"
        >
          <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM16 16l5 5" />
        </svg>
        <span className="hidden flex-1 text-left lg:block">Find a case</span>
        <kbd className="hidden rounded border px-1.5 text-xs lg:block">
          Ctrl K
        </kbd>
      </button>
      <dialog
        ref={dialog}
        aria-label="Find a case"
        // A click on the backdrop lands on the dialog itself.
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        className="mx-auto mt-[8dvh] w-[calc(100vw-2rem)] max-w-xl rounded-2xl bg-white p-0 text-foreground shadow-[0_24px_80px_#123c2c40] backdrop:bg-brand/40"
      >
        <div className="grid max-h-[80dvh] grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)]">
          <div data-scan className="flex items-center gap-2 border-b p-3">
            <input
              ref={field}
              type="search"
              aria-label="Customer, phone, serial or complaint number"
              aria-controls="hits"
              placeholder="Customer, phone, serial or complaint number"
              value={q}
              maxLength={100}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  const step = e.key === "ArrowDown" ? 1 : -1;
                  if (hits.length)
                    setActive((active + step + hits.length) % hits.length);
                }
                if (e.key === "Enter" && hits[active]) {
                  e.preventDefault();
                  close();
                  router.push(hits[active].href);
                }
              }}
              className="min-h-12 min-w-0 flex-1 rounded-lg px-3 text-base outline-none"
            />
            <Scan compact />
            <button type="button" className="secondary" onClick={close}>
              Close
            </button>
          </div>
          <div id="hits" className="min-h-28 overflow-y-auto">
            {term.length < 2 ? (
              <p className="hint p-5">
                Type at least 2 letters or numbers. You see only the cases you
                can open.
              </p>
            ) : !ready ? (
              <p className="hint p-5">Searching…</p>
            ) : !found.result ? (
              <p role="alert" className="p-5 text-sm text-red-800">
                Search did not work. Check your connection and try again.
              </p>
            ) : !hits.length ? (
              <p role="status" className="p-5 text-sm">
                No case found for “{term}”.
              </p>
            ) : (
              <ul className="divide-y">
                {hits.map((h, i) => (
                  <li key={h.id}>
                    <Link
                      href={h.href}
                      prefetch={false}
                      onClick={close}
                      onMouseMove={() => setActive(i)}
                      className={
                        "flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 text-sm " +
                        (i === active ? "bg-tint" : "")
                      }
                    >
                      <span className="min-w-0 flex-1 basis-56">
                        <span className="block font-semibold">
                          {h.customer}
                        </span>
                        <span className="block text-muted-foreground">
                          {[h.product, h.serial].filter(Boolean).join(" · ")}
                        </span>
                        <span className="block text-muted-foreground">
                          {h.reference}
                        </span>
                      </span>
                      <Badge tone={h.closed ? "neutral" : "brand"}>
                        {h.status}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {ready && found.result && (page > 1 || found.result.more) && (
              <nav
                aria-label="Search result pages"
                className="flex items-center justify-between gap-3 border-t p-3 text-sm"
              >
                <button
                  type="button"
                  className="secondary"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </button>
                <span aria-live="polite">Page {page}</span>
                <button
                  type="button"
                  className="secondary"
                  disabled={!found.result.more}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </button>
              </nav>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
