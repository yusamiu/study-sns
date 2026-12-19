import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { notifications, questions, users } from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";

// 通知一覧を取得
export async function GET() {
  const myUserId = await getCurrentUserId();
  if (!myUserId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const myNotifications = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, myUserId))
    .orderBy(desc(notifications.createdAt));

  if (myNotifications.length === 0) {
    return Response.json([]);
  }

  // 送信者の情報を、1件ずつではなく全ユーザーを1回だけ取得してまとめる
  const allUsers = await db.select().from(users);
  const userMap = new Map(allUsers.map((u) => [u.id, u]));
  const allQuestions = await db.select({ id: questions.id, title: questions.title }).from(questions);
  const questionMap = new Map(allQuestions.map((q) => [q.id, q.title]));

  const result = myNotifications.map((n) => {
    const fromUser = userMap.get(n.fromUserId);
    return {
      id: n.id,
      type: n.type,
      questionId: n.questionId,
      questionTitle: n.questionId ? questionMap.get(n.questionId) ?? null : null,
      commentId: n.commentId,
      isRead: n.isRead,
      createdAt: n.createdAt,
      fromUserId: n.fromUserId,
      fromUserName: fromUser?.name ?? "不明なユーザー",
      fromUserAvatarUrl: fromUser?.avatarUrl ?? null,
    };
  });

  return Response.json(result);
}

// 未読の通知をすべて既読にする
export async function PATCH() {
  const myUserId = await getCurrentUserId();
  if (!myUserId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.userId, myUserId), eq(notifications.isRead, false)));

  return Response.json({ message: "既読にしました" });
}