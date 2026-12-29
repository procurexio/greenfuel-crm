"use client";
import { startTransition, useActionState, useState } from "react";
import { requestLink } from "@/app/forgot-password/actions";
import { savePassword } from "@/app/set-password/actions";
import { authButton, authField } from "../auth/components/frame";
export function ForgotForm() {
  const [sent, action, pending] = useActionState(requestLink, false);
  if (sent)
    return (
      <div
        role="status"
        className="mt-8 grid gap-2 rounded-xl bg-tint p-4 text-sm text-brand"
      >
        <p className="font-semibold">Check your email</p>
        <p>
          If this account has an email address, a link is on its way. It works
          for 1 hour.
        </p>
        <p>
          Nothing after a few minutes? Look in spam, or ask your Plant Admin for
          a link.
        </p>
      </div>
    );
  return (
    <form action={action} className="mt-8 grid gap-5 text-sm font-semibold">
      <label>
        Login ID or email
        <input
          required
          name="loginKey"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={254}
          className={authField}
        />
      </label>
      <button disabled={pending} className={authButton}>
        {pending ? "Sending…" : "Send link"}
      </button>
    </form>
  );
}
export function ChooseForm({
  token,
  loginKey,
  email,
  invited,
}: {
  invited: boolean;
  token: string;
  loginKey: string;
  email: string | null;
}) {
  const [visible, setVisible] = useState(false);
  const [error, run, pending] = useActionState(
    (_: string, data: FormData) => savePassword(data),
    "",
  );
  const type = visible ? "text" : "password";
  return (
    <form
      className="mt-8 grid gap-5 text-sm font-semibold"
      // Keep what was typed when something needs correcting.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (!pending) startTransition(() => run(data));
      }}
    >
      <input type="hidden" name="token" value={token} />
      <input
        type="text"
        name="username"
        autoComplete="username"
        value={loginKey}
        readOnly
        hidden
      />
      <p className="rounded-xl bg-muted p-4 font-normal">
        You sign in with <strong className="font-semibold">{loginKey}</strong>
        {email && email !== loginKey && (
          <>
            {" "}
            or <strong className="font-semibold">{email}</strong>
          </>
        )}
        .
      </p>
      <label>
        New password
        <input
          required
          name="password"
          type={type}
          autoComplete="new-password"
          minLength={15}
          maxLength={256}
          className={authField}
        />
        <span className="hint mt-1.5 block">
          At least 15 characters. A few unrelated words are easy to remember.
        </span>
      </label>
      <label>
        Repeat password
        <input
          required
          name="repeat"
          type={type}
          autoComplete="new-password"
          minLength={15}
          maxLength={256}
          className={authField}
        />
      </label>
      <label className="flex items-center gap-3 font-normal">
        <input
          type="checkbox"
          className="size-5 accent-primary"
          checked={visible}
          onChange={() => setVisible(!visible)}
        />
        Show passwords
      </label>
      {error && (
        <p role="alert" className="font-normal text-red-800">
          {error}
        </p>
      )}
      <button disabled={pending} className={authButton}>
        {pending ? "Saving…" : invited ? "Save and continue" : "Save password"}
      </button>
    </form>
  );
}
