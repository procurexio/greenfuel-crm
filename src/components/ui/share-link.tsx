"use client";
import { useState } from "react";
// A personal link to pass on, with one tap to copy it.
export function ShareLink({ label, link }: { label: string; link: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
      <input
        readOnly
        aria-label={label}
        value={link}
        onFocus={(e) => e.target.select()}
        className="min-h-11 min-w-0 flex-1 rounded-lg border bg-muted px-3 text-sm"
      />
      <button
        type="button"
        className="secondary"
        onClick={() =>
          navigator.clipboard.writeText(link).then(
            () => setCopied(true),
            () => setCopied(false),
          )
        }
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
