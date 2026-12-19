import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { blocks, conversations, messages, users } from "@/db/schema";
import { and, count, eq, ne, or, desc } from "drizzle-orm";

export async function GET() {
  const myUserId = await getCurrentUserId();
  if (!myUserId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  // 自分が参加している会話を全部取得
  const myConversations = await db
    .select()
    .from(conversations)
    .where(or(eq(conversations.user1Id, myUserId), eq(conversations.user2Id, myUserId)));
  const blockedRelations = await db.select({ blockerId: blocks.blockerId, blockedUserId: blocks.blockedUserId }).from(blocks).where(or(
    eq(blocks.blockerId, myUserId),
    eq(blocks.blockedUserId, myUserId)
  ));
  const blockedPartnerIds = new Set(blockedRelations.map((row) => row.blockerId === myUserId ? row.blockedUserId : row.blockerId));

  // 各会話について、相手の名前と最新メッセージを取得
  const result = await Promise.all(
    myConversations.filter((convo) => {
      const partnerId = convo.user1Id === myUserId ? convo.user2Id : convo.user1Id;
      return !blockedPartnerIds.has(partnerId);
    }).map(async (convo) => {
      const partnerId = convo.user1Id === myUserId ? convo.user2Id : convo.user1Id;
      const partner = await db.select().from(users).where(eq(users.id, partnerId));

      const latestMessages = await db
        .select()
        .from(messages)
        .where(eq(messages.conversationId, convo.id))
        .orderBy(desc(messages.createdAt))
        .limit(1);
      const [unread] = await db.select({ count: count() }).from(messages).where(and(
        eq(messages.conversationId, convo.id),
        ne(messages.senderId, myUserId),
        eq(messages.isRead, false)
      ));

      return {
        conversationId: convo.id,
        partnerId,
        partnerName: partner[0]?.name ?? "不明なユーザー",
        partnerAvatarUrl: partner[0]?.avatarUrl ?? null,
        latestMessageBody: latestMessages[0]?.body ?? null,
        latestMessageImageUrl: latestMessages[0]?.imageUrl ?? null,
        latestMessageSenderId: latestMessages[0]?.senderId ?? null,
        hasLatestMessage: latestMessages.length > 0,
        latestMessageAt: latestMessages[0]?.createdAt ?? convo.createdAt,
        unreadCount: unread.count,
      };
    })
  );

  // 最新メッセージが新しい順に並び替え
  result.sort(
    (a, b) => new Date(b.latestMessageAt).getTime() - new Date(a.latestMessageAt).getTime()
  );

  return Response.json(result);
}
