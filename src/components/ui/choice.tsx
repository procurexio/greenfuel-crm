"use client";
export function Choice<T extends string>({
  name,
  legend,
  value,
  onChange,
  options,
}: {
  name: string;
  legend: string;
  value: T | "";
  onChange: (value: T) => void;
  options: { value: T; title: string; help?: string }[];
}) {
  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="mb-2 text-base font-semibold">{legend}</legend>
      <div
        className={
          "grid gap-2 " + (options.length === 2 ? "sm:grid-cols-2" : "")
        }
      >
        {options.map((o) => (
          <label key={o.value} className="choice">
            <input
              type="radio"
              required
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              data-title={o.title}
              data-legend={legend}
            />
            <span className="grid gap-0.5">
              <span className="font-semibold">{o.title}</span>
              {o.help && <span className="hint">{o.help}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
