import { randomUUID } from "crypto";
import { and, count, eq, gte, lt } from "drizzle-orm";
import type { getDb } from "@/db";
import { rateLimitEvents } from "@/db/schema";

type Db = ReturnType<typeof getDb>;

/** Cloudflare経由のクライアントIP。取れない場合は共通キーに寄せる。 */
export function getClientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return "unknown";
}

async function hashKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key)
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * 直近 windowSeconds 秒の記録が limit 件未満なら許可する。
 * 記録は recordRateLimitEvent で別途行う（失敗だけ数える等、用途で分けるため）。
 */
export async function checkRateLimit(
  db: Db,
  bucket: string,
  key: string,
  limit: number,
  windowSeconds: number
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const keyHash = await hashKey(key);
  const since = new Date(Date.now() - windowSeconds * 1000);
  const [row] = await db
    .select({ count: count() })
    .from(rateLimitEvents)
    .where(
      and(
        eq(rateLimitEvents.bucket, bucket),
        eq(rateLimitEvents.keyHash, keyHash),
        gte(rateLimitEvents.createdAt, since)
      )
    );
  if (row.count < limit) return { allowed: true, retryAfterSeconds: 0 };
  return { allowed: false, retryAfterSeconds: windowSeconds };
}

export async function recordRateLimitEvent(
  db: Db,
  bucket: string,
  key: string
): Promise<void> {
  const keyHash = await hashKey(key);
  await db.insert(rateLimitEvents).values({
    id: randomUUID(),
    bucket,
    keyHash,
    createdAt: new Date(),
  });
  // 1日より古い記録はついでに掃除して、テーブルが際限なく増えないようにする
  await db
    .delete(rateLimitEvents)
    .where(
      and(
        eq(rateLimitEvents.bucket, bucket),
        eq(rateLimitEvents.keyHash, keyHash),
        lt(rateLimitEvents.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000))
      )
    );
}

/** ログイン成功時など、失敗記録をリセットする。 */
export async function clearRateLimitEvents(
  db: Db,
  bucket: string,
  key: string
): Promise<void> {
  const keyHash = await hashKey(key);
  await db
    .delete(rateLimitEvents)
    .where(
      and(
        eq(rateLimitEvents.bucket, bucket),
        eq(rateLimitEvents.keyHash, keyHash)
      )
    );
}

export function rateLimitResponse(retryAfterSeconds: number, message: string) {
  return Response.json(
    { error: message },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
  );
}
