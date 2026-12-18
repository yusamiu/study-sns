"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Bookmark, CheckCircle2, Heart, MessageCircle, Search, Users } from "lucide-react";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { formatRelativeTime } from "@/lib/formatRelativeTime";
import CommentSheet from "@/components/CommentSheet";
import ImageViewer from "@/components/ImageViewer";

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
  bookmarkedByMe: boolean;
};

const SUBJECTS = [
  "数学", "英語", "国語", "化学", "物理", "生物", "日本史", "世界史", "地理", "公共", "情報", "その他",
];

export default function Home() {
  const { checking } = useRequireAuth();
  const [user, setUser] = useState<User | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [likingIds, setLikingIds] = useState<Set<string>>(new Set());
  const [bookmarkingIds, setBookmarkingIds] = useState<Set<string>>(new Set());
  const [commentTargetId, setCommentTargetId] = useState<string | null>(null);
  const [viewingImageUrl, setViewingImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [unansweredOnly, setUnansweredOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const router = useRouter();

  useEffect(() => {
    fetch("/api/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setUser(data))
      .finally(() => setLoading(false));
    fetch("/api/questions")
      .then((res) => res.json())
      .then((data) => {
        setQuestions(Array.isArray(data) ? data : []);
      });
    fetch("/api/notifications/unread-count")
      .then((res) => res.json())
      .then((data) => setUnreadCount(data.count));
  }, []);

  async function handleLogout() {
    await fetch("/api/logout", { method: "POST" });
    setUser(null);
    router.refresh();
  }

  async function handleLike(e: React.MouseEvent, questionId: string) {
    e.preventDefault();
    e.stopPropagation();
    if (likingIds.has(questionId)) return;

    setLikingIds((prev) => new Set(prev).add(questionId));
    await fetch(`/api/questions/${questionId}/like`, { method: "POST" });
    const refreshed = await fetch(`/api/questions/${questionId}/like`).then((r) => r.json());
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === questionId
          ? { ...q, likeCount: refreshed.count, likedByMe: refreshed.likedByMe }
          : q
      )
    );
    setLikingIds((prev) => {
      const next = new Set(prev);
      next.delete(questionId);
      return next;
    });
  }

  async function handleBookmark(e: React.MouseEvent, questionId: string) {
    e.preventDefault();
    e.stopPropagation();
    if (bookmarkingIds.has(questionId)) return;
    const question = questions.find((item) => item.id === questionId);
    if (!question) return;
    setBookmarkingIds((previous) => new Set(previous).add(questionId));
    try {
      const response = await fetch(`/api/questions/${questionId}/bookmark`, {
        method: question.bookmarkedByMe ? "DELETE" : "POST",
      });
      if (response.ok) {
        setQuestions((previous) => previous.map((item) =>
          item.id === questionId ? { ...item, bookmarkedByMe: !question.bookmarkedByMe } : item
        ));
      } else {
        window.alert("ブックマークを変更できませんでした");
      }
    } catch {
      window.alert("通信に失敗しました。もう一度お試しください");
    } finally {
      setBookmarkingIds((previous) => {
        const next = new Set(previous);
        next.delete(questionId);
        return next;
      });
    }
  }

  if (checking || loading) {
    return <p className="text-center mt-10 text-[#666]">読み込み中...</p>;
  }

  const filteredQuestions = questions.filter((q) =>
    (!selectedSubject || (selectedSubject === "その他" ? !q.subject || q.subject === "その他" : q.subject === selectedSubject)) &&
    (!unansweredOnly || q.commentCount === 0) &&
    (!searchTerm.trim() || `${q.title} ${q.body} ${q.subject ?? "その他"} ${q.authorName}`.toLocaleLowerCase().includes(searchTerm.trim().toLocaleLowerCase()))
  );

  return (
    <div className="max-w-[480px] mx-auto min-h-screen bg-[var(--background)]">
      {/* ヘッダー */}
      <div className="sticky top-0 z-40 bg-white border-b border-[var(--color-border)] px-4 py-3 flex items-center justify-between">
        <h1 className="text-xl font-bold text-[var(--color-primary)]">StuNs</h1>
        {user ? (
          <div className="flex items-center gap-3 text-sm">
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
            <span className="max-w-24 truncate text-[#3a3a3a]">{user.name}</span>
            <button onClick={handleLogout} className="text-[#666]">
              ログアウト
            </button>
          </div>
        ) : (
          <div className="flex gap-3 text-sm">
            <Link href="/login" className="text-[var(--color-primary)] font-semibold">ログイン</Link>
            <Link href="/register" className="text-[#666]">新規登録</Link>
          </div>
        )}
      </div>

      {/* 科目フィルター */}
      <div className="scrollbar-none flex gap-2 overflow-x-auto px-4 py-3 bg-white border-b border-[var(--color-border)]">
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

      <div className="px-4 py-3">
        <label htmlFor="question-search" className="sr-only">質問を検索</label>
        <div className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-white px-3">
          <Search size={18} aria-hidden="true" className="shrink-0 text-[#666]" />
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
        {filteredQuestions.length === 0 ? (
          <div className="mt-10 px-4 text-center">
            <p className="text-[#666]">
              {searchTerm.trim()
                ? `「${searchTerm.trim()}」に一致する質問はありません`
                : unansweredOnly
                  ? "未回答の質問はありません"
                  : selectedSubject
                    ? `${selectedSubject}の質問はまだありません`
                    : "質問はまだありません"}
            </p>
            {(searchTerm.trim() || unansweredOnly || selectedSubject) && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setUnansweredOnly(false);
                  setSelectedSubject(null);
                }}
                className="mt-3 rounded-full border border-[var(--color-primary)] px-4 py-1.5 text-sm font-semibold text-[var(--color-primary)]"
              >
                絞り込みを解除する
              </button>
            )}
          </div>
        ) : (
          filteredQuestions.map((q) => (
            <div key={q.id} className="bg-white border-b border-[var(--color-border)] pb-2 mb-2">
              {/* 投稿者(タップでプロフィールへ) */}
              <Link
                href={`/users/${q.authorId}`}
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-2 px-4 py-3"
              >
                <div className="w-8 h-8 rounded-full bg-[var(--color-primary-light)] flex items-center justify-center text-[var(--color-primary)] font-bold text-sm overflow-hidden shrink-0">
                  {q.authorAvatarUrl ? (
                    <img src={q.authorAvatarUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    q.authorName[0]
                  )}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[#3a3a3a]">{q.authorName}</div>
                  <div className="text-xs text-[#666]">
                    {q.subject || "その他"}
                    {" ・ "}
                    <time dateTime={q.createdAt}>{formatRelativeTime(q.createdAt)}</time>
                    {q.updatedAt && "・編集済み"}
                  </div>
                </div>
              </Link>

              {/* カード全体(画像除く)タップで詳細へ */}
              <Link href={`/questions/${q.id}`}>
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

                {/* アクション行 */}
                <div className="flex items-center gap-4 px-4 py-2" onClick={(e) => e.preventDefault()}>
                  <button onClick={(e) => handleLike(e, q.id)} className="flex items-center gap-1" aria-label={q.likedByMe ? "いいねを取り消す" : "いいね"} aria-pressed={q.likedByMe}>
                    <Heart
                      size={24}
                      className="text-[var(--color-primary)]"
                      fill={q.likedByMe ? "var(--color-primary)" : "none"}
                    />
                    <span className="text-sm text-[#3a3a3a]">{q.likeCount}</span>
                  </button>
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setCommentTargetId(q.id);
                    }}
                    className="flex items-center gap-1"
                    aria-label="コメント"
                  >
                    <MessageCircle size={22} className="text-[#3a3a3a]" />
                    <span className="text-sm text-[#3a3a3a]">{q.commentCount}</span>
                  </button>
                  <button
                    onClick={(e) => handleBookmark(e, q.id)}
                    disabled={bookmarkingIds.has(q.id)}
                    aria-label={q.bookmarkedByMe ? "ブックマークを解除" : "質問をブックマーク"}
                    aria-pressed={q.bookmarkedByMe}
                    className="ml-auto flex items-center gap-1 disabled:opacity-50"
                  >
                    <Bookmark size={21} fill={q.bookmarkedByMe ? "currentColor" : "none"} className={q.bookmarkedByMe ? "text-[var(--color-primary)]" : "text-[#3a3a3a]"} />
                  </button>
                </div>

                <div className="px-4 pb-1">
                  {q.acceptedCommentId && (
                    <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 size={13} />解決済み
                    </span>
                  )}
                  <h2 className="break-words text-sm font-bold text-[#14212e]">{q.title}</h2>
                  <p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-sm leading-6 text-[#3a3a3a]">
                    {q.body}
                  </p>
                </div>
              </Link>
            </div>
          ))
        )}
      </div>

      {commentTargetId && (
        <CommentSheet
          questionId={commentTargetId}
          onClose={() => setCommentTargetId(null)}
        />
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
