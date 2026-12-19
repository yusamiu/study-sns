"use client";

import { usePathname } from "next/navigation";
import BottomNav from "@/components/BottomNav";
import SideNav from "@/components/SideNav";
import RightRail from "@/components/RightRail";
import PushNotificationPrompt from "@/components/PushNotificationPrompt";

const AUTH_PATHS = ["/login", "/register", "/password-reset", "/password-reset/confirm"];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const isConversation = /^\/messages\/[^/]+$/.test(pathname);
  const isAuth = AUTH_PATHS.includes(pathname);
  const isLegal = pathname === "/terms" || pathname === "/privacy";

  return (
    <div className={isConversation ? "app-shell app-shell--conversation" : "app-shell"}>
      <div className={isConversation ? "mx-auto flex min-h-0 w-full max-w-[480px] flex-1 md:max-w-5xl lg:max-w-6xl" : "mx-auto flex w-full max-w-[480px] md:max-w-5xl lg:max-w-6xl"}>
        {!isAuth && <SideNav />}
        <main className={isConversation ? "app-main app-main--conversation min-w-0 flex-1" : "app-main min-w-0 flex-1"}>
          {children}
        </main>
        {!isAuth && !isConversation && !isLegal && <RightRail />}
      </div>
      {!isConversation && <BottomNav />}
      {!isConversation && !isAuth && <PushNotificationPrompt />}
    </div>
  );
}
