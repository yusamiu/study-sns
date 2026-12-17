"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRequireAuth } from "@/hooks/useRequireAuth";

type Notification = {
  id: string;
  type: "follow" | "follow_request" | "like_question" | "comment" | "like_comment";
  questionId: string | null;
  commentId: string | null;
  isRead: boolean;
  createdAt: string;
  fromUserId: string;
  fromUserName: string;
  fromUserAvatarUrl: string | null;
};

const TYPE_TEXT: Record<Notification["type"], string> = {
  follow: "があなたをフォローしました",
  follow_request: "からフォローリクエストが届いています",
  like_question: "があなたの質問にいいねしました",
  comment: "があなたの質問にコメントしました",
  like_comment: "があなたのコメントにいいねしました",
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
    return <div className="text-center mt-10 text-[#666]">読み込み中...</div>;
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
        <h1 className="text-lg font-bold">お知らせ</h1>
      </div>

      {notifications.length === 0 ? (
        <p className="text-center text-[#666] mt-10">まだ通知はありません</p>
      ) : (
        notifications.map((n) => (
          <Link key={n.id} href={linkFor(n)}>
            <div
              className={`flex items-center gap-3 px-4 py-3 ${
                !n.isRead ? "bg-[var(--color-primary-light)]" : ""
              }`}
            >
              <div className="w-10 h-10 rounded-full bg-[var(--color-primary-light)] flex items-center justify-center text-sm font-bold text-[var(--color-primary)] overflow-hidden shrink-0">
                {n.fromUserAvatarUrl ? (
                  <img src={n.fromUserAvatarUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  n.fromUserName[0]
                )}
              </div>
              <p className="text-sm">
                <span className="font-semibold">{n.fromUserName}</span>
                {TYPE_TEXT[n.type]}
              </p>
            </div>
          </Link>
        ))
      )}
    </div>
  );
}