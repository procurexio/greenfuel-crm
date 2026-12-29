"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
// A form somebody is filling in is never replaced below their hands.
const busy = () =>
  !!document.querySelector("dialog[open]") ||
  [
    ...document.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >("main :is(input:not([type=hidden]),textarea,select)"),
  ].some((f) => {
    if (f === document.activeElement) return true;
    if (f instanceof HTMLSelectElement)
      return [...f.options].some(
        (o, i) =>
          o.selected !==
          ([...f.options].some((x) => x.defaultSelected)
            ? o.defaultSelected
            : i === 0),
      );
    return f.type === "checkbox" || f.type === "radio"
      ? (f as HTMLInputElement).checked !==
          (f as HTMLInputElement).defaultChecked
      : f.value !== f.defaultValue;
  });
// Coming back to a page that was left open shows the current state, as in the mobile app.
export function Fresh() {
  const router = useRouter();
  useEffect(() => {
    let left = 0;
    const change = () => {
      if (document.visibilityState === "hidden") left = Date.now();
      else if (left && Date.now() - left > 15_000 && !busy()) router.refresh();
    };
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, [router]);
  return null;
}
