import { Logo } from "@/components/layout/logo";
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
          <p className="mb-6">
            <Logo name="GreenFuel" />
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
