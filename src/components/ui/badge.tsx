import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
const tones = {
  neutral: "bg-muted text-foreground",
  good: "bg-green-100 text-green-900",
  warn: "bg-amber-100 text-amber-950",
  bad: "bg-red-100 text-red-900",
  brand: "bg-tint text-primary",
};
export type Tone = keyof typeof tones;
export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-1 text-xs font-semibold",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
