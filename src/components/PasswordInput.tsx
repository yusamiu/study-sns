"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

type PasswordInputProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  hint?: string;
  minLength?: number;
};

export default function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  hint,
  minLength,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const hintId = hint ? `${id}-hint` : undefined;

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-[#3a3a3a]">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          required
          minLength={minLength}
          aria-describedby={hintId}
          placeholder="パスワードを入力"
          className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-primary-light)] py-3 pl-3 pr-12 text-sm outline-none focus:border-[var(--color-primary)]"
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "パスワードを非表示にする" : "パスワードを表示する"}
          aria-pressed={visible}
          className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-[var(--color-text-secondary)]"
        >
          {visible ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
        </button>
      </div>
      {hint && (
        <p id={hintId} className="mt-1 text-xs text-[var(--color-text-secondary)]">
          {hint}
        </p>
      )}
    </div>
  );
}
