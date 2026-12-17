import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { conversations, follows, users } from "@/db/schema";
import { randomUUID } from "crypto";
import { and, eq, or } from "drizzle-orm";
import { isBlockedBetween } from "@/lib/question-access";

export async function POST(request: Request) {
  const myUserId = await getCurrentUserId();
  if (!myUserId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { targetUserId } = await request.json();
  if (!targetUserId) {
    return Response.json({ error: "相手のユーザーIDが必要です" }, { status: 400 });
  }
  if (targetUserId === myUserId) {
    return Response.json({ error: "自分自身とはチャットできません" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  if (await isBlockedBetween(db, myUserId, targetUserId)) {
    return Response.json({ error: "ブロック中のためメッセージを送れません" }, { status: 403 });
  }

  // 相手が非公開アカウントの場合、フォロー承認済みかチェック
  const targetUser = await db.select().from(users).where(eq(users.id, targetUserId));
  if (targetUser.length === 0) {
    return Response.json({ error: "ユーザーが見つかりません" }, { status: 404 });
  }
  if (targetUser[0].isPrivate) {
    const followRelation = await db
      .select()
      .from(follows)
      .where(
        and(
          eq(follows.followerId, myUserId),
          eq(follows.followingId, targetUserId),
          eq(follows.status, "accepted")
        )
      );
    if (followRelation.length === 0) {
      return Response.json(
        { error: "非公開アカウントのため、フォローが承認されるまでチャットできません" },
        { status: 403 }
      );
    }
  }

  // すでに会話があるか確認(順番が逆のパターンも両方チェック)
  const existing = await db
    .select()
    .from(conversations)
    .where(
      or(
        and(eq(conversations.user1Id, myUserId), eq(conversations.user2Id, targetUserId)),
        and(eq(conversations.user1Id, targetUserId), eq(conversations.user2Id, myUserId))
      )
    );

  if (existing.length > 0) {
    return Response.json({ conversationId: existing[0].id });
  }

  // なければ新しく作る
  const newConversation = {
    id: randomUUID(),
    user1Id: myUserId,
    user2Id: targetUserId,
    createdAt: new Date(),
  };
  await db.insert(conversations).values(newConversation);

  return Response.json({ conversationId: newConversation.id });
}
