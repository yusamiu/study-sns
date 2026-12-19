"use client";

/**
 * iOS風トグルスイッチ。行全体をタップ領域にする場合は、
 * 呼び出し側でこのコンポーネントを button や label の中に入れる。
 */
export default function ToggleSwitch({
  checked,
  disabled = false,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(event) => {
        // 行全体のタップでも切り替わる画面で二重に切り替わらないようにする
        event.stopPropagation();
        onChange(!checked);
      }}
      className={`relative h-8 w-[52px] shrink-0 rounded-full transition-colors disabled:opacity-50 ${
        checked ? "bg-[var(--color-primary)]" : "bg-[#cbd5e1]"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute top-0.5 h-7 w-7 rounded-full bg-white shadow transition-all ${
          checked ? "left-[22px]" : "left-0.5"
        }`}
      />
    </button>
  );
}
