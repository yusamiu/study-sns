import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { conversations, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { isBlockedBetween } from "@/lib/question-access";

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

  const convo = await db.select().from(conversations).where(eq(conversations.id, conversationId));
  if (convo.length === 0) {
    return Response.json({ error: "会話が見つかりません" }, { status: 404 });
  }
  if (convo[0].user1Id !== myUserId && convo[0].user2Id !== myUserId) {
    return Response.json({ error: "権限がありません" }, { status: 403 });
  }

  const partnerId = convo[0].user1Id === myUserId ? convo[0].user2Id : convo[0].user1Id;
  if (await isBlockedBetween(db, myUserId, partnerId)) {
    return Response.json({ error: "この会話は利用できません" }, { status: 403 });
  }
  const partner = await db.select().from(users).where(eq(users.id, partnerId));

  return Response.json({
    partnerId,
    partnerName: partner[0]?.name ?? "不明なユーザー",
    partnerAvatarUrl: partner[0]?.avatarUrl ?? null,
  });
}
