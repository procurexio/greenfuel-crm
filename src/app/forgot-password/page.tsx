import Link from "next/link";
import { connection } from "next/server";
import { AuthFrame } from "@/features/auth/components/frame";
import { ForgotForm } from "@/features/passwords/forms";
import { mailReady } from "@/features/passwords/service";
export const metadata = { title: "Forgot password | GreenFuel CRM" };
export default async function Page() {
  await connection();
  return (
    <AuthFrame
      title="Forgot your password?"
      intro={
        mailReady()
          ? "Enter your login ID or email. We send you a link to choose a new one."
          : "Ask your Plant Admin or IT for a link to choose a new one."
      }
    >
      {mailReady() && <ForgotForm />}
      <p className="mt-8 border-t pt-6 text-center text-sm">
        <Link
          href="/login"
          className="font-semibold text-primary hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </AuthFrame>
  );
}
