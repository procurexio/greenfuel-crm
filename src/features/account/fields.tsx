"use client";
import { useState } from "react";
import { Choice } from "@/components/ui/choice";
import type { TextSize } from "./options";
export function TextSizeField({ initial }: { initial: TextSize }) {
  const [value, setValue] = useState<TextSize | "">(initial);
  return (
    <Choice
      name="text"
      legend="Text size"
      value={value}
      onChange={setValue}
      options={[
        { value: "standard", title: "Standard" },
        { value: "large", title: "Large", help: "Easier to read on a phone." },
        { value: "largest", title: "Largest" },
      ]}
    />
  );
}
export function PasswordFields({ login }: { login: string }) {
  const [visible, setVisible] = useState(false);
  const type = visible ? "text" : "password";
  return (
    <>
      <input
        type="text"
        name="username"
        autoComplete="username"
        value={login}
        readOnly
        hidden
      />
      <div className="grid min-w-0 gap-4 sm:max-w-sm">
        <label>
          Current password
          <input
            name="current"
            type={type}
            autoComplete="current-password"
            maxLength={256}
            required
          />
        </label>
        <label>
          New password
          <input
            name="password"
            type={type}
            autoComplete="new-password"
            minLength={15}
            maxLength={256}
            required
          />
          <span className="hint">
            At least 15 characters. A few unrelated words are easy to remember.
          </span>
        </label>
        <label>
          Repeat new password
          <input
            name="repeat"
            type={type}
            autoComplete="new-password"
            minLength={15}
            maxLength={256}
            required
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={visible}
            onChange={() => setVisible(!visible)}
          />
          Show passwords
        </label>
      </div>
    </>
  );
}
