import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { questions, users, likes, comments, bookmarks, reposts, follows } from "@/db/schema";
import { randomUUID } from "crypto";
import { and, desc, eq } from "drizzle-orm";
import { canViewQuestion, isBlockedBetween } from "@/lib/question-access";
import {
  QUESTION_BODY_MAX_LENGTH,
  QUESTION_TITLE_MAX_LENGTH,
  QUESTION_VISIBILITIES,
  SUBJECTS,
} from "@/lib/question-constants";
import { getCloudinaryPublicId } from "@/lib/cloudinary-images";
import { checkRateLimit, rateLimitResponse, recordRateLimitEvent } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const userId = await getCurrentUserId();

  if (!userId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const payload = await request.json().catch(() => null);
  if (!payload || typeof payload !== "object") {
    return Response.json({ error: "入力内容を確認してください" }, { status: 400 });
  }
  const { title, body, subject, imageUrl, visibility = "public" } = payload as Record<string, unknown>;

  // 編集PUTと同じ検証を投稿作成にも適用する
  if (typeof title !== "string" || !title.trim()) {
    return Response.json({ error: "タイトルを入力してください" }, { status: 400 });
  }
  if (title.trim().length > QUESTION_TITLE_MAX_LENGTH) {
    return Response.json({ error: `タイトルは${QUESTION_TITLE_MAX_LENGTH}文字までです` }, { status: 400 });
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
  if (
    typeof visibility !== "string" ||
    !(QUESTION_VISIBILITIES as readonly string[]).includes(visibility)
  ) {
    return Response.json({ error: "公開範囲を選び直してください" }, { status: 400 });
  }
  let nextImageUrl: string | null;
  if (imageUrl === undefined || imageUrl === null || imageUrl === "") {
    nextImageUrl = null;
  } else if (
    typeof imageUrl === "string" &&
    imageUrl.length <= 2048 &&
    getCloudinaryPublicId(imageUrl) !== null
  ) {
    nextImageUrl = imageUrl;
  } else {
    return Response.json({ error: "画像を選び直してください" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const limit = await checkRateLimit(db, "question_post", userId, 5, 10 * 60);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSeconds, "投稿が多すぎます。しばらく待ってから試してください");
  }

  const newQuestion = {
    id: randomUUID(),
    userId,
    title: title.trim(),
    body: body.trim(),
    subject: nextSubject,
    imageUrl: nextImageUrl,
    visibility: visibility as typeof questions.$inferInsert.visibility,
    createdAt: new Date(),
  };

  await db.insert(questions).values(newQuestion);
  await recordRateLimitEvent(db, "question_post", userId);

  return Response.json({
    message: "投稿しました",
    questionId: newQuestion.id,
  });
}

export async function GET(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const { searchParams } = new URL(request.url);
  const profileUserId = searchParams.get("userId");
  // ホームの「フォロー中」タブ。フォロー中ユーザーと自分の投稿・リポストだけに絞る。
  const followingOnly = searchParams.get("tab") === "following" && !profileUserId;
  const myUserId = await getCurrentUserId();

  // リポスト先の投稿も必要になるため、投稿はまとめて取得し、
  // 表示可否は canViewQuestion で1件ずつ判定する（既存の方式を踏襲）。
  const allQuestions = await db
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
      viewCount: questions.viewCount,
      authorId: questions.userId,
      authorName: users.name,
      authorAvatarUrl: users.avatarUrl,
    })
    .from(questions)
    .innerJoin(users, eq(questions.userId, users.id))
    .orderBy(desc(questions.createdAt));

  if (allQuestions.length === 0) {
    return Response.json([]);
  }

  // いいね・コメント・リポストを、質問1件ずつではなく、まとめて1回ずつ取得する
  const allLikes = await db.select().from(likes);
  const allComments = await db.select().from(comments);
  const allReposts = await db
    .select({
      id: reposts.id,
      userId: reposts.userId,
      questionId: reposts.questionId,
      createdAt: reposts.createdAt,
      reposterName: users.name,
    })
    .from(reposts)
    .innerJoin(users, eq(reposts.userId, users.id))
    .orderBy(desc(reposts.createdAt));
  const myBookmarks = myUserId
    ? await db.select({ questionId: bookmarks.questionId }).from(bookmarks).where(eq(bookmarks.userId, myUserId))
    : [];
  const bookmarkedQuestionIds = new Set(myBookmarks.map((bookmark) => bookmark.questionId));

  const questionById = new Map(allQuestions.map((q) => [q.id, q]));
  const visibleById = new Map<string, boolean>();
  await Promise.all(allQuestions.map(async (q) => {
    visibleById.set(q.id, await canViewQuestion(db, q, myUserId));
  }));

  function toEntry(
    q: (typeof allQuestions)[number],
    repostedBy: { id: string; name: string } | null,
    repostedAt: Date | null,
    timelineKey: string
  ) {
    const questionLikes = allLikes.filter((l) => l.questionId === q.id);
    const questionComments = allComments.filter((c) => c.questionId === q.id);
    const questionReposts = allReposts.filter((r) => r.questionId === q.id);
    return {
      ...q,
      likeCount: questionLikes.length,
      likedByMe: myUserId ? questionLikes.some((l) => l.userId === myUserId) : false,
      commentCount: questionComments.length,
      repostCount: questionReposts.length,
      repostedByMe: myUserId ? questionReposts.some((r) => r.userId === myUserId) : false,
      bookmarkedByMe: myUserId ? bookmarkedQuestionIds.has(q.id) : false,
      timelineKey,
      repostedBy,
      repostedAt,
      timelineAt: repostedAt ?? q.createdAt,
    };
  }

  // タイムラインに流すリポストを決める。
  // ホーム: 自分とフォロー中ユーザーのリポスト。プロフィール: そのユーザーのリポスト。
  // 同じ投稿のリポストが複数ある場合は最新の1件だけを表示し、
  // 元の投稿の表示と重ならないよう、リポスト表示がある投稿は元の表示を出さない。
  let repostSourceIds: Set<string>;
  if (profileUserId) {
    repostSourceIds = new Set([profileUserId]);
  } else if (myUserId) {
    const myFollows = await db
      .select({ followingId: follows.followingId })
      .from(follows)
      .where(and(eq(follows.followerId, myUserId), eq(follows.status, "accepted")));
    repostSourceIds = new Set([myUserId, ...myFollows.map((f) => f.followingId)]);
  } else {
    repostSourceIds = new Set();
  }

  const repostEntries: ReturnType<typeof toEntry>[] = [];
  const repostedQuestionIds = new Set<string>();
  for (const repost of allReposts) {
    if (!repostSourceIds.has(repost.userId)) continue;
    if (repostedQuestionIds.has(repost.questionId)) continue;
    const question = questionById.get(repost.questionId);
    if (!question || !visibleById.get(question.id)) continue;
    // ブロック関係にあるユーザーのリポストは流さない（自分のリポストは除く）。
    if (
      myUserId &&
      repost.userId !== myUserId &&
      (await isBlockedBetween(db, myUserId, repost.userId))
    ) {
      continue;
    }
    repostedQuestionIds.add(repost.questionId);
    repostEntries.push(
      toEntry(
        question,
        { id: repost.userId, name: repost.reposterName },
        repost.createdAt,
        `repost:${repost.id}`
      )
    );
  }

  const originalEntries = allQuestions
    .filter((q) => visibleById.get(q.id))
    .filter((q) => (profileUserId ? q.userId === profileUserId : true))
    .filter((q) => (followingOnly ? repostSourceIds.has(q.userId) : true))
    .filter((q) => !repostedQuestionIds.has(q.id))
    .map((q) => toEntry(q, null, null, `question:${q.id}`));

  const result = [...originalEntries, ...repostEntries].sort(
    (a, b) => new Date(b.timelineAt).getTime() - new Date(a.timelineAt).getTime()
  );

  return Response.json(result);
}
