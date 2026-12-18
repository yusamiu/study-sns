import { ShieldCheck } from "lucide-react";

/** 管理者であることを控えめに示す小さなバッジ。 */
export default function AdminBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[var(--color-border)] bg-[var(--color-primary-light)] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[var(--color-primary)]">
      <ShieldCheck size={11} aria-hidden="true" />
      管理者
    </span>
  );
}
