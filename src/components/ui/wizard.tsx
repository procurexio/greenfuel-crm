"use client";
import {
  startTransition,
  useActionState,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { dateLabel } from "@/lib/time";
type Answer = { label: string; value: string };
type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const controls = (root: ParentNode) =>
  [...root.querySelectorAll<Control>("input,select,textarea")].filter(
    (c) => c.name && c.type !== "hidden" && !c.disabled,
  );
function answers(root: ParentNode): Answer[] {
  return controls(root).flatMap((c) => {
    if (c instanceof HTMLInputElement && ["radio", "checkbox"].includes(c.type))
      return c.checked && c.dataset.legend
        ? [{ label: c.dataset.legend, value: c.dataset.title ?? c.value }]
        : [];
    const value =
      c instanceof HTMLSelectElement
        ? (c.selectedOptions[0]?.value && c.selectedOptions[0].text) || ""
        : c.type === "date" && c.value
          ? dateLabel(c.value)
          : c.value.trim();
    const label = [...(c.labels?.[0]?.childNodes ?? [])]
      .filter((n) => n.nodeType === Node.TEXT_NODE)
      .map((n) => n.textContent)
      .join("")
      .replace(/\*/g, "")
      .trim();
    return value && label ? [{ label, value }] : [];
  });
}
// Asks one thing at a time. A single step is saved without the closing check. Every answer stays in one form, so nothing is saved until the last step.
export function Wizard({
  action,
  submit,
  steps,
  hidden,
  final,
}: {
  action: (data: FormData) => Promise<string>;
  submit: string;
  steps: { title: string; content: ReactNode }[];
  hidden?: Record<string, string | number>;
  // Extra content on the closing check, such as remarks.
  final?: ReactNode;
}) {
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [at, setAt] = useState(0);
  const [given, setGiven] = useState<Answer[]>([]);
  const [error, run, pending] = useActionState(
    async (_: string, data: FormData) => action(data),
    "",
  );
  const only = steps.length === 1;
  const last = only ? 0 : steps.length;
  const position = Math.min(at, last);
  const titles = [...steps.map((s) => s.title), "Check and save"];
  function valid(index: number) {
    const section = form.current?.querySelector(`[data-step="${index}"]`);
    const wrong = section && controls(section).find((c) => !c.checkValidity());
    wrong?.reportValidity();
    return !wrong;
  }
  function go(index: number) {
    if (index === last && form.current)
      setGiven(
        [...form.current.querySelectorAll("[data-step]")]
          .filter((s) => Number(s.getAttribute("data-step")) < last)
          .flatMap(answers),
      );
    setAt(index);
    requestAnimationFrame(() => heading.current?.focus());
  }
  return (
    <form
      ref={form}
      noValidate
      className="form grid min-w-0 gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending || !valid(position)) return;
        if (position < last) {
          go(position + 1);
          return;
        }
        const data = new FormData(event.currentTarget);
        startTransition(() => run(data));
      }}
    >
      {Object.entries(hidden ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {!only && (
        <div className="grid gap-3">
          <div className="flex gap-1.5" aria-hidden>
            {titles.map((t, i) => (
              <span
                key={t}
                className={
                  "h-1.5 flex-1 rounded-full " +
                  (i <= position ? "bg-primary" : "bg-border")
                }
              />
            ))}
          </div>
          <div>
            <p className="hint">
              Step {position + 1} of {titles.length}
            </p>
            <h4
              ref={heading}
              tabIndex={-1}
              className="text-xl font-semibold outline-none"
            >
              {titles[position]}
            </h4>
          </div>
        </div>
      )}
      {steps.map((s, i) => (
        <div
          key={s.title}
          data-step={i}
          hidden={i !== position}
          className={i === position ? "grid min-w-0 gap-5" : "hidden"}
        >
          {s.content}
        </div>
      ))}
      {!only && (
        <div
          data-step={last}
          hidden={position !== last}
          className={position === last ? "grid min-w-0 gap-5" : "hidden"}
        >
          <dl className="grid divide-y rounded-xl border px-4 text-sm">
            {given.map((a, i) => (
              <div key={a.label + i} className="grid gap-1 py-3 sm:grid-cols-3">
                <dt className="text-muted-foreground">{a.label}</dt>
                <dd className="font-medium whitespace-pre-wrap sm:col-span-2">
                  {a.value}
                </dd>
              </div>
            ))}
          </dl>
          {final}
        </div>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900"
        >
          {error}
        </p>
      )}
      <div className="actions">
        {position > 0 && (
          <button
            type="button"
            className="secondary"
            disabled={pending}
            onClick={() => go(position - 1)}
          >
            Back
          </button>
        )}
        <button className="primary sm:min-w-40" disabled={pending}>
          {pending ? "Saving…" : position === last ? submit : "Continue"}
        </button>
      </div>
    </form>
  );
}
