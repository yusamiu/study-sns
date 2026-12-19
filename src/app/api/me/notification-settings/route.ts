import { getCloudflareContext } from "@opennextjs/cloudflare";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUserId } from "@/lib/session";
import {
  NOTIFICATION_TYPES,
  type NotificationSettings,
  type NotificationType,
} from "@/lib/notifications";

export const dynamic = "force-dynamic";

const SETTING_COLUMNS: Record<
  NotificationType,
  | "notifyFollow"
  | "notifyFollowRequest"
  | "notifyLikeQuestion"
  | "notifyComment"
  | "notifyLikeComment"
  | "notifyRepost"
> = {
  follow: "notifyFollow",
  follow_request: "notifyFollowRequest",
  like_question: "notifyLikeQuestion",
  comment: "notifyComment",
  like_comment: "notifyLikeComment",
  repost: "notifyRepost",
};

async function loadSettings(userId: string): Promise<NotificationSettings | null> {
  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const [user] = await db
    .select({
      follow: users.notifyFollow,
      follow_request: users.notifyFollowRequest,
      like_question: users.notifyLikeQuestion,
      comment: users.notifyComment,
      like_comment: users.notifyLikeComment,
      repost: users.notifyRepost,
    })
    .from(users)
    .where(eq(users.id, userId));
  return user ?? null;
}

export async function GET() {
  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "ログインしていません" }, { status: 401 });
  }

  const settings = await loadSettings(userId);
  if (!settings) {
    return Response.json({ error: "ユーザーが見つかりません" }, { status: 401 });
  }
  return Response.json(settings);
}

/** 一部だけの更新も受け付ける。値はbooleanのみ。 */
export async function PATCH(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "ログインしていません" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "通知設定を選び直してください" }, { status: 400 });
  }

  const updates: Partial<Record<(typeof SETTING_COLUMNS)[NotificationType], boolean>> = {};
  for (const type of NOTIFICATION_TYPES) {
    const value = (body as Record<string, unknown>)[type];
    if (value === undefined) continue;
    if (typeof value !== "boolean") {
      return Response.json({ error: "通知設定を選び直してください" }, { status: 400 });
    }
    updates[SETTING_COLUMNS[type]] = value;
  }

  if (Object.keys(updates).length === 0) {
    return Response.json({ error: "変更する通知設定がありません" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  await db.update(users).set(updates).where(eq(users.id, userId));

  const settings = await loadSettings(userId);
  if (!settings) {
    return Response.json({ error: "ユーザーが見つかりません" }, { status: 401 });
  }
  return Response.json(settings);
}
