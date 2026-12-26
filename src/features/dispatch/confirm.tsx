"use client";
import { useRef, type ReactNode } from "react";
export function DispatchDialog({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className="secondary"
        onClick={() => dialog.current?.showModal()}
      >
        Confirm physical dispatch
      </button>
      <dialog
        aria-label="Confirm physical dispatch"
        ref={dialog}
        className="m-auto max-h-[90dvh] w-[min(30rem,94vw)] overflow-y-auto rounded-xl bg-background p-6 text-foreground backdrop:bg-black/40"
      >
        <h3 className="mb-3 text-lg font-semibold">
          Confirm physical dispatch
        </h3>
        {children}
        <button
          type="button"
          className="secondary mt-3"
          onClick={() => dialog.current?.close()}
        >
          Cancel
        </button>
      </dialog>
    </>
  );
}
