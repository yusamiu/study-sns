"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, Trash2 } from "lucide-react";
import { useRequireAuth } from "@/hooks/useRequireAuth";

type SavedQuestion = {
  id: string;
  title: string;
  body: string;
  subject: string | null;
  imageUrl: string | null;
  authorId: string;
  authorName: string;
  savedAt: string;
};

export default function BookmarksPage() {
  const { checking } = useRequireAuth();
  const [questions, setQuestions] = useState<SavedQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [removingId, setRemovingId] = useState<string | null>(null);

  async function loadBookmarks() {
    setLoading(true);
    try {
      const response = await fetch("/api/bookmarks");
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "保存した質問を読み込めませんでした");
        return;
      }
      setError("");
      setQuestions(Array.isArray(data) ? data : []);
    } catch {
      setError("通信に失敗しました。もう一度お試しください");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadBookmarks(); }, []);

  async function removeBookmark(questionId: string) {
    setRemovingId(questionId);
    try {
      const response = await fetch(`/api/questions/${questionId}/bookmark`, { method: "DELETE" });
      if (!response.ok) {
        setError("ブックマークを解除できませんでした");
        return;
      }
      setQuestions((current) => current.filter((question) => question.id !== questionId));
    } catch {
      setError("通信に失敗しました。もう一度お試しください");
    } finally {
      setRemovingId(null);
    }
  }

  if (checking || loading) return <p className="mt-10 text-center text-sm text-[var(--color-text-secondary)]">読み込み中...</p>;

  return (
    <main className="mx-auto min-h-screen max-w-[480px] bg-white">
      <header className="sticky top-0 z-40 flex items-center gap-2 border-b border-[var(--color-border)] bg-white px-4 py-3">
        <Bookmark size={20} className="text-[var(--color-primary)]" />
        <h1 className="text-lg font-bold">保存した質問</h1>
      </header>
      {error && <p role="alert" className="px-4 pt-3 text-sm text-red-600">{error}</p>}
      {questions.length === 0 ? (
        <p className="mt-10 px-4 text-center text-sm text-[var(--color-text-secondary)]">保存した質問はまだありません</p>
      ) : (
        <div className="divide-y divide-[var(--color-border)]">
          {questions.map((question) => (
            <article key={question.id} className="flex items-start gap-3 px-4 py-4">
              <Link href={`/questions/${question.id}`} className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[var(--color-primary)]">{question.subject || "その他"}</p>
                <h2 className="mt-1 font-semibold">{question.title}</h2>
                <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-sm text-[#3a3a3a]">{question.body}</p>
                <p className="mt-2 text-xs text-[var(--color-text-secondary)]">{question.authorName}</p>
              </Link>
              <button
                type="button"
                onClick={() => removeBookmark(question.id)}
                disabled={removingId === question.id}
                aria-label="ブックマークを解除"
                className="rounded p-2 text-[var(--color-text-secondary)] disabled:opacity-50"
              >
                <Trash2 size={18} />
              </button>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
