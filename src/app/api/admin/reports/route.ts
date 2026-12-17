import { alias } from "drizzle-orm/sqlite-core";
import { desc, eq } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { questions, reports, users } from "@/db/schema";
import { getCurrentUserId } from "@/lib/session";

export async function GET() {
  const userId = await getCurrentUserId();
  if (!userId) return Response.json({ error: "ログインしてください" }, { status: 401 });

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const [viewer] = await db.select({ isAdmin: users.isAdmin }).from(users).where(eq(users.id, userId));
  if (!viewer?.isAdmin) return Response.json({ error: "管理者のみ利用できます" }, { status: 403 });

  const reporter = alias(users, "reporter");
  const reportedUser = alias(users, "reported_user");
  const rows = await db
    .select({
      id: reports.id,
      reporterName: reporter.name,
      reportedUserName: reportedUser.name,
      questionId: reports.questionId,
      questionTitle: questions.title,
      reason: reports.reason,
      details: reports.details,
      status: reports.status,
      createdAt: reports.createdAt,
    })
    .from(reports)
    .innerJoin(reporter, eq(reports.reporterId, reporter.id))
    .innerJoin(reportedUser, eq(reports.reportedUserId, reportedUser.id))
    .leftJoin(questions, eq(reports.questionId, questions.id))
    .orderBy(desc(reports.createdAt))
    .limit(100);

  return Response.json(rows);
}
