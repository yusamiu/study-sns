import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { comments, questions, notifications, commentLikes, users } from "@/db/schema";
import { randomUUID } from "crypto";
import { asc, eq } from "drizzle-orm";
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

  const { body } = await request.json();

  if (!body) {
    return Response.json({ error: "コメント内容は必須です" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const [question] = await db.select().from(questions).where(eq(questions.id, id));
  if (!question || !(await canViewQuestion(db, question, userId))) {
    return Response.json({ error: "この質問を見ることはできません" }, { status: 403 });
  }

  const newComment = {
    id: randomUUID(),
    questionId: id,
    userId,
    body,
    createdAt: new Date(),
  };

  await db.insert(comments).values(newComment);

  // 質問の投稿者に通知を送る(自分の投稿に自分でコメントした場合は送らない)
  if (question.userId !== userId) {
    await db.insert(notifications).values({
      id: randomUUID(),
      userId: question.userId,
      fromUserId: userId,
      type: "comment",
      questionId: id,
      commentId: newComment.id,
      isRead: false,
      createdAt: new Date(),
    });
  }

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
