import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { messages, conversations } from "@/db/schema";
import { randomUUID } from "crypto";
import { and, eq, ne, or, asc } from "drizzle-orm";
import { isBlockedBetween } from "@/lib/question-access";

// この会話の参加者かどうかを確認するための共通処理
async function checkParticipant(db: any, conversationId: string, myUserId: string) {
  const convo = await db
    .select()
    .from(conversations)
    .where(eq(conversations.id, conversationId));
  if (convo.length === 0) return false;
  if (convo[0].user1Id !== myUserId && convo[0].user2Id !== myUserId) return false;
  const partnerId = convo[0].user1Id === myUserId ? convo[0].user2Id : convo[0].user1Id;
  return !(await isBlockedBetween(db, myUserId, partnerId));
}

// メッセージ送信
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: conversationId } = await params;
  const myUserId = await getCurrentUserId();
  if (!myUserId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { body, imageUrl } = await request.json();
  if (!body && !imageUrl) {
    return Response.json({ error: "本文か画像のどちらかは必須です" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  // 自分がこの会話の参加者か確認(なりすまし防止)
  const isParticipant = await checkParticipant(db, conversationId, myUserId);
  if (!isParticipant) {
    return Response.json({ error: "この会話にメッセージを送る権限がありません" }, { status: 403 });
  }

  const newMessage = {
    id: randomUUID(),
    conversationId,
    senderId: myUserId,
    body: body || null,
    imageUrl: imageUrl || null,
    isRead: false,
    createdAt: new Date(),
  };
  await db.insert(messages).values(newMessage);

  return Response.json({ message: "送信しました", messageId: newMessage.id });
}

// メッセージ一覧取得
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: conversationId } = await params;
  const myUserId = await getCurrentUserId();
  if (!myUserId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const isParticipant = await checkParticipant(db, conversationId, myUserId);
  if (!isParticipant) {
    return Response.json({ error: "この会話を見る権限がありません" }, { status: 403 });
  }

  await db.update(messages).set({ isRead: true }).where(and(
    eq(messages.conversationId, conversationId),
    ne(messages.senderId, myUserId),
    eq(messages.isRead, false)
  ));

  const allMessages = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(asc(messages.createdAt)); // 古い順(会話として自然な並び)

  return Response.json(allMessages);
}
