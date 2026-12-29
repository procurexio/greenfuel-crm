import type { ReactNode } from "react";
import { BrandPanel } from "./brand-panel";
// Every page a person can see before signing in.
export function AuthFrame({
  title,
  intro,
  lead,
  children,
}: {
  // Above the title, such as the steps of a new employee.
  lead?: ReactNode;
  title: string;
  intro: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="grid min-h-dvh place-items-center p-3 sm:p-8">
      <div className="grid w-full max-w-[1072px] overflow-hidden rounded-3xl border bg-white shadow-[0_18px_65px_#123c2c12] md:grid-cols-2">
        <BrandPanel />
        <div className="grid place-items-center px-5 py-9 sm:px-10 md:min-h-[620px] lg:px-16">
          <section className="w-full max-w-sm min-w-0">
            {lead}
            <h1 className="text-[2rem] leading-tight font-semibold tracking-tight">
              {title}
            </h1>
            <div className="mt-2 text-muted-foreground">{intro}</div>
            {children}
          </section>
        </div>
      </div>
    </main>
  );
}
export const authField =
  "mt-2 block h-13 w-full rounded-xl border border-[#acbcb2] px-4 text-base font-normal placeholder:text-[#68776e] focus:outline-2 focus:outline-primary";
export const authButton =
  "mt-2 flex h-13 w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-primary text-base font-semibold text-white hover:bg-brand disabled:cursor-default disabled:opacity-70";
