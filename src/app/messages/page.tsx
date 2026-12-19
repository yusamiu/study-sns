"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { useRequireAuth } from "@/hooks/useRequireAuth";

type ConversationSummary = {
  conversationId: string;
  partnerId: string;
  partnerName: string;
  latestMessageBody: string | null;
  latestMessageAt: string;
  unreadCount: number;
};

function formatMessageTime(value: string) {
  const date = new Date(value);
  const now = new Date();
  const time = date.toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === now.toDateString()) return `今日 ${time}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return `昨日 ${time}`;
  return `${date.getMonth() + 1}/${date.getDate()} ${time}`;
}

export default function MessagesPage() {
  const { checking } = useRequireAuth();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    fetch("/api/conversations")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        setConversations(Array.isArray(data) ? data : []);
        setLoading(false);
      });
  }, []);

  if (checking || loading) {
    return <div className="text-center mt-10 text-[var(--color-text-secondary)]">読み込み中...</div>;
  }
  const filteredConversations = conversations.filter((conversation) =>
    `${conversation.partnerName} ${conversation.latestMessageBody ?? ""}`
      .toLocaleLowerCase()
      .includes(searchTerm.trim().toLocaleLowerCase())
  );

  return (
    <div className="max-w-[480px] mx-auto min-h-screen bg-white">
      {/* ヘッダー */}
      <div className="sticky top-0 z-40 bg-white border-b border-[var(--color-border)] px-4 py-3">
        <h1 className="text-lg font-bold">メッセージ</h1>
      </div>

      <div className="px-4 py-3">
        <label htmlFor="conversation-search" className="sr-only">会話を検索</label>
        <div className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] px-3">
          <Search size={18} aria-hidden="true" className="shrink-0 text-[var(--color-text-secondary)]" />
          <input
            id="conversation-search"
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="相手やメッセージを検索"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none"
          />
        </div>
      </div>

      {/* 会話一覧 */}
      {filteredConversations.length === 0 ? (
        <p className="text-center text-[var(--color-text-secondary)] mt-10">
          {searchTerm.trim() ? "検索に一致する会話はありません" : "まだ会話がありません"}
        </p>
      ) : (
        filteredConversations.map((c) => (
          <Link key={c.conversationId} href={`/messages/${c.conversationId}`}>
            <div className="flex items-center gap-3 px-4 py-3 hover:bg-[var(--color-primary-light)]">
              <div className="w-14 h-14 rounded-full bg-[var(--color-primary-light)] flex items-center justify-center text-lg font-bold text-[var(--color-primary)] shrink-0">
                {c.partnerName[0]}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="truncate font-semibold text-sm">{c.partnerName}</div>
                  <time dateTime={c.latestMessageAt} className="shrink-0 text-xs text-[var(--color-text-secondary)]">{formatMessageTime(c.latestMessageAt)}</time>
                </div>
                <div className="text-sm text-[var(--color-text-secondary)] truncate">
                  {c.latestMessageBody ?? "画像を送信しました"}
                </div>
              </div>
              {c.unreadCount > 0 && (
                <span aria-label={`未読${c.unreadCount}件`} className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] px-2 text-xs font-bold text-white">
                  {c.unreadCount > 99 ? "99+" : c.unreadCount}
                </span>
              )}
            </div>
          </Link>
        ))
      )}
    </div>
  );
}
