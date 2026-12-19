import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { comments, questions, commentLikes, users } from "@/db/schema";
import { randomUUID } from "crypto";
import { asc, eq } from "drizzle-orm";
import { canViewQuestion } from "@/lib/question-access";
import { createNotification } from "@/lib/notifications";
import { checkRateLimit, rateLimitResponse, recordRateLimitEvent } from "@/lib/rate-limit";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const userId = await getCurrentUserId();

  if (!userId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const payload = await request.json().catch(() => null);
  const body = payload?.body;

  if (typeof body !== "string" || !body.trim()) {
    return Response.json({ error: "コメント内容は必須です" }, { status: 400 });
  }
  if (body.trim().length > 2000) {
    return Response.json({ error: "コメントは2,000文字までです" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const [question] = await db.select().from(questions).where(eq(questions.id, id));
  if (!question || !(await canViewQuestion(db, question, userId))) {
    return Response.json({ error: "この質問を見ることはできません" }, { status: 403 });
  }

  const limit = await checkRateLimit(db, "comment_post", userId, 20, 10 * 60);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSeconds, "コメントが多すぎます。しばらく待ってから試してください");
  }

  const newComment = {
    id: randomUUID(),
    questionId: id,
    userId,
    body: body.trim(),
    createdAt: new Date(),
  };

  await db.insert(comments).values(newComment);
  await recordRateLimitEvent(db, "comment_post", userId);

  // 質問の投稿者に通知を送る(自分宛て・通知オフの場合は作らない)
  await createNotification(db, {
    userId: question.userId,
    fromUserId: userId,
    type: "comment",
    questionId: id,
    commentId: newComment.id,
  });

  return Response.json({
    message: "コメントしました",
    commentId: newComment.id,
  });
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

  const allComments = await db
    .select({
      id: comments.id,
      userId: comments.userId,
      body: comments.body,
      createdAt: comments.createdAt,
      authorName: users.name,
      authorAvatarUrl: users.avatarUrl,
    })
    .from(comments)
    .innerJoin(users, eq(comments.userId, users.id))
    .where(eq(comments.questionId, id))
    .orderBy(asc(comments.createdAt));

  const myUserId = await getCurrentUserId();

  const allCommentLikes = await db.select().from(commentLikes);

  const result = allComments.map((c) => {
    const likesForThis = allCommentLikes.filter((l) => l.commentId === c.id);
    return {
      ...c,
      isQuestionAuthor: c.userId === question.userId,
      likeCount: likesForThis.length,
      likedByMe: myUserId ? likesForThis.some((l) => l.userId === myUserId) : false,
    };
  });

  return Response.json(result);
}
