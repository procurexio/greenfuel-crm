import { destination } from "@/features/auth/destination";
import { hasAccountAccess } from "@/features/auth/server/policy";
import { redirect } from "next/navigation";
import { viewer } from "@/features/auth/server/viewer";
import { LoginForm } from "@/features/auth/components/login-form";
import { BrandPanel } from "@/features/auth/components/brand-panel";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = destination((await searchParams).next);
  const user = await viewer();
  if (hasAccountAccess(user ?? null)) redirect(next);
  return (
    <main className="grid min-h-dvh place-items-center p-3 sm:p-8">
      <div className="grid w-full max-w-[1072px] overflow-hidden rounded-3xl border bg-white shadow-[0_18px_65px_#123c2c12] md:grid-cols-2">
        <BrandPanel />
        <div className="grid place-items-center px-5 py-9 sm:px-10 md:min-h-[620px] lg:px-16">
          <LoginForm next={next} unavailable={user === undefined} />
        </div>
      </div>
    </main>
  );
}
