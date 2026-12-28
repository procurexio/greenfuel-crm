import { Portal } from "./portal";
export const metadata = {
  title: "Register a complaint | GreenFuel CRM",
  referrer: "no-referrer" as const,
};
export default function Page() {
  return (
    <main className="min-h-dvh px-4 py-6 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <header className="mb-6">
          <p className="mb-6 flex items-center gap-2 text-lg font-semibold">
            <svg aria-hidden width="26" height="26" viewBox="0 0 36 36">
              <path
                fill="#166534"
                d="M2 29C-1 12 10 4 33 3C32 23 22 36 7 31L25 11Z"
              />
            </svg>
            GreenFuel
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">
            Register a complaint
          </h1>
          <p className="mt-2 text-muted-foreground">
            For GreenFuel dealers. It takes about two minutes.
          </p>
        </header>
        <Portal />
      </div>
    </main>
  );
}
