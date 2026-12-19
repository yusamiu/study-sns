"use client";

import { useState } from "react";
import { X } from "lucide-react";

const REASONS = [
  { value: "harassment", label: "嫌がらせ・いじめ" },
  { value: "inappropriate", label: "不適切な内容" },
  { value: "spam", label: "スパム・宣伝" },
  { value: "other", label: "その他" },
] as const;

export default function ReportDialog({
  reportedUserId,
  questionId,
  targetLabel,
  onClose,
}: {
  reportedUserId: string;
  questionId?: string;
  targetLabel: string;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<(typeof REASONS)[number]["value"]>("harassment");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function submitReport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportedUserId, questionId, reason, details }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "通報を送信できませんでした");
        return;
      }
      setSent(true);
    } catch {
      setError("通信に失敗しました。もう一度お試しください");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[300] flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-dialog-title"
        className="w-full max-w-[480px] rounded-t-2xl bg-white p-4 sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="mb-4 flex items-center justify-between">
          <h2 id="report-dialog-title" className="font-bold">{targetLabel}を通報</h2>
          <button type="button" aria-label="通報画面を閉じる" onClick={onClose} className="rounded-full p-1">
            <X size={22} />
          </button>
        </header>

        {sent ? (
          <div className="space-y-4 pb-2">
            <p className="text-sm text-[#3a3a3a]">通報を受け付けました。管理者が内容を確認します。</p>
            <button type="button" onClick={onClose} className="w-full rounded-lg bg-[var(--color-primary)] py-2.5 text-sm font-semibold text-white">閉じる</button>
          </div>
        ) : (
          <form onSubmit={submitReport} className="space-y-4">
            <div>
              <label htmlFor="report-reason" className="text-sm font-semibold">通報理由</label>
              <select id="report-reason" value={reason} onChange={(event) => setReason(event.target.value as typeof reason)} className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-white px-3 py-2 text-sm">
                {REASONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="report-details" className="text-sm font-semibold">補足 <span className="font-normal text-[var(--color-text-secondary)]">（任意）</span></label>
              <textarea id="report-details" value={details} onChange={(event) => setDetails(event.target.value)} maxLength={500} rows={4} placeholder="状況を具体的に説明してください" className="mt-1 w-full rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm" />
              <p className="text-right text-xs text-[var(--color-text-secondary)]">{details.length}/500</p>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)]">通報内容は管理者のみ確認できます。緊急の危険がある場合は、信頼できる大人にも相談してください。</p>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <button type="submit" disabled={sending} className="w-full rounded-lg bg-red-600 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{sending ? "送信中..." : "通報を送信"}</button>
          </form>
        )}
      </section>
    </div>
  );
}
