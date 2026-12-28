"use client";
import { useActionState, useState } from "react";
import { signIn } from "@/app/login/actions";
const field =
  "mt-2 block h-13 w-full rounded-xl border border-[#acbcb2] px-4 text-base font-normal placeholder:text-[#68776e] focus:outline-2 focus:outline-primary";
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
    <section className="w-full min-w-0 max-w-sm">
      <h1 className="text-[2rem] font-semibold tracking-tight">Sign in</h1>
      <p className="mt-2 text-muted-foreground">
        Use your GreenFuel employee account.
      </p>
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
            className={field}
          />
        </label>
        <div>
          <label htmlFor="password">Password</label>
          <div className="relative">
            <input
              id="password"
              required
              name="password"
              autoComplete="current-password"
              type={visible ? "text" : "password"}
              maxLength={256}
              placeholder="Enter your password"
              className={field + " pr-14"}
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
        <button
          disabled={unavailable || pending}
          className="mt-2 flex h-13 cursor-pointer items-center justify-center gap-3 rounded-xl bg-primary text-base text-white hover:bg-[#123c2c] disabled:cursor-default disabled:opacity-70"
        >
          {pending ? "Signing in…" : "Sign in"}
          <span aria-hidden="true">→</span>
        </button>
      </form>
      <p className="mt-8 border-t pt-6 text-center text-sm leading-6 text-muted-foreground">
        Need help signing in?{" "}
        <span className="inline-block">Contact your administrator.</span>
      </p>
    </section>
  );
}
