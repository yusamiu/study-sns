"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, UserRound, UserRoundCheck } from "lucide-react";

type Relation = {
  id: string;
  name: string;
  avatarUrl: string | null;
  isCloseFriend: boolean;
  myFollowStatus: "none" | "pending" | "accepted";
};

export default function FollowList({ kind }: { kind: "followers" | "following" }) {
  const [people, setPeople] = useState<Relation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    const response = await fetch(kind === "followers" ? "/api/me/followers" : "/api/me/following");
    const data = await response.json();
    if (!response.ok) setError(data.error ?? "一覧を読み込めませんでした");
    else {
      setError("");
      setPeople(Array.isArray(data) ? data.map((item) => ({ ...item, myFollowStatus: item.myFollowStatus ?? (kind === "following" ? "accepted" : "none") })) : []);
    }
    setLoading(false);
  }

  useEffect(() => { void load(); }, [kind]);

  async function toggleCloseFriend(personId: string) {
    const response = await fetch(`/api/close-friends/${personId}`, { method: "POST" });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error ?? "親しい友達を変更できませんでした");
      return;
    }
    setPeople((list) => list.map((person) => person.id === personId ? { ...person, isCloseFriend: data.isCloseFriend } : person));
  }

  async function followBack(personId: string) {
    const response = await fetch(`/api/users/${personId}/follow`, { method: "POST" });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error ?? "フォローできませんでした");
      return;
    }
    setPeople((list) => list.map((person) => person.id === personId ? { ...person, myFollowStatus: data.pending ? "pending" : "accepted" } : person));
  }

  return (
    <main className="mx-auto min-h-screen max-w-[480px] bg-white">
      <header className="sticky top-0 z-40 flex items-center gap-2 border-b border-[var(--color-border)] bg-white px-4 py-3">
        <Link href="/profile" aria-label="プロフィールに戻る"><ChevronLeft size={24} /></Link>
        <h1 className="text-lg font-bold">{kind === "followers" ? "フォロワー" : "フォロー中"}</h1>
      </header>
      <nav className="grid grid-cols-2 border-b border-[var(--color-border)] text-center text-sm">
        <Link href="/profile/followers" className={`py-3 ${kind === "followers" ? "border-b-2 border-[var(--color-primary)] font-semibold" : "text-[#666]"}`}>フォロワー</Link>
        <Link href="/profile/following" className={`py-3 ${kind === "following" ? "border-b-2 border-[var(--color-primary)] font-semibold" : "text-[#666]"}`}>フォロー中</Link>
      </nav>
      <div className="px-4">
        {error && <p className="py-3 text-sm text-red-500">{error}</p>}
        {loading ? <p className="py-8 text-center text-sm text-[#666]">読み込み中...</p> : people.length === 0 ? <p className="py-8 text-center text-sm text-[#666]">まだユーザーがいません</p> : people.map((person) => (
          <div key={person.id} className="flex items-center gap-2 border-b border-[var(--color-border)] py-3">
            <Link href={`/users/${person.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-primary-light)] text-sm font-bold text-[var(--color-primary)]">
                {person.avatarUrl ? <img src={person.avatarUrl} alt="" className="h-full w-full object-cover" /> : person.name[0]}
              </div>
              <span className="truncate text-sm font-semibold">{person.name}</span>
            </Link>
            {person.myFollowStatus === "accepted" ? (
              <button type="button" onClick={() => toggleCloseFriend(person.id)} aria-label={person.isCloseFriend ? `${person.name}を親しい友達から外す` : `${person.name}を親しい友達に追加`} title={person.isCloseFriend ? "親しい友達から外す" : "親しい友達に追加"} className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${person.isCloseFriend ? "border-emerald-600 bg-emerald-600 text-white" : "border-emerald-600 text-emerald-700"}`}>
                {person.isCloseFriend ? <UserRoundCheck size={19} /> : <UserRound size={19} />}
              </button>
            ) : person.myFollowStatus === "pending" ? (
              <span className="text-xs text-[#666]">申請中</span>
            ) : kind === "followers" ? (
              <button type="button" onClick={() => followBack(person.id)} className="rounded-lg border border-[var(--color-border)] px-3 py-2 text-xs font-semibold">フォローする</button>
            ) : null}
          </div>
        ))}
      </div>
      <p className="px-4 py-3 text-xs text-[#666]">緑の人型ボタンから親しい友達に追加・解除できます。フォローを承認されたユーザーにボタンが表示されます。</p>
    </main>
  );
}
