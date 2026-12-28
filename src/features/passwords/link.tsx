"use client";
import { useState, useTransition } from "react";
import { passwordLink } from "@/app/administration/employees/actions";
import { span, type LinkResult } from "./schemas";
export function PasswordLink({
  id,
  email,
  waiting,
}: {
  id: string;
  email: string | null;
  waiting: boolean;
}) {
  const [result, setResult] = useState<LinkResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const ask = (share: boolean) =>
    start(async () => {
      setCopied(false);
      setResult(await passwordLink(id, share));
    });
  const link =
    result && "path" in result ? window.location.origin + result.path : "";
  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap gap-2">
        {email && (
          <button
            type="button"
            className="primary"
            disabled={pending}
            onClick={() => ask(false)}
          >
            {pending
              ? "Working…"
              : waiting
                ? "Send the invitation again"
                : "Send password reset email"}
          </button>
        )}
        <button
          type="button"
          className="secondary"
          disabled={pending}
          onClick={() => ask(true)}
        >
          Get a link to share
        </button>
      </div>
      <div role="status" className="grid min-w-0 gap-3 empty:hidden">
        {result && "error" in result && (
          <p className="text-sm text-red-800">{result.error}</p>
        )}
        {result && "sentTo" in result && (
          <p className="rounded-xl bg-tint p-4 text-sm">
            Email sent to {result.sentTo}. The link works once and expires in{" "}
            {span(result.hours)}.
          </p>
        )}
        {link && result && "hours" in result && (
          <div className="grid min-w-0 gap-3 rounded-xl border p-4 text-sm">
            {"reason" in result && result.reason && (
              <p role="alert" className="font-semibold text-red-800">
                {result.reason}
              </p>
            )}
            <p>
              Give this link only to the employee. It works once and expires in{" "}
              {span(result.hours)}. It is shown only now.
            </p>
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
              <input
                readOnly
                aria-label="Password link"
                value={link}
                onFocus={(e) => e.target.select()}
                className="min-h-11 min-w-0 flex-1 rounded-lg border bg-muted px-3"
              />
              <button
                type="button"
                className="secondary"
                onClick={async () => {
                  await navigator.clipboard.writeText(link).then(
                    () => setCopied(true),
                    () => setCopied(false),
                  );
                }}
              >
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
