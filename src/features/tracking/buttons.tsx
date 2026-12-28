"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { sendTrackingLink } from "@/app/cases/actions";
export function TrackingButtons({
  id,
  path,
  ratePath,
  canSend,
}: {
  id: string;
  path: string;
  ratePath: string | null;
  canSend: boolean;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [shown, setShown] = useState("");
  const [pending, start] = useTransition();
  async function copy(value: string) {
    const link = location.origin + value;
    try {
      await navigator.clipboard.writeText(link);
      setText("Link copied.");
    } catch {
      // No clipboard without HTTPS. Show the link so it can be selected.
      setShown(link);
    }
  }
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="secondary" onClick={() => copy(path)}>
          Copy tracking link
        </button>
        {ratePath && (
          <button
            type="button"
            className="secondary"
            onClick={() => copy(ratePath)}
          >
            Copy rating link
          </button>
        )}
        <a className="secondary" href={path} target="_blank" rel="noreferrer">
          See what the customer sees
        </a>
        {canSend && (
          <button
            type="button"
            className="secondary"
            disabled={pending}
            onClick={() =>
              start(async () => {
                setText(
                  (await sendTrackingLink(id)) || "Done. See the list below.",
                );
                router.refresh();
              })
            }
          >
            {pending ? "Sending…" : "Email the link now"}
          </button>
        )}
      </div>
      {shown && <p className="hint break-all select-all">{shown}</p>}
      {text && (
        <p role="status" className="text-sm">
          {text}
        </p>
      )}
    </div>
  );
}
