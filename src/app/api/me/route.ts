import bcrypt from "bcryptjs";
import type { BatchItem } from "drizzle-orm/batch";
import { clearSessionCookie, getCurrentUserId } from "@/lib/session";
import { deleteCloudinaryImages, getCloudinaryPublicId } from "@/lib/cloudinary-images";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import {
  blocks,
  bookmarks,
  closeFriends,
  commentLikes,
  comments,
  conversations,
  follows,
  likes,
  loginEvents,
  messages,
  notifications,
  passwordResetTokens,
  pushSubscriptions,
  questions,
  reports,
  reposts,
  users,
} from "@/db/schema";
import { eq, inArray, or } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getCurrentUserId();

  if (!userId) {
    return Response.json({ error: "ログインしていません" }, { status: 401 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const foundUsers = await db
    .select()
    .from(users)
    .where(eq(users.id, userId));

  const user = foundUsers[0];

  if (!user) {
    return Response.json({ error: "ユーザーが見つかりません" }, { status: 401 });
  }

  return Response.json({
    id: user.id,
    name: user.name,
    email: user.email,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    isPrivate: user.isPrivate,
    isAdmin: user.isAdmin,
  });
}
export async function PATCH(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "ログインしていません" }, { status: 401 });
  }

  const payload = await request.json().catch(() => null);
  if (!payload || typeof payload !== "object") {
    return Response.json({ error: "入力内容を確認してください" }, { status: 400 });
  }
  const { name, bio, avatarUrl, isPrivate } = payload as Record<string, unknown>;

  if (name !== undefined && (typeof name !== "string" || !name.trim() || name.trim().length > 50)) {
    return Response.json({ error: "名前は1〜50文字で入力してください" }, { status: 400 });
  }
  if (bio !== undefined && bio !== null && (typeof bio !== "string" || bio.length > 300)) {
    return Response.json({ error: "自己紹介は300文字までです" }, { status: 400 });
  }
  // アバターはアップロードAPIが返すCloudinaryのURLだけを受け付ける
  if (
    avatarUrl !== undefined &&
    avatarUrl !== null &&
    avatarUrl !== "" &&
    (typeof avatarUrl !== "string" ||
      avatarUrl.length > 2048 ||
      getCloudinaryPublicId(avatarUrl) === null)
  ) {
    return Response.json({ error: "画像を選び直してください" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  await db
    .update(users)
    .set({
      ...(name !== undefined && { name: (name as string).trim() }),
      ...(bio !== undefined && { bio: bio as string | null }),
      ...(avatarUrl !== undefined && { avatarUrl: (avatarUrl as string | null) || null }),
      ...(typeof isPrivate === "boolean" && { isPrivate }),
    })
    .where(eq(users.id, userId));

  return Response.json({ message: "更新しました" });
}

/**
 * アカウント削除。
 * パスワードと確認文字（「削除」）の両方を確認し、関連データを
 * D1のbatch（1トランザクション）でまとめて削除する。
 * 最後の管理者は、運営できなくなるため削除できない。
 */
export async function DELETE(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "ログインしていません" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const password = body?.password;
  const confirmation = body?.confirmation;
  if (typeof password !== "string" || !password) {
    return Response.json({ error: "パスワードを入力してください" }, { status: 400 });
  }
  if (confirmation !== "削除") {
    return Response.json(
      { error: "確認のため「削除」と入力してください" },
      { status: 400 }
    );
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) {
    return Response.json({ error: "ユーザーが見つかりません" }, { status: 401 });
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    return Response.json({ error: "パスワードが違います" }, { status: 401 });
  }

  if (user.isAdmin) {
    const admins = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.isAdmin, true));
    if (admins.length <= 1) {
      return Response.json(
        {
          error:
            "最後の管理者アカウントは削除できません。先に別の管理者を用意してください",
        },
        { status: 409 }
      );
    }
  }

  // 削除対象のIDを先に集める（外部キー制約に触れない順序で消すため）。
  const ownQuestions = await db
    .select({ id: questions.id, imageUrl: questions.imageUrl })
    .from(questions)
    .where(eq(questions.userId, userId));
  const ownQuestionIds = ownQuestions.map((question) => question.id);

  const commentsOnOwnQuestions = ownQuestionIds.length
    ? await db
        .select({ id: comments.id })
        .from(comments)
        .where(inArray(comments.questionId, ownQuestionIds))
    : [];
  const ownComments = await db
    .select({ id: comments.id })
    .from(comments)
    .where(eq(comments.userId, userId));
  const deletedCommentIds = [
    ...new Set([
      ...commentsOnOwnQuestions.map((comment) => comment.id),
      ...ownComments.map((comment) => comment.id),
    ]),
  ];

  const ownConversations = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(or(eq(conversations.user1Id, userId), eq(conversations.user2Id, userId)));
  const conversationIds = ownConversations.map((conversation) => conversation.id);
  const conversationMessages = conversationIds.length
    ? await db
        .select({ imageUrl: messages.imageUrl })
        .from(messages)
        .where(inArray(messages.conversationId, conversationIds))
    : [];

  // 画像ファイルも消す。失敗したらDBは消さずに中断する。
  try {
    await deleteCloudinaryImages([
      user.avatarUrl,
      ...ownQuestions.map((question) => question.imageUrl),
      ...conversationMessages.map((message) => message.imageUrl),
    ]);
  } catch {
    return Response.json(
      { error: "画像を削除できませんでした。アカウントは削除されていません" },
      { status: 502 }
    );
  }

  const statements: BatchItem<"sqlite">[] = [];

  // 他人の質問でベストアンサーに選ばれている自分のコメントへの参照を外す。
  if (deletedCommentIds.length > 0) {
    statements.push(
      db
        .update(questions)
        .set({ acceptedCommentId: null })
        .where(inArray(questions.acceptedCommentId, deletedCommentIds))
    );
  }

  statements.push(
    db.delete(notifications).where(
      or(
        eq(notifications.userId, userId),
        eq(notifications.fromUserId, userId),
        ...(ownQuestionIds.length
          ? [inArray(notifications.questionId, ownQuestionIds)]
          : []),
        ...(deletedCommentIds.length
          ? [inArray(notifications.commentId, deletedCommentIds)]
          : [])
      )
    ),
    db.delete(commentLikes).where(
      or(
        eq(commentLikes.userId, userId),
        ...(deletedCommentIds.length
          ? [inArray(commentLikes.commentId, deletedCommentIds)]
          : [])
      )
    ),
    db.delete(likes).where(
      or(
        eq(likes.userId, userId),
        ...(ownQuestionIds.length ? [inArray(likes.questionId, ownQuestionIds)] : [])
      )
    ),
    db.delete(bookmarks).where(
      or(
        eq(bookmarks.userId, userId),
        ...(ownQuestionIds.length
          ? [inArray(bookmarks.questionId, ownQuestionIds)]
          : [])
      )
    ),
    db.delete(reposts).where(
      or(
        eq(reposts.userId, userId),
        ...(ownQuestionIds.length
          ? [inArray(reposts.questionId, ownQuestionIds)]
          : [])
      )
    ),
    db.delete(comments).where(
      or(
        eq(comments.userId, userId),
        ...(ownQuestionIds.length ? [inArray(comments.questionId, ownQuestionIds)] : [])
      )
    ),
    db.delete(questions).where(eq(questions.userId, userId)),
    db.delete(messages).where(
      or(
        eq(messages.senderId, userId),
        ...(conversationIds.length
          ? [inArray(messages.conversationId, conversationIds)]
          : [])
      )
    ),
    db
      .delete(conversations)
      .where(or(eq(conversations.user1Id, userId), eq(conversations.user2Id, userId))),
    db
      .delete(follows)
      .where(or(eq(follows.followerId, userId), eq(follows.followingId, userId))),
    db
      .delete(closeFriends)
      .where(or(eq(closeFriends.userId, userId), eq(closeFriends.friendId, userId))),
    db
      .delete(blocks)
      .where(or(eq(blocks.blockerId, userId), eq(blocks.blockedUserId, userId))),
    db
      .delete(reports)
      .where(or(eq(reports.reporterId, userId), eq(reports.reportedUserId, userId))),
    db.delete(loginEvents).where(eq(loginEvents.userId, userId)),
    db.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, userId)),
    db.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, userId)),
    db.delete(users).where(eq(users.id, userId))
  );

  await db.batch(
    statements as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]
  );

  const response = Response.json({ message: "アカウントを削除しました" });
  response.headers.set("Set-Cookie", clearSessionCookie());
  return response;
}
