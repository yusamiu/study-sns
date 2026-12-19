"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, PlusSquare, MessageCircle, User } from "lucide-react";

const TABS = [
  { href: "/", icon: Home, label: "ホーム" },
  { href: "/questions/new", icon: PlusSquare, label: "質問する" },
  { href: "/messages", icon: MessageCircle, label: "メッセージ" },
  { href: "/profile", icon: User, label: "プロフィール" },
];

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="メインナビゲーション"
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
        const isActive = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-label={tab.label}
            aria-current={isActive ? "page" : undefined}
            className="flex h-full min-w-16 flex-col items-center justify-center gap-0.5"
          >
            <Icon
              size={21}
              strokeWidth={isActive ? 2.5 : 1.8}
              color={isActive ? "#000" : "#5b6b7f"}
            />
            <span className={`text-[10px] leading-3 ${isActive ? "font-semibold text-black" : "text-[var(--color-text-secondary)]"}`}>
              {tab.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
