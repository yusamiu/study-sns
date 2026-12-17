import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { likes, questions, notifications } from "@/db/schema";
import { randomUUID } from "crypto";
import { and, eq } from "drizzle-orm";
import { canViewQuestion } from "@/lib/question-access";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const userId = await getCurrentUserId();

  if (!userId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const [question] = await db.select().from(questions).where(eq(questions.id, id));
  if (!question || !(await canViewQuestion(db, question, userId))) {
    return Response.json({ error: "この質問を見ることはできません" }, { status: 403 });
  }

  const existingLikes = await db
    .select()
    .from(likes)
    .where(and(eq(likes.questionId, id), eq(likes.userId, userId)));

  if (existingLikes.length > 0) {
    await db
      .delete(likes)
      .where(and(eq(likes.questionId, id), eq(likes.userId, userId)));

    return Response.json({ liked: false });
  } else {
    await db.insert(likes).values({
      id: randomUUID(),
      questionId: id,
      userId,
      createdAt: new Date(),
    });

    // 質問の投稿者に通知を送る(自分の投稿に自分でいいねした場合は送らない)
    if (question.userId !== userId) {
      await db.insert(notifications).values({
        id: randomUUID(),
        userId: question.userId,
        fromUserId: userId,
        type: "like_question",
        questionId: id,
        isRead: false,
        createdAt: new Date(),
      });
    }

    return Response.json({ liked: true });
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const [question] = await db.select().from(questions).where(eq(questions.id, id));
  if (!question || !(await canViewQuestion(db, question, await getCurrentUserId()))) {
    return Response.json({ error: "この質問を見ることはできません" }, { status: 403 });
  }

  const allLikes = await db
    .select()
    .from(likes)
    .where(eq(likes.questionId, id));

  const userId = await getCurrentUserId();

  const likedByMe = userId
    ? allLikes.some((l) => l.userId === userId)
    : false;

  return Response.json({
    count: allLikes.length,
    likedByMe,
  });
}
