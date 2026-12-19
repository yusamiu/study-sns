"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronLeft, Search } from "lucide-react";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import Avatar from "@/components/Avatar";
import Recommendations from "@/components/Recommendations";
import { formatRelativeTime } from "@/lib/formatRelativeTime";

type Tab = "questions" | "users";

type QuestionResult = {
  id: string;
  title: string;
  body: string;
  subject: string | null;
  createdAt: string;
  authorName: string;
  authorAvatarUrl: string | null;
  acceptedCommentId: string | null;
  timelineKey: string;
  repostedBy: { id: string; name: string } | null;
};

type UserResult = {
  id: string;
  name: string;
  avatarUrl: string | null;
};

export default function SearchPage() {
  const { checking } = useRequireAuth();
  const [tab, setTab] = useState<Tab>("questions");
  const [query, setQuery] = useState("");
  const [allQuestions, setAllQuestions] = useState<QuestionResult[]>([]);
  const [userResults, setUserResults] = useState<UserResult[]>([]);
  const [resultsFor, setResultsFor] = useState("");

  // 質問検索はホームと同じ一覧APIを使い、キーワードで絞り込む
  useEffect(() => {
    fetch("/api/questions")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setAllQuestions(Array.isArray(data) ? data : []))
      .catch(() => setAllQuestions([]));
  }, []);

  useEffect(() => {
    if (tab !== "users" || !query.trim()) return;
    let cancelled = false;
    fetch(`/api/users/search?q=${encodeURIComponent(query.trim())}`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!cancelled) {
          setUserResults(Array.isArray(data) ? data : []);
          setResultsFor(query.trim());
        }
      })
      .catch(() => {
        if (!cancelled) {
          setUserResults([]);
          setResultsFor(query.trim());
        }
      });
    return () => {
      cancelled = true;
    };
  }, [tab, query]);

  if (checking) {
    return <div className="mt-10 text-center text-[var(--color-text-secondary)]">読み込み中...</div>;
  }

  const keyword = query.trim().toLocaleLowerCase();
  const seen = new Set<string>();
  const questionResults = keyword
    ? allQuestions.filter((q) => {
        if (seen.has(q.id)) return false;
        seen.add(q.id);
        return `${q.title} ${q.body} ${q.subject ?? "その他"} ${q.authorName}`
          .toLocaleLowerCase()
          .includes(keyword);
      })
    : [];

  return (
    <div className="mx-auto min-h-screen max-w-[480px] bg-white">
      <div className="sticky top-0 z-40 border-b border-[var(--color-border)] bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <Link href="/" aria-label="ホームに戻る" className="flex h-8 w-8 items-center justify-center md:hidden">
            <ChevronLeft size={24} className="text-[#3a3a3a]" />
          </Link>
          <h1 className="text-lg font-bold">検索</h1>
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-white px-4">
          <Search size={18} aria-hidden="true" className="shrink-0 text-[var(--color-text-secondary)]" />
          <input
            type="search"
            value={query}
            autoFocus
            onChange={(event) => setQuery(event.target.value)}
            placeholder={tab === "questions" ? "質問をキーワードで検索" : "ユーザーを名前で検索"}
            aria-label="検索"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none"
          />
        </div>
        <div role="tablist" aria-label="検索対象の切り替え" className="mt-2 flex">
          {(
            [
              { value: "questions", label: "質問" },
              { value: "users", label: "ユーザー" },
            ] as const
          ).map(({ value, label }) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className="relative flex-1 py-2.5 text-sm"
            >
              <span className={tab === value ? "font-bold text-[#14212e]" : "font-medium text-[var(--color-text-secondary)]"}>
                {label}
              </span>
              {tab === value && (
                <span aria-hidden="true" className="absolute inset-x-0 bottom-0 mx-auto h-1 w-14 rounded-full bg-[var(--color-primary)]" />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 py-4">
        {!keyword ? (
          <Recommendations />
        ) : tab === "questions" ? (
          questionResults.length === 0 ? (
            <p className="text-sm text-[var(--color-text-secondary)]">
              「{query.trim()}」に一致する質問は見つかりませんでした。キーワードを変えて試してみてください。
            </p>
          ) : (
            <div>
              {questionResults.map((q) => (
                <Link
                  key={q.id}
                  href={`/questions/${q.id}`}
                  className="block border-b border-[var(--color-border)] py-3"
                >
                  <span className="flex items-center gap-2">
                    <Avatar src={q.authorAvatarUrl} name={q.authorName} className="h-7 w-7" textClassName="text-[10px]" />
                    <span className="truncate text-sm font-semibold">{q.authorName}</span>
                    <span className="shrink-0 rounded-full bg-[var(--color-primary-light)] px-2 py-0.5 text-[11px] font-bold text-[var(--color-primary)]">
                      {q.subject || "その他"}
                    </span>
                    {q.acceptedCommentId && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        <CheckCircle2 size={11} />解決済み
                      </span>
                    )}
                    <time dateTime={q.createdAt} className="ml-auto shrink-0 text-xs text-[var(--color-text-secondary)]">
                      {formatRelativeTime(q.createdAt)}
                    </time>
                  </span>
                  <span className="mt-1.5 block break-words text-sm font-bold text-[#14212e]">{q.title}</span>
                  <span className="mt-0.5 line-clamp-2 block break-words text-sm text-[#3a3a3a]">{q.body}</span>
                </Link>
              ))}
            </div>
          )
        ) : resultsFor !== query.trim() ? (
          <p className="text-sm text-[var(--color-text-secondary)]">検索中...</p>
        ) : userResults.length === 0 ? (
          <p className="text-sm text-[var(--color-text-secondary)]">
            「{query.trim()}」に一致するユーザーは見つかりませんでした。名前の表記を変えて試してみてください。
          </p>
        ) : (
          <div>
            {userResults.map((result) => (
              <Link key={result.id} href={`/users/${result.id}`} className="flex items-center gap-3 py-2.5">
                <Avatar src={result.avatarUrl} name={result.name} className="h-10 w-10" />
                <span className="text-sm font-semibold">{result.name}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
