import { cookies } from "next/headers";
import { runtimeDatabase } from "@/config/environment";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { cookieName } from "@/features/auth/server/config";
import { currentEmployee } from "@/features/auth/server/service";
import { signIn, signOut } from "./actions";

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string; unavailable?: string }>;
}) {
  const query = await searchParams;
  const configured = Boolean(runtimeDatabase(process.env));
  const jar = await cookies();
  const user = configured
    ? await currentEmployee(jar.get(cookieName)?.value).catch(() => undefined)
    : null;
  const unavailable = !configured || user === undefined || query.unavailable;
  const button =
    "rounded-lg bg-primary px-5 py-3 font-semibold text-primary-foreground";
  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <Card className="w-full max-w-md p-8">
        <Link href="/" className="text-sm font-semibold text-primary">
          GreenFuel CRM
        </Link>
        <h1 className="text-3xl font-semibold">
          {user ? "Employee account" : "Employee sign-in"}
        </h1>
        {unavailable && (
          <p role="status">
            Sign-in is unavailable. Contact the application administrator.
          </p>
        )}
        {user ? (
          <form action={signOut} className="grid gap-5">
            <p>Signed in as {user.displayName}</p>
            <button className={button}>Sign out</button>
          </form>
        ) : (
          !unavailable && (
            <form action={signIn} className="grid gap-5">
              {query.denied && (
                <p role="alert">
                  Sign-in failed. Check your details or try again later.
                </p>
              )}
              <label className="grid gap-2">
                Employee login
                <input
                  required
                  name="loginKey"
                  autoComplete="username"
                  maxLength={128}
                  className="rounded-lg border p-3"
                />
              </label>
              <label className="grid gap-2">
                Password
                <input
                  required
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  maxLength={256}
                  className="rounded-lg border p-3"
                />
              </label>
              <button className={button}>Sign in</button>
            </form>
          )
        )}
      </Card>
    </main>
  );
}
