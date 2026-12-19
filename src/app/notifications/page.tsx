"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { formatRelativeTime } from "@/lib/formatRelativeTime";
import Avatar from "@/components/Avatar";
import {
  ChevronRight,
  Heart,
  MessageCircle,
  Repeat2,
  UserPlus,
  UserRound,
  type LucideIcon,
} from "lucide-react";

type Notification = {
  id: string;
  type: "follow" | "follow_request" | "like_question" | "comment" | "like_comment" | "repost";
  questionId: string | null;
  questionTitle: string | null;
  commentId: string | null;
  isRead: boolean;
  createdAt: string;
  fromUserId: string;
  fromUserName: string;
  fromUserAvatarUrl: string | null;
};

const TYPE_ICON: Record<Notification["type"], { icon: LucideIcon; className: string }> = {
  follow: { icon: UserRound, className: "bg-blue-100 text-blue-700" },
  follow_request: { icon: UserPlus, className: "bg-violet-100 text-violet-700" },
  like_question: { icon: Heart, className: "bg-pink-100 text-pink-600" },
  comment: { icon: MessageCircle, className: "bg-sky-100 text-sky-700" },
  like_comment: { icon: Heart, className: "bg-pink-100 text-pink-600" },
  repost: { icon: Repeat2, className: "bg-emerald-100 text-emerald-700" },
};

const TYPE_TEXT: Record<Notification["type"], string> = {
  follow: "があなたをフォローしました",
  follow_request: "からフォローリクエストが届いています",
  like_question: "があなたの質問にいいねしました",
  comment: "があなたの質問にコメントしました",
  like_comment: "があなたのコメントにいいねしました",
  repost: "があなたの質問をリポストしました",
};

export default function NotificationsPage() {
  const { checking } = useRequireAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/notifications")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        setNotifications(Array.isArray(data) ? data : []);
        setLoading(false);
      });
    // 開いたら未読を全部既読にする
    fetch("/api/notifications", { method: "PATCH" });
  }, []);

  if (checking || loading) {
    return <div className="text-center mt-10 text-[var(--color-text-secondary)]">読み込み中...</div>;
  }

  function linkFor(n: Notification) {
    if (n.type === "follow_request") return "/follow-requests";
    if (n.type === "follow") return `/users/${n.fromUserId}`;
    if (n.questionId) return `/questions/${n.questionId}`;
    return "#";
  }

  return (
    <div className="max-w-[480px] mx-auto min-h-screen bg-white">
      <div className="sticky top-0 z-40 bg-white border-b border-[var(--color-border)] px-4 py-3">
        <h1 className="text-lg font-bold">通知</h1>
      </div>

      {notifications.length === 0 ? (
        <p className="text-center text-[var(--color-text-secondary)] mt-10">まだ通知はありません</p>
      ) : (
        notifications.map((n) => (
          <Link key={n.id} href={linkFor(n)} aria-label={`${n.fromUserName}${TYPE_TEXT[n.type]}${n.isRead ? "" : "（未読）"}`}>
            <div
              className={`flex items-center gap-3 border-b border-[var(--color-border)] px-4 py-3 ${
                !n.isRead ? "bg-[var(--color-primary-light)]" : ""
              }`}
            >
              <span className="relative shrink-0">
                <Avatar src={n.fromUserAvatarUrl} name={n.fromUserName} className="h-10 w-10" />
                {(() => {
                  const { icon: TypeIcon, className } = TYPE_ICON[n.type];
                  return (
                    <span
                      aria-hidden="true"
                      className={`absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full ring-2 ring-white ${className}`}
                    >
                      <TypeIcon size={11} strokeWidth={2.5} />
                    </span>
                  );
                })()}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-sm ${!n.isRead ? "font-medium" : ""}`}>
                  <span className="font-semibold">{n.fromUserName}</span>
                  {TYPE_TEXT[n.type]}
                </p>
                {n.questionTitle && (
                  <span className="mt-0.5 block truncate text-xs text-[var(--color-text-secondary)]">
                    「{n.questionTitle}」
                  </span>
                )}
                <time dateTime={n.createdAt} className="mt-0.5 block text-xs text-[var(--color-text-secondary)]">
                  {formatRelativeTime(n.createdAt)}
                </time>
              </div>
              {!n.isRead && (
                <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--color-primary)]">
                  <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[var(--color-primary)]" />
                  未読
                </span>
              )}
              <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-[var(--color-text-secondary)]" />
            </div>
          </Link>
        ))
      )}
    </div>
  );
}