"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveNote } from "@/app/cases/actions";
import { noteLength } from "./schemas";
export function NoteForm({ id }: { id: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="form grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!body.trim() || pending) return;
        start(async () => {
          const problem = await saveNote(id, body);
          setError(problem);
          if (problem) return;
          setBody("");
          router.refresh();
        });
      }}
    >
      <label>
        New note
        <textarea
          rows={2}
          value={body}
          maxLength={noteLength}
          onChange={(e) => setBody(e.target.value)}
          required
        />
        <span className="hint">
          Everyone working on this case is told. Notes cannot be changed later.
        </span>
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}
      <button className="secondary justify-self-start" disabled={pending}>
        {pending ? "Saving…" : "Add note"}
      </button>
    </form>
  );
}
