import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { loginEvents, questions, users } from "@/db/schema";
import { count, desc, eq } from "drizzle-orm";

export async function GET() {
  const userId = await getCurrentUserId();
  if (!userId) return Response.json({ error: "ログインしてください" }, { status: 401 });

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const [viewer] = await db.select({ isAdmin: users.isAdmin }).from(users).where(eq(users.id, userId));
  if (!viewer?.isAdmin) return Response.json({ error: "管理者のみ利用できます" }, { status: 403 });

  const [[userTotal], [questionTotal], recentLogins, recentUsers] = await Promise.all([
    db.select({ total: count() }).from(users),
    db.select({ total: count() }).from(questions),
    db.select({ id: loginEvents.id, name: users.name, email: users.email, loggedInAt: loginEvents.loggedInAt })
      .from(loginEvents).innerJoin(users, eq(loginEvents.userId, users.id)).orderBy(desc(loginEvents.loggedInAt)).limit(100),
    db.select({ id: users.id, name: users.name, email: users.email, createdAt: users.createdAt })
      .from(users).orderBy(desc(users.createdAt)).limit(50),
  ]);

  return Response.json({
    userCount: userTotal.total,
    questionCount: questionTotal.total,
    recentLogins,
    recentUsers,
  });
}
