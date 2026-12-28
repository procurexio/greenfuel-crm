"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { signIn } from "@/app/login/actions";
import { authButton, authField } from "./frame";
export function LoginForm({
  unavailable,
  next,
}: {
  unavailable: boolean;
  next?: string;
}) {
  const [message, action, pending] = useActionState(signIn, "");
  const [visible, setVisible] = useState(false);
  return (
    <>
      <form
        action={action}
        aria-busy={pending}
        className="mt-8 grid min-w-0 gap-5 text-sm font-semibold"
      >
        <input name="next" type="hidden" value={next ?? "/"} />
        <label>
          Login ID or email
          <input
            required
            name="loginKey"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            placeholder="Enter your login ID or email"
            className={authField}
          />
        </label>
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="password">Password</label>
            <Link
              href="/forgot-password"
              className="text-primary hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="password"
              required
              name="password"
              autoComplete="current-password"
              type={visible ? "text" : "password"}
              maxLength={256}
              placeholder="Enter your password"
              className={authField + " pr-14"}
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible(!visible)}
              className="absolute inset-y-0 right-0 grid w-13 cursor-pointer place-items-center rounded-xl text-muted-foreground hover:text-primary"
            >
              <svg
                aria-hidden="true"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
              >
                <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
                <circle cx="12" cy="12" r="3" />
                {visible && <path d="M3 3L21 21" />}
              </svg>
            </button>
          </div>
        </div>
        {(unavailable || message) && (
          <p role="alert" className="font-normal text-red-800">
            {unavailable
              ? "Sign-in is unavailable. Contact your administrator."
              : message}
          </p>
        )}
        <button disabled={unavailable || pending} className={authButton}>
          {pending ? "Signing in…" : "Sign in"}
          <span aria-hidden="true">→</span>
        </button>
      </form>
      <p className="mt-8 border-t pt-6 text-center text-sm leading-6 text-muted-foreground">
        New here?{" "}
        <span className="inline-block">
          Open the invitation link you received.
        </span>
      </p>
    </>
  );
}
