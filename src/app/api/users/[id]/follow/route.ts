import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { follows, users, notifications } from "@/db/schema";
import { randomUUID } from "crypto";
import { and, eq } from "drizzle-orm";
import { isBlockedBetween } from "@/lib/question-access";

// フォローする/解除する(トグル)
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: targetUserId } = await params; // フォローされる側
  const myUserId = await getCurrentUserId(); // フォローする側

  if (!myUserId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }
  if (myUserId === targetUserId) {
    return Response.json({ error: "自分自身はフォローできません" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  if (await isBlockedBetween(db, myUserId, targetUserId)) {
    return Response.json({ error: "ブロック中のためフォローできません" }, { status: 403 });
  }

  // すでにフォロー(または申請)しているか確認
  const existing = await db
    .select()
    .from(follows)
    .where(and(eq(follows.followerId, myUserId), eq(follows.followingId, targetUserId)));

  if (existing.length > 0) {
    // すでにある → 解除(アンフォロー、または申請の取り消し)
    await db
      .delete(follows)
      .where(and(eq(follows.followerId, myUserId), eq(follows.followingId, targetUserId)));
    return Response.json({ following: false, pending: false });
  }

  // 相手が非公開アカウントかどうか確認
  const targetUser = await db.select().from(users).where(eq(users.id, targetUserId));
  const isPrivate = targetUser[0]?.isPrivate;

  await db.insert(follows).values({
    id: randomUUID(),
    followerId: myUserId,
    followingId: targetUserId,
    status: isPrivate ? "pending" : "accepted",
    createdAt: new Date(),
  });

  // 通知を送る(非公開なら「申請が来た」、公開なら「フォローされた」)
  await db.insert(notifications).values({
    id: randomUUID(),
    userId: targetUserId,
    fromUserId: myUserId,
    type: isPrivate ? "follow_request" : "follow",
    isRead: false,
    createdAt: new Date(),
  });

  return Response.json({
    following: !isPrivate,
    pending: !!isPrivate,
  });
}

// 今の状態(フォロー中/申請中/未フォロー)とフォロワー数・フォロー中数を取得
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: targetUserId } = await params;
  const myUserId = await getCurrentUserId();

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  let status: "none" | "pending" | "accepted" = "none";
  if (myUserId) {
    const existing = await db
      .select()
      .from(follows)
      .where(and(eq(follows.followerId, myUserId), eq(follows.followingId, targetUserId)));
    if (existing.length > 0) {
      status = existing[0].status as "pending" | "accepted";
    }
  }

  const followers = await db
    .select()
    .from(follows)
    .where(and(eq(follows.followingId, targetUserId), eq(follows.status, "accepted")));
  const followingList = await db
    .select()
    .from(follows)
    .where(and(eq(follows.followerId, targetUserId), eq(follows.status, "accepted")));

  return Response.json({
    status,
    followerCount: followers.length,
    followingCount: followingList.length,
  });
}
