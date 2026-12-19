"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, RefreshCw, ShieldCheck } from "lucide-react";
import { useRequireAuth } from "@/hooks/useRequireAuth";

type AdminData = {
  userCount: number;
  questionCount: number;
  recentLogins: { id: string; name: string; email: string; loggedInAt: string }[];
  recentUsers: { id: string; name: string; email: string; createdAt: string }[];
};

type AdminReport = {
  id: string;
  reporterName: string;
  reportedUserName: string;
  questionId: string | null;
  questionTitle: string | null;
  reason: "harassment" | "inappropriate" | "spam" | "other";
  details: string | null;
  status: "pending" | "reviewed";
  createdAt: string;
};

const REPORT_REASON_LABELS: Record<AdminReport["reason"], string> = {
  harassment: "嫌がらせ・いじめ",
  inappropriate: "不適切な内容",
  spam: "スパム・宣伝",
  other: "その他",
};

function formatDate(value: string) {
  return new Date(value).toLocaleString("ja-JP", { dateStyle: "medium", timeStyle: "short" });
}

export default function AdminPage() {
  const { checking } = useRequireAuth();
  const [data, setData] = useState<AdminData | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<AdminReport[]>([]);

  async function loadData() {
    setLoading(true);
    const [response, reportResponse] = await Promise.all([
      fetch("/api/admin/overview"),
      fetch("/api/admin/reports"),
    ]);
    const result = await response.json();
    if (!response.ok) {
      setMessage(result.error ?? "情報を読み込めませんでした");
      setData(null);
    } else {
      setMessage("");
      setData(result);
      if (reportResponse.ok) {
        const reportRows = await reportResponse.json();
        setReports(Array.isArray(reportRows) ? reportRows : []);
      }
    }
    setLoading(false);
  }

  async function updateReportStatus(reportId: string, status: AdminReport["status"]) {
    const response = await fetch(`/api/admin/reports/${reportId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (response.ok) await loadData();
  }

  useEffect(() => { void loadData(); }, []);

  if (checking || loading) return <p className="mt-10 text-center text-sm text-[var(--color-text-secondary)]">読み込み中...</p>;

  return (
    <main className="mx-auto min-h-screen max-w-[600px] bg-white pb-20">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-[var(--color-border)] bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <Link href="/settings" aria-label="設定に戻る"><ChevronLeft size={24} /></Link>
          <h1 className="text-lg font-bold">管理者ページ</h1>
        </div>
        <button onClick={loadData} className="flex items-center gap-1 text-sm text-[var(--color-primary)]"><RefreshCw size={16} />更新</button>
      </header>

      {message ? (
        <div className="px-4 py-10 text-center">
          <ShieldCheck size={32} className="mx-auto mb-3 text-[var(--color-text-secondary)]" />
          <p className="text-sm text-[#3a3a3a]">{message}</p>
        </div>
      ) : data && (
        <div className="space-y-5 p-4">
          <p className="text-xs text-[var(--color-text-secondary)]">成功したログイン日時を記録しています。IPアドレスやパスワードは記録していません。</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[var(--color-primary-light)] p-4"><p className="text-xs text-[var(--color-text-secondary)]">登録ユーザー</p><p className="mt-1 text-2xl font-bold">{data.userCount}</p></div>
            <div className="rounded-xl bg-[var(--color-primary-light)] p-4"><p className="text-xs text-[var(--color-text-secondary)]">質問投稿</p><p className="mt-1 text-2xl font-bold">{data.questionCount}</p></div>
          </div>

          <section>
            <h2 className="mb-2 text-base font-bold">最近のログイン（最大100件）</h2>
            {data.recentLogins.length === 0 ? <p className="rounded-lg border p-4 text-sm text-[var(--color-text-secondary)]">まだログイン履歴はありません。これからのログインが記録されます。</p> : (
              <div className="divide-y rounded-lg border border-[var(--color-border)]">
                {data.recentLogins.map((entry) => <div key={entry.id} className="flex flex-col gap-0.5 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"><span className="text-sm font-semibold">{entry.name} <span className="font-normal text-[var(--color-text-secondary)]">{entry.email}</span></span><time className="text-xs text-[var(--color-text-secondary)]">{formatDate(entry.loggedInAt)}</time></div>)}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold">通報（最新100件）</h2>
            {reports.length === 0 ? <p className="rounded-lg border p-4 text-sm text-[var(--color-text-secondary)]">通報はありません。</p> : (
              <div className="space-y-3">
                {reports.map((report) => (
                  <article key={report.id} className="rounded-lg border border-[var(--color-border)] p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{REPORT_REASON_LABELS[report.reason]}</p>
                        <p className="mt-1 text-xs text-[#3a3a3a]">{report.reporterName} さんから {report.reportedUserName} さんへの通報</p>
                        {report.questionId && <p className="mt-1 break-words text-xs text-[#3a3a3a]">対象投稿: {report.questionTitle ?? "削除済みの投稿"}</p>}
                        {report.details && <p className="mt-2 whitespace-pre-wrap text-sm text-[#3a3a3a]">{report.details}</p>}
                        <time className="mt-2 block text-xs text-[var(--color-text-secondary)]">{formatDate(report.createdAt)}</time>
                      </div>
                      <button onClick={() => updateReportStatus(report.id, report.status === "pending" ? "reviewed" : "pending")} className="shrink-0 rounded border border-[var(--color-border)] px-2 py-1 text-xs font-semibold">
                        {report.status === "pending" ? "確認済みにする" : "未確認に戻す"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold">最近の登録（最大50人）</h2>
            <div className="divide-y rounded-lg border border-[var(--color-border)]">
              {data.recentUsers.map((person) => <div key={person.id} className="flex flex-col gap-0.5 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"><span className="text-sm font-semibold">{person.name} <span className="font-normal text-[var(--color-text-secondary)]">{person.email}</span></span><time className="text-xs text-[var(--color-text-secondary)]">{formatDate(person.createdAt)}</time></div>)}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
