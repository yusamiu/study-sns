import { getCurrentUserId } from "@/lib/session";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { bookmarks, questions, users } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { canViewQuestion } from "@/lib/question-access";

export async function GET() {
  const userId = await getCurrentUserId();
  if (!userId) return Response.json({ error: "ログインしてください" }, { status: 401 });

  const { env } = await getCloudflareContext({ async: true });
  const db = getDb(env.DB);
  const rows = await db.select({
    id: questions.id,
    title: questions.title,
    body: questions.body,
    subject: questions.subject,
    imageUrl: questions.imageUrl,
    visibility: questions.visibility,
    createdAt: questions.createdAt,
    authorId: users.id,
    authorName: users.name,
    savedAt: bookmarks.createdAt,
  })
    .from(bookmarks)
    .innerJoin(questions, eq(bookmarks.questionId, questions.id))
    .innerJoin(users, eq(questions.userId, users.id))
    .where(eq(bookmarks.userId, userId))
    .orderBy(desc(bookmarks.createdAt));

  const visibleRows = await Promise.all(rows.map(async (row) =>
    (await canViewQuestion(db, { userId: row.authorId, visibility: row.visibility }, userId)) ? row : null
  ));
  return Response.json(visibleRows.filter((row): row is NonNullable<typeof row> => row !== null));
}
