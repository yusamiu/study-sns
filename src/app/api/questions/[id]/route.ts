import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { questions, comments, commentLikes, likes, notifications, bookmarks, users } from "@/db/schema";
import { and, asc, eq, inArray, or } from "drizzle-orm";
import { canViewQuestion } from "@/lib/question-access";
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

function getCloudinaryPublicId(imageUrl: string) {
  try {
    const url = new URL(imageUrl);
    if (url.hostname !== "res.cloudinary.com") return null;
    const parts = url.pathname.split("/").filter(Boolean);
    const uploadIndex = parts.indexOf("upload");
    if (uploadIndex < 0) return null;
    const versionIndex = parts.findIndex((part, index) => index > uploadIndex && /^v\d+$/.test(part));
    if (versionIndex < 0) return null;
    const assetParts = parts.slice(versionIndex + 1);
    if (assetParts.length === 0) return null;
    assetParts[assetParts.length - 1] = assetParts[assetParts.length - 1].replace(/\.[^.]+$/, "");
    return assetParts.join("/") || null;
  } catch {
    return null;
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const foundQuestions = await db
    .select()
    .from(questions)
    .where(eq(questions.id, id));
  const question = foundQuestions[0];

  if (!question) {
    return Response.json({ error: "質問が見つかりません" }, { status: 404 });
  }
  const viewerUserId = await getCurrentUserId();
  if (!(await canViewQuestion(db, question, viewerUserId))) {
    return Response.json({ error: "この質問を見ることはできません" }, { status: 403 });
  }

  const questionComments = await db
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

  const [saved] = viewerUserId
    ? await db.select({ id: bookmarks.id }).from(bookmarks).where(and(eq(bookmarks.userId, viewerUserId), eq(bookmarks.questionId, id)))
    : [];

  const [author] = await db
    .select({ name: users.name, avatarUrl: users.avatarUrl })
    .from(users)
    .where(eq(users.id, question.userId));

  return Response.json({
    question: {
      ...question,
      authorName: author?.name ?? "不明なユーザー",
      authorAvatarUrl: author?.avatarUrl ?? null,
    },
    comments: questionComments.map((comment) => ({ ...comment, isQuestionAuthor: comment.userId === question.userId })),
    viewerUserId,
    bookmarkedByMe: Boolean(saved),
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const commentId = body?.commentId;
  if (commentId !== null && typeof commentId !== "string") {
    return Response.json({ error: "回答を選択してください" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const [question] = await db.select().from(questions).where(eq(questions.id, id));

  if (!question) {
    return Response.json({ error: "質問が見つかりません" }, { status: 404 });
  }
  if (question.userId !== userId) {
    return Response.json({ error: "質問者のみ回答を選べます" }, { status: 403 });
  }

  if (commentId !== null) {
    const [selectedComment] = await db
      .select({ id: comments.id })
      .from(comments)
      .where(and(eq(comments.id, commentId), eq(comments.questionId, id)));
    if (!selectedComment) {
      return Response.json({ error: "この質問への回答が見つかりません" }, { status: 404 });
    }
  }

  await db
    .update(questions)
    .set({ acceptedCommentId: commentId })
    .where(eq(questions.id, id));

  return Response.json({ acceptedCommentId: commentId });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await getCurrentUserId();
  if (!userId) return Response.json({ error: "ログインしてください" }, { status: 401 });

  const { id } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const [question] = await db.select({ id: questions.id, userId: questions.userId, imageUrl: questions.imageUrl }).from(questions).where(eq(questions.id, id));

  if (!question) return Response.json({ error: "投稿が見つかりません" }, { status: 404 });
  if (question.userId !== userId) return Response.json({ error: "投稿した本人だけが削除できます" }, { status: 403 });

  const imagePublicId = question.imageUrl ? getCloudinaryPublicId(question.imageUrl) : null;
  if (imagePublicId) {
    try {
      await cloudinary.uploader.destroy(imagePublicId);
    } catch {
      return Response.json({ error: "画像を削除できませんでした。投稿は削除されていません" }, { status: 502 });
    }
  }

  const questionComments = await db.select({ id: comments.id }).from(comments).where(eq(comments.questionId, id));
  const commentIds = questionComments.map((comment) => comment.id);

  await db.delete(notifications).where(eq(notifications.questionId, id));
  if (commentIds.length > 0) {
    await db.delete(notifications).where(inArray(notifications.commentId, commentIds));
    await db.delete(commentLikes).where(inArray(commentLikes.commentId, commentIds));
  }
  await db.delete(likes).where(eq(likes.questionId, id));
  await db.delete(bookmarks).where(eq(bookmarks.questionId, id));
  await db.delete(comments).where(eq(comments.questionId, id));
  await db.delete(questions).where(eq(questions.id, id));

  return Response.json({ message: "投稿を削除しました" });
}
