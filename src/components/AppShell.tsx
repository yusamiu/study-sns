"use client";

import { usePathname } from "next/navigation";
import BottomNav from "@/components/BottomNav";
import PushNotificationPrompt from "@/components/PushNotificationPrompt";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const isConversation = /^\/messages\/[^/]+$/.test(pathname);

  return (
    <div className={isConversation ? "app-shell app-shell--conversation" : "app-shell"}>
      <main className={isConversation ? "app-main app-main--conversation" : "app-main"}>
        {children}
      </main>
      {!isConversation && <BottomNav />}
      {!isConversation &&
        !["/login", "/register", "/password-reset", "/password-reset/confirm"].includes(pathname) && (
          <PushNotificationPrompt />
        )}
    </div>
  );
}
