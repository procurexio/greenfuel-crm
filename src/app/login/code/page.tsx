import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { destination } from "@/features/auth/destination";
import { AuthFrame } from "@/features/auth/components/frame";
import { CodeForm } from "@/features/auth/components/code-form";
import { stepCookie } from "@/features/auth/server/config";
import { codeMinutes, waiting } from "@/features/auth/server/second-step";
export const metadata = { title: "Enter your code | GreenFuel CRM" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const step = await waiting((await cookies()).get(stepCookie)?.value);
  if (!step) redirect("/login");
  return (
    <AuthFrame
      title="Check your email"
      intro={
        <>
          We sent a code of 6 numbers to{" "}
          <strong className="text-foreground">{step.sentTo}</strong>. It works
          for {codeMinutes} minutes.
        </>
      }
    >
      <CodeForm next={destination((await searchParams).next)} />
    </AuthFrame>
  );
}
