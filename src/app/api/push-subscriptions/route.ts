import { randomUUID } from "crypto";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { getCurrentUserId } from "@/lib/session";
import { getVapidPublicKey, isPushConfigured } from "@/lib/web-push";

// プッシュ通知が使えるかと、購読に必要な公開鍵を返す。
// VAPID鍵が未設定の間は available: false（UIはプッシュ関連を出さない）。
export async function GET() {
  if (!isPushConfigured()) {
    return Response.json({ available: false, publicKey: null });
  }
  return Response.json({ available: true, publicKey: getVapidPublicKey() });
}

function isValidEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== "string" || endpoint.length > 2048) return false;
  try {
    const url = new URL(endpoint);
    return (
      url.protocol === "https:" ||
      (url.protocol === "http:" &&
        (url.hostname === "localhost" || url.hostname === "127.0.0.1"))
    );
  } catch {
    return false;
  }
}

// この端末の購読を登録する。同じendpointの再登録は上書き（重複しない）。
export async function POST(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }
  if (!isPushConfigured()) {
    return Response.json({ error: "プッシュ通知は現在利用できません" }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const endpoint = body?.endpoint;
  const p256dh = body?.keys?.p256dh;
  const auth = body?.keys?.auth;
  if (
    !isValidEndpoint(endpoint) ||
    typeof p256dh !== "string" ||
    p256dh.length === 0 ||
    p256dh.length > 256 ||
    typeof auth !== "string" ||
    auth.length === 0 ||
    auth.length > 256
  ) {
    return Response.json({ error: "購読情報が正しくありません" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  await db
    .insert(pushSubscriptions)
    .values({ id: randomUUID(), userId, endpoint, p256dh, auth, createdAt: new Date() })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { userId, p256dh, auth },
    });

  return Response.json({ message: "プッシュ通知を登録しました" });
}

// この端末の購読を解除する。
export async function DELETE(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!isValidEndpoint(body?.endpoint)) {
    return Response.json({ error: "購読情報が正しくありません" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  await db
    .delete(pushSubscriptions)
    .where(
      and(
        eq(pushSubscriptions.endpoint, body.endpoint),
        eq(pushSubscriptions.userId, userId)
      )
    );

  return Response.json({ message: "プッシュ通知を解除しました" });
}
