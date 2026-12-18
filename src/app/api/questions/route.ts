import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { questions, users, likes, comments, bookmarks } from "@/db/schema";
import { randomUUID } from "crypto";
import { desc, eq } from "drizzle-orm";
import { canViewQuestion } from "@/lib/question-access";

export async function POST(request: Request) {
  const userId = await getCurrentUserId();

  if (!userId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { title, body, subject, imageUrl, visibility = "public" } = await request.json();

  if (!title || !body) {
    return Response.json(
      { error: "タイトルと本文は必須です" },
      { status: 400 }
    );
  }
  if (!["public", "followers", "close_friends"].includes(visibility)) {
    return Response.json({ error: "公開範囲を選び直してください" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const newQuestion = {
    id: randomUUID(),
    userId,
    title,
    body,
    subject: subject || null,
    imageUrl: imageUrl || null,
    visibility,
    createdAt: new Date(),
  };

  await db.insert(questions).values(newQuestion);

  return Response.json({
    message: "投稿しました",
    questionId: newQuestion.id,
  });
}

export async function GET(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");

  const baseQuery = db
    .select({
      id: questions.id,
      userId: questions.userId,
      title: questions.title,
      body: questions.body,
      imageUrl: questions.imageUrl,
      subject: questions.subject,
      acceptedCommentId: questions.acceptedCommentId,
      visibility: questions.visibility,
      createdAt: questions.createdAt,
      updatedAt: questions.updatedAt,
      authorId: questions.userId,
      authorName: users.name,
      authorAvatarUrl: users.avatarUrl,
    })
    .from(questions)
    .innerJoin(users, eq(questions.userId, users.id));

  const myUserId = await getCurrentUserId();
  const allQuestions = userId
    ? await baseQuery.where(eq(questions.userId, userId)).orderBy(desc(questions.createdAt))
    : await baseQuery.orderBy(desc(questions.createdAt));

  if (allQuestions.length === 0) {
    return Response.json([]);
  }

  // いいね・コメントを、質問1件ずつではなく、まとめて1回ずつ取得する
  const questionIds = allQuestions.map((q) => q.id);
  const allLikes = await db.select().from(likes);
  const allComments = await db.select().from(comments);
  const myBookmarks = myUserId
    ? await db.select({ questionId: bookmarks.questionId }).from(bookmarks).where(eq(bookmarks.userId, myUserId))
    : [];
  const bookmarkedQuestionIds = new Set(myBookmarks.map((bookmark) => bookmark.questionId));

  const visibleQuestions = await Promise.all(allQuestions.map(async (q) =>
    (await canViewQuestion(db, q, myUserId)) ? q : null
  ));
  const result = visibleQuestions.filter((q): q is NonNullable<typeof q> => q !== null).map((q) => {
    const questionLikes = allLikes.filter((l) => l.questionId === q.id);
    const questionComments = allComments.filter((c) => c.questionId === q.id);
    return {
      ...q,
      likeCount: questionLikes.length,
      likedByMe: myUserId ? questionLikes.some((l) => l.userId === myUserId) : false,
      commentCount: questionComments.length,
      bookmarkedByMe: myUserId ? bookmarkedQuestionIds.has(q.id) : false,
    };
  });

  return Response.json(result);
}
