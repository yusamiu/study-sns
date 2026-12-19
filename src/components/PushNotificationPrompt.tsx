"use client";

import { useEffect, useState } from "react";
import { BellRing, Share, X } from "lucide-react";
import {
  fetchPushAvailability,
  getCurrentPushSubscription,
  isIOS,
  isPushSupported,
  isStandalone,
  subscribeToPush,
} from "@/lib/push-client";

const DISMISSED_KEY = "stuns-push-prompt-dismissed";

/**
 * 初めてログインした人に、スマホのホーム画面への通知を許可するか尋ねるカード。
 * 「今はしない」を選ぶと二度と自動では出ない（設定画面から後でオンにできる）。
 * iPhoneでホーム画面未追加の場合は、追加手順の案内に切り替える。
 */
export default function PushNotificationPrompt() {
  const [visible, setVisible] = useState(false);
  const [needsHomeScreen, setNeedsHomeScreen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (window.localStorage.getItem(DISMISSED_KEY)) return;
      } catch {
        return;
      }
      // ログインしていない人には出さない
      const me = await fetch("/api/me").catch(() => null);
      if (!me?.ok || cancelled) return;

      const { available } = await fetchPushAvailability();
      if (!available || cancelled) return;

      if (isIOS() && !isStandalone()) {
        // iPhoneはホーム画面に追加しないとプッシュを受け取れない
        setNeedsHomeScreen(true);
        setVisible(true);
        return;
      }
      if (!isPushSupported()) return;
      if (Notification.permission === "denied") return;
      const subscription = await getCurrentPushSubscription().catch(() => null);
      if (subscription || cancelled) return;
      setVisible(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function dismiss() {
    try {
      window.localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // 保存できなくても閉じる
    }
    setVisible(false);
  }

  async function handleAllow() {
    setBusy(true);
    setMessage("");
    const result = await subscribeToPush().catch(() => "unavailable" as const);
    setBusy(false);
    if (result === "subscribed") {
      dismiss();
    } else if (result === "denied") {
      setMessage("通知が許可されませんでした。設定画面からいつでもオンにできます。");
    } else {
      setMessage("この端末では通知を設定できませんでした。");
    }
  }

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="通知のお知らせ"
      className="fixed inset-x-0 bottom-[calc(68px+env(safe-area-inset-bottom,0px))] z-50 mx-auto w-[calc(100%-24px)] max-w-[456px] rounded-2xl border border-[var(--color-border)] bg-white p-4 shadow-xl"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-light)] text-[var(--color-primary)]">
          <BellRing size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-[#14212e]">
            スマホに通知を受け取りますか？
          </p>
          {needsHomeScreen ? (
            <p className="mt-1 text-sm leading-6 text-[var(--color-text-secondary)]">
              iPhoneでは、ホーム画面に追加すると通知を受け取れます。Safariの
              <Share size={14} aria-hidden="true" className="mx-0.5 inline align-[-2px]" />
              共有ボタンから「ホーム画面に追加」を選んで、追加したアイコンから開いてください。
            </p>
          ) : (
            <p className="mt-1 text-sm leading-6 text-[var(--color-text-secondary)]">
              フォロー・いいね・コメント・リポストなどが、スマホのホーム画面に通知されます。種類ごとに設定画面でオフにもできます。
            </p>
          )}
          {message && <p className="mt-2 text-sm text-red-600">{message}</p>}
          <div className="mt-3 flex gap-2">
            {!needsHomeScreen && (
              <button
                type="button"
                onClick={handleAllow}
                disabled={busy}
                className="flex min-h-11 flex-1 items-center justify-center rounded-full bg-[var(--color-primary)] px-4 text-sm font-semibold text-white disabled:opacity-60"
              >
                {busy ? "設定中..." : "通知を許可する"}
              </button>
            )}
            <button
              type="button"
              onClick={dismiss}
              disabled={busy}
              className="flex min-h-11 flex-1 items-center justify-center rounded-full border border-[var(--color-border)] px-4 text-sm font-semibold text-[#3a3a3a] disabled:opacity-60"
            >
              今はしない
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="閉じる"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--color-text-secondary)]"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
