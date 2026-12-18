import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import type { getDb } from "@/db";
import { notifications, users } from "@/db/schema";

export type NotificationType =
  | "follow"
  | "follow_request"
  | "like_question"
  | "comment"
  | "like_comment";

export type NotificationSettings = Record<NotificationType, boolean>;

export const NOTIFICATION_TYPES: NotificationType[] = [
  "follow",
  "follow_request",
  "like_question",
  "comment",
  "like_comment",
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
  return true;
}
