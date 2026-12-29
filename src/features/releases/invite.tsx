"use client";
import { useState, useTransition } from "react";
import { ShareLink } from "@/components/ui/share-link";
import { appInvite } from "@/app/administration/employees/actions";
type Answer = Awaited<ReturnType<typeof appInvite>>;
export function AppInvite({ id, email }: { id: string; email: string | null }) {
  const [result, setResult] = useState<Answer | null>(null);
  const [pending, start] = useTransition();
  const ask = (action: string) =>
    start(async () => setResult(await appInvite(id, action)));
  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap gap-2">
        {email && (
          <button
            type="button"
            className="primary"
            disabled={pending}
            onClick={() => ask("app-email")}
          >
            {pending ? "Working…" : "Send app invitation"}
          </button>
        )}
        <button
          type="button"
          className="secondary"
          disabled={pending}
          onClick={() => ask("app-share")}
        >
          Get a link to share
        </button>
        <button
          type="button"
          className="secondary"
          disabled={pending}
          onClick={() => ask("app-revoke")}
        >
          Cancel the link
        </button>
      </div>
      <div role="status" className="grid min-w-0 gap-3 text-sm empty:hidden">
        {result && <p>{result.message}</p>}
        {result?.link && (
          <ShareLink
            key={result.link}
            label="App installation link"
            link={result.link}
          />
        )}
      </div>
    </div>
  );
}
