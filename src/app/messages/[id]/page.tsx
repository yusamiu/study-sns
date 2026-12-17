"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ImageIcon, Send, ChevronLeft } from "lucide-react";
import { useRequireAuth } from "@/hooks/useRequireAuth";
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
  const fileInputRef = useRef<HTMLInputElement>(null);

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
      .then((res) => res.json())
      .then((data: Message[]) => setMessages(data));
  }

  async function handleSend() {
    if (!inputText.trim()) return;
    await fetch(`/api/conversations/${conversationId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: inputText }),
    });
    setInputText("");
    loadMessages();
  }

  async function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    const uploadRes = await fetch("/api/upload", { method: "POST", body: formData });
    const uploadData = await uploadRes.json();

    await fetch(`/api/conversations/${conversationId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl: uploadData.url }),
    });

    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    loadMessages();
  }
  if (checking) {
    return <div className="text-center mt-10 text-[#666]">読み込み中...</div>;
  }

  
  return (
    <div className="w-full max-w-[480px] h-full min-h-0 mx-auto bg-white flex flex-col overflow-hidden">
      {/* ヘッダー(相手の情報) */}
      <div className="relative z-40 shrink-0 bg-white border-b border-[var(--color-border)] px-2 py-2 flex items-center gap-2">
        <Link href="/messages" aria-label="メッセージ一覧に戻る" className="flex h-9 w-9 shrink-0 items-center justify-center text-[#3a3a3a]">
          <ChevronLeft size={24} />
        </Link>
        {partner && (
          <Link href={`/users/${partner.partnerId}`} className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-full bg-[var(--color-primary-light)] flex items-center justify-center text-sm font-bold text-[var(--color-primary)] overflow-hidden shrink-0">
              {partner.partnerAvatarUrl ? (
                <img src={partner.partnerAvatarUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                partner.partnerName[0]
              )}
            </div>
            <span className="font-semibold text-sm">{partner.partnerName}</span>
          </Link>
        )}
      </div>

      <div className="flex-1 min-h-0 px-4 py-3 overflow-y-auto overscroll-contain">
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
                <img src={m.imageUrl} alt="" className="max-w-full rounded-lg mt-1" />
              )}
            </div>
          </div>
        ))}
      </div>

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
            if (e.key === "Enter") handleSend();
          }}
        />
        <button onClick={handleSend} aria-label="メッセージを送信する" className="flex h-10 w-10 shrink-0 items-center justify-center text-[var(--color-primary)]">
          <Send size={22} />
        </button>
      </div>
    </div>
  );
}