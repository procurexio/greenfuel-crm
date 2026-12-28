"use client";
import Link from "next/link";
import { useActionState } from "react";
import { confirm, sendAgain } from "@/app/login/actions";
import { authButton, authField } from "./frame";
export function CodeForm({ next }: { next: string }) {
  const [problem, check, checking] = useActionState(confirm, "");
  const [answer, again, sending] = useActionState(sendAgain, "");
  return (
    <>
      <form
        action={check}
        aria-busy={checking}
        className="mt-8 grid min-w-0 gap-5 text-sm font-semibold"
      >
        <input name="next" type="hidden" value={next} />
        <label>
          Code from the email
          <input
            required
            autoFocus
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,9}"
            title="6 numbers"
            maxLength={9}
            className={
              authField + " text-center font-semibold tracking-[0.4em]"
            }
          />
        </label>
        {problem && (
          <p role="alert" className="font-normal text-red-800">
            {problem}
          </p>
        )}
        <button disabled={checking} className={authButton}>
          {checking ? "Checking…" : "Sign in"}
        </button>
      </form>
      <form
        action={again}
        className="mt-6 grid gap-3 border-t pt-6 text-center text-sm"
      >
        <p className="text-muted-foreground">
          Nothing there? Look in the spam folder first.
        </p>
        {answer && <p role="status">{answer}</p>}
        <button
          disabled={sending}
          className="min-h-11 cursor-pointer font-semibold text-primary hover:underline"
        >
          {sending ? "Sending…" : "Send a new code"}
        </button>
        <Link
          href="/login"
          className="flex min-h-11 items-center justify-center font-semibold text-primary hover:underline"
        >
          Back to sign in
        </Link>
      </form>
    </>
  );
}
