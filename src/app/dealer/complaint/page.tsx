import { Portal } from "./portal";
export const metadata = {
  title: "Register a complaint | GreenFuel CRM",
  referrer: "no-referrer" as const,
};
export default function Page() {
  return (
    <main className="min-h-dvh bg-muted px-4 py-8 sm:py-14">
      <div className="mx-auto max-w-2xl">
        <header className="mb-6">
          <p className="mb-4 font-bold tracking-wide text-primary">
            GreenFuel CRM
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">
            Register a complaint
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Dealer service desk · Fields marked * are required.
          </p>
        </header>
        <Portal />
      </div>
    </main>
  );
}
