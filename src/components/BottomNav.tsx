"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Home, Search, PlusSquare, MessageCircle, User } from "lucide-react";

const TABS = [
  { href: "/", icon: Home, label: "ホーム" },
  { href: "/search", icon: Search, label: "検索" },
  { href: "/questions/new", icon: PlusSquare, label: "質問する" },
  { href: "/messages", icon: MessageCircle, label: "メッセージ" },
  { href: "/profile", icon: User, label: "プロフィール" },
];

export default function BottomNav() {
  const pathname = usePathname();
  const [messageUnread, setMessageUnread] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/messages/unread-count")
      .then((res) => (res.ok ? res.json() : { count: 0 }))
      .then((data) => { if (!cancelled) setMessageUnread(data.count ?? 0); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [pathname]);

  return (
    <nav
      aria-label="メインナビゲーション"
      className="md:!hidden"
      style={{
        position: "fixed",
        bottom: 0,
        left: "50%",
        transform: "translateX(-50%)",
        width: "min(100%, 480px)",
        height: 56,
        boxSizing: "content-box",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
        display: "flex",
        justifyContent: "space-around",
        alignItems: "center",
        backgroundColor: "white",
        borderTop: "1px solid #dbdbdb",
        borderLeft: "1px solid #dbdbdb",
        borderRight: "1px solid #dbdbdb",
        zIndex: 50,
      }}
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-label={tab.label}
            aria-current={isActive ? "page" : undefined}
            className="flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-0.5"
          >
            <span className="relative">
              <Icon
              size={21}
              strokeWidth={isActive ? 2.5 : 1.8}
              color={isActive ? "#000" : "#5b6b7f"}
              />
              {tab.href === "/messages" && messageUnread > 0 && (
                <span aria-label={`未読${messageUnread}件`} className="absolute -right-3 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[11px] font-bold text-white">
                  {messageUnread > 99 ? "99+" : messageUnread}
                </span>
              )}
            </span>
            <span className={`text-[10px] leading-3 ${isActive ? "font-semibold text-black" : "text-[var(--color-text-secondary)]"}`}>
              {tab.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
