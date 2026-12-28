"use client";
import {
  startTransition,
  useActionState,
  useState,
  type ReactNode,
} from "react";
export function AdminForm({
  action,
  label,
  confirm,
  tone = "primary",
  children,
}: {
  action: (data: FormData) => Promise<string>;
  label: string;
  confirm?: string;
  tone?: "primary" | "secondary" | "danger";
  children?: ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const [error, run, pending] = useActionState(
    async (_: string, data: FormData) => {
      const result = await action(data);
      setReady(false);
      return result;
    },
    "",
  );

  return (
    <form
      className="form grid min-w-0 gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        if (confirm && !ready) {
          setReady(true);
          return;
        }
        const data = new FormData(event.currentTarget);
        startTransition(() => run(data));
      }}
      action={run}
    >
      {children}
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900"
        >
          {error}
        </p>
      )}
      {ready && (
        <p
          role="status"
          className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-950"
        >
          {confirm}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {confirm && !ready ? (
          <button
            type="button"
            className={tone}
            key="open"
            onClick={(e) => {
              e.preventDefault();
              if (e.currentTarget.form?.reportValidity()) setReady(true);
            }}
          >
            {label}
          </button>
        ) : (
          <button
            key="submit"
            type="submit"
            disabled={pending}
            className={confirm && tone === "secondary" ? "primary" : tone}
          >
            {pending
              ? "Saving…"
              : ready
                ? "Confirm " + label.toLowerCase()
                : label}
          </button>
        )}
        {ready && (
          <button
            className="secondary"
            type="button"
            disabled={pending}
            key="cancel"
            onClick={(e) => {
              e.preventDefault();
              setReady(false);
            }}
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
