import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { questions, reposts } from "@/db/schema";
import { randomUUID } from "crypto";
import { and, eq } from "drizzle-orm";
import { canViewQuestion } from "@/lib/question-access";
import { createNotification } from "@/lib/notifications";

/**
 * リポストの付け外し。いいねAPIと同じトグル形式。
 * 閲覧権限のない投稿はリポストできない。
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const userId = await getCurrentUserId();
  if (!userId) {
    return Response.json({ error: "ログインしてください" }, { status: 401 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const [question] = await db.select().from(questions).where(eq(questions.id, id));
  if (!question || !(await canViewQuestion(db, question, userId))) {
    return Response.json({ error: "この質問を見ることはできません" }, { status: 403 });
  }

  const [existing] = await db
    .select({ id: reposts.id })
    .from(reposts)
    .where(and(eq(reposts.questionId, id), eq(reposts.userId, userId)));

  if (existing) {
    await db
      .delete(reposts)
      .where(and(eq(reposts.questionId, id), eq(reposts.userId, userId)));
  } else {
    // ユニーク制約があるため、同時実行で重複しても2件にはならない。
    await db
      .insert(reposts)
      .values({ id: randomUUID(), questionId: id, userId, createdAt: new Date() })
      .onConflictDoNothing();

    // 質問の投稿者に通知を送る(自分宛て・通知オフの場合は作らない)
    await createNotification(db, {
      userId: question.userId,
      fromUserId: userId,
      type: "repost",
      questionId: id,
    });
  }

  const allReposts = await db
    .select({ id: reposts.id })
    .from(reposts)
    .where(eq(reposts.questionId, id));

  return Response.json({ reposted: !existing, count: allReposts.length });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);

  const userId = await getCurrentUserId();
  const [question] = await db.select().from(questions).where(eq(questions.id, id));
  if (!question || !(await canViewQuestion(db, question, userId))) {
    return Response.json({ error: "この質問を見ることはできません" }, { status: 403 });
  }

  const allReposts = await db
    .select({ userId: reposts.userId })
    .from(reposts)
    .where(eq(reposts.questionId, id));

  return Response.json({
    count: allReposts.length,
    repostedByMe: userId ? allReposts.some((r) => r.userId === userId) : false,
  });
}
