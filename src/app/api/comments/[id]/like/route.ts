import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { commentLikes, comments, notifications, questions } from "@/db/schema";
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

  const [comment] = await db.select().from(comments).where(eq(comments.id, id));
  if (!comment) return Response.json({ error: "コメントが見つかりません" }, { status: 404 });
  const [question] = await db.select().from(questions).where(eq(questions.id, comment.questionId));
  if (!question || !(await canViewQuestion(db, question, userId))) {
    return Response.json({ error: "この質問を見ることはできません" }, { status: 403 });
  }

  const existingLikes = await db
    .select()
    .from(commentLikes)
    .where(and(eq(commentLikes.commentId, id), eq(commentLikes.userId, userId)));

  if (existingLikes.length > 0) {
    await db
      .delete(commentLikes)
      .where(and(eq(commentLikes.commentId, id), eq(commentLikes.userId, userId)));

    return Response.json({ liked: false });
  } else {
    await db.insert(commentLikes).values({
      id: randomUUID(),
      commentId: id,
      userId,
      createdAt: new Date(),
    });

    // コメントの投稿者に通知を送る(自分のコメントに自分でいいねした場合は送らない)
    if (comment.userId !== userId) {
      await db.insert(notifications).values({
        id: randomUUID(),
        userId: comment.userId,
        fromUserId: userId,
        type: "like_comment",
        questionId: comment.questionId,
        commentId: id,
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

  const [comment] = await db.select().from(comments).where(eq(comments.id, id));
  if (!comment) return Response.json({ error: "コメントが見つかりません" }, { status: 404 });
  const [question] = await db.select().from(questions).where(eq(questions.id, comment.questionId));
  if (!question || !(await canViewQuestion(db, question, await getCurrentUserId()))) {
    return Response.json({ error: "この質問を見ることはできません" }, { status: 403 });
  }

  const allLikes = await db
    .select()
    .from(commentLikes)
    .where(eq(commentLikes.commentId, id));

  const userId = await getCurrentUserId();

  const likedByMe = userId
    ? allLikes.some((l) => l.userId === userId)
    : false;

  return Response.json({
    count: allLikes.length,
    likedByMe,
  });
}
