"use client";
import { useTransition } from "react";
import { startWork } from "@/app/actions";
export function Confirm() {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="primary"
      disabled={pending}
      onClick={() => start(() => startWork())}
    >
      {pending ? "Opening…" : "Start working"}
    </button>
  );
}
