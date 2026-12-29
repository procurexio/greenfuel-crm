import Link from "next/link";
import { AuthFrame } from "@/features/auth/components/frame";
import { ChooseForm } from "@/features/passwords/forms";
import { linkOwner } from "@/features/passwords/service";
import { Stepper } from "@/features/onboarding/view";
import { appOffered } from "@/features/releases/service";
export const metadata = {
  title: "Choose your password | GreenFuel CRM",
  referrer: "no-referrer" as const,
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const owner = await linkOwner(token);
  if (!owner || typeof token !== "string")
    return (
      <AuthFrame
        title="This link no longer works"
        intro="It has expired, was already used, or a newer one was sent."
      >
        <div className="mt-8 grid gap-3">
          <Link className="primary" href="/forgot-password">
            Get a new link
          </Link>
          <Link className="secondary" href="/login">
            Back to sign in
          </Link>
        </div>
      </AuthFrame>
    );
  const steps = owner.invited
    ? ["Password", ...((await appOffered()) ? ["Mobile app"] : []), "Sign in"]
    : null;
  return (
    <AuthFrame
      lead={steps && <Stepper steps={steps} at={0} />}
      title={
        owner.invited
          ? "Welcome, " + owner.displayName
          : "Choose a new password"
      }
      intro={
        owner.invited
          ? "Your account is ready. Create your password to get started."
          : "This also signs you out on every device."
      }
    >
      <ChooseForm
        token={token}
        loginKey={owner.loginKey}
        email={owner.email}
        invited={owner.invited}
      />
    </AuthFrame>
  );
}
