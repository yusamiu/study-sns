import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { messages, conversations } from "@/db/schema";
import { randomUUID } from "crypto";
import { and, eq, ne, or, asc } from "drizzle-orm";
import { isBlockedBetween } from "@/lib/question-access";
import { getCloudinaryPublicId } from "@/lib/cloudinary-images";
import { checkRateLimit, rateLimitResponse, recordRateLimitEvent } from "@/lib/rate-limit";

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

  const payload = await request.json().catch(() => null);
  const body = payload?.body;
  const imageUrl = payload?.imageUrl;
  if (body !== undefined && body !== null && typeof body !== "string") {
    return Response.json({ error: "入力内容を確認してください" }, { status: 400 });
  }
  if (typeof body === "string" && body.trim().length > 2000) {
    return Response.json({ error: "メッセージは2,000文字までです" }, { status: 400 });
  }
  if (
    imageUrl !== undefined &&
    imageUrl !== null &&
    imageUrl !== "" &&
    (typeof imageUrl !== "string" ||
      imageUrl.length > 2048 ||
      getCloudinaryPublicId(imageUrl) === null)
  ) {
    return Response.json({ error: "画像を選び直してください" }, { status: 400 });
  }
  if (!(typeof body === "string" && body.trim()) && !imageUrl) {
    return Response.json({ error: "本文か画像のどちらかは必須です" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  // 自分がこの会話の参加者か確認(なりすまし防止)
  const isParticipant = await checkParticipant(db, conversationId, myUserId);
  if (!isParticipant) {
    return Response.json({ error: "この会話にメッセージを送る権限がありません" }, { status: 403 });
  }

  const limit = await checkRateLimit(db, "dm_send", myUserId, 60, 10 * 60);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSeconds, "メッセージが多すぎます。しばらく待ってから試してください");
  }

  const newMessage = {
    id: randomUUID(),
    conversationId,
    senderId: myUserId,
    body: typeof body === "string" && body.trim() ? body.trim() : null,
    imageUrl: imageUrl || null,
    isRead: false,
    createdAt: new Date(),
  };
  await db.insert(messages).values(newMessage);
  await recordRateLimitEvent(db, "dm_send", myUserId);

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
