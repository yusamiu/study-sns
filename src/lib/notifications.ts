import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import type { getDb } from "@/db";
import { notifications, users } from "@/db/schema";
import { sendPushToUser, type PushPayload } from "@/lib/web-push";

export type NotificationType =
  | "follow"
  | "follow_request"
  | "like_question"
  | "comment"
  | "like_comment"
  | "repost";

export type NotificationSettings = Record<NotificationType, boolean>;

export const NOTIFICATION_TYPES: NotificationType[] = [
  "follow",
  "follow_request",
  "like_question",
  "comment",
  "like_comment",
  "repost",
];

type Db = ReturnType<typeof getDb>;

function settingColumn(type: NotificationType) {
  switch (type) {
    case "follow":
      return users.notifyFollow;
    case "follow_request":
      return users.notifyFollowRequest;
    case "like_question":
      return users.notifyLikeQuestion;
    case "comment":
      return users.notifyComment;
    case "like_comment":
      return users.notifyLikeComment;
    case "repost":
      return users.notifyRepost;
  }
}

/**
 * 受信者がその種類の通知をオフにしている場合は通知を作らない。
 * 自分自身への通知も作らない。
 */
export async function createNotification(
  db: Db,
  input: {
    userId: string;
    fromUserId: string;
    type: NotificationType;
    questionId?: string;
    commentId?: string;
  }
) {
  if (input.userId === input.fromUserId) return false;

  const column = settingColumn(input.type);
  const [recipient] = await db
    .select({ enabled: column })
    .from(users)
    .where(eq(users.id, input.userId));
  const [sender] = await db
    .select({ name: users.name })
    .from(users)
    .where(eq(users.id, input.fromUserId));

  if (!recipient || !recipient.enabled) return false;

  await db.insert(notifications).values({
    id: randomUUID(),
    userId: input.userId,
    fromUserId: input.fromUserId,
    type: input.type,
    questionId: input.questionId ?? null,
    commentId: input.commentId ?? null,
    isRead: false,
    createdAt: new Date(),
  });

  // 設定でオフの種類はここまで来ないので、プッシュも自動的に止まる。
  // 送信に失敗してもアプリ内通知は成立させる（sendPushToUser は例外を投げない）。
  await sendPushToUser(db, input.userId, pushPayloadFor(input, sender?.name ?? "誰か"));
  return true;
}

function pushPayloadFor(
  input: { type: NotificationType; fromUserId: string; questionId?: string },
  senderName: string
): PushPayload {
  const body: Record<NotificationType, string> = {
    follow: `${senderName}さんがあなたをフォローしました`,
    follow_request: `${senderName}さんからフォローリクエストが届いています`,
    like_question: `${senderName}さんがあなたの質問にいいねしました`,
    comment: `${senderName}さんがあなたの質問にコメントしました`,
    like_comment: `${senderName}さんがあなたのコメントにいいねしました`,
    repost: `${senderName}さんがあなたの質問をリポストしました`,
  };
  const url =
    input.type === "follow_request"
      ? "/follow-requests"
      : input.type === "follow"
        ? `/users/${input.fromUserId}`
        : input.questionId
          ? `/questions/${input.questionId}`
          : "/notifications";
  return { title: "StuNs", body: body[input.type], url };
}
