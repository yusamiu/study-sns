import { randomUUID } from "crypto";
import { and, eq, isNull } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { questions, reports, users } from "@/db/schema";
import { getCurrentUserId } from "@/lib/session";
import { canViewQuestion } from "@/lib/question-access";

const REPORT_REASONS = ["harassment", "inappropriate", "spam", "other"] as const;

export async function POST(request: Request) {
  const reporterId = await getCurrentUserId();
  if (!reporterId) return Response.json({ error: "ログインしてください" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const reportedUserId = typeof body?.reportedUserId === "string" ? body.reportedUserId : "";
  const questionId = typeof body?.questionId === "string" ? body.questionId : null;
  const reason = body?.reason;
  const details = typeof body?.details === "string" ? body.details.trim() : "";

  if (!reportedUserId || !REPORT_REASONS.includes(reason)) {
    return Response.json({ error: "通報する相手と理由を選んでください" }, { status: 400 });
  }
  if (reportedUserId === reporterId) {
    return Response.json({ error: "自分自身は通報できません" }, { status: 400 });
  }
  if (details.length > 500) {
    return Response.json({ error: "補足は500文字以内で入力してください" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const [target] = await db.select({ id: users.id }).from(users).where(eq(users.id, reportedUserId));
  if (!target) return Response.json({ error: "ユーザーが見つかりません" }, { status: 404 });

  if (questionId) {
    const [question] = await db.select().from(questions).where(eq(questions.id, questionId));
    if (!question || question.userId !== reportedUserId || !(await canViewQuestion(db, question, reporterId))) {
      return Response.json({ error: "通報対象の投稿が見つかりません" }, { status: 404 });
    }
  }

  const duplicateConditions = [
    eq(reports.reporterId, reporterId),
    eq(reports.reportedUserId, reportedUserId),
    questionId ? eq(reports.questionId, questionId) : isNull(reports.questionId),
    eq(reports.status, "pending"),
  ];
  const [existing] = await db.select({ id: reports.id }).from(reports).where(and(...duplicateConditions));
  if (existing) return Response.json({ message: "通報を受け付けました" });

  await db.insert(reports).values({
    id: randomUUID(),
    reporterId,
    reportedUserId,
    questionId,
    reason,
    details: details || null,
    status: "pending",
    createdAt: new Date(),
  });

  return Response.json({ message: "通報を受け付けました" });
}
