"use client";
import { useState, type ReactNode } from "react";
// One form at a time. The first option opens by default when it is the normal path.
// Pass `ask` for real decisions, so nobody confirms a choice they did not make.
export function ActionPicker({
  label = "What do you want to record?",
  options,
  ask = false,
}: {
  label?: string;
  ask?: boolean;
  options: { key: string; title: string; help?: string; content: ReactNode }[];
}) {
  const [picked, pick] = useState(
    ask && options.length > 1 ? "" : options[0]?.key,
  );
  const current = options.find((o) => o.key === picked);
  if (!options.length) return null;
  if (options.length === 1) return options[0].content;
  return (
    <div className="grid min-w-0 gap-5">
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-semibold">{label}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((o) => (
            <label key={o.key} className="choice">
              <input
                type="radio"
                name={"option-" + options[0].key}
                checked={o.key === current?.key}
                onChange={() => pick(o.key)}
              />
              <span className="grid gap-0.5">
                <span className="font-semibold">{o.title}</span>
                {o.help && <span className="hint">{o.help}</span>}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {current && <div key={current.key}>{current.content}</div>}
    </div>
  );
}
