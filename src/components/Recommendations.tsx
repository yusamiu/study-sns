"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, Heart } from "lucide-react";
import Avatar from "@/components/Avatar";

type SuggestedUser = {
  id: string;
  name: string;
  avatarUrl: string | null;
  bio: string | null;
  followerCount: number;
  isPrivate: boolean;
  reason: string | null;
};
type PopularQuestion = {
  id: string;
  title: string;
  subject: string | null;
  viewCount: number;
  likeCount: number;
  authorName: string;
  acceptedCommentId: string | null;
};

function FollowButton({ user }: { user: SuggestedUser }) {
  const [state, setState] = useState<"none" | "pending" | "accepted">("none");
  const [busy, setBusy] = useState(false);
  async function toggle() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/users/${user.id}/follow`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setState(data.pending ? "pending" : data.following ? "accepted" : "none");
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={state !== "none"}
      className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold disabled:opacity-50 ${
        state === "none"
          ? "bg-[var(--color-primary)] text-white"
          : "border border-[var(--color-border)] text-[#3a3a3a]"
      }`}
    >
      {state === "accepted" ? "フォロー中" : state === "pending" ? "申請中" : "フォロー"}
    </button>
  );
}

function Skeleton() {
  return (
    <div aria-label="おすすめを読み込み中" className="space-y-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-[var(--color-primary-light)]" />
          <span className="flex-1 space-y-2">
            <span className="block h-3 w-2/3 animate-pulse rounded bg-[var(--color-primary-light)]" />
            <span className="block h-3 w-1/2 animate-pulse rounded bg-[var(--color-primary-light)]" />
          </span>
        </div>
      ))}
    </div>
  );
}

export default function Recommendations({ compact = false }: { compact?: boolean }) {
  const [users, setUsers] = useState<SuggestedUser[]>([]);
  const [questions, setQuestions] = useState<PopularQuestion[]>([]);
  const [questionsHeading, setQuestionsHeading] = useState("人気の質問");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  const fetchData = useCallback(() => {
    fetch("/api/recommendations")
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
      })
      .then((data) => {
        setUsers(data.suggestedUsers ?? []);
        const popular = data.popularQuestions ?? [];
        if (popular.length > 0) {
          setQuestions(popular);
          setQuestionsHeading("人気の質問");
        } else {
          setQuestions(data.recentQuestions ?? []);
          setQuestionsHeading("新着の質問");
        }
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, []);

  useEffect(fetchData, [fetchData]);

  const load = useCallback(() => {
    setStatus("loading");
    fetchData();
  }, [fetchData]);

  const cardClass = compact
    ? "rounded-2xl border border-[var(--color-border)] bg-white p-4"
    : "";

  if (status === "loading") {
    return (
      <div className={cardClass}>
        <Skeleton />
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className={cardClass}>
        <p className="text-sm text-[var(--color-text-secondary)]">おすすめを読み込めませんでした。</p>
        <button
          type="button"
          onClick={load}
          className="mt-2 rounded-full border border-[var(--color-primary)] px-4 py-1.5 text-sm font-semibold text-[var(--color-primary)]"
        >
          再読み込み
        </button>
      </div>
    );
  }
  if (users.length === 0 && questions.length === 0) {
    return (
      <div className={cardClass}>
        <p className="text-sm text-[var(--color-text-secondary)]">
          まだおすすめはありません。質問を投稿したり、ユーザーをフォローしたりすると、ここに出てきます。
        </p>
      </div>
    );
  }

  return (
    <div className={`${cardClass} space-y-6`}>
      {users.length > 0 && (
        <section aria-label="おすすめユーザー">
          <h2 className="text-base font-bold">おすすめユーザー</h2>
          <div className="mt-2">
            {users.map((user) => (
              <div key={user.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-[var(--color-primary-light)]">
                <Link href={`/users/${user.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar src={user.avatarUrl} name={user.name} className="h-10 w-10" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{user.name}</span>
                    <span className="block truncate text-xs text-[var(--color-text-secondary)]">
                      {user.reason ||
                        user.bio ||
                        (user.followerCount > 0 ? `フォロワー${user.followerCount}人` : "StuNsのユーザー")}
                    </span>
                  </span>
                </Link>
                <FollowButton user={user} />
              </div>
            ))}
          </div>
        </section>
      )}
      {questions.length > 0 && (
        <section aria-label={questionsHeading}>
          <h2 className="text-base font-bold">{questionsHeading}</h2>
          <div className="mt-2">
            {questions.map((q) => (
              <Link key={q.id} href={`/questions/${q.id}`} className="block rounded-xl px-2 py-2 hover:bg-[var(--color-primary-light)]">
                <span className="flex items-center gap-1.5">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{q.title}</span>
                  {q.acceptedCommentId && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      <CheckCircle2 size={11} />解決済み
                    </span>
                  )}
                </span>
                <span className="mt-0.5 flex items-center gap-3 text-xs text-[var(--color-text-secondary)]">
                  {q.subject && <span>{q.subject}</span>}
                  {q.viewCount > 0 && (
                    <span className="flex items-center gap-1"><Eye size={13} />{q.viewCount}</span>
                  )}
                  {q.likeCount > 0 && (
                    <span className="flex items-center gap-1"><Heart size={13} />{q.likeCount}</span>
                  )}
                  {!compact && <span className="truncate">{q.authorName}</span>}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
