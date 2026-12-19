"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Bookmark, CheckCircle2, Plus, Repeat2, Search, Users } from "lucide-react";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { formatRelativeTime } from "@/lib/formatRelativeTime";
import ImageViewer from "@/components/ImageViewer";
import Avatar from "@/components/Avatar";
import QuestionActionBar, { type QuestionActionState } from "@/components/QuestionActionBar";

type User = {
  id: string;
  name: string;
  email: string;
};
type Question = {
  id: string;
  title: string;
  body: string;
  subject: string | null;
  imageUrl: string | null;
  acceptedCommentId: string | null;
  createdAt: string;
  updatedAt: string | null;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  likeCount: number;
  likedByMe: boolean;
  commentCount: number;
  repostCount: number;
  repostedByMe: boolean;
  viewCount: number;
  bookmarkedByMe: boolean;
  timelineKey: string;
  repostedBy: { id: string; name: string } | null;
  repostedAt: string | null;
};

const SUBJECTS = [
  "数学", "英語", "国語", "化学", "物理", "生物", "日本史", "世界史", "地理", "公共", "情報", "その他",
];

export default function Home() {
  const router = useRouter();
  const { checking } = useRequireAuth();
  const [user, setUser] = useState<User | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [viewingImageUrl, setViewingImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [unansweredOnly, setUnansweredOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [tab, setTab] = useState<"recommended" | "following">("recommended");
  const [listLoading, setListLoading] = useState(true);

  useEffect(() => {
    fetch("/api/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setUser(data))
      .finally(() => setLoading(false));
    fetch("/api/questions")
      .then((res) => res.json())
      .then((data) => {
        setQuestions(Array.isArray(data) ? data : []);
      })
      .finally(() => setListLoading(false));
    fetch("/api/notifications/unread-count")
      .then((res) => res.json())
      .then((data) => setUnreadCount(data.count));
  }, []);

  function changeTab(nextTab: "recommended" | "following") {
    if (nextTab === tab) return;
    setTab(nextTab);
    setListLoading(true);
    fetch(nextTab === "following" ? "/api/questions?tab=following" : "/api/questions")
      .then((res) => res.json())
      .then((data) => {
        setQuestions(Array.isArray(data) ? data : []);
      })
      .catch(() => setQuestions([]))
      .finally(() => setListLoading(false));
  }

  function updateQuestionAction(questionId: string, patch: Partial<QuestionActionState>) {
    setQuestions((prev) =>
      prev.map((q) => (q.id === questionId ? { ...q, ...patch } : q))
    );
  }

  if (checking || loading) {
    return <p className="text-center mt-10 text-[var(--color-text-secondary)]">読み込み中...</p>;
  }

  const filteredQuestions = questions.filter((q) =>
    (!selectedSubject || (selectedSubject === "その他" ? !q.subject || q.subject === "その他" : q.subject === selectedSubject)) &&
    (!unansweredOnly || q.commentCount === 0) &&
    (!searchTerm.trim() || `${q.title} ${q.body} ${q.subject ?? "その他"} ${q.authorName}`.toLocaleLowerCase().includes(searchTerm.trim().toLocaleLowerCase()))
  );

  return (
    <div className="max-w-[480px] mx-auto min-h-screen bg-[var(--background)]">
      {/* ヘッダー */}
      <div className="sticky top-0 z-40 bg-white border-b border-[var(--color-border)] px-4 py-3 flex items-center justify-end relative min-h-[60px] md:hidden">
        <h1 className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-3xl font-bold tracking-tight text-[var(--color-primary)]">StuNs</h1>
        {user ? (
          <div className="flex items-center gap-1 text-sm">
            <Link href="/search" aria-label="ユーザーを検索" className="flex h-9 w-9 items-center justify-center">
              <Users size={22} className="text-[#3a3a3a]" />
            </Link>
            <Link href="/bookmarks" aria-label="保存した質問" className="flex h-9 w-9 items-center justify-center">
              <Bookmark size={22} className="text-[#3a3a3a]" />
            </Link>
            <Link href="/notifications" className="relative flex h-9 w-9 items-center justify-center" aria-label={unreadCount > 0 ? `通知、未読${unreadCount}件` : "通知"}>
              <Bell
                size={24}
                className={unreadCount > 0 ? "text-[var(--color-primary)]" : "text-[#3a3a3a]"}
                fill={unreadCount > 0 ? "var(--color-primary)" : "none"}
              />
              {unreadCount > 0 && (
                <span aria-hidden="true" className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>
          </div>
        ) : (
          <div className="flex gap-3 text-sm">
            <Link href="/login" className="text-[var(--color-primary)] font-semibold">ログイン</Link>
            <Link href="/register" className="text-[var(--color-text-secondary)]">新規登録</Link>
          </div>
        )}
      </div>

      {/* おすすめ／フォロー中タブ */}
      {user && (
        <div role="tablist" aria-label="タイムラインの切り替え" className="flex bg-white border-b border-[var(--color-border)]">
          {(
            [
              { value: "recommended", label: "おすすめ" },
              { value: "following", label: "フォロー中" },
            ] as const
          ).map(({ value, label }) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => changeTab(value)}
              className="relative flex-1 py-3 text-sm"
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
      )}

      {/* 科目フィルター */}
      <div className="relative bg-white border-b border-[var(--color-border)]">
      <div className="scrollbar-none flex gap-2 overflow-x-auto px-4 py-3">
        <button
          onClick={() => {
            setSelectedSubject(null);
            setUnansweredOnly(false);
          }}
          aria-pressed={selectedSubject === null && !unansweredOnly}
          className={`shrink-0 px-3 py-1.5 rounded-full text-sm font-medium border ${
            selectedSubject === null && !unansweredOnly
              ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]"
              : "bg-white text-[#3a3a3a] border-[var(--color-border)]"
          }`}
        >
          すべて
        </button>
        {SUBJECTS.map((s) => (
          <button
            key={s}
            onClick={() => setSelectedSubject(s)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-sm font-medium border ${
              selectedSubject === s
                ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]"
                : "bg-white text-[#3a3a3a] border-[var(--color-border)]"
            }`}
          >
            {s}
          </button>
        ))}
        <button
          onClick={() => setUnansweredOnly((current) => !current)}
          aria-pressed={unansweredOnly}
          className={`shrink-0 px-3 py-1.5 rounded-full text-sm font-medium border ${
            unansweredOnly
              ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]"
              : "bg-white text-[#3a3a3a] border-[var(--color-border)]"
          }`}
        >
          未回答
        </button>
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-white to-transparent" />
      </div>

      <div className="px-4 py-3 md:hidden">
        <label htmlFor="question-search" className="sr-only">質問を検索</label>
        <div className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-white px-3">
          <Search size={18} aria-hidden="true" className="shrink-0 text-[var(--color-text-secondary)]" />
          <input
            id="question-search"
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="質問をキーワードで検索"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none"
          />
        </div>
      </div>

      {/* 投稿一覧 */}
      <div className="py-3">
        {listLoading ? (
          <p className="py-10 text-center text-sm text-[var(--color-text-secondary)]">読み込み中...</p>
        ) : filteredQuestions.length === 0 ? (
          <div className="mx-4 mt-6 rounded-2xl border border-[var(--color-border)] bg-white px-6 py-10 text-center">
            <p className="text-base font-semibold text-[#3a3a3a]">
              {searchTerm.trim()
                ? `「${searchTerm.trim()}」に一致する質問はありません`
                : unansweredOnly
                  ? "未回答の質問はありません"
                  : selectedSubject
                    ? `${selectedSubject}の質問はまだありません`
                    : tab === "following"
                      ? "フォロー中の投稿はまだありません"
                      : "質問はまだありません"}
            </p>
            <p className="mx-auto mt-2 max-w-72 text-sm leading-6 text-[var(--color-text-secondary)]">
              {searchTerm.trim() || unansweredOnly || selectedSubject
                ? "条件を変えると、ほかの質問が見つかるかもしれません。"
                : tab === "following"
                  ? "ユーザーをフォローすると、その人の質問やリポストがここに流れてきます。"
                  : "分からない問題を投稿すると、ほかの学習者から回答が届きます。まずは最初の質問を投稿してみましょう。"}
            </p>
            {searchTerm.trim() || unansweredOnly || selectedSubject ? (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setUnansweredOnly(false);
                  setSelectedSubject(null);
                }}
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--color-primary)] px-5 text-sm font-semibold text-[var(--color-primary)]"
              >
                絞り込みを解除する
              </button>
            ) : tab === "following" ? (
              <Link
                href="/search"
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--color-primary)] px-5 text-sm font-semibold text-white"
              >
                検索する
              </Link>
            ) : (
              <Link
                href="/questions/new"
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--color-primary)] px-5 text-sm font-semibold text-white"
              >
                最初の質問を投稿する
              </Link>
            )}
          </div>
        ) : (
          filteredQuestions.map((q) => (
            <article key={q.timelineKey} className="bg-white border-b border-[var(--color-border)] pb-1 mb-2">
              {/* リポスト表示 */}
              {q.repostedBy && (
                <Link
                  href={`/users/${q.repostedBy.id}`}
                  className="flex items-center gap-1.5 px-4 pt-2.5 text-xs font-semibold text-[#536471]"
                >
                  <Repeat2 size={14} aria-hidden="true" className="shrink-0" />
                  <span className="truncate">
                    {user && q.repostedBy.id === user.id
                      ? "あなたがリポストしました"
                      : `${q.repostedBy.name}さんがリポストしました`}
                  </span>
                </Link>
              )}

              {/* 投稿者(タップでプロフィールへ) */}
              <Link
                href={`/users/${q.authorId}`}
                className="flex items-center gap-2 px-4 py-3"
              >
                <Avatar src={q.authorAvatarUrl} name={q.authorName} className="h-8 w-8" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[#3a3a3a]">{q.authorName}</div>
                  <div className="text-xs text-[var(--color-text-secondary)]">
                    {q.subject || "その他"}
                    {" ・ "}
                    <time dateTime={q.createdAt}>{formatRelativeTime(q.createdAt)}</time>
                    {q.updatedAt && "・編集済み"}
                  </div>
                </div>
              </Link>

              {/* 本文(タップで詳細へ) */}
              <Link href={`/questions/${q.id}`} className="block">
                {q.imageUrl && (
                  <img
                    src={q.imageUrl}
                    alt=""
                    className="w-full aspect-square object-cover"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setViewingImageUrl(q.imageUrl);
                    }}
                  />
                )}
                <div className="px-4 pt-2">
                  <span className="mb-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center rounded-full bg-[var(--color-primary-light)] px-2.5 py-0.5 text-xs font-bold text-[var(--color-primary)]">{q.subject || "その他"}</span>
                    {q.acceptedCommentId && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                        <CheckCircle2 size={13} />解決済み
                      </span>
                    )}
                  </span>
                  <h2 className="break-words text-sm font-bold text-[#14212e]">{q.title}</h2>
                  <p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-sm leading-6 text-[#3a3a3a]">
                    {q.body}
                  </p>
                </div>
              </Link>

              {/* アクションバー */}
              <div className="px-3">
                <QuestionActionBar
                  questionId={q.id}
                  shareTitle={q.title}
                  state={q}
                  onStateChange={(patch) => updateQuestionAction(q.id, patch)}
                  onCommentClick={() => router.push(`/questions/${q.id}#comment`)}
                />
              </div>
            </article>
          ))
        )}
      </div>

      {/* 質問投稿ボタン（X風の丸ボタン） */}
      {user && (
        <Link
          href="/questions/new"
          aria-label="質問を投稿する"
          className="fixed bottom-[calc(72px+env(safe-area-inset-bottom,0px))] md:hidden right-[max(16px,calc(50%-224px))] z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-primary)] text-white shadow-lg shadow-blue-600/30 transition-transform active:scale-95"
        >
          <Plus size={28} strokeWidth={2.5} aria-hidden="true" />
        </Link>
      )}

      {viewingImageUrl && (
        <ImageViewer
          imageUrl={viewingImageUrl}
          onClose={() => setViewingImageUrl(null)}
        />
      )}
    </div>
  );
}
