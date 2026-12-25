import { Card } from "@/components/ui/card";
import Link from "next/link";

export default function Home() {
  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <Card className="w-full max-w-lg gap-0 overflow-hidden rounded-3xl py-0 shadow-xl shadow-emerald-950/5">
        <div className="relative overflow-hidden bg-[#103c34] px-7 py-8 text-white sm:p-10">
          <svg
            aria-hidden="true"
            className="absolute -right-16 -top-20 w-80 text-emerald-300/25"
            viewBox="0 0 300 300"
            fill="none"
            stroke="currentColor"
          >
            {Array.from({ length: 16 }, (_, i) => (
              <ellipse
                key={i}
                cx="150"
                cy="150"
                rx={60 + i * 4}
                ry="117"
                transform={`rotate(${i * 6} 150 150)`}
              />
            ))}
          </svg>
          <div className="relative flex items-center gap-2 text-sm font-medium text-emerald-100">
            <span className="size-2 rounded-full bg-emerald-300" />
            Local development
          </div>
          <h1 className="relative mt-14 text-4xl font-semibold tracking-tight sm:text-5xl">
            GreenFuel CRM
          </h1>
        </div>
        <div className="p-7 sm:p-10">
          <h2 className="text-xl font-semibold">
            Application shell is running
          </h2>
          <p className="mt-2 leading-relaxed text-muted-foreground">
            Employee access requires the local database. Complaint workflows are
            not enabled.
          </p>
          <Link
            className="mt-5 inline-block font-semibold text-primary underline"
            href="/login"
          >
            Employee sign-in
          </Link>
        </div>
      </Card>
    </main>
  );
}
