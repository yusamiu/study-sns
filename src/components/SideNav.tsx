"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Bookmark, Home, MessageCircle, Plus, Search, Settings, User } from "lucide-react";

const ITEMS = [
  { href: "/", icon: Home, label: "ホーム" },
  { href: "/search", icon: Search, label: "検索" },
  { href: "/notifications", icon: Bell, label: "通知", badge: "notifications" as const },
  { href: "/messages", icon: MessageCircle, label: "メッセージ", badge: "messages" as const },
  { href: "/bookmarks", icon: Bookmark, label: "保存済み" },
  { href: "/profile", icon: User, label: "プロフィール" },
  { href: "/settings", icon: Settings, label: "設定" },
];

export default function SideNav() {
  const pathname = usePathname();
  const [counts, setCounts] = useState({ notifications: 0, messages: 0 });

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/notifications/unread-count").then((r) => (r.ok ? r.json() : { count: 0 })).catch(() => ({ count: 0 })),
      fetch("/api/messages/unread-count").then((r) => (r.ok ? r.json() : { count: 0 })).catch(() => ({ count: 0 })),
    ]).then(([n, m]) => {
      if (!cancelled) setCounts({ notifications: n.count ?? 0, messages: m.count ?? 0 });
    });
    return () => { cancelled = true; };
  }, [pathname]);

  return (
    <nav aria-label="メインナビゲーション" className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-1 px-3 py-4 md:flex">
      <Link href="/" className="px-3 pb-4 text-3xl font-bold tracking-tight text-[var(--color-primary)]">StuNs</Link>
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = pathname === item.href;
        const badge = item.badge ? counts[item.badge] : 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={`relative flex items-center gap-3 rounded-full px-3 py-2.5 text-base hover:bg-[var(--color-primary-light)] ${isActive ? "font-bold" : ""}`}
          >
            <span className="relative">
              <Icon size={24} strokeWidth={isActive ? 2.5 : 1.8} />
              {badge > 0 && (
                <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[11px] font-bold text-white">
                  {badge > 99 ? "99+" : badge}
                </span>
              )}
            </span>
            {item.label}
          </Link>
        );
      })}
      <Link
        href="/questions/new"
        className="mt-4 flex items-center justify-center gap-2 rounded-full bg-[var(--color-primary)] px-4 py-3 font-bold text-white hover:opacity-90"
      >
        <Plus size={20} />質問する
      </Link>
    </nav>
  );
}
