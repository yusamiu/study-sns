"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import UserSearch from "@/components/UserSearch";
import Recommendations from "@/components/Recommendations";

export default function SearchPage() {
  const { checking } = useRequireAuth();
  const [query, setQuery] = useState("");

  if (checking) {
    return <div className="mt-10 text-center text-[var(--color-text-secondary)]">読み込み中...</div>;
  }

  return (
    <div className="mx-auto min-h-screen max-w-[480px] bg-white">
      <div className="sticky top-0 z-40 flex items-center gap-2 border-b border-[var(--color-border)] bg-white px-4 py-3">
        <Link href="/" aria-label="ホームに戻る" className="flex h-8 w-8 items-center justify-center">
          <ChevronLeft size={24} className="text-[#3a3a3a]" />
        </Link>
        <h1 className="text-lg font-bold">検索</h1>
      </div>
      <div className="px-4 py-4">
        <UserSearch autoFocus onQueryChange={setQuery} />
        {!query.trim() && (
          <div className="mt-6">
            <Recommendations />
          </div>
        )}
      </div>
    </div>
  );
}
