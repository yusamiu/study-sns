"use client";

import { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import Avatar from "@/components/Avatar";

type SearchResult = {
  id: string;
  name: string;
  avatarUrl: string | null;
};

export default function UserSearch({ autoFocus = false, onQueryChange }: { autoFocus?: boolean; onQueryChange?: (query: string) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);

  async function handleSearch(value: string) {
    setQuery(value);
    onQueryChange?.(value);
    if (!value.trim()) {
      setResults([]);
      setSearched(false);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(value)}`);
      const data = await res.json();
      setResults(Array.isArray(data) ? data : []);
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
      setSearched(true);
    }
  }

  return (
    <div>
      <label htmlFor="user-search" className="text-sm font-semibold text-[#3a3a3a]">
        友達を探す（名前で検索）
      </label>
      <div className="mt-2 flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-white px-3">
        <Search size={18} aria-hidden="true" className="shrink-0 text-[var(--color-text-secondary)]" />
        <input
          id="user-search"
          type="search"
          value={query}
          autoFocus={autoFocus}
          onChange={(event) => handleSearch(event.target.value)}
          placeholder="名前を入力..."
          className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none"
        />
      </div>

      <div className="mt-3">
        {searching && <p className="text-sm text-[var(--color-text-secondary)]">検索中...</p>}
        {!searching && searched && query.trim() && results.length === 0 && (
          <p className="text-sm text-[var(--color-text-secondary)]">
            「{query.trim()}」に一致するユーザーは見つかりませんでした。名前の表記を変えて試してみてください。
          </p>
        )}
        {results.map((result) => (
          <Link key={result.id} href={`/users/${result.id}`} className="flex items-center gap-3 py-2">
            <Avatar src={result.avatarUrl} name={result.name} className="h-10 w-10" />
            <span className="text-sm font-semibold">{result.name}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
