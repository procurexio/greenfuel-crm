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
  children,
}: {
  action: (data: FormData) => Promise<string>;
  label: string;
  confirm?: string;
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
      className="grid min-w-0 gap-5"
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
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}
      {ready && <p role="status">{confirm}</p>}
      <div className="flex flex-wrap gap-2">
        {confirm && !ready ? (
          <button
            type="button"
            className="secondary"
            key="open"
            onClick={(e) => {
              e.preventDefault();
              setReady(true);
            }}
          >
            {label}
          </button>
        ) : (
          <button
            key="submit"
            type="submit"
            disabled={pending}
            className="primary"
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
