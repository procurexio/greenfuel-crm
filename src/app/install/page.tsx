import type { Metadata } from "next";
import { Logo } from "@/components/layout/logo";
import { installPage } from "@/features/releases/service";
import { dateLabel } from "@/lib/time";
export const metadata: Metadata = {
  title: "Install the app",
  robots: { index: false, follow: false },
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await searchParams;
  const found = await installPage(token);
  const card = "grid gap-3 rounded-2xl border bg-card p-5 sm:p-6";
  return (
    <main className="mx-auto grid w-full max-w-xl gap-5 px-4 py-8 wrap-anywhere">
      <Logo large />
      {!found ? (
        <section className={card}>
          <h1 className="text-xl font-semibold">This link no longer works</h1>
          <p>
            Installation links are personal and expire. Ask your administrator
            for a new one.
          </p>
        </section>
      ) : (
        <>
          <section className={card}>
            <h1 className="text-xl font-semibold">
              Hello {found.user.displayName}
            </h1>
            <p>
              Open this page on the phone you want to use. Sign in with login ID{" "}
              <strong>{found.user.loginKey}</strong> and the password you use on
              the web.
            </p>
          </section>
          <section className={card}>
            <h2 className="text-lg font-semibold">Android</h2>
            {found.android ? (
              <>
                <p className="hint">
                  Version {found.android.version} (build {found.android.build})
                </p>
                <a
                  className="primary justify-self-start"
                  href={
                    "/install/android?" +
                    new URLSearchParams({ token: String(token) })
                  }
                >
                  Download for Android
                </a>
                <ol className="grid list-decimal gap-1.5 pl-5">
                  <li>Open the downloaded file.</li>
                  <li>
                    If Android asks, allow your browser to install apps from
                    this source. You can switch it off again afterwards.
                  </li>
                  <li>Choose Install, then open GreenFuel CRM.</li>
                </ol>
                <p className="whitespace-pre-wrap">
                  <strong>What is new: </strong>
                  {found.android.notes}
                </p>
              </>
            ) : (
              <p>There is no Android version yet.</p>
            )}
          </section>
          <section className={card}>
            <h2 className="text-lg font-semibold">iPhone and iPad</h2>
            {found.ios?.url ? (
              <>
                <p className="hint">
                  Version {found.ios.version} (build {found.ios.build})
                </p>
                <a
                  className="primary justify-self-start"
                  href={found.ios.url}
                  rel="noreferrer noopener"
                >
                  Continue for iPhone
                </a>
                <p>
                  Apple allows installation only on iPhones that your
                  administrator has registered. If it does not start, ask for
                  yours to be added.
                </p>
              </>
            ) : (
              <p>There is no iPhone version yet.</p>
            )}
          </section>
          <p className="hint">
            This link is personal and works until{" "}
            {dateLabel(found.expiresAt.toISOString())}. Please do not forward
            it.
          </p>
        </>
      )}
    </main>
  );
}
