"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import Recommendations from "@/components/Recommendations";

export default function RightRail() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-80 shrink-0 overflow-y-auto px-4 py-4 lg:block">
      <Link
        href="/search"
        className="flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-white px-4 py-2.5 text-sm text-[var(--color-text-secondary)]"
      >
        <Search size={18} />ユーザーを探す
      </Link>
      <div className="mt-5 rounded-2xl border border-[var(--color-border)] bg-white p-4">
        <Recommendations compact />
      </div>
    </aside>
  );
}
