/**
 * ブラウザ側の Web Push 購読まわり。
 * iPhoneでは「ホーム画面に追加」した状態（standalone）でないと使えない。
 */

export function isPushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function isIOS() {
  if (typeof navigator === "undefined") return false;
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    // iPadOSはMacとして名乗るためタッチ点数で判定する
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** サーバー側でVAPID鍵が設定され、プッシュが有効かどうか */
export async function fetchPushAvailability(): Promise<{
  available: boolean;
  publicKey: string | null;
}> {
  try {
    const res = await fetch("/api/push-subscriptions");
    if (!res.ok) return { available: false, publicKey: null };
    const data = await res.json();
    return { available: Boolean(data.available), publicKey: data.publicKey ?? null };
  } catch {
    return { available: false, publicKey: null };
  }
}

async function getRegistration() {
  return navigator.serviceWorker.register("/sw.js");
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration("/sw.js");
  if (!registration) return null;
  return registration.pushManager.getSubscription();
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

/**
 * 通知許可を求めて購読し、サーバーへ登録する。
 * 許可されなかった場合は "denied"、成功したら "subscribed" を返す。
 */
export async function subscribeToPush(): Promise<"subscribed" | "denied" | "unavailable"> {
  if (!isPushSupported()) return "unavailable";
  const { available, publicKey } = await fetchPushAvailability();
  if (!available || !publicKey) return "unavailable";

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return "denied";

  const registration = await getRegistration();
  await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    }));

  const res = await fetch("/api/push-subscriptions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(subscription.toJSON()),
  });
  if (!res.ok) return "unavailable";
  return "subscribed";
}

/** この端末の購読を解除し、サーバー側の登録も消す。 */
export async function unsubscribeFromPush(): Promise<boolean> {
  const subscription = await getCurrentPushSubscription();
  if (!subscription) return true;
  const endpoint = subscription.endpoint;
  await subscription.unsubscribe().catch(() => false);
  const res = await fetch("/api/push-subscriptions", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint }),
  }).catch(() => null);
  return Boolean(res?.ok);
}
