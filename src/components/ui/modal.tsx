"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
// Every "Add" form opens in this window, above the list it belongs to. The address decides
// whether it is open, so a link to it works and Back closes it.
export function Modal({
  title,
  intro,
  close,
  children,
}: {
  title: string;
  intro?: ReactNode;
  // Where closing leads: the list, with its filters.
  close: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const heading = useId();
  const typed = useRef(false);
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    // With a mouse, typing can start at once. On a phone the keyboard would hide the form.
    if (matchMedia("(pointer: fine)").matches)
      body.current
        ?.querySelector<HTMLElement>("input:not([type=hidden]),select,textarea")
        ?.focus();
    else body.current?.focus();
    return () => d?.close();
  }, []);
  const leave = () => router.push(close, { scroll: false });
  // Nothing typed is lost by a slip of the finger.
  const stop = () => (typed.current ? setAsk(true) : leave());
  return (
    <dialog
      ref={dialog}
      aria-labelledby={heading}
      onCancel={(e) => {
        e.preventDefault();
        stop();
      }}
      onInput={() => {
        typed.current = true;
      }}
      className="modal m-0 mt-auto h-fit max-h-[94dvh] w-full max-w-none rounded-t-3xl bg-white p-0 text-foreground shadow-[0_24px_80px_#123c2c40] backdrop:bg-brand/45 sm:m-auto sm:max-h-[90dvh] sm:max-w-2xl sm:rounded-3xl"
    >
      <div className="flex max-h-[inherit] flex-col">
        <header className="flex items-start justify-between gap-4 border-b px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <h2 id={heading} className="text-xl font-semibold tracking-tight">
              {title}
            </h2>
            {intro && <p className="hint mt-0.5">{intro}</p>}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={stop}
            className="-mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <svg
              aria-hidden
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>
        {ask && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 border-b bg-amber-50 px-5 py-3 text-sm text-amber-950 sm:px-7"
          >
            Close without saving what you entered?
            <span className="flex gap-2">
              <button
                type="button"
                className="secondary"
                onClick={() => setAsk(false)}
              >
                Keep editing
              </button>
              <button type="button" className="danger" onClick={leave}>
                Close
              </button>
            </span>
          </div>
        )}
        <div
          ref={body}
          tabIndex={-1}
          className="min-h-0 overflow-y-auto overscroll-contain px-5 pt-5 outline-none sm:px-7"
        >
          {children}
        </div>
      </div>
    </dialog>
  );
}
