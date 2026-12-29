import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { AuthFrame } from "@/features/auth/components/frame";
import { Stepper } from "@/features/onboarding/view";
import { installPage } from "@/features/releases/service";
import { dateLabel } from "@/lib/time";
import { PhoneCode } from "./code";
export const metadata: Metadata = {
  title: "Get the app | GreenFuel CRM",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
function Phone({
  name,
  version,
  children,
  open,
}: {
  name: string;
  version?: string;
  children: ReactNode;
  open: boolean;
}) {
  return (
    <details
      open={open}
      name="phone"
      className="group rounded-2xl border bg-card"
    >
      <summary className="flex min-h-14 list-none items-center gap-3 rounded-2xl px-4 font-semibold hover:bg-muted [&::-webkit-details-marker]:hidden">
        <span className="flex-1">{name}</span>
        <span className="text-sm font-normal text-muted-foreground">
          {version ? "Version " + version : "Not available yet"}
        </span>
        <svg
          aria-hidden
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="shrink-0 transition-transform group-open:rotate-180"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </summary>
      <div className="grid gap-4 px-4 pt-1 pb-5 text-sm">{children}</div>
    </details>
  );
}
function List({ items }: { items: string[] }) {
  return (
    <ol className="grid gap-2.5">
      {items.map((t, i) => (
        <li key={t} className="flex gap-3">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-tint text-xs font-semibold text-primary">
            {i + 1}
          </span>
          <span className="pt-0.5">{t}</span>
        </li>
      ))}
    </ol>
  );
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token, step } = await searchParams;
  const found = await installPage(token);
  if (!found)
    return (
      <AuthFrame
        title="This link no longer works"
        intro="Installation links are personal and expire. Ask your administrator for a new one."
      >
        <div className="mt-8 grid">
          <Link className="secondary" href="/login">
            Sign in on the web
          </Link>
        </div>
      </AuthFrame>
    );
  const { android, ios, user } = found;
  const agent = (await headers()).get("user-agent") ?? "";
  const device = /android/i.test(agent)
    ? "android"
    : /iphone|ipad|ipod/i.test(agent)
      ? "ios"
      : null;
  const first = step === "app";
  return (
    <AuthFrame
      lead={
        first && (
          <Stepper steps={["Password", "Mobile app", "Sign in"]} at={1} />
        )
      }
      title={first ? "Your password is saved" : "Get the app"}
      intro={
        device
          ? "Hello " +
            user.displayName +
            ". Install GreenFuel CRM on this phone in three steps."
          : "Hello " +
            user.displayName +
            ". Scan this code with your phone to install GreenFuel CRM there."
      }
    >
      <div className="mt-7 grid gap-3">
        {!device && <PhoneCode />}
        <Phone
          name="Android"
          version={android?.version}
          open={device ? device === "android" : false}
        >
          {android ? (
            <>
              <a
                className="primary"
                href={
                  "/install/android?" +
                  new URLSearchParams({ token: String(token) })
                }
              >
                Download for Android
              </a>
              <List
                items={[
                  "Open the downloaded file.",
                  "If Android asks, allow your browser to install apps from this source. You can switch it off again afterwards.",
                  "Tap Install, then open GreenFuel CRM.",
                ]}
              />
              <p className="whitespace-pre-wrap text-muted-foreground">
                What is new: {android.notes}
              </p>
            </>
          ) : (
            <p>
              There is no Android version yet. Use the web on your phone until
              then.
            </p>
          )}
        </Phone>
        <Phone
          name="iPhone and iPad"
          version={ios?.version}
          open={device === "ios"}
        >
          {ios?.url ? (
            <>
              <a className="primary" href={ios.url} rel="noreferrer noopener">
                Continue for iPhone
              </a>
              <p className="text-muted-foreground">
                Apple allows this only on iPhones that your administrator has
                registered. If it does not start, ask for yours to be added.
              </p>
            </>
          ) : (
            <p>
              There is no iPhone version yet. Use the web on your phone until
              then.
            </p>
          )}
        </Phone>
        <p className="rounded-xl bg-muted p-4 text-sm">
          In the app, sign in with{" "}
          <strong className="font-semibold">{user.loginKey}</strong> and{" "}
          {first ? "your new password" : "the same password as on the web"}.
        </p>
        <Link className="secondary" href="/login">
          {first ? "Continue on the web" : "Sign in on the web"}
        </Link>
        <p className="hint text-center">
          This link is yours alone. It works until{" "}
          {dateLabel(found.expiresAt.toISOString())}.
        </p>
      </div>
    </AuthFrame>
  );
}
