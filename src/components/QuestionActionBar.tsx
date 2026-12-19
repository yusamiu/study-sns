"use client";

import { useEffect, useRef, useState } from "react";
import { BarChart3, Bookmark, Heart, MessageCircle, Repeat2, Share } from "lucide-react";

export type QuestionActionState = {
  commentCount: number;
  repostCount: number;
  repostedByMe: boolean;
  likeCount: number;
  likedByMe: boolean;
  viewCount: number;
  bookmarkedByMe: boolean;
};

/** X風の短縮表記。1000以上は 1.2K、100万以上は 1.2M。 */
export function formatActionCount(count: number): string {
  if (count < 1000) return String(count);
  if (count < 1_000_000) {
    const value = count / 1000;
    return `${value >= 100 ? Math.round(value) : value.toFixed(1).replace(/\.0$/, "")}K`;
  }
  const value = count / 1_000_000;
  return `${value >= 100 ? Math.round(value) : value.toFixed(1).replace(/\.0$/, "")}M`;
}

type ActionKind = "comment" | "repost" | "like" | "views" | "bookmark" | "share";

const HOVER_STYLES: Record<ActionKind, string> = {
  comment: "hover:text-[var(--color-primary)]",
  repost: "hover:text-emerald-600",
  like: "hover:text-pink-600",
  views: "hover:text-[var(--color-primary)]",
  bookmark: "hover:text-[var(--color-primary)]",
  share: "hover:text-[var(--color-primary)]",
};

const HOVER_BG_STYLES: Record<ActionKind, string> = {
  comment: "group-hover:bg-blue-100/70 group-active:bg-blue-100",
  repost: "group-hover:bg-emerald-100/70 group-active:bg-emerald-100",
  like: "group-hover:bg-pink-100/70 group-active:bg-pink-100",
  views: "group-hover:bg-blue-100/70 group-active:bg-blue-100",
  bookmark: "group-hover:bg-blue-100/70 group-active:bg-blue-100",
  share: "group-hover:bg-blue-100/70 group-active:bg-blue-100",
};

function ActionButton({
  kind,
  label,
  count,
  active = false,
  activeClassName = "",
  disabled = false,
  onClick,
  children,
}: {
  kind: ActionKind;
  label: string;
  count?: number;
  active?: boolean;
  activeClassName?: string;
  disabled?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  const content = (
    <>
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-full transition-all duration-150 group-active:scale-90 ${HOVER_BG_STYLES[kind]}`}
      >
        {children}
      </span>
      {count !== undefined && (
        <span className="-ml-1 pr-1 text-[13px] leading-none tabular-nums">
          {formatActionCount(count)}
        </span>
      )}
    </>
  );
  const className = `group flex min-h-10 min-w-10 shrink-0 items-center justify-center text-[#536471] transition-colors disabled:opacity-60 ${HOVER_STYLES[kind]} ${active ? activeClassName : ""}`;

  // 閲覧数のように押せないものはボタンにしない。
  if (!onClick) {
    return (
      <span role="img" aria-label={label} title={label} className={className}>
        {content}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={kind === "repost" || kind === "like" || kind === "bookmark" ? active : undefined}
      className={className}
    >
      {content}
    </button>
  );
}

/**
 * X風の投稿アクションバー。
 * コメント / リポスト / いいね / 閲覧数 / ブックマーク / 共有 を横一列に並べる。
 * いいね・リポスト・ブックマークは楽観的更新し、失敗したら元に戻す。
 */
export default function QuestionActionBar({
  questionId,
  shareTitle,
  state,
  onStateChange,
  onCommentClick,
}: {
  questionId: string;
  shareTitle: string;
  state: QuestionActionState;
  onStateChange: (patch: Partial<QuestionActionState>) => void;
  onCommentClick: () => void;
}) {
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    };
  }, []);

  function showNotice(message: string) {
    setNotice(message);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 2500);
  }

  async function toggle(
    kind: "like" | "repost" | "bookmark",
    optimistic: Partial<QuestionActionState>,
    rollback: Partial<QuestionActionState>,
    request: () => Promise<Response>,
    applyResult: (data: Record<string, unknown>) => Partial<QuestionActionState>
  ) {
    if (busy.has(kind)) return;
    setBusy((prev) => new Set(prev).add(kind));
    onStateChange(optimistic);
    try {
      const response = await request();
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        onStateChange(rollback);
        showNotice("操作できませんでした");
        return;
      }
      onStateChange(applyResult(data as Record<string, unknown>));
    } catch {
      onStateChange(rollback);
      showNotice("通信に失敗しました");
    } finally {
      setBusy((prev) => {
        const next = new Set(prev);
        next.delete(kind);
        return next;
      });
    }
  }

  function handleLike() {
    const nextLiked = !state.likedByMe;
    void toggle(
      "like",
      { likedByMe: nextLiked, likeCount: Math.max(0, state.likeCount + (nextLiked ? 1 : -1)) },
      { likedByMe: state.likedByMe, likeCount: state.likeCount },
      () => fetch(`/api/questions/${questionId}/like`, { method: "POST" }),
      (data) => ({
        likedByMe: Boolean(data.liked),
        likeCount: typeof data.count === "number" ? data.count : state.likeCount,
      })
    );
  }

  function handleRepost() {
    const nextReposted = !state.repostedByMe;
    void toggle(
      "repost",
      { repostedByMe: nextReposted, repostCount: Math.max(0, state.repostCount + (nextReposted ? 1 : -1)) },
      { repostedByMe: state.repostedByMe, repostCount: state.repostCount },
      () => fetch(`/api/questions/${questionId}/repost`, { method: "POST" }),
      (data) => ({
        repostedByMe: Boolean(data.reposted),
        repostCount: typeof data.count === "number" ? data.count : state.repostCount,
      })
    );
  }

  function handleBookmark() {
    const nextBookmarked = !state.bookmarkedByMe;
    void toggle(
      "bookmark",
      { bookmarkedByMe: nextBookmarked },
      { bookmarkedByMe: state.bookmarkedByMe },
      () =>
        fetch(`/api/questions/${questionId}/bookmark`, {
          method: nextBookmarked ? "POST" : "DELETE",
        }),
      (data) => ({ bookmarkedByMe: Boolean(data.bookmarkedByMe) })
    );
  }

  async function handleShare() {
    const url = `${window.location.origin}/questions/${questionId}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, url });
        return;
      } catch (error) {
        // ユーザーが共有をキャンセルした場合は何もしない。
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showNotice("リンクをコピーしました");
    } catch {
      showNotice("リンクをコピーできませんでした");
    }
  }

  return (
    <div className="relative">
      <div className="flex items-center justify-between">
        <ActionButton
          kind="comment"
          label={`コメント ${state.commentCount}件`}
          count={state.commentCount}
          onClick={onCommentClick}
        >
          <MessageCircle size={19} strokeWidth={1.8} />
        </ActionButton>
        <ActionButton
          kind="repost"
          label={state.repostedByMe ? `リポストを取り消す（${state.repostCount}件）` : `リポストする（${state.repostCount}件）`}
          count={state.repostCount}
          active={state.repostedByMe}
          activeClassName="text-emerald-600"
          disabled={busy.has("repost")}
          onClick={handleRepost}
        >
          <Repeat2 size={20} strokeWidth={state.repostedByMe ? 2.4 : 1.8} />
        </ActionButton>
        <ActionButton
          kind="like"
          label={state.likedByMe ? `いいねを取り消す（${state.likeCount}件）` : `いいねする（${state.likeCount}件）`}
          count={state.likeCount}
          active={state.likedByMe}
          activeClassName="text-pink-600"
          disabled={busy.has("like")}
          onClick={handleLike}
        >
          <Heart
            size={19}
            strokeWidth={1.8}
            fill={state.likedByMe ? "currentColor" : "none"}
            className="transition-transform duration-150"
          />
        </ActionButton>
        <ActionButton kind="views" label={`閲覧数 ${state.viewCount}回`} count={state.viewCount}>
          <BarChart3 size={19} strokeWidth={1.8} />
        </ActionButton>
        <ActionButton
          kind="bookmark"
          label={state.bookmarkedByMe ? "ブックマークを解除" : "ブックマークする"}
          active={state.bookmarkedByMe}
          activeClassName="text-[var(--color-primary)]"
          disabled={busy.has("bookmark")}
          onClick={handleBookmark}
        >
          <Bookmark size={19} strokeWidth={1.8} fill={state.bookmarkedByMe ? "currentColor" : "none"} />
        </ActionButton>
        <ActionButton kind="share" label="共有する" onClick={handleShare}>
          <Share size={18} strokeWidth={1.8} />
        </ActionButton>
      </div>
      <span aria-live="polite" className="sr-only">
        {notice}
      </span>
      {notice && (
        <span className="absolute -top-8 right-0 rounded-full bg-[#14212e] px-3 py-1.5 text-xs font-medium text-white shadow-md">
          {notice}
        </span>
      )}
    </div>
  );
}
