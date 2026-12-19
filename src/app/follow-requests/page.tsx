"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRequireAuth } from "@/hooks/useRequireAuth";

type FollowRequest = {
  followId: string;
  fromUserId: string;
  fromUserName: string;
  createdAt: string;
};

export default function FollowRequestsPage() {
  const { checking } = useRequireAuth();
  const router = useRouter();
  const [requests, setRequests] = useState<FollowRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadRequests();
  }, []);

  function loadRequests() {
    fetch("/api/follow-requests")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        setRequests(Array.isArray(data) ? data : []);
        setLoading(false);
      });
  }

  async function handleAction(followId: string, action: "accept" | "reject") {
    await fetch(`/api/follow-requests/${followId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    loadRequests();
  }

  if (checking || loading) {
    return <div className="text-center mt-10 text-[var(--color-text-secondary)]">読み込み中...</div>;
  }

  return (
    <div className="max-w-[480px] mx-auto min-h-screen bg-white">
      <div className="sticky top-0 z-40 bg-white border-b border-[var(--color-border)] px-2 py-2 flex items-center gap-2">
        <button onClick={() => router.back()} aria-label="前の画面に戻る" className="flex h-9 w-9 items-center justify-center">
          <ChevronLeft size={24} className="text-[#3a3a3a]" />
        </button>
        <h1 className="text-sm font-semibold">フォローリクエスト</h1>
      </div>

      {requests.length === 0 ? (
        <p className="text-center text-[var(--color-text-secondary)] mt-10 text-sm">届いている申請はありません</p>
      ) : (
        requests.map((r) => (
          <div key={r.followId} className="flex items-center justify-between gap-2 px-4 py-3">
            <Link href={`/users/${r.fromUserId}`} className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-[var(--color-primary-light)] flex items-center justify-center text-sm font-bold text-[var(--color-primary)] shrink-0">
                {r.fromUserName[0]}
              </div>
              <span className="text-sm font-semibold truncate">{r.fromUserName}</span>
            </Link>
            <div className="flex gap-2 shrink-0">
              <button
                onClick={() => handleAction(r.followId, "accept")}
                className="bg-[var(--color-primary)] text-white text-xs font-semibold rounded-lg px-3 py-1.5"
              >
                承認
              </button>
              <button
                onClick={() => handleAction(r.followId, "reject")}
                className="border border-[var(--color-border)] text-[#3a3a3a] text-xs font-semibold rounded-lg px-3 py-1.5"
              >
                却下
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}