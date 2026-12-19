import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { questions, comments, commentLikes, likes, notifications, bookmarks, reposts, users } from "@/db/schema";
import { and, asc, eq, inArray, or, sql } from "drizzle-orm";
import { canViewQuestion } from "@/lib/question-access";
import { deleteCloudinaryImage, getCloudinaryPublicId } from "@/lib/cloudinary-images";
import {
  QUESTION_BODY_MAX_LENGTH,
  QUESTION_TITLE_MAX_LENGTH,
  QUESTION_VISIBILITIES,
  SUBJECTS,
} from "@/lib/question-constants";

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

  // 閲覧数の加算。投稿者本人は数えない。
  // 連続リロードで際限なく増えないよう、クライアントがセッション内で
  // 初めて開いたときだけ ?view=1 を付けてくる（詳細画面側で制御）。
  const shouldCountView =
    new URL(request.url).searchParams.get("view") === "1" &&
    viewerUserId !== null &&
    viewerUserId !== question.userId;
  let viewCount = question.viewCount;
  if (shouldCountView) {
    await db
      .update(questions)
      .set({ viewCount: sql`${questions.viewCount} + 1` })
      .where(eq(questions.id, id));
    viewCount += 1;
  }

  const questionLikes = await db
    .select({ userId: likes.userId })
    .from(likes)
    .where(eq(likes.questionId, id));
  const questionReposts = await db
    .select({ userId: reposts.userId })
    .from(reposts)
    .where(eq(reposts.questionId, id));

  return Response.json({
    question: {
      ...question,
      viewCount,
      authorName: author?.name ?? "不明なユーザー",
      authorAvatarUrl: author?.avatarUrl ?? null,
      likeCount: questionLikes.length,
      likedByMe: viewerUserId ? questionLikes.some((l) => l.userId === viewerUserId) : false,
      commentCount: questionComments.length,
      repostCount: questionReposts.length,
      repostedByMe: viewerUserId ? questionReposts.some((r) => r.userId === viewerUserId) : false,
      bookmarkedByMe: Boolean(saved),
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

/** 投稿の編集。PATCHはベストアンサー選択に使うため、編集はPUTで受ける。 */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { id } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const [question] = await db.select().from(questions).where(eq(questions.id, id));

  if (!question) {
    return Response.json({ error: "投稿が見つかりません" }, { status: 404 });
  }
  if (question.userId !== userId) {
    return Response.json({ error: "投稿した本人だけが編集できます" }, { status: 403 });
  }

  const payload = await request.json().catch(() => null);
  if (!payload || typeof payload !== "object") {
    return Response.json({ error: "入力内容を確認してください" }, { status: 400 });
  }

  const { title, body, subject, imageUrl, visibility } = payload as Record<string, unknown>;

  if (typeof title !== "string" || !title.trim()) {
    return Response.json({ error: "タイトルを入力してください" }, { status: 400 });
  }
  if (title.trim().length > QUESTION_TITLE_MAX_LENGTH) {
    return Response.json(
      { error: `タイトルは${QUESTION_TITLE_MAX_LENGTH}文字までです` },
      { status: 400 }
    );
  }
  if (typeof body !== "string" || !body.trim()) {
    return Response.json({ error: "質問内容を入力してください" }, { status: 400 });
  }
  if (body.trim().length > QUESTION_BODY_MAX_LENGTH) {
    return Response.json(
      { error: `質問内容は${QUESTION_BODY_MAX_LENGTH.toLocaleString()}文字までです` },
      { status: 400 }
    );
  }

  let nextSubject: string | null;
  if (subject === undefined || subject === null || subject === "") {
    nextSubject = null;
  } else if (typeof subject === "string" && (SUBJECTS as readonly string[]).includes(subject)) {
    nextSubject = subject;
  } else {
    return Response.json({ error: "科目を選び直してください" }, { status: 400 });
  }

  let nextVisibility = question.visibility;
  if (visibility !== undefined) {
    if (
      typeof visibility !== "string" ||
      !(QUESTION_VISIBILITIES as readonly string[]).includes(visibility)
    ) {
      return Response.json({ error: "公開範囲を選び直してください" }, { status: 400 });
    }
    nextVisibility = visibility as typeof question.visibility;
  }

  let nextImageUrl = question.imageUrl;
  if (imageUrl !== undefined) {
    if (imageUrl === null || imageUrl === "") {
      nextImageUrl = null;
    } else if (
      typeof imageUrl === "string" &&
      imageUrl.length <= 2048 &&
      // 既存画像のままか、アップロードAPIが返すCloudinaryのURLだけを受け付ける
      (imageUrl === question.imageUrl || getCloudinaryPublicId(imageUrl) !== null)
    ) {
      nextImageUrl = imageUrl;
    } else {
      return Response.json({ error: "画像を選び直してください" }, { status: 400 });
    }
  }

  const updatedAt = new Date();
  await db
    .update(questions)
    .set({
      title: title.trim(),
      body: body.trim(),
      subject: nextSubject,
      imageUrl: nextImageUrl,
      visibility: nextVisibility,
      updatedAt,
    })
    .where(and(eq(questions.id, id), eq(questions.userId, userId)));

  // DB更新が成功してから古い画像を消す。DB更新失敗時に画像だけ消えるのを防ぐ。
  if (question.imageUrl && question.imageUrl !== nextImageUrl) {
    try {
      await deleteCloudinaryImage(question.imageUrl);
    } catch {
      return Response.json(
        {
          error: "編集は保存されましたが、古い画像を削除できませんでした",
          saved: true,
          questionId: id,
          updatedAt: updatedAt.toISOString(),
        },
        { status: 502 }
      );
    }
  }

  return Response.json({
    message: "編集を保存しました",
    questionId: id,
    updatedAt: updatedAt.toISOString(),
  });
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

  try {
    await deleteCloudinaryImage(question.imageUrl);
  } catch {
    return Response.json({ error: "画像を削除できませんでした。投稿は削除されていません" }, { status: 502 });
  }

  const questionComments = await db.select({ id: comments.id }).from(comments).where(eq(comments.questionId, id));
  const commentIds = questionComments.map((comment) => comment.id);

  await db.delete(notifications).where(eq(notifications.questionId, id));
  if (commentIds.length > 0) {
    await db.delete(notifications).where(inArray(notifications.commentId, commentIds));
    await db.delete(commentLikes).where(inArray(commentLikes.commentId, commentIds));
  }
  await db.delete(likes).where(eq(likes.questionId, id));
  await db.delete(reposts).where(eq(reposts.questionId, id));
  await db.delete(bookmarks).where(eq(bookmarks.questionId, id));
  await db.delete(comments).where(eq(comments.questionId, id));
  await db.delete(questions).where(eq(questions.id, id));

  return Response.json({ message: "投稿を削除しました" });
}
