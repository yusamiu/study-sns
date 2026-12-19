"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ImageIcon, Send, ChevronLeft } from "lucide-react";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import Avatar from "@/components/Avatar";
type Message = {
  id: string;
  senderId: string;
  body: string | null;
  imageUrl: string | null;
  createdAt: string;
};

type PartnerInfo = {
  partnerId: string;
  partnerName: string;
  partnerAvatarUrl: string | null;
};

export default function ChatPage() {
  const { checking } = useRequireAuth();
  const params = useParams();
  const conversationId = params.id as string;

  const [messages, setMessages] = useState<Message[]>([]);
  const [myUserId, setMyUserId] = useState<string>("");
  const [partner, setPartner] = useState<PartnerInfo | null>(null);
  const [inputText, setInputText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/me")
      .then((res) => res.json())
      .then((data) => setMyUserId(data.id));

    fetch(`/api/conversations/${conversationId}`)
      .then((res) => res.json())
      .then((data: PartnerInfo) => setPartner(data));

    loadMessages();
  }, []);

  function loadMessages() {
    fetch(`/api/conversations/${conversationId}/messages`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data: Message[]) => setMessages(Array.isArray(data) ? data : []))
      .catch(() => setError("メッセージを読み込めませんでした"));
  }

  // 最新メッセージが見えるよう一番下へスクロール
  useEffect(() => {
    const el = messagesRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function handleSend() {
    if (!inputText.trim()) return;
    setError("");
    const res = await fetch(`/api/conversations/${conversationId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: inputText }),
    }).catch(() => null);
    if (!res?.ok) {
      const data = res ? await res.json().catch(() => null) : null;
      setError(data?.error ?? "メッセージを送信できませんでした");
      return;
    }
    setInputText("");
    loadMessages();
  }

  async function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError("");
    const formData = new FormData();
    formData.append("file", file);
    const uploadRes = await fetch("/api/upload", { method: "POST", body: formData }).catch(() => null);
    const uploadData = uploadRes ? await uploadRes.json().catch(() => null) : null;
    if (!uploadRes?.ok || !uploadData?.url) {
      setError(uploadData?.error ?? "画像を送信できませんでした");
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const res = await fetch(`/api/conversations/${conversationId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl: uploadData.url }),
    }).catch(() => null);
    if (!res?.ok) {
      const data = res ? await res.json().catch(() => null) : null;
      setError(data?.error ?? "画像を送信できませんでした");
    }

    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    loadMessages();
  }
  if (checking) {
    return <div className="text-center mt-10 text-[var(--color-text-secondary)]">読み込み中...</div>;
  }

  
  return (
    <div className="mx-auto flex h-full min-h-0 w-full min-w-0 max-w-[480px] flex-1 flex-col overflow-hidden bg-white">
      {/* ヘッダー(相手の情報) */}
      <div className="relative z-40 shrink-0 bg-white border-b border-[var(--color-border)] px-2 py-2 flex items-center gap-2">
        <Link href="/messages" aria-label="メッセージ一覧に戻る" className="flex h-9 w-9 shrink-0 items-center justify-center text-[#3a3a3a]">
          <ChevronLeft size={24} />
        </Link>
        {partner && (
          <Link href={`/users/${partner.partnerId}`} className="flex items-center gap-2">
            <Avatar src={partner.partnerAvatarUrl} name={partner.partnerName} className="h-9 w-9" />
            <span className="font-semibold text-sm">{partner.partnerName}</span>
          </Link>
        )}
      </div>

      <div ref={messagesRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
        {messages.length === 0 && (
          <p className="mt-10 text-center text-sm text-[var(--color-text-secondary)]">
            まだメッセージはありません。下の入力欄から最初のメッセージを送れます。
          </p>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex mb-2 ${m.senderId === myUserId ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[70%] px-3 py-2 rounded-2xl ${
                m.senderId === myUserId
                  ? "bg-[var(--color-primary)] text-white"
                  : "bg-[var(--color-primary-light)] text-[#14212e]"
              }`}
            >
              {m.body && <p className="text-sm">{m.body}</p>}
              {m.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={m.imageUrl}
                  alt="送信された画像"
                  className="mt-1 max-h-80 max-w-full rounded-lg object-contain"
                  onLoad={() => {
                    const el = messagesRef.current;
                    if (el) el.scrollTop = el.scrollHeight;
                  }}
                />
              )}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <p role="alert" className="shrink-0 bg-red-50 px-4 py-2 text-center text-sm font-semibold text-red-700">
          {error}
        </p>
      )}

      {/* 入力欄(画面下部に固定) */}
      <div className="chat-composer relative z-10 shrink-0 bg-white border-t border-[var(--color-border)] px-3 pt-2 flex items-center gap-2">
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          aria-label="画像を添付する"
          className="flex h-10 w-10 shrink-0 items-center justify-center text-[var(--color-primary)] disabled:opacity-50"
        >
          <ImageIcon size={24} />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleImageSelect}
        />
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="メッセージを入力..."
          className="flex-1 border border-[var(--color-border)] rounded-full px-4 py-2 text-sm"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) handleSend();
          }}
        />
        <button onClick={handleSend} aria-label="メッセージを送信する" className="flex h-10 w-10 shrink-0 items-center justify-center text-[var(--color-primary)]">
          <Send size={22} />
        </button>
      </div>
    </div>
  );
}