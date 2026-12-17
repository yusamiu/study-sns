"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { X, Heart } from "lucide-react";
import LinkifiedText from "@/components/LinkifiedText";
import { formatRelativeTime } from "@/lib/formatRelativeTime";

type Comment = {
  id: string;
  userId: string;
  body: string;
  createdAt: string;
  likeCount: number;
  likedByMe: boolean;
  authorName: string;
  authorAvatarUrl: string | null;
  isQuestionAuthor: boolean;
};

export default function CommentSheet({
  questionId,
  onClose,
}: {
  questionId: string;
  onClose: () => void;
}) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);
  const [likingIds, setLikingIds] = useState<Set<string>>(new Set());
  const [sortOrder, setSortOrder] = useState<"newest" | "likes">("newest");

  useEffect(() => {
    loadComments();
  }, []);

  function loadComments() {
    fetch(`/api/questions/${questionId}/comments`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setComments(Array.isArray(data) ? data : []));
  }

  async function handlePost() {
    if (!text.trim() || posting) return;
    setPosting(true);
    await fetch(`/api/questions/${questionId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: text }),
    });
    setText("");
    loadComments();
    setPosting(false);
  }

  async function handleCommentLike(commentId: string) {
    if (likingIds.has(commentId)) return;
    setLikingIds((prev) => new Set(prev).add(commentId));
    await fetch(`/api/comments/${commentId}/like`, { method: "POST" });
    const refreshed = await fetch(`/api/comments/${commentId}/like`).then((r) => r.json());
    setComments((prev) =>
      prev.map((c) =>
        c.id === commentId
          ? { ...c, likeCount: refreshed.count, likedByMe: refreshed.likedByMe }
          : c
      )
    );
    setLikingIds((prev) => {
      const next = new Set(prev);
      next.delete(commentId);
      return next;
    });
  }

  const sortedComments = [...comments].sort((a, b) => {
    if (sortOrder === "likes" && b.likeCount !== a.likeCount) return b.likeCount - a.likeCount;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return (
    <div className="fixed inset-0 z-[200] flex items-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      <div className="relative w-full max-w-[480px] mx-auto bg-white rounded-t-2xl h-[75dvh] max-h-[calc(100dvh-env(safe-area-inset-top,0px))] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)] shrink-0">
          <span className="font-semibold text-sm">コメント</span>
          <button onClick={onClose} aria-label="コメントを閉じる">
            <X size={22} className="text-[#3a3a3a]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {comments.length > 0 && (
            <div role="group" aria-label="コメントの並び順" className="mb-3 flex items-center gap-2">
              <span className="text-xs text-[#666]">並び順</span>
              <button type="button" onClick={() => setSortOrder("newest")} aria-pressed={sortOrder === "newest"} className={`rounded-full px-3 py-1 text-xs ${sortOrder === "newest" ? "bg-[var(--color-primary)] text-white" : "bg-[#f2f2f2] text-[#3a3a3a]"}`}>新着順</button>
              <button type="button" onClick={() => setSortOrder("likes")} aria-pressed={sortOrder === "likes"} className={`rounded-full px-3 py-1 text-xs ${sortOrder === "likes" ? "bg-[var(--color-primary)] text-white" : "bg-[#f2f2f2] text-[#3a3a3a]"}`}>いいね順</button>
            </div>
          )}
          {comments.length === 0 ? (
            <p className="text-center text-[#666] text-sm mt-6">まだコメントはありません</p>
          ) : (
            sortedComments.map((c) => (
              <div key={c.id} className="mb-4 text-sm">
                <div className="mb-2 flex items-center gap-2">
                  <Link href={`/users/${c.userId}`} aria-label={`${c.authorName}のプロフィール`} className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-primary-light)] text-xs font-bold text-[var(--color-primary)]">
                    {c.authorAvatarUrl ? <img src={c.authorAvatarUrl} alt="" className="h-full w-full object-cover" /> : c.authorName[0]}
                  </Link>
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Link href={`/users/${c.userId}`} className="truncate font-semibold text-[#3a3a3a]">{c.authorName}</Link>
                    {c.isQuestionAuthor && <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">質問者</span>}
                    <time dateTime={c.createdAt} className="ml-auto shrink-0 text-xs text-[#666]">{formatRelativeTime(c.createdAt)}</time>
                  </div>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <p className="flex-1 whitespace-pre-wrap break-words"><LinkifiedText text={c.body} /></p>
                  <button
                    onClick={() => handleCommentLike(c.id)}
                    className="flex items-center gap-1 shrink-0 pt-0.5"
                    aria-label={c.likedByMe ? "いいねを取り消す" : "いいね"}
                    aria-pressed={c.likedByMe}
                  >
                    <Heart size={16} className="text-[var(--color-primary)]" fill={c.likedByMe ? "var(--color-primary)" : "none"} />
                    {c.likeCount > 0 && <span className="text-xs text-[#666]">{c.likeCount}</span>}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="border-t border-[var(--color-border)] px-3 py-2 flex items-center gap-2 shrink-0 bg-white">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="コメントを入力..."
            className="flex-1 border border-[var(--color-border)] rounded-full px-4 py-2 text-sm"
            onKeyDown={(e) => {
              if (e.key === "Enter") handlePost();
            }}
          />
          <button
            onClick={handlePost}
            disabled={posting}
            className="text-[var(--color-primary)] font-semibold text-sm shrink-0"
          >
            送信
          </button>
        </div>
      </div>
    </div>
  );
}
