import { destination } from "@/features/auth/destination";
import { hasAccountAccess } from "@/features/auth/server/policy";
import { redirect } from "next/navigation";
import { viewer } from "@/features/auth/server/viewer";
import { LoginForm } from "@/features/auth/components/login-form";
import { AuthFrame } from "@/features/auth/components/frame";
import { Stepper } from "@/features/onboarding/view";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; saved?: string }>;
}) {
  const { next: wanted, saved } = await searchParams;
  const next = destination(wanted);
  const user = await viewer();
  if (hasAccountAccess(user ?? null)) redirect(next);
  return (
    <AuthFrame
      lead={
        saved === "new" && <Stepper steps={["Password", "Sign in"]} at={1} />
      }
      title="Sign in"
      intro="Use your GreenFuel employee account."
    >
      {(saved === "1" || saved === "new") && (
        <p
          role="status"
          className="mt-6 rounded-xl bg-tint p-4 text-sm text-brand"
        >
          Your password is saved. Sign in with it now.
        </p>
      )}
      <LoginForm next={next} unavailable={user === undefined} />
    </AuthFrame>
  );
}
