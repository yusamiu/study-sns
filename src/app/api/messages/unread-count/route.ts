import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { conversations, messages } from "@/db/schema";
import { and, count, eq, inArray, ne } from "drizzle-orm";

export async function GET() {
  const myUserId = await getCurrentUserId();
  if (!myUserId) return Response.json({ count: 0 });
  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const myConversations = await db.select({ id: conversations.id }).from(conversations)
    .where(eq(conversations.user1Id, myUserId));
  const myConversations2 = await db.select({ id: conversations.id }).from(conversations)
    .where(eq(conversations.user2Id, myUserId));
  const ids = [...myConversations, ...myConversations2].map((c) => c.id);
  if (ids.length === 0) return Response.json({ count: 0 });
  const [unread] = await db.select({ count: count() }).from(messages).where(and(
    inArray(messages.conversationId, ids),
    ne(messages.senderId, myUserId),
    eq(messages.isRead, false)
  ));
  return Response.json({ count: unread.count });
}
