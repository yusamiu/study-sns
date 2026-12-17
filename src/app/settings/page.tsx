"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { useRequireAuth } from "@/hooks/useRequireAuth";

type SearchResult = {
  id: string;
  name: string;
  avatarUrl: string | null;
};

export default function SettingsPage() {
  const { checking } = useRequireAuth();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [privacyLoaded, setPrivacyLoaded] = useState(false);
  const [privacySaving, setPrivacySaving] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/me").then((res) => res.ok ? res.json() : null).then((data) => {
      if (data) {
        setIsPrivate(Boolean(data.isPrivate));
        setIsAdmin(Boolean(data.isAdmin));
      }
      setPrivacyLoaded(true);
    });
  }, []);

  async function handlePrivacyChange(value: boolean) {
    setIsPrivate(value);
    setPrivacySaving(true);
    const res = await fetch("/api/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isPrivate: value }) });
    if (!res.ok) setIsPrivate(!value);
    setPrivacySaving(false);
  }

  async function handleSearch(value: string) {
    setQuery(value);
    if (!value.trim()) {
      setResults([]);
      return;
    }
    setSearching(true);
    const res = await fetch(`/api/users/search?q=${encodeURIComponent(value)}`);
    const data = await res.json();
    setResults(Array.isArray(data) ? data : []);
    setSearching(false);
  }

  async function handleLogout() {
    await fetch("/api/logout", { method: "POST" });
    router.push("/login");
  }

  if (checking) {
    return <div className="text-center mt-10 text-[#666]">読み込み中...</div>;
  }

  return (
    <div className="max-w-[480px] mx-auto min-h-screen bg-white">
      <div className="sticky top-0 z-40 bg-white border-b border-[var(--color-border)] px-4 py-3 flex items-center gap-2">
        <Link href="/profile">
          <ChevronLeft size={24} className="text-[#3a3a3a]" />
        </Link>
        <h1 className="text-lg font-bold">設定</h1>
      </div>

      {isAdmin && <div className="border-b border-[var(--color-border)] px-4 py-3"><Link href="/admin" className="text-sm font-semibold text-[var(--color-primary)]">管理者ページ</Link></div>}

      {/* ユーザー検索 */}
      <div className="border-b border-[var(--color-border)] px-4 py-4">
        <h2 className="text-sm font-semibold text-[#3a3a3a]">アカウントの公開設定</h2>
        <label className="mt-3 flex items-center justify-between gap-3">
          <span><span className="block text-sm font-medium">鍵アカウント</span><span className="block text-xs text-[#666]">オンにすると、承認したフォロワーだけが投稿を見られます</span></span>
          <input type="checkbox" checked={isPrivate} disabled={!privacyLoaded || privacySaving} onChange={(e) => handlePrivacyChange(e.target.checked)} className="h-5 w-5 accent-[var(--color-primary)]" />
        </label>
        {privacySaving && <p className="mt-2 text-xs text-[#666]">保存中...</p>}
      </div>

      <div className="px-4 py-4">
        <label className="text-sm font-semibold text-[#3a3a3a]">友達を探す(名前で検索)</label>
        <input
          value={query}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder="名前を入力..."
          className="w-full border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm mt-2"
        />

        <div className="mt-3">
          {searching && <p className="text-sm text-[#666]">検索中...</p>}
          {!searching && query && results.length === 0 && (
            <p className="text-sm text-[#666]">見つかりませんでした</p>
          )}
          {results.map((r) => (
            <Link
              key={r.id}
              href={`/users/${r.id}`}
              className="flex items-center gap-3 py-2"
            >
              <div className="w-10 h-10 rounded-full bg-[var(--color-primary-light)] flex items-center justify-center text-sm font-bold text-[var(--color-primary)] overflow-hidden shrink-0">
                {r.avatarUrl ? (
                  <img src={r.avatarUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  r.name[0]
                )}
              </div>
              <span className="text-sm font-semibold">{r.name}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="border-t border-[var(--color-border)] px-4 py-4">
        <button
          onClick={handleLogout}
          className="w-full text-red-500 text-sm font-semibold text-left"
        >
          ログアウト
        </button>
      </div>
    </div>
  );
}
