"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Ban, Bookmark, CheckCircle2, ChevronLeft, Flag, Heart, Pencil, Trash2, X } from "lucide-react";
import ReportDialog from "@/components/ReportDialog";
import LinkifiedText from "@/components/LinkifiedText";
import { formatRelativeTime } from "@/lib/formatRelativeTime";

type Question = {
  id: string;
  title: string;
  body: string;
  subject: string | null;
  imageUrl: string | null;
  userId: string;
  createdAt: string;
  updatedAt: string | null;
  authorName: string;
  authorAvatarUrl: string | null;
  acceptedCommentId: string | null;
  bookmarkedByMe: boolean;
};

type Comment = {
  id: string;
  userId: string;
  body: string;
  createdAt: string;
  authorName: string;
  authorAvatarUrl: string | null;
  isQuestionAuthor: boolean;
};

type CommentLikeState = {
  count: number;
  likedByMe: boolean;
};

type CommentSortOrder = "newest" | "likes";

export default function QuestionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [question, setQuestion] = useState<Question | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [viewerUserId, setViewerUserId] = useState<string | null>(null);
  const [newComment, setNewComment] = useState("");
  const [error, setError] = useState("");
  const [likeCount, setLikeCount] = useState(0);
  const [likedByMe, setLikedByMe] = useState(false);
  const [likeLoading, setLikeLoading] = useState(false);
  const [commentLikes, setCommentLikes] = useState<Record<string, CommentLikeState>>({});
  const [commentLikeLoading, setCommentLikeLoading] = useState<Record<string, boolean>>({});
  const [acceptingAnswer, setAcceptingAnswer] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [blockingAuthor, setBlockingAuthor] = useState(false);
  const [bookmarking, setBookmarking] = useState(false);
  const [commentSortOrder, setCommentSortOrder] = useState<CommentSortOrder>("newest");
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("edited") !== "1") return;
    const timer = setTimeout(() => setSavedNotice(true), 0);
    return () => clearTimeout(timer);
  }, []);

  function loadQuestionLike() {
    fetch(`/api/questions/${id}/like`)
      .then((res) => res.json())
      .then((data) => {
        setLikeCount(data.count);
        setLikedByMe(data.likedByMe);
      });
  }

  function loadCommentLike(commentId: string) {
    fetch(`/api/comments/${commentId}/like`)
      .then((res) => res.json())
      .then((likeData) => {
        setCommentLikes((prev) => ({ ...prev, [commentId]: likeData }));
      });
  }

  function loadData() {
    fetch(`/api/questions/${id}`)
      .then((res) => res.json())
      .then((data) => {
        setQuestion({ ...data.question, bookmarkedByMe: Boolean(data.bookmarkedByMe) });
        setComments(data.comments);
        setViewerUserId(data.viewerUserId ?? null);
        data.comments.forEach((c: Comment) => loadCommentLike(c.id));
      });
    loadQuestionLike();
  }

  useEffect(() => {
    loadData();
  }, [id]);

  async function handleLike() {
    if (likeLoading) return;
    setLikeLoading(true);
    await fetch(`/api/questions/${id}/like`, { method: "POST" });
    await loadQuestionLike();
    setLikeLoading(false);
  }

  async function handleBookmark() {
    if (!question || bookmarking) return;
    setBookmarking(true);
    try {
      const response = await fetch(`/api/questions/${id}/bookmark`, {
        method: question.bookmarkedByMe ? "DELETE" : "POST",
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "ブックマークを変更できませんでした");
        return;
      }
      setQuestion((current) => current ? { ...current, bookmarkedByMe: result.bookmarkedByMe } : current);
    } catch {
      setError("通信に失敗しました。もう一度お試しください");
    } finally {
      setBookmarking(false);
    }
  }

  async function handleCommentLike(commentId: string) {
    if (commentLikeLoading[commentId]) return;
    setCommentLikeLoading((prev) => ({ ...prev, [commentId]: true }));
    await fetch(`/api/comments/${commentId}/like`, { method: "POST" });
    await loadCommentLike(commentId);
    setCommentLikeLoading((prev) => ({ ...prev, [commentId]: false }));
  }

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch(`/api/questions/${id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: newComment }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "コメントに失敗しました");
      return;
    }
    setNewComment("");
    loadData();
  }

  async function handleAcceptAnswer(commentId: string | null) {
    if (acceptingAnswer) return;
    setAcceptingAnswer(true);
    setError("");

    try {
      const res = await fetch("/api/questions/" + id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commentId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "回答を選べませんでした");
        return;
      }
      setQuestion((current) => current ? { ...current, acceptedCommentId: commentId } : current);
    } catch {
      setError("通信に失敗しました。もう一度お試しください");
    } finally {
      setAcceptingAnswer(false);
    }
  }

  async function handleDelete() {
    if (deleting || !window.confirm("この投稿と回答・いいねを削除します。この操作は元に戻せません。よろしいですか？")) return;
    setDeleting(true);
    setError("");
    try {
      const response = await fetch(`/api/questions/${id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "投稿を削除できませんでした");
        return;
      }
      router.replace("/profile");
    } catch {
      setError("通信に失敗しました。もう一度お試しください");
    } finally {
      setDeleting(false);
    }
  }

  async function handleBlockAuthor() {
    if (blockingAuthor || !window.confirm("この投稿者をブロックしますか？相互フォローは解除され、投稿やメッセージが見えなくなります。")) return;
    setBlockingAuthor(true);
    try {
      const response = await fetch(`/api/users/${question?.userId}/block`, { method: "POST" });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "ブロックできませんでした");
        return;
      }
      router.replace("/");
    } catch {
      setError("通信に失敗しました。もう一度お試しください");
    } finally {
      setBlockingAuthor(false);
    }
  }

  if (!question) {
    return <p className="text-center mt-10 text-[#666]">読み込み中...</p>;
  }

  const sortedComments = [...comments].sort((a, b) => {
    const aLikes = commentLikes[a.id]?.count ?? 0;
    const bLikes = commentLikes[b.id]?.count ?? 0;
    if (commentSortOrder === "likes" && aLikes !== bLikes) return bLikes - aLikes;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return (
    <div className="max-w-[480px] mx-auto min-h-screen bg-white">
      {/* ヘッダー */}
      <div className="sticky top-0 z-40 bg-white border-b border-[var(--color-border)] px-2 py-2 flex items-center gap-2">
        <button
          onClick={() => router.back()}
          aria-label="前の画面に戻る"
          className="w-8 h-8 rounded-full bg-[var(--color-primary-light)] flex items-center justify-center"
        >
          <ChevronLeft size={20} className="text-[var(--color-primary)]" />
        </button>
        <h1 className="text-sm font-semibold">投稿</h1>
        {viewerUserId === question.userId && (
          <div className="ml-auto flex items-center">
            <Link href={`/questions/${id}/edit`} aria-label="投稿を編集" className="flex h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-[var(--color-primary)]">
              <Pencil size={16} />編集
            </Link>
            <button type="button" onClick={handleDelete} disabled={deleting} aria-label="投稿を削除" className="flex h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-red-600 disabled:opacity-50">
              <Trash2 size={17} />{deleting ? "削除中..." : "削除"}
            </button>
          </div>
        )}
        {viewerUserId && viewerUserId !== question.userId && (
          <button type="button" onClick={() => setReportOpen(true)} aria-label="投稿を通報" className="ml-auto flex h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-[#555]">
            <Flag size={16} />通報
          </button>
        )}
        {viewerUserId && viewerUserId !== question.userId && (
          <button type="button" onClick={handleBlockAuthor} disabled={blockingAuthor} aria-label="投稿者をブロック" className="flex h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-red-700 disabled:opacity-50">
            <Ban size={16} />{blockingAuthor ? "処理中..." : "ブロック"}
          </button>
        )}
      </div>

      {savedNotice && (
        <div className="flex items-center justify-between gap-2 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700">
          <span className="flex items-center gap-1"><CheckCircle2 size={16} />編集を保存しました</span>
          <button type="button" onClick={() => setSavedNotice(false)} aria-label="お知らせを閉じる" className="flex h-7 w-7 items-center justify-center rounded-full">
            <X size={16} />
          </button>
        </div>
      )}

      {/* 質問本体 */}
      <div className="px-4 py-3">
        <Link href={`/users/${question.userId}`} className="mb-3 flex items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-primary-light)] text-sm font-bold text-[var(--color-primary)]">
            {question.authorAvatarUrl ? (
              <img src={question.authorAvatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              question.authorName[0]
            )}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-[#3a3a3a]">{question.authorName}</span>
            <span className="block text-xs text-[#666]">
              <time dateTime={question.createdAt}>
                {formatRelativeTime(question.createdAt)}
              </time>
              {question.updatedAt && (
                <span title={`編集日時: ${new Date(question.updatedAt).toLocaleString("ja-JP")}`}>・編集済み</span>
              )}
            </span>
          </span>
        </Link>
        <p className="text-xs text-[var(--color-primary)] font-semibold">{question.subject || "その他"}</p>
        {question.acceptedCommentId && (
          <span className="inline-flex items-center gap-1 mt-2 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            <CheckCircle2 size={14} />解決済み
          </span>
        )}
        <h2 className="text-lg font-bold mt-1">{question.title}</h2>
      </div>

      {question.imageUrl && (
        <img src={question.imageUrl} alt="" className="w-full aspect-square object-cover" />
      )}

      <div className="px-4 py-3">
        <p className="whitespace-pre-wrap break-words text-sm leading-6 text-[#3a3a3a]">{question.body}</p>

        <div className="mt-3 flex items-center gap-5">
          <button
            onClick={handleLike}
            disabled={likeLoading}
            className="flex items-center gap-2"
            aria-label={likedByMe ? "いいねを取り消す" : "いいね"}
            aria-pressed={likedByMe}
          >
            <Heart
              size={26}
              className="text-[var(--color-primary)]"
              fill={likedByMe ? "var(--color-primary)" : "none"}
            />
            <span className="text-sm text-[#3a3a3a]">{likeCount}件のいいね</span>
          </button>
          {viewerUserId && (
            <button type="button" onClick={handleBookmark} disabled={bookmarking} aria-label={question.bookmarkedByMe ? "ブックマークを解除" : "質問をブックマーク"} aria-pressed={question.bookmarkedByMe} className="flex items-center gap-1 text-sm text-[#3a3a3a] disabled:opacity-50">
              <Bookmark size={22} fill={question.bookmarkedByMe ? "currentColor" : "none"} className={question.bookmarkedByMe ? "text-[var(--color-primary)]" : "text-[#3a3a3a]"} />
              {question.bookmarkedByMe ? "保存済み" : "保存"}
            </button>
          )}
        </div>
      </div>

      <div className="border-t border-[var(--color-border)]" />

      {/* コメント一覧 */}
      <div className="px-4 py-3">
        <h3 className="text-sm font-semibold mb-3">回答・コメント({comments.length})</h3>
        {comments.length > 0 && (
          <div role="group" aria-label="コメントの並び順" className="mb-3 flex items-center gap-2">
            <span className="text-xs text-[#666]">並び順</span>
            <button type="button" onClick={() => setCommentSortOrder("newest")} aria-pressed={commentSortOrder === "newest"} className={`rounded-full px-3 py-1 text-xs ${commentSortOrder === "newest" ? "bg-[var(--color-primary)] text-white" : "bg-[#f2f2f2] text-[#3a3a3a]"}`}>新着順</button>
            <button type="button" onClick={() => setCommentSortOrder("likes")} aria-pressed={commentSortOrder === "likes"} className={`rounded-full px-3 py-1 text-xs ${commentSortOrder === "likes" ? "bg-[var(--color-primary)] text-white" : "bg-[#f2f2f2] text-[#3a3a3a]"}`}>いいね順</button>
          </div>
        )}
        {comments.length === 0 ? (
          <p className="text-sm text-[#666]">まだコメントはありません</p>
        ) : (
          sortedComments.map((c) => {
            const likeState = commentLikes[c.id] || { count: 0, likedByMe: false };
            const isAccepted = question.acceptedCommentId === c.id;
            const canChoose = viewerUserId === question.userId;
            return (
              <div
                key={c.id}
                className={isAccepted ? "mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3" : "mb-3 rounded-xl border border-[var(--color-border)] bg-white p-3"}
              >
                <div className="mb-2 flex items-center gap-2">
                  <Link href={`/users/${c.userId}`} aria-label={`${c.authorName}のプロフィール`} className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-primary-light)] text-xs font-bold text-[var(--color-primary)]">
                    {c.authorAvatarUrl ? <img src={c.authorAvatarUrl} alt="" className="h-full w-full object-cover" /> : c.authorName[0]}
                  </Link>
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Link href={`/users/${c.userId}`} className="truncate text-sm font-semibold text-[#3a3a3a]">{c.authorName}</Link>
                    {c.isQuestionAuthor && <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">質問者</span>}
                    <time dateTime={c.createdAt} className="ml-auto shrink-0 text-xs text-[#666]">{formatRelativeTime(c.createdAt)}</time>
                  </div>
                </div>
                <div className="flex items-start justify-between gap-2 text-sm">
                  <p className="flex-1 whitespace-pre-wrap break-words text-[#3a3a3a]"><LinkifiedText text={c.body} /></p>
                  <button
                    onClick={() => handleCommentLike(c.id)}
                    disabled={commentLikeLoading[c.id]}
                    className="flex items-center gap-1 shrink-0 pt-0.5"
                    aria-label={likeState.likedByMe ? "いいねを取り消す" : "いいね"}
                    aria-pressed={likeState.likedByMe}
                  >
                    <Heart size={16} className="text-[var(--color-primary)]" fill={likeState.likedByMe ? "var(--color-primary)" : "none"} />
                    <span className="text-xs text-[#666]">{likeState.count}</span>
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  {isAccepted ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 size={14} />ベストアンサー
                    </span>
                  ) : <span />}
                  {canChoose && (
                    <button
                      type="button"
                      onClick={() => handleAcceptAnswer(isAccepted ? null : c.id)}
                      disabled={acceptingAnswer}
                      className="text-xs font-semibold text-[var(--color-primary)] disabled:opacity-50"
                    >
                      {isAccepted ? "選択を解除" : "役立った回答に選ぶ"}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* コメント入力欄(下部固定) */}
      <form
        onSubmit={handleCommentSubmit}
        className="sticky bottom-14 bg-white border-t border-[var(--color-border)] px-3 py-2"
      >
        <div className="flex items-center gap-2">
          <input
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="回答・コメントを書く"
            className="flex-1 border border-[var(--color-border)] rounded-full px-4 py-2 text-sm"
          />
          <button type="submit" className="text-[var(--color-primary)] font-semibold text-sm shrink-0">
            送信
          </button>
        </div>
        {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
      </form>
      {reportOpen && <ReportDialog reportedUserId={question.userId} questionId={question.id} targetLabel="この投稿" onClose={() => setReportOpen(false)} />}
    </div>
  );
}
