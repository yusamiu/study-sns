"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Ban, CheckCircle2, ChevronLeft, Flag, Heart, Link2, MoreHorizontal, Pencil, Trash2, X } from "lucide-react";
import ReportDialog from "@/components/ReportDialog";
import LinkifiedText from "@/components/LinkifiedText";
import Avatar from "@/components/Avatar";
import QuestionActionBar, { type QuestionActionState } from "@/components/QuestionActionBar";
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
  likeCount: number;
  likedByMe: boolean;
  commentCount: number;
  repostCount: number;
  repostedByMe: boolean;
  viewCount: number;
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
  const [commentLikes, setCommentLikes] = useState<Record<string, CommentLikeState>>({});
  const [commentLikeLoading, setCommentLikeLoading] = useState<Record<string, boolean>>({});
  const [acceptingAnswer, setAcceptingAnswer] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [blockingAuthor, setBlockingAuthor] = useState(false);
  const [commentSortOrder, setCommentSortOrder] = useState<CommentSortOrder>("newest");
  const [savedNotice, setSavedNotice] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const commentInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("edited") !== "1") return;
    const timer = setTimeout(() => setSavedNotice(true), 0);
    return () => clearTimeout(timer);
  }, []);

  function loadCommentLike(commentId: string) {
    fetch(`/api/comments/${commentId}/like`)
      .then((res) => res.json())
      .then((likeData) => {
        setCommentLikes((prev) => ({ ...prev, [commentId]: likeData }));
      });
  }

  function loadData() {
    // 閲覧数はセッション内で初めて開いたときだけ数える（リロード連打対策）。
    let viewParam = "";
    try {
      const viewedKey = `stuns-viewed:${id}`;
      if (!window.sessionStorage.getItem(viewedKey)) {
        window.sessionStorage.setItem(viewedKey, "1");
        viewParam = "?view=1";
      }
    } catch {
      // sessionStorageが使えない環境では閲覧数を数えない。
    }
    fetch(`/api/questions/${id}${viewParam}`)
      .then((res) => res.json())
      .then((data) => {
        if (!data.question) return;
        setQuestion({ ...data.question, bookmarkedByMe: Boolean(data.bookmarkedByMe) });
        setComments(data.comments);
        setViewerUserId(data.viewerUserId ?? null);
        data.comments.forEach((c: Comment) => loadCommentLike(c.id));
      });
  }

  function focusCommentInput() {
    commentInputRef.current?.focus({ preventScroll: true });
  }

  function updateQuestionAction(patch: Partial<QuestionActionState>) {
    setQuestion((current) => (current ? { ...current, ...patch } : current));
  }

  useEffect(() => {
    loadData();
  }, [id]);

  useEffect(() => {
    if (!question || window.location.hash !== "#comment") return;
    const timer = setTimeout(() => focusCommentInput(), 100);
    return () => clearTimeout(timer);
    // questionが読み込まれた直後だけ実行する
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id]);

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
    return <p className="text-center mt-10 text-[var(--color-text-secondary)]">読み込み中...</p>;
  }

  const sortedComments = [...comments].sort((a, b) => {
    const aLikes = commentLikes[a.id]?.count ?? 0;
    const bLikes = commentLikes[b.id]?.count ?? 0;
    if (commentSortOrder === "likes" && aLikes !== bLikes) return bLikes - aLikes;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return (
    <div className="max-w-[480px] mx-auto min-h-screen bg-white pb-20">
      {/* ヘッダー */}
      <div className="sticky top-0 z-40 bg-white border-b border-[var(--color-border)] px-2 py-2 flex items-center gap-2">
        <button
          onClick={() => router.back()}
          aria-label="前の画面に戻る"
          className="w-8 h-8 rounded-full bg-[var(--color-primary-light)] flex items-center justify-center"
        >
          <ChevronLeft size={20} className="text-[var(--color-primary)]" />
        </button>
        <h1 className="text-sm font-semibold">質問</h1>{copied && <span role="status" className="text-xs font-semibold text-emerald-700">リンクをコピーしました</span>}
        {viewerUserId && (
          <div className="relative ml-auto">
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="投稿のメニュー"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#3a3a3a] hover:bg-[var(--color-primary-light)]"
            >
              <MoreHorizontal size={20} />
            </button>
            {menuOpen && (
              <>
                <button type="button" aria-label="メニューを閉じる" className="fixed inset-0 z-40 cursor-default" onClick={() => setMenuOpen(false)} />
                <div role="menu" className="absolute right-0 top-10 z-50 w-52 overflow-hidden rounded-xl border border-[var(--color-border)] bg-white shadow-lg">
                  <button type="button" role="menuitem" onClick={async () => { try { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setError("リンクをコピーできませんでした"); } setMenuOpen(false); }} className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold hover:bg-[var(--color-primary-light)]">
                    <Link2 size={16} />リンクをコピー
                  </button>
                  {viewerUserId === question.userId ? (
                    <>
                      <Link href={`/questions/${id}/edit`} role="menuitem" className="flex items-center gap-2 px-4 py-3 text-sm font-semibold hover:bg-[var(--color-primary-light)]">
                        <Pencil size={16} />編集
                      </Link>
                      <button type="button" role="menuitem" disabled={deleting} onClick={() => { setMenuOpen(false); handleDelete(); }} className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                        <Trash2 size={16} />{deleting ? "削除中..." : "削除"}
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setReportOpen(true); }} className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold hover:bg-[var(--color-primary-light)]">
                        <Flag size={16} />通報
                      </button>
                      <button type="button" role="menuitem" disabled={blockingAuthor} onClick={() => { setMenuOpen(false); handleBlockAuthor(); }} className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                        <Ban size={16} />{blockingAuthor ? "処理中..." : "ブロック"}
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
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
          <Avatar src={question.authorAvatarUrl} name={question.authorName} className="h-9 w-9" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-[#3a3a3a]">{question.authorName}</span>
            <span className="block text-xs text-[var(--color-text-secondary)]">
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
          <span className="inline-flex items-center gap-1 mt-2 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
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

        <div className="mt-2 border-t border-[var(--color-border)] pt-1">
          <QuestionActionBar
            questionId={question.id}
            shareTitle={question.title}
            state={question}
            onStateChange={updateQuestionAction}
            onCommentClick={focusCommentInput}
          />
        </div>
      </div>

      <div className="border-t border-[var(--color-border)]" />

      {/* コメント一覧 */}
      <div className="px-4 py-3">
        <h3 className="text-sm font-semibold mb-3">回答・コメント({comments.length})</h3>
        {comments.length > 0 && (
          <div role="group" aria-label="コメントの並び順" className="mb-3 flex items-center gap-2">
            <span className="text-xs text-[var(--color-text-secondary)]">並び順</span>
            <button type="button" onClick={() => setCommentSortOrder("newest")} aria-pressed={commentSortOrder === "newest"} className={`rounded-full px-3 py-1 text-xs ${commentSortOrder === "newest" ? "bg-[var(--color-primary)] text-white" : "bg-[#f2f2f2] text-[#3a3a3a]"}`}>新着順</button>
            <button type="button" onClick={() => setCommentSortOrder("likes")} aria-pressed={commentSortOrder === "likes"} className={`rounded-full px-3 py-1 text-xs ${commentSortOrder === "likes" ? "bg-[var(--color-primary)] text-white" : "bg-[#f2f2f2] text-[#3a3a3a]"}`}>いいね順</button>
          </div>
        )}
        {comments.length === 0 ? (
          <p className="text-sm text-[var(--color-text-secondary)]">まだ回答・コメントはありません。分かることがあれば答えてみましょう。</p>
        ) : (
          sortedComments.map((c) => {
            const likeState = commentLikes[c.id] || { count: 0, likedByMe: false };
            const isAccepted = question.acceptedCommentId === c.id;
            const canChoose = viewerUserId === question.userId;
            return (
              <div
                key={c.id}
                className={isAccepted ? "mb-3 rounded-xl border-2 border-emerald-500 bg-emerald-50 p-3 shadow-sm" : "mb-3 rounded-xl border border-[var(--color-border)] bg-white p-3"}
              >
                <div className="mb-2 flex items-center gap-2">
                  <Link href={`/users/${c.userId}`} aria-label={`${c.authorName}のプロフィール`} className="shrink-0">
                    <Avatar src={c.authorAvatarUrl} name={c.authorName} className="h-8 w-8" textClassName="text-xs" />
                  </Link>
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Link href={`/users/${c.userId}`} className="truncate text-sm font-semibold text-[#3a3a3a]">{c.authorName}</Link>
                    {c.isQuestionAuthor && <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">質問者</span>}
                    <time dateTime={c.createdAt} className="ml-auto shrink-0 text-xs text-[var(--color-text-secondary)]">{formatRelativeTime(c.createdAt)}</time>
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
                    <span className="text-xs text-[var(--color-text-secondary)]">{likeState.count}</span>
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  {isAccepted ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white">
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

      {/* コメント入力欄(下部ナビの上に固定) */}
      <form
        onSubmit={handleCommentSubmit}
        className="fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom,0px))] z-40 mx-auto w-full max-w-[480px] border-t border-[var(--color-border)] bg-white px-3 py-2"
      >
        <div className="flex items-center gap-2">
          <input
            ref={commentInputRef}
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="回答・コメントを書く"
            aria-label="回答・コメントを書く"
            className="min-w-0 flex-1 rounded-full border border-[var(--color-border)] bg-[var(--color-primary-light)] px-4 py-2.5 text-sm outline-none focus:border-[var(--color-primary)] focus:bg-white"
          />
          <button
            type="submit"
            disabled={!newComment.trim()}
            className="flex min-h-10 shrink-0 items-center rounded-full bg-[var(--color-primary)] px-4 text-sm font-semibold text-white disabled:bg-[#c7d7f5]"
          >
            送信
          </button>
        </div>
        {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
      </form>
      {reportOpen && <ReportDialog reportedUserId={question.userId} questionId={question.id} targetLabel="この投稿" onClose={() => setReportOpen(false)} />}
    </div>
  );
}
