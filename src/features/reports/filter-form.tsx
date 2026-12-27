"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
export function FilterForm({
  path,
  children,
}: {
  path: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <form
      action={path}
      aria-busy={pending}
      className="grid min-w-0 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3"
      onSubmit={(event) => {
        event.preventDefault();
        const params = new URLSearchParams();
        new FormData(event.currentTarget).forEach((v, k) => {
          if (typeof v === "string" && v) params.set(k, v);
        });
        start(() => router.push(path + "?" + params));
      }}
    >
      {children}
      {pending && (
        <p className="self-center text-primary" role="status">
          Updating results…
        </p>
      )}
    </form>
  );
}
